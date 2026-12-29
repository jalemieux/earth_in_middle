import { clamp } from '../world/math'
import { sequences, soundtrack, type Cue, type Zone } from './regions'

export type Recording={id:Cue;duration:number;digest:string;gain:number}
type Voice={source:AudioBufferSourceNode;gain:GainNode;start:number;offset:number;until:number;level:number;id:Cue}
const key='middle-earth/soundtrack/v1'
const fade=3.5

/** Decode only the requested recording. Crossfades use the audio clock,
 * independent of the renderer and of background animation throttling. */
export class Score {
  private context?:AudioContext
  private master?:GainNode
  private voice?:Voice
  private voices=new Set<Voice>()
  private last?:{id:Cue;buffer:AudioBuffer}
  private previous?:{id:Cue;offset:number;follow:boolean;playing:boolean;ended:()=>void}
  private offset=0
  private generation=0
  private candidate:Zone
  private stableSince=0
  private lastTravelCue=-Infinity
  private zone:Zone
  private pending?:AbortController
  private channel?:BroadcastChannel
  id:Cue='path'
  volume=.51
  muted=false
  follow=true
  playing=false
  loading=false
  error=''
  constructor(readonly tracks:Recording[],private location:()=>Zone,private changed:()=>void){
    this.zone=this.candidate=location()
    try{
      const saved=JSON.parse(localStorage.getItem(key)??'null')
      if(Number.isFinite(saved?.volume))this.volume=clamp(saved.volume)
      if(saved?.follow===false&&tracks.some(t=>t.id===saved.id)){this.follow=false;this.id=saved.id}
    }catch{/* Preferences are optional in private browsing. */}
    if(this.follow)this.id=sequences[this.zone][0]
    if(typeof BroadcastChannel!=='undefined'){
      this.channel=new BroadcastChannel(key)
      this.channel.onmessage=()=>{
        if(this.previous)this.previous.playing=false
        if(this.playing)this.pause()
      }
    }
    window.addEventListener('pagehide',()=>{this.pause();void this.context?.suspend()})
    document.addEventListener('visibilitychange',()=>{
      if(document.hidden)void this.context?.suspend()
      else if(this.playing)void this.context?.resume().catch(()=>this.pause())
    })
  }
  get output(){return this.master}
  get current(){return this.tracks.find(t=>t.id===this.id)!}
  /** Overlap the tail with the next piece except at the end of the tour. */
  chapterLength(id:Cue){
    return this.tracks.find(t=>t.id===id)!.duration-(id===sequences.atlas.at(-1)?0:fade)
  }
  get scenicDuration(){return this.chapterLength(this.id)}
  get elapsed(){
    const v=this.voice
    return v&&v.id===this.id?clamp(this.context!.currentTime-v.start+v.offset,0,this.current.duration):this.offset
  }
  private persist(){
    const {follow,id}=this.previous??this
    try{localStorage.setItem(key,JSON.stringify({volume:this.volume,follow,id}))}catch{/* Session only. */}
  }
  private reading=false
  setReading(active:boolean){
    this.reading=active
    this.updateGain()
  }
  private updateGain(){
    if(!this.master)return
    this.master.gain.setTargetAtTime(this.muted||!this.playing?0:this.volume*(this.reading?.17:1),this.context!.currentTime,.024)
  }
  setVolume(amount:number){
    this.volume=clamp(amount)
    this.muted=false
    this.persist()
    this.updateGain()
    this.changed()
  }
  mute(){
    if(this.volume===0){this.setVolume(.51);return}
    this.muted=!this.muted
    this.updateGain()
    this.changed()
  }
  private fadeOut(duration:number){
    if(!this.context)return
    const t=this.context.currentTime
    for(const v of this.voices){
      // A previous transition may still be sounding. Shorten its tail on
      // a second skip, or end every voice together if the listener pauses.
      const seconds=v===this.voice?duration:Math.min(.08,duration)
      const g=v.gain.gain
      const level=v===this.voice?v.level*clamp((t-v.start)/Math.max(.001,v.until-v.start)):g.value
      g.cancelScheduledValues(t)
      g.setValueAtTime(level,t)
      g.linearRampToValueAtTime(0,t+seconds)
      v.source.stop(t+seconds+.005)
    }
    this.voice=undefined
  }
  pause(){
    if(!this.playing)return
    this.offset=this.elapsed
    this.generation++
    this.pending?.abort()
    this.playing=this.loading=false
    this.updateGain()
    this.fadeOut(.13)
    this.changed()
  }
  toggle(){
    if(this.playing){this.pause();return}
    if(this.follow&&this.location()!==this.zone){
      this.zone=this.candidate=this.location()
      this.id=sequences[this.zone][0];this.offset=0
    }
    this.channel?.postMessage('playing')
    void this.start(this.id,this.offset,.22)
  }
  /** Play the seven chapters once. Preserve the listener's previous mode
   * and position even if the page closes in the middle of the tour. */
  tour(ended:()=>void){
    if(this.previous)return
    this.previous={id:this.id,offset:this.elapsed,follow:this.follow,playing:this.playing,ended}
    this.select(sequences.atlas[0])
  }
  returnFromTour(keepPlayingHere=false){
    const before=this.previous
    if(!before)return
    const resume=before.playing&&this.playing
    this.previous=undefined
    if(keepPlayingHere){
      // Hand the live voice to exploration without restarting its buffer.
      this.follow=before.follow
      this.zone=this.candidate=this.location()
      this.persist()
      this.changed()
      return
    }
    this.pause()
    this.zone=this.candidate=this.location()
    this.follow=before.follow
    this.id=before.id
    this.offset=before.offset
    this.error=''
    if(resume)void this.start(this.id,this.offset,.44)
    else this.changed()
  }
  select(id:Cue,offset=0){
    this.follow=false
    this.channel?.postMessage('playing')
    void this.start(id,offset,.86)
  }
  skip(delta:number){
    const i=soundtrack.findIndex(t=>t.id===this.id)
    this.select(soundtrack[(i+delta+soundtrack.length)%soundtrack.length].id as Cue)
  }
  seek(seconds:number){
    const at=clamp(seconds,0,this.current.duration-.08)
    if(this.playing)void this.start(this.id,at,.054)
    else this.offset=at
    this.changed()
  }
  toggleFollow(){
    this.follow=!this.follow
    this.zone=this.candidate=this.location()
    if(this.follow){
      const id=sequences[this.zone][0]
      if(this.id!==id){
        if(this.playing)void this.start(id,0,1.5)
        else{this.id=id;this.offset=0}
      }
    }
    this.persist()
    this.changed()
  }
  private async start(id:Cue,offset:number,transition:number){
    const job=++this.generation
    this.pending?.abort()
    const abort=this.pending=new AbortController()
    this.loading=this.playing=true
    this.error='';this.id=id;this.offset=offset
    this.changed()
    try{
      if(!this.context){
        this.context=new AudioContext({latencyHint:'playback'})
        this.master=this.context.createGain()
        this.master.gain.value=this.muted?0:this.volume
        this.master.connect(this.context.destination)
      }
      this.updateGain()
      const ctx=this.context
      // Called before the first await so the first tap unlocks audio on iOS.
      if(ctx.state!=='running')await ctx.resume()
      if(job!==this.generation)return
      const t=this.current
      let buffer=this.last?.id===id?this.last.buffer:undefined
      if(!buffer){
        const response=await fetch('/soundtrack/'+id+'.m4a?v='+t.digest,{signal:abort.signal})
        if(!response.ok)throw Error('Recording unavailable')
        const bytes=await response.arrayBuffer()
        if(job!==this.generation)return
        buffer=await ctx.decodeAudioData(bytes)
      }
      if(job!==this.generation)return
      this.last={id,buffer}
      const source=ctx.createBufferSource(),gain=ctx.createGain()
      source.buffer=buffer
      source.connect(gain);gain.connect(this.master!)
      const start=ctx.currentTime,until=start+transition,level=t.gain
      this.fadeOut(transition)
      gain.gain.setValueAtTime(0,start)
      gain.gain.linearRampToValueAtTime(level,until)
      const at=clamp(offset,0,buffer.duration-.053)
      const voice=this.voice={source,gain,start,until,level,offset:at,id}
      this.voices.add(voice)
      source.onended=()=>{
        this.voices.delete(voice)
        source.disconnect();gain.disconnect()
        if(this.voice?.source!==source)return
        this.voice=undefined
        if(this.playing&&!this.loading)this.next(.35)
      }
      source.start(start,at)
      this.loading=false
      this.persist()
      this.changed()
    }catch{
      if(job!==this.generation)return
      this.pause()
      this.error='Could not play this recording. Choose another track or retry.'
      this.changed()
    }
  }
  private next(transition:number){
    if(this.previous&&this.id===sequences.atlas.at(-1)){
      if(!this.voice)this.previous.ended()
      return
    }
    const list=sequences[this.follow?this.zone:'atlas']
    void this.start(list[(list.indexOf(this.id)+1)%list.length],0,transition)
  }
  update(now:number,tracing=false){
    if(document.hidden)return
    if(this.follow){
      const area=this.location()
      if(area!==this.candidate){this.stableSince=now;this.candidate=area}
      // During compressed travel a few seconds can be hundreds of kilometres.
      // Let a phrase play out instead of starting overlapping transitions.
      const settled=now-this.stableSince>1750
      if(!tracing)this.lastTravelCue=-Infinity
      if(area!==this.zone&&settled&&now-this.lastTravelCue>9500){
        this.zone=area
        const id=sequences[area][0]
        if(this.id!==id){
          if(this.playing){
            if(tracing)this.lastTravelCue=now
            void this.start(id,0,fade)
          }
          else{this.id=id;this.offset=0;this.changed()}
        }
      }
    }
    if(this.playing&&this.voice&&!this.loading&&this.current.duration-this.elapsed<fade)this.next(fade)
  }
}
