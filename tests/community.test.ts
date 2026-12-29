import { test } from 'node:test'
import assert from 'node:assert/strict'
import { loadWorld } from '../tools/model'
import { Community } from '../src/world/life'
import { neighbourhood } from '../src/world/community'
import { openLane } from '../src/world/motion'
import { planSite } from '../src/world/settlement'
import { onPier } from '../src/world/ports'
import { deck } from '../src/world/surfaces'

const world=loadWorld()
const now=1798500236.12
async function start(id='hobbiton'){
  const w=await world,plan=planSite(w.sites.find(p=>p.id===id)!)
  const map=neighbourhood(plan)
  const open=(seconds=now,clock=12,data?:unknown)=>new Community(plan,map,seconds,clock,data)
  return {map,open,town:open()}
}

test('saved and uninterrupted communities reach the same decisions at different frame rates',async()=>{
  const {town,open,map}=await start()
  const initial=town.snapshot()
  const next=open(now,12,JSON.parse(JSON.stringify(initial)))
  for(let i=0;i<map.people.length;i++)assert.deepEqual(next.observe(i),town.observe(i))
  const end=now+530
  for(let t=now;t<end;t+=.211)town.advance(t,12)
  town.advance(end,12)
  const restored=open(end,12,initial)
  assert.deepEqual(restored.state.orders,town.state.orders)
  assert.ok(initial.orders.some((o,i)=>o.completed<town.state.orders[i].completed))
  for(const [i,store] of town.state.stores.entries()){
    assert.equal(store.visits,restored.state.stores[i].visits)
    assert.ok(Math.abs(store.stock-restored.state.stores[i].stock)<1e-7)
  }
  // A long offline interval advances only a bounded 30 minutes of work.
  const short=open(now+1800,12,initial),long=open(now+36000,12,initial)
  for(const [i,a] of short.state.orders.entries()){
    const b=long.state.orders[i]
    assert.deepEqual([a.from,a.to,a.load,a.job,a.completed],[b.from,b.to,b.load,b.job,b.completed])
    assert.ok(Math.abs(a.end+34200-b.end)<1e-4)
  }
})

test('night duty, persistence of cargo, and rejection of corrupt checkpoints',async()=>{
  const {town,open,map}=await start('lake-town')
  const original=town.snapshot()
  const onLoad=original.orders.findIndex(o=>o.load>0)
  assert.notEqual(onLoad,-1)
  town.advance(now,0)
  const before=town.snapshot(),restored=open(now+63,0,JSON.parse(JSON.stringify(before)))
  for(const [i,c] of map.people.entries())assert.equal(!!restored.observe(i),c.role==='warden')
  assert.equal(restored.state.orders[onLoad].load,original.orders[onLoad].load)
  restored.advance(now+65,11)
  assert.equal(restored.observe(onLoad)?.order.job,'deliver')
  for(const bad of [null,{}, {...before,signature:'different'}, {...before,at:now+1},
    {...before,stores:before.stores.map(()=>null)}, {...before,orders:before.orders.map(o=>({...o,to:300000}))}]){
    assert.deepEqual(open(now,12,bad).state,original)
  }
})

test('a porter chooses a depleted market and inventory only moves after service',async()=>{
  const {map,town,open}=await start()
  const state=town.snapshot(),i=map.people.findIndex(p=>p.role==='market')
  const a=state.orders[i],block=map.posts[a.from].block
  const source=map.posts.findIndex(p=>p.block===block&&p.kind==='source')
  const markets=map.posts.flatMap((p,j)=>p.block===block&&p.kind==='market'?[j]:[])
  assert.ok(markets.length>=2)
  Object.assign(a,{from:source,to:source,start:now-10,arrival:now-7,end:now,job:'collect',energy:100,load:0})
  for(const [j,s] of state.stores.entries())s.stock=map.posts[j].capacity
  for(const k of markets.slice(0,2)){
    state.stores[k].stock=0
    const sim=open(now,12,state),order=sim.state.orders[i]
    assert.equal(order.to,k)
    assert.equal(order.load,2)
    assert.equal(sim.state.stores[source].stock,map.posts[source].capacity-2)
    assert.equal(sim.state.stores[k].stock,0)
    state.stores[k].stock=map.posts[k].capacity
  }
})

test('residents stay on dry, traversable lanes, stairs and decks in every community',async()=>{
  const w=await world
  let sites=0,people=0,moves=0
  for(const s of w.sites){
    const plan=planSite(s),map=neighbourhood(plan)
    if(!map.people.length)continue
    sites++
    people+=map.people.length
    const town=new Community(plan,map,now,12)
    await w.focus(s,2,2)
    const sample=w.sampler(s.x-1,s.z-1,2),base=Math.max(0,sample(s.x,s.z))
    const ground=(x:number,z:number)=>Math.max(0,sample(s.x+x*.001,s.z+z*.001))-base
    for(let j=0;j<=420;j+=7){
      town.advance(now+j,12)
      for(const [i,p] of map.people.entries()){
        const {x,z}=town.observe(i)!
        assert.ok(openLane(plan,x,z),p.id+' is obstructed')
        const h=ground(x,z)
        assert.ok(Number.isFinite(deck(plan,x,z,h,ground)))
        if(plan.port&&!onPier(plan.port,x,z))assert.ok(Math.abs(h-plan.port.tide)>.06,p.id+' in water')
        moves++
      }
    }
  }
  assert.ok(people>=1700&&sites>=63&&moves>=100000,JSON.stringify({sites,people,moves}))
})
