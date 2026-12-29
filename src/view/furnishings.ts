import { random, TAU } from '../world/math'
import type { Kit } from './kit'

const dark=0x583921,brass=0xeaba6e,oak=0xbe8550
export function hearth(k:Kit,x:number,y:number,z:number,size=1){
  k.frame(x,y,z,0,()=>{
    k.box('stone',0xc8b599,0,4.56,-.35,8,9.46,2.25)
    k.box('iron',0x1d1515,0,1.92,.851,6.22,3.56,.22)
    k.box('stone',0xa58f74,0,.18,1.03,9.05,.37,3.93)
    for(const dir of [-1,1]){
      const dx=dir*3.32
      k.box('stone',0xa89078,dx,2.76,1.42,1.34,5.32,2.3)
      k.add('column','masonry',0xc7b38c,dx,2.77,2.59,.81,5,.81)
      for(const h of [.74,4.07,4.47]){
        k.add('trim','gold',brass,dx,h,2.59,1.11,.19,1.11)
      }
      k.add('post','iron',0x423627,dir*2.46,.94,2.28,.13,1.42,.13)
      k.add('jewel','gold',brass,dir*2.46,1.7,2.28,.29,.5,.29)
    }
    k.box('masonry',0xedcb96,0,4.4,1.72,7.9,1.21,2.53)
    k.box('oak',dark,0,5.24,1.74,9.02,.49,3.38)
    k.box('gold',brass,0,5.1,3.46,9.12,.068,.078)
    k.box('iron',0x241c19,0,.45,1.89,5.01,.14,1.47)
    for(let i=-8;i<=8;i++)k.box('iron',0x382922,i*.28,.74,2.73,.048,.83,.068,0,-.14)
    for(let i=-1;i<=1;i++)k.add('post','bark',0x563221,i*.33,.84,2.15+i*.24,.51,3.77,.45,0,.12*i,Math.PI/2+i*.12)
    const rng=random(143)
    for(let j=0;j<78;j++){
      const x=(rng()-.5)*4,z=1.42+rng()*.93
      const h=.25+(1-Math.abs(x)*.32)*(.41+rng()**2*1.76)
      k.add('spire','flame',j%3===0?0xff7622:j%2?0xffcd46:0xff4810,x,.71+h*.09,z,.36+rng()*.34,h*.295,.34,0,0,x*.21-rng()*.32)
    }
    for(const dir of [-1,1])for(let i=0;i<10;i++){
      const x=dir*(4.49+(i%4)*.42),y=.25+Math.floor(i/4)*.37
      k.add('post','bark',0x976038,x,y,1,.48,1.62,.48,Math.PI/2,.07)
      k.add('column','oak',0xf8cf89,x+.05,y,1.84,.36,.043,.36,Math.PI/2)
    }
  },size)
}
export function shelves(k:Kit,x:number,y:number,z:number,w:number,seed:number){
  const rng=random(seed)
  const colors=[0x604829,0x615643,0x4f7362,0x36586f,0x814d3b,0x922f25,0x8a654d]
  k.box('boards',dark,x,y+2.52,z,w,5.1,.64)
  for(let i=0;i<=5;i++){
    k.box('oak',oak,x,y+i*.925+.21,z+.34,w,.127,.86)
    if(i===5)break
    for(let dx=-w*.5+.1;dx<w*.5-.22;){
      const h=.37+rng()*.41,t=.111+rng()*.17
      k.box('plaster',colors[Math.floor(rng()*colors.length)],x+dx+t*.5,y+i*.925+.27+h*.5,z+.47,t,h,.36+.207*rng(),0,0,(rng()-.5)*.085)
      if(rng()<.6)k.box('gold',brass,x+dx+t*.5,y+i*.925+.36,z+.763,t*.85,.033,.039)
      dx+=t+.02+rng()**4*.23
    }
  }
  for(const dir of [-1,1])k.box('oak',oak,x+dir*w*.5,y+2.55,z+.29,.18,5.18,.92)
}
export function table(k:Kit,x:number,z:number,length:number,cloth=false){
  k.box('boards',oak,x,.91,z,1.44,.16,length)
  for(const side of [-1,1]){
    k.box('oak',dark,x+side*1.6,.51,z,.61,.13,length-.36)
    k.box('oak',dark,x+side*1.85,.91,z,.081,.91,length-.36)
    if(cloth)k.box('plaster',0x8d3534,x+side*1.59,.59,z,.47,.109,length-.41)
    for(const end of [-1,1]){
      k.box('oak',dark,x+side*.49,.5,z+end*(length/2-.46),.23,.99,.27)
      k.box('oak',dark,x+side*1.61,.24,z+end*(length/2-.49),.22,.53,.28)
    }
    for(let i=0;i<Math.floor(length/1.24);i++){
      const p=z+length/2-i*1.24-.7
      k.add('trim','plaster',0xead3aa,x+side*.421,1.03,p,.368,.082,.368)
      k.add('trim','gold',0xd6a047,x+side*.222,1.119,p-.264,.122,.24,.122)
    }
  }
}
export function chandelier(k:Kit,x:number,y:number,z:number,drop:number,r:number){
  k.add('ring','iron',dark,x,y,z,r*2,r*2,r*1.8,Math.PI/2)
  k.add('ring','gold',brass,x,y-.084,z,r*1.969,r*1.969,r*.86,Math.PI/2)
  k.add('column','gold',brass,x,y+drop/2,z,.094,drop,.094)
  for(let i=0;i<16;i++){
    const a=i*TAU/16,px=x+Math.cos(a)*r*.944,pz=z+Math.sin(a)*r*.944
    if(i%4===0)k.beam('iron',brass,[px,y,pz],[x,y+drop*.47,z],.071,true)
    k.add('column','plaster',0xffdf92,px,y+.18,pz,.12,.43,.12)
    k.add('spire','flame',0xffbe49,px,y+.49,pz,.088,.22,.084)
  }
}
