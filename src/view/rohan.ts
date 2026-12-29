import { distance, length, mix, samplePath, TAU } from '../world/math'
import { barrows, foot, goldenRoad, hallDoor, hallM, hillGate, terrace } from '../world/rohan'
import { chandelier, table } from './furnishings'
import { Kit, type Ink } from './kit'
import { roof } from './buildings'

const gold=0xffce67,bronze=0xd48f36,oak=0xb47940,cedar=0x7c4527,dark=0x482c21
const slate=0x4d5c65,flax=0xffe9bd,garnet=0x9c3d29,forest=0x234937,loden=0x297258
const stone=0xcdbea0,half=TAU/2

/** Woodcut of a running horse. The same hand-carved silhouette appears
 * on the gate lintel, woven wall hangings and the king's chair. */
function horse(k:Kit,x:number,y:number,z:number,size:number,colour:Ink=flax,reverse=false){
  k.frame(x,y,z,reverse?half:0,()=>{
    k.add('jewel','plaster',colour,-.06,0,0,1.11,.442,.117)
    k.add('jewel','plaster',colour,.34,.171,0,.329,.758,.112,0,0,-.33)
    k.add('jewel','plaster',colour,.55,.461,0,.49,.208,.111,0,0,-.54)
    k.add('jewel','plaster',colour,.399,.592,0,.086,.212,.084,0,0,.21)
    for(let i=0;i<4;i++)k.beam('plaster',colour,[.376-.038*i,.535-.063*i,0],[.14-.066*i,.542-.111*i,0],.039)
    for(const s of [-1,1]){
      k.beam('plaster',colour,[-.353,0,0],[-.559+s*.11,-.194,0],.1)
      k.beam('plaster',colour,[-.559+s*.11,-.194,0],[-.725+s*.194,-.407-s*.108,0],.065)
      k.beam('plaster',colour,[.245,0,0],[.588+s*.076,-.129-s*.071,0],.086)
      k.beam('plaster',colour,[.588+s*.076,-.129-s*.071,0],[.663+s*.183,-.386,0],.054)
    }
    k.beam('plaster',colour,[-.39,.07,0],[-.646,.22,0],.08)
    k.beam('plaster',colour,[-.646,.22,0],[-.933,.161,0],.062)
  },size)
}
function banner(k:Kit,x:number,y:number,z:number,w:number,h:number,tint:Ink,dir=0){
  k.frame(x,y,z,dir,()=>{
    k.box('plaster',tint,0,0,0,w,h,.066)
    for(const s of [-1,1]){
      k.box('gold',gold,s*(w/2-.167),0,0,.092,h,.086)
      k.box('plaster',bronze,0,s*(h/2-.36),0,w,.174,.086)
      k.box('plaster',gold,0,s*(h/2-.67),0,w,.056,.086)
      k.add('column','gold',bronze,0,h/2,0,.116,w+.6,.116,0,0,half*.5)
      k.ball('gold',gold,s*(w/2+.36),h/2,0,.24)
      for(let i=-2;i<3;i++)k.box('gold',gold,i*w*.145,s*(h/2-1.09),0,w*.062,w*.062,.108,0,0,Math.PI/4)
    }
    horse(k,.112,0,.046,w*.469)
  })
}

