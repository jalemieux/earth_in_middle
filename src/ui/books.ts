import { metadata } from '../world/catalog'
import { clamp, DEG, type Point } from '../world/math'
import { advanceJourney, lastDay, onDay, routeData, routeIndex, routes, splitDate, splitRoutes, startingRoutes, track, type BookRoute, type Track } from '../world/routes'
import type { Annotations } from '../view/annotations'
import { home, type Navigation } from '../view/navigation'
import { button, icon, escapeHTML as esc } from './icons'
import { downloadJSON, store, type Stored } from './store'
import { copyAtlasLink } from './shared-atlas'
import { formatDistance } from './units'
import './books.css'

const close=()=>button('close','X','Close routes','','round')
const timeline='timeline'
const back=()=>button('book-list','ChevronLeft','All book routes','All routes','subtle')
const controls=(running:boolean,caption:string)=>`<div class="row-actions book-controls">
  ${button('book-prev','ChevronLeft','Previous','','outlined')}
  ${button('book-play',running?'Pause':'Play',running?'Pause':caption,running?'Pause':caption,'primary')}
  ${button('book-next','ChevronRight','Next','','outlined')}
</div>`
const byName=(r:BookRoute)=>r.stops[0].place.name+' → '+r.stops.at(-1)!.place.name

/** Route display is independent of the open panel. Playback owns only the
 * moving indicator. Closing the panel leaves the selected paths on the map. */
