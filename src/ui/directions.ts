import { AutoWalk, outlook } from '../view/autowalk'
import { getPlace, metadata, nearest, search, type Location } from '../world/catalog'
import { clamp, DEG, smooth, type Point } from '../world/math'
import { mapStop, readRoute, routeQuery } from '../world/routing/links'
import { maxStops, nearestOnRoute, routePoint, type Directions, type Preferences, type Result, type Stop } from '../world/routing/types'
import { type Annotations } from '../view/annotations'
import { type Trail } from '../view/directions'
import { home, type Navigation } from '../view/navigation'
import { icon, kindIcon, button, escapeHTML as esc } from './icons'
import { downloadJSON, type Stored } from './store'
import { copyAtlasLink } from './shared-atlas'
import { formatDistance, elevation } from './units'
import { bearing, routeProfile } from './routeProfile'
import './directions.css'

const examples=[['hobbiton','rivendell'],['minas-tirith','mount-doom'],['rivendell','moria','caras-galadhon']]
const pinName=(i:number,n:number)=>i===0?'From':i===n-1?'To':'Via '+i
const duration=(hours:number,mixed:boolean)=>{
  const min=Math.max(1,Math.round(60*hours))
  const h=Math.floor(min/60),m=min%60
  return h>=8?Math.ceil(min/480)+(mixed?' travel ':' walking ')+(min<=480?'day':'days'):h?h+' h'+(m?' '+m+' min':''):m+' min'
}
const defaults=():Preferences=>({roads:true,passages:false,ferries:true})

/** The view owns only the stops and route playback. Computation, including
 * elevation and local footways, runs on a separate world in a worker. */
