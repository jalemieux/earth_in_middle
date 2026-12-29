import { samplePath } from '../world/math'
import { type Directions, type Section } from '../world/routing/types'
import { elevation } from './units'

const compass=['north','northeast','east','southeast','south','southwest','west','northwest']
export function bearing(s:Section){
  const p=s.points[0],q=samplePath(s.points,Math.min(8,s.km*.36))
  const angle=Math.atan2(q.x-p.x,p.z-q.z)
  return compass[(Math.round(angle*4/Math.PI)+8)%8]
}

/** Preserve short peaks as well as low points even for very long routes. */
export function routeProfile(r:Directions,mi:boolean,at=0){
  const pts=r.samples
  let high=0,low=Infinity
  for(const p of pts){high=Math.max(high,p.height);low=Math.min(low,p.height)}
  const points:string[]=[]
  const step=Math.max(1,Math.ceil(pts.length/440))
  for(let i=0;i<pts.length;i+=step){
    let top=i,bottom=i
    for(let j=i+1;j<Math.min(pts.length,i+step);j++){
      if(pts[j].height>pts[top].height)top=j
      if(pts[j].height<pts[bottom].height)bottom=j
    }
    for(const j of top===bottom?[top]:[Math.min(top,bottom),Math.max(top,bottom)]){
      const p=pts[j]
      points.push((300*p.at/r.km).toFixed(2)+','+(39-35*(p.height-low)/Math.max(1,high-low)).toFixed(2))
    }
  }
  const line=points.join(' ')
  const label='Elevation along the route, from '+elevation(low,mi)+' to '+elevation(high,mi)
  return `<div class="dir-profile" style="--at:${100*at/r.km}%" title="Drag across the profile to follow the route">
    <svg viewBox="0 0 300 41" preserveAspectRatio="none" aria-label="${label}" role="img">
      <defs><linearGradient id="route-rise" x2="0" y2="1"><stop stop-color="#84daea" stop-opacity=".46"/><stop offset="100%" stop-color="#79c9dd" stop-opacity=".12"/></linearGradient></defs>
      <path d="M0 5h300M0 22h300M0 40h300" stroke="#ffffff20"/>
      <polygon fill="url(#route-rise)" points="0,41 ${line} 300,41"/>
      <polyline points="${line}" fill="none" stroke="#86d9e9" stroke-linejoin="round" stroke-width="1.35"/>
      ${r.stopKm.slice(1,-1).map(k=>`<path d="M${k/r.km*300} 0v41" stroke="#ffebbb" stroke-dasharray="3 2"/>`).join('')}
    </svg><i></i>
    <input type="range" id="dir-progress" min="0" max="${r.km}" step="any" value="${at}" aria-label="Position along route" aria-description="${label}">
  </div>`
}
