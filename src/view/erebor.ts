import { bridgeZ, columnRows, diningRows, flights, riverX, stairRise, stairTreads, tableX, throneZ, top, tread } from '../world/erebor'
import { mix, smooth, TAU } from '../world/math'
import { Kit, type Ink } from './kit'

const brass=0xe1ae57,rim=0xa27336,blue=0x124650,teal=0x20666b,coal=0x202630,
  amber=0xffc672,white=0xd3f4ff,brown=0x6e3f25,black=0x37414b,grey=0x819192,silver=0xacc3bd
const indicators=[0x718583,0x6f7e82,0x647779,0x738486,0x7c8780]
const bank=riverX-3.1,opposite=riverX+3.1
const light=(k:Kit,x:number,y:number,z:number,s=1)=>{
  k.frame(x,y,z,0,()=>{
    k.add('trim','iron',black,0,.1,0,.98,.24,.98)
    k.add('post','gold',rim,0,.52,0,.54,.91,.54)
    k.add('trim','iron',coal,0,1,0,1.36,.35,1.36)
    k.add('trim','gold',brass,0,1.16,0,1.41,.13,1.41)
    k.ball('flame',0xff9639,0,1.28,0,1.01,.37,1.01)
    for(let i=0;i<7;i++){
      const a=i*TAU/7,x=.395*Math.cos(a),z=.395*Math.sin(a)
      k.add('spire','flame',i%2?amber:0xff9432,x,1.52,z,.331,.5+k.rng()*.93,.331,.2,a,.08)
    }
  },s)
}

function heraldry(k:Kit,x:number,y:number,z:number,s:number,colour:Ink=brass){
  k.frame(x,y,z,0,()=>{
    for(const side of [-1,1]){
      // A split peak over a hammer. Fine secondary lines are real metal
      // inlay so the motif catches the torchlight when passing on foot.
      k.beam('gold',colour,[side*1.1,.1,0],[0,1.4,0],.094)
      k.beam('gold',colour,[side*1.1,.1,0],[0,-1.4,0],.094)
      k.beam('gold',colour,[side*.44,.05,0],[side*.91,.69,0],.11)
      k.box('gold',colour,side*.51,.42,.025,.17,.53,.13)
      k.box('gold',colour,side*.78,-.89,.03,.12,.61,.13,0,0,-side*.57)
    }
    k.box('gold',colour,0,.21,0,.93,.37,.092)
    k.box('gold',colour,0,-.26,0,.18,1.04,.089)
    k.add('jewel','glass',0x8acec2,0,.81,.03,.34,.61,.23)
  },s)
}

function border(k:Kit,x:number,z:number,y:number,d:number){
  k.box('gold',brass,x,y+.024,z,.088,.038,d)
  k.box('iron',blue,x+.235,y+.024,z,.315,.039,d)
  k.box('gold',rim,x+.425,y+.022,z,.062,.038,d)
  for(let i=0;i<Math.floor(d/2);i++)k.box('gold',brass,x+.23,y+.041,z+1-d*.5+i*2,.2,.034,.2,TAU/8)
}

function panels(k:Kit,left:number,right:number,start:number,end:number,y:number,size:number){
  const w=right-left,d=end-start
  k.box('iron',black,left+w*.5,(y-1)*.5,start+d*.5,w,y+.945,d)
  const a=Math.round(w/size),b=Math.round(d/size)
  for(let i=0;i<a;i++)for(let j=0;j<b;j++){
    const tint=indicators[Math.floor(k.rng()*indicators.length)]
    k.box('basalt',tint,left+(i+.5)*w/a,y-.085,start+(j+.5)*d/b,w/a-.026,.17,d/b-.026)
  }
}
function stairs(k:Kit){
  for(let i=0;i<14;i++){
    const a=i*46/14,b=(i+1)*46/14
    const y=.36*smooth(46,0,a),v=.36*smooth(46,0,b)
    k.box('masonry',grey,0,(y+v)*.5-.21,(a+b)*.5,20,.42,b-a+.045,0,Math.atan2(y-v,b-a))
  }
  panels(k,-20,bank,-flights[0],0,.36,2.58)
  for(const [i,f] of flights.entries()){
    const next=flights[i+1]??61.7,y=.36+(i+1)*stairRise*stairTreads
    for(let j=0;j<stairTreads;j++){
      const h=.36+stairRise*(i*stairTreads+j+1),z=-f-(j+.5)*tread
      k.box('basalt',j%2?grey:silver,0,h*.5-.37,z,14.4,h+.74,tread+.02)
      k.box('gold',brass,0,h-.033,z+tread*.5,14.46,.058,.047)
      for(const s of [-1,1])k.box('gold',rim,4.2*s,h+.013,z,.26,.027,tread)
    }
    panels(k,-7.25,7.25,-next,-f-stairTreads*tread,y,2.65)
    for(const side of [-1,1]){
      const x=side*7.67
      k.box('masonry',grey,side*9.43,y*.5-1.26,-(f+next)/2,3.99,y+3.1,next-f+.042)
      k.box('gold',brass,x,y+.34,-(f+next)/2,.64,.16,next-f)
      light(k,x,y+.45,-f-.8,.88)
    }
  }
  for(const s of [-1,1])border(k,s*4.2-.21,-12,.36,24)
}

