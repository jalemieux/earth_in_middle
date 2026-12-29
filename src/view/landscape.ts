import { Reflections } from './reflections'
import {
  BackSide, Box3, BufferAttribute, BufferGeometry, Color, DataTexture,
  DirectionalLight, DoubleSide, FogExp2, Frustum, Group, HemisphereLight,
  LinearFilter, Matrix4, DepthTexture, LessEqualCompare, LinearMipmapLinearFilter, Mesh, MirroredRepeatWrapping,
  RepeatWrapping, Scene, ShaderMaterial, SphereGeometry, Texture, TextureLoader, Vector3, Vector4,
} from 'three'
import { GroundNetwork } from './network'
import { blank, districtKm, sampler } from './surfaces'
import { lakeSurface } from '../world/lakes'
import { getPlace, SIZE } from '../world/catalog'
import { clamp, mix, noise, random, smooth } from '../world/math'
import { World, levels, type Tile } from '../world/terrain'
import { type Navigation } from './navigation'
import { type Layers } from './options'
import { terrainVS, terrainFS, skyVS, skyFS } from './shaders'

const wasteland=['black-gate','barad-dur','mount-doom','minas-morgul','cirith-ungol','isenmouthe'].map(getPlace)

function texture(t:Texture) {
  t.wrapS=t.wrapT=MirroredRepeatWrapping
  t.flipY=false
  t.generateMipmaps=true
  t.minFilter=LinearMipmapLinearFilter
  t.magFilter=LinearFilter
  t.anisotropy=4
  t.needsUpdate=true
  return t
}
function noiseTexture() {
  const n=512, data=new Uint8Array(n*n*4), rng=random(91)
  for(let y=0;y<n;y++) for(let x=0;x<n;x++) {
    const i=(y*n+x)*4
    let v=0
    // Periodic multi-octave noise with a continuous join and independent grain.
    for(let step=64;step>=1;step/=2) {
      const u=x/n,w=y/n,k=n/step
      const a=Math.min(1,u*k), b=Math.min(1,w*k)
      const i0=x/step, j0=y/step
      const s=91+step
      v+=Math.pow(step/64,.61)*mix(
        mix(noise(i0+k,j0+k,s),noise(i0,j0+k,s),a),
        mix(noise(i0+k,j0,s),noise(i0,j0,s),a),b)
    }
    data[i]=rng()*256;data[i+1]=clamp(.5+v*.61)*255;data[i+2]=rng()*256;data[i+3]=255
  }
  const t=texture(new DataTexture(data,n,n))
  t.wrapS=t.wrapT=RepeatWrapping
  return t
}

const GRID=40
const EDGE=(GRID+1)**2
const count=EDGE+4*(GRID+1)
const cells:number[]=[]
for(let z=0;z<GRID;z++) for(let x=0;x<GRID;x++) {
  const i=z*(GRID+1)+x,j=i+GRID+1
  cells.push(i,j,i+1,i+1,j,j+1)
}
function rim(edge:number, n:number) {
  switch(edge) {
    case 0: return n
    case 1: return n*(GRID+1)+GRID
    case 2: return EDGE-n-1
    default:return (GRID-n)*(GRID+1)
  }
}
for(let e=0;e<4;e++) for(let n=0;n<GRID;n++) {
  const i=rim(e,n),j=rim(e,n+1),k=EDGE+e*(GRID+1)+n
  cells.push(i,j,k,k,j,k+1)
}
const indices=new Uint16Array(cells)

