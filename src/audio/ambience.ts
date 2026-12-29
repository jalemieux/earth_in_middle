import { clamp } from '../world/math'
import type { Layer, Sound } from './landscape'

type Voice={source:AudioBufferSourceNode;gain:GainNode;pan:StereoPannerNode;last:number}
const storage='middle-earth/ambience/v1'

/** Effects feed the same output as the score. Master volume, pause,
 * visibility and the tab handoff therefore apply to both at once. */
export class Ambience {
  enabled=false
  footsteps=true
  level=.5
  private buffers=new Map<Sound,AudioBuffer>()
  private requests=new Map<Sound,AbortController>()
  private voices=new Map<Sound,Voice>()
  private unavailable=new Set<Sound>()
  constructor(){
    try {
      const data=JSON.parse(localStorage.getItem(storage)??'null')
      this.enabled=data?.enabled===true
      this.footsteps=data?.footsteps!==false
      if(Number.isFinite(data?.level))this.level=clamp(data.level)
    }catch{/* Session only. */}
  }
  set(enabled:boolean,level=this.level,footsteps=this.footsteps){
    this.footsteps=footsteps
    this.enabled=enabled
    this.level=clamp(level)
    if(enabled)this.unavailable.clear()
    try{localStorage.setItem(storage,JSON.stringify({enabled,level:this.level,footsteps}))}catch{/* Session only. */}
  }
  private async load(sound:Sound,ctx:BaseAudioContext){
    const request=new AbortController()
    this.requests.set(sound,request)
    try{
      const r=await fetch('/ambience/'+sound+'.wav',{signal:request.signal})
      if(!r.ok)throw Error('Effect unavailable')
      const buffer=await ctx.decodeAudioData(await r.arrayBuffer())
      if(!request.signal.aborted)this.buffers.set(sound,buffer)
    }catch{
      if(!request.signal.aborted)this.unavailable.add(sound)
    }finally{
      if(this.requests.get(sound)===request)this.requests.delete(sound)
    }
  }
  private create(sound:Sound,buffer:AudioBuffer,out:GainNode) {
    const ctx=out.context
    const source=ctx.createBufferSource(),gain=ctx.createGain(),pan=ctx.createStereoPanner()
    source.buffer=buffer
    source.loop=true
    gain.gain.value=0
    source.connect(pan).connect(gain).connect(out)
    source.onended=()=>{source.disconnect();gain.disconnect();pan.disconnect()}
    const last=ctx.currentTime
    source.start(last,(last+buffer.duration*.12)%buffer.duration)
    this.voices.set(sound,{source,gain,pan,last})
  }
  mix(out:GainNode|undefined,field:Layer[]){
    if(!out)return
    const t=out.context.currentTime
    const desired=this.enabled&&this.level>0?field:[]
    for(const [sound,r] of this.requests)if(!desired.some(v=>v.sound===sound)){
      this.requests.delete(sound)
      r.abort()
    }
    for(const {sound} of desired){
      if(this.voices.has(sound)||this.unavailable.has(sound))continue
      const buffer=this.buffers.get(sound)
      if(buffer)this.create(sound,buffer,out)
      else if(!this.requests.has(sound))void this.load(sound,out.context)
    }
    const scale=this.level*.686/Math.max(1,desired.reduce((s,v)=>s+v.weight,0))
    for(const [sound,v] of this.voices){
      const target=desired.find(s=>s.sound===sound)
      if(target){
        v.gain.gain.setTargetAtTime(scale*target.weight,t,.29)
        v.pan.pan.setTargetAtTime(target.pan,t,.097)
        v.last=t
      }else if(t-v.last>2.3){
        v.source.stop()
        this.voices.delete(sound)
      }else v.gain.gain.setTargetAtTime(0,t,this.enabled&&field.length?.285:.04)
    }
  }
  missing(field:Layer[]){
    return field.length>0&&field.every(v=>this.unavailable.has(v.sound))
  }
}
