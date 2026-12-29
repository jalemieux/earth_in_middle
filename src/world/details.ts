import { onPier, portPoint } from './ports'
import { random, TAU, distance, samplePath, bearing, length } from './math'
import { laneDistance, bank, type Plan } from './settlement'
import type { Theme } from './refinement'
import { obstructed } from './motion'
import { roadOffset } from './orodruin'

export type FeatureKind='arbour'|'stall'|'workshop'|'basalt'|'deadwood'|'fishrack'|'standard'|'mooring'
export type DetailKind=FeatureKind|'lantern'|'garden'|'goods'|'trough'|'bench'|'boulder'|'fern'|'brazier'|'buoy'
export type Detail={kind:DetailKind;x:number;z:number;yaw:number;scale:number;seed:number;pass:number}
const featured:Record<Theme,FeatureKind>={
  garden:'arbour',market:'stall',craft:'workshop',stone:'basalt',woodland:'deadwood',
  coast:'fishrack',light:'standard',water:'mooring'
}
export const descriptions:Record<FeatureKind,string>={
  arbour:'Garden arbour',stall:'Market stall',workshop:'Workshop',basalt:'Rock outcrop',
  deadwood:'Fallen tree',fishrack:'Fishing gear',standard:'Lantern post',mooring:'Mooring buoy'
}
export const isFeature=(o:Detail):o is Detail&{kind:FeatureKind}=>Object.hasOwn(descriptions,o.kind)

/** Reserve space by roads and on quays. The stored theme chooses the
 * architecture. It cannot specify arbitrary coordinates or displace a house. */
function placeFeatures(plan:Plan,pass:number,theme:Theme,prior:Detail[]){
  const kind=featured[theme],site=plan.site,tag=plan.landmark
  const rng=random(site.seed+71693+pass*3001)
  const candidates:Detail[]=[]
  const put=(x:number,z:number,yaw:number)=>{
    if(site.id==='edoras'&&(Math.hypot(x,z)>212||Math.hypot(x,z)<46||z<0&&Math.abs(x)<19))return
    if(Math.hypot(x,z)>638||bank(site,x,z)<3||laneDistance({x,z},plan.lanes)<2.85)return
    if(tag==='caldera'&&(x<580||roadOffset(x,z)<8))return
    if(tag==='greatFalls'&&Math.abs(x)<385)return
    if(tag==='whiteCity'&&x<419||tag==='orthanc'&&Math.hypot(x,z)<52)return
    if(tag==='sanctuary'&&(z< -82||z>164||Math.abs(x)<45&&z<3||bank(site,x,z)<11||z< -37&&Math.abs(x)<146))return
    if(plan.trees.some(t=>distance(t,{x,z})<7))return
    if(tag==='mallorn'&&(Math.hypot(x,z)<26||Math.abs(Math.hypot(x,z)-174)<24))return
    if(tag==='dwarfGate'&&(z<53||Math.abs(x)<7||x>6&&x<58))return
    if(tag==='greatHall'&&(Math.abs(x)>52||Math.abs(z)>155))return
    if(tag==='docks'&&!onPier(plan.port!,x,z,-2.3))return
    if(tag==='havens'&&portPoint(x,z,-plan.port!.yaw).x< -77&&!onPier(plan.port!,x,z,-2.2))return
    if(plan.buildings.some(b=>distance(b,{x,z})<Math.max(b.depth,b.width)*.71+3.75))return
    if(prior.some(b=>distance(b,{x,z})<4.5+b.scale))return
    for(const dx of [-2,0,2])for(const dz of [-2,0,2])if(obstructed(plan,x+dx,z+dz))return
    candidates.push({kind,x,z,yaw,scale:.9+.17*rng(),seed:Math.floor(rng()*2147483647),pass})
  }
  for(const lane of plan.lanes){
    const d=length(lane.points)
    for(let i=9+17*rng();i<d-5;i+=17){
      const a=samplePath(lane.points,i),b=samplePath(lane.points,i+1),angle=bearing(a,b)
      for(const sign of [-1,1]){
        const gap=sign*(lane.width*.5+4.4+rng())
        put(a.x+Math.cos(angle)*gap,a.z+Math.sin(angle)*gap,-angle-sign*Math.PI*.5)
      }
    }
  }
  if(tag==='greatHall')for(const side of [-1,1])for(let j=0;j<18;j++)put(30*side,-141+j*16,-side*Math.PI*.5)
  if(candidates.length<12)for(let j=0;j<104;j++){
    const a=TAU*rng(),d=32+rng()*142
    if(tag==='caldera')put(607+rng()*24,rng()*82-41,a)
    else if(tag==='greatFalls')put((385+rng()*76)*(j%2?-1:1),124+rng()*235,a)
    else put(Math.cos(a)*d,Math.sin(a)*d,a)
  }
  const score=(q:Detail)=>Math.hypot(q.x,q.z-41)+q.seed%37
  candidates.sort((a,b)=>score(a)-score(b))
  const count=kind==='workshop'?3:kind==='standard'||kind==='basalt'?10:6
  let added=0
  for(const q of candidates){
    if(prior.some(p=>isFeature(p)&&distance(p,q)<12))continue
    prior.push(q)
    if(++added>=count)break
  }
}

