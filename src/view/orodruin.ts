import { random, TAU, smooth } from '../world/math'
import { chamberWall, doorway, fireChamber, fissureLip, roadOffset } from '../world/orodruin'
import type { Kit } from './kit'

const ash=0x5d514f,iron=0x312c30,slag=0x392a2a

/** The road, tunnel and fissure use the same metre coordinates as the
 * ground model. The gallery is cut out of the cone and roofed in stone. */
export function chambers(k:Kit,detail=0) {
  const rng=random(53001)
  const y=doorway.floor
  for(let i=0;i<38;i++){
    const x=411+3.86*i,side=chamberWall(x)
    const c=i%3?ash:0x4e4543
    const dip=x<508?3:0
    const cap=13+dip+rng()*2.1
    const natural=Math.max(k.ground(x,35),k.ground(x,-34))-y
    const high=Math.max(cap+3,natural*.84+5)
    k.box('rock',c,x,y+.5*(cap+high),0,5.5,high-cap,side*2+7,0,0,(rng()-.5)*.16)
    if(i<36){
      const height=12+5*rng()
      const dx=Math.min(20,5+(36-i)*2)
      for(const z of [-31,-9,12,32]){
        k.add('crag','rock',i%2?0x6f6058:0x7d6b5f,x-2,y+high+1+rng()*5,z,dx+3*rng(),height+rng()*9,47,
          (rng()-.5)*.24,rng()*.28,-.31+rng()*.16)
      }
    }
    for(const sign of [-1,1]){
      const z=sign*(side+6.62)
      const foot=x<504?y-fireChamber.depth-8:y-5
      k.box('rock',c,x,(y+cap+foot)*.5,z,5.21,y+cap-foot+1.69,12.9,rng()*.061)
      const h=6.4+rng()*5
      k.add('crag','rock',c,x,y+cap-h*.17,sign*side,8,h,10,.26*sign,.27*rng())
      for(let j=0;j<3;j++){
        const a=x-1.27+j*1.28
        const w=1.2+rng()*1.44,bottom=foot-1,height=y+cap-1-bottom+rng()*3
        k.add('post','rock',j%2?0x685952:0x4f4848,a,bottom+height*.5,sign*(chamberWall(a)+.58),
          w,height,w,sign*.011,rng(),(rng()-.5)*.024)
      }
      if(i%2===0){
        k.add('spire','rock',ash,x,y+cap-2.12,sign*side*.59,1.41,2.69+rng()*4,1.5,Math.PI+sign*.19,rng()*5)
      }
    }
  }
  k.box('rock',slag,410,y+4,0,12,39,30)
  k.box('lava',0xfc541a,476,-1,0,48,4,27)
  // Across the chamber a fracture cuts the full width of the walkable floor.
  for(let i=0;i<54;i++){
    const z=(i-27)*.49
    for(const face of [-1,1]){
      const x=face>0?fissureLip(z)+.51:451+Math.sin(z)*1.1
      const h=54+rng()*.76
      k.add('post','rock',i%3?0x574138:0x3b3331,x,y+.72-h*.5,z,2.31,h,1.23,0,rng())
      k.add('crag','rock',ash,x,y+.28,z,1.12+rng(),.37+rng()*.48,.96,0,rng()*6)
    }
  }
  for(let j=0;j<15;j++){
    const x=501+j*3.93
    const depth=chamberWall(x)
    for(let i=-2;i<=2;i++){
      const width=depth*.399
      k.box('rock',i%2?0x756862:0x655750,x,y+.255,i*width,3.92,.51,width-.009)
    }
    for(let i=0;i<12+detail*6;i++){
      const z=(i%2?1:-1)*(.42+rng()*.53)*depth
      const w=.1+rng()*.61
      k.add('jewel','rock',ash,x+rng()*3,y+.44,z,w,w*.48,w*.93,0,rng()*TAU)
    }
  }
  // A door set back into a fractured face on the eastern slope.
  k.frame(555,y+.47,0,Math.PI*.5,()=>{
    const w=5.72
    k.box('rock',ash,0,23.81,-6.2,20,22,14.5)
    for(let j=0;j<10;j++){
      const x=(j-4.5)*2.07
      k.add('post','rock',j%3?0x5a4541:0x715e50,x,25.1,-1.61,3.21,17.93+rng()*6,5.33,-.12,rng(),(rng()-.5)*.12)
    }
    for(const side of [-1,1]){
      const x=side*(w+1.5)
      for(let i=0;i<6;i++){
        k.box('masonry',0x534b4b,x,1.14+i*2,0,3.6,1.97,5.14)
        k.box('rock',0x514746,x,.095+i*2,0,3.71,.143,5.24)
      }
      k.box('iron',iron,side*(w+.07),6.03,2.68,.56,12.18,.61)
      for(const v of [1.54,4.5,7.46,10.4])k.box('iron',0x773c23,side*(w+.07),v,2.74,.92,.174,.74)
      for(let j=0;j<22;j++){
        const u=side*(w+5.9+2.6*j)
        const z=-6.36+rng()*7-.0098*u*u
        const h=(14+15*rng())*smooth(64,8,Math.abs(u))
        k.add('crag','rock',j%2?0x64534e:ash,u,h*.148,z,9,h*1.54,18+rng()*14,-.29,rng()*.34)
        k.add('post','rock',j%2?0x614f47:ash,u,h*.23,z+4.53,3.5,h,5,.06,rng(),side*.153)
        if(j<14){
          const height=32.38+rng()*8-j*.39
          k.add('post','rock',j%2?ash:0x625350,u,10.44,z-1.52,6.63,height+11,10.78,-.16,rng(),side*.18)
          k.add('crag','rock',j%2?ash:0x574c42,u,20-j*.77,z+.1,11,23+rng()*10,10,.11,rng(),side*.221)
        }
      }
    }
    k.box('masonry',ash,0,13.35,-.45,18.5,3.74,6.92)
    k.box('iron',iron,0,11.64,2.41,15.99,.83,1.35)
    for(let i=0;i<11;i++){
      const a=(i+.5)*Math.PI/11
      k.box('rock',i%2?0x6a5f56:0x645651,6.77*Math.cos(a),8.85+4.36*Math.sin(a),2.83,2.17,2.81,1.64,0,0,a-Math.PI/2)
    }
  })
  // Rubble and broken marker stones lie beyond the travelled width.
  for(let i=0;i<560+detail*240;i++){
    const x=390+rng()*376,z=(rng()-.54)*447
    const d=roadOffset(x,z)
    if(d<5.4||d>91||x<576&&Math.abs(z)<27)continue
    const size=Math.min(8,(d-4.9)*.72)*(.085+rng()**2)
    k.add('crag','rock',i%2?ash:0x837365,x,k.ground(x,z)-size*.18,z,size,size*(.94+rng()),size*.97,0,rng()*TAU)
  }
}

