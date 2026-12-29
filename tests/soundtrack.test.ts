import {test} from 'node:test'
import assert from 'node:assert/strict'
import {scoreZone,sequences,soundtrack} from '../src/audio/regions'
import {getPlace} from '../src/world/catalog'

test('the soundtrack follows local places even at the borders of regions',()=>{
  const locations={
    hearth:['hobbiton','bag-end','bywater'],boughs:['rivendell','caras-galadhon'],
    anvils:['moria','doors-of-durin','erebor','great-chamber'],spires:['minas-tirith','court-of-the-fountain','fen-hollen','rath-dinen','pelargir'],
    path:['edoras','lake-town','rauros'],home:['bree','grey-havens'],
    gates:['mount-doom','black-gate','barad-dur','isengard']
  }
  for(const [zone,ids] of Object.entries(locations))for(const id of ids)assert.equal(scoreZone(getPlace(id),.015),zone,id)
  assert.equal(scoreZone(getPlace('hobbiton'),2500),'atlas')
  assert.deepEqual(sequences.atlas,soundtrack.map(t=>t.id))
  for(const tracks of Object.values(sequences))for(const id of tracks)assert.ok(sequences.atlas.includes(id))
})

test('the environment follows position, orientation, time of day, altitude and indoor shelter',async()=>{
  const {loadWorld}=await import('../tools/model')
  const {soundField}=await import('../src/audio/landscape')
  const w=await loadWorld()
  const field=async(id:string,x:number,z:number,hours=12,heading=0,altitude=2,span=.002)=>{
    const p=getPlace(id)
    await w.focus(p,2,2)
    x=p.x+.001*x
    z=p.z+.001*z
    return soundField(w,{x,z,hours,heading,height:w.height(x,z)+altitude,span,structures:true})
  }
  const near=await field('hobbiton',-52,-143)
  assert.equal(near[0].sound,'fire')
  assert.ok(near[0].pan>.21)
  assert.ok((await field('hobbiton',-52,-143,12,Math.PI))[0].pan<-.21)
  assert.ok(near[0].weight>(await field('hobbiton',-52,-136))[0].weight)
  assert.equal((await field('hobbiton',0,0)).some(p=>p.sound==='forest'),true)
  assert.equal((await field('hobbiton',0,0,23)).some(p=>p.sound==='forest'),false)
  assert.equal((await field('moria',37,-204))[0].sound,'cavern')
  const deep=await field('erebor',10,-113)
  assert.ok(deep.some(s=>s.sound==='cavern'))
  assert.ok(deep.some(s=>s.sound==='water'&&s.pan>.45))
  assert.equal((await field('moria',0,79)).find(p=>p.sound==='fire')?.pan,0)
  assert.equal((await field('edoras',6,-48))[0].sound,'water')
  const fountain=await field('minas-tirith',18,0,12,0,215)
  assert.equal(fountain[0].sound,'water')
  assert.ok(fountain[0].pan>.5)
  assert.ok(!(await field('minas-tirith',18,0)).some(s=>s.sound==='water'))
  for(const [x,sign] of [[-8,-1],[8,1]]){
    const torch=(await field('black-gate',x,-5.2))[0]
    assert.equal(torch.sound,'fire')
    assert.ok(torch.pan*sign>.26)
  }
  assert.equal((await field('barad-dur',-92,88))[0].sound,'fire')
  assert.equal((await field('lake-town',22,15))[0].sound,'coast')
  assert.deepEqual(await field('moria',0,0,12,0,999),[])
  assert.deepEqual(await field('hobbiton',0,0,12,0,2,23),[])
})

