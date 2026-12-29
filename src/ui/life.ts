import { DEG, clamp, mix, normalizeAngle, type Point } from '../world/math'
import { getPlace, type Location } from '../world/catalog'
import { siteFor } from '../world/interiors'
import { type Activity } from '../world/life'
import { type Districts } from '../view/districts'
import { home, type Navigation } from '../view/navigation'
import type { Layers } from '../view/options'
import { formatDistance } from './units'
import { button, icon } from './icons'
import './life.css'

const duties={courier:'Courier',warden:'Warden',market:'Market porter',gardener:'Gardener'}
function purpose(a:Activity,goods:string){
  const into=a.destination.label
  switch(a.order.job){
    case 'collect':return (a.moving?'Going for ':'Collecting ')+goods+' at '+into
    case 'deliver':return (a.moving?'Carrying ':'Delivering ')+goods+' to '+into
    case 'patrol':return (a.moving?'Patrolling near ':'Keeping watch near ')+into
    case 'rest':return a.moving?'Heading home':'Resting at home'
    case 'off':return 'Off duty'
  }
}

/** The camera follows an ordinary resident. It never steers that resident
 * or replaces the state of a pinned journey or a region under inspection. */
export class DailyLife {
  private panel=document.createElement('section')
  private place?:Location
  private selected=-1
  private lastFrame=0
  private lastLabel=0
  private previous?:Pick<Layers,'motion'|'people'|'structures'>
  private shown=''
  private activeIds:number[]=[]
  constructor(private nav:Navigation,private districts:Districts,private layers:Layers,
    private toast:(text:string)=>void){
    this.panel.id='daily-life'
    this.panel.className='glass'
    this.panel.hidden=true
    this.panel.setAttribute('aria-label','Daily life')
    this.panel.innerHTML=`
      <div class="resident-head">
        <div>${icon('PersonStanding',16)}<span></span></div>
        ${button('life-step','Footprints','Walk alongside','Walk','plain',15)}
        ${button('life-close','X','Stop following','','plain',16)}
      </div>
      <div class="resident-task">
        ${button('life-prev','ChevronLeft','Previous resident')}
        <div><strong aria-live="polite"></strong><p></p><i><b></b></i></div>
        ${button('life-next','ChevronRight','Next resident')}
      </div>`
    document.querySelector('#interface')!.append(this.panel)
  }
  get active(){return !!this.place}
  private target(){return this.districts.population?.town}
  hit(x:number,y:number){
    const n=this.nav,d=this.districts
    if(n.span>.166||!d.population||!d.plan)return
    const site=d.plan.site,ground=d.group.position.y*1000
    let nearest=1.05,pick
    for(const [i,a] of d.population.visible){
      const u=site.x+.001*a.x,v=site.z+.001*a.z
      const h=ground+a.height
      const feet=n.project(u,v,h),head=n.project(u,v,h+a.person.height)
      if(!feet||!head)continue
      const tall=Math.abs(feet.y-head.y)
      if(tall<8)continue
      const cost=Math.hypot((x-.5*(feet.x+head.x))/Math.max(8,tall*.208),
        (y-.5*(feet.y+head.y))/Math.max(11,tall*.56))
      if(cost<nearest){nearest=cost;pick={i,site}}
    }
    return pick
  }
  watch(site:Location,index=-1){
    this.stop()
    const place=this.place=getPlace(siteFor(site.id))
    this.previous={motion:this.layers.motion,people:this.layers.people,structures:this.layers.structures}
    Object.assign(this.layers,{motion:true,people:true,structures:true})
    this.nav.set({...home,x:place.x,z:place.z,heading:0,pitch:.61,range:.16})
    this.selected=index
    this.shown=''
    this.lastFrame=this.lastLabel=0
    this.activeIds=[]
    const q=new URLSearchParams({place:place.id,mode:'life'})
    history.replaceState(null,'',location.pathname+location.search+'#'+q)
  }
  stop(){
    if(!this.place)return
    if(this.previous)Object.assign(this.layers,this.previous)
    this.place=undefined
    this.previous=undefined
    this.panel.hidden=true
    if(new URLSearchParams(location.hash.slice(1)).get('mode')==='life')
      history.replaceState(null,'',location.pathname+location.search)
  }
  next(offset:number){
    const list=this.activeIds
    if(!list.length)return
    this.selected=list[(list.indexOf(this.selected)+offset+list.length)%list.length]
    this.lastFrame=this.lastLabel=0
  }
  join(){
    const a=this.target()?.observe(this.selected),p=this.place
    if(!a||!p)return
    const x=p.x+a.x*.001,z=p.z+a.z*.001
    const at=this.clearCamera({x,z},Math.PI-a.yaw,4.16)
    if(!at.clear){this.toast('There isn’t room to join here. Try the next resident.');return}
    this.stop()
    this.nav.mode('walk',at)
    this.nav.state.heading=at.heading
    this.nav.state.pitch=7*DEG
  }
  private clearCamera(at:Point,heading:number,distance:number){
    for(const delta of [0,-.36,.36,.86,-.86,1.34,-1.34,2.27,-2.27,Math.PI]){
      const h=heading+delta
      const dx=-.001*Math.sin(h),dz=.001*Math.cos(h)
      let clear=true
      for(let i=.58;i<=distance+.21;i+=.49){
        if(this.nav.obstacle?.(at.x+dx*i,at.z+dz*i)){clear=false;break}
      }
      if(clear)return {x:at.x+dx*distance,z:at.z+dz*distance,heading:h,clear}
    }
    return {x:at.x,z:at.z,heading,clear:false}
  }
  advance(now:number){
    const p=this.place
    if(!p)return
    if(this.nav.state.mode!=='map'){this.stop();return}
    const town=this.target()
    if(!town||town.plan.site.id!==p.id)return
    if(!this.lastFrame||now-this.lastLabel>244){
      this.activeIds=town.state.orders.flatMap((a,i)=>a.job==='off'?[]:[i])
      if(!this.activeIds.length){
        this.stop()
        this.toast('No one is on duty here at this hour.')
        return
      }
      if(!this.activeIds.includes(this.selected)){
        const rank=(i:number)=>{
          const a=town.observe(i)!
          return (a.moving?120:0)+(a.load?100:0)+Math.min(a.remaining,25)-.42*Math.hypot(a.x,a.z)
        }
        this.selected=this.activeIds.reduce((i,j)=>rank(i)>rank(j)?i:j)
      }
    }
    const a=town.observe(this.selected)
    if(!a)return
    const dt=this.lastFrame?clamp((now-this.lastFrame)*.001,0,.155):1
    const first=!this.lastFrame
    this.lastFrame=now
    const s=this.nav.state
    const pos={x:p.x+a.x*.001,z:p.z+a.z*.001}
    const angle=Math.PI-a.yaw
    const range=this.nav.width<620?.0092:.00765
    const cam=this.clearCamera(pos,angle+.29,range*805)
    const next=first?cam.heading:s.heading+normalizeAngle(cam.heading-s.heading)*(1-Math.exp(-dt*2.26))
    // Leave enough of the road ahead visible to read a change in direction.
    const ahead=range*.125
    const blend=first?1:1-Math.exp(-dt*14)
    s.x=mix(s.x,pos.x+Math.sin(next)*ahead,blend)
    s.z=mix(s.z,pos.z-Math.cos(next)*ahead,blend)
    s.heading=next
    s.pitch=mix(s.pitch,(cam.clear?17.6:51)*DEG,first?1:1-Math.exp(-dt*2.15))
    s.range=range
    if(first||now-this.lastLabel>244){
      this.lastLabel=now
      this.panel.hidden=false
      const title=duties[a.person.role]+' · '+p.name
      const task=purpose(a,town.map.supply)
      const label=title+' / '+task
      if(this.shown!==label){
        this.panel.querySelector('.resident-head span')!.textContent=title
        this.panel.querySelector('strong')!.textContent=task
        this.shown=label
      }
      const done=a.order.completed,unit=a.person.role==='warden'?(done===1?'check':'checks'):(done===1?'delivery':'deliveries')
      const status=a.moving?formatDistance(a.remaining/1000,this.layers.miles,true)+' left':
        Math.max(1,Math.ceil(a.order.end-town.state.at))+' s until departure'
      this.panel.querySelector('p')!.textContent=status+' · '+done+' '+unit
      const progress=a.moving?a.progress:clamp((town.state.at-a.order.arrival)/(a.order.end-a.order.arrival))
      this.panel.querySelector('b')!.style.transform='scaleX('+progress+')'
    }
  }
}
