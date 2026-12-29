import { bayZ, chamberZ, hallDeck, tombX } from '../world/khazad'
import { TAU } from '../world/math'
import { Kit } from './kit'

const basalt=0x697887, black=0x313845, shale=0x969e9e, bronze=0xc4974d, copper=0xb2783d
const amber=0xf9b557, sun=0xd7edff, turn=TAU/4
const palette=[0x666e78,0x7a8288,0x646c76,0x737985,0x6b7984,0x686d74]

/** Polished flags, thin metal borders and a recurring compass of eight rays.
 * The floor inlay stays below the walking deck, including at the doors. */
function flags(k:Kit,x:number,z:number,w:number,d:number,s:number){
  k.box('iron',black,x,-.54,z,w,1.783,d)
  const nx=Math.round(w/s),nz=Math.round(d/s),a=w/nx,b=d/nz
  for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){
    k.box('basalt',palette[Math.floor(k.rng()*palette.length)],x-w/2+(i+.5)*a,.302,z-d/2+(j+.5)*b,a-.026,.12,b-.026)
  }
}
function rosette(k:Kit,x:number,z:number,s:number){
  k.frame(x,.371,z,0,()=>{
    for(let j=0;j<8;j++){
      const a=j*TAU/8,r=j%2?1.78:2.31
      k.frame(0,0,0,a,()=>{
        for(const sign of [-1,1]){
          k.beam('gold',bronze,[sign*.5,0,1],[0,0,r+.78],.031)
          k.beam('plaster',shale,[sign*.53,0,1],[0,0,.49],.026)
        }
        k.box('gold',bronze,0,0,3.17,2.65,.016,.064)
        k.box('iron',black,0,0,3.38,2.84,.017,.21)
      })
    }
    k.box('gold',bronze,0,0,0,.66,.013,.66,Math.PI/4)
  },s)
}

function facet(k:Kit,ceiling:Kit,x:number,z:number) {
  k.frame(x,0,z,0,()=>{
    for(const [y,d,tone] of [[.74,9.77,black],[1.26,9.22,basalt],[1.99,8.62,shale],
      [3,8,basalt],[4.01,8.51,black],[4.47,8.76,bronze],[5,7.96,basalt],[5.7,7.47,shale]]) {
      k.box(tone===bronze?'gold':'iron',tone,0,y,0,d,tone===bronze?.23:1.09,d)
    }
    k.add('post','rock',0x9aa9be,0,26.3,0,8,42,8,0,TAU/16)
    for(let j=0;j<8;j++){
      const a=j*TAU/8
      k.frame(0,0,0,a,()=>{
        k.box('iron',0x8b959e,0,26,3.46,1.9,39.6,.69,0,-.014)
        for(const side of [-1,1]){
          k.box('iron',black,side*.8,26,3.83,.18,39.6,.12,0,-.014)
          k.box('gold',copper,side*.48,26,3.83,.052,39.6,.11,0,-.014)
          k.beam('gold',bronze,[side*.91,9.1,4.1],[0,11.36,4],.158)
          k.beam('gold',bronze,[side*.91,9.1,4.1],[0,6.84,4.12],.158)
        }
        k.add('jewel','gold',bronze,0,9.1,4,.8,2.31,.66)
      })
    }
    for(const [y,d,h] of [[13,8.6,1.56],[40.5,8.17,1.42],[43.8,9.08,2.7],[46.2,10.25,2.19]]){
      k.add('post','iron',black,0,y,0,d,h,d,Math.PI,TAU/16)
      for(const sign of [-1,1])k.add('post','gold',bronze,0,y+sign*h*.42,0,d*(1-sign*.065),.23,d*(1-sign*.065),Math.PI,TAU/16)
    }
    for(let i=0;i<5;i++)ceiling.box('rock',i%2?shale:basalt,x,48.3+3*i,z,10.2+3.1*i,3.14,10.2+3.1*i)
  })
}

