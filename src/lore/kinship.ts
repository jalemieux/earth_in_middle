import { articles, entries } from './library'
import families from '../../data/lore/families.json'

/** These are individual statements from the books. An empty parents list
 * records siblings without inferring a parent. A gap never implies that
 * the people on either side are adjacent generations. */
export const households:ReadonlyArray<{parents:string[],children:string[],sources:string[],gap?:boolean}>=families
type Tie='Parent'|'Child'|'Spouse'|'Sibling'|'Half-sibling'|'Ancestor'|'Descendant'
export interface Kin {id:string;tie:Tie;sources:string[]}
const graph=new Map<string,Kin[]>()
function link(id:string,to:string,tie:Tie,refs:string[]){
  if(id===to||!articles.has(id)||!articles.has(to))return
  const relatives=graph.get(id)??[]
  if(!relatives.some(k=>k.id===to))relatives.push({id:to,tie,sources:refs})
  graph.set(id,relatives)
}
for(const {parents,children,sources,gap} of households){
  for(const p of parents){
    if(!gap)for(const other of parents)link(p,other,'Spouse',sources)
    for(const child of children){
      link(child,p,gap?'Ancestor':'Parent',sources)
      link(p,child,gap?'Descendant':'Child',sources)
    }
  }
  if(!gap)for(const a of children)for(const b of children)link(a,b,'Sibling',sources)
}
// Two marriages of Finwë. Keep their children's parentage distinct.
for(const family of households){
  if(family.gap)continue
  for(const half of households){
    if(family===half||half.gap||!family.parents.some(id=>half.parents.includes(id)))continue
    for(const id of family.children)for(const other of half.children){
      link(id,other,'Half-sibling',[...new Set([...family.sources,...half.sources])])
    }
  }
}
export const kin=(id:string)=>graph.get(id)??[]
export const houses=[
  {name:'The Shire',ids:['frodo','bilbo','sam','merry','pippin','elanor','gerontius','lobelia']},
  {name:'The North and the Mountain',ids:['thorin','gimli','balin','dain','bard','legolas','beorn','gwaihir','bolg']},
  {name:'Gondor and the Mark',ids:['aragorn','arwen','boromir','faramir','theoden','eomer','eowyn','imrahil','eorl']},
  {name:'Númenor and the kingdoms in exile',ids:['elros','aldarion','tar-miriel','elendil','isildur','arvedui','gilraen']},
  {name:'The Eldar and the Edain',ids:['elrond','galadriel','luthien','earendil','beren','turin','feanor','fingolfin','celebrimbor']},
  {name:'The Valar',ids:['manwe','yavanna','orome','mandos','nienna']}
]
export const familyList=()=>entries(graph.keys()).sort((a,b)=>a.name.localeCompare(b.name,'en'))

/** Prefer a direct tie over taking two steps through a couple's child
 * or a pair of siblings' parent. Abbreviated lineages are a last resort.
 * The separate ancestry calculation below never counts marriages. */
export function pathsFrom(id:string) {
  const best=new Map<string,{cost:number,steps:Kin[]}>([[id,{cost:0,steps:[]}]])
  const pending=[id]
  for(let i=0;i<pending.length;i++){
    const here=pending[i],from=best.get(here)!
    for(const edge of kin(here)){
      const cost=from.cost+(isGap(edge)?30:edge.tie==='Spouse'?1.9:edge.tie==='Sibling'||edge.tie==='Half-sibling'?1.5:1)
      if((best.get(edge.id)?.cost??Infinity)<=cost)continue
      best.set(edge.id,{cost,steps:[...from.steps,edge]})
      pending.push(edge.id)
    }
  }
  best.delete(id)
  return best
}
export const isGap=(edge:Kin)=>edge.tie==='Ancestor'||edge.tie==='Descendant'

/** Describe only relationships proved by the recorded edges. The order
 * here is relative to the first name, e.g. two Child edges lead down. */
export function connectionLabel(start:string,steps:Kin[]){
  if(!steps.length)return ''
  const from=articles.get(start)!.name,to=articles.get(steps.at(-1)!.id)!.name
  const first=steps[0].tie
  if(steps.length===1&&first==='Spouse')return from+' and '+to+' are spouses.'
  if(steps.length===1&&(first==='Sibling'||first==='Half-sibling'))return from+' and '+to+' are '+first.toLowerCase()+'s.'
  const up=first==='Parent'||first==='Ancestor'
  if(!steps.every(s=>up?['Parent','Ancestor'].includes(s.tie):['Child','Descendant'].includes(s.tie)))return ''
  const [older,younger]=up?[to,from]:[from,to]
  if(steps.some(isGap))return older+' is an ancestor of '+younger+'.'
  if(steps.length>4)return younger+' descends from '+older+' through '+steps.length+' generations.'
  const relation=['','parent','grandparent','great-grandparent','great-great-grandparent'][steps.length]
  return older+' is a '+relation+' of '+younger+'.'
}

function ancestors(id:string){
  const lines=new Map<string,string[][]>()
  const climb=(path:string[])=>{
    const here=path.at(-1)!
    for(const relative of kin(here)){
      if(relative.tie!=='Parent'||path.includes(relative.id))continue
      const row=lines.get(relative.id)??[]
      row.push(path)
      lines.set(relative.id,row)
      climb([...path,relative.id])
    }
  }
  climb([id])
  return lines
}
/** A pair can share separate lines of ancestry. Count only parent-child
 * steps and stop at the nearest common person on each such line. */
export function commonLines(left:string,right:string) {
  const a=ancestors(left),b=ancestors(right)
  const pairs=new Map<string,{left:string[],right:string[],shared:string[],label:string}>()
  const ordinals=['','First','Second','Third','Fourth','Fifth','Sixth','Seventh','Eighth','Ninth']
  for(const [id,lines] of a)for(const l of lines)for(const r of b.get(id)??[]){
    const degree=Math.min(l.length,r.length)-1,apart=Math.abs(l.length-r.length)
    if(!degree||l.some(i=>r.includes(i)))continue
    const distant=apart===0?'':apart===1?' once removed':apart===2?' twice removed':' '+apart+' times removed'
    const label=ordinals[degree]?ordinals[degree]+' cousins'+distant:'Shared descent'
    const key=l.join('/')+'|'+r.join('/')
    const pair=pairs.get(key)??{left:l,right:r,shared:[],label}
    pair.shared.push(id)
    pairs.set(key,pair)
  }
  return [...pairs.values()].sort((a,b)=>a.left.length+a.right.length-b.left.length-b.right.length)
}

export function cousinExample(pair:ReturnType<typeof commonLines>[number]){
  const [long,short]=pair.left.length>pair.right.length?[pair.left,pair.right]:[pair.right,pair.left]
  if(long[0]!=='frodo'||short[0]!=='bilbo'||long.length!==short.length+1)return
  const parent=articles.get(long[1])!
  const took=parent.id==='primula'&&short.length===2
  if(!took&&!(parent.id==='drogo'&&short.length===3))return
  const ancestors=took?'grandparents':'great-grandparents'
  const degree=took?'first cousins':'second cousins'
  return `Bilbo and ${parent.name} share ${ancestors}, so they’re ${degree}. Frodo is ${parent.name.split(' ')[0]}’s son. He is one generation farther down than Bilbo. That’s what “once removed” means.`
}