function doorway(k:Kit){
  for(const side of [-1,1]){
    const x=side*26.3
    k.box('masonry',0x8b969c,side*45,17.8,0,49.7,71,22)
    k.box('masonry',0xa0a6aa,side*45.1,24.4,10.2,31.22,63,6.47)
    k.box('basalt',coal,side*44,21.4,13.45,14.8,45,1.6)
    for(let j=0;j<8;j++){
      const dx=side*(37.46+j*1.89)
      k.box('gold',rim,dx,21,14.62,.237,43.9,.73)
      k.box('glass',j%2?0xf4b36b:0xe29840,dx+.43,21.42,14.44,.15,27,.12)
    }
    for(let j=0;j<5;j++){
      const dx=side*(24.1+j*1.53)
      const h=43.4-j*3.92
      k.box('basalt',j%2?grey:0x606e7d,dx,18.5,23.6-j*.97,1.57,h+12,7.6)
      k.box('gold',brass,dx,h+1.5,26.8-j*.97,1.56,.57,2.2)
      k.box('iron',blue,dx,19.1,27.46-j*.97,.96,h-6.2,.28)
    }
    k.box('basalt',black,x,4.3,21.3,15.4,11.3,16)
    k.box('gold',brass,x,9.76,21.3,15.82,.41,16.27)
    k.box('masonry',silver,x,1.75,22,16.68,5.13,17.29)
    heraldry(k,x,5.8,30.79,2.08)
    light(k,side*36,.1,24,4.98)
    k.box('iron',blue,side*48.5,27.3,15.54,8.58,24.48,.21)
    for(const edge of [-1,1])k.box('gold',brass,side*48.5+edge*4.15,27.3,15.69,.145,24.55,.14)
    heraldry(k,side*48.5,29.34,15.87,3.17)
    for(let j=0;j<10;j++){
      const w=8.5-.85*j
      k.box('iron',blue,side*48.5,15.23-j*.49,15.54,w,.5,.21)
    }
    for(let i=0;i<13;i++){
      const u=(i+.5)/13,h=42+22*(1-u)
      const px=side*(33*u+34)
      k.add('post','rock',i%2?grey:0x9b9e9e,px,h*.49,2.35,6,h,12)
      k.box('gold',brass,px,h*.86,9.22,2.44,.34,1.4)
    }
  }
  k.add('vault','basalt',0x667580,0,29.5,2,65.4,61,22)
  for(let j=0;j<4;j++){
    const w=54.1-2*j,h=51.52-j*1.3
    k.add('archway',j%2?'gold':'basalt',j===3?brass:j===1?rim:grey,0,h/2-.48,13.43+j*.85,w,h,2.11)
  }
  for(let j=0;j<5;j++){
    k.box('masonry',0xb5b4ad,0,52+j*1.72,10.6,64-j*5.43,1.57,9.71)
    k.box('gold',j%2?rim:brass,0,52.69+j*1.72,15.74,63.8-j*5.43,.161,.61)
  }
  k.box('iron',blue,0,50.8,16.9,12.1,12.1,1.78,0,0,TAU/8)
  heraldry(k,0,50.8,18,3.92)
  // Chisel the abutments into outcroppings, leaving the spillway open.
  for(const side of [-1,1])for(let j=0;j<31;j++){
    const x=side*(64+k.rng()*64),z=-19+k.rng()*109
    const size=8+k.rng()*23
    k.add('ledge','rock',0x908982,x,Math.max(0,k.ground(x,z))-size*.31,z,
      size,size*(1.2+k.rng()),size,.1,k.rng()*5,.08*side)
  }
}

