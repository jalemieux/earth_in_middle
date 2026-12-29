import { inWorld } from './catalog'
import { details, isFeature } from './details'
import { distance, TAU } from './math'
import { obstructed } from './motion'
import { bank, laneDistance, type Plan } from './settlement'
import type { World } from './terrain'

/** Compare identical underlying data with and without this overlay. Samples on
 * both sides catch a hard clip at the requested radius. All distances in the
 * site plan are metres, projected terrain coordinates are in kilometres. */
export function validateRegion(world:World,candidate:World,plan:Plan,water:boolean) {
  const p=plan.site
  const original=world.snapshot(world.patches.filter(v=>v.id!==p.id))
  const extent=Math.max(p.radius,original.sites.find(s=>s.id===p.id)?.radius??0)
  const before=original.sampler(p.x-extent-.01,p.z-extent-.01,extent*2+.02)
  const after=candidate.sampler(p.x-extent-.01,p.z-extent-.01,extent*2+.02)
  let edgeSamples=0,maxDiff=0
  for(let j=0;j<32;j++)for(const r of [extent-.00025,extent,extent+.00025]){
    const a=TAU*j/32
    const x=p.x+Math.sin(a)*r,z=p.z+Math.cos(a)*r
    if(!inWorld({x,z}))continue
    maxDiff=Math.max(maxDiff,Math.abs(before(x,z)-after(x,z)))
    edgeSamples++
  }
  if(!edgeSamples||!Number.isFinite(maxDiff))throw Error('Invalid terrain at the region boundary.')
  const props=details(plan,water)
  const features=props.filter(isFeature)
  const conflicts:number[]=[]
  for(const [i,q] of features.entries()) {
    if(!Number.isFinite(q.x+q.z+q.yaw+q.scale)||q.scale<=0)throw Error('Invalid local feature dimensions.')
    if(obstructed(plan,q.x,q.z)||bank(p,q.x,q.z)<2.8||laneDistance(q,plan.lanes)<2.8||
      features.some((other,j)=>j!==i&&distance(other,q)<5.4))conflicts.push(q.seed)
  }
  return {edgeSamples,edgeRadiusKm:extent,edgeDifferenceMM:Math.round(1000*maxDiff),
    localDetails:props.length,features:features.length,conflicts}
}
