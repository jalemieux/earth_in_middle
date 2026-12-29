import { SIZE } from './catalog'
import { between, clamp, distance, hash2, mix, noise, random, smooth, type Point } from './math'
import { corridor } from './network'
import type { Site } from './refinement'
import type { World } from './terrain'

export type Crop='pasture'|'barley'|'wheat'|'tilled'|'orchard'|'meadow'
export const cropTypes:Crop[]=['pasture','orchard','meadow','tilled','barley','wheat']
export interface Plot {
  corners:Point[]
  crop:Crop
  seed:number
}
export interface Farm {
  id:string
  seed:number
  centre:Point
  owner:string
  culture:string
  detail:number
  plots:Plot[]
  track:Point[]
  yard?:Point
  heading:number
}

/** Cells in this layer belong to the world, not a render tile. Neighbouring
 * farms share survey corners, even when one is generated a year later. */
const cell=.39,skew=.228
const column=(x:number,z:number)=>Math.floor((x-z*skew)/cell)
const row=(z:number)=>Math.floor(z/cell)
const cultures=new Set(['shire','eriador','gondor','rohan','lake','wood','harad','easterling'])
function corner(i:number,j:number) {
  const east=.63*noise(i*.32,j*.39,756)+(hash2(i,j,460)-.5)*.15
  const south=.58*noise(i*.43,j*.27,682)+(hash2(i,j,227)-.5)*.13
  return {x:(i+skew*j+east)*cell,z:(j+south)*cell}
}
function pointOn(q:Point[],u:number,v:number){
  return between(between(q[0],q[1],u),between(q[3],q[2],u),v)
}
export function inPlot(p:Point,q:Point[]){
  for(let i=0;i<4;i++){
    const a=q[i],b=q[(i+1)%4]
    if((b.x-a.x)*(p.z-a.z)<(b.z-a.z)*(p.x-a.x))return false
  }
  return true
}
export const onTrack=(p:Point,a:Point,b:Point,pad:number)=>{
  const dx=b.x-a.x,dz=b.z-a.z
  const k=clamp(((p.x-a.x)*dx+(p.z-a.z)*dz)/(dx*dx+dz*dz||1))
  return (p.x-a.x-k*dx)**2+(p.z-a.z-k*dz)**2<pad*pad
}
function scheme(site:Site) {
  const rich=site.style==='shire'||site.id==='minas-tirith'
  const town=site.kind==='city'||site.kind==='town'
  const reach=Math.max(rich?17:town?8:site.style==='rohan'?7:3.9,site.detail?site.radius:0)
  return {site,rich,reach}
}
type Domain=ReturnType<typeof scheme>
type Cache={version:number;domains:Map<number,Domain[]>;cells:Map<number,Farm|null>;oldest:Iterator<number>}
const data=new WeakMap<World,Cache>()
const bucket=(i:number,j:number)=>j*1000+i
function atlas(world:World){
  let cache=data.get(world)
  if(!cache||cache.version!==world.version){
    const cells=new Map<number,Farm|null>()
    cache={version:world.version,domains:new Map(),cells,oldest:cells.keys()}
    for(const site of world.sites){
      if(!cultures.has(site.style)||!site.buildings||['ruin','crossing','cavern','tower','gate','volcano'].includes(site.kind))continue
      const domain=scheme(site),r=domain.reach+.6
      for(let j=Math.floor((site.z-r)/8);j<=Math.floor((site.z+r)/8);j++)
        for(let i=Math.floor((site.x-r)/8);i<=Math.floor((site.x+r)/8);i++){
          const key=bucket(i,j)
          if(!cache.domains.has(key))cache.domains.set(key,[])
          cache.domains.get(key)!.push(domain)
        }
    }
    data.set(world,cache)
  }
  return cache
}
function generate(world:World,i:number,j:number,domains:Domain[]):Farm|undefined {
  const extent=[corner(i,j),corner(i+1,j),corner(i+1,j+1),corner(i,j+1)]
  const centre=pointOn(extent,.5,.5)
  const {x,z}=centre
  if(x<.45||x>SIZE-.45||z<.45||z>SIZE-.45)return
  let score=0,host:Domain|undefined
  for(const region of domains){
    const d=distance(region.site,centre)
    const site=region.site
    if(d<Math.max(.81,site.extent+.48))return
    if(d>region.reach)continue
    const t=smooth(region.reach,region.reach*.24,d)
    const q=(region.rich?.637:site.style==='rohan'?.47:.368)*t
    if(q>score){host=region;score=q}
  }
  if(!host)return
  const site=host.site
  const depth=distance(site,centre)<site.radius?site.detail??0:0
  const seed=Math.floor(hash2(i,j,3018)*2147483647)
  const rng=random(seed)
  const h=world.sampleLevel(x,z,2)
  const env=world.environment(x,z,h)
  if(h<3||h>1360||env.ash||env.marsh||env.celsius<1||env.biome==='Open water'||env.moisture<.134)return
  const fertility=score*(1-.92*smooth(.29,.82,env.tree))+.61*noise(x*.72,z*.72,636)
  if(rng()>fertility+.084*depth)return
  const local=distance(centre,site)<3.3
  const sample=local?world.sampler(x-.4,z-.4,.8):undefined
  const actual=sample?sample(x,z):h
  if(actual<3)return
  for(const p of extent){
    const y=sample?sample(p.x,p.z):world.sampleLevel(p.x,p.z,2)
    if(y<3||Math.abs(y-actual)>39||world.environment(p.x,p.z,y).biome==='Open water')return
  }
  if(corridor(x,z,true,.19))return
  const rotation=rng()
  if(rotation<.42)extent.push(extent.shift()!)
  const heading=Math.atan2(extent[3].x-extent[0].x,extent[3].z-extent[0].z)
  const farm:Farm={id:'farm-'+i+'-'+j,seed,centre,owner:site.id,culture:site.style,detail:depth,heading,plots:[],track:[]}
  const crop:Crop[]=site.style==='rohan'?['pasture','pasture','barley','wheat','meadow']:
    ['pasture','barley','wheat','pasture','tilled','orchard','meadow','meadow','wheat']
  const columns=rng()<.68?2:3,rows=rng()<.28?1:2
  const a=.31+rng()*.34,b=columns===2?[0,1-a,1]:[0,.21+rng()*.14,.61+rng()*.18,1],c=rows===1?[0,1]:[0,a,1]
  const gap=.014+rng()*.028
  for(let v=0;v<rows;v++)for(let u=0;u<columns;u++){
    const x0=b[u]+gap,z0=c[v]+gap,x1=b[u+1]-gap,z1=c[v+1]-gap
    const roll=rng(),plotSeed=Math.floor(rng()*2147483647)
    const p=pointOn(extent,(x0+x1)*.5,(z0+z1)*.5)
    const corners=[pointOn(extent,x0,z0),pointOn(extent,x1,z0),pointOn(extent,x1,z1),pointOn(extent,x0,z1)]
    const radius=Math.max(...corners.map(q=>distance(p,q)))
    if(corridor(p.x,p.z,false,radius+.006)||corridor(p.x,p.z,true,radius+.008))continue
    const what=crop[Math.floor(roll*crop.length)]
    farm.plots.push({corners,crop:what,seed:plotSeed})
  }
  if(!farm.plots.length)return
  const junction=pointOn(extent,b[1],c[1])
  const road=corridor(junction.x,junction.z,false,.382)
  if((road||farm.plots.length>=3)&&rng()<(road?.73:.32)+depth*.124&&
    !corridor(junction.x,junction.z,true,.07)&&(!road||road.distance>.045)){
    const start=pointOn(extent,b[1],.039)
    if(rows===1)return farm
    farm.yard=junction
    farm.track=[junction,start]
    if(road){
      const target={x:road.x,z:road.z}
      let clear=true
      for(let t=0;t<=1;t+=.075){
        const q=between(junction,target,t)
        if(corridor(q.x,q.z,true,.011)){clear=false;break}
      }
      if(clear)farm.track=[junction,target]
    }
    farm.heading=Math.atan2(farm.track[1].x-junction.x,farm.track[1].z-junction.z)
  }
  return farm
}
function parcel(world:World,cache:Cache,i:number,j:number){
  const x=(i+.5+skew*(j+.5))*cell,z=(j+.5)*cell
  const domains=cache.domains.get(bucket(Math.floor(x/8),Math.floor(z/8)))
  if(!domains)return
  const level=world.resolution({x,z})
  if(level>200)return
  const k=(j+2)*16000+i+4000
  if(cache.cells.has(k))return cache.cells.get(k)
  const farm=generate(world,i,j,domains)
  // A live iterator follows insertions without rescanning deleted slots on every eviction.
  if(cache.cells.size>45000)cache.cells.delete(cache.oldest.next().value)
  cache.cells.set(k,farm??null)
  return farm
}
export function farms(world:World,x:number,z:number,r:number){
  const result:Farm[]=[],cache=atlas(world)
  for(let j=row(z-r)-1;j<=row(z+r)+1;j++){
    for(let i=column(x-r,j*cell)-1;i<=column(x+r,j*cell)+1;i++){
      const farm=parcel(world,cache,i,j)
      if(farm&&Math.abs(farm.centre.x-x)<r+.48&&Math.abs(farm.centre.z-z)<r+.48)result.push(farm)
    }
  }
  return result
}
/** Restrict frequent grass and tree tests to individual 100 metre squares. */
export function cultivateMask(areas:Farm[]) {
  const cells=new Map<number,{plots:Plot[];yards:Farm[]}>()
  const visit=(pts:Point[],pad:number,plot?:Plot,yard?:Farm)=>{
    const xs=pts.map(p=>p.x),zs=pts.map(p=>p.z)
    for(let j=Math.floor((Math.min(...zs)-pad)*10);j<=Math.floor((Math.max(...zs)+pad)*10);j++)
      for(let i=Math.floor((Math.min(...xs)-pad)*10);i<=Math.floor((Math.max(...xs)+pad)*10);i++){
        const k=j*50000+i
        if(!cells.has(k))cells.set(k,{plots:[],yards:[]})
        const v=cells.get(k)!
        if(plot)v.plots.push(plot)
        if(yard)v.yards.push(yard)
      }
  }
  for(const farm of areas){
    if(farm.track.length>1)visit(farm.track,.042,undefined,farm)
    for(const plot of farm.plots)visit(plot.corners,0,plot)
  }
  return (x:number,z:number)=>{
    const cell=cells.get(Math.floor(z*10)*50000+Math.floor(x*10))
    if(!cell)return
    const p={x,z}
    for(const farm of cell.yards)if((farm.yard&&distance(p,farm.yard)<.035)||onTrack(p,farm.track[0],farm.track[1],.0036))return 'yard'
    for(const plot of cell.plots)if(inPlot(p,plot.corners))return plot.crop
  }
}

