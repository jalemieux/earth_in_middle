import { type Farm, type Homestead, homestead, plotPoint, onTrack } from '../world/countryside'
import { between, distance, random, type Point } from '../world/math'
import { fence,roof } from './buildings'
import { barrel, handcart, logPile, shutters } from './rustic'
import type { Kit } from './kit'

function farmhouse(k:Kit,b:Homestead,culture:string,near:boolean) {
  const w=b.width,h=b.height,d=b.depth
  const barn=b.type==='barn',shire=culture==='shire'
  const reed=shire||culture==='rohan'
  const tint=culture==='gondor'?0xebdfcc:shire?0xffdfa2:0xd6bf89
  const hue=reed?0xe6b65a:culture==='gondor'?0x786a62:0x9e532e
  const timber=0x5d341d,oak=0x935530
  k.box('stone',0xada791,0,-.92,0,w+.52,2.39,d+.5)
  k.box(barn?'boards':'plaster',barn?oak:tint,0,h*.5,0,w,h,d)
  roof(k,w,d,h,h*.81,hue,reed?'thatch':'slate',.68)
  if(!barn)k.box('masonry',0xae7355,w*.31,h+.83,-d*.065,1.08,h*1.735,.91)
  if(!near)return
  const rng=random(b.seed)
  if(b.type==='farmhouse'){
    for(const s of [-1,1]){
      k.frame(w*.5*s,0,0,s*Math.PI/2,()=>{
        shutters(k,0,2,.014,b.seed+s)
        k.box('oak',timber,0,h-.21,0,d+.17,.26,.26)
      })
    }
    logPile(k,-w*.37,d*.5+.84)
    barrel(k,w*.39,d*.5+.89,1.08)
    barrel(k,w*.39-.98,d*.5+1.24,.82)
    k.box('oak',timber,0,2.93,d*.5+.58,2.95,.193,1.54,0,.193)
    for(const t of [-1,1])k.beam('oak',oak,[t*1.247,2.019,d*.5],[t*1.247,2.8,d*.5+1.21],.154)
    k.ball('gold',0xf0be61,.644,1.21,d*.5+.24,.13)
  }else if(barn){
    handcart(k,-w*.264,d*.5+2.21,.18)
    for(const i of [0,1,2])barrel(k,w*.38-i*.94,d*.5+1.01,.93+.13*i)
  }
  for(const side of [-1,1]){
    const front=side*d*.5
    k.box('oak',timber,0,h-.19,front,w+.21,.28,.24)
    k.box('oak',timber,0,.34,front,w+.21,.28,.28)
    for(const sign of [-1,1]){
      k.box('oak',timber,sign*(w*.5-.12),h*.5,front,.29,h+.18,.35)
      if(barn){
        k.beam('oak',timber,[sign*w*.5,.23,front+side*.084],[sign*w*.182,h-.24,front+side*.084],.245)
      }else {
        const x=sign*w*.308
        k.box('oak',timber,x,1.84,front,1.92,1.84,.18)
        k.box('glass',rng()<.4?0x605242:0xffc455,x,1.84,front+side*.106,1.61,1.56,.064)
        k.box('oak',timber,x,1.84,front+side*.18,.081,1.66,.093)
        k.box('oak',timber,x,1.84,front+side*.18,1.73,.077,.093)
        k.box('oak',timber,x,.96,front+side*.14,2.06,.16,.56)
        for(const ends of [-1,1])k.box('boards',0x34584a,x+1.28*ends,1.84,front+side*.127,.57,1.86,.174)
      }
    }
    k.box('boards',barn?0x633d28:shire?0x395f4f:0x71442e,0,barn?2:1.25,front+side*.07,barn?4.9:1.84,barn?4:2.5,.25)
    if(barn)for(const j of [1,-1])k.beam('oak',timber,[j*2.46,.14,front+side*.244],[0,3.85,front+side*.244],.18)
    else k.box('stone',0xcab896,0,.15,front+side*.43,2.4,.31,.97)
  }
}

/** Geometry is generated in metres around an arbitrary region origin.
 * The browser and GLB exporter share this path and the same placement seed. */
export function makeFarms(k:Kit,items:(Farm&{buildings?:Homestead[]})[],origin:Point,eye?:Point,width=Infinity){
  const x=(p:Point)=>(p.x-origin.x)*1000,z=(p:Point)=>(p.z-origin.z)*1000
  const outside=(p:Point)=>Math.max(Math.abs(x(p)),Math.abs(z(p)))>width*500
  for(const farm of items) {
    const near=!eye||distance(eye,farm.centre)<.765
    const close=!eye||distance(eye,farm.centre)<.46
    if(farm.yard){
      const buildings=farm.buildings??homestead(farm)
      for(const b of buildings){
        const u=x(b),v=z(b)
        k.frame(u,k.ground(u,v),v,b.yaw,()=>farmhouse(k,b,farm.culture,near))
      }
      if(near&&!outside(farm.yard)){
        const u=x(farm.yard),v=z(farm.yard)
        const r=random(farm.seed)
        for(let j=0;j<7+farm.detail*3;j++){
          const dx=u+(r()-.5)*43,dz=v+(r()-.5)*40
          const pos={x:origin.x+dx*.001,z:origin.z+dz*.001}
          if(onTrack(pos,farm.track[0],farm.track[1],.005)||buildings.some(b=>distance(b,pos)<b.width*.0005+.004))continue
          const size=1+r()*.82
          k.add('post','thatch',0xd9b55a,dx,k.ground(dx,dz)+size*.5,dz,size,1.67,size,Math.PI*.5,.21)
        }
      }
    }
    if(!near)continue
    for(const p of farm.plots){
      const q=p.corners,rng=random(p.seed)
      if(p.crop==='orchard'){
        const nx=Math.max(3,Math.round(distance(q[0],q[1])/.016)),nz=Math.max(3,Math.round(distance(q[0],q[3])/.016))
        for(let i=0;i<nx;i++)for(let j=0;j<nz;j++){
          const v=plotPoint(p,i,j,nx,nz)
          if(outside(v)||farm.yard&&distance(farm.yard,v)<.034||farm.track.length&&onTrack(v,farm.track[0],farm.track[1],.006))continue
          const u=x(v),t=z(v),y=k.ground(u,t)
          const h=3.43+rng()*1.29
          k.add('post','bark',0x704727,u,y+1.45,t,.39,3.7,.39)
          for(let a=0;a<3;a++){
            const dx=1.24*Math.cos(a*2.09),dz=1.24*Math.sin(a*2.09)
            k.add('jewel','leaves',rng()>.5?0x65842f:0x899338,u+dx,y+h+.46*a,t+dz,h*1.16,h*.94,h*.99,0,rng()*6)
          }
        }
      }
      if(!close)continue
      const side=Math.floor(rng()*4),a=q[side],b=q[(side+1)%4]
      if(rng()<.39&&!outside(a)&&!outside(b)){
        fence(k,x(a),z(a),x(b),z(b),1.15,0x96744b)
      }else{
        const count=Math.ceil(distance(a,b)/.0039)
        for(let i=0;i<count;i++){
          const v=between(a,b,i/count)
          if(outside(v)||farm.track.length&&onTrack(v,farm.track[0],farm.track[1],.005))continue
          const u=x(v),t=z(v)
          k.add('jewel','leaves',rng()>.5?0x45632e:0x637b31,u,k.ground(u,t)+.59,t,5.5,1.9+rng()*.94,5.5,0,rng()*6)
        }
      }
    }
  }
}
