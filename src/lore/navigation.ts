import { shelves, type Shelf } from './library'
import { pathsFrom } from './kinship'

export const periods=[
  ['0','Before the Sun'],['1','First Age'],['2','Second Age'],
  ['3','Third Age'],['war','War of the Ring'],['4','Fourth Age']
]
export const periodOf=(when:string,period?:string)=>!period||(
  period==='war'?when>='3-3018'&&when<'3-3020':when.startsWith(period+'-')
)
export interface Visit {
  id:string;filter:'All'|Shelf;query:string;offset:number;limit:number;focus?:string;focusIndex?:number;letter?:string
  illustrationRatio?:number
  expanded?:number[];stopsScroll?:number;relative?:string;period?:string
}
const shelfKey=(s:Shelf)=>s.toLowerCase().replaceAll(' ','-')
export function fresh(key:string):Visit{
  const filter=shelves.find(s=>shelfKey(s)===key)
  return {id:filter?'library':key,filter:filter??'All',query:'',offset:0,limit:36}
}
// Keep the original fragment byte for byte. Both the guide and the atlas
// have their own fragment grammar (including flags without an equals sign).
export function withoutReader(hash:string){
  const rest=hash.slice(1).split('&').filter(s=>s&&!/^(lore|find|era|kin|letter)=/.test(s))
  return rest.length?'#'+rest.join('&'):''
}
export function readingAt(hash:string){
  const params=new URLSearchParams(hash.slice(1))
  const v=fresh(params.get('lore')||'library')
  if(v.id==='library'||v.id==='timeline'||v.id==='books'||v.id==='families'){
    v.query=params.get('find')??''
    const letter=params.get('letter')?.toUpperCase()
    if(v.id==='library'&&v.filter!=='Events'&&!v.query&&letter&&/^[A-Z]$/.test(letter))v.letter=letter
    const period=params.get('era')
    if(period&&(v.id==='timeline'||v.filter==='Events')&&periods.some(([code])=>code===period))v.period=period
  }
  if(v.id.startsWith('family-')){
    const relative=params.get('kin')
    if(relative&&pathsFrom(v.id.slice(7)).has(relative))v.relative=relative
  }
  return v
}
export function readingLink(v:Visit,parent=''){
  const lore=v.id==='library'&&v.filter!=='All'?shelfKey(v.filter):v.id
  const params=new URLSearchParams({lore})
  if(v.period)params.set('era',v.period)
  if(v.query)params.set('find',v.query)
  if(v.letter)params.set('letter',v.letter)
  if(v.relative)params.set('kin',v.relative)
  return (parent?parent+'&':'#')+params
}
