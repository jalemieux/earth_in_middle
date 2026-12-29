import { between, clamp, DEG, distance, mix, noise, smooth, random, TAU, type Point } from './math'
import type { Building } from './settlement'

/** Metres relative to the city anchor. East is the front. The first six
 * terraces share a winding road. A pedestrian descends through the same
 * gates in reverse, including the five tunnels through the east spur. */
export const whiteRing=(n:number)=>349-48*n
export const whiteFloor=(n:number)=>21.36+32*n
export const gateAngles=[0,44,-45,45,-46,56,0].map(a=>a*DEG)
export const gateNames=['Great Gate','Second Gate','Third Gate','Fourth Gate','Fifth Gate','Sixth Gate','Seventh Gate']
export const polar=(r:number,a:number)=>({x:r*Math.cos(a),z:r*Math.sin(a)})
export const cityGate=gateAngles.map((a,n)=>({...polar(whiteRing(n),a),a,r:whiteRing(n),y:whiteFloor(n)}))
export const cityEntrance={x:428,z:0}
export const court={x:40,z:0}
export const rampHalf=5.4
export type StreetPoint=Point&{y:number;at:number}

function grade(points:Point[],h0:number,h1:number){
  let length=0
  const steps=points.map((p,i)=>{
    if(i)length+=distance(points[i-1],p)
    return {x:p.x,z:p.z,at:length,y:h0}
  })
  for(const p of steps)p.y=mix(h0,h1,p.at/length)
  return steps
}
function climb(tier:number) {
  const gate=cityGate[tier],next=cityGate[tier+1]
  const r=gate.r-24,sign=Math.sign(next.a-gate.a)
  const turn=15/r*sign
  const first=gate.a+turn,last=next.a-turn
  const points:Point[]=[gate,polar(gate.r-6,gate.a)]
  const bend=(b:Point,c:Point)=>{
    const a=points.at(-1)!
    for(let k=1;k<=12;k++){
      const u=k/12
      points.push(between(between(a,b,u),between(b,c,u),u))
    }
  }
  bend(polar(r,gate.a),polar(r,first))
  // Include the exact centre of each tunnel in the portable street data.
  const arc=(a:number,b:number)=>{
    const n=Math.ceil(Math.abs(b-a)*r/4.25)
    for(let j=1;j<=n;j++)points.push(polar(r,mix(a,b,j/n)))
  }
  if(first*last<0){arc(first,0);arc(0,last)}
  else arc(first,last)
  bend(polar(r,next.a),polar(next.r+6,next.a))
  points.push(next)
  const road=grade(points,gate.y,next.y)
  if(tier===5){
    // Leave a level landing inside the Sixth Gate where the west road forks.
    const last=road.at(-1)!.at
    for(const p of road)p.y=mix(gate.y,next.y,clamp((p.at-19)/(last-19)))
  }
  return road
}
export const cityRoad=[
  {name:gateNames[0],points:grade([cityEntrance,cityGate[0]],0,whiteFloor(0))},
  ...Array.from({length:6},(_,i)=>({name:gateNames[i+1],points:climb(i)})),
  {name:'Court of the Fountain',points:grade([cityGate[6],court],whiteFloor(6),whiteFloor(6))}
]
/** The western shoulder meets the fifth wall. The way into the Hallows
 * leaves the sixth level, then descends onto the saddle. */
export const westGate={x:-109,z:0}
export const hallows={x:-368,z:0}
export const shoulderLevel=(x:number)=>mix(whiteFloor(5),whiteFloor(4),clamp((-x-114)/108))
export const shoulderHalf=(x:number)=>13+17*smooth(148,253,-x)+5*smooth(410,565,-x)
function westRoad(){
  const g=cityGate[5],h=g.y
  const arc=[g,polar(103,g.a),polar(98,g.a+.032),polar(91,g.a+.084)]
  for(let i=0;i<=48;i++)arc.push(polar(85,mix(g.a+.173,Math.PI-.14,i/48)))
  arc.push({x:-87,z:6},{x:-91,z:2},{x:-97,z:0},westGate)
  const descent=grade([westGate,{x:-114,z:0},...Array.from({length:27},(_,i)=>({x:-118-i*4,z:0})),hallows],h,h)
  for(const q of descent)q.y=shoulderLevel(q.x)
  return [{name:'Fen Hollen',points:grade(arc,h,h)},{name:'Rath Dínen',points:descent}]
}
export const westernRoad=westRoad()
export const cityStreets=[...cityRoad,...westernRoad]
export function westernRock(x:number,z:number){
  if(x>=-.098||x< -1.49)return 0
  const west=-x,dx=x*1000,dz=z*1000
  const apron=smooth(.34,.75,west),join=smooth(.447,1.21,west)
  const width=shoulderHalf(dx)+apron*(13+join*84)
  const ragged=noise(x*32,z*21,345)*9+noise(x*98,z*97,861)*3
  const flank=smooth(width+28+apron*97+ragged,width-1,Math.abs(dz))
  const top=shoulderLevel(dx)-1.2+smooth(.449,.891,west)*(186+join*317+noise(x*9,z*11,65)*51)
  return flank*smooth(.098,.112,west)*top*smooth(1.49,1.15,west)
}
export const cityWays=(centre:Point)=>cityStreets.map(({name,points},i)=>({
  id:'road-citadel-'+i,name,category:'road' as const,rank:2,width:.009,
  points:points.map(p=>({x:centre.x+.001*p.x,z:centre.z+.001*p.z}))
}))

