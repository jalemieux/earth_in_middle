import { between, distance, type Point } from '../world/math'
import type { Navigation } from './navigation'

/** Clip a route in its own coordinate system. This matters when a segment is
 * much longer than the viewport and neither of its ends can be projected. */
export function* nearby(points:Point[],centre:Point,radius:number) {
  const x0=centre.x-radius,x1=centre.x+radius,z0=centre.z-radius,z1=centre.z+radius
  for(let i=1;i<points.length;i++) {
    const a=points[i-1],b=points[i]
    if(a.x<x0&&b.x<x0||a.x>x1&&b.x>x1||a.z<z0&&b.z<z0||a.z>z1&&b.z>z1)continue
    const dx=b.x-a.x,dz=b.z-a.z
    let lo=0,hi=1
    if(dx){
      lo=Math.max(lo,((dx>0?x0:x1)-a.x)/dx)
      hi=Math.min(hi,((dx>0?x1:x0)-a.x)/dx)
    }
    if(dz){
      lo=Math.max(lo,((dz>0?z0:z1)-a.z)/dz)
      hi=Math.min(hi,((dz>0?z1:z0)-a.z)/dz)
    }
    if(hi<=lo||!dx&&!dz)continue
    yield {a:lo?between(a,b,lo):a,b:hi<1?between(a,b,hi):b,d:Math.hypot(dx,dz),lo,hi}
  }
}

/** Only resample nearby segments. Follow relief more closely near the camera.
 * An explicit break keeps disconnected portions from joining across the view. */
export function* onTerrain(points:Point[],n:Navigation):Generator<Point|undefined>{
  if(n.span>=150){yield* points;return}
  const radius=n.span*(n.flat?2:12)*Math.max(1,n.width/n.height)
  const base=n.span*.041
  let last:Point|undefined
  for(const {a,b} of nearby(points,n.state,radius)){
    if(last!==a){
      if(last)yield undefined
      yield a
    }
    if(!n.flat){
      const d=distance(a,b)
      let p=a
      for(let t=base;t<d;t+=base+distance(n.camera.position,p)*.038){
        p=between(a,b,t/d)
        yield p
      }
    }
    yield b
    last=b
  }
}
export function onFoot(n:Navigation){
  return n.state.mode==='walk'||n.state.mode==='fly'&&n.span<.055
}
