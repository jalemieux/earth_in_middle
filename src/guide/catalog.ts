import { fold, getPlace } from '../world/catalog'
import { profiles, type Profile } from './profiles'
import { peopleAt, visits } from './places'
import { scenes, takes, type Scene, type SceneId } from './comparisons'
import { questions, suggestions } from './pairings'
import type { Icon } from './icons'
import { portable } from './art'

const byId = new Map(profiles.map(person => [person.id, person]))

export function person(id: string) {
  const found = byId.get(id)
  if (!found) throw Error('Unknown character ' + id)
  return found
}

export const spotlights = [
  { person: person('gandalf'), rival: 'smaug', intro: 'A wandering wizard with a gift for fireworks and a knack for finding heroes in unexpected places.' },
  { person: person('smaug'), rival: 'bilbo', intro: 'A dragon who can spot a single missing cup in a mountain of gold. Could a hobbit outsmart him?' },
  { person: person('eowyn'), rival: 'witch-king', intro: 'A fearless rider with a secret name, a hidden passenger and the courage to face a king of shadows.' },
]

export interface Group {
  label: string
  icon?: Icon
  matches: (p: Profile) => boolean
}
export const groups: Group[] = [
  { label: 'All', matches: () => true },
  { label: 'Fellowship', icon: 'UsersRound', matches: p => !!p.fellowship },
  { label: 'Hobbits', icon: 'Leaf', matches: p => p.kind === 'Hobbit' },
  { label: 'Elves', icon: 'BowArrow', matches: p => p.kind === 'Elf' },
  { label: 'Dwarves', icon: 'Axe', matches: p => p.kind === 'Dwarf' },
  { label: 'Humans', icon: 'Shield', matches: p => ['Human', 'Skin-changer'].includes(p.kind) },
  { label: 'Wizards', icon: 'WandSparkles', matches: p => p.kind === 'Wizard' },
  { label: 'Creatures', icon: 'PawPrint', matches: p => !!p.creature },
  { label: 'Villains', icon: 'Flame', matches: p => !!p.villain },
]

// A child may know what somebody can do long before learning their name.
const skills: [string, SceneId][] = [
  ['fast fastest speed quick race racing', 'speed'],
  ['strong strongest strength muscles', 'strength'],
  ['hide hiding quiet silent sneak sneaky stealth', 'stealth'],
  ['clever smart riddles wits puzzles', 'wits'],
  ['magic magical', 'magic'],
  ['duel fighting fight', 'duel'],
]
const traits = [
  ['bow bows arrow arrows archery archer archers', 'legolas bard'],
  ['fire flames flame', 'smaug gandalf balrog'],
  ['wings fly flying flight', 'gwaihir smaug witch-king'],
  ['invisible invisibility disappear', 'frodo bilbo gollum'],
  ['shield shields', 'eowyn boromir thorin'],
  ['sword swords blade blades', 'gandalf aragorn frodo bilbo thorin eomer theoden eowyn boromir merry'],
  ['light starlight', 'gandalf frodo sam galadriel glorfindel'],
  ['healer healing heal', 'aragorn elrond'],
  ['horse horses rider riders riding', 'shadowfax eomer eowyn theoden glorfindel gandalf witch-king'],
  ['ring rings', 'frodo bilbo gollum sam sauron galadriel elrond gandalf witch-king'],
].map(([words, names]) => ({ words: words.split(' '), names: names.split(' ') }))

const placeNames = new Map([...new Set([...profiles.map(p => p.place), ...Object.keys(visits)])]
  .map(id => [fold(getPlace(id).name), id]))

const searchIndex = new Map(profiles.map(p => [p, {
  name: fold(p.name + ' ' + p.heading),
  spellings: [p.name, p.heading, p.id, ...p.name.split(' ')].map(n => fold(n).replaceAll(' ', '')),
  identity: fold([p.name, p.heading, p.kind, p.aliases, ...groups.filter(g => g.matches(p)).slice(1).map(g => g.label)].join(' ')),
  talents: fold([getPlace(p.place).name, ...p.powers.map(([, label, text]) => label + ' ' + text)].join(' ')),
}]))

// Only fall back to a close spelling when the search has no direct hits.
// Allow one dropped, added, changed or swapped letter in an unfamiliar name.
function nearName(a: string, b: string) {
  if (Math.abs(a.length - b.length) > 1) return false
  let i = 0
  while (i < a.length && a[i] === b[i]) i++
  if (a.length > b.length) return a.slice(i + 1) === b.slice(i)
  if (b.length > a.length) return a.slice(i) === b.slice(i + 1)
  return a.slice(i + 1) === b.slice(i + 1)
    || a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2)
}