function ramparts(k:Kit) {
  const radius=-hillGate,n=920
  const stride=TAU*radius/n
  for(let i=0;i<n;i++){
    const a=TAU*i/n,x=Math.sin(a)*radius,z=-Math.cos(a)*radius
    if(z<0&&Math.abs(x)<14.1)continue
    const y=k.ground(x,z),h=5.15+k.rng()*.36
    k.frame(x,y,z,-a,()=>{
      k.box('boards',cedar,0,h*.41,0,stride+.026,h*1.18,1.11)
      k.add('post','oak',oak,0,2.62,-.37,.739,6.83,.739)
      k.add('spire','oak',oak,0,6.41,-.37,.63,1.05,.63)
      for(const y of [1.1,4.5])k.box('oak',dark,0,y,.65,stride+.231,.34,.23)
      if(i%46===0){
        k.box('boards',cedar,0,3.71,0,5.9,9.2,5.8)
        k.box('oak',dark,0,8.37,0,6.9,.57,6.91)
        for(const s of [-1,1])for(const d of [-1,1])k.add('post','oak',oak,3.11*s,9.67,3.04*d,.53,3.39,.53)
        roof(k,6.94,6.94,11.16,3.8,0xdeb364,'thatch')
      }
    })
  }
  const base=k.ground(0,hillGate)
  k.frame(0,base,hillGate,0,()=>{
    for(const side of [-1,1])k.frame(9.75*side,0,0,0,()=>{
      k.box('masonry',stone,0,.5,0,8.39,5.77,11.2)
      k.box('boards',oak,0,7.9,0,8.6,10.2,10.91)
      for(const ex of [-1,1])for(const ez of [-1,1])k.add('post','oak',dark,ex*4.06,5.83,ez*5.28,.94,14.8,.94)
      for(const y of [3.22,9.99,12.64]){
        k.box('oak',cedar,0,y,0,9.39,.58,11.83)
        k.box('gold',bronze,0,y+.32,0,9.54,.105,11.97)
      }
      for(const x of [-2,0,2])k.box('glass',0xffbd67,x,11.35,-5.49,.687,1.83,.18)
      for(const z of [-5.81,5.81])banner(k,0,6.65,z,4.87,6.32,forest,z<0?half:0)
      roof(k,9.44,12,13,6.3,0xffc256,'thatch',.94)
      k.add('post','gold',gold,0,20.11,-5,.22,4.2,.22)
      k.add('pennant','plaster',forest,1.37,21.12,-5,3.04,1.33,.36)
    })
    k.box('oak',dark,0,9.92,0,14.32,3.61,8)
    for(const d of [-1,1]){
      k.box('gold',bronze,0,8.23,d*4.25,14,.32,.31)
      k.box('gold',bronze,0,11.51,d*4.25,14,.33,.31)
      for(const side of [-1,1]){
        k.beam('oak',oak,[side*6.26,4.46,d*3.76],[side*2.83,8.73,d*3.76],.83)
        horse(k,side*2.53,9.97,d*4.11,2.08,gold,side===1)
      }
    }
    for(const d of [-1,1])k.box('thatch',0xeeb059,0,12.5,d*2.36,12.09,.54,5.88,0,d*.499)
  })
}

/** Small clusters on the western face of each barrow. Their position in
 * the survey is stable, even when trees or other detail are regenerated. */
function flowers(k:Kit){
  for(const [i,m] of barrows.entries()){
    const n=i===8?243:99
    for(let j=0;j<n;j++){
      const theta=(k.rng()-.5)*Math.PI*1.1,r=Math.sqrt(k.rng())*9.05
      const x=m.x-r*Math.cos(theta),z=m.z+r*Math.sin(theta),h=k.ground(x,z)
      k.add('jewel','leaves',0x658040,x,h+.137,z,.156,.53,.147)
      const w=.18+k.rng()*.228
      k.add('jewel','plaster',j%3?0xfffcf1:0xf6f0dc,x,h+.39,z,w,.181,w)
    }
  }
}

