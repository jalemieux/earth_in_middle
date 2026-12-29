import { northSouth as verticalChannel } from './streets'
import { channels, channel } from './refinement'
import { getPlace, ways, type Way } from './catalog'
import { between, clamp, distance, length, mix, noise, random, smooth, type Point } from './math'

export type Vertex=Point&{half?:number;waterM?:number}
const reaches=Object.entries(channels).map(([id,c])=>({p:getPlace(id),c}))

/** Densify the control lines at intermediate scales. River controls at settlements
 * are expanded to their meandering local course in the same coordinate system. */
function densify(w:Way,k:number) {
  const rng=random(k+417)
  const result:Vertex[]=[]
  function add(a:Vertex,b:Vertex) {
    const d=distance(a,b)
    if(d<=2.7) { result.push(a);return }
    const t=.46+rng()*.08
    const p:Vertex=between(a,b,t)
    if(a.waterM!==undefined&&b.waterM!==undefined)p.waterM=mix(a.waterM,b.waterM,t)
    const bend=(rng()-.5)*(w.category==='river'?.235:.082)*Math.min(1,20/d)
    p.x+=bend*(b.z-a.z);p.z-=bend*(b.x-a.x)
    add(a,p)
    add(p,b)
  }
  const controls:Vertex[]=[]
  for(const v of w.points) {
    const reach=reaches.find(r=>r.c.river===w.name&&distance(r.p,v)<.00001)
    if(reach) {
      const {p,c}=reach
      for(let i=-110;i<=110;i++) {
        const x=i*c.flow*.01
        const side=channel({id:p.id,feature:'none'},x)
        const northSouth=verticalChannel(p.id)
        controls.push({x:p.x+(northSouth?side:x),z:p.z+(northSouth?x:side),waterM:v.waterM!-i*.0015,
          half:mix(c.halfWidth/1000,w.width*.5,smooth(.52,1.1,Math.abs(x)))})
      }
    } else controls.push(v)
  }
  for(let i=1;i<controls.length;i++)add(controls[i-1],controls[i])
  result.push(controls.at(-1)!)
  // Keep the Anduin's surveyed centreline and the height of the falls,
  // with local variation of the rocky margins and the lower plunge pool.
  if(w.id==='river-anduin'){
    const anchor=getPlace('rauros')
    const banks:Vertex[]=[]
    for(let j=0;j<result.length;j++){
      const a=result[j],b=result[j+1]
      if(!b||Math.abs(a.x-anchor.x)>2||b.z<anchor.z-1.6||a.z>anchor.z+1.6){banks.push(a);continue}
      const steps=Math.max(1,Math.ceil(distance(a,b)/.03125))
      for(let i=0;i<steps;i++){
        const t=i/steps,p=between(a,b,t),r=p.z-anchor.z
        const strength=smooth(.077,.28,Math.abs(r))*smooth(1.6,1.15,Math.abs(r))
        const half=w.width*.5+strength*(noise(0,r*4,371)*.068+noise(0,r*11,81)*.023+
          noise(0,r*19,981)*.009-(r<0?.042:.007))
        banks.push({...p,half,waterM:mix(a.waterM!,b.waterM!,t)})
      }
    }
    return banks
  }
  return result
}
export const paths=ways.map((w,k)=>{
  const points=densify(w,k)
  const xs=points.map(p=>p.x),zs=points.map(p=>p.z)
  return { ...w, points, bounds:[Math.min(...xs),Math.min(...zs),Math.max(...xs),Math.max(...zs)] }
})
export function closest(a:Point,b:Point,p:Point) {
  const x=b.x-a.x,z=b.z-a.z
  const t=clamp(((p.x-a.x)*x+(p.z-a.z)*z)/(x*x+z*z||1))
  return between(a,b,t)
}
export function along(points:Point[], resolution:number) {
  const result:Point[]=[]
  for(let i=1;i<points.length;i++) {
    const a=points[i-1],b=points[i]
    const n=Math.max(1,Math.ceil(distance(a,b)/resolution))
    for(let j=0;j<n;j++)result.push(between(a,b,j/n))
  }
  if(points.length)result.push(points.at(-1)!)
  return result
}
export function profile(points:Vertex[],height:(x:number,z:number)=>number) {
  const total=length(points)
  // River vertices carry the modelled water line, including reaches through a lake or estuary.
  const steps:Vertex[]=points.every(p=>p.waterM!==undefined)?points:along(points,Math.max(.003,total/180))
  let h=0,ascent=0,descent=0,walked=0,surface=0
  const samples=steps.map((p,i)=>{
    const y=Math.max(0,p.waterM??height(p.x,p.z))
    if(i) {
      const d=distance(p,steps[i-1])
      walked+=d
      surface+=Math.hypot(d,(y-h)*.001)
      ascent+=Math.max(0,y-h);descent+=Math.max(0,h-y)
    }
    h=y
    return {height:y,at:walked}
  })
  return { samples,ascent,descent,surface,total }
}
