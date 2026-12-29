import { World } from '../terrain'
import { directions } from './directions'
import type { Request, Result } from './types'

/** The search owns a terrain cache so its tile budget and saved refinements
 * can never evict the current view. Also works when workers are unavailable. */
export const loadRoutingWorld=()=>new World(async path=>{
  const r=await fetch('/world/'+path)
  if(!r.ok)throw Error('Cannot read the local elevation grid. Reload the atlas and try again.')
  return new Uint8Array(await r.arrayBuffer())
}).init()
export async function calculate(data:Request,world=loadRoutingWorld()):Promise<Result>{
  try{return {directions:await directions(await world,data)}}
  catch(e){return {error:e instanceof Error?e.message:'Unable to plan this route.'}}
}
