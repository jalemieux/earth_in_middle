import { random, TAU } from '../world/math'
import type { FeatureKind } from '../world/details'
import type { Kit } from './kit'
import { barrel, handcart, logPile } from './rustic'

const wood=0x865130,oak=0x653817,brass=0xb87b3c,iron=0x403735
export function localFeature(k:Kit,kind:FeatureKind,style:string,seed:number) {
  const rng=random(seed)
  const gilded=['gondor','elven','mallorn'].includes(style)
  const dark=['isengard','dark'].includes(style)
  const pillar=gilded?0xefe2c1:dark?0x494044:wood
  const material=gilded||dark?'masonry':'oak'
  const colours:Record<string,number>={shire:0x337958,elven:0x44778b,wood:0x757938,gondor:0x2b4c60,rohan:0x427449,lake:0x45717d,stone:0x633b36,dark:0x621d17,harad:0xbd6835}
  const canvas=colours[style]??0x9c4733
  const trim=gilded?0xe9bf64:0xc59b65
  const lantern=(x:number,y:number,z:number)=>{
    k.add('post','iron',iron,x,y+.39,z,.063,.49,.063)
    k.add('cone','iron',iron,x,y+.225,z,.484,.229,.48)
    k.add('column','glass',0xffc76b,x,y,z,.34,.37,.34)
    for(const sign of [-1,1])k.add('post','iron',iron,x+.158*sign,y,z,.052,.41,.052)
    k.add('trim','gold',brass,x,y-.18,z,.413,.122,.413)
  }
  const shelter=(width:number,depth:number,h:number)=>{
    for(const u of [-1,1]){
      const x=u*width*.5,z=u*depth*.5
      k.box(material,pillar,x,h,-.033,.19,.232,depth+.56)
      k.box(material,pillar,0,h+.056,z,width+.54,.23,.19)
      for(const sign of [-1,1]){
        const v=sign*depth*.5
        k.box(material,pillar,x,h*.5-.12,v,.205,h+.53,.213)
        k.add('trim','stone',0xc6ad8a,x,.037,v,.51,.696,.51)
        k.box('gold',trim,x,h-.227,v,.257,.116,.263)
        k.beam('oak',oak,[x,h-.74,v],[x-u*.71,h,v],.117)
      }
    }
  }
  switch(kind){
    case 'arbour':{
      shelter(4.18,2.59,2.87)
      for(let i=-4;i<=4;i++)k.box('oak',trim,i*.564,3.091,0,.123,.161,3.27)
      for(const u of [-1,1]){
        const x=u*2.08
        for(let i=-3;i<=3;i++)k.box('oak',wood,x,1.37,i*.304,.042,2.51,.059)
        for(let j=1;j<=6;j++)k.box('oak',wood,x, .35*j,0,.076,.063,2.44)
        k.box('stone',0xdbb589,x,.176,0,.674,.643,2.19)
        for(const v of [-1,1])k.box('oak',oak,u*.98,.22,-.78+v*.193,.139,.594,.143)
        for(let j=0;j<52;j++){
          const up=j/52,dx=x-u*Math.max(0,up-.57)*5
          const y=Math.min(3.19,up*5+.4),z=(rng()-.5)*3
          k.add('jewel','leaves',j%2?0x557635:0x809338,dx,y,z,.51+rng()*.34,.39+rng()*.35,.82,0,rng()*6)
          k.add('jewel','leaves',j%3?0xe8b2b7:0xffddad,dx+(rng()-.5)*.7,y-.19,z+.35,.257,.27,.275,0,rng()*6)
        }
        lantern(u*1.72,2.23,1.3)
      }
      k.box('boards',0xbd8653,0,.514,-.78,2.62,.127,.629)
      for(const h of [.87,1.11])k.box('boards',wood,0,h,-1.023,2.49,.194,.13,0,-.104)
      break
    }
    case 'stall':{
      shelter(4,2.34,2.67)
      for(let i=-4;i<=4;i++){
        const x=i*.519,c=i%2?canvas:0xe7d4a6
        k.box('plaster',c,x,2.957,-.071,.5192,.048,3.356,0,.173)
        k.box('plaster',c,x,2.51,1.572,.515,.342,.039)
        k.add('bush','plaster',c,x,2.344,1.57,.514,.306,.049)
      }
      k.box('boards',wood,0,.416,.745,3.91,1.05,1.01)
      k.box('oak',0xb97d4b,0,.96,.745,4.08,.157,1.13)
      const produce=[0xc34e30,0xcb9c3c,0x88a149,0xf4c26f,0x975944]
      for(let i=-2;i<=2;i++){
        const x=i*.774
        k.box('boards',0xbd915b,x,1.136,.75,.701,.237,.79)
        for(let j=0;j<13;j++){
          const v=.15+rng()*.088
          k.add('jewel','leaves',produce[i+2],x+(rng()-.5)*.532,1.27+.129*rng(),.756+(rng()-.5)*.61,v,v*.968,v,0,rng())
        }
      }
      lantern(1.73,2.015,1.406)
      for(const u of [-1,1])barrel(k,u*1.38,-.67,.82+rng()*.37)
      break
    }
    case 'workshop':{
      shelter(4.41,2.97,3.15)
      k.box('boards',wood,0,1.59,-1.546,4.42,3.41,.153)
      k.box('slate',dark?0x514443:0x945937,0,3.486,0,5.19,.19,3.77,0,-.143)
      k.box('stone',0x967f69,-.94,.416,-.54,1.69,1.36,1.53)
      k.box('rock',0x655651,-.94,1.183,-.48,1.36,.155,1.17)
      k.box('masonry',0x865f49,-.93,2.59,-1.29,1.03,4.79,.83)
      for(let j=0;j<16;j++)k.add('jewel','flame',j%2?0xe15417:0xf6a029,-.945+rng()-.51,1.264,-.46+rng()*.51,.17,.169*rng()+.12,.23)
      k.add('post','bark',oak,.61,.265,.49,.77,.92,.77)
      k.box('iron',iron,.61,.92,.49,.61,.456,.48)
      k.box('iron',iron,.61,1.149,.49,1.07,.194,.492)
      k.add('spire','iron',iron,1.266,1.14,.49,.263,.51,.263,0,0,-Math.PI*.5)
      logPile(k,1.217,-.86)
      if(!dark)handcart(k,-2.01,1.39,-1.42)
      else lantern(-1.69,2.52,1.43)
      break
    }
    case 'fishrack':{
      for(const x of [-1.86,0,1.86])k.add('post','oak',oak,x,1.07,-.43,.143,2.91,.143)
      for(const y of [1.56,2.22]){
        k.box('oak',wood,0,y,-.41,4.11,.088,.086)
        for(let i=-5;i<6;i++){
          const x=i*.321+.142
          k.add('jewel','iron',i%2?0xbeada2:0x8a9fa2,x,y-.327,-.32,.187,.49,.11,0,.1,.11)
          k.add('cone','boards',0xaa8566,x-.04,y-.084,-.324,.17,.198,.094,Math.PI)
        }
      }
      barrel(k,-1.377,.46,.83)
      for(let i=0;i<6;i++)k.add('ring','oak',0xb78c53,.75,.06+.072*i,.749,1.31,1.24,1.17,Math.PI/2)
      break
    }
    case 'standard':{
      k.add('column',material,pillar,0,2.03,0,.327,4.67,.327)
      k.add('trim','masonry',0xa19484,0,.427,0,.835,1.51,.835)
      k.add('cone','gold',brass,0,4.829,0,.393,1.075,.392)
      for(const u of [-1,1]){
        k.beam('iron',iron,[0,3.58,0],[u*.81,4.18,0],.121)
        k.box('iron',iron,u*.567,4.184,0,1.31,.129,.121)
        lantern(u*1.02,3.62,0)
      }
      k.box('plaster',canvas,0,2.54,.178,.826,2.084,.057)
      k.box('gold',trim,0,2.69,.223,.46,.46,.034,0,0,.785)
      break
    }
    case 'deadwood':{
      k.add('post','bark',0x714322,0,.274,0,.85,5.17,.762,0,.067,1.62)
      k.beam('bark',0x564432,[1.13,.34,0],[.53,1.31,-.53],.181,true)
      for(let j=0;j<26;j++){
        const x=(rng()-.5)*5.63,z=.33+rng()
        k.add('jewel','leaves',j%2?0x56833b:0x87a54c,x,.12,z,.91,.46+rng()*.66,.739,0,rng()*TAU,.64)
        if(j%3===1){
          k.add('post','plaster',0xe9d4a6,x,.46,z,.076,.23,.076)
          k.add('bush','leaves',0xac6339,x,.603,z,.32,.181,.32)
        }
      }
      break
    }
    case 'basalt':{
      for(let j=0;j<19;j++){
        const x=(rng()-.5)*4.47,z=(rng()-.5)*3.75,h=(.55+2.4*rng())*(1.22-z*.24)
        k.add('post','rock',dark?0x694636:0x958979,x,h*.06,z,.76+rng()*.52,h*1.56,.92,.126,rng(),-.13)
      }
      break
    }
    case 'mooring':{
      k.add('bush','boards',wood,0,.17,0,1.64,1.46,1.59)
      k.add('column','oak',oak,0,1.14,0,.157,2.14,.156)
      k.add('ring','iron',iron,0,2.166,0,.627,.59,1.574)
      for(let j=0;j<3;j++)k.add('ring','boards',tanRope,0,.35+.16*j,0,1.67-j*.16,1.67-j*.16,2.27,Math.PI/2)
      break
    }
  }
}
const tanRope=0xd2b279