function lamp(k:Kit,x:number,y:number,z:number,size=1){
  k.frame(x,y,z,0,()=>{
    k.add('jewel','glass',amber,0,0,0,1.02,2.83,1.02)
    for(const s of [-1,1]){
      k.add('post','gold',bronze,0,s*1.03,0,1.15,.33,1.15,s>0?0:Math.PI)
      k.add('spire','iron',black,0,s*1.56,0,1.12,.86,1.12,s>0?0:Math.PI)
      for(const d of [-1,1])k.beam('gold',copper,[0,s*1.56,0],[d*.87,0,0],.124)
    }
  },size)
}

function brazier(k:Kit,x:number,z:number) {
  k.frame(x,0,z,0,()=>{
    k.add('post','iron',black,0,.7,0,2.63,.76,2.63)
    k.add('post','gold',bronze,0,1.24,0,2,.4,2)
    k.add('post','iron',basalt,0,2.09,0,1.4,1.54,1.4)
    k.add('post','gold',bronze,0,2.86,0,1.7,.32,1.7,Math.PI)
    k.add('post','iron',black,0,3.41,0,3.3,1.16,3.3,Math.PI)
    k.add('trim','gold',copper,0,3.92,0,3.45,.26,3.45)
    k.add('column','flame',0xff8127,0,4.09,0,2.98,.125,2.98)
    for(let j=0;j<8;j++){
      const a=j*TAU/8
      k.frame(0,0,0,a,()=>{
        k.beam('gold',bronze,[0,2.84,.73],[0,4.62,1.88],.157)
        k.add('jewel','iron',black,0,4.69,1.92,.273,.6,.268)
      })
    }
  })
}

/** The bay roof rests on corbelled diagonal braces, leaving each of the
 * three long aisles open all the way to the north wall. */
function crossbeam(k:Kit,x:number,z:number,angle:number,span:number){
  k.frame(x,0,z,angle,()=>{
    k.box('rock',shale,0,58,0,span,9,4.77)
    k.box('iron',black,0,53.5,0,span,1.72,5.21)
    k.box('gold',bronze,0,53.6,0,span,.38,5.44)
    for(const sign of [-1,1]){
      const a=(span*.5-2)*sign,b=sign*2.01
      k.beam('rock',basalt,[a,38,0],[b,55,0],4.6)
      k.beam('iron',black,[a,35,0],[b,52,0],2.74)
      k.beam('gold',bronze,[a,33.3,0],[b,50.3,0],.62)
    }
    k.box('gold',bronze,0,50,0,4.6,4.6,4.62,0,0,Math.PI/4)
    k.box('iron',black,0,50,0,3.8,3.8,4.91,0,0,Math.PI/4)
  })
}

/** Trapezoidal lintel over a clear opening. Aligned along the room's X axis. */
function doorway(k:Kit,width:number,h:number,d:number){
  for(const s of [-1,1]){
    const x=(width/2+.54)*s
    k.box('rock',shale,x,h*.5,0,1.1,h,d)
    k.box('gold',bronze,x,h*.52,0,.38,h*1.04,d+.18)
    k.beam('iron',black,[x,h*.58,0],[0,h+.21,0],1.18)
    k.box('iron',basalt,x,h*.74,0,1.48,1.8,d+.49)
    k.box('gold',bronze,x,h*.69,0,1.59,.22,d+.53)
  }
  k.box('rock',basalt,0,h+.52,0,width+3.08,1.32,d+.07)
  k.box('gold',bronze,0,h+1.14,0,width+3.4,.23,d+.17)
  k.box('iron',black,0,h,0,2.34,2.34,d+.34,0,0,Math.PI/4)
  k.box('gold',bronze,0,h,0,1.55,1.55,d+.39,0,0,Math.PI/4)
}

