import listing from '../../data/soundtrack.json'
import { nearest, regionAt } from '../world/catalog'
import type { Point } from '../world/math'

export const soundtrack=listing
export type Cue='hearth'|'boughs'|'anvils'|'gates'|'spires'|'path'|'home'
export type Zone=Cue|'atlas'
export const artwork:Record<Cue,string>={path:'edoras',hearth:'bag-end',boughs:'rivendell',anvils:'moria',
  spires:'minas-tirith',gates:'mount-doom',home:'grey-havens'}
export const sequences:Record<Zone,Cue[]>={
  atlas:['path','hearth','boughs','anvils','spires','gates','home'],
  path:['path','home','spires'],home:['home','path','hearth'],
  hearth:['hearth','home','path'],boughs:['boughs','path','home'],
  anvils:['anvils','gates'],spires:['spires','path','home'],gates:['gates','anvils']
}
const mapping:Record<string,Cue>={}
function assign(key:Cue,names:string){
  for(const name of names.split(' '))mapping[name]=key
}
assign('hearth','the-shire hobbiton bag-end bywater michel-delving bucklebury tuckborough waymeet stock green-dragon bamfurlong brandywine-bridge woody-end crickhollow frogmorton bucklebury-ferry longbottom')
assign('boughs','rivendell ford-of-bruinen lothlorien lindon eregion trollshaws mirkwood fangorn caras-galadhon high-flet elvenkings-halls cerin-amroth nimrodel the-naith wellinghall derndingle forest-gate enchanted-stream woodland-glade')
assign('anvils','moria chamber-of-mazarbul doors-of-durin east-gate dimrill-dale mirrormere erebor great-chamber erebor-hidden-door iron-hills caradhras celebdil fanuidhol blue-mountains misty-mountains grey-mountains ravenhill')
assign('gates','mount-doom mount-doom-foot orodruin-road morgai barad-dur cirith-ungol minas-morgul shelobs-lair black-gate dol-guldur isengard goblin-town mount-gundabad dead-marshes dagorlad mordor gorgoroth ash-mountains mountains-of-shadow nurn angmar carn-dum udun isenmouthe paths-of-the-dead')
assign('spires','minas-tirith court-of-the-fountain rath-dinen fen-hollen pelennor-fields osgiliath pelargir helms-deep dol-amroth gondor belfalas ithilien lebennin anorien anfalas white-mountains')
assign('home','grey-havens forlond harlond belegaer bay-of-belfalas gulf-of-lhun tower-hills eriador bree prancing-pony cardolan arthedain')
assign('path','edoras barrowfield meduseld rohan eastemnet westemnet weathertop rauros lake-town dale')
/** A location has priority over broad and sometimes overlapping region ellipses. */
export function scoreZone(centre:Point,span:number):Zone{
  if(span>690)return 'atlas'
  const place=nearest(centre,undefined,45)
  if(place&&mapping[place.id])return mapping[place.id]
  if(place?.style==='shire')return 'hearth'
  if(place?.style==='elven'||place?.style==='mallorn')return 'boughs'
  if(place?.style==='dark')return 'gates'
  return mapping[regionAt(centre).id.slice(7)]??'path'
}
