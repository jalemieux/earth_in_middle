import { index, getPlace } from '../catalog'
import { between, distance, type Point } from '../math'
import { closest } from '../paths'
import { connections, roads } from './roads'
import { Frontier } from './heap'
import { watersBetween } from './geometry'
import { Grid, movements } from './grid'
import type { Kind, Stop } from './types'

export interface Run {
  title:string
  kind:Kind
  estimated?:boolean
  points:Point[]
}
type Way={title:string;kind:Kind;penalty:number;estimated?:boolean}
type Edge={to:number;way:number;cost:number}
type Vertex=Point&{height:number;tunnel:boolean}
const terrain:Way={title:'Cross country',kind:'footpath',penalty:1}
const volcano=getPlace('mount-doom')
const mine=getPlace('moria')
const edoras=getPlace('edoras')
const citadel=getPlace('minas-tirith')
const key=(p:Point)=>Math.round(p.x*1e6)+':'+Math.round(p.z*1e6)
const access=(s:Stop)=>!!s.id&&index.has(s.id)&&['crossing','gate','town','harbour','landmark','ruin','waterfall','refuge','inn','city','landing','tower'].includes(index.get(s.id)!.kind)

/** Link precise road vertices and a terrain grid in a single graph. All
 * edges are bidirectional, with distinct uphill and downhill travel costs. */
