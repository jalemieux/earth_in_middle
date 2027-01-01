import { articleReading, chapterReading, familyReading } from './spoken'
import './reader.css'
import { icon,escapeHTML as esc } from '../ui/icons'
import { prepareReading, readAloud, stopReading } from '../guide/read'
import { phrases, recordingFor, recordingTime } from '../audio/narrator'
import { findRecording, labelRecording } from '../guide/recordings'
import { articles, books, byShelf, count, entries, initial, library, lookup, searchCaption, shelves, type Shelf } from './library'
import { chaptersMatching, sources } from './books'
import { kin } from './kinship'
import { familyIndex, familyTree, kinPath } from './families'
import { articlePage, card, citationButton, picture, chapterPage, symbol, timeRow, type ViewLinks } from './presentation'
import { fresh, periodOf, periods, readingAt, readingLink, withoutReader, type Visit } from './navigation'

const key='middle-earth/lore/saved/v1'
const loads=()=>{
  try{
    const options:unknown=JSON.parse(localStorage.getItem(key)??'[]')
    if(Array.isArray(options))return new Set<string>(options.filter(id=>articles.has(id)))
  }catch{/* Keep a session-only reading list. */}
  return new Set<string>()
}
const idFromHash=()=>new URLSearchParams(location.hash.slice(1)).get('lore')
const shortcuts=['library','books','saved','timeline']
const illustrations=['rivendell','gandalf','bag-end','galadriel','minas-tirith','frodo','moria','smaug']
const button=(name:string,attr:string,sym:Parameters<typeof icon>[0])=>`<button ${attr} title="${name}" aria-label="${name}">${icon(sym,19)}</button>`

// The Races links open the Peoples shelf, which also holds companies and orders.
const shelfName=(shelf:string)=>shelf==='Peoples'?'Races':shelf

/** A single reader for the full atlas, illustrated guide and its offline export.
 * The overlay owns one browser entry. Linked readings have an internal stack
 * so closing the reader always takes the visitor back to the original view. */
