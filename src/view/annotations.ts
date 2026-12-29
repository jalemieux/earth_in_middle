import { onTerrain, onFoot } from './routeGeometry'
import { paintDirections, type Trail } from './directions'
import { drawOutline } from './outline'
import type { Overlay } from '../world/comparison'
import { travelled, type BookRoute, type Track } from '../world/routes'
import { index, places, regions, type Location } from '../world/catalog'
import { paths, along } from '../world/paths'
import { distance, clamp, DEG, smooth, type Point } from '../world/math'
import { type Navigation } from './navigation'
import { type World } from '../world/terrain'
import { type Layers } from './options'
import { formatDistance } from '../ui/units'

type Rect={x:number;y:number;w:number;h:number}
type Hit=Rect&{id:string}
const intersects=(a:Rect,b:Rect,pad=0)=>a.x+a.w+pad>b.x && a.x<b.x+b.w+pad && a.y+a.h+pad>b.y && a.y<b.y+b.h+pad
const regionalPriority=['region-eriador','region-misty-mountains','region-rohan','region-mordor','region-gondor','region-mirkwood','region-the-shire','region-belegaer','region-rhovanion','region-lothlorien','region-fangorn']
const priority=['hobbiton','rivendell','minas-tirith','mount-doom','erebor','bree','moria','edoras','isengard','grey-havens','caras-galadhon','helms-deep','barad-dur','weathertop','dale','dol-guldur']
function order(list:Location[],keys:string[]) {
  const score=(p:Location)=>keys.includes(p.id)?keys.indexOf(p.id):100*p.rank
  return [...list].sort((a,b)=>score(a)-score(b))
}
const towns=order(places,priority)
const regionsSorted=order(regions,regionalPriority)
const glyph:Record<string,Path2D> = {}
for(const [k,d] of Object.entries({
  tower:'M-5 5h10M-3.5 5l.8-7L-4-3v-3h1.6v1.5h1.6V-6H.8v1.5h1.6V-6H4v3L2.7-2l.8 7M0 5V2',
  peaks:'M-6 4l4.7-9L1-1l2-2 3.3 7H-6Zm3-5 1.7 1.5L0-1',
  village:'M-5.5 0 0-5l5.5 5M-4-1v6h8v-6M-1 5V1h2v4',
  shire:'M-6 4h12M-5 4a5.3 5.3 0 1 1 10 0M-3 4a3.54 3.54 0 1 1 6 0M0 1.5h.1',
  elven:'M0 5V-5M0 1c-4 0-5-3-5-5C-2-4 0-1 0 1Zm0 2c3 0 5-3 5-7C2-3 0 0 0 3Z',
  city:'M-6 5h12M-5 4v-6l2 1v-1l3-4 3 4v1l2-1v6M-2 5V0H2V5M0-2v-1',
  harbour:'M0 4V-2M-5 0c0 5 10 5 10 0M-6 2-5 0l2 1M3 1l2-1 1 2M-2-1h4M-1.5-4a1.5 1.5 0 1 0 3 0a1.5 1.5 0 1 0-3 0',
  cavern:'M-6 5v-9h2v9m8 0v-9h2v9M-6-5H6M-2 5V1a2 2 0 0 1 4 0v4',
  tree:'M0 5v-3M-5 2l2-3h-1l4-5 4 5H3l2 3Z',
  diamond:'M0-4 4 0 0 4-4 0Z'
}))glyph[k]=new Path2D(d)
function symbol(p:Location) {
  if (p.id==='hobbiton') return 'shire'
  if (p.id==='rivendell'||p.id==='caras-galadhon') return 'elven'
  if (['peak','volcano','pass'].includes(p.kind))return 'peaks'
  if (['fort','ruin','gate'].includes(p.kind))return 'tower'
  if (p.kind==='forest')return 'tree'
  if (p.kind==='town')return 'village'
  return p.kind in glyph?p.kind:'diamond'
}
export interface Pin extends Point {name?:string}
export class Annotations {
  private ctx:CanvasRenderingContext2D
  private ratio=1
  private hits:Hit[]=[]
  private zones:Rect[]=[]
  private lastKey=''
  private revision=0
  selected?:Location
  hover=''
  waypoints:Pin[]=[]
  route:Point[]=[]
  trail?:Trail
  overlay?:Overlay
  bookRoutes:BookRoute[]=[]
  progress:Track[]=[]
  byDate=false
  trace?:typeof paths[number]
  cursor?:Point
  measuring=false
  bookmarks:Location[]=[]
  refinement?:Point&{radius:number}
  reserved:Rect[]=[]
  constructor(private canvas:HTMLCanvasElement,private nav:Navigation,private world:World,private layers:Layers) {
    this.ctx=canvas.getContext('2d')!
    this.resize()
    this.fonts()
  }
  private async fonts() {
    await Promise.all(['500 22px Cinzel','500 19px Garamond','italic 25px Garamond','500 14px Inter'].map(v=>document.fonts.load(v)))
    this.invalidate()
  }
  resize(){
    this.ratio=Math.min(2,(window.devicePixelRatio||1)*1.25)
    this.canvas.width=innerWidth*this.ratio;this.canvas.height=innerHeight*this.ratio
    this.ctx.setTransform(this.ratio,0,0,this.ratio,0,0)
    this.invalidate()
  }
  hit(x:number,y:number) {return this.hits.find(h=>intersects({x:x-2,y:y-2,w:4,h:4},h))?.id}
  invalidate(){this.lastKey='';this.revision++}
  private project(p:Point) {
    return this.nav.project(p.x,p.z,this.nav.span<3?this.nav.surface(p.x,p.z):this.world.sampleLevel(p.x,p.z))
  }
  private line(points:Point[],color:string,width:number,outline:string,dash:number[]=[],solid=false) {
    const c=this.ctx
    if(!points.length)return
    const path=new Path2D()
    let down=false
    for (const p of solid?onTerrain(points,this.nav):points) {
      const pos=p&&(solid&&this.nav.flat?this.nav.projectFlat(p):this.project(p))
      if(!pos){down=false;continue}
      if(!down)path.moveTo(pos.x,pos.y)
      else path.lineTo(pos.x,pos.y)
      down=true
    }
    c.setLineDash(dash)
    if (outline) {
      c.lineWidth=width+(solid?2.8:1.3)
      c.strokeStyle=outline
      c.stroke(path)
    }
    c.lineWidth=width;c.strokeStyle=color;c.stroke(path)
    c.setLineDash([])
  }
  private geography() {
    const c=this.ctx,span=this.nav.span
    if(span<7||this.nav.state.mode==='walk')return
    const s=this.nav.state
    const d=this.nav.screenScale*Math.max(this.nav.width,this.nav.height)*1.8
    for(const v of paths) {
      const water=v.category==='river'
      if(!this.layers[water?'rivers':'roads'])continue
      const [xmin,zmin,xmax,zmax]=v.bounds
      if(s.x+d<xmin||s.x-d>xmax||s.z+d<zmin||s.z-d>zmax)continue
      const chosen=v.id===this.selected?.id
      const opacity = (v.rank===3?1-smooth(580,1780,span):v.rank===2?1-smooth(1640,3520,span):1)
      if(!chosen && !opacity)continue
      c.globalAlpha=chosen?1:opacity*smooth(4,18,span)*(water?.85:.9)*(this.bookRoutes.length?.57:1)
      const w=clamp(v.width/this.nav.screenScale,.4,6)+(water?(4-v.rank)*.43:.42+(4-v.rank)*.32)
      if(chosen)this.line(v.points,'#ffe3a2',w+2,'#483829a8')
      else if(water)this.line(v.points,'#6fbbc8',w,'#0e3749aa')
      else this.line(v.points,'#f8d894',w,'#4536268a',[v.rank===1?5:2,3.1])
    }
    c.globalAlpha=1
  }
  private drawIcon(p:Location,x:number,y:number,major:boolean,active:boolean) {
    const c=this.ctx
    c.save()
    c.translate(x,y)
    c.strokeStyle='#f7d99b'
    c.fillStyle='#132326'
    c.lineWidth=1.4
    const r=active?13:major?11:3.6
    if (active) {
      c.beginPath();c.arc(0,0,18,0,Math.PI*2)
      c.strokeStyle='#f7cf77';c.fillStyle='#f1ce7a35';c.fill();c.stroke()
      c.fillStyle='#eac57e'
    }
    c.beginPath();c.arc(0,0,r,0,Math.PI*2)
    c.shadowColor='#0a100f';c.shadowBlur=5;c.shadowOffsetY=1
    c.fill();c.shadowBlur=0;c.shadowOffsetY=0;c.stroke()
    if(major||active) {
      c.strokeStyle=active?'#1d2b26':'#ffe3af'
      c.lineWidth=1.3
      if(active)c.scale(1.22,1.22)
      c.stroke(glyph[symbol(p)])
    } else { c.fillStyle='#fff5cf';c.fill() }
    c.restore()
  }
  private text(text:string,x:number,y:number,fill:string,strength=1) {
    const c=this.ctx
    c.strokeStyle='rgba(14,24,23,.54)'
    c.shadowColor='rgba(5,17,17,.85)'
    c.shadowBlur=4.5*strength;c.shadowOffsetY=1.4
    c.lineWidth=2.35*strength;c.strokeText(text,x,y)
    c.fillStyle=fill
    c.fillText(text,x,y);c.shadowBlur=0;c.shadowOffsetY=0;c.shadowColor='transparent'
  }
  private mayPlace(b:Rect) {
    return b.x>10 && b.y>8 && b.x+b.w<this.nav.width-9 && b.y+b.h<this.nav.height-10 &&
      !this.zones.some(a=>intersects(a,b,3))
  }
  private town(p:Location,forced=false) {
    const span=this.nav.span
    const active=forced||this.hover===p.id
    const mobile=this.nav.width<=660
    const scale=span*(mobile?1.4:1)
    if(this.trail?.stops.some(s=>s&&(s.id===p.id||distance(s,p)<this.nav.screenScale*13)))return
    if(!this.byDate&&this.progress.some(t=>distance(t.position,p)<this.nav.screenScale*21))return
    if(!forced && this.waypoints.some(q=>q.name===p.name))return
    if(!forced && scale>1550 && p.rank===2 && !['weathertop','helms-deep','barad-dur','caras-galadhon','dol-guldur','dol-amroth','carn-dum','umbar','lake-town','rauros','tharbad','iron-hills','sea-of-rhun','sea-of-nurnen'].includes(p.id))return
    const continental=!!this.overlay&&this.nav.flat&&this.nav.screenScale>3.1
    const anchor=continental&&this.nav.screenScale<28&&priority.slice(0,this.nav.screenScale>10?5:10).includes(p.id)
    if(!forced && (p.rank>=5&&scale>.96||p.rank===4 && scale>375 || p.rank===3 && scale>920 || p.rank===2&&scale>2600 ||
      p.rank===1&&scale>5000&&!anchor||this.nav.state.mode==='walk'||span<.65))return
    const pos=this.project(p)
    if(!pos)return
    const {x,y}=pos, c=this.ctx
    if(this.nav.state.mode!=='map' && distance(this.nav.state,p)>span*4+4)return
    if(forced && span<3)return
    const major=!continental&&(p.rank===1 || (p.rank===2&&scale<1080) || scale<225)
    const size=(active?21:major?19:16)-(mobile?2:0)
    c.font='500 '+size+'px Garamond,serif';c.textAlign='left';c.letterSpacing='.2px'
    const w=c.measureText(p.name).width
    const r=forced?17:major?11:4
    const choices=[
      {x:x+r+6,y:y+.5},{x:x-w-r-6,y:y+.5},{x:x-w*.5,y:y-r-size*.72},{x:x-w*.5,y:y+r+size*.7}
    ]
    if(this.waypoints.length)choices.unshift(choices.pop()!)
    const rect=(t:Point2):Rect=>({x:Math.min(t.x-1,x-r),y:Math.min(t.y-size*.57,y-r),w:Math.max(t.x+w+1,x+r)-Math.min(t.x-1,x-r),h:Math.max(t.y+size*.57,y+r)-Math.min(t.y-size*.57,y-r)})
    const chosen=choices.find(k=>this.mayPlace(rect(k)))??(forced?choices[0]:undefined)
    if(!chosen)return
    const box=rect(chosen)
    this.zones.push(box)
    this.hits.push({...box,id:p.id})
    this.drawIcon(p,x,y,major,active)
    this.text(p.name,chosen.x,chosen.y,active?'#ffe09e':'#fff9ec',major?1.2:.98)
  }
  private region(p:Location) {
    const c=this.ctx, span=this.nav.span, mobile=this.nav.width<660, sea=p.kind==='sea'
    const scale=span*(mobile?1.35:1)
    const max=p.rank===1&&this.overlay&&this.nav.flat&&this.nav.screenScale<9.2?15500:p.rank===1?6100:p.rank===2?1800:705
    if(scale>max || span<Math.max(p.rx!,p.rz!)*.38 || span<56 || this.nav.state.mode==='walk')return
    const pos=this.project(p)
    if(!pos)return
    const {x,y}=pos
    const long=p.name.length>12
    const size=(sea?25:p.rank===1?(long?17:21):16)*(mobile?.78:1)
    c.font=(sea?'italic 400 ':'500 ')+size+'px '+(sea?'Garamond':'Cinzel')+',serif'
    c.textAlign='center'
    c.letterSpacing=(long?2.6:sea?3.8:4.3)*(mobile?.6:1)+'px'
    const angle=p.angle!*DEG-this.nav.state.heading
    let a=p.angle?Math.atan2(Math.sin(angle)*Math.sin(this.nav.state.pitch),Math.cos(angle)):0
    if(a>Math.PI/2)a-=Math.PI
    if(a<-Math.PI/2)a+=Math.PI
    const text=sea?p.name:p.name.toUpperCase()
    const w=c.measureText(text).width
    const ow=Math.abs(Math.cos(a))*w+Math.abs(Math.sin(a))*size
    const oh=Math.abs(Math.cos(a))*size+Math.abs(Math.sin(a))*w
    const biases:Record<string,number[][]>={
      'region-mordor':[[-.47,.12],[-.47,.32],[-.37,.38],[-.63,.29]],
      'region-the-shire':[[.14,.52],[-.06,.63],[-.21,-.54]],
      'region-misty-mountains':[[.09,-.29],[.52,-.34],[-.48,-.29]]
    }
    const positions=[[0,0],...(biases[p.id]??[])]
    const k=this.nav.screenScale
    const r=positions.map(([dx,dz])=>({
      x:x-ow/2+(dx*p.rx!*Math.cos(this.nav.state.heading)+dz*p.rz!*Math.sin(this.nav.state.heading))/k,
      y:y-oh/2+(-dx*p.rx!*Math.sin(this.nav.state.heading)+dz*p.rz!*Math.cos(this.nav.state.heading))*Math.sin(this.nav.state.pitch)/k,w:ow,h:oh
    })).find(rect=>this.mayPlace(rect))
    if(!r)return
    this.zones.push(r);this.hits.push({...r,id:p.id})
    const active=this.hover===p.id||this.selected?.id===p.id
    c.save();c.translate(r.x+ow*.5,r.y+oh*.5);c.rotate(a);c.globalAlpha=active?1:.89
    this.text(text,0,0,active?'#ffe099':sea?'#c6e6ed':'#f6ebcb',1.05)
    c.restore()
  }
  private bookLines() {
    const {ctx:c,nav:n}=this
    if(!this.bookRoutes.length||onFoot(n))return
    const single=this.bookRoutes.length===1
    const timed=!!this.progress.length
    // Suppress unrelated map lines under an active journey, and join sampled
    // stretches in screen space so fine paths stay legible at continental scale.
    for(const r of this.bookRoutes) {
      const progress=this.progress.find(s=>s.route===r)
      if(timed&&!progress)continue
      const w=this.trail?3:single?5:3.8
      for(let i=1;i<r.stops.length;i++){
        const stop=r.stops[i]
        if(this.byDate&&progress&&i>progress.leg)break
        if(this.byDate&&r.id==='fellowship'&&i<r.stops.length-2)continue
        const dash=stop.mode==='underground'?[1.6,5]:stop.estimated?[7.5,4.5]:[]
        const future=progress&&progress.km>0&&i>=progress.leg
        if(!this.byDate||!future) {
          c.globalAlpha=this.trail?.81:future?.63:1
          this.line(stop.line,r.color,w,'#132229e0',dash,true)
        }
        if(progress&&i===progress.leg){
          c.globalAlpha=1
          this.line(travelled(progress),r.color,w+.52,'#132229ed',dash,true)
        }
      }
      c.globalAlpha=1
      const markers=single?r.stops:[r.stops[0],r.stops.at(-1)!]
      if(this.byDate)continue
      for(const s of markers) {
        const p=this.project(s.place)
        if(!p)continue
        c.beginPath();c.arc(p.x,p.y,single?3.6:4.6,0,Math.PI*2)
        c.fillStyle=r.color;c.strokeStyle='#152524';c.lineWidth=1.8;c.fill();c.stroke()
      }
    }
  }
  private travelPins() {
    const {ctx:c,nav:n}=this
    if(onFoot(n))return
    for(const t of this.progress) {
      if(this.byDate&&t.finished&&t.route.stops.at(-1)!.day<30)continue
      const pin=this.project(t.position)
      if(pin)this.zones.push({x:pin.x-7,y:pin.y-7,w:14,h:14})
    }
    // Forced endpoint labels can fall back to occupied space. Place them before the moving label.
    if(this.layers.names&&!this.trail&&this.bookRoutes.length===1&&this.nav.span>5&&this.nav.state.mode==='map'){
      const {stops}=this.bookRoutes[0]
      for(const i of [0,stops.length-1]) {
        const p=stops[i].place
        if(p!==this.selected&&this.project(p))this.town(p,!this.overlay||this.nav.screenScale<3.1)
      }
    }
    for(const t of this.progress) {
      if(t.finished&&this.byDate&&t.route.stops.at(-1)!.day<30)continue
      const pos=this.project(t.position)
      if(!pos)continue
      const {x,y}=pos
      c.beginPath();c.arc(x,y,8,0,Math.PI*2)
      c.fillStyle=t.route.color;c.strokeStyle='#122127';c.lineWidth=2.2;c.fill();c.stroke()
      c.beginPath();c.arc(x,y,3,0,Math.PI*2);c.fillStyle='#14272a';c.fill()
      c.font='600 12px Inter';c.textAlign='center';c.letterSpacing='0px'
      const arrived=distance(t.position,t.route.stops[t.index].place)<n.screenScale*20
      const text=this.byDate||!arrived?t.route.name:t.route.stops[t.index].place.name
      const w=c.measureText(text).width+22
      const positions=[[0,-40],[0,15],[w*.59+7,-12],[-w*.59-7,-12],[0,-68],[0,46],[0,-94]]
      const box=positions.map(([a,b])=>({x:x+a-w*.5,y:y+b,w,h:24})).find(v=>this.mayPlace(v))
      if(!box)continue
      c.beginPath();c.moveTo(x,y);c.lineTo(box.x+w*.5,box.y+12)
      c.lineWidth=1.2;c.strokeStyle=t.route.color;c.stroke()
      this.zones.push(box)
      c.beginPath();c.roundRect(box.x,box.y,w,24,7)
      c.fillStyle='#102124ef';c.fill();c.stroke()
      c.fillStyle=t.route.color;c.fillText(text,box.x+w*.5,box.y+12)
    }
  }
  private measurements() {
    const c=this.ctx
    const m=this.waypoints
    if(this.refinement&&this.nav.span>this.refinement.radius*.24) {
      const p=this.refinement
      const loop=Array.from({length:97},(_,i)=>({x:p.x+p.radius*Math.cos(i*Math.PI/48),z:p.z+p.radius*Math.sin(i*Math.PI/48)}))
      this.line(loop,'#ffe3a7',2,'#352611a5',[7,4])
    }
    if(this.route.length) this.line(this.route,'#ffcc72',2.8,'#2e190ab3',[],true)
    if(!m.length)return
    const res=Math.max(.01,this.nav.span/230)
    this.line(this.trace?.points??along(m,Math.max(res,distance(m[0],m.at(-1)!)/2000,.3)),'#ffcf70',2.6,'#30250acc',[],true)
    if(this.measuring && this.cursor) {
      const last=m.at(-1)!
      this.line(along([last,this.cursor],Math.max(res,distance(last,this.cursor)/200)),'#ffe0a4',1.8,'#1c180ea3',[6,6])
    }
    m.forEach((p,i)=>{
      const pos=this.project(p)
      if(!pos)return
      const {x,y}=pos
      c.beginPath();c.arc(x,y,11,0,Math.PI*2)
      c.lineWidth=2;c.strokeStyle='#1d241f';c.fillStyle='#ffda88';c.fill();c.stroke()
      c.fillStyle='#1d241f';c.font='600 12px Inter';c.textAlign='center'
      c.letterSpacing='0px';c.fillText(String(i+1),x,y+.5)
      if(p.name&&m.length<=10){
        c.font='500 18px Garamond';this.text(p.name,x,y+25,'#fff3d6')
        c.font='600 12px Inter'
      }
      if(i && !this.trace && m.length<12) {
        const a=this.project(m[i-1])
        if(!a||Math.hypot(x-a.x,y-a.y)<124)return
        const label=formatDistance(distance(p,m[i-1]),this.layers.miles,true)
        const w=c.measureText(label).width+16
        const cx=(x+a.x)/2,cy=(y+a.y)/2-23
        c.beginPath();c.roundRect(cx-w/2,cy-11,w,22,6)
        c.fillStyle='#1d302cf2';c.fill()
        c.fillStyle='#ffdf9f';c.fillText(label,cx,cy+.6)
      }
    })
  }
  draw() {
    const n=this.nav
    const key=[...n.camera.matrixWorld.elements,n.camera.fov,n.relief,n.span,this.revision,this.hover,this.selected?.id,this.world.loaded].join(',')
    if(this.lastKey===key)return
    this.lastKey=key
    const c=this.ctx
    c.clearRect(0,0,n.width,n.height)
    c.lineJoin='round';c.lineCap='round';c.textBaseline='middle'
    this.hits=[];this.zones=[...this.reserved]
    this.geography()
    if(this.overlay){
      drawOutline(c,n,this.overlay)
      const p=this.overlay.placing?n.project(this.overlay.x,this.overlay.z,0):undefined
      if(p)this.zones.push({x:p.x-17,y:p.y-17,w:34,h:34})
    }
    this.bookLines()
    this.travelPins()
    if(this.trail)paintDirections(c,n,this.trail,p=>n.flat?n.projectFlat(p):this.project(p),v=>this.mayPlace(v),this.zones)
    if(this.selected && this.layers.names && !this.selected.rx)this.town(this.selected,true)
    if(this.layers.names) {
      for(const p of this.bookmarks)if(!index.has(p.id))this.town(p)
      for(const p of towns)if(p.rank===1&&p!==this.selected)this.town(p)
    }
    if(this.layers.regions)for(const p of regionsSorted)this.region(p)
    if(this.layers.names)for(const p of towns)if(p.rank>1 && p!==this.selected)this.town(p)
    this.measurements()
  }
}
interface Point2 {x:number;y:number}
