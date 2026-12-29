import { featureAt } from '../world/details'
import { farms, cultivateMask } from '../world/countryside'
import {
  BufferGeometry, CanvasTexture, Color, DoubleSide, Float32BufferAttribute, Group, InstancedMesh,
  Matrix4, MeshLambertMaterial, Quaternion, Vector3, type Scene
} from 'three'
import { clamp, distance, hash2, noise, random, smooth, TAU } from '../world/math'
import { corridor } from '../world/network'
import { SIZE } from '../world/catalog'
import { bank, laneDistance, stream, type Plan } from '../world/settlement'
import { type World } from '../world/terrain'
import { type Districts } from './districts'
import { type Navigation } from './navigation'
import { Kit, release } from './kit'
import { type Layers } from './options'

function branchTexture(pine:boolean) {
  const c=document.createElement('canvas')
  c.width=c.height=256
  const ctx=c.getContext('2d')!,rng=random(pine?311:118)
  ctx.lineCap='round'
  for(let k=0;k<31;k++) {
    const a=k*TAU/31, r=56+rng()*57
    const cx=pine?20+rng()*216:128+Math.sin(a)*r*.71
    const cy=pine?82+Math.abs(128-cx)*.7+rng()*31:124+Math.cos(a)*r*.8
    ctx.strokeStyle='#574633'
    ctx.lineWidth=2.3
    ctx.beginPath();ctx.moveTo(128,pine?51:220);ctx.quadraticCurveTo(128,143,cx,cy);ctx.stroke()
    for(let i=0;i<65;i++){
      const t=rng()*TAU,d=Math.sqrt(rng())*(pine?32:46)
      const x=cx+Math.cos(t)*d,y=cy+Math.sin(t)*d*(pine?1.65:1)
      const l=clamp(131+82*rng()+62*(.66-y/256),98,255)
      ctx.fillStyle='rgb('+l+','+l+','+l+')'
      ctx.beginPath()
      ctx.ellipse(x,y,pine?.95+rng()*.65:1.5+rng()*1.98,pine?7+rng()*8:3.3+rng()*3.5,pine?(x-128)*-.009:rng()*Math.PI,0,TAU)
      ctx.fill()
    }
  }
  const t=new CanvasTexture(c)
  t.anisotropy=2
  return t
}
type Tree={x:number;y:number;z:number;h:number;w:number;yaw:number;color:Color}
const foliage=[false,true].map(pine=>{
  const m=new MeshLambertMaterial({map:branchTexture(pine),alphaTest:.38,side:DoubleSide,vertexColors:true})
  m.onBeforeCompile=s=>{s.fragmentShader=s.fragmentShader.replace('normal *= faceDirection;', 'normal *= 1.0;')}
  return m
})
const wood=new MeshLambertMaterial({vertexColors:true,side:DoubleSide})
/** A branching trunk and layered sprays of leaves. The outer belt uses fewer
 * branches but shares the same seed, proportions and species as the centre. */
