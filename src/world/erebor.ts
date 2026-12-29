import { clamp, mix, noise, smooth, type Point } from './math'

/** Local survey in metres, with the gate on the road to Dale. The floor
 * and stream are separate surfaces. The spring falls through the right side
 * of the hall into a narrow, open channel beside the main stairs. */
export const sill=2752
export const riverX=14.45
export const stairStart=24
export const stairRise=.18
export const stairTreads=7
export const tread=.59
export const flights=[stairStart,32,40]
export const top=flights.length*stairTreads*stairRise+.36
export const columnRows=[-73,-90,-107,-124,-141]
export const hallRadius=36
export const throneZ=-141
export const bridgeZ=-113
export const diningRows=[-77,-95,-125]
export const tableX=[-7.15,6.25,-25.4,25.4]

export const deepRoad=[
  {name:'Front Gate',points:[[0,0],[0,-23.2]]},
  {name:'Stone stair',points:[[0,-23.2],[0,-49.2]]},
  {name:'Great Chamber of Thrór',points:[[0,-49.2],[0,-62],[0,bridgeZ]]}
]
export const deepWays=(p:Point)=>deepRoad.map(({name,points},i)=>({
  id:'road-erebor-'+i,name,category:'road' as const,rank:2,width:i?.005:.008,
  points:points.map(([x,z])=>({x:p.x+x/1000,z:p.z+z/1000}))
}))

/** End at the existing Celduin control point. The mapped course downstream
 * retains all of its original surface elevations and bends. */
export const springReach=[
  [riverX,-144,2751.37,2.57],[riverX,-60,2751.22,2.57],[riverX,15,2751.02,2.57],
  [riverX,47,2750.92,2.57],[17.4,96,2750.65,2.94],[28,171,2750.2,4.37],
  [62,248,2748.5,5.42],[99,338,2746,6.57],[169,456,2741,7.6],
  [277,713,2730,10],[499,901,2720,13],[671,1164,2706,14],
  [946,1380,2693,19],[1100,1600,2675,22]
]
export function springPath(p:Point){
  return springReach.slice(0,-1).map(([east,south,waterM,width])=>({
    x:p.x+east*.001,z:p.z+south*.001,waterM,half:width*.001
  }))
}
export function mountainFloor(x:number,z:number){
  if(Math.abs(x)>42||z>46||z< -153)return
  if(Math.abs(x-riverX)<3.19&&Math.abs(z-bridgeZ)>3.1)return
  if(z>0)return .36*smooth(46,0,z)
  let y=.36
  for(const f of flights)y+=stairRise*clamp((-z-f)/tread+.73,0,stairTreads)
  if(Math.abs(x)<10.4)y+=smooth(-130,-135,z)*1.48
  return y
}

export function mountainWall(x:number,z:number){
  const u=Math.abs(x)
  if(u>106||z>48||z< -176)return false
  if(Math.abs(x-riverX)<3.54&&Math.abs(z-bridgeZ)>2.79)return true
  if(z>10)return z<22&&u>19&&u<74||z<31&&u>23&&u<39
  if(z> -61.7){
    if(u>19.25)return true
    if(z< -19&&z> -48&&u>6.97)return true
    if(z< -51&&u>7.3)return true
    return z<.5&&Math.abs(u-9.27)<1.53&&Math.abs(z+10.5)<1.5
  }
  if(z< -150.42||u>hallRadius-.75)return true
  if(columnRows.some(q=>Math.abs(q-z)<2.85)&&Math.abs(u-18.8)<2.9)return true
  if(diningRows.some(q=>Math.abs(q-z)<6.07)&&tableX.some(q=>Math.abs(q-x)<2.32))return true
  if(z< -129.75&&u<10.9&&(u>9.17||Math.abs(x)<2.52&&z< -138.28))return true
  if(z< -127&&Math.abs(x-riverX)<5.17)return true
  if(u>32.8||z< -146.2)return true
  return false
}

export function mountainTerrain(x:number,z:number){
  const u=Math.abs(x)
  const ridges=Math.max(0,z-.031)
  const rough=noise(10*x,9*z,480)+.36*noise(25*x,27*z,132)+.17*noise(90*x,81*z,355)
  const valley=Math.max(-z-.16,u-.051-.56*ridges-.31*smooth(.036,.5,ridges)-
    .25*smooth(.49,1.18,ridges))
  const d=Math.hypot(x*.98,z+.67)
  const shoulder=smooth(.001,.143,valley)
  const crown=smooth(.013,.51,valley)*smooth(1.84,.01,d)
  const broken=71*rough+noise(x*3.76,z*4.8,135)*136
  const floor=smooth(.059,.61,z)*mix(-4,-39,smooth(.23,1.29,z))
  return floor+smooth(.072,.51,u)*14*rough+shoulder*(141+broken*.49)+
    crown*(577+broken+152*noise(x*5,z*3.37,367))
}
