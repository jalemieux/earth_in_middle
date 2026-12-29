import { BufferGeometry, Float32BufferAttribute, Mesh, MeshStandardMaterial, DoubleSide } from 'three'
import { cityGate, cityRoad, polar, rampHalf, shoulderHalf, shoulderLevel, westernRoad, whiteFloor, whiteRing, type StreetPoint } from '../world/citadel'
import { distance, random, TAU } from '../world/math'
import type { Building } from '../world/settlement'
import { type Kit, type Vec } from './kit'
import { sampler } from './surfaces'

const stone=0xefe9d7,white=0xfbf5df,cream=0xe6d5b6,grey=0xa4a5a0,dark=0x393e44
const blue=0x34475c,gold=0xdcae59,bronze=0xae8144,glass=0xffd589,shadow=0x303741

/** A ruled strip with common vertices through bends. Paired kerbs, caps and
 * parapets follow the same cross sections, all the way to the next threshold. */
function pavement(k:Kit){
  const pos:number[]=[],uv:number[]=[],idx:number[]=[]
  function section(points:StreetPoint[],landing=false,west=false){
    const rows=points.map((p,i)=>{
      const prev=points[Math.max(0,i-1)],next=points[Math.min(i+1,points.length-1)]
      const length=distance(prev,next)
      const nx=(next.z-prev.z)/length,nz=(prev.x-next.x)/length
      return (w:number,h:number):Vec=>[p.x+nx*w,p.y+h,p.z+nz*w]
    })
    let prior=0
    for(const [i,row] of rows.entries()){
      const p=points[i],first=pos.length/3
      for(const w of [-rampHalf,rampHalf]){
        pos.push(...row(w,.033));uv.push(w*.32,p.at*.313)
      }
      if(i===0){prior=first;continue}
      idx.push(prior,first,prior+1,prior+1,first,first+1)
      prior=first
      const prev=rows[i-1],q=points[i-1]
      const y=Math.floor((p.y-21.36-.001)/32)
      const support=y<0?-.65:whiteFloor(y)-.25
      for(const s of [-1,1]){
        if(landing&&s===1&&q.at>=5.98&&q.at<22||west)continue
        const w=s*rampHalf
        const m=pos.length/3
        const a=prev(w,.025),b=row(w,.025)
        const bottom=support-.45
        pos.push(...a,...b,a[0],bottom,a[2],b[0],bottom,b[2])
        uv.push(q.at/4,q.y/4,p.at/4,p.y/4,q.at/4,bottom/4,p.at/4,bottom/4)
        idx.push(m,m+1,m+2,m+1,m+3,m+2)
        k.beam('stone',cream,prev(w,.27),row(w,.27),.63)
        k.beam('plaster',white,prev(w,.965),row(w,.965),.33)
        k.beam('stone',0xab8258,prev(w-s*.7,.03),row(w-s*.7,.03),.084)
        if(i%2===0||distance(p,q)>2){
          k.beam('masonry',stone,row(w,.1),row(w,1.19),.58)
          k.beam('gold',gold,row(w,1.2),row(w,1.28),.53)
        }
        const num=Math.floor(distance(p,q)/1.64)
        for(let j=1;j<=num;j++){
          const t=j/(num+1),x=a[0]+t*(b[0]-a[0]),z=a[2]+t*(b[2]-a[2])
          k.box('plaster',white,x,a[1]+t*(b[1]-a[1])+.71,z,.159,.65,.159)
        }
      }
    }
  }
  for(const [i,{points}] of cityRoad.slice(0,-1).entries())section(points,i===6)
  section(westernRoad[0].points.slice(1),false,true)
  const g=new BufferGeometry()
  g.setAttribute('position',new Float32BufferAttribute(pos,3))
  g.setAttribute('uv',new Float32BufferAttribute(uv,2))
  g.setIndex(idx)
  g.computeVertexNormals()
  const mat=new MeshStandardMaterial({map:sampler('grassy_cobblestone'),color:0xe2d6bb,roughness:.95,side:DoubleSide})
  mat.userData.transient=true
  const mesh=new Mesh(g,mat)
  mesh.name='ascent cobble'
  mesh.castShadow=mesh.receiveShadow=true
  k.attach(mesh)
}

