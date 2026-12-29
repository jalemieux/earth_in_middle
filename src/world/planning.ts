import references from '../../data/references.json'
import { getPlace, index, metadata, places, regionAt, ways } from './catalog'
import { clamp, distance, type Point } from './math'
import { network } from './network'
import { basePatch, buildSites, validatePatch, type Patch, type Theme } from './refinement'
import { planSite } from './settlement'
import { validateRegion } from './validation'
import type { World } from './terrain'

/** The planner sees stored geography and locally curated reference notes. Text
 * completion is advisory and is never evaluated as a command or geometry program. */
export function research(world:World,p:Patch) {
  const area=regionAt(p),place=p.place?getPlace(p.place):undefined
  const nearby=places.filter(v=>distance(v,p)<Math.max(p.radius,8)&&p.id!==v.id)
    .sort((a,b)=>distance(a,p)-distance(b,p)).slice(0,8)
  const sources=references.filter(s=>s.place===p.id||nearby.some(v=>v.id===s.place))
  const lines=network(p.x,p.z,Math.min(15,p.radius))
  const features=new Set([...lines].map(v=>v.id))
  const nearWays=ways.filter(w=>features.has(w.id)).map(w=>w.name)
  const h=world.height(p.x,p.z)
  const env=world.environment(p.x,p.z,h)
  const heights=[]
  const sample=world.sampler(p.x-p.radius,p.z-p.radius,p.radius*2)
  for(let i=-5;i<=5;i++)for(let j=-5;j<=5;j++) {
    if(i*i+j*j>25)continue
    heights.push(sample(p.x+i*.2*p.radius,p.z+j*.2*p.radius))
  }
  const low=Math.round(Math.min(...heights)),high=Math.round(Math.max(...heights))
  const context=[
    p.name,place?.description,area.name,area.description,'Architecture '+p.culture,
    Math.round(h)+' m at centre, '+env.biome+' at '+env.celsius+' C',
    p.radius+' km radius, elevations '+low+' to '+high+' m',
    'Nearby '+[...nearby.map(v=>v.name),...nearWays].join(', '),
    'Current layout '+p.layout+' and landmark '+p.feature,
    ...sources.map(r=>r.notes),
  ].filter(Boolean).join('. ')
  return {context,sources,nearWays,low,high,biome:env.biome,elevation:h}
}
export type Proposal=Pick<Patch,'feature'|'layout'|'trees'|'buildings'|'relief'>&{theme?:Theme}
export const automaticRequest='Add a visible layer of local detail appropriate to this place. Preserve all existing buildings, paths, landmarks, land use and culture. Keep wild areas wild.'
export function allowedThemes(world:World,p:Patch):Theme[]{
  const h=world.height(p.x,p.z),env=world.environment(p.x,p.z,h)
  if(p.id==='lake-town'||p.place&&getPlace(p.place).kind==='harbour')return ['coast','market','craft','light']
  if(env.biome==='Open water')return ['water']
  if(p.id==='moria'||p.id==='erebor'||p.id==='isengard')return ['light','stone','craft']
  if(p.feature==='volcano'||env.ash||h>2540||env.celsius< -6||p.culture==='dark')return p.buildings?['stone','light','craft']:['stone']
  if(!p.buildings)return p.trees>0&&env.moisture>.33?['woodland','stone']:['stone']
  if(p.culture==='mallorn'||p.culture==='elven')return ['garden','light','woodland']
  if(p.place&&getPlace(p.place).kind==='ruin')return ['stone','woodland']
  if(p.culture==='shire')return ['garden','market','craft','light']
  if(p.culture==='rohan')return ['craft','market','light']
  return ['market','craft','garden','light']
}
export function nextThemes(world:World,p:Patch){
  const all=allowedThemes(world,p)
  const unused=all.filter(theme=>!p.themes?.includes(theme))
  return unused.length?unused:all
}
/** Resolve unambiguous numbers and constraints explicitly. The model handles
 * the rest of the description. The model has no write access to IDs, anchors or seeds. */
