import type { Proposal } from '../src/world/planning'
export function plan(params:{description:string;context:string}):Promise<Proposal>
export function plannerReady():boolean
