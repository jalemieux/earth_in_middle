import { BufferGeometry, ExtrudeGeometry, Float32BufferAttribute, Shape } from 'three'
import { noise, TAU } from '../world/math'

type XYZ=[number,number,number]
/** A roof is two banks of curved rafters. Its ridge rises toward each
 * finial and the curved eaves turn very slightly up at the corners. */
export function roofLine(u:number,v:number) {
  const belly=Math.abs(u)
  return (1-belly)**1.68+.094*v**4*(1-.3*belly)+.022*belly**8
}
function roof(){
  const positions:number[]=[],uv:number[]=[],triangles:number[]=[]
  function surface(w:number,h:number,flip:boolean,fn:(u:number,v:number)=>XYZ){
    const start=positions.length/3
    for(let j=0;j<=h;j++)for(let i=0;i<=w;i++){
      const x=i/w,z=j/h
      positions.push(...fn(x,z));uv.push(x,z)
      const n=start+j*(w+1)+i
      if(i===w||j===h)continue
      if(flip)triangles.push(n,n+1,n+w+1,n+1,n+w+2,n+w+1)
      else triangles.push(n,n+w+1,n+1,n+1,n+w+1,n+w+2)
    }
  }
  const point=(u:number,v:number,t:number):XYZ=>[u*.5,roofLine(u,v)-.5-t*.042,v*.5]
  for(const side of [-1,1]){
    for(const t of [0,1])surface(9,8,(side<0)!==!!t,(u,v)=>point(u*side,2*v-1,t))
    surface(1,8,side<0,(t,v)=>point(side,2*v-1,t))
    for(const end of [-1,1])surface(9,1,end===side,(u,t)=>point(side*u,end,t))
  }
  const g=new BufferGeometry()
  g.setAttribute('position',new Float32BufferAttribute(positions,3))
  g.setAttribute('uv',new Float32BufferAttribute(uv,2))
  g.setIndex(triangles)
  g.computeVertexNormals()
  return g
}
function extrusion(s:Shape){
  const g=new ExtrudeGeometry(s,{depth:1,bevelEnabled:false,curveSegments:6})
  g.translate(0,0,-.5)
  return g
}
/** Solid gatehouse with a through-arch. The opening spans 64% of the width. */
function vault(){
  const s=new Shape()
  s.moveTo(-.5,-.5);s.lineTo(-.32,-.5);s.lineTo(-.32,-.08)
  s.bezierCurveTo(-.32,.14,-.167,.177,0,.282)
  s.bezierCurveTo(.167,.177,.32,.14,.32,-.08)
  s.lineTo(.32,-.5);s.lineTo(.5,-.5);s.lineTo(.5,.5);s.lineTo(-.5,.5)
  s.closePath()
  return extrusion(s)
}
function opening(trim:boolean){
  const s=new Shape()
  s.moveTo(-.5,-.5);s.lineTo(-.5,-.098)
  s.bezierCurveTo(-.5,.22,-.184,.31,0,.5)
  s.bezierCurveTo(.184,.31,.5,.22,.5,-.098)
  s.lineTo(.5,-.5)
  if(trim){
    s.lineTo(.43,-.5);s.lineTo(.43,-.09)
    s.bezierCurveTo(.43,.18,.187,.266,0,.44)
    s.bezierCurveTo(-.187,.266,-.43,.18,-.43,-.09)
    s.lineTo(-.43,-.5)
  }
  s.closePath()
  return extrusion(s)
}
function gable(){
  const s=new Shape()
  s.moveTo(-.5,-.5)
  for(let i=-9;i<=9;i++)s.lineTo(i/18,roofLine(i/9,.72)-.493)
  s.lineTo(.5,-.5);s.closePath()
  return extrusion(s)
}
function outcrop(seed:number){
  const xyz:number[]=[],uv:number[]=[]
  const sides=9,layers=5
  const pt=(i:number,j:number):XYZ=>{
    const a=TAU*(i%sides)/sides
    const r=(j===layers?.67:j===0?.79:1)*(.483+noise(.52*(i%sides),j*.42,seed)*.203)
    return [r*Math.sin(a)+.086*j/layers,j/layers-.5+.11*noise(Math.sin(a)*4,Math.cos(a)*4+j*.1,seed+2),r*Math.cos(a)]
  }
  const tri=(a:XYZ,b:XYZ,c:XYZ)=>{
    xyz.push(...a,...b,...c)
    const u=(b[1]-a[1])*(c[2]-a[2])-(b[2]-a[2])*(c[1]-a[1])
    const v=(b[2]-a[2])*(c[0]-a[0])-(b[0]-a[0])*(c[2]-a[2])
    const w=(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])
    const axis=Math.max(Math.abs(u),Math.abs(v),Math.abs(w))
    for(const p of [a,b,c])uv.push(p[axis===Math.abs(u)?2:0]+.5,p[axis===Math.abs(v)?2:1]+.5)
  }
  for(let i=0;i<sides;i++){
    for(let j=0;j<layers;j++){
      const a=pt(i,j),b=pt(i+1,j),c=pt(i,j+1),d=pt(i+1,j+1)
      tri(a,b,c);tri(b,d,c)
    }
    tri([.08,.479,0],pt(i,layers),pt(i+1,layers))
    tri([0,-.514,0],pt(i+1,0),pt(i,0))
  }
  const g=new BufferGeometry()
  g.setAttribute('position',new Float32BufferAttribute(xyz,3))
  g.setAttribute('uv',new Float32BufferAttribute(uv,2))
  g.computeVertexNormals()
  return g
}
export const craft={vault:vault(),swept:roof(),lancet:opening(false),archway:opening(true),sweptGable:gable(),ledge:outcrop(231),slab:outcrop(692)}
