import { gateFires, towerFires } from './mordor'
import { fletWall } from './lorien'
import { mountainWall } from './erebor'
import { hallWall } from './rohan'
import { mineWall } from './khazad'
import { cityWall } from './citadel'
import { northSouth } from './streets'
import { chamberObstacle } from './orodruin'
import { hallObstacles } from './interiors'
import { onPier, portPoint } from './ports'
import { clamp, distance, length, random, samplePath, type Point } from './math'
import { bridgeLength } from './refinement'
import { bank, stream, type Plan } from './settlement'

/** Obstacles are expressed in metres in the plan's local coordinates. A flyover
 * is unrestricted. Walkers and villagers share these ground-level constraints. */
export function obstructed(plan:Plan,x:number,z:number) {
  if(Math.abs(x)>710||Math.abs(z)>710)return false
  for(const b of plan.buildings){
    const dx=x-b.x,dz=z-b.z
    if(Math.abs(dx)>b.width+.65||Math.abs(dz)>b.width+.65)continue
    const a=dx*Math.cos(b.yaw)-dz*Math.sin(b.yaw),c=dz*Math.cos(b.yaw)+dx*Math.sin(b.yaw)
    if(b.type==='smial') {
      if(b===plan.buildings[0]&&plan.site.id==='hobbiton'){
        if(c>7.85)continue
        // Inner tip of the open round door, just beyond the jamb.
        if(c>4.84&&c<=5.5&&Math.abs(a+1.28)<.35)return true
        if(c>5.5&&Math.abs(a)<.739)continue
        if(c<=5.5&&a> -2.89&&a<3.78&&c> -4.74) {
          // Leave camera clearance in front of the cloak and peg rail.
          if(a>2.72&&c>4.7)return true
          if(a>1.39&&a<3.56&&c> -1.13&&c<3.15)return true
          if(Math.abs(a)<1.97&&c< -3.59)return true
          continue
        }
        if(c> -13.2&&a*a/240+(c+2.12)**2/155<1.17)return true
      } else if(c<b.width*.36+.46&&a*a*1.44+(c+.08*b.width)**2*3<b.width**2)return true
    } else if(b.type==='treehouse') {
      if(Math.hypot(a,c)<b.width*.172)return true
    } else if(b.type!=='ruin'&&Math.abs(a)<b.width*.5+.34&&Math.abs(c)<b.depth*.5+.35)return true
  }
  const inside=(cx:number,cz:number,w:number,d:number)=>Math.abs(x-cx)<w*.5&&Math.abs(z-cz)<d*.5
  switch(plan.landmark) {
    case 'caldera':return chamberObstacle(x,z)
    case 'docks':return x> -243&&x<119&&Math.abs(z)<146&&!onPier(plan.port!,x,z,-.09)
    case 'meadHall':return plan.site.id==='edoras'?hallWall(x,z):inside(0,-22,29,50)
    case 'inn':return inside(4,-16,25,20)
    case 'greatHall':return mineWall(x,z)
    case 'sanctuary':return hallObstacles(x,z)
    case 'dwarfGate':return mountainWall(x,z)
    case 'westGate':return inside(0,-32,150,45)
    case 'gate':
      if(plan.site.id==='black-gate'){
        const u=Math.abs(x)
        return u>8.39&&u<233&&Math.abs(z-9)<11.82||
          Math.abs(u-23)<12.9&&Math.abs(z-9)<17.32||
          Math.hypot(u-205,z-18)<24.4||gateFires.some(f=>Math.hypot(x-f.x,z-f.z)<1.26)
      }
    case 'hornburg':return Math.abs(x)>8.5&&Math.abs(x)<186&&Math.abs(z-(22-Math.abs(x)*.227))<5.8
    case 'mallorn':return fletWall(x,z)
    case 'orthanc':return Math.hypot(x,z)<17.1||Math.abs(Math.hypot(x,z)-464)<11.3&&(z<0||Math.abs(x)>10)
    case 'darkTower':return Math.hypot(x,z)<94||towerFires.some(f=>Math.hypot(x-f.x,z-f.z)<1.27)
    case 'keep':return Math.hypot(x,z)<12
    case 'whiteCity':return cityWall(x,z)
  }
  return false
}

export interface Resident {
  id:string
  role:'courier'|'warden'|'market'|'gardener'
  height:number
  dye:number
  pack:boolean
  route:Point[]
  metres:number
  pace:number
  offset:number
  laneOffset?:number
  rest:number
  start:number
  end:number
}

