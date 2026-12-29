import { home } from '../view/navigation'
import { descriptions,details,isFeature, type DetailKind } from '../world/details'
import { DEG, distance } from '../world/math'
import { obstructed } from '../world/motion'
import { buildSites, type Patch } from '../world/refinement'
import { bank, planSite } from '../world/settlement'
import { deck } from '../world/surfaces'
import type { World } from '../world/terrain'

const labels:Record<DetailKind,string>={...descriptions,lantern:'Road lantern',brazier:'Brazier',trough:'Trough',
  garden:'Flower bed',bench:'Bench',goods:'Market goods',boulder:'Boulders',fern:'Fern bed',buoy:'Buoy'}

/** Aim at new objects from the free side, looking across the street.
 * Compute just once while the new patch is mounted, then keep the identical
 * camera for both versions. Distances inside the plan are in metres. */
export function inspections(world:World,patch:Patch,width:number,height:number,since=0){
  const site=buildSites([patch]).find(s=>s.id===patch.id)!
  const plan=planSite(site)
  const h=Math.max(0,world.height(site.x,site.z))
  const water=world.environment(site.x,site.z,h).biome==='Open water'
  const objects=details(plan,water)
  const fresh=objects.filter(o=>o.pass>since).sort((a,b)=>b.pass-a.pass)
  const sample=world.sampler(site.x-.85,site.z-.85,1.7)
  const ground=(x:number,z:number)=>Math.max(0,sample(site.x+x*.001,site.z+z*.001))-h
  const mobile=width<=740&&height>610
  const picks=[]
  const kinds=new Set<DetailKind>()
  const candidates=[...fresh.filter(isFeature),...fresh.filter(o=>!isFeature(o)).sort((a,b)=>Math.hypot(a.x,a.z)-Math.hypot(b.x,b.z))]
  for(const a of candidates){
    if(kinds.has(a.kind))continue
    const level=ground(a.x,a.z)
    const floor=deck(plan,a.x,a.z,level,ground)
    const stilt=Math.max(0,floor-level)
    const scale=(isFeature(a)?13:9)*a.scale+stilt*3
    const range=scale*(mobile?1.21:1)
    const pitch=(mobile?32:stilt>0?29:18)*DEG
    let winner:ReturnType<typeof frame>|undefined
    function frame(turn:number){
      const heading=-a.yaw+turn
      const sin=Math.sin(heading),cos=Math.cos(heading)
      const shift=mobile?0:Math.min(.31,194/height)*range
      const pad=mobile?range*.44:0
      const dx=a.x-cos*shift-sin*pad,dz=a.z-sin*shift+cos*pad
      const back=range*Math.cos(pitch)
      const ex=dx-sin*back,ez=dz+cos*back
      const y=ground(dx,dz)+range*Math.sin(pitch)
      if(y-floor<1.22)return
      let cost=Math.abs(turn)*.57
      for(let i=1;i<=8;i++){
        const f=i/8,x=a.x+(ex-a.x)*f,z=a.z+(ez-a.z)*f
        // A bridge may be well above the ground next to the camera.
        const terrain=ground(x,z),surface=deck(plan,x,z,terrain,ground)
        if(obstructed(plan,x,z)||surface+(surface>Math.max(floor,terrain)+.2?1.51:.53)>floor+1+(y-floor-1)*f)return
        if(bank(site,x,z)<0&&plan.bridges.length)cost+=1
        if(i>=3&&objects.some(o=>o!==a&&distance({x,z},o)<(isFeature(o)?2.45:1.06)*o.scale))cost+=1.9
      }
      const walkX=a.x-sin*scale*.48,walkZ=a.z+cos*scale*.48
      const walkLevel=ground(walkX,walkZ)
      const safe=!water&&!obstructed(plan,walkX,walkZ)&&bank(site,walkX,walkZ)>.48
        &&Math.abs(deck(plan,walkX,walkZ,walkLevel,ground)-floor)<2.6
      return {cost:cost+(safe?0:2.4),label:labels[a.kind],kind:a.kind,
        view:{...home,x:site.x+dx*.001,z:site.z+dz*.001,heading,pitch,range:range*.001},
        walk:safe?{x:site.x+walkX*.001,z:site.z+walkZ*.001,heading}:undefined}
    }
    for(const angle of [.23,-.27,0,.72,-.79,1.47,-1.41,Math.PI]){
      const view=frame(angle)
      if(view&&(!winner||view.cost<winner.cost))winner=view
      if(winner&&winner.cost<.27)break
    }
    if(winner){
      picks.push(winner)
      kinds.add(a.kind)
    }
    if(picks.length===5)break
  }
  return picks
}
export type Inspection=ReturnType<typeof inspections>[number]
