import { BufferGeometry, Color, DoubleSide, Float32BufferAttribute, Mesh, ShaderMaterial, type Scene } from 'three'
import { type Point } from '../world/math'
import { travelled } from '../world/routes'
import type { Directions } from '../world/routing/types'
import type { World } from '../world/terrain'
import type { Annotations } from './annotations'
import { sectionColor } from './directions'
import type { Navigation } from './navigation'
import { nearby, onFoot } from './routeGeometry'

/** Short, depth-tested ribbons guide walkers over the actual ground, including
 * decks and bridges. Local coordinates preserve precision far from the origin. */
export class Footway {
  private previous?:Directions
  private key=''
  private mesh=new Mesh(new BufferGeometry(),new ShaderMaterial({
    side:DoubleSide,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1,
    vertexShader:`
      attribute vec3 tint;
      varying vec3 tone;
      varying vec2 path;
      varying float fog;
      void main(){
        vec4 pos=modelViewMatrix*vec4(position,1.);
        path=uv;
        tone=tint;
        fog=1.-smoothstep(.058,.154,length(pos.xyz));
        gl_Position=projectionMatrix*pos;
      }`,
    fragmentShader:`
      varying vec3 tone;
      varying vec2 path;
      varying float fog;
      void main(){
        float side=abs(path.x);
        float core=1.-smoothstep(.61,.72,side);
        float a=abs(fract(path.y+side*.061)-.5);
        float arrow=(1.-smoothstep(.025,.036,a))*(1.-smoothstep(.41,.5,side));
        vec3 line=mix(vec3(.024,.074,.084),tone,core);
        gl_FragColor=vec4(mix(line,vec3(1.),arrow),(.69+.28*arrow)*fog*(1.-smoothstep(.81,1.,side)));
      }`
  }))
  constructor(scene:Scene){
    this.mesh.renderOrder=6
    this.mesh.material.forceSinglePass=true
    scene.add(this.mesh)
  }
  update(n:Navigation,w:World,notes:Annotations,districtRevision:number,hidden=false) {
    const route=notes.trail?.result,books=notes.bookRoutes
    this.mesh.visible=!hidden&&onFoot(n)&&!!(route||books.length)
    if(!this.mesh.visible)return
    const x=Math.round(n.state.x*20)/20,z=Math.round(n.state.z*20)/20
    const scale=n.span<.008?1:n.span<.022?2:4
    const key=[x,z,scale,w.loaded,w.version,districtRevision,books.map(v=>v.id).join(),notes.byDate&&notes.progress.map(v=>v.km).join()].join('/')
    if(key===this.key&&route===this.previous)return
    this.key=key;this.previous=route
    const xyz:number[]=[],uv:number[]=[],colors:number[]=[],indices:number[]=[]
    const height=w.sampler(x-.22,z-.22,.44)
    const width=.00034*scale
    const draw=(points:Point[],tint:string,book:boolean)=>{
      const color=new Color(tint).convertLinearToSRGB()
      for(const {a,b,d,lo,hi} of nearby(points,{x,z},.195)){
        const dx=b.x-a.x,dz=b.z-a.z,len=(hi-lo)*d
        if(len<1e-9)continue
        const count=Math.ceil(len/(.00051*scale))
        const sx=dz*width/len,sz=-dx*width/len
        // Keep chevrons fixed to a point on the path when the local mesh moves.
        const start=(d*lo/(.004*scale))%1
        for(let j=0;j<=count;j++){
          const t=j/count
          const first=xyz.length/3
          for(const side of [-1,1]){
            const u=a.x+t*dx+side*sx,v=a.z+t*dz+side*sz
            const h=Math.max(0,height(u,v))*.001
            const floor=n.walkHeight?.(u,v,h)??h
            xyz.push(u-x,floor+.000049*scale+(book?0:.000014),v-z)
            uv.push(side,start+len*t/(.004*scale))
            colors.push(color.r,color.g,color.b)
          }
          if(j)indices.push(first-2,first-1,first,first,first-1,first+1)
        }
      }
    }
    for(const book of books){
      if(!notes.byDate){draw(book.line,book.color,true);continue}
      const progress=notes.progress.find(p=>p.route===book)
      if(!progress)continue
      for(let i=book.id==='fellowship'?book.stops.length-2:1;i<=progress.leg;i++){
        draw(i<progress.leg?book.stops[i].line:travelled(progress),book.color,true)
      }
    }
    for(const part of route?.sections??[])draw(part.points,sectionColor(part),false)
    this.mesh.geometry.dispose()
    const geo=this.mesh.geometry=new BufferGeometry()
    this.mesh.position.set(x,0,z)
    geo.setAttribute('position',new Float32BufferAttribute(xyz,3))
    geo.setAttribute('uv',new Float32BufferAttribute(uv,2))
    geo.setAttribute('tint',new Float32BufferAttribute(colors,3))
    geo.setIndex(indices)
  }
}
