import { index, fold, type Location } from '../world/catalog'
import { routeIndex } from '../world/routes'
import { profiles } from '../guide/profiles'
import { visits } from '../guide/places'
import { sources } from './books'
import people from '../../data/lore/people.json'
import characters from '../../data/lore/characters.json'
import places from '../../data/lore/places.json'
import landmarks from '../../data/lore/landmarks.json'
import regions from '../../data/lore/regions.json'
import roads from '../../data/lore/roads.json'
import rivers from '../../data/lore/rivers.json'
import groups from '../../data/lore/peoples.json'
import objects from '../../data/lore/objects.json'
import events from '../../data/lore/events.json'
import traditions from '../../data/lore/traditions.json'
import lands from '../../data/lore/lands.json'
import journeys from '../../data/lore/journeys.json'

export interface Paragraph {heading?:string;body:string;sources:string[];scene?:{id:string;caption:string;alt:string}}
export interface Fact {label:string;value:string;sources:string[]}
export interface Article {
  id:string
  name?:string
  aliases?:string[]
  kind?:string
  when?:string
  date?:string
  gateway?:string
  text:Paragraph[]
  facts?:Fact[]
  /** A place to explore for this biography, landmark or event. */
  setting?:string
  illustrationAlt?:string
  thumbnailPosition?:string
  illustrationCaption?:string
  interior?:boolean
  note?:string
  links?:string[]
  bonds?:{id:string;label:string}[]
}
const volumes={
  Characters:[...characters,...people],
  Places:places,Landmarks:landmarks,Regions:regions,Rivers:rivers,Roads:roads,Peoples:groups,
  Objects:objects,Events:events,Journeys:journeys,'Older lands':lands,Traditions:traditions
} satisfies Record<string,Article[]>
export type Shelf=keyof typeof volumes
export const shelves=Object.keys(volumes) as Shelf[]
export interface Entry extends Article {
  name:string
  kind:string
  shelf:Shelf
  aliases:string[]
  place?:Location
  profile?:typeof profiles[number]
  refs:string[]
  outgoing:Set<string>
  incoming:Set<string>
}
export const articles=new Map<string,Entry>()
export const mentions=new Map<string,Entry[]>()
export const inline=/\[([a-z0-9-]+)(?:\/([^\[\]]+))?\]/g
const profilesById=new Map(profiles.map(p=>[p.id,p]))
export function labelFor(id:string) {
  return articles.get(id)?.name??index.get(id)?.name??profilesById.get(id)?.name??id.replaceAll('-',' ').replace(/\b[a-z]/g,c=>c.toUpperCase())
}
export function plain(line:string) {
  return line.replace(inline,(_,id,name)=>name??labelFor(id))
}
function uniqueNames(name:string,names:string[]){
  const aliasKey=(s:string)=>fold(s).replace(/^the /,'')
  const seen=new Set([aliasKey(name)])
  return names.filter(n=>{
    const key=aliasKey(n)
    if(!key||seen.has(key))return false
    seen.add(key)
    return true
  })
}
function add(shelf:Shelf,article:Article){
  const {id}=article,place=index.get(id),profile=profilesById.get(id)
  const journey=id.startsWith('journey-')?routeIndex.get(id.slice(8)):undefined
  const name=article.name??place?.name??profile?.heading
  if(!name||articles.has(id))throw Error('Missing or duplicate lore identity '+id)
  const kind=article.kind??place?.kind??profile?.kind??shelf
  const refs=Array.from(new Set([...article.text,...article.facts??[]].flatMap(p=>p.sources)))
  const aliases=uniqueNames(name,[...article.aliases??[],...place?.aliases??[],profile?.name??'',journey?.name??''])
  const outgoing=new Set([
    ...article.bonds?.map(b=>b.id)??[],
    ...article.text.flatMap(p=>[...p.body.matchAll(inline)].map(m=>m[1])),
    ...article.facts?.flatMap(p=>[...p.value.matchAll(inline)].map(m=>m[1]))??[],
    ...[...article.note?.matchAll(inline)??[]].map(m=>m[1]),
    ...journey?.stops.map(s=>s.at)??[],
    ...article.links??[],
    ...article.setting?[article.setting]:[],
    ...(place?visits[id]??[]:[]),
    ...(profile?[profile.place]:[])
  ])
  outgoing.delete(id)
  const entry={...article,shelf,place,profile,name,kind,aliases,refs,outgoing,incoming:new Set<string>()}
  articles.set(id,entry)
  for(const key of refs){
    if(!mentions.has(key))mentions.set(key,[])
    mentions.get(key)!.push(entry)
  }
}
for(const shelf of shelves)for(const record of volumes[shelf])add(shelf,record)
for(const a of articles.values())for(const id of a.outgoing)articles.get(id)?.incoming.add(a.id)
export function entries(ids:Iterable<string>){
  const out:Entry[]=[]
  for(const id of ids){const item=articles.get(id);if(item)out.push(item)}
  return out
}
export function connections(a:Entry){
  return entries(new Set([...a.outgoing,...a.incoming]))
}
// File "The Shire" with S and "Éomer" with E. A heading may begin with
// an article even when its ordinary search name does not.
const sortName=(e:Entry)=>fold(e.name).replace(/^(?:the|a|an) /,'')
export const initial=(e:Entry)=>sortName(e)[0].toUpperCase()
const byName=(a:Entry,b:Entry)=>sortName(a).localeCompare(sortName(b),'en')
export const library=[...articles.values()].sort(byName)
export const chronology=library.filter(a=>a.when).sort((a,b)=>a.when!.localeCompare(b.when!))
export function byShelf(shelf:Shelf){
  return shelf==='Events'?chronology:library.filter(a=>a.shelf===shelf)
}
export const books=[...new Set([...sources.values()].map(ref=>ref.book))]
export function bookSections(title:string){
  return Array.from(sources.values()).filter(s=>s.book===title&&mentions.has(s.key))
}