function prototype(pine:boolean,lod:number) {
  const rng=random(920+Number(pine))
  const surface=()=>{
    const pos:number[]=[],col:number[]=[],norm:number[]=[],tex:number[]=[],ind:number[]=[]
    return {
      quad(a:Vector3,b:Vector3,c:Vector3,d:Vector3,n:Vector3,lum:number) {
        const start=pos.length/3
        for(const v of [a,b,c,d]){
          pos.push(v.x,v.y,v.z)
          norm.push(n.x,n.y,n.z)
          const l=lum*(.78+.32*v.y)
          col.push(l,l,l)
        }
        tex.push(0,0,1,0,1,1,0,1)
        ind.push(start,start+1,start+2,start,start+2,start+3)
      },
      geometry(){
        const g=new BufferGeometry()
        for(const [field,v,k] of [['position',pos,3],['normal',norm,3],['color',col,3],['uv',tex,2]] as const)g.setAttribute(field,new Float32BufferAttribute(v,k))
        g.setIndex(ind);g.userData.shared=true
        return g
      }
    }
  }
  const trunk=surface(),leaves=surface()
  function branch(a:Vector3,b:Vector3,w:number,end:number){
    const count=lod===0?6:lod===1?4:3
    const up=b.clone().sub(a).normalize()
    const rot=new Quaternion().setFromUnitVectors(new Vector3(0,1,0),up)
    for(let i=0;i<count;i++) {
      const n=i*TAU/count,t=(i+1)*TAU/count
      const ray=(a:number)=>new Vector3(Math.cos(a),0,Math.sin(a)).applyQuaternion(rot)
      const p=ray(n),q=ray(t)
      trunk.quad(a.clone().addScaledVector(p,w),a.clone().addScaledVector(q,w),b.clone().addScaledVector(q,end),b.clone().addScaledVector(p,end),ray((n+t)*.5),.83+rng()*.22)
    }
  }
  branch(new Vector3(0,-.048,0),new Vector3(0,pine?.93:.64,0),pine?.017:.028,.005)
  const arms=pine?[22,12,7][lod]:[17,9,5][lod]
  for(let i=0;i<arms;i++) {
    const f=i/arms
    const a=i*2.399963
    const r=(pine?.24*(1-f)+.02:Math.sin(f*2.34+.56)*.29)*(.82+.34*rng())
    const y=pine?.22+f*.74:.56+f*.35
    const pos=new Vector3(Math.sin(a)*r,y,Math.cos(a)*r)
    if(lod<2)branch(new Vector3(0,pine?y+.016:.22+f*.33,0),pos,.013*(1-f*.42),.002)
    const bunches=[7,4,3][lod]
    for(let j=0;j<bunches;j++){
      const angle=j*TAU/bunches+a*.37
      const width=pine?(.14+r*.94):(.32+.12*rng())*(lod===2?1.42:1)
      const height=pine?.246+.16*(1-f):.27+rng()*.15
      const cx=pos.x*(pine?.64:(.46+rng()*.54)),cz=pos.z*(pine?.64:(.46+rng()*.54))
      const mid=new Vector3(cx,y+rng()*.063-.065,cz)
      const side=new Vector3(Math.cos(angle),0,Math.sin(angle)).multiplyScalar(width*.5)
      const tilt=(j%3===1?1.23:.16+rng()*.57)*(pine?.83:1)
      const up=new Vector3(Math.sin(angle)*Math.sin(tilt),Math.cos(tilt),-Math.cos(angle)*Math.sin(tilt)).multiplyScalar(height*.5)
      const n=new Vector3(cx,.26+f*.46,cz).normalize()
      leaves.quad(mid.clone().sub(side).sub(up),mid.clone().add(side).sub(up),
        mid.clone().add(side).add(up),mid.clone().sub(side).add(up),n,.91+rng()*.38)
    }
  }
  return [trunk.geometry(),leaves.geometry()]
}
const models=[false,true].map(t=>[0,1,2].map(i=>prototype(t,i)))
function scatter(group:Group,buckets:Tree[][]) {
  const q=new Quaternion(),m=new Matrix4(),pos=new Vector3(),sz=new Vector3(),up=new Vector3(0,1,0)
  const bark=new Color(0x6e533a)
  buckets.forEach((items,i)=>{
    if(!items.length)return
    const pine=i%2,lod=(i/2)|0
    models[pine][lod].forEach((g,leaves)=>{
      const mesh=new InstancedMesh(g,leaves?foliage[pine]:wood,items.length)
      mesh.name=leaves?'Canopy':'Branches'
      for(let j=0;j<items.length;j++) {
        const t=items[j]
        q.setFromAxisAngle(up,t.yaw)
        mesh.setMatrixAt(j,m.compose(pos.set(t.x,t.y,t.z),q,sz.set(t.w,t.h,t.w)))
        mesh.setColorAt(j,leaves?t.color:bark)
      }
      mesh.castShadow=lod<2
      mesh.receiveShadow=lod<2
      group.add(mesh)
    })
  })
}
function plantable(plan:Plan,x:number,z:number) {
  if(Math.abs(x)>715||Math.abs(z)>715)return true
  if(featureAt(plan,x,z,4.5)||bank(plan.site,x,z)<6 || laneDistance({x,z},plan.lanes)<2.1)return false
  if(plan.buildings.some(b=>(b.x-x)**2+(b.z-z)**2 < (b.width*.85+2)**2))return false
  if(plan.fields.some(f=>Math.abs(x-f.x)<f.width*.5&&Math.abs(z-f.z)<f.depth*.5))return false
  const r=Math.hypot(x,z)
  switch(plan.landmark) {
    case 'mallorn':return r>193||r>54&&r<155&&hash2(Math.round(x),Math.round(z),717)<.145
    case 'whiteCity':return r>367
    case 'orthanc':return r>490
    case 'gate':case 'greatHall':case 'darkTower':case 'dwarfGate':case 'caldera':return false
    case 'sanctuary':return (Math.abs(x)>73 || z>0 || z<-80)&&!(z< -106&&z> -160)
    case 'meadHall':return r>49&&(plan.site.id!=='edoras'||Math.abs(r-238)>14&&(z>0||Math.abs(x)>33))
    case 'docks':return r>240
    case 'hill':return !(Math.abs(x+50)<17&&z<-115&&z>-150)
    default:return r>22
  }
}
const woods=[0x687c31,0x9aa341,0x658544,0x577332,0x70902c,0x84a251,0x476828].map(c=>new Color(c))
const pines=[0x2c4c36,0x416445,0x4d693b,0x536941,0x304e34].map(c=>new Color(c))
const gold=[0xcc8c1e,0xdda329,0xf3c448,0xad6c1b,0xd29b32].map(c=>new Color(c))

