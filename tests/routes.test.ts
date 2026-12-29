import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { getPlace, index, inWorld, journeys, locations, search } from '../src/world/catalog'
import { distance, length } from '../src/world/math'
import { advanceJourney, routes, onDay, journeyAt, routeData, splitDate, splitDay, routeIndex, splitRoutes } from '../src/world/routes'
import { contains, favourites, findOutlines, outlineBounds, outlinePoints, overlay, overlayLink, type Outline } from '../src/world/comparison'
import { directions } from '../src/world/routing/directions'
import { mapStop, readRoute, routeQuery } from '../src/world/routing/links'
import { routePoint, type Directions } from '../src/world/routing/types'
import { watersBetween } from '../src/world/routing/geometry'
import { loadWorld } from '../tools/model'

test('book playback shows short approaches and stops exactly before resuming at cruising speed',()=>{
  const r=routeIndex.get('bilbo')!
  const dragon=r.stops[1],bridge=r.stops[2]
  let km=0
  for(let frame=1;frame<40;frame++){
    km=advanceJourney(r,km,.125)
    assert.ok(km>0&&km<dragon.total)
  }
  km=advanceJourney(r,km,.125)
  assert.equal(km,dragon.total)
  assert.equal(journeyAt(r,km).index,1)
  const seconds=bridge.km/(r.total/80)
  assert.ok(seconds<25)
  assert.ok(Math.abs(advanceJourney(r,km,seconds/2)-km-bridge.km/2)<1e-6)
  assert.equal(advanceJourney(r,km,seconds+1),bridge.total)
})

test('gazetteer uses distinct, searchable anchors in kilometres',()=>{
  assert.equal(index.size,locations.length)
  for(const p of locations){
    assert.ok(inWorld(p),p.id)
    assert.equal(getPlace(p.id),p)
  }
  for(const j of journeys)for(const id of j.stops)assert.ok(index.has(id))
  assert.equal(search('Esgaroth')[0].id,'lake-town')
  assert.equal(search('Orodruin')[0].id,'mount-doom')
  assert.ok(search('Lothlorien').some(p=>p.name==='Lothlórien'))
  assert.ok(Math.abs(distance(getPlace('hobbiton'),getPlace('rivendell'))-736.53)<.05)
})
test('each book journey is continuous and reaches every named stop',()=>{
  assert.equal(routeIndex.size,routes.length)
  assert.ok(routes.length>=13)
  for(const r of routes){
    assert.ok(r.stops.length>=2)
    for(const [i,s] of r.stops.entries()){
      assert.ok(s.line.every(inWorld))
      assert.equal(s.offset,i?r.stops[i-1].total:0)
      assert.ok(distance(s.line[0],r.stops[Math.max(0,i-1)].place)<1e-6,r.id+' to '+s.at)
      assert.ok(distance(journeyAt(r,s.total).position,s.place)<1e-5,r.id+' reaches '+s.at)
      assert.ok(s.day<=s.depart)
      if(i)assert.ok(s.km>0)
    }
    assert.ok(Math.abs(length(r.line)-r.total)<1e-6)
    assert.equal(routeData(r).stops.at(-1)?.distanceKm,r.total)
  }
  assert.equal(splitDate(splitDay('3019-02-30')),'30 February 3019')
  assert.equal(splitDate(splitDay('3019-03-01')),'1 March 3019')
  assert.equal(splitDate(30),'25 March 3019')
  for(const story of splitRoutes){
    let progress=0
    for(let day=0;day<=30;day+=.25){
      const state=onDay(story,day)
      if(!state)continue
      assert.ok(state.km>=progress-1e-5)
      assert.ok(inWorld(state.position))
      progress=state.km
    }
  }
})
test('real-world overlays maintain their area, distances and position when turned or shared',async()=>{
  const data:Outline[]=JSON.parse(await readFile('public/earth.json','utf8'))
  assert.ok(data.length>340)
  assert.equal(new Set(data.map(o=>o.id)).size,data.length)
  const start=getPlace('bree')
  for(const [i,name] of ['United States','California','France','UK'].entries()){
    const o=findOutlines(data,name)[0]
    assert.equal(o.id,favourites[i])
    const a=overlay(o,start)
    const p=outlinePoints(a).flat()
    const f=outlineBounds(a)
    // The bounds come from the full-resolution source. The linework is
    // simplified by at most 650 m on each edge, then quantized to 10 m.
    assert.ok(Math.abs(f.width-o.width)<1.32)
    assert.ok(Math.abs(f.height-o.height)<1.32)
    const area=Math.abs(outlinePoints(a).reduce((sum,ring)=>sum+ring.reduce((twice,v,i)=>{
      const prev=ring[(i+ring.length-1)%ring.length]
      return twice+prev.x*v.z-prev.z*v.x
    },0),0))*.5
    assert.ok(Math.abs(area/o.area-1)<.0031)
    a.angle=90;a.x+=181;a.z+=63
    const r=outlinePoints(a).flat()
    assert.ok(Math.abs(outlineBounds(a).height-f.width)<1e-6)
    assert.ok(Math.abs(distance(p[0],p[13])-distance(r[0],r[13]))<1e-6)
    assert.deepEqual(overlay(o,start,new URLSearchParams(overlayLink(a,[]))),a)
    assert.ok(!contains(a,{x:9000,z:9000}))
  }
  const ca=overlay(findOutlines(data,'US-CA')[0],start)
  assert.ok(ca.outline.area>400000&&ca.outline.area<430000)
  assert.ok(contains(ca,start))
  assert.ok(data.find(o=>o.id==='USA-ALL')!.area>data.find(o=>o.id==='USA')!.area)
})

