import { barrel } from './rustic'
import {
  BufferGeometry, Float32BufferAttribute, DoubleSide, ExtrudeGeometry, Group, Mesh, MeshStandardMaterial, Path, Shape,
  type Object3D
} from 'three'
import { clamp, random, TAU } from '../world/math'
import type { Building } from '../world/settlement'
import { Kit, type Ink } from './kit'
import { sampler } from './surfaces'

const oak=0xb3794c
const frame=0x754328
const brass=0xffd16b
const cream=0xfce3b7

/** Sightline at a round doorway. The door hinges out of the corridor automatically
 * when someone walks up to it. The room is full size in local metres. */
export interface Portal {
  pivot:Group
  x:number
  z:number
}
export class Doors {
  entries:Portal[]=[]
  update(x:number,z:number,walking:boolean) {
    for(const p of this.entries) {
      const t=clamp((4.6-Math.hypot(p.x-x,p.z-z))/2.4)
      const open=walking && Math.abs(x-p.x)<4 && z<p.z && z>p.z-14?1:t*t*(3-2*t)
      p.pivot.rotation.y=open*Math.PI*.508
    }
  }
}
function boards(k:Kit,r:number,color:Ink) {
  k.add('column','boards',color,0,0,0,2*r,.16,2*r,Math.PI/2)
  k.add('ring','oak',frame,0,0,.079,2.1*r,2.1*r,r*1.8)
  for(let j=-5;j<=5;j++) {
    const x=j*r*.17,h=Math.sqrt(r*r-x*x)
    k.box('plaster',0x241911,x,0,.081,.012,2*h,.008)
  }
  for(const side of [-1,1]) {
    k.add('column','gold',0x966431,0,0,side*.089,.31,.07,.31,Math.PI/2)
    k.add('ring','gold',brass,0,0,side*.125,.26,.26,.66)
    k.ball('gold',brass,0,0,side*.174,.183)
    k.box('iron',0x363832,-r*.61,side*.45*r,.107,r*.49,.075,.04)
    k.ball('iron',0x5b5857,-r*.38,side*.45*r,.11,.105)
    for(let j=0;j<4;j++)k.ball('gold',0xd0ab67,-r*(.48+j*.095),side*.45*r,.132,.045)
  }
}
export function door(k:Kit,x:number,y:number,z:number,r:number,color:Ink) {
  k.add('column','stone',0xffe3b5,x,y,z-.2,2.51*r,.34,2.51*r,Math.PI/2)
  k.frame(x,y,z,0,()=>boards(k,r,color))
  surround(k,x,y,z,r)
}
function surround(k:Kit,x:number,y:number,z:number,r:number) {
  for(let i=0;i<32;i++){
    const a=i*TAU/32
    k.box('masonry',i%2?0xe8c399:0xb2704b,x+r*1.16*Math.sin(a),y+r*1.16*Math.cos(a),z-.035,
      .214*r,.239*r,.25,0,0,-a)
  }
  k.add('ring','oak',oak,x,y,z,2.23*r,2.23*r,r*2.8)
}
function arch(dx:number,y:number,z:number,r:number):Object3D {
  const s=new Shape()
  s.moveTo(-10.7,-.6)
  s.lineTo(10.7,-.6)
  for(let j=0;j<=64;j++){
    const a=j*Math.PI/64
    s.lineTo(Math.cos(a)*10.7,Math.sin(a)*4.39-.15)
  }
  s.closePath()
  const hole=new Path()
  hole.absarc(0,y,r*1.015,0,TAU,true)
  s.holes.push(hole)
  const g=new ExtrudeGeometry(s,{depth:.39,bevelEnabled:false,curveSegments:32})
  const uv=g.getAttribute('uv')
  for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*.226,uv.getY(i)*.226)
  const mat=new MeshStandardMaterial({color:cream,map:sampler('byzantine_stone_wall'),side:DoubleSide})
  mat.userData.transient=true
  const m=new Mesh(g,mat)
  m.castShadow=m.receiveShadow=true
  m.position.set(dx,0,z-.39)
  return m
}