export class Woodland {
  private group=new Group()
  private key=''
  constructor(private scene:Scene,private world:World,private nav:Navigation,private districts:Districts){}
  update(layers:Layers) {
    const span=this.nav.span,p=this.nav.state
    const visible=layers.trees && span<10
    this.group.visible=visible
    if(!visible)return
    const cell=span<.2?.09:.23
    const x=Math.round(p.x/cell)*cell,z=Math.round(p.z/cell)*cell
    const band=span<.27?0:span<1.45?1:2
    const key=[x,z,band,this.world.version,this.districts.revision,this.world.resolution(p),layers.quality,layers.structures].join()
    if(this.key===key)return
    this.key=key
    const centre={x,z}
    const plan=this.districts.plan
    const {world}=this
    const crop=layers.structures?cultivateMask(farms(world,x,z,4)):undefined
    const sample=world.sampler(x-4,z-4,8)
    const nearby=world.sites.filter(s=>distance(s,centre)<s.radius+4)
    const buckets:Tree[][]=Array.from({length:6},()=>[])
    const add=(px:number,pz:number,lod:number,pine:boolean,height:number,seed:number,golden:boolean)=>{
      if(crop?.(px,pz)||corridor(px,pz,true,.004)||corridor(px,pz,false,.002))return
      const y=sample(px,pz)
      if(y<=0||y>2950)return
      const palette=golden?gold:pine?pines:woods
      const c=palette[Math.min(palette.length-1,Math.floor(seed*palette.length))]
      const h=height*(pine?1.37:1)
      buckets[lod*2+Number(pine)].push({x:(px-x)*1000,z:(pz-z)*1000,y,h,w:h*(.87+seed*.26),yaw:seed*TAU,color:c})
    }
    for(let ring=0;ring<3;ring++) {
      const step=[.014,.031,.079][ring]/Math.sqrt(layers.quality)
      const max=[.44,1.18,3.8][ring]
      const min=[0,.44,1.18][ring]
      const ix=Math.floor(x/step),iz=Math.floor(z/step),n=Math.ceil(max/step)
      for(let j=iz-n;j<=iz+n;j++) for(let i=ix-n;i<=ix+n;i++){
        const px=(i+.03+.94*hash2(i,j,713))*step
        const pz=(j+.03+.94*hash2(i,j,714))*step
        if(px<0||pz<0||px>SIZE||pz>SIZE)continue
        const r=(px-x)**2+(pz-z)**2
        if(r>max*max||r<min*min)continue
        const h=sample(px,pz)
        if(h<=.1||h>2740)continue
        const env=world.environment(px,pz,h)
        if(env.ash||env.celsius<-9||env.biome==='Open water')continue
        let probability=env.tree
        let multiplier=1, isGold=false
        for(const s of nearby) {
          const d=Math.hypot(s.x-px,s.z-pz)
          if(d>=s.radius)continue
          const w=smooth(s.radius,s.radius*.48,d)
          multiplier*=1+(s.trees-1)*w
          if(s.id==='hobbiton')probability=Math.max(probability,.3*w)
          if(s.id==='rivendell')probability=Math.max(probability,.52*w)
          if(s.id==='caras-galadhon')isGold=true
          if(s.feature==='grove')probability=Math.max(probability,.47*w)
        }
        const clump=noise(px*11,pz*11,119)*.58 + noise(px*3,pz*3,1301)*.31
        probability=clamp((probability+clump-.052)*multiplier)
        if(hash2(i,j,134)>probability)continue
        if(plan&&!plantable(plan,(px-plan.site.x)*1000,(pz-plan.site.z)*1000))continue
        const seed=hash2(i,j,422)
        const pine=!isGold && hash2(i,j,107)<clamp((13-env.celsius)*.075,.11,.98)
        const height=(6+hash2(i,j,601)*11)*(ring===2?2.45:ring===1?1.43:1)*(isGold?1.6:1)
        add(px,pz,Math.max(band,r<.16**2?0:r<.54**2?1:2),pine,height,seed,isGold)
      }
    }
    release(this.group)
    const group=this.group=new Group()
    group.position.set(x,0,z)
    group.scale.setScalar(.001)
    this.scene.add(group)
    if(plan) {
      const {site}=plan
      const rng=random(site.seed+201)
      const rel=(px:number,pz:number,h:number,force=false,golden=false)=>{
        if(!force&&!plantable(plan,px,pz))return
        const tx=site.x+px/1000,tz=site.z+pz/1000
        const l=band===0&&Math.hypot(tx-x,tz-z)<.16?0:band===2?2:1
        add(tx,tz,l,rng()<(site.style==='elven'?.39:.08),h,rng(),golden)
      }
      if(site.trees>0){
        for(const a of plan.trees)rel(a.x,a.z,13+rng()*9,true)
        if(site.style==='shire'||site.id==='rivendell'||site.feature==='garden'){
          for(let j=0;j<220*site.trees;j++){
            const dx=(rng()-.5)*662,dz=(rng()-.5)*512
            rel(dx,dz,5+rng()*8,false,site.style==='elven'&&rng()>.62)
          }
          for(let i=-35;i<36;i++) {
            const px=i*10+3*rng(),pz=stream(site,px)
            if(!Number.isFinite(pz))continue
            rel(px,pz+(rng()>.5?-1:1)*(23+rng()*4),8+rng()*10,false,rng()>.74)
          }
        }
      }
      if(distance(centre,site)<1.16 && plan.fields.length){
        const hedge=new Kit((a,b)=>sample(x+a*.001,z+b*.001),site.seed)
        for(const f of plan.fields){
          const x0=(site.x-x)*1000+f.x-f.width*.5,z0=(site.z-z)*1000+f.z-f.depth*.5
          for(let j=0;j<f.width;j+=3.6){
            const h=2.1+rng()*1.8
            const xx=x0+j,zz=z0+rng()+f.rotation*j
            hedge.add('bush','leaves',rng()<.5?0x5a7026:0x718234,xx,hedge.ground(xx,zz)+.25,zz,6,h,4)
          }
        }
        group.add(hedge.flush())
      }
    }
    scatter(group,buckets)
  }
}
