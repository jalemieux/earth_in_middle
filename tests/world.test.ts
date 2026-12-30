import { test } from 'node:test'
import assert from 'node:assert/strict'
import { loadWorld, readPatches } from '../tools/model'
import { getPlace, SIZE, places } from '../src/world/catalog'
import { automaticDetail, applyProposal, review } from '../src/world/planning'
import { basePatch, buildSites, builtIns, channels, validatePatch } from '../src/world/refinement'
import { details, isFeature } from '../src/world/details'
import { planSite } from '../src/world/settlement'
import { bake, bounds } from '../src/world/bake'
import { profile, paths } from '../src/world/paths'
import { activity, obstructed, residents } from '../src/world/motion'
import { onPier, portPoint } from '../src/world/ports'
import { decodeTile, levels, tileCoord } from '../src/world/terrain'

test('terrain loads on demand, deduplicates requests and retains the overview',async()=>{
  const w=await loadWorld()
  const p=getPlace('hobbiton')
  assert.equal(w.tiles.size,1)
  assert.throws(()=>decodeTile(new Uint8Array(24),2))
  assert.equal(tileCoord(SIZE,2),31)
  await Promise.all([w.focus(p,2,1),w.focus(p,2,1),w.focus(p,2,1)])
  assert.equal(w.loaded,2)
  assert.ok(Math.abs(w.resolution(p)-124)<.1)
  assert.equal(levels[2].cells*levels[2].tiles,32256)
  assert.equal(w.pending.size,0)
  for(const loc of places){
    const h=w.height(loc.x,loc.z)
    const env=w.environment(loc.x,loc.z,h)
    assert.ok(Number.isFinite(h)&&h<5500)
    assert.ok(env.tree>=0&&env.tree<=1&&env.moisture>=0&&env.moisture<=1)
    assert.ok(Number.isFinite(env.celsius)&&env.biome)
  }
  w.trim(1)
  assert.equal(w.tiles.size,1)
  assert.ok(w.resolution(p)>1500)
})
test('all mapped rivers flow downhill and their channels sit on the water line',async()=>{
  const w=await loadWorld()
  const waters=paths.filter(q=>q.category==='river')
  assert.ok(waters.length>=35)
  for(const river of waters){
    assert.equal(profile(river.points,()=>NaN).ascent,0,river.name)
    for(const p of river.points){
      assert.ok(Number.isFinite(p.waterM))
      assert.ok(Math.abs(Math.max(0,w.height(p.x,p.z))-p.waterM!)<.16,river.name)
    }
  }
  for(const [id,c] of Object.entries(channels)){
    assert.ok(waters.some(w=>w.name===c.river))
    const site=w.sites.find(s=>s.id===id)
    if(!site)continue
    const {bridges}=planSite(site)
    assert.equal(bridges.length,new Set(bridges).size,id)
  }
})
test('preview links carry one validated region and reject a foreign or relocated site',async()=>{
  const {readRegion,regionFragment}=await import('../src/world/regionFile')
  const patch=basePatch(getPlace('rivendell'))
  const extra={...patch,volume:.8,people:[12],message:'discard me'}
  const url=new URL('http://127.0.0.1/'+regionFragment(extra))
  const text=new URLSearchParams(url.hash.slice(1)).get('preview')!
  assert.doesNotMatch(text,/volume|discard me|people/)
  assert.deepEqual(readRegion(text),patch)
  const record=JSON.parse(text)
  for(const edit of [{version:-2},{world:'foreign'},{patch:{...patch,x:patch.x+.025}}, {patch:{...patch,detail:4}}]){
    assert.throws(()=>readRegion(JSON.stringify({...record,...edit})))
  }
  assert.throws(()=>readRegion('{'))
  assert.throws(()=>readRegion(' '.repeat(100001)))
})

