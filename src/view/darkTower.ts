import { towerBearing, towerRows } from '../world/mordor'
import { TAU, random } from '../world/math'
import type { Kit } from './kit'

const coal=0x252329,steel=0x5f6067,burnished=0x89655a,cinder=0x433b3b
const ember=0xff5222,fire=0xffad43

/** The front faces the point where the two approach roads meet.
 * The main defensive structure is inside the 94 m obstruction. */
export function darkTower(k:Kit){
  const rng=random(3430)
  k.frame(0,0,0,towerBearing,()=>{
    for(let j=0;j<36;j++){
      const a=j*TAU/36
      if(Math.min(j,36-j)<2)continue
      k.add('crag','rock',0x685750,Math.sin(a)*78,-9,Math.cos(a)*78,18+rng()*14,35+rng()*33,20,rng()*.24,a,.11)
    }
    const tiers=[
      [81,-17,49,24],[65,43,93,20],[50,81,156,16],[37,138,231,16],
      [27,217,328,12],[20,310,408,12],[15,393,464,8]
    ]
    for(const [i,[r,bottom,top,n]] of tiers.entries()){
      const width=TAU*r/n,span=top-bottom
      k.add('drum','basalt',i%2?cinder:coal,0,(top+bottom)*.5,0,r*2,span,r*2)
      for(const dy of [-13,-8.1,-1.9]){
        k.add('drum','iron',dy===-8.1?burnished:steel,0,top+dy,0,r*2+2,dy===-1.9?3.8:1.74,r*2+2)
      }
      for(let j=0;j<n;j++){
        const a=(j+(i%2)*.5)*TAU/n,s=Math.sin(a),c=Math.cos(a)
        k.frame(s*r,0,c*r,a,()=>{
          if(i||j){
            const tint=j%4===1?0x4f4542:0x363335
            k.box('basalt',tint,0,(top+bottom)*.5,0,width*.77,span,6.55)
            for(const sign of [-1,1]){
              k.box('iron',steel,sign*width*.37,top-.5*span,2.92,1.74,span+6.6,3.33)
              k.add('spire','iron',coal,sign*width*.37,top+8.1,2.92,3.38,14.22,4.34,-.11)
            }
            for(let row=0;row<Math.floor((span-9)/13);row++){
              const y=top-8-row*13
              for(const x of [-.18,0,.18]){
                k.add('lancet','iron',coal,x*width,y,3.41,2.31,8.71,.51)
                if(rng()>.42)k.add('lancet','glass',rng()>.2?ember:fire,x*width,y+.54,3.72,1.14,5.69,.3)
              }
            }
          }
          if(!i&&!j)return
          if(!(j%3)){
            const roof=top+11+rng()*24
            k.add('post','basalt',cinder,0,(bottom+roof)*.5,1,13.29,roof-bottom,14.14)
            k.add('trim','iron',steel,0,roof,1,14.61,4.3,14.61)
            k.add('spire','iron',coal,0,roof+17,1,13.22,35.76,13.22)
            for(let slot=0;slot<6;slot++){
              const t=TAU*slot/6
              k.add('lancet','glass',ember,Math.sin(t)*5.74,roof-7,1+Math.cos(t)*6.14,1.88,7,.36,0,t)
            }
          }
        })
      }
    }
    // An open beacon above the last parapet, framed by an unequal crown.
    k.add('trim','iron',steel,0,466,0,35.11,5.5,35.11)
    k.add('drum','lava',ember,0,468.6,0,28.61,.94,28.61)
    for(let j=0;j<12;j++){
      const a=j*TAU/12,s=Math.sin(a),c=Math.cos(a),t=25+(j%3?0:35)+rng()*9
      k.add('spire','basalt',coal,s*15.21,466+t*.47,c*15.21,7.2,t,8.74,.076,a)
      const flame=13+rng()*21
      k.add('spire','flame',j%3?ember:fire,s*6,467+flame*.44,c*6,6+rng()*5,flame,9,.19,a,.094)
    }
    for(const side of [-1,1]){
      k.box('iron',steel,16.45*side,22,83,8.94,47.2,9.37)
      k.add('spire','basalt',coal,16.45*side,58,83,9,29,11)
      k.box('iron',coal,5.54*side,11,84.3,10.88,23.21,2.84)
      for(let j=0;j<11;j++){
        k.box('iron',steel,5.23*side,1.04+1.97*j,85.81,10.4,.35,.44)
        for(const x of [1.28,8.21])k.ball('iron',burnished,x*side,1.04+1.97*j,86.12,.39)
      }
      k.box('glass',ember,side*.096,11,85.83,.128,22,.21)
      k.beam('iron',burnished,[side*11,21,86.2],[0,34,86.2],1.63)
      for(const z of towerRows){
        const x=side*10
        k.add('post','basalt',coal,x,2,z,1.72,5.4,1.72)
        k.add('trim','iron',steel,x,4.83,z,2.9,.91,2.9)
        for(let j=0;j<6;j++){
          const a=TAU*j/6
          k.add('spire','flame',j%2?ember:fire,x+Math.sin(a)*.46,6.21,z+Math.cos(a)*.46,.93,2+rng()*2,.91,.15,a)
        }
      }
    }
    k.add('vault','basalt',0x51494a,0,17.34,82.49,29,35.22,6.1)
    for(let j=0;j<18;j++)k.box('iron',j%2?steel:cinder,0,41,82.07,27,.73,2.41,0,0,(j-9)*.087)
    k.add('jewel','glass',ember,0,41.22,85.05,4.22,9.56,1.27)
    for(let j=0;j<21;j++){
      for(let i=-2;i<=2;i++)k.box('basalt',j%2?0x494144:0x4a4545,i*3.65,-.16,86.8+j*2.51,3.6,.44,2.47)
    }
  })
}