function lantern(k:Kit,x:number,y:number,z:number) {
  k.add('column','iron',0x383327,x,y-.17,z,.38,.071,.38)
  k.add('column','glass',0xffcd69,x,y,z,.26,.355,.26)
  for(const v of [-1,1])for(const b of [-1,1])k.box('iron',0x352e28,x+.109*v,y,z+.109*b,.019,.43,.019)
  k.add('cone','iron',0x4a3832,x,y+.28,z,.42,.22,.42)
  k.add('ring','gold',brass,x,y+.421,z,.12,.12,.4)
}
function readingRoom(k:Kit,f:number) {
  const rng=random(14)
  const cocoa=0xa56f53
  const wood=0xc69969
  // Inner hall, beams, front vestibule and a wood-lined reading room.
  k.box('boards',wood,0,.012,1,8.9,.12,13.7)
  k.box('plaster',0xe4bd89,0,3.49,.66,8.75,.25,13)
  k.box('boards',cocoa,0,1.72,-5.69,8.9,3.48,.23)
  for(const s of [-1,1]){
    k.box('plaster',0xefd09e,s*4.31,1.72,.82,.29,3.5,13.34)
    k.box('oak',oak,s*4.12,.25,.82,.19,.52,13.4)
    k.box('boards',cocoa,s*2.97,1.55,6.47,.13,3.26,2.05)
    k.box('boards',0xc78859,s*3.62,1.62,5.47,1.33,3.4,.32)
    for(let j=0;j<5;j++)k.box('oak',oak,s*4.05,1.70,-5.48+j*2.73,.36,3.43,.29)
    k.box('oak',oak,s*4,3.06,.85,.57,.58,13.35)
    k.box('boards',cocoa,s*2.77,1.29,f-.36,.73,2.68,.63)
  }
  for(let j=0;j<6;j++) {
    const z=-5.32+j*2.49
    k.box('oak',cocoa,0,3.10,z,8.31,.32,.22)
    for(const s of [-1,1])k.beam('oak',cocoa,[s*4,1.74,z],[s*2.97,3.15,z],.21)
  }
  // Woven runner with two coloured borders.
  k.box('plaster',0x823426,0,.086,1.37,2.15,.037,9.58)
  for(const side of [-1,1]){
    k.box('plaster',0xf1c477,side*.91,.111,1.37,.055,.019,9.41)
    for(let j=0;j<=20;j++)k.box('plaster',j%2?0xcb763a:0xf1c477,side*.73,.113,-3.15+j*.45,.124,.01,.124,.785)
  }
  // Left bookcase, individual bound volumes and candles.
  for(let i=0;i<5;i++){
    const h=.38+i*.513
    k.box('boards',cocoa,-3.67,h,-.86,.83,.113,6.47)
    if(i===4)break
    for(let z=-3.92;z<2.26;){
      const d=.063+rng()*.127
      const col=[0x98442e,0xc39c5c,0x512929,0x4d7662,0x37515f,0xd3855c][Math.floor(rng()*6)]
      const len=.25+.13*rng()
      k.box('plaster',col,-3.456,h+.07+len*.5,z,.43,len,d)
      k.box('gold',brass,-3.235,h+.119,z,.013,.016,d)
      k.box('gold',brass,-3.235,h+.065+len-.049,z,.013,.012,d)
      z+=d+.027
    }
  }
  for(let j=0;j<4;j++)k.box('oak',oak,-3.68,1.29,-4.03+j*2.12,.84,2.53,.112)
  // Writing table and seat.
  k.box('boards',wood,2.53,.87,.61,1.68,.13,3.07)
  for(const a of [-1,1])for(const b of [-1,1]){
    k.add('post','oak',cocoa,2.53+a*.65,.46,.61+b*1.35,.15,.9,.15)
    k.add('post','oak',cocoa,2.51+a*.26,.34,2.64+b*.26,.079,.54,.079)
  }
  k.box('boards',cocoa,2.51,.59,2.64,.68,.08,.71)
  k.box('oak',wood,2.51,.96,2.96,.68,.91,.104)
  k.box('plaster',0xefddac,2.47,.946,.67,1.02,.029,.65,-.13)
  for(let j=0;j<4;j++)k.add('column','plaster',0xfce0b7,2.62+j*.08,.986,-.62,.11,1.01,.11,0,0,Math.PI/2)
  lantern(k,2.47,1.14,1.75)
  lantern(k,-3.56,2.65,-.10)
  // Raised hearth with a lintel and mantel.
  k.box('stone',0x9c8065,0,.22,-4.69,3.4,.32,1.86)
  k.box('plaster',0x261c18,0,1.12,-5.29,2.35,2,.4)
  for(const s of [-1,1])k.box('masonry',0xe1b897,s*1.22,1.17,-4.96,.47,1.96,1.12)
  k.box('masonry',cream,0,2.42,-4.97,2.85,1.61,1.15)
  k.box('oak',oak,0,1.94,-4.84,3.44,.23,1.53)
  for(let i=0;i<12;i++) {
    const x=(rng()-.5)*1.64
    k.add('post','bark',0x75371c,x,.46,-4.57+rng()*.37,.244,1,.244,0,rng(),1.57)
    k.add('spire','flame',i%2?0xf67d26:0xffc06c,x,.46,-4.71,.17+rng()*.22,.12+rng()*.24,.28,.13,0,.15)
  }
  for(const z of [-2.8,3.1]) {
    k.add('column','iron',frame,0,2.98,z,.052,.45,.052)
    lantern(k,0,2.52,z)
  }
}
/** A full-height, hinged opening and furnished room for the principal hill house. */
export function mainHouse(k:Kit,b:Building,f:number,doors:Doors) {
  const r=1.255,y=1.239
  k.attach(arch(0,y,f,r))
  k.add('arc','oak',oak,0,-.15,f+.04,22.85,9.25,8.25)
  const panel=new Kit(()=>0,b.seed)
  panel.frame(r,0,0,0,()=>boards(panel,r,0x368959))
  const pivot=panel.flush()
  pivot.position.set(-r,y,f+.083)
  k.attach(pivot)
  doors.entries.push({pivot,x:b.x,z:b.z+f})
  surround(k,0,y,f+.044,r)
  for(const side of [-1,1]){
    const x=side*7.05
    k.add('column','glass',0xfcd889,x,1.17,f,.94,.18,.94,Math.PI/2)
    k.add('ring','oak',frame,x,1.17,f+.13,1.08,1.08,1.72)
    k.box('oak',frame,x,1.17,f+.127,.063,1.04,.11)
    k.box('oak',frame,x,1.17,f+.127,1,.064,.10)
    k.box('oak',oak,x,.59,f+.18,1.37,.15,.42)
    for(let i=0;i<11;i++){
      const t=i*.17
      const q=side*(8.9+i*.42)
      k.box('stone',0xe1c196,q,.19-t*.1,f+i*.41,.58,.72,.75,.34)
    }
  }
  readingRoom(k,f)
}