interface Chunk { x:number;z:number;size:number;mesh:Mesh<BufferGeometry,ShaderMaterial>;used:number;dirty:boolean }
function mirror(x:number) {
  return x<0?-x:x>SIZE?2*SIZE-x:x
}
function makeGeometry(world:World,x:number,z:number,size:number) {
  const step=size/GRID
  const heights=world.sampler(x,z,size,step)
  const pos=new Float32Array(count*3), metres=new Float32Array(count)
  const normals=new Float32Array(count*3), shore=new Float32Array(count)
  const skirt=Math.min(4,step*.95+Math.min(.4,step*1.3))
  for(let j=0;j<=GRID;j++) for(let i=0;i<=GRID;i++) {
    const k=j*(GRID+1)+i,dx=i*step,dz=j*step
    const wx=x+dx,wz=z+dz
    const overscan=Math.max(0,-wx,-wz,wx-SIZE,wz-SIZE)
    const h=heights(mirror(wx),mirror(wz))*(1-smooth(0,460,overscan))
    pos[k*3]=dx;pos[k*3+1]=Math.max(0,h)*.001;pos[k*3+2]=dz
    metres[k]=h
    shore[k]=lakeSurface(wx,wz,h)?-1:h>0?Math.min(h,1):h
  }
  // Neighbours are sampled from the same height function across both sides
  // of a tile edge. Skirts hide the sub-pixel gaps between different LODs.
  const y=(i:number,j:number)=>i>=0&&i<=GRID&&j>=0&&j<=GRID?
    pos[(j*(GRID+1)+i)*3+1]:Math.max(0,heights(mirror(x+i*step),mirror(z+j*step))*.001)
  for(let j=0;j<=GRID;j++) for(let i=0;i<=GRID;i++) {
    const k=(j*(GRID+1)+i)*3
    normals[k]=(y(i-1,j)-y(i+1,j))/(2*step)
    normals[k+1]=1
    normals[k+2]=(y(i,j-1)-y(i,j+1))/(2*step)
  }
  for(let e=0;e<4;e++) for(let n=0;n<=GRID;n++) {
    const a=rim(e,n),b=EDGE+e*(GRID+1)+n
    pos[3*b]=pos[3*a];pos[3*b+1]=pos[3*a+1]-skirt;pos[3*b+2]=pos[3*a+2]
    metres[b]=metres[a];shore[b]=shore[a]
    for(let i=0;i<3;i++)normals[3*b+i]=normals[3*a+i]
  }
  const g=new BufferGeometry()
  g.setAttribute('position',new BufferAttribute(pos,3))
  g.setAttribute('meters',new BufferAttribute(metres,1))
  g.setAttribute('normal',new BufferAttribute(normals,3))
  g.setAttribute('shore',new BufferAttribute(shore,1))
  g.setIndex(new BufferAttribute(indices,1))
  return g
}
export class Landscape {
  group=new Group()
  readonly reflections=new Reflections()
  readonly sun=new DirectionalLight(0xffefdd,2.3)
  readonly skyLight=new HemisphereLight(0xe2efff,0xdbcbac,1.7)
  private box=new Box3()
  private frustum=new Frustum()
  private frame=0
  private tiles=new Map<string,Chunk>()
  private material:ShaderMaterial
  private uniforms
  private network=new GroundNetwork()
  private focus=''
  private viewKey=''
  private rev=0
  detailReady=false
  error=''
  constructor(private scene:Scene,private world:World,private nav:Navigation,overview:Texture,atlasUrl='/world/atlas.webp') {
    const climate=texture(new DataTexture(world.fields,2016,2016))
    const empty=blank()
    const emptyDepth=new DepthTexture(1,1)
    emptyDepth.compareFunction=LessEqualCompare
    this.uniforms={
      ...this.reflections.uniforms,
      sunDepth:{value:emptyDepth as Texture},shadeActive:{value:0},sunSpace:{value:new Matrix4()},
      routes:this.network.map,networkRect:this.network.rect,localEye:{value:new Vector4()},
      cropSpan:{value:districtKm},paved:{value:0},localLayers:{value:new Vector3()},
      landUse:{value:empty as Texture},grassMap:{value:sampler('grass_ground')},grassNorm:{value:sampler('grass_ground-normal')},
      rockMap:{value:sampler('dark_rock_02')},rockNorm:{value:sampler('dark_rock_02-normal')},
      boulderMap:{value:sampler('rocky_terrain_02')},snowMap:{value:sampler('snow_02')},
      pathMap:{value:sampler('brown_mud_dry')},stoneMap:{value:sampler('grassy_cobblestone')},
      atlas:{value:texture(overview)},detailTex:{value:noiseTexture()},climate:{value:climate},
      extent:{value:SIZE},span:{value:1500},day:{value:1},time:{value:0},air:{value:.0002},lightWarmth:{value:0},
      cinder:{value:0},sun:{value:new Vector3()},haze:{value:new Vector3()},clouds:{value:1},
      mapStyle:{value:0},contour:{value:0},site:{value:new Vector4()},rockGrass:{value:new Vector3(.4,.5,.2)}
    }
    this.material=new ShaderMaterial({uniforms:this.uniforms,vertexShader:terrainVS,fragmentShader:terrainFS,side:DoubleSide})
    this.sun.castShadow=true
    this.sun.shadow.mapSize.set(2048,2048)
    this.sun.shadow.bias=-.00004
    this.sun.shadow.normalBias=.00045
    this.sun.shadow.autoUpdate=false
    this.sun.shadow.needsUpdate=true
    this.material.onBeforeRender=()=>{
      if(this.sun.shadow.map?.depthTexture){
        this.uniforms.sunDepth.value=this.sun.shadow.map.depthTexture
      }
    }
    const sky=new Mesh(new SphereGeometry(10,32,18),new ShaderMaterial({
      side:BackSide,depthWrite:false,depthTest:false,uniforms:this.uniforms,vertexShader:skyVS,fragmentShader:skyFS
    }))
    sky.frustumCulled=false;sky.renderOrder=-100
    this.scene.add(this.group,this.sun,this.skyLight,sky)
    this.scene.fog=new FogExp2(0xb4cde1,.001)
    this.world.onTile=t=>this.invalidate(t)
    new TextureLoader().load(atlasUrl,t=>{
      this.uniforms.atlas.value=texture(t)
      overview.dispose()
      this.detailReady=true
    },undefined,()=>this.error='Detailed colour layer unavailable')
  }
  invalidate(tile?:Tile) {
    this.viewKey=''
    for(const t of this.tiles.values()) {
      if(!tile) {t.dirty=true;continue}
      const size=SIZE/levels[tile.level].tiles
      const x=tile.col*size,z=tile.row*size
      if (t.size/GRID<(tile.level===2?.38:1.76) && t.x<=x+size && t.z<=z+size && t.x+t.size>=x && t.z+t.size>=z) t.dirty=true
    }
  }
  preload() {
    const {state:s,span}=this.nav
    const level=span>365 ? 0 : span>90?1:2
    if(!level || this.nav.isTravelling) {this.focus='';return}
    const bucket=level===2?27:105
    const key=[level,Math.round(s.x/bucket),Math.round(s.z/bucket)].join('/')
    if(key===this.focus)return
    this.focus=key
    this.world.focus(s,1,300).then(async()=>{
      if(level===2 && this.focus===key) await this.world.focus(s,2,92)
      this.world.trim()
    }).catch(()=>{this.error='Regional tiles could not load. Showing the overview.';this.focus=''})
  }
  private visit(x:number,z:number,size:number,quality:number) {
    const cam=this.nav.camera.position
    const span=this.nav.span
    const dx=Math.max(x-cam.x,0,cam.x-x-size),dz=Math.max(z-cam.z,0,cam.z-z-size)
    const horizontal=Math.sqrt(dx*dx+dz*dz)
    const range=Math.max(horizontal,span*.72)
    if(horizontal>this.nav.camera.far) return
    this.box.min.set(x,-.05,z)
    this.box.max.set(x+size,5.3*this.nav.relief,z+size)
    if(!this.frustum.intersectsBox(this.box))return
    const local=smooth(.1,16,span)
    const threshold=mix(.57,.259,local)/quality
    if(size>Math.max(.0075,range*threshold) && size>.00763) {
      const half=size*.5
      this.visit(x,z,half,quality)
      this.visit(x+half,z,half,quality)
      this.visit(x,z+half,half,quality)
      this.visit(x+half,z+half,half,quality)
      return
    }
    const key=x+','+z+','+size
    let t=this.tiles.get(key)
    if(!t) {
      const mesh=new Mesh(makeGeometry(this.world,x,z,size),this.material)
      mesh.position.set(x,0,z)
      this.group.add(mesh)
      t={mesh,x,z,size,used:this.frame,dirty:false}
      this.tiles.set(key,t)
    } else if(t.dirty) {
      t.mesh.geometry.dispose()
      t.mesh.geometry=makeGeometry(this.world,x,z,size)
      t.dirty=false
    }
    t.used=this.frame;t.mesh.visible=true;t.mesh.scale.y=this.nav.relief
  }
  update(layers:Layers,clock:number) {
    const u=this.uniforms,nav=this.nav
    const span=nav.span
    const sunAngle=(layers.hours-6)*Math.PI/12
    const day=smooth(-.13,.21, Math.sin(sunAngle))
    const warm=1-smooth(0,.61,Math.sin(sunAngle))
    u.span.value=span;u.time.value=clock;u.day.value=day
    u.sun.value.set(Math.cos(sunAngle),Math.sin(sunAngle)*.88,-.43).normalize()
    u.lightWarmth.value=warm*day
    u.haze.value.set(.745,.817,.856).lerp(new Vector3(.956,.673,.464),warm*.82)
      .lerp(new Vector3(.052,.078,.144),1-day)
    const cinder=u.cinder.value=smooth(35,4,span)*Math.max(...wasteland.map(p=>{
      const distance=Math.hypot(nav.state.x-p.x,nav.state.z-p.z)
      return smooth(19,4.6,distance)
    }))
    if(cinder)u.haze.value.lerp(new Vector3(.585,.414,.326).multiplyScalar(.24+.76*day),.89*cinder)
    const fog=(1+cinder*.79)/(mix(2.9,64,smooth(.01,12,span))+span*5.)
    this.network.update(nav,this.world,layers)
    const {x,z}=nav.camera.position
    u.localEye.value.set((x%8)*1000,(z%8)*1000,x-u.site.value.x,z-u.site.value.y)
    u.air.value=fog
    u.clouds.value=layers.clouds?1:0
    u.mapStyle.value=layers.style
    u.contour.value=Number(layers.contours)
    u.localLayers.value.set(Number(layers.roads),1,Number(layers.structures))
    const sceneFog=this.scene.fog as FogExp2
    sceneFog.color.setRGB(u.haze.value.x,u.haze.value.y,u.haze.value.z,'srgb')
    sceneFog.density=fog
    const r=clamp(.66*span,.094,1.15)
    this.sun.target.position.set(nav.state.x,nav.ground,nav.state.z)
    this.sun.position.copy(this.sun.target.position).addScaledVector(u.sun.value,2.5)
    u.shadeActive.value=day*(1-smooth(1.,3.6,span))
    if(u.shadeActive.value>.001) {
      this.sun.shadow.needsUpdate=true
      const cam=this.sun.shadow.camera
      Object.assign(cam,{left:-r,right:r,bottom:-r,top:r,near:.05,far:5.8})
      cam.updateProjectionMatrix()
      this.sun.updateMatrixWorld()
      this.sun.target.updateMatrixWorld()
      this.sun.shadow.updateMatrices(this.sun)
      u.sunSpace.value.copy(this.sun.shadow.matrix).multiply(new Matrix4().makeTranslation(...nav.camera.position.toArray()))
    }
    this.sun.target.updateMatrixWorld()
    this.sun.color.set(0xfff0d6).lerp(new Color(0xff9352),warm)
    this.sun.color.lerp(new Color(0xffb38d),.78*cinder)
    this.sun.intensity=day*(2.06-.55*cinder)
    this.skyLight.intensity=.19+day*(1.68-.23*cinder)
    this.skyLight.color.set(0xcce5ff).lerp(new Color(0x577dce),1-day)
    this.preload()
    if(this.rev!==this.world.version) { this.rev=this.world.version;this.invalidate() }
    const key=[...nav.camera.matrixWorld.elements,nav.camera.fov,nav.camera.aspect,span,nav.relief,layers.quality].join(',')
    if(key===this.viewKey)return
    this.viewKey=key
    this.frustum.setFromProjectionMatrix(nav.matrix)
    this.frame++
    const quality=layers.quality*(nav.width<690?.79:1)
    for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)this.visit(i*SIZE,j*SIZE,SIZE,quality)
    for(const [k,t] of this.tiles) {
      if(t.used===this.frame)continue
      t.mesh.visible=false
      if (t.used<this.frame-75 || this.tiles.size>670) {
        this.group.remove(t.mesh);t.mesh.geometry.dispose();this.tiles.delete(k)
      }
    }
  }
  setCover(t:Texture|undefined,paved=false) {
    this.uniforms.landUse.value.dispose()
    this.uniforms.landUse.value=t??blank()
    this.uniforms.paved.value=Number(paved)
  }
  setSite(x:number,z:number,r:number,color:number,strength:number) {
    this.uniforms.site.value.set(x,z,r,strength)
    const c=new Color(color).convertLinearToSRGB()
    this.uniforms.rockGrass.value.set(c.r,c.g,c.b)
  }
}