/** Place small objects in metres. Each higher pass retains the objects from
 * earlier passes. Use the resulting plan in both the viewer and the asset bake. */
export function details(plan:Plan,water=false) {
  const {site}=plan
  const objects:Detail[]=[]
  if(!site.detail)return objects
  const dark=site.style==='dark'||site.style==='isengard'
  const rural=site.style==='shire'||site.style==='rohan'||site.style==='eriador'
  const wild=!plan.buildings.length&&!plan.lanes.length
  const rng=random(site.seed+3811)
  let pass=0
  function put(kind:DetailKind,x:number,z:number,yaw:number,scale:number) {
    if(site.id==='edoras'&&(Math.hypot(x,z)>222||Math.hypot(x,z)<42||z<0&&Math.abs(x)<16))return
    if(plan.port){
      const p=portPoint(x,z,-plan.port.yaw)
      if((site.id==='lake-town'?x> -245:p.x< -95)&&!onPier(plan.port,x,z,-.72))return
    }
    if(bank(site,x,z)<1&&!water)return
    if(obstructed(plan,x,z))return
    if(objects.some(o=>(o.x-x)**2+(o.z-z)**2<(isFeature(o)?(3.1+scale)**2:kind==='boulder'?4:2)))return
    objects.push({kind,x,z,yaw,scale,seed:Math.floor(rng()*2147483647),pass})
  }
  for(pass=1;pass<=site.detail;pass++) {
    const theme=site.themes?.[pass-1-(site.detail-site.themes.length)]
    if(theme)placeFeatures(plan,pass,theme,objects)
    for(const b of plan.buildings) {
      if(b.type==='townhouse'||b.type==='ruin'||b.type==='treehouse')continue
      for(const side of [-1,1]) {
        const lateral=side*(b.width*(.28+(pass-1)*.15)+rng()*.85)
        const front=(b.type==='smial'?b.width*.39:b.depth*.5)+2.8+(pass-1)*1.76
        const x=b.x+Math.sin(b.yaw)*front+Math.cos(b.yaw)*lateral
        const z=b.z+Math.cos(b.yaw)*front-Math.sin(b.yaw)*lateral
        if(laneDistance({x,z},plan.lanes)<.7)continue
        if(plan.buildings.some(h=>h!==b&&distance(h,{x,z})<h.width*.71))continue
        const kind=dark?'brazier':b.type==='pavilion'||rural&&side===1?'garden':side===1?'goods':rng()<.33?'bench':'goods'
        put(kind,x,z,b.yaw,.83+rng()*.35)
      }
    }
    if(!water||site.id==='lake-town')for(const lane of plan.lanes) {
      const d=length(lane.points)
      const step=pass===1?39:52
      for(let i=4+rng()*step;i<d;i+=step) {
        const p=samplePath(lane.points,i),q=samplePath(lane.points,i+1)
        const angle=bearing(p,q)
        const side=rng()>.5?1:-1,w=side*(lane.width*.5+1.05)
        const x=p.x+Math.cos(angle)*w,z=p.z+Math.sin(angle)*w
        if(plan.buildings.some(b=>distance({x,z},b)<b.width*.8)||laneDistance({x,z},plan.lanes)<.2)continue
        if(plan.landmark==='whiteCity'&&x<422)continue
        if(plan.landmark==='orthanc'&&Math.hypot(x,z)<28)continue
        if(plan.landmark==='docks'&&(Math.abs(x)>128||Math.abs(z)>125))continue
        if(plan.landmark==='caldera'||plan.landmark==='pillars')continue
        put(dark||plan.landmark==='greatHall'?'brazier':pass===1?'lantern':rng()<.49?'bench':rural?'trough':'garden',
          x,z,-angle-side*Math.PI*.5,.91+rng()*.28)
      }
    }
    const rock=dark||site.style==='stone'||site.trees===0||site.feature==='volcano'
    const extent=plan.landmark==='whiteCity'?630:site.id==='isengard'?480:310
    for(let i=0;i<(wild?240:140);i++) {
      const angle=rng()*TAU,r=Math.sqrt(rng())*extent
      const x=Math.cos(angle)*r,z=Math.sin(angle)*r
      if(plan.landmark==='mallorn'&&(r<25||Math.abs(r-171)<23))continue
      if(site.id==='erebor'&&(z<68||Math.abs(x)<12||x>0&&x<135)||
        site.id==='lake-town'||plan.landmark==='greatHall'||plan.landmark==='whiteCity'&&(r<380||x<435&&Math.abs(z)<16)||
        plan.landmark==='caldera'&&r<140||plan.landmark==='darkTower'&&r<107)continue
      if(water&&wild) {
        if(i%30===1)put('buoy',x,z,angle,1+rng())
        continue
      }
      if(plan.buildings.some(b=>distance(b,{x,z})<b.width*1.3)||laneDistance({x,z},plan.lanes)<5)continue
      const stone=rock||rng()<.30
      const size=(stone?(wild||rock?3.9:1.5):1.6)*(.56+rng()*1.52)
      put(stone?'boulder':'fern',x,z,angle,size)
    }
  }
  return objects
}

