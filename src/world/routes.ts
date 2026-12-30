import stories from '../../data/book-routes.json'
import { interiors } from './interiors'
import { getPlace } from './catalog'
import { along, closest, paths } from './paths'
import { clamp, distance, length, samplePath, type Point } from './math'

type Mode='ride'|'boat'|'underground'|'air'
interface Stop {
  at:string
  date:string
  note:string
  until?:string
  via?:string|number[][]
  mode?:Mode|string
}
interface Story {
  id:string;name:string;company:string;book:string;color:string;description:string;stops:Stop[]
}
const months=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec']
export function dateLabel(date:string){
  const m=date.match(/^(~?)(\d{4})-(\d{2})-(\d{2})$/)
  return m?(m[1]?'Around ':'')+Number(m[4])+' '+months[+m[3]-1]+' '+m[2]:date
}
// A window on the Shire calendar. February has thirty days, including the
// 29th and 30th on which the journeys through Fangorn diverge.
export const lastDay=30
export function splitDay(date:string) {
  const m=date.match(/^~?3019-0([23])-(\d\d)$/)
  if(!m)return -1
  return Math.max(-1,Number(m[2])+(m[1]==='3'?30:0)-25)
}
export function splitDate(day:number) {
  const i=Math.floor(day+1e-8)
  return (i<6?(25+i)+' February':(i-5)+' March')+' 3019'
}
function onWay(a:Point,b:Point,name:string) {
  const way=paths.find(w=>w.name===name)
  if(!way)throw Error('Missing way '+name)
  const pts=way.points
  function nearest(p:Point) {
    let low=Infinity,point=pts[0],edge=0
    for(let i=0;i<pts.length-1;i++) {
      const q=closest(pts[i],pts[i+1],p)
      const d=distance(q,p)
      if(d<low){low=d;point=q;edge=i}
    }
    return {edge,point,offset:low}
  }
  const start=nearest(a),end=nearest(b),reverse=start.edge>end.edge
  const left=reverse?end:start,right=reverse?start:end
  const mid=[left.point,...pts.slice(left.edge+1,right.edge+1),right.point]
  if(reverse)mid.reverse()
  return {points:[a,...mid,b],links:[start.offset,end.offset]}
}
function storyPlace(id:string){
  const p=getPlace(id)
  if(id!=='mount-doom')return p
  const chamber=interiors[id]
  return {...p,x:p.x+chamber.x*.001,z:p.z+chamber.z*.001}
}
function itinerary(story:Story) {
  let total=0
  const stops=story.stops.map((s,i)=>{
    const destination=storyPlace(s.at)
    const prior=story.stops[i-1]
    const origin=i?storyPlace(prior.at):destination
    const way=typeof s.via==='string'?s.via:''
    const routed=way?onWay(origin,destination,way):undefined
    const via=Array.isArray(s.via)?s.via.map(([x,z])=>({x,z})):[]
    const route=i?(routed?.points??[origin,...via,destination]):[destination]
    const line=along(route.filter((p,i)=>!i||distance(p,route[i-1])>.00000001),1.8)
    const km=length(line)
    const offset=total
    total+=km
    const day=splitDay(s.date)
    const depart=s.until?splitDay(s.until):day
    return {...s,day,depart,place:destination,line,km,offset,total,way,
      label:dateLabel(s.date),estimated:!way,links:routed?.links??[]}
  })
  const line=stops.flatMap(s=>s.line)
  return {...story,stops,line,total}
}
export const routes=stories.map(itinerary)
export type BookRoute=typeof routes[number]
export const routeEndpoints=(r:BookRoute)=>r.stops[0].place.name+' → '+r.stops.at(-1)!.place.name
export const routeIndex=new Map(routes.map(r=>[r.id,r]))
export const splitRoutes=routes.filter(r=>r.stops[0].day>=0||r.id==='fellowship')
export const startingRoutes=['fellowship','frodo-and-sam','three-hunters','merry-and-pippin','grey-company','gandalf-and-pippin']
export function journeyAt(r:BookRoute,km:number) {
  km=clamp(km,0,r.total)
  const i=Math.max(1,r.stops.findIndex(s=>s.total>=km))
  const stop=r.stops[i]
  return {position:samplePath(stop.line,km-stop.offset),index:km<stop.total-.00001?i-1:i,leg:i}
}
/** Keep the full-route pace on long legs, but allow time to see short ones.
 * Land exactly on the next stop even when a render takes longer than usual. */
export function advanceJourney(r:BookRoute,km:number,dt:number) {
  const next=r.stops.find(s=>s.total>km)
  if(!next)return r.total
  const speed=Math.min(r.total/clamp(r.total/24,25,80),next.km/5)
  return Math.min(next.total,km+dt*speed)
}
export interface Track {
  route:BookRoute; km:number;position:Point; index:number;leg:number; finished:boolean
}
export function track(r:BookRoute,km:number):Track {
  return {route:r,km,...journeyAt(r,km),finished:km>=r.total}
}
/** Interpolate only between dated observations. Stay at a stop until its
 * recorded departure. A line remains visible after its party joins another. */
export function onDay(r:BookRoute,day:number):Track|undefined {
  if(!splitRoutes.includes(r))return
  const cs=r.stops
  const first=r.id==='fellowship'?cs.length-1:0
  if(day<cs[first].day)return
  for(let i=first+1;i<cs.length;i++) {
    const prev=cs[i-1],next=cs[i]
    if(day>=next.day)continue
    const alpha=clamp((day-prev.depart)/Math.max(.01,next.day-prev.depart))
    return track(r,prev.total+next.km*alpha)
  }
  const result=track(r,r.total)
  result.finished=day>=cs.at(-1)!.depart
  return result
}
export function travelled(s:Track){
  const stops=s.route.stops, last=stops[s.leg]
  const part=[last.line[0]]
  let n=0
  for(let i=1;i<last.line.length;i++) {
    n+=distance(last.line[i-1],last.line[i])
    if(n>s.km-last.offset)break
    part.push(last.line[i])
  }
  part.push(s.position)
  return part
}
export function routeData(r:BookRoute) {
  return {
    id:r.id,book:r.book,name:r.name,company:r.company,description:r.description,
    distanceKm:r.total,accuracy:'An interpretation of the books, with interpolated paths and approximate dates marked by ~.',
    stops:r.stops.map(s=>({id:s.at,name:s.place.name,date:s.date,until:s.until,mode:s.mode??'on foot',note:s.note,
      via:s.way||undefined,estimated:s.estimated,legKm:s.km,distanceKm:s.total,
      points:s.line.map(p=>[Number(p.x.toFixed(6)),Number(p.z.toFixed(6))])}))
  }
}
