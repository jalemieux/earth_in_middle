import { interpolateZoom, type ZoomInterpolator } from 'd3-interpolate'
import { Matrix4, PerspectiveCamera, Vector3 } from 'three'
import { SIZE, inWorld, getPlace, type Location } from '../world/catalog'
import { clamp, DEG, distance, mix, normalizeAngle, smooth, type Point } from '../world/math'
import { type World } from '../world/terrain'
import { focusPoint, type Viewpoint } from '../world/viewpoints'

export type Mode = 'map'|'fly'|'walk'
export interface View extends Point {
  mode:Mode
  range:number
  /** Heading clockwise from north, positive pitch looks down. Both in radians. */
  heading:number
  pitch:number
  altitude:number
}
export interface ScreenPoint { x:number; y:number; depth:number }
export const home:View = { mode:'map', x:1770,z:2320,heading:.045,pitch:50*DEG,range:1950, altitude:0 }
export function viewpoint(v:Viewpoint,aspect=1):View {
  const zoom=clamp(1/Math.sqrt(aspect),1,1.3)
  return {...home,...focusPoint(v),range:v.range*.001*zoom,pitch:v.pitch*DEG,heading:v.heading*DEG}
}
const blackFortress=getPlace('barad-dur')
function focusLift(s:View){
  // Frame the whole tower at its place view. Return to the actual surface
  // when zooming down to the gate, panning away or switching to overhead.
  if(s.range<.16||s.range>2.5||Math.abs(s.x-blackFortress.x)>.24)return 0
  return .232*smooth(.16,.61,s.range)*smooth(2.5,1.14,s.range)*
    smooth(.24,.024,distance(s,blackFortress))*smooth(73,27,s.pitch/DEG)
}
const closeUp: Record<string, [number,number,number]> = {
  'rauros':[1.035,18,31], 'lake-town':[.275,29,-33], 'grey-havens':[.461,22,42], 'pelargir':[.45,19,-26],
  'hobbiton':[.39,24,-21], 'bag-end':[.029,11,-11], 'rivendell':[.341,14,29],
  'minas-tirith':[.935,16,-129], 'court-of-the-fountain':[.028,21,-110], 'rath-dinen':[.062,19,-96], 'fen-hollen':[.027,16,-83], 'moria':[.085,5,2], 'chamber-of-mazarbul':[.0104,16,67], 'isengard':[1.75,25,24],
  'black-gate':[.492,12,172], 'mount-doom':[.81,53,20], 'erebor':[.178,14,17], 'great-chamber':[.028,16,3], 'barad-dur':[.778,13,38],
  'caras-galadhon':[.266,12,31], 'high-flet':[.012,14,15], 'edoras':[.36,15,156], 'barrowfield':[.069,12,176], 'meduseld':[.069,14,157], 'bree':[.44,29,23]
}
export function destination(p:Location,close=false): View {
  const [range,pitch,heading] = closeUp[p.id] ?? [.58,25,25]
  if(close) return {...home, x:p.x,z:p.z,range,pitch:pitch*DEG,heading:heading*DEG}
  const span=p.rx ? Math.max(p.rx*.9,p.rz!)*2.5 : p.kind==='river'||p.kind==='road' ? 405 :
    p.kind==='peak'||p.kind==='volcano'?67: p.kind==='lake'?55:p.kind==='forest'?110:22
  return {...home, x:p.x, z:p.z, pitch:(p.rx ? 53:35)*DEG, range:span}
}