export function matches(pool: Profile[], group: Group, query: string) {
  const phrase = fold(query)
  const terms = phrase.split(' ')
  const results = pool.filter(group.matches)
  if (!phrase) return results
  const place = placeNames.get(phrase) ?? placeNames.get('the ' + phrase)
  if (place) return peopleAt(place).filter(p => results.includes(p))
  const trait = traits.find(t => t.words.includes(phrase))
  if (trait) return results.filter(p => trait.names.includes(p.id))
  const skill = skills.find(([words]) => words.split(' ').includes(phrase))
  if (skill) return results.filter(p => takes[p.id][skill[1]][0] >= 9)
  const byName = results.filter(p => searchIndex.get(p)!.name.includes(phrase))
  if (byName.length) return byName
  const byGroup = results.filter(p => terms.every(term => searchIndex.get(p)!.identity.includes(term)))
  if (byGroup.length) return byGroup
  const byTalent = results.filter(p => {
    const { identity, talents } = searchIndex.get(p)!
    return terms.every(term => identity.includes(term) || talents.split(' ').some(word => word.startsWith(term)))
  })
  const letters = terms.join('')
  if (byTalent.length || letters.length < 4) return byTalent
  return results.filter(p => searchIndex.get(p)!.spellings.some(n => nearName(letters, n)))
}

export type Pair = { left: Profile, right: Profile, scene: Scene }
export const firstPair: Pair = { left: person('gandalf'), right: person('smaug'), scene: scenes[0] }
export function placeArt(place: string) {
  const scene = scenes.find(s => s.place === place)
  return scene ? '/guide/scenes/' + scene.id + '.webp' : '/guide/places/' + place + '.webp'
}
export type Page =
  | { type: 'welcome' | 'characters' | 'favorites' | 'atlas' }
  | { type: 'profile', profile: Profile }
  | { type: 'compare', pair: Pair }

export function pageFor(hash: string): Page {
  if (!hash || hash === '#' || hash === '#welcome') return { type: 'welcome' }
  const query = new URLSearchParams(hash.replace(/^#/, ''))
  if (portable && query.has('atlas')) return { type: 'atlas' }
  if (query.has('favorites')) return { type: 'favorites' }
  const entry = byId.get(query.get('character') ?? '')
  if (entry) return { type: 'profile', profile: entry }
  if (query.has('compare')) {
    const [a, b] = query.get('compare')!.split(',')
    const left = byId.get(a) ?? firstPair.left
    const right = byId.get(b)
    const scene = scenes.find(s => s.id === query.get('scene')) ?? firstPair.scene
    return { type: 'compare', pair: { left, right: right && right !== left ? right : suggestedPair(left).right, scene } }
  }
  return { type: 'characters' }
}

export function suggestedPair(left: Profile): Pair {
  const [other, scene] = suggestions[left.id]
  return { left, right: person(other), scene: scenes.find(s => s.id === scene)! }
}

/** Give a known pair the same opening question from either character's page. */
export function openingPair(left: Profile, right: Profile): Pair {
  const match = [left, right].map(suggestedPair).find(p => p.right === left || p.right === right)
  return { left, right, scene: match?.scene ?? firstPair.scene }
}

export function moreQuestions({ left, right, scene }: Pair) {
  const ideas = Object.entries(questions).map(([id, question]) => ({ ...suggestedPair(person(id)), question }))
  const onPage = (p: Profile) => p === left || p === right
  // First follow familiar faces to new rivals, then introduce a different challenge.
  const weight = (p: Pair) => 2 * Number(onPage(p.left) || onPage(p.right)) + Number(p.scene !== scene)
  const chosen: typeof ideas = []
  for (const idea of ideas.sort((a, b) => weight(b) - weight(a))) {
    if (onPage(idea.left) && onPage(idea.right)) continue
    if (chosen.some(p => p.scene === idea.scene || [p.left, p.right].some(x => x === idea.left || x === idea.right))) continue
    chosen.push(idea)
    if (chosen.length === 3) break
  }
  return chosen
}

export function comparisonLink({ left, right, scene }: Pair) {
  return '#compare=' + left.id + ',' + right.id + '&scene=' + scene.id
}

export function favoritesFrom(raw: string | null): Set<string> {
  try {
    const saved: unknown = JSON.parse(raw ?? '[]')
    if (Array.isArray(saved)) return new Set(saved.filter(id => byId.has(id)))
  } catch { /* A bad entry should never prevent reading the guide. */ }
  return new Set()
}
