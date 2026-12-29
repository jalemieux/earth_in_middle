import { lamp } from './elven'
import { gorge } from './cascades'
import { northSouth } from '../world/streets'
import { harbour, stiltHouse } from './ports'
import { dress } from './details'
import { bridgeProfile, type Height } from '../world/surfaces'
import type { Plan } from '../world/settlement'
import { Kit } from './kit'
import { building } from './buildings'
import { Doors } from './hill-house'
import { makeLandmark } from './landmarks'

function bridge(k:Kit,plan:Plan,x:number){
  const {z,len,y}=bridgeProfile(plan,x,k.ground)
  const stone=plan.site.style!=='shire'
  const elven=plan.site.id==='rivendell'
  const c=stone?0xf3e1b8:0xb9905a
  const n=Math.ceil(len/2)*2
  for(let i=0;i<n;i++) {
    const a=i/n*2-1,b=(i+1)/n*2-1
    const z0=z+a*len,z1=z+b*len,avg=(z0+z1)*.5
    const angle=-Math.atan2(y(b)-y(a),z1-z0)
    const height=(y(a)+y(b))*.5
    k.box(stone?'cobble':'boards',c,x,height-.4,avg,7,.8,z1-z0+.13,0,angle)
    for(const sign of [-1,1]){
      const dx=x+sign*3.36
      if(i%2===0)k.add('column',stone?'masonry':'oak',c,dx,y(a)+.48,z0,.46,2,.46)
      k.box(stone?'plaster':'oak',c,dx,height+1.14,avg,.34,.25,z1-z0+.09,0,angle)
      if(stone)k.box('masonry',c,dx,height+.22,avg,.49,.87,z1-z0+.08,0,angle)
      if(elven){
        k.box('gold',0xd99e4e,dx,height+1.29,avg,.35,.072,z1-z0+.09,0,angle)
        k.box('stone',0xc89866,x+sign*2.83,height+.023,avg,.24,.067,z1-z0+.037,0,angle)
        k.box('gold',0xedd482,x+sign*2.58,height+.021,avg,.067,.061,z1-z0+.03,0,angle)
        for(const u of [.25,.75]){
          const by=y(a+(b-a)*u)
          k.add('trim','gold',0xe4b766,dx,by+.85,z0+(z1-z0)*u,.115,.58,.115)
        }
        if(i%6===0||i===n-1){
          const z=i===n-1?z1:z0,base=i===n-1?y(b):y(a)
          k.add('post','masonry',c,dx,base+.85,z,.72,1.73,.72)
          k.add('trim','gold',0xebbb63,dx,base+1.63,z,.76,.14,.76)
          k.add('post','masonry',0xebe0b1,dx,base+1.98,z,.42,.69,.42)
          lamp(k,dx,base+2.7,z,1.13)
        }
      }
    }
  }
  for(const sign of [-1,1]){
    if(stone)k.add('arc','masonry',c,x-2.3*sign,y(0)-9.2,z,2*len,18,34,0,Math.PI/2)
    for(const a of [-.63,.63])k.add('column',stone?'masonry':'oak',c,x+sign*2,y(a)-5.5,z+len*a,1.2,10,1.2)
  }
}
export function buildStructures(plan:Plan,ground:Height,doors=new Doors(),water=false) {
  const site=plan.site
  const kit=new Kit(ground,site.seed)
  if(plan.port)harbour(kit,plan)
  for(const b of plan.buildings){
    if(b.type==='stilt')kit.frame(b.x,b.floor!,b.z,b.yaw,()=>stiltHouse(kit,b))
    else building(kit,b,site.style,doors,site.id==='hobbiton'&&b===plan.buildings[0])
  }
  makeLandmark(kit,plan)
  if(site.id==='rauros'||site.feature==='waterfall')gorge(kit,site.id==='rauros',site.detail)
  for(const x of plan.bridges){
    if(northSouth(site.id))kit.frame(0,0,0,Math.PI/2,()=>bridge(kit,plan,x))
    else bridge(kit,plan,x)
  }
  dress(kit,plan,water)
  return kit
}