export class Navigation {
  camera=new PerspectiveCamera(40,1,.01,9000)
  matrix=new Matrix4()
  state={...home}
  relief=1
  exaggerate=true
  speed=1
  width=1
  height=1
  minHeight=1.85
  keys=new Set<string>()
  private pointers = new Map<number,{x:number; y:number}>()
  private pointerTravel=0
  /** A flat editing tool can reserve screen space for its inspector. */
  inset?:{x:number;y:number}
  grab?:(x:number,y:number)=>((dx:number,dy:number)=>void)|undefined
  private grabbed?: (dx:number,dy:number)=>void
  private smoothZoom?: {range:number;point:Point}
  private travel?: {from:View;to:View;at:number;duration:number;zoom:ZoomInterpolator;lift:number}
  private eye=new Vector3()
  private projected=new Vector3()
  private vector=new Vector3()
  private targetY=0
  onTap?:(x:number,y:number)=>void
  onHover?:(x:number,y:number)=>void
  onInput?:()=>void
  onMode?:(mode:Mode)=>void
  obstacle?:(x:number,z:number)=>boolean
  walkHeight?:(x:number,z:number,ground:number)=>number
  constructor(public canvas:HTMLCanvasElement,public world:World) {
    this.bind()
    this.update(0)
  }
  get isMoving() { return !!(this.travel||this.smoothZoom||this.keys.size||this.pointers.size) }
  get flat(){return this.state.mode==='map'&&this.state.pitch>=89.94*DEG}
  get pendingView(){return this.travel?.to??this.state}
  get isTravelling() {return !!this.travel}
  get focal() {return this.height*.5/Math.tan(this.camera.fov*DEG*.5)}
  get screenScale() {return this.span/this.focal}
  get centreX(){return this.width/2+(this.flat&&this.inset?this.inset.x:0)}
  get centreY(){return this.height/2+(this.flat&&this.inset?this.inset.y:0)}
  mapPoint(sx:number,sy:number):Point {
    const {heading,x,z}=this.state,k=this.screenScale
    const f=(this.centreY-sy)*k,r=(sx-this.centreX)*k
    return {x:x+r*Math.cos(heading)+f*Math.sin(heading),z:z+r*Math.sin(heading)-f*Math.cos(heading)}
  }
  projectFlat(p:Point) {
    const {x,z,heading}=this.state
    const c=Math.cos(heading),s=Math.sin(heading),k=this.screenScale
    return {x:this.centreX+((p.x-x)*c+(p.z-z)*s)/k,y:this.centreY+((p.z-z)*c-(p.x-x)*s)/k}
  }
  surface(x:number,z:number){
    const ground=Math.max(0,this.world.height(x,z))*.001
    return (this.walkHeight?.(x,z,ground)??ground)*1000
  }
  get ground() {return this.surface(this.state.x,this.state.z)*.001}
  get span() {
    return this.state.mode==='map'?this.state.range:Math.max(.002,this.state.altitude-this.ground)
  }
  get speedKm() {
    return this.state.mode==='walk' ? .0023*this.speed : this.state.mode==='map' ? this.span*.66 :
      Math.max(.006,Math.min(800,.78*Math.pow(this.span,.91)))*this.speed
  }
  resize(w:number,h:number) {
    this.width=w;this.height=h;this.camera.aspect=w/h
    this.update(0)
  }
  project(x:number,z:number,heightM:number):ScreenPoint|undefined {
    const v=this.projected.set(x,Math.max(0,heightM)*.001*this.relief,z).applyMatrix4(this.matrix)
    if(v.z < -1 || v.z>1 || Math.abs(v.x)>1.2 || Math.abs(v.y)>1.15) return
    return { x:(v.x+1)*.5*this.width,y:(1-v.y)*.5*this.height, depth:v.z }
  }
  pick(sx:number,sy:number):Point|undefined {
    if(this.flat) {
      const p=this.mapPoint(sx,sy)
      return inWorld(p)?p:undefined
    }
    const ray=this.vector.set(sx*2/this.width-1,1-sy*2/this.height,.45).unproject(this.camera).sub(this.eye).normalize()
    const {x,y,z}=this.eye
    const maxH=5.3*this.relief
    if(ray.y>=0 && y>maxH) return
    const floor = (t:number) => {
      const px=x+ray.x*t,pz=z+ray.z*t
      return y+ray.y*t - Math.max(0,t<3?this.surface(px,pz):this.world.sampleLevel(px,pz))*.001*this.relief
    }
    let lo = y>maxH?(maxH-y)/ray.y : 0
    if(lo>this.camera.far) return
    let diff=floor(lo)
    for(let i=0;i<165;i++) {
      const step = Math.max(.0004,lo*.034,Math.min(diff/(Math.max(.04,Math.abs(ray.y))+.45*this.relief),80))
      const hi = lo+step
      if(hi>this.camera.far || y+ray.y*hi>maxH+1 && ray.y>=0) break
      diff=floor(hi)
      if(diff<=0) {
        let right=hi
        for(let j=0;j<18;j++) {
          const mid=(lo+right)/2
          if(floor(mid)>0)lo=mid
          else right=mid
        }
        const p={x:x+ray.x*right,z:z+ray.z*right}
        return inWorld(p)?p:undefined
      }
      lo=hi
    }
  }
  set(view:View) {
    this.cancel()
    this.state={...view}
    this.onMode?.(view.mode)
    this.update(0)
  }
  go(to:View,seconds=1.55) {
    this.cancel()
    if(to.mode!=='map'||seconds===0||matchMedia('(prefers-reduced-motion: reduce)').matches) {
      this.set(to);return
    }
    if(this.state.mode!=='map') this.mode('map')
    const from={...this.state}
    const d=distance(from,to)
    const zoom=interpolateZoom([from.x,from.z,from.range],[to.x,to.z,to.range])
    this.travel={from,to,at:0,duration:seconds,zoom,lift:smooth(1,150,d)}
    if(to.range<90)void this.world.focus(to,2,18).then(()=>this.world.trim()).catch(()=>{})
  }
  mode(mode:Mode,p?:Point) {
    const s=this.state
    this.cancel()
    if(mode==='map') {
      if(s.mode!=='map') {
        const centre=this.pick(this.width/2,this.height/2)??s
        s.range=clamp(this.span*2+.35,.2,4000)
        s.x=centre.x;s.z=centre.z;s.pitch=48*DEG
      }
    } else if(mode==='walk') {
      if (p) {s.x=p.x;s.z=p.z}
      s.altitude=this.ground+.00185
      s.pitch=0
    } else {
      if(p) {
        s.x=p.x;s.z=p.z
        s.altitude=this.ground+clamp(this.span*.14,.06,3)
        s.pitch=17*DEG
      } else if(s.mode==='map') {
        s.x=clamp(this.eye.x,0,SIZE);s.z=clamp(this.eye.z,0,SIZE)
        s.altitude=Math.max(this.ground+.006,this.eye.y)
        s.pitch=Math.min(s.pitch,55*DEG)
      } else if (s.mode==='walk') s.altitude=this.ground+.008
    }
    s.mode=mode
    this.speed=1
    this.onMode?.(mode)
    this.update(0)
  }
  zoom(factor:number,sx=this.centreX,sy=this.centreY) {
    const s=this.state
    this.travel=undefined
    this.onInput?.()
    if(s.mode==='fly') { this.speed=clamp(this.speed/factor,.025,64);return }
    if(s.mode==='walk') {this.speed=clamp(this.speed/factor,.28,3.4);return}
    const p=this.pick(sx,sy)
    this.smoothZoom={range:clamp((this.smoothZoom?.range??s.range)*factor,.006,this.inset?80000:Math.max(18000,s.range)),point:p??{x:s.x,z:s.z}}
  }
  cancel() { this.travel=undefined;this.smoothZoom=undefined;this.keys.clear() }
  private bind() {
    const c=this.canvas
    c.addEventListener('contextmenu',e=>e.preventDefault())
    c.addEventListener('pointerdown',e=>{
      if(e.button>2) return
      c.focus({preventScroll:true})
      c.setPointerCapture(e.pointerId)
      this.travel=undefined;this.smoothZoom=undefined
      this.onInput?.()
      if(!this.pointers.size) this.pointerTravel=0
      this.grabbed=!this.pointers.size&&e.button===0&&!e.shiftKey&&!e.altKey&&!e.ctrlKey?this.grab?.(e.clientX,e.clientY):undefined
      this.pointers.set(e.pointerId,{x:e.clientX,y:e.clientY})
      c.classList.add('dragging')
    })
    c.addEventListener('pointermove',e=>{
      const v=this.pointers.get(e.pointerId)
      const s=this.state
      if(!v) {this.onHover?.(e.clientX,e.clientY);return}
      const dx=e.clientX-v.x, dy=e.clientY-v.y
      this.pointerTravel+=Math.abs(dx)+Math.abs(dy)
      if(this.pointers.size>1) {
        const other=[...this.pointers.values()].find(t=>t!==v)!
        const before=Math.hypot(v.x-other.x,v.y-other.y)
        const after=Math.hypot(e.clientX-other.x,e.clientY-other.y)
        if(before>2&&after>2) {
          s.range*=before/after
          s.heading+=normalizeAngle(Math.atan2(v.y-other.y,v.x-other.x)-Math.atan2(e.clientY-other.y,e.clientX-other.x))
          s.pitch-=dy*.002
        }
        this.pointerTravel=10
      } else if(this.grabbed) {
        this.grabbed(dx,dy)
      } else if (s.mode!=='map') {
        s.heading+=dx*.0038;s.pitch+=dy*.0038
      } else if ((e.buttons&6)||e.shiftKey||e.ctrlKey||e.altKey) {
        s.heading-=dx*.0054
        s.pitch+=dy*.0045
      } else {
        const k=this.screenScale
        const r=-dx*k,f=dy*k/Math.max(.2,Math.sin(s.pitch))
        s.x+=r*Math.cos(s.heading)+f*Math.sin(s.heading)
        s.z+=r*Math.sin(s.heading)-f*Math.cos(s.heading)
      }
      v.x=e.clientX;v.y=e.clientY
    })
    const up=(e:PointerEvent)=>{
      if(!this.pointers.delete(e.pointerId)) return
      const held=this.grabbed
      this.grabbed=undefined
      if(!this.pointers.size) c.classList.remove('dragging')
      if(!held&&e.type==='pointerup' && this.pointerTravel<6 && e.button===0) this.onTap?.(e.clientX,e.clientY)
    }
    c.addEventListener('pointerup',up);c.addEventListener('pointercancel',up);c.addEventListener('lostpointercapture',up)
    c.addEventListener('wheel',e=>{
      e.preventDefault()
      this.zoom(Math.exp(clamp(e.deltaY*(e.deltaMode? .052 : e.ctrlKey?.011:.0028),-1.3,1.3)),e.clientX,e.clientY)
    },{passive:false})
    window.addEventListener('keydown',e=>{
      if(e.ctrlKey||e.metaKey||e.altKey||isEditing(e.target)) return
      if(!['KeyW','KeyA','KeyS','KeyD','KeyQ','KeyE','ShiftLeft','ShiftRight','ArrowUp','ArrowDown','ArrowRight','ArrowLeft'].includes(e.code))return
      if(e.code.startsWith('Shift')) {this.keys.add(e.code);return}
      e.preventDefault()
      this.travel=undefined; this.smoothZoom=undefined
      this.onInput?.();this.keys.add(e.code)
    })
    window.addEventListener('keyup',e=>this.keys.delete(e.code))
    window.addEventListener('blur',()=>{this.keys.clear();this.pointers.clear();c.classList.remove('dragging')})
  }
  update(dt:number) {
    const s=this.state
    if(this.travel) {
      const t=this.travel
      const u=smooth(0,1,t.at+=dt/t.duration)
      const [x,z,range]=t.zoom(u)
      s.x=x;s.z=z;s.range=range
      s.heading=t.from.heading+normalizeAngle(t.to.heading-t.from.heading)*u
      s.pitch=mix(t.from.pitch,t.to.pitch,u)+Math.sin(u*Math.PI)*.23*t.lift
      if(u>=1) {Object.assign(s,t.to);this.travel=undefined}
    }
    if(this.smoothZoom) {
      const {range,point}=this.smoothZoom
      const next=mix(s.range,range,1-Math.exp(-dt*16))
      const f=1-next/s.range
      s.x=mix(s.x,point.x,f); s.z=mix(s.z,point.z,f);s.range=next
      if(Math.abs(range-next)<.001*next) this.smoothZoom=undefined
    }
    const key=(code:string)=>Number(this.keys.has(code))
    if(this.keys.size) {
      const fast=key('ShiftLeft')||key('ShiftRight')
      const d=this.speedKm*dt*(fast?(s.mode==='walk'?3.4:4):1)
      const f=(key('KeyW')-key('KeyS'))*d, r=(key('KeyD')-key('KeyA'))*d
      const up=key('KeyE')-key('KeyQ')
      s.pitch+=(key('ArrowDown')-key('ArrowUp'))*dt
      s.heading+=(key('ArrowRight')-key('ArrowLeft'))*dt*1.25
      const along=f*(s.mode==='fly'?Math.cos(s.pitch):1)
      const dx=r*Math.cos(s.heading)+along*Math.sin(s.heading)
      const dz=r*Math.sin(s.heading)-along*Math.cos(s.heading)
      if(s.mode==='walk'&&this.obstacle&&!this.obstacle(s.x,s.z)) {
        if(!this.obstacle(s.x+dx,s.z))s.x+=dx
        if(!this.obstacle(s.x,s.z+dz))s.z+=dz
      } else {s.x+=dx;s.z+=dz}
      if(s.mode==='fly') s.altitude+=up*d-f*Math.sin(s.pitch)
      else if(s.mode==='map') s.range*=Math.exp(up*dt*(fast?3:1.45))
    }
    s.x=clamp(s.x,0,SIZE);s.z=clamp(s.z,0,SIZE)
    s.heading=normalizeAngle(s.heading)
    s.pitch=clamp(s.pitch,(s.mode==='map'?10:-85)*DEG,89.96*DEG)
    if(this.inset&&s.mode==='map'){s.heading=0;s.pitch=89.96*DEG}
    s.range=clamp(s.range,.006,this.flat?80000:18000)
    const cam=this.camera
    const ground=this.ground
    this.relief=this.exaggerate&&s.mode==='map'?1+(3.7*smooth(6,170,s.range)+12.3*smooth(100,1550,s.range))*smooth(89.94,79,s.pitch/DEG):1
    if (s.mode==='map') {
      this.targetY=ground*this.relief+focusLift(s)
      const dxz=s.range*Math.cos(s.pitch)
      this.eye.set(s.x-Math.sin(s.heading)*dxz, this.targetY+s.range*Math.sin(s.pitch), s.z+Math.cos(s.heading)*dxz)
      const yMin=Math.max(0,this.surface(this.eye.x,this.eye.z))*.001*this.relief+.002
      this.eye.y=Math.max(this.eye.y,yMin)
      cam.fov=40+17*(1-smooth(.6,60,s.range))
      cam.position.copy(this.eye)
      cam.lookAt(s.x,this.targetY,s.z)
    } else {
      const floor=ground+this.minHeight*.001
      s.altitude=s.mode==='walk'?floor:clamp(s.altitude,floor,5000)
      this.eye.set(s.x,s.altitude,s.z)
      cam.fov=65
      cam.position.copy(this.eye)
      cam.rotation.set(-s.pitch,-s.heading,0,'YXZ')
    }
    cam.near=clamp(this.span*.004,.00007,.5)
    cam.far=Math.max(this.span+100,clamp(this.span*22+80,110,36000))
    if(this.flat) {
      const half=this.height*.5*this.screenScale
      cam.rotation.set(-Math.PI*.5,-s.heading,0,'YXZ')
      this.eye.set(s.x,this.targetY+Math.max(.71,s.range),s.z)
      cam.position.copy(this.eye)
      const dx=(this.width/2-this.centreX)*this.screenScale,dy=(this.centreY-this.height/2)*this.screenScale
      cam.projectionMatrix.makeOrthographic(-half*cam.aspect+dx,half*cam.aspect+dx,half+dy,-half+dy,cam.near,cam.far)
      cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert()
    }else cam.updateProjectionMatrix()
    cam.updateMatrixWorld()
    this.matrix.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse)
  }
}
export function isEditing(el:EventTarget|null) {
  return el instanceof Element && !!el.closest('input,textarea,select,[contenteditable],dialog[open]')
}
