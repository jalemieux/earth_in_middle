import { treeWays,fletFloor } from '../lorien'
import { deepRoad, mountainFloor } from '../erebor'
import { hallSurface,goldenRoad } from '../rohan'
import { hallDeck,hallRoute } from '../khazad'
import { cityLevel,cityRoad,cityStreet,cityStreets } from '../citadel'
import { getPlace, index, inWorld, places } from '../catalog'
import { farms, homestead, crossesBuilding } from '../countryside'
import { obstructed } from '../motion'
import { planSite } from '../settlement'
import { between, clamp, distance, length, mix, type Point } from '../math'
import { along } from '../paths'
import type { World } from '../terrain'
import { Grid, scales } from './grid'
import { Search, type Run } from './search'
import { watersBetween } from './geometry'
import type { Directions, Request, Section, Stop } from './types'

import { mapStop } from './links'
import { maxStops } from './types'
const passages=new Set(['paths-of-the-dead','moria','chamber-of-mazarbul'])
const namedWater=new Set(['sea-of-rhun','sea-of-nurnen','long-lake','lake-evendim','mirrormere','nen-hithoel'])
const pointName=(s:Stop)=>s.id&&index.has(s.id)?getPlace(s.id).name:s.name
/** A pin picked on a roof should lead to a walkable entrance. Inspect the
 * loaded plan before trying successively coarser grids, which omit buildings. */
