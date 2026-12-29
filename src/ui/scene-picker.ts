import './scene-picker.css'
import type { Score } from '../audio/player'
import { artwork, sequences, soundtrack, type Cue } from '../audio/regions'
import { chapters, sceneAt, sceneLocation } from '../view/scenery'
import { escapeHTML, icon } from './icons'

/** Browse the illustrated contents without stopping the current recording.
 * Entering a scene starts the audio and camera at the same timestamp. */
export class ScenePicker {
  private root=document.createElement('dialog')
  private list=document.createElement('div')
  private menu=document.createElement('select')
  private chapter?:Cue
  private current=''
  get open(){return this.root.open}
  constructor(parent:HTMLElement,private player:Score,private reveal:()=>void){
    const d=this.root
    d.id='tour-scenes'
    d.setAttribute('aria-label','Choose a scene')
    const tracks=sequences.atlas.map(id=>soundtrack.find(t=>t.id===id)!)
    d.innerHTML=`<header><h4>Choose a scene</h4><button type="button" aria-label="Close scenes">${icon('X')}</button></header>
      <div class="scene-body"><nav aria-label="Soundtrack chapters">${tracks.map(({id,title,setting})=>`
        <button type="button" data-cue="${id}"><img alt="" width="46" height="46" loading="lazy" src="/views/${artwork[id as Cue]}.webp">
          <span>${escapeHTML(title)}<em>${escapeHTML(setting)}</em></span></button>`).join('')}
      </nav></div>`
    this.menu.setAttribute('aria-label','Soundtrack chapter')
    for(const [i,t] of tracks.entries())this.menu.add(new Option((i+1)+' · '+t.title,t.id))
    this.menu.onchange=()=>this.show(this.menu.value as Cue)
    this.list.className='shot-list'
    this.list.setAttribute('role','group')
    this.list.setAttribute('aria-label','Scenes')
    d.querySelector('.scene-body')!.append(this.menu,this.list)
    d.onclick=e=>{
      e.stopPropagation()
      const b=(e.target as HTMLElement).closest('button')
      if(!b){
        if(e.target===d){
          const r=d.getBoundingClientRect()
          if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)this.close()
        }
        return
      }
      if(b.dataset.cue){this.show(b.dataset.cue as Cue);return}
      const index=b.dataset.shot
      if(index!==undefined&&this.chapter){
        const cue=this.chapter
        this.player.select(cue,this.player.chapterLength(cue)*Number(index)/chapters[cue].length+.012)
      }
      this.close()
    }
    d.oncancel=e=>{e.preventDefault();e.stopPropagation();this.close()}
    parent.append(d)
  }
  private show(id:Cue){
    this.chapter=id
    this.menu.value=id
    for(const b of this.root.querySelectorAll<HTMLElement>('[data-cue]'))
      b.setAttribute('aria-pressed',String(b.dataset.cue===id))
    this.list.innerHTML=chapters[id].map((shot,i)=>{
      const start=Math.round(i*this.player.chapterLength(id)/chapters[id].length)
      const stamp=Math.floor(start/60)+':'+String(start%60).padStart(2,'0')
      return `<button type="button" data-shot="${i}">
        <img alt="" width="336" height="196" src="/views/tour/${id}-${i}.webp">
        <span>${escapeHTML(shot.title)}</span><em>${escapeHTML(sceneLocation(shot))} · ${stamp}</em>
      </button>`
    }).join('')
    this.list.scrollTop=0
    this.current=''
    this.refresh()
  }
  refresh(){
    if(!this.open)return
    const p=this.player,i=sceneAt(p.id,p.elapsed,p.scenicDuration).i
    const current=p.id+'-'+i
    if(current===this.current)return
    this.current=current
    for(const [index,el] of [...this.list.children].entries())
      el.setAttribute('aria-current',String(p.id===this.chapter&&i===index))
  }
  browse(){
    this.show(this.player.id)
    this.root.showModal()
    this.refresh()
    this.root.querySelector<HTMLElement>('[aria-current=true]')?.focus()
    this.root.querySelector<HTMLElement>('nav [aria-pressed=true]')?.scrollIntoView({block:'nearest'})
  }
  close(){
    if(!this.open)return
    this.root.close()
    this.reveal()
  }
}