/** Dining tables are long enough for a council. End seats are left free
 * where the main passage crosses to the opposite gallery. */
function feast(k:Kit,x:number,z:number){
  k.frame(x,top,z,0,()=>{
    k.box('boards',0xa97038,0,.972,0,2.25,.146,10.9)
    k.box('sod',0x973f32,0,1.054,0,.522,.016,10.89)
    for(const sign of [-1,1]){
      k.box('gold',brass,sign*.3,1.058,0,.06,.007,10.89)
      k.box('gold',rim,sign*1.126,.962,0,.025,.056,10.91)
      for(const off of [-4.69,0,4.69]){
        k.box('oak',brown,sign*.78,.45,off,.249,.934,.36)
        k.box('iron',coal,sign*.78,.133,off,.28,.13,.4)
      }
      k.box('boards',0xb4824e,sign*1.66,.531,0,.674,.124,10.35)
      for(const off of [-4.32,-1.41,1.41,4.32])k.box('oak',brown,sign*1.66,.24,off,.52,.52,.22)
      for(let j=0;j<8;j++){
        const pos=-4.59+j*1.296
        const px=.77*sign
        k.add('trim','iron',silver,px,1.09,pos,.466,.085,.466)
        k.add('post','oak',k.rng()<.5?0xe1b36a:0xa5531e,px,1.14,pos,.32,.081,.28)
        k.add('column','gold',rim,px-.21*sign,1.152,pos+.37,.157,.226,.157)
        k.add('trim','gold',brass,px-.21*sign,1.27,pos+.37,.179,.03,.178)
      }
    }
    for(const row of [-3.18,0,3.18]){
      k.add('post','gold',rim,0,1.27,row,.25,.46,.25)
      k.add('trim','gold',brass,0,1.58,row,.43,.19,.43)
      k.add('spire','flame',amber,0,1.82,row,.16,.46,.16)
      for(const side of [-1,1]){
        k.add('trim','gold',brass,0,1.16,row+side*.91,.571,.21,.571)
        for(let i=0;i<5;i++)k.add('bush','plaster',i%2?0x972e17:0xc29533,
          .16*Math.cos(i*1.25),1.28,row+side*.9+.13*Math.sin(i*1.25),.18,.18,.18)
      }
    }
  })
}