const world=loadWorld()
const prefs={roads:true,passages:false,ferries:true}
async function walk(ids:string[],options:Partial<typeof prefs>={}){
  return directions(await world,{stops:ids.map(id=>mapStop(getPlace(id))),prefs:{...prefs,...options}})
}
function validate(r:Directions){
  assert.equal(r.stopKm.at(-1),r.km)
  assert.ok(r.climb>=0&&r.descent>=0&&r.hours>0)
  assert.ok(Math.abs(r.km-r.roadKm-r.approachKm-r.pathKm)<.000001)
  for(const [i,s] of r.stops.entries())assert.ok(distance(s,routePoint(r,r.stopKm[i]))<.00001,s.name)
  for(const [i,s] of r.sections.entries()){
    assert.equal(s.start,i?r.sections[i-1].end:0)
    assert.ok(s.points.every(inWorld))
    assert.ok(Math.abs(s.end-s.start-length(s.points))<.000001)
    if(s.kind==='footpath')for(let j=1;j<s.points.length;j++)assert.deepEqual(watersBetween(s.points[j-1],s.points[j]),[])
  }
  for(const [i,p] of r.samples.entries()){
    assert.ok(Number.isFinite(p.height))
    if(i)assert.ok(p.at>=r.samples[i-1].at)
  }
}
test('the East Road uses its crossings and reverses on the same alignment',async()=>{
  const r=await walk(['hobbiton','rivendell'])
  validate(r)
  assert.ok(r.km>750&&r.km<790)
  assert.equal(r.approachKm,0)
  assert.deepEqual(r.sections.map(s=>s.title),['Bywater Road','Great East Road'])
  for(const name of ['Brandywine Bridge','Bree','Last Bridge','Ford of Bruinen'])assert.ok(r.sections[1].via.includes(name))
  const back=await walk(['rivendell','hobbiton'])
  validate(back)
  assert.ok(Math.abs(back.km-r.km)<.0001)
  assert.ok(Math.abs(r.climb-back.descent)<.1)
})
test('the search uses local lanes, long-distance passes and distinct underground stretches',async()=>{
  const local=await walk(['bag-end','bywater'])
  validate(local)
  assert.ok(local.km<2&&local.sections.some(s=>s.title.includes('lane')))
  const through=await walk(['rivendell','moria','caras-galadhon'])
  const over=await walk(['rivendell','caras-galadhon'])
  validate(through);validate(over)
  assert.ok(through.sections.some(s=>s.kind==='passage'))
  assert.ok(over.sections.every(s=>s.kind!=='passage'))
  assert.ok(over.sections.some(s=>s.title==='Redhorn Pass'))
  const mordor=await walk(['hobbiton','mount-doom'])
  validate(mordor)
  const approach=mordor.sections.at(-1)!
  assert.equal(approach.title,'Road to Orodruin')
  assert.ok(approach.points.some(p=>p.x<getPlace('mount-doom').x-1))
  const returnTrip=await walk(['mount-doom','hobbiton'])
  assert.ok(Math.abs(mordor.km-returnTrip.km)<.05)
  assert.ok(mordor.sections.some(s=>s.title==='Greenway'))
  assert.ok(mordor.km>distance(mordor.stops[0],mordor.stops[1])*1.12)
})
test('no direct fallback across open water and no walking on ferry links',async()=>{
  await assert.rejects(()=>walk(['bree','long-lake']),/open water/)
  await assert.rejects(()=>walk(['hobbiton','tol-fuin']),/island/)
  await assert.rejects(()=>walk(['bree','bree']),/different places/)
  await assert.rejects(()=>walk(['minas-tirith','cair-andros'],{ferries:false}),/boats/)
  for(const ids of [['edhellond','dol-amroth'],['bucklebury-ferry','bucklebury']]){
    const ferry=await walk(ids)
    const land=await walk(ids,{ferries:false})
    validate(ferry);validate(land)
    assert.ok(ferry.sections.some(s=>s.kind==='ferry'))
    assert.ok(land.sections.every(s=>s.kind!=='ferry'))
    assert.ok(ferry.km*4<land.km&&land.km<170)
  }
})
test('arbitrary pins, routes with intermediate stops and preferences survive shared links',async()=>{
  const stops=[mapStop({x:1031.9,z:1911.8}),mapStop({x:1032.031,z:1912.1})]
  validate(await directions(await world,{stops,prefs}))
  const nested=[mapStop(getPlace('bree')),...stops,mapStop(getPlace('rauros'))]
  for(const config of [prefs,{roads:false,passages:true,ferries:false}]){
    const q=readRoute(new URLSearchParams(routeQuery(nested,config)))
    assert.deepEqual(q,{stops:nested,prefs:config})
  }
  assert.throws(()=>readRoute(new URLSearchParams('from=100,9999&to=bree')))
  assert.throws(()=>readRoute(new URLSearchParams('from=bree&via=a&via=b&via=c&via=d&via=e&to=moria')))
})