/** A spring beside the stair supplies the open runnel beside the road. */
function waterway(k:Kit) {
  const row=goldenRoad[0].points.slice(1).map(([x,z])=>({x:x+6.38,z}))
  const d=length(row),n=Math.ceil(d/1.93)
  const at=(i:number)=>{
    const p=samplePath(row,i*d/n)
    return {...p,y:k.ground(p.x,p.z)}
  }
  for(let i=0;i<n;i++){
    const a=at(i),b=at(i+1),y=.5*(a.y+b.y),s=distance(a,b)
    const pitch=-Math.atan2(b.y-a.y,s)
    k.frame((a.x+b.x)/2,y,(a.z+b.z)/2,Math.atan2(b.x-a.x,b.z-a.z),()=>{
      const span=Math.hypot(s,b.y-a.y)+.095
      k.box('water',0x59a3ab,0,.19,0,.73,.067,span,0,pitch)
      for(const sign of [-1,1])k.box('stone',stone,.543*sign,-.11,0,.386,.859,span+.034,0,pitch)
    })
  }
  const p=at(n)
  k.frame(p.x,p.y,p.z,0,()=>{
    k.add('column','masonry',stone,0,-.15,0,3.49,1.11,3.49)
    k.add('column','water',0x619c9f,0,.43,0,3.07,.096,3.07)
    k.add('ring','masonry',stone,0,.571,0,3.4,3.4,4.11,half/2)
    k.box('stone',stone,0,.83,1.09,1.98,2.61,.93)
    k.add('post','gold',bronze,0,1.58,.51,.295,.63,.295,half/2)
    k.add('post','water',0x85c9ce,0,.997,.135,.13,1.2,.13,.15)
  })
}

function exterior(k:Kit){
  const bottom=k.ground(0,foot),n=22
  k.box('masonry',stone,0,hallM-4.1,-4,34,8.14,62)
  for(let i=0;i<n;i++){
    const a=i/n,b=(i+1)/n
    const z=mix(foot,terrace,(a+b)*.5)
    const y=mix(bottom,hallM,b)
    k.box('stone',stone,0,y-1.48,z,15.62,2.96,(terrace-foot)/n+.022)
    k.box('plaster',0xe6cd9e,0,y-.052,z-.27,15.65,.074,.108)
    for(const s of [-1,1])k.box('masonry',0xcaba96,s*8,y-1.16,z,1.22,3.18,.74)
  }
  for(const s of [-1,1]) {
    const y=hallM
    k.box('masonry',stone,s*16.76,y+.316,-4,.53,.83,62)
    k.box('masonry',stone,s*12,y+.28,terrace,9.91,.86,.6)
    k.box('masonry',stone,s*10.53,y+.56,-33.7,3.08,1.12,1.24)
    k.box('masonry',stone,s*10.53,y+1.18,-33.23,3.08,1.54,.29)
    for(let i=-6;i<=6;i++){
      k.box('stone',stone,s*16.76,y+.524,i*4.9-4,.89,1.3,.91)
      k.add('jewel','gold',bronze,s*16.76,y+1.39,i*4.9-4,.637,.776,.639)
    }
    for(const a of [4.4,8.8,13.2]) {
      k.add('column','stone',stone,s*a,y+.64,-28.5,1.46,1.34,1.46)
      k.add('post','oak',cedar,s*a,y+5.7,-28.5,.94,10.77,.94)
      for(const h of [1.35,1.78,8.16,8.58])k.add('column','gold',gold,s*a,y+h,-28.5,1.21,.15,1.21)
      for(const end of [-1,1])k.beam('oak',oak,[s*a,y+7.84,-28.5],[s*a+end*1.91,y+10.27,-28.5],.37)
    }
  }
}

