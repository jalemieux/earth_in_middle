import { featureAt } from '../world/details'
import { farms, cultivateMask } from '../world/countryside'
import {
  BufferGeometry, Color, DoubleSide, Float32BufferAttribute, Group, InstancedMesh,
  Matrix4, MeshLambertMaterial, Quaternion, Vector3, type Scene,
} from 'three'
import { clamp, hash2, noise, random, smooth, TAU } from '../world/math'
import { lakeSurface } from '../world/lakes'
import { corridor } from '../world/network'
import { bank, laneDistance, type Plan } from '../world/settlement'
import { type World } from '../world/terrain'
import { Kit, release } from './kit'
import type { Districts } from './districts'
import type { Navigation } from './navigation'
import type { Layers } from './options'

/** A clump is a few curved leaves sharing a dark root, never a flat billboard.
 * Varying their orientation and height keeps a moving observer above the same grass. */
function tuft(flower:boolean,grain=false) {
  const rng=random(flower?9631:411),pos:number[]=[],col:number[]=[],idx:number[]=[]
  for(let i=0;i<(flower?5:grain?6:9);i++){
    const angle=i*TAU*.382,dir=Math.cos(angle),side=Math.sin(angle)
    const x=dir*rng()*.26,z=side*rng()*.26
    const bend=grain?.065+.12*rng():.11+.24*rng()
    const w=grain?.011:.017+rng()*.024,h=grain?.78+rng()*.22:.47+rng()*.53
    const j=pos.length/3
    for(const [t,width] of [[-.1,1],[.55,.64],[1,grain?.63:.035]]) {
      for(const a of [-1,1]) {
        pos.push(x+t*t*bend*dir+w*a*width*side,t*h,z+t*t*bend*side-w*a*width*dir)
        const v=.16+(.83+rng()*.21)*smooth(-.25,.92,t)
        col.push(v,v,v*.86)
      }
    }
    idx.push(j,j+1,j+3,j,j+3,j+2,j+2,j+3,j+5,j+2,j+5,j+4)
    if(grain){
      // The ear and the top leaf curve with the stem in the wind shader.
      const start=pos.length/3
      for(const [t,width] of [[.87,0],[.97,.027],[1.082,.016],[1.148,0]]){
        const ox=x+bend*t*t*dir,oz=z+bend*t*t*side
        for(const sign of [-1,1]){
          pos.push(ox+side*sign*width,t*h,oz-sign*dir*width)
          col.push(1+.26*t,.72+.42*t,.47+.45*t)
        }
      }
      idx.push(start,start+2,start+3,start+2,start+3,start+5,start+2,start+5,start+4,start+4,start+5,start+6)
      const l=pos.length/3
      pos.push(x+bend*.25*dir,h*.5,z+bend*.25*side,x-.07*dir+.031*side,h*.685,z-.07*side-.031*dir,
        x-.07*dir-.031*side,h*.685,z-.07*side+.031*dir,x-.163*dir,h*.74,z-.163*side)
      col.push(.19,.25,.11,.58,.58,.34,.67,.62,.38,.91,.84,.51)
      idx.push(l,l+1,l+2,l+2,l+1,l+3)
    }
  }
  if(flower) {
    for(let i=0;i<6;i++){
      const a=TAU*i/6,dx=Math.sin(a),dz=Math.cos(a)
      const j=pos.length/3
      pos.push(0,.94,0,.053*dx+.027*dz,.967,.053*dz-.027*dx,.101*dx,.983,.101*dz,.053*dx-.027*dz,.967,.053*dz+.027*dx)
      for(let k=0;k<4;k++)col.push(3.1,k?3:1.5,k?3:.12)
      idx.push(j,j+1,j+2,j,j+2,j+3)
    }
    const j=pos.length/3
    pos.push(-.01,0,0,.01,0,0,.009,.94,0,-.009,.94,0)
    for(let k=0;k<4;k++)col.push(.51,.53,.17)
    idx.push(j,j+1,j+2,j,j+2,j+3)
  }
  const geo=new BufferGeometry()
  geo.setAttribute('position',new Float32BufferAttribute(pos,3))
  geo.setAttribute('color',new Float32BufferAttribute(col,3))
  geo.setIndex(idx)
  // Upward-biased normals are a cheap approximation of light through foliage.
  const normal=pos.map((p,i)=>i%3===1?.92:p)
  geo.setAttribute('normal',new Float32BufferAttribute(normal,3))
  geo.userData.shared=true
  return geo
}
const tufts=[tuft(false),tuft(true),tuft(false,true)]
const trunk=new Vector3(0,1,0)
const meadow=[0x708435,0x90a744,0x829641,0xb2ad51,0x657838,0x52692d].map(c=>new Color(c))
const dry=[0xccae61,0xaa9349,0xa18d3a,0xc4b067].map(c=>new Color(c))
const barley=[0xcaac52,0xcebb64,0xbcab5a,0xc2b256].map(c=>new Color(c))
const wheat=[0xe9bd5e,0xf4cc6e,0xe8c873,0xe6b85d].map(c=>new Color(c))
function occupied(plan:Plan,x:number,z:number) {
  if(Math.abs(x)>712||Math.abs(z)>712)return false
  if(featureAt(plan,x,z,.16))return true
  const l=plan.landmark
  if(l==='gate'||l==='darkTower')return true
  if(l==='dwarfGate'&&Math.abs(x)<67&&z<27&&z> -159)return true
  if(l==='mallorn'&&(Math.hypot(x,z)<19||Math.abs(Math.hypot(x,z)-177)<14))return true
  if(l==='greatHall'&&Math.abs(x)<67&&z<181&&z> -229)return true
  if(l==='whiteCity'&&x*x+z*z<350*350)return true
  if(l==='docks'||l==='caldera')return true
  if(l==='sanctuary'&&Math.abs(x)<41&&z<-13&&z>-67)return true
  if(l==='meadHall'&&Math.abs(x)<19&&z<29&&z>-54)return true
  for(const b of plan.buildings) {
    if(Math.abs(b.x-x)>b.width+.6||Math.abs(b.z-z)>b.width+.6)continue
    const dx=x-b.x,dz=z-b.z
    if(b.type==='smial') {
      if((dx*.65)**2+dz*dz<(b.width*.48)**2 || Math.abs(dx)<1.6&&Math.abs(dz)<b.width*.71)return true
    }else if(dx*dx+dz*dz<(b.width*.64)**2)return true
  }
  return false
}
type Blade={x:number;y:number;z:number;h:number;w:number;t:number;color:Color}