function banner(k:Kit,x:number,y:number,z:number,s=1) {
  k.frame(x,y,z,0,()=>{
    k.box('plaster',blue,0,0,0,2.03,5.28,.076)
    k.box('gold',gold,0,2.69,0,2.57,.095,.18)
    for(const u of [-1,1]){
      k.box('gold',bronze,u*.949,0,.054,.053,5.32,.033)
      for(let j=0;j<3;j++)k.beam('plaster',white,[0,-.68+j*.46,.071],[u*(.6-.08*j),-.27+j*.5,.07],.116)
      k.beam('plaster',white,[0,-1.05,.071],[u*.346,-1.31,.071],.086)
    }
    k.box('plaster',white,0,-.19,.088,.143,1.83,.09)
    for(let j=-3;j<=3;j++)k.box('plaster',white,j*.224,1.79-.071*j*j,.065,.137,.137,.085,0,0,.785)
  },s)
}
function lamp(k:Kit,x:number,y:number,z:number) {
  k.add('column','iron',shadow,x,y+.43,z,.43,1.14,.43)
  k.add('column','gold',bronze,x,y+1,z,.73,.19,.73)
  k.add('column','glass',glass,x,y+1.54,z,.561,.96,.561)
  k.add('cone','gold',gold,x,y+2.25,z,.91,.556,.91)
  for(let i=0;i<4;i++)k.box('iron',dark,x+.284*Math.cos(i*1.57),y+1.56,z+.284*Math.sin(i*1.57),.062,1.24,.062)
}
function gate(k:Kit,index:number) {
  const g=cityGate[index]
  const first=index===0,masonry=first?0x41484e:stone,h=first?19.6:14.4
  k.frame(g.x,g.y,g.z,Math.PI/2-g.a,()=>{
    k.add('vault','masonry',masonry,0,h/2-.38,0,17.53,h,7.58)
    for(const d of [-1,1]){
      k.add('archway','plaster',first?0x928675:white,0,h*.382-.32,d*3.76,13.31,h*.82,.57)
      k.add('archway','gold',gold,0,h*.382-.34,d*4.072,12.24,h*.795,.05)
      k.add('jewel','gold',gold,0,h*.861,d*4.1,1.72,2.21,.92)
    }
    k.box('masonry',masonry,0,h-.19,0,21.1,1.17,8.5)
    for(let i=-4;i<=4;i++)k.box('masonry',masonry,1.75*i,h+.81,3.29,1.13,1.9,1.16)
    for(const s of [-1,1]){
      const x=s*11.8
      k.add('column','masonry',masonry,x,(h-7)*.5,0,12.78,h+19,12.78)
      for(const dy of [-1,5,h-4,h+2,h+5.9]){
        k.add('trim','plaster',first?0x6d7574:white,x,dy,0,13.57,.99,13.57)
        k.add('column','gold',bronze,x,dy+.61,0,13.11,.22,13.11)
      }
      for(let i=0;i<14;i++){
        const a=TAU*i/14,xx=x+5.86*Math.sin(a),z=5.86*Math.cos(a)
        k.box('masonry',masonry,xx,h+7.16,z,1.49,2.34,1.64,a)
        if(i%2)k.add('lancet','plaster',shadow,x+6.37*Math.sin(a),h-1,6.37*Math.cos(a),1.14,3.93,.17,0,a)
      }
      k.add('post','gold',gold,x,h+11,0,.29,12,.29)
      k.add('pennant','plaster',blue,x+2.4,h+15,0,4.8,2.2,1.2)
      banner(k,x,h*.57,6.51,first?2:1.36)
      lamp(k,s*6.34,.23,4.63)
      if(first){
        k.box('oak',0x422d20,s*5.57,5.3,0,.59,10.92,6.78)
        for(let j=0;j<5;j++)k.box('iron',0x2c2421,s*5.21,1+j*2,0,.21,.31,6.94)
      }
    }
  })
}
/** A terrace house has its own floor datum. Variations share the stone courses,
 * window rhythm and roof pitches of the district. */
