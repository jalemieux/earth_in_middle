import {
  AdditiveBlending, BoxGeometry, BufferGeometry, DoubleSide, Float32BufferAttribute,
  type Group, Mesh, PlaneGeometry, Points, ShaderMaterial, Vector3
} from 'three'
import { top } from '../world/erebor'
import { bayZ, chamberZ, hallDeck, tombX } from '../world/khazad'
import { random, TAU } from '../world/math'
import { logFire } from './fire'

type Scalar={value:number}
/** A local ray passes through a tapering shaft. Shade the closest approach
 * to its axis, then soften the cut at the floor with an elliptical pool. */
export function mineLights(g:Group,time:Scalar,day:Scalar,erebor=false){
  const rng=random(21377)
  const dust:number[]=[],seeds:number[]=[]
  const air=new ShaderMaterial({uniforms:{day},depthWrite:false,transparent:true,blending:AdditiveBlending,
    vertexShader:`
      varying vec3 p,eye;
      void main(){
        eye=(inverse(modelViewMatrix)*vec4(0.,0.,0.,1.)).xyz;
        p=position;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      varying vec3 p,eye;
      uniform float day;
      void main(){
        vec3 r=normalize(p-eye);
        float u=dot(r.xz,r.xz)+.0001;
        vec3 b=eye+r*max(0.,-dot(r.xz,eye.xz)/u);
        float y=b.y+.5;
        float d=length(b.xz)/mix(.465,.186,clamp(y,0.,1.));
        float f=(1.-smoothstep(.09,1.,d))*(1.-smoothstep(.92,1.1,y))*smoothstep(-.13,.1,y);
        float stripe=sin(70.*b.z)+sin(41.*b.z)+sin(103.*b.x);
        gl_FragColor=vec4(.64,.82,1.,f*(.14+.14*y+.014*stripe)*(.25+.75*day)*(1.-smoothstep(2.8,10.,length(eye-p))));
      }`
  })
  const aura=new ShaderMaterial({uniforms:{day},side:DoubleSide,depthWrite:false,transparent:true,blending:AdditiveBlending,
    vertexShader:`
      varying vec2 v;
      varying float fade;
      void main(){
        v=uv*2.-1.;
        vec4 p=modelViewMatrix*vec4(position,1.);
        fade=1.-smoothstep(.052,.18,length(p.xyz));
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`
      varying vec2 v;
      varying float fade;
      uniform float day;
      void main(){
        gl_FragColor=vec4(.61,.81,1.,fade*(.076+.246*day)*(1.-smoothstep(.02,1.,length(v))));
      }`})
  air.userData.transient=aura.userData.transient=true
  aura.forceSinglePass=true
  function shaft(x1:number,y1:number,x2:number,y2:number,z:number,width:number){
    const from=new Vector3(x1,y1,z),to=new Vector3(x2,y2,z)
    const axis=from.clone().sub(to),length=axis.length()
    const shaft=new Mesh(new BoxGeometry(),air)
    shaft.position.lerpVectors(from,to,.5)
    shaft.quaternion.setFromUnitVectors(new Vector3(0,1,0),axis.normalize())
    shaft.scale.set(width,length,width)
    const pool=new Mesh(new PlaneGeometry(width*1.56,width*.96),aura)
    pool.rotation.x=-Math.PI/2
    pool.position.set(x2,(erebor?top:hallDeck)+.068,z)
    const glow=new Mesh(new PlaneGeometry(width*1.27,width*.92),aura)
    glow.position.set(x1-.67,y1,z);glow.rotation.y=-Math.PI/2
    g.add(shaft,pool,glow)
    for(let j=0;j<440;j++){
      const t=rng(),a=rng()*TAU,r=(.15+t*.24)*Math.sqrt(rng())*width
      const d=Math.cos(a)*r
      dust.push(x1+(x2-x1)*t+d*axis.y,y1+(y2-y1)*t-d*axis.x,z+Math.sin(a)*r)
      seeds.push(rng()*TAU)
    }
  }
  if(erebor){
    for(let i=0;i<7;i++)shaft(33.82,23,1.65,top+.14,-67-11.01*i,12.41)
    for(const side of [-1,1]){
      for(const x of [3,7.6])logFire(g,time,side*x,top+2.89,-136,1.82,2.46)
      logFire(g,time,side*36,5.92,24,7.3,11.6)
      logFire(g,time,side*9.27,1.71,-8.65,1.67,2.34)
    }
  }else{
    for(let j=0;j<11;j++)shaft(56.21,35,-4,.44,bayZ(j)+15,19.25)
    shaft(56.41,17,tombX,2.1,chamberZ,8.51)
    for(let j=0;j<12;j+=2)for(const s of [-1,1])logFire(g,time,s*10.5,4.04,bayZ(j),3.04,4.31)
  }
  const geo=new BufferGeometry()
  geo.setAttribute('position',new Float32BufferAttribute(dust,3))
  geo.setAttribute('seed',new Float32BufferAttribute(seeds,1))
  const m=new ShaderMaterial({uniforms:{time,day},depthWrite:false,transparent:true,blending:AdditiveBlending,
    vertexShader:`
      uniform float time;
      attribute float seed;
      varying float a;
      void main(){
        float t=seed+time*.173;
        vec3 p=position+vec3(.34*cos(t),.66*sin(t*1.37),.46*cos(t*.63));
        vec4 mv=modelViewMatrix*vec4(p,1.);
        a=(.33+.27*sin(t*4.78))*(1.-smoothstep(.009,.079,-mv.z));
        gl_PointSize=clamp(.021/max(.0006,-mv.z),1.,3.1);
        gl_Position=projectionMatrix*mv;
      }`,
    fragmentShader:`
      varying float a;
      uniform float day;
      void main(){
        gl_FragColor=vec4(.91,.94,1.,a*(.27+.73*day)*(1.-smoothstep(.1,.5,length(gl_PointCoord-.5))));
      }`})
  m.userData.transient=true
  g.add(new Points(geo,m))
}