test('surface roads stay clear of town buildings and use the modelled bridge decks',async()=>{
  const { paths,along }=await import('../src/world/paths')
  const { bank,planSite }=await import('../src/world/settlement')
  const { obstructed }=await import('../src/world/motion')
  const { northSouth }=await import('../src/world/streets')
  const { buildSites }=await import('../src/world/refinement')
  const { nearby }=await import('../src/view/routeGeometry')
  const ways=paths.filter(w=>w.category==='road'&&w.id!=='road-paths-of-the-dead')
  let sampled=0,bridges=0
  for(const site of buildSites([])){
    const plan=planSite(site)
    const radius=Math.max(site.extent*1.2,.275)
    for(const road of ways)for(const {a,b} of nearby(road.points,site,radius)){
      for(const p of along([a,b],.001)){
        const x=(p.x-site.x)*1000,z=(p.z-site.z)*1000
        if(Math.hypot(x,z)>radius*1000)continue
        sampled++
        const context=site.id+' · '+road.name+' at '+Math.round(x)+','+Math.round(z)
        assert.equal(obstructed(plan,x,z),false,context)
        if(bank(site,x,z)<-.1){
          bridges++
          assert.ok(plan.bridges.some(v=>Math.abs(v-(northSouth(site.id)?z:x))<3.21),context)
        }
      }
    }
  }
  assert.ok(sampled>30000&&bridges>700)
})