function vine(k:Kit,x:number,y:number,z:number,rng:()=>number) {
  for(let j=0;j<24;j++){
    const dx=x+(rng()-.5)*.62,dy=y+rng()*.69
    k.add('jewel','leaves',j%3?0x6b8b37:0x90a346,dx,dy,z+rng()*.139,.13,.27,.16,rng(),rng(),rng()*2-1)
    if(j%4===0)k.add('jewel','leaves',0xdaa496,dx,dy+.09,z+.21,.09,.115,.09)
  }
}
export function cottageGarden(k:Kit,f:number) {
  const rng=random(378)
  for(const side of [-1,1]) {
    for(let i=0;i<7;i++){
      const a=.08+i*.19
      const x=side*10.34*Math.cos(a),y=4.2*Math.sin(a)-.34
      vine(k,x,y,f+.26,rng)
    }
    for(let j=0;j<14;j++){
      const a=rng()*1.1+1.19,x=side*(3.72+rng()*3.06),z=f+a
      k.add('jewel','leaves',j%3?0x567033:0x628340,x,.33,z,1.1,.75,.83)
      for(let i=0;i<7;i++) {
        const px=x+.83*rng()-.4,pz=z+.64*rng()-.3,h=.57+rng()*.47
        k.add('post','leaves',0x637132,px,h*.5,pz,.018,h,.018)
        k.add('jewel','leaves',[0xffe7bc,0xc15a54,0xd295b9,0xffcf44][j%4],px,h,pz,.106,.13,.118)
      }
    }
    // Small clay planting jars.
    for(const i of [0,1]){
      const x=side*(1.94+i*.79),z=f+.87
      k.add('trim','plaster',0xb76649,x,.294,z,.546,.58,.54)
      k.add('column','plaster',0xc57346,x,.54,z,.61,.105,.61)
      vine(k,x,.52,z,rng)
    }
  }
  barrel(k,-7.91,f+.93,.96)
  barrel(k,-8.72,f+1.31,.71)
  // Low timber seat, stone steps and threshold.
  for(const x of [-1,1]) {
    const q=6.7+.67*x
    k.box('oak',oak,q,.251,f+2.54,.13,.58,.5)
    k.box('oak',oak,q,.617,f+2.31,.141,1.23,.12)
  }
  k.box('boards',0xb2794b,6.7,.55,f+2.54,1.92,.113,.59)
  k.box('boards',0xb2794b,6.7,1,f+2.29,1.92,.34,.113)
  for(let i=0;i<6;i++) k.add('crag','cobble',0xd6c6a3,Math.sin(i*4)*.09,.035,f+1.91+.43*i,1.19,.19,.64,0,rng()*.25)
}

