import { SIZE } from '../catalog'
import { crossesBuilding, farms, homestead, type Homestead } from '../countryside'
import { basin, lakeSurface } from '../lakes'
import { clamp, distance, mix, type Point } from '../math'
import { paths } from '../paths'
import { obstructed } from '../motion'
import { deck } from '../surfaces'
import { planSite, type Plan } from '../settlement'
import type { World } from '../terrain'
import type { Preferences } from './types'
import { intersects, watersBetween } from './geometry'

export const movements=[[1,0],[0,1],[1,1],[-1,1],[-1,0],[0,-1],[-1,-1],[1,-1]] as const
export interface Resolution {step:number;margin:number;level:number}
export function scales(d:number):Resolution[]{
  const levels:Resolution[]=[]
  if(d<4)levels.push({step:clamp(d/256,.00125,.014),margin:clamp(d*.7,.16,1.65),level:2})
  if(d<=52)levels.push({step:clamp(d/275,.037,SIZE/32256),margin:clamp(d*.53,3,28),level:2})
  if(d<330)levels.push({step:SIZE/8064,margin:clamp(d*.43,20,110),level:1})
  levels.push({step:SIZE/2016,margin:SIZE,level:0})
  return levels
}
interface Local {
  plan:Plan
  origin:number
  ground:(x:number,z:number)=>number
}

/** Adaptive A* cells are used only for terrain traversal. The road graph
 * retains its full curves, place coordinates and actual intersections. */
