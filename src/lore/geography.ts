import { articles, entries } from './library'
import { places, ways, type Location } from '../world/catalog'
import { closest } from '../world/paths'
import { distance } from '../world/math'

/** Reading groups include borderlands and approaches, without treating an
 * atlas dot or an ellipse used for labels as a historical boundary. */
export const gazetteer:Record<string,string[]>={}
const parents=new Map<string,string[]>()
function area(id:string,members:string) {
  const keys=members.split(' ')
  gazetteer[id]=keys
  for(const child of keys){
    if(!parents.has(child))parents.set(child,[])
    parents.get(child)!.push(id)
  }
}

area('hobbiton','bag-end bywater overhill green-dragon river-the-water road-hill-lane road-bywater-road')
area('bywater','green-dragon road-bywater-lane river-the-water')
area('bucklebury','bucklebury-ferry crickhollow haysend river-baranduin road-bucklebury-lane road-buckland-road')
area('old-forest','house-by-the-withywindle river-withywindle barrow-downs')
area('bree','prancing-pony archet combe staddle road-bree-road road-greenway')
area('weathertop','midgewater-marshes road-hillside-path road-great-east-road')
area('rivendell','ford-of-bruinen river-bruinen high-pass road-forgotten-trail')
area('moria','doors-of-durin chamber-of-mazarbul east-gate celebdil dimrill-dale mirrormere river-sirannon road-dimrill-stair')
area('erebor','great-chamber erebor-hidden-door ravenhill dale lake-town river-celduin road-road-to-the-dale-gate road-road-to-dale')
area('dale','lake-town long-lake iron-hills river-celduin river-carnen road-dale-track')
area('caras-galadhon','cerin-amroth high-flet the-naith river-silverlode road-golden-wood-path road-way-to-the-naith')
area('edoras','meduseld barrowfield dunharrow river-snowbourn road-road-to-dunharrow')
area('helms-deep','road-deeping-road fords-of-isen gap-of-rohan')
area('minas-tirith','court-of-the-fountain fen-hollen rath-dinen mindolluin pelennor-fields harlond-gondor osgiliath road-harlond-way road-river-road')
area('mount-doom','mount-doom-foot orodruin-road road-mountain-track road-road-to-orodruin barad-dur')
area('cirith-ungol','shelobs-lair minas-morgul river-morgulduin morgai road-morgai-track')
area('black-gate','udun isenmouthe dagorlad dead-marshes road-road-of-sauron')
area('region-the-shire','hobbiton bag-end bywater green-dragon michel-delving tuckborough bucklebury bucklebury-ferry crickhollow haysend bamfurlong stock brandywine-bridge frogmorton woody-end waymeet overhill longbottom oatbarton brockenborings sarn-ford river-the-water river-baranduin road-bywater-road road-hill-lane road-bywater-lane road-stock-road road-stock-lane road-ferry-lane road-buckland-road road-bucklebury-lane road-northfarthing-lane road-westfarthing-lane road-southfarthing-road')
area('region-lindon','grey-havens forlond harlond himling tol-fuin region-gulf-of-lhun road-forlindon-track road-harlond-track')
area('region-gulf-of-lhun','grey-havens forlond harlond river-lhun')
area('region-blue-mountains','region-lindon river-lhun river-little-lune')
area('region-angmar','carn-dum mount-gram region-rhudaur')
area('region-arthedain','annuminas fornost lake-evendim weathertop region-the-shire river-baranduin road-lake-road road-northway')
area('region-rhudaur','region-trollshaws last-bridge river-hoarwell river-bruinen')
area('region-cardolan','barrow-downs old-forest tharbad region-minhiriath river-gwathlo road-greyflood-track')
area('region-trollshaws','troll-clearing last-bridge ford-of-bruinen rivendell river-bruinen river-hoarwell')
area('region-eregion','ost-in-edhil hollin-ridge doors-of-durin redhorn-gate river-glanduin river-sirannon road-hollin-way road-redhorn-pass')
area('region-minhiriath','tharbad lond-daer sarn-ford river-baranduin river-gwathlo')
area('region-enedwaith','region-dunland tharbad lond-daer river-gwathlo river-isen')
area('region-dunland','region-enedwaith isengard gap-of-rohan fords-of-isen river-isen road-greenway')
area('region-eriador','region-the-shire bree archet combe staddle rivendell weathertop midgewater-marshes tower-hills old-forest barrow-downs region-arthedain region-rhudaur region-cardolan region-angmar region-trollshaws region-eregion region-minhiriath region-blue-mountains road-great-east-road road-greenway')
area('region-misty-mountains','moria high-pass goblin-town eagles-eyrie mount-gundabad caradhras celebdil fanuidhol redhorn-gate doors-of-durin east-gate dimrill-dale mirrormere methedras isengard road-redhorn-pass')
area('region-grey-mountains','mount-gundabad region-withered-heath river-langwell river-greylin')
area('region-withered-heath','region-grey-mountains erebor iron-hills')
area('region-mirkwood','elvenkings-halls north-mirkwood forest-gate woodland-glade enchanted-stream dol-guldur rhosgobel river-forest-river road-elf-path road-old-forest-path')
area('region-lothlorien','caras-galadhon high-flet cerin-amroth nimrodel the-naith river-nimrodel river-silverlode river-anduin road-golden-wood-path road-way-to-the-naith')
area('region-fangorn','wellinghall derndingle fangorn-eaves methedras river-entwash river-limlight')
area('region-vales-of-anduin','the-carrock beorns-hall framsburg gladden-fields rhosgobel river-anduin river-gladden road-north-road road-carrock-track road-anduin-vale-trail')
area('region-rhovanion','erebor lake-town dale long-lake iron-hills region-mirkwood region-vales-of-anduin region-lothlorien region-grey-mountains region-withered-heath river-celduin river-carnen road-south-road')
area('region-rohan','edoras meduseld helms-deep dunharrow fords-of-isen isengard aldburg westemnet eastemnet the-wold gap-of-rohan dol-baran river-isen river-adorn river-entwash river-snowbourn road-great-west-road road-forest-eaves-track road-road-to-isengard road-road-to-the-gap road-west-bank-trail road-aldburg-road road-southward-trail')
area('region-white-mountains','dunharrow paths-of-the-dead erech helms-deep mindolluin halifirien river-morthond road-paths-of-the-dead')
area('region-emyn-muil','argonath nen-hithoel amon-hen amon-lhaw tol-brandir parth-galen rauros east-emyn-muil west-wall sarn-gebir river-anduin')
area('region-ithilien','north-ithilien henneth-annun field-of-cormallen crossroads osgiliath minas-morgul river-morgulduin river-poros road-osgiliath-road road-crossroads road-harad-road')
area('region-anorien','amon-din eilenach nardol erelas min-rimmon calenhad halifirien firien-wood druadan-forest grey-wood river-mering-stream road-great-west-road')
area('region-lebennin','pelargir linhir river-erui river-sirith river-gilrain river-anduin')
area('region-belfalas','dol-amroth edhellond linhir region-bay-of-belfalas road-belfalas-shore-path road-coast-road')
area('region-anfalas','river-lefnui region-bay-of-belfalas')
area('region-gondor','minas-tirith osgiliath pelennor-fields pelargir dol-amroth cair-andros erech calembel ethring edhellond linhir tolfalas region-anorien region-ithilien region-lebennin region-belfalas region-anfalas region-white-mountains region-harondor river-anduin river-morthond river-ciril river-ringlo road-gondor-road road-great-west-road')
area('region-gorgoroth','mount-doom barad-dur isenmouthe durthang orodruin-road road-road-to-orodruin road-road-of-sauron')
area('region-mountains-of-shadow','cirith-ungol minas-morgul shelobs-lair morgai durthang road-morgai-track')
area('region-ash-mountains','black-gate udun isenmouthe barad-dur')
area('region-nurn','sea-of-nurnen road-nurn-road')
area('region-mordor','mount-doom barad-dur black-gate minas-morgul cirith-ungol shelobs-lair udun dagorlad dead-marshes region-gorgoroth region-ash-mountains region-mountains-of-shadow region-nurn')
area('region-harondor','crossings-of-harnen river-harnen river-poros road-harad-road')
area('region-harad','umbar crossings-of-harnen region-harondor river-harnen road-road-to-umbar road-harad-road')
area('region-khand','region-nurn region-harad region-rhun')
area('region-rhun','sea-of-rhun dorwinion river-celduin river-carnen')
area('region-forodwaith','region-angmar region-grey-mountains mount-gundabad')
area('region-bay-of-belfalas','tolfalas edhellond dol-amroth umbar river-anduin')
area('region-belegaer','region-gulf-of-lhun region-lindon region-bay-of-belfalas himling tol-fuin grey-havens')