export function townhouse(k:Kit,b:Building) {
  const rng=random(b.seed)
  const w=b.width,d=b.depth,h=b.height,front=d*.5
  const facade=[0xeee6d3,0xd8d5cc,0xddd5c2,0xcdbda4,0xeee7d1][b.seed%5]
  const roof=b.seed%9===0?0x8d6151:b.seed%3?0x667282:0x637a78
  k.box('masonry',facade,0,h*.5,0,w,h,d)
  k.box('stone',grey,0,.533,0,w+.38,1.29,d+.43)
  k.box('plaster',white,0,h-.23,0,w+.8,.52,d+.78)
  k.add('gable','slate',roof,0,h+2,0,w+.94,4.26,d+1.18)
  k.box('stone',cream,-w*.28,h+2.6,-d*.24,1.36,5,1.39)
  k.box('plaster',grey,-w*.28,h+5.1,-d*.24,1.73,.35,1.79)
  k.add('lancet','oak',0x734829,0,1.85,front+.08,2.18,3.72,.26)
  k.add('archway','plaster',white,0,2.07,front+.11,2.61,4.24,.42)
  for(const s of [-1,1]){
    k.box('plaster',white,s*.475*w,h*.5,front,.61,h,.32)
    const x=w*.28*s
    for(let j=0;j<2;j++){
      const y=j?h-2.38:2.32
      k.box('plaster',shadow,x,y,front+.131,1.41,2.4,.23)
      k.box('glass',rng()>.21?0x6e6650:0xefbd67,x,y,front+.27,.99,1.91,.067)
      k.box('plaster',cream,x,y-1.21,front+.286,1.76,.23,.73)
    }
  }
  if(h>11&&b.seed%2===0){
    k.box('plaster',white,0,4.42,0,w+.54,.413,d+.75)
    k.box('masonry',stone,0,4.49,front,6.61,.52,2.77)
    k.add('lancet','plaster',shadow,0,6.28,front+.06,1.74,3.21,.219)
    k.box('iron',dark,0,5.83,front+1.24,6.41,.154,.14)
    for(let i=-3;i<=3;i++)k.box('iron',dark,i,5.21,front+1.24,.104,1.27,.103)
  }
}
function rings(k:Kit){
  for(const [tier,g] of cityGate.entries()){
    const {r,y}=g
    const wall=tier?stone:0x333941
    k.add('drum','masonry',wall,0,y-18,0,r*2,36,r*2)
    k.add('drum','cobble',tier===6?white:0xd9d2bb,0,y-.135,0,r*2,.27,r*2)
    for(const dy of [-23.6,-3.43,-1.15])k.add('drum','masonry',tier?cream:0x4a4b4b,0,y+dy,0,r*2+.54,.62,r*2+.54)
    const n=Math.round(TAU*r/3.54)
    for(let i=0;i<n;i++){
      const a=TAU*i/n,u=Math.cos(a),v=Math.sin(a),yaw=Math.PI/2-a
      const x=r*u,z=r*v
      if(tier<=5&&x< -94&&Math.abs(z)<(tier===5?9:shoulderHalf(x)+6))continue
      if(Math.hypot(g.x-x,g.z-z)<13||x>56&&x<308&&Math.abs(z)<9)continue
      k.box('masonry',wall,x,y+.265,z,TAU*r/n+.09,1.19,1.33,yaw)
      k.box('masonry',wall,x,y+1.44,z,1.97,1.65,1.54,yaw)
      k.box('plaster',tier?white:0x666765,x,y+2.32,z,2.09,.23,1.64,yaw)
      if(i%11===0&&Math.hypot(x-g.x,z-g.z)>24){
        k.add('column','masonry',wall,(r+2.18)*u,y-13,(r+2.18)*v,7.36,37.7,7.36)
        k.add('trim','stone',tier?cream:0x4c504e,(r+2.18)*u,y+4.6,(r+2.18)*v,8.18,1.4,8.18)
        if(tier>2)k.add('cone','slate',blue,(r+2.18)*u,y+10.1,(r+2.18)*v,8.81,10.11,8.81)
        k.add('lancet','plaster',shadow,(r+5.81)*u,y+1,(r+5.81)*v,1,3.11,.23,0,yaw)
      }else if(i%4===0){
        k.box('masonry',tier?cream:0x373d43,x,y-16,z,1.83,28,1.58,yaw)
        if(tier)k.add('lancet','plaster',shadow,(r+1)*u,y-8,(r+1)*v,.79,3.47,.55,0,yaw)
      }
    }
    gate(k,tier)
  }
}
/** The rock spur is split around the actual road, with four transverse
 * vaults and the final passage leading lengthwise into the Citadel. */