export class LoreReader {
  private root=document.createElement('dialog')
  private area:HTMLElement
  private input:HTMLInputElement
  private active=fresh('library')
  private stack:Visit[]=[]
  private saved=loads()
  private timer=0
  private searchTimer=0
  private title=''
  private opener?:HTMLElement
  private parentHash=''
  private parentScroll=0
  private baseTitle=''
  private ownState=false
  private handlingBack=false
  get open(){return this.root.open}
  constructor(private links:ViewLinks,private beforeOpen?:()=>void){
    const root=this.root
    root.id='lore-reader'
    root.setAttribute('aria-label','Middle-earth lore library')
    root.innerHTML=`<div class="lr-bar">
      ${button('Previous reading','data-lr="back"','ChevronLeft')}
      <button data-lore="library" class="lr-brand" title="Lore library" aria-label="Lore library">${icon('BookOpen',20)}<span>Lore library</span></button>
      <label>${icon('Search',17)}<input type="search" placeholder="Search the lore" autocomplete="off" aria-label="Search the lore"/></label>
      ${button('Saved readings','data-lore="saved"','Bookmark')}
      ${button('Close lore','data-lr="close"','X')}
    </div><div class="lr-scroll" tabindex="-1"></div>
    <output hidden aria-live="polite"></output>`
    document.body.appendChild(root)
    this.input=root.querySelector('input')!
    this.area=root.querySelector('.lr-scroll')!
    this.input.oninput=()=>{
      const value=this.input.value
      if(!['library','timeline','books','families'].includes(this.active.id)){
        this.push()
        this.active=fresh('library')
      }
      this.active.query=value
      this.active.letter=undefined
      this.active.offset=0
      this.active.focus=undefined
      this.active.expanded=undefined
      this.active.limit=36
      // Avoid flooding Safari's history API while someone is typing.
      clearTimeout(this.searchTimer)
      this.searchTimer=window.setTimeout(()=>this.writeUrl(false),180)
      this.render(false)
    }
    this.input.onkeydown=e=>{
      const first=()=>this.area.querySelector<HTMLButtonElement>('.lr-match[data-lore-shelf],.lr-grid .lr-card,.lr-grid .lr-leaf,.lr-event,.lr-book[open] .lr-source')??this.area.querySelector<HTMLButtonElement>('.lr-match')
      if(e.key==='Enter')first()?.click()
      if(e.key==='ArrowDown'){e.preventDefault();first()?.focus()}
    }
    root.oncancel=e=>{e.preventDefault();this.close()}
    const highlight=(e:Event)=>{
      const id=(e.target as Element)?.closest<HTMLElement>('[data-lr-step]')?.dataset.lrStep
      const p=id&&articles.get(id)?.place
      const pin=this.area.querySelector('[data-lr-pin]')
      const preview=this.area.querySelector<HTMLElement>('.lr-preview')
      if(!pin||!preview)return
      pin.setAttribute('transform',p?`translate(${p.x},${p.z})`:pin.getAttribute('data-lr-pin')!)
      preview.hidden=!p
      if(p)preview.textContent=p.name
    }
    this.area.addEventListener('focusin',highlight)
    this.area.addEventListener('pointerover',highlight)
    this.area.addEventListener('change',e=>{
      const dest=e.target
      if(dest instanceof HTMLSelectElement&&dest.hasAttribute('data-lr-letter')){
        this.active.letter=dest.value||undefined
        this.active.limit=36
        this.active.offset=this.area.scrollTop
        this.writeUrl(false)
        this.render(false)
        this.el('[data-lr-letter]').focus({preventScroll:true})
        this.el('.lr-tally').scrollIntoView({block:'nearest'})
        return
      }
      if(dest instanceof HTMLSelectElement&&dest.hasAttribute('data-lr-destination')){
        stopReading()
        this.active.relative=dest.value
        this.writeUrl(false)
        const result=this.el('.lr-kin-result')
        result.innerHTML=kinPath(this.active.id.slice(7),dest.value)
        this.prepareAudio()
        if(dest.value)dest.scrollIntoView({block:'start'})
      }
    })
    root.onclick=e=>{
      if(e.target===root){
        const b=root.getBoundingClientRect()
        if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)this.close()
        return
      }
      const target=e.target as Element
      const travel=target.closest<HTMLAnchorElement>('[data-lr-travel]')
      if(travel){
        if(e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return
        const illustrated=travel.hash.startsWith('#atlas&')
        if(!illustrated&&travel.pathname===location.pathname)this.dismissForNavigation()
        else{
          // Back may rebuild the guide instead of restoring the live dialog.
          this.remember()
          const {id,offset,expanded,stopsScroll}=this.active
          // Several controls can open the same destination. Remember the actual opener.
          const travelIndex=illustrated?Array.from(this.area.querySelectorAll('[data-lr-travel]')).indexOf(travel):undefined
          const lorePosition={id,travelIndex,limit:this.active.limit,offset,expanded,stopsScroll,stack:illustrated?this.stack:undefined}
          history.replaceState({...history.state,lorePosition},'')
          if(illustrated)this.finish()
          // Only this tab's visit gets a return address. Keep shared links unchanged.
          if(id==='bag-end'&&travel.hash==='#place=bag-end&mode=inside'&&window.navigation?.currentEntry){
            window.navigation.updateCurrentEntry({state:{visitingBagEnd:true}})
          }
        }
        return
      }
      const el=target.closest<HTMLButtonElement>('button')
      if(el?.dataset.lr)this.action(el)
    }
    document.addEventListener('click',e=>{
      const target=(e.target as Element)?.closest<HTMLElement>('[data-lore],[data-read-lore]')
      const id=target?.dataset.lore||target?.dataset.readLore
      if(!target||!id||e.defaultPrevented)return
      if(target instanceof HTMLAnchorElement&&(e.metaKey||e.ctrlKey||e.shiftKey||e.altKey))return
      e.preventDefault()
      // A header menu closes on choice, so focus returns to its summary.
      if(!this.open)this.opener=target.closest('.menu')?.querySelector('summary')??target
      else if(this.area.contains(target))target.focus({preventScroll:true})
      this.show(id,target.dataset.loreQuery,target.dataset.loreShelf)
      if(target.hasAttribute('data-read-lore')){
        const button=this.area.querySelector<HTMLButtonElement>('[data-lr=listen]')
        if(button)this.action(button)
      }
    },true)
    window.addEventListener('keydown',e=>{
      if(!this.open)return
      if(e.key==='Escape'){
        e.stopImmediatePropagation()
        e.preventDefault()
        if(this.input===document.activeElement&&this.input.value){
          this.input.value=''
          this.input.dispatchEvent(new Event('input'))
        }else this.close()
      }else if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='k'||e.key==='/'&&e.target!==this.input){
        e.stopImmediatePropagation()
        e.preventDefault()
        this.input.focus();this.input.select()
      }else if(e.key==='ArrowLeft'&&e.altKey){
        e.preventDefault();this.action(this.el('[data-lr=back]'))
      }
    },true)
    // A native Back from this dialog must not re-open a route, cancel a
    // refinement preview, or reset the guide's previous scroll position.
    window.addEventListener('popstate',e=>{
      if(this.open&&this.parentHash===location.hash){
        this.handlingBack=true
        this.finish()
        // A fragment traversal can scroll the guide after popstate.
        requestAnimationFrame(()=>window.scrollTo(0,this.parentScroll))
        e.stopImmediatePropagation()
      }else if(idFromHash()&&history.state?.loreOpen){
        e.stopImmediatePropagation()
        this.handlingBack=true
        this.restore()
      }
    },true)
    window.addEventListener('hashchange',e=>{
      if(this.handlingBack){e.stopImmediatePropagation();this.handlingBack=false;return}
      if(this.open&&!idFromHash())this.finish()
      if(idFromHash())this.restore()
    },true)
    window.addEventListener('pagehide',stopReading)
    // Returning to the guide ends the visit, even after a back/forward cache restore.
    window.addEventListener('pageshow',()=>{
      if(window.navigation?.currentEntry?.getState()?.visitingBagEnd)window.navigation.updateCurrentEntry({state:null})
    })
    window.addEventListener('storage',e=>{
      if(e.key!==key&&e.key!==null)return
      this.saved=loads()
      if(this.open&&this.active.id==='saved'){
        this.remember()
        this.render(false)
      }else if(this.open){
        this.updateMark()
      }
    })
    queueMicrotask(()=>{if(idFromHash())this.restore()})
  }
  private el<T extends HTMLElement=HTMLElement>(query:string){return this.root.querySelector<T>(query)!}
  private notice(text:string){
    const output=this.el('output')
    clearTimeout(this.timer)
    output.textContent=text
    output.hidden=false
    this.timer=window.setTimeout(()=>output.hidden=true,2850)
  }
  private remember(){
    const image=this.area.querySelector<HTMLImageElement>('.lr-plate img.lr-hero')
    if(image?.naturalHeight)this.active.illustrationRatio=image.naturalWidth/image.naturalHeight
    this.active.offset=this.area.scrollTop
    const focus=document.activeElement as HTMLElement|null
    this.active.focus=focus?.dataset.lore??focus?.dataset.readLore
    if(focus&&this.active.focus)this.active.focusIndex=this.focusMatches(this.active.focus).indexOf(focus)
    this.active.expanded=[...this.area.querySelectorAll('details')].flatMap((d,i)=>d.open?[i]:[])
    this.active.stopsScroll=this.area.querySelector('.lr-itinerary ol')?.scrollTop
  }
  private focusMatches(id:string){
    const value=CSS.escape(id)
    return Array.from(this.area.querySelectorAll<HTMLElement>(`[data-lore="${value}"],[data-read-lore="${value}"]`))
  }
  private push(){
    this.remember()
    this.stack.push(this.active)
    if(this.stack.length>100)this.stack.shift()
  }
  private writeUrl(add:boolean){
    clearTimeout(this.searchTimer)
    const u=new URL(location.href)
    u.hash=readingLink(this.active,this.parentHash)
    const state={...history.state,loreOpen:this.ownState}
    delete state.lorePosition
    if(add)history.pushState(state,'',u)
    else history.replaceState(state,'',u)
  }
  private restore(){
    clearTimeout(this.searchTimer)
    if(!this.open)this.start(!!history.state?.loreOpen)
    this.active=readingAt(location.hash)
    const position=history.state?.lorePosition
    this.stack=[]
    if(position?.id===this.active.id){
      const {stack,travelIndex,...passage}=position
      Object.assign(this.active,passage)
      this.stack=stack??[]
    }
    this.render()
    if(position?.id===this.active.id&&position.travelIndex!=null){
      this.area.querySelectorAll<HTMLElement>('[data-lr-travel]')[position.travelIndex]?.focus({preventScroll:true})
    }
    if(this.active.relative)requestAnimationFrame(()=>this.area.querySelector('.lr-connection')?.scrollIntoView({block:'start'}))
  }
  private start(internal:boolean){
    this.beforeOpen?.()
    // Keep the in-memory list between visits when the browser blocks
    // storage. Changes made in another tab arrive via the storage event.
    this.baseTitle=document.title
    this.ownState=internal
    this.parentHash=withoutReader(location.hash)
    this.parentScroll=scrollY
    this.root.showModal()
    this.input.value=''
    document.documentElement.classList.add('reading-lore')
  }
  show(id='library',q='',filter='All'){
    const from=articles.get(this.active.id)?.when
    const add=!this.open
    if(add)this.start(true)
    else if(this.active.id!==id||this.active.filter!==filter||this.active.query!==q)this.push()
    this.active=fresh(id)
    if(id==='timeline'&&from)this.active.period=periodOf(from,'war')?'war':from[0]
    if(q)this.active.query=q
    if(shelves.includes(filter as Shelf))this.active.filter=filter as Shelf
    this.writeUrl(add)
    this.render()
  }
  private close(){
    if(this.ownState&&history.state?.loreOpen){history.back();return}
    this.dismissForNavigation()
  }
  private dismissForNavigation(){
    const u=new URL(location.href);u.hash=this.parentHash
    const state={...history.state}
    delete state.loreOpen
    delete state.lorePosition
    history.replaceState(state,'',u)
    this.finish()
  }
  private finish(){
    clearTimeout(this.searchTimer)
    stopReading()
    this.stack=[]
    this.root.close()
    this.area.replaceChildren()
    this.el('output').hidden=true
    document.documentElement.classList.remove('reading-lore')
    document.title=this.baseTitle
    this.opener?.focus({preventScroll:true})
    this.opener=undefined
  }
  private updateMark(){
    const mark=this.root.querySelector<HTMLButtonElement>('[data-lr="mark"]')
    if(!mark)return
    const active=this.saved.has(this.active.id)
    mark.setAttribute('aria-pressed',String(active))
    mark.innerHTML=icon('Bookmark',16)+(active?'Saved':'Save')
  }
  private action(el:HTMLElement){
    const action=el.dataset.lr!,a=articles.get(this.active.id)
    if(action==='close')return this.close()
    if(action==='back'){
      const target=this.stack.pop()
      if(!target&&this.opener?.closest('.profile, .trait-books'))return this.close()
      if(!target)this.active=fresh('library')
      else this.active=target
      this.writeUrl(false)
      this.render()
      return
    }
    if(action==='more'){
      this.remember()
      const next=this.active.limit
      this.active.limit+=48
      this.render(false)
      this.area.querySelectorAll<HTMLElement>('.lr-grid .lr-card,.lr-event')[next]?.focus({preventScroll:true})
      return
    }
    if(action==='period'){
      this.active.period=el.dataset.period
      this.active.offset=0
      this.active.limit=36
      this.writeUrl(false)
      this.render(false)
      this.el('.lr-ages [aria-pressed=true]').focus({preventScroll:true})
      return
    }
    if(action==='filter'){
      this.active.filter=el.dataset.filter as Visit['filter']
      this.active.period=undefined
      this.active.letter=undefined
      this.active.offset=0
      this.active.limit=36
      this.writeUrl(false)
      this.render(false)
      const on=this.el('.lr-tabs [aria-pressed=true]')
      on.focus({preventScroll:true})
      on.scrollIntoView({inline:'nearest',block:'nearest'})
      return
    }
    if(action==='copy'){
      const u=new URL(location.href)
      u.hash=readingLink(this.active);u.search=''
      void this.copy(u.href,el)
      return
    }
    if(action==='listen')return readAloud(el as HTMLButtonElement,t=>this.notice(t))
    if(!a)return
    if(action==='mark'){
      if(this.saved.has(a.id))this.saved.delete(a.id)
      else this.saved.add(a.id)
      const active=this.saved.has(a.id)
      this.updateMark()
      try{
        localStorage.setItem(key,JSON.stringify([...this.saved]))
        this.notice(active?'Added to saved readings':'Removed from saved readings')
      }catch{this.notice('Reading list kept in this tab only')}
    }
  }
  private async copy(href:string,button:HTMLElement){
    try{
      await navigator.clipboard.writeText(href)
      this.notice('Link copied')
    }catch{
      const input=document.createElement('input')
      input.readOnly=true;input.value=href;input.className='lr-copy-link'
      input.setAttribute('aria-label','Link to this reading')
      if(!button.isConnected)return
      ;(button.closest('.lr-tools,.lr-directories,.lr-chapter-links')??button).after(input)
      input.select()
      try{if(document.execCommand('copy')){input.remove();this.notice('Link copied');return}}catch{/* Manual copy. */}
      input.onblur=()=>input.remove()
      this.notice('Select and copy this address')
    }
  }
  preparePlace(panel: HTMLElement) {
    const play=panel.querySelector<HTMLButtonElement>('[data-read-lore]')
    const article=articles.get(play?.dataset.readLore??'')
    if(!play||!article)return
    void Promise.resolve(findRecording(article.id,phrases(articleReading(article)))).then(track=>{
      if(!track){
        play.innerHTML=icon('BookOpen',18)+' Text only'
        play.title='No recording for this page'
        play.setAttribute('aria-label',play.title)
        play.setAttribute('aria-disabled','true')
        play.removeAttribute('data-read-lore')
      }
    })
  }
  private prepareAudio(){
    const button=this.area.querySelector<HTMLButtonElement>('[data-lr=listen]')
    if(button){
      const {id,relative}=this.active
      const a=articles.get(id)
      const lines=a?articleReading(a,this.area)
        :id.startsWith('family-')?familyReading(id.slice(7),relative,this.area)
        :chapterReading(id.slice(8),this.area)
      prepareReading(button,lines,relative?id+'.'+relative:id)
      return
    }
    // Resolve the same captions as the article. Text-only results remain
    // fully browsable, and their status is visible before opening them.
    const cards=this.area.querySelectorAll<HTMLElement>('.lr-grid .lr-card,.lr-directory .lr-event,.lr-book .lr-source')
    for(const card of cards){
      const id=card.dataset.lore!
      const a=articles.get(id)
      const lines=a?articleReading(a):chapterReading(id.slice(8))
      const caption=card.querySelector('span')
      if(caption)labelRecording(caption,id,lines)
    }
  }
  private render(focus=true){
    stopReading()
    this.el('output').hidden=true
    const {id,query,offset}=this.active
    if(this.input.value!==query)this.input.value=query
    this.input.placeholder=id==='timeline'?'Search events':id==='books'?'Find a chapter':id==='families'?'Find a relative':'Search the lore'
    const a=articles.get(id)
    const back=this.el<HTMLButtonElement>('[data-lr=back]')
    back.disabled=!this.stack.length&&id==='library'&&this.active.filter==='All'&&!query&&!this.active.letter
    this.el('[data-lore=saved]').setAttribute('aria-pressed',String(id==='saved'))
    let html=''
    if(a){this.title=a.name;html=articlePage(a,this.saved.has(id),this.links)}
    else if(id==='families'){this.title='Family trees';html=familyIndex(query)}
    else if(id.startsWith('family-')&&kin(id.slice(7)).length){
      const current=articles.get(id.slice(7))!
      this.title=current.name+' · Family tree'
      html=familyTree(current,this.active.relative)
    }
    else if(id.startsWith('chapter-'))html=this.chapter(id.slice(8))
    else if(id==='books')html=this.books()
    else if(shortcuts.includes(id))html=this.catalogue()
    else html=this.missing()
    document.title=this.title+' · Middle-earth'
    this.area.innerHTML=html
    // Without the painting's height the browser can clamp the saved scroll offset.
    if(this.active.illustrationRatio){
      const image=this.area.querySelector<HTMLImageElement>('.lr-plate img.lr-hero')
      if(image)image.style.aspectRatio='auto '+this.active.illustrationRatio
    }
    this.prepareAudio()
    const opened=this.active.expanded
    if(opened)this.area.querySelectorAll('details').forEach((d,i)=>d.open=opened.includes(i))
    else if(matchMedia('(min-width:711px)').matches){
      this.area.querySelectorAll('.lr-itinerary,.lr-record').forEach(e=>e.setAttribute('open',''))
    }
    const itinerary=this.area.querySelector('.lr-itinerary ol')
    if(itinerary)itinerary.scrollTop=this.active.stopsScroll??0
    if(focus){
      const last=this.active.focus
      const target=last?this.focusMatches(last)[this.active.focusIndex??0]:null
      ;(target??this.area.querySelector<HTMLElement>('h2')??this.area).focus({preventScroll:true})
    }
    this.area.scrollTop=offset
    const on=this.area.querySelector<HTMLElement>('.lr-tabs [aria-pressed=true]')
    if(on)on.parentElement!.scrollLeft=Math.max(0,on.offsetLeft-on.parentElement!.clientWidth/2)
  }
  private missing(){
    this.title='Reading not found'
    return `<div class="lr-directory"><h2 tabindex="-1">Reading not found</h2>
      <button class="lr-chip" data-lore="library">Browse the library</button></div>`
  }
  private chapter(key:string){
    const source=sources.get(key)
    if(!source)return this.missing()
    this.title=source.title
    return chapterPage(source,articles.get(this.stack.at(-1)?.id??''))
  }
  private books(){
    this.title='Reading by book'
    const query=this.active.query
    const found=query?chaptersMatching(query):[...sources.values()]
    const previous=this.stack.at(-1)?.id
    const open=previous?.startsWith('chapter-')?sources.get(previous.slice(8))?.book:undefined
    return `<div class="lr-directory"><div class="lr-overline">Book and chapter index · ${count(found.length,'source')}</div><h2 tabindex="-1">Reading by book</h2>
      <p>Find a chapter by title, book or number. Chapter numbers for The Lord of the Rings follow its six internal books.</p>
      ${!found.length?`<p>No chapter or book matches “${esc(query)}”.</p><button class="lr-chip" data-lore="books">All sources</button>`:''}
      ${books.map(name=>{
        const refs=found.filter(s=>s.book===name)
        return refs.length?`<details class="lr-book" ${query||name===(open??books[0])?'open':''}><summary>${esc(name)} <small>${refs.length}</small></summary>
          ${refs.map(s=>citationButton(s.key)).join('')}</details>`:''
      }).join('')}
      <p>These are original summaries of J. R. R. Tolkien’s writings. Christopher Tolkien edited The Silmarillion and Unfinished Tales. Some accounts differ, particularly in notes and drafts. Dates use the calendars in the books.</p></div>`
  }
  private catalogue(){
    const {filter,query,limit,id,period='',letter}=this.active
    const saved=id==='saved',time=id==='timeline'||filter==='Events'
    const dated=byShelf('Events')
    const pool=saved?entries([...this.saved].reverse()):time?dated.filter(e=>periodOf(e.when!,period)):filter==='All'?library:byShelf(filter as Shelf)
    const result=letter?pool.filter(a=>initial(a)===letter):lookup(query,pool)
    const letters=!query&&!time&&!saved&&(pool.length>36||letter)?[...new Set(pool.map(initial))]:[]
    const browse=letters.length?`<label class="lr-letters"><select data-lr-letter aria-label="Browse by first letter">
      <option value="">A–Z</option>${letters.map(c=>`<option ${c===letter?'selected':''} value="${c}">${c}</option>`).join('')}</select>${icon('ChevronDown',15)}</label>`:''
    if(time&&query)result.sort((a,b)=>a.when!.localeCompare(b.when!))
    const ages=[['','All periods'],...periods.filter(([code])=>dated.some(e=>periodOf(e.when!,code)))]
    this.title=saved?'Saved readings':time?'Timeline':filter==='All'?'Lore library':shelfName(filter)
    const list=result.slice(0,limit)
    const chapters=id==='library'&&filter==='All'&&query.trim().length>=3?chaptersMatching(query):[]
    const features=!query&&!saved&&!time&&!letter&&filter==='All'
    const intro=features?illustrations.filter(id=>articles.has(id)&&picture(id)&&recordingFor(id,phrases(articleReading(articles.get(id)!)))).slice(0,4):[]
    const tabs=['All',...shelves.filter(s=>byShelf(s).length)]
    return `<div class="lr-directory">
      <div class="lr-overline">Middle-earth · ${library.length.toLocaleString('en')} entries</div>
      <div class="lr-directory-title"><h2 tabindex="-1">${this.title}</h2>
        <div class="lr-directories">
          <button class="lr-chip" data-lore="families">${icon('Network',16)}Family trees</button>
          ${dated.length&&!time?`<button class="lr-chip" data-lore="timeline">${icon('Clock',16)}Timeline</button>`:''}
          <button class="lr-chip" data-lore="books">${icon('BookOpen',16)}By book</button>
        </div>
      </div>
      ${features?`<div class="lr-directories lr-races" role="group" aria-label="Races">
        <strong>Races</strong>
        <button class="lr-chip" data-lore="trolls">Trolls</button>
        <button class="lr-chip" data-lore="orcs">Orcs · Goblins</button>
        <button class="lr-chip" data-lore="library" data-lore-shelf="Peoples">All Races ${icon('ChevronRight',15)}</button>
      </div>`:''}
      ${intro.length?`<div class="lr-voice-title">${icon('Volume2',16)} Listen with the Archivist</div>
      <div class="lr-covers">${intro.map(id=>{
        const e=articles.get(id)!
        const duration=recordingTime(id)!
        const play=`Listen to ${esc(e.name)} · Recorded reading, ${duration}`
        return `<div><button data-lore="${id}"><img alt="" src="${picture(id)}"><span>${esc(e.name)}</span></button>
          <button data-read-lore="${id}" class="lr-cover-play" title="${play}" aria-label="${play}">${icon('Play',13)}${duration}</button></div>`
      }).join('')}</div>`:''}
      ${saved||id==='timeline'?'':`<div class="lr-tabs" role="group" aria-label="Type of entry">${tabs.map(s=>`<button data-lr="filter" data-filter="${s}" aria-pressed="${filter===s}">${s==='All'?'':icon(symbol[s as Shelf],15)}${shelfName(s)}</button>`).join('')}</div>`}
      ${time?`<div class="lr-ages" role="group" aria-label="Period">${ages.map(([code,name])=>`<button class="lr-chip" data-lr="period" data-period="${code}" aria-pressed="${period===code}">${name}</button>`).join('')}</div>
        ${!period||['0','1'].includes(period)?'<p class="lr-dating">Early events are in narrative order. The first sunrise separates the two earliest sections of the timeline.</p>':''}`:''}
      <div class="lr-tally">${browse}<span role="status">${saved&&!result.length?'Select Save on a reading to keep it here.':count(result.length,time?'event':'result')+(query?' matching “'+esc(query)+'”':'')}</span>
        ${!saved&&!features?' <button data-lr="copy">'+icon('Share2',15)+' Copy link</button>':''}</div>
      ${id==='library'&&filter==='All'&&/^races?$/i.test(query.trim())?`<button class="lr-chip lr-match" data-lore="library" data-lore-shelf="Peoples">Explore Races · Trolls, Orcs and more ${icon('ChevronRight',16)}</button>`:''}
      ${chapters.length?`<button class="lr-chip lr-match" data-lore="${chapters.length===1?'chapter-'+chapters[0].key:'books'}" data-lore-query="${chapters.length===1?'':esc(query)}">${icon('BookOpen',16)}${chapters.length===1?esc(chapters[0].title):chapters.length+' matches in the books'}${icon('ChevronRight',16)}</button>`:''}
      ${time?list.map((e,i)=>`${i&&e.when![0]===list[i-1].when![0]?'':'<h3>'+periods.find(([p])=>p===e.when![0])?.[1]+'</h3>'}${timeRow(e,this.links)}`).join(''):'<div class="lr-grid">'+list.map(e=>card(e,query?searchCaption(e,query):undefined)).join('')+'</div>'}
      ${result.length>list.length?`<button data-lr="more" class="lr-chip lr-more">Show more · ${(result.length-list.length).toLocaleString('en')} left</button>`:''}
      ${!list.length?`<button class="lr-chip" data-lore="library">Show all readings</button>`:''}
    </div>`
  }
}
