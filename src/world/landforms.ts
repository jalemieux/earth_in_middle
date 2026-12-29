import { westernRock } from './citadel'
import { lorienGround } from './lorien'
import { mountainTerrain } from './erebor'
import { dike,mound } from './rohan'
import { portSurface } from './ports'
import { cone } from './orodruin'
import { clamp, mix, noise, smooth } from './math'
import { channel, channels, channelWidth, type Site } from './refinement'
import { planSite, type Building } from './settlement'

/** Signed distance to the north escarpment. Limited variation around the fall
 * lips keeps the edge of the water attached to the rock on both sides. */
export function cliff(x:number) {
  return .114 + .023*noise(x*13,0,695) + .014*Math.sin(x*18)
}
export const falls=[[-145,11],[92,12],[119,5]] as const

/** Local displacements in metres, with distances in km. The authoring constraint
 * is a local change of relief, never a change of world or tile coordinates. */
function model(site:Site,x:number,z:number) {
  const d=Math.hypot(x,z)
  const n=noise(x*6,z*6,site.seed)
  const detail=noise(x*23,z*23,417)*.38+noise(x*52,z*52,418)*.09
  const rough=site.relief
  if(site.id==='rauros'){
    const bluff=smooth(.338,.425,Math.abs(x))
    const lip=.007+noise(x*11,z*5,56)*.042
    const step=smooth(.057,-.028,z-lip)
    return (step-.58)*87 + bluff*(13+32*n+detail*18+12*noise(x*21,z*24,143))
       +smooth(.39,.81,Math.abs(x))*(72+noise(x*9,z*8,111)*97)
  }
  if(site.feature==='volcano') {
    if(site.id==='mount-doom')return cone(x*1000,z*1000,site.seed)
    const rim=noise(x*8,z*8,427)*.034+noise(x*22,z*22,421)*.013
    const r=d+rim*smooth(.05,.185,d)
    return 210*smooth(.053,.179,r)-Math.max(0,r-.18)*415+smooth(.06,.185,r)*(
      63*n+noise(39*x,39*z,310)*14+noise(91*x,91*z,511)*6+Math.sin(Math.atan2(z,x)*18)*4)
  }
  if(site.id==='hobbiton') {
    const hill=Math.exp(-(((x+.064)/.156)**2+((z+.183)/.102)**2))
    return 19*hill + smooth(.064,-.37,z)*11 + smooth(.017,.38,z)*6 +
      (n*6+noise(x*2.7,z*2.7,36)*14+detail)*rough*smooth(.026,.32,Math.abs(z-.084))
  }
  if(site.id==='rivendell'||site.feature==='waterfall') {
    const north=smooth(-.02,-.17,z)
    const ravine=Math.abs(z)+smooth(.14,.85,Math.abs(x))*.086
    const wall=smooth(cliff(x),cliff(x)+.046,-z)
    const crown=(noise(x*6,z*3,732)+.5)*51 + noise(x*18,z*9,710)*25
    const cascades=wall*(76+crown+noise(x*35,z*26,45)*15)*(1-smooth(.4,.75,Math.abs(x)))
    const ridge=310+noise(x*1.43,z*1.36,256)*220+noise(x*6,z*6,160)*104+n*64
    const spines=smooth(.24,1.3,ravine)*ridge*(.66+.49*north)
    const crags=(noise(x*28,z*18,717)*14+noise(x*59,z*32,719)*6+
      noise(x*76,z*83,111)*2.76)*smooth(.112,.19,ravine)
    const flank=smooth(.12,.46,ravine)*(31+26*n)
    const floor=(5.2*n+detail)*smooth(.03,.225,d)
    return (site.id==='rivendell'?-146:0) + floor + smooth(.1,.202,ravine)*12 +
      (spines+flank+cascades+crags)*(.83+.17*rough)
  }
  if(site.id==='caras-galadhon')return lorienGround(x,z,n,detail)
  if(site.id==='edoras') {
    return smooth(.342,.021,d)*46+smooth(.019,.087,d)*(n*6+detail)+
      dike(x*1000,z*1000,d*1000)+mound(x*1000,z*1000)
  }
  if(site.id==='minas-tirith') {
    const ridge=-x*.98-z*.19
    const rise=smooth(.357,1.22,ridge+n*.055)*smooth(.35,.5,d)
    const back=rise*(583+54*Math.sin(x*8)+140*n+noise(x*33,z*21,131)*35)*smooth(1.28,.44,Math.abs(z))
    return Math.max(westernRock(x,z),back)
  }
  if(site.id==='erebor')return mountainTerrain(x,z)
  if(site.id==='moria'||site.kind==='cavern'||site.id==='doors-of-durin') {
    const hall=site.id==='moria'
    const wall=Math.max((hall?-z-.237:-z-.02),Math.abs(x)-(hall?.061:.133)-smooth(.046,.25,z)*.29)
    return smooth(-.007,.143,wall)*(149+n*53+noise(x*35,z*30,304)*15+detail*14) +
      smooth(.104,.43,wall)*(131+noise(5*x,3*z,305)*123)
  }
  if(site.id==='black-gate'){
    // The wall fills the gap. Spines of rough rock continue out from
    // either end, leaving the three surveyed roads clear below the towers.
    const u=Math.abs(x),sign=x>=0?1:-1
    const spine=.026+(sign<0?.18:.071)*Math.max(0,u-.22)
    const spread=.044+smooth(.241,1.04,u)*.43
    const shoulder=smooth(.186,.32,u)*smooth(1.4,.21,Math.abs(z-spine)/spread)
    const ridge=smooth(.258,1.23,u)*smooth(1.87,.0,Math.abs(z-spine)/spread)
    const broken=n*71+detail*43+34*noise(33*x,12*z,135)
    const apron=smooth(.095,.51,Math.abs(z))*smooth(.016,.146,d)
    return shoulder*(46+smooth(.24,.46,u)*(94+broken))+
      ridge*(273+95*noise(x*7,z*8,902)+broken)+
      apron*(7+n*8+detail*3+smooth(.6,.97,n)*31)
  }
  if(site.id==='isengard') {
    const h=smooth(.5,1.26,d)*smooth(.52,-.54,z)
    return h*(283+n*82+noise(x*21,z*23,102)*26)+smooth(.01,.18,d)*n*2.1
  }
  if(site.id==='weathertop')return smooth(.35,.02,d)*(112+7*n)+smooth(.034,.094,d)*(n*7+detail*3)
  if(site.id==='barad-dur')return smooth(.44,.147,d)*117+smooth(.12,.23,d)*(n*38+detail*20)
  return (n*3.9+detail)*smooth(.023,.125,d)*rough
}