function mosaic(k:Kit){
  k.box('cobble',stone,0,-.065,-4,33.9,.128,61.93)
  k.box('plaster',dark,0,-.012,0,27.8,.034,48.63)
  const tiles=[0xb59e87,0xac9981,0xcbac8d,0xbfa88e,0xac8e71,0xa3876e]
  for(let i=-7;i<7;i++)for(let j=-12;j<12;j++){
    k.box('basalt',tiles[Math.floor(k.rng()*tiles.length)],1.97*(i+.5),-.04,2*(j+.5),1.952,.109,1.982)
  }
  for(const side of [-1,1]){
    for(const [x,w,c] of [[4.28,1.14,slate],[4.96,.094,bronze],[5.13,.12,forest],[3.42,.14,forest],[3.64,.078,bronze]])
      k.box('plaster',c,side*x,.022,0,w,.014,47.35)
    for(let j=-22;j<=22;j++) {
      const z=1.036*j
      k.box('gold',gold,4.28*side,.034,z,.593,.012,.593,TAU/8)
      k.box('plaster',j%3?garnet:loden,4.28*side,.042,z,.419,.013,.419,TAU/8)
      for(const a of [-1,1])k.box('plaster',flax,side*4.28+a*.41,.033,z+.52,.19,.012,.19,TAU/8)
    }
    for(const z of [-14,11]){
      k.frame(0,.039,z,0,()=>{
        for(let j=0;j<4;j++){
          const a=j*TAU/8+(side===1?0:Math.PI)
          k.frame(0,0,0,a,()=>{
            k.box('plaster',forest,0,0,2.15,1.81,.014,.38)
            k.box('gold',gold,0,.01,2.16,1.75,.009,.031)
            k.box('plaster',garnet,0,0,1.29,.594,.012,.594,TAU/8)
            k.box('gold',bronze,0,.009,1.26,.328,.008,.328,TAU/8)
            for(const s of [-1,1])k.beam('plaster',slate,[0,0,.34],[.687*s,0,1.83],.048)
          })
        }
      })
    }
  }
}

function firePit(k:Kit){
  k.box('iron',0x271912,0,.14,0,2.77,.24,11.39)
  for(const s of [-1,1]){
    for(let i=-5;i<=5;i++)k.box('stone',slate,s*1.29,.294,i,.372,.58,.978)
    for(let j=-2;j<=2;j++)k.box('stone',slate,j*.53,.294,s*5.61,.5,.58,.423)
    for(const z of [-4,0,4]){
      k.add('post','iron',dark,s*.99,.67,z,.116,1.4,.116)
      k.add('jewel','gold',bronze,s*.99,1.41,z,.267,.32,.267)
    }
  }
  for(let j=0;j<37;j++){
    const z=j*.282-5.04
    k.add('post','bark',0x603921,k.rng()*.285-.125,.47+k.rng()*.25,z,.347,1.14+k.rng()*.48,.37,0,k.rng()*.88-.44,half*.5)
    for(let i=-2;i<=2;i++)k.add('jewel','flame',k.rng()>.47?0xf5631d:0xffab42,i*.32,.571,z,.29,.433+k.rng()*.296,.363)
  }
}
function throne(k:Kit){
  for(let i=0;i<3;i++)k.box('masonry',stone,0,.117+i*.24,19.9+i*.295,12.1,.23,8.54-i*.59)
  k.frame(0,.74,20.91,half,()=>{
    k.box('plaster',garnet,0,.034,.94,3.28,.044,4.79)
    k.box('oak',dark,0,1.59,-.676,2.12,3.14,.24)
    k.box('plaster',forest,0,1.74,-.53,1.78,2.64,.072)
    k.box('gold',gold,0,.684,0,2.14,.172,1.73)
    k.box('plaster',garnet,0,.864,0,1.77,.232,1.49)
    horse(k,.07,2.24,-.467,.89,gold)
    for(const side of [-1,1]){
      k.box('gold',gold,side*.953,1.21,0,.195,.176,1.76)
      k.add('post','oak',dark,side*.935,.597,.712,.168,1.27,.168)
      k.add('post','gold',gold,side*.947,1.68,-.65,.259,3.47,.259)
      k.beam('gold',gold,[side*1.09,3.13,-.63],[0,3.78,-.63],.135)
      k.add('jewel','gold',gold,side*.937,3.54,-.65,.327,.57,.37)
      k.ball('gold',gold,side*.945,1.23,.76,.27)
    }
    k.add('jewel','gold',gold,0,3.81,-.63,.51,.87,.51)
  })
}
function post(k:Kit,x:number,z:number){
  k.frame(x,0,z,0,()=>{
    k.add('post','stone',stone,0,.459,0,1.58,.96,1.58)
    k.add('column','plaster',loden,0,8.4,0,.934,15.13,.934)
    for(let j=0;j<8;j++){
      const a=TAU*j/8
      k.frame(0,0,0,a,()=>{
        k.box('oak',cedar,0,8.2,.46,.213,14.53,.063)
        for(let i=0;i<3;i++){
          const y=i*2.63+2.32
          k.beam('gold',gold,[0,y,.498],[.32,y+.84,.36],.064)
          k.beam('gold',bronze,[0,y,.498],[-.32,y+.84,.36],.064)
          k.add('jewel','gold',gold,0,y,.529,.213,.37,.135)
        }
      })
    }
    for(const y of [1.08,1.45,4.27,7.04,9.48,12.49,13.56]){
      k.add('column','plaster',garnet,0,y,0,1.159,.28,1.159)
      for(const s of [-1,1])k.add('column','gold',gold,0,y+s*.145,0,1.21,.068,1.21)
    }
    k.add('post','oak',oak,0,14.44,0,1.73,1.38,1.73,half)
  })
}

