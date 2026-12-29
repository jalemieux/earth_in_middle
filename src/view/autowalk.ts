import { clamp, DEG, distance, mix, normalizeAngle } from '../world/math'
import { nearestOnRoute, routePoint, type Directions } from '../world/routing/types'
import type { Navigation } from './navigation'

/** Distances advance on the actual planned polyline. Look around bends by
 * a few metres and pitch with the grade, using local decks when available. */
export function outlook(nav:Navigation,r:Directions,at:number){
  const p=routePoint(r,Math.max(0,at-.0014))
  const q=routePoint(r,Math.min(at+.0068,r.km))
  const d=Math.max(.0001,distance(p,q))
  const rise=nav.surface(q.x,q.z)-nav.surface(p.x,p.z)
  return {heading:Math.atan2(q.x-p.x,p.z-q.z),pitch:5.8*DEG-clamp(Math.atan2(rise,d*1000),-.25,.315)*.93}
}
export class AutoWalk{
  private position=0
  private route?:Directions
  private last=0
  private pace=0
  private readonly paces=[1,3,8]
  get active(){return !!this.route}
  get at(){return this.active?this.position:undefined}
  get factor(){return this.paces[this.pace]}
  get speed(){return this.active?.00158*this.factor:0}
  constructor(private nav:Navigation,private toast:(s:string)=>void,private changed:()=>void){}
  faster(){
    this.pace=(this.pace+1)%this.paces.length
    this.changed()
  }
  stop(){
    if(!this.route)return
    this.route=undefined
    this.changed()
  }
  toggle(r:Directions,previous?:number){
    if(this.route){this.stop();return}
    const s=this.nav.state
    if(s.mode!=='walk')return
    const {offset,at,section}=nearestOnRoute(r,s,previous)
    if(offset>.0025){this.toast('Move closer to the arrows to start auto-walk.');return}
    if(r.km-at<.001){this.toast('You’ve reached the destination.');return}
    if(section.kind==='ferry'||section.kind==='passage'){this.toast('Use Follow path on the map for this crossing.');return}
    this.route=r
    this.last=performance.now()
    this.position=at
    this.nav.keys.clear()
    this.changed()
  }
  update(now:number) {
    const r=this.route
    if(!r)return
    const n=this.nav,s=n.state
    if(s.mode!=='walk'||n.isTravelling||n.keys.size||document.hidden){this.stop();return}
    const dt=clamp((now-this.last)*.001,0,.092)
    this.last=now
    const end=Math.min(this.position+dt*this.speed,r.km)
    // Substeps prevent tunnelling through a thin wall at 8× pace.
    while(this.position<end){
      const at=Math.min(end,this.position+.00032)
      const section=r.sections.find(q=>q.end>=at)??r.sections.at(-1)!
      if(section.kind==='passage'||section.kind==='ferry'){
        this.stop()
        this.toast('Use Follow path on the map for '+section.title+'.')
        return
      }
      const p=routePoint(r,at)
      if(n.obstacle?.(p.x,p.z)){
        this.stop()
        this.toast('The way ahead is blocked. Walk around it to continue.')
        return
      }
      this.position=at;s.x=p.x;s.z=p.z
    }
    const aim=outlook(n,r,this.position)
    s.heading+=normalizeAngle(aim.heading-s.heading)*(1-Math.exp(-dt*7.6))
    s.pitch=mix(s.pitch,aim.pitch,1-Math.exp(-dt*3))
    if(this.position>=r.km)this.stop()
  }
}