function normal(s:string){return fold(s).replace(/\bthe\b/g,' ').replace(/\s+/g,' ').trim()}
const titles=new Map(library.map(e=>[normal(e.name),e]))
export function nameMatch(name:string){
  return titles.get(normal(name))
}
const terms=new Map<Entry,{names:string[],identity:string,full:string}>()
function fields(a:Entry){
  let cached=terms.get(a)
  if(!cached){
    const names=[a.name,...a.aliases].map(normal)
    const identity=normal([a.kind,a.shelf,a.profile?.aliases,a.place?.region,a.date,a.id,a.setting&&labelFor(a.setting)].join(' '))
    const full=normal([
      ...a.text.map(p=>(p.heading??'')+' '+plain(p.body)),
      ...a.facts?.map(f=>f.label+' '+plain(f.value))??[],plain(a.note??'')
    ].join(' '))
    cached={names,identity,full}
    terms.set(a,cached)
  }
  return cached
}
export function lookup(query:string,pool=library,onlyNames=false){
  const q=normal(query)
  if(!q)return onlyNames?[]:pool
  const words=q.split(' ')
  return pool.map(a=>{
    const {names,identity,full}=fields(a)
    const points=Math.max(...names.map((n,i)=>
      (n===q?100:n.startsWith(q)?80:n.includes(' '+q)?70:n.includes(q)?55:0)-(i?3:0)))
    if(points>0)return {a,points}
    if(onlyNames||q.length<3)return {a,points:0}
    const tier=identity.includes(q)?42:full.includes(q)?27:
      words.every(w=>(names.join(' ')+' '+identity+' '+full).includes(w))?12:0
    return {a,points:tier}
  }).filter(v=>v.points>0).sort((a,b)=>b.points-a.points||Number(!!b.a.profile)-Number(!!a.a.profile)||
    Number(!!b.a.place)-Number(!!a.a.place)||byName(a.a,b.a)).map(v=>v.a)
}

/** Show why an article appears in results, keeping spelling and accents
 * from the text. Only build excerpts for the current page of results. */
export function searchCaption(a:Entry,query:string){
  const q=normal(query)
  if(!q||normal(a.name).includes(q))return
  const alias=a.aliases.find(n=>normal(n).includes(q))
  if(alias)return alias
  if(q.length<3||fields(a).identity.includes(q))return
  const lines=[...a.text.flatMap(p=>[p.heading??'',plain(p.body)]),
    ...a.facts?.map(f=>f.label+' · '+plain(f.value))??[],plain(a.note??'')]
  const phrase=lines.find(s=>normal(s).includes(q))
  if(!phrase)return
  const words=phrase.split(/\s+/)
  const term=q.split(' ')[0]
  const hit=words.findIndex(w=>fold(w).includes(term))
  const start=Math.max(0,hit-4),end=Math.min(words.length,hit+Math.max(q.split(' ').length+4,9))
  return (start?'…':'')+words.slice(start,end).join(' ')+(end<words.length?'…':'')
}
export const gatewayUrl=(page:string)=>'https://tolkiengateway.net/wiki/'+encodeURIComponent(page.replaceAll(' ','_'))
export const count=(n:number,unit:string)=>n.toLocaleString('en')+' '+unit+(n===1?'':'s')
