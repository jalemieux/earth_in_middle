import { random, TAU } from '../world/math'
import { localFeature } from './local-details'
import { details, type Detail } from '../world/details'
import { deck } from '../world/surfaces'
import { type Plan } from '../world/settlement'
import { type Kit } from './kit'

const wood=0x92633b,iron=0x423a32,brass=0xd6a458,tan=0xc19362
export function barrel(k:Kit,x:number,y:number,z:number) {
  k.add('column','boards',wood,x,y+.55,z,.84,1.1,.84)
  for(const dy of [.12,.46,.92])k.add('column','iron',iron,x,y+dy,z,.88,.056,.88)
  k.add('column','oak',tan,x,y+1.106,z,.75,.018,.75)
}
export function crate(k:Kit,x:number,y:number,z:number) {
  k.box('boards',tan,x,y+.36,z,.97,.71,.83)
  for(const dx of [-.41,.41])k.box('oak',wood,x+dx,y+.36,z,.085,.74,.88)
  for(const dz of [-.39,.39])k.beam('oak',wood,[x-.42,y+.02,z+dz],[x+.42,y+.69,z+dz],.091)
}
function place(k:Kit,p:Detail,plan:Plan) {
  const {x,z,scale,yaw,kind,seed}=p
  const rng=random(seed)
  const y=kind==='mooring'||kind==='buoy'?0:deck(plan,x,z,k.ground(x,z),k.ground)
  const leaves=plan.site.style==='mallorn'?0xc5993b:0x618139
  k.frame(x,y,z,yaw,()=>{
    switch(kind){
      case 'lantern':{
        const fancy=['elven','gondor','mallorn'].includes(plan.site.style)
        const h=fancy?4.15:3.08
        k.add('post',fancy?'masonry':'oak',fancy?0xefe4c6:wood,0,h*.44,0,.226,h*1.18,.226)
        k.add('post','stone',0xb4a18b,0,.23,0,.49,.74,.49)
        k.box('iron',iron,0,h-.15,.21,.14,.16,1.04)
        k.beam('iron',iron,[0,h-.71,0],[0,h-.17,.48],.09)
        k.add('column','glass',0xffcb64,0,h-.58,.54,.34,.58,.34)
        k.add('cone','iron',iron,0,h-.22,.54,.61,.23,.61)
        k.add('trim','gold',brass,0,h-.87,.54,.417,.081,.417)
        if(fancy)k.add('spire','gold',brass,0,h+.14,0,.21,.73,.21)
        break
      }
      case 'garden':case 'fern':{
        const bed=kind==='garden'
        if(bed) {
          k.box('stone',0xbdab91,0,.21,0,3.23,.69,1.45)
          k.box('plaster',0x553827,0,.564,0,3.1,.05,1.34)
        }
        const bloom=[0xffc151,0xf6e6ae,0xb04934,0xc587a6,0x887bb4][Math.floor(rng()*5)]
        for(let i=0;i<10;i++){
          const dx=(rng()-.5)*(bed?2.85:1.73),dz=(rng()-.5)*.96,dy=(bed?.61:.09)+rng()*.31
          k.add('jewel','leaves',i%2?leaves:0x415b2a,dx,dy,dz,.77,.56+rng()*.55,.75,rng()*.6,i)
          if(bed)k.add('jewel','leaves',bloom,dx,dy+.39,dz,.24,.19,.22,0,i)
        }
        break
      }
      case 'goods':
        barrel(k,-.56,0,0)
        crate(k,.5,0,.19)
        if(rng()>.48)crate(k,.52,.724,.19)
        break
      case 'trough':
        k.box('stone',0xb7ac96,0,.42,0,2.65,.85,.83)
        k.box('water',0x477677,0,.861,0,2.54,.05,.69)
        break
      case 'bench':
        k.box('boards',tan,0,.48,0,2.05,.13,.65)
        k.box('boards',wood,0,.91,-.28,2.04,.38,.11,0,.14)
        for(const side of [-1,1]){
          k.box('oak',wood,.76*side,.2,0,.188,.61,.51)
          k.box('oak',wood,.76*side,.69,-.27,.097,.61,.11)
        }
        break
      case 'boulder':
        for(let i=0;i<3;i++)k.add('crag','rock',i?0xc6bdad:0xb0ada1,(i-1)*.57,.07,rng()*.66,.76+rng(),.61+rng(),1.18,.3*rng(),i)
        break
      case 'brazier':
        k.add('column','stone',0x756e62,0,.69,0,.69,1.62,.69)
        k.add('trim','iron',iron,0,1.56,0,1.39,.4,1.39)
        for(let i=0;i<6;i++)k.add('spire','flame',i%2?0xf88025:0xecbe5e,Math.cos(i*TAU/6)*.3,1.88,Math.sin(i*TAU/6)*.3,.33,.5+rng()*.5,.33)
        break
      case 'buoy':
        k.add('bush','oak',wood,0,0,0,1.38,1.35,1.38)
        k.add('post','oak',tan,0,1,0,.22,2.48,.22)
        k.box('plaster',0x9c3927,.52,1.87,0,1.06,.67,.06)
        break
      default:localFeature(k,kind,plan.site.style,seed)
    }
  },scale)
}
export function dress(k:Kit,plan:Plan,water:boolean) {
  for(const prop of details(plan,water))place(k,prop,plan)
}
