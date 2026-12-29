import { mineLights } from './minelight'
import { hallM } from '../world/rohan'
import { hallFloor,hallZ } from '../world/interiors'
import { millProfile } from '../world/surfaces'
import { logFire,magma,plume } from './fire'
import {
  AdditiveBlending, BufferGeometry, CanvasTexture,
  Float32BufferAttribute, Group, Points, PointsMaterial,
  Sprite, SpriteMaterial, Vector3
} from 'three'
import { random, clamp } from '../world/math'
import { type Plan } from '../world/settlement'
import { fallingWater } from './cascades'
import { type Kit } from './kit'

function halo() {
  const c=document.createElement('canvas')
  c.width=c.height=96
  const ctx=c.getContext('2d')!
  const grad=ctx.createRadialGradient(48,48,0,48,48,48)
  grad.addColorStop(0,'#fff');grad.addColorStop(.29,'#ffffffa6');grad.addColorStop(.67,'#ffffff41');grad.addColorStop(1,'#fff0')
  ctx.fillStyle=grad;ctx.fillRect(0,0,96,96)
  return new CanvasTexture(c)
}
const glow=halo()

export class Effects {
  group=new Group()
  private water=new Group()
  private air=new Group()
  private time={value:0}
  private day={value:1}
  private particles:{mesh:Sprite;start:Vector3;scale:number;phase:number;opacity:number}[]=[]
  private ash?:Points
  constructor(plan:Plan,k:Kit) {
    const s=plan.site
    this.group.add(this.water,this.air)
    const smoke=(x:number,y:number,z:number,size:number,c:number,opacity:number,water=false)=>{
      const mat=new SpriteMaterial({map:glow,depthWrite:false,opacity,color:c,transparent:true})
      mat.userData.transient=true
      const mesh=new Sprite(mat)
      mesh.scale.set(size,size,1)
      mesh.position.set(x,y,z)
      ;(water?this.water:this.air).add(mesh)
      this.particles.push({mesh,start:mesh.position.clone(),scale:size,phase:k.rng(),opacity})
    }

    if(s.id==='black-gate')for(const side of [-1,1])for(const z of [-5.2,22.4])
      logFire(this.air,this.time,side*11.36,4.3,z,2.73,3.42)
    if(s.id==='erebor'){
      mineLights(this.air,this.time,this.day,true)
      for(let i=0;i<21;i++)smoke(12.88+k.rng()*3.28,-.31,-142.31+k.rng()*3.19,2.17,0xd0faff,.54,true)
    }
    if(s.id==='moria')mineLights(this.air,this.time,this.day)
    else if(s.id==='edoras'){
      for(let j=-3;j<=3;j++){
        logFire(this.air,this.time,0,hallM+.55,j*1.49,1.65+k.rng()*.26,1.51+k.rng()*.74)
      }
      for(let j=0;j<10;j++)smoke((k.rng()-.5)*2,hallM+21.46,(k.rng()-.5)*10,3.93+k.rng()*1.31,0xe8dfce,.19)
    }else if(s.id==='rivendell'){
      logFire(this.group,this.time,0,k.ground(0,hallZ)+hallFloor+.72,hallZ-9.16,4.84,3.14)
    }else if(s.id==='hobbiton'){
      logFire(this.group,this.time,-50,k.ground(-50,-140)+.4,-144.61,1.82,1.27)
      const mill=plan.buildings.find(b=>b.type==='mill')
      if(mill){
        const {x,z,water}=millProfile(mill,k.ground)
        for(let i=0;i<19;i++)smoke(x+1.62+(k.rng()-.5)*.64,water+.1,z+(k.rng()-.5)*1.73,.66+k.rng(),0xeaf9ec,.53,true)
      }
    }
    if(s.feature==='waterfall'||s.id==='rauros')fallingWater(this.water,k,s.id==='rauros',this.time,this.day,smoke)
    if(s.id==='mount-doom'||s.feature==='volcano'){
      magma(this.air,this.time,0,79,0,284,284,23)
      plume(this.air,this.time)
      if(s.id==='mount-doom'){
        magma(this.air,this.time,476,1.6,0,49,34,6.5)
        for(let j=0;j<8;j++){
          const z=(k.rng()-.5)*18
          smoke(483+k.rng()*11,2,z,6+k.rng()*10,0xff6815,.34)
          smoke(477+k.rng()*13,4,z,11+k.rng()*10,0xbf4b25,.17)
        }
      }
      const geom=new BufferGeometry()
      const pos=[],rng=random(3142)
      for(let i=0;i<700;i++)pos.push((rng()-.5)*220,rng()*280,(rng()-.5)*220)
      geom.setAttribute('position',new Float32BufferAttribute(pos,3))
      const mat=new PointsMaterial({color:0xff8532,size:.0021,map:glow,blending:AdditiveBlending,transparent:true,depthWrite:false})
      mat.userData.transient=true
      this.ash=new Points(geom,mat);this.ash.position.y=82;this.air.add(this.ash)

    }
    if (s.style==='shire'||s.style==='eriador'||s.style==='rohan') {
      for(const b of plan.buildings) {
        if(k.rng()>.35||s.id==='edoras')continue
        for(let i=0;i<3;i++)smoke(b.x-2,k.ground(b.x,b.z)+b.height+1,b.z,3.65,0xdddccf,.21)
      }
    }
  }
  update(t:number,hours:number,rivers:boolean,buildings:boolean) {
    this.water.visible=rivers
    this.air.visible=buildings
    this.time.value=t
    this.day.value=clamp(1.5*Math.sin((hours-6)*Math.PI/12))
    for(const p of this.particles) {
      const mist=p.mesh.parent===this.water
      const f=(t*(p.scale>80?.07:.16)+p.phase)%1
      p.mesh.position.copy(p.start)
      p.mesh.position.y+=f*p.scale*(mist?.55:2.9)
      p.mesh.position.x+=p.scale*(f*f*.53+Math.sin(f*4)*.15)
      p.mesh.scale.setScalar(p.scale*(.73+f))
      p.mesh.material.opacity=p.opacity*Math.sin(f*Math.PI)*(mist?.34+.66*this.day.value:1)
    }
    if(this.ash) {
      this.ash.rotation.y=t*.07
      const a=this.ash.geometry.getAttribute('position')
      for(let i=0;i<a.count;i++)a.setY(i,(i*73.92+t*(14+(i%7)*1.4))%280)
      a.needsUpdate=true
    }
  }
  dispose() {
    for(const p of this.particles)p.mesh.material.dispose()
    if(this.ash){this.ash.geometry.dispose();(this.ash.material as PointsMaterial).dispose()}
  }
}
