import { featureAt } from '../world/details'
import { farms, homestead, farmCollision, type Homestead } from '../world/countryside'
import { Kit } from './kit'
import { makeFarms } from './farm'
import { hallM } from '../world/rohan'
import { hallFloor, hallZ } from '../world/interiors'
import { Color, FogExp2, Group, PointLight, type Object3D, type Scene } from 'three'
import { distance, smooth } from '../world/math'
import { planSite, type Plan } from '../world/settlement'
import { type Site } from '../world/refinement'
import { type World } from '../world/terrain'
import { type Navigation } from './navigation'
import { type Landscape } from './landscape'
import { type Layers } from './options'
import { release, type Height } from './kit'
import { obstructed } from '../world/motion'
import { Population } from './population'
import { Doors } from './hill-house'
import { buildStructures } from './structures'
import { deck } from '../world/surfaces'
import { Effects } from './effects'
import { groundCover } from './surfaces'

export class Districts {
  group=new Group()
  population?:Population
  private wheel?:Object3D
  private vault?:Object3D
  private inhabitantsTime=Date.now()/1000
  private site?:Site
  private windowLight=new Color(0xd5e8ff)
  private lamps=Array.from({length:3},()=>new PointLight(0xffad56,0,.010,.5))
  private doors=new Doors()
  private effects?:Effects
  private content=new Group()
  private fields=new Group()
  private farmKey=''
  private farmBuildings:Homestead[]=[]
  private key=''
  plan?:Plan
  get activePlan(){return this.content.visible?this.plan:undefined}
  ground?:Height
  revision=0
  constructor(private scene:Scene,private world:World,private nav:Navigation,private landscape:Landscape) {
    scene.add(this.group,this.fields,...this.lamps)
    window.addEventListener('pagehide',()=>this.population?.save())
    document.addEventListener('visibilitychange',()=>{if(document.hidden)this.population?.save()})
    nav.obstacle=(x,z)=>{
      if(this.fields.visible&&farmCollision(this.farmBuildings,x,z))return true
      if(!this.plan||!this.content.visible)return false
      const dx=(x-this.plan.site.x)*1000,dz=(z-this.plan.site.z)*1000
      return obstructed(this.plan,dx,dz)||featureAt(this.plan,dx,dz)
    }
    nav.walkHeight=(x,z,h)=>{
      if(!this.site||!this.plan||!this.content.visible)return h
      const base=this.group.position.y
      return base+.001*deck(this.plan,(x-this.site.x)*1000,(z-this.site.z)*1000,(h-base)*1000,this.ground!)
    }
  }
  private clear(){
    release(this.content)
    if(this.effects){this.effects.dispose();release(this.effects.group)}
    this.doors=new Doors()
    this.effects=undefined
    if(this.population){this.population.save();release(this.population.group)}
    this.population=undefined
    this.wheel=undefined
    this.vault=undefined
    this.landscape.setCover(undefined)
    this.landscape.setSite(0,0,0,0,0)
    this.site=undefined;this.plan=undefined;this.ground=undefined
    this.revision++
  }
  private mount(site:Site,hours:number){
    this.site=site
    const plan=planSite(site)
    this.plan=plan
    const base=Math.max(0,this.world.height(site.x,site.z))
    const sample=this.world.sampler(site.x-1,site.z-1,2)
    const ground=(x:number,z:number)=>Math.max(0,sample(site.x+x*.001,site.z+z*.001))-base
    this.ground=ground
    this.group.position.set(site.x,base*.001,site.z)
    this.group.scale.setScalar(.001)
    const kit=buildStructures(plan,ground,this.doors,this.world.environment(site.x,site.z,base).biome==='Open water')
    this.effects=new Effects(plan,kit)
    this.content=kit.flush()
    this.vault=this.content.getObjectByName(site.id==='edoras'?'golden-roof':site.id==='erebor'?'mountain-vault':'moria-vault')
    this.wheel=this.content.getObjectByName('mill-wheel')
    this.wheel?.rotation.reorder('YXZ')
    this.population=new Population(plan,ground,this.inhabitantsTime,hours)
    this.group.add(this.content,this.effects.group,this.population.group)
    this.landscape.setCover(groundCover(plan),['gondor','elven','stone','dark'].includes(site.style))
    const color=({shire:0x7a9b37,elven:0x638542,gondor:0xb7ab63,rohan:0xb59c4a,mallorn:0x9d9e4e,dark:0x40352f} as Record<string,number>)[site.style]??0x7c903a
    this.landscape.setSite(site.x,site.z,1.9,color,.58)
  }
  private illuminate(site:Site|undefined,time:number,day:number) {
    for(const p of this.lamps){p.intensity=0;p.color.setHex(0xffad56)}
    if(!site||!this.ground||!this.content.visible)return
    const s=this.nav.camera.position
    const x=(s.x-site.x)*1000,z=(s.z-site.z)*1000,y=(s.y-this.group.position.y)*1000
    const lamp=(index:number,x:number,h:number,z:number,d:number,level:number)=>{
      const p=this.lamps[index]
      p.position.set(site.x+x*.001,this.group.position.y+h*.001,site.z+z*.001)
      p.distance=d*.001
      p.intensity=level
    }
    const flicker=Math.sin(time*4.21)*.02+Math.sin(time*10)*.015
    if(site.id==='hobbiton'&&Math.abs(x+50)<45&&Math.abs(z+140)<49) {
      const floor=this.ground(-50,-140)
      const shelter=Math.abs(x+50)<4.45&&z>-146&&y<floor+3.42?smooth(-131.9,-133.6,z):0
      const light=day*this.doors.openness
      this.lamps[0].color.setHex(0xff9c52)
      lamp(0,-50,floor+.91,-143.74,3.15,.245+flicker)
      this.lamps[1].color.setHex(0xffba70).lerp(this.windowLight,day)
      lamp(1,-47.53+1.14*day,floor+1.38+.15*day,-138.25-1.5*day,4.2,.061+.072*day)
      this.lamps[2].color.setHex(0xc9e3ff)
      lamp(2,-50,floor+1.09-.56*light,-133.25,6.2,.036+.057*day+.29*light)
      const sky=this.landscape.skyLight
      sky.intensity+=(.24+.17*day-sky.intensity)*shelter
      this.landscape.sun.intensity*=1-shelter
    } else if(site.id==='rivendell'&&Math.abs(x)<58&&Math.abs(z-hallZ)<60) {
      const floor=this.ground(0,hallZ)+hallFloor
      lamp(0,0,floor+2,hallZ-8.9,23,.42+flicker)
      lamp(1,0,floor+7.4,hallZ-5.1,19,.26)
      lamp(2,0,floor+7.4,hallZ+5.1,19,.26)
      if(Math.abs(x)<19.3&&z<hallZ+12.6&&z>hallZ-12.5&&y<floor+19){
        this.landscape.skyLight.intensity=.19
        this.landscape.sun.intensity=.24
      }
    } else if(site.id==='edoras'){
      const inHall=Math.abs(x)<14.21&&Math.abs(z)<24.42&&y<hallM+20-Math.abs(x)*.72
      if(this.vault)this.vault.visible=!(this.nav.flat&&this.nav.span<1.14)
      if(inHall){
        this.landscape.skyLight.intensity=.234+day*.127
        this.landscape.sun.intensity=.18*day
      }
      lamp(0,0,hallM+2.24,-3.62,19,.367+flicker)
      lamp(1,.1,hallM+2.07,4.24,19,.394-flicker)
      this.lamps[2].color.setHex(0xffda9c)
      lamp(2,0,hallM+6,z>7?14:-15.4,17,.274+day*.094)
    } else if(site.id==='caras-galadhon'){
      const angle=Math.atan2(x,z)
      for(let j=0;j<3;j++){
        const a=Math.round((angle+(j-1)*.59)*12/Math.PI)*Math.PI/12
        lamp(j,Math.sin(a)*11,24.9,Math.cos(a)*11,9,.055+.19*(1-day)+.37*flicker)
      }
    } else if(site.id==='erebor'){
      const section=this.nav.state.mode==='map'&&this.nav.span<.59&&y>34&&this.nav.state.z<=site.z+.007
      if(this.vault)this.vault.visible=!section
      if(!section&&z<12&&z> -151&&Math.abs(x)<37&&y<38){
        this.landscape.skyLight.intensity=.46+.264*day
        this.landscape.skyLight.color.setHex(0xbcdef1)
        this.landscape.sun.intensity=.062
        const fog=this.scene.fog as FogExp2
        fog.color.setHex(0x1b3343)
        fog.density=5
      }
      if(z< -61){
        this.lamps[0].color.setHex(0xafeaff)
        lamp(0,14,12,-134,37,.68+.26*day)
        lamp(1,0,9,-135.75,32,.57+flicker)
        lamp(2,-7.7,11,Math.max(-114,z-13),35,.557-flicker)
      }else{
        lamp(0,0,9,-61,33,.68)
        lamp(1,-6.72,4.8,-27,32,.54+flicker)
        this.lamps[2].color.setHex(0x99d7ff)
        lamp(2,11,8,-8,32,.56)
      }
    } else if(site.id==='moria') {
      const cutaway=this.nav.state.mode==='map'&&this.nav.span<2.25&&
        (y>60||this.nav.state.z<site.z-.163&&y>13)
      if(this.vault)this.vault.visible=!cutaway
      if(cutaway){
        this.landscape.skyLight.intensity=2.03
        this.landscape.sun.intensity=.86
      }
      const inside=!cutaway&&Math.abs(x)<59&&z> -221&&z<177&&y<(z< -171?21:61)
      if(inside){
        this.landscape.skyLight.intensity=.187+.166*day
        this.landscape.skyLight.color.setHex(0x92b9e9)
        this.landscape.sun.intensity=.021
        const fog=this.scene.fog as FogExp2
        fog.color.setHex(0x344461)
        fog.density=6.1
      }
      if(z< -183&&x>9) {
        this.lamps[0].color.setHex(0xc8e6ff)
        lamp(0,40,6.75,-204,17,.302+day*.485)
        lamp(1,24,4,-207.94,19,.345+flicker)
        lamp(2,50,8,-195,21,.29-flicker)
      }else if(z< -152){
        lamp(0,-3.98,4.4,-181,24,.39+flicker)
        lamp(1,1.1,4.41,-205.4,21,.44-flicker)
        lamp(2,5.62,7,-160,31,.54+flicker)
      }else{
        const row=Math.max(-161,Math.min(139,Math.round((z+161)/60)*60-161))
        const flame=.84-.54*Math.min(1,Math.abs(z-row)/30)
        lamp(0,-10.48,5,row,31,flame*.57+flicker)
        lamp(1,10.48,5,row,31,flame*.57-flicker)
        this.lamps[2].color.setHex(0x94c8fc)
        lamp(2,6,12,z-27,59,.27+.27*day)
      }
    } else if(site.id==='mount-doom') {
      const inside=x>404&&x<561&&Math.abs(z)<16&&y<36
      if(inside){
        this.landscape.skyLight.intensity=.063
        this.landscape.sun.intensity=.09
      }
      this.lamps[0].color.setHex(0xff5713)
      this.lamps[1].color.setHex(0xff4813)
      this.lamps[2].color.setHex(0xff882a)
      if(x>365&&Math.abs(z)<135&&y<90){
        lamp(0,481,15,1,49,2.81+flicker)
        lamp(1,494,21,-4,44,1.74-flicker)
        lamp(2,523,25,4,41,.317+flicker)
      }else lamp(0,0,156,0,393,3.8+flicker)
    }
  }
  private countryside(layers:Layers){
    const {state:s,span}=this.nav
    this.fields.visible=layers.structures&&span<9
    if(!this.fields.visible)return
    const step=span>2?.66:.175
    const x=step*Math.round(s.x/step),z=step*Math.round(s.z/step)
    const key=[x,z,step,this.world.resolution(s),this.world.version].join()
    if(this.farmKey===key)return
    this.farmKey=key
    const parcels=farms(this.world,x,z,step>.5?4.6:2.65)
    this.farmBuildings=parcels.filter(p=>distance(s,p.centre)<1.25).flatMap(homestead)
    for(const child of [...this.fields.children])release(child as Group)
    if(!parcels.length)return
    const sample=this.world.sampler(x-5.5,z-5.5,11)
    const kit=new Kit((u,v)=>sample(x+u*.001,z+v*.001),390)
    makeFarms(kit,parcels,{x,z},{x,z})
    this.fields.position.set(x,0,z)
    this.fields.scale.setScalar(.001)
    this.fields.add(kit.flush())
  }
  update(layers:Layers,time:number,dutyHours=layers.hours){
    this.countryside(layers)
    const s=this.nav.state
    let closest:Site|undefined, d=6.8
    if (this.nav.span<12)for(const p of this.world.sites){
      const pd=distance(p,s)
      if(pd>=d)continue
      closest=p;d=pd
    }
    const key=closest?[closest.id,this.world.version,this.world.resolution(closest)].join(':'):''
    if(this.key!==key){
      this.clear()
      this.key=key
      if(closest)this.mount(closest,dutyHours)
    }
    this.content.visible=layers.structures
    if(this.wheel)this.wheel.rotation.x=time*.32
    if(layers.motion)this.inhabitantsTime=Date.now()/1000
    if(closest)this.population?.update(this.inhabitantsTime,dutyHours,(s.x-closest.x)*1000,(s.z-closest.z)*1000,
      layers.people&&layers.structures&&this.nav.span<1.52)
    if(closest)this.doors.update((s.x-closest.x)*1000,(s.z-closest.z)*1000,layers.hours)
    this.illuminate(closest,time,Math.max(0,Math.sin(Math.PI*(layers.hours-6)/12)))
    if(this.effects){
      this.effects.update(time,layers.hours,layers.rivers,layers.structures||closest?.feature==='volcano')
    }
  }
}
