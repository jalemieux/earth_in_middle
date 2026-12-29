import {
  BufferGeometry, DoubleSide, Float32BufferAttribute, Group, Mesh, ShaderMaterial,
} from 'three'
import { mix, noise, random } from '../world/math'
import { cliff, falls } from '../world/landforms'
import { flowNoise, flowVertex } from './fire'
import type { Kit } from './kit'

type Time={value:number}
type Plume=(x:number,y:number,z:number,size:number,c:number,opacity:number,water?:boolean)=>void

/** Fractured strata on both banks and below each shelf. All rocks are also
 * part of the portable mesh. Their tops follow the local height field. */
export function gorge(k:Kit,great:boolean,detail=0) {
  const rng=random(great?68:732)
  const palettes=[0xadada6,0x948e87,0xa39789,0x888c88,0xb8a693,0x8e8b7d,0x726760]
  const rock=(x:number,y:number,z:number,w:number,h:number,d:number,moss=false)=>{
    const tint=palettes[Math.floor(rng()*palettes.length)]
    k.add(rng()<.4?'ledge':'slab','rock',tint,x,y,z,w,h,d,(rng()-.5)*.23,rng()*6.28,(rng()-.5)*.33)
    if(moss){
      k.add('slab','sod',0x8c9956,x+.05*w,y+h*.45,z,w*.93,h*.12,d*.94,0,rng()*.31)
      for(let j=0;j<4;j++)k.add('bush','leaves',j%2?0x48613a:0x40592e,
        x+(rng()-.5)*w*.77,y+h*.54,z+(rng()-.5)*d*.82,2+rng()*4,1+rng()*3,2+rng()*4)
    }
  }
  if(great) {
    for(const side of [-1,1]){
      for(let i=0;i<99+detail*29;i++){
        const z=(rng()-.5)*512,x=side*(337+41*rng()+15*Math.sin(.032*z))
        const tall=4+Math.pow(rng(),2)*(z>76?14:41)
        rock(x,k.ground(x,z)+tall*.09,z,26+rng()*34,tall,8+38*rng(),rng()<.19&&Math.abs(x)>356)
      }
      for(let i=0;i<69;i++){
        const x=side*(343+rng()*304)
        const z=6+noise(x*.019,1,54)*49
        const size=16+rng()*43
        rock(x,k.ground(x,z)-size*.55,z,19+rng()*36,size*2.16,34+rng()*19,rng()<.23)
      }
    }
    for(let i=0;i<109+detail*27;i++){
      const x=(rng()-.5)*651
      const z=rng()<.44?-42-rng()**2*235:79+rng()**1.6*303
      const w=1.24+Math.pow(rng(),2)*15
      rock(x,k.ground(x,z)-w*.094,z,w,w*(.24+rng()*.59),w*1.8)
    }
    return
  }
  for(let i=0;i<64;i++){
    const x=(i-31.5)*13.8+(rng()-.5)*7
    const lip=-cliff(x*.001)*1000
    const low=k.ground(x,lip+2),high=k.ground(x,lip-48)
    const drop=high-low
    if(drop<12||falls.some(([c,w])=>Math.abs(x-c)<w*.67+9))continue
    const az=(rng()-.5)*15
    const groupWidth=12+22*rng()
    for(let j=0;j<5+detail;j++){
      const t=(j+rng())/(5+detail)
      const z=lip-41*t+az
      const y=low+t*drop
      const w=groupWidth*(.74+rng()*.4)
      rock(x-5+rng()*10,y,z,w,.24*drop+rng()*11,w*.74,rng()<.25)
      if(rng()<.69)rock(x,y+2,z+5,w*1.42,3+rng()*5,w,rng()<.23)
    }
    for(let j=0;j<4;j++){
      const px=x+(rng()-.5)*14,z=lip+6*rng()
      const h=4+rng()*16
      rock(px,k.ground(px,z)+.19*h,z,12,h,11,rng()<.31)
    }
  }
}