/** Ground cover on the crown of the turf roof. */
export function turf(k:Kit,s:number,rng:()=>number,lush:boolean) {
  const half=6.74*s
  const cx=-1.75*s
  if(lush){
    const g=new BufferGeometry(),verts=[],uv=[],ids=[]
    for(let i=0;i<=48;i++) {
      const t=(i/48)*Math.PI*.75
      const z=7.18-i*20.5/48
      const r=Math.sin(.245*Math.PI+t)
      for(let j=0;j<=48;j++){
        const a=Math.PI*j/48
        const n=(.045*Math.sin(a*17+t*6)+.03*Math.sin(a*28-t*2))*Math.min(1,t)
        verts.push(Math.cos(a)*(15.45*r+n),Math.sin(a)*(r*6.42+n)-.2,z)
        uv.push(j*.23,i*.13)
        const k=i*49+j
        if(i<48&&j<48)ids.push(k,k+49,k+1,k+1,k+49,k+50)
      }
    }
    g.setAttribute('position',new Float32BufferAttribute(verts,3))
    g.setAttribute('uv',new Float32BufferAttribute(uv,2))
    g.setIndex(ids)
    g.computeVertexNormals()
    const mat=new MeshStandardMaterial({map:sampler('leafy_grass'),color:0xb0ce77,side:DoubleSide})
    mat.userData.transient=true
    const mound=new Mesh(g,mat)
    mound.castShadow=mound.receiveShadow=true
    k.attach(mound)
    for(let j=0;j<620;j++){
      const i=rng()*36,a=.24+rng()*2.66
      const z=7.18-i*20.5/48,rad=Math.sin(.245*Math.PI+.75*Math.PI*i/48)
      const x=Math.cos(a)*15.45*rad,h=Math.sin(a)*rad*6.42-.27
      if(h<3.68)continue
      k.add('jewel','leaves',j%3?0x769435:0x9ba73f,x,h,z,.57,.46,.53,0,rng())
      if(j%3===0)k.add('jewel','leaves',j%2?0xffda6b:0xfff4c4,x,h+.27,z,.14,.12,.16)
    }
    return
  }
  k.ball('sod',0x9ab459,0,-.76,cx,24*s,10.3*s,2*half)
  const count=32
  for(let i=0;i<count;i++) {
    const a=rng()*TAU,r=Math.sqrt(.32+.65*rng())
    const h=(5.15*Math.sqrt(1-r*r))*s-.88
    const x=r*Math.sin(a)*11.87*s,z=cx+r*Math.cos(a)*half
    if(z<.42*s||h<.07)continue
    const l=1.2*(.6+rng())
    k.add('jewel','leaves',i%3?0x759438:0x9aa33d,x,h,z,.9*l,.57*l,.8*l,0,a)

  }
}