function northDoor(k:Kit,ceiling:Kit){
  for(const sign of [-1,1]){
    k.box('rock',shale,sign*34,32,-169,58,66,8)
    k.box('iron',black,sign*24,15,-164.9,15,30,1.8)
    for(const a of [-1,1])k.box('gold',bronze,sign*24+a*5.8,16,-163.8,.43,32,.48)
    k.add('post','rock',shale,sign*8.13,11,-163.42,5.7,22,5.7)
    lamp(k,sign*7.3,7.8,-160.65,1.48)
    const end=sign>0?199.46:205
    k.box('rock',shale,sign*5.42,5,-(167+end)/2,1.53,12,end-167)
  }
  ceiling.box('rock',shale,0,39.5,-169,10.3,53,8)
  k.frame(0,.31,-165.27,0,()=>doorway(k,8.74,12.41,4.54))
  for(let i=0;i<4;i++){
    k.box('iron',i%2?black:basalt,0,15.42+i*2,-164.44,23-3.17*i,2.15,5-i*.41)
    k.box('gold',bronze,0,16.3+i*2,-164.41,23.58-3.17*i,.26,5.4-i*.41)
  }
  for(let j=0;j<7;j++){
    const x=(j-3)*2.2
    k.box('glass',0xffd68a,x,29.7,-164.86,.46,10-2.14*Math.abs(j-3),.67)
  }

  flags(k,0,-187.01,10,44,2.5)
  ceiling.box('rock',basalt,0,13.92,-187.5,12,6,45)
  k.box('rock',shale,6,6,-209.19,24,14,1.8)
  k.box('rock',shale,-5.48,6,-206.37,1.55,14,6.96)
  for(let j=0;j<4;j++){
    const z=-174-j*8.1
    k.frame(0,.31,z,0,()=>doorway(k,8.65,10.02,1.46))
    for(const side of [-1,1])lamp(k,side*4.07,4.15,z,.69)
  }
  flags(k,11.5,chamberZ,13,8.5,2.14)
  k.box('rock',shale,12,6,chamberZ+5,13.66,14,1.62)
  ceiling.box('rock',basalt,12,12.6,chamberZ,14,6.5,10)
  for(const x of [7.42,16.64]){
    k.frame(x,.32,chamberZ,turn,()=>doorway(k,6.51,8.41,1.04))
    for(const dz of [-3.45,3.45])lamp(k,x-1,3.87,chamberZ+dz,.67)
  }
  lamp(k,-.08,6.33,-207.64,.94)
}

function chest(k:Kit,x:number,z:number,yaw:number,open:boolean) {
  k.frame(x,hallDeck,z,yaw,()=>{
    k.box('oak',0x966236,0,.48,0,1.62,.96,1.04)
    for(const d of [-.58,.58])k.box('iron',black,d,.51,0,.19,1.07,1.12)
    for(const y of [.11,.9])k.box('gold',copper,0,y,0,1.69,.058,1.15)
    k.box('gold',bronze,0,.87,.56,.22,.34,.055)
    const tilt=open?-1.86:0,z0=-.54+.54*Math.cos(tilt),y0=1.06-.54*Math.sin(tilt)
    k.box('oak',0xb57951,0,y0,z0,1.68,.19,1.1,0,tilt)
    for(const d of [-.58,.58])k.box('iron',black,d,y0,z0,.21,.23,1.14,0,tilt)
    if(open)for(let j=0;j<8;j++){
      k.add('column','plaster',0xeacb8e,(j-4)*.153,1.067+k.rng()*.235,.136,.126,.72,.126,1.39+k.rng()*.32,k.rng()*.51)
    }
  })
}

