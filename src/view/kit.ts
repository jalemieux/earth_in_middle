import { spray } from './mallorn'
import { craft } from './craft-geometry'
import { hullRight,hullLeft,shipDeck,sailCloth,pennant } from './marine-geometry'
import {
  SRGBColorSpace, BoxGeometry, BufferGeometry, Color, CylinderGeometry, DodecahedronGeometry, DoubleSide,
  Euler, Float32BufferAttribute, Group, IcosahedronGeometry, InstancedMesh, Material, Matrix4,
  Mesh, type Object3D, MeshBasicMaterial, MeshLambertMaterial, MeshStandardMaterial, Quaternion, SphereGeometry,
  TorusGeometry, Vector3,
} from 'three'
import { sampler } from './surfaces'
import { random } from '../world/math'

export type Vec=[number,number,number]
export type Ink=number|string|Color
export type Surface='limewash'|'hearthStone'|'joinery'|'plaster'|'masonry'|'stone'|'oak'|'boards'|'slate'|'thatch'|'glass'|'gold'|'sod'|'rock'|'bark'|'iron'|'leaves'|'cobble'|'flame'|'water'|'lava'|'foam'|'basalt'
const matCache=new Map<Surface,Material>()
export const tiled:Partial<Record<Surface,[string,number,boolean?]>>={
  limewash:['bag-end-stone',1.7], hearthStone:['bag-end-stone',.8], joinery:['bag-end-oak',1.2],
  masonry:['byzantine_stone_wall',6], stone:['mossy_stone_wall',3.4,true], oak:['medieval_wood',2.5,true],
  boards:['oak_wood_planks',3], slate:['roof_slates_02',3], thatch:['reed_roof_03',3],
  sod:['leafy_grass',3],rock:['dark_rock_02',7,true],bark:['bark_willow',3.1],cobble:['grassy_cobblestone',3,true]
}
export function material(surface:Surface) {
  if(matCache.has(surface)) return matCache.get(surface)!
  let mat:Material
  const tex=tiled[surface]
  if(tex) {
    const [name,size,normal]=tex
    const m=new MeshStandardMaterial({map:sampler(name),roughness:.89,normalMap:normal?sampler(name+'-normal'):null})
    if(name.startsWith('bag-end-'))m.map!.colorSpace=SRGBColorSpace
    m.normalScale.setScalar(.42)
    // Maintain physical texel density on differently scaled instances.
    m.onBeforeCompile=s=>{
      if(surface==='limewash')s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>',
        'diffuseColor.rgb *= .71 + .68 * texture2D(map, vMapUv).g;')
      s.vertexShader=s.vertexShader.replace('#include <uv_vertex>',`
        #include <uv_vertex>
        #ifdef USE_INSTANCING
          vec3 scale=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
          vec2 meterUV=uv*vec2(abs(normal.x)>.78?scale.z:scale.x,abs(normal.y)>.78?scale.z:scale.y)/${size.toFixed(2)};
          vMapUv=meterUV;
          #ifdef USE_NORMALMAP
            vNormalMapUv=meterUV;
          #endif
        #endif`)
    }
    m.customProgramCacheKey=()=>surface
    mat=m
  }else if(['glass','flame','lava'].includes(surface))mat=new MeshBasicMaterial()
  else if(surface==='basalt')mat=new MeshStandardMaterial({roughness:.69,metalness:.13})
  else if(surface==='gold'||surface==='iron')mat=new MeshStandardMaterial({roughness:.38,metalness:.4})
  else if(surface==='water')mat=new MeshStandardMaterial({roughness:.18,metalness:.09,side:DoubleSide})
  else mat=new MeshLambertMaterial({side:DoubleSide})
  matCache.set(surface,mat)
  return mat
}
function gable() {
  const g=new BufferGeometry()
  const verts=[[0,.5,.5],[-.5,-.5,.5],[.5,-.5,.5],[0,.5,-.5],[-.5,-.5,-.5],[.5,-.5,-.5]]
  const tris=[0,1,2,3,5,4,1,0,4,4,0,3,0,2,3,3,2,5,1,4,2,4,5,2]
  g.setAttribute('position',new Float32BufferAttribute(tris.flatMap(i=>verts[i]),3))
  g.setAttribute('uv',new Float32BufferAttribute(tris.flatMap(i=>[verts[i][0]+.5,verts[i][1]+.5]),2))
  g.computeVertexNormals()
  return g
}
function crag() {
  const g=new DodecahedronGeometry(.5,1)
  const attr=g.getAttribute('position')
  for(let j=0;j<attr.count;j++){
    const x=attr.getX(j),y=attr.getY(j),z=attr.getZ(j)
    const k=.94+Math.sin(x*20+y*3+z*14)*.083+Math.sin(z*42+x*9)*.06
    attr.setXYZ(j,x*k,y*(1.1-k*.19),z*k)
  }
  g.computeVertexNormals()
  return g
}
export const geometries={
  ...craft,spray:spray(),
  hullRight,hullLeft,shipDeck,sailCloth,pennant,
  box:new BoxGeometry(),column:new CylinderGeometry(.5,.5,1,16),
  post:new CylinderGeometry(.43,.5,1,8),cone:new CylinderGeometry(0,.5,1,14),
  spire:new CylinderGeometry(.04,.5,1,8),trim:new CylinderGeometry(.5,.45,1,16),
  drum:new CylinderGeometry(.5,.5,1,64),ring:new TorusGeometry(.467,.033,6,32),
  arc:new TorusGeometry(.467,.033,6,20,Math.PI),sphere:new SphereGeometry(.5,20,13),
  bush:new IcosahedronGeometry(.5,1),jewel:new IcosahedronGeometry(.5,0),crag:crag(),gable:gable()
}
export type Shape=keyof typeof geometries
type Batch={shape:Shape;surface:Surface;matrices:Matrix4[];colors:Color[]}
const unitY=new Vector3(0,1,0)
const white=new Color(0xffffff)
export type Height=(x:number,z:number)=>number

