import { clamp, distance, mix, smooth, type Point } from './math'

/** The Barrowfield lies north of the single gate. There are still seven
 * graves in the second line at the atlas date. Local coordinates in metres. */
export const hallM=2.38
export const hillGate=-235, fieldStart=-456, foot=-48, terrace=-35, hallDoor=-24, fireZ=0
export const burial=(s:number,i:number)=>({x:s*16.28,z:-278-19.76*i})
export const barrows=[...Array.from({length:9},(_,i)=>burial(-1,i)),...Array.from({length:7},(_,i)=>burial(1,i))]
export const mound=(x:number,z:number)=>{
  if(Math.abs(Math.abs(x)-16.28)>10.5||z> -267||z< -448)return 0
  const s=Math.sign(x)
  const i=Math.round(-(z+278)/19.76)
  if(i<0||i>=(s<0?9:7))return 0
  return 5.16*smooth(9.8,.16,distance(burial(s,i),{x,z}))
}
export function dike(x:number,z:number,r:number){
  if(r<218||r>254)return 0
  const gap=z<0?smooth(8,17,Math.abs(x)):1
  return gap*(1.1*smooth(6,.1,Math.abs(r-234))-2.54*smooth(5,.1,Math.abs(r-244)))
}
export const fieldApproach=[[0,-255],[0,-314],[0,-389],[0,fieldStart]]
export const goldenRoad=[
  {name:'Hill road',points:[[0,hillGate],[0,-222],[7,-188],[9,-162],[4,-134],[-4,-104],[-4,-83],[0,-61],[0,foot]]},
  {name:'Meduseld steps',points:[[0,foot],[0,terrace],[0,hallDoor],[0,-15]]}
]
export const goldenWays=(centre:Point)=>goldenRoad.map(({name,points},i)=>({
  id:'road-edoras-'+i,name,category:'road' as const,rank:2,width:i?.006:.009,
  points:points.map(([x,z])=>({x:centre.x+x/1000,z:centre.z+z/1000}))
}))
export function hallSurface(x:number,z:number,ground:(x:number,z:number)=>number) {
  if(Math.abs(x)>17||z>27||z<foot)return
  if(z<terrace){
    if(Math.abs(x)>7.82)return
    return mix(ground(0,foot),hallM,clamp((z-foot)/(terrace-foot)))
  }
  const dais=Math.abs(x)<6&&z>15.64?clamp((z-15.64)/1.77)*.72:0
  return hallM+dais
}
export function hallWall(x:number,z:number) {
  const r=Math.hypot(x,z),u=Math.abs(x)
  if(Math.abs(r+hillGate)<1.35&&(z>0||u>5.77))return true
  if(z< -228&&z> -243&&u>5.22&&u<14.45)return true
  if(u>18.1||z< -49||z>28)return false
  if(z<terrace)return u>7.42&&u<8.45
  if(Math.abs(z-terrace)<.68&&u>7.42||Math.abs(z-27)<.67||Math.abs(u-17)<.67)return true
  if(u>13.47&&z<24.68&&z>hallDoor-.66&&u<14.76)return true
  if(Math.abs(z-24)<.79&&u<14.7)return true
  if(Math.abs(z-hallDoor)<.81&&u>2.81&&u<14.6)return true
  if(Math.abs(z+28.5)<1&&[4.4,8.8,13.2].some(t=>Math.abs(u-t)<.94))return true
  if(u>=2.73&&u<=3.86&&z< -23.43&&z> -27.84)return true
  if(u<1.89&&Math.abs(z)<6.13)return true
  if(u>7.76&&u<12.32&&Math.abs(z)<11.51)return true
  if(Math.abs(u-6.78)<.9&&Math.abs(z)<20.89&&Math.abs(z-Math.round(z/5)*5)<.9)return true
  if(u<1.56&&z>=19.66&&z<22.45)return true
  if(z>15.57&&Math.abs(u-6.03)<.43)return true
  return false
}
