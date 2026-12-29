import { random, TAU } from '../world/math'
import { roofLine } from './craft-geometry'
import type { Ink, Kit, Vec } from './kit'

const timber=0x7b412b,cedar=0xb87344,bone=0xf0d4a1,brass=0xd5a354,ivory=0xf2dec2
const patinas=[0x448579,0xa45f44,0x387574,0x546c66,0x794e43,0x496972,0xba7751]
export function lamp(k:Kit,x:number,y:number,z:number,scale=1) {
  k.frame(x,y,z,0,()=>{
    k.add('jewel','glass',0xffdb7c,0,0,0,.47,.87,.47)
    k.add('cone','gold',brass,0,.42,0,.68,.47,.68)
    k.add('spire','gold',brass,0,-.48,0,.44,.45,.44,Math.PI)
    for(const d of [-1,1])k.box('iron',0x4d3729,d*.216,0,0,.038,.52,.045)
  },scale)
}
/** Raised ridge, fine copper verge caps, visible tails of the roof rafters.
 * A single shared curved mesh is used for the tiles and for its soffit. */
export function canopy(k:Kit,w:number,d:number,y:number,h:number,tint:Ink,grand=false){
  k.add('swept','slate',tint,0,y+h*.5,0,w,h,d)
  for(const sign of [-1,1]){
    const end=sign*d*.5
    for(let j=0;j<4;j++){
      const at=(i:number):Vec=>[0,y+h*roofLine(0,i/4)+.051,end*i/4]
      k.beam('gold',brass,at(j),at(j+1),grand?.24:.143)
    }
    const fin=y+h*roofLine(0,1)
    k.add('spire','gold',brass,0,fin+1.12,end,grand?.47:.32,grand?4.6:2.82,grand?.47:.32)
    for(const side of [-1,1]){
      const face=(u:number):Vec=>[side*u*w/2,y+h*roofLine(u,1)-.023*h,end]
      for(let j=0;j<8;j++){
        const a=face(j/8),b=face((j+1)/8)
        k.beam('oak',cedar,a,b,h*.062)
        a[2]+=sign*h*.033;b[2]+=sign*h*.033
        k.beam('gold',brass,a,b,h*.019)
      }
      k.beam('gold',brass,[0,fin+.61,end],[side*.49,fin+.97,end-.27*sign],.123)
    }
    for(let j=0;j<=10;j++){
      const z=(j/10-.5)*d
      const ey=y+h*(roofLine(1,j/5-1)-.045)
      k.box('oak',timber,sign*(w*.5-1),ey-.075,z,2.16,.21,.22,0,0,-.16*sign)
    }
  }
}
export function windowBay(k:Kit,x:number,y:number,z:number,w:number,h:number,side:number,light:Ink,rich=false){
  k.add('lancet','glass',light,x,y,z,w,h,.085)
  k.add('archway','oak',timber,x,y,z+side*.044,w*1.092,h*1.067,.21)
  k.box('oak',cedar,x,y-h*.066,z+side*.12,w*.058,h*.866,.136)
  k.box('oak',timber,x,y-h*.145,z+side*.123,w,.092,.13)
  k.box('stone',bone,x,y-h*.5,z+side*.125,w*1.16,.17,.42)
  if(rich){
    k.add('archway','gold',brass,x,y,z+side*.115,w*1.05,h*1.024,.094)
    for(const dir of [-1,1]){
      k.add('archway','oak',cedar,x+w*.21*dir,y-h*.16,z+.1*side,w*.49,h*.673,.12)
      k.beam('gold',bone,[x,y+h*.294,z+.15*side],[x+w*.245*dir,y+h*.065,z+.15*side],.072)
    }
  }
}
export function colonnade(k:Kit,w:number,y:number,z:number,h:number,bays:number,rich=false){
  const pitch=w/bays,scale=rich?1.3:1
  for(let j=0;j<=bays;j++){
    const x=w*(j/bays-.5)
    k.add('post','oak',cedar,x,y+h/2,z,.38*scale,h,.38*scale)
    k.add('trim','masonry',ivory,x,y+.51,z,.78*scale,1,.78*scale)
    k.add('trim','gold',brass,x,y+1.08,z,.55*scale,.14,.55*scale)
    k.add('trim','gold',brass,x,y+h*.676,z,.54*scale,.26,.54*scale)
    if(j===bays)continue
    k.add('archway','oak',cedar,x+pitch*.5,y+h*.641,z,pitch,h*.748,.33*scale)
    if(rich){
      k.add('archway','gold',brass,x+pitch*.5,y+h*.655,z,pitch*.939,h*.658,.34*scale)
      for(const dir of [-1,1]){
        k.beam('oak',timber,[x+pitch*.5,y+h,z],[x+pitch*.5+dir*pitch*.5,y+h*.61,z],.116)
        k.add('jewel','gold',brass,x+pitch*.5+dir*pitch*.305,y+h*.9,z,.28,.63,.31)
      }
    }
  }
  k.box('oak',timber,0,y+h,z,w+.85,.43,.55)
  k.box('gold',brass,0,y+h-.23,z,w+.78,.054,.6)
}
export function railing(k:Kit,x0:number,x1:number,y:number,z:number){
  const n=Math.max(2,Math.ceil(Math.abs(x1-x0)/1.71))
  for(const dy of [.19,1.02])k.box('oak',cedar,(x0+x1)/2,y+dy,z,Math.abs(x1-x0),.12,.14)
  for(let i=0;i<=n;i++){
    const x=x0+(x1-x0)*i/n
    k.box('oak',timber,x,y+.61,z,.095,1.24,.095)
    if(i===n)continue
    const w=(x1-x0)/n
    k.add('archway','gold',brass,x+w/2,y+.55,z,Math.abs(w)*.95,.85,.067)
  }
}
export function pavilion(k:Kit,w:number,d:number,h:number,copper?:Ink,seed=113){
  const rng=random(seed),scale=w/19
  const roof=copper??patinas[Math.floor(rng()*patinas.length)]
  const upper=h>8.1&&rng()<.46
  const tall=rng()<.18
  k.frame(0,0,0,0,()=>{
    const depth=d/scale,rise=h/scale*(upper?.95:.73),eave=rise+1.25
    const e=depth*.51
    k.box('stone',0xcbbb9d,0,-2.93,0,20.5,7.4,depth+1.77)
    k.box('masonry',ivory,0,.86,0,20.85,.39,depth+2.01)
    k.box('plaster',rng()<.5?0xd3b68a:0xffe6bd,0,.87+rise/2,0,16.43,rise+.59,depth*.706)
    k.box('oak',timber,0,eave,0,20.8,.45,depth+2.3)
    for(const side of [-1,1]){
      const z=side*e,face=side*depth*.353
      colonnade(k,18.9,1.05,z,rise+.19,5)
      k.add('sweptGable','boards',cedar,0,eave+2.76,z,20.1,5.72,.4)
      k.box('oak',timber,0,eave+2.19,z+side*.29,.29,4.64,.32)
      for(let j=-2;j<=2;j++){
        const x=j*3.72
        if(!j){
          k.add('lancet','boards',0x715236,0,3.21,face,2.54,4.54,.38)
          k.add('archway','gold',brass,0,3.15,face+side*.09,2.66,4.8,.44)
        } else {
          const tint=rng()<.42?0xeab76c:rng()<.55?0x486061:0x713f2b
          windowBay(k,x,3.5,face+.028*side,1.62,3.27,side,tint)
          if(upper)windowBay(k,x,7.85,face+.028*side,1.52,2.67,side,tint)
        }
      }
      for(const dir of [-1,1]){
        railing(k,dir*2.13,dir*9.45,1.1,z)
        k.add('archway','oak',timber,dir*1.53,eave+1.09,z+.238*side,2.31,2.49,.165)
      }
      if(upper)k.box('oak',timber,0,5.86,z,19.7,.42,.48)
      for(let i=0;i<5;i++)k.box('stone',bone,0,.875-.22*i,z+side*(1.07+i*.45),4.18,.32,.58)
      k.frame(side*8.246,0,0,Math.PI/2*side,()=>{
        for(const j of [-1,0,1])windowBay(k,j*depth*.215,3.84,0,1.53,3.78,1,j===0?0xe5ae5c:0x526362)
      })
    }
    canopy(k,23,depth+4.3,eave+.2,6.44,roof)
    if(tall){
      const side=rng()<.5?1:-1
      k.add('post','masonry',ivory,8.4*side,7.48,-2.6,4.33,17,4.33)
      k.add('trim','oak',cedar,8.4*side,16.23,-2.6,5.08,1.77,5.08)
      k.add('spire','slate',roof,8.4*side,21.55,-2.6,6.32,9.9,6.32)
      k.add('spire','gold',brass,8.4*side,26,-2.6,.39,5.81,.39)
    }
    if(rng()<.6) {
      const x=rng()<.5?-6:6
      k.box('stone',bone,x,eave+2,0,1.5,7.1,1.5)
      k.box('slate',roof,x,eave+5.5,0,1.87,.36,1.87)
    }
  },scale)
}
export function rose(k:Kit,x:number,y:number,z:number,r:number){
  k.add('column','glass',0x593321,x,y,z,r*2,.2,r*2,Math.PI/2)
  for(const a of [1.03,.34])k.add('ring','gold',brass,x,y,z+.112,r*2.08*a,r*2.08*a,r*.91)
  for(let i=0;i<12;i++){
    const a=i*TAU/12
    k.add('lancet','glass',i%2?0x7da6af:0xffd783,x-Math.sin(a)*r*.563,y+Math.cos(a)*r*.563,z+.115,r*.24,r*.73,.045,0,0,a)
    k.add('archway','gold',brass,x-Math.sin(a)*r*.556,y+Math.cos(a)*r*.556,z+.183,r*.38,r*.94,.071,0,0,a)
  }
  k.add('jewel','glass',0xffde81,x,y,z+.21,r*.54,r*.54,r*.3)
}
