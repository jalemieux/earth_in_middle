import { TAU } from '../world/math'
import { ascentAt, stairAngle, fletFloor, fletSteps, fletRisers, riserHeight, landing, stairRadius, wallGate, wallRadius } from '../world/lorien'
import { lamp, pavilion } from './elven'
import type { Kit, Vec } from './kit'

const amber=0xf1bd5c,gold=0xd99b40,ivory=0xfff1ca,silver=0xd1d9cc,bark=0xd2cbc0,cedar=0xb57f4e,
  pine=0x3c624b,pearl=0xf9ffdf
const colours=[0xdd9a22,0xe7b337,0xe1cc43,0xc08e22,0xf0ca40,0xb49a3f]
function spray(k:Kit,x:number,y:number,z:number,s:number,index:number){
  k.add('spray','leaves',colours[index%colours.length],x,y,z,s,s*.63,s*.94,.09,k.rng()*TAU,.23)
}
function crown(k:Kit,h:number,central:boolean) {
  const count=central?28:13
  for(let j=0;j<count;j++){
    const a=j*2.399963,r=h*(.32+k.rng()*.56),top=h*(1.41+k.rng()*.67)
    k.frame(0,0,0,a,()=>{
      const bend:Vec=[0,top*.86,r*.56],tip:Vec=[0,top,r]
      k.beam('bark',bark,[0,1.045*h,0],bend,h*.091,true)
      k.beam('bark',silver,bend,tip,h*.055,true)
      for(let i=0;i<(central?7:4);i++){
        const px=(k.rng()-.5)*h*.537,pz=r+(k.rng()-.42)*h*.43,y=top+(k.rng()-.53)*h*.39
        k.beam('bark',bark,bend,[px,y,pz],h*.021,true)
        spray(k,px,y,pz,h*(.38+k.rng()*.28),i+j)
      }
    })
  }
}

function platform(k:Kit,y:number,r:number) {
  k.add('drum','boards',0xd29a5a,0,y-.21,0,r*2,.42,r*2)
  k.add('trim','oak',cedar,0,y-.64,0,r*2,.91,r*2)
  k.add('ring','gold',amber,0,y-.235,0,r*2.01,r*2.01,3,TAU/4)
  for(let j=0;j<22;j++){
    const a=j*TAU/22,b=(j+1)*TAU/22
    k.add('post','gold',ivory,Math.sin(a)*r*.94,y+.61,Math.cos(a)*r*.94,.142,1.3,.142)
    k.beam('oak',silver,[Math.sin(a)*r*.94,y+1.2,Math.cos(a)*r*.94],[Math.sin(b)*r*.94,y+1.2,Math.cos(b)*r*.94],.149,true)
    if(j%2===0)k.beam('oak',cedar,[0,y-r*.69,0],[Math.sin(a)*r*.96,y-.35,Math.cos(a)*r*.96],r*.083,true)
    if(!(j%4))lamp(k,Math.sin(a)*r*.94,y+1.52,Math.cos(a)*r*.94,.74)
  }
}
export function treeHouse(k:Kit,h:number){
  const lower=h*.77,upper=h*1.18
  platform(k,lower,h*.425)
  platform(k,upper,h*.32)
  k.frame(0,upper,0,0,()=>pavilion(k,h*.48,h*.38,h*.27))
  k.add('post','bark',bark,0,h*.65,0,h*.31,h*1.48,h*.31)
  const z=h*.415
  for(const side of [-1,1])k.beam('plaster',ivory,[side*.43,-.42,z+1.7],[side*.43,lower,z],.089,true)
  const n=Math.floor(lower/.327)
  for(let j=0;j<n;j++)k.box('oak',ivory,0,j*lower/n,z+1.64*(1-j/n),1.04,.068,.127)
  crown(k,h,false)
}

