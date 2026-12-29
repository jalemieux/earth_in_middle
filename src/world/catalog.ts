import { lorienWays } from './lorien'
import { deepWays, springPath } from './erebor'
import { goldenWays } from './rohan'
import { hallWays } from './khazad'
import { cityWays } from './citadel'
import { approach } from './streets'
import metadata from '../../data/world.json'
import placesData from '../../data/places.json'
import regionData from '../../data/regions.json'
import roadsData from '../../data/roads.json'
import watersData from '../../data/waterways.json'
import journeyData from '../../data/journeys.json'
import { distance, length, samplePath, type Point } from './math.ts'

export { metadata }
export const SIZE = metadata.coordinates.extentKm
export interface Location extends Point {
  id: string
  name: string
  region?: string
  style?: string
  kind: string
  rank: number
  description: string
  aliases?: string[]
  /** Accessible arrival point, such as a gate, quay or west-bank overlook. */
  walkApproach?: number[]
  rx?: number
  rz?: number
  angle?: number
}
export interface Way {
  id: string
  name: string
  category: 'river' | 'road'
  points: (Point&{waterM?:number;half?:number})[]
  width: number
  rank: number
  estimated?:boolean
}
export const places: Location[] = placesData
export const regions: Location[] = regionData
export const journeys = journeyData

export function fold(s: string) {
  return s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’']/g, '').replace(/[^a-z0-9]+/g,' ').trim()
}
export function slug(s: string) { return fold(s).replaceAll(' ','-') }
export const ways: Way[] = [...watersData, ...roadsData].map(w => {
  const river = 'widthM' in w
  return {
    id: (river ? 'river-' : 'road-') + slug(w.name),
    name: w.name,
    estimated:'estimated' in w&&w.estimated===true,
    category: river ? 'river' : 'road',
    points: river?w.points.map(([x,z],i) => ({x,z,waterM:w.surfaceM[i]})):approach(w.name,w.points),
    rank: river ? (w.widthM > 180 ? 1 : w.widthM > 90 ? 2 : 3) : w.rank === 'major' ? 1 : w.rank === 'minor' ? 2 : 3,
    width: river ? w.widthM / 1000 : w.rank === 'major' ? .007 : w.rank === 'minor' ? .004 : .002,
  }
})
const aliases: Record<string, string[]> = {
  anduin: ['Great River'], baranduin: ['Brandywine'], gwathlo: ['Greyflood'], hoarwell: ['Mitheithel'],
  bruinen: ['Loudwater'], silverlode: ['Celebrant'], celduin: ['Running River'], entwash: ['Onodló'],
  'great-east-road': ['East Road'], greenway: ['North South Road']
}
const erebor=places.find(p=>p.id==='erebor')!
const celduin=ways.find(w=>w.id==='river-celduin')!
celduin.points[0].half=.022
celduin.points.unshift(...springPath(erebor))
ways.push(...cityWays(places.find(p=>p.id==='minas-tirith')!))
ways.push(...hallWays(places.find(p=>p.id==='moria')!))
ways.push(...goldenWays(places.find(p=>p.id==='edoras')!))
ways.push(...deepWays(erebor))
ways.push(...lorienWays(places.find(p=>p.id==='caras-galadhon')!))
export const features: Location[] = ways.filter(w=>!/^road-(citadel|moria|edoras|erebor|lorien)-/.test(w.id)).map(w => ({
  id: w.id, name: w.name, rank: w.rank + 2, kind: w.category,
  ...samplePath(w.points, length(w.points)*.5), aliases: aliases[slug(w.name)],
  description: (w.category === 'river' ? 'Mapped river course' : w.estimated?'Estimated trail':'Mapped overland route') +
    ' · ' + (length(w.points)<1?Math.round(length(w.points)*1000)+' m':Math.round(length(w.points)).toLocaleString('en-US')+' km') + ' along the centreline.'
}))
export const locations = [...places, ...regions, ...features]
export const index = new Map(locations.map(p => [p.id,p]))
export function getPlace(id: string): Location {
  const p = index.get(id)
  if (!p) throw new Error('No location named ' + id)
  return p
}
export function inWorld(p: Point) {
  return Number.isFinite(p.x) && Number.isFinite(p.z) && p.x >= 0 && p.z >= 0 && p.x <= SIZE && p.z <= SIZE
}
const searchIndex = locations.map(p => ({ p, names: [p.name, ...(p.aliases ?? [])].map(fold) }))
export function search(query: string, count = 10) {
  const q = fold(query)
  return searchIndex.map(({p,names}) => {
    const score = Math.max(...names.map(n => n === q ? 30 : n.startsWith(q) ? 20 : n.includes(' '+q) ? 16 : n.includes(q) ? 10 : 0))
    return { p, score }
  }).filter(r => r.score).sort((a,b) => b.score-a.score || a.p.rank-b.p.rank).slice(0,count).map(r=>r.p)
}
export function regionAt(p: Point) {
  let best = regions[0], score = Infinity
  for (const r of regions) {
    const s = ((r.x-p.x)/r.rx!)**2 + ((r.z-p.z)/r.rz!)**2
    const weight = (1+s) * Math.pow(r.rx!*r.rz!, .18)
    if (weight < score) { score = weight; best = r }
  }
  return best
}
export function nearest(p: Point, all = places, limit = Infinity): Location | undefined {
  let best
  for (const q of all) {
    const d = distance(p,q)
    if (d < limit) { limit = d; best = q }
  }
  return best
}
export const settled = new Set(['village','town','city','harbour','refuge','fort','tower','gate','house','ruin','cavern','crossing'])
export const settlements = places.filter(p => settled.has(p.kind) || ['erebor','mount-doom','weathertop','hobbiton','argonath'].includes(p.id))