test('previews preserve anchors, retain protected features and serialize reproducibly',async()=>{
  const w=await loadWorld()
  for(const base of builtIns){
    const detail=automaticDetail(w,base)
    assert.equal(detail.id,base.id)
    assert.equal(detail.x,base.x)
    assert.equal(detail.z,base.z)
    assert.equal(detail.seed,base.seed)
    assert.equal(detail.culture,base.culture)
    assert.equal(detail.detail,1)
    assert.deepEqual(automaticDetail(w,base),detail)
    assert.deepEqual(readPatches(JSON.stringify(review(w,detail))),[detail])
    assert.throws(()=>validatePatch({...detail,x:detail.x+.001}))
    assert.throws(()=>validatePatch({...detail,detail:4}))
    const original=w.height(base.x+base.radius,base.z)
    w.setPatches([detail])
    assert.equal(w.height(base.x+base.radius,base.z),original)
    w.setPatches([])
  }
  const riv=basePatch(getPlace('rivendell'))
  const proposal=applyProposal(riv,'Preserve the valley in a 20 km radius with dense forest and terraces.',{
    trees:0,buildings:1.5,relief:0,layout:'rings',feature:'none'
  })
  assert.equal(proposal.radius,20)
  assert.equal(proposal.feature,'waterfall')
  assert.equal(proposal.layout,'terraces')
  assert.equal(proposal.relief,riv.relief)
  assert.ok(proposal.trees>=1.55)
  assert.equal(automaticDetail(w,basePatch(getPlace('mount-doom'))).trees,0)
  assert.throws(()=>readPatches(JSON.stringify({...review(w,riv),patches:[riv,riv]})))
})
test('settlement geometry is deterministic and the first hill house has an open entry',()=>{
  for(const s of buildSites([])){
    const plan=planSite(s)
    assert.deepEqual(plan,planSite(s))
    for(const b of plan.buildings){
      assert.ok(Number.isFinite(b.x+b.z+b.yaw)&&b.width>0&&b.height>0&&b.depth>0)
    }
    if(s.id==='hobbiton'){
      const house=plan.buildings[0]
      const at=(x:number,z:number)=>obstructed(plan,house.x+x*Math.cos(house.yaw)+z*Math.sin(house.yaw),house.z-x*Math.sin(house.yaw)+z*Math.cos(house.yaw))
      for(let z=8;z> -3;z-=.2)assert.equal(at(0,z),false)
      assert.ok(at(2.8,6)&&at(-2.8,6))
    }
  }
})
test('boats float, stilt houses are supported and port residents stay on land or piers',async()=>{
  const w=await loadWorld()
  for(const s of w.sites.filter(s=>s.id==='lake-town'||s.kind==='harbour')){
    const plan=planSite(s),port=plan.port!
    assert.ok(port.boats.length>=2&&port.piers.length>2,s.id)
    await w.focus(s,2,1)
    const base=w.height(s.x,s.z)
    const sample=w.sampler(s.x-1,s.z-1,2)
    const ground=(x:number,z:number)=>Math.max(0,sample(s.x+x*.001,s.z+z*.001))-base
    for(const b of plan.buildings)if(b.floor!==undefined)assert.ok(onPier(port,b.x,b.z))
    for(const boat of port.boats)for(let j=-5;j<=5;j++)for(const i of [-1,0,1]){
      const q=portPoint(i*boat.length*.128*(1-(j/5)**2),j*boat.length*.095,boat.yaw)
      const x=q.x+boat.x,z=q.z+boat.z
      assert.ok(!onPier(port,x,z)&&Math.abs(ground(x,z)-port.tide)<.3,s.id)
      for(const other of port.boats)if(boat!==other){
        const rel=portPoint(x-other.x,z-other.z,-other.yaw)
        assert.ok(Math.abs(rel.x)>=other.length*.132||Math.abs(rel.z)>=other.length*.5,s.id)
      }
    }
    for(const person of residents(plan))for(let t=0;t<240;t+=3){
      const p=activity(person,t,12)
      if(!p)continue
      assert.ok(!obstructed(plan,p.x,p.z),s.id)
      assert.ok(onPier(port,p.x,p.z)||Math.abs(ground(p.x,p.z)-port.tide)>.06,s.id)
    }
  }
})
test('portable height grids round-trip to the source height within half a quantization step',async()=>{
  const w=await loadWorld()
  assert.throws(()=>bounds({x:1,z:1},1,500))
  assert.equal(bounds({x:0,z:0},1,505).x,0)
  assert.equal(bounds({x:4000,z:4000},1,505).z,3999)
  const result=await bake(w,getPlace('hobbiton'),1.008,505)
  const {heights,elevations,manifest,roads,rivers}=result
  assert.equal(manifest.unreal.scaleXY,200)
  const info=manifest.heights
  assert.equal(elevations.byteLength,505*505*2)
  const view=new DataView(elevations.buffer)
  for(let i=0;i<heights.length;i++){
    const decoded=info.datumMetres+(view.getUint16(i*2,true)-32768)*info.metresPerCode
    assert.ok(Math.abs(heights[i]-decoded)<=info.metresPerCode*.501)
  }
  assert.ok(roads.some(x=>x>128)&&rivers.some(x=>x>128))
  assert.ok(result.plans.some(q=>q.site.id==='hobbiton'))
})

