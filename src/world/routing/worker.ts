import { calculate, loadRoutingWorld } from './calculate'
import type { Request } from './types'

let world:ReturnType<typeof loadRoutingWorld>|undefined
self.onmessage=async({data}:{data:Request})=>{
  self.postMessage(await calculate(data,world??=loadRoutingWorld()))
}
