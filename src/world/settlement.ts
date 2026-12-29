import { cityHouses } from './citadel'
import { ways } from './catalog'
import { streetLanes, northSouth } from './streets'
import { lakeTown, portPoint, seaPort, type Port, waterfront } from './ports'
import { clamp, distance, random, TAU, type Point } from './math.ts'
import { channel, channelWidth, type Site } from './refinement.ts'

/** Site-local positions and dimensions are metres, yaw is in radians.
 * A plan is plain data, stable across camera positions and renderer changes. */
export type BuildingType='townhouse'|'stilt'|'smial'|'cottage'|'pavilion'|'longhouse'|'watchtower'|'house'|'treehouse'|'tent'|'ruin'|'mill'
export interface Building extends Point {
  type:BuildingType
  yaw:number
  floor?:number
  width:number
  depth:number
  height:number
  seed:number
}
export interface Lane {points:Point[];width:number}
export interface Field extends Point {width:number;depth:number;rotation:number;crop:number}
export interface Plan {
  site:Site
  buildings:Building[]
  lanes:Lane[]
  fields:Field[]
  bridges:number[]
  port?:Port
  landmark:string
  trees:Point[]
  anchor:Point
}
export const at=(x:number,z:number)=>({x,z})
export function stream(site:Site,x:number) {return channel(site,x/1000)*1000}
export function bank(site:Site,x:number,z:number) {return (northSouth(site.id)?Math.abs(x-stream(site,z)):Math.abs(z-stream(site,x)))-channelWidth(site)*1000}
export function laneDistance(p:Point,lanes:Lane[]) {
  let closest=Infinity
  for(const {points,width} of lanes)for(let i=1;i<points.length;i++) {
    const a=points[i-1],b=points[i]
    if((p.x<Math.min(a.x,b.x)-14||p.x>Math.max(a.x,b.x)+14)||(p.z<Math.min(a.z,b.z)-14||p.z>Math.max(a.z,b.z)+14))continue
    const dx=b.x-a.x,dz=b.z-a.z
    const u=clamp(((p.x-a.x)*dx+(p.z-a.z)*dz)/(dx*dx+dz*dz||1))
    closest=Math.min(closest,Math.hypot(p.x-a.x-u*dx,p.z-a.z-u*dz)-width*.5)
  }
  return closest
}
const styles:Record<string,BuildingType>={
  shire:'smial', wood:'longhouse', rohan:'longhouse', elven:'pavilion', mallorn:'treehouse',
  gondor:'house', lake:'cottage', dark:'watchtower', harad:'house', easterling:'tent', stone:'house', ancient:'treehouse'
}
const landmarks:Record<string,string>={
  'minas-tirith':'whiteCity', 'rivendell':'sanctuary','isengard':'orthanc','barad-dur':'darkTower',
  'rauros':'greatFalls','black-gate':'gate','isenmouthe':'gate','hobbiton':'hill','moria':'greatHall','doors-of-durin':'westGate',
  'erebor':'dwarfGate','mount-doom':'caldera','edoras':'meadHall','helms-deep':'hornburg',
  'caras-galadhon':'mallorn','weathertop':'watchhill','argonath':'pillars',
  'grey-havens':'havens','bree':'inn','lake-town':'docks','minas-morgul':'morgul'
}
function landmark(s:Site) {
  if(s.feature==='volcano')return 'caldera'
  if(landmarks[s.id])return landmarks[s.id]
  if(s.kind==='ruin')return 'watchhill'
  if(s.kind==='tower'||s.kind==='fort'||s.kind==='city')return 'keep'
  if(s.kind==='gate'||s.kind==='cavern')return 'westGate'
  if(s.kind==='harbour')return 'havens'
  if(s.kind==='crossing')return 'bridge'
  if(s.feature==='hall')return 'meadHall'
  if(s.feature==='citadel')return 'keep'
  return 'village'
}
export function planSite(site:Site):Plan {
  const rng=random(site.seed)
  const buildings:Building[]=[],lanes:Lane[]=site.id==='lake-town'?[]:streetLanes(site,ways),fields:Field[]=[],bridges:number[]=[],trees:Point[]=[]
  const kind=landmark(site)
  const s=site.buildings
  const type=site.kind==='ruin'?'ruin':styles[site.style]??'cottage'
  const lane=(width:number, ...points:number[][])=>lanes.push({width,points:points.map(([x,z])=>at(x,z))})
  const house=(what:BuildingType,x:number,z:number,yaw=0,scale=1)=>{
    const width=what==='smial'?15:what==='pavilion'?19:what==='treehouse'?17:what==='mill'?12:9+rng()*4
    buildings.push({type:what,x,z,yaw,width:width*scale,depth:width*scale*(.66+.18*rng()),
      height:(what==='pavilion'?10:what==='cottage'?5:what==='house'?8:what==='watchtower'?22:what==='smial'?4.4:6)*scale,seed:Math.floor(rng()*1000000)})
  }
  const open=(x:number,z:number,r=18)=>{
    const p=at(x,z)
    return bank(site,x,z)>r && laneDistance(p,lanes)>r*.71 && buildings.every(b=>distance(b,p)>b.width*.5+r*.65)
  }
  const sitePlan:Plan={site,buildings,lanes,fields,bridges,trees,landmark:kind,anchor:at(0,0)}
  if(kind==='greatFalls')return sitePlan
  if(kind==='docks'){lakeTown(sitePlan);return sitePlan}
  if(site.feature==='grove'&&kind!=='mallorn')for(let i=0;i<7;i++)trees.push(at(Math.sin(i*TAU/7)*21,Math.cos(i*TAU/7)*21))
  if(['whiteCity','orthanc','greatHall','caldera','darkTower','dwarfGate','pillars','gate','westGate','morgul'].includes(kind)){
    if(kind==='whiteCity')buildings.push(...cityHouses(site.seed,s))
    else if(kind!=='caldera'&&kind!=='dwarfGate'&&site.id!=='black-gate')lane(8,[0,0],[0,140],[0,290],[0,480],[70,670])
    if(kind==='orthanc'){
      for(let i=0;i<8;i++){
        const a=i*TAU/8
        lane(7,[0,0],[Math.sin(a)*441,Math.cos(a)*441])
      }
      for(const r of [67,268,423])lane(6,...Array.from({length:65},(_,i)=>[Math.sin(i*TAU/64)*r,Math.cos(i*TAU/64)*r]))
    }
    return sitePlan
  }
  if(Number.isFinite(stream(site,0)))bridges.push(0)
  if(kind==='bridge') {
    if(northSouth(site.id))lane(6,[-400,0],[340,0])
    else lane(6,[0,-400],[0,340])
    return sitePlan
  }
  if(!s&&!bridges.length&&kind==='village')return sitePlan
  if(kind==='hill'){
    // Bag End has its own gazetteer entry but shares the village layout and terrain.
    lane(4.7,[-468,72],[-316,25],[-220,18],[-160,30],[-98,22],[-53,32],[0,18],[65,23],[155,47],[209,21],[330,41],[414,22])
    lane(4,[11,410],[22,229],[-2,140],[0,106],[0,53],[0,18],[0,0],[15,-14],[-12,-69],[-46,-102],[-50,-131])
    lane(2.7,[-302,-88],[-225,-53],[-133,-71],[-92,-51],[-12,-69],[72,-66],[121,-59],[173,-70],[281,-122])
    lane(3,[-302,236],[-208,165],[-103,141],[-2,140],[97,156],[143,141],[291,196])
    lane(2.7,[155,47],[183,65],[187,145])
    bridges.push(184)
    house('smial',-50,-140,0,1.43)
    const millZ=stream(site,-47)-channelWidth(site)*1000-7.72
    house('mill',-47,millZ,-Math.PI/2,1.15)
    lane(2.7,[-53,32],[-61,40],[-62,millZ-4],[-57,millZ],[-54,millZ])
    house('cottage',18,114,-1.7,1.22)
    for(const [x,z,y] of [[-22,1,.23],[39,2,-.14],[90,10,.33],[-87,1,-.19],[-140,7,.14],[-13,-88,-.1],[193,-1,0],[58,-84,0]]){
      house('smial',x,z,y,.92+rng()*.38)
    }
    trees.push(at(-62,-147),at(-36,-136),at(-17,-34),at(59,31),at(-78,48),at(147,-18))
    for(let i=0;i<120;i++) {
      const x=(rng()-.5)*544,z=(rng()-.5)*360
      if(!open(x,z,23)||laneDistance(at(x,z),lanes)>35||rng()>.56*s||Math.abs(x)<13) continue
      const side=z>130||z<40
      house(rng()<.68?'smial':'cottage',x,z,(side?0:Math.PI)+rng()*.67-.34,.7+rng()*.53)
    }
    for(let r=-4;r<=4;r++)for(let k=-6;k<=6;k++) {
      const x=k*96+(r%2)*25,z=r*91
      if(Math.hypot(x,z)<212||!open(x,z,24)||rng()<.25)continue
      fields.push({x,z,width:73+rng()*13,depth:54+rng()*26,rotation:(rng()-.5)*.19,crop:rng()})
    }
    return sitePlan
  }
  if(kind==='sanctuary') {
    lane(4.5,[0,390],[-24,182],[0,84],[0,16],[0,-38],[-59,-88],[-146,-77],[-242,-45])
    lane(3.75,[-300,17],[-210,-24],[-132,-5],[-42,1],[0,14],[52,11],[129,31],[175,16],[286,-6])
    bridges.push(-126,156)
    for(const x of [-126,156])lane(3,[x,-44],[x,168])
    for(const [x,z,r,a] of [[-81,-20,-.27,1.25],[66,-12,.45,1.12],[101,-38,.2,.9],
      [-88,117,2.9,.95],[131,132,2.75,1.16],[197,-28,-.49,1],[-180,-57,.43,1.55]])house('pavilion',x,z,r,a)
  }else if(kind==='mallorn'){
    for(let j=0;j<2;j++) {
      const r=58+j*66
      const ring=Array.from({length:41},(_,i)=>[Math.sin(i*TAU/40)*r,Math.cos(i*TAU/40)*r])
      lane(3,...ring)
      for(let i=0;i<5+j*5;i++) {
        const a=(i+.5)*TAU/(5+j*5)
        house('treehouse',Math.sin(a)*(r+14),Math.cos(a)*(r+14),a,.8+rng()*.67)
      }
    }
    lane(3,[0,-124],[0,-58],[0,-28],[25,-23],[57,0],[124,0])
    return sitePlan
  }else if(kind==='inn'){
    lane(6,[-320,31],[-93,27],[-10,24],[116,35],[310,79])
    lane(5,[-39,-244],[-18,-117],[-26,-32],[-10,24],[3,87],[56,253])
  }else if(site.id==='edoras'){
    for(const r of [55,99,151,198])lane(4,...Array.from({length:65},(_,i)=>[Math.sin(i*TAU/64)*r,Math.cos(i*TAU/64)*r]))
    for(const a of [0,.29,.56,.81,1.22,1.47,1.74]){
      lane(3.56,...[55,99,151,198].map((r,i)=>[Math.sin(Math.PI*a+i*.098)*r,Math.cos(Math.PI*a+i*.098)*r]))
    }
  }else if(site.layout==='rings') {
    lane(5,[0,400],[0,35],[0,0])
    for(const r of [45,92,153])lane(4,...Array.from({length:49},(_,i)=>[Math.sin(i*TAU/48)*r,Math.cos(i*TAU/48)*r]))
  }else{
    if(northSouth(site.id))lane(5,[-365,0],[0,0],[360,0])
    else lane(5,[0,-400],[0,-106],[0,0],[0,121],[50,296])
    lane(3,[-350,10],[-121,15],[0,16],[76,23],[320,48])
  }
  if(kind==='havens'){seaPort(sitePlan);lanes.push(...streetLanes(site,ways))}
  const single=site.kind==='house'||site.kind==='tower'
  if(single) {
    if(site.kind==='house'){
      const [x,z]=[[0,-27],[24,-29],[-26,-28],[-31,37],[27,42],[-42,-14]].find(([u,v])=>open(u,v,23))??[33,-44]
      house(type,x,z,0,1.28)
    }
    return sitePlan
  }
  const r=site.extent*900, count=Math.round(s*({town:50,village:24,city:95,ruin:14,fort:12,refuge:30} as Record<string,number>)[site.kind] || s*32)
  if(kind==='village'&&s>0){
    for(const [x,z] of [[0,-19],[-21,-22],[22,-22],[31,41],[-32,34],[18,-42]]){
      if(!open(x,z,21))continue
      house(type,x,z,0,1.32)
      break
    }
  }
  for(let i=0;buildings.length<count && i<count*9;i++) {
    const a=rng()*TAU,d=(kind==='sanctuary'?114:kind==='village'?21:39)+rng()*r*.82
    let x=Math.cos(a)*d,z=Math.sin(a)*d
    if(site.layout==='terraces') z=Math.round(z/44)*44
    if(site.layout==='lanes' && i%2===0){x=(Math.round(x/40)+.5)*40;z=Math.round(z/25)*25}
    if(!open(x,z,type==='pavilion'?23:type==='smial'?20:17))continue
    if((kind==='sanctuary'||site.feature==='waterfall')&&(z< -88||z>192||Math.abs(x)<22))continue
    if(site.id==='edoras'&&(d>214||d<47||Math.abs(x)<25&&z<0))continue
    if(kind==='meadHall'&&Math.abs(x)<22&&z>-68&&z<24)continue
    if(kind==='havens'){
      const q=portPoint(x,z,-waterfront(site).yaw)
      if(q.x< -72||Math.abs(q.x)<32&&q.z<0&&q.z>-65||Math.abs(Math.abs(q.x)-63)<25&&Math.abs(q.z)<26)continue
    }
    house(site.feature==='camp'?'tent':kind==='inn'&&i%6===0?'smial':type,x,z,site.layout==='rings'?-a-Math.PI*.5:(z>16?Math.PI:0)+rng()*.5-.25,.73+rng()*.63)
  }
  return sitePlan
}