// Keep personal-scale geometry consistent between planting and walking. The
// open side of an arbour and the space behind a market stall are enterable.
const footprints=new WeakMap<Plan,Detail[]>()
export function featureAt(plan:Plan,x:number,z:number,padding?:number){
  if(!plan.site.themes?.length||Math.abs(x)>670||Math.abs(z)>670)return false
  let list=footprints.get(plan)
  if(!list){
    list=details(plan,plan.site.themes[0]==='water').filter(isFeature)
    footprints.set(plan,list)
  }
  for(const q of list){
    const dx=x-q.x,dz=z-q.z
    if(padding!==undefined){
      if(dx*dx+dz*dz<((q.kind==='standard'?.66:2.65)*q.scale+padding)**2)return true
      continue
    }
    if(Math.abs(dx)>4||Math.abs(dz)>4)continue
    const u=(dx*Math.cos(q.yaw)-dz*Math.sin(q.yaw))/q.scale
    const v=(dz*Math.cos(q.yaw)+dx*Math.sin(q.yaw))/q.scale
    const a=Math.abs(u)
    switch(q.kind){
      case 'arbour':if(a<2.62&&Math.abs(v)<1.69&&(a>1.55||v<-.27&&v>-1.39))return true;break
      case 'stall':if(a<2.38&&Math.abs(v)<1.64&&(a>1.68||v>-.03))return true;break
      case 'workshop':if(a<2.61&&v>-1.86&&v<(u< -1.12?2.6:1.46))return true;break
      case 'standard':if(a<.56&&Math.abs(v)<.58)return true;break
      case 'fishrack':if(a<2.23&&v>-.79&&v<1.62)return true;break
      case 'deadwood':if(a<2.81&&Math.abs(v)<.7)return true;break
      case 'basalt':if(a<2.58&&Math.abs(v)<2.21)return true;break
    }
  }
  return false
}