function approach(world:World,p:Stop):Stop{
  if(p.id)return p
  const city=getPlace('minas-tirith')
  if(distance(city,p)<.351){
    const lane=cityStreet((p.x-city.x)*1000,(p.z-city.z)*1000,true)!
    return {x:city.x+lane.x*.001,z:city.z+lane.z*.001,name:'Minas Tirith street'}
  }
  for(const farm of farms(world,p.x,p.z,.02)){
    if(!farm.yard||distance(p,farm.yard)>.033)continue
    for(const b of homestead(farm)){
      const d=(b.depth*.5+1.1)/1000
      const door={x:b.x+Math.sin(b.yaw)*d,z:b.z+Math.cos(b.yaw)*d}
      if(!crossesBuilding(b,p.x,p.z)&&distance(p,door)>.0007)continue
      return {...door,name:b.type==='farmhouse'?'Farmhouse entrance':b.type==='barn'?'Barn entrance':'Store entrance'}
    }
  }
  for(const site of world.sites){
    if(distance(site,p)>.74)continue
    const plan=planSite(site)
    const x=(p.x-site.x)*1000,z=(p.z-site.z)*1000
    if(!obstructed(plan,x,z))continue
    for(const b of plan.buildings){
      if(distance({x,z},b)>Math.max(b.width,b.depth))continue
      if(!crossesBuilding({...b,x:site.x+b.x/1000,z:site.z+b.z/1000},p.x,p.z,p.x,p.z,.4))continue
      const front=b.type==='smial'?b.width*.41:b.depth*.5
      for(const sign of [1,-1]){
        const dx=b.x+Math.sin(b.yaw)*sign*(front+1.3),dz=b.z+Math.cos(b.yaw)*sign*(front+1.3)
        if(!obstructed(plan,dx,dz))return {x:site.x+dx*.001,z:site.z+dz*.001,name:site.name+' entrance'}
      }
    }
    throw Error('This pin is inside a wall or structure. Move it to a nearby path or gateway.')
  }
  return p
}
function placeOnLand(s:Stop,world:World){
  if(!inWorld(s))throw Error('Choose a point inside the mapped world.')
  if(s.id&&['himling','tol-fuin','tolfalas'].includes(s.id))throw Error(s.name+' is an island with no mapped crossing. Choose a destination on the mainland.')
  if(s.id&&index.has(s.id)&&!namedWater.has(s.id)){
    const place=getPlace(s.id)
    if(place.kind!=='river'&&place.kind!=='sea'&&place.kind!=='lake')return
  }
  const elevation=world.height(s.x,s.z)
  if(s.id&&namedWater.has(s.id)||world.environment(s.x,s.z,elevation).biome==='Open water'){
    throw Error(pointName(s)+' is on open water. Choose a landing or a point on shore for a walking route.')
  }
}
function describe(world:World,run:Run,next:Directions,leg:number,level:number) {
  const path=run.points
  const km=length(path)
  const tunnel=run.kind==='passage'||run.kind==='ferry'
  const cross=run.kind==='footpath'
  const start=next.km
  const via=new Set<string>(),crossings=new Set<string>()
  const a=next.stops[leg],b=next.stops[leg+1]
  let hours=run.kind==='ferry'?.25:0,climb=0,descent=0
  for(let i=0;i<path.length;i++){
    const p=path[i]
    if(i||!next.sections.length)for(const place of places) {
      if(place.id===a.id||place.id===b.id)continue
      const x=place.walkApproach?.[0]??place.x,z=place.walkApproach?.[1]??place.z
      if(Math.abs(x-p.x)<.000001&&Math.abs(z-p.z)<.000001)via.add(place.name)
    }
    if(i&&!tunnel)for(const id of watersBetween(path[i-1],p))crossings.add(getPlace(id).name)
  }
  // The clock is a hiking estimate. Vertical cost uses a filtered grade so
  // microrelief and little dips alongside the road do not count as climbs.
  const city=cityStreets.some(v=>v.name===run.title)?getPlace('minas-tirith'):undefined
  const golden=goldenRoad.some(v=>v.name===run.title)?getPlace('edoras'):undefined
  const mountain=deepRoad.some(v=>v.name===run.title)?getPlace('erebor'):undefined
  const mountainY=mountain?world.height(mountain.x,mountain.z):0
  const talan=treeWays.some(v=>v.name===run.title)?getPlace('caras-galadhon'):undefined
  const wood=talan?world.sampler(talan.x-1,talan.z-1,2):undefined
  const treeY=talan?world.height(talan.x,talan.z):0
  const sampleStep=talan?.0008:(city||golden||mountain)?.0018:clamp(km/78,.003,1.2)
  const pts=along(path,sampleStep)
  const volcano=getPlace('mount-doom')
  const peak=run.title==='Road to Orodruin'?world.sampler(volcano.x-6,volcano.z-6,12):undefined
  const cityY=city?world.height(city.x,city.z):0
  const hall=hallRoute.some(v=>v.name===run.title)?getPlace('moria'):undefined
  const mineY=hall?world.height(hall.x,hall.z)+hallDeck:0
  const baseY=golden?world.height(golden.x,golden.z):0
  const hill=golden?world.sampler(golden.x-1,golden.z-1,2):undefined
  const elevation=(p:Point)=>{
    if(talan&&wood)return treeY+fletFloor((p.x-talan.x)*1000,(p.z-talan.z)*1000,wood(p.x,p.z)-treeY,
      (x,z)=>wood(talan.x+x/1000,talan.z+z/1000)-treeY)
    if(mountain)return mountainY+(mountainFloor((p.x-mountain.x)*1000,(p.z-mountain.z)*1000)??0)
    if(hall)return mineY
    if(city)return cityY+(cityLevel((p.x-city.x)*1000,(p.z-city.z)*1000)??0)
    if(golden&&hill){
      const floor=hallSurface((p.x-golden.x)*1000,(p.z-golden.z)*1000,
        (x,z)=>hill(golden.x+x*.001,golden.z+z*.001)-baseY)
      return floor!==undefined?floor+baseY:hill(p.x,p.z)
    }
    return Math.max(0,peak&&distance(p,volcano)<5.6?peak(p.x,p.z):
      level===2&&km<7?world.height(p.x,p.z):world.sampleLevel(p.x,p.z,level))
  }
  const lo=elevation(pts[0]),hi=elevation(pts.at(-1)!)
  const heights=pts.map(elevation)
  const samples=pts.map((p,i)=>{
    let h=heights[i]
    if(i&&i+1<heights.length)h=(heights[i-1]+2*h+heights[i+1])*.25
    return {x:p.x,z:p.z,height:h,at:start}
  })
  for(let i=0;i<samples.length;i++){
    const p=samples[i],prev=samples[i-1]
    const d=i?distance(prev,p):0
    if(i)p.at=prev.at+d
    if(tunnel)p.height=run.kind==='ferry'?Math.min(lo,hi):mix(lo,hi,(p.at-start)/km)
    if(i&&d>0){
      const dy=p.height-prev.height
      const env=world.environment(p.x,p.z,p.height)
      const speed=cross?3.4/(1+env.tree*.58+(env.marsh?.8:env.ash?.27:0)):
        run.kind==='ferry'?4:tunnel?2.9:run.kind==='trail'?3.8:4.7
      hours+=d/speed+Math.max(0,dy)/560+Math.max(0,-dy-65*d)/900
      climb+=Math.max(0,dy);descent+=Math.max(0,-dy)
    }
    if(i||!next.samples.length)next.samples.push(p)
  }
  const section:Section={...run,start,leg,km,hours,climb,descent,end:start+km,via:[...via],crossings:[...crossings]}
  const cityStep=city?cityRoad.findIndex(v=>v.name===run.title):-1
  if(city&&cityStep>=0){
    const i=cityStep
    const dest=hi>lo||hi===lo&&distance(path[0],city)>distance(path.at(-1)!,city)?i:i-1
    const end=cityRoad[i].points[dest===i?cityRoad[i].points.length-1:0]
    if(Math.hypot((path.at(-1)!.x-city.x)*1000-end.x,(path.at(-1)!.z-city.z)*1000-end.z)<.45)
      section.destination=cityRoad[dest]?.name??'Pelennor Fields'
  }
  next.km+=km
  next.hours+=hours;next.climb+=climb;next.descent+=descent
  if(cross)next.approachKm+=km
  else if(run.kind==='road')next.roadKm+=km
  else next.pathKm+=km
  next.sections.push(section)
}

