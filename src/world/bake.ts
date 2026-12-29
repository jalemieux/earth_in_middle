import { farmWindow, cultivateMask, cropTypes } from './countryside'
import { interiors } from './interiors'
import { details } from './details'
import { inWorld, metadata, places, regions, SIZE } from './catalog'
import { clamp, distance, smooth, type Point } from './math'
import { neighbourhood } from './community'
import { network, spring, type Segment } from './network'
import { planSite } from './settlement'
import { type World } from './terrain'

export const landscapeSides=[505,1009,2017,4033] as const

/** Select the nearest complete square at the edge of the mapped world. */
export function bounds(centre:Point,width:number,side:number) {
  if(!inWorld(centre)||!Number.isFinite(width)||width<.1||width>150||
    !landscapeSides.some(v=>v===side))throw Error('Use a width from 0.1 to 150 km and a valid Landscape grid size.')
  const x=clamp(centre.x-width/2,0,SIZE-width)
  const z=clamp(centre.z-width/2,0,SIZE-width)
  return {x,z,width,side,step:width/(side-1),centre:{x:x+width/2,z:z+width/2}}
}
type Window=ReturnType<typeof bounds>
/** Rasterise a stroke with round joins into an unsigned byte weightmap. */
function paint(target:Uint8Array,w:Window,{a,b,w0,w1}:Segment) {
  const {x,z,step,side}=w
  const dx=b.x-a.x,dz=b.z-a.z,l2=dx*dx+dz*dz||1
  const r=Math.max(w0,w1)+step
  const left=Math.max(0,Math.floor((Math.min(a.x,b.x)-x-r)/step))
  const top=Math.max(0,Math.floor((Math.min(a.z,b.z)-z-r)/step))
  const right=Math.min(side-1,Math.ceil((Math.max(a.x,b.x)-x+r)/step))
  const bottom=Math.min(side-1,Math.ceil((Math.max(a.z,b.z)-z+r)/step))
  for(let j=top;j<=bottom;j++)for(let i=left;i<=right;i++) {
    const px=x+i*step-a.x,pz=z+j*step-a.z
    const f=clamp((px*dx+pz*dz)/l2)
    const d=Math.hypot(px-f*dx,pz-f*dz)-(w0+(w1-w0)*f)
    const k=j*side+i
    target[k]=Math.max(target[k],Math.round(255*smooth(step*.68,-step*.68,d)))
  }
}

