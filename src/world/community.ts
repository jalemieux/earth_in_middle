import { between, distance, hash2, type Point } from './math'
import { footways, openLane, residents, type Resident } from './motion'
import { Frontier } from './routing/heap'
import type { Plan } from './settlement'

export type PostKind='source'|'market'|'house'|'watch'
export type Post=Point&{kind:PostKind;label:string;node:number;block:number;capacity:number}
export type Citizen=Resident&{home:number}
export type Neighbourhood={
  signature:string
  supply:string
  people:Citizen[]
  points:Point[]
  links:number[][]
  posts:Post[]
}
export type Walk={points:Point[];metres:number;stops:number[]}
type Tree={distance:Float64Array;prev:Int32Array}

/** One Dijkstra tree per destination, shared by all workers in a neighbourhood. */
export class LocalPaths {
  private trees=new Map<number,Tree>()
  private paths=new Map<number,Walk>()
  constructor(readonly streets:Neighbourhood){}
  private tree(to:number){
    const found=this.trees.get(to)
    if(found)return found
    const {posts,points,links}=this.streets
    const start=posts[to].node
    const d=new Float64Array(points.length).fill(Infinity)
    const prev=new Int32Array(points.length).fill(-1),q=new Frontier()
    const seen=new Uint8Array(points.length)
    q.push(start,0)
    d[start]=0
    while(q.length){
      const u=q.pop()
      if(seen[u])continue
      seen[u]=1
      for(const v of links[u]){
        const cost=d[u]+distance(points[u],points[v])
        if(cost>=d[v])continue
        d[v]=cost
        prev[v]=u
        q.push(v,cost)
      }
    }
    this.trees.set(to,{distance:d,prev})
    return this.trees.get(to)!
  }
  cost(from:number,to:number){return this.tree(to).distance[this.streets.posts[from].node]}
  walk(from:number,to:number){
    const {points,posts}=this.streets,key=from*posts.length+to
    const cached=this.paths.get(key)
    if(cached)return cached
    const {prev}=this.tree(to),path:Point[]=[],stops:number[]=[]
    let metres=0
    for(let i=posts[from].node;i>=0;i=prev[i]){
      if(path.length)metres+=distance(path[path.length-1],points[i])
      path.push(points[i]);stops.push(metres)
    }
    if(path.at(-1)!==points[posts[to].node])throw Error('Disconnected street assignment.')
    const w={points:path,metres,stops}
    this.paths.set(key,w)
    return w
  }
}

/** Intersections connect only where the space between the two streets is
 * safe for walking too. Sampling each shortcut prevents cutting a pier corner. */
function buildStreets(plan:Plan,rows:Point[][]){
  const points:Point[]=[],links:number[][]=[],bins=new Map<number,number[]>()
  const cell=(n:number)=>Math.floor(n/4)
  const join=(a:number,b:number)=>{
    if(a===b||links[a].includes(b))return
    const p=points[a],q=points[b],n=Math.ceil(distance(p,q)/.46)
    for(let i=1;i<n;i++){
      const v=between(p,q,i/n)
      if(!openLane(plan,v.x,v.z))return
    }
    links[a].push(b)
    links[b].push(a)
  }
  for(const row of rows){
    let last=-1
    for(const p of row){
      const x=cell(p.x),z=cell(p.z)
      const near:number[]=[]
      let id=-1
      for(let i=x-1;i<=x+1;i++)for(let j=z-1;j<=z+1;j++){
        for(const k of bins.get(i*1024+j)??[]){
          const d=distance(p,points[k])
          if(d<.13)id=k
          else if(d<2.57)near.push(k)
        }
      }
      if(id<0){
        id=points.push(p)-1
        links.push([])
        const key=x*1024+z
        if(!bins.has(key))bins.set(key,[])
        bins.get(key)!.push(id)
      }
      if(last>=0)join(id,last)
      for(const k of near)join(id,k)
      last=id
    }
  }
  const seen=new Uint8Array(points.length),blocks:number[][]=[]
  for(let i=0;i<points.length;i++){
    if(seen[i])continue
    const block=[i]
    seen[i]=1
    for(let j=0;j<block.length;j++)for(const k of links[block[j]]){
      if(!seen[k]){block.push(k);seen[k]=1}
    }
    if(block.length>=6)blocks.push(block)
  }
  blocks.sort((a,b)=>b.length-a.length)
  return {points,links,blocks}
}
const names:Record<PostKind,string>={
  market:'the market',house:'a household',watch:'the crossroads',source:'the storehouse'
}
export function supportsLife(plan:Plan){
  const s=plan.site
  return !['greatHall','darkTower','caldera','dwarfGate','gate','westGate','pillars','morgul','watchhill'].includes(plan.landmark)&&
    s.kind!=='ruin'&&s.style!=='dark'&&s.buildings>0
}

