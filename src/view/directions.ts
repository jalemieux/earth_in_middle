import { onFoot, onTerrain } from './routeGeometry'
import type { Navigation } from './navigation'
import { type Directions, type Section, type Stop, routePoint } from '../world/routing/types'
import { distance, type Point } from '../world/math'

type Rect={x:number;y:number;w:number;h:number}
type Screen={x:number;y:number}
export interface Trail {
  stops:(Stop|null)[]
  result?:Directions
  progress?:number
  selected?:number
  grabbing?:number
}
export const trailBlue='#73e4fc',trailGold='#f7ce7c',trailWhite='#fdf4df'
export function sectionColor(part:Section) {
  return part.kind==='passage'?'#e6aeff':part.kind==='footpath'?trailGold:part.kind==='ferry'?'#8ebafb':part.estimated?'#e4e2a9':trailBlue
}
export function paintDirections(c:CanvasRenderingContext2D,n:Navigation,t:Trail,
  project:(p:Point)=>Screen|undefined,free:(r:Rect)=>boolean,zones:Rect[]) {
  if(onFoot(n))return
  c.save()
  const route=t.result
  c.font='600 12px Inter';c.letterSpacing='0px';c.textAlign='center'
  if(route) {
    const line=(points:Point[],color:string,dash:number[],bold:boolean,arrows:boolean)=>{
      const shape=new Path2D()
      let prior:Screen|undefined,gap=67
      const chevrons:[number,number,number][]=[]
      for(const a of n.flat?points:onTerrain(points,n)){
        const p=a&&project(a)
        if(!p){prior=undefined;continue}
        if(prior){
          // Clip before drawing dashed lines and chevrons. At village
          // scale a single continental segment can span millions of pixels.
          const dx=p.x-prior.x,dy=p.y-prior.y,d=Math.hypot(dx,dy)
          let start=0,end=1
          if(dx){start=Math.max(start,((dx>0?-16:n.width+16)-prior.x)/dx);end=Math.min(end,((dx>0?n.width+16:-16)-prior.x)/dx)}
          else if(p.x< -16||p.x>n.width+16)end=-1
          if(dy){start=Math.max(start,((dy>0?-16:n.height+16)-prior.y)/dy);end=Math.min(end,((dy>0?n.height+16:-16)-prior.y)/dy)}
          else if(p.y< -16||p.y>n.height+16)end=-1
          if(end>=start&&d>0){
            if(start>0)shape.moveTo(prior.x+dx*start,prior.y+dy*start)
            shape.lineTo(prior.x+dx*end,prior.y+dy*end)
            if(arrows){
              const from=gap+121*Math.max(0,Math.ceil((d*start-gap)/121))
              for(let u=from;u<d*end;u+=121)
                chevrons.push([prior.x+dx*u/d,prior.y+dy*u/d,Math.atan2(dy,dx)])
            }
          }
          if(arrows)gap=((gap-d)%121+121)%121
        }else shape.moveTo(p.x,p.y)
        prior=p
      }
      c.lineWidth=bold?11.2:9.3;c.strokeStyle='#08202de3';c.stroke(shape)
      c.setLineDash(dash)
      c.lineWidth=bold?7.2:5.6;c.strokeStyle=color;c.stroke(shape)
      c.setLineDash([])
      for(const [x,y,a] of chevrons) {
        c.save();c.translate(x,y);c.rotate(a)
        c.beginPath();c.moveTo(-3,-4);c.lineTo(2.5,0);c.lineTo(-3,4)
        c.lineWidth=4;c.strokeStyle='#062733';c.stroke()
        c.lineWidth=2;c.strokeStyle='#fffbdc';c.stroke()
        c.restore()
      }
    }
    route.sections.forEach((part,i)=>{
      const past=t.progress!==undefined&&part.end<t.progress
      const broken=part.kind==='footpath'||part.kind==='passage'||part.kind==='ferry'||part.estimated===true
      const color=sectionColor(part)
      c.globalAlpha=t.selected!==undefined&&t.selected!==i?.65:1
      const pts=part.points
      line(pts,past?trailWhite:color,broken?(part.kind==='passage'?[3,5]:[9,6]):[],t.selected===i,!broken)
    })
    c.globalAlpha=1
    for(let i=1;i<route.sections.length;i++){
      const s=route.sections[i],p=project(s.points[0])
      if(!p)continue
      c.beginPath();c.arc(p.x,p.y,4.3,0,Math.PI*2)
      c.lineWidth=2;c.strokeStyle='#0d2e36';c.fillStyle=trailWhite;c.fill();c.stroke()
    }
    if(t.progress!==undefined){
      const current=routePoint(route,t.progress)
      const pos=project(current)
      if(pos){
        const {x,y}=pos
        const active=route.sections.find(v=>v.end>=t.progress!)??route.sections.at(-1)!
        const partial:Point[]=[]
        for(const p of route.samples)if(p.at>=active.start-.00001&&p.at<=t.progress+.00001)partial.push(p)
        partial.push(current)
        line(partial,trailWhite,[],false,false)
        c.beginPath();c.arc(x,y,17,0,Math.PI*2);c.fillStyle='#6fdbff55';c.fill()
        c.beginPath();c.arc(x,y,8.8,0,Math.PI*2);c.fillStyle='#1687bb';c.fill()
        c.lineWidth=2.7;c.strokeStyle=trailWhite;c.stroke()
        c.beginPath();c.arc(x,y,2.3,0,Math.PI*2);c.fillStyle=trailWhite;c.fill()
        zones.push({x:x-12,y:y-12,w:24,h:24})
      }
    }
  }
  for(const [i,p] of t.stops.entries()){
    if(!p)continue
    const pos=project(p)
    if(!pos)continue
    if(t.progress!==undefined&&route&&distance(p,routePoint(route,t.progress))<n.screenScale*17)continue
    const {x,y}=pos
    const dest=i===t.stops.length-1
    const tint=i===0?trailBlue:dest?trailGold:trailWhite
    c.save();c.translate(x,y)
    if(t.grabbing===i) {
      c.beginPath();c.arc(0,0,24,0,Math.PI*2);c.fillStyle=tint+'50';c.fill()
    }
    c.strokeStyle='#091f27';c.lineWidth=2.5;c.fillStyle=tint
    if(dest) {
      c.beginPath();c.moveTo(0,1);c.bezierCurveTo(-2,-2,-11,-10,-11,-17)
      c.arc(0,-17,11,Math.PI,Math.PI*2);c.bezierCurveTo(11,-10,2,-2,0,1)
      c.fill();c.stroke()
      c.beginPath();c.arc(0,-17,4,0,Math.PI*2);c.fillStyle='#18272a';c.fill()
    }else{
      c.beginPath();c.arc(0,0,i?10.2:8.7,0,Math.PI*2);c.fill();c.stroke()
      c.fillStyle='#0a2730'
      if(i)c.fillText(String(i),0,0)
      else{c.beginPath();c.arc(0,0,4,0,Math.PI*2);c.fill()}
    }
    c.restore()
    zones.push({x:x-12,y:y-(dest?29:12),w:24,h:dest?31:24})
    const label=p.name,w=c.measureText(label).width+21
    const top=dest?-61:-45
    const box=[[0,top],[0,18],[w*.5+19,-14],[-w*.5-19,-14]].map(([dx,dy])=>({x:x+dx-w/2,y:y+dy,w,h:26})).find(free)
    if(!box)continue
    c.beginPath();c.roundRect(box.x,box.y,w,26,8)
    c.fillStyle='#0a2028f5';c.strokeStyle=tint;c.lineWidth=1.15;c.fill();c.stroke()
    c.fillStyle=tint;c.fillText(label,box.x+w*.5,box.y+13)
    zones.push(box)
  }
  c.restore()
}
