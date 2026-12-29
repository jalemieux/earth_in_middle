import type { Cue } from '../audio/regions'
import { getPlace } from '../world/catalog'
import { interiors, siteFor } from '../world/interiors'
import { DEG, clamp, mix } from '../world/math'
import { viewpoints } from '../world/viewpoints'
import { home, viewpoint, type View } from './navigation'

/** Camera paths use real 3D positions in the atlas. Every shot is relative
 * to a site so revised buildings, terrain and weather remain live. Angles
 * below describe the whole move around its centre in degrees. */
export interface Shot {
  site:string;title:string;centre:View;arc:number;approach:number;tilt:number;hours:number
}
function vista(id:string,arc:number,approach:number,tilt:number,hours:number):Shot{
  const view=viewpoints.find(v=>v.id===id)!
  return {site:view.site,title:view.name,centre:viewpoint(view),arc,approach,tilt,hours}
}
function circle(site:string,title:string,metres:number,pitch:number,heading:number,
  arc:number,approach:number,tilt:number,hours:number,east=0,south=0):Shot{
  const p=getPlace(site)
  const centre={...home,x:p.x+east*.001,z:p.z+south*.001,range:metres*.001,pitch:pitch*DEG,heading:heading*DEG}
  return {site,title,centre,arc,approach,tilt,hours}
}
function interior(site:string,arc:number,hours:number):Shot{
  const p=getPlace(site),v=interiors[site]
  const centre:View={...home,x:p.x+v.x*.001,z:p.z+v.z*.001,mode:'walk',pitch:v.pitch*DEG,heading:v.heading*DEG}
  return {site,title:site==='hobbiton'?'By the hearth':v.title,centre,arc,approach:0,tilt:-4,hours}
}

export const chapters:Record<Cue,Shot[]>={
  path:[
    vista('gorge',-31,.33,-9,9),
    vista('crest',18,.31,-6,9.3),
    circle('edoras','The hill of Edoras',445,18,165,39,.38,8,10),
    vista('barrows',-28,.38,-6,10.25),
    vista('hill-gate',29,.3,-3,10.6),
    vista('golden-hall',-34,.32,-6,11),
    interior('edoras',25,11)
  ],
  hearth:[
    vista('farmland',-28,.34,-13,9.4),
    circle('hobbiton','The Water',326,23,-23,-43,.46,-14,10),
    vista('mill',21,.18,3,11.3),
    circle('hobbiton','Hobbiton',148,14,7,35,-.34,8,13,0,-25),
    vista('hill',-35,.34,-2,14),
    interior('hobbiton',-39,15),
    circle('hobbiton','The Hill',124,17,-114,-26,-.51,9,16.2,-50,-140)
  ],
  boughs:[
    vista('forest-city',33,.33,-12,14.6),
    vista('talan',-35,.2,0,14.6),
    interior('caras-galadhon',-35,15.6),
    vista('valley',-25,.27,-6,13),
    vista('falls',26,.39,-5,14),
    vista('bridge',-17,.22,-4,14.7),
    interior('rivendell',36,15),
    circle('rivendell','The Last Homely House',214,17,-9,-38,-.51,12,16)
  ],
  anvils:[
    vista('causeway',26,.36,-3,9.3),
    vista('basin',-39,.26,-7,10),
    vista('lonely-mountain',30,.4,-8,11.2),
    vista('front-gate',-29,.39,-6,13.4),
    interior('erebor',34,14),
    interior('moria',38,13.5),
    circle('moria','Great hall',67,10,0,-9.6,.34,0,14,0,-59),
    vista('north-passage',16,.21,0,14),
    interior('chamber-of-mazarbul',-37,14.2)
  ],
  spires:[
    circle('pelargir','River fleet',258,19,-25,42,.3,-9,10.5,25,148),
    circle('pelargir','The piers',162,14,-143,-22,.21,-4,11.8,26,151),
    circle('minas-tirith','The White City',953,16,-102,-31,.41,-6,8.8),
    vista('great-gate',22,.32,-12,9.3),
    vista('seven-levels',-29,.26,-17,9.7),
    vista('citadel',-34,.26,-6,10.45),
    vista('white-tree',28,.19,4,10.7)
  ],
  gates:[
    circle('isengard','Orthanc',649,16,23,-46,.64,-10,10.7),
    vista('morannon',34,.45,-7,15.55),
    circle('barad-dur','The Dark Tower',748,12.7,36,-36,.203,-4,10.13),
    vista('ascent',37,.4,-19,16.8),
    vista('east-door',-18,.19,-3,16.7),
    interior('mount-doom',-29,16.6),
    vista('crater',-38,-.59,19,17)
  ],
  home:[
    circle('bree','Bree',205,21,26,-32,.45,-9,13.5),
    circle('hobbiton','The Shire',420,17,27,37,.44,-8,15.4),
    circle('hobbiton','The green door',29,13,8,-22,-.3,7,16.4,-50,-140),
    vista('towers',32,.34,0,16.2),
    vista('quays',-45,-.27,12,16.65),
    vista('havens',34,.37,-3,17),
    circle('grey-havens','The Gulf of Lhûn',590,18,-78,-43,-.79,7,17.35)
  ]
}

export function tourBookmarkId(shot:Shot){
  const slug=shot.title.normalize('NFD').toLowerCase().replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,'-')
  return 'tour-'+shot.site+'-'+slug
}
export function sceneLocation(shot:Shot){
  const place=getPlace(shot.site)
  if(place.name!==shot.title)return place.name
  const parent=getPlace(siteFor(shot.site))
  return parent.id===shot.site?'Middle-earth':parent.name
}
export function sceneAt(id:Cue,elapsed:number,duration:number){
  const shots=chapters[id],seconds=duration/shots.length
  const i=clamp(Math.floor(elapsed/seconds),0,shots.length-1)
  const at=clamp(elapsed-i*seconds,0,seconds)
  return {shot:shots[i],i,seconds,at}
}
export function frame(shot:Shot,fraction:number,aspect:number,motion=true):View{
  const {centre,arc,approach,tilt}=shot
  const u=motion?mix(fraction,.5-.5*Math.cos(Math.PI*fraction),.52)-.5:0
  const narrow=clamp((1-aspect)*1.76)
  // In portrait a wide pan can push the hearth and the tomb off screen.
  // Shorten the movement indoors, and approach the gate to reveal its ironwork.
  const swing=centre.mode==='walk'?1-.39*narrow:1
  const portrait=clamp(1/Math.sqrt(aspect),1,1.26)*(shot.site==='black-gate'?1-.49*narrow:1)
  return {...centre,range:centre.range*portrait*(1-u*approach),
    pitch:centre.pitch+u*tilt*DEG,heading:centre.heading+u*arc*DEG*swing}
}