/** Plain, exportable data. Anchor jobs at the street nearest the actual
 * mill, pier, frontages or landmark. Never spawn inside the building. */
export function neighbourhood(plan:Plan):Neighbourhood {
  const site=plan.site
  const rows=supportsLife(plan)?footways(plan):[]
  const {points,links,blocks}=buildStreets(plan,rows)
  const base=residents(plan,rows)
  const mill=plan.buildings.find(b=>b.type==='mill')
  const supply=plan.port?'fish':mill?'flour':site.style==='rohan'?'oats':site.style==='gondor'?'bread':
    site.style==='elven'||site.style==='mallorn'?'fruit':'provisions'
  const posts:Post[]=[],people:Citizen[]=[]
  const labels={...names}
  if(plan.landmark==='whiteCity')labels.watch='the gate road'
  if(plan.port)labels.source='the quay'
  if(site.id==='edoras')labels.source='the lower gate'
  if(site.id==='minas-tirith')labels.source='the Great Gate'
  if(plan.landmark==='inn')labels.market='the inn'
  const types:PostKind[]=['market','source','house','watch','house','house','source','watch','house','market']
  for(const [block,ids] of blocks.slice(0,5).entries()){
    if(block>0&&ids.length<24)break
    const placed:Post[]=[]
    const count=Math.min(24,Math.max(3,Math.round(ids.length/18)))
    for(let i=0;i<count;i++){
      const kind=types[i%types.length]
      const aim=i===0?{x:0,z:0}:i===1?mill??(plan.port?{x:-116,z:0}:site.id==='minas-tirith'?{x:422,z:0}:{x:0,z:-218}):undefined
      let best=Infinity,node=-1
      for(const j of ids){
        const p=points[j]
        const gap=placed.length?Math.min(...placed.map(q=>distance(p,q))):Infinity
        if(gap<Math.min(12,ids.length*.63))continue
        const cost=aim?distance(p,aim):
          -Math.min(103,gap)+hash2(i,j,site.seed)*8-(kind==='watch'?links[j].length*1.7:0)
        if(cost<best){best=cost;node=j}
      }
      if(node<0)break
      const p=points[node]
      let label=labels[kind]
      if(kind==='source'&&mill&&distance(mill,p)<26)label='the mill'
      else if(kind==='source'&&i>1&&!plan.port)label='the storehouse'
      if(kind==='market'&&site.kind==='house')label='the doorstep'
      if(kind==='house'){
        const dir=Math.abs(p.x)>Math.abs(p.z)?(p.x<0?'west':'east'):(p.z<0?'north':'south')
        label='the '+dir+(site.id==='lake-town'?' quay':' lane')
      }
      placed.push({...p,node,block,kind,label,capacity:kind==='source'?12:kind==='market'?9:4})
    }
    if(placed.length>=3)posts.push(...placed)
  }
  const homes=posts.flatMap((p,i)=>p.kind==='house'?[i]:[])
  if(homes.length)for(const [i,p] of base.slice(0,Math.min(48,posts.length*2)).entries()){
    const home=homes[i%homes.length]
    people.push({...p,home})
  }
  let hash=site.seed
  for(const p of posts)hash=Math.imul(hash^Math.round(p.x*311+p.z*199+p.node),16777619)
  const signature=[site.id,points.length,people.length,hash].join('/')
  return {signature,supply,posts,points,links,people}
}
