import { fletFloor } from './lorien'
import { mountainFloor } from './erebor'
import { hallSurface } from './rohan'
import { hallDeck } from './khazad'
import { cityLevel } from './citadel'
import { northSouth } from './streets'
import { chamberWall, fireChamber } from './orodruin'
import { hallFloor, hallZ } from './interiors'
import { onPier } from './ports'
import { mix } from './math'
import { bridgeLength } from './refinement'
import { type Building, type Plan, stream } from './settlement'

export type Height=(x:number,z:number)=>number
export {whiteRing,whiteFloor} from './citadel'

export function millProfile(b:Building,ground:Height) {
  const axle=b.width/2+2.46,radius=3.08
  const x=b.x+Math.cos(b.yaw)*axle,z=b.z-Math.sin(b.yaw)*axle
  const water=ground(x,z),y=water+radius-.48
  return {x,z,y,water,radius,axle}
}

/** World-space ground and the surface one can walk on differ at structures.
 * All distances here are in metres relative to the local anchor. */
export function bridgeProfile(plan:Plan,x:number,ground:Height) {
  const z=stream(plan.site,x),len=bridgeLength(plan.site)
  const vertical=northSouth(plan.site.id)
  const a=vertical?ground(z-len,x):ground(x,z-len),b=vertical?ground(z+len,x):ground(x,z+len)
  const rise=Math.min(6,len*.072)
  return {z,len,y:(t:number)=>mix(a,b,(t+1)*.5)+(1-t*t)*rise+.12}
}
export function bridgeAt(plan:Plan,x:number,z:number){
  const vertical=northSouth(plan.site.id)
  const across=vertical?z:x,along=vertical?x:z
  return plan.bridges.find(bx=>Math.abs(across-bx)<3.36&&Math.abs(along-stream(plan.site,bx))<=bridgeLength(plan.site))
}
export function deck(plan:Plan,x:number,z:number,h:number,ground:Height) {
  if(plan.port){
    const pier=onPier(plan.port,x,z)
    if(pier)return Math.max(h,pier.top)
  }
  const bx=bridgeAt(plan,x,z)
  if(bx!==undefined){
    const p=bridgeProfile(plan,bx,ground)
    const f=((northSouth(plan.site.id)?x:z)-p.z)/p.len
    return Math.max(h,p.y(f))
  }
  switch(plan.landmark){
    case 'caldera':
      if(x>fireChamber.lip-2&&x<fireChamber.east&&Math.abs(z)<chamberWall(x))
        return Math.max(h,fireChamber.floor+.51)
      break
    case 'mallorn':return fletFloor(x,z,h,ground)
    case 'dwarfGate':return mountainFloor(x,z)??h
    case 'whiteCity':
      return cityLevel(x,z)??h
    case 'greatHall':if(Math.abs(x)<59&&z> -221&&z<180)return Math.max(h,hallDeck);break
    case 'sanctuary':{
      const base=ground(0,hallZ)
      if(Math.abs(x)<37.55&&Math.abs(z-hallZ)<=23.12)return Math.max(h,base+hallFloor+.036)
      if(Math.abs(x)<8.15&&z>=-15&&z<=0)return Math.max(h,base+hallFloor*Math.min(1,(-z+.26)/15))
      break
    }
    case 'meadHall':
      if(plan.site.id==='edoras')return hallSurface(x,z,ground)??h
      if(Math.abs(x)<9&&z>=4&&z<10)return Math.max(h,(10-z)*.28)
  }
  return h
}