export function surroundings(id:string) {
  return {centres:entries(parents.get(id)??[]),places:entries(gazetteer[id]??[])}
}
export function journeyPlace(id:string) {
  const item=articles.get(id)
  // The first mention of a place may only be a passing reference.
  // Only offer visits to locations chosen for this story.
  const at=item?.profile?.place??item?.setting
  return at?articles.get(at):undefined
}

export interface Passing {
  place:Location
  km:number
  offset:number
}
interface Course {
  km:number
  near:Passing[]
}
const courses=new Map<string,Course>()
/** A spatial index for the reader. Distance is measured along the atlas
 * centreline, independently of any story itinerary or terrain routing. */
export function course(id:string){
  const known=courses.get(id)
  if(known)return known
  const path=ways.find(w=>w.id===id)?.points
  if(!path?.length)return
  const cumulative=[0]
  for(let i=1;i<path.length;i++)cumulative.push(cumulative[i-1]+distance(path[i-1],path[i]))
  const km=cumulative.at(-1)!
  // Short village lanes should not pick up other, unrelated streets.
  const radius=Math.min(12,km*.08)
  const nearby=new Map<string,Passing>()
  for(let i=1;i<path.length;i++){
    const a=path[i-1],b=path[i]
    const west=Math.min(a.x,b.x)-radius,east=Math.max(a.x,b.x)+radius
    const north=Math.min(a.z,b.z)-radius,south=Math.max(a.z,b.z)+radius
    for(const place of places){
      if(place.x<west||place.x>east||place.z<north||place.z>south)continue
      const point=closest(a,b,place),offset=distance(point,place)
      if(offset<=radius&&offset<(nearby.get(place.id)?.offset??Infinity)){
        nearby.set(place.id,{place,km:cumulative[i-1]+distance(a,point),offset})
      }
    }
  }
  const result={km,near:[...nearby.values()].sort((a,b)=>a.km-b.km||a.offset-b.offset)}
  courses.set(id,result)
  return result
}
