import { clamp, mix, smooth, TAU, type Point } from './math'

/** A raised city with one approach through the southwest wall. The
 * reconstructed staircase and top gallery have one height per (x,z)
 * to keep hand walking, routes and portable elevation samples consistent. */
export const greatTree=5.58
export const landing=21.6
export const stairRadius=16
export const climbAngle=TAU*.75
export const fletSteps=144
// The last four sectors overlap the level bridge to the gallery. Reach
// full height at its leading edge, from anywhere across the stair width.
export const fletRisers=fletSteps-4
export const riserHeight=landing/fletRisers
export const stairAngle=climbAngle/fletSteps
export const wallRadius=168
export const wallGate=TAU*.875
export const ascentAt=(angle:number,r=stairRadius):[number,number]=>[Math.sin(angle)*r,Math.cos(angle)*r]
const outer=Array.from({length:49},(_,i)=>ascentAt(i*climbAngle/48))
const gallery=Array.from({length:17},(_,i)=>ascentAt(-(1+i/16)*TAU/4,10.3))
export const treeWays=[
  {name:'Southwest gate',points:[[-142,142],[-124,124],[-114,114],[-88,88]]},
  {name:'Mallorn way',points:[[-88,88],[-64,64],[-41,41],[-25,30],[-12,24],[-5,23],[0,22],[0,19],[0,16]]},
  {name:'Winding stair',points:outer},
  {name:'High Flet',points:[[...outer.at(-1)!],[-12.9,0],...gallery]}
]
export const lorienWays=(p:Point)=>treeWays.map(({name,points},i)=>({
  id:'road-lorien-'+i,name,category:'road' as const,rank:2,width:i<2?.004:.0024,
  points:points.map(([x,z])=>({x:p.x+x/1000,z:p.z+z/1000}))
}))

export function lorienGround(x:number,z:number,n:number,detail:number){
  const r=Math.hypot(x,z)*1000
  const ditch=smooth(2.6,.34,Math.abs(r-177)*.282)
  const lift=25.5*smooth(208,22,r)
  return lift-ditch*6.9+smooth(40,265,r)*(n*4.5+detail)
}
function polar(x:number,z:number){
  let angle=Math.atan2(x,z)
  if(angle<-.137)angle+=TAU
  return {angle,r:Math.hypot(x,z)}
}
export function fletFloor(x:number,z:number,h:number,ground:(x:number,z:number)=>number){
  return raisedWalk(x,z,ground)??h
}
export function raisedWalk(x:number,z:number,ground:(x:number,z:number)=>number){
  const {angle,r}=polar(x,z)
  if(r>=163&&r<=190&&Math.abs(x+z)<5.41&&x<0){
    const u=Math.SQRT1_2
    const f=clamp((r-163)/27)
    return mix(ground(-163*u,163*u),ground(-190*u,190*u),f)+.21+Math.sin(f*Math.PI)*.82
  }
  if(r<12.4||x< -9&&x>=-17.63&&Math.abs(z)<2.02)return landing
  if(r<18.01&&r>=14&&angle<climbAngle+.09)return clamp((angle/stairAngle+.75)*riserHeight,0,landing)
}
export function fletWall(x:number,z:number){
  const {angle,r}=polar(x,z)
  if(r>153&&r<189){
    if(Math.abs(x+z)<4.56&&x<0)return false
    return Math.abs(r-wallRadius)<2.84||r>=170
  }
  if(r>18.27)return false
  if(r<greatTree+.31)return true
  if(x< -8.94&&Math.abs(z)<1.46&&x>=-17.38)return false
  if(r<11.92){
    if(r<6.85)return true
    return r>11.66
  }
  if(r<=14.71)return true
  if(Math.abs(x)<1.24&&z>15.41)return false
  return r>=17.41||angle<-.025||angle>climbAngle+.07
}