function timberHall(k:Kit){
  k.box('boards',oak,0,5.46,24,28.61,11,.56)
  for(const s of [-1,1]){
    const x=13.94*s
    k.box('boards',oak,x,4.17,0,.493,8.46,48.34)
    k.box('oak',dark,x,10.58,0,.733,.88,48.44)
    k.box('oak',dark,x,8.49,0,.58,.41,48.26)
    for(let i=0;i<9;i++){
      const z=(i-4)*5.34
      k.box('oak',cedar,x,5.4,z-2.646,.81,11.2,.5)
      if(s>0){
        k.box('glass',0xffdd94,x,9.5,z,.16,1.6,4.97)
        for(let j=-2;j<=2;j++)k.box('oak',dark,x,9.48,z+j*.91,.52,1.53,.098)
      }else k.box('boards',oak,x,9.5,z,.42,1.79,5.43)
      banner(k,x-s*.39,4.94,z,3.95,6.29,i%3===0?garnet:forest,-s*half/2)
    }
    k.box('boards',oak,s*8.57,5.55,hallDoor,11.17,11.24,.54)
    k.box('boards',oak,s*1.5,9.57,hallDoor,3.14,4.11,.54)
    for(const a of [3.11,8.39,13.79])k.box('oak',cedar,s*a,5.47,hallDoor,.631,11.1,.891)
    k.box('gold',bronze,s*3.13,3.83,hallDoor,.72,7.66,.962)
    k.frame(s*3.14,0,hallDoor-.22,-s*.122,()=>{
      k.box('boards',cedar,0,3.78,-1.5,.32,7.43,3)
      for(const h of [.49,1.8,5.73,6.97]){
        k.box('iron',dark,0,h,-1.51,.43,.17,3.05)
        for(let i=0;i<5;i++)k.add('column','gold',gold,0,h,-i*.56-.352,.102,.49,.102,0,0,TAU/4)
      }
      k.add('ring','gold',gold,-s*.221,2.09,-2.527,.61,.61,1.36,0,TAU/4)
    })
    banner(k,s*5.77,5.72,hallDoor-.48,3.76,8.09,forest,half)
    banner(k,s*3.72,7.68,23.48,4.17,11.3,forest,half)
    for(const z of [-5.89,5.89])table(k,10.06*s,z,10.52,true)
    for(let i=-4;i<=4;i++)post(k,6.78*s,5*i)
    k.box('oak',dark,s*6.78,13.74,-1,.78,.83,54.11)
  }
  for(let i=-4;i<=4;i++){
    const z=i*5
    k.box('oak',oak,0,13.59,z,16,.677,.782)
    for(const s of [-1,1]){
      k.beam('oak',cedar,[6.78*s,10.56,z],[2.39*s,13.61,z],.43)
      k.beam('gold',bronze,[6.78*s,10.07,z],[2.37*s,13.14,z],.101)
      k.beam('oak',oak,[14*s,10.27,z],[0,20.57,z],.55)
    }
  }
  for(const z of [-13.25,12.45])chandelier(k,0,7.46,z,6.21,1.75)
  k.box('oak',dark,0,7.59,hallDoor,7.25,.63,1.45)
  k.box('gold',gold,0,7.98,hallDoor,7.86,.18,1.54)
  k.box('oak',cedar,0,10.15,-28.5,29.61,1.27,1.17)
  for(const y of [9.61,10.76])k.box('gold',gold,0,y,-28.53,29.64,.14,1.23)
  mosaic(k)
  throne(k)
  firePit(k)
}

