import { random } from '../world/math'
import type { Kit } from './kit'

const oak=0x804b28,dark=0x512e19,iron=0x3a3835

/** Farm and village joinery. The facade is the XY plane, opening towards +Z. */
export function shutters(k:Kit,x:number,y:number,z:number,seed:number,box=true){
  const rng=random(seed)
  k.frame(x,y,z,0,()=>{
    k.box('oak',dark,0,0,.057,1.28,1.54,.25)
    k.box('glass',rng()<.31?0xe8bb68:0x434e48,0,0,.17,1.08,1.33,.057)
    for(const t of [-1,1]){
      k.box('boards',0x335846,t*.973,0,.118,.567,1.48,.123)
      k.box('oak',oak,t*.973,.5,.177,.567,.087,.071)
      k.box('oak',oak,t*.973,-.49,.177,.567,.087,.071)
      k.box('iron',iron,t*.65,-.45,.232,.21,.071,.07)
      k.box('oak',0xab8562,0,t*.232,.222,1.08,.052,.054)
    }
    k.box('oak',0xd1a06e,0,0,.217,.069,1.37,.07)
    k.box('stone',0xd3b38d,0,-.786,.091,1.59,.116,.572)
    if(!box)return
    k.box('boards',oak,0,-.656,.44,1.62,.309,.39)
    for(let i=0;i<27;i++){
      const x=rng()*1.54-.77,y=rng()*.237-.52,z=.486+rng()*.211
      k.add('jewel','leaves',i%2?0x5f8c34:0x395c28,x,y,z,.234,.346,.22,.73,rng(),rng())
      if(i%2)k.add('jewel','leaves',i%3?0xd84930:0xffbc72,x,y+.143,z+.084,.132,.107,.123)
    }
  })
}

export function barrel(k:Kit,x:number,z:number,h:number){
  k.add('post','boards',oak,x,.48*h,z,.84*h,h,.84*h)
  for(const t of [.1,.89])k.add('column','iron',iron,x,h*t,z,(.865-.10*t)*h,.08*h,(.865-.10*t)*h)
  k.add('post','oak',0xba865c,x,h*.987,z,h*.66,h*.04,h*.66)
}
export function logPile(k:Kit,x:number,z:number){
  for(let j=0;j<4;j++)for(let i=0;i<7-j;i++){
    const u=x+(i-3+j*.5)*.217,y=.106+j*.183
    const v=z+.047*Math.sin(j*4+i*12)
    k.add('post','bark',0x73462e,u,y,v,.231,1.18,.228,Math.PI/2)
    k.add('post','oak',0xe4b585,u,y,v+.592,.183,.027,.182,Math.PI/2)
  }
}
export function handcart(k:Kit,x:number,z:number,yaw:number){
  k.frame(x,0,z,yaw,()=>{
    k.box('boards',0xbc8151,0,.67,0,1.45,.17,2.08)
    k.add('post','iron',iron,0,.56,0,.135,2.12,.135,0,0,Math.PI/2)
    for(const side of [-1,1]){
      const u=side*.962
      k.add('ring','oak',dark,u,.56,0,1.15,1.15,1.58,0,Math.PI/2)
      k.add('post','oak',0xaf7341,u,.56,0,.257,.349,.257,0,0,Math.PI/2)
      for(let n=0;n<6;n++){
        const a=n*Math.PI/6
        k.box('oak',oak,u,.56,0,.072,1.05,.067,0,a)
      }
      k.beam('oak',oak,[side*.52,.55,-.89],[side*.54,.91,2.72],.101)
      for(let j=0;j<3;j++){
        k.box('boards',0xbd824f,side*.688,.84+j*.17,0,.111,.149,2.09)
        k.box('boards',0xb88361,0,.84+j*.17,side*.97,1.37,.149,.096)
      }
      for(const v of [-.84,.84])k.box('oak',dark,side*.757,.96,v,.094,.72,.087)
    }
    for(const v of [-.43,.41]){
      k.add('bush','thatch',0xe4c287,.047,.98,v,1.17,.86,.78,.09,.06)
      k.add('trim','thatch',0xc3915a,.016,1.39,v,.147,.215,.151,.12)
    }
  })
}