function patch(group:Group,rows:number,cols:number,m:ShaderMaterial,
    point:(u:number,t:number)=>number[]) {
  const coords=[],uv=[],indices=[]
  for(let i=0;i<=rows;i++)for(let j=0;j<=cols;j++){
    const u=j/cols,t=i/rows,k=i*(cols+1)+j
    coords.push(...point(u,t));uv.push(u,t)
    if(i<rows&&j<cols)indices.push(k,k+cols+1,k+1,k+1,k+cols+1,k+cols+2)
  }
  const geometry=new BufferGeometry()
  geometry.setAttribute('position',new Float32BufferAttribute(coords,3))
  geometry.setAttribute('uv',new Float32BufferAttribute(uv,2))
  geometry.setIndex(indices)
  m.forceSinglePass=true
  m.userData.transient=true
  const mesh=new Mesh(geometry,m)
  mesh.renderOrder=2
  group.add(mesh)
}
function water(time:Time,day:Time,w:number,splash:boolean,offset:number){
  return new ShaderMaterial({
    vertexShader:flowVertex,side:DoubleSide,transparent:true,depthWrite:false,
    uniforms:{time,day,width:{value:w},seed:{value:offset}},
    fragmentShader:/* glsl */`
      varying vec2 p;
      uniform float day,time,width,seed;
      ${flowNoise}
      void main(){
        float x=p.x*width;
        float y=p.y;
        float dt=time*.58;
        float bank=min(p.x,1.-p.x);
        float edge=smoothstep(.0,width>99.?.036:.16,bank);
        vec2 g=vec2(x*.54+seed,y*8.8-dt*2.5);
        float r=turbulent(g);
        float f=turbulent(g*vec2(2.9,2.46)+time*.29);
        #ifdef FOAM
          float cloud=turbulent(vec2(x*.074+seed,y*4.-dt*.68));
          float churn=mix(f,r,.42)*.75+cloud*.44;
          float fade=smoothstep(.04,.31,y)*(1.-smoothstep(.36,1.,y));
          float opacity=smoothstep(.14,.79,churn*fade*1.38)*edge;
          vec3 color=mix(vec3(.09,.39,.41),vec3(.985,.985,.961),smoothstep(.29,.795,churn));
        #else
          vec2 warp=vec2(turbulent(vec2(x*.19,y*3.-dt*.65)),r);
          vec2 st=vec2(x*.58+.95*(warp.x-.5),y*3.-dt*2.1);
          float stream=turbulent(st*vec2(2.46,.76)+seed)+.34*r;
          float spray=turbulent(st*vec2(3.4,9.37)+f*.54);
          float v=.38*stream+.23*r+.29*f+.22*spray;
          float chutes=noise2(vec2(x*.19,.6+seed));
          float alpha=mix(.79,1.,chutes)*smoothstep(.08,.71,v+.26*chutes);
          float opacity=edge*alpha*smoothstep(.0,.076,y)*(1.-smoothstep(.935,1.,y));
          vec3 color=mix(vec3(.18,.433,.45),vec3(.64,.82,.844),smoothstep(.16,.61,v));
          color=mix(color,vec3(.988,.992,.983),smoothstep(.58,.92,v+.085*y));
          color*=.75+.26*smoothstep(.02,.5,y)+.18*r;
        #endif
        gl_FragColor=vec4(color*mix(vec3(.21,.29,.38),vec3(1.),day),opacity);
      }`,defines:splash?{FOAM:1}:{}
  })
}

/** The parabolic water curtain is anchored to the lip, accelerated down
 * the face, and broken into foam over the receiving pool. */
export function fallingWater(group:Group,k:Kit,great:boolean,time:Time,day:Time,mist:Plume){
  const rng=random(great?2938:2681)
  const sources=great?[[0,685]]:falls
  for(const [x,width] of sources){
    const lip=(px:number)=>great?-37:-cliff(px*.001)*1000-50
    const run=great?113:73
    const base=k.ground(x,lip(x)+run+12)
    const head=k.ground(x,lip(x))
    const band=great?302:17
    patch(group,72,band,water(time,day,width,false,x),(u,t)=>{
      const px=x+width*(u-.5)*(great?1:1+t*.482)
      const variation=noise(px*.091,38,89)+noise(px*.41,t*3,9)*.39
      const dz=lip(px)+run*t+variation*(great?8:2.3)*t
      const top=great?head:mix(head,k.ground(px,lip(px)),.68)
      const h=top-(top-base)*(t*t*1.016+.014*t)
      const y=Math.max(h,k.ground(px,dz)+.38)+variation*t*(great?2.9:.79)
      return [px,y-t**12*2.1,dz]
    })
    const span=great?326:37
    patch(group,33,band,water(time,day,width,true,x),(u,t)=>{
      const px=x+width*(u-.5)*(great?1:2.46)
      const z=lip(px)+run+span*(t-.3)
      return [px,k.ground(px,z)+.22+.23*noise(px*.48,z*.55,312),z]
    })
    const n=great?58:14
    for(let i=0;i<n;i++){
      const px=x+(rng()-.5)*width*(great?1.03:1.83)
      const z=lip(px)+run+(great?67:19)*rng()
      mist(px,base+rng()*(great?24:6),z,(great?58:15)*(1+rng()),0xd6eeed,.39,true)
    }
  }
}