/** Fragmented basalt rises through the slag in irregular bands. Leave the
 * interior of the crater open, including the sight line from the south rim. */
export function crater(k:Kit,detail=0){
  const rng=random(912)
  for(let i=0;i<174+detail*40;i++){
    const a=rng()*TAU,r=139+rng()*97
    const x=Math.cos(a)*r,z=Math.sin(a)*r
    const lip=smooth(133,171,r)*smooth(244,192,r)
    const y=k.ground(x,z)
    const h=(4+rng()**1.8*47)*(.36+.64*lip)
    const w=(6+rng()*19)*(.4+.6*lip)
    const rock=i%4?0x4d3a36:0x82604f
    k.add('crag','rock',rock,x,y-h*.24,z,w,h*1.75,w*1.51,.19,rng()*TAU,.14)
    if(i%3)k.add('post','rock',0x433737,x-4,y-h*.18,z+3,w*.51,h*1.76,w*.54,.12,rng()*TAU,.235)
  }
  for(let i=0;i<715+detail*240;i++){
    const a=rng()*TAU,r=83+Math.pow(rng(),1.6)*257
    const x=Math.cos(a)*r,z=Math.sin(a)*r
    const s=.42+Math.pow(rng(),2)*9
    k.add('jewel','rock',i%3?0x594a46:0x765243,x,k.ground(x,z),z,s,s*1.43,s*.88,0,rng()*6)
  }
  // A static emissive surface also accompanies exports without custom shaders.
  k.add('drum','lava',0xe74d13,0,71,0,289,12,289)
}
