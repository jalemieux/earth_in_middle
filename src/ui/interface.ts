import { LoreReader } from '../lore/reader'
import { atlasLinks } from '../lore/presentation'
import { lookup, type Entry } from '../lore/library'
import { readRegion, regionFragment } from '../world/regionFile'
import { DailyLife } from './life'
import type { Districts } from '../view/districts'
import { interiors,siteFor } from '../world/interiors'
import { inspections, type Inspection } from './inspection'
import { viewpoints, viewsAt, type Viewpoint } from '../world/viewpoints'
import { portPoint, waterfront } from '../world/ports'
import { Planner } from './directions'
import { Compare } from './compare'
import { Books } from './books'
import { routeIndex } from '../world/routes'
import { getPlace, inWorld, index, journeys, metadata, regionAt, search, SIZE, type Location } from '../world/catalog'
import { clamp, DEG, distance, type Point } from '../world/math'
import { along, paths, profile } from '../world/paths'
import { basePatch, validatePatch, type Patch } from '../world/refinement'
import { automaticDetail, automaticRequest, nextThemes, locationFor, research, review } from '../world/planning'
import { World } from '../world/terrain'
import { icon } from './icons'
import { Annotations } from '../view/annotations'
import { destination, home, isEditing, Navigation, viewpoint, type Mode, type View } from '../view/navigation'
import { defaults, type Layers } from '../view/options'
import { chrome } from './chrome'
import { sharedAtlas } from './shared-atlas'
import { discovery, featured, helpPanel, layersPanel, measurePanel, placeConditions, placeDetails, refinePanel, searchRows, timeName, tourPanel } from './panels'
import { type Favorite, customId, download, downloadJSON, parseLink, shareLink, store, type Stored } from './store'
import { elevation, formatDistance, numeric } from './units'
import './panels.css'

const $=<T extends HTMLElement=HTMLElement>(selector:string)=>document.querySelector<T>(selector)!
const action=(key:string)=>$<HTMLButtonElement>('[data-action="'+key+'"]')
type Panel='directions'|'earth'|'books'|'place'|'discover'|'layers'|'measure'|'tour'|'refine'|''
type Trip=typeof journeys[number]
const tabs=['Places','Journeys','Saved','Regions']
const qButton=(p:HTMLElement,active:boolean)=>{
  p.classList.toggle('active',active);p.setAttribute('aria-pressed',String(active))
}

