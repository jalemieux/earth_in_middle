import { hallZ, hallFloor, porchBays } from '../world/interiors'
import { random } from '../world/math'
import type { Kit } from './kit'
import { canopy, colonnade, lamp, pavilion, railing, rose, windowBay } from './elven'
import { chandelier, hearth, shelves, table } from './furnishings'

const brass=0xeebe64,timber=0x784022,cedar=0xba8053,wall=0xd7bc94,stone=0xf3e0ba
function fireHall(k:Kit) {
  k.box('boards',cedar,0,-.045,0,39.1,.15,25.1)
  k.box('boards',timber,0,6.1,-12.22,39,12.23,.67)
  k.box('boards',timber,0,9.47,12.3,6.08,6.1,.64)
  k.box('oak',timber,0,6.61,12.9,6.17,.52,.57)
  k.add('archway','gold',brass,0,4.07,12.92,5.84,5.64,.61)
  for(const side of [-1,1]){
    const x=19.1*side
    k.box('masonry',wall,x,6.11,0,.62,12.5,25.2)
    k.box('boards',cedar,10.86*side,6.19,12.3,16.59,12.51,.66)
    k.box('oak',timber,side*2.925,3.22,12.9,.57,6.44,.51)
    k.frame(x,0,0,Math.PI*.5,()=>{
      for(let i=-2;i<=2;i++){
        for(const face of [-1,1])windowBay(k,4.63*i,5.6,face*.33,3.12,8.46,face,i%2?0x819288:0xb89d6a,true)
      }
    })
    for(const i of [1,2,3]){
      windowBay(k,side*(1.66+i*4.48),6.52,12.68,3.53,8.83,1,i%2?0xfece7e:0x91a3a5,true)
      windowBay(k,side*(1.66+i*4.48),6.52,11.94,3.53,8.83,-1,0x938063,true)
    }
    for(let i=-2;i<=2;i++){
      const z=i*5
      k.add('post','oak',cedar,11*side,6.1,z,.86,12.2,.86)
      k.add('column','masonry',stone,11*side,.78,z,1.28,1.44,1.28)
      for(const h of [1.55,9.1,10.5])k.add('trim','gold',brass,11*side,h,z,1.06,.23,1.06)
      k.beam('oak',timber,[19.13*side,11.72,z],[0,18.3,z],.47)
      k.beam('oak',cedar,[side*11,8.07,z],[0,17.41,z],.43)
      for(const dir of [-1,1])k.beam('gold',brass,[11*side,7.36,z],[11*side+dir*3.1,12.32,z],.18)
      k.beam('oak',timber,[11*side,8.32,z],[18.87*side,11.45,z],.39)
      if(i!==2)k.add('archway','oak',cedar,11*side,9,z+2.5,5.21,6.73,.45,0,Math.PI*.5)
    }
    shelves(k,side*15.32,0,-11.54,5.73,49+side)
    for(const z of [-3.26,4.42])table(k,side*6.24,z,6.3,true)
    k.box('plaster',0x8d3927,side*6.46,6,-11.85,3.21,9,.061)
    k.add('lancet','gold',brass,side*6.46,6,-11.79,2.39,6.05,.062)
    k.add('lancet','plaster',0x702d25,side*6.46,6,-11.73,2.28,5.81,.056)
    for(const z of [9.74,-6.15]){
      k.box('boards',0x61351d,side*11.08,2.67,z,.22,5.12,.21)
      lamp(k,side*11.08,2.74,z+.5,1.26)
    }
    for(const i of [0,1])k.box('gold',brass,side*(1.94+i*.19),.059,2,.081,.029,21.2)
    k.add('sweptGable','boards',cedar,0,19.33,side*12.27,41.11,14.65,.5)
    for(let i=-2;i<=2;i++){
      const t=i*2.97
      k.box('oak',timber,t,12.02+6.32*(1-Math.abs(i)*.228),side*12.67,.34,12.8*(1-Math.abs(i)*.228),.44)
    }
    k.box('oak',cedar,0,12.28,side*12.62,40,.65,.74)
  }
  k.box('plaster',0x843032,0,.037,2,4.6,.036,21.2)
  for(let i=-4;i<=5;i++){
    const z=i*1.96+1.48
    k.box('plaster',0xc5924e,0,.061,z,.93,.029,.93,Math.PI/4)
    k.box('plaster',0x6e2630,0,.076,z,.76,.028,.76,Math.PI/4)
  }
  hearth(k,0,0,-11.06)
  rose(k,0,17.02,13.03,3.68)
  rose(k,0,9.32,12.82,1.89)
  rose(k,0,8.72,-11.54,2.66)
  for(const z of [-5.1,5.1])chandelier(k,0,7.32,z,10.5,2.37)
  colonnade(k,37.2,0,15.25,12.32,porchBays,true)
  for(const d of [-1,1]){
    k.box('oak',timber,0,12.34,d*15.28,39.87,.52,.72)
    lamp(k,d*3.69,4.3,15.29,1.6)
    k.add('column','gold',brass,d*3.69,7.32,15.29,.067,5.84,.067)
    for(const x of [5.32,13.17]){
      k.add('archway','oak',timber,d*x,13.63,13.11,4,3.23,.28)
    }
  }
  canopy(k,45,34.66,12.64,15.26,0x914732,true)
  for(const dir of [-1,1]){
    for(const i of [0,1]){
      const x=dir*(14+i*6)
      k.frame(x,13.05,-4.91+i*9.52,Math.PI*.5*dir,()=>{
        k.box('boards',cedar,0,3.12,0,6,6.47,5)
        k.add('sweptGable','plaster',boneColor,0,8.25,2.52,6.4,4.5,.3)
        windowBay(k,0,3.06,2.49,3.08,4.47,1,0xeeb470,true)
        canopy(k,8,7.8,6.3,4.96,0x538575)
      })
    }
  }
}
const boneColor=0xffe3b5
function terraces(k:Kit){
  const rng=random(301)
  const top=hallFloor
  k.box('masonry',stone,0,top-7,0,75,13.52,46)
  k.box('cobble',0xead5b3,0,top-.16,0,75.6,.32,46.35)
  k.box('plaster',stone,0,top-.51,0,76,.42,46.61)
  // The landing and stair treads share their profile with walk collision.
  const stairZ=-hallZ
  for(let i=0;i<25;i++){
    const h=top*(i+1)/25
    k.box('masonry',stone,0,h-3,stairZ-.6*i-.3,16.25,6,.64)
    k.box('stone',0xd9c4a0,0,h-.049,stairZ-.6*i-.035,16.33,.13,.146)
  }
  for(const s of [-1,1]){
    k.beam('masonry',stone,[s*8.15,.224,stairZ],[s*8.15,top+.23,stairZ-15],.75)
    k.beam('oak',cedar,[s*8.15,1.29,stairZ],[s*8.15,top+1.28,stairZ-15],.126)
    for(let i=0;i<=12;i++){
      const y=top*i/12
      k.add('column','gold',brass,s*8.15,y+.74,stairZ-i*1.25,.12,1.14,.12)
      if(i%4===0){
        k.add('post','masonry',stone,s*8.15,y+.82,stairZ-i*1.25,.66,1.62,.66)
        lamp(k,s*8.15,y+2.16,stairZ-i*1.25,1.26)
      }
    }
    railing(k,s*8.64,s*36.8,top,22.6)
    for(let i=0;i<5;i++){
      const x=s*(11.7+i*5.64)
      k.add('archway','masonry',0xffebb3,x,top-3.81,23.09,5.51,6.12,.98)
      k.box('stone',stone,x,top+.27,21.58,4.88,.62,1.31)
      for(let j=0;j<9;j++){
        const px=x+(rng()-.5)*4.39
        k.add('bush','leaves',j%2?0x47652b:0x5a752e,px,top+.68,21.68,1.44,.98,.94)
        if(j%2)k.add('bush','leaves',j%3?0xce844c:0xb25829,px,top+1.01,21.79,.68,.41,.61)
      }
    }
  }
}
export function houseOfFire(k:Kit){
  const base=k.ground(0,hallZ)
  k.frame(0,base,hallZ,0,()=>{
    terraces(k)
    k.frame(0,hallFloor,0,0,()=>fireHall(k))
    for(const sign of [-1,1]){
      k.frame(32.5*sign,hallFloor-1.05,-1.5,-sign*.125,()=>pavilion(k,18,18,11,0x588276,135+sign))
      k.frame(55.8*sign,.3,-6,-sign*.4,()=>pavilion(k,20,11,9,0x994c35,129+sign))
      const x=sign*31.65,z=-18.4
      k.add('post','masonry',stone,x,19.35,z,9.2,39,9.2)
      k.add('trim','oak',cedar,x,36,z,11.28,4,11.28)
      k.add('column','gold',brass,x,38.11,z,11.7,.34,11.7)
      k.add('spire','slate',0x4a8178,x,46.57,z,13.05,16.87,13.05)
      k.add('spire','gold',brass,x,55.3,z,.68,7.24,.68)
      for(let j=0;j<10;j++){
        const a=j*Math.PI*.2
        k.frame(x+3.88*Math.sin(a),27,z+3.88*Math.cos(a),a,()=>windowBay(k,0,.1,0,1.67,7.56,1,0xdba667))
      }
    }
  })
}