test('scenic shots stay in the atlas and use a steady composition in reduced motion',async()=>{
  const {chapters,frame,sceneAt,tourBookmarkId}=await import('../src/view/scenery')
  const {inWorld}=await import('../src/world/catalog')
  const {mineWall}=await import('../src/world/khazad')
  const titles=new Set<string>()
  const moria=getPlace('moria')
  let count=0
  for(const id of sequences.atlas){
    const shots=chapters[id]
    assert.ok(shots.length>=6)
    for(const [i,shot] of shots.entries()){
      assert.equal(sceneAt(id,(i+.5)/shots.length*174,174).shot,shot)
      assert.equal(sceneAt(id,i/shots.length*174+.012,174).shot,shot)
      const title=tourBookmarkId(shot)
      assert.ok(!titles.has(title),title)
      titles.add(title)
      for(const aspect of [390/844,16/9]){
        if(shot.title==='Great hall'&&shot.site==='moria'){
          for(let f=0;f<=1;f+=.02){
            const v=frame(shot,f,aspect,true)
            const range=v.range*Math.cos(v.pitch)
            const x=(v.x-moria.x-range*Math.sin(v.heading))*1000
            const z=(v.z-moria.z+range*Math.cos(v.heading))*1000
            assert.ok(!mineWall(x,z),'Great hall camera touches a column')
          }
        }
        const still=frame(shot,0,aspect,false)
        assert.deepEqual(frame(shot,.94,aspect,false),still)
        assert.ok(inWorld(still))
        assert.ok(Number.isFinite(still.heading+still.range+still.pitch))
        assert.notEqual(frame(shot,0,aspect).heading,frame(shot,1,aspect).heading)
      }
      count++
    }
    assert.equal(sceneAt(id,179,175).shot,shots.at(-1))
  }
  assert.equal(count,52)
})

test('walking cadence is independent of frame rate and stops on arrival, teleport or pause',async()=>{
  const {Gait}=await import('../src/audio/footsteps')
  for(const fps of [13,30,60,120])for(const speed of [1.58,2.3,7.8,12.64]){
    const gait=new Gait(),p={x:1700,z:2310},hits:number[]=[]
    for(let i=0;i<=fps*10;i++){
      p.x=1700+speed*.001*i/fps
      const now=1000*i/fps
      if(gait.sample(p,now))hits.push(now)
    }
    assert.ok(Math.abs(hits.length-(speed===1.58?21:speed===2.3?27:32))<=1,JSON.stringify({speed,fps,n:hits.length}))
    for(let i=1;i<hits.length;i++)assert.ok(hits[i]-hits[i-1]>=275)
    for(let i=1;i<=20;i++)assert.ok(!gait.sample(p,10000+i*20))
    assert.ok(!gait.moving(10400))
    p.z+=7
    assert.ok(!gait.sample(p,10420))
    assert.ok(!gait.sample(undefined,10440))
    p.z-=7
    assert.ok(!gait.sample(p,10460))
    assert.ok(!gait.sample(p,20500))
  }
})

test('footfalls match platforms, interiors, stone roads, wooden and masonry bridges',async()=>{
  const {localSurface}=await import('../src/audio/footsteps')
  const {buildSites}=await import('../src/world/refinement')
  const {planSite,stream}=await import('../src/world/settlement')
  const {northSouth}=await import('../src/world/streets')
  const sites=buildSites([])
  const plan=(id:string)=>planSite(sites.find(s=>s.id===id)!)
  const at=(id:string,x:number,z:number)=>localSurface(plan(id),x,z)
  assert.equal(at('moria',0,78),'stone')
  assert.equal(at('erebor',0,-67.6),'stone')
  assert.equal(at('rivendell',1.8,-31),'stone')
  assert.equal(at('edoras',0,-15),'stone')
  assert.equal(at('hobbiton',-50,-137),'wood')
  assert.equal(at('caras-galadhon',0,16),'wood')
  assert.equal(at('caras-galadhon',-124,124),'wood')
  for(const id of ['lake-town','grey-havens']){
    const town=plan(id)
    for(const pier of town.port!.piers)assert.equal(localSurface(town,pier.x,pier.z),'wood')
  }
  for(const id of ['hobbiton','rivendell']){
    const p=plan(id)
    assert.ok(p.bridges.length)
    for(const x of p.bridges){
      const z=stream(p.site,x)
      const material=northSouth(id)?localSurface(p,z,x):localSurface(p,x,z)
      assert.equal(material,id==='hobbiton'?'wood':'stone')
    }
  }
})
