import { fieldApproach } from './rohan'
import streets from '../../data/streets.json'
import reaches from '../../data/channels.json'
import places from '../../data/places.json'
import type { Point } from './math'
import { ascent,roadName } from './orodruin'

const byPoint=new Map(places.map(p=>[p.x+','+p.z,p]))
const channels:Record<string,typeof reaches.hobbiton>=reaches
export function northSouth(id:string){
  const c=channels[id]
  return !!c&&'south' in c&&c.south===true
}

/** Hand-placed approaches are in local metres, ordered outwards from the
 * gazetteer anchor. Both directions use the identical geometry. */
export function approach(name:string,coords:number[][]){
  const points:Point[]=[]
  for(const [i,[x,z]] of coords.entries()){
    const p=byPoint.get(x+','+z)
    if(!p){points.push({x,z});continue}
    if(p.id==='mount-doom'&&name===roadName){
      while(points.length&&Math.hypot(points.at(-1)!.x-x,points.at(-1)!.z-z)<4)points.pop()
      for(const step of ascent)points.push({x:x+step.x*.001,z:z+step.z*.001})
      continue
    }
    const stop=p.walkApproach?{x:p.walkApproach[0],z:p.walkApproach[1]}:{x,z}
    const road=streets.find(s=>s.site===p.id&&s.road===name)
    const channel=channels[p.id]
    const part=(side:'before'|'after')=>{
      const end=coords[i+(side==='before'?-1:1)]
      if(!end)return []
      const author=road?.[side]
      const leg=p.id==='edoras'&&name!=='Road to Dunharrow'&&author?[...fieldApproach,...author]:author
      if(leg)return leg.map(([dx,dz])=>({x:x+dx/1000,z:z+dz/1000}))
      if(!channel||p.id==='argonath')return []
      const vertical=northSouth(p.id)
      const d=vertical?end[0]-x:end[1]-z
      const len=(channel.halfWidth*1.73+28)/1000
      if(Math.abs(d)*1000<channel.halfWidth+channel.amplitude+channel.offset||Math.hypot(end[0]-x,end[1]-z)<len*2)return []
      // Offset reaches can have roads entirely on the near bank.
      if(channel.offset&&d<=0||channel.offset&&['hobbiton','rivendell'].includes(p.id))return []
      const s=len*Math.sign(d)+channel.offset/1000
      return [vertical?{x:x+s,z}:{x,z:z+s}]
    }
    points.push(...part('before').reverse(),stop,...part('after'))
  }
  return points
}

/** Clip the canonical road centrelines to a village before laying out its
 * gardens, structures and population. A road and its local continuation
 * must occupy the same ground, even far from the named anchor. */
type Road={category:string;points:Point[];width:number}
type Lane={points:Point[];width:number}
const local=new Map<string,Lane[]>()
export function streetLanes(site:Point&{id:string},roads:Road[]){
  const id=site.id+','+site.x+','+site.z
  const cached=local.get(id)
  if(cached)return cached.slice()
  const lanes:Lane[]=[]
  const {x,z}=site,r=.58
  for(const road of roads){
    if(road.category!=='road'||('id'in road&&road.id==='road-paths-of-the-dead'))continue
    let current:Point[]=[]
    const finish=()=>{
      if(current.length>1)lanes.push({width:Math.max(2.75,road.width*820),points:current})
      current=[]
    }
    for(let i=1;i<road.points.length;i++){
      const a=road.points[i-1],b=road.points[i]
      if(a.x<x-r&&b.x<x-r||a.x>x+r&&b.x>x+r||a.z<z-r&&b.z<z-r||a.z>z+r&&b.z>z+r)continue
      const dx=b.x-a.x,dz=b.z-a.z
      let start=0,end=1
      if(dx){
        start=Math.max(start,(x-a.x-Math.sign(dx)*r)/dx)
        end=Math.min(end,(x-a.x+Math.sign(dx)*r)/dx)
      }
      if(dz){
        start=Math.max(start,(z-a.z-Math.sign(dz)*r)/dz)
        end=Math.min(end,(z-a.z+Math.sign(dz)*r)/dz)
      }
      if(end<=start)continue
      const rel=(t:number)=>({x:(a.x-x+dx*t)*1000,z:(a.z-z+dz*t)*1000})
      if(!current.length)current.push(rel(start))
      current.push(rel(end))
      if(end<1)finish()
    }
    finish()
  }
  if(byPoint.has(site.x+','+site.z))local.set(id,lanes)
  return lanes.slice()
}
