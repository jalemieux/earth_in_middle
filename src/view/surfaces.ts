import { CanvasTexture, DataTexture, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping, Texture, TextureLoader } from 'three'
import { random } from '../world/math'
import type { Plan } from '../world/settlement'

const maps=new Map<string,Texture>()
export function sampler(name:string) {
  if(maps.has(name))return maps.get(name)!
  const tex=typeof document==='undefined'?new Texture():new TextureLoader().load('/materials/'+name+'.jpg')
  tex.name=name
  tex.wrapS=tex.wrapT=RepeatWrapping
  tex.anisotropy=4
  tex.magFilter=LinearFilter
  tex.minFilter=LinearMipmapLinearFilter
  maps.set(name,tex)
  return tex
}
export function blank() {
  const t=new DataTexture(new Uint8Array([0,0,0,255]),1,1)
  t.needsUpdate=true
  return t
}
export const districtKm=1.44
/** Paint lanes, cropland, planting beds and contact shade into independent channels. */
export function groundCover(plan:Plan) {
  const size=1536
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=size
  const c=canvas.getContext('2d')!
  c.fillStyle='#000';c.fillRect(0,0,size,size)
  c.translate(size/2,size/2)
  c.scale(size/districtKm/1000,size/districtKm/1000)
  const rng=random(plan.site.seed)
  c.globalCompositeOperation='lighter'
  for(const f of plan.fields) {
    c.save();c.translate(f.x,f.z);c.rotate(f.rotation)
    const g=58+f.crop*164
    c.fillStyle='rgb(0,'+g+',0)'
    c.fillRect(-f.width/2,-f.depth/2,f.width,f.depth)
    c.fillStyle='rgb(0,17,0)'
    for(let i=-f.width/2;i<f.width/2;i+=2)c.fillRect(i,-f.depth/2,.76,f.depth)
    c.restore()
  }
  c.lineJoin='round';c.lineCap='round'
  for(const {points,width} of plan.lanes) {
    c.beginPath()
    for(const p of points)c.lineTo(p.x,p.z)
    c.strokeStyle='rgb(57,0,0)';c.lineWidth=width+1.5;c.stroke()
    c.strokeStyle='rgb(83,0,0)';c.lineWidth=width+.5;c.stroke()
    c.strokeStyle='rgb(115,0,0)';c.lineWidth=width-.25;c.stroke()
  }
  for(const b of plan.buildings) {
    c.save();c.translate(b.x,b.z);c.rotate(-b.yaw)
    const r=b.width*.86
    const shade=c.createRadialGradient(0,0,r*.28,0,0,r)
    shade.addColorStop(0,'#0000ec');shade.addColorStop(1,'#000000')
    c.fillStyle=shade;c.fillRect(-r,-r,2*r,2*r)
    if(!['treehouse','ruin'].includes(b.type)) {
      c.strokeStyle='#f00000';c.lineWidth=1.4+rng()
      c.beginPath();c.moveTo(0,b.depth*.36);c.lineTo(0,b.depth*.65+3);c.lineTo((rng()-.5)*4,b.depth*.78+5);c.stroke()
    }
    c.restore()
  }
  const t=new CanvasTexture(canvas)
  t.flipY=false;t.anisotropy=4
  return t
}
