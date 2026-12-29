import reaches from '../../data/channels.json'
import defaults from '../../data/refinements.json'
import { getPlace, inWorld, index, regionAt, settlements, type Location } from './catalog.ts'
import { distance, hash2, smooth, type Point } from './math.ts'

export const layouts = ['lanes','rings','terraces'] as const
export const motifs = ['garden','grove','citadel','hall','waterfall','volcano','camp','none'] as const
export const themes=['garden','market','craft','stone','woodland','coast','light','water'] as const
export type Theme=typeof themes[number]
export const cultures=['eriador','shire','elven','mallorn','stone','rohan','gondor','wood','lake','dark','easterling','harad','isengard','ancient'] as const
export type Culture=typeof cultures[number]
export function cultureAt(p:Point):Culture {
  const region=regionAt(p).id.slice(7)
  if(['rohan','gondor','harad'].includes(region))return region as Culture
  if(['mordor','gorgoroth','nurn','angmar','ash-mountains','mountains-of-shadow'].includes(region))return 'dark'
  if(['lindon','trollshaws','eregion','gulf-of-lhun'].includes(region))return 'elven'
  if(['ithilien','anorien','lebennin','belfalas','anfalas','harondor'].includes(region))return 'gondor'
  if(['blue-mountains','misty-mountains','grey-mountains'].includes(region))return 'stone'
  if(['mirkwood','fangorn','vales-of-anduin','rhovanion'].includes(region))return 'wood'
  if(['rhun','khand'].includes(region))return 'easterling'
  if(region==='lothlorien')return 'mallorn'
  if(region==='the-shire')return 'shire'
  return 'eriador'
}
export type Layout = typeof layouts[number]
export type Motif = typeof motifs[number]
/** An overlay can change terrain detail and generated content, never base coordinates. */
export interface Patch extends Point {
  id: string
  name: string
  place?: string
  radius: number
  seed: number
  trees: number
  buildings: number
  relief: number
  feature: Motif
  layout: Layout
  culture?: Culture
  detail?: number
  /** One constrained choice per pass, in generation order. */
  themes?:Theme[]
}
export interface Site extends Patch {
  style: string
  kind: string
  extent: number
}
export function validatePatch(v: unknown): Patch {
  if (!v || typeof v !== 'object') throw Error('Expected a region object.')
  const p = v as Patch
  if (typeof p.id !== 'string' || !/^[a-z0-9-]{1,100}$/.test(p.id) ||
      typeof p.name !== 'string' || !p.name.trim() || p.name.length > 100 || !inWorld(p) ||
      !Number.isInteger(p.seed) || p.seed < 0 || p.seed > 2147483647 ||
      !Number.isFinite(p.radius) || p.radius < 1 || p.radius > 75 ||
      ![p.trees,p.buildings,p.relief].every(n => Number.isFinite(n) && n >= 0 && n <= 2) ||
      !layouts.includes(p.layout) || !motifs.includes(p.feature)) {
    throw Error('Check the region coordinates, radius and generation parameters.')
  }
  if (p.detail!==undefined && (!Number.isInteger(p.detail)||p.detail<0||p.detail>3))throw Error('Unknown level of detail.')
  if(p.themes!==undefined&&(!Array.isArray(p.themes)||p.themes.length>(p.detail??0)||
    p.themes.some(v=>!themes.includes(v))))throw Error('Invalid regional detail sequence.')
  if (p.culture!==undefined&&!cultures.includes(p.culture))throw Error('Unknown architectural style.')
  if (p.place!==undefined) {
    const base = index.get(p.place)
    if (!base || base.id !== p.id || p.x !== base.x || p.z !== base.z || p.name!==base.name) throw Error('A named location cannot be moved or renamed.')
    if (base.style&&p.culture&&p.culture!==base.style) throw Error('Keep the architectural style of this named location.')
  } else if (index.has(p.id)) throw Error('Use a unique ID for a custom site.')
  return { id:p.id, name:p.name.trim(), x:p.x, z:p.z, place:p.place, radius:p.radius,
    culture:p.culture, detail:p.detail??0, themes:p.themes?.slice(), seed:p.seed, trees:p.trees, buildings:p.buildings, relief:p.relief, feature:p.feature, layout:p.layout }
}
export function basePatch(p: Location): Patch {
  const built = defaults.find(d=>d.place===p.id)
  const named = index.has(p.id)
  return validatePatch({
    id:p.id, place:named ? p.id : undefined, x:p.x, z:p.z, name:p.name, culture:p.style??cultureAt(p),
    radius: built?.radius ?? 8, seed: built?.seed ?? Math.floor(hash2(p.x*1000,p.z*1000,3018)*1000000),
    trees:built?.trees ?? 1, buildings:built?.buildings ?? (settlements.includes(p) ? 1 : 0),
    relief:built?.relief ?? 1, feature: built?.feature ?? 'none', layout:built?.layout ?? 'lanes'
  })
}
export const builtIns = defaults.map(d=>basePatch(getPlace(d.place)))
export function buildSites(patches: Patch[]) {
  const sites = new Map(settlements.filter(p=>p.id!=='bag-end').map(p=>[p.id,basePatch(p)]))
  for (const p of [...builtIns,...patches]) sites.set(p.id,p)
  return [...sites.values()].map<Site>(p=>{
    const loc = p.place ? index.get(p.place) : undefined
    const style = loc?.style ?? p.culture ?? cultureAt(p)
    const extent = p.id==='minas-tirith' ? .42 : p.id==='isengard' ? .6 : p.id==='rivendell' ? .32 :
      p.id==='hobbiton' ? .38 : loc?.kind === 'city' ? .32 : loc?.kind === 'house' ? .05 : .20
    return { ...p, style, kind:loc?.kind ?? 'landmark', extent }
  })
}
/** The same locally modelled reach drives a river's centreline, bridge spans and bank elevations. */
export const channels:Record<string,typeof reaches.hobbiton>=reaches
export function channel(site: Pick<Patch,'id'|'feature'>, x: number) {
  const c=channels[site.id]
  if(c)return (c.offset+Math.sin(x*c.frequency)*c.amplitude)/1000
  if(site.feature==='waterfall')return .05+Math.sin(x*15)*.014
  return Infinity
}
export function channelWidth(site:Pick<Patch,'id'>) {
  return (channels[site.id]?.halfWidth??15)/1000
}
export function bridgeLength(site:Site) {
  return channelWidth(site)*1000*1.73+(site.id==='hobbiton'?9:16)
}
export function weight(site: Patch, p:Point) {
  return smooth(site.radius, site.radius*.54, distance(site,p))
}