export class Planner {
  private badge=document.querySelector<HTMLElement>('#planned-route')!
  private popover=document.querySelector<HTMLElement>('#route-point')!
  private candidate?:Stop
  private replacing=false
  private lastAt?:number
  readonly auto:AutoWalk
  private autoButton=document.querySelector<HTMLButtonElement>('[data-action=auto-walk]')!
  private paceButton=document.querySelector<HTMLButtonElement>('[data-action=walk-pace]')!
  private walking=false
  private root=document.querySelector<HTMLElement>('#panel')!
  private trail:Trail={stops:[null,null]}
  private options=defaults()
  private slot=0
  private cursor=0
  private list:Location[]=[]
  private playing=false
  private last=0
  private busy=false
  private error=''
  private worker?:Worker
  private active=false
  private advanced=false
  private dragged?:{i:number;old:Stop;x:number;y:number;sx:number;sy:number}
  private frame?:number
  private generation=0
  constructor(private nav:Navigation,private notes:Annotations,private prefs:Stored,
    private refresh:()=>void,private toast:(message:string)=>void){
    this.auto=new AutoWalk(nav,toast,()=>this.walkControls())
    const before=nav.grab
    nav.grab=(x,y)=>this.active?this.grab(x,y):before?.(x,y)
    for(const event of ['pointerup','pointercancel','lostpointercapture']){
      nav.canvas.addEventListener(event,()=>this.drop(event==='pointercancel'))
    }
    this.root.addEventListener('focusin',e=>{
      const input=e.target as HTMLInputElement
      if(!input.matches('[data-dir-stop]'))return
      this.hideList()
      this.pause()
      this.replacing=true
      this.slot=Number(input.dataset.dirStop)
      this.mark()
      input.select()
    })
    this.root.addEventListener('input',e=>{
      const input=e.target as HTMLInputElement
      if(input.matches('[data-dir-stop]'))this.suggestions(input)
      if(input.id==='dir-progress'){
        this.pause()
        this.seek(input.valueAsNumber,false)
      }
    })
    this.root.addEventListener('keydown',e=>{
      const el=e.target as HTMLInputElement
      if(!el.matches('[data-dir-stop]'))return
      if(e.key==='Escape'){
        this.hideList()
        this.replacing=false
        this.mark()
        el.blur()
        e.stopPropagation()
      }else if(e.key==='Enter'){
        if(!this.list.length)this.suggestions(el)
        if(this.list[this.cursor])this.pick(this.list[this.cursor],true)
      }else if(['ArrowUp','ArrowDown'].includes(e.key)){
        if(!this.list.length)this.suggestions(el)
        else this.cursor=clamp(this.cursor+(e.key==='ArrowDown'?1:-1),0,this.list.length-1)
        this.highlight()
      }else if(e.key==='Tab'){this.hideList();return}
      else return
      e.preventDefault()
    })
    document.addEventListener('pointerdown',e=>{
      if(this.active&&!(e.target as HTMLElement).closest('.dir-field,#dir-options'))this.hideList()
      if(!(e.target as HTMLElement).closest('#route-point'))this.dismiss()
    })
    window.addEventListener('resize',()=>{
      this.dismiss()
      if(this.active&&this.trail.result&&this.trail.progress===undefined&&this.trail.selected===undefined&&!this.editing)
        this.fit(this.trail.result.samples,0)
    })
  }
  private get editing(){return this.input()===document.activeElement}
  private input(i=this.slot){return this.root.querySelector<HTMLInputElement>('[data-dir-stop="'+i+'"]')}
  private get stops(){return this.trail.stops}
  private get mi(){return this.prefs.layers.miles}
  get picking(){return !this.trail.result||this.replacing}
  private mark(){
    for(const input of this.root.querySelectorAll<HTMLInputElement>('[data-dir-stop]'))
      input.closest('.dir-field')?.classList.toggle('active',this.picking&&Number(input.dataset.dirStop)===this.slot)
  }
  private hideList(){
    this.list=[]
    const box=this.root.querySelector<HTMLElement>('#dir-options')
    if(box)box.hidden=true
    const input=this.input()
    if(!input)return
    input.setAttribute('aria-expanded','false')
    input.removeAttribute('aria-activedescendant')
    input.value=this.stops[this.slot]?.name??''
  }
  private suggestions(input:HTMLInputElement){
    const box=this.root.querySelector<HTMLElement>('#dir-options')!
    const text=input.value.trim()
    this.list=search(text,14).filter(p=>p.kind!=='sea'&&p.kind!=='river'&&p.kind!=='lake').slice(0,6)
    this.cursor=0
    box.hidden=false
    input.setAttribute('aria-expanded','true')
    box.innerHTML=this.list.map((p,i)=>`<button role="option" data-action="dir-pick:${i}" id="dir-option-${i}" class="row" tabindex="-1">${icon(kindIcon(p.kind),16)}<span>${esc(p.name)}</span><small>${esc(p.region||p.kind)}</small></button>`).join('')||'<p class="note">No matching place. You can drop a pin on the map.</p>'
    this.highlight()
  }
  private highlight(){
    for(const [i,b] of this.root.querySelectorAll<HTMLElement>('#dir-options button').entries()){
      b.setAttribute('aria-selected',String(this.cursor===i))
      if(this.cursor===i){
        this.input()?.setAttribute('aria-activedescendant',b.id)
        b.scrollIntoView({block:'nearest'})
      }
    }
  }
  private focus(){
    this.input()?.focus({preventScroll:true})
    this.input()?.select()
  }
  open(query?:URLSearchParams,place?:Location,end=false){
    this.auto.stop()
    if(this.nav.state.mode!=='map')this.nav.mode('map')
    this.active=true
    this.badge.hidden=true
    this.notes.trail=this.trail
    this.error=''
    this.nav.canvas.style.cursor='crosshair'
    if(query){
      try{
        const route=readRoute(query)
        this.trail.stops=route.stops
        this.options=route.prefs
      }catch(e){this.reset();this.error=(e as Error).message;this.refresh();return}
    }else if(place){
      this.trail.stops=end?[null,mapStop(place)]:[mapStop(place),null]
    }
    this.slot=this.stops.includes(null)?this.stops.indexOf(null):this.stops.length-1
    this.root.scrollTop=0
    if(!place&&!query&&this.trail.result){
      this.refresh()
      this.fit(this.trail.result.samples)
      return
    }
    this.compute()
    if(this.stops.includes(null)&&matchMedia('(pointer:fine)').matches)this.focus()
  }
  close(){
    this.dismiss()
    this.replacing=false
    this.active=false
    this.playing=false
    this.trail.progress=undefined
    this.trail.selected=undefined
    this.notes.trail=this.trail.result?this.trail:undefined
    this.updateBadge()
    this.dragged=undefined
    this.trail.grabbing=undefined
    this.nav.canvas.style.cursor=''
    this.list=[]
  }
  toggleWalk(){
    if(this.trail.result&&!this.active)this.auto.toggle(this.trail.result,this.lastAt)
  }
  private walkControls(){
    const auto=this.autoButton,pace=this.paceButton,running=this.auto.active
    auto.hidden=!this.walking
    pace.hidden=!this.walking||!running
    auto.title=running?'Pause auto-walk':'Auto-walk'
    auto.setAttribute('aria-label',auto.title)
    auto.setAttribute('aria-pressed',String(running))
    auto.innerHTML=icon(running?'Pause':'Play',15)+'<em>'+(running?'Pause':'Auto-walk')+'</em>'
    pace.textContent=this.auto.factor+'×'
  }
  updateBadge(){
    this.auto.stop()
    this.walking=false
    this.walkControls()
    const r=this.trail.result
    this.badge.hidden=this.active||!r
    if(!r||this.active)return
    const title=r.stops[0].name+' → '+r.stops.at(-1)!.name
    const name=this.badge.querySelector('span')!
    name.textContent=title
    name.title=title
    this.badge.querySelector('b')!.textContent=formatDistance(r.km,this.mi)
    this.lastAt=undefined
    this.badge.classList.remove('guiding')
    this.badge.querySelector('small')!.hidden=true
    this.badge.querySelector('i')!.hidden=true
    this.notes.invalidate()
  }
  guide(){
    const r=this.trail.result,s=this.nav.state
    if(this.active||!r)return
    if(s.mode!=='walk'){
      if(this.walking)this.updateBadge()
      return
    }
    const position=nearestOnRoute(r,s,this.lastAt)
    const {at,offset,section}=position
    const off=offset>.011,arrived=offset<.006&&r.km-at<.004
    const i=r.sections.indexOf(section)
    const next=r.sections[i+1]
    const turn=section.end-at
    const here=routePoint(r,off?at:Math.min(at+.009,r.km))
    const bearing=Math.atan2(here.x-s.x,s.z-here.z)-s.heading
    const dist=(km:number)=>formatDistance(Math.max(0,km),this.mi)
    this.lastAt=at
    if(!this.walking){this.walking=true;this.walkControls()}
    this.autoButton.hidden=arrived&&!this.auto.active||section.kind==='passage'||section.kind==='ferry'
    this.badge.classList.add('guiding')
    const arrow=this.badge.querySelector('i')!
    arrow.hidden=arrived
    arrow.style.transform='rotate('+bearing+'rad)'
    const hint=this.badge.querySelector('small')!
    hint.hidden=false
    const write=(selector:string,value:string)=>{
      const el=this.badge.querySelector(selector)!
      if(el.textContent!==value)el.textContent=value
    }
    write('span',arrived?'Arrived at '+r.stops.at(-1)!.name:off?'Return to '+section.title:section.destination?'Citadel road':section.title)
    write('small',arrived?'Tap to see the journey':off?dist(offset)+' to the path':
      section.destination?dist(turn)+' to '+section.destination:next?dist(turn)+' to '+next.title:'Continue to '+r.stops.at(-1)!.name)
    write('b',arrived?'':dist(r.km-at)+' left')
  }
  remove(){
    this.auto.stop()
    this.cancel()
    this.trail.stops=[null,null]
    this.slot=0
    this.options=defaults()
    this.notes.trail=undefined
    this.badge.hidden=true
    this.forgetLink()
    this.notes.invalidate()
  }
  private forgetLink(){
    const params=new URLSearchParams(location.hash.slice(1))
    if(params.has('from')||params.has('to'))history.replaceState(null,'',location.pathname+location.search)
  }
  private reset(){
    this.forgetLink()
    this.trail.stops=[null,null]
    this.slot=0
    this.options=defaults()
    this.advanced=false
    this.compute()
    this.root.scrollTop=0
  }
  cancelPending(){if(this.busy)this.cancel()}
  private cancel(){
    this.generation++
    this.playing=false
    if(this.frame!==undefined)cancelAnimationFrame(this.frame)
    this.frame=undefined
    if(this.busy){this.worker?.terminate();this.worker=undefined}
    this.busy=false
    this.error=''
    this.trail.result=undefined
    this.trail.progress=undefined
    this.trail.selected=undefined
  }
  private compute(refit=true){
    this.dismiss()
    this.replacing=false
    this.cancel()
    this.list=[]
    if(this.stops.includes(null)){this.forgetLink();this.refresh();return}
    const generation=this.generation
    const job={stops:structuredClone(this.stops as Stop[]),prefs:{...this.options},patches:this.prefs.patches}
    this.busy=true
    this.refresh()
    const finish=(result:Result)=>{
      if(generation!==this.generation)return
      this.busy=false
      if('error'in result){
        this.forgetLink()
        this.error=result.error
        if(!this.active)this.toast(this.error)
      }else{
        this.trail.result=result.directions
        this.trail.stops=[...result.directions.stops]
        this.notes.trail=this.trail
        const hash=routeQuery(result.directions.stops,result.directions.prefs)
        const params=new URLSearchParams(hash)
        if(this.notes.bookRoutes.length)params.set('routes',this.notes.bookRoutes.map(b=>b.id).join(','))
        history.replaceState(null,'','#'+params)
      }
      this.updateBadge()
      this.refresh()
      if(refit&&this.trail.result)this.frame=requestAnimationFrame(()=>{
        if(this.trail.result&&this.nav.state.mode==='map'&&(this.active||this.root.hidden))this.fit(this.trail.result.samples)
      })
    }
    const fallback=async()=>{
      try{
        const {calculate}=await import('../world/routing/calculate')
        if(generation===this.generation)finish(await calculate(job))
      }catch{finish({error:'Unable to load the route planner. Refresh the atlas and try again.'})}
    }
    try{
      const worker=this.worker??=new Worker(new URL('../world/routing/worker.ts',import.meta.url),{type:'module'})
      worker.onmessage=(e:MessageEvent<Result>)=>{if(this.worker===worker)finish(e.data)}
      worker.onerror=e=>{
        e.preventDefault()
        if(this.worker!==worker)return
        worker.terminate();this.worker=undefined
        void fallback()
      }
      worker.postMessage(job)
    }catch{this.worker?.terminate();this.worker=undefined;void fallback()}
  }
  pick(p:Point&{id?:string},typing=false){
    if(!this.active)return
    const slot=this.slot
    this.stops[slot]=mapStop(p)
    const next=this.stops.indexOf(null)
    this.slot=next>=0?next:Math.min(slot+1,this.stops.length-1)
    this.compute()
    if(next>=0&&typing)this.focus()
  }
  dismiss(){
    this.popover.hidden=true
    this.candidate=undefined
  }
  /** A finished itinerary is safe to explore. Tap its line to start walking
   * there, or choose what to do with a different location. */
  tap(p:Point&{id?:string},x:number,y:number){
    const r=this.trail.result
    if(!r||this.picking){this.pick(p);return}
    this.pause()
    const n=this.nav,point=n.pick(x,y)??p
    const near=nearestOnRoute(r,point,this.trail.progress)
    const here=near.offset<=n.screenScale*(n.flat?14:22)
    const target=here?routePoint(r,near.at):p
    if(here)this.seek(near.at,false,true)
    this.candidate=mapStop(target)
    const label=here?near.section.title:this.candidate.name
    const el=this.popover
    el.innerHTML=`<div><strong>${esc(label)}</strong>${button('dir-dismiss','X','Close map point','','plain',15)}</div>
      ${here?'<small>'+formatDistance(near.at,this.mi)+' along route · '+formatDistance(r.km-near.at,this.mi)+' left</small>':''}
      <div>${here?button('walk-route','Footprints','Walk from here','Walk here','plain',15):''}
        <button data-action="dir-start">From here</button>
        <button data-action="dir-end">To here</button>
        ${!here&&this.stops.length<maxStops?'<button data-action="dir-via">Add stop</button>':''}</div>`
    el.hidden=false
    const panel=this.root.getBoundingClientRect(),sheet=n.width<=740&&n.height>610
    const left=sheet?10:Math.min(panel.right+9,n.width-el.offsetWidth-10)
    const top=sheet?105:72
    const above=y-el.offsetHeight-21
    el.style.left=clamp(x-el.offsetWidth/2,Math.max(8,left),n.width-el.offsetWidth-8)+'px'
    el.style.top=clamp(above>=top?above:y+20,top,(sheet?panel.top:n.height-70)-el.offsetHeight-6)+'px'
  }
  hit(x:number,y:number){
    if(!this.active)return -1
    const n=this.nav
    return this.stops.findIndex((p,i)=>{
      if(!p)return false
      const pt=n.flat?n.projectFlat(p):n.project(p.x,p.z,n.surface(p.x,p.z))
      if(!pt)return false
      const dest=i===this.stops.length-1
      return Math.hypot(x-pt.x,y-pt.y+(dest?14:0))< (dest?19:15)
    })
  }
  private grab(x:number,y:number){
    const i=this.hit(x,y)
    if(i<0)return
    const old=this.stops[i]!
    const p=this.nav.flat?this.nav.projectFlat(old):this.nav.project(old.x,old.z,this.nav.surface(old.x,old.z))!
    const d=this.dragged={i,old,x:p.x,y:p.y,sx:p.x,sy:p.y}
    return (dx:number,dy:number)=>{
      if(!this.active||!this.dragged)return
      d.x+=dx;d.y+=dy
      if(Math.hypot(d.x-d.sx,d.y-d.sy)<4&&this.trail.grabbing===undefined)return
      const q=this.nav.pick(d.x,d.y)
      if(!q)return
      if(this.trail.grabbing===undefined)this.cancel()
      this.trail.grabbing=i
      const a=nearest(q,undefined,Math.min(12,this.nav.screenScale*10))
      this.stops[i]=mapStop(a??q)
      this.input(i)!.value=this.stops[i]!.name
      this.notes.invalidate()
    }
  }
  private drop(cancel:boolean){
    if(!this.dragged)return
    const {i,old}=this.dragged
    this.dragged=undefined
    if(this.trail.grabbing!==undefined){
      this.trail.grabbing=undefined
      if(cancel)this.stops[i]=old
      this.compute(false)
    }else{
      this.slot=i;this.mark();this.focus()
    }
  }
  private viewport(){
    const w=this.nav.width,h=this.nav.height
    const rect=this.root.getBoundingClientRect()
    const sheet=w<=740&&h>610
    const l=sheet?32:this.root.hidden?95:rect.right+55,r=w-(sheet?32:102)
    const t=sheet?151:144,b=sheet&&!this.root.hidden?rect.top-30:h-128
    return {width:Math.max(99,r-l),height:Math.max(70,b-t),dx:(w-l-r)/2,dz:(h-t-b)/2}
  }
  private fit(points:Point[],time=.74){
    let x0=Infinity,z0=Infinity,x1=-Infinity,z1=-Infinity
    for(const p of points){x0=Math.min(x0,p.x);z0=Math.min(z0,p.z);x1=Math.max(x1,p.x);z1=Math.max(z1,p.z)}
    const area=this.viewport()
    const pixel=Math.max((x1-x0)/area.width,(z1-z0)/area.height,.00015)*1.08
    const range=this.distanceFor(pixel)
    this.nav.go({...home,pitch:89.96*DEG,heading:0,x:(x0+x1)*.5+area.dx*pixel,z:(z0+z1)*.5+area.dz*pixel,range},time)
  }
  private distanceFor(pixel:number){
    let d=pixel*this.nav.height/.728
    for(let i=0;i<6;i++)d=pixel*this.nav.height/(2*Math.tan((40+17*(1-smooth(.6,60,d)))*DEG*.5))
    return d
  }
  pause(){
    this.dismiss()
    if(this.playing){this.playing=false;this.playState()}
  }
  private playState(){
    const b=this.root.querySelector<HTMLButtonElement>('[data-action="dir-play"]')
    if(!b)return
    const label=this.playing?'Pause':'Follow path'
    b.setAttribute('aria-label',label)
    b.title=label
    b.innerHTML=icon(this.playing?'Pause':'Play',16)+'<span>'+label+'</span>'
  }
  private seek(km:number,animate:boolean,stay=false){
    const route=this.trail.result
    if(!route)return
    const n=this.nav
    this.trail.progress=km
    this.trail.selected=undefined
    const pos=routePoint(route,km)
    const area=this.viewport()
    const scale=clamp(route.km*.124,.14,134)/Math.max(220,Math.min(600,area.width))
    const view={...home,x:pos.x+area.dx*scale,z:pos.z+area.dz*scale,heading:0,pitch:89.96*DEG,range:this.distanceFor(scale)}
    if(!stay){
      if(animate)n.go(view,.76)
      else{if(n.isTravelling)n.cancel();Object.assign(n.state,view)}
    }
    this.notes.invalidate()
    const progress=this.root.querySelector<HTMLInputElement>('#dir-progress')
    if(progress){
      progress.value=String(km)
      progress.parentElement!.style.setProperty('--at',100*km/route.km+'%')
      progress.setAttribute('aria-valuetext',formatDistance(km,this.mi)+' · '+elevation(pos.height,this.mi))
    }
    this.root.querySelector<HTMLElement>('#dir-now')!.textContent=(km>=route.km?'Arrived':route.sections.find(s=>s.end>=km)?.title)+' · '+formatDistance(km,this.mi)+' · '+elevation(pos.height,this.mi)
    for(const [i,b] of this.root.querySelectorAll<HTMLElement>('.dir-step').entries()){
      const part=route.sections[i]
      b.classList.toggle('current',part.start<=km&&km<part.end)
    }
  }
  walkTarget(){
    const route=this.trail.result
    if(!route)return
    const km=this.trail.progress??route.sections[this.trail.selected??0].start
    const point=routePoint(route,km)
    return {point,at:km,...outlook(this.nav,route,km)}
  }
  update(now:number){
    const result=this.trail.result
    if(!this.playing||!result)return
    const dt=clamp((now-this.last)/1000,0,.12)
    this.last=now
    if(this.nav.isTravelling)return
    const km=Math.min(result.km,(this.trail.progress??0)+result.km*dt/clamp(23+result.km*.028,24,95))
    this.seek(km,false)
    if(km>=result.km)this.pause()
  }
  handle(id:string,arg:string){
    if(!this.active)return
    const r=this.trail.result
    const i=Number(arg)
    switch(id){
      case 'dir-dismiss':this.dismiss();break
      case 'dir-start':case 'dir-end':case 'dir-via':
        if(!this.candidate)break
        if(id==='dir-via'){
          if(this.stops.length>=maxStops)break
          this.stops.splice(this.stops.length-1,0,this.candidate)
        }else this.stops[id==='dir-start'?0:this.stops.length-1]=this.candidate
        this.compute()
        break
      case 'dir-pick':if(this.list[i])this.pick(this.list[i],true);break
      case 'dir-swap':
        this.trail.stops.reverse();this.slot=this.stops.length-1-this.slot
        this.compute();break
      case 'dir-clear':
        if(i===0||i===this.stops.length-1){this.stops[i]=null;this.slot=i}
        else {this.stops.splice(i,1);this.slot=Math.max(0,this.stops.indexOf(null))}
        this.compute()
        if(this.stops[this.slot]===null)this.focus()
        break
      case 'dir-add':
        if(this.stops.length>=maxStops)break
        this.slot=this.stops.length-1
        this.stops.splice(this.slot,0,null)
        this.compute()
        this.focus()
        break
      case 'dir-reset':this.reset();break
      case 'dir-options':this.advanced=!this.advanced;this.refresh();break
      case 'dir-roads':this.options.roads=!this.options.roads;this.compute();break
      case 'dir-ferries':this.options.ferries=this.options.ferries===false;this.compute();break
      case 'dir-passages':this.options.passages=!this.options.passages;this.compute();break
      case 'dir-example':
        this.trail.stops=examples[i].map(id=>mapStop(getPlace(id)))
        this.slot=this.stops.length-1
        this.compute();break
      case 'dir-fit':
        if(!r)return
        this.pause();this.trail.selected=this.trail.progress=undefined
        this.refresh();this.fit(r.samples);break
      case 'dir-step':
        if(!r)return
        this.pause();this.trail.selected=i;this.trail.progress=undefined
        this.refresh();this.fit(r.sections[i].points);break
      case 'dir-play':
        if(!r)return
        if(this.playing){this.pause();break}
        this.last=performance.now()
        this.playing=true
        this.seek(this.trail.progress===r.km?0:this.trail.progress??0,true)
        this.playState()
        break
      case 'dir-export':
        if(r)downloadJSON({world:metadata.id,coordinates:metadata.coordinates,...r},'walking-directions')
        break
      case 'dir-share':{
        if(!r)return
        const url=new URL(location.href)
        const params=new URLSearchParams(routeQuery(r.stops,r.prefs))
        if(this.notes.bookRoutes.length)params.set('routes',this.notes.bookRoutes.map(b=>b.id).join(','))
        url.hash=params.toString()
        void copyAtlasLink(url,'Directions link copied.',this.toast)
        break
      }
    }
  }
  render(){
    const n=this.stops.length,r=this.trail.result
    return `<div class="panel-title"><h2>Directions</h2><div class="row-actions">
      ${this.stops.some(Boolean)?'<button class="dir-reset" data-action="dir-reset">Clear</button>':''}
      ${button('close','X',r?'Close and keep route on map':'Close directions','','round')}</div></div>
      <div class="panel-body dir-body">
        <div class="dir-stops"><div>
        ${this.stops.map((p,i)=>{
          const title=pinName(i,n)
          return `<div class="dir-field ${this.picking&&this.slot===i?'active':''}">
            <label for="dir-${i}">${i===0?'<b></b>':i===n-1?icon('MapPin',17):'<em>'+i+'</em>'}${title}</label>
            <input type="text" role="combobox" id="dir-${i}" aria-label="${title}" aria-autocomplete="list" aria-controls="dir-options" aria-expanded="false" data-dir-stop="${i}" autocomplete="off" spellcheck="false" value="${esc(p?.name??'')}" placeholder="Search or tap map">
            ${p||i>0&&i<n-1?button('dir-clear:'+i,'X',i===0||i===n-1?'Clear '+title:'Remove '+title,'','plain',14):''}
          </div>`
        }).join('')}
        </div>${button('dir-swap','ArrowDownUp','Swap start and destination','','round',17)}</div>
        <div role="listbox" aria-label="Matching places" id="dir-options" hidden></div>
        <div class="dir-tools">
          ${n<maxStops?button('dir-add','Plus','Add stop','Add stop','plain',15):'<span></span>'}
          ${button('dir-options','SlidersHorizontal','Route options','Options',this.advanced?'on':'plain',14)}
        </div>
        ${this.advanced?`<div class="dir-extra">
          <button role="switch" class="switch" aria-checked="${this.options.roads}" data-action="dir-roads">Prefer roads & trails<i></i></button>
          <button role="switch" class="switch" aria-checked="${this.options.ferries!==false}" data-action="dir-ferries">Allow local boats & ferries<i></i></button>
          <button role="switch" class="switch" aria-checked="${this.options.passages}" data-action="dir-passages">Allow hidden passages<i></i></button>
          <p class="note">Moria and the Paths of the Dead are avoided unless allowed or chosen as a stop.</p>
        </div>`:''}
        <div id="dir-summary" aria-live="polite">${this.busy?`<div class="dir-busy">${icon('LoaderCircle',17)} Finding a walking route…</div>`:this.error?`<div class="dir-error">${esc(this.error)}</div>`:r?this.summary(r):
          `<p class="note">${this.stops.some(Boolean)?'Choose the next stop by name or tap the map. Drag a pin to move it.':'Choose two places by name or on the map. The walking route follows roads, crossings and passes.'}</p>`}
        </div>
        ${this.stops.every(p=>p===null)?`<section class="dir-examples"><div class="eyebrow">Try a route</div>${examples.map((path,i)=>`<button data-action="dir-example:${i}">${esc(getPlace(path[0]).name)} ${icon('ArrowRight',14)} ${esc(getPlace(path.at(-1)!).name)}${path.length>2?'<small>via Moria</small>':''}</button>`).join('')}</section>`:''}
        ${r?this.steps(r):''}
      </div>`
  }
  private summary(r:Directions){
    const mi=this.mi,boat=r.sections.some(s=>s.kind==='ferry')
    return `<div class="dir-total">
      <div>${icon('Footprints',20)} <strong>${formatDistance(r.km,mi)}</strong><span>·</span> ${duration(r.hours,boat)}</div>
      ${button('units','RotateCcw','Switch units',mi?'km':'mi','subtle',12)}</div>
      <div class="dir-sub">Est. ${r.hours>=8?'8 h/day · ':''}${elevation(r.climb,mi)} ascent · ${elevation(r.descent,mi)} descent</div>
      <div class="row-actions">
        ${button('dir-play',this.playing?'Pause':'Play',this.playing?'Pause':'Follow path',this.playing?'Pause':'Follow path','primary',16)}
        ${button('dir-fit','Scan','Show entire route','Overview','outlined',16)}
        ${button('dir-share','Share2','Copy directions link','','outlined',16)}
      </div>
      ${routeProfile(r,mi,this.trail.progress)}
      <div class="dir-walk"><div id="dir-now">${this.trail.progress!==undefined?esc(r.sections.find(s=>s.end>=this.trail.progress!)?.title??'Arrived')+' · '+formatDistance(this.trail.progress,mi):'Tap the path to explore it. Drag pins to reroute.'}</div>
        ${button('walk-route','Footprints','Walk from the selected point on the path','Walk here','subtle',15)}
      </div>`
  }
  private steps(r:Directions){
    return `<div class="dir-steps">${r.sections.map((s,i)=>{
      const leg=i&&r.sections[i-1].leg!==s.leg
      const note=s.destination?s.climb>1?'Climb '+elevation(s.climb,this.mi):s.descent>1?'Descend '+elevation(s.descent,this.mi):'Citadel road':s.kind==='footpath'?'Estimated overland path':s.kind==='passage'?'Underground passage':s.kind==='ferry'?(s.estimated?'Estimated boat crossing':'Take the ferry'):s.estimated?'Estimated trail':s.via.length?'Via '+s.via.join(' · '):s.kind==='trail'?'Trail':'Road'
      return `${leg?'<div class="dir-via">Stop '+s.leg+' · '+esc(r.stops[s.leg].name)+'</div>':''}
        <button data-action="dir-step:${i}" class="dir-step ${s.kind} ${s.estimated?'estimated':''} ${this.trail.selected===i?'current':''}">
          <b>${i+1}</b><span><strong>${esc(s.destination??s.title)}</strong><small>${esc(note)} · ${bearing(s)}</small>
          ${s.crossings.length?'<small>Cross '+esc(s.crossings.join(' · '))+'</small>':''}</span>
          <span>${formatDistance(s.km,this.mi)}</span>
        </button>`
    }).join('')}</div>
      ${button('close','Check','Keep route on map','Keep on map','outlined wide',16)}
      <p class="note dir-note">Estimated walking route over the atlas terrain. ${r.approachKm>0?'Gold dashes mark '+formatDistance(r.approachKm,this.mi)+' off the mapped roads. ':''}${r.sections.some(s=>s.kind==='passage')?'Purple marks underground passages. ':''}${r.sections.some(s=>s.kind==='ferry')?'Includes boat travel and 15 minutes to board. ':''}Travel time allows for slope and vegetation.</p>
      ${button('dir-export','Download','Download directions','Download directions','text-action',16)}`
  }
}