export class Books {
  private page='list'
  private day=1
  private km=0
  private running=false
  private dwell=0
  private previousFrame=0
  private lastTick=0
  private first=true
  private prior:string[]=[]
  private root:HTMLElement
  private toggle:HTMLButtonElement
  constructor(private nav:Navigation,private notes:Annotations,private prefs:Stored,
    private fit:(points:Point[])=>void,private refresh:()=>void,private toast:(s:string)=>void) {
    this.root=document.querySelector('#panel')!
    this.toggle=document.querySelector('#book-toggle')!
    this.prefs.routes=[...new Set(prefs.routes.filter(v=>routeIndex.has(v)))]
    this.sync()
  }
  private get route(){return routeIndex.get(this.page)}
  private get isTimeline(){return this.page===timeline}
  private get selected() {return this.prefs.routes.map(id=>routeIndex.get(id)!)}
  private sync() {
    this.notes.byDate=this.isTimeline
    this.notes.bookRoutes=this.isTimeline?splitRoutes:this.route?[this.route]:this.selected
    this.notes.progress=this.isTimeline?splitRoutes.map(r=>onDay(r,this.day)).filter((s):s is Track=>!!s):this.route?[track(this.route,this.km)]:[]
    const n=this.notes.bookRoutes.length
    const badge=this.toggle.querySelector('b')!
    badge.hidden=!n
    badge.textContent=String(n)
    this.toggle.classList.toggle('chosen',n>0)
    this.notes.invalidate()
  }
  private set(ids:string[]) {
    this.prefs.routes=[...new Set(ids.filter(id=>routeIndex.has(id)))]
    store(this.prefs)
    this.sync()
  }
  display(ids:string[]){
    this.prefs.routes=[...new Set(ids.filter(id=>routeIndex.has(id)))]
    this.first=false
    this.sync()
  }
  open(id='',start=0) {
    this.running=false
    this.page='list'
    this.notes.selected=undefined
    if(id===timeline){
      this.prior=this.prefs.routes.slice()
      this.page=timeline
      this.day=clamp(start,0,lastDay)
      this.sync()
      this.fit(splitRoutes.flatMap(r=>r.id==='fellowship'?[]:r.line))
    }else if(id&&routeIndex.has(id)) {
      const r=routeIndex.get(id)!
      this.prior=this.prefs.routes.slice()
      this.page=id
      this.km=clamp(start,0,r.total)
      this.sync()
      this.fit(r.line)
    }else{
      if(this.first&&!this.prefs.routes.length)this.set(startingRoutes)
      this.sync()
      if(this.selected.length)this.fit(this.selected.flatMap(r=>r.line))
    }
    this.first=false
    this.root.scrollTop=0
    this.refresh()
  }
  close(){
    this.running=false
    if(this.route)this.set([this.page])
    this.page='list'
    this.sync()
  }
  pause(){
    if(!this.running)return
    this.running=false
    this.refresh()
  }
  private choose(id:string) {
    const ids=this.prefs.routes
    this.set(ids.includes(id)?ids.filter(v=>v!==id):[...ids,id])
    if(this.selected.length)this.fit(this.selected.flatMap(r=>r.line))
    this.refresh()
  }
  private focus(point:Point,range:number,fly:boolean,offset=.238){
    const desktop=innerWidth>740
    const kmPerPixel=range*.76/this.nav.height
    const target={...home,x:point.x-(desktop?157:0)*kmPerPixel,z:point.z+(desktop?0:innerHeight*offset)*kmPerPixel,
      pitch:72*DEG,heading:0,range}
    if(fly)this.nav.go(target,.72)
    else Object.assign(this.nav.state,target)
  }
  private follow(fly:boolean){
    const {route,index,position}=this.notes.progress[0]
    const leg=route.stops[index+1]??route.stops[index]
    const overview=clamp(route.total*.285,132,385)
    this.focus(position,clamp(leg.km*5,25,overview),fly,.32)
  }
  private jump(i:number) {
    const r=this.route!
    this.running=false
    const stop=r.stops[clamp(i,0,r.stops.length-1)]
    this.km=stop.total
    this.sync()
    this.focus(stop.place,clamp(stop.km*1.56,3.8,168),true)
    this.refresh()
    this.scrollCurrent()
  }
  private scrollCurrent(){
    const row=this.root.querySelector<HTMLElement>('.stop-list .here')
    if(row)row.scrollIntoView({block:'nearest'})
  }
  seek(value:number) {
    this.running=false
    if(this.isTimeline)this.day=clamp(value,0,lastDay)
    if(this.route)this.km=clamp(value,0,this.route.total)
    this.sync()
    this.changes()
  }
  private previousContent?:Element
  private previousHTML=''
  private changes(){
    const content=this.root.querySelector('.live-book')
    if(!content)return
    const html=this.isTimeline?this.companies():this.currentStop()
    if(html!==this.previousHTML||content!==this.previousContent){
      this.previousHTML=html
      this.previousContent=content
      content.innerHTML=html
    }
    if(this.route){
      const i=this.notes.progress[0].index
      for(const el of this.root.querySelectorAll<HTMLElement>('[data-stop]'))el.classList.toggle('here',Number(el.dataset.stop)===i)
    }
    const play=this.root.querySelector('.book-controls')
    if(!this.running&&play?.querySelector('[aria-label=Pause]'))play.outerHTML=controls(false,this.isTimeline?'Play timeline':'Follow route')
  }
  update(now:number) {
    if(!this.running)return
    const dt=clamp((now-this.previousFrame)/1000,0,.125)
    this.previousFrame=now
    if(this.nav.isTravelling)return
    if(this.isTimeline) {
      this.day=Math.min(lastDay,this.day+dt*.79)
      if(this.day>=lastDay)this.running=false
    }
    const r=this.route
    if(r) {
      if(this.dwell>0){
        this.dwell-=dt
        if(this.dwell<=0)this.follow(true)
        return
      }
      this.km=advanceJourney(r,this.km,dt)
      if(this.km>=r.total)this.running=false
    }
    const index=this.notes.progress[0]?.index
    const arrived=r&&this.km===r.stops[index+1]?.total
    if(!this.running||arrived||now-this.lastTick>27) {
      this.lastTick=now
      this.sync()
      this.changes()
      if(r){
        const current=this.notes.progress[0]
        if(index!==current.index){
          this.focus(current.position,this.nav.state.range,false,.32)
          this.dwell=1.5
          this.scrollCurrent()
        }else this.follow(false)
      }
      const range=this.root.querySelector<HTMLInputElement>('#story-time')
      if(range)range.value=String(this.isTimeline?this.day:this.km)
    }
  }
  handle(action:string,arg:string) {
    const r=this.route
    const index=this.notes.progress[0]?.index??0
    switch(action) {
      case 'book-list':
        this.page='list'
        this.set(this.prior)
        this.open()
        break
      case 'book-time':this.open(timeline,1);break
      case 'book-route':this.open(arg);break
      case 'book-show':this.choose(arg);break
      case 'book-all':{
        const ids=arg==='clear'?[]:routes.filter(r=>r.book===(arg==='ring'?'The Lord of the Rings':'The Hobbit')).map(r=>r.id)
        this.set(ids)
        if(ids.length)this.fit(this.selected.flatMap(r=>r.line))
        this.refresh();break
      }
      case 'book-fit':
        this.running=false;this.fit(this.notes.bookRoutes.flatMap(r=>r.line));this.refresh()
        break
      case 'book-stop':this.jump(Number(arg));break
      case 'book-prev':case 'book-next':{
        const step=action==='book-prev'?-1:1
        if(r)this.jump(index+step)
        else{this.seek(Math.floor(this.day)+step);this.refresh()}
        break
      }
      case 'book-play':
        this.running=!this.running
        this.previousFrame=performance.now()
        if(this.running){
          if(this.isTimeline&&this.day>=lastDay)this.day=0
          if(r&&this.km>=r.total)this.km=0
          this.sync()
          this.dwell=0
          if(r)this.follow(true)
        }
        this.refresh()
        break
      case 'book-share':{
        const url=new URL(location.href)
        url.hash=new URLSearchParams({route:this.page,at:(r?this.km:this.day).toFixed(3)}).toString()
        void copyAtlasLink(url,'Book route link copied.',this.toast)
        break
      }
      case 'book-download':
        downloadJSON({world:metadata.id,coordinates:metadata.coordinates,journeys:this.notes.bookRoutes.map(routeData)},r?.id??'book-routes')
        break
    }
  }
  private list() {
    const enabled=this.prefs.routes
    const group=(key:string,title:string)=>`<section>
      <div class="volume"><span class="eyebrow">${title}</span><button data-action="book-all:${key}">Show book</button></div>
      ${routes.filter(r=>r.book===title).map(r=>{
        const on=enabled.includes(r.id)
        return `<div class="party" style="--route:${r.color}">
          <button class="show-party" role="checkbox" aria-checked="${on}" data-action="book-show:${r.id}" aria-label="Show ${esc(r.name)} on the map"><i>${on?icon('Check',15):''}</i></button>
          <button class="party-link" data-action="book-route:${r.id}"><span>${esc(r.name)}<small>${esc(byName(r))}</small></span>${icon('ChevronRight',15)}</button>
        </div>`
      }).join('')}
    </section>`
    return `<div class="panel-title"><h2>Book routes</h2>${close()}</div>
      <div class="book-top">
        <button class="timeline-card" data-action="book-time">${icon('Clock',22)}
          <span>After the Fellowship splits<small>Compare the parties, day by day</small></span>${icon('ChevronRight',17)}</button>
        <div class="book-line"><p>Check routes to overlay them. Select a name to follow a journey.</p></div>
        <div class="route-legend"><span><i></i>Road or river</span><span><i></i>Estimated</span><span><i></i>Underground</span></div>
        <div class="book-tools">
          ${enabled.length?button('book-fit','Scan','Fit visible routes','Fit '+enabled.length+(enabled.length===1?' route':' routes'),'subtle',15):'<small>No routes shown</small>'}
          ${enabled.length?button('book-all:clear','EyeOff','Hide all book routes','Hide all','subtle',15):''}
        </div>
      </div>
      <div class="book-list">${group('ring','The Lord of the Rings')}${group('hobbit','The Hobbit')}
        ${enabled.length?button('book-download','Download','Download displayed paths','Export visible routes','text-action'):''}
        <p class="note">Paths are reconstructed on this atlas. Distances measure the drawn routes. Timings follow the books where known.</p>
      </div>`
  }
  private companies() {
    const active=this.notes.progress.filter(t=>!t.finished||t.route.stops.at(-1)!.day===lastDay)
    return `<h3>${splitDate(this.day)}</h3><div class="companies">${active.map(t=>{
      const r=t.route,stop=r.stops[t.index]
      const moving=t.km-stop.total>.01
      return `<button style="--route:${r.color}" data-action="book-route:${r.id}"><i></i><span>${esc(r.name)}<small>${moving?'Toward ':''}${esc(moving?r.stops[t.leg].place.name:stop.place.name)}</small></span>${icon('ChevronRight',15)}</button>`
    }).join('')}</div>`
  }
  private currentStop() {
    const t=this.notes.progress[0],r=t.route,stop=r.stops[t.index]
    return `<div class="book-line"><span>${stop.label}</span><span>${formatDistance(t.km,this.prefs.layers.miles)} travelled</span></div>
      <h3><button class="book-place-reading" data-lore="${stop.at}" aria-label="Read about ${esc(stop.place.name)}">${esc(stop.place.name)} ${icon('BookOpen',15)}</button></h3><p>${esc(stop.note)}</p>`
  }
  render(){
    const r=this.route
    if(!r&&!this.isTimeline)return this.list()
    const story=r?`<button class="subtle book-reading" data-lore="journey-${r.id}">${icon('BookOpen',15)} Read story</button>`:''
    const header=`<div class="book-header">${back()}<div>${story}${button('book-share','Share2','Copy journey link','','round',15)}${close()}</div></div>`
    if(this.isTimeline){
      return header+`<div class="book-top chronology">
        <h2>After the split</h2>
        <p class="note">Follow the parties from Parth Galen to the last day of the quest. Positions between stops are estimates.</p>
        ${controls(this.running,'Play timeline')}
        <input id="story-time" type="range" min="0" max="${lastDay}" step=".01" value="${this.day}" aria-label="Day of the journey">
        <div class="book-line"><span>25 Feb</span><span>25 Mar</span></div>
        <div class="live-book">${this.companies()}</div>
        <p class="note">Shire calendar · 30 days in February</p>
      </div>`
    }
    const route=r!
    const mi=this.prefs.layers.miles
    return header+`<div class="book-top single-route" style="--route:${route.color}">
      <div class="eyebrow">${route.book}</div><h2>${esc(route.name)}</h2>
      <p class="company">${esc(route.company)}</p>
      <div class="book-tools"><span>${route.stops.length} stops · ≈ ${formatDistance(route.total,mi)}</span>
        ${button('book-fit','Scan','Fit the route to the screen','Fit route','subtle',14)}</div>
      ${controls(this.running,'Follow route')}
      <input id="story-time" type="range" min="0" max="${route.total}" step=".001" value="${this.km}" aria-label="Journey progress">
      <div class="live-book">${this.currentStop()}</div>
    </div>
    <div class="book-list stop-list" style="--route:${route.color}">
      ${route.stops.map((s,i)=>`<button class="${i===this.notes.progress[0].index?'here':''}" data-stop="${i}" data-action="book-stop:${i}">
        <i>${i+1}</i><span>${esc(s.place.name)}<small>${s.label}${s.way?' · '+esc(s.way):i?' · Estimated path':''}</small></span><em>${formatDistance(s.total,mi)}</em>
      </button>`).join('')}
      ${button('book-download','Download','Export this route','Export route','text-action')}
      <p class="note">Distances on the atlas are estimates. Dashed stretches are inferred between known stops. Dots mark paths beneath the mountains.</p>
    </div>`
  }
}