function keel(k:Kit){
  const top=whiteFloor(6)
  for(let level=1;level<=5;level++){
    const r=whiteRing(level)-24
    const width=20-level*.6,depth=14+level*1.04
    const points=cityRoad[level+1].points
    const base=level===5?points.at(-1)!.y:points.find(p=>Math.abs(p.z)<.001)!.y
    const rise=top-base
    if(level===5){
      // Longitudinal cut from the last bend, roof tied into the east gate.
      k.add('vault','masonry',cream,r-15,top+4.84,0,18.7,13.13,18.4,0,Math.PI*.5)
      k.box('rock',grey,r+17.18,top-17.2,0,13.66,35.21,depth)
      k.box('masonry',white,r-12,top+11.71,0,24,1.44,21.84)
      // The last passage opens to the southeast where the road turns.
      k.box('rock',grey,r+2,top+4, -8.34,20,16.4,4.4)
      k.box('masonry',stone,r+1,top+10.82,0,21.8,3.7,20.4)
      k.add('vault','masonry',cream,r+1.32,top-.21,9.1,20.2,24.28,2.75)
      for(const side of [-1,1])lamp(k,r+1+side*6.96,top-2,10.88)
      continue
    }
    k.add('vault','rock',0xb8b3a5,r,base+4.15,0,20.37,16.8,depth)
    k.box('rock',0xb1ada3,r,top-(rise-11.87)*.5,0,20.31,rise-11.87,depth)
    for(const s of [-1,1]){
      k.box('rock',grey,r+17.02*s,top*.5,0,14.12,top,depth+.81)
      k.box('masonry',stone,r+18.2*s,top-8.1,0,3.42,16.49,depth+2.1)
      k.add('archway','masonry',stone,r,base+4.9,s*(depth+.26)*.5,14.7,12.75,.94)
      k.add('archway','gold',bronze,r,base+4.84,s*(depth+1.26)*.5,13.86,12.25,.17)
      for(const d of [-1,1])lamp(k,r+d*6.95,base+1,s*(depth*.5+.72))
    }
    k.box('stone',cream,r,top-1.72,0,48.46,4.15,width)
    for(const s of [-1,1]){
      k.box('masonry',white,r,top+.72,s*width*.46,48.3,1.65,1.32)
      for(let j=0;j<12;j++)k.box('masonry',white,r-22+j*4,top+2.28,s*width*.46,2.51,2.13,1.4)
    }
  }
}