/** Interior bands used to place orchard trees and crop rows within a field. */
export function plotPoint(plot:Plot,i:number,j:number,steps:number,rows:number){
  return pointOn(plot.corners,mix(.076,.924,(i+.5)/steps),mix(.064,.936,(j+.5)/rows))
}


export type Homestead=Point&{yaw:number;width:number;depth:number;height:number;seed:number;type:'farmhouse'|'barn'|'store'}
export function homestead(farm:Farm):Homestead[] {
  if(!farm.yard)return []
  const yard=farm.yard,rng=random(farm.seed+3305)
  const yaw=farm.heading
  const buildings:Homestead[]=[]
  function place(type:Homestead['type'],x:number,z:number,angle:number,w:number,d:number,h:number){
    const p={x:yard.x+(x*Math.cos(yaw)+z*Math.sin(yaw))/1000,z:yard.z+(z*Math.cos(yaw)-x*Math.sin(yaw))/1000}
    if(corridor(p.x,p.z,true,.018)||corridor(p.x,p.z,false,.011))return
    buildings.push({...p,yaw:yaw+angle,width:w,depth:d,height:h,type,seed:Math.floor(rng()*2147483647)})
  }
  place('farmhouse',0,-11,0,10.5+rng()*4,7.2+rng()*2,3.82+rng()*1.17)
  place('barn',-14.5,5,Math.PI/2,14+rng()*6,8.8,5.51)
  if(rng()<.31||farm.detail)place('store',12,5,-Math.PI/2,8,5.72,3.1)
  return buildings
}
/** An oriented footprint, expanded by the walker's clearance. Segment checks
 * prevent diagonal moves jumping right across a corner of a building. */
