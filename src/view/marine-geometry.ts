import { BufferGeometry, Float32BufferAttribute } from 'three'

/** Curved planked hull and cloth panels. Unit dimensions are scaled by each
 * vessel's length and rig in the building kit. The bows point toward +Z. */
export function hullProfile(t:number,s:number):[number,number,number] {
  const z=t*2-1
  const breadth=Math.pow(Math.max(0,1-z*z),.74)*(.98-.07*z)+.012
  const sheer=.12+.27*z**4+(z>0?.13:.04)*z**8
  return [.5*breadth*(.094+.925*Math.pow(s,.7)),sheer-.615*(1-s*s),z*.5]
}
export function canvasProfile(t:number,s:number):[number,number,number] {
  const x=t-.5
  const fullness=Math.sin(s*Math.PI)*(.72+.28*Math.cos(x*2*Math.PI))
  return [x*(.91+.09*s)+.025*fullness,s-.5+.106*(1-s)*Math.cos(x*Math.PI),
    fullness*.45+.04*Math.cos((x+.5)*Math.PI*8)*Math.sin(Math.PI*s)]
}
function sheet(sample:(t:number,s:number)=>[number,number,number],nx:number,ny:number,reverse=false) {
  const result=new BufferGeometry(),p:number[]=[],indices:number[]=[],uv:number[]=[]
  for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++){
    const t=i/nx,s=j/ny
    p.push(...sample(t,s));uv.push(t,s)
    if(i===nx||j===ny)continue
    const a=j*(nx+1)+i,b=a+1,c=a+nx+1,d=c+1
    if(reverse)indices.push(a,c,b,b,c,d)
    else indices.push(a,b,c,b,d,c)
  }
  result.setIndex(indices)
  result.setAttribute('position',new Float32BufferAttribute(p,3))
  result.setAttribute('uv',new Float32BufferAttribute(uv,2))
  result.computeVertexNormals()
  return result
}
export const hullRight=sheet(hullProfile,24,4,true)
export const hullLeft=sheet((t,s)=>{const [x,y,z]=hullProfile(t,s);return [-x,y,z]},24,4)
export const shipDeck=sheet((t,s)=>{
  const [x,y,z]=hullProfile(t,.9)
  return [x*(s*2-1),y,z]
},24,2)
export const sailCloth=sheet(canvasProfile,24,12)
export const pennant=sheet((t,s)=>[t-.5,(s-.5)*(1-t*.94)-.16*Math.sin(t*5),.43*Math.sin(t*6)*t],14,1)
