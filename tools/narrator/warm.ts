// Optional warm-up for instant starts. Run once by hand on the atlas Mac.
// Give the model time to start during the heading and first sentence of
// featured readings. Other entries get their title only.
import { library } from '../../src/lore/library'
import { familyList } from '../../src/lore/kinship'
import { sources } from '../../src/lore/books'
import { profiles } from '../../src/guide/profiles'
import { script, readingText } from './pages'
// @ts-expect-error The small service module is also used by the plain Node launchers.
import { render, closeNarrator, installed } from './server.mjs'

if (!installed()) throw Error('Run npm run narrator:install first.')
const first = ['welcome','bree','moria','region-the-shire','minas-tirith','hobbiton','rivendell','bag-end',
  'mount-doom','erebor','caras-galadhon','isengard','helms-deep','edoras','barad-dur','black-gate',
  ...profiles.flatMap(p=>['guide-'+p.id,p.id,p.place])]
const pages = [
  ...first, ...library.map(a=>a.id),
  ...Array.from(sources.keys(),key=>'chapter-'+key),...familyList().map(a=>'family-'+a.id),
]
const openers = new Set<string>()
for (const id of new Set(pages)) {
  const lines = script(id)
  if (!lines.length) throw Error('Unknown page ' + id)
  const featured = first.includes(id)
  const count = featured ? (id.startsWith('guide-') ? 3 : 2) : 1
  for (const line of lines.slice(0, count)) openers.add(readingText(line.text))
}
let i = 0
try {
  for(const text of openers) {
    if(!await render(text)) throw Error('Unable to prepare opening line '+(i+1))
    if(++i%100===0)console.log(i,'of',openers.size,'ready')
  }
  console.log(i,'opening lines ready')
} finally { closeNarrator() }