test('farm tracks lead to walkable entrances and cross-country steps go around buildings',async()=>{
  const {farms,homestead,crossesBuilding}=await import('../src/world/countryside')
  const {nearestOnRoute}=await import('../src/world/routing/types')
  const w=await loadWorld(),site=getPlace('hobbiton')
  await w.focus(site,2,5)
  const farm=farms(w,site.x,site.z,2).filter(f=>f.yard).sort((a,b)=>distance(site,a.yard!)-distance(site,b.yard!))[0]
  const [yard,entry]=farm.track,home=homestead(farm)[0]
  const fromYard=(p:{x:number;z:number})=>directions(w,{
    stops:[{...yard,name:'Yard'},{x:p.x,z:p.z,name:'Pin'}],prefs:{roads:true,passages:false}
  })
  const track=await fromYard(entry)
  assert.equal(track.sections[0].title,'Farm track')
  assert.ok(Math.abs(track.km-distance(yard,entry))<1e-6)
  const back={x:2*home.x-yard.x,z:2*home.z-yard.z}
  assert.ok(crossesBuilding(home,yard.x,yard.z,back.x,back.z))
  const around=await fromYard(back)
  assert.ok(around.km>distance(yard,back)*1.15)
  const door=await fromYard(home)
  assert.equal(door.stops[1].name,'Farmhouse entrance')
  for(const r of [around,door,track]){
    const m=r.km*.63
    const pos=nearestOnRoute(r,routePoint(r,m))
    assert.ok(Math.abs(pos.at-m)<1e-6&&pos.offset<1e-6)
    for(const s of r.sections)for(let i=1;i<s.points.length;i++){
      const a=s.points[i-1],b=s.points[i]
      assert.ok(!crossesBuilding(home,a.x,a.z,b.x,b.z))
    }
  }
})

test('directions follow every gate in Minas Tirith in both directions',async()=>{
  const {cityRoad,cityLevel,cityWall,whiteFloor,cityGate}=await import('../src/world/citadel')
  const {along}=await import('../src/world/paths')
  const up=await walk(['minas-tirith','court-of-the-fountain'])
  const down=await walk(['court-of-the-fountain','minas-tirith'])
  const entrance=getPlace('minas-tirith')
  validate(up);validate(down)
  assert.deepEqual(up.sections.map(s=>s.destination),cityRoad.map(p=>p.name))
  assert.deepEqual(down.sections.map(s=>s.destination),[...cityRoad.slice(0,7).map(p=>p.name).reverse(),'Pelennor Fields'])
  assert.ok(up.km>1.9&&up.km<2.05)
  assert.equal(up.approachKm+down.approachKm,0)
  assert.ok(Math.abs(up.km-down.km)<.001)
  assert.ok(Math.abs(up.climb-whiteFloor(6))<.01)
  assert.ok(Math.abs(down.descent-up.climb)<.01)
  assert.ok(up.descent+down.climb<.01)
  let h=0
  for(const section of up.sections){
    for(const p of along(section.points,.0005)){
      const x=1000*(p.x-entrance.x),z=1000*(p.z-entrance.z)
      const y=cityLevel(x,z)!
      assert.ok(Number.isFinite(y))
      assert.ok(y>=h-.0001&&y-h<.19)
      assert.equal(cityWall(x,z),false)
      h=y
    }
  }
  for(const g of cityGate){
    assert.equal(cityLevel(g.x,g.z),g.y)
    // The shoulder passes over the rear of the first wall.
    assert.equal(cityWall(-g.x,-g.z),g!==cityGate[0])
  }
})

