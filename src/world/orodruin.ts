import { clamp, mix, noise, smooth, TAU, type Point } from './math'

/** A working reconstruction in local metres. The ash road traverses the
 * south, west and north flanks and turns in to the east door below the rim. */
export const doorway={x:560,z:0,floor:18}
export const fireChamber={west:407,east:555,lip:498,floor:doorway.floor,slot:476,depth:52}
export const roadName='Road to Orodruin'
function windingRoad(){
  const out:Point[]=[{x:3643,z:1055},{x:3080,z:1050},{x:2510,z:1042},{x:2140,z:1048},{x:1970,z:1063}]
  const t0=.538,t1=TAU-.039
  for(let i=0;i<=360;i++) {
    const k=i/360,t=mix(t0,t1,k)
    const r=mix(2152,573,k)+Math.sin(k*TAU*4)*8
    out.push({x:Math.cos(t)*r,z:Math.sin(t)*r})
  }
  out.push({x:571,z:-15},{x:569,z:-8},{x:567,z:-4},{x:564,z:-1.3},{x:560,z:0})
  return out
}
export const ascent=windingRoad()

type Cut={x:number;z:number;dx:number;dz:number;sq:number}
const cuts=new Map<number,Cut[]>()
const cell=(x:number)=>Math.floor(x/96)
const key=(i:number,j:number)=>j*256+i
for(let i=0;i<ascent.length;i++){
  const a=ascent[i-1]??{x:5460,z:1046},b=ascent[i],dx=b.x-a.x,dz=b.z-a.z
  const cut={x:a.x,z:a.z,dx,dz,sq:dx*dx+dz*dz}
  for(let j=cell(Math.min(a.z,b.z)-69);j<=cell(Math.max(a.z,b.z)+69);j++)
    for(let k=cell(Math.min(a.x,b.x)-69);k<=cell(Math.max(a.x,b.x)+69);k++){
      const id=key(k,j)
      if(!cuts.has(id))cuts.set(id,[])
      cuts.get(id)!.push(cut)
    }
}
export function roadOffset(x:number,z:number) {
  const list=cuts.get(key(cell(x),cell(z)))
  if(!list)return Infinity
  let best=Infinity
  for(const c of list){
    const a=x-c.x,b=z-c.z,t=clamp((a*c.dx+b*c.dz)/c.sq)
    best=Math.min(best,(a-c.dx*t)**2+(b-c.dz*t)**2)
  }
  return Math.sqrt(best)
}

export function fissureLip(z:number) {
  return fireChamber.lip+1.15*Math.sin(z*.43)+.57*Math.sin(z*1.32)
}
export function chamberWall(x:number){
  return 6.2+5.1*smooth(552,513,x)+.55*Math.sin(x*.33)
}

/** Model a single-valued floor. The gallery roof is an independent mesh,
 * leaving a real cut in the height field for the passage and the fissure. */
export function cone(x:number,z:number,seed:number) {
  const r=Math.hypot(x,z),a=Math.atan2(z,x)
  const n=noise(x*.006,z*.006,seed)
  const rim=34*noise(x*.008,z*.008,427)+13*noise(x*.022,z*.022,421)
  const rho=r+rim*smooth(48,184,r)
  const abrasion=1-Math.abs(noise(Math.sin(a)*11+rho*.00042,Math.cos(a)*11+rho*.00017,315))*2
  const rock=59*n+noise(x*.039,z*.039,310)*12+noise(x*.091,z*.091,511)*4+
    Math.sin(a*18)*4+abrasion*(7+smooth(200,1200,r)*48)
  const slope=doorway.floor-(r-doorway.x)*.315+Math.max(0,r-3680)*.19
  const caldera=225*smooth(53,183,rho)-Math.max(0,rho-180)*.547
  const natural=mix(caldera,slope,smooth(380,630,r))+rock*smooth(60,185,rho)
  const offset=roadOffset(x,z)
  let h=mix(natural,slope+.46*smooth(9,3.2,offset),smooth(69,5.5,offset))
  if(x>350&&x<570&&Math.abs(z)<115){
    const crest=54+(550-x)*.39+3*n
    const shoulder=smooth(350,427,x)*smooth(570,544,x)*smooth(115,39,Math.abs(z))*smooth(6,21,offset)
    h=mix(h,Math.max(h,crest),shoulder)
  }
  if(x>=392&&x<=596&&Math.abs(z)<54){
    const lip=fissureLip(z)
    const drop=smooth(lip,lip-3.2,x)*smooth(450,458,x)
    const floor=doorway.floor+.46-clamp(x-doorway.x,0,36)*.315-drop*fireChamber.depth
    const shape=smooth(392,413,x)*smooth(596,562,x)*smooth(37,12,Math.abs(z))
    h=mix(h,floor,shape)
  }
  return h
}
export function chamberObstacle(x:number,z:number) {
  if(x>=398&&x<doorway.x-1&&Math.abs(z)<27){
    if(x<fissureLip(z)+.62||Math.abs(z)>chamberWall(x)-.8)return true
  }
  return Math.hypot(x,z)<145
}
