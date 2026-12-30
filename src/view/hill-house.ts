import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { barrel } from './rustic'
import {
  CanvasTexture, CircleGeometry, ClampToEdgeWrapping, Color, SRGBColorSpace, MeshBasicMaterial, PlaneGeometry, BufferGeometry, Float32BufferAttribute, DoubleSide, ExtrudeGeometry, Group, Mesh, MeshStandardMaterial, Path, Shape,
  type Object3D
} from 'three'
import { smooth, random, TAU } from '../world/math'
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
// Bake the view through the hillside window and its projected lattice once.
// Only the tint and strength change as the atlas clock advances.
function windowMaps(){
  const paint=(draw:(c:CanvasRenderingContext2D)=>void)=>{
    const canvas=document.createElement('canvas')
    canvas.width=canvas.height=512
    const c=canvas.getContext('2d')!
    draw(c)
    const map=new CanvasTexture(canvas)
    map.colorSpace=SRGBColorSpace
    return map
  }
  const garden=paint(c=>{
    const sky=c.createLinearGradient(0,0,0,320)
    sky.addColorStop(0,'#638da8')
    sky.addColorStop(1,'#f5e6bc')
    c.fillStyle=sky;c.fillRect(0,0,512,512)
    const rng=random(83)
    for(const [i,color] of ['#93a997','#738e65','#445e41'].entries()){
      c.fillStyle=color
      for(let x=0;x<512;x++){
        const y=260+62*i+42*Math.sin(x*.012+i*3)
        c.fillRect(x,y,1,512-y)
        if(i&&rng()<.18){
          c.beginPath();c.arc(x,y,4+rng()*17,0,TAU);c.fill()
        }
      }
    }
    c.filter='blur(7px)'
    c.drawImage(c.canvas,0,0)
  })
  const pool=paint(c=>{
    c.translate(256,256);c.rotate(-.46);c.scale(280,95)
    const g=c.createRadialGradient(0,0,0,0,0,1)
    g.addColorStop(0,'#daefff');g.addColorStop(1,'rgba(218,239,255,0)')
    c.fillStyle=g;c.fillRect(-1,-1,2,2)
    c.resetTransform()
    c.globalCompositeOperation='destination-out'
    c.filter='blur(4px)'
    c.strokeStyle='rgba(0,0,0,.8)';c.lineWidth=9
    for(const side of [-1,1])for(let x=-480;x<1024;x+=105){
      c.beginPath();c.moveTo(x,0);c.lineTo(x+side*512,512);c.stroke()
    }
  })
  return {
    pane:new MeshBasicMaterial({map:garden}),
    spill:new MeshBasicMaterial({map:pool,transparent:true,depthWrite:false}),
    noon:new Color(0xffffff),night:new Color(0x13213b),twilight:new Color(0x6882b4)
  }
}
let maps:ReturnType<typeof windowMaps>|undefined
function deskLight(k:Kit){
  if(typeof document==='undefined'){
    // GLB exports cannot bake the canvas garden. Keep a tinted pane behind the leading.
    k.add('drum','plaster',0x96b2ba,4.14,1.78,.14,1.34,.04,1.34,0,0,Math.PI/2)
    return
  }
  maps??=windowMaps()
  const pane=new Mesh(new CircleGeometry(.664,48),maps.pane)
  pane.rotation.y=-Math.PI/2
  pane.position.set(4.15,1.78,.14)
  k.attach(pane)
  // Keep the same projection across the raised sheet and the oak around it.
  for(const [x,y,z,w,d,angle] of [[2.53,.936,.61,1.68,3.07,0],[2.47,.961,.67,1.02,.65,-.13]]){
    const plane=new PlaneGeometry(w,d)
    plane.rotateX(-Math.PI/2).rotateY(angle).translate(x,y,z)
    const {position,uv}=plane.attributes
    for(let i=0;i<position.count;i++)uv.setXY(i,(position.getX(i)-1.69)/1.68,1-(position.getZ(i)+.16)/1.68)
    k.attach(new Mesh(plane,maps.spill))
  }
}
export class Doors {
  entries:Portal[]=[]
  openness=0
  update(x:number,z:number,hours=12) {
    if(maps&&this.entries.length){
      const sun=Math.sin(Math.PI*(hours-6)/12)
      maps.pane.color.copy(maps.night).lerp(maps.twilight,smooth(-.3,0,sun)).lerp(maps.noon,Math.max(0,sun))
      maps.spill.opacity=.52*Math.max(0,sun)
    }
    for(const p of this.entries) {
      // Clear the full 2.51 m sweep before the walker reaches the leaf.
      const open=smooth(6.1,3.25,Math.hypot(p.x-x,p.z-z))
      this.openness=open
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
  k.add('column','plaster',0x34291f,x,y-.17,z,.38,.071,.38)
  k.add('column','glass',0xcd722e,x,y,z,.16,.34,.16)
  k.ball('flame',0xffca73,x,y-.038,z,.178,.177,.178)
  k.add('column','iron',0x423128,x,y+.1,z,.24,.023,.24)
  for(const v of [-1,1])for(const b of [-1,1])k.box('iron',0x352e28,x+.109*v,y,z+.109*b,.019,.43,.019)
  k.add('cone','plaster',0x423229,x,y+.28,z,.42,.22,.42)
  k.add('ring','gold',brass,x,y+.421,z,.12,.12,.4)
}
function mantel(k:Kit) {
  // A little arched clock, with the dial facing down the hall.
  k.box('oak',frame,0,2.097,-4.27,.69,.084,.34)
  k.box('oak',frame,0,2.29,-4.27,.54,.35,.26)
  k.add('drum','oak',frame,0,2.465,-4.27,.54,.26,.54,Math.PI/2)
  k.add('drum','plaster',cream,0,2.45,-4.137,.42,.018,.42,Math.PI/2)
  k.add('ring','gold',brass,0,2.45,-4.12,.46,.46,.66)
  for(let i=0;i<12;i++){
    const angle=i*TAU/12
    k.box('oak',frame,.173*Math.sin(angle),2.45+.173*Math.cos(angle),-4.123,.012,.036,.012,0,0,-angle)
  }
  k.beam('iron',0x241910,[0,2.45,-4.11],[-.089,2.51,-4.11],.017)
  k.beam('iron',0x241910,[0,2.45,-4.10],[.13,2.53,-4.10],.012)
  k.ball('gold',brass,0,2.45,-4.09,.036)
  for(const side of [-1,1]){
    k.box('oak',frame,side*1.23,1.75,-4.3,.27,.24,.32)
    k.box('oak',frame,side*1.18,2.07,-4.27,.28,.03,.28)
    k.ball('plaster',0x427066,side*1.18,2.22,-4.27,.31,.34,.31)
    k.add('column','plaster',0x36594b,side*1.18,2.38,-4.27,.15,.12,.15)
    k.add('ring','gold',brass,side*1.18,2.44,-4.27,.18,.18,.36,Math.PI/2)
  }
}

function correspondence(k:Kit) {
  // Ink strokes, a curled edge, a seal and a quill in a dark glass well.
  k.frame(2.47,.962,.67,-.13,()=>{
    for(let i=0;i<8;i++)k.box('plaster',0x976d48,-.32+i*.081,.001,0,.01,.003,i===7?.23:.43)
    k.add('column','plaster',cream,.48,.025,0,.058,.65,.058,Math.PI/2)
    k.add('column','plaster',0x983526,-.39,.008,.17,.093,.016,.093)
  })
  k.add('column','plaster',0x523623,2.075,.937,1.255,.33,.003,.28)
  k.box('oak',frame,2.1,.95,1.24,.22,.03,.22)
  k.add('column','iron',0x28352e,2.1,1.02,1.24,.16,.13,.16)
  k.add('ring','gold',brass,2.1,1.09,1.24,.15,.15,.45,Math.PI/2)
  k.beam('oak',cream,[2.1,1.08,1.24],[2.25,1.53,1.33],.012)
  k.add('bush','plaster',cream,2.21,1.418,1.308,.091,.32,.023,.2,0,-.32)
}

// Bake contact shade once in house metres. The floor begins at z=-5.85.
let bakedShade:MeshBasicMaterial|undefined
function floorShade() {
  if(bakedShade)return bakedShade
  const canvas=document.createElement('canvas')
  canvas.width=768;canvas.height=1152
  const c=canvas.getContext('2d')!
  c.scale(canvas.width/8.9,canvas.height/13.7)
  c.translate(4.45,5.85)
  const shade=(x:number,z:number,w:number,d:number,opacity:number)=>{
    c.save()
    c.translate(x,z);c.scale(w,d)
    const g=c.createRadialGradient(0,0,0,0,0,1)
    g.addColorStop(0,'rgba(0,0,0,'+opacity+')')
    g.addColorStop(1,'rgba(0,0,0,0)')
    c.fillStyle=g;c.fillRect(-1,-1,2,2)
    c.restore()
  }
  shade(2.53,.61,1.52,2.56,.38)
  shade(2.51,2.64,.69,.69,.34)
  for(const side of [-1,1]){
    const edge=c.createLinearGradient(side*1.07,0,side*1.14,0)
    edge.addColorStop(0,'rgba(0,0,0,.48)')
    edge.addColorStop(1,'rgba(0,0,0,0)')
    c.fillStyle=edge
    c.fillRect(side*1.07,-3.42,side*.07,9.58)
  }
  shade(0,-4.22,2.7,1.17,.88)
  for(let i=0;i<14;i++)shade(-3.36,-4+i*.48,.72,.82,.7)
  for(const a of [-1,1])for(const b of [-1,1]){
    shade(2.53+a*.65,.61+b*1.35,.22,.22,.88)
    shade(2.51+a*.26,2.64+b*.26,.14,.14,.86)
  }
  return bakedShade=new MeshBasicMaterial({
    map:new CanvasTexture(canvas),transparent:true,depthWrite:false
  })
}
function contactShade(k:Kit) {
  if(typeof document==='undefined')return
  const floor=new Mesh(new PlaneGeometry(8.9,13.7),floorShade())
  floor.rotation.x=-Math.PI/2
  floor.position.set(0,.075,1)
  k.attach(floor)
}

function panel(k:Kit,geometry:BufferGeometry,name:string,vertexColors=false) {
  const map=sampler('bag-end-'+name)
  map.colorSpace=SRGBColorSpace
  if(name==='runner')map.wrapS=ClampToEdgeWrapping
  if(name==='books')map.wrapS=map.wrapT=ClampToEdgeWrapping
  const mat=new MeshStandardMaterial({map,vertexColors,roughness:.93})
  mat.userData.transient=true
  k.attach(new Mesh(geometry,mat))
}

// The spring line sits above the grate. Recess the fire behind a ring of
// individually bevelled stones, with a continuous mortar bed behind the joints.
function fireplace(k:Kit) {
  const rng=random(86)
  const mortar=0x786b5c
  const stone=()=>[0xf6e3cf,0xfff4e4,0xdacbc0,0xffeed5,0xd2c5bd][Math.floor(rng()*5)]
  const blocks:BufferGeometry[]=[]
  function ashlar(points:number[][],depth:number) {
    const shape=new Shape()
    shape.moveTo(points[0][0],points[0][1])
    for(const [x,y] of points.slice(1))shape.lineTo(x,y)
    shape.closePath()
    const block=new ExtrudeGeometry(shape,{depth,bevelThickness:.016,bevelSize:.007,bevelSegments:2})
    block.translate(0,0,-5.4)
    const uv=block.getAttribute('uv'),u=rng(),v=rng()
    for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)/.8+u,uv.getY(i)/.8+v)
    const tint=new Color(stone())
    const colors=[]
    const pos=block.attributes.position
    for(let j=0;j<pos.count;j++){
      // Soot clings to the underside and fades across the face of each wedge.
      const x=Math.abs(pos.getX(j)),y=pos.getY(j)-.42
      const radius=y<.6?x+.18:Math.hypot(x,y)
      const light=(y<0?.76:.23+.77*smooth(1.07,1.32,radius))*(.46+.54*smooth(-4.65,-4.14,pos.getZ(j)))
      colors.push(tint.r*light,tint.g*light,tint.b*light)
    }
    block.setAttribute('color',new Float32BufferAttribute(colors,3))
    blocks.push(block)
  }
  k.box('plaster',mortar,0,.21,-4.70,3.39,.26,1.78)
  const seams=[-1.71,-1.31,-.76,-.32,.29,.68,1.27,1.71]
  for(let i=1;i<seams.length;i++){
    const l=seams[i-1]+.013,r=seams[i]-.013,h=.355+rng()*.014
    ashlar([[l,.11],[r,.11],[r,h-.035],[r-.027,h],[l+.045,h],[l,h-.022-rng()*.05]],1.63+rng()*.046)
  }
  k.box('plaster',0x241c19,0,1,-5.49,2.25,1.52,.14)
  k.box('plaster',0x493026,0,.38,-4.82,1.95,.04,1.24)
  for(const s of [-1,1]){
    k.box('plaster',mortar,s*1.2,1.08,-4.89,.58,1.44,1.26)
    k.box('plaster',mortar,s*.795,1.485,-4.89,.33,.25,1.24)
    k.box('hearthStone',0x594539,s*.914,.85,-4.91,.07,.93,1.12)
    // Scribe the top three courses to the outside radius of the arch.
    const joints=[.38,.6+rng()*.035,.81+rng()*.034,1.025,1.25+rng()*.024,1.49+rng()*.025,1.765]
    for(let row=0;row<6;row++){
      const bottom=joints[row]+.013,top=joints[row+1]-.013
      const edge=(y:number)=>row<3?.90:Math.sqrt(1.36**2-(y-.42)**2)
      const right=1.51-rng()*.019
      const split=row%2===0&&row<3?1.13+rng()*.14:right
      const points=[[edge(bottom),bottom],[split,bottom+.014*rng()],[split,top],[edge(top),top]]
      if(row>=3)for(let n=1;n<5;n++){
        const y=top+(bottom-top)*n/5
        points.push([edge(y),y])
      }
      ashlar(points.map(([x,y])=>[s*x,y]),1.21+.045*rng())
      if(split<right)ashlar([[s*(split+.025),bottom],[s*right,bottom],[s*right,top-.012*rng()],[s*(split+.025),top]],1.20+.05*rng())
    }
    k.box('joinery',frame,s*1.28,1.67,-4.12,.25,.36,.21)
    k.box('joinery',0xffffff,s*1.28,1.78,-4.04,.29,.14,.26)
    k.ball('iron',0x493222,s*1.28,1.63,-4.01,.052)
  }
  for(let i=-5;i<=5;i++){
    const a=i*.18
    const corner=(offset:number,r:number)=>{
      // Cut the end wedges flat where they bear on the last straight course.
      if(Math.abs(a+offset)>.97)return [Math.sign(a)*Math.sqrt(r*r-.618**2),1.038]
      return [Math.sin(a+offset)*r,.42+Math.cos(a+offset)*r]
    }
    ashlar([corner(-.08,1.09),corner(.08,1.09),corner(.08,1.34),corner(-.08,1.34)],1.26+rng()*.055)
  }
  panel(k,mergeGeometries(blocks),'stone',true)
  k.box('plaster',mortar,0,1.68,-4.89,2.52,.34,1.38)
  k.box('oak',0x54301e,0,1.76,-4.28,2.85,.09,.44)
  k.box('limewash',0xe0be95,0,2.59,-4.99,2.85,1.54,1.12)
  for(const side of [-1,1]){
    k.box('boards',oak,side*2.79,.51,-5.51,2.75,.91,.15)
    k.box('joinery',0xffffff,side*2.79,1,-5.46,2.75,.105,.23)
  }
  k.box('joinery',0xe3b584,0,1.866,-4.8,3.31,.23,1.67)
  k.box('joinery',0xffe4c1,0,2.012,-4.81,3.49,.086,1.79)
  for(const x of [-1.48,-.96,.96,1.48])k.ball('iron',0x3b281d,x,1.87,-3.96,.052)
  // Cast iron kettle on the left end of the hearth.
  k.ball('iron',0x423832,-1.24,.54,-3.96,.365,.33,.35)
  k.add('trim','iron',0x514538,-1.24,.685,-3.96,.29,.061,.29)
  k.ball('gold',brass,-1.24,.735,-3.96,.058)
  k.add('arc','iron',0x483e37,-1.24,.57,-3.96,.4,.63,.59)
  // A dark front log silhouettes against the coals, clear of the flame sheets.
  for(let i=-6;i<=6;i++){
    k.ball('flame',i%3?0xd43a09:0xff8621,i*.09,.45,-4.54,.112,.054+rng()*.05,.18)
  }
  k.add('post','bark',0x4a3023,.07,.66,-4.76,.18,.93,.18,0,.18,1.45)
  k.add('post','bark',0x2a1c19,-.04,.596,-4.38,.165,1.09,.165,0,-.035,1.61)
  for(const s of [-1,1])k.box('iron',0x281e19,s*.605,.56,-4.26,.077,.37,.09)
  for(let i=-2;i<=2;i++)k.box('iron',0x302521,i*.21,.49,-4.26,.042,.18,.05)
  k.box('iron',0x372820,0,.434,-4.26,1.26,.05,.07)
}