export function applyProposal(p:Patch,request:string,proposal:Proposal) {
  const {feature,layout,trees,buildings,relief}=proposal
  const draft=validatePatch({...p,feature,layout,trees,buildings,relief})
  const s=request.toLowerCase()
  const radius=s.match(/(\d+(?:\.\d+)?)\s*(km|kilomet(?:res|ers)|mi\b|miles)/)
  if(radius)draft.radius=clamp(Math.round(Number(radius[1])*(radius[2].startsWith('mi')?1.609344:1)),1,75)
  if(/terrace/.test(s))draft.layout='terraces'
  else if(/circular|concentric|\brings?\b/.test(s))draft.layout='rings'
  else if(/lanes|winding streets/.test(s))draft.layout='lanes'
  if(/waterfalls?|cascades?/.test(s))draft.feature='waterfall'
  else if(/tent|camp\b/.test(s)){draft.feature='camp';draft.buildings=Math.max(.35,draft.buildings)}
  else if(/fortress|citadel|castle/.test(s))draft.feature='citadel'
  else if(/garden/.test(s))draft.feature='garden'
  else if(/grove/.test(s))draft.feature='grove'
  if(/(without|no|remove all|zero) (any )?(trees|woods|forest|vegetation)/.test(s))draft.trees=0
  else if(/dense (forest|trees)|thick woodland/.test(s))draft.trees=Math.max(1.55,draft.trees)
  if(/(without|no|remove all|zero) (any )?(houses|buildings|settlement|structures)/.test(s))draft.buildings=0
  else if(/(handful of|few|scattered|sparse) (houses|homes|buildings|tents)/.test(s))draft.buildings=.35
  if(/preserve|retain|keep.+(?:geography|terrain)/.test(s))draft.relief=p.relief
  if(!/flat|less relief|smooth (?:ground|terrain)/.test(s)&&draft.relief===0)draft.relief=p.relief
  if(p.place) {
    const original=basePatch(getPlace(p.place))
    if(original.feature!=='none'&&draft.feature==='none')draft.feature=original.feature
    if(p.id==='mount-doom')Object.assign(draft,{feature:'volcano',trees:0,buildings:0})
    if(p.id==='rivendell'&&original.feature==='waterfall'&&!/remove.+waterfall/.test(s))draft.feature='waterfall'
  }
  if(/detail|fidelity|refine/.test(s)) {
    if(!/flat|smooth|preserve|retain|keep/.test(s))draft.relief=Math.max(1.26,p.relief,draft.relief)
    if(p.buildings&&!/no buildings|fewer|without/.test(s))draft.buildings=Math.max(p.buildings,draft.buildings)
  }
  return validatePatch(draft)
}
/** Review is deliberately about constraints that can be checked in a geographic
 * model. Prose fidelity and the aesthetic result still need a human preview. */
export function review(world:World,input:Patch) {
  const p=validatePatch(input)
  const patchSet=[...world.patches.filter(t=>t.id!==p.id),p]
  const s=buildSites(patchSet).find(q=>q.id===p.id)!
  const layout=planSite(s)
  const candidate=world.snapshot(patchSet)
  const report=research(candidate,p)
  const checks=validateRegion(world,candidate,layout,report.biome==='Open water')
  const warnings:string[]=[]
  if(checks.edgeDifferenceMM>5)warnings.push('The estimated elevation at the edge changes by up to '+(checks.edgeDifferenceMM/1000).toFixed(2)+' m.')
  if(checks.conflicts.length)warnings.push('Check the spacing of '+checks.conflicts.length+' new features in the preview.')
  if(report.elevation<=0&&p.buildings>0&&s.id!=='lake-town')warnings.push('The centre is on water. Buildings here may need an island or a dock.')
  if(layout.buildings.some(b=>!Number.isFinite(b.width+b.depth+b.yaw+b.x+b.z)))throw Error('Invalid building plan.')
  if(report.high-report.low>1200)warnings.push('Steep terrain. Check transitions to the surrounding mountains in the preview.')
  const neighbour=world.sites.find(q=>q.id!==p.id&&distance(q,p)<q.extent+s.extent)
  if(neighbour)warnings.push('This overlaps '+neighbour.name+'. The viewer loads the closest settlement.')
  if(p.place&&p.feature==='volcano'&&p.id!=='mount-doom')warnings.push('A volcanic crater would change this named place significantly.')
  return {
    world:metadata.id,version:metadata.version,patch:p,review:{
      sources:report.sources,nearWays:report.nearWays,elevation:Math.round(report.elevation),low:report.low,high:report.high,
      biome:report.biome,style:s.style,buildings:layout.buildings.length,bridges:layout.bridges.length,
      landmark:layout.landmark,lanes:layout.lanes.length,checks,warnings
    }
  }
}
export function locationFor(p:Point) {
  return places.find(s=>Math.abs(s.x-p.x)<.0001&&Math.abs(s.z-p.z)<.0001&&index.has(s.id))
}

/** One click deepens the existing plan. The model may suggest density, but the
 * climate, water, type of settlement and protected landmark always take priority.
 * The same policy works offline if no local language model is installed. */
export function automaticDetail(world:World,base:Patch,proposal?:Proposal) {
  if(base.detail===3)return validatePatch(base)
  const p={...base,detail:Math.min(3,(base.detail??0)+1)}
  const allowed=nextThemes(world,base)
  const theme=proposal?.theme&&allowed.includes(proposal.theme)?proposal.theme:allowed[0]
  p.themes=[...(base.themes??[]),theme]
  const h=world.height(p.x,p.z)
  const env=world.environment(p.x,p.z,h)
  const settled=base.buildings>0
  const barren=h>2540||env.ash||env.celsius<-6||env.biome==='Open water'||base.feature==='volcano'
  const planted=!barren&&base.trees>0
  const pasture=base.culture==='rohan'||base.culture==='gondor'||base.culture==='harad'
  // Never transplant villages into the wilderness, or forests onto fields of ash.
  // Keep the complete existing street and building plan. Physical additions
  // are placed in its unoccupied spaces by the independent detail layers.
  if(planted){
    const factor=pasture?.17:.52
    p.trees=Math.min(2,Math.max(base.trees+factor,Math.min(base.trees+factor*1.3,proposal?.trees??0)))
  }
  if(!settled&&!barren&&!pasture&&env.moisture>.47&&env.tree>.27&&base.feature==='none')p.feature='grove'
  if(env.biome!=='Open water')p.relief=Math.min(2,Math.max(base.relief+.23,Math.min(base.relief+.34,proposal?.relief??0)))
  return validatePatch(p)
}