test('continuous paths lead from the bridge to the Hall of Fire and through the door of Bag End',async()=>{
  const {deck}=await import('../src/world/surfaces')
  const {interiors}=await import('../src/world/interiors')
  const w=await loadWorld()
  for(const id of ['hobbiton','rivendell']){
    const site=w.sites.find(p=>p.id===id)!
    const plan=planSite(site)
    await w.focus(site,2,1)
    const origin=w.height(site.x,site.z)
    const floor=(x:number,z:number)=>w.height(site.x+x/1000,site.z+z/1000)-origin
    const entry=interiors[id]
    const x=id==='hobbiton'?-50:0
    assert.ok(!obstructed(plan,entry.x,entry.z))
    let last
    for(let z=id==='hobbiton'?-128:95;z>=entry.z-3;z-=.25){
      assert.equal(obstructed(plan,x,z),false,id+' blocked at '+z)
      const y=deck(plan,x,z,floor(x,z),floor)
      if(last!==undefined)assert.ok(Math.abs(y-last)<.4,id+' jump at '+z+' m, '+(y-last)+' m')
      last=y
    }
  }
})

test('Bag End keeps its export pane, batches the spines and maps the runner between the hearth and sill',async()=>{
  const {Doors,mainHouse}=await import('../src/view/hill-house')
  const {Kit}=await import('../src/view/kit')
  const {Mesh}=await import('three')
  const w=await loadWorld()
  const b=planSite(w.sites.find(p=>p.id==='hobbiton')!).buildings[0]
  const kit=new Kit(()=>0,b.seed)
  mainHouse(kit,b,5.28*b.width/15,new Doors())
  const room=kit.flush()
  // In the Node export a ray through an opening in the leading must hit glass before the wall.
  const {Raycaster,Vector3}=await import('three')
  room.updateMatrixWorld(true)
  const ray=new Raycaster(new Vector3(3.8,1.90,.17),new Vector3(1,0,0))
  const [pane]=ray.intersectObject(room)
  assert.ok(Math.abs(pane.point.x-4.12)<.001,'desk pane at x=4.12, hit '+pane.point.x)
  const panels=(name:string)=>room.children.filter(m=>m instanceof Mesh&&m.material.map?.name===name)
  const books=panels('bag-end-books')
  assert.equal(books.length,1)
  assert.ok(books[0] instanceof Mesh)
  const pos=books[0].geometry.getAttribute('position')
  const uv=books[0].geometry.getAttribute('uv')
  const tiles:number[]=[]
  const slopes=[]
  for(let i=0;i<pos.count;i+=4){
    const tile=Math.floor(uv.getX(i)*8)+8*Math.floor(uv.getY(i)*2)
    assert.ok(!tiles.slice(-2).includes(tile),'distinct neighbouring bindings')
    tiles.push(tile)
    const dy=pos.getY(i)-pos.getY(i+2),dz=pos.getZ(i)-pos.getZ(i+2)
    slopes.push(Math.abs(Math.atan2(dz,dy)))
  }
  assert.ok(slopes.some(a=>a>.2&&a<.6),'leaning books')
  assert.ok(slopes.some(a=>Math.abs(a-Math.PI/2)<.01),'horizontal stack')
  const [runner]=panels('bag-end-runner')
  assert.ok(runner instanceof Mesh)
  runner.geometry.computeBoundingBox()
  const {min,max}=runner.geometry.boundingBox!
  assert.ok(Math.abs(min.z+3.42)<.001&&Math.abs(max.z-6.16)<.001)
  assert.deepEqual(Array.from(runner.geometry.attributes.uv.array),[0,4,1,4,0,0,1,0])
})

