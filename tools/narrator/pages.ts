import { profileReading } from '../../src/guide/profileReading'
import { profiles } from '../../src/guide/profiles'
import { compare, scenes, twists } from '../../src/guide/comparisons'
import { articles, library } from '../../src/lore/library'
import { articleReading, chapterReading, familyReading } from '../../src/lore/spoken'
import { familyList, kin, pathsFrom } from '../../src/lore/kinship'
import { locations } from '../../src/world/catalog'
import { routes, routeIndex } from '../../src/world/routes'
import { phrases, type Passage } from '../../src/audio/narrator'
import { sources } from '../../src/lore/books'
import { welcomeCopy } from '../../src/guide/welcomeCopy'
export { readingText } from '../../src/audio/narrator'

const people = new Map(profiles.map(p=>[p.id,p]))

// Enumerate every reader state up front, including the reverse direction of
// a family connection or matchup. Shared sentences are recorded only once.
export function* readingIds() {
  yield 'welcome'
  yield 'welcome-offline'
  for (const p of profiles) yield 'guide-' + p.id
  for (const a of library) yield a.id
  for (const key of sources.keys()) yield 'chapter-' + key
  for (const p of locations) yield 'visit-' + p.id
  for (const r of routes) for (const i of r.stops.keys()) yield 'stop-' + r.id + '.' + i
  for (const l of profiles) for (const r of profiles) if (l !== r) {
    for (const s of scenes) yield 'compare-' + l.id + '.' + r.id + '.' + s.id
  }
  for (const a of familyList()) {
    yield 'family-' + a.id
    for (const other of pathsFrom(a.id).keys()) yield 'family-' + a.id + '.' + other
  }
}

export function passages(id: string): (Passage | string)[] {
  const a = articles.get(id)
  if (a) return articleReading(a)
  if (id.startsWith('chapter-')) return chapterReading(id.slice(8))
  if (id.startsWith('family-')) {
    const [start,end,...rest] = id.slice(7).split('.')
    if (!kin(start).length || rest.length || end === '' || (end && !pathsFrom(start).has(end))) return []
    return familyReading(start,end)
  }
  if (id === 'welcome' || id === 'welcome-offline') {
    const copy = welcomeCopy(id === 'welcome')
    return [copy.heading, copy.intro, copy.explore, copy.lore, copy.examples, copy.atlas, copy.journey, copy.prompt,
      ...copy.stories.flatMap(s => [s.title, s.text])]
  }
  if (id.startsWith('guide-')) {
    const p = people.get(id.slice(6))
    return p ? profileReading(p) : []
  }
  if (id.startsWith('compare-')) {
    const [one, two, kind, ...rest] = id.slice(8).split('.')
    const left = people.get(one), right = people.get(two)
    const scene = scenes.find(s => s.id === kind)
    if (!left || !right || left === right || !scene || rest.length) return []
    const { title, reasons, turningPoint, alternative } = compare(left, right, scene)
    return [left.name + ' versus ' + right.name + '.', scene.title, scene.question,
      'Our guess', title, ...(turningPoint ? [turningPoint] : []), ...reasons, twists[alternative.id]]
  }
  if (id.startsWith('visit-')) {
    const place = articles.get(id.slice(6))?.place
    return place ? [place.name, place.description] : []
  }
  if (id.startsWith('stop-')) {
    // Only the decimal index emitted by the guide identifies a stop. Coercing
    // first would also accept an empty suffix, leading zeros and exponents.
    const stopId = /^stop-([^.]+)\.(0|[1-9]\d*)$/.exec(id)
    if (!stopId) return []
    const [, r, index] = stopId
    const stop = routeIndex.get(r)?.stops[Number(index)]
    return stop ? [stop.place.name, stop.note] : []
  }
  return []
}

export function script(id: string) {
  return phrases(passages(id))
}
