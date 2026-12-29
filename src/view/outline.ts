import { SIZE } from '../world/catalog'
import { outlinePoints, type Overlay } from '../world/comparison'
import { type Point } from '../world/math'
import type { Navigation } from './navigation'

/** Draw at the same km scale as the terrain. Outside the mapped area keep the
 * full silhouette on a plain field instead of showing reflected border tiles. */
export function drawOutline(c:CanvasRenderingContext2D,n:Navigation,o:Overlay) {
  if(n.state.mode!=='map'||!o.placing&&n.span<Math.max(o.outline.width,o.outline.height)*.035)return
  const m=n.matrix.elements
  function append(path:Path2D,ring:Point[]) {
    // Clip polygons in homogeneous coordinates. The horizon may cross a
    // pinned outline as the user tilts the map or flies down into the scene.
    let first=true
    const add=(x:number,y:number,w:number)=>{
      const sx=(1+x/w)*n.width*.5,sy=(1-y/w)*n.height*.5
      if(first)path.moveTo(sx,sy)
      else path.lineTo(sx,sy)
      first=false
    }
    const clip=n.flat?0:Math.max(.001,n.span*.01)
    let lastX=0,lastY=0,lastW=0
    for(let i=-1;i<ring.length;i++) {
      const {x,z}=ring[i<0?ring.length-1:i]
      const u=m[0]*x+m[8]*z+m[12],v=m[1]*x+m[9]*z+m[13],w=m[3]*x+m[11]*z+m[15]
      if(i>=0) {
        if((w>clip)!==(lastW>clip)){
          const t=(clip-lastW)/(w-lastW)
          add(lastX+(u-lastX)*t,lastY+(v-lastY)*t,clip)
        }
        if(w>clip)add(u,v,w)
      }
      lastX=u;lastY=v;lastW=w
    }
    if(!first)path.closePath()
  }
  c.save()
  if(n.flat){
    const margin=new Path2D()
    append(margin,[{x:0,z:0},{x:SIZE,z:0},{x:SIZE,z:SIZE},{x:0,z:SIZE}])
    c.strokeStyle='#c8d6cba3';c.lineWidth=2;c.stroke(margin)
    margin.rect(-1,-1,n.width+2,n.height+2)
    c.fillStyle='#102228'
    c.fill(margin,'evenodd')
  }
  const path=new Path2D()
  for(const ring of outlinePoints(o))append(path,ring)
  c.fillStyle=o.color
  c.globalAlpha=o.opacity*.01
  c.fill(path,'evenodd')
  c.globalAlpha=1
  c.lineWidth=4.2;c.strokeStyle='#052128c9';c.stroke(path)
  c.lineWidth=2.1;c.strokeStyle=o.color;c.stroke(path)
  if(o.placing&&n.flat){
    const p=n.project(o.x,o.z,0)
    if(p) {
      c.translate(p.x,p.y)
      c.lineWidth=1.55
      c.beginPath();c.arc(0,0,15,0,Math.PI*2)
      c.fillStyle='#0b232bdf';c.fill();c.stroke()
      for(let i=0;i<4;i++){
        c.beginPath();c.moveTo(0,0);c.lineTo(0,-8)
        c.moveTo(-3,-5);c.lineTo(0,-8);c.lineTo(3,-5);c.stroke()
        c.rotate(Math.PI*.5)
      }
    }
  }
  c.restore()
}
