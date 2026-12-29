import { between, clamp, distance, hash2, mix, smooth, type Point } from './math'
import { LocalPaths, type Citizen, type Neighbourhood, type Post, type Walk } from './community'
import { openLane } from './motion'
import type { Plan } from './settlement'

type Job='collect'|'deliver'|'patrol'|'rest'|'off'
export type Assignment={from:number;to:number;job:Job;start:number;arrival:number;end:number;
  load:number;steps:number;energy:number;completed:number}
type Store={stock:number;visits:number;checked:number}
export type Ledger={signature:string;at:number;hours:number;orders:Assignment[];stores:Store[]}
export type Activity=Point&{yaw:number;moving:boolean;stride:number;progress:number;load:number;
  person:Citizen;order:Assignment;destination:Post;origin:Post;remaining:number;elapsed:number}

const onDuty=(p:Citizen,hours:number)=>p.start<=hours&&hours<p.end
const finite=(v:unknown):v is number=>typeof v==='number'&&Number.isFinite(v)
const jobs=new Set<Job>(['collect','deliver','patrol','rest','off'])
const capacity=(q:Post)=>q.kind==='source'?1/26:q.kind==='market'?-1/116:q.kind==='house'?-1/161:0

function valid(n:Neighbourhood,value:unknown,now:number):value is Ledger{
  if(!value||typeof value!=='object')return false
  const v=value as Ledger
  if(n.signature!==v.signature||!finite(v.at)||v.at>now||!finite(v.hours)||v.hours<0||v.hours>24)return false
  if(!Array.isArray(v.stores)||!Array.isArray(v.orders)||v.stores.length!==n.posts.length||v.orders.length!==n.people.length)return false
  return v.stores.every((s,i)=>s&&finite(s.stock)&&s.stock>=0&&s.stock<=n.posts[i].capacity&&
    finite(s.visits)&&finite(s.checked))&&v.orders.every((a,i)=>a&&jobs.has(a.job)&&
      Number.isInteger(a.from)&&Number.isInteger(a.to)&&n.posts[a.from]?.block===n.posts[n.people[i].home].block&&
      n.posts[a.to]?.block===n.posts[a.from].block&&finite(a.end)&&finite(a.arrival)&&finite(a.start)&&
      a.start<=v.at&&a.arrival>=a.start&&a.end>=a.arrival&&(a.end>=v.at||a.job==='off')&&a.end<=v.at+9999&&
      [a.steps,a.energy,a.completed,a.load].every(finite)&&a.load>=0&&a.load<=3)
}

function sample(w:Walk,d:number){
  if(d<=0||w.metres===0)return w.points[0]
  if(d>=w.metres)return w.points.at(-1)!
  let l=1,r=w.points.length-1
  while(l<r){
    const i=(l+r)>>1
    if(w.stops[i]<d)l=i+1
    else r=i
  }
  return between(w.points[l-1],w.points[l],(d-w.stops[l-1])/(w.stops[l]-w.stops[l-1]))
}

/** A settlement advances between decisions, irrespective of render FPS.
 * Source posts replenish and households consume stocks as time passes.
 * Each worker chooses from the needs left unclaimed by their neighbours. */
