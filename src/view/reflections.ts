import {
  Color, Matrix4, PerspectiveCamera, Plane, Vector3, WebGLRenderTarget,
  type Light, type Scene, type Texture, type WebGLRenderer,
} from 'three'
import { smooth } from '../world/math'
import type { Districts } from './districts'
import type { Navigation } from './navigation'
import type { Layers } from './options'

/** Reflect the buildings, sails and boat hulls in a small off-screen pass.
 * Geometry below the water plane gets clipped. Sky colour and moving waves
 * are handled by the main terrain shader. Everything outside the local
 * district stays out of this pass, including the terrain that samples it. */
export class Reflections {
  readonly uniforms={
    portMap:{value:null as Texture|null},
    portView:{value:new Matrix4()},
    portLevel:{value:0},
    portAmount:{value:0}
  }
  private target?:WebGLRenderTarget
  private camera=new PerspectiveCamera()
  private clipping=new Plane(new Vector3(0,1,0),0)
  private direction=new Vector3()
  private back=new Color()
  private translate=new Matrix4()
  private last=''
  private drawn=0
  private revision=-1
  update(r:WebGLRenderer,scene:Scene,n:Navigation,d:Districts,layers:Layers,now:number) {
    const u=this.uniforms,port=d.plan?.port
    u.portAmount.value=0
    if(!port||!layers.structures||n.flat||n.span>1.12||layers.style||layers.quality<.83)return
    const eye=n.camera.position
    const level=d.group.position.y+port.tide/1000
    if(eye.y<=level+.00005)return
    u.portAmount.value=1-smooth(.44,1.12,n.span)
    const key=[d.revision,...n.matrix.elements,layers.hours,layers.people].join(',')
    if(key===this.last&&now-this.drawn<160)return
    this.last=key;this.drawn=now
    if(this.revision!==d.revision){
      d.group.traverse(obj=>obj.layers.enable(1))
      for(const obj of scene.children)if((obj as Light).isLight)obj.layers.enable(1)
      this.revision=d.revision
    }
    const cam=this.camera
    cam.layers.set(1)
    cam.copy(n.camera,false)
    cam.layers.set(1)
    cam.position.y=2*level-eye.y
    cam.up.setFromMatrixColumn(n.camera.matrixWorld,1)
    cam.up.x*=-1;cam.up.z*=-1
    n.camera.getWorldDirection(this.direction)
    this.direction.y*=-1
    cam.lookAt(this.direction.add(cam.position))
    cam.updateMatrixWorld()
    u.portView.value.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse)
      .multiply(this.translate.makeTranslation(eye.x,eye.y,eye.z))
    u.portLevel.value=level-eye.y
    const width=layers.quality>1?1024:640
    const height=Math.ceil(width/Math.max(.68,cam.aspect))
    if(!this.target)this.target=new WebGLRenderTarget(width,height)
    else if(this.target.width!==width||this.target.height!==height)this.target.setSize(width,height)
    const prev=r.getRenderTarget(),alpha=r.getClearAlpha(),planes=r.clippingPlanes,shadow=r.shadowMap.autoUpdate
    r.getClearColor(this.back)
    this.clipping.constant=-level
    try {
      r.clippingPlanes=[this.clipping]
      r.shadowMap.autoUpdate=false
      r.setRenderTarget(this.target)
      r.setClearColor(0,0)
      r.render(scene,cam)
      u.portMap.value=this.target.texture
    }finally{
      r.setRenderTarget(prev)
      r.setClearColor(this.back,alpha)
      r.shadowMap.autoUpdate=shadow
      r.clippingPlanes=planes
    }
  }
}