export class Interface {
  private life:DailyLife
  private directions:Planner
  private earth:Compare
  private books:Books
  private panel!:HTMLElement
  private type:Panel=''
  private tab=tabs[0]
  private lookout?:Viewpoint
  private input!:HTMLInputElement
  private results!:HTMLElement
  private resultList:Location[]=[]
  private readingList:Entry[]=[]
  private reader:LoreReader
  private cursor=-1
  private pointer?:Point
  private toastTimer=0
  private lastHUD=0
  private displayedTiles=0
  private trip?:Trip
  private stop=0
  private tourAt=0
  private running=false
  private ai=false
  private draft?:Patch
  private preview=false
  private previewSince=0
  private buildingPass=0
  private before=false
  private storedVersion=false
  private shots:Inspection[]=[]
  private shot=-1
  private restoreStructures=false
  private busy=false
  private canExport=false
  private exporting=false
  private hintTimer=0
  private undoPatch?:Patch
  private layers:Layers
  constructor(private world:World,private nav:Navigation,private notes:Annotations,private prefs:Stored,districts:Districts) {
    this.layers=prefs.layers
    world.setPatches(prefs.patches)
    $('#interface').innerHTML=chrome
    this.panel=$('#panel')
    this.input=$('#search')
    this.life=new DailyLife(nav,districts,this.layers,s=>this.toast(s))
    this.books=new Books(nav,notes,prefs,p=>this.fit(p),()=>this.renderPanel(),s=>this.toast(s))
    this.earth=new Compare(nav,notes,()=>this.renderPanel(),s=>this.toast(s))
    this.directions=new Planner(nav,notes,prefs,()=>this.renderPanel(),s=>this.toast(s))
    this.results=$('#results')
    this.reader=new LoreReader(atlasLinks(),()=>{
      this.closeSearch()
      this.nav.cancel()
      this.directions.auto.stop()
      if(this.type==='directions')this.directions.pause()
      if(this.type==='books')this.books.pause()
      if(this.running){this.running=false;this.renderPanel()}
    })
    this.notes.bookmarks=prefs.saved.map(v=>v.location)
    this.bind()
    this.reserve()
    this.modeChanged(nav.state.mode)
    if(!sharedAtlas)fetch('/api/status').then(r=>r.ok?r.json():null).then(status=>{
      if(status?.atlas!==true)return
      this.ai=!!status.ai
      this.canExport=true
      if(this.type==='refine'&&!this.busy)this.renderPanel()
    }).catch(()=>{})
    this.loadHash()
    const reading=window.navigation?.activation?.from
    if(reading?.getState()?.visitingBagEnd&&location.hash==='#place=bag-end&mode=inside'&&nav.state.mode==='walk'){
      const resume=$('#resume-reading')
      resume.hidden=false
      resume.onclick=()=>window.navigation.traverseTo(reading.key)
    }
    window.addEventListener('hashchange',()=>this.loadHash())
  }
  private loadHash(){
    $('#resume-reading').hidden=true
    this.directions.cancelPending()
    const query=new URLSearchParams(location.hash.slice(1))
    if(query.has('preview')){
      try{
        const text=query.get('preview')!
        if(text.length>4096)throw Error('Oversize plan')
        this.openPreview(readRegion(text))
      }catch{this.toast('This region link is invalid or belongs to another atlas version.')}
      return
    }
    if(query.has('places')){
      this.close()
      this.tab='Places'
      this.show('discover')
      return
    }
    const view=viewpoints.find(v=>v.id===query.get('view'))
    if(view){this.openView(view,true);return}
    if(query.has('directions')||query.has('from')||query.has('to')){
      this.close()
      this.type='directions'
      if(query.has('routes'))this.books.display(query.get('routes')!.split(','))
      this.directions.open(query)
      return
    }
    if(query.has('compare')){
      this.close()
      this.type='earth'
      if(query.has('routes'))this.books.display(query.get('routes')!.split(','))
      void this.earth.open(query)
      return
    }
    const route=query.get('route')
    if(route&&(route==='timeline'||routeIndex.has(route)||route==='all')){
      this.close()
      this.type='books'
      const km=Number(query.get('at')??(route==='timeline'?1:0))
      this.books.open(route,Number.isFinite(km)?km:0)
      return
    }
    const shared=parseLink(location.hash)
    if(!shared){
      const place=index.get(query.get('place')??'')
      if(place){
        this.select(place,false)
        if(query.get('mode')==='life'&&this.world.sites.some(s=>s.id===siteFor(place.id))){
          this.close()
          this.life.watch(place)
        }
        else if(query.get('mode')==='detail')this.edit(place)
        else if(query.get('mode')==='inside'&&interiors[place.id])this.travelInside(place)
        else if(query.get('mode')==='walk')this.travelMode('walk',place)
        else if(query.get('mode')==='fly')this.travelMode('fly',place)
        else this.nav.set(destination(place,!place.rx&&place.kind!=='river'&&place.kind!=='road'))
      }
      return
    }
    this.nav.set(shared.view)
    const p=shared.id?index.get(shared.id):undefined
    if(p)this.select(p,false)
  }
  private persist(){
    if(!store(this.prefs))this.toast('Local storage is unavailable. Export changes before leaving.')
    this.notes.invalidate()
  }
  private reserve(){
    this.notes.reserved=['.top','#planned-route','#view-strip','#map-buttons','#modes','.destinations','#book-toggle','#scale-tools'].map(s=>{
      const b=$(s).getBoundingClientRect()
      return {x:b.left-8,y:b.top-3,w:b.width+16,h:b.height+6}
    })
    this.notes.invalidate()
  }
  toast(message:string) {
    const t=$('#toast')
    clearTimeout(this.toastTimer)
    t.hidden=false;t.textContent=message
    this.toastTimer=window.setTimeout(()=>t.hidden=true,3000)
  }
  private bind(){
    const n=this.nav
    $('#interface').addEventListener('click',e=>{
      const b=(e.target as Element).closest<HTMLElement>('[data-action]')
      if(b && !b.hasAttribute('disabled')) void this.dispatch(b.dataset.action!)
    })
    n.onTap=(x,y)=>{
      this.closeSearch()
      if(this.type==='refine')return
      if(!this.type&&!this.directions.auto.active){
        const picked=this.life.hit(x,y)
        if(picked&&index.has(picked.site.id)){
          this.close()
          this.life.watch(getPlace(picked.site.id),picked.i)
          return
        }
      }
      if(this.type==='earth'){this.earth.place(n.pick(x,y));return}
      const id=this.notes.hit(x,y)
      const h=id?index.get(id)??this.notes.bookmarks.find(p=>p.id===id):undefined
      const p=h??n.pick(x,y)
      if(!p) {
        this.toast('Choose a point on the mapped terrain.')
        return
      }
      if(this.type==='directions'){this.directions.tap(p,x,y);return}
      if(this.type==='measure'&&this.notes.measuring){this.addWaypoint(p,h?.name);return}
      if(this.type==='measure')this.close()
      if(!h && !this.panel.hidden) {this.close();return}
      if(n.state.mode!=='map'&&!h&&this.panel.hidden) return
      this.select(h??this.pin(p),false)
    }
    n.onInput=()=>{this.life.stop();this.directions.auto.stop();if(this.type==='directions')this.directions.pause();if(this.type==='books')this.books.pause();this.pointer=undefined;this.closeSearch();if(this.running){this.running=false;this.renderPanel()}}
    n.onHover=(x,y)=>{
      if(this.type==='earth'){
        n.canvas.style.cursor=this.earth.hit(x,y)?'move':'crosshair'
        this.pointer=n.pick(x,y)
        this.notes.hover=''
        return
      }
      const id=this.notes.hit(x,y)
      this.notes.hover=id??''
      if(this.type==='directions'){
        n.canvas.style.cursor=this.directions.hit(x,y)>=0?'move':id?'pointer':this.directions.picking?'crosshair':'grab'
        this.pointer=n.pick(x,y)
        return
      }
      const measuring=this.type==='measure'&&this.notes.measuring
      n.canvas.style.cursor=measuring?'crosshair':id||!this.type&&this.life.hit(x,y)?'pointer':n.state.mode==='map'?'grab':'move'
      this.pointer=n.pick(x,y)
      if(measuring){this.notes.cursor=this.pointer;this.notes.invalidate()}
    }
    n.onMode=m=>this.modeChanged(m)
    n.canvas.addEventListener('dblclick',e=>{
      if(this.type==='directions'||this.type==='measure'||this.type==='refine'||this.type==='earth')return
      this.close()
      n.zoom(.45,e.clientX,e.clientY)
    })
    window.addEventListener('resize',()=>this.reserve())
    window.addEventListener('keydown',e=>this.shortcut(e))
    document.addEventListener('pointerdown',e=>{
      if(!(e.target as Element)?.closest('.search-wrap'))this.closeSearch()
    })
    this.input.addEventListener('focus',()=>this.showSearch())
    this.input.addEventListener('input',()=>this.showSearch())
    this.input.addEventListener('keydown',e=>{
      if(e.key==='ArrowDown'||e.key==='ArrowUp'){
        e.preventDefault()
        const n=this.resultList.length+this.readingList.length
        this.cursor=(this.cursor+(e.key==='ArrowDown'?1:-1)+n)%Math.max(1,n)
        this.highlightResult()
      }else if(e.key==='Enter'){
        e.preventDefault()
        const i=Math.max(this.cursor,0),p=this.resultList[i]
        if(p)this.choose(p)
        else if(this.readingList[i-this.resultList.length])this.reader.show(this.readingList[i-this.resultList.length].id)
      }
    })
    this.results.addEventListener('pointermove',e=>{
      const b=(e.target as Element).closest<HTMLElement>('[role=option]')
      if(!b)return
      this.cursor=Number(b.id.slice(7));this.highlightResult(false)
    })
    this.panel.addEventListener('change',e=>{
      const target=e.target as HTMLInputElement
      if(target.id==='quality') {this.layers.quality=Number(target.value);this.persist()}
      else if(target.id==='daytime') this.persist()
    })
    this.panel.addEventListener('input',e=>this.onPanelInput(e.target as HTMLInputElement))
    $('#import').addEventListener('change',e=>this.importRegion(e.target as HTMLInputElement))
    document.addEventListener('fullscreenchange',()=>action('fullscreen').innerHTML=icon(document.fullscreenElement?'Shrink':'Expand'))
    const dlg=$<HTMLDialogElement>('#dialog')
    dlg.addEventListener('click',e=>{
      if(e.target===dlg && !dlg.firstElementChild?.parentElement?.matches(':hover'))dlg.close()
    })
    this.touchControls()
  }
  private touchControls() {
    const pad=document.createElement('div')
    pad.id='pad'
    pad.innerHTML=[['W','↑','forward'],['A','←','left'],['S','↓','back'],['D','→','right'],['Q','−','down'],['E','+','up']].map(([key,sym,direction])=>
      `<button class="glass" data-key="${key}" aria-label="Move ${direction}">${sym}</button>`).join('')
    $('#interface').append(pad)
    for(const b of pad.querySelectorAll('button')){
      b.addEventListener('pointerdown',e=>{b.setPointerCapture(e.pointerId);this.nav.keys.add('Key'+b.dataset.key)})
      b.addEventListener('lostpointercapture',()=>this.nav.keys.delete('Key'+b.dataset.key))
    }
  }
  private modeChanged(mode:Mode) {
    $('#resume-reading').hidden=true
    for (const m of ['map','fly','walk']) qButton(action(m),m===mode)
    $('#atlas').dataset.mode=mode
    $('#crosshair').hidden=mode==='map'
    const m=mode==='map'
    for(const [key,label] of [['in',m?'Zoom in':'Move faster'],['out',m?'Zoom out':'Move slower']]){
      action(key).title=label;action(key).setAttribute('aria-label',label)
    }
    const hint=$('#mode-hint')
    clearTimeout(this.hintTimer)
    hint.hidden=m
    if(!m) {
      if(matchMedia('(pointer: coarse)').matches) {
        hint.textContent='Hold an arrow to move. Drag to look around.'+(mode==='fly'?' Use + or − to go up or down.':'')
      } else {
        hint.innerHTML=`<span><kbd>W A S D</kbd> Move</span>${mode==='fly'?'<span><kbd>Q E</kbd> Up / down</span>':''}<span>Drag to look</span><span><kbd>Esc</kbd> Map</span>`
      }
      this.hintTimer=window.setTimeout(()=>hint.hidden=true,5500)
    }
  }
  private onPanelInput(t:HTMLInputElement) {
    if(t.id.startsWith('earth-')){this.earth.inputChanged(t);return}
    if(t.id==='story-time'){this.books.seek(Number(t.value));return}
    if(t.id==='daytime') {
      this.layers.hours=Number(t.value)
      $('output[for=daytime]').textContent=timeName(this.layers.hours)
      return
    }
  }
  private shortcut(e:KeyboardEvent) {
    if(this.reader.open||$<HTMLDialogElement>('#dialog').open)return
    if(e.key==='Escape'){
      if(this.life.active){this.life.stop();return}
      if(this.directions.auto.active){this.directions.auto.stop();return}
      if(!this.results.hidden) this.closeSearch()
      else if(this.type==='refine'&&this.nav.state.mode!=='map')this.inspect('close')
      else if(this.type||this.lookout)this.close()
      else if(this.nav.state.mode!=='map')this.nav.mode('map')
      else this.nav.cancel()
      return
    }
    if((e.metaKey||e.ctrlKey)&&e.code==='KeyK'){
      e.preventDefault();this.input.focus();this.input.select();return
    }
    if(isEditing(e.target)||e.metaKey||e.ctrlKey||e.altKey||e.repeat)return
    if(e.code==='KeyO'){e.preventDefault();this.reader.show();return}
    const keys:Record<string,string>={'?':'help','j':'books','c':'earth','/':'search','m':'directions','l':'layers','1':'map','2':'fly','3':'walk','h':'home','+':'in','=':'in','-':'out','0':'north','b':'saved'}
    const id=keys[e.key.toLowerCase()]
    if(id) {e.preventDefault(); void this.dispatch(id)}
    if(this.type==='measure'&&e.key==='Backspace'){e.preventDefault();void this.dispatch('undo')}
    if(this.type==='measure'&&e.key==='Enter'&&!(e.target instanceof HTMLButtonElement)&&this.notes.waypoints.length>1)void this.dispatch('finish')
  }
  private showSearch() {
    const q=this.input.value.trim()
    this.resultList=q?search(q):featured.slice(0,6).map(getPlace)
    const coord=q.match(/^([0-9.]+)\s*[, ]\s*([0-9.]+)$/)
    if(coord) {
      const p={x:Number(coord[1]),z:Number(coord[2])}
      this.resultList=inWorld(p)?[this.pin(p)]:[]
    }
    this.readingList=[]
    if(!coord&&q.length>=2&&!this.notes.measuring&&this.type!=='directions'){
      const matches=lookup(q,undefined,true)
      for(const a of matches)if(a.place&&this.resultList.length<8&&!this.resultList.includes(a.place))this.resultList.push(a.place)
      this.readingList=matches.filter(a=>!a.place).slice(0,4)
    }
    this.cursor=q&&(this.resultList.length||this.readingList.length)?0:-1
    this.results.innerHTML=searchRows(this.resultList,q,this.notes.measuring,this.readingList)
    this.results.hidden=false
    this.input.setAttribute('aria-expanded','true')
    this.highlightResult()
  }
  private highlightResult(scroll=true) {
    const rows=this.results.querySelectorAll<HTMLElement>('[role=option]')
    rows.forEach((r,i)=>r.setAttribute('aria-selected',String(i===this.cursor)))
    if(this.cursor>=0&&rows[this.cursor]){
      this.input.setAttribute('aria-activedescendant',rows[this.cursor].id)
      if(scroll)rows[this.cursor].scrollIntoView({block:'nearest'})
    } else this.input.removeAttribute('aria-activedescendant')
  }
  private closeSearch() {
    if(this.results.hidden)return
    this.input.value='';this.input.blur()
    this.input.setAttribute('aria-expanded','false')
    this.input.removeAttribute('aria-activedescendant')
    this.results.hidden=true
  }
  private pin(p:Point):Location {
    const x=Number(p.x.toFixed(6)),z=Number(p.z.toFixed(6))
    const h=this.world.height(x,z), area=regionAt(p)
    const name=h<=0?'Water near '+area.name:area.name+' · '+numeric(x,1)+' E'
    return {id:customId(p),x,z,kind:'pin',rank:1,region:area.name,name,
      description:'A point on the atlas grid, '+formatDistance(x,this.layers.miles)+' east and '+formatDistance(z,this.layers.miles)+' south of the northwest corner.'}
  }
  private choose(p:Location) {
    this.closeSearch()
    if(this.type==='directions'){this.directions.pick(p,true);return}
    if(this.type==='measure'&&this.notes.measuring){
      this.addWaypoint(p,p.name)
      this.fit(this.notes.waypoints)
    } else this.select(p,true)
  }
  private select(p:Location,travel:boolean) {
    this.close()
    this.notes.selected=p
    if(travel)this.nav.go(destination(p,featured.includes(siteFor(p.id))||p.kind==='pin'),1.85)
    this.show('place')
  }
  private openView(v:Viewpoint,instant=false){
    this.close()
    this.lookout=v
    const place=getPlace(v.site),views=viewsAt(v.site)
    const strip=$('#view-strip')
    strip.hidden=false
    strip.querySelector('small')!.textContent=place.name+' · '+(views.indexOf(v)+1)+' / '+views.length
    strip.querySelector('span')!.textContent=v.name
    action('view-place').title='Back to '+place.name
    const target=viewpoint(v,this.nav.width/this.nav.height)
    if(instant)this.nav.set(target)
    else this.nav.go(target,1.21)
    if(!this.notes.trail?.result)history.replaceState(null,'','#view='+v.id)
    this.reserve()
  }
  private addWaypoint(p:Point,name?:string) {
    const list=this.notes.waypoints
    if(list.length>500){this.toast('Finish this route before adding more points.');return}
    if(!list.length||distance(list.at(-1)!,p)>.0001)list.push({x:p.x,z:p.z,name})
    this.notes.cursor=undefined
    this.renderPanel()
    const container=this.panel.querySelector('.waypoint-list')
    if(container)container.scrollTop=container.scrollHeight
  }
  private fit(points:Point[]) {
    if(!points.length)return
    const xs=points.map(p=>p.x),zs=points.map(p=>p.z)
    const w=Math.max(...xs)-Math.min(...xs),h=Math.max(...zs)-Math.min(...zs)
    const desktop=innerWidth>740
    if(!desktop&&innerHeight>610){
      const top=113, bottom=innerHeight-Math.min(.53*innerHeight,innerHeight-220)-101
      const pixel=Math.max(w/(innerWidth-60),h/Math.max(110,bottom-top-39),.065)
      const range=clamp(pixel*innerHeight/.728,65,17600)
      this.nav.go({...home,x:Math.min(...xs)+w/2,z:Math.min(...zs)+h/2+(innerHeight-top-bottom)*.5*pixel,range,pitch:89.96*DEG,heading:0},.88)
      return
    }
    const left=desktop?390:0
    const bottom=desktop?0:innerHeight*.4
    const availW=Math.max(180,innerWidth-left-105)
    const availH=Math.max(150,innerHeight-bottom-177)
    const range=clamp(Math.max(w/availW,h/availH)*innerHeight*1.61,45,6480)
    const pixel=range*.728/innerHeight
    this.nav.go({...home,x:Math.min(...xs)+w/2-(left-45)*pixel*.5,z:Math.min(...zs)+h/2+bottom*.5*pixel,range,pitch:(this.notes.overlay?89.96:83)*DEG,heading:0},.8)
  }
  private show(type:Panel) {
    this.type=type
    this.renderPanel()
    this.panel.scrollTop=0
  }
  private close(){
    this.life.stop()
    this.directions.auto.stop()
    if(this.lookout){
      this.lookout=undefined
      $('#view-strip').hidden=true
      if(location.hash.startsWith('#view='))history.replaceState(null,'',location.pathname+location.search)
    }
    if(this.type==='directions')this.directions.close()
    if(this.type==='books')this.books.close()
    if(this.type==='earth')this.earth.close()
    if(this.preview)this.world.setPatches(this.prefs.patches)
    if(this.type==='refine'&&(location.hash.startsWith('#preview=')||new URLSearchParams(location.hash.slice(1)).get('mode')==='detail'))
      history.replaceState(null,'',location.pathname+location.search)
    this.shots=[];this.shot=-1
    if(this.restoreStructures)this.layers.structures=false
    this.restoreStructures=false
    this.previewSince=this.buildingPass=0
    this.preview=false;this.busy=false;this.before=false;this.storedVersion=false
    this.type=''
    this.draft=undefined
    this.trip=undefined;this.running=false
    Object.assign(this.notes,{selected:undefined,route:[],trace:undefined,waypoints:[],measuring:false,refinement:undefined,cursor:undefined})
    this.renderPanel()
  }
  private renderPanel() {
    const p=this.notes.selected
    const v=this.type
    const before=this.panel.scrollTop
    this.panel.dataset.type=v
    this.panel.hidden=!v
    let content=''
    switch(v){
      case 'directions':content=this.directions.render();break
      case 'earth':content=this.earth.render(this.layers.miles);break
      case 'books':content=this.books.render();break
      case 'discover': content=discovery(this.tab,this.prefs);break
      case 'place':content=placeDetails(p!,this.world,this.prefs.saved.some(f=>f.location.id===p!.id),this.layers);break
      case 'measure':content=measurePanel(this.notes.waypoints,this.world,this.layers,this.notes.measuring,this.notes.trace);break
      case 'layers':content=layersPanel(this.layers);break
      case 'tour':content=tourPanel(this.trip!,this.stop,this.running,this.layers.miles);break
      case 'refine':content=refinePanel(this.draft!,this.busy,this.canExport,this.exporting,this.world,this.before,this.storedVersion,this.shots,this.shot,this.previewSince,this.buildingPass);break
    }
    const filesOpen=v==='refine'&&this.panel.querySelector<HTMLDetailsElement>('.region-files')?.open
    this.panel.innerHTML=content
    if(v==='place')this.reader.preparePlace(this.panel)
    if(filesOpen||this.exporting)this.panel.querySelector('.region-files')?.setAttribute('open','')
    this.panel.scrollTop=before
    qButton(action('earth'),v==='earth')
    qButton(action('books'),v==='books')
    qButton(action('discover'),v==='discover')
    qButton(action('layers'),v==='layers')
    qButton(action('saved'),v==='discover'&&this.tab==='Saved')
    qButton(action('directions'),v==='directions')
    this.nav.canvas.classList.toggle('measure',this.notes.measuring)
    this.reserve()
    this.notes.invalidate()
  }
  private startMeasure(from?:Location,line?:typeof paths[number]) {
    this.close()
    if(this.nav.state.mode!=='map')this.nav.mode('map')
    this.notes.measuring=!line
    if(line){
      this.notes.waypoints=[line.points[0],line.points.at(-1)!]
      this.notes.trace=line;this.fit(line.points)
    }
    if(from){
      this.notes.waypoints=[{x:from.x,z:from.z,name:from.name}]
    }
    this.show('measure')
  }
  private travelInside(place:Location){
    const entry=interiors[place.id]
    if(!entry)return
    this.close()
    if(!this.layers.structures){
      this.layers.structures=true
      this.toast('Buildings are visible for this visit.')
    }
    this.nav.mode('walk',{x:place.x+entry.x*.001,z:place.z+entry.z*.001})
    Object.assign(this.nav.state,{heading:entry.heading*DEG,pitch:entry.pitch*DEG})
  }
  private travelMode(m:Mode,p?:Location,inspect=false) {
    if(!inspect)this.close()
    if(p && m==='walk') {
      this.nav.state.heading=0
      if(p.kind==='harbour') {
        const {yaw}=waterfront(p)
        const offset=portPoint(-128,28,yaw)
        this.nav.mode('walk',{x:p.x+offset.x/1000,z:p.z+offset.z/1000})
        this.nav.state.heading=-.9-yaw
        this.nav.state.pitch=.8*DEG
        return
      }
      if(p.id==='rauros'){
        this.nav.mode('walk',{x:p.x-.376,z:p.z+.321})
        this.nav.state.heading=49*DEG
        this.nav.state.pitch=-8*DEG
        return
      }
      if(p.id==='black-gate'){
        this.nav.mode('walk',{x:p.x,z:p.z-.093})
        this.nav.state.heading=Math.PI
        this.nav.state.pitch=-11*DEG
        return
      }
      if(p.id==='mount-doom'){
        this.nav.mode('walk',{x:p.x+.577,z:p.z-.002})
        this.nav.state.heading=-95*DEG
        this.nav.state.pitch=-17*DEG
        return
      }
      if(p.id==='barad-dur'){
        this.nav.mode('walk',{x:p.x-.243,z:p.z+.246})
        this.nav.state.heading=44.65*DEG
        this.nav.state.pitch=-22*DEG
        return
      }
      if(p.id==='fen-hollen'||p.id==='rath-dinen'){
        this.nav.mode('walk',{x:p.x+.009,z:p.z})
        this.nav.state.heading=-90*DEG
        this.nav.state.pitch=-5*DEG
        return
      }
      if(p.id==='minas-tirith'||p.id==='court-of-the-fountain'){
        const court=p.id==='court-of-the-fountain'
        this.nav.mode('walk',{x:p.x+(court?.003:.461),z:p.z})
        this.nav.state.heading=-90*DEG
        this.nav.state.pitch=(court?-6:-15)*DEG
        return
      }
      if(p.id==='chamber-of-mazarbul'||p.id==='meduseld'||p.id==='great-chamber'||p.id==='high-flet')return this.travelInside(p)
      if(p.id==='edoras'||p.id==='barrowfield'){
        this.nav.mode('walk',{x:p.x,z:p.z-(p.id==='edoras'?.071:0)})
        this.nav.state.heading=Math.PI
        this.nav.state.pitch=-9*DEG
        return
      }
      if(p.id==='lake-town'){
        this.nav.mode('walk',{x:p.x-.008,z:p.z+.022})
        this.nav.state.heading=13*DEG
        this.nav.state.pitch=4*DEG
        return
      }
      const [dz,pitch]=({
        'bag-end':[.016,1],'rivendell':[.095,-7],'hobbiton':[.055,-1],
        'isengard':[.29,-15],
        'erebor':[.15,-10],'moria':[.07,-10],'caras-galadhon':[.083,-22],
        'bree':[.068,-7],'grey-havens':[.098,-6]
      } as Record<string,number[]>)[p.id]??[p.kind==='pin'?0:.083,0]
      this.nav.mode('walk',{x:p.x,z:clamp(p.z+dz,0,SIZE)})
      this.nav.state.pitch=pitch*DEG
    } else if(p && m==='fly') {
      this.nav.mode('fly',{x:p.x,z:clamp(p.z+1.2,0,SIZE)})
      Object.assign(this.nav.state,{heading:0,pitch:17*DEG,altitude:Math.max(0,this.world.height(p.x,p.z))*.001+.41})
    } else if(m!==this.nav.state.mode) this.nav.mode(m)
  }
  private goStop(i:number) {
    const t=this.trip!
    this.stop=(i+t.stops.length)%t.stops.length
    const p=getPlace(t.stops[this.stop])
    this.notes.selected=p
    this.tourAt=performance.now()+5800
    const tourView=destination(p,featured.includes(p.id))
    if(!featured.includes(p.id))tourView.range=clamp(tourView.range*.18,.9,9)
    this.nav.go(tourView,2.65)
    this.show('tour')
    const row=$<HTMLElement>('.tour-list .here')
    if(row)row.parentElement!.scrollTop=row.offsetTop-row.parentElement!.offsetTop-48
  }
  /** Enter at ground scale. The boundary is available as a secondary view. */
  private edit(place:Location,imported?:Patch,viewSaved=false) {
    $('#toast').hidden=true
    let p=place
    if(p.kind==='pin'&&!imported)p=locationFor(p)??p
    if(siteFor(p.id)!==p.id)p=getPlace(siteFor(p.id))
    this.close()
    this.notes.selected=p
    const stored=this.prefs.patches.find(d=>d.id===p.id)
    this.draft={...(imported??stored??basePatch(p))}
    this.before=false
    this.storedVersion=!imported&&!!stored&&(viewSaved||(stored.detail??0)>=3)
    const passes=stored?.detail??0
    this.previewSince=this.storedVersion||imported&&passes>=(imported.detail??0)?0:passes
    this.notes.refinement=this.draft
    if(!this.layers.structures){this.layers.structures=true;this.restoreStructures=true}
    this.inspect('close')
    if(imported||this.storedVersion) {
      this.show('refine')
      if(imported)this.compare(false)
      const patch=this.draft
      void this.world.focus(patch,2,patch.radius+1).then(()=>{
        if(this.draft===patch&&!this.before)this.showDetails(patch)
      }).catch(()=>this.toast('Unable to load details here.'))
    }else void this.generate(this.draft)
  }
  private showDetails(patch:Patch){
    this.shots=inspections(this.world,patch,innerWidth,innerHeight,this.previewSince)
    if(this.shots.length)this.inspect('change')
  }
  private inspect(view:string) {
    const p=this.notes.selected
    if(!p||!this.draft)return
    if(this.shots.length&&['change','prev','next'].includes(view)){
      const count=this.shots.length
      this.shot=view==='change'?Math.max(0,this.shot):((this.shot<0&&view==='prev'?0:this.shot)+(view==='next'?1:-1)+count)%count
      this.nav.go(this.shots[this.shot].view,.86)
      this.renderPanel()
      return
    }
    if(view==='walk'){
      const walk=this.shots[this.shot]?.walk
      if(!walk)this.travelMode('walk',p,true)
      else {
        this.nav.mode('walk',walk)
        Object.assign(this.nav.state,{heading:walk.heading,pitch:6*DEG})
      }
      return
    }
    if(this.shot>=0){this.shot=-1;this.renderPanel()}
    const camera=view==='area'?{...home,x:p.x,z:p.z,range:this.draft.radius*4,pitch:67*DEG}:destination(p,true)
    if(view!=='area'&&innerWidth<741) {
      camera.z+=Math.cos(camera.heading)*camera.range*.35
      camera.x-=Math.sin(camera.heading)*camera.range*.35
    }
    this.nav.go(camera,1.1)
  }
  private async generate(p:Patch,finish=false) {
    this.busy=true
    this.buildingPass=finish?(p.detail??0)+1:0
    this.show('refine')
    try {
      await this.world.focus(p,2,p.radius+1)
      if(this.draft!==p)return
      let current=p
      const others=this.prefs.patches.filter(v=>v.id!==p.id)
      do {
        const world=finish?this.world.snapshot([...others,current]):this.world
        let suggestion
        if(this.ai) {
          const {context}=research(world,current)
          const description=automaticRequest+' Available themes are '+nextThemes(world,current).join(', ')+'.'
          try{
            const r=await fetch('/api/plan',{method:'POST',headers:{'Content-Type':'application/json'},
              body:JSON.stringify({context,description}),signal:AbortSignal.timeout(5500)})
            if(r.ok)suggestion=await r.json()
          }catch{/* The geographic rules can run without the local model. */}
        }
        if(this.draft!==p)return
        current=automaticDetail(world,current,suggestion)
        const built=current.detail??0
        if(finish&&built<3){
          this.buildingPass=built+1
          this.renderPanel()
        }
      }while(finish&&(current.detail??0)<3)
      this.draft=current
      this.notes.refinement=this.draft
      this.busy=false
      this.buildingPass=0
      this.shots=[];this.shot=-1
      this.compare(false)
      this.showDetails(this.draft)
      this.panel.scrollTop=0
    }catch{
      if(this.draft===p) {
        this.close()
        this.toast('Unable to load this region. Reopen the place and try again.')
      }
    }
  }
  private compare(before:boolean) {
    const patch=this.draft
    if(!patch||this.busy)return
    const others=this.prefs.patches.filter(t=>t.id!==patch.id)
    this.world.setPatches(before?(this.storedVersion?others:this.prefs.patches):[...others,patch])
    this.preview=true
    this.before=before
    this.renderPanel()
  }
  private decide(keep:boolean) {
    const p=this.notes.selected,patch=this.draft
    if(!p||!patch||this.busy)return
    if(keep){
      const patches=[...this.prefs.patches.filter(t=>t.id!==patch.id),validatePatch(patch)]
      const layers=this.restoreStructures?{...this.layers,structures:false}:this.layers
      if(!store({...this.prefs,patches,layers})) {
        this.toast('The browser could not save. Use Region files to keep a copy.')
        return
      }
      this.prefs.patches=patches
      if(this.before)this.world.setPatches(patches)
      this.preview=false
    }
    this.close()
    if(this.nav.state.mode==='map')this.select(p,false)
    this.toast(keep?'Saved to Explore → Regions':'Preview discarded')
  }
  private async bakeLandscape() {
    if(!this.canExport||!this.draft||this.exporting)return
    const patch=validatePatch(this.draft)
    this.exporting=true;this.renderPanel()
    this.toast('Preparing '+patch.name+' on this Mac…')
    try {
      const response=await fetch('/api/export',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(patch)})
      if(!response.ok)throw Error('Could not export this area.')
      download(await response.blob(),patch.id+'-landscape.zip')
      this.toast('Landscape ZIP ready')
    }catch{
      this.toast('Landscape export failed. Check the local server and try again.')
    }finally{
      this.exporting=false
      if(this.type==='refine')this.renderPanel()
    }
  }
  private openPreview(p:Patch){
    this.edit(p.place?getPlace(p.place):{...this.pin(p),id:p.id,name:p.name},p)
  }
  private async importRegion(t:HTMLInputElement) {
    const file=t.files?.[0]
    if(!file)return
    try {
      if(file.size>100000)throw Error('Select a single region file.')
      this.openPreview(readRegion(await file.text()))
    }catch(e){this.toast(e instanceof Error?e.message:'Invalid region file.')}
    t.value=''
  }
  // Never discard a live region preview or a hand-drawn path when changing
  // modes from a tour. Bookmarks remain available during those sessions.
  get canExploreScene(){
    return this.type!=='refine'&&this.type!=='measure'&&!this.busy
  }
  exploreScene(view:View,hours:number){
    this.close()
    this.layers.hours=hours
    this.layers.structures=true
    this.nav.set(view)
    if(!this.notes.trail?.result)history.replaceState(null,'',shareLink(view))
    this.notes.invalidate()
    this.nav.canvas.focus({preventScroll:true})
  }
  tourBookmark(id:string,item?:Favorite){
    const saved=this.prefs.saved
    const i=saved.findIndex(b=>b.location.id===id)
    if(!item)return {saved:i!==-1,local:true}
    if(i===-1)saved.unshift(item)
    else saved.splice(i,1)
    this.notes.bookmarks=saved.map(v=>v.location)
    this.notes.invalidate()
    if(this.type==='discover'&&this.tab==='Saved')this.renderPanel()
    return {saved:i===-1,local:store(this.prefs)}
  }
  private save(p:Location) {
    const saved=this.prefs.saved
    const i=saved.findIndex(b=>b.location.id===p.id)
    if(i===-1) saved.unshift({location:p,view:{...this.nav.pendingView}})
    else saved.splice(i,1)
    this.notes.bookmarks=saved.map(v=>v.location)
    this.persist();this.renderPanel()
    this.toast(i===-1?'View saved':'Removed from saved places')
  }
  private async dispatch(key:string) {
    const [id,arg]=key.split(':')
    const n=this.nav,s=n.state,p=this.notes.selected!,m=this.notes.waypoints
    if(this.life.active&&!id.startsWith('life-'))this.life.stop()
    const region=this.prefs.patches.find(t=>t.id===arg)
    if(id==='earth-remove'){
      if(this.type==='earth')this.close()
      this.earth.close(true)
      return
    }
    if(id.startsWith('dir-')){this.directions.handle(id,arg);return}
    if(id.startsWith('earth-')){this.earth.handle(id,arg);return}
    if(id.startsWith('book-')){this.books.handle(id,arg);return}
    switch(id){
      case 'earth':
        if(this.type==='earth')this.close()
        else{this.close();this.type='earth';void this.earth.open()}
        break
      case 'books':
        if(this.type==='books')this.close()
        else{this.close();this.type='books';this.books.open()}
        break
      case 'close-search':this.closeSearch();break
      case 'search':this.input.focus();break
      case 'choose':this.choose(index.get(arg)??this.resultList.find(q=>q.id===arg)!);break
      case 'life-watch':this.close();this.life.watch(p);break
      case 'life-prev':this.life.next(-1);break
      case 'life-next':this.life.next(1);break
      case 'life-close':this.life.stop();break
      case 'life-step':this.life.join();break
      case 'feature':this.select(getPlace(arg),true);break
      case 'view':{
        const view=viewpoints.find(v=>v.id===arg)
        if(view)this.openView(view)
        break
      }
      case 'view-prev':case 'view-next':{
        const current=this.lookout
        if(!current)break
        const views=viewsAt(current.site)
        this.openView(views[(views.indexOf(current)+views.length+(id==='view-prev'?-1:1))%views.length])
        break
      }
      case 'view-place':if(this.lookout)this.select(getPlace(this.lookout.site),false);break
      case 'view-copy':{
        if(!this.lookout)break
        const url=new URL(location.href)
        url.hash='view='+this.lookout.id
        try{await navigator.clipboard.writeText(url.href);this.toast('Viewpoint link copied.')}
        catch{this.toast('The view is in the address bar. Copy the URL to save it.')}
        break
      }
      case 'home':this.close();n.go(home,1.5);break
      case 'north':n.go({...s,heading:0},.6);break
      case 'flat':
        if(this.type==='earth')this.close()
        if(s.mode!=='map')n.mode('map')
        n.go({...s,pitch:n.flat?47*DEG:89.96*DEG,heading:0},.76)
        break
      case 'in':n.zoom(.62);break
      case 'out':n.zoom(1/.62);break
      case 'close':this.close();break
      case 'layers':if(this.type==='layers')this.close();else{this.close();this.show('layers')} break
      case 'remove-journey':this.directions.remove();this.reserve();break
      case 'flet-route':
      case 'erebor-route':
      case 'golden-route':
      case 'archive-route':
      case 'hallows-route':
      case 'citadel-route':
        this.close();this.type='directions'
        this.directions.open(new URLSearchParams(id==='hallows-route'?
          'from=court-of-the-fountain&to=rath-dinen':id==='flet-route'?
          'from=caras-galadhon&to=high-flet':id==='erebor-route'?
          'from=erebor&to=great-chamber':id==='golden-route'?
          'from=barrowfield&to=meduseld':id==='archive-route'?
          'from=moria&to=chamber-of-mazarbul':'from=minas-tirith&to=court-of-the-fountain'))
        break
      case 'directions':
      case 'directions-from':
      case 'directions-to':
        if(this.type==='directions')this.close()
        else{this.close();this.type='directions';this.directions.open(undefined,id==='directions'?undefined:p,id==='directions-to')}
        break
      case 'measure':if(this.type==='measure')this.close();else this.startMeasure();break
      case 'follow-way':this.startMeasure(undefined,paths.find(t=>t.id===p.id)!);break
      case 'clear':this.notes.trace=undefined;this.notes.waypoints=[];this.notes.measuring=true;this.renderPanel();break
      case 'undo':if(this.notes.trace)break;m.pop();this.notes.measuring=true;this.renderPanel();break
      case 'remove-point':m.splice(+arg,1);this.notes.measuring=true;this.renderPanel();break
      case 'finish':if(this.notes.trace)break;this.notes.measuring=!this.notes.measuring;this.notes.cursor=undefined;this.renderPanel();break
      case 'units':this.layers.miles=!this.layers.miles;this.directions.updateBadge();this.persist();this.renderPanel();break
      case 'export-path':
        downloadJSON({world:metadata.id,coordinates:metadata.coordinates,points:this.notes.trace?.points??m,profile:profile(this.notes.trace?.points??m,(x,z)=>this.world.height(x,z))},'atlas-route')
        break
      case 'help':{
        const d=$<HTMLDialogElement>('#dialog')
        d.innerHTML=helpPanel();d.showModal();n.cancel();break
      }
      case 'close-help':$<HTMLDialogElement>('#dialog').close();break
      case 'saved':case 'discover':case 'all-tours': {
        const same=id==='discover'?this.type==='discover':this.type==='discover'&&this.tab==='Saved'
        this.close()
        this.tab=id==='saved'?'Saved':id==='all-tours'?'Journeys':'Places'
        if(!same)this.show('discover')
        break
      }
      case 'tab':this.tab=arg;this.show('discover');break
      case 'fullscreen':
        try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}
        catch{this.toast('Use the full screen control in your browser.')}
        break
      case 'auto-walk':this.directions.toggleWalk();break
      case 'walk-pace':this.directions.auto.faster();break
      case 'walk-route':case 'map':case 'fly':case 'walk':{
        const walk=this.type==='directions'&&(id==='walk-route'||id==='walk')&&this.directions.walkTarget()
        if(walk){
          this.close()
          n.mode('walk',walk.point)
          n.state.heading=walk.heading;n.state.pitch=walk.pitch
          this.toast(innerWidth>740?'Follow the arrows with W or choose Auto-walk':'Tap ▶ to follow the path')
          break
        }
        if(id==='walk-route')break
        if(this.type==='refine') {
          if(id==='map')this.inspect('close')
          else this.travelMode(id,p,true)
        }else this.travelMode(id)
        break
      }
      case 'visit':{
        const t=destination(p,!(p.rx||p.kind==='river'||p.kind==='road'))
        const way=paths.find(a=>a.id===p.id)
        this.close()
        if(way){this.fit(way.points);break}
        n.go(t,1.9);break
      }
      case 'fly-here':this.travelMode('fly',p);break
      case 'inside':this.travelInside(p);break
      case 'walk-here':this.travelMode('walk',p);break
      case 'save':this.save(p);break
      case 'forget':this.save(this.prefs.saved.find(f=>f.location.id===arg)!.location);break
      case 'favorite':{
        const item=this.prefs.saved.find(f=>f.location.id===arg)!
        if(typeof item.hours==='number'&&Number.isFinite(item.hours))this.layers.hours=clamp(item.hours,0,24)
        this.select(item.location,false);n.go(item.view);break
      }
      case 'share':{
        const url=shareLink(n.pendingView,p)
        try {await navigator.clipboard.writeText(url);this.toast('View link copied for this Mac')}
        catch{location.hash=new URL(url).hash;this.toast('The view is in the address bar. Copy the URL to save it.')}
        break
      }
      case 'style':this.layers.style=['Satellite','Elevation','Biomes'].indexOf(arg);this.persist();this.renderPanel();break
      case 'toggle':{
        const k=arg as keyof Layers
        if(typeof this.layers[k]==='boolean') Object.assign(this.layers,{[k]:!this.layers[k]})
        this.persist();this.renderPanel()
        action('toggle:'+k)?.focus({preventScroll:true})
        break
      }
      case 'reset-layers':Object.assign(this.layers,defaults);this.persist();this.renderPanel();break
      case 'journey':{
        this.close();this.trip=journeys.find(t=>t.id===arg)!
        this.notes.route=along(this.trip.stops.map(getPlace),3)
        this.notes.selected=getPlace(this.trip.stops[0])
        this.stop=0
        this.fit(this.notes.route)
        this.show('tour')
        break
      }
      case 'prev':this.goStop(this.stop-1);break
      case 'next':this.goStop(this.stop+1);break
      case 'stop':this.goStop(+arg);break
      case 'play':
        this.running=!this.running
        if(this.running)this.goStop(this.stop)
        else{n.cancel();this.renderPanel()}
        break
      case 'refine-centre':this.edit(this.pin(s));break
      case 'refine':this.edit(p);break
      case 'finish-area':
        if(this.draft&&!this.busy&&!this.storedVersion&&(this.draft.detail??0)<3)void this.generate(this.draft,true)
        break
      case 'copy-region':{
        if(!this.draft)break
        const url=new URL(location.pathname,location.origin)
        url.hash=regionFragment(this.draft)
        try{await navigator.clipboard.writeText(url.href);this.toast('Preview link copied for this Mac')}
        catch{history.replaceState(null,'',url.href);this.toast('Copy the preview link from the address bar.')}
        break
      }
      case 'revisit':
        if(region)this.edit(index.get(region.id)??{...this.pin(region),id:region.id,name:region.name},undefined,true)
        break
      case 'inspect':this.inspect(arg);break
      case 'compare':this.compare(arg==='before');break
      case 'publish':this.decide(true);break
      case 'discard':this.decide(false);break
      case 'done-region':this.close();break
      case 'revert':
        if(region) {
          if(this.undoPatch!==region) {
            this.undoPatch=region
            this.toast('Press restore again to remove the local changes to '+region.name+'.')
            window.setTimeout(()=>this.undoPatch=undefined,4500)
            break
          }
          this.prefs.patches=this.prefs.patches.filter(v=>v.id!==arg)
          this.world.setPatches(this.prefs.patches);this.persist();this.renderPanel()
          this.toast('Original region restored')
        }
        break
      case 'bake':await this.bakeLandscape();break
      case 'export-plan':case 'export':{
        const patch=region??this.draft!
        downloadJSON(review(this.world,patch),patch.id+'-region')
        break
      }
      case 'import':$('#import').click();break
    }
  }
  advance(now:number){
    this.directions.auto.update(now)
    this.life.advance(now)
  }
  update(now:number) {
    if(this.type==='directions')this.directions.update(now)
    if(this.type==='books')this.books.update(now)
    if(this.running&&this.trip&&now>=this.tourAt) {
      if(this.stop>=this.trip.stops.length-1){this.running=false;this.renderPanel()}
      else this.goStop(this.stop+1)
    }
    if(now-this.lastHUD<75)return
    this.lastHUD=now
    this.directions.guide()
    const n=this.nav,s=n.state,mi=this.layers.miles
    $('.compass').style.transform='rotate('+(-s.heading/DEG)+'deg)'
    action('flat').textContent=n.flat?'3D':'2D'
    const d=n.screenScale*(mi?1/1.609344:1)*(innerWidth<680?68:100)
    const pow=Math.pow(10,Math.floor(Math.log10(d)))
    const k=d/pow
    const scale=(k>5?5:k>2?2:1)*pow*(mi?1.609344:1)
    $('.scale span').textContent=formatDistance(scale,mi)
    $('.scale i').style.width=clamp(scale/n.screenScale,20,120)+'px'
    $('.scale').hidden=s.mode!=='map'
    const p=this.pointer??s
    const h=n.span<3?n.surface(p.x,p.z):this.world.height(p.x,p.z)
    if(this.world.loaded!==this.displayedTiles&&!this.world.pending.size){
      this.displayedTiles=this.world.loaded
      // Tile arrival only changes terrain values. Keep the controls in
      // place so the reader can restore focus to the button that opened it.
      if(this.type==='place'&&this.notes.selected){
        const {sub,facts}=placeConditions(this.notes.selected,this.world,this.layers)
        this.panel.querySelector('.place-heading .eyebrow')!.textContent=sub
        this.panel.querySelector('.facts')!.innerHTML=facts
      }else if(this.type==='measure')this.renderPanel()
    }
    const alt=s.mode==='map'?Math.max(0,n.ground*1000+1000*s.range*Math.sin(s.pitch)):n.camera.position.y*1000
    const pace=this.directions.auto.speed||n.speedKm
    const val=s.mode==='map'?(h<=0?'Water':'Elevation '+elevation(h,mi)):'Speed '+formatDistance(pace*3600*(n.keys.has('ShiftLeft')||n.keys.has('ShiftRight')?(s.mode==='walk'?3.4:4):1),mi)+'/h'
    $('#position').textContent=val
    $('#altitude').textContent=(s.mode==='walk'?'Height ':'Altitude ')+formatDistance(alt*.001,mi,true)
  }
}