/** The late Third Age tree is a bare white trunk with forked, weathered limbs. */
function whiteTree(k:Kit){
  const rng=random(3400)
  function limb(from:Vec,a:number,rise:number,len:number,w:number,stage:number) {
    const dy=Math.sin(rise),d=len*Math.cos(rise)
    const to:Vec=[from[0]+Math.cos(a)*d,from[1]+dy*len,from[2]+Math.sin(a)*d]
    const mid:Vec=[(from[0]+to[0])*.5+(rng()-.5)*len*.24,
      (from[1]+to[1])*.5+(rng()-.5)*len*.16,(from[2]+to[2])*.5+(rng()-.5)*len*.27]
    k.beam('plaster',stage===5?0xdbd8c4:0xfff8da,from,mid,w,true)
    k.beam('plaster',white,mid,to,w*.78,true)
    k.add('bush','plaster',white,...mid,w*1.027,w*1.03,w)
    if(!stage)return
    for(const u of [-1,1]){
      const angle=a+u*(.25+rng()*.93)
      limb(to,angle,.18+rng()*1.44,len*(.58+rng()*.21),w*(.49+rng()*.265),stage-1)
    }
  }
  k.frame(24,whiteFloor(6),-8.1,0,()=>{
    k.add('post','plaster',cream,0,1.8,0,1.65,4.14,1.6,.1,.15,-.082)
    for(let i=0;i<8;i++){
      const a=i*TAU/8
      k.beam('plaster',white,[0,1,0],[Math.cos(a)*2.5,.04,Math.sin(a)*2.5],.44,true)
      limb([.155,2.55+rng()*1.12,.17],a,.38+.91*rng(),2.7+rng()*1.89,.47+rng()*.24,4)
    }
    k.add('column','sod',0x708544,0,.021,0,7.81,.11,7.81)
    k.add('ring','stone',cream,0,.107,0,8.2,8.2,4,Math.PI*.5)
  })
}
function fountain(k:Kit){
  const top=whiteFloor(6)
  k.frame(25,top,0,0,()=>{
    k.add('drum','stone',0xdad5ca,0,.25,0,10.55,.71,10.55)
    k.add('ring','plaster',white,0,.677,0,10.5,10.5,9.75,Math.PI*.5)
    k.add('ring','gold',bronze,0,.952,0,10.128,10.128,1.9,Math.PI*.5)
    k.add('drum','water',0x5da5ad,0,.702,0,9.46,.1,9.46)
    k.add('post','plaster',white,0,1.94,0,1.29,3.2,1.29)
    for(const i of [1,2]){
      k.add('trim','stone',cream,0,i*1.52+.36,0,5.93-i*1.59,.59,5.93-i*1.59)
      k.add('column','water',0x82c4ca,0,i*1.52+.656,0,5.6-i*1.58,.044,5.6-i*1.58)
      for(let j=0;j<12;j++){
        const a=j*TAU/12,q=polar((5.93-i*1.59)/2,a),u=polar((7.22-i*1.59)/2,a)
        k.beam('water',0x9de2e9,[q.x,i*1.52+.64,q.z],[u.x,(i-1)*1.52+.66,u.z],.089,true)
        k.add('bush','foam',0xe7fdf6,u.x,(i-1)*1.52+.78,u.z,.59,.23,.57)
      }
    }
    k.add('spire','gold',gold,0,4,0,.52,1.46,.52)
  })
}
function highCourt(k:Kit){
  const top=whiteFloor(6)
  // The tower rises 300 feet above the seventh court.
  k.frame(-14,top,0,Math.PI*.5,()=>{
    k.box('masonry',stone,0,11.04,3.61,41.21,22.3,33.55)
    k.box('plaster',white,0,22.06,3.61,42.78,1.65,34.81)
    k.box('masonry',cream,0,3,5.23,41.38,6,31.42)
    for(let i=0;i<9;i++)k.box('plaster',stone,0,i*.329,23-i*.29,18,.33,3.21)
    for(let i=-3;i<=3;i++){
      const x=i*5.58
      k.add('lancet',i===0?'oak':'plaster',i===0?0x513017:shadow,x,8,21.07,4,10,.52)
      k.add('archway','plaster',white,x,8.4,21.26,5,11,.77)
      k.add('column','plaster',white,x-2.71,9.3,21.3,.66,18.63,.66)
      if(i)banner(k,x,16.1,21.14,1.08)
    }
    k.add('gable','plaster',white,0,25.8,21.29,39.55,8.4,1.32)
    k.add('ring','gold',gold,0,24.71,22.1,5.31,5.31,7.46)
    for(const side of [-1,1]){
      k.add('column','masonry',white,side*18.9,14.17,18.91,5.79,30.5,5.79)
      k.add('spire','slate',blue,side*18.9,34.5,18.91,6.45,13,6.45)
    }
    k.add('column','masonry',stone,0,38.62,0,23,37.91,23)
    k.add('trim','plaster',white,0,57.3,0,25,2.33,25)
    k.add('column','plaster',white,0,63.62,0,16.18,12.66,16.18)
    for(let i=0;i<12;i++){
      const a=i*TAU/12,s=Math.sin(a),c=Math.cos(a)
      k.add('post','plaster',white,s*11.29,40,11.29*c,1.67,34,1.67)
      k.add('lancet','plaster',blue,s*11.51,45,11.51*c,2.34,13.6,.56,0,a+.13)
      k.add('lancet','glass',glass,s*8.1,63.62,c*8.1,1.78,8.89,.22,0,a)
      k.add('spire','plaster',white,s*10,65.61,10*c,2.86,16.31,2.86)
    }
    k.add('trim','gold',gold,0,70,0,17.82,.91,17.82)
    k.add('spire','plaster',white,0,79.32,0,17.74,18.7,17.74)
    k.add('post','gold',gold,0,89.18,0,.41,4.52,.41)
    k.add('pennant','plaster',blue,4.64,89.87,0,9.36,3.08,1.13)
    for(const s of [-1,1])k.frame(s*36,0,7,-s*Math.PI/2,()=>{
      k.box('masonry',stone,0,6.3,0,56,12.65,14.58)
      k.add('gable','slate',0x5d7178,0,15.64,0,15.67,6.81,57.3,0,Math.PI/2)
      for(let i=-4;i<=4;i++){
        const x=i*5.88
        k.box('plaster',shadow,x,5.64,7.42,4.68,10.89,.31)
        k.add('vault','plaster',cream,x,5.65,8,5.92,11.4,2.64)
        k.add('column','plaster',white,x-2.71,6.03,9.3,.99,12.2,.99)
        if(i%2)lamp(k,x-2.71,2.6,10)
      }
    })
  })
}
export function whiteCity(k:Kit) {
  rings(k)
  pavement(k)
  keel(k)
  hallows(k)
  highCourt(k)
  courtyard(k)
  whiteTree(k)
  fountain(k)
}

