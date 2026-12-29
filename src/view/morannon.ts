import { gateRows } from '../world/mordor'
import { TAU } from '../world/math'
import { type Kit } from './kit'

const iron=0x383539,coal=0x252529,stone=0x655a55,steel=0x766866,
  trim=0x958479,rust=0x71452e,flame=0xf16320

/** Both watchtowers grow out of rock shoulders. The broad feet and upper
 * galleries break up the vertical silhouette seen from the northern roads. */
function tooth(k:Kit,side:number){
  const x=205*side,z=18,h=k.ground(x,z)
  k.frame(x,h,z,0,()=>{
    for(let j=0;j<28;j++){
      const a=TAU*j/28,r=23+k.rng()*9
      k.add('ledge','rock',0x786d64,r*Math.sin(a),.4+k.rng()*6,r*Math.cos(a),15+k.rng()*17,40+k.rng()*20,26,.13,a,.03)
    }
    k.add('post','masonry',stone,0,30,0,42,79,42)
    k.add('post','masonry',0x726866,0,88,0,31.4,50,31.4)
    for(const [y,r,w] of [[26,44,3.6],[54,40,2.3],[65,42,5],[69,42,2],[94,34,2],[108,34,1.5],[113,37,4]]){
      k.add('column','basalt',iron,0,y,0,r,w,r)
      k.add('column','iron',trim,0,y+w*.5,0,r+.8,.62,r+.8)
    }
    for(let j=0;j<12;j++){
      const a=j*TAU/12
      k.frame(0,0,0,a,()=>{
        k.box('basalt',coal,0,40,19,3.14,53.4,5.6)
        k.box('iron',steel,0,35,22,.81,32,1.1)
        k.box('basalt',iron,0,91,15,2.05,44,2.76)
        k.add('spire','basalt',iron,0,122+(j%2?4:0),15,4.2,j%2?25:18,5,.165)
        for(const y of [30,42,58,75,89,100]){
          const at=y>66?15.37:19.3
          k.box('iron',coal,3.02,y,at,1.75,6.87,1.8)
          k.box('glass',k.rng()<.56?flame:0xa04e29,3.02,y,at+.96,.63,4.4,.47)
        }
      })
    }
    k.add('cone','basalt',coal,0,131,0,28,41,28)
    k.add('spire','iron',iron,0,151,0,2.1,20,2.1)
  })
}
function guardhouse(k:Kit,side:number){
  k.frame(24*side,0,9,0,()=>{
    k.box('masonry',stone,0,17,0,23,45,26.4)
    k.box('basalt',iron,0,31,0,22.5,43,25.6)
    k.box('masonry',steel,0,32,0,21,41.5,26.4)
    for(const dir of [-1,1]){
      for(const dx of [-9,-4.5,0,4.5,9]){
        k.box('iron',iron,dx,27,dir*13.45,1.63,47,1.36)
        k.box('iron',trim,dx,25,dir*14.18,.25,25,.14)
        k.add('spire','iron',iron,dx,56+(dx===0?2:0),dir*13.67,2.56,dx===0?16:11,2.63,dir*.22)
        if(dx<9)for(let j=0;j<5;j++){
          const y=9+j*8.31
          k.box('iron',coal,dx+2.25,y,dir*13.29,2.44,4.41,.49)
          k.box('glass',j%3?0xc0441e:0xee8929,dx+2.25,y,dir*13.59,.36,2.66,.14)
        }
      }
    }
    for(const y of [1,4,13,29,46,50]){
      const w=y===4?26.69:24.55
      k.box('basalt',coal,0,y,0,w,1.87,29.91)
      k.box('iron',steel,0,y+1.09,0,w+.27,.38,30.3)
    }
    k.box('iron',rust,0,33,-14.75,6.85,21,.24)
    for(const d of [-1,1]){
      k.beam('iron',trim,[0,34,-14.97],[3.17*d,39,-14.97],.38)
      k.beam('iron',trim,[0,27,-14.97],[3.17*d,39,-14.97],.241)
    }
    k.box('iron',coal,0,34.31,-15.06,.31,12.38,.43)
  })
}
export function morannon(k:Kit) {
  for(const side of [-1,1]){
    tooth(k,side)
    guardhouse(k,side)
    for(let j=0;j<13;j++){
      const x=side*(41.64+j*13.39),y=26.4+(j===0?2.2:0)+Math.pow(j/12,5)*9.5
      k.box('stone',stone,x,y*.5-2,9,13.62,y+4,13.71)
      for(const dir of [-1,1]){
        k.box('basalt',iron,x,y*.5-2,9+dir*7.88,2.36,y+4,3.67)
        k.box('iron',steel,x,y*.5+1,9+dir*9.83,.62,y-2,1.15)
        for(const dx of [-4.8,-2.31,0,2.31,4.8]){
          k.box('basalt',coal,x+dx,y+1.19,9+dir*6.83,1.66,2.76,1.51)
          k.add('spire','iron',iron,x+dx,y+3.43+k.rng(),9+dir*6.83,1.37,4.1,1.42,dir*.29)
          if(dx!==0)k.box('glass',0xff9b36,x+dx,y-4,9+dir*7,.23,1.26,.23)
        }
      }
      k.box('basalt',iron,x,y-.47,9,13.68,1.3,16.47)
      k.box('iron',steel,x,y-1.49,9,13.68,.53,17)
    }
    // Folded leaves flank the navigable road. The view from below
    // shows the hinges, locking plates and occasional torch along the arch.
    const x=9.93*side
    k.box('iron',coal,x,11.4,8.5,1.91,23.4,22)
    for(const d of [-1,1])for(let j=0;j<11;j++){
      const z=-1.4+j*1.974
      k.box('iron',j%2?iron:0x564743,x+d*.996,11.4,z,.19,22.8,1.89)
      for(const y of [1.15,5.2,13.6,19.25,22.63]){
        k.box('iron',coal,x+d*1.15,y,z,.2,.64,2.03)
        k.add('jewel','iron',trim,x+d*1.3,y,z,.34,.395,.395)
      }
    }
    for(const z of gateRows){
      k.add('post','basalt',coal,side*11.36,1.68,z,1.52,4.3,1.52)
      k.add('trim','iron',steel,side*11.36,3.89,z,1.93,.86,1.93)
      k.add('spire','flame',flame,side*11.36,5.25,z,1.5,2.56,1.51)
    }
    for(let j=0;j<4;j++)k.box('basalt',iron,side*(8.48-j*.84),20.4+j*1.1,8,1.58,1.61,23.81)
  }
  k.box('basalt',coal,0,27.46,8,27,8.35,24.1)
  for(const y of [23.3,28.1,31.5])k.box('iron',steel,0,y,8,27.63,.62,25.16)
  for(let i=-4;i<=4;i++){
    k.add('spire','basalt',iron,i*2.66,33.82,-3.08,2.26,8.52,2.6,-.26)
    k.box('glass',0xf98025,i*2.55,26,-4.18,.41,2.16,.31)
  }
}