test('Moria routes turn into the record chamber, with a clear walking line in both directions',async()=>{
  const {hallRoute,hallDeck,archive,mineWall}=await import('../src/world/khazad')
  const {siteFor}=await import('../src/world/interiors')
  const {scoreZone}=await import('../src/audio/regions')
  const {along}=await import('../src/world/paths')
  const {planSite}=await import('../src/world/settlement')
  const {deck}=await import('../src/world/surfaces')
  const w=await world
  const mine=getPlace('moria'),tomb=getPlace(archive)
  assert.equal(siteFor(tomb.id),mine.id)
  assert.equal(search("Balin's Tomb")[0].id,archive)
  const plan=planSite(w.sites.find(s=>s.id===mine.id)!)
  const deckY=w.height(mine.x,mine.z)
  const ground=(x:number,z:number)=>w.height(mine.x+.001*x,mine.z+.001*z)-deckY
  const out=await walk([mine.id,tomb.id]),back=await walk([tomb.id,mine.id])
  const titles=hallRoute.map(r=>r.name)
  validate(out);validate(back)
  assert.deepEqual(out.sections.map(s=>s.title),titles)
  assert.deepEqual(back.sections.map(s=>s.title),[...titles].reverse())
  assert.ok(Math.abs(out.km-back.km)<.00001&&out.km>.23&&out.km<.233)
  assert.equal(out.approachKm+out.climb+out.descent,0)
  for(const part of out.sections)for(const p of along(part.points,.00025)){
    const x=(p.x-mine.x)*1000,z=(p.z-mine.z)*1000
    assert.equal(scoreZone(p,.02),'anvils')
    assert.equal(mineWall(x,z),false)
    assert.equal(deck(plan,x,z,ground(x,z),ground),hallDeck)
  }
  assert.ok(mineWall(40,-204)&&mineWall(7,-185)&&mineWall(16,-11))
  assert.equal((await walk([tomb.id,'east-gate'])).sections.at(-1)?.title,'Mines of Moria')
})

test('the Barrowfield path enters Edoras through the gate and climbs the stairs to Meduseld',async()=>{
  const {barrows,mound,hallM,hallWall,hillGate,hallSurface}=await import('../src/world/rohan')
  const {along}=await import('../src/world/paths')
  const {scoreZone}=await import('../src/audio/regions')
  const base=getPlace('edoras'),w=await world
  assert.equal(search('Golden Hall')[0].id,'meduseld')
  assert.equal(barrows.length,16)
  for(const p of barrows){
    assert.ok(mound(p.x,p.z)>5&&mound(0,p.z)===0)
  }
  const up=await walk(['barrowfield','meduseld']),down=await walk(['meduseld','barrowfield'])
  validate(up);validate(down)
  assert.ok(up.km>.44&&up.km<.46&&up.climb>46&&up.climb<56)
  assert.ok(Math.abs(up.climb-down.descent)<.1)
  assert.deepEqual(up.sections.map(v=>v.title),['Great West Road','Hill road','Meduseld steps'])
  assert.equal(up.approachKm+down.approachKm,0)
  assert.ok(hallWall(8,hillGate)&&!hallWall(0,hillGate))
  assert.ok(hallWall(0,0)&&!hallWall(4,0)&&!hallWall(0,-24))
  const sample=w.sampler(base.x-1,base.z-1,2)
  const ground=(x:number,z:number)=>sample(base.x+x*.001,base.z+z*.001)-sample(base.x,base.z)
  let h=ground(0,-456)
  for(const part of up.sections)for(const p of along(part.points,.00035)){
    const x=(p.x-base.x)*1000,z=(p.z-base.z)*1000
    assert.equal(scoreZone(p,.1),'path')
    assert.equal(hallWall(x,z),false)
    const y=hallSurface(x,z,ground)??ground(x,z)
    assert.ok(Math.abs(y-h)<.24,'continuous ramp and steps')
    h=y
  }
  assert.equal(h,hallM)
})

