import { clamp, DEG, type Point } from './math'
import { SIZE } from './catalog'

/** Each Natural Earth shape uses its own ellipsoidal Lambert azimuthal
 * equal-area projection. Coordinates are packed in hundredths of a km. */
export interface Outline {
  id:string
  name:string
  region:string
  aliases:string
  width:number
  height:number
  area:number
  rings:number[][]
  icon?:string
}
export interface Overlay extends Point {
  outline:Outline
  angle:number
  opacity:number
  color:string
  placing:boolean
}
export const favourites=['USA','US-CA','FRA','GBR']
const normalise=(text:string)=>text.toLowerCase().normalize('NFD').replace(/\p{Mark}/gu,'').replace(/[^a-z0-9]+/g,' ').trim()

export function findOutlines(data:Outline[],input:string) {
  const q=normalise(input)
  if(!q)return data
  const rank=(o:Outline)=>{
    const name=normalise(o.name),code=normalise(o.id),alias=normalise(o.aliases)
    if(q===name||q===code)return 0
    if(alias.split(' ').includes(q))return 1
    if(name.startsWith(q))return 2
    if(name.includes(q))return 3
    if(alias.includes(q)||code.startsWith(q))return 4
    return normalise(o.region)===q?5:6
  }
  return data.map(o=>({o,score:rank(o)})).filter(x=>x.score<6).sort((a,b)=>a.score-b.score).map(x=>x.o)
}
/** Rotation and translation are the only permitted transforms. */
export function outlinePoints(o:Overlay):Point[][] {
  const c=Math.cos(o.angle*DEG)/100,s=Math.sin(o.angle*DEG)/100
  return o.outline.rings.map(r=>{
    const ring:Point[]=[]
    for(let i=0;i<r.length;i+=2) ring.push({x:o.x+c*r[i]-s*r[i+1],z:o.z+s*r[i]+c*r[i+1]})
    return ring
  })
}
export function outlineBounds(o:Overlay) {
  let left=Infinity,top=Infinity,right=-Infinity,bottom=-Infinity
  for(const ring of outlinePoints(o))for(const p of ring) {
    left=Math.min(left,p.x);right=Math.max(right,p.x)
    top=Math.min(top,p.z);bottom=Math.max(bottom,p.z)
  }
  return {left,top,right,bottom,width:right-left,height:bottom-top}
}
export function contains(o:Overlay,p:Point) {
  const c=Math.cos(o.angle*DEG)*100,s=Math.sin(o.angle*DEG)*100
  const x=(p.x-o.x)*c+(p.z-o.z)*s,z=(p.z-o.z)*c-(p.x-o.x)*s
  let inside=false
  for(const r of o.outline.rings) {
    for(let i=0,j=r.length-2;i<r.length;j=i,i+=2){
      if((r[i+1]>z)!==(r[j+1]>z)&&x<r[i]+(z-r[i+1])*(r[j]-r[i])/(r[j+1]-r[i+1]))inside=!inside
    }
  }
  return inside
}
export const colors=['#7ceaf5','#ffcf74','#edaaff','#b8fa85']
export function overlay(outline:Outline,at:Point,q=new URLSearchParams()):Overlay {
  const read=(key:string,fallback:number,min:number,max:number)=>{
    const value=Number(q.get(key))
    return q.has(key)&&Number.isFinite(value)?clamp(value,min,max):fallback
  }
  return {outline,placing:true,x:read('east',at.x,0,SIZE),z:read('south',at.z,0,SIZE),
    angle:read('turn',0,-180,180),opacity:read('fill',21,0,65),color:colors[Math.round(read('color',0,0,colors.length-1))]}
}
export function overlayLink(o:Overlay,paths:string[]) {
  const params=new URLSearchParams({compare:o.outline.id,east:o.x.toFixed(4),south:o.z.toFixed(4),
    turn:String(o.angle),fill:String(o.opacity),color:String(colors.indexOf(o.color))})
  if(paths.length)params.set('routes',paths.join(','))
  return params.toString()
}