test('Bag End opens before the swing and leaves a walkable return from the hearth',async()=>{
  const {Doors}=await import('../src/view/hill-house')
  const {Group}=await import('three')
  const {interiors}=await import('../src/world/interiors')
  const w=await loadWorld()
  const plan=planSite(w.sites.find(p=>p.id==='hobbiton')!)
  const b=plan.buildings[0],entry=interiors.hobbiton
  const front=5.28*b.width/15
  const doors=new Doors(),pivot=new Group()
  doors.entries.push({pivot,x:b.x,z:b.z+front})
  for(const side of [-1,1]){
    for(const step of [.1,.5]){
      for(let d=0;d<=11;d+=step){
        const z=side===1?d-3:8-d
        const x=b.x+side*.58
        assert.ok(!obstructed(plan,x,b.z+z))
        doors.update(x,b.z+z)
        if(Math.abs(z-front)<2.6)assert.ok(pivot.rotation.y>=Math.PI/2)
        if(z<=0)assert.equal(pivot.rotation.y,0)
      }
    }
  }
  for(let d=0;d<=3.5;d+=.1){
    const heading=entry.heading*Math.PI/180
    assert.ok(!obstructed(plan,entry.x-d*Math.sin(heading),entry.z+d*Math.cos(heading)))
  }
  assert.ok(obstructed(plan,b.x+3.55,b.z+5.10), 'cloak hood')
  assert.ok(obstructed(plan,b.x+3.18,b.z+5.05), 'left peg')
  assert.ok(!obstructed(plan,b.x+3.55,b.z+4.68), 'approach to cloak')
  assert.ok(!obstructed(plan,b.x+2.6,b.z+5.10), 'beside peg rail')
  for(const [x,z] of [[-1.28,5.2],[.84,6],[2.5,.6],[2.5,2.6],[-3.4,0],[0,-4]])
    assert.ok(obstructed(plan,b.x+x,b.z+z))
})

test('farms, field boundaries and buildings are independent of view and export tiles',async()=>{
  const {farms,homestead,farmCollision,inPlot}=await import('../src/world/countryside')
  const {corridor}=await import('../src/world/network')
  const w=await loadWorld()
  const p=getPlace('hobbiton')
  await w.focus(p,2,18)
  const near=farms(w,p.x,p.z,2.5)
  const large=new Map(farms(w,p.x-1,p.z+1,10).map(f=>[f.id,f]))
  assert.ok(near.length>40&&near.some(f=>f.yard))
  for(const f of near){
    assert.deepEqual(f,large.get(f.id))
    for(const q of f.plots){
      const x=q.corners.reduce((sum,p)=>sum+p.x/4,0),z=q.corners.reduce((sum,p)=>sum+p.z/4,0)
      assert.equal(inPlot({x,z},q.corners),true)
      assert.ok(!corridor(x,z,true,.008))
      assert.ok(!corridor(x,z,false,.006))
    }
    const buildings=homestead(f)
    for(const b of buildings){
      assert.equal(farmCollision(buildings,b.x,b.z),true)
      assert.ok(!corridor(b.x,b.z,true,.011))
      assert.ok(!corridor(b.x,b.z,false,.011))
    }
  }
  const centre=near.find(f=>f.yard)!.yard!
  const tile=await bake(w,centre,1.008,505)
  assert.ok(tile.crops.some(Boolean))
  assert.ok(tile.agriculture.some(f=>f.yard===centre))
  assert.ok(tile.agriculture.flatMap(f=>f.buildings).length>=2)
  const before=JSON.stringify(near)
  // Cross the farm cache limit repeatedly, as when zooming back over the Shire.
  for(let i=0;i<3;i++)farms(w,p.x,p.z,48)
  assert.equal(JSON.stringify(farms(w,p.x,p.z,2.5)),before)
  w.setPatches([])
  assert.equal(JSON.stringify(farms(w,p.x,p.z,2.5)),before)
  const mordor=getPlace('mount-doom')
  await w.focus(mordor,2,15)
  assert.deepEqual(farms(w,mordor.x,mordor.z,10),[])
})