test('the Front Gate and High Flet walks follow accessible steps in both directions',async()=>{
  const {along}=await import('../src/world/paths')
  const {mountainWall,mountainFloor}=await import('../src/world/erebor')
  const {fletWall,fletFloor}=await import('../src/world/lorien')
  const {scoreZone}=await import('../src/audio/regions')
  const w=await world
  for(const [id,to,metres,climb,zone,segments] of [
    ['erebor','great-chamber',113,3.78,'anvils',['Front Gate','Stone stair','Great Chamber of Thrór']],
    ['caras-galadhon','high-flet',292,46.16,'boughs',['Southwest gate','Mallorn way','Winding stair','High Flet']]
  ] as const){
    const p=getPlace(id)
    const up=await walk([id,to]),down=await walk([to,id])
    validate(up);validate(down)
    assert.equal(Math.round(up.km*1000),metres)
    assert.ok(Math.abs(up.climb-climb)<.02&&Math.abs(up.climb-down.descent)<.01)
    assert.equal(up.approachKm+down.approachKm,0)
    assert.deepEqual(up.sections.map(v=>v.title),segments)
    assert.deepEqual(down.sections.map(v=>v.title),[...segments].reverse())
    const field=w.sampler(p.x-1,p.z-1,2)
    const ground=(x:number,z:number)=>field(p.x+x*.001,p.z+z*.001)-field(p.x,p.z)
    let prev:number|undefined
    for(const part of up.sections)for(const q of along(part.points,.00023)){
      const x=(q.x-p.x)*1000,z=(q.z-p.z)*1000
      assert.equal(scoreZone(q,.1),zone)
      assert.ok(!(id==='erebor'?mountainWall:fletWall)(x,z),id+' crosses a wall')
      const y=id==='erebor'?mountainFloor(x,z)!:fletFloor(x,z,ground(x,z),ground)
      assert.ok(Number.isFinite(y)&&Math.abs(y-(prev??y))<.23,`${id} step at ${x},${z} from ${prev} to ${y}`)
      prev=y
    }
  }
})

test('mountain roads keep a continuous grade through the edges of the local terrain',async()=>{
  const {paths,along}=await import('../src/world/paths')
  const w=await world
  for(const [id,limit,names] of [
    ['erebor',.2,['Road to Dale']],
    ['barad-dur',.16,['Road of Sauron','Road to Orodruin']],
    ['black-gate',.16,['South Road','Harad Road','Road of Sauron']]
  ] as const){
    const p=getPlace(id)
    await w.focus(p,2,4)
    const f=w.sampler(p.x-4,p.z-4,8)
    for(const name of names){
      const way=paths.find(i=>i.name===name)!
      let checked=0
      for(let i=1;i<way.points.length;i++){
        const a=way.points[i-1],b=way.points[i]
        if(distance(a,p)>4&&distance(b,p)>4)continue
        let prev=a
        for(const q of along([a,b],.005)){
          const d=distance(q,prev)
          if(d>.000001&&distance(q,p)<2.8){
            const slope=Math.abs(f(q.x,q.z)-f(prev.x,prev.z))/(1000*d)
            assert.ok(slope<=limit,`${name} at ${id} is ${slope.toFixed(3)}`)
            checked++
          }
          prev=q
        }
      }
      assert.ok(checked>470,name)
    }
  }
})

test('the western shoulder branches from the sixth level and descends to the Hallows',async()=>{
  const {westGate,cityLevel,cityWall,whiteFloor,cityHouses,shoulderHalf}=await import('../src/world/citadel')
  const {along}=await import('../src/world/paths')
  const p=getPlace('minas-tirith')
  const out=await walk(['court-of-the-fountain','rath-dinen'])
  const back=await walk(['rath-dinen','fen-hollen','court-of-the-fountain'])
  validate(out);validate(back)
  assert.equal(Math.round(out.km*1000),605)
  assert.ok(Math.abs(out.km-back.km)<.0001)
  assert.deepEqual(out.sections.map(s=>s.title),['Court of the Fountain','Seventh Gate','Fen Hollen','Rath Dínen'])
  assert.equal(out.approachKm+back.approachKm,0)
  assert.ok(Math.abs(out.descent-64)<.01&&Math.abs(back.climb-64)<.01)
  assert.ok(out.climb+back.descent<.01)
  assert.equal(cityLevel(westGate.x,westGate.z),whiteFloor(5))
  assert.equal(cityWall(westGate.x,7),true)
  assert.equal(cityLevel(-340,0),whiteFloor(4))
  assert.ok(cityHouses(3429,1.55).every(q=>q.x>=-95||Math.abs(q.z)>=shoulderHalf(q.x)+22))
  let h=whiteFloor(6)
  for(const {points} of out.sections)for(const q of along(points,.0003)){
    const x=1000*(q.x-p.x),z=1000*(q.z-p.z)
    const y=cityLevel(x,z)!
    assert.ok(y<=h+.0001&&h-y<.11)
    assert.equal(cityWall(x,z),false)
    h=y
  }
})
