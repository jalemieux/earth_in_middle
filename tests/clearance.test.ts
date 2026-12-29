import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Box3, DoubleSide, InstancedMesh, Mesh, MeshBasicMaterial, Raycaster } from 'three'
import { loadWorld } from '../tools/model'
import { buildStructures } from '../src/view/structures'
import { getPlace } from '../src/world/catalog'
import { distance } from '../src/world/math'
import { obstructed } from '../src/world/motion'
import { directions } from '../src/world/routing/directions'
import { mapStop } from '../src/world/routing/links'
import { planSite } from '../src/world/settlement'
import { deck } from '../src/world/surfaces'
import { release } from '../src/view/kit'

type Probe={x:number;y:number;z:number}
const cell=(v:number)=>Math.floor(v/8)
const key=(x:number,z:number)=>256*cell(x)+cell(z)
const world=loadWorld()

// A planned route and its collision representation may agree while the
// drawn building blocks a gate. Check both with independent vertical rays.
for(const [id,from,to] of [
  ['minas-tirith','minas-tirith','court-of-the-fountain'],
  ['minas-tirith','court-of-the-fountain','rath-dinen'],
  ['moria','moria','chamber-of-mazarbul'],
  ['erebor','erebor','great-chamber'],
  ['caras-galadhon','caras-galadhon','high-flet'],
  ['edoras','barrowfield','meduseld']
]){
  test('walking clearance through '+id+' to '+to,async()=>{
    const w=await world,p=getPlace(id)
    await w.focus(p,2,2)
    const plan=planSite(w.sites.find(s=>s.id===p.id)!)
    const sample=w.sampler(p.x-1,p.z-1,2)
    const base=sample(p.x,p.z)
    const ground=(x:number,z:number)=>sample(p.x+x*.001,p.z+z*.001)-base
    const route=await directions(w,{stops:[from,to].map(v=>mapStop(getPlace(v))),prefs:{roads:true,passages:false}})
    const group=buildStructures(plan,ground).flush()
    group.updateMatrixWorld()
    const probes=new Map<number,Probe[]>()
    for(const part of route.sections)for(let j=1;j<part.points.length;j++){
      const a=part.points[j-1],b=part.points[j],len=distance(a,b)
      if(!len)continue
      const divisions=Math.ceil(len*1000/.41),dx=b.x-a.x,dz=b.z-a.z
      for(let i=0;i<=divisions;i++)for(const offset of [-.48,0,.48]){
        const x=1000*(a.x-p.x+dx*i/divisions)+offset*dz/len
        const z=1000*(a.z-p.z+dz*i/divisions)-offset*dx/len
        const y=deck(plan,x,z,ground(x,z),ground)
        assert.equal(obstructed(plan,x,z),false,'obstacle at '+[x,z])
        const k=key(x,z)
        if(!probes.has(k))probes.set(k,[])
        probes.get(k)!.push({x,y,z})
      }
    }
    const cast=new Raycaster(),view=new Mesh(undefined,new MeshBasicMaterial()),box=new Box3()
    view.material.side=DoubleSide
    cast.ray.direction.set(.0000817,1,.000933).normalize()
    try{
      group.traverse(obj=>{
        if(!(obj instanceof Mesh))return
        obj.geometry.computeBoundingBox()
        view.geometry=obj.geometry
        const n=obj instanceof InstancedMesh?obj.count:1
        for(let i=0;i<n;i++){
          if(obj instanceof InstancedMesh){
            obj.getMatrixAt(i,view.matrixWorld)
            view.matrixWorld.premultiply(obj.matrixWorld)
          }else view.matrixWorld.copy(obj.matrixWorld)
          box.copy(obj.geometry.boundingBox).applyMatrix4(view.matrixWorld)
          const {min,max}=box
          for(let k=cell(min.x);k<=cell(max.x);k++)for(let j=cell(min.z);j<=cell(max.z);j++){
            const nearby=probes.get(k*256+j)
            if(!nearby)continue
            for(const {x,y,z} of nearby){
              if(y+.22>max.y||x<min.x||x>max.x||z<min.z||z>max.z||y+2.19<min.y)continue
              cast.ray.origin.set(x,y+.22,z)
              const hits=cast.intersectObject(view,false)
              if(hits.length&&hits[0].distance<1.97||hits.length%2===1)
                assert.fail(obj.name+' blocks '+id+' at '+[x,y,z].map(v=>v.toFixed(2)).join(', '))
            }
          }
        }
      })
    }finally{view.material.dispose();release(group)}
  })
}
