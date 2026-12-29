import type { Point } from '../math'
import type { Patch } from '../refinement'

export const maxStops=6
export interface Stop extends Point {name:string;id?:string}
export interface Preferences {
  roads:boolean
  ferries?:boolean
  passages:boolean
}
export interface Request {
  stops:Stop[]
  prefs:Preferences
  patches?:Patch[]
}
export type Kind='road'|'trail'|'passage'|'footpath'|'ferry'
export interface Section {
  /** When a street ends at a named gate, guide to the end of this leg. */
  destination?:string
  title:string
  kind:Kind
  estimated?:boolean
  points:Point[]
  start:number
  end:number
  km:number
  hours:number
  climb:number
  descent:number
  via:string[]
  crossings:string[]
  leg:number
}
export interface Sample extends Point {
  at:number
  height:number
}
export interface Directions {
  stops:Stop[]
  prefs:Preferences
  sections:Section[]
  km:number
  hours:number
  climb:number
  descent:number
  roadKm:number
  pathKm:number
  approachKm:number
  samples:Sample[]
  stopKm:number[]
}
export type Result={directions:Directions}|{error:string}

/** Project onto the actual polyline. The range to a turn is measured along
 * that line, even on long bends with widely spaced elevation samples. */
export function nearestOnRoute(route:Directions,p:Point,previous?:number){
  const samples=route.samples
  let at=0,best=Infinity
  for(let i=1;i<samples.length;i++){
    const a=samples[i-1],b=samples[i]
    const dx=b.x-a.x,dz=b.z-a.z
    const u=p.x-a.x,v=p.z-a.z
    const k=Math.max(0,Math.min(1,(u*dx+v*dz)/(dx*dx+dz*dz||1)))
    const d=(u-k*dx)**2+(v-k*dz)**2
    if(d>best+1e-9)continue
    const next=a.at+k*(b.at-a.at)
    if(previous!==undefined&&Math.abs(d-best)<=1e-9&&Math.abs(previous-at)<Math.abs(previous-next))continue
    best=d
    at=next
  }
  const section=route.sections.find(s=>at<s.end)??route.sections.at(-1)!
  return {at,offset:Math.sqrt(best),section}
}

export function routePoint(route:Directions,km:number) {
  const p=route.samples
  let min=0,max=p.length-1
  while(max-min>1) {
    const mid=(max+min)>>1
    if(p[mid].at<=km)min=mid
    else max=mid
  }
  const a=p[min],b=p[max]
  const k=Math.max(0,Math.min(1,(km-a.at)/(b.at-a.at||1)))
  return {x:a.x+(b.x-a.x)*k,z:a.z+(b.z-a.z)*k,height:a.height+(b.height-a.height)*k}
}