type Pad={x:number;z:number;height:number;radius:number}
const key=(x:number,z:number)=>x+z*256
const bin=(metres:number)=>Math.floor(metres/32)

/** Prepared foundation pads cover each structure, fading back into the hill.
 * A small regular index avoids scanning the town for every point on a hillside. */
class Foundations {
  private cells=new Map<number,Pad[]>()
  constructor(site:Site,buildings:Building[]) {
    for(const b of buildings) {
      if(b.type==='treehouse'||b.type==='ruin')continue
      const radius=b.width*(b.type==='smial'?.63:b.type==='pavilion'?.87:.68)+1
      const pad={x:b.x,z:b.z,radius,height:model(site,b.x/1000,b.z/1000)}
      const outer=radius+11
      for(let z=bin(b.z-outer);z<=bin(b.z+outer);z++)for(let x=bin(b.x-outer);x<=bin(b.x+outer);x++) {
        const cell=key(x,z)
        if(!this.cells.has(cell))this.cells.set(cell,[])
        this.cells.get(cell)!.push(pad)
      }
    }
  }
  level(x:number,z:number,h:number) {
    const pads=this.cells.get(key(bin(x),bin(z)))
    if(!pads)return h
    let sum=0,count=0,weight=0
    for(const p of pads) {
      const d=Math.hypot(p.x-x,p.z-z)
      const t=smooth(p.radius+11,p.radius-.85,d)
      if(t===1)return p.height
      sum+=p.height*t
      count+=t
      weight=Math.max(t,weight)
    }
    return count?mix(h,sum/count,weight):h
  }
}

const prepared=new WeakMap<Site,Foundations>()
export function footprint(site:Site) {
  if(site.id==='rauros')return 1.55
  if(site.id==='lake-town')return 1.7
  if(site.id==='mount-doom')return 5.6
  if(site.feature==='volcano')return 1.04
  if(site.id==='erebor')return 2.55
  if(site.id==='rivendell')return 3.62
  if(site.id==='minas-tirith'||site.id==='isengard'||site.id==='black-gate')return 2.24
  if(site.id==='hobbiton'||site.id==='edoras'||site.id==='moria'||site.kind==='harbour')return 1.2
  if(site.feature==='waterfall'||site.kind==='cavern'||site.id==='barad-dur')return .91
  return Math.max(.42,site.extent*2.32)
}
export function terrainAt(site:Site,dx:number,dz:number,base:number) {
  if(site.id==='lake-town')return portSurface(site,dx,dz,0)
  let level=model(site,dx,dz)
  if(site.id!=='minas-tirith'&&Math.abs(dx)<.5&&Math.abs(dz)<.5) {
    let pads=prepared.get(site)
    if(!pads) {
      pads=new Foundations(site,planSite(site).buildings)
      prepared.set(site,pads)
    }
    level=pads.level(1000*dx,1000*dz,level)
  }
  if(site.kind==='harbour')return portSurface(site,dx,dz,level)
  // Unmapped springs are local. Named rivers use the continuous network.
  if(site.feature==='waterfall'&&!channels[site.id]) {
    const width=channelWidth(site)*smooth(.56,.27,Math.abs(dx))
    const bank=Math.abs(dz-channel(site,dx))
    if(width>0)level-=2.4*smooth(width*2,width,bank)*clamp(width*130)
  }
  return base+level
}
