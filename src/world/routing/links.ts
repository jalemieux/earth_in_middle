import { index, inWorld, regionAt } from '../catalog'
import type { Point } from '../math'
import { maxStops, type Stop, type Preferences } from './types'

export function mapStop(p:Point&{id?:string}):Stop{
  const named=index.get(p.id??'')
  if(named?.walkApproach){
    const [x,z]=named.walkApproach
    return {x,z,name:named.name+(['rauros','sarn-gebir','argonath'].includes(named.id)?' · west bank':''),id:named.id}
  }
  if(named)return {x:named.x,z:named.z,name:named.name,id:named.id}
  return {x:+p.x.toFixed(6),z:+p.z.toFixed(6),name:regionAt(p).name+' pin'}
}
export function routeQuery(stops:Stop[],prefs:Preferences){
  const q=new URLSearchParams()
  for(const [i,p] of stops.entries())q.append(i===0?'from':i===stops.length-1?'to':'via',p.id??[p.x,p.z].join(','))
  if(prefs.ferries===false)q.set('ferries','0')
  if(prefs.passages)q.set('passages','1')
  if(!prefs.roads)q.set('roads','0')
  return q.toString()
}
export function readRoute(query:URLSearchParams){
  const via=query.getAll('via')
  if(via.length+2>maxStops)throw Error('Choose up to '+maxStops+' stops.')
  const stops=[query.get('from'),...via,query.get('to')].map(id=>{
    if(!id)return null
    const p=index.get(id)
    if(p)return mapStop(p)
    if(/^\d+(?:\.\d+)?,\d+(?:\.\d+)?$/.test(id)){
      const [x,z]=id.split(',').map(Number)
      if(inWorld({x,z}))return mapStop({x,z})
    }
    throw Error('A stop in this link is outside the atlas or could not be found.')
  })
  return {stops,prefs:{ferries:query.get('ferries')!=='0',passages:query.get('passages')==='1',roads:query.get('roads')!=='0'}}
}
