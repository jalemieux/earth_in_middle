import { clamp, type Point } from '../world/math'
import { cityLevel } from '../world/citadel'
import { mountainFloor } from '../world/erebor'
import { hallZ } from '../world/interiors'
import { raisedWalk } from '../world/lorien'
import { corridor } from '../world/network'
import { onPier } from '../world/ports'
import { hallSurface } from '../world/rohan'
import { laneDistance, type Plan } from '../world/settlement'
import { bridgeAt } from '../world/surfaces'
import type { World } from '../world/terrain'

const strength={stone:.64,wood:.53,trail:.81,grass:.77}
type Surface=keyof typeof strength
const neutral=()=>0
const paved=new Set(['gondor','elven','stone','dark'])

/** Use the same local metres, bridge spans and raised platforms that support
 * the camera. In particular, the lake beneath a timber pier should be silent. */
export function localSurface(plan:Plan,x:number,z:number):Surface|undefined{
  if(plan.port&&onPier(plan.port,x,z))return 'wood'
  if(bridgeAt(plan,x,z)!==undefined)return plan.site.style==='shire'?'wood':'stone'
  switch(plan.landmark){
    case 'hill':if(Math.abs(x+50)<4.45&&z> -145.85&&z< -132.15)return 'wood';break
    case 'whiteCity':if(cityLevel(x,z)!==undefined)return 'stone';break
    case 'dwarfGate':if(mountainFloor(x,z)!==undefined)return 'stone';break
    case 'greatHall':if(Math.abs(x)<59&&z> -221&&z<180)return 'stone';break
    case 'mallorn':if(raisedWalk(x,z,neutral)!==undefined)return 'wood';break
    case 'meadHall':if(plan.site.id==='edoras'&&hallSurface(x,z,neutral)!==undefined)return 'stone';break
    case 'sanctuary':if(Math.abs(x)<37.55&&Math.abs(z-hallZ)<=23.12||Math.abs(x)<8.15&&z>=-15&&z<=0)return 'stone';break
    case 'caldera':return 'stone'
  }
  if(laneDistance({x,z},plan.lanes)<=0)return paved.has(plan.site.style)?'stone':'trail'
}
function surfaceAt(world:World,p:Point,plan?:Plan):Surface|undefined{
  if(plan){
    const deck=localSurface(plan,(p.x-plan.site.x)*1000,(p.z-plan.site.z)*1000)
    if(deck)return deck
  }
  const {biome}=world.environment(p.x,p.z,world.height(p.x,p.z))
  if(biome==='Open water')return
  if(biome==='Volcanic waste'||biome==='Alpine rock')return 'stone'
  if(corridor(p.x,p.z,false,.0007)||biome==='Arid steppe')return 'trail'
  return 'grass'
}

/** Integrate actual displacement in metres. Turning in place, walking against
 * walls, time spent in another tab and jumping to a new view earn no steps.
 * Cap cadence at a brisk run even on accelerated auto-walks. */
export class Gait {
  private x=0
  private z=0
  private time=-Infinity
  private lastMotion=-Infinity
  private travel=0
  private lastStep=-Infinity
  sample(p:Point|undefined,now:number){
    if(!p){this.time=-Infinity;return false}
    const dt=now-this.time,d=1000*Math.hypot(p.x-this.x,p.z-this.z)
    this.x=p.x
    this.z=p.z
    this.time=now
    if(dt<=0||dt>350||d>Math.max(.3,dt*.021)){
      this.travel=0
      this.lastMotion=-Infinity
      return false
    }
    if(d<.00001)return false
    // A short first step gives prompt feedback after standing still.
    if(now-this.lastMotion>360)this.travel=.56
    this.lastMotion=now
    const speed=d*1000/dt
    const stride=clamp(.535+.148*speed,.62,.99)
    this.travel+=Math.min(.00312*dt,d)/stride
    if(this.travel<1||now-this.lastStep<275)return false
    this.lastStep=now
    this.travel=Math.min(.45,this.travel-1)
    return true
  }
  moving(now:number){return now-this.lastMotion<275&&this.time!==-Infinity}
}

/** Six half-second slots per surface. Loading never queues a late contact. */
export class Footsteps {
  private gait=new Gait()
  private buffers=new Map<Surface,AudioBuffer>()
  private pending=new Set<Surface>()
  private retryAt=new Map<Surface,number>()
  private side=1
  private slot=0
  private surface?:Surface
  private checkAt=0
  private async load(sound:Surface,out:GainNode){
    this.pending.add(sound)
    try{
      const r=await fetch('/ambience/step-'+sound+'.wav')
      if(!r.ok)throw Error('Contact unavailable')
      this.buffers.set(sound,await out.context.decodeAudioData(await r.arrayBuffer()))
    }catch{
      this.retryAt.set(sound,performance.now()+30000)
    }finally{this.pending.delete(sound)}
  }
  update(now:number,world:World,p:Point|undefined,plan:Plan|undefined,out:GainNode|undefined,level:number){
    const hit=this.gait.sample(out&&level?p:undefined,now)
    if(!out||!p||!this.gait.moving(now)){this.surface=undefined;return}
    if(hit||now>=this.checkAt||!this.surface){
      this.surface=surfaceAt(world,p,plan)
      this.checkAt=now+240
    }
    const sound=this.surface
    if(!sound)return
    const buffer=this.buffers.get(sound)
    if(!buffer){
      if(!this.pending.has(sound)&&now>=(this.retryAt.get(sound)??0))void this.load(sound,out)
      return
    }
    if(!hit)return
    const ctx=out.context,source=ctx.createBufferSource(),gain=ctx.createGain(),pan=ctx.createStereoPanner()
    this.side=-this.side
    this.slot=(this.slot+1+Math.floor(Math.random()*5))%6
    source.buffer=buffer
    source.playbackRate.value=.958+.084*Math.random()
    pan.pan.value=this.side*.095
    gain.gain.value=level*strength[sound]*(.94+Math.random()*.12)
    source.connect(pan).connect(gain).connect(out)
    source.onended=()=>{source.disconnect();gain.disconnect();pan.disconnect()}
    source.start(ctx.currentTime,this.slot*.5,.499)
  }
}
