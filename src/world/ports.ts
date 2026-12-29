import { mix, noise, random, smooth, TAU, type Point } from './math'
import type { Site } from './refinement'
import type { Plan } from './settlement'

/** Timber platform footprints, beams of ships and all elevations are in
 * metres. The same plan drives mesh construction, foot traffic and exports. */
export interface Pier extends Point {
  width:number
  depth:number
  yaw:number
  top:number
  use:'causeway'|'street'|'berth'|'quay'|'market'|'landing'
}
export interface Vessel extends Point {
  yaw:number
  length:number
  sail:boolean
  rig:'skiff'|'trader'|'ship'
  seed:number
}
export interface Port {
  piers:Pier[]
  boats:Vessel[]
  /** Sea level relative to the plan origin, in metres. */
  tide:number
  yaw:number
  stands:(Point&{yaw:number})[]
}
export const shores:Record<string,[number,number]>={
  // Water level in world metres and yaw of the port's inward normal.
  'pelargir':[.2,1.765], 'harlond-gondor':[18.14,2.3754],
  'forlond':[0,1.36], 'harlond':[0,-1.18], 'umbar':[0,-.74],
  'grey-havens':[0,0], 'edhellond':[0,1.24]
}
export function waterfront(site:Pick<Site,'id'>) {
  const [tide,yaw]=shores[site.id]??[0,0]
  return {yaw,tide}
}
export function portPoint(x:number,z:number,yaw:number) {
  return {x:x*Math.cos(yaw)+z*Math.sin(yaw),z:z*Math.cos(yaw)-x*Math.sin(yaw)}
}
/** West is the water in a harbour's unrotated plan. At Esgaroth the
 * settlement itself stands out on the lake to the east of dry land. */
