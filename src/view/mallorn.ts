import { BufferGeometry, Float32BufferAttribute } from 'three'
import { random } from '../world/math'

/** A spray of pointed, slightly folded leaves, oriented in clusters. The
 * mesh is shared by every crown and can travel in an ordinary glTF file. */
export function spray() {
  const rng=random(24012)
  const points:number[]=[]
  for(let i=0;i<150;i++){
    const a=i*2.39996,r=Math.sqrt(rng())*.425,fall=rng()*.42+.12
    const x=r*Math.sin(a),z=r*Math.cos(a),y=.27-r*r*2+.52*(rng()-.5)
    const b=a+rng()*1.57-.79,w=.035+rng()*.062,d=.065+rng()*.102
    const u=w*Math.cos(b),v=-w*Math.sin(b),l=d*Math.sin(b),m=d*Math.cos(b)
    const t=y-fall*d+rng()*.09
    points.push(x-l,y,z-m,x+u,t,z+v,x+l,y-d*fall*2,z+m,
      x-l,y,z-m,x+l,y-d*fall*2,z+m,x-u,t,z-v)
  }
  const g=new BufferGeometry()
  g.setAttribute('position',new Float32BufferAttribute(points,3))
  g.computeVertexNormals()
  return g
}