const point=(a:number,r:number,y:number):Vec=>[Math.sin(a)*r,y,Math.cos(a)*r]
function climb(k:Kit) {
  const angle=stairAngle
  for(let j=0;j<fletSteps;j++){
    const a=(j+.5)*angle,y=j>=fletRisers?landing-.018:(j+1)*riserHeight
    const step=j+1>=fletRisers?0:riserHeight
    const [x,z]=ascentAt(a)
    k.box('boards',j%2?ivory:0xe5c998,x,y-.216,z,.62,.432,4,a)
    if(j<fletRisers)k.box('gold',amber,x- .247*Math.cos(a),y-.045,z+.247*Math.sin(a),.082,.069,3.97,a)
    for(const r of [14.1,17.9]){
      if(r>stairRadius&&j<4||r<stairRadius&&j>=fletRisers)continue
      const m=point(a,r,y)
      k.beam('plaster',ivory,point(a-angle/2,r,y+1.08),point(a+angle/2,r,y+1.08+step),.12,true)
      k.beam('gold',amber,point(a-angle/2,r,y+.54),point(a+angle/2,r,y+.54+step),.046,true)
      if(!(j%2))k.add('post','plaster',ivory,m[0],y+.45,m[2],.091,1.72,.091)
      if(!(j%12))lamp(k,m[0],y+1.58,m[2],.74)
    }
    if(j%8===3&&y>2.7){
      k.beam('bark',bark,[0,Math.max(-.75,y-7.7),0],point(a,stairRadius+.25,y-.46),.76,true)
      k.beam('bark',silver,[0,y-2.7,0],point(a,stairRadius-1.04,y-.33),.41,true)
    }
  }
  k.box('boards',ivory,-13.46,landing-.213,0,8.94,.426,3.63)
  for(const z of [-1.77,1.77]){
    k.box('oak',ivory,-12.92,landing+1.17,z,4.2,.142,.142)
    for(let j=0;j<7;j++)k.add('post','gold',amber,-14.64+j*.56,landing+.55,z,.067,1.19,.067)
  }
}

function gallery(k:Kit) {
  k.add('drum','boards',0xf5c579,0,landing-.31,0,24.72,.62,24.72)
  for(const r of [7.1,8.22,11.52]){
    const segments=74
    for(let j=0;j<segments;j++){
      const a=TAU*j/segments,b=TAU*(j+1)/segments
      k.beam('gold',r<8?pine:amber,point(a,r,landing+.017),point(b,r,landing+.017),.052)
    }
  }
  const n=24
  for(let j=0;j<n;j++){
    const a=TAU*j/n,b=TAU*(j+1)/n,m=(a+b)/2
    const w=2*Math.sin((b-a)/2)*11.94
    const [x,z]=ascentAt(m,11.94)
    const door=j===17||j===18
    k.frame(x,landing,z,m,()=>{
      if(!door){
        k.box('plaster',ivory,0,1.09,0,w+.12,.106,.19)
        k.box('gold',amber,0,.061,0,w+.12,.115,.25)
        for(const dx of [-.86,0,.86]){
          k.add('archway','gold',amber,dx,.51,0,.95,.91,.069)
          k.add('jewel','gold',amber,dx,.69,0,.113,.328,.112)
        }
        k.add('archway','plaster',ivory,0,4.2,0,w+.14,4.98,.326)
        k.add('archway','gold',amber,0,4.04,-.21,w-.08,4.99,.096)
        k.add('post','plaster',silver,-.5*w,.67,0,.23,2.56,.23)
      }
      k.box('boards',0xa06e38,0,-.55,0,w+.17,.78,.33)
      k.box('gold',amber,0,-.21,0,w+.26,.13,.56)
      k.box('slate',pine,0,6.31,.63,w*1.16,.29,2.69,0,.31)
      k.beam('oak',cedar,[0,8.12,-6.97],[0,6.23,1.56],.33)
      k.box('gold',amber,0,5.95,1.92,w*1.19,.142,.33)
      if(!(j%2)){
        k.add('column','gold',amber,0,5.07,.3,.058,2.19,.058)
        lamp(k,0,3.83,.3,1.14)
      }
    })
    if(!(j%2))k.beam('bark',bark,[0,12,0],point(a,12,landing-.74),.67,true)
  }
  k.add('cone','slate',0x428474,0,landing+8.3,0,26.9,4.5,26.9)
  // Curved benches face the valley. Leave the western entrance and
  // the outer walk clear between the pillars.
  for(let i=0;i<28;i++){
    const a=TAU*i/28
    if(Math.abs(Math.sin(a))>.82)continue
    const [x,z]=ascentAt(a,6.24)
    k.frame(x,landing,z,a,()=>{
      k.box('boards',cedar,0,.39,0,1.35,.73,.91)
      k.box('plaster',pine,0,.8,0,1.36,.13,.92)
      k.box('plaster',0xa82e28,.31,.916,.1,.69,.136,.59)
      k.box('gold',amber,0,.645,.47,1.35,.053,.051)
    })
  }
}

