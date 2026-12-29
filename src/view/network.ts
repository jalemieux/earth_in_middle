import { cropTypes,farms } from '../world/countryside'
import { CanvasTexture, Vector4 } from 'three'
import { network, spring, type Segment } from '../world/network'
import { blank } from './surfaces'
import { type World } from '../world/terrain'
import { type Navigation } from './navigation'
import { type Layers } from './options'

/** A camera-centred texture is only a fast lookup of the underlying line work.
 * It follows the terrain through every scale, including below the label layer. */
export class GroundNetwork {
  map={value:blank() as import('three').Texture}
  rect={value:new Vector4()}
  private key=''
  private canvas=document.createElement('canvas')
  private empty=blank()
  private tex:CanvasTexture
  constructor(){
    this.canvas.width=this.canvas.height=2048
    this.tex=new CanvasTexture(this.canvas)
    this.tex.flipY=false
    this.tex.anisotropy=4
    this.map.value=this.empty
  }
  update(nav:Navigation,world:World,layers:Layers) {
    const span=nav.span
    if(span>32||(!layers.structures&&!layers.roads&&!layers.rivers)) {
      this.key='';this.map.value=this.empty
      return
    }
    const width=span<.36?2:span<1.2?6:span<4?16:span<12?44:96
    const step=width*.18
    const x=Math.round(nav.state.x/step)*step,z=Math.round(nav.state.z/step)*step
    this.rect.value.set(nav.camera.position.x-x,nav.camera.position.z-z,width,1/width)
    const key=[x,z,width,world.version,world.resolution({x,z}),layers.roads,layers.rivers,layers.structures].join()
    if(key===this.key)return
    this.key=key
    const segments=network(x,z,width*.5)
    for(const s of world.sites) {
      if(Math.abs(s.x-x)>width*.5+1||Math.abs(s.z-z)>width*.5+1)continue
      for(const v of spring(s))segments.add(v)
    }
    const region=layers.structures?farms(world,x,z,width*.5):[]
    if(!segments.size&&!region.length){this.map.value=this.empty;return}
    const c=this.canvas.getContext('2d')!,n=this.canvas.width,scale=n/width
    c.setTransform(1,0,0,1,0,0)
    c.globalCompositeOperation='source-over'
    c.fillStyle='#000';c.fillRect(0,0,n,n)
    c.translate(n/2,n/2)
    c.lineCap=c.lineJoin='round'
    // Separate colors preserve the road across a ford. The green channel is a bank mask.
    c.globalCompositeOperation='lighten'
    const draw=(s:Segment,extra:number,color:string)=>{
      const {a,b,w0,w1}=s
      const w=(w0+w1)*scale
      c.strokeStyle=color
      c.lineWidth=Math.max(1.25,w+extra*scale)
      c.beginPath()
      c.moveTo((a.x-x)*scale,(a.z-z)*scale)
      c.lineTo((b.x-x)*scale,(b.z-z)*scale)
      c.stroke()
    }
    for(const s of segments) {
      if(s.river&&layers.rivers) {
        draw(s,.003+Math.min(.029,(s.w0+s.w1)*.27),'#00ff00')
        draw(s,0,'#0000ff')
      }else if(!s.river&&layers.roads)draw(s,0,'#ff0000')
    }
    // The alpha channel stores a crop code, leaving the independent
    // red road and blue water channels intact even along a field margin.
    if(region.length){
      c.globalCompositeOperation='destination-out'
      for(const farm of region)for(const {crop,corners} of farm.plots){
        c.beginPath()
        for(const p of corners)c.lineTo((p.x-x)*scale,(p.z-z)*scale)
        c.closePath()
        c.fillStyle='rgba(0,0,0,'+(cropTypes.indexOf(crop)+1)/7+')'
        c.fill()
      }
      if(layers.roads){
        c.globalCompositeOperation='lighten'
        for(const {track,id} of region)if(track.length>1)draw({a:track[0],b:track[1],w0:.00165,w1:.00165,river:false,id},0,'#ff0000')
      }
    }
    this.map.value=this.tex
    this.tex.needsUpdate=true
  }
}