function vault(k:Kit) {
  // A shallow barrel vault inside the existing roof envelope.
  const roof=new PlaneGeometry(8.26,13,32,1)
  roof.rotateX(Math.PI/2)
  const pos=roof.getAttribute('position')
  for(let i=0;i<pos.count;i++)pos.setY(i,3.31-.047*pos.getX(i)**2)
  roof.computeVertexNormals()
  roof.translate(0,0,.66)
  const plaster=new MeshStandardMaterial({color:0xffe6bd,roughness:1})
  plaster.userData.transient=true
  k.attach(new Mesh(roof,plaster))
  for(let i=-10;i<=10;i++){
    const x=i*.39,y=3.36-.047*x*x
    const roll=Math.atan(-.094*x)
    const width=.39/Math.cos(roll)
    for(let j=0;j<5;j++){
      const z=-5.32+j*2.49
      k.box('joinery',0xffffff,x,y-.114,z,width+.025,.17,.25,0,0,roll)
    }
  }
}

function readingRoom(k:Kit,f:number) {
  const rng=random(14)
  const cocoa=0xa56f53
  const wood=0xc69969
  // Inner hall, beams, front vestibule and a wood-lined reading room.
  k.box('plaster',0x76543e,0,.002,1,8.9,.12,13.7)
  const tiles=random(39)
  for(let i=-7;i<=7;i++)for(let j=0;j<20;j++){
    const tone=[0xbe8869,0xc89679,0xb3775a,0xc78f6f][Math.floor(tiles()*4)]
    k.box('hearthStone',tone,i*.59,.066,-5.52+j*.59,.581,.012,.581)
  }
  vault(k)
  k.box('limewash',0xe6c299,0,1.72,-5.69,8.9,3.48,.23)
  for(const s of [-1,1]){
    k.box('limewash',0xefd09e,s*4.31,1.72,.82,.29,3.5,13.34)
    k.box('oak',oak,s*4.12,.25,.82,.19,.52,13.4)
    k.box('boards',cocoa,s*2.97,1.55,6.47,.13,3.26,2.05)
    k.box('boards',0xc78859,s*3.62,1.62,5.47,1.33,3.4,.32)
    for(let j=0;j<5;j++)k.box('oak',oak,s*4.05,1.70,-5.32+j*2.49,.36,3.43,.29)
    k.box('oak',oak,s*4,3.06,.85,.57,.58,13.35)
    k.box('boards',cocoa,s*2.77,1.29,f-.36,.73,2.68,.63)
  }
  for(let j=0;j<5;j++) {
    const z=-5.32+j*2.49
    for(const s of [-1,1]){
      // Quarter-circle braces built of short oak lengths with pegged ends.
      for(let i=0;i<8;i++){
        const a=TAU*(i+.5)/32
        k.box('oak',frame,s*(2.62+1.36*Math.cos(a)),1.49+1.36*Math.sin(a),z,.17,.29,.24,0,0,s*a)
      }
      for(const face of [-1,1]){
        k.add('bush','gold',0xcf9444,s*3.98,1.76,z+face*.12,.055,.055,.055)
        k.add('bush','gold',0xcf9444,s*2.75,2.84,z+face*.12,.055,.055,.055)
      }
    }
  }
  // A cloak hangs beside the entry, clear of the leaf and the runner.
  k.box('oak',frame,3.57,1.98,5.28,1.12,.18,.09)
  for(const x of [3.18,3.55,3.92]){
    k.add('post','oak',oak,x,1.98,5.17,.054,.22,.054,Math.PI/2)
    k.ball('gold',brass,x,1.98,5.055,.074)
  }
  for(let i=-2;i<=2;i++)k.add('spire','plaster',i%2?0x304b41:0x426450,3.55+i*.085,1.32,5.12+.018*i*i,.17,1.31,.16,0,0,i*.1)
  k.ball('plaster',0x39594b,3.55,1.88,5.10,.32,.3,.24)
  k.box('oak',0x573422,-3.66,.21,-.86,.84,.28,6.47)
  for(let i=-4;i<=4;i++)for(let j=0;j<3;j++){
    k.box('stone',(i+j)%2?0xad7657:0xd9a772,i*.475,.078,6.36+j*.46,.466,.012,.451)
  }
  mantel(k)
  correspondence(k)
  const runner=new PlaneGeometry(2.15,9.58)
  runner.rotateX(-Math.PI/2)
  runner.translate(0,.106,1.37)
  const uv=runner.getAttribute('uv')
  for(let i=0;i<uv.count;i++)uv.setY(i,uv.getY(i)*4)
  panel(k,runner,'runner')
  k.box('plaster',0x5f2821,0,.089,1.37,2.15,.032,9.58)
  for(const side of [-1,1])k.box('plaster',0xb57749,side*1.066,.098,1.37,.021,.026,9.58)
  const spines:BufferGeometry[]=[]
  // Match leather to the spine atlas, starting with its bottom row.
  const leather=[0x904824,0x315359,0x512734,0x7c321b,0x65542b,0x273449,0x8a3b22,0x513323,
    0x642022,0x222e26,0xa5672e,0x384359,0x522f20,0x873622,0x60502e,0x471d23]
  let previous=-1,older=-1
  // Recessed backing, cornice and individual bound volumes.
  k.box('oak',0x4a2b20,-3.83,1.36,-.86,.14,2.24,6.41)
  k.box('oak',oak,-3.64,2.508,-.86,.95,.09,6.54)
  k.box('oak',frame,-3.24,.355,-.86,.085,.16,6.5)
  for(let i=0;i<5;i++){
    const h=.38+i*.513
    k.box('boards',cocoa,-3.67,h,-.86,.83,.113,6.47)
    if(i===4)break
    function volume(z:number,y:number,d:number,len:number,angle=0){
      const pages=rng()<.5?0xb89d71:0xc2aa83
      const x=-3.456-rng()*.042
      let tile=Math.floor(rng()*16)
      while(tile===previous||tile===older)tile=(tile+1)%16
      older=previous
      previous=tile
      k.box('plaster',leather[tile],x,y,z,.43,len,d,0,angle)
      const top=len/2+.001
      k.box('plaster',pages,x-.005,y+top*Math.cos(angle),z+top*Math.sin(angle),.394,.003,d-.018,0,angle)
      const spine=new PlaneGeometry(d,len)
      spine.rotateY(Math.PI/2)
      spine.rotateX(angle)
      spine.translate(x+.219,y,z)
      const uv=spine.getAttribute('uv')
      for(let j=0;j<uv.count;j++){
        uv.setXY(j,((tile%8)*256+8+240*uv.getX(j))/2048,((tile>>3)*512+8+496*uv.getY(j))/1024)
      }
      spines.push(spine)
    }
    for(let bay=0;bay<3;bay++){
      let z=-3.96+bay*2.12
      const end=z+1.98
      if((bay===2&&i===2)||(bay===1&&i===0)){
        for(let j=0;j<3;j++)volume(z+.21+rng()*.035,h+.094+j*.076,.074,.41-j*.034,Math.PI/2)
        z+=.67
      }
      if((bay===1&&i===3)||(bay===2&&i===1)){
        for(let j=0;j<3;j++)volume(z+.138+j*.124,h+.245,.099,.36,-.42)
        z+=.51
      }
      while(z<end){
        const d=.063+rng()*.11,len=.205+.18*rng()
        if(z+d>end)break
        volume(z+d/2,h+.058+len/2,d,len)
        z+=d+.012
      }
    }
  }
  panel(k,mergeGeometries(spines),'books')
  for(let j=0;j<4;j++)k.box('oak',oak,-3.68,1.29,-4.03+j*2.12,.84,2.53,.112)
  // Leaded round light above the desk, recessed behind the oak lining.
  deskLight(k)
  k.add('ring','oak',frame,4.12,1.78,.14,1.39,1.39,2,0,Math.PI/2)
  k.add('ring','joinery',0xffffff,4.06,1.78,.14,1.5,1.5,3,0,Math.PI/2)
  for(const sign of [-1,1])for(let i=-3;i<=3;i++){
    const offset=i*.163,span=Math.sqrt(.666**2-offset**2)
    k.box('iron',0x473d35,4.11,1.78+offset*.707,.14+sign*offset*.707,.019,.018,2*span,0,sign*Math.PI/4)
  }
  k.box('joinery',0xffffff,3.98,1.05,.14,1.58,.089,.42,Math.PI/2)
  k.box('boards',oak,4.12,.52,.63,.14,.95,12.1)
  k.box('joinery',0xffffff,4.06,1,.63,12.1,.104,.15,Math.PI/2)
  // Writing table and seat.
  k.box('joinery',0xffebd6,2.53,.87,.61,3.07,.13,1.68,Math.PI/2)
  for(const a of [-1,1])for(const b of [-1,1]){
    k.add('post','oak',cocoa,2.53+a*.65,.46,.61+b*1.35,.15,.9,.15)
    k.add('post','oak',cocoa,2.51+a*.26,.34,2.64+b*.26,.079,.54,.079)
  }
  for(let i=-1;i<=1;i++){
    const z=.61+i*.82
    k.box('joinery',0xd6ad88,1.79,.741,z,.78,.143,.076,Math.PI/2)
    k.ball('gold',brass,1.731,.744,z,.082)
  }
  k.box('boards',cocoa,2.51,.59,2.64,.68,.08,.71)
  for(let i=-2;i<=2;i++)k.box('oak',wood,2.51+i*.145,.99,2.96,.075,.81,.073)
  k.box('oak',oak,2.51,1.35,2.96,.73,.145,.103)
  k.box('plaster',0x716242,2.51,.656,2.61,.65,.063,.58)
  for(const side of [-1,1]){
    k.box('oak',oak,2.53+side*.69,.753,.61,.096,.168,2.76)
    k.box('oak',oak,2.53,.753,.61+side*1.35,1.38,.168,.096)
    for(const z of [-.74,1.96]){
      k.add('trim','oak',oak,2.53+side*.65,.17,z,.208,.19,.208)
      k.ball('oak',oak,2.53+side*.65,.645,z,.197,.16,.197)
    }
  }
  k.box('plaster',0xefddac,2.47,.946,.67,1.02,.029,.65,-.13)
  for(let j=0;j<4;j++)k.add('column','plaster',0xfce0b7,2.62+j*.08,.986,-.62,.11,1.01,.11,0,0,Math.PI/2)
  lantern(k,2.47,1.14,1.75)
  lantern(k,-3.56,2.65,-.10)
  fireplace(k)
  contactShade(k)
  // Hang from the cross beams to either side of the view down the runner.
  for(const [x,z] of [[-1.62,-2.83],[1.62,2.15]]) {
    k.add('column','iron',frame,x,2.99,z,.038,.22,.038)
    lantern(k,x,2.52,z)
  }
}
/** A full-height, hinged opening and furnished room for the principal hill house. */
export function mainHouse(k:Kit,b:Building,f:number,doors:Doors) {
  const r=1.255,y=1.239
  k.attach(arch(0,y,f,r))
  k.add('arc','oak',oak,0,-.15,f+.04,22.85,9.25,8.25)
  const panel=new Kit(()=>0,b.seed)
  panel.frame(r,0,0,0,()=>{
    boards(panel,r,0x368959)
    panel.add('ring','oak',frame,0,0,-.079,2.1*r,2.1*r,r*1.8)
    for(let i=-5;i<=5;i++){
      const x=i*r*.17
      panel.box('plaster',0x193527,x,0,-.081,.012,2*Math.sqrt(r*r-x*x),.008)
    }
    for(const s of [-1,1]){
      panel.box('oak',frame,0,s*.62,-.12,1.98,.14,.08)
      for(const x of [-.87,.87])panel.ball('gold',brass,x,s*.62,-.16,.051)
    }
  })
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

