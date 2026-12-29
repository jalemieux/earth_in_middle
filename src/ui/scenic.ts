import './scenic.css'
import { ScenePicker } from './scene-picker'
import type { TourActions } from './store'
import { type Score } from '../audio/player'
import { soundtrack } from '../audio/regions'
import { frame, sceneAt, sceneLocation, tourBookmarkId, type Shot } from '../view/scenery'
import { type Navigation, type View } from '../view/navigation'
import { type Layers } from '../view/options'
import { getPlace } from '../world/catalog'
import { clamp, smooth } from '../world/math'
import { icon, type Icon } from './icons'

const action=(name:string,label:string,symbol:Icon)=>
  `<button type="button" data-scenic="${name}" title="${label}" aria-label="${label}">${icon(symbol,20)}</button>`
const clock=(s:number)=>Math.floor(s/60)+':'+String(Math.floor(s%60)).padStart(2,'0')

/** A reversible visit to the real atlas, synchronised to the decoded audio
 * clock. Main map tools and route playback stay parked behind the dialog. */
export class Scenic {
  private root=document.createElement('dialog')
  private before?:{view:View;inset?:Navigation["inset"];fullscreen:boolean}
  private motion=matchMedia('(prefers-reduced-motion: reduce)')
  private shot?:Shot
  private arrived=0
  private shown=0
  private feedbackUntil=0
  private previousUI=''
  private scrubbing=false
  private nextRefresh=0
  private progress:HTMLInputElement
  private volume:HTMLInputElement
  private curtain:HTMLElement
  private picker:ScenePicker
  readonly layers:Layers
  get active(){return !!this.before}
  constructor(private nav:Navigation,layers:Layers,private player:Score,private actions:TourActions){
    this.layers={...layers}
    const d=this.root
    d.id='scenic'
    d.setAttribute('aria-label','Scenic tour')
    d.innerHTML=`
      <div class="fade"></div>
      <div class="vista">
        <div class="eyebrow"></div>
        <h2></h2>
      </div>
      <output class="bookmark-note" role="status" hidden></output>
      <div class="scenic-tools">
        ${action('save','Save view (B)','Bookmark')}
        ${action('expand','Full screen','Expand')}
        ${action('exit','Return to the map (Esc)','X')}
      </div>
      <section aria-label="Tour playback">
        <div class="scenic-track">
          <div class="chapter-link"><small></small><button data-scenic="scenes" aria-haspopup="dialog" title="Choose a scene (C)">${icon('ListMusic',15)}Scenes</button>
            <button data-scenic="explore" title="End the tour and explore here (E)">${icon('Compass',15)}Explore here</button>
          </div>
          <h3 aria-live="polite"></h3>
        </div>
        <div class="scenic-buttons">
          ${action('back','Previous track','SkipBack')}
          ${action('play','Pause tour','Pause')}
          ${action('next','Next track','SkipForward')}
        </div>
        <div class="scenic-volume">
          ${action('mute','Mute','Volume2')}
          <input type="range" min="0" max="100" aria-label="Tour volume">
        </div>
        <div class="scenic-progress">
          <span></span><input type="range" step=".1" min="0" aria-label="Position in track"><span></span>
        </div>
      </section>`
    document.querySelector('#atlas')!.append(d)
    this.picker=new ScenePicker(d,player,()=>this.reveal())
    this.curtain=this.el('.fade')
    this.volume=this.el('.scenic-volume input')
    this.progress=this.el('.scenic-progress input')
    this.volume.oninput=()=>player.setVolume(+this.volume.value/100)
    this.progress.oninput=()=>{
      this.scrubbing=true
      this.el('.scenic-progress span').textContent=clock(+this.progress.value)
    }
    this.progress.onchange=()=>{this.scrubbing=false;player.seek(+this.progress.value)}
    this.progress.onpointercancel=()=>{this.scrubbing=false}
    this.el('[data-scenic=expand]').hidden=!document.fullscreenEnabled
    d.onclick=e=>{
      const choice=(e.target as HTMLElement).closest('button')?.dataset.scenic
      switch(choice){
        case 'save':this.mark(true);break
        case 'scenes':this.picker.browse();break
        case 'explore':this.exit(true);return
        case 'exit':this.exit();return
        case 'expand':void this.expand();break
        case 'play':player.toggle();break
        case 'back':player.skip(-1);break
        case 'next':player.skip(1);break
        case 'mute':player.mute();break
      }
      this.reveal()
    }
    d.onpointerdown=d.onpointermove=()=>this.reveal()
    d.oncancel=e=>{e.preventDefault();this.exit()}
    window.addEventListener('keydown',e=>{
      if(!this.active||e.ctrlKey||e.metaKey||e.altKey)return
      this.reveal()
      e.stopImmediatePropagation()
      if(this.picker.open){
        if(e.code==='Escape'||e.code==='KeyC'){
          e.preventDefault()
          if(!e.repeat)this.picker.close()
        }else if((e.code==='KeyP'||e.code==='KeyM')&&!e.repeat){
          e.preventDefault()
          if(e.code==='KeyP')player.toggle()
          else player.mute()
        }
        return
      }
      if(e.target instanceof HTMLInputElement&&e.code.startsWith('Arrow'))return
      if(e.code==='Space'&&e.target instanceof HTMLButtonElement&&e.target.matches(':focus-visible'))return
      switch(e.code){
        case 'Space':case 'KeyP':if(!e.repeat)player.toggle();break
        case 'KeyM':if(!e.repeat)player.mute();break
        case 'ArrowLeft':if(!e.repeat)player.skip(-1);break
        case 'ArrowRight':if(!e.repeat)player.skip(1);break
        case 'KeyB':if(!e.repeat)this.mark(true);break
        case 'KeyC':if(!e.repeat)this.picker.browse();break
        case 'KeyF':if(!e.repeat)void this.expand();break
        case 'KeyE':if(!e.repeat&&this.actions.canExploreScene)this.exit(true);break
        case 'Escape':this.exit();break
        default:return
      }
      e.preventDefault()
    },true)
    window.addEventListener('hashchange',()=>this.exit(),true)
  }
  private el<T extends HTMLElement=HTMLElement>(selector:string){return this.root.querySelector<T>(selector)!}
  private mark(change=false){
    const shot=this.shot
    if(!shot)return
    const id=tourBookmarkId(shot)
    const place=getPlace(shot.site),view={...this.nav.state}
    const {saved,local}=this.actions.tourBookmark(id,change?{
      view,hours:shot.hours,location:{id,kind:'pin',rank:1,x:view.x,z:view.z,
        name:shot.title===place.name?shot.title:shot.title+' · '+place.name,
        description:'A saved view from the scenic tour at '+place.name+'.'}
    }:undefined)
    this.label('save',saved?'Remove saved view (B)':'Save view (B)','Bookmark')
    this.el('[data-scenic=save]').setAttribute('aria-pressed',String(saved))
    const message=this.el('.bookmark-note')
    message.hidden=!change
    if(change){
      message.textContent=saved?(local?'View saved · Explore → Saved':'Saved for this session only'):'View removed'
      this.feedbackUntil=performance.now()+2450
    }
  }
  private async expand(){
    try{
      if(document.fullscreenElement)await document.exitFullscreen()
      else await document.documentElement.requestFullscreen()
    }catch{/* Tour also works in a window. */}
  }
  private reveal(){
    this.shown=performance.now()
    this.root.classList.remove('quiet')
  }
  start(layers:Layers){
    if(this.active)return
    const n=this.nav
    this.before={view:{...n.pendingView},inset:n.inset,fullscreen:!!document.fullscreenElement}
    n.cancel()
    n.inset=undefined
    Object.assign(this.layers,layers,{style:0,contours:false,trees:true,structures:true,relief:true,rivers:true})
    this.scrubbing=false
    this.previousUI=''
    this.shot=undefined
    this.el('[data-scenic=explore]').hidden=!this.actions.canExploreScene
    this.root.showModal()
    this.el('[data-scenic=play]').focus()
    this.reveal()
    this.player.tour(()=>this.exit())
  }
  private exit(explore=false){
    if(!this.before||explore&&(!this.shot||!this.actions.canExploreScene))return
    const n=this.nav,old=this.before
    this.before=undefined
    this.picker.close()
    this.root.close()
    if(explore){
      this.actions.exploreScene({...n.state},this.layers.hours)
      this.player.returnFromTour(true)
      return
    }
    n.inset=old.inset
    n.state=old.view
    n.update(0)
    this.player.returnFromTour()
    if(!old.fullscreen&&document.fullscreenElement)void document.exitFullscreen().catch(()=>{})
    document.getElementById('music-toggle')?.focus({preventScroll:true})
  }
  private label(name:string,label:string,symbol:Icon){
    const button=this.el('[data-scenic='+name+']')
    button.title=label
    button.setAttribute('aria-label',label)
    button.innerHTML=icon(symbol,20)
  }
  private refresh(now:number,elapsed:number){
    if(now>this.feedbackUntil)this.el('.bookmark-note').hidden=true
    const p=this.player,off=p.muted||p.volume===0
    this.picker.refresh()
    this.root.classList.toggle('quiet',!this.picker.open&&p.playing&&!p.loading&&!this.scrubbing&&now-this.shown>3850)
    const full=!!document.fullscreenElement
    const key=[p.id,p.playing,p.loading,p.error,p.volume,off,full].join('/')
    if(key!==this.previousUI){
      this.previousUI=key
      const i=soundtrack.findIndex(t=>t.id===p.id)
      this.el('small').textContent=p.error?'Playback interrupted':(p.loading?'Loading · ':'')+'Track '+(i+1)+' of '+soundtrack.length
      this.el('h3').textContent=p.error||soundtrack[i].title
      this.label('play',p.playing?'Pause tour':'Resume tour',p.playing?'Pause':'Play')
      this.label('mute',off?'Unmute':'Mute',off?'VolumeX':'Volume2')
      this.label('expand',full?'Exit full screen':'Full screen',full?'Shrink':'Expand')
      this.volume.value=String(off?0:Math.round(p.volume*100))
      this.el('.scenic-progress span:last-child').textContent=clock(p.current.duration)
      this.progress.max=String(p.current.duration)
    }
    if(!this.scrubbing){
      this.progress.value=String(elapsed)
      this.progress.setAttribute('aria-valuetext',clock(elapsed))
      this.el('.scenic-progress span').textContent=clock(elapsed)
    }
  }
  advance(now:number){
    if(!this.before)return
    const p=this.player,n=this.nav
    const elapsed=p.elapsed
    const {shot,at,seconds}=sceneAt(p.id,elapsed,p.scenicDuration)
    if(this.shot!==shot){
      this.shot=shot
      this.arrived=now
      this.el('.eyebrow').textContent=sceneLocation(shot)
      this.el('h2').textContent=shot.title
      this.layers.hours=shot.hours
      this.root.dataset.site=shot.site
      this.mark()
      void n.world.focus(shot.centre,2,5).then(()=>n.world.trim()).catch(()=>{})
    }
    const motion=this.layers.motion&&!this.motion.matches
    Object.assign(n.state,frame(shot,at/seconds,n.width/n.height,motion))
    const age=now-this.arrived
    // A cut only happens at a scene boundary. Scrubbing, pausing or
    // slow decoding must never maroon the viewer on a black frame.
    const fadeIn=smooth(75,810,age)
    const fadeOut=p.playing&&!p.loading?smooth(0,.64,seconds-at):1
    this.curtain.style.opacity=String(motion?clamp(1-Math.min(fadeIn,fadeOut),0,.992):0)
    this.root.classList.toggle('intro',age<5400)
    if(now>this.nextRefresh||age===0){
      this.nextRefresh=now+115
      this.refresh(now,elapsed)
    }
  }
}
