import { mapStop } from './links'
import transfers from '../../../data/transfers.json'
import { getPlace } from '../catalog'
import { between, distance, type Point } from '../math'
import { network } from '../network'
import { paths } from '../paths'
import { intersects } from './geometry'
import type { Kind } from './types'

/** Split roads at their actual point of intersection. The canonical
 * polylines stay intact so other consumers do not lose control points.
 * Explicitly separate surface junctions from tunnels and ferry landings. */
function junctions(id:string,points:Point[]){
  const out:Point[]=[points[0]]
  for(let i=1;i<points.length;i++){
    const a=points[i-1],b=points[i]
    const x=b.x-a.x,z=b.z-a.z
    const cuts:number[]=[]
    for(const s of network(a.x+x/2,a.z+z/2,Math.hypot(x,z)/2)){
      if(s.river||s.id===id||s.id==='road-paths-of-the-dead'||!intersects(a,b,s.a,s.b))continue
      const dx=s.b.x-s.a.x,dz=s.b.z-s.a.z
      const denom=x*dz-z*dx
      if(Math.abs(denom)<1e-12)continue
      const t=((s.a.x-a.x)*dz-(s.a.z-a.z)*dx)/denom
      if(t>1e-8&&t<1-1e-8)cuts.push(t)
    }
    for(const t of cuts.sort((a,b)=>a-b)){
      const p=between(a,b,t)
      if(distance(p,out.at(-1)!)>.000001)out.push(p)
    }
    out.push(b)
  }
  return out
}
export const roads=paths.filter(w=>w.category==='road').map(w=>
  w.id==='road-paths-of-the-dead'?w:{...w,points:junctions(w.id,w.points)})
export const connections=transfers.map(w=>{
  const points=w.points.map(p=>{
    if(typeof p==='string')return mapStop(getPlace(p))
    return {x:p[0],z:p[1]}
  })
  const xs=points.map(p=>p.x),zs=points.map(p=>p.z)
  return {title:w.name,kind:w.kind as Kind,estimated:!!w.estimated,points,
    bounds:[Math.min(...xs),Math.min(...zs),Math.max(...xs),Math.max(...zs)]}
})
