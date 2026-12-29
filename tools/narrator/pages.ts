import { profiles } from '../../src/guide/profiles'
import { compare, scenes, twists } from '../../src/guide/comparisons'
import { articles } from '../../src/lore/library'
import { articleReading, chapterReading, familyReading, storyReading } from '../../src/lore/spoken'
import { kin, pathsFrom } from '../../src/lore/kinship'
import { getPlace } from '../../src/world/catalog'
import { routeIndex } from '../../src/world/routes'
import { phrases, type Passage } from '../../src/audio/narrator'
import { welcomeCopy } from '../../src/guide/welcomeCopy'
export { lineRevision, readingText } from '../../src/audio/narrator'

const people = new Map(profiles.map(p=>[p.id,p]))

// Resolve only pages that can actually be read. The browser submits IDs and
// line numbers. Neither private text nor an arbitrary speech API is exposed.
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
    if (!p) return []
    return [
      p.heading + '. ' + p.kind + '.', p.story, 'Powers and skills.',
      ...p.powers.flatMap(([, title, detail]) => [title, detail]),
      'The full story', ...storyReading(articles.get(p.id)!), 'Open in Lore',
      'A weak spot', p.snag, 'Did you know?', p.secret,
      getPlace(p.place).name, p.landmark, 'Friends and foes.',
      ...p.links.flatMap(([who, note]) => [people.get(who)!.name, note]),
    ]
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