/** A site uses metres in a small local coordinate frame. Group transforms are
 * flattened into instance matrices so thousands of decorative parts can be drawn together. */
export class Kit {
  group=new Group()
  protected batches=new Map<string,Batch>()
  protected transform=new Matrix4()
  private v=new Vector3()
  private scale=new Vector3()
  private q=new Quaternion()
  private e=new Euler()
  rng:()=>number
  constructor(public ground:Height,seed:number) {this.rng=random(seed)}
  frame(x:number,y:number,z:number,yaw:number,make:()=>void,scale=1) {
    const saved=this.transform
    this.transform=saved.clone().multiply(new Matrix4().makeRotationY(yaw).setPosition(x,y,z)).scale(this.scale.setScalar(scale))
    make()
    this.transform=saved
  }
  attach(child:Object3D) {
    child.applyMatrix4(this.transform)
    this.group.add(child)
  }
  add(shape:Shape,surface:Surface,tint:Ink,x:number,y:number,z:number,w:number,h:number,d:number,rx=0,ry=0,rz=0) {
    if(w<=0||h<=0||d<=0)return
    this.q.setFromEuler(this.e.set(rx,ry,rz,'YXZ'))
    this.record(shape,surface,tint,new Matrix4().compose(this.v.set(x,y,z),this.q,this.scale.set(w,h,d)))
  }
  private record(shape:Shape,surface:Surface,tint:Ink,m:Matrix4) {
    const key=shape+'-'+surface
    let batch=this.batches.get(key)
    if(!batch){batch={shape,surface,matrices:[],colors:[]};this.batches.set(key,batch)}
    batch.matrices.push(m.premultiply(this.transform))
    batch.colors.push(white.set(tint).clone())
  }
  box(s:Surface,c:Ink,x:number,y:number,z:number,w:number,h:number,d:number,yaw=0,tilt=0,roll=0) {
    this.add('box',s,c,x,y,z,w,h,d,tilt,yaw,roll)
  }
  beam(s:Surface,c:Ink,a:Vec,b:Vec,width:number,round=false) {
    const dir=new Vector3().fromArray(b).sub(this.v.fromArray(a))
    const h=dir.length()
    if(!h)return
    this.v.addScaledVector(dir,.5)
    this.q.setFromUnitVectors(unitY,dir.normalize())
    this.record(round?'post':'box',s,c,new Matrix4().compose(this.v,this.q,this.scale.set(width,h,width)))
  }
  ball(s:Surface,c:Ink,x:number,y:number,z:number,w:number,h=w,d=w) {
    this.add('sphere',s,c,x,y,z,w,h,d)
  }
  flush() {
    for(const b of this.batches.values()) {
      const m=new InstancedMesh(geometries[b.shape],material(b.surface),b.colors.length)
      for(let i=0;i<b.colors.length;i++) {m.setMatrixAt(i,b.matrices[i]);m.setColorAt(i,b.colors[i])}
      m.castShadow=!['glass','flame','water','foam','lava'].includes(b.surface)
      m.receiveShadow=m.castShadow
      m.name=b.shape+' '+b.surface
      this.group.add(m)
    }
    this.batches.clear()
    return this.group
  }
}
const sharedGeos=new Set<BufferGeometry>(Object.values(geometries))
export function release(g:Group) {
  g.removeFromParent()
  g.traverse(obj=>{
    if(obj instanceof InstancedMesh)obj.dispose()
    if(obj instanceof Mesh){
      if(!sharedGeos.has(obj.geometry)&&!obj.geometry.userData.shared) obj.geometry.dispose()
      const mats=Array.isArray(obj.material)?obj.material:[obj.material]
      for(const m of mats)if(m.userData.transient)m.dispose()
    }
  })
  g.clear()
}