function ringWall(k:Kit){
  for(let j=0;j<180;j++){
    const a=wallGate+(j+.5)*TAU/180
    if(j===0||j===179)continue
    const [x,z]=ascentAt(a,wallRadius),h=k.ground(x,z),width=6.01
    k.box('masonry',0xb0bdb0,x,h+1.04,z,width,6.47,2.97,a)
    k.box('sod',0x849a3d,x,h+4.43,z,width,.43,3.1,a)
    for(let m=-2;m<=2;m++){
      const [dx,dz]=ascentAt(a+m*.0072,wallRadius+1.6)
      k.add('post','oak',j%3?0xb69f76:0xa48c66,dx,h+1.9,dz,.34,5.97,.34)
      k.add('spire','plaster',pearl,dx,h+4.99,dz,.37,.61,.37)
    }
    if(j%6===3)lamp(k,x,h+4.98,z,1.46)
  }
  const [x,z]=ascentAt(wallGate,wallRadius)
  const y=fletFloor(x,z,k.ground(x,z),k.ground)
  k.frame(x,y,z,wallGate,()=>{
    k.add('archway','plaster',ivory,0,5.72,0,11.81,12.72,1.69)
    k.add('archway','gold',amber,0,5.5,1,11.33,12.38,.38)
    k.add('jewel','glass',pearl,0,12.61,0,1.06,2.91,1.28)
    for(const dir of [-1,1]){
      k.add('column','masonry',silver,dir*7.49,3.42,0,4.81,13.63,4.81)
      k.add('cone','slate',pine,dir*7.49,13.56,0,6.17,7.55,6.17)
      k.add('spire','gold',amber,dir*7.49,18.21,0,.47,4.68,.47)
      k.add('archway','gold',amber,dir*7.49,6.06,2.36,2.61,5.4,.26)
      k.add('lancet','glass',0xffdc70,dir*7.49,5.88,2.34,2.37,4.98,.252)
      lamp(k,dir*5.61,4.52,2,1.67)
    }
  })
  for(let j=0;j<54;j++){
    const r=163.25+j*.5,[dx,dz]=ascentAt(wallGate,r),y=fletFloor(dx,dz,k.ground(dx,dz),k.ground)
    k.box('boards',cedar,dx,y-.226,dz,7.18,.445,.518,wallGate)
    for(const side of [-1,1]){
      const u=dx+3.44*Math.cos(wallGate)*side,v=dz-3.44*Math.sin(wallGate)*side
      k.box('gold',gold,u,y+1.19,v,.15,.15,.536,wallGate)
      k.add('post','plaster',ivory,u,y+.54,v,.102,1.25,.102)
      if(j%10===0)lamp(k,u,y+1.76,v,.77)
    }
  }
}
export function mallorn(k:Kit){
  ringWall(k)
  climb(k)
  gallery(k)
  k.add('post','bark',bark,0,26,0,11,65,11)
  for(let j=0;j<20;j++){
    const a=j*TAU/20
    k.beam('bark',bark,point(a,5.77,-.38),point(a+.24,4.11,32),1.79,true)
    k.beam('bark',silver,point(a,9.6,.16),point(a,4.19,5.8+k.rng()*4),2.12,true)
    if(j%2===0){
      const x=Math.sin(a)*9,z=Math.cos(a)*9
      lamp(k,x,3.07,z,.98)
      k.add('column','gold',amber,x,1.46,z,.123,3.14,.123)
    }
  }
  crown(k,37,true)
}
