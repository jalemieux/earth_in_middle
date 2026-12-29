import {
  Color, DynamicDrawUsage, Euler, Group, InstancedMesh, Matrix4, MeshStandardMaterial, Quaternion, Vector3,
  type BufferGeometry,
} from 'three'
import { clamp, TAU } from '../world/math'
import { neighbourhood } from '../world/community'
import { Community, type Activity } from '../world/life'
import { openLane, type Resident } from '../world/motion'
import type { Plan } from '../world/settlement'
import { deck, type Height } from '../world/surfaces'
import { geometries } from './kit'

const cloth=new MeshStandardMaterial({roughness:.91})
const coats=[0x85513b,0x486b44,0x925f32,0x476375,0x78342a,0x648372,0x79725a]
const skin=[0xc6875b,0xf2ba89,0xd19c71,0xa16b47,0xc4906e]
const hair=[0x74492f,0x4e3728,0xbb833d,0x936746,0x564035]
const boots=0x452f25
const leather=0x633e25
const lining=0xb8a586
const euler=new Euler()
const rot=new Quaternion(),position=new Vector3(),scale=new Vector3(),bone=new Matrix4(),base=new Matrix4()
const tint=new Color()

class Parts {
  mesh:InstancedMesh
  constructor(g:BufferGeometry,n:number,parent:Group){
    this.mesh=new InstancedMesh(g,cloth,n)
    this.mesh.count=0
    this.mesh.instanceMatrix.setUsage(DynamicDrawUsage)
    this.mesh.castShadow=this.mesh.receiveShadow=true
    this.mesh.frustumCulled=false
    parent.add(this.mesh)
  }
  part(c:number,x:number,y:number,z:number,w:number,h:number,d:number,pitch=0,roll=0) {
    rot.setFromEuler(euler.set(pitch,0,roll))
    const m=bone.compose(position.set(x,y,z),rot,scale.set(w,h,d))
    const idx=this.mesh.count++
    this.mesh.setMatrixAt(idx,m.premultiply(base))
    this.mesh.setColorAt(idx,tint.set(c))
  }
  upload(){
    if(!this.mesh.count)return
    this.mesh.instanceMatrix.needsUpdate=true
    this.mesh.instanceColor!.needsUpdate=true
  }
}
/** Articulated walkers use four shared batches. A planted foot stays in place for
 * half a stride and the swing foot clears the ground over the other half. */
