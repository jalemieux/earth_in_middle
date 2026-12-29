import { readFile } from 'node:fs/promises'
import { gunzipSync } from 'node:zlib'
import { fileURLToPath } from 'node:url'
import { resolve } from 'node:path'
import { World } from '../src/world/terrain.ts'
import { index, inWorld, metadata, regionAt, type Location } from '../src/world/catalog.ts'
import { validatePatch, type Patch } from '../src/world/refinement.ts'

export const root=fileURLToPath(new URL('..',import.meta.url))
export async function loadWorld(patches:Patch[]=[]) {
  const model=await new World(async file=>gunzipSync(await readFile(resolve(root,'generated',file)))).init()
  model.setPatches(patches.map(validatePatch))
  return model
}
export function target(name:string):Location {
  const p=index.get(name)
  if(p)return p
  const parts=name.split(',').map(Number)
  const pos={x:parts[0],z:parts[1]}
  if(!name.includes(',')||parts.length!==2||!inWorld(pos))throw Error('Choose a gazetteer ID or an x,z pair in kilometres.')
  return {...pos,id:'site-'+Math.round(pos.x*1e5)+'-'+Math.round(pos.z*1e5),kind:'pin',rank:1,name:regionAt(pos).name,description:''}
}
export function readPatches(text:string) {
  const raw=JSON.parse(text)
  if(raw.world!==metadata.id||raw.version!==metadata.version)throw Error('Wrong world or region version.')
  const list:Patch[]=(raw.patches??[raw.patch]).map(validatePatch)
  if(list.length>64||!list.length||new Set(list.map(p=>p.id)).size!==list.length)throw Error('Use 1–64 distinct region IDs.')
  return list
}
