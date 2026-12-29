import { shores } from './ports'
import list from '../../data/lakes.json'
import { getPlace } from './catalog'
import { mix, noise, smooth } from './math'

const lakes=list.filter(l=>l.surfaceM>0).map(l=>({...l,anchor:getPlace(l.place)}))

/** The source puts standing water on a common shelf. Raise the upper drainage
 * basins to their modelled levels and taper into the existing shore relief. */
export function basin(x:number,z:number,h:number):number {
  if(h>430&&(x<1785||x>1795||z<2133||z>2155))return h
  for(const lake of lakes) {
    const [x0,z0,x1,z1]=lake.bounds
    if(x<x0||x>x1||z<z0||z>z1)continue
    const level=lake.surfaceM
    if(lake.widthKm&&lake.lengthKm){
      const d=Math.hypot((x-lake.anchor.x)*2/lake.widthKm,(z-lake.anchor.z)*2/lake.lengthKm)
      if(d>3.3)return h
      return mix(h,level,smooth(3.3,1,d))
    }
    if(h<level+117) {
      // Soft, irregular littoral edges avoid tracing rows of shelf pixels.
      const shelf=h>0&&h<4 ? (1-smooth(.7,4,h))*(.42+.56*noise(x*9,z*11,814)+.17*noise(x*34,z*38,871)) : 0
      const u=Math.max(0,h-shelf)/(level+117)
      const fade=smooth(0,6,Math.min(x-x0,x1-x,z-z0,z1-z))
      return mix(h,u*(level+117)+level*(1-u)**1.35,fade)
    }
  }
  return h
}
const inlets=['pelargir','harlond-gondor'].map(id=>({...getPlace(id),level:shores[id][0]}))
export function lakeSurface(x:number,z:number,h:number) {
  for(const port of inlets)if(Math.abs(h-port.level)<.00001&&Math.abs(x-port.x)<.8&&Math.abs(z-port.z)<.8)return true
  for(const {surfaceM,bounds} of lakes) {
    if(Math.abs(h-surfaceM)<.00001&&x>=bounds[0]&&x<=bounds[2]&&z>=bounds[1]&&z<=bounds[3])return true
  }
  return false
}

/** Suppress displacement near lake margins, just as on the open coast. */
export function shoreHeight(x:number,z:number,h:number) {
  for(const {surfaceM,bounds} of lakes) {
    if(x<bounds[0]||x>bounds[2]||z<bounds[1]||z>bounds[3])continue
    return Math.max(0,h-surfaceM)
  }
  return h
}
