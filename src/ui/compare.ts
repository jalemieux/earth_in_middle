import { SIZE } from '../world/catalog'
import { clamp, DEG, distance, type Point } from '../world/math'
import { colors, contains, favourites, findOutlines, outlineBounds, overlay, overlayLink, type Outline } from '../world/comparison'
import type { Annotations } from '../view/annotations'
import { home, type Navigation } from '../view/navigation'
import { button, icon, escapeHTML as esc } from './icons'
import { formatDistance, numeric } from './units'
import { copyAtlasLink } from './shared-atlas'
import './compare.css'

const names=['United States','California','France','UK']
const colorNames=['Glacier blue','Amber','Orchid','Leaf green']
const close=()=>button('close','X','Close and keep outline on the map','','round')
const quick=(a:Outline,on:boolean)=>`<button type="button" data-action="earth-show:${a.id}" aria-pressed="${on}" title="${esc(a.region)}">
  <svg aria-hidden="true" viewBox="-3 -3 106 106"><path d="${a.icon}"/></svg>
  <span>${names[favourites.indexOf(a.id)]}</span></button>`

export class Compare {
  private all:Outline[]=[]
  private last='US-CA'
  private error=false
  private request=0
  private cursor=0
  private list:Outline[]=[]
  private root=document.querySelector<HTMLElement>('#panel')!
  private tools=document.querySelector<HTMLElement>('#scale-tools')!
  constructor(private nav:Navigation,private notes:Annotations,private refresh:()=>void,private toast:(s:string)=>void) {
    nav.grab=(x,y)=>{
      if(!this.hit(x,y))return
      const o=this.current!
      return (dx,dy)=>{
        if(!o.placing)return
        o.x=clamp(o.x+dx*nav.screenScale,0,SIZE)
        o.z=clamp(o.z+dy*nav.screenScale,0,SIZE)
        this.notes.invalidate()
      }
    }
    this.root.addEventListener('focusin',e=>{if((e.target as HTMLElement).id==='earth-search')this.options()})
    this.root.addEventListener('keydown',e=>{
      if((e.target as HTMLElement).id!=='earth-search')return
      if(e.key==='Enter'){
        if(this.list[this.cursor])this.select(this.list[this.cursor].id)
      }else if(e.key==='Escape'){
        this.hideList()
        e.stopPropagation()
      }else if(e.key==='ArrowDown'||e.key==='ArrowUp'){
        this.cursor=clamp(this.cursor+(e.key==='ArrowDown'?1:-1),0,this.list.length-1)
        this.highlight()
      }else return
      e.preventDefault()
    })
    document.addEventListener('pointerdown',e=>{
      if(!((e.target as HTMLElement).closest('.earth-input')))this.hideList()
    })
    window.addEventListener('resize',()=>{if(this.current?.placing)this.fit(true)})
  }
  private get current(){return this.notes.overlay}
  private get input(){return this.root.querySelector<HTMLInputElement>('#earth-search')}
  private get results(){return this.root.querySelector<HTMLElement>('#earth-results')}
  private hideList(){
    if(!this.results)return
    this.results.hidden=true
    this.input?.setAttribute('aria-expanded','false')
    this.input?.removeAttribute('aria-activedescendant')
    this.input?.blur()
  }
  private options(){
    if(!this.input||!this.results)return
    this.list=findOutlines(this.all,this.input.value)
    this.results.innerHTML=this.list.map((b,i)=>`<button type="button" data-action="earth-show:${b.id}" id="eo-${i}" tabindex="-1" role="option"><span>${esc(b.name)}</span><small>${esc(b.region)}</small></button>`).join('')||'<p class="note">No match. Try a country or a US state.</p>'
    this.results.hidden=false
    this.input.setAttribute('aria-expanded','true')
    this.cursor=0
    this.highlight()
  }
  private highlight(){
    if(!this.results||!this.input)return
    const current=this.results.querySelector<HTMLElement>('#eo-'+this.cursor)
    this.results.querySelector('[aria-selected=true]')?.setAttribute('aria-selected','false')
    current?.setAttribute('aria-selected','true')
    if(current){
      this.input.setAttribute('aria-activedescendant',current.id)
      current.scrollIntoView({block:'nearest'})
    }else this.input.removeAttribute('aria-activedescendant')
  }
  private badge(){
    const o=this.current
    this.tools.classList.toggle('pinned',!!o)
    this.tools.style.setProperty('--earth',o?.color??'var(--gold)')
    this.tools.querySelector('span')!.textContent=o?.outline.name??'Compare scale'
    this.tools.querySelector<HTMLButtonElement>('[data-action="earth-remove"]')!.hidden=!o
    this.notes.invalidate()
  }
  hit(x:number,y:number) {
    const o=this.current
    if(!this.nav.flat||!o?.placing)return false
    const p=this.nav.mapPoint(x,y)
    return distance(o,p)<23*this.nav.screenScale||contains(o,p)
  }
  place(p?:Point) {
    if(!p||!this.current)return
    this.current.x=p.x
    this.current.z=p.z
    this.notes.invalidate()
  }
  async open(q?:URLSearchParams) {
    const request=++this.request
    this.error=false
    if(!this.all.length){
      this.refresh()
      try{
        const response=await fetch('/earth.json')
        if(!response.ok)throw Error()
        this.all=await response.json()
      }catch {
        if(this.request===request){this.error=true;this.refresh()}
        return
      }
    }
    if(request!==this.request)return
    const id=q?.get('compare')?.toUpperCase()
    if(!id&&this.current){this.current.placing=true;this.refresh();this.fit(true);return}
    this.select(id??this.last,q)
  }
  private select(id:string,q?:URLSearchParams) {
    const found=this.all.find(a=>a.id===id)
    if(!found)this.toast('Outline unavailable. Showing California.')
    const selected=found??this.all.find(a=>a.id==='US-CA')!
    const current=this.current
    const o=overlay(selected,q?home:current??this.nav.pendingView,q)
    if(current&&!q){o.color=current.color;o.opacity=current.opacity}
    this.last=selected.id
    this.notes.overlay=o
    this.badge()
    this.refresh()
    this.root.scrollTop=0
    this.fit(!current||!!q)
  }
  /** Centre the map in the visible area without rescaling the overlay.
   * On phones the inspector sits below the map, on desktop to its left. */
  private fit(instant=false) {
    const o=this.current
    if(!o)return
    const bounds=outlineBounds(o)
    const w=innerWidth,h=innerHeight
    const panel=this.root.getBoundingClientRect()
    const phone=w<=740&&h>610
    const left=phone?16:panel.right+25,right=w-(phone?16:96)
    const top=phone?118:h<610?65:98,bottom=phone?panel.top-17:h-(h<610?68:107)
    this.nav.inset={x:(right+left-w)*.5,y:(bottom+top-h)*.5}
    const dx=Math.max(bounds.right-o.x,o.x-bounds.left)*2
    const dz=Math.max(bounds.bottom-o.z,o.z-bounds.top)*2
    const pixel=Math.max(dx/Math.max(100,right-left),dz/Math.max(95,bottom-top))*1.07
    const range=clamp(pixel*h/(2*Math.tan(20*DEG)),.08,80000)
    const v={...home,x:o.x,z:o.z,heading:0,pitch:89.96*DEG,range}
    this.nav.go(v,instant?0:.65)
    this.notes.invalidate()
  }
  close(remove=false){
    this.request++
    this.nav.inset=undefined
    if(this.current)this.current.placing=false
    if(remove)this.notes.overlay=undefined
    this.badge()
  }
  inputChanged(t:HTMLInputElement){
    if(t.id==='earth-search'){this.options();return}
    const o=this.current
    if(!o)return
    const val=Number(t.value)
    if(t.id==='earth-fill')o.opacity=val
    if(t.id==='earth-angle')o.angle=val
    const output=this.root.querySelector('output[for="'+t.id+'"]')
    if(output)output.textContent=t.value+(t.id==='earth-angle'?'°':'%')
    this.notes.invalidate()
  }
  handle(id:string,arg:string) {
    if(id==='earth-show'){this.select(arg);return}
    if(id==='earth-retry'){void this.open();return}
    const o=this.current
    if(!o)return
    switch(id){
      case 'earth-fit':this.fit();break
      case 'earth-center':this.place(this.nav.state);break
      case 'earth-color':o.color=colors[Number(arg)];this.badge();this.refresh();break
      case 'earth-reset':o.angle=0;o.opacity=21;this.refresh();this.fit();break
      case 'earth-share':{
        const url=new URL(location.href)
        url.hash=overlayLink(o,this.notes.bookRoutes.map(r=>r.id))
        void copyAtlasLink(url,'Comparison link copied.',this.toast)
        break
      }
    }
  }
  render(miles:boolean) {
    const o=this.current
    const title=`<div class="panel-title"><h2>Compare scale</h2><div>${o?button('earth-share','Share2','Copy comparison link','','round',16):''}${close()}</div></div>`
    if(!o||!this.all.length)return title+`<div class="panel-body"><p class="note">${this.error?'Couldn’t load the local outlines.':'Loading Earth outlines…'}</p>${this.error?button('earth-retry','RotateCcw','Retry','Try again','text-action'):''}</div>`
    const a=o.outline
    const area=a.area/(miles?1.609344**2:1)
    const id=a.id.replace(/-ALL$/,'')
    const extended=this.all.some(b=>b.id===id+'-ALL')
    const dim=(value:number)=>formatDistance(value,miles)
    const big=a.width>SIZE||a.height>SIZE
    return title+`<div class="panel-body earth-detail" style="--earth:${o.color}">
      <div class="earth-input"><label>${icon('Search',16)}
        <input id="earth-search" aria-label="Find a country or state" placeholder="Find a country or state" type="search" autocomplete="off" spellcheck="false" role="combobox" aria-expanded="false" aria-controls="earth-results"/>
        ${icon('ChevronDown',14)}</label>
        <div id="earth-results" class="glass" role="listbox" hidden></div></div>
      <div class="earth-presets">${favourites.map(k=>quick(this.all.find(b=>b.id===k)!,id===k)).join('')}</div>
      <div class="earth-name"><div><h3>${esc(a.name)}</h3>
        ${extended?`<button data-action="earth-show:${a.id===id?id+'-ALL':id}" title="Switch geographic coverage">${esc(a.region)} ${icon('RotateCcw',12)}</button>`:`<small>${esc(a.region)}</small>`}</div>
        ${button('units','RotateCcw','Switch units',miles?'km':'mi','subtle',13)}
      </div>
      <div class="earth-stats"><div><small>Width × height</small><b>${dim(a.width)} × ${dim(a.height)}</b></div><div><small>Outline area</small><b>${numeric(area,area<10?2:0)} ${miles?'mi':'km'}²</b></div></div>
      <p class="move-tip">${icon('Move',17)}<span>Drag the outline or tap the map to place it.${big?' The outline extends beyond the atlas.':''}</span></p>
      <div class="earth-actions">${button('earth-fit','Scan','Fit outline','Fit outline','subtle',15)}${button('earth-center','LocateFixed','Move to map centre','Centre here','subtle',15)}
        <div class="earth-colors">${colors.map((c,i)=>`<button aria-label="${colorNames[i]}" aria-pressed="${c===o.color}" style="--color:${c}" data-action="earth-color:${i}"></button>`).join('')}</div>
      </div>
      <div class="earth-sliders">
        <label for="earth-fill">Fill<input id="earth-fill" type="range" min="0" max="65" value="${o.opacity}"><output for="earth-fill">${o.opacity}%</output></label>
        <label for="earth-angle">Rotate<input id="earth-angle" type="range" min="-180" max="180" value="${o.angle}"><output for="earth-angle">${o.angle}°</output></label>
      </div>
      <div class="row-actions earth-pin">${button('earth-remove','Trash2','Remove outline','Remove','outlined',16)}${button('close','Check','Keep outline on map','Keep on map','primary',16)}</div>
      <details><summary>How scale works</summary><p class="note">The outline and map share one kilometre grid. Dragging and rotating preserve area. Dimensions are approximate spans with north up. Projection stretches distances toward the edges of very large countries. Keep the outline to compare it with book routes or explore your own path with Directions.</p>
        <p class="note"><a href="https://www.naturalearthdata.com/" target="_blank" rel="noopener">Natural Earth</a> · 1:50m · Lambert azimuthal equal-area</p>
        ${button('earth-reset','RotateCcw','Reset outline','Reset appearance','text-action',14)}
      </details>
    </div>`
  }
}