export async function directions(world:World,job:Request):Promise<Directions>{
  if(!Array.isArray(job.stops)||job.stops.length<2||job.stops.length>maxStops)throw Error('Pick a start and a destination.')
  world.setPatches(job.patches??[])
  const input=job.stops.map(p=>p.id&&index.has(p.id)?mapStop(p):{x:p.x,z:p.z,name:p.name})
  if(!input.every(p=>inWorld(p)))throw Error('Choose a point inside the mapped world.')
  await Promise.all(input.map(p=>world.focus(p,2,1)))
  const stops=input.map(p=>approach(world,p))
  if(job.prefs.ferries===false&&stops.some(p=>p.id==='cair-andros'))throw Error('Cair Andros is an island. Allow local boats in Options to reach its landing.')
  const result:Directions={stops,prefs:job.prefs,sections:[],samples:[],stopKm:[0],km:0,hours:0,climb:0,descent:0,roadKm:0,pathKm:0,approachKm:0}
  for(const p of stops)placeOnLand(p,world)
  for(let leg=0;leg<stops.length-1;leg++){
    const a=stops[leg],b=stops[leg+1]
    const km=distance(a,b)
    if(km<.001)throw Error('Choose two different places. The stops at '+a.name+' and '+b.name+' coincide.')
    let found=false
    for(const res of scales(km)){
      if(res.level!==0){
        const centre=between(a,b,.5),radius=Math.max(Math.abs(a.x-b.x),Math.abs(a.z-b.z))*.5+res.margin+2
        await world.focus(centre,res.level,radius)
      }
      const grid=new Grid(world,a,b,res,job.prefs)
      const search=new Search(grid,a,b)
      const runs=search.find()
      if(!runs?.length)continue
      if(!job.prefs.passages&&!passages.has(a.id??'')&&!passages.has(b.id??'')&&runs.some(r=>r.kind==='passage'))continue
      for(const r of runs)describe(world,r,result,leg,res.level)
      result.stopKm.push(result.km)
      found=true
      world.trim(24)
      break
    }
    if(!found)throw Error('No walkable connection found from '+a.name+' to '+b.name+'. Try a nearby road, bridge or landing.')
  }
  return result
}