export function portSurface(site:Site,x:number,z:number,h:number) {
  if(site.id==='lake-town'){
    const bank=x+.232+noise(z*8,x*2,231)*.081+.021*noise(z*39,x*27,714)+.008*noise(z*85,x*113,119)
    const shelter=Math.exp(-(((z-.318)/.108)**2))*smooth(-.54,-.23,x)*.227
    const d=shelter-bank
    if(d<=0)return 174
    const slope=3.1*smooth(0,.029,d)+smooth(.017,.36,d)*(4+noise(x*8,z*7,330)*4)
    return 174+slope+smooth(.016,.092,d)*(.87*noise(x*39,z*32,716)+.23*noise(x*97,z*103,45))
  }
  const {yaw,tide}=waterfront(site)
  const p=portPoint(x,z,-yaw)
  const d=p.x+.116+.032*noise(p.x*11,p.z*8,613)+.009*noise(p.x*46,p.z*49,815)
  const land=tide+3.25+h*smooth(-.06,.15,p.x)+smooth(.075,.61,p.x)*(9+11*noise(x*7,z*7,341))
  return mix(tide||-3.1,land,smooth(-.017,.018,d))
}
export function onPier(port:Port,x:number,z:number,margin=0) {
  for(const p of port.piers) {
    const dx=x-p.x,dz=z-p.z
    if(Math.abs(dx)>p.width+p.depth+margin||Math.abs(dz)>p.width+p.depth+margin)continue
    const c=Math.cos(p.yaw),s=Math.sin(p.yaw)
    if(Math.abs(dx*c-dz*s)<=p.width*.5+margin&&Math.abs(dz*c+dx*s)<=p.depth*.5+margin)return p
  }
}
/** A sheltered round market basin, connected by an open channel to the lake. */
export function lakeTown(plan:Plan) {
  const port:Port={piers:[],boats:[],stands:[],yaw:0,tide:0}
  plan.port=port
  const rng=random(plan.site.seed+323)
  const top=2.78
  const pier=(use:Pier['use'],x:number,z:number,width:number,depth:number,yaw=0)=>{
    const lift=use==='market'?.027:use==='quay'?.016:use==='landing'?.008:0
    port.piers.push({x,z,width,depth,yaw,top:top+lift+.00038*(port.piers.length%13),use})
  }
  const lane=(x:number,z:number,xx:number,zz:number,width=3)=>{
    plan.lanes.push({points:[{x,z},{x:xx,z:zz}],width})
  }
  const house=(x:number,z:number,yaw:number,width:number,depth:number,height:number)=>{
    plan.buildings.push({type:'stilt',x,z,yaw,width,depth,height,seed:Math.floor(rng()*147377),floor:top})
  }
  const boat=(x:number,z:number,length:number,yaw=0,sail=false)=>{
    port.boats.push({x,z,yaw,length,rig:length>11?'trader':'skiff',sail,seed:Math.floor(rng()*3e6)})
  }
  pier('causeway',-185,0,164,7.8)
  lane(-280,0,-33,0,4)
  pier('quay',-69,0,85,11)
  for(const sign of [-1,1]){
    pier('quay',0,sign*48,95,28)
    pier('street',0,sign*38,193,6)
    lane(-96,sign*38,96,sign*38)
    for(const x of [-91,-53,53,91]){
      const end=Math.abs(x)===91?94:113
      pier('street',x,sign*(end+14)*.5,22,end-14)
      lane(x-Math.sign(x)*7,sign*14,x-Math.sign(x)*7,sign*end,2.7)
      for(let j=0;j<Math.floor(end/17);j++){
        const z=21+j*16
        if(z+7>=end||Math.abs(z-38)<6)continue
        house(x+Math.sign(x)*2.35,sign*z,-Math.sign(x)*Math.PI/2,9+rng()*3.3,9+rng()*3.4,5+rng()*6)
      }
    }
    pier('quay',0,sign*89,203,22)
    lane(-98,sign*82,98,sign*82)
    for(let j=-2;j<=2;j++){
      house(j*16,sign*91,sign>0?Math.PI:0,10+rng()*3.02,9+rng()*3.1,5.2+rng()*4)
    }
    for(let j=-3;j<=3;j++){
      if(!j&&sign===-1||Math.abs(j)>2)continue
      const x=j===0?0:Math.sign(j)*(Math.abs(j)===1?19:34)
      house(x,sign*52,sign>0?Math.PI:0,j?11:16,12,j?7+rng()*3:10.4)
    }
    for(const x of [-88,-54,-27,19,54,86]){
      const depth=15+rng()*21
      pier('berth',x,sign*(99+depth/2),4.45,depth)
      boat(x+(x>0?-1:1)*(Math.abs(x)===54?15:5),sign*(99+depth*.66),8.3+rng()*7.1,sign>0?0:Math.PI,x===54)
    }
    pier('street',-101,sign*14,20,25)
    lane(-105,sign*5,-105,sign*33)
    // The east side is split to leave a navigable channel.
    if(sign>0){
      for(const side of [-1,1])pier('landing',66,side*16,84,8)
    }else {pier('landing',-34,0,20,44);lane(-36,-38,-36,38)}
    pier('street',-105,sign*59,6,72)
    lane(-105,0,-105,sign*87)
    for(const x of [2,-23,27])boat(x,sign*70,11.3+rng()*7.4,Math.PI*.5,x===-23&&sign===1)
    for(const x of [-31,-20,20,31])port.stands.push({x,z:sign*42,yaw:sign>0?Math.PI:0})
    port.stands.push({x:-40,z:sign*11,yaw:Math.PI/2})
  }
  const market:Point[]=[]
  for(let i=2;i<=26;i++){
    const a=i*TAU/28
    const x=26*Math.cos(a),z=26*Math.sin(a)
    pier('market',x,z,8.41,19,Math.PI*.5-a)
    market.push({x,z})
  }
  plan.lanes.push({width:4,points:market})
  house(0,-52,0,23.4,16.5,12.4)
  // Gatehouses on the town side, with shore huts beyond the bridge.
  for(const sign of [-1,1]){
    house(-104,sign*10,sign<0?0:Math.PI,9.9,8.9,12.3)
    const x=-276+sign*6,z=sign*13.8
    plan.buildings.push({type:'cottage',x,z,yaw:sign>0?Math.PI:0,width:11,depth:8.5,height:5.2,seed:911+sign})
    for(let j=0;j<3;j++)plan.trees.push({x:x-11-rng()*19,z:sign*(16+13*j)})
  }
  for(let i=0;i<3;i++){
    boat(3+i*32,7.7,8+i*2.3,-Math.PI/2)
    boat(-72,[-63,-21,56][i],13.6,Math.PI+.05,i===0)
  }
  boat(-6,-10,8.2,1.09)
  boat(132,-38,24,.43,true)
  boat(143,39,16,-2.6,true)
  boat(66,134,21,-.79,true)
  boat(-130,90,13,-1.03,true)
  boat(-148,-76,15.8,2.15,true)
  if((plan.site.detail??0)>0)for(const side of [-1,1])for(let j=0;j<(plan.site.detail??0)*2;j++){
    boat(163+22*j,side*(29+rng()*103),8+rng()*14,rng()*TAU,j%2===0)
  }
}
export function seaPort(plan:Plan) {
  const {yaw}=waterfront(plan.site)
  const port:Port={piers:[],boats:[],stands:[],yaw,tide:-3.25}
  plan.port=port
  const at=(x:number,z:number)=>portPoint(x,z,yaw)
  const rng=random(plan.site.seed+937)
  const elven=plan.site.style==='elven'
  const pier=(x:number,z:number,w:number,d:number,use:Pier['use'])=>{
    port.piers.push({...at(x,z),width:w,depth:d,yaw,top:.22+(use==='quay'?.023:0),use})
  }
  plan.lanes.length=0
  const lane=(x:number,z:number,a:number,b:number,width=5)=>plan.lanes.push({points:[at(x,z),at(a,b)],width})
  pier(-114,0,39,224,'quay')
  lane(-102,-108,-102,108)
  lane(-196,0,289,0,6)
  lane(0,-230,0,226,6)
  lane(-130,88,163,88)
  lane(-130,-88,220,-88)
  for(let i=-2;i<=2;i++) {
    const z=i*44,w=i===0?114:Math.abs(i)===1?76:49
    pier(-130-w/2,z,w,i?7:13,'berth')
    lane(-127,z,-122-w,z,3.5)
    for(const side of [-1,1]){
      const ship=i===0||side===1&&Math.abs(i)===1
      const length=ship?i===0?47:35:16+rng()*12
      port.boats.push({...at(-123-w*.72,z+side*(i?10.5:14)),yaw:yaw-Math.PI*.5,length,
        rig:ship?'ship':'trader',sail:ship||rng()<.32,seed:Math.floor(rng()*9e5)})
      port.stands.push({...at(-119,z+side*11),yaw:yaw+Math.PI*.5})
    }
  }
  for(let j=0;j<4+(plan.site.detail??0);j++){
    port.boats.push({...at(-288-rng()*69,149-53*j),yaw:yaw-1.35+rng()*.8,
      length:21+rng()*(elven?23:15),rig:elven?'ship':'trader',sail:true,seed:Math.floor(rng()*9e5)})
  }
}