function archive(k:Kit,ceiling:Kit) {
  flags(k,38.5,chamberZ,41,33,2.48)
  k.frame(38,0,chamberZ,0,()=>{
    k.box('rock',shale,19.76,10,0,2.3,24,34)
    k.box('rock',shale,-19.95,15.8,0,1.9,13,34)
    ceiling.box('rock',basalt,38,22,chamberZ,43,3,35)
    k.frame(-19.46,.29,0,turn,()=>doorway(k,6.47,8.77,2.51))
    k.frame(17.94,.31,0,-turn,()=>{
      doorway(k,6.33,9.8,1.64)
      for(let j=0;j<9;j++) k.box('oak',0x493132,(j-4)*.71,4.79,.38,.69,9.82,.38)
      for(const y of [1,3.41,6.71,8.7])k.box('iron',black,0,y,.54,6.95,.42,.27)
      k.beam('oak',0xe2b276,[-3.13,2,.98],[3.04,3.62,.84],.44)
      for(let i=0;i<5;i++)k.box('rock',shale,0,.21+.24*i,2.74-.52*i,9.31-i*.27,.34,1.24)
    })
    // The high aperture is on the east side of the record chamber.
    k.box('iron',black,18.4,17,0,.6,4.37,7.2)
    for(const j of [-1,0,1])k.box('glass',sun,18.04,17,j*1.76,.21,j===0?3.76:2.79,1.37)
    for(const y of [14.78,19.23])k.box('gold',bronze,18.19,y,0,.89,.28,7.91)
    for(const s of [-1,1]){
      k.box('rock',shale,-19.95,5,s*10.12,1.9,12,13.15)
      k.box('rock',shale,0,10,s*16.94,42,23,2.64)
      for(const [y,h,d,tint] of [[.93,1.13,1.32,black],[9,.84,1.17,basalt],[9.53,.14,1.34,bronze],[15,1.88,2.1,black]]){
        k.box('iron',tint,0,y,s*15.17,39,h,d)
      }
      for(const px of [24,33,47,53]){
        const x=px-38
        k.add('post','rock',shale,x,9.9,s*11.04,2.29,20,2.29)
        for(const y of [1.21,4,13.2,15.94]){
          k.box('iron',black,x,y,s*11.04,2.73,1.03,2.73)
          k.box('gold',bronze,x,y-.4,s*11.04,2.84,.19,2.84)
        }
        k.beam('rock',basalt,[x,13.5,s*11.04],[x,20.2,s*4],1.85)
        ceiling.box('rock',shale,x+38,20.03,chamberZ,2.64,1.43,31)
      }
      for(let j=0;j<8;j++){
        const x=j*4.04-14.08
        k.box('oak',0x453336,x,4,s*14.75,3.93,7.8,.34)
        for(const e of [-1,1])k.box('oak',0x784e37,x+e*1.87,4.35,s*14.26,.2,8.52,.97)
        for(let i=0;i<6;i++){
          const y=i*1.04+1.64
          k.box('oak',0x986a42,x,y,s*14.26,3.74,.14,1.1)
          if(k.rng()>.43)for(let a=0;a<10;a++){
            const h=.31+k.rng()*.56
            if(k.rng()>.34)k.box('plaster',[0x755645,0xb59361,0x50403c,0x69413a][a%4],x+(a-4.5)*.34,y+.494*h+.08,s*14.14,.296,h,.76,0,0,(k.rng()-.5)*.28)
          }
        }
        if(j%2===1)lamp(k,x,10.81,s*14.04,.76)
      }
      for(const px of [27.8,45.5,49.8]){
        chest(k,px-38,s*9.7,(s>0?Math.PI:0)+k.rng()-.5,k.rng()<.71)
        for(let i=0;i<14;i++){
          k.box('plaster',k.rng()<.4?0xbd9b6a:0xf4dba2,px-38+(k.rng()-.5)*3,.38+k.rng()*.017,s*(8.51+k.rng()*3.7),.294,.012,.472,k.rng()*TAU)
        }
      }
    }
    lamp(k,-17.4,4.2,4.72,.92)
    lamp(k,-17.4,4.2,-4.72,.92)
  })
  rosette(k,tombX,chamberZ,1.49)
  k.frame(tombX,hallDeck,chamberZ,0,()=>{
    for(const [y,w,h,c] of [[.14,6,.29,black],[.37,5.47,.18,shale],[.69,4.97,.58,basalt],[1.12,4.62,.44,black],[1.41,5.11,.27,shale]]){
      k.box('iron',c,0,y,0,w,h,w*.609)
    }
    k.box('plaster',0xf3eee1,0,1.79,0,5.25,.56,3.17)
    k.box('plaster',0xfffcf2,0,2.07,0,4.99,.17,2.93)
    for(const s of [-1,1]){
      for(const z of [-.93,0,.93]){
        const x=s*2.629
        k.box('gold',bronze,x,1.841,z,.019,.212,.212,0,0,0)
        for(const d of [-1,1])k.beam('iron',basalt,[x,1.66,z+d*.21],[x,2,z-d*.21],.025)
      }
      k.box('gold',copper,0,2.157,s*1.24,4.66,.01,.037)
      k.box('gold',copper,s*2.3,2.157,0,.037,.01,2.49)
      for(let j=-4;j<=4;j++){
        const x=j*.47
        k.box('iron',shale,x,1.823,s*1.588,.04,.32,.012)
        k.beam('iron',shale,[x,1.97,s*1.588],[x+.174,1.81,s*1.588],.031)
        if(j%2)k.beam('iron',shale,[x,1.71,s*1.588],[x+.174,1.81,s*1.588],.031)
      }
    }
    for(let i=0;i<7;i++)k.box('gold',bronze,(i-3)*.47,2.163,0,.285,.016,.285,Math.PI/4)
  })
}

