import views from '../../data/viewpoints.json'
import { getPlace } from './catalog'

/** Local offsets and camera range in metres. Angles in degrees clockwise
 * from north and down from horizontal. Follow their site if it is revised. */
export const viewpoints=views
export type Viewpoint=typeof views[number]
export function focusPoint(v:Viewpoint){
  const p=getPlace(v.site)
  return {x:p.x+v.east*.001,z:p.z+v.south*.001}
}
export const viewsAt=(id:string)=>viewpoints.filter(v=>v.site===id)
