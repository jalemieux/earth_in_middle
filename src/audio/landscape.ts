import { inWorld, nearest, settlements } from '../world/catalog'
import { gateFires, towerFires } from '../world/mordor'
import { whiteFloor } from '../world/citadel'
import { riverX } from '../world/erebor'
import { bayZ } from '../world/khazad'
import { hallZ, siteFor } from '../world/interiors'
import { corridor } from '../world/network'
import { distance, smooth, type Point } from '../world/math'
import type { World } from '../world/terrain'
import { goldenRoad } from '../world/rohan'
import { closest } from '../world/paths'

const soundSites=settlements.filter(p=>siteFor(p.id)===p.id)
export type Sound='fire'|'water'|'wind'|'forest'|'cavern'|'coast'
export type Layer={sound:Sound;weight:number;pan:number}
export type Listener=Point&{heading:number;height:number;span:number;hours:number;structures:boolean}
export const effects:Record<Sound,string>={
  fire:'Crackling fire',water:'Running water',wind:'Wind',forest:'Woodland birds',cavern:'Cavern echoes',coast:'Waves'
}

/** Work in the listener's local tangent plane. Heading zero faces north,
 * making the east side of a house audible on the right. Diffuse sources
 * such as a whole forest stay wide when the listener turns. */
export function soundField(world:World,listener:Listener) {
  const {x,z,heading,span,hours,height}=listener
  const field:Layer[]=[]
  if(span>=2.6||!inWorld(listener))return field
  const h=world.height(x,z)
  const altitude=Math.max(0,height-h)
  const air=smooth(820,16,altitude)*smooth(2.6,.175,span)
  if(air<.013)return field
  function add(sound:Sound,strength:number,dx=0,dz=0,width=3){
    const weight=strength*air
    if(weight<.018)return
    const pan=.82*(dx*Math.cos(heading)+dz*Math.sin(heading))/Math.hypot(dx,dz,width)
    const prev=field.find(v=>v.sound===sound)
    if(!prev)field.push({sound,weight,pan})
    else if(sound==='fire'){
      prev.pan=(prev.pan*prev.weight+pan*weight)/(prev.weight+weight)
      prev.weight=Math.max(prev.weight,weight)
    }else if(prev.weight<weight)Object.assign(prev,{weight,pan})
  }
  const site=nearest(listener,soundSites,.64)
  let sheltered=0
  if(site){
    const u=1000*(x-site.x),v=1000*(z-site.z)
    function source(sound:Sound,xm:number,zm:number,inner:number,outer:number,gain:number,above=0){
      const d=Math.hypot(u-xm,v-zm,(altitude-above)*.72)
      add(sound,smooth(outer,inner,d)*gain,xm-u,zm-v,inner*.6)
    }
    if(listener.structures)switch(site.id){
      case 'hobbiton':
        source('fire',-50,-144.61,2,15,1.12)
        if(Math.abs(u+50)<5&&v> -146&&v< -132&&altitude<5)sheltered=.91
        break
      case 'rivendell':
        source('fire',0,hallZ-9.16,4.23,36,1.08)
        if(Math.abs(u)<19.8&&Math.abs(v-hallZ)<12.6&&altitude<25)sheltered=.87
        break
      case 'edoras':{
        const inside=Math.abs(u)<14.2&&Math.abs(v)<24.5&&altitude<23
        source('fire',0,Math.max(-4.6,Math.min(4.6,v)),5,32,inside?1.14:.33)
        if(inside)sheltered=.934
        // The open spring follows the stone channel beside the hill road.
        for(let j=2;j<goldenRoad[0].points.length;j++){
          const p=(i:number)=>({x:goldenRoad[0].points[i][0]+6.38,z:goldenRoad[0].points[i][1]})
          const q=closest(p(j-1),p(j),{x:u,z:v})
          source('water',q.x,q.z,1.2,15.62,.632)
        }
        break
      }
      case 'caras-galadhon':
        if(altitude<89){
          add('wind',.14+.36*smooth(5,37,altitude))
          sheltered=.41
        }
        break
      case 'erebor':
        if(Math.abs(u)<39&&v<13&&v> -153&&altitude<43){
          sheltered=.984
          add('cavern',.69)
          source('water',riverX,Math.max(v,-144),4,33,.97)
          for(const side of [-1,1])source('fire',side*6.8,-136,4,21,.85)
        }
        break
      case 'moria':
        if(Math.abs(u)<59&&v<180&&v> -222&&altitude<63){
          sheltered=1
          add('cavern',.83)
          if(v> -165)for(let j=0;j<12;j+=2)for(const s of [-1,1])source('fire',s*10.5,bayZ(j),4,24,.86)
        }
        break
      case 'minas-tirith':
        source('water',25,0,5.6,33,.99,whiteFloor(6)+1.5)
        break
      case 'barad-dur':case 'black-gate':
        for(const p of site.id==='barad-dur'?towerFires:gateFires)
          source('fire',p.x,p.z,5,26,.98,p.y)
        break
      case 'mount-doom':
        source('fire',474,0,19,133,1.14)
        if(u>395&&u<565&&Math.abs(v)<16){add('cavern',.64);sheltered=.97}
        break
    }
  }
  const exposed=1-sheltered
  if(!exposed)return field
  const area=world.environment(x,z,h)
  const p=corridor(x,z,true,.148)
  if(p){
    const bank=Math.max(0,p.distance-p.half)
    const reach=.055+Math.min(.093,p.half*1.8)
    add('water',.87*exposed*smooth(reach,.002,bank)*smooth(131,12,altitude),
      (p.x-x)*1000,(p.z-z)*1000,Math.max(4,p.half*945))
  }
  if(!area.ash&&(site?.kind==='harbour'||site?.id==='lake-town'||area.biome==='Open water'||h<=13)){
    let beach:Point|undefined
    if(area.biome==='Open water'&&!p)beach=listener
    else for(const r of [.032,.086,.16]){
      if(beach)break
      for(let j=0;j<8;j++){
        const a=Math.PI*j/4,q={x:x+Math.cos(a)*r,z:z+Math.sin(a)*r}
        if(!inWorld(q))continue
        const ground=world.height(q.x,q.z)
        if(world.environment(q.x,q.z,ground).biome==='Open water'&&!corridor(q.x,q.z,true)){
          beach=q;break
        }
      }
    }
    if(beach)add('coast',.87*exposed*smooth(.214,.008,distance(listener,beach)),(beach.x-x)*1000,(beach.z-z)*1000,93)
  }
  const day=smooth(4.9,6.8,hours)*smooth(20.17,17.93,hours)
  const leafy=site?.style==='shire'||site?.style==='elven'||site?.style==='mallorn'
  const trees=leafy?Math.max(.68,area.tree):area.tree
  if(!area.ash&&h>0&&h<1700)add('forest',.79*exposed*day*smooth(.07,.54,trees)*smooth(186,12,altitude))
  const shelter=smooth(.04,.56,Math.max(0,...field.map(v=>v.weight)))
  add('wind',exposed*(.49-.295*shelter)*(1+smooth(8,195,altitude)*.38))
  return field.sort((a,b)=>b.weight-a.weight).slice(0,3)
}