function pillars(k:Kit,roof:Kit){
  for(const z of columnRows){
    for(const sign of [-1,1]){
      const x=sign*18.8
      for(const [h,w,d,m] of [[1,5.35,2,0],[2.08,5.54,.18,1],[2.52,4.89,.72,0],[12.45,3.61,20,0],
          [21.43,3.72,.29,1],[22.64,4.54,2,0],[23.79,5.16,.26,1],[24.55,5.66,1.3,0]]){
        k.box(m?'gold':'basalt',m?brass:grey,x,top+h,z,w,d,w)
      }
      for(const side of [-1,1])for(const dir of [-1,1]){
        k.box('iron',blue,x+side*1.52,top+12,z+dir*1.52,.79,18,.79,TAU/8)
        k.box('gold',brass,x+side*1.7,top+12,z+dir*1.7,.41,18,.41,TAU/8)
      }
      k.frame(x,top,z,sign<0?TAU/4:-TAU/4,()=>{
        k.box('gold',rim,0,9.39,1.837,2.54,12,.12)
        k.box('iron',blue,0,9.39,1.923,2.32,11.83,.1)
        heraldry(k,0,12.3,2.06,.91)
        for(const dx of [-.66,0,.66])k.box('glass',amber,dx,7.5,2.03,.083,5.9-Math.abs(dx)*2,.074)
        k.add('trim','iron',coal,0,4.41,2.6,1.7,.8,1.7)
        k.add('trim','gold',brass,0,4.89,2.6,1.76,.154,1.76)
        k.add('jewel','glass',amber,0,5.76,2.6,1.06,2.41,1.06)
      })
      for(const dir of [-1,1]){
        const far=x+dir*10.3
        roof.beam('basalt',grey,[x,24.4,z],[far,34.1,z],2.64)
        roof.beam('gold',brass,[x,22.59,z],[far,32.29,z],.3)
      }
    }
    roof.box('basalt',grey,0,35,z,72.5,4.68,2.82)
    roof.box('gold',rim,0,32.7,z,72.5,.3,3.21)
    for(const dir of [-1,1]){
      roof.beam('gold',brass,[dir*6,33.2,z],[dir*3,24.3,z],.139)
      roof.beam('gold',brass,[dir*4.4,33.2,z],[dir*3,24.3,z],.1)
    }
    roof.add('ring','gold',brass,0,24.18,z,7,7,3.7,TAU/4)
    for(let i=0;i<12;i++){
      const dx=3.22*Math.cos(i*TAU/12),dz=z+3.22*Math.sin(i*TAU/12)
      roof.add('trim','gold',rim,dx,24.15,dz,.69,.42,.69)
      roof.add('jewel','glass',amber,dx,24.83,dz,.5,1.59,.542)
    }
  }
}
function dais(k:Kit){
  for(let i=0;i<8;i++){
    const z=-130.31-i*.625,h=top+(i+1)*.185
    k.box('basalt',silver,0,h-.184,z,20.72,.367,.64)
    k.box('gold',brass,0,h-.076,z+.33,20.68,.074,.023)
  }
  panels(k,-10.33,10.33,-151,-135,top+1.48,1.53)
  for(const dir of [-1,1]){
    k.box('basalt',black,dir*9.92,top+.83,-140,1.42,3.86,20.7)
    k.box('gold',brass,dir*9.92,top+2.82,-140,1.64,.21,20.76)
    for(const x of [3,7.6])light(k,dir*x,top+1.48,-136,1.15)
    k.box('gold',brass,dir*2.57,top+1.51,-138.14,.117,.035,6.3)
    for(let j=0;j<7;j++){
      const x=dir*(3+j*1.52),h=21.2-j*1.42
      k.box('basalt',grey,x,top+h*.5,-147,1.25,h,2.56)
      k.box('gold',brass,x,top+h-.77,-147,1.39,.38,2.69)
      k.box('glass',0xc4ecff,x,top+h*.5+1.4,-145.67,.262,h*.7,.1)
    }
  }
  k.frame(0,top+1.49,throneZ,0,()=>{
    k.box('basalt',black,0,.439,0,4.31,.86,4.35)
    k.box('gold',rim,0,.911,0,4.39,.088,4.41)
    k.box('basalt',black,0,1.49,0,3.1,1.2,3.21)
    k.box('iron',teal,0,2.17,0,3.06,.27,3.29)
    k.box('basalt',grey,0,3.85,-1.24,3.34,6.03,1.13)
    k.box('iron',teal,0,4.27,-.637,2.573,4.76,.187)
    k.box('gold',brass,0,6.71,-1.24,3.58,.362,1.43)
    for(const sign of [-1,1]){
      k.box('basalt',grey,sign*1.49,2.41,.14,.74,1.78,3.11)
      k.box('gold',brass,sign*1.49,3.35,.159,.82,.16,3.29)
      k.add('jewel','gold',brass,sign*1.48,3.24,1.76,.68,.71,.6)
      k.box('gold',rim,sign*1.41,4.5,-.693,.231,4.72,.3)
      k.beam('gold',brass,[sign*1.65,6.85,-1.23],[0,8.49,-1.23],.46)
    }
    heraldry(k,0,4.75,-.42,.96)
    k.add('jewel','glass',0xa7ece3,0,7.45,-1,.73,1.23,.78)
  })
}