export class Grid {
  readonly x:number
  readonly z:number
  readonly width:number
  readonly height:number
  readonly size:number
  readonly step:number
  readonly limits:Point
  readonly offsets:number[]
  readonly norms:number[]
  readonly local:Local[]=[]
  readonly farmTracks:Point[][]=[]
  private buildings:Homestead[]=[]
  private grades:Float32Array
  private price:Float32Array
  private cuts:Uint8Array
  private blocked:Uint8Array
  private terrain:(x:number,z:number)=>number
  private maxHeight:number
  constructor(public world:World,a:Point,b:Point,public res:Resolution,public prefs:Preferences){
    const {step,margin,level}=res
    this.step=step
    const l=Math.max(0,Math.floor((Math.min(a.x,b.x)-margin)/step))
    const t=Math.max(0,Math.floor((Math.min(a.z,b.z)-margin)/step))
    this.x=l*step;this.z=t*step
    this.width=Math.min(Math.round(SIZE/step),Math.ceil((Math.max(a.x,b.x)+margin)/step))-l+1
    this.height=Math.min(Math.round(SIZE/step),Math.ceil((Math.max(a.z,b.z)+margin)/step))-t+1
    this.size=this.width*this.height
    this.limits=this.point(this.size-1)
    this.offsets=movements.map(([x,z])=>x+z*this.width)
    this.norms=movements.map(([x,z])=>Math.hypot(x,z)*step)
    this.grades=new Float32Array(this.size)
    this.price=new Float32Array(this.size)
    this.cuts=new Uint8Array(this.size)
    this.blocked=new Uint8Array(this.size)
    const close=step<.025
    const span=step*Math.max(this.width,this.height)
    this.terrain=close?world.sampler(this.x,this.z,span,step):
      (x,z)=>basin(x,z,world.sampleLevel(x,z,level))
    this.maxHeight=Math.max(2650,Math.max(this.terrain(a.x,a.z),this.terrain(b.x,b.z))+155)
    for(const site of world.sites)if(close&&this.inBounds(site,.75)){
      const plan=planSite(site)
      const origin=Math.max(0,this.terrain(site.x,site.z))
      const ground=(x:number,z:number)=>Math.max(0,this.terrain(site.x+x/1000,site.z+z/1000))-origin
      this.local.push({plan,origin,ground})
    }
    if(close){
      const area=farms(world,(this.x+this.limits.x)/2,(this.z+this.limits.z)/2,span*.5+.38)
      for(const f of area)if(f.yard&&this.inBounds(f.yard,.394)){
        this.farmTracks.push(f.track)
        for(const b of homestead(f))if(this.inBounds(b,.016))this.building(b)
      }
    }
    for(const w of paths) {
      if(w.category!=='river'||!this.overlaps(w.bounds))continue
      const pts=w.points
      for(let i=1;i<pts.length;i++){
        const p=pts[i-1],q=pts[i]
        const r=Math.max(p.half??w.width*.5,q.half??w.width*.5)
        if(!this.overlaps([Math.min(p.x,q.x)-r,Math.min(p.z,q.z)-r,Math.max(p.x,q.x)+r,Math.max(p.z,q.z)+r]))continue
        this.water(p,q,r)
      }
    }
  }
  inBounds(p:Point,pad=0){return p.x>=this.x-pad&&p.z>=this.z-pad&&p.x<=this.limits.x+pad&&p.z<=this.limits.z+pad}
  overlaps([left,top,right,bottom]:number[]) {
    return right>=this.x&&bottom>=this.z&&left<=this.limits.x&&top<=this.limits.z
  }
  point(i:number):Point{return {x:this.x+i%this.width*this.step,z:this.z+Math.floor(i/this.width)*this.step}}
  nearest(p:Point){
    return Math.round((p.z-this.z)/this.step)*this.width+Math.round((p.x-this.x)/this.step)
  }
  nearby(p:Point,radius:number){
    const cells:number[]=[]
    const x=Math.round((p.x-this.x)/this.step),z=Math.round((p.z-this.z)/this.step)
    for(let j=Math.max(0,z-radius);j<=Math.min(this.height-1,z+radius);j++)
      for(let i=Math.max(0,x-radius);i<=Math.min(this.width-1,x+radius);i++)cells.push(j*this.width+i)
    return cells
  }
  private building(b:Homestead){
    this.buildings.push(b)
    for(const k of this.nearby(b,Math.ceil(.015/this.step)+1)){
      const {x,z}=this.point(k)
      if(crossesBuilding(b,x,z))this.blocked[k]=1
      for(let m=0;m<4;m++){
        const [dx,dz]=movements[m],u=k%this.width+dx,t=k+this.offsets[m]
        if(u<0||u>=this.width||t>=this.size)continue
        if(crossesBuilding(b,x,z,x+dx*this.step,z+dz*this.step)){
          this.cuts[k]|=1<<m
          this.cuts[t]|=1<<(m+4)
        }
      }
    }
  }
  throughBuilding(a:Point,b:Point){
    if(!this.buildings.length)return false
    const x=(a.x+b.x)/2,z=(a.z+b.z)/2,w=Math.abs(a.x-b.x)/2+.015,h=Math.abs(a.z-b.z)/2+.015
    return this.buildings.some(p=>Math.abs(p.x-x)<w&&Math.abs(p.z-z)<h&&crossesBuilding(p,a.x,a.z,b.x,b.z))
  }
  /** Rasterise both wet cells and blocked *edges*. Even a narrow river
   * between two dry cells cannot be jumped by a long diagonal. */
  private water(p:Point,q:Point,r:number) {
    const step=this.step
    const x0=Math.max(0,Math.floor((Math.min(p.x,q.x)-r-this.x)/step)-1)
    const x1=Math.min(this.width-1,Math.ceil((Math.max(p.x,q.x)+r-this.x)/step)+1)
    const z0=Math.max(0,Math.floor((Math.min(p.z,q.z)-r-this.z)/step)-1)
    const z1=Math.min(this.height-1,Math.ceil((Math.max(p.z,q.z)+r-this.z)/step)+1)
    const dx=q.x-p.x,dz=q.z-p.z,sq=dx*dx+dz*dz||1
    for(let j=z0;j<=z1;j++)for(let i=x0;i<=x1;i++){
      const k=j*this.width+i,x=this.x+i*step,z=this.z+j*step
      const f=clamp(((x-p.x)*dx+(z-p.z)*dz)/sq)
      const d=(x-p.x-f*dx)**2+(z-p.z-f*dz)**2
      if(d<=r*r)this.blocked[k]=1
      if(d>2.01*step*step)continue
      for(let m=0;m<4;m++) {
        const [ex,ez]=movements[m]
        if(i+ex<0||i+ex>=this.width||j+ez>=this.height)continue
        if(intersects(p,q,{x,z},{x:x+ex*step,z:z+ez*step})){
          this.cuts[k]|=1<<m
          this.cuts[k+this.offsets[m]]|=1<<(m+4)
        }
      }
    }
  }
  cellPrice(i:number) {
    if(this.blocked[i])return -1
    if(this.price[i])return this.price[i]
    const x=this.x+i%this.width*this.step,z=this.z+Math.floor(i/this.width)*this.step
    let h=this.terrain(x,z)
    let wet=h<0||lakeSurface(x,z,h)
    for(const {plan,origin,ground} of this.local){
      const dx=(x-plan.site.x)*1000,dz=(z-plan.site.z)*1000
      if(Math.abs(dx)>710||Math.abs(dz)>710)continue
      if(obstructed(plan,dx,dz))return this.price[i]=-1
      const surface=origin+deck(plan,dx,dz,h-origin,ground)
      if(surface-h>.04){h=surface;wet=false}
    }
    this.grades[i]=h
    if(wet||h>this.maxHeight)return this.price[i]=-1
    const env=this.world.environment(x,z,h)
    const terrain=1.42+env.tree*.85+(env.marsh?1.42:env.ash?.51:0)+Math.max(0,(h-1000)/1150)**1.48
    return this.price[i]=terrain*(this.prefs.roads?1.56:1)
  }
  altitude(i:number) {this.cellPrice(i);return this.grades[i]}
  mask(i:number){return this.cuts[i]}
  grade(from:number,to:number,km:number){
    const dy=this.grades[to]-this.grades[from]
    if(Math.abs(dy)>km*410)return Infinity
    return .5*(this.price[from]+this.price[to])*km+Math.abs(dy)*.004+Math.max(0,dy)*.0045+dy*dy*.000025/km
  }
  /** Used only to remove grid corners in inferred segments. Reject smoothing
   * across rivers, coastal water, obstacles and steep cells. */
  clear(a:Point,b:Point) {
    const d=distance(a,b)
    if(watersBetween(a,b).length||this.throughBuilding(a,b))return false
    const steps=Math.max(1,Math.ceil(3*d/this.step))
    let last=this.nearest(a)
    if(this.cellPrice(last)<0)return false
    for(let i=1;i<=steps;i++){
      const j=this.nearest({x:mix(a.x,b.x,i/steps),z:mix(a.z,b.z,i/steps)})
      if(j===last)continue
      if(this.cellPrice(j)<0||this.cuts[last]&(1<<this.offsets.indexOf(j-last))||
        Math.abs(this.grades[j]-this.grades[last])>this.step*421)return false
      last=j
    }
    return true
  }
}
