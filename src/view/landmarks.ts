import { darkTower } from './darkTower'
import { mallorn } from './lorien'
import { morannon } from './morannon'
import { theMountain } from './erebor'
import { edoras } from './rohan'
import { greatHall } from './moria'
import { crater, chambers } from './orodruin'
import { houseOfFire } from './sanctuary'
import { TAU } from '../world/math'
import { type Plan } from '../world/settlement'
import { whiteCity } from './citadel'
import { type Kit } from './kit'
import { cottage, fence, pavilion, roof, tower } from './buildings'

const stone=0xf1ecdd, brass=0xf4cd81, coal=0x38343a, slate=0x647078
function orthanc(k:Kit){
  const c=0x35343c
  k.frame(0,0,0,0,()=>{
    k.add('post','rock',0x75666a,0,60,0,27,126,27)
    for(let i=0;i<4;i++){
      const a=Math.PI*(i+.5)/2
      k.frame(Math.sin(a)*12,0,Math.cos(a)*12,a,()=>{
        k.box('iron',c,0,62,0,10.5,128,11)
        k.box('iron',0x262730,0,75,6.3,5,118,2.3)
        k.add('spire','iron',c,0,138,4,13,39,16,.17)
        for(let j=-1;j<=1;j++) k.add('spire','iron',0x292929,4*j,129,3,4,26,4)
        for(let j=0;j<10;j++)for(const x of [-4.1,4.1])k.box('glass',0xd69741,x,24+j*10.3,5.58,.54,2.9,.2)
        k.box('iron',0x484449,0,110,3,13,3,13)
      })
    }
    for(let i=0;i<4;i++){
      const y=i*25+24
      k.add('column','iron',0x3a3436,0,y,0,38-i*1.9,3.3,38-i*1.9)
    }
  },161/150)
}
function isengard(k:Kit) {
  orthanc(k)
  for(let i=0;i<120;i++){
    const a=i*TAU/120
    if(!i)continue
    const x=Math.sin(a)*464,z=Math.cos(a)*464
    k.box('stone',0x878178,x,9,z,25.6,25,22,a)
    if(i%6===0)tower(k,x,z,0,10,26,0x77736c)
    if(i%15===0) {
      const u=Math.sin(a),v=Math.cos(a)
      for(let j=0;j<9;j++)k.add('post','iron',0x3c3a35,u*(280+j*12),9,v*(280+j*12),4,15+k.rng()*22,4)
    }
  }
  for(const side of [-1,1])tower(k,side*22,460,0,13,43,0x777677)
}
function rivendell(k:Kit) {
  houseOfFire(k)
  // Stone arcades and stepped gardens flank the valley rather than crossing the river.
  for(const sign of [-1,1]) {
    for(let j=0;j<5;j++){
      const x=sign*(71+j*14),z=-46-j*1.8
      const y=k.ground(x,z)
      k.box('masonry',stone,x,y+6,z,14.4,1.1,6.5,sign*.125)
      k.add('arc','masonry',0xffe4bb,x,y-.42,z,15,13,18)
      for(const side of [-1,1]) {
        k.box('masonry',stone,x+6.7,y+1.1,z+side*2.3,1.58,12,1.58)
        k.box('plaster',stone,x,y+7,z+side*2.9,14.5,.29,.33,sign*.125)
        for(let n=0;n<5;n++)k.box('gold',brass,x+n*2.82-5.77,y+6.65,z+side*2.9,.12,1.3,.12)
      }
    }
  }
}
function dwarfGate(k:Kit,w:number,h:number) {
  const d=14
  for(const x of [-w,w]){
    k.box('stone',0xbcb4ad,x,0,-40,w,2*h,66)
    k.box('masonry',0x888886,x*.74,h*.44,-4,w*.31,h*.94,d)
    k.add('post','iron',0x70664c,x*.81,h*.38,5,w*.15,h*.9,8)
    for(let j=0;j<5;j++)k.box('masonry',0xe1c78e,x*.76,j*h*.184,6,w*.35,h*.026,7)
  }
  k.box('masonry',0xa8a398,0,h*.91,-12,w*2.15,h*.19,37)
  k.box('iron',0x29282a,0,h*.39,-16,w*1.08,h*.91,8)
  for(const sign of [-1,1]){
    k.beam('gold',brass,[0,h*.8,-11],[sign*w*.43,h*.58,-11],1.2)
    k.beam('gold',brass,[sign*w*.43,h*.58,-11],[sign*w*.43,0,-11],1.2)
  }
  for(let i=0;i<40;i++){
    const x=(k.rng()-.5)*w*8
    const height=h*(.8+k.rng()*1.5)
    k.add('crag','rock',0xd7d3d6,x,height*.28,-86-k.rng()*90,w*2.2,height,124,0,k.rng())
  }
}
function meadHall(k:Kit) {
  k.frame(0,0,-22,0,()=>{
    k.box('masonry',0xc5b198,0,-.9,0,34,5,57)
    k.box('boards',0xb28249,0,6,0,28,10,49)
    roof(k,30,51,11,11,0xf1bd58,'thatch',1.52)
    k.box('gold',brass,0,22,0,.63,1,57)
    for(let j=-3;j<=3;j++){
      k.add('post','oak',0x784119,j*4.3,6,26,.88,12,.88)
      k.add('trim','gold',brass,j*4.3,11,26,1.35,1.1,1.35)
      k.box('glass',0xffc164,j*4.3+1.4,7,24.6,1.1,3,.2)
    }
    for(const side of [-1,1]){
      k.box('boards',0x4f3324,side*2,5,25,3.95,8,1)
      k.beam('gold',brass,[side*16,9,27.3],[-side*3.5,24.6,27.3],.58)
      k.ball('gold',brass,side*3.5,24.7,27.3,.97,1.52,1.52)
      k.box('plaster',0x304c36,side*6.23,7,26.6,2.9,8,.24)
      k.ball('gold',brass,side*6.23,8,26.8,1.7,2.36,.19)
    }
    for(let i=0;i<9;i++)k.box('stone',0xc1b795,0,1.4-i*.25,30+i*.61,18,.27,1)
  })
}
export function makeLandmark(k:Kit,plan:Plan) {
  const s=plan.site
  switch(plan.landmark) {
    case 'caldera':crater(k,s.detail);chambers(k,s.detail);break
    case 'whiteCity':whiteCity(k);break
    case 'darkTower':darkTower(k);break
    case 'orthanc':isengard(k);break
    case 'sanctuary':rivendell(k);break
    case 'greatHall':greatHall(k);break
    case 'dwarfGate':theMountain(k);break
    case 'westGate':dwarfGate(k,18,29);break
    case 'meadHall':if(s.id==='edoras')edoras(k);else meadHall(k);break
    case 'mallorn':mallorn(k);break
    case 'gate':case 'hornburg':{
      if(s.id==='black-gate'){morannon(k);break}
      const c=plan.landmark==='gate'?coal:stone
      for(let j=-8;j<=8;j++) {
        if(j===0)continue
        const x=j*22,z=23-Math.abs(j)*5
        k.box('stone',c,x,8,z,24,26,10)
        if(Math.abs(j)%3===1)tower(k,x,z,-1,8,31,c)
      }
      k.box('iron',coal,0,18.4,20,32,7.2,4)
      k.add('archway','masonry',c,0,11,20,21.4,10.21,5.42)
      for(const side of [-1,1]){
        k.box('iron',coal,side*9.54,7.6,20,1.59,15.2,6)
        for(let i=0;i<7;i++)k.box('gold',brass,side*9.54,1.34+i*2.14,23.06,1.75,.23,.31)
        k.add('post','flame',0xffbf48,side*9.54,11.75,23.64,.37,1.43,.48)
      }
      break
    }
    case 'morgul':tower(k,0,0,0,37,102,0x90af9b,coal);break
    case 'keep':tower(k,0,0,0,12,32,stone,slate);break
    case 'watchhill':
      for(let i=0;i<30;i++){
        if(i%9===0)continue
        const a=i*TAU/30,h=1+k.rng()**2*9
        k.box('stone',0xb1ad9e,Math.sin(a)*19,h/2-1,Math.cos(a)*19,4,h+1,3,a)
      }
      break
    case 'pillars':
      for(const sign of [-1,1]){
        const x=sign*65
        k.add('crag','rock',stone,x,15,0,81,84,83)
        k.add('post','masonry',stone,x,57,0,36,79,36)
        k.add('spire','masonry',stone,x,108,0,30,38,30)
      }
      break
    case 'inn':
      k.frame(4,k.ground(4,-16),-16,-.07,()=>cottage(k,{type:'cottage',width:25,depth:19,height:9,x:0,z:0,yaw:0,seed:43},'eriador'))
      break
    case 'havens':
      k.frame(0,0,0,plan.port!.yaw,()=>{
        k.frame(0,0,-34,0,()=>pavilion(k,32,28,18,0x608d91))
        for(const sign of [-1,1])tower(k,sign*63,0,-15,8,47,stone,slate)
      })
      break
    case 'hill':
      for(const x of [-162,-38,45,103,185])fence(k,x,-11,x+37,-16)
      for(const sign of [-1,1]){
        fence(k,-50+sign*4,-126,-50+sign*23,-126)
        fence(k,-50+sign*23,-126,-50+sign*23,-145)
      }
      break
  }

}
