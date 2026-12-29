import { inWorld, index, type Location } from '../world/catalog'
import { validatePatch, type Patch } from '../world/refinement'
import { defaults, type Layers } from '../view/options'
import { clamp, type Point } from '../world/math'
import { type View, home } from '../view/navigation'

export interface Favorite {location:Location; view:View; hours?:number}
export interface TourActions {
  tourBookmark(id:string,view?:Favorite):{saved:boolean;local:boolean}
  readonly canExploreScene:boolean
  exploreScene(view:View,hours:number):void
}
export interface Stored { layers:Layers; saved:Favorite[]; patches:Patch[]; routes:string[] }
const storageKey='west-of-middle-earth/v1'
export function readPreferences():Stored {
  const clean=():Stored=>({ layers:{...defaults}, saved:[], patches:[], routes:[] })
  try {
    const raw:Stored=JSON.parse(localStorage.getItem(storageKey)??'null')
    if(!raw)return clean()
    const {layers}=clean()
    for(const [k,v] of Object.entries(defaults)) {
      const value=raw.layers?.[k as keyof Layers]
      if(typeof value===typeof v) Object.assign(layers,{[k]:value})
    }
    layers.hours=clamp(layers.hours,0,24)
    layers.style=clamp(Math.round(layers.style),0,2)
    layers.quality=clamp(layers.quality,.72,1.4)
    const saved:Favorite[]=[]
    for(const f of Array.isArray(raw.saved)?raw.saved:[]) {
      if(!f?.location||!f.view||!inWorld(f.location)||!inWorld(f.view)||!/^[a-z0-9-]+$/.test(f.location.id))continue
      if(![f.view.heading,f.view.range,f.view.pitch,f.view.altitude].every(Number.isFinite)||!['map','fly','walk'].includes(f.view.mode))continue
      const known=index.get(f.location.id)
      if(known){
        const v={...f.view,x:f.view.x+known.x-f.location.x,z:f.view.z+known.z-f.location.z}
        saved.push({location:known,view:inWorld(v)?v:f.view})
      }else if(f.location.kind==='pin'&&typeof f.location.name==='string'&&typeof f.location.description==='string')saved.push(f)
    }
    const patches:Patch[]=[]
    for(const item of Array.isArray(raw.patches)?raw.patches:[]){
      // A relocation in a new edition should carry its local improvements
      // with it. File imports still have to match the canonical anchor.
      const known=item?.place?index.get(item.place):undefined
      try{patches.push(validatePatch(known?{...item,x:known.x,z:known.z,name:known.name}:item))}
      catch{ /* An invalid item must not discard unrelated work. */ }
    }
    return { layers,saved,patches,routes:Array.isArray(raw.routes)?raw.routes:[] }
  }catch{return clean()}
}
export function store(data:Stored) {
  try {
    localStorage.setItem(storageKey,JSON.stringify(data))
    return true
  } catch{return false}
}
export function shareLink(s:View,selected?:Location) {
  const params=new URLSearchParams({
    mode:s.mode,x:s.x.toFixed(6),z:s.z.toFixed(6),r:s.range.toFixed(6),h:s.heading.toFixed(5),
    p:s.pitch.toFixed(5),a:s.altitude.toFixed(6)
  })
  if(selected)params.set('place',selected.id)
  const link=new URL(location.href)
  link.hash=params.toString()
  return link.href
}
export function parseLink(input:string) {
  const q=new URLSearchParams(input.replace(/^#/,''))
  const mode=q.get('mode')
  if(!mode||!['map','fly','walk'].includes(mode))return
  const ns=['x','z','r','h','p','a']
  if(ns.some(k=>!q.has(k)||!Number.isFinite(Number(q.get(k)))))return
  const [x,z,range,heading,pitch,altitude]=ns.map(k=>Number(q.get(k)))
  if(!inWorld({x,z}))return
  const view={...home,x,z,range,heading,pitch,altitude,mode:mode as View['mode']}
  return {view,id:q.get('place')??undefined}
}
export function customId(p:Point) {return 'site-'+Math.round(100000*p.x)+'-'+Math.round(100000*p.z)}
export function download(file:Blob,name:string) {
  const url=URL.createObjectURL(file)
  const a=document.createElement('a')
  a.download=name;a.href=url;a.click()
  setTimeout(()=>URL.revokeObjectURL(url),1000)
}
export function downloadJSON(object:unknown,name:string) {
  download(new Blob([JSON.stringify(object,null,2)],{type:'application/json'}),name+'.json')
}