export function crossesBuilding(b:Point&{yaw:number;width:number;depth:number},x:number,z:number,x1=x,z1=z,pad=.28){
  const u=(x-b.x)*1000,v=(z-b.z)*1000
  const c=Math.cos(b.yaw),s=Math.sin(b.yaw)
  const a=u*c-v*s,h=v*c+u*s,w=b.width*.5+pad,d=b.depth*.5+pad
  if(x===x1&&z===z1)return Math.abs(a)<w&&Math.abs(h)<d
  const dx=(x1-x)*500,dz=(z1-z)*500
  const i=dx*c-dz*s,j=dz*c+dx*s
  return Math.abs(a+i)<w+Math.abs(i)&&Math.abs(h+j)<d+Math.abs(j)&&
    Math.abs(a*j-h*i)<w*Math.abs(j)+d*Math.abs(i)
}
export function farmCollision(buildings:Homestead[],x:number,z:number){
  return buildings.some(b=>Math.abs(x-b.x)<.015&&Math.abs(z-b.z)<.015&&crossesBuilding(b,x,z))
}

/** Keep complete plots where they intersect the export, and keep any track
 * that crosses its edge even when its farm lies outside the exported area. */
export function farmWindow(world:World,centre:Point,width:number) {
  const overlaps=(points:Point[],pad=0)=>{
    const r=width*.5+pad
    return points.some(p=>p.x<=centre.x+r)&&points.some(p=>p.x>=centre.x-r)&&
      points.some(p=>p.z<=centre.z+r)&&points.some(p=>p.z>=centre.z-r)
  }
  return farms(world,centre.x,centre.z,width*.5+.39).flatMap(f=>{
    const plots=f.plots.filter(plot=>overlaps(plot.corners))
    const yard=f.yard&&overlaps([f.yard],.035)?f.yard:undefined
    const track=yard||overlaps(f.track,.004)?f.track:[]
    if(!yard&&!track.length&&!plots.length)return []
    const buildings=yard?homestead(f).filter(b=>overlaps([b],Math.hypot(b.width,b.depth)*.0005+.001)):[]
    return [{...f,plots,yard,track,buildings}]
  })
}
