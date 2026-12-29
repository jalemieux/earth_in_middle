import './music.css'
import { onReadingChange } from '../guide/read'
import type { TourActions } from './store'
import { Scenic } from './scenic'
import type { Plan } from '../world/settlement'
import { Footsteps } from '../audio/footsteps'
import { Ambience } from '../audio/ambience'
import { effects, soundField } from '../audio/landscape'
import type { Layers } from '../view/options'
import { Score, type Recording } from '../audio/player'
import { artwork, scoreZone, soundtrack, type Cue } from '../audio/regions'
import type { Annotations } from '../view/annotations'
import { distance } from '../world/math'
import { routePoint } from '../world/routing/types'
import { isEditing, type Navigation } from '../view/navigation'
import { icon } from './icons'

const clock=(seconds:number)=>Math.floor(seconds/60)+':'+String(Math.floor(seconds%60)).padStart(2,'0')
const equalizer='<i class="equalizer" aria-hidden="true"><i></i><i></i><i></i><i></i></i>'

/** The player floats independently so it never clears a planned route or
 * discards an unsaved region. Decoding begins only on a deliberate play action. */
export class Music {
  private tour?:Scenic
  get touring(){return this.tour?.active??false}
  get settings(){return this.tour?.active?this.tour.layers:this.layers}
  advance(now:number){this.tour?.advance(now)}
  private player?:Score
  private ambience=new Ambience()
  private feet=new Footsteps()
  private button=document.createElement('button')
  private panel=document.createElement('section')
  private nextUpdate=0
  private seeking=false
  constructor(private nav:Navigation,private notes:Annotations,private layers:Layers,actions:TourActions,private plan:()=>Plan|undefined){
    onReadingChange(active=>this.player?.setReading(active))
    void fetch('/api/soundtrack').then(r=>r.json()).then((tracks:Recording[])=>{
      if(!Array.isArray(tracks)||!soundtrack.every(t=>tracks.some(r=>r.id===t.id)))return
      this.player=new Score(tracks,()=>{
        // During playback the traveller is offset to allow room for the panel.
        // Follow their actual position while the camera follows the journey.
        const t=notes.trail
        const point=t?.result&&t.progress!==undefined?routePoint(t.result,t.progress):
          notes.progress.length===1?notes.progress[0].position:undefined
        const camera=nav.state
        if(camera.mode==='map'&&nav.span>690){
          const start=t?.result?.stops[0]??point
          if(start)return scoreZone(start,0)
        }
        return scoreZone(point&&camera.mode==='map'&&distance(camera,point)<nav.span*.52?point:camera,nav.span)
      },()=>this.render())
      this.tour=new Scenic(nav,layers,this.player,actions)
      const b=this.button,s=this.panel
      b.id='music-toggle'
      b.className='glass'
      b.setAttribute('aria-controls','music-panel')
      b.setAttribute('aria-expanded','false')
      s.id='music-panel'
      s.hidden=true
      s.className='glass'
      s.setAttribute('aria-label','Soundtrack player')
      s.innerHTML=`
        <div class="music-head"><div class="eyebrow">Soundtrack</div>
          <button data-music="close" aria-label="Close music player">${icon('X',17)}</button>
        </div>
        <div class="music-current" aria-live="polite"><img alt=""/><div><small></small><h3></h3></div></div>
        <div class="music-time"><span id="music-now"></span><input type="range" id="music-progress" aria-label="Track position" step=".1" min="0"/><span id="music-length"></span></div>
        <div class="music-controls">
          <button data-music="back" title="Previous track" aria-label="Previous track">${icon('SkipBack',18)}</button>
          <button data-music="play" class="primary"></button>
          <button data-music="next" title="Next track" aria-label="Next track">${icon('SkipForward',18)}</button>
          <i class="divider"></i>
          <button data-music="mute"></button>
          <input type="range" min="0" max="100" id="music-volume" aria-label="Overall volume"/>
        </div>
        <p role="alert" hidden></p>
        <button data-music="tour" aria-label="Play scenic tour">
          ${icon('MountainSnow',19)}<span>Scenic tour</span><small>7 tracks · 20 min</small>${icon('Play',14)}
        </button>
        <button data-music="follow" class="switch" role="switch" aria-label="Follow map">
          ${icon('MapPin',16)}<span>Follow map<small>Change music as you travel</small></span><i></i>
        </button>
        <button data-music="surroundings" class="switch" role="switch" aria-label="Ambient sounds">
          ${icon('Wind',16)}<span>Ambient sounds<small id="sound-position">Hear the world around you</small></span><i></i>
        </button>
        <button data-music="footsteps" class="switch" role="switch" aria-label="Footsteps" hidden>
          <span>Footsteps while walking</span><i></i>
        </button>
        <label class="ambient-volume" hidden><span>Ambient level</span><input id="ambient-volume" type="range" min="0" max="100"/></label>
        <div class="music-list">${soundtrack.map((t,i)=>`<button data-track="${t.id}" aria-label="Play ${t.title}">
          <i>${i+1}</i><span>${t.title}</span><small>${clock(tracks.find(r=>r.id===t.id)!.duration)}</small></button>`).join('')}</div>`
      document.querySelector('.top-actions')!.insertBefore(b,document.querySelector('[data-action=saved]'))
      document.querySelector('#interface')!.append(s)
      this.bind()
      this.render()
      if(new URLSearchParams(location.search).has('music'))this.open(true)
    }).catch(()=>{/* The atlas remains available without the private recordings. */})
  }
  private get<T extends HTMLElement=HTMLElement>(query:string){return this.panel.querySelector<T>(query)!}
  private open(open:boolean){
    this.panel.hidden=!open
    this.button.setAttribute('aria-expanded',String(open))
    if(open)this.render()
  }
  private bind(){
    const p=this.player!,b=this.button,s=this.panel
    b.onclick=()=>{
      if(s.hidden&&!p.playing)p.toggle()
      this.open(!!s.hidden)
    }
    s.onclick=e=>{
      const el=(e.target as HTMLElement).closest('button')
      if(!el)return
      if(el.dataset.track){p.select(el.dataset.track as Cue);return}
      switch(el.dataset.music){
        case 'tour':this.open(false);this.tour!.start(this.layers);break
        case 'close':this.open(false);b.focus();break
        case 'play':p.toggle();break
        case 'next':p.skip(1);break
        case 'back':p.skip(-1);break
        case 'mute':p.mute();break
        case 'follow':p.toggleFollow();break
        case 'footsteps':
          this.ambience.set(true,this.ambience.level,!this.ambience.footsteps)
          this.render()
          break
        case 'surroundings':
          this.ambience.set(!this.ambience.enabled)
          this.render()
          break
      }
    }
    const volume=this.get<HTMLInputElement>('#music-volume')
    volume.oninput=()=>p.setVolume(Number(volume.value)/100)
    const level=this.get<HTMLInputElement>('#ambient-volume')
    level.oninput=()=>{
      this.ambience.set(true,Number(level.value)/100)
      this.mix()
    }
    const range=this.get<HTMLInputElement>('#music-progress')
    range.oninput=()=>{
      this.seeking=true
      this.get('#music-now').textContent=clock(Number(range.value))
    }
    range.onchange=()=>{this.seeking=false;p.seek(Number(range.value))}
    range.onpointercancel=()=>{this.seeking=false}
    document.addEventListener('pointerdown',e=>{
      if(!s.hidden&&!b.contains(e.target as Node)&&!s.contains(e.target as Node))this.open(false)
    },true)
    window.addEventListener('keydown',e=>{
      if(e.key==='Escape'&&!s.hidden){
        e.preventDefault();e.stopImmediatePropagation()
        this.open(false);b.focus();return
      }
      if(e.code==='KeyP'&&!e.repeat&&!e.altKey&&!e.metaKey&&!e.ctrlKey&&(!isEditing(e.target)||s.contains(e.target as Node))&&!document.querySelector('dialog[open]')){
        e.preventDefault();p.toggle()
      }
    },true)
  }
  private render(){
    const p=this.player!,t=soundtrack.find(q=>q.id===p.id)!
    const label=p.loading?'Loading':p.playing?'Now playing':'Paused'
    const off=p.muted||p.volume===0
    const title=p.playing?'Soundtrack · '+t.title:'Play music'
    this.button.title=title+' (P)'
    this.button.setAttribute('aria-label',title)
    this.button.classList.toggle('playing',p.playing&&!off)
    this.button.innerHTML=(off?icon('VolumeX',18):p.loading?icon('LoaderCircle',18):p.playing?equalizer:icon('Music2',18))+'<span>Music</span>'
    this.get('.music-current h3').textContent=t.title
    this.get('.music-current small').textContent=label+' · '+(p.follow?t.setting:'Playlist')
    this.get<HTMLImageElement>('.music-current img').src='/views/'+artwork[p.id]+'.webp'
    const play=this.get('[data-music=play]')
    play.innerHTML=icon(p.playing?'Pause':'Play',18)
    play.title=p.playing?'Pause music':'Play music'
    play.setAttribute('aria-label',play.title)
    const mute=this.get('[data-music=mute]')
    mute.innerHTML=icon(off?'VolumeX':'Volume2',18)
    mute.title=off?'Unmute music':'Mute music'
    mute.setAttribute('aria-label',mute.title)
    const volume=this.get<HTMLInputElement>('#music-volume')
    volume.value=String(p.muted?0:Math.round(100*p.volume))
    volume.setAttribute('aria-valuetext',volume.value+'%')
    this.get('[data-music=follow]').setAttribute('aria-checked',String(p.follow))
    this.get('[data-music=surroundings]').setAttribute('aria-checked',String(this.ambience.enabled))
    const steps=this.get('[data-music=footsteps]')
    steps.hidden=!this.ambience.enabled
    steps.setAttribute('aria-checked',String(this.ambience.footsteps))
    this.get('.ambient-volume').hidden=!this.ambience.enabled
    this.get<HTMLInputElement>('#ambient-volume').value=String(Math.round(100*this.ambience.level))
    this.mix()
    this.get('p').hidden=!p.error
    this.get('p').textContent=p.error
    this.get('#music-length').textContent=clock(p.current.duration)
    this.get<HTMLInputElement>('#music-progress').max=String(p.current.duration)
    for(const [i,track] of this.panel.querySelectorAll<HTMLElement>('[data-track]').entries()){
      const current=track.dataset.track===p.id
      track.setAttribute('aria-current',String(current))
      track.querySelector('i')!.innerHTML=current&&p.playing?equalizer:String(i+1)
    }
    this.time()
  }
  private mix(){
    const a=this.ambience,p=this.player!,n=this.nav
    const {x,y,z}=n.camera.position
    const layers=a.enabled&&p.playing&&a.level?soundField(n.world,{
      x,z,height:y*1000,heading:n.state.heading,hours:this.settings.hours,structures:this.settings.structures,span:n.span
    }):[]
    a.mix(p.output,layers)
    if(this.panel.hidden)return
    const caption=this.get('#sound-position')
    const label=!a.enabled?'Fire, water and wind up close':!p.playing?'Press Play to hear your surroundings':
      !a.level?'Ambient level is zero':a.missing(layers)?'Sound unavailable here':layers.length?
      layers.slice(0,2).map(v=>effects[v.sound]).join(' · '):'Zoom in to hear your surroundings'
    if(caption.textContent!==label)caption.textContent=label
  }
  private time(){
    if(this.seeking||this.panel.hidden)return
    const seconds=this.player!.elapsed
    this.get('#music-now').textContent=clock(seconds)
    const range=this.get<HTMLInputElement>('#music-progress')
    range.value=String(seconds)
    range.setAttribute('aria-valuetext',clock(seconds))
  }
  update(now:number){
    const p=this.player,a=this.ambience,n=this.nav
    if(!p)return
    const walking=a.enabled&&a.footsteps&&p.playing&&!p.loading&&!p.muted&&p.volume>0&&
      !document.hidden&&!this.touring&&n.state.mode==='walk'
    this.feet.update(now,n.world,walking?n.state:undefined,walking?this.plan():undefined,p.output,a.level)
    if(now<this.nextUpdate)return
    this.nextUpdate=now+195
    const tracing=this.nav.state.mode==='map'&&(this.notes.trail?.progress!==undefined||this.notes.progress.length===1)
    p.update(now,tracing)
    this.mix()
    this.time()
  }
}
