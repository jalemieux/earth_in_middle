import { DoubleSide, InstancedMesh, Matrix4, Mesh, PlaneGeometry, ShaderMaterial, type Group } from 'three'

/** A coherent two-dimensional flow field shared by fire and mist effects. */
export const flowNoise=/* glsl */`
float hash(vec2 p) {
  vec3 q=fract(p.xyx*vec3(.1031,.1030,.0973));
  q+=dot(q,q.yzx+33.33);
  return fract((q.x+q.y)*q.z);
}
float noise2(vec2 p){
  vec2 a=floor(p),b=fract(p);
  b=b*b*(3.-2.*b);
  return mix(mix(hash(a),hash(a+vec2(1.,0.)),b.x),
             mix(hash(a+vec2(0.,1.)),hash(a+1.),b.x),b.y);
}
float turbulent(vec2 p){
  mat2 m=mat2(1.68,1.24,-1.24,1.68);
  float a=noise2(p);p=m*p;
  a+=noise2(p)*.5;p=m*p;
  a+=noise2(p)*.25;p=m*p;
  return (a+.125*noise2(p))*.5333;
}
`
export const flowVertex=/* glsl */`
varying vec2 p;
void main(){p=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
`

export function logFire(group:Group,time:{value:number},x:number,y:number,z:number,width:number,height:number){
  // Front, back and two diagonal sheets keep the flames rooted along the logs
  // as the observer moves around the room. The ember bed also exports to GLB.
  for(const [dx,dz,w,turn] of [[0,-.09,1,0],[0,.08,.93,0],[-.25,0,.61,.49],[.25,0,.61,-.49]]){
    const m=new ShaderMaterial({side:DoubleSide,transparent:true,depthWrite:false,uniforms:{time,seed:{value:(dz+dx)*47}},
      vertexShader:flowVertex,
      fragmentShader:/* glsl */`
      uniform float time;
      uniform float seed;
      varying vec2 p;
      ${flowNoise}
      void main(){
        float wind=time*2.18;
        float y=p.y;
        vec2 uv=vec2(p.x*12.+seed,4.28*y-wind*1.78);
        vec2 warp=vec2(turbulent(uv*.51+wind*.064),turbulent(uv*.88+52.1));
        vec2 d=uv+vec2(3.9,2.8)*(warp-.5)*(.25+y*1.8);
        float fuel=.36+.64*noise2(vec2(p.x*8.+seed,wind*.16));
        float fade=1.-smoothstep(.28,.51,abs(p.x-.5));
        float heat=fade*(turbulent(d)*.86+turbulent(d*vec2(1.92,.67))*.42+fuel*.31-.25)-y*.865;
        float a=smoothstep(.018,.28,heat)*smoothstep(0.,.084,y);
        vec3 glow=mix(vec3(.99,.091,.022),vec3(1.,.59,.058),smoothstep(.05,.395,heat));
        glow=mix(glow,vec3(1.,.993,.73),smoothstep(.34,.66,heat));
        gl_FragColor=vec4(glow,a*.91);
      }`})
    m.forceSinglePass=true
    m.userData.transient=true
    const mesh=new Mesh(new PlaneGeometry(width*w,height),m)
    mesh.position.set(x+width*dx,y+.5*height,z+width*dz)
    mesh.rotation.y=turn
    group.add(mesh)
  }
}

/** Dark rafts of crust move on a much slower current than the incandescent
 * seams between them. Use the same field at crater and gallery scale. */
export function magma(group:Group,time:{value:number},x:number,y:number,z:number,width:number,length:number,scale:number){
  const m=new ShaderMaterial({
    side:DoubleSide,uniforms:{time,scale:{value:scale}},
    vertexShader:`
      varying vec2 p;
      void main(){
        p=position.xy;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:/* glsl */`
      uniform float time;
      uniform float scale;
      varying vec2 p;
      ${flowNoise}
      void main(){
        vec2 q=p/scale;
        float t=time*.097;
        vec2 drift=vec2(cos(.6*t),sin(.8*t));
        vec2 heat=vec2(turbulent(q*.51+drift),turbulent(q*.47-drift+7.12));
        vec2 v=q+heat*1.83;
        float crust=turbulent(v*1.11+vec2(t*.28,-t*.15));
        float fissure=abs(crust-.45+.09*noise2(v*5.+t));
        float glow=exp(-10.*fissure);
        float liquid=1.-smoothstep(.17,.68,crust+heat.x*.35);
        float melt=pow(glow,1.7);
        vec3 c=mix(vec3(.043,.021,.026),vec3(.31,.055,.016),glow+liquid);
        c+=vec3(.87,.117,.018)*pow(glow,.84);
        c+=vec3(.98,.57,.064)*melt*(.7+liquid*.69);
        float sparks=smoothstep(.57,.79,turbulent(v*7.-heat*2.+t))*melt;
        c+=vec3(.49,.38,.19)*sparks;
        gl_FragColor=vec4(c,1.);
      }`
  })
  m.userData.transient=true
  const sheet=new Mesh(new PlaneGeometry(width,length),m)
  sheet.rotation.x=-Math.PI/2
  sheet.position.set(x,y,z)
  group.add(sheet)
}

/** The plume is a stack of wind-sheared turbulent puffs. The bottom layer
 * remains rooted below the crater lip. Only the vent lights it from beneath. */
export function plume(group:Group,time:{value:number}){
  const m=new ShaderMaterial({transparent:true,depthWrite:false,uniforms:{time},
    vertexShader:/* glsl */`
      uniform float time;
      varying vec2 p;
      varying float phase;
      varying float age;
      varying float closeFade;
      void main(){
        phase=instanceMatrix[3].x;
        age=phase/18.;
        p=uv*2.-1.;
        float f=age+.013*sin(phase*2.67+time*.7);
        float height=112.+1440.*f;
        float size=152.+360.*f;
        vec3 centre=vec3(56.*f*sin(time*.49+age*17.)+840.*f*f,height,-98.*f+91.*f*cos(f*23.+time*.38));
        vec4 v=modelViewMatrix*vec4(centre,1.);
        closeFade=smoothstep(.01,.081,-v.z);
        v.xy+=position.xy*2.*size*.001;
        gl_Position=projectionMatrix*v;
      }`,
    fragmentShader:/* glsl */`
      uniform float time;
      varying vec2 p;
      varying float phase;
      varying float age;
      varying float closeFade;
      ${flowNoise}
      void main(){
        if(dot(p,p)>1.16)discard;
        vec2 uv=p*3.07+vec2(phase*2.73,phase*2.36-time*.378);
        float d=turbulent(uv+vec2(turbulent(uv*1.19),.44));
        float concentration=(1.-smoothstep(.16,1.04,length(p)+.77*(d-.51)));
        float heat=exp(-age*9.)*(1.-smoothstep(-.24,.46,p.y));
        vec3 col=mix(vec3(.088,.079,.083),vec3(.333,.292,.279),d*d+age*.37);
        col+=vec3(.73,.19,.013)*heat*(.35+d);
        float alpha=concentration*(.29+.43*d)*(1.-smoothstep(.54,1.,age))*closeFade;
        gl_FragColor=vec4(col,alpha);
      }`
  })
  m.userData.transient=true
  const cloud=new InstancedMesh(new PlaneGeometry(1,1),m,18)
  const placement=new Matrix4()
  for(let i=0;i<18;i++)cloud.setMatrixAt(i,placement.makeTranslation(i,0,0))
  cloud.frustumCulled=false
  cloud.renderOrder=2
  group.add(cloud)
}
