import { makeFarms } from '../src/view/farm'
import { Kit } from '../src/view/kit'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { Document, NodeIO, type Material as GLMaterial, type Mesh as GLMesh, type Texture } from '@gltf-transform/core'
import { Color, InstancedMesh, Matrix3, Matrix4, Mesh, Vector3, type MeshStandardMaterial } from 'three'
import { type LandscapeData } from '../src/world/bake.ts'
import { type World } from '../src/world/terrain.ts'
import { tiled, type Surface } from '../src/view/kit.ts'
import { buildStructures } from '../src/view/structures.ts'
import { root } from './model.ts'

/** Flatten render-time instances into standard glTF primitives. The file contains
 * no shaders, external URLs, instancing extensions or dependency on Three.js. */
export async function buildingsGLB(data:LandscapeData,world:World) {
  const doc=new Document()
  const buffer=doc.createBuffer()
  const scene=doc.createScene('Middle-earth')
  doc.getRoot().setDefaultScene(scene)
  const textures=new Map<string,Texture>(),materials=new Map<string,GLMaterial>()
  async function material(name:string,map:string) {
    const key=name+'-'+map
    if(materials.has(key))return materials.get(key)!
    const m=doc.createMaterial(key).setDoubleSided(true).setRoughnessFactor(.88)
    if(map) {
      if(!textures.has(map)){
        const pixels=await readFile(join(root,'public','materials',map+'.jpg'))
        textures.set(map,doc.createTexture(map).setMimeType('image/jpeg').setImage(pixels))
      }
      m.setBaseColorTexture(textures.get(map)!)
    }
    if(name==='glass')m.setEmissiveFactor([.39,.2,.053])
    if(name==='gold'||name==='iron')m.setMetallicFactor(.27).setRoughnessFactor(.41)
    materials.set(key,m)
    return m
  }
  async function append(out:GLMesh,mesh:Mesh) {
    const g=mesh.geometry
    const pos=g.getAttribute('position'), normals=g.getAttribute('normal'),tex=g.getAttribute('uv')
    const vertices=pos.count,index=g.getIndex(),count=index?.count??vertices
    const isBatch=mesh instanceof InstancedMesh
    const n=isBatch?mesh.count:1
    const positions=new Float32Array(vertices*n*3)
    const directions=new Float32Array(vertices*n*3)
    const uv=new Float32Array(vertices*n*2)
    const colors=new Uint8Array(vertices*n*3)
    const indices=new Uint32Array(count*n)
    const mat=mesh.material as MeshStandardMaterial
    const surface=(mesh.name.split(' ')[1]??'facade') as Surface
    const map=mat.map?.name??''
    const tiling=tiled[surface]?.[1]??1
    const point=new Vector3(),size=new Vector3(),rotation=new Matrix3(),tint=new Color(),matrix=new Matrix4()
    for(let i=0;i<n;i++) {
      if(isBatch){
        mesh.getMatrixAt(i,matrix)
        mesh.getColorAt(i,tint)
        matrix.premultiply(mesh.matrixWorld)
      }else{
        matrix.copy(mesh.matrixWorld)
        tint.copy(mat.color)
      }
      size.setFromMatrixScale(matrix)
      rotation.getNormalMatrix(matrix)
      const offset=i*vertices
      for(let j=0;j<vertices;j++) {
        const vertex=offset+j
        point.fromBufferAttribute(pos,j).applyMatrix4(matrix).toArray(positions,3*vertex)
        point.fromBufferAttribute(normals,j).applyNormalMatrix(rotation).toArray(directions,3*vertex)
        if(tex) {
          const sx=isBatch?(Math.abs(normals.getX(j))>.78?size.z:size.x)/tiling:1
          const sy=isBatch?(Math.abs(normals.getY(j))>.78?size.z:size.y)/tiling:1
          uv[vertex*2]=tex.getX(j)*sx
          uv[vertex*2+1]=1-tex.getY(j)*sy
        }
        colors[vertex*3]=Math.round(tint.r*255)
        colors[vertex*3+1]=Math.round(tint.g*255)
        colors[vertex*3+2]=Math.round(tint.b*255)
      }
      for(let k=0;k<count;k++)indices[i*count+k]=offset+(index?index.getX(k):k)
    }
    const attr=(array:Uint32Array<ArrayBuffer>|Float32Array<ArrayBuffer>|Uint8Array<ArrayBuffer>,type:'SCALAR'|'VEC3'|'VEC2')=>doc.createAccessor().setType(type).setArray(array).setBuffer(buffer)
    const prim=doc.createPrimitive().setMaterial(await material(surface,map))
      .setAttribute('POSITION',attr(positions,'VEC3')).setAttribute('NORMAL',attr(directions,'VEC3'))
      .setAttribute('COLOR_0',attr(colors,'VEC3').setNormalized(true)).setIndices(attr(indices,'SCALAR'))
    if(map)prim.setAttribute('TEXCOORD_0',attr(uv,'VEC2'))
    out.addPrimitive(prim)
  }
  let total=0
  for(const plan of data.plans) {
    const {site,origin}=plan
    const sampler=world.sampler(site.x-1,site.z-1,2)
    const base=origin.yMetres+data.manifest.heights.datumMetres
    const ground=(x:number,z:number)=>Math.max(0,sampler(site.x+x*.001,site.z+z*.001))-base
    const kit=buildStructures(plan,ground,undefined,plan.water)
    const group=kit.flush()
    group.updateMatrixWorld(true)
    const children:Mesh[]=[]
    group.traverse(child=>{if(child instanceof Mesh)children.push(child)})
    if(!children.length)continue
    total+=children.length
    const mesh=doc.createMesh(site.name)
    for(const child of children)await append(mesh,child)
    scene.addChild(doc.createNode(site.id).setTranslation([origin.xMetres,origin.yMetres,origin.zMetres]).setMesh(mesh))
  }
  if(data.agriculture.length){
    const {centre,width}=data.manifest.window
    const sampler=world.sampler(centre.x-width/2-.65,centre.z-width/2-.65,width+1.3)
    const kit=new Kit((x,z)=>sampler(centre.x+x/1000,centre.z+z/1000)-data.manifest.heights.datumMetres,390)
    makeFarms(kit,data.agriculture,centre,width>3.2?centre:undefined,width)
    const group=kit.flush()
    group.updateMatrixWorld(true)
    if(group.children.length){
      const mesh=doc.createMesh('Rural buildings and orchards')
      for(const child of group.children)if(child instanceof Mesh){await append(mesh,child);total++}
      scene.addChild(doc.createNode('farmland').setMesh(mesh))
    }
  }
  if(!total)return
  return new NodeIO().writeBinary(doc)
}