export class Population {
  group=new Group()
  readonly visible=new Map<number,Activity&{height:number}>()
  private lastSave=0
  private key:string
  readonly town:Community
  private shape:Parts
  private coat:Parts
  private limb:Parts
  private cube:Parts
  private parts:Parts[]
  constructor(private plan:Plan, private height:Height,seconds:number,hours:number) {
    const streets=neighbourhood(plan)
    this.key='middle-earth/community/v1/'+streets.signature
    let previous
    if(streets.people.length){
      try{previous=JSON.parse(localStorage.getItem(this.key)??'null')}catch{/* Session only. */}
    }
    this.town=new Community(plan,streets,seconds,hours,previous)
    this.lastSave=seconds
    const count=Math.max(1,streets.people.length)
    this.shape=new Parts(geometries.bush,count*25,this.group)
    this.coat=new Parts(geometries.post,count*12,this.group)
    this.limb=new Parts(geometries.column,count*21,this.group)
    this.cube=new Parts(geometries.box,count*9,this.group)
    this.parts=[this.shape,this.coat,this.limb,this.cube]
  }
  save(){
    if(!this.town.map.people.length)return
    const data=this.town.state
    this.lastSave=data.at
    try{
      // Replace corrupt saves. Another tab that is still running may be newer.
      let newer
      try{newer=JSON.parse(localStorage.getItem(this.key)??'null')}catch{/* Repaired below. */}
      if(newer?.at>data.at&&newer.at<=Date.now()/1000&&newer.signature===data.signature)return
      localStorage.setItem(this.key,JSON.stringify(data))
    }catch{/* A private tab or a full store may be read-only. */}
  }
  update(seconds:number,hours:number,x:number,z:number,show:boolean) {
    this.group.visible=show
    this.visible.clear()
    if(!show)return
    this.town.advance(seconds,hours)
    if(seconds-this.lastSave>=32)this.save()
    for(const group of this.parts)group.mesh.count=0
    for(let i=0;i<this.town.map.people.length;i++) {
      const a=this.town.observe(i)
      if(!a||!openLane(this.plan,a.x,a.z))continue
      const p=a.person
      const d2=(x-a.x)**2+(z-a.z)**2
      if(d2>459**2||d2<.62**2)continue
      const h=deck(this.plan,a.x,a.z,this.height(a.x,a.z),this.height)
      this.visible.set(i,{...a,height:h})
      const scale=p.height/1.75
      base.makeRotationY(a.yaw).setPosition(a.x,h,a.z).scale(position.setScalar(scale))
      this.pose(p,a.stride,a.moving,seconds,a.load,a.order.job)
    }
    for(const p of this.parts)p.upload()
  }
  private pose(p:Resident,cycle:number,moving:boolean,seconds:number,load:number,job:string){
    const {limb,shape,cube,coat}=this
    const dye=coats[Math.floor(p.dye*coats.length)],face=skin[Math.floor(p.dye*skin.length)]
    const locks=hair[Math.floor((p.dye*43%1)*hair.length)]
    const gait=moving?1:0
    const bob=gait*Math.cos(cycle*TAU*2)*.017+.004*Math.sin(seconds*3+p.offset)
    const hips=.865-bob
    for(const side of [-1,1]) {
      const t=(cycle+(side===1?.5:0))%1
      const footZ=gait*(t<.5?(.5-2*t):-.5*Math.cos((t-.5)*TAU))*.65
      const lift=gait*.135*Math.max(0,-Math.sin(t*TAU))
      const x=side*.101,ankle=.09+lift
      const dist=Math.hypot(hips-ankle,footZ)
      const bend=Math.sqrt(Math.max(0,.433**2-(dist*.5)**2))
      const kneeZ=footZ*.5+(hips-ankle)/dist*bend
      const kneeY=(hips+ankle)*.5+footZ/dist*bend
      const angle=Math.atan2(kneeZ,hips-kneeY)
      limb.part(0x49413a,x,(hips+kneeY)*.5,kneeZ*.5,.17,.455,.18,-angle)
      limb.part(boots,x,(kneeY+ankle)*.5,(footZ+kneeZ)*.5,.132,.441,.14,Math.atan2(kneeZ-footZ,kneeY-ankle))
      shape.part(boots,x,ankle-.018,footZ+.065,.153,.141,.287,lift*1.5)
      const swing=.38*Math.cos(t*TAU)*gait
      const elbowZ=-Math.sin(swing)*.301,elbowY=hips+.519-.314*Math.cos(swing)
      const handZ=elbowZ-.289*Math.sin(swing-.23),handY=elbowY-.289*Math.cos(swing-.23)
      limb.part(dye,side*.227,hips+.519-.156*Math.cos(swing),elbowZ*.5,.141,.344,.144,swing,-side*.08)
      limb.part(dye,side*.241,(elbowY+handY)*.5,(handZ+elbowZ)*.5,.126,.317,.127,swing-.23)
      shape.part(face,side*.24,handY,handZ,.103,.152,.115)
    }
    coat.part(dye,0,hips+.185,0,.404,.63,.339)
    coat.part(dye,0,hips+.44,0,.471,.26,.349)
    coat.part(leather,0,hips+.113,0,.445,.069,.373)
    coat.part(lining,0,hips+.543,.02,.457,.058,.342)
    cube.part(0xae8d4e,0,hips+.119,.188,.101,.068,.023)
    shape.part(face,0,hips+.711,.029,.241,.294,.242)
    shape.part(locks,0,hips+.787,-.014,.279,.201,.268)
    shape.part(locks,0,hips+.716,-.077,.258,.19,.14)
    shape.part(face,0,hips+.68,.143,.05,.054,.051)
    for(const side of [-1,1]) {
      shape.part(0x382820,side*.05,hips+.722,.139,.022,.016,.017)
      shape.part(face,side*.123,hips+.706,0,.042,.066,.045)
    }
    if(p.role==='gardener'||p.role==='market'){
      limb.part(0xbc9046,0,hips+.795,0,.48,.019,.47)
      coat.part(0xb0873e,0,hips+.84,0,.287,.123,.289)
    }
    if(p.role==='warden'){
      const accent=this.plan.site.style==='rohan'?0x356247:0x414960
      coat.part(accent,0,hips+.817,-.019,.307,.136,.301)
      coat.part(0xc59847,0,hips+.789,.003,.317,.031,.321)
      coat.part(accent,0,hips+.056,-.17,.466,.969,.15,.095)
      cube.part(0xe5b964,-.153,hips+.466,.155,.07,.069,.041)
    }else if(load&&(p.role==='gardener'||p.role==='market')){
      coat.part(0xc09252,0,hips+.261,-.321,.487,.448,.47,Math.PI)
      limb.part(0x744527,0,hips+.506,-.321,.502,.031,.48)
      const goods=this.town.map.supply
      for(let j=0;j<5;j++){
        const a=j*TAU/5,dx=.132*Math.cos(a),dz=-.321+.136*Math.sin(a)
        if(goods==='flour'){
          shape.part(0xeedfbf,dx,hips+.505,dz,.18,.21,.184)
          limb.part(0x956134,dx,hips+.594,dz,.095,.041,.093)
          shape.part(0xf5deaf,dx,hips+.633,dz,.124,.081,.11)
        }else if(goods==='oats'){
          limb.part(0xebb747,dx,hips+.631,dz,.079,.474,.081,.33*Math.sin(a),-.322*Math.cos(a))
          shape.part(0xf2c359,dx*1.54,hips+.85,dz+.067*Math.sin(a),.094,.19,.094)
        }else if(goods==='fish')shape.part(0x94a8b4,dx,hips+.559,dz,.094,.107,.284,-.94,.23)
        else if(goods==='fruit')shape.part(j%2?0xb33a1d:0xabb355,dx,hips+.544,dz,.148,.158,.15)
        else shape.part(j%2?0xd6a25d:0xe8ac62,dx,hips+.534,dz,.155,.145,.213)
      }
    }else if(load||p.pack&&job==='collect') {
      cube.part(leather,0,hips+.362,-.214,.38,.437,.19)
      cube.part(0xa6733d,0,hips+.521,-.323,.402,.18,.044)
      cube.part(0xe1be71,0,hips+.469,-.346,.054,.047,.013)
      if(load)limb.part(0xf4dca2,0,hips+.61,-.265,.159,.443,.159,0,TAU/4)
    } else {
      const hem=clamp(p.dye,.31,.67)
      coat.part(dye,0,hips+.126,-.161,.49,.894,.167,.109*hem)
    }
  }
}