export class Search {
  private extras:Vertex[]=[]
  private links=new Map<number,Edge[]>()
  private nodes=new Map<string,number>()
  private ways:Way[]=[terrain]
  private start:number
  private goal:number
  private ordinary:number
  private finishPoint:Point
  constructor(private grid:Grid,origin:Stop,end:Stop){
    this.ordinary=grid.size
    this.finishPoint=end
    const tunnels=grid.prefs.passages
    for(const way of roads){
      if(!grid.overlaps(way.bounds))continue
      const dead=way.name==='Paths of the Dead'
      if(dead&&!tunnels&&![origin.id,end.id].includes('paths-of-the-dead'))continue
      const kind=dead?'passage':way.rank===3?'trail':'road'
      this.addWay({title:way.name,kind,estimated:way.estimated,penalty:dead?1.42:way.rank===3?1.33:way.rank===2?1.074:1},way.points)
    }
    for(const {title,kind,estimated,bounds,points} of connections){
      if(!grid.overlaps(bounds))continue
      if(kind==='passage'&&!tunnels&&![origin.id,end.id].some(id=>id==='moria'||id==='chamber-of-mazarbul'))continue
      if(kind==='ferry'&&grid.prefs.ferries===false)continue
      this.addWay({title,kind,estimated,penalty:kind==='passage'?1.5:1.27},points)
    }
    for(const {plan} of grid.local){
      const s=plan.site
      if(s.id==='minas-tirith'||s.id==='moria'||s.id==='erebor')continue // The gate roads already have individual names.
      for(const lane of plan.lanes){
        if(s.id==='caras-galadhon'&&lane.width!==3)continue
        if(s.id==='edoras'&&lane.width>4.1)continue
        const points=lane.points.map(v=>({x:s.x+v.x/1000,z:s.z+v.z/1000}))
        this.addWay({title:s.name+(plan.port?' quays':' lanes'),kind:'road',penalty:1.026},points)
      }
    }
    this.start=this.vertex(origin,origin.id==='cair-andros')
    this.goal=this.vertex(end,end.id==='cair-andros')
    const attach=(s:Point,i:number)=>{
      if(this.links.has(i))return
      let d=grid.step*.87,junction:Point|undefined,a=0,b=0,way=0
      for(const [node,edges] of this.links){
        if(node<this.ordinary)continue
        const p=this.point(node)
        if(distance(p,s)>3.2*grid.step+.02)continue
        for(const edge of edges) {
          if(!edge.way||['passage','ferry'].includes(this.ways[edge.way].kind))continue
          const q=closest(p,this.point(edge.to),s),k=distance(q,s)
          if(k<d && (k<.00001||!watersBetween(q,s).length&&!grid.throughBuilding(q,s))){
            junction=q;a=node;b=edge.to;way=edge.way;d=k
          }
        }
      }
      if(junction){
        const v=this.vertex(junction)
        this.connect(a,v,way)
        this.connect(v,b,way)
        this.connect(i,v,0)
      }
    }
    for(const track of grid.farmTracks){
      // The junction can lie between road vertices. Split the road here so
      // the dirt track meets it without an artificial cross-country detour.
      const entry=track[1]
      if(grid.inBounds(entry))attach(entry,this.vertex(entry))
      this.addWay({title:'Farm track',kind:'trail',penalty:1.19},track)
    }
    if(origin.id!=='cair-andros')attach(origin,this.start)
    if(end.id!=='cair-andros')attach(end,this.goal)
    for(let i=0;i<this.extras.length;i++){
      const id=this.ordinary+i
      const v=this.extras[i]
      const stop=id===this.start?origin:id===this.goal?end:undefined
      if(v.tunnel||stop?.id==='cair-andros')continue
      // Do not connect a gate to the tier below it through a wall. Only
      // the foot of the approach ramp opens onto the surrounding plain.
      if(this.links.has(id)&&(distance(citadel,v)<.4279||distance(edoras,v)<.051||v.z<mine.z-.00001&&distance(mine,v)<.23))continue
      // A regional grid cell spans whole switchbacks. Connect to the
      // traversable ash road outside the steep cone, or use the fine mesh
      // for a short hike where the actual rock faces can be resolved.
      if(grid.step>=.025&&(!stop||stop.id==='mount-doom')&&distance(volcano,v)<Math.min(2.19,.91+grid.step*1.6))continue
      const near=grid.nearby(v,stop?2:1)
      const reach=grid.step*(stop?(access(stop)?2.38:1.54):1.07)
      for(const j of near){
        const p=grid.point(j),d=distance(v,p)
        if(d>reach||grid.cellPrice(j)<0)continue
        if(d>.00001&&(watersBetween(v,p).length||grid.throughBuilding(v,p)))continue
        if(d>0&&Math.abs(v.height-grid.altitude(j))>Math.max(6,d*458)&&!stop)continue
        this.connect(id,j,0,!stop&&this.grid.prefs.roads?Math.min(7,grid.step*14):0)
      }
    }
  }
  private point(i:number):Point {
    return i>=this.ordinary?this.extras[i-this.ordinary]:this.grid.point(i)
  }
  private elevation(i:number) {
    return i>=this.ordinary?this.extras[i-this.ordinary].height:this.grid.altitude(i)
  }
  private vertex(p:Point,tunnel=false){
    const k=key(p)
    const existing=this.nodes.get(k)
    if(existing!==undefined){
      if(!tunnel)this.extras[existing-this.ordinary].tunnel=false
      return existing
    }
    const id=this.ordinary+this.extras.length
    const {x,z}=p
    const h=this.grid.world.sampleLevel(x,z,this.grid.res.level)
    this.nodes.set(k,id)
    this.extras.push({x,z,height:Math.max(0,h),tunnel})
    return id
  }
  private connect(u:number,v:number,way:number,transfer=0) {
    if(u===v)return
    const d=distance(this.point(u),this.point(v))
    const h=this.elevation(v)-this.elevation(u)
    const w=this.ways[way]
    const field=this.grid.prefs.roads?2.26:1.51
    const factor=way?w.penalty:field
    const vertical=w.kind==='passage'||w.kind==='ferry'?0:Math.min(Math.abs(h),d*250)
    const common=Math.max(1e-7,d*factor+vertical*.003+transfer)
    if(!this.links.has(u))this.links.set(u,[])
    if(!this.links.has(v))this.links.set(v,[])
    this.links.get(u)!.push({to:v,cost:common+(h>0?vertical*.005:0),way})
    this.links.get(v)!.push({to:u,cost:common+(h<0?vertical*.005:0),way})
  }
  private addWay(meta:Way,points:Point[]){
    const idx=this.ways.push(meta)-1
    const grid=this.grid,gap=grid.step
    const passage=meta.kind==='passage'||meta.kind==='ferry'
    let previous=-1
    for(let j=1;j<points.length;j++){
      const a=points[j-1],b=points[j]
      if(!grid.overlaps([Math.min(a.x,b.x),Math.min(a.z,b.z),Math.max(a.x,b.x),Math.max(a.z,b.z)])){
        previous=-1;continue
      }
      const n=Math.max(1,Math.ceil(distance(a,b)/(passage?1.5:Math.max(.006,gap*1.26))))
      for(let k=0;k<=n;k++){
        const p=k===0?a:k===n?b:between(a,b,k/n)
        if(!grid.inBounds(p)){previous=-1;continue}
        const i=this.vertex(p,passage&&!(j===1&&k===0)&&!(j===points.length-1&&k===n))
        if(previous>=0&&previous!==i&&!grid.throughBuilding(this.point(previous),p))this.connect(previous,i,idx)
        previous=i
      }
    }
  }
  private smooth(path:Point[]) {
    if(path.length<3)return path
    const grid=this.grid
    const out=[path[0]]
    for(let i=0;i<path.length-1;){
      const a=path[i]
      let j=Math.min(path.length-1,i+5)
      for(;j>i+1;j--){
        const b=path[j]
        if(!grid.clear(a,b))continue
        let ok=true
        for(let u=i+1;u<j;u++)if(distance(path[u],closest(a,b,path[u]))>grid.step*.52){ok=false;break}
        if(ok)break
      }
      out.push(path[j])
      i=j
    }
    // Ease turns where there is room, keeping the endpoints fixed.
    const result=[out[0]]
    for(let i=1;i<out.length-1;i++){
      const p=out[i],a=between(p,out[i-1],.18),b=between(p,out[i+1],.18)
      if(grid.clear(a,b))result.push(a,between(p,between(a,b,.5),.5),b)
      else result.push(p)
    }
    result.push(out.at(-1)!)
    return result
  }
  find():Run[]|undefined {
    const grid=this.grid,n=grid.size+this.extras.length
    const costs=new Float64Array(n).fill(Infinity)
    const from=new Int32Array(n),which=new Uint16Array(n),done=new Uint8Array(n)
    const queue=new Frontier()
    const w=grid.width,h=grid.height,m=grid.size
    const tx=this.finishPoint.x,tz=this.finishPoint.z
    const update=(i:number,j:number,cost:number,way=0)=>{
      if(done[j])return
      const g=costs[i]+cost
      if(g>=costs[j])return
      costs[j]=g;from[j]=i;which[j]=way
      const x=j<m?grid.x+j%w*grid.step:this.extras[j-m].x
      const z=j<m?grid.z+((j/w)|0)*grid.step:this.extras[j-m].z
      queue.push(j,g+Math.sqrt((x-tx)**2+(z-tz)**2))
    }
    queue.push(this.start,0)
    costs[this.start]=0
    while(queue.length){
      const i=queue.pop()
      if(i===this.goal)break
      if(done[i])continue
      done[i]=1
      const adjacent=this.links.get(i)
      if(adjacent)for(const e of adjacent)update(i,e.to,e.cost,e.way)
      if(i>=m)continue
      const u=i%w,v=(i/w)|0,cuts=grid.mask(i)
      for(let k=0;k<8;k++){
        if(cuts&(1<<k))continue
        const [dx,dz]=movements[k]
        if(u+dx<0||u+dx>=w||v+dz<0||v+dz>=h)continue
        const j=i+grid.offsets[k]
        if(done[j]||grid.cellPrice(j)<0)continue
        if(dx&&dz&&(grid.cellPrice(i+dx)<0||grid.cellPrice(i+dz*w)<0))continue
        update(i,j,grid.grade(i,j,grid.norms[k]))
      }
    }
    if(!Number.isFinite(costs[this.goal]))return
    const chain:number[]=[]
    for(let i=this.goal;i!==this.start;i=from[i])chain.push(i)
    chain.push(this.start)
    chain.reverse()
    const runs:Run[]=[]
    for(let i=1;i<chain.length;i++){
      const w=this.ways[which[chain[i]]]
      const a=this.point(chain[i-1]),b=this.point(chain[i])
      if(distance(a,b)<.0000001)continue
      let last=runs.at(-1)
      if(!last||last.title!==w.title){
        last={title:w.title,kind:w.kind,estimated:w.estimated,points:[{x:a.x,z:a.z}]}
        runs.push(last)
      }
      last.points.push({x:b.x,z:b.z})
    }
    // Nearly parallel tracks can meet twice in a few metres. Keep the
    // geometry but avoid telling someone to leave and immediately rejoin
    // the same path when the shared stretch is shorter than a junction.
    for(let i=runs.length-2;i>0;i--){
      const a=runs[i-1],b=runs[i],c=runs[i+1]
      if(a.title===c.title&&['road','trail'].includes(a.kind)&&['road','trail'].includes(b.kind)&&
        b.points.reduce((d,p,k)=>k?d+distance(p,b.points[k-1]):0,0)<Math.min(.1,grid.step*.22)){
        a.points.push(...b.points.slice(1),...c.points.slice(1))
        runs.splice(i,2)
        i--
      }
    }
    for(const run of runs)if(run.kind==='footpath')run.points=this.smooth(run.points)
    return runs
  }
}