export class Community {
  readonly paths:LocalPaths
  readonly state:Ledger
  constructor(readonly plan:Plan,readonly map:Neighbourhood,seconds:number,hours:number,previous?:unknown){
    this.paths=new LocalPaths(map)
    if(valid(map,previous,seconds)){
      this.state=structuredClone(previous)
    }else{
      const at=seconds-321
      this.state={signature:map.signature,at,hours,
        stores:map.posts.map((p,i)=>({stock:Math.floor(p.capacity*(.18+.77*hash2(i,1,plan.site.seed))),visits:0,checked:at-233*hash2(11,i,plan.site.seed)})),
        orders:map.people.map(p=>({
          from:p.home,to:p.home,job:onDuty(p,hours)?'rest':'off',start:at,arrival:at,
          end:at+p.offset%47,load:0,steps:0,energy:72+p.offset%29,completed:0
        }))}
    }
    this.advance(seconds,hours)
  }
  private advanceStores(at:number){
    const dt=at-this.state.at
    if(dt<=0)return
    for(const [i,post] of this.map.posts.entries()){
      const s=this.state.stores[i]
      s.stock=clamp(s.stock+dt*capacity(post),0,post.capacity)
    }
    this.state.at=at
  }
  private finish(i:number,now:number,hours:number){
    const n=this.map,ledger=this.state,p=n.people[i],a=ledger.orders[i]
    const from=a.to,store=ledger.stores[from]
    // Inventory changes on service completion, never when setting out.
    if(a.job==='collect'){
      const amount=Math.min(2,Math.floor(store.stock))
      store.stock-=amount
      a.load=amount
    }else if(a.job==='deliver'){
      const amount=Math.min(a.load,Math.floor(n.posts[from].capacity-store.stock+.0001))
      store.stock+=amount
      a.load-=amount
      if(amount){a.completed++;store.visits++}
    }else if(a.job==='patrol'){
      store.checked=now;store.visits++;a.completed++
    }else a.energy=100
    if(!onDuty(p,hours)){
      Object.assign(a,{job:'off',from,to:from,start:now,arrival:now,end:now})
      return
    }
    const job:Job=a.energy<18?'rest':p.role==='warden'?'patrol':a.load?'deliver':'collect'
    const seed=this.plan.site.seed
    const busy=new Uint8Array(n.posts.length)
    for(const other of ledger.orders)if(other!==a&&other.job!=='off')busy[other.to]++
    const home=n.posts[p.home]
    let choice=-1,best=-Infinity
    for(const [j,post] of n.posts.entries()){
      if(post.block!==home.block||j===from&&job!=='rest')continue
      const s=ledger.stores[j]
      let score=0
      switch(job){
        case 'rest':
          if(j!==p.home)continue
          break
        case 'collect':
          if(post.kind!=='source'&&post.kind!=='market')continue
          score=s.stock*1.65+(post.kind==='market'&&p.role==='courier'?5:0)
          break
        case 'deliver':
          if(post.kind!=='market'&&post.kind!=='house')continue
          score=Math.max(0,post.capacity-s.stock)*4.4
          if(post.kind==='house'&&p.role==='courier')score+=14
          if(post.kind==='market'&&p.role==='gardener')score+=5
          if(post.capacity-s.stock<1)score-=24
          break
        case 'patrol':
          score=Math.min(26,(now-s.checked)/18)+(post.kind==='watch'?9:0)
      }
      const d=this.paths.cost(from,j)
      score+=hash2(i*113+a.steps,j,seed)*6.3-d*.037-busy[j]*7.8
      if(score>best){best=score;choice=j}
    }
    const to=choice<0?p.home:choice
    const path=this.paths.walk(from,to)
    const travel=path.metres/p.pace
    const dwell=(job==='rest'?28:job==='patrol'?6:10)+hash2(a.steps,i,seed)*15
    Object.assign(a,{from,to,job:choice<0?'rest':job,start:now,arrival:now+travel,end:now+travel+dwell})
    a.steps++
    a.energy-=Math.min(38,5+path.metres*.075)
  }
  advance(seconds:number,hours:number) {
    const l=this.state
    if(!finite(seconds)||seconds<l.at)return
    // Bound catch-up in a suspended browser and on later visits. Preserve
    // cargo, stock, position and the order of pending decisions across the gap.
    const idle=seconds-l.at-1800
    if(idle>0){
      for(const a of l.orders){a.start+=idle;a.end+=idle;a.arrival+=idle}
      for(const s of l.stores)s.checked+=idle
      l.at+=idle
    }
    while(true){
      let next=seconds,id=-1
      for(const [i,a] of l.orders.entries())if(a.job!=='off'&&a.end<=next){
        id=i;next=a.end
      }
      if(id<0)break
      this.advanceStores(next)
      this.finish(id,next,l.hours)
    }
    this.advanceStores(seconds)
    if(hours!==l.hours){
      l.hours=hours
      for(const [i,a] of l.orders.entries()){
        const p=this.map.people[i]
        if(!onDuty(p,hours)&&a.job!=='off'){
          const home=p.home
          Object.assign(a,{job:'off',from:home,to:home,start:seconds,arrival:seconds,end:seconds})
        }else if(onDuty(p,hours)&&a.job==='off')this.finish(i,seconds,hours)
      }
    }
  }
  observe(i:number):Activity|undefined {
    const p=this.map.people[i],a=this.state.orders[i]
    if(!a||a.job==='off')return
    const walk=this.paths.walk(a.from,a.to),elapsed=this.state.at-a.start
    const d=clamp(elapsed*p.pace,0,walk.metres),moving=this.state.at<a.arrival
    const at=sample(walk,d)
    const reach=1.22+(p.laneOffset??0)
    const u=sample(walk,d-reach),v=sample(walk,d+reach)
    const yaw=distance(u,v)<.001?p.offset:Math.atan2(v.x-u.x,v.z-u.z)
    // Approach the kerb gradually and fall back to the lane centre when
    // the ground on the right is a wall, an open bank or water.
    const linear=distance(u,v)/Math.max(.001,Math.min(2*reach,d+reach,reach+walk.metres-d))
    const side=((p.laneOffset??0)*.61+.185+p.dye*.285)*smooth(.42,.956,linear)
    const nearStart=d<walk.metres/2
    const post=nearStart?a.from:a.to
    const turn=hash2(i,post,this.plan.site.seed)*2*Math.PI
    const spread=.35+hash2(post,i,516)*.71
    const blend=smooth(0,Math.max(3.4,side*3.12),Math.min(d,walk.metres-d))
    let x=at.x+mix(spread*Math.cos(turn),side*Math.cos(yaw),blend)
    let z=at.z+mix(spread*Math.sin(turn),-side*Math.sin(yaw),blend)
    if(!openLane(this.plan,x,z)){
      let lo=0,hi=1
      for(let j=0;j<5;j++){
        const t=(lo+hi)/2
        if(openLane(this.plan,mix(at.x,x,t),mix(at.z,z,t)))lo=t
        else hi=t
      }
      x=mix(at.x,x,lo);z=mix(at.z,z,lo)
    }
    const progress=walk.metres?d/walk.metres:1
    return {x,z,yaw,moving,progress,elapsed,load:a.load,person:p,order:a,
      stride:moving?(d/(p.height*.742))%1:0,remaining:walk.metres-d,
      destination:this.map.posts[a.to],origin:this.map.posts[a.from]}
  }
  snapshot():Ledger{return structuredClone(this.state)}
}