/** Small family vaults and a larger pillared house at the end of the street.
 * All local facades face +z. The overall scale varies with the available plot. */
function mausoleum(k:Kit,wide:boolean){
  const w=wide?25.8:15.8,h=wide?17.9:10.4,d=wide?18:12
  for(let j=0;j<4;j++)k.box('stone',j%2?stone:cream,0,.183*j,1,w+1.7-j*.31,.24,d+5-j*.76)
  k.box('masonry',stone,0,h*.5,0,w,h,d)
  k.box('plaster',cream,0,h,0,w+.53,.8,d+.54)
  const front=d/2
  k.box('plaster',shadow,0,5.2,front+.11,6.24,10.2,.29)
  k.add('vault','plaster',white,0,5.2,front+.21,7.92,10.69,.76)
  for(const side of [-1,1]){
    k.box('iron',0x514338,side*1.28,3.18,front+.38,2.5,6.22,.24)
    for(const y of [1.2,3.4,5.6])k.box('gold',bronze,side*1.37,y,front+.545,2.31,.08,.1)
    k.add('ring','gold',gold,side*.48,2.4,front+.593,.51,.51,1)
    for(let j=-1;j<=1;j++){
      k.add('lancet','plaster',shadow,side*(w/2+.09),h*.54,j*d*.27,1.76,h*.55,.22,0,Math.PI/2)
      k.box('masonry',cream,side*(w/2+.07),h*.5,(j-.46)*d*.27,.6,h,.85)
    }
    for(let j=0;j<(wide?4:2);j++){
      const x=side*(.445*w-j*3.23),z=front+2.07
      k.add('post','plaster',white,x,h*.5,z,1.21,h,1.21)
      for(const y of [.94,h-1.03])k.add('trim','stone',cream,x,y,z,1.58,.74,1.58)
    }
  }
  k.box('stone',cream,0,h-.16,front+1.16,w+.53,1.1,3.88)
  k.add('gable','slate',blue,0,h+2.49,1.4,w+1.92,5.59,d+4.5)
  k.add('gable','plaster',white,0,h+2.13,front+3.73,w+.8,5,.64)
  k.add('gable','plaster',grey,0,h+1.96,front+4.084,w-2.45,3.73,.084)
  k.add('ring','gold',gold,0,h+1.7,front+4.16,2.55,2.55,4)
  for(let j=0;j<8;j++){
    const a=j*TAU/8
    k.add('jewel','plaster',white,Math.sin(a)*.58,h+1.7+Math.cos(a)*.58,front+4.18,.24,1.06,.28,0,0,-a)
  }
  if(wide){
    k.add('column','masonry',stone,0,h+4.2,-1,10,7,10)
    for(let j=0;j<12;j++){
      const a=j*TAU/12
      k.add('lancet','glass',glass,Math.sin(a)*4.99,h+5.7,Math.cos(a)*4.99-1,1.24,2.54,.24,0,a)
    }
    k.add('trim','plaster',cream,0,h+7.74,-1,11.2,.6,11.2)
    k.ball('slate',blue,0,h+8,-1,10.97,11.52,10.97)
    k.add('spire','gold',gold,0,h+15.04,-1,1.54,5.01,1.54)
  }
}