/** Bake a portable landscape independent of the active view and renderer. */
export async function bake(world:World,centre:Point,width=2.016,side=1009) {
  const w=bounds(centre,width,side),n=side*side
  const x=w.x,z=w.z
  await world.focus(w.centre,2,width/2+4)
  const terrain=world.sampler(x,z,width,w.step)
  let low=Infinity,high=-Infinity
  const heights=new Float32Array(n)
  const agriculture=farmWindow(world,w.centre,width)
  const inspect=cultivateMask(agriculture)
  const crops=new Uint8Array(n)
  const trees=new Uint8Array(n),rivers=new Uint8Array(n),roads=new Uint8Array(n)
  const intersects=(p:Point,r=0)=>p.x+r>=x&&p.x<=x+width+r&&p.z+r>=z&&p.z<=z+width+r
  const sites=world.sites.filter(s=>intersects(s,s.radius))
  for(let j=0;j<side;j++)for(let i=0;i<side;i++) {
    const k=j*side+i,px=x+w.step*i,pz=z+w.step*j
    const h=terrain(px,pz)
    if(!Number.isFinite(h))throw Error('Landscape generation produced an invalid elevation.')
    heights[k]=h
    low=Math.min(low,h);high=Math.max(high,h)
    const env=world.environment(px,pz,h)
    let cover=env.tree
    for(const s of sites) {
      const d=Math.hypot(s.x-px,s.z-pz)
      if(d>=s.radius)continue
      const t=smooth(s.radius,s.radius*.48,d)
      if(s.feature==='grove')cover=Math.max(cover,.47*t)
      if(s.id==='rivendell')cover=Math.max(cover,.52*t)
      if(s.id==='hobbiton')cover=Math.max(cover,.3*t)
      cover*=1+(s.trees-1)*t
    }
    const land=inspect(px,pz)
    if(land){
      cover=0
      if(land!=='yard')crops[k]=Math.round((cropTypes.indexOf(land)+1)*255/7)
    }
    trees[k]=env.biome==='Open water'||h<.13||h>2750||env.ash||env.celsius< -9?0:Math.round(clamp(cover)*255)
  }
  const datum=Math.round((low+high)/2)
  const zScale=Math.max(.1,Math.ceil(Math.max(high-datum,datum-low)*12800/32767*10)/10)
  const metresPerCode=zScale/12800
  const elevations=new Uint8Array(n*2)
  const view=new DataView(elevations.buffer)
  for(let i=0;i<n;i++) {
    const quant=Math.round((heights[i]-datum)/metresPerCode)+32768
    if(quant<0||quant>65535)throw Error('Elevation outside Landscape range.')
    view.setUint16(i*2,quant,true)
  }
  const lines=[...network(w.centre.x,w.centre.z,width/2)]
  for(const s of sites)lines.push(...spring(s))
  for(const {track,id} of agriculture)if(track.length===2)lines.push({a:track[0],b:track[1],w0:.00165,w1:.00165,river:false,id})
  const vectors=lines.filter(({a,b,w0,w1})=>{
    const r=Math.max(w0,w1)
    return Math.min(a.x,b.x)-r<=x+width&&Math.min(a.z,b.z)-r<=z+width&&Math.max(a.x,b.x)+r>=x&&Math.max(a.z,b.z)+r>=z
  })
  for(const s of vectors)paint(s.river?rivers:roads,w,s)
  const plans=sites.filter(s=>intersects(s,s.extent)).map(site=>{
    const plan=planSite(site)
    const origin={xMetres:(site.x-w.centre.x)*1000,yMetres:Math.max(0,terrain(site.x,site.z))-datum,zMetres:(site.z-w.centre.z)*1000}
    const absolute=(p:Point)=>({x:site.x+p.x/1000,z:site.z+p.z/1000})
    for(const lane of plan.lanes) {
      for(let i=1;i<lane.points.length;i++){
        const a=absolute(lane.points[i-1]),b=absolute(lane.points[i])
        paint(roads,w,{a,b,w0:lane.width/2000,w1:lane.width/2000,river:false,id:site.id})
      }
    }
    const buildings=plan.buildings.map(b=>{
      const p=absolute(b)
      return {...b,floorMetres:b.floor??Math.max(0,terrain(p.x,p.z))-datum-origin.yMetres}
    })
    const water=world.environment(site.x,site.z,origin.yMetres+datum).biome==='Open water'
    const {people,...streets}=neighbourhood(plan)
    return {...plan,origin,interior:interiors[site.id],buildings,residents:people,streets,water,details:details(plan,water)}
  })
  for(let i=0;i<n;i++)if(roads[i]>80||rivers[i]>80)trees[i]=0
  const manifest={
    world:metadata.id,version:metadata.version,epoch:metadata.epoch,seed:metadata.seed,
    source:metadata.terrain.credit,sourceURL:metadata.terrain.source,license:'https://creativecommons.org/licenses/by/4.0/',
    changes:'Resampled, re-scaled, regraded and combined with local procedural detail.',
    window:w,grid:metadata.coordinates,
    heights:{file:'height.r16',type:'unsigned 16-bit little endian',rows:'north to south',columns:'west to east',
      minMetres:low,maxMetres:high,datumMetres:datum,metresPerCode,decode:'datumMetres + (sample - 32768) * metresPerCode'},
    unreal:{scaleXY:w.step*100000,scaleZ:zScale,locationZcm:0,
      note:'The origin of this local level is the centre of the heightfield at datumMetres. For absolute elevations move landscape and all meshes up by datumMetres * 100 cm.'},
    agricultureFile:'farms.json',
    cropCodes:Object.fromEntries(cropTypes.map((type,i)=>[Math.round((i+1)*255/7),type])),
    weights:{crops:'crops.r8',roads:'roads.r8',rivers:'rivers.r8',treeCover:'trees.r8',type:'unsigned 8-bit masks, same window and row order as height'},
    vectors:'Segment ends in world km. w0 and w1 are half-widths in km. Some end points lie outside the crop.',
    localUnits:'Plan origins in metres relative to window centre and height datum. Buildings, paths and resident routes in site-local metres, east X, up Y, south Z. Rotations in radians.',
    patches:world.patches.filter(p=>distance(w.centre,p)<=p.radius+width*.708),
    places:places.filter(p=>intersects(p)),regions:regions.filter(p=>intersects(p,Math.max(p.rx!,p.rz!))),
    vectorsFile:'vectors.json',sitesFile:'sites.json',
  }
  return {manifest,plans,vectors,heights,elevations,roads,rivers,trees,crops,agriculture}
}
export type LandscapeData=Awaited<ReturnType<typeof bake>>