export function greatHall(k:Kit) {
  // Isolate the ceiling for a map cutaway. Both parts are present in a
  // portable export, while the walking camera always sees the intact vault.
  const ceiling=new Kit(k.ground,7738)
  ceiling.group.name='moria-vault'
  flags(k,0,7.5,116,345,5)
  ceiling.box('rock',basalt,0,73,6,151,22,359)
  for(let j=0;j<12;j++){
    const z=bayZ(j)
    crossbeam(ceiling,0,z,0,34)
    if(j%2===0) {
      ceiling.add('post','iron',black,0,42,z,.25,16,.25)
      lamp(ceiling,0,31.2,z,1.71)
    }
    if(j!==11)rosette(k,0,z+15,1.69)
    for(const s of [-1,1]){
      crossbeam(ceiling,30.5*s,z,0,27)
      if(j%2===0)brazier(k,s*10.5,z)
      for(const dx of [17,44]){
        facet(k,ceiling,s*dx,z)
        if(j<11)crossbeam(ceiling,s*dx,z+15,turn,30)
      }
      if(j>=11)continue
      k.frame(s*57.64,0,z+15,-s*turn,()=>{
        for(const y of [2,24,46,52]){
          k.box('iron',black,0,y,0,30,1.33,2.27)
          k.box('gold',copper,0,y+.63,0,30,.21,2.51)
        }
        for(const d of [-1,1]){
          k.box('rock',shale,13*d,25,0,3,50,3.1)
          k.beam('rock',basalt,[13*d,34,0],[0,49,0],2.78)
        }
        if(s===1){
          for(const d of [-4.21,0,4.21]){
            k.box('glass',sun,d,35,.66,2.16,d===0?14.7:9.6,.94)
            k.box('gold',bronze,d,34,1.37,3.31,.4,.32)
          }
        }else{
          k.box('iron',black,0,14,.73,14.6,20.1,.65)
          lamp(k,0,18.2,1.62,1.41)
        }
      })
    }
  }
  for(const s of [-1,1]){
    k.box('rock',basalt,s*64,31,7,12,68,346)
    for(const [x,w,t] of [[6.14,.48,black],[6.47,.14,bronze],[6.71,.15,shale],[7.12,.32,black]])
      k.box('iron',t,s*x,.372,7.5,w,.02,345)
    for(let j=0;j<86;j++)k.box('gold',bronze,s*6.45,.381,4*j-163,.47,.016,.47,TAU/8)
  }
  northDoor(k,ceiling)
  archive(k,ceiling)
  k.attach(ceiling.flush())
}
