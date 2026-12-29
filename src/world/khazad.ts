import type { Point } from './math'

/** Survey in local metres. The north passage turns east to enter the
 * chamber through its western door. Room sizes and turns are interpreted. */
export const bayZ=(j:number)=>j*30-161
export const chamberZ=-204
export const tombX=40
export const hallDeck=.38
export const archive='chamber-of-mazarbul'
export const hallRoute=[
  {name:'Twenty-first Hall',points:[[0,0],[0,-166]]},
  {name:'North passage',points:[[0,-166],[0,-198],[.3,-200],[1.7,-202.3],[4,-203.7],[6,chamberZ],[18,chamberZ]]},
  {name:'Chamber of Mazarbul',points:[[18,chamberZ],[30,chamberZ]]}
]
export const hallWays=(p:Point)=>hallRoute.map(({name,points},i)=>({
  id:'road-moria-'+i,name,category:'road' as const,rank:2,width:i?.0036:.007,
  points:points.map(([x,z])=>({x:p.x+x/1000,z:p.z+z/1000}))
}))

/** Leave room for a walker's shoulders at the pillars, light stands and
 * broken chests. The southern end opens onto the model's access path. */
export function mineWall(x:number,z:number) {
  const u=Math.abs(x)
  if(u>71||z>=180||z< -230)return false
  if(z>=-164){
    const row=Math.round((z-bayZ(0))/30)
    const d=Math.abs(z-bayZ(row))
    if(u>56.5||d<5.28&&(Math.abs(u-17)<5.28||Math.abs(u-44)<5.28))return true
    if(!(row%2)&&d<1.7&&Math.abs(u-10.5)<1.7)return true
    return z< -163&&u>4.04
  }
  const v=Math.abs(z-chamberZ)
  if(u<3.96&&z>chamberZ-3.88||x>=0&&x<20&&v<2.75)return false
  if(x<=19.5||x>=56.1||v>=15)return true
  if(Math.abs(x-tombX)<3.29&&v<2.08)return true
  if(v>12.35||x>53&&v<4.95||v>9.15&&[24,33,47,53].some(b=>Math.abs(b-x)<1.57))return true
  if(v>7.3&&[27.8,45.5,49.8].some(b=>Math.abs(b-x)<1.8))return true
  return false
}