export class Meadow {
  private group=new Group()
  private last=''
  private mat=new MeshLambertMaterial({side:DoubleSide,vertexColors:true})
  private time={value:0}
  constructor(private scene:Scene,private world:World,private nav:Navigation,private district:Districts){
    this.mat.onBeforeCompile=s=>{
      s.uniforms.wind=this.time
      s.vertexShader='uniform float wind;\n'+s.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        vec2 p=instanceMatrix[3].xz;
        transformed.x+=position.y*position.y*.077*sin(.42*p.x+.18*p.y+wind*2.13);
        transformed.z+=position.y*.043*cos(.74*p.y-wind*1.73);`)
      s.fragmentShader=s.fragmentShader.replace('normal *= faceDirection;', 'normal *= 1.0;')
    }
  }
  update(layers:Layers,time:number) {
    this.time.value=time
    const nav=this.nav
    this.group.visible=layers.trees&&nav.span<.148
    if(!this.group.visible)return
    const x=Math.round(nav.camera.position.x*1000/9)*9,z=Math.round(nav.camera.position.z*1000/9)*9
    const band=nav.span>.05?1:0
    const key=[x,z,band,this.district.revision,layers.structures,layers.quality,this.world.resolution(nav.state),this.world.version].join()
    if(this.last===key)return
    this.last=key
    release(this.group)
    this.group=new Group()
    this.group.position.set(x*.001,0,z*.001)
    this.group.scale.setScalar(.001)
    this.scene.add(this.group)
    const plan=this.district.plan
    const getHeight=this.world.sampler((x-103)/1000,(z-103)/1000,.206)
    const env=this.world.environment(x/1000,z/1000)
    const ash=env.ash||env.celsius<=-8
    const crop=layers.structures?cultivateMask(farms(this.world,x*.001,z*.001,.062)):undefined
    const shire=plan?.site.style==='shire'
    const rohan=plan?.site.style==='rohan'
    const palette=(rohan||env.moisture<.4)&&!shire?dry:meadow
    const stems:Blade[][]=[[],[],[]]
    const stones=new Kit((a,b)=>getHeight((x+a)*.001,(z+b)*.001),18)
    const seed=plan?.site.seed??810
    const quality=layers.quality
    for(let ring=band;ring<2;ring++) {
      const step=(ring?.906:.318)/Math.sqrt(quality)
      const i0=Math.floor(x/step),j0=Math.floor(z/step)
      const r=ring?54:18,n=Math.ceil(r/step)
      for(let j=j0-n;j<=j0+n;j++)for(let i=i0-n;i<=i0+n;i++) {
        const px=(i+hash2(i,j,seed+61))*step,pz=(j+hash2(i,j,seed+62))*step
        const dx=px-x,dz=pz-z
        const d2=dx*dx+dz*dz
        if(d2>r*r||d2<((ring&&!band)?324:0))continue
        const a=px*.001,b=pz*.001
        const v=hash2(i,j,seed)
        const u=hash2(i,j,218)
        if((ash&&v>.024)||corridor(a,b,true,.01*.01)||corridor(a,b,false))continue
        const land=crop?.(a,b)
        if(land==='yard'||land==='tilled')continue
        if(land==='wheat'||land==='barley'){
          const h=getHeight(a,b)
          const field=land==='wheat'?wheat:barley
          const height=(land==='wheat'?1.04:.83)*(.84+.24*v+.27*noise(px*.26,pz*.27,19))
          const w=ring?1.8:.77
          stems[2].push({x:dx,y:h-.032,z:dz,h:height*w**.09*smooth(2900,1450,d2),w,t:u*TAU,color:field[(v*field.length)|0]})
          continue
        }
        const stone=v<.009||ash
        if(!stone&&v>.74+noise(px*.15,pz*.15,54)*.66)continue
        const h=getHeight(a,b)
        if(h<.13||h>2880||lakeSurface(a,b,h))continue
        let edge=10
        if(plan){
          const lx=px-plan.site.x*1000,lz=pz-plan.site.z*1000
          if(bank(plan.site,lx,lz)<.1||occupied(plan,lx,lz))continue
          edge=laneDistance({x:lx,z:lz},plan.lanes)
          if(edge<-.2&&!stone)continue
        }
        if(stone) {
          const l=(edge<0?.044:ash?1.21:.31)*(.38+1.84*u)
          stones.add('jewel','rock',ash?0x968d80:0xcac6a4,dx,h,dz,l,l*.69,l*.87,0,u*TAU)
          continue
        }
        const large=clamp(.45+noise(px*.117,pz*.117,700)*.97)
        const height=(.12+large*.29)*(rohan?1.56:1)*(.57+u*.84)*(.28+.72*smooth(0,1,edge))
        const flower=v>.33&&hash2(i,j,214)<(shire?.105:.023)
        const color=flower?new Color(v>.63?0xeca992:0xecce7a):palette[(hash2(i,j,41)*palette.length)|0]
        stems[Number(flower)].push({x:dx,y:h-.032,z:dz,h:height,w:ring?.91:.55,t:hash2(i,j,993)*TAU,color})
      }
    }
    const m=new Matrix4(),q=new Quaternion(),p=new Vector3(),v=new Vector3()
    stems.forEach((list,j)=>{
      if(!list.length)return
      const mesh=new InstancedMesh(tufts[j],this.mat,list.length)
      for(let i=0;i<list.length;i++){
        const t=list[i]
        m.compose(p.set(t.x,t.y,t.z),q.setFromAxisAngle(trunk,t.t),v.set(t.w,t.h,t.w))
        mesh.setMatrixAt(i,m)
        mesh.setColorAt(i,t.color)
      }
      mesh.receiveShadow=true
      this.group.add(mesh)
    })
    this.group.add(stones.flush())
  }
}
