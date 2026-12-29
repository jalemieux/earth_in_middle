import { network } from '../network'
import { distance, type Point } from '../math'

export function side(a:Point,b:Point,p:Point) {
  return (b.x-a.x)*(p.z-a.z)-(b.z-a.z)*(p.x-a.x)
}
/** Includes a crossing at a shared endpoint. Excludes disjoint parallel
 * segments so an edge running alongside a bank can remain navigable. */
export function intersects(a:Point,b:Point,c:Point,d:Point) {
  if(Math.max(a.x,b.x)<Math.min(c.x,d.x)||Math.min(a.x,b.x)>Math.max(c.x,d.x)||
     Math.max(a.z,b.z)<Math.min(c.z,d.z)||Math.min(a.z,b.z)>Math.max(c.z,d.z))return false
  return side(a,b,c)*side(a,b,d)<=0&&side(c,d,a)*side(c,d,b)<=0
}
export function watersBetween(a:Point,b:Point) {
  const found=new Set<string>()
  const r=distance(a,b)/2
  for(const s of network((a.x+b.x)*.5,(a.z+b.z)*.5,r)) {
    if(s.river&&intersects(a,b,s.a,s.b))found.add(s.id)
  }
  return [...found]
}