function headwater(k:Kit){
  const shoulder=[bank,opposite]
  for(const x of shoulder){
    for(const [a,b] of [[-145,bridgeZ-3.22],[bridgeZ+3.22,-62]]){
      k.box('masonry',grey,x,1,(a+b)*.5,.45,top*2-.83,b-a)
      k.box('gold',rim,x,top+1.08,(a+b)*.5,.31,.131,b-a)
      const n=Math.ceil((b-a)/2.28)
      for(let i=0;i<=n;i++)k.add('post','gold',brass,x,top+.58,mix(a,b,i/n),.209,1.23,.209)
    }
  }
  panels(k,bank-.01,opposite+.01,bridgeZ-3.21,bridgeZ+3.21,top,1.05)
  for(const dir of [-1,1]){
    const z=bridgeZ+dir*3.13
    k.box('gold',rim,riverX,top+1.08,z,6.46,.142,.231)
    for(let i=0;i<8;i++)k.box('gold',brass,riverX-3.17+i*.906,top+.598,z,.17,1.18,.17)
  }
  // Pitch the open stream along the Celduin grade.
  k.box('water',0x509aa4,riverX,-.84,-65,5.16,.062,164,0,.00222)
  for(const side of [-1,1]){
    k.box('masonry',grey,riverX+side*2.81,-1.46,-64,.55,3.34,162)
    for(let j=0;j<15;j++)k.add('slab','rock',0x7b8881,riverX+side*(2.32+k.rng()*2),
      top-1.18+k.rng()*3.36,-145+k.rng()*8,2+k.rng()*2,3+.74*j,3,.15,k.rng(),.08)
  }
  k.add('archway','gold',brass,riverX,top+5,-146,6.8,11,.66)
  for(let j=0;j<11;j++){
    const x=riverX-1.68+.32*j
    k.box('foam',j%2?0xceefff:0x88ccd3,x,3.7,-144.6-.37*k.rng(),.435,9.42,.7,0,-.09)
    k.add('bush','foam',0x97ddff,x,-.26,-142+.41*k.rng(),.9,.53,1.45)
  }
}
export function theMountain(k:Kit){
  const ceiling=new Kit(k.ground,3001)
  ceiling.group.name='mountain-vault'
  doorway(k)
  stairs(k)
  // Large wedge of living rock hides the cut terrain in exterior views.
  ceiling.box('rock',0x7c807d,0,45,-96,90,13.48,111)
  ceiling.box('rock',0x72777d,0,46,-22,90,12.02,55)
  for(let j=0;j<106;j++){
    const x=k.rng()*118-59,z=-23-k.rng()*147
    const h=26+42*k.rng()+Math.abs(z)*.231
    ceiling.add('ledge','rock',j%2?0x99a1a8:0xa4a299,x,48+h*.53,z,31+k.rng()*32,h,41,.04,k.rng()*2,.07)
  }
  // Vestibule and the channel through the partition east of the stair.
  for(const dir of [-1,1]){
    k.box('rock',grey,dir*32,17,-37,24.5,47,63)
    k.box('basalt',black,dir*19.92,18.1,-31,.72,41,58)
    k.box('masonry',grey,dir*9.27,16.8,-10.5,2.45,34,2.45)
    for(const h of [1,10.7,19,25])k.box('gold',brass,dir*9.27,h,-10.5,2.77,.47,2.77)
    light(k,dir*9.27,.36,-8.65,1.07)
    // Central doorway below a corbelled lintel.
    if(dir<0)k.box('masonry',grey,-19.1,18.3,-56.3,23,40,10)
    else{
      k.box('masonry',grey,19.1,22.3,-56.3,23,32,10)
      k.box('masonry',grey,9.52,2.36,-56.3,3.86,8,10)
      k.box('masonry',grey,24.03,2.36,-56.3,13.1,8,10)
      k.add('archway','gold',rim,riverX,2.47,-51.1,6.43,7.79,.55)
    }
    k.box('iron',teal,dir*8.54,top+9,-50.78,2.16,18.73,2.36)
    k.box('gold',brass,dir*8.54,top+3.7,-50.8,2.49,.37,2.51)
    k.box('gold',brass,dir*8.54,top+15.45,-50.8,2.49,.37,2.51)
    for(let j=0;j<6;j++)k.box('basalt',black,dir*(7.65-j*.63),top+14.32+j*.74,-55.56,2.58,.79,11.2)
    k.box('rock',coal,dir*43.41,16.67,-107.24,14.6,45.43,95)
    k.box('masonry',grey,dir*35.86,15.7,-107.24,1,38.21,95)
    for(let i=0;i<8;i++){
      const z=-67-11.01*i
      k.box('basalt',black,dir*35,15,z,1.42,31.5,7.67)
      for(const j of [-1,0,1]){
        k.box('gold',brass,dir*34.24,23,z+2*j,.32,11,1.12)
        k.box('glass',white,dir*34.1,23,z+2*j,.25,10,.81)
      }
      k.frame(dir*34.26,top+7.59,z,-dir*TAU/4,()=>{
        k.box('iron',teal,0,0,0,5.54,10,.29)
        heraldry(k,0,1,.24,1.7)
      })
    }
  }
  k.box('basalt',coal,0,31,-56.3,24,18.35,10)
  heraldry(k,0,27.9,-50.64,2.9)
  k.box('basalt',black,0,17.2,-153.1,77,41,5.3)
  panels(k,-36,bank,-151,-61.7,top,3.06)
  panels(k,opposite,36,-151,-61.7,top,3.06)
  for(const dir of [-1,1])border(k,dir*3.71-.21,-95.84,top,68.21)
  for(const x of tableX)for(const z of diningRows)feast(k,x,z)
  pillars(k,ceiling)
  headwater(k)
  dais(k)
  k.attach(ceiling.flush())
}
