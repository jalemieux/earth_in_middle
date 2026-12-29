import { random } from '../world/math'
import { portPoint, type Pier, type Vessel } from '../world/ports'
import type { Building, Plan } from '../world/settlement'
import { type Kit, type Vec } from './kit'
import { hullProfile } from './marine-geometry'
import { barrel, crate } from './details'
import { roof } from './buildings'

const brace=0x58402e, wood=0x98683d, pine=0xd0a468, iron=0x353334, rope=0xb59d72
const linen=0xffefc8, copper=0x6e9994, gild=0xeeb954
const colors=[0x854335,0x576f73,0x79542d,0x854f3d,0x797b5c,0x496763,0x99442f]
const flags=[0x8c271c,0x286263,0xba773b,0x426796]
function lantern(k:Kit,x:number,y:number,z:number) {
  k.add('post','oak',wood,x,y+1.53,z,.186,3.28,.186)
  k.box('iron',iron,x,y+2.6,z,.48,.09,.48)
  k.box('glass',0xffd28d,x,y+2.95,z,.33,.63,.33)
  k.add('cone','iron',iron,x,y+3.44,z,.75,.49,.75)
  for(const a of [-.18,.18])for(const b of [-.18,.18])k.box('iron',iron,x+a,y+2.94,z+b,.046,.73,.046)
}
/** Projecting upper storeys, lofts, hoists and shutters face a canal or lane. */
export function stiltHouse(k:Kit,b:Building) {
  const rng=random(b.seed),large=b.width>22
  const w=b.width,d=b.depth,h=b.height
  const floor=large?3.95:3.26,levels=Math.max(1,Math.round(h/floor))
  const skin=colors[Math.floor(rng()*colors.length)]
  const frame=rng()>.42?0xb18351:0x7c573b
  const slope=w*(large?.28:.29+rng()*.31)
  const cap=[0x525965,0x82543d,0x5f6b70,0x946348,0x4a565c][Math.floor(rng()*5)]
  k.box('boards',skin,0,h/2,0,w,h,d)
  k.box('oak',brace,0,.17,0,w+.36,.33,d+.36)
  const upper=levels>1
  if(upper)k.box('boards',large?pine:skin,0,h*(.5+.5/levels),0,w+.64,h-h/levels,d+.78)
  const rise=h/levels
  for(const sign of [-1,1]) {
    const far=sign*(d/2+(upper?.39:0))
    const x=sign*(w/2+(upper?.32:0))
    k.box('oak',brace,x-.05*sign,h/2,0,.3,h,d+.81)
    for(let j=0;j<levels;j++){
      const level=(j+1)*rise
      k.box('oak',frame,0,level-.23,far,w+.96,.29,.25)
      k.box('oak',brace,x,level-.23,0,.32,.38,d+.95)
      if(j+1<levels) {
        for(const dz of [-d*.33,0,d*.33])k.beam('oak',wood,[x,level,dz],[x-sign*.48,level-1.04,dz],.19)
      }
      const count=large?9:5
      for(let i=0;i<count;i++) {
        const wx=(i/(count-1)-.5)*w*.88,z=sign*(d/2+(j&&upper?.39:0)+.05)
        k.box('oak',frame,wx,level-rise*.5,z,.176,rise,.24)
        if(i===count-1||j===0&&(i===1||i===2))continue
        const cx=wx+w*.44/(count-1),y=level-rise*.5
        k.box('oak',brace,cx,y,z,1.42,1.68,.24)
        k.box('glass',rng()<.48?0x947555:0xf7bf70,cx,y,z+sign*.108,1.13,1.34,.14)
        k.box('oak',wood,cx,y,z+sign*.214,1.23,.086,.10)
        k.box('oak',wood,cx,y,z+sign*.214,.09,1.53,.09)
        k.box('oak',pine,cx,y-.81,z+sign*.215,1.61,.11,.35)
      }
      for(const q of [-1,1]) {
        const y=level-rise*.48,xx=x+(j?0:-sign*.32)
        k.box('oak',brace,xx,y,d*.21*q,.32,1.8,1.53)
        k.box('glass',rng()<.3?0x584934:0xf2bd6b,xx+sign*.17,y,d*.21*q,.082,1.56,1.24)
        k.box('oak',wood,xx+sign*.23,y,d*.21*q,.08,.116,1.33)
        k.box('oak',wood,xx+sign*.23,y,d*.21*q,.08,1.66,.09)
      }
    }
    const ridge=sign*(d*.5+.65)
    for(const f of [-1,1]){
      k.beam('oak',brace,[0,h+slope+.05,ridge],[f*w*.55,h-.25,ridge],.26)
      k.beam('oak',frame,[0,h,ridge],[f*w*.238,h+slope*.47,ridge],.19)
    }
    k.box('oak',frame,0,h+slope*.53,ridge,.24,slope*1.32,.29)
    k.box('oak',brace,0,h+slope*.36,ridge,w*.66,.19,.35)
    if(!large&&rng()<.75){
      k.box('oak',brace,0,h+slope*.44,ridge,1.38,1.5,.27)
      k.box('glass',0xc59054,0,h+slope*.44,ridge+sign*.15,1.06,1.2,.081)
      k.box('oak',frame,0,h+slope*.44,ridge+sign*.21,.12,1.27,.1)
    }
    k.box('oak',brace,0,h,ridge,w+1,.36,.42)
  }
  k.box('oak',brace,0,1.37,d*.5+.17,2.51,2.94,.46)
  k.box('boards',wood,0,1.295,d*.5+.413,2.17,2.57,.115)
  k.box('oak',brace,0,1.3,d*.5+.5,.081,2.6,.1)
  for(const side of [-1,1])for(const y of [.52,2.16])k.box('iron',iron,side*.8,y,d*.5+.49,.52,.14,.13)
  k.box('slate',cap,0,3.06,d*.5+1,3.75,.24,2.42,0,.31)
  roof(k,w+.7,d+.81,h,slope,cap,'slate',.79)
  if(rng()<.7) {
    k.box('stone',0xbd9172,w*.26,h,0,1.11,slope*1.81,1.15)
    k.box('masonry',0xc79974,w*.26,h+slope*.9,0,1.34,.32,1.31)
  }
  if(upper&&rng()<.7) {
    const z=d*.5+.69
    k.box('oak',frame,0,h+slope*.65,z+1.2,.32,.36,3.6)
    k.add('ring','iron',iron,0,h+slope*.65-.35,z+2.78,.59,.55,.76,0,Math.PI/2)
    k.add('post','plaster',rope,0,h+slope*.33,z+2.78,.046,slope*.57,.046)
  }
  if(upper&&!large&&rng()<.65){
    const z=d*.5+1.42
    k.box('boards',pine,0,rise,z,w*.64,.22,2.3)
    k.box('oak',frame,0,rise+1.21,z+.96,w*.64,.12,.14)
    for(const sign of [-1,1]){
      const x=sign*w*.307
      k.beam('oak',wood,[x,rise-1.67,z-1.45],[x,rise-.12,z+.82],.18)
      k.box('oak',frame,x,rise+1.2,z,.17,.12,2.13)
    }
    for(let i=-6;i<=6;i++)k.box('oak',wood,w*i*.05,rise+.64,z+.96,.094,1.2,.094)
  }
  if(rng()<.56){
    k.box('boards',skin,w*.47,h+w*.056,-d*.16,w*.19,w*.31,d*.21)
    k.box('slate',cap,w*.466,h+w*.21,-d*.16,w*.27,.22,d*.285,0,0,-.38)
    k.box('oak',brace,w*.563,h+w*.075,-d*.16,.14,w*.16,d*.14)
    k.box('glass',0xc69353,w*.578,h+w*.075,-d*.16,.067,w*.123,d*.105)
  }
  if(large) {
    for(const s of [-1,1]){
      const x=s*w*.49
      k.add('post','boards',wood,x,h*.54,0,5,h*1.16,5)
      k.add('cone','slate',copper,x,h*1.35,0,6.4,h*.56,6.4)
      k.add('post','gold',gild,x,h*1.7,0,.31,3.21,.31)
      k.add('pennant','plaster',0xad432b,x+2.6,h*1.78,0,5.2,1.96,1.77)
    }
    const z=d*.5+1.86
    k.box('boards',pine,0,4,z,w,.48,3)
    k.box('oak',wood,0,5.34,z+1.32,w,.21,.22)
    for(let i=-5;i<=5;i++){
      if(i)k.add('post','oak',wood,i*2.13,2.16,z+1,.43,4.71,.43)
      k.add('post','oak',pine,i*2.13,4.73,z+1.32,.15,1.35,.15)
    }
    k.add('ring','gold',gild,0,h+2.8,z-.96,2.54,2.54,2.73)
  }
}
function platform(k:Kit,p:Pier,stone:boolean) {
  const {x,z,width:w,depth:d,top,use}=p
  const base=stone&&use==='quay'
  const bridge=use==='causeway'
  const across=w>d
  k.frame(x,top,z,p.yaw+(across?0:Math.PI*.5),()=>{
    const span=across?w:d,width=across?d:w
    if(base) {
      k.box('masonry',0xb4a688,0,-2.73,0,span,5.16,width)
      k.box('cobble',0xe4dabb,0,-.19,0,span+.12,.38,width+.24)
      for(const sign of [-1,1])k.box('plaster',0xfbe5bd,0,-.2,sign*width*.5,span,.4,.58)
    }else{
      k.box('boards',use==='quay'?0xd6b383:0xbe996d,0,-.17,0,span,.34,width)
      for(const sign of [-1,1]) {
        const edge=sign*width*.485
        k.box('oak',wood,0,-.47,edge,span+.16,.46,.38)
        k.box('oak',brace,0,-.88,edge,span,.34,.34)
        if(bridge){
          k.box('oak',pine,0,1.07,edge,span,.195,.24)
          k.box('oak',wood,0,.57,edge,span,.115,.16)
        }
      }
    }
    const n=Math.ceil(span/(bridge?5:7.4))
    for(let i=0;i<=n;i++){
      const a=span*(i/n-.5)
      const cap=bridge?.95:use==='berth'?.83:-.12
      for(const side of [-1,1]){
        const z=side*(width*.5-.37)
        if(!base) {
          k.add('post','oak',brace,a,(cap-5)/2,z,.49,5+cap,.49)
          if(i<n) k.beam('oak',wood,[a,-2.46,z],[a+span/n,-.57,z],.22)
          if(bridge)k.box('oak',wood,a,1.09,z,.386,.34,.38)
        }
        if((use==='quay'||use==='berth')&&i%3===1) {
          k.add('column','oak',wood,a,.4,z,.41,.91,.41)
          for(const y of [.32,.43,.54])k.add('column','plaster',rope,a,y,z,.5,.093,.5)
        }
        if(bridge&&i%6===2)lantern(k,a,0,z)
      }
      if(i<n&&!base)k.box('oak',wood,a,-.62,0,.4,.38,width+.68)
    }
    if(use==='berth'&&span>12) {
      k.frame(span*.18,0,width*.24,0,()=>{crate(k,0,0,0);barrel(k,1.33,0,0)})
      for(const side of [-.44,.44])k.box('oak',pine,-1.65+side,-1.31,width*.5+.2,.118,3.86,.178)
      for(let i=0;i<9;i++)k.box('oak',pine,-1.65,-.32*i,width*.5+.21,.94,.11,.14)
    }
  })
}
function sailboat(k:Kit,b:Vessel,tide:number,elven:boolean,dark:boolean) {
  const rng=random(b.seed)
  const small=b.rig==='skiff',royal=b.rig==='ship'
  const length=b.length,w=length*(small?.269:royal?.229:.251),h=length*(small?.129:royal?.156:.17)
  const hull=dark?0x554237:elven?0xe8cca1:colors[Math.floor(rng()*colors.length)]
  const border=elven?gild:pine
  const cloth=dark?0x3a4146:elven?0xfff8de:[0xffe7bc,0xc5805a,0xf3dcac,0xcca274][Math.floor(rng()*4)]
  k.frame(b.x,tide,b.z,b.yaw,()=>{
    k.add('hullRight','boards',hull,0,0,0,w,h,length)
    k.add('hullLeft','boards',hull,0,0,0,w,h,length)
    k.add('shipDeck','boards',pine,0,0,0,w,h,length)
    k.box('oak',brace,0,-.28*h,0,w*.11,h*.68,length)
    const gunwale=(t:number,side:number,level:number):Vec=>{
      const [x,y,z]=hullProfile(t,1)
      return [side*x*w,y*h+level,z*length]
    }
    const n=small?12:20
    for(const side of [-1,1]){
      for(let j=0;j<n;j++){
        k.beam('oak',border,gunwale(j/n,side,.04),gunwale((j+1)/n,side,.04),w*.046)
        if(!small){
          k.beam('oak',hull,gunwale(j/n,side,0),gunwale(j/n,side,.75),.093)
          k.beam('oak',border,gunwale(j/n,side,.75),gunwale((j+1)/n,side,.75),.11)
        }
      }
      k.beam('oak',border,[0,h*.21,side*length*.458],[0,h*(royal?1.04:.69),side*length*.518],w*.069)
    }
    if(small) {
      for(const z of [-.22,0,.22])k.box('boards',wood,0,.15*h,z*length,w*(z?.84:1),.13,.48)
      for(const s of [-1,1])k.beam('oak',pine,[s*.32*w,h*.21,.24*length],[s*.3*w,h*.25,-.32*length],.113,true)
      return
    }
    const mast=(x:number,high:number,reach:number)=>{
      const pole=length*(royal?.011:.014),z=x*length,span=length*reach
      k.add('post','oak',wood,0,high/2,z,pole,high,pole)
      k.add('pennant','plaster',elven?copper:flags[b.seed%4],high*.13,high*.962,z,high*.26,high*.082,high*.051)
      k.ball('gold',border,0,high,z,pole*1.32)
      for(const sign of [-1,1]){
        k.beam('plaster',rope,[0,high*.922,z],[0,h*.35,sign*length*.483],.047)
        k.beam('plaster',rope,[0,high*.87,z],[sign*w*.43,h*.27,z-.07*length],.057)
      }
      k.frame(0,0,z,-.34,()=>{
        for(let j=0;j<(royal?2:1);j++){
          const top=high*(j?.902:royal?.628:.834),wide=span*(j?.73:1)
          const height=high*(j?.237:royal?.421:.585)
          k.box('oak',wood,0,top,0,wide*1.12,pole*.57,pole*.57)
          if(b.sail){
            k.add('sailCloth','plaster',cloth,0,top-height*.5,.07,wide,height,wide*.416)
            for(const side of [-1,1]){
              k.beam('plaster',rope,[0,top+high*.063,0],[side*wide*.48,top,0],.026)
              k.beam('plaster',rope,[side*wide*.449,top-height,0],[side*w*.46,h*.28,-.14*length],.04)
            }
          }else k.box('plaster',cloth,0,top-.39,0,wide*.96,.8,.68)
        }
      })
    }
    mast(royal?.097:0,length*(royal?.81:.76),royal?.495:.64)
    if(royal){
      mast(-.236,length*.63,.316)
      k.box('boards',hull,0,h*.24,-.335*length,w*.66,h*.286,length*.116)
      k.box('oak',border,0,h*.42,-.335*length,w*.72,.29,length*.127)
      for(let i=-2;i<3;i++)k.box('glass',0xffcc73,i*w*.111,h*.258,-.395*length,w*.052,h*.087,.16)
      k.beam('oak',border,[0,h*.31,length*.32],[0,h*1.17,length*.67],.44)
    }
  })
}
function market(k:Kit,stands:NonNullable<Plan['port']>['stands'],top:number) {
  for(const [i,p] of stands.entries())k.frame(p.x,top,p.z,p.yaw,()=>{
    const tint=flags[i%4]
    for(const x of [-2,2])for(const z of [-1,1])k.box('oak',wood,x,1.36,z,.15,2.8,.15)
    for(let j=0;j<7;j++) {
      const x=(j-3)*.676
      for(const sign of [-1,1])k.box('plaster',j%2?linen:tint,x,2.99,sign*.71,.68,.089,1.61,0,sign*.42)
      k.box('plaster',j%2?linen:tint,x,2.55,1.442,.68,.32,.049)
    }
    k.box('boards',pine,0,.45,.64,3.66,.9,1.04)
    for(let j=0;j<31;j++)k.add('jewel','leaves',[0xbd3b1e,0xe9be65,0x83a342][j%3],(k.rng()-.5)*3.16,.99,.36+k.rng()*.61,.24,.19,.232)
    barrel(k,2.56,0,-.41)
    crate(k,-2.63,0,-.29)
  })
}
export function harbour(k:Kit,p:Plan) {
  const port=p.port!
  const lake=p.landmark==='docks'
  for(const pier of port.piers)platform(k,pier,!lake)
  for(const b of port.boats)sailboat(k,b,port.tide,p.site.style==='elven',p.site.style==='harad')
  market(k,port.stands,lake?2.82:.25)
  if(lake){
    k.box('boards',wood,-104,7.9,0,8,2.2,12)
    k.box('slate',0x525862,-104,9.41,0,9,.51,13)
    for(const sign of [-1,1]){
      k.beam('oak',brace,[-104,5.21,sign*5.7],[-104,7.74,sign*2.2],.48)
      lantern(k,-98,2.78,sign*4)
      for(const z of [-84,-36,36,84])for(const x of [15,84])lantern(k,sign*x,2.78,z)
      for(const z of [-21,21])lantern(k,sign*25,2.78,z)
    }
    for(let i=2;i<=26;i++){
      const a=i*2*Math.PI/28
      const yaw=Math.PI*.5-a
      k.frame(18.6*Math.cos(a),2.81,18.6*Math.sin(a),yaw,()=>{
        if(i%4!==1){
          k.add('post','oak',brace,0,-1.16,0,.49,4.18,.49)
          k.add('post','plaster',rope,0,.46,0,.53,.22,.53)
          k.add('post','gold',gild,0,.912,0,.45,.089,.45)
        }
        if(i%5===0){barrel(k,1.05,0,1.69);crate(k,2.12,0,1.81)}
        if(i%5===2)lantern(k,-.16,0,1.02)
        if(i===4||i===17||i===24){
          for(const s of [-.52,.52])k.box('oak',pine,s,-1.13,-2.86,.143,3.9,.16)
          for(let j=0;j<11;j++)k.box('oak',wood,0,-.29*j,-2.87,1.2,.137,.17)
        }
        if(i%4>1){
          for(let j=0;j<7;j++){
            const x=j/7,dx=x*4.14
            const y=.63-Math.sin(x*Math.PI)*.39,dy=.63-Math.sin((j+1)*Math.PI/7)*.39
            k.beam('plaster',rope,[dx,y,-x*.46],[dx+.6,dy,-(x+.143)*.46],.065,true)
          }
        }
      })
    }
    for(let j=0;j<19;j++){
      const x=-230+k.rng()*121,z=127+k.rng()*29
      k.add('post','oak',brace,x,-1.8,z,.55,4+k.rng()*3,.55,.16*k.rng(),0,.09*k.rng())
    }
  }else{
    for(let i=-3;i<=3;i++){
      const pt=portPoint(-133,i*33,port.yaw)
      lantern(k,pt.x,.25,pt.z)
    }
  }
}