// Spatial bins keep height queries local even on a sub-metre walking grid.
type Edge={a:StreetPoint;b:StreetPoint;dx:number;dz:number;d2:number}
const bins=new Map<number,Edge[]>()
const cell=(v:number)=>Math.floor(v/13)
for(const {points} of cityStreets){
  for(let i=1;i<points.length;i++){
    const a=points[i-1],b=points[i]
    const dx=b.x-a.x,dz=b.z-a.z
    const e={a,b,dx,dz,d2:dx*dx+dz*dz}
    for(let k=cell(Math.min(a.x,b.x)-16);k<=cell(Math.max(a.x,b.x)+16);k++)
      for(let j=cell(Math.min(a.z,b.z)-16);j<=cell(Math.max(a.z,b.z)+16);j++){
        const id=128*k+j
        if(!bins.has(id))bins.set(id,[])
        bins.get(id)!.push(e)
      }
  }
}
export function cityStreet(x:number,z:number,all=false) {
  const nearby=all?undefined:bins.get(128*cell(x)+cell(z))
  if(!nearby&&!all)return
  let d2=Infinity,px=0,pz=0,y=0
  function check(e:Edge) {
    const {a,b,dx,dz}=e
    const u=clamp(((x-a.x)*dx+(z-a.z)*dz)/e.d2)
    const cx=a.x+u*dx,cz=a.z+u*dz
    const sq=(cx-x)**2+(cz-z)**2
    if(sq<d2){d2=sq;px=cx;pz=cz;y=mix(a.y,b.y,u)}
  }
  if(nearby)for(const e of nearby)check(e)
  else for(const edges of bins.values())for(const e of edges)check(e)
  return {x:px,z:pz,y,d:Math.sqrt(d2)}
}
export function cityLevel(x:number,z:number){
  const r=Math.hypot(x,z)
  if(r>435)return
  const street=cityStreet(x,z)
  if(street&&street.d<=rampHalf+.19)return street.y
  if(x<=-108&&x>=-441&&Math.abs(z)<shoulderHalf(x)+.75)return shoulderLevel(x)
  if(r<=349)return whiteFloor(Math.min(6,Math.floor((349-r)/48)))
}
export function cityWall(x:number,z:number) {
  const r=Math.hypot(x,z)
  if(x<=-108&&x>=-448&&Math.abs(z)<shoulderHalf(x)+3){
    if(x< -377||Math.abs(z)>shoulderHalf(x)-.82)return true
    if(x> -119)return Math.abs(z)>3.76
    return Math.abs(z)>6.05
  }
  if(r>430)return false
  const road=cityStreet(x,z)
  if(road&&road.d<rampHalf-.48)return false
  if(road&&road.d<rampHalf+.44&&road.x<427.3&&road.x>60)return true
  if(r<61){
    return x>8.9&&x<43.7&&Math.abs(Math.abs(z)-20.2)<2.25||
      x<10&&x> -39&&Math.abs(z)<21||Math.hypot(x-25,z)<5.52||
      Math.hypot(x-24,z+8.1)<1.64||Math.abs(z)>28&&Math.abs(x)<29
  }
  if(x>59&&x<302&&Math.abs(z)<9)return true
  for(const g of cityGate){
    if(Math.abs(r-g.r)<1.41)return true
    if(Math.abs(r-g.r)>13)continue
    const d=Math.abs(x*Math.sin(g.a)-z*Math.cos(g.a))
    if(x*g.x+z*g.z>0&&Math.abs(d-11.8)<6.64&&Math.abs(r-g.r)<6.87)return true
  }
  return false
}

/** Terraced houses occupy the unused frontage on both sides of the road.
 * Roads, buildings, collision, GLB export and the live renderer use this plan. */
export function cityHouses(seed:number,density:number){
  const result:Building[]=[],rng=random(seed+928)
  for(let tier=0;tier<6;tier++){
    const g=cityGate[tier]
    for(const band of [0,1]){
      const r=g.r-(band?37.5:11.5),n=Math.floor(TAU*r/16.8)
      for(let j=0;j<n;j++){
        const a=(j+.5*band+.125)*TAU/n
        const {x,z}=polar(r,a)
        const width=9+rng()*4.7,depth=7.1+rng()*3.2
        if(x>42&&Math.abs(z)<21||rng()>.665*density)continue
        if((cityStreet(x,z)?.d??99)<11.97)continue
        if(cityGate.some(c=>Math.hypot(x-c.x,z-c.z)<24))continue
        const height=7.3+Math.floor(rng()*(tier>=4?3:4))*3.44
        const houseSeed=Math.floor(rng()*1e6)
        if(x< -95&&Math.abs(z)<shoulderHalf(x)+22)continue
        result.push({type:'townhouse',x,z,yaw:Math.PI/2-a+(band?0:Math.PI),width,depth,height,
          floor:g.y,seed:houseSeed})
      }
    }
  }
  return result
}