test('viewpoints are unique and the mill wheel engages the river beside a dry foundation',async()=>{
  const {viewpoints,focusPoint}=await import('../src/world/viewpoints')
  const {inWorld}=await import('../src/world/catalog')
  const {millProfile}=await import('../src/world/surfaces')
  const {corridor}=await import('../src/world/network')
  assert.equal(new Set(viewpoints.map(v=>v.id)).size,viewpoints.length)
  for(const v of viewpoints){
    assert.ok(inWorld(focusPoint(v))&&v.range>0&&v.pitch>0&&v.pitch<90)
  }
  const w=await loadWorld(),p=getPlace('hobbiton')
  await w.focus(p,2,4)
  const plan=planSite(w.sites.find(s=>s.id===p.id)!)
  const b=plan.buildings.find(b=>b.type==='mill')!
  const ground=(x:number,z:number)=>w.height(p.x+x*.001,p.z+z*.001)
  const {x,z,y,water,radius}=millProfile(b,ground)
  const river=corridor(p.x+x*.001,p.z+z*.001,true)
  assert.ok(river&&Math.abs(river.waterM-water)<.1)
  assert.ok(y-radius<water&&water-y+radius<.72)
  assert.ok(ground(b.x,b.z)>water)
})

test('the ash road winds around the cone and reaches the open door on a continuous grade',async()=>{
  const {ascent,doorway,fissureLip,roadName}=await import('../src/world/orodruin')
  const {along}=await import('../src/world/paths')
  const {distance}=await import('../src/world/math')
  const {interiors}=await import('../src/world/interiors')
  const w=await loadWorld(),p=getPlace('mount-doom')
  await w.focus(p,2,8)
  const plan=planSite(w.sites.find(s=>s.id===p.id)!)
  const ground=w.sampler(p.x-5,p.z-5,10)
  const road=paths.find(r=>r.name===roadName)!
  const approach=road.points.slice(-ascent.length)
  assert.ok(approach.some(q=>q.x<p.x-1)&&approach.some(q=>q.z<p.z-1))
  assert.deepEqual([approach.at(-1)!.x,approach.at(-1)!.z],p.walkApproach)
  const points=along(approach,.001)
  assert.ok(points.length>9500)
  for(let i=1;i<points.length;i++){
    const a=points[i-1],b=points[i]
    const g=(ground(b.x,b.z)-ground(a.x,a.z))/distance(a,b)*.001
    assert.ok(g>-.001&&g<.32,String(g))
  }
  const entry=interiors[p.id]
  for(let x=doorway.x+17;x>=entry.x;x-=.25){
    assert.equal(obstructed(plan,x,0),false)
    if(x<=doorway.x)assert.ok(Math.abs(ground(p.x+x*.001,p.z)-ground(p.x,p.z)-doorway.floor)<.6)
  }
  assert.equal(obstructed(plan,entry.x,entry.z),false)
  assert.equal(obstructed(plan,fissureLip(entry.z),entry.z),true)
})

test('all automatic passes add detail without moving earlier features, buildings or lanes',async()=>{
  const w=await loadWorld()
  for(const s of buildSites([])){
    let current=planSite(s)
    const water=w.environment(s.x,s.z,w.height(s.x,s.z)).biome==='Open water'
    let existing=details(current,water)
    for(let pass=1;pass<=3;pass++){
      const patch=automaticDetail(w,current.site)
      const next=planSite(buildSites([patch]).find(p=>p.id===s.id)!)
      assert.deepEqual(current.buildings,next.buildings,s.id)
      assert.deepEqual(current.lanes,next.lanes,s.id)
      const props=details(next,water)
      assert.deepEqual(props.slice(0,existing.length),existing,s.id)
      assert.ok(props.some(p=>p.pass===pass&&isFeature(p)),s.id+' '+pass)
      existing=props
      current=next
    }
    const {review:{checks}}=review(w,current.site)
    assert.deepEqual(checks.conflicts,[],s.id)
    assert.equal(checks.edgeDifferenceMM,0,s.id)
    assert.equal(checks.edgeSamples,96)
    assert.equal(automaticDetail(w,current.site).detail,3)
  }
  assert.equal(w.patches.length,0)
  assert.equal(w.tiles.size,1)
})