const duties=['courier','warden','market','gardener'] as const
/** Build repeatable walking routes on the authored lane graph. Break a route at
 * walls and riverbanks, keeping the portions connected by a bridge. */
export function openLane(plan:Plan,x:number,z:number) {
  if(obstructed(plan,x,z))return false
  // Crossing a bridge rail sideways must never join the street graph.
  for(const bx of plan.bridges){
    const vertical=northSouth(plan.site.id)
    const side=Math.abs((vertical?z:x)-bx)
    if(side>2.77&&side<4.1&&Math.abs((vertical?x:z)-stream(plan.site,bx))<bridgeLength(plan.site)-.07)return false
  }
  if(bank(plan.site,x,z)<2&&!plan.bridges.some(v=>Math.abs((northSouth(plan.site.id)?z:x)-v)<2.35))return false
  if(plan.port&&plan.landmark==='havens'&&portPoint(x,z,-plan.port.yaw).x< -78&&!onPier(plan.port,x,z,-.38))return false
  return true
}
export function footways(plan:Plan) {
  const ways:Point[][]=[]
  for(const lane of plan.lanes) {
    const d=length(lane.points)
    let portion:Point[]=[]
    const finish=()=>{ if(portion.length>=5)ways.push(portion);portion=[] }
    const limit=plan.port?300:plan.landmark==='whiteCity'?530:plan.landmark==='orthanc'?448:plan.landmark==='hill'?260:217
    for(let i=0;i<d;i+=3.25) {
      const p=samplePath(lane.points,i)
      const {x,z}=p
      if(Math.hypot(x,z)>limit||!openLane(plan,x,z)) {
        finish()
        continue
      }
      portion.push(p)
      if(portion.length===61){finish();portion.push(p)}
    }
    finish()
  }
  return ways
}
export function residents(plan:Plan,stretches?:Point[][]) {
  const site=plan.site
  if(['greatHall','darkTower','caldera','dwarfGate','gate','westGate','pillars','morgul','watchhill'].includes(plan.landmark)||
    site.kind==='ruin'||site.style==='dark'||site.buildings===0)return []
  const ways=stretches??footways(plan)
  if(!ways.length)return []
  const rng=random(site.seed+173),out:Resident[]=[]
  const count=Math.round(Math.min(56,(4+ways.length*2.2)*site.buildings))
  for(let i=0;i<count;i++){
    const role=duties[(i+Math.floor(rng()*3))%4]
    const points=ways[i%ways.length]
    const route=points.slice(Math.floor(rng()*points.length*.19),Math.ceil((.74+rng()*.26)*points.length))
    const height=(site.style==='shire'?1.26:site.style==='elven'||site.style==='mallorn'?1.90:1.74)*(.92+.15*rng())
    out.push({id:site.id+'-'+i,role,laneOffset:plan.landmark==='whiteCity'?1.86:site.id==='edoras'?1.26:0,height,dye:rng(),pack:role==='courier'||rng()<.32,
      route,metres:length(route),pace:(role==='courier'?1.53:1.05+.29*rng())*Math.sqrt(height/1.7),
      offset:rng()*550,rest:3+29*rng(),start:role==='warden'?0:5+rng()*3,end:role==='warden'?24:17+rng()*5})
  }
  return out
}
/** Evaluated from a clock rather than integrating frame deltas. Residents keep their
 * places while unloaded and across browser visits, without simulating the entire map. */
export function activity(p:Resident,seconds:number,hours:number) {
  if(hours<p.start||hours>=p.end)return
  const travel=p.metres/p.pace,half=travel+p.rest
  const t=(seconds+p.offset)%(2*half)
  const forward=t<half, phase=t%half
  const metres=clamp(phase*p.pace,0,p.metres)
  const d=forward?metres:p.metres-metres
  const pos=samplePath(p.route,d)
  const a=samplePath(p.route,Math.max(d-.74,0)),b=samplePath(p.route,d+.74)
  if(distance(a,b)<.001)return
  const yaw=Math.atan2(b.x-a.x,b.z-a.z)+(forward?0:Math.PI)
  const side=(p.laneOffset??0)+(p.dye-.5)*.86
  const moving=phase<travel
  return {x:pos.x+Math.cos(yaw)*side,z:pos.z-Math.sin(yaw)*side,yaw,moving,
    stride:moving?(metres/(p.height*.742))%1:0}
}