function gables(k:Kit){
  for(const z of [-28.5,24]){
    const front=z<0?-1:1
    k.add('gable','boards',oak,0,15.55,z,29.53,11.12,.64)
    k.box('oak',cedar,0,14.96,z,1.33,10.47,.94)
    for(const s of [-1,1]){
      for(let j=1;j<6;j++){
        const h=9.73-j*1.63
        k.box('oak',dark,s*j*2.31,10.67+h/2,z,.34,h,.86)
      }
      k.beam('oak',dark,[s*16.36,9.47,z+front*1.86],[s*-4.44,24.43,z+front*1.86],.877)
      k.beam('gold',gold,[s*16.36,9.47,z+front*2.32],[s*-4.44,24.43,z+front*2.32],.274)
      k.add('jewel','gold',gold,s*4.13,24.45,z+front*1.88,1.083,2.31,1.4,0,0,-s*.84)
      k.beam('oak',oak,[s*14.02,10.11,z],[s*10.39,13.22,z],.48)
      horse(k,s*4.42,13.17,z+front*.59,3.85,gold,s>0)
    }
    k.add('ring','gold',gold,0,16.14,z+front*.69,4.86,4.86,2.34)
    for(let i=0;i<12;i++){
      const a=TAU*i/12
      k.beam('gold',gold,[0,16.14,z+front*.69],[2.23*Math.sin(a),16.14+2.23*Math.cos(a),z+front*.69],.12)
    }
    k.ball('gold',gold,0,16.14,z+front*.678,1.52,1.52,.72)
  }
  // Leave the ridge open above the hearth, under a smaller louvred roof.
  for(const s of [-1,1]){
    const a=-s*Math.atan2(11.28,15.78)
    for(const [z,depth,cut] of [[-18.31,24.57,0],[16.16,20.38,0],[0,12.12,2.31]]){
      const w=15.78-cut
      const len=Math.hypot(w,w*11.28/15.78)
      k.box('thatch',0xffce5a,s*(cut+w/2),21.21-(cut+w/2)*11.28/15.78,z,len,.54,depth,0,0,a)
      k.box('boards',oak,s*(cut+w/2),20.82-(cut+w/2)*11.28/15.78,z,len,.22,depth,0,0,a)
      if(!cut)k.box('gold',gold,0,21.54,z,1.2,.71,depth)
    }
    k.box('oak',cedar,s*15.7,9.87,-2.13,.47,.68,56.82)
    for(let i=0;i<16;i++){
      const z=-30.11+3.72*i
      k.beam('gold',bronze,[s*15.79,10.31,z],[s*2.34,19.91,z],.172)
    }
    for(const z of [-5.5,-1.71,1.71,5.5])k.add('post','oak',dark,s*2.02,20.62,z,.31,3.14,.31)
    k.box('thatch',0xffc94b,s*1.42,22.31,0,3.54,.41,13.74,0,0,-s*.565)
    for(const y of [20.51,20.93,21.35])k.box('gold',bronze,s*2.19,y,0,.19,.11,12.38)
  }
}

export function edoras(k:Kit){
  ramparts(k)
  waterway(k)
  exterior(k)
  flowers(k)
  k.frame(0,hallM,0,0,()=>timberHall(k))
  const attic=new Kit(k.ground,2569)
  attic.group.name='golden-roof'
  attic.frame(0,hallM,0,0,()=>gables(attic))
  k.attach(attic.flush())
}