function effigy(k:Kit,x:number,y:number,z:number,dir:number){
  k.frame(x,y,z,dir,()=>{
    k.box('stone',grey,0,.64,0,1.26,1.52,1.26)
    for(const level of [.24,1.37])k.box('stone',cream,0,level,0,1.57,.32,1.57)
    k.add('post','plaster',white,0,2.71,0,1.07,2.34,.76)
    k.add('bush','plaster',stone,0,4.14,0,.58,.82,.66)
    k.add('trim','plaster',cream,0,4.44,0,.59,.23,.65)
    for(const s of [-1,1]){
      k.beam('plaster',white,[s*.42,3.68,0],[s*.57,2.97,.34],.32,true)
      k.beam('plaster',white,[s*.57,2.97,.34],[0,3.08,.53],.246,true)
    }
    k.box('plaster',stone,0,2.47,.57,.114,1.81,.174)
    k.box('stone',cream,0,2.89,.57,.75,.15,.174)
  })
}

function hallows(k:Kit){
  const top=whiteFloor(5),h=whiteFloor(4)
  k.frame(-109,top,0,Math.PI*.5,()=>{
    k.add('vault','masonry',stone,0,6.2,0,11.75,12.46,4.83)
    k.box('plaster',cream,0,12.32,0,13.82,.78,5.1)
    k.add('gable','slate',blue,0,14.31,0,14.92,4.09,5.98)
    k.add('ring','gold',gold,0,10.8,2.54,1.66,1.66,3.7)
    for(const s of [-1,1]){
      k.box('masonry',stone,s*7.12,6.25,0,2.88,13.1,6.16)
      k.add('spire','slate',blue,s*7.12,15.52,0,4.17,6.94,6.68)
      k.box('iron',dark,s*4.22,3.63,-2.34,.39,7.5,7.2)
      for(let i=0;i<7;i++)k.box('gold',bronze,s*4.03,1.1*i+.6,-2.34,.17,.19,7.31)
      lamp(k,5.64*s,2.32,3.23)
    }
  })
  const rng=random(3001)
  for(let j=0;j<81;j++){
    const x=-111-4*j,y=shoulderLevel(x),w=shoulderHalf(x)
    const slope=Math.atan((shoulderLevel(x+2)-shoulderLevel(x-2))/4)
    const length=4.06/Math.cos(slope)
    k.box('masonry',stone,x,y-3.12,0,4.18,5.98,2*w,0,0,slope)
    k.box('stone',j%3===0?0xcac7bb:0xdad6ca,x,y-.13,0,length,.26,w*2,0,0,slope)
    for(const s of [-1,1]){
      k.box('plaster',blue,x,y+.018,s*5.08,length,.037,.52,0,0,slope)
      k.box('stone',cream,x,y+.04,s*5.51,length,.086,.2,0,0,slope)
      k.box('masonry',stone,x,y-6,s*w,4.21,14.19,2.31,0,0,slope)
      k.box('masonry',white,x,y+1.91,s*w,2.08,1.9,2.14,0,0,slope)
      if(j%5===2){
        k.add('post','masonry',grey,x,y-19,s*w,10,47,10)
        k.add('trim','masonry',stone,x,y+3.84,s*w,9,1.73,9)
        k.add('cone','slate',blue,x,y+9.36,s*w,9.68,10.38,9.68)
      }
      if(j%7===3)lamp(k,x,y,6.97*s)
      if(j%3===0&&x< -149)k.add('crag','rock',grey,x,y-48-rng()*22,s*(w+6),13+rng()*17,78,12+rng()*14,.06*s,rng()*.7,-.12)
    }
  }
  for(const s of [-1,1]){
    for(let j=0;j<5;j++){
      const x=-241-27*j
      k.frame(x,h,s*18,s>0?Math.PI:0,()=>mausoleum(k,false))
    }
    for(let j=0;j<6;j++){
      const x=-227-27*j
      effigy(k,x,h,s*7.61,s>0?Math.PI:0)
      for(const dz of [14,21.8]){
        const z=dz*s
        k.add('post','bark',0x715b49,x,h+3,z,.81,6.41,.81)
        k.add('bush','leaves',0x304b3d,x,h+6.18,z,4.6,10.43,4.6)
        k.add('bush','leaves',0x476449,x,h+9.49,z,3.23,8.4,3.12)
      }
    }
  }
  k.frame(-392,h,0,Math.PI*.5,()=>mausoleum(k,true))
  k.box('masonry',stone,-424,h+3,0,7,10,63)
}

