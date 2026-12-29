import { treeHouse } from './lorien'
import { townhouse } from './citadel'
import { pavilion } from './elven'
export { pavilion } from './elven'
import { door as roundDoor, Doors, mainHouse, cottageGarden, turf } from './hill-house'
import { type Building } from '../world/settlement'
import { millProfile } from '../world/surfaces'
import { barrel, handcart, shutters } from './rustic'
import { random, TAU } from '../world/math'
import { Kit, type Ink, type Surface } from './kit'

const trim=0x65412c
const straw=0xe0ad5f
const glass=0xf7ba6a
const cedar=0xac7149
const limestone=0xfff1d3
const brick=0xa7634a
const sail=0xefe3bb

function roundWindow(k:Kit,x:number,y:number,z:number,size:number,frame:Ink) {
  k.add('column','glass',glass,x,y,z,size,.18,size,Math.PI/2)
  k.add('ring','oak',frame,x,y,z+.11,size*1.15,size*1.15,size*1.4)
  k.box('oak',frame,x,y,z+.11,.063,size,.11)
  k.box('oak',frame,x,y,z+.11,size,.064,.1)
}
function chimney(k:Kit,x:number,y:number,z:number,h:number) {
  k.box('masonry',0xc48467,x,y+h/2,z,.95,h,.82)
  k.box('masonry',0xd89b74,x,y+h,z,1.15,.26,1)
  for(const i of [-.21,.21]){
    k.add('column','plaster',brick,x+i,y+h+.36,z,.35,.51,.35)
    k.add('trim','plaster',0x8c4f34,x+i,y+h+.633,z,.41,.097,.41)
  }
}
export function fence(k:Kit,x:number,z:number,ex:number,ez:number,height=1.12,color:Ink=0xad8657) {
  const count=Math.max(1,Math.ceil(Math.hypot(ex-x,ez-z)/2.2))
  let last=0
  for(let i=0;i<=count;i++) {
    const t=i/count,px=x+(ex-x)*t,pz=z+(ez-z)*t
    const y=k.ground(px,pz)
    k.add('post','oak',color,px,y+height*.42,pz,.16,height*1.25,.16)
    if(i>0)for(const h of [.4,.85])k.beam('oak',color,[px-(ex-x)/count,last+h*height,pz-(ez-z)/count],[px,y+h*height,pz],.106)
    last=y
  }
}
function smial(k:Kit,b:Building,doors:Doors,isMain:boolean) {
  const rng=random(b.seed),scale=b.width/15
  const door=b.width>20?0x3c774e:[0x4b7663,0x995038,0xb59242,0x53777b,0x557f3c][Math.floor(rng()*5)]
  turf(k,scale,rng,isMain)
  const f=5.28*scale
  if(isMain){
    mainHouse(k,b,f,doors)
    cottageGarden(k,f)
  }else{
    k.ball('masonry',0xffedcd,0,-.26,3.28*scale,14*scale,6.97*scale,3.59*scale)
    k.add('column','masonry',0xf1d2a5,0,-.46,f-.56,11.3*scale,.94,7.3*scale,Math.PI/2)
    k.add('arc','oak',cedar,0,-.46,f-.12,11.9*scale,7.65*scale,4.2)
    roundDoor(k,0,1.07,f+.095,1.115,door)
  }
  for(const sign of [-1,1]) {
    const wx=sign*3.0*scale
    roundWindow(k,wx,1.32,f,1.25,trim)
    k.box('oak',cedar,wx,.62,f+.18,1.85,.28,.37)
    for(let j=0;j<11;j++){
      const x=wx+(rng()-.5)*1.68
      k.ball('leaves',0x609043,x,.83,f+.25,.35,.22,.31)
      k.add('jewel','leaves',j%2?0xece1b1:0xbb5b44,x,.96+rng()*.10,f+.3,.12,.14,.12)
    }
    for(let i=0;i<10;i++) {
      const x=sign*(4.2+i*.48)*scale
      k.add('bush','leaves',i%2?0x617936:0x455b2b,x,.46,f-.3-i*.16,1.36,1.1+rng(),1.45)
    }
    k.box('oak',cedar,sign*1.77,.88,f+.02,.18,2.43,.18)
    k.add('column','iron',0x383329,sign*1.77,2.18,f+.24,.32,.08,.32)
    k.add('column','glass',0xffd486,sign*1.77,1.99,f+.24,.2,.34,.2)
    k.add('cone','iron',0x383329,sign*1.77,2.32,f+.24,.38,.2,.38)
    k.box('masonry',0xb09978,sign*3.6,.075,f+.31,3.7,.26,.72)
  }
  for(let i=0;i<3;i++)k.box('masonry',0xe3dabc,0,.125-i*.062,f+.42+i*.47,2.49+i*.16,.17,.56)
  chimney(k,-3*scale,2.0*scale,-1.7,3.08*scale)
  if(!isMain)for(let i=0;i<31;i++) {
    const a=(.5+rng()*2.14),r=8.4+rng()*1.07
    k.add('bush','leaves',i%3?0x748e3e:0xa2a64c,Math.cos(a)*r,1.8,-Math.sin(a)*r*.55,2.4,2.9,2.25)
  }
}
/** Two sloped planes meeting on a ridge, with a separate structure under the eaves. */
export function roof(k:Kit,w:number,d:number,y:number,h:number,color:Ink,skin:Surface='slate',overhang=.76) {
  k.add('gable','plaster',0xe1cfaa,0,y+h*.5,0,w,h,d)
  const span=w/2+overhang, rise=h*(1+overhang*2/w)
  const length=Math.hypot(span,rise)
  for(const dir of [-1,1]) {
    k.box(skin,color,dir*span*.5,y+h-rise*.5+.03,0,length+.05,.31,d+overhang*2,0,0,-dir*Math.atan2(rise,span))
    k.box('oak',trim,dir*span,y+h-rise-.08,0,.17,.26,d+overhang*2+.04)
    for(const end of [-1,1]) k.beam('oak',cedar,[0,y+h+.08,end*(d*.5+overhang)],[dir*span,y+h-rise,end*(d*.5+overhang)],.22)
  }
  k.add('column','oak',trim,0,y+h+.12,0,.36,d+overhang*2+.27,.36,Math.PI/2)
}
export function cottage(k:Kit,b:Building,style:string) {
  const {width:w,depth:d,height:h}=b
  const rng=random(b.seed)
  const golden=style==='rohan'||b.type==='longhouse'
  const light=style==='gondor'||style==='elven'
  const base=light?limestone:golden?0xb7844c:0xeace99
  k.box('stone',0xcdc0ad,0,-.3,0,w+.46,1.85,d+.38)
  k.box(golden?'boards':light?'masonry':'plaster',base,0,h/2,0,w,h,d)
  roof(k,w,d,h,w*(.37+rng()*.18),golden?straw:light?0x707685:rng()<.5?0x8a4734:0x836c52,golden?'thatch':'slate')
  if(!golden)chimney(k,-w*.27,h*.94,-d*.2,w*.42)
  const floors=h>6.5?2:1
  const plank=light?0xeedebe:golden?0x865e38:trim
  for(const side of [-1,1]) {
    const z=side*(d/2+.04)
    for(let j=0;j<=4;j++) {
      k.box('oak',plank,w*(j/4-.5),h/2,z,.17,h+.2,.18)
    }
    for(let j=0;j<floors;j++) {
      const y=j*(h/floors)+2.07
      k.box('oak',plank,0,y-1.75,z,w+.24,.16,.16)
      for(const dir of [-1,1]) {
        const x=dir*w*.281
        k.box('oak',trim,x,y,z,1.62,1.85,.28)
        k.box('glass',rng()>.28?0xe7ac62:0x7c8b86,x,y,z+side*.14,1.3,1.42,.08)
        k.box('oak',trim,x,y,z+side*.18,.087,1.58,.08)
        k.box('oak',trim,x,y,z+side*.18,1.4,.09,.08)
        k.box('oak',cedar,x,y-.86,z+side*.18,1.77,.12,.28)
        if(!light)k.beam('oak',trim,[dir*(w*.49),y+1.39,z],[dir*w*.29,h/floors*j+h/floors,z],.14)
      }
      k.box('oak',plank,side*(w/2),y-1.78,0,.22,.23,d)
    }
    k.box('oak',plank,0,h-.16,z,w+.3,.2,.26)
    k.box('oak',plank,0,h+w*.135,z,.24,w*.27,.28)
  }
  k.box('oak',trim,0,1.5,d/2+.12,2.17,3.08,.37)
  k.box('boards',0x916442,0,1.37,d/2+.3,1.73,2.68,.21)
  k.ball('gold',0xfdce71,.54,1.49,d/2+.46,.12)
  k.box('masonry',0xb59271,0,.12,d/2+.67,2.24,.33,1.22)
  for (const side of [-1,1])k.box('oak',plank,side*w*.5,h-.1,0,.26,.28,d)
}
export function tower(k:Kit,x:number,z:number,y:number,r:number,h:number,wall:Ink,cap?:Ink){
  k.add('post','masonry',wall,x,y+h*.44,z,r*2,h*1.15,r*2)
  k.add('trim','masonry',wall,x,y+h,z,r*2.22,h*.18,r*2.22)
  k.add('column','plaster',wall,x,y+h*1.08,z,r*2.36,h*.032,r*2.36)
  for(let j=0;j<10;j++) {
    const a=TAU*j/10
    if(!cap)k.box('masonry',wall,x+Math.sin(a)*r,y+h*1.115,z+Math.cos(a)*r,r*.34,h*.09,r*.31,a)
    if(j%2===0) k.box('glass',0xeac47d,x+Math.sin(a)*r*.865,y+h*.69,z+Math.cos(a)*r*.865,r*.134,h*.18,r*.14,a)
  }
  if(cap)k.add('cone','slate',cap,x,y+h*1.32,z,r*2.62,h*.52,r*2.62)
}
export function building(k:Kit,b:Building,style:string,doors:Doors,main=false) {
  k.frame(b.x,b.floor??k.ground(b.x,b.z),b.z,b.yaw,()=>{
    switch(b.type){
      case 'townhouse':townhouse(k,b);break
      case 'smial':smial(k,b,doors,main);break
      case 'pavilion':pavilion(k,b.width,b.depth,b.height,undefined,b.seed);break
      case 'watchtower':tower(k,0,0,0,b.width*.48,b.height,0x645955,0x373033);break
      case 'tent':k.add('cone','plaster',sail,0,b.height*.5,0,b.width,b.height,b.depth);break
      case 'ruin':
        for(let i=0;i<4;i++)k.box('stone',0xb2afa1,(i-1.5)*2,1.25,0,2,2+k.rng()*4,1.7)
        break
      case 'treehouse':treeHouse(k,b.width*.88);break
      default:
        cottage(k,b,style)
        if(b.type==='mill')mill(k,b)
    }
  })
}
function mill(k:Kit,b:Building) {
  const {radius:r,axle,y,water}=millProfile(b,k.ground)
  const floor=k.ground(b.x,b.z),h=y-floor,level=water-floor
  const tip=axle+1.44
  const wall=b.width*.5
  for(const side of [-1,1]){
    k.frame(side*wall,0,0,side*Math.PI*.5,()=>{
      k.box('oak',trim,0,b.height-.55,0,b.depth+.48,.251,.27)
      for(const sign of [-1,1]){
        const u=sign*b.depth
        k.box('oak',trim,u*.23,b.height/2,0,.242,b.height,.245)
        k.beam('oak',trim,[u*.229,3.79,.08],[u*.074,6.26,.08],.181)
        shutters(k,u*.36,4.882,.025,b.seed+sign)
      }
    })
  }
  barrel(k,-4.2,b.depth*.5+.79,1.17)
  barrel(k,-3.27,b.depth*.5+1.12,.81)
  handcart(k,-5.87,b.depth*.5+2.22,.343)
  k.box('stone',0xaf9c78,b.width*.5,-.73,0,1.5,2.51,b.depth+1.84)
  k.box('cobble',0xe6d0a0,b.width*.5,.58,0,1.76,.24,b.depth+2.12)
  for(const z of [-1.63,1.63]){
    k.add('post','oak',trim,tip,level+.6,z,.39,4.74,.39)
    k.beam('oak',cedar,[tip,level-.1,z],[tip,h-.19,0],.24)
    k.add('column','iron',0x434939,tip,h-.35,z,.437,.154,.437)
  }
  k.box('oak',trim,tip,h-.35,0,.53,.42,4.16)
  k.add('column','oak',cedar,axle-.47,h,0,.58,4.77,.58,0,0,Math.PI*.5)
  k.add('column','iron',0x443731,tip+.32,h,0,.732,.25,.732,0,0,Math.PI*.5)
  const blades=new Kit(()=>0,b.seed)
  for(const side of [-.67,.67]){
    blades.add('ring','oak',trim,side,0,0,r*2,r*2,3.9,0,Math.PI/2)
    blades.add('ring','iron',0x423938,side*1.19,0,0,r*1.86,r*1.86,1.56,0,Math.PI/2)
    blades.add('column','oak',cedar,side,0,0,1.08,.41,1.08,0,0,Math.PI*.5)
  }
  for(let i=0;i<24;i++){
    const a=TAU*i/24,c=Math.cos(a),s=Math.sin(a)
    blades.box('boards',i%2?0xb2804c:0x975636,0,s*r,c*r,1.85,.123,.57,0,-a)
    for(const side of [-.66,.66]){
      if(i%2===0)blades.beam('oak',cedar,[side,0,0],[side,s*r,c*r],.187)
      blades.add('post','iron',0x473934,side*1.31,s*r*.925,c*r*.925,.123,.168,.123,0,0,Math.PI*.5)
    }
  }
  const wheel=blades.flush()
  wheel.name='mill-wheel'
  k.frame(axle,h,0,0,()=>k.attach(wheel))
}