function courtyard(k:Kit){
  const h=whiteFloor(6)
  // A stone compass rose and border set almost flush in the paving.
  k.frame(25,h,0,0,()=>{
    for(const [r,c] of [[6.1,blue],[7.29,bronze],[13.32,grey],[14,cream]]){
      for(let i=0;i<80;i++){
        const a=polar(r,i*TAU/80),b=polar(r,(i+1)*TAU/80)
        k.beam('plaster',c,[a.x,-.016,a.z],[b.x,-.016,b.z],.133)
      }
    }
    for(let j=0;j<16;j++){
      const angle=j*TAU/16,p=polar(j%2?10.93:13.14,angle),base=polar(7.47,angle)
      for(const s of [-1,1]){
        const a=polar(8.62,angle+s*.137)
        k.beam('plaster',blue,[p.x,.002,p.z],[a.x,.002,a.z],.087)
        k.beam('plaster',blue,[base.x,.002,base.z],[a.x,.002,a.z],.087)
      }
    }
  })
  for(const s of [-1,1]){
    for(let i=0;i<6;i++){
      const x=12+i*5.74,z=20.2*s
      k.box('stone',cream,x,h+.26,z,5.1,.63,3.22)
      k.box('sod',0x6e8842,x,h+.623,z,4.61,.18,2.71)
      for(let j=-1;j<=1;j++)k.ball('leaves',0x396337,x+1.36*j,h+1,z,1.86,1.64,1.89)
      if(i%2===0)lamp(k,x-2.51,h,z-1.89*s)
    }
  }
}
