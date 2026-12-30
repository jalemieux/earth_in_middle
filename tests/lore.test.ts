import { existsSync, readdirSync } from 'node:fs'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { locations } from '../src/world/catalog'
import { interiors } from '../src/world/interiors'
import { profiles } from '../src/guide/profiles'
import { routes } from '../src/world/routes'
import { chapterNotes, chaptersMatching, sources } from '../src/lore/books'
import { articles, byShelf, chronology, connections, gatewayUrl, initial, inline, library, lookup, mentions, nameMatch, plain, searchCaption, shelves } from '../src/lore/library'
import { course, gazetteer, journeyPlace, surroundings } from '../src/lore/geography'
import { familyReading } from '../src/lore/spoken'
import { commonLines, connectionLabel, familyList, households, houses, kin, pathsFrom } from '../src/lore/kinship'
import { fresh, periodOf, readingAt, readingLink, withoutReader } from '../src/lore/navigation'

function checkText(s:string,origin:string){
  assert.ok(s.trim().length,origin)
  assert.doesNotMatch(plain(s),/\[|\]|\b(?:[Aa]|[Tt]he) [Tt]he\b|\bof of\b/,origin)
  for(const m of s.matchAll(inline)){
    assert.ok(articles.has(m[1]),origin+' links to '+m[1])
    assert.notEqual(m[1],origin,'self link on '+origin)
  }
}

for(const shelf of ['Landmarks','Journeys','Older lands','Peoples','Objects','Traditions','Characters','Events'] as const)test(shelf+' illustrations and descriptions match by article ID',()=>{
  const folder=new URL('../public/guide/'+shelf.toLowerCase().replaceAll(' ','-')+'/',import.meta.url)
  const files=existsSync(folder)?readdirSync(folder).filter(name=>name.endsWith('.webp')):[]
  const expected=byShelf(shelf).filter(a=>a.illustrationAlt?.trim()).map(a=>a.id+'.webp')
  for(const a of byShelf(shelf))if(a.thumbnailPosition!=null)assert.ok(["top","center","25% 50%","31% 50%","20% 50%","40% 50%","contain"].includes(a.thumbnailPosition),a.id)
  assert.deepEqual(files.sort(),expected.sort())
})

test('Every location, illustrated profile, route and stop opens its own reading',()=>{
  assert.equal(library.length,articles.size)
  for(const p of locations){
    assert.equal(articles.get(p.id)?.place,p,p.id)
    assert.ok(articles.get(p.id)!.text.length>=2,p.id)
    assert.ok((articles.get(p.id)!.facts?.length??0)>=2,p.id)
    assert.ok(connections(articles.get(p.id)!).some(e=>e.shelf==='Characters'),p.id)
    const group=surroundings(p.id)
    assert.ok(group.centres.length+group.places.length,p.id)
  }
  for(const p of profiles)assert.equal(articles.get(p.id)?.profile,p,p.id)
  for(const site of byShelf('Landmarks')){
    assert.ok(site.setting&&articles.get(site.setting)?.place,site.id)
    assert.ok(articles.get(site.setting)?.incoming.has(site.id))
    if(site.interior)assert.ok(interiors[site.setting],site.id)
  }
  for(const r of routes){
    const a=articles.get('journey-'+r.id)!
    assert.equal(a.shelf,'Journeys')
    for(const {at} of r.stops)assert.ok(a.outgoing.has(at),r.id+' / '+at)
  }
  for(const [id,list] of Object.entries(gazetteer)){
    assert.ok(articles.get(id)?.place,id)
    assert.equal(new Set(list).size,list.length)
    for(const nearby of list){
      assert.ok(articles.get(nearby)?.place,nearby)
      assert.notEqual(id,nearby)
      assert.ok(surroundings(nearby).centres.some(e=>e.id===id))
    }
  }
  for(const c of byShelf('Characters')){
    assert.ok((c.facts?.length??0)>=2,c.id)
    const destination=journeyPlace(c.id)
    if(destination)assert.ok(destination.place,c.id)
  }
})

test('Names in another language lead to the right biography and its chosen destination',()=>{
  for(const [query,id] of [['Maura Labingi','frodo'],['Razanur Tûk','pippin'],['Kalimac','merry'],['Banazîr','sam'],['Trahald','gollum']]){
    assert.equal(lookup(query)[0]?.id,id,query)
  }
  // The first named places in these accounts are incidental to the life.
  assert.equal(journeyPlace('bain')?.id,'dale')
  assert.equal(journeyPlace('turgon-steward')?.id,'minas-tirith')
  assert.equal(journeyPlace('thranduil')?.id,'elvenkings-halls')
  assert.equal(journeyPlace('gandalf')?.id,'moria')
  assert.equal(journeyPlace('luthien'),undefined)
  assert.equal(journeyPlace('daeron'),undefined)
  assert.equal(journeyPlace('fall-gondolin'),undefined)
  for(const e of byShelf('Characters')){
    if(!e.setting&&!e.profile)continue
    assert.ok(journeyPlace(e.id)?.incoming.has(e.id),e.id)
  }
})

test('Atlas distances follow the mapped waterways and roads independently of book journeys',()=>{
  for(const a of [...byShelf('Roads'),...byShelf('Rivers')]){
    const {near,km}=course(a.id)!
    assert.ok(km>0&&Number.isFinite(km))
    if(a.shelf==='Roads')assert.ok(near.length>0,a.id)
    assert.equal(new Set(near.map(e=>e.place.id)).size,near.length)
    for(const [i,p] of near.entries()){
      assert.ok(p.km>=0&&p.km<=km+.0001)
      assert.ok(p.offset>=0&&p.offset<=12)
      assert.equal(articles.get(p.place.id)?.place,p.place)
      if(i)assert.ok(p.km>=near[i-1].km)
    }
  }
  assert.equal(course('frodo'),undefined)
  const anduin=course('river-anduin')!.near.map(e=>e.place.id)
  assert.ok(anduin.indexOf('rauros')>0&&anduin.indexOf('pelargir')>anduin.indexOf('rauros'))
  assert.deepEqual(course('road-hill-lane')!.near.map(e=>e.place.id),['bag-end','hobbiton'])
})

test('All lore links and references resolve in both directions',()=>{
  for(const a of library){
    assert.match(a.id,/^[a-z][a-z0-9-]*$/)
    assert.equal(fresh(a.id).id,a.id)
    assert.equal(articles.get(a.id),a)
    assert.ok(a.kind.trim()&&a.name.trim()&&a.refs.length&&a.text.length,a.id)
    assert.ok(a.text.some(p=>p.body.includes('[')),a.id)
    assert.ok(connections(a).length,a.id)
    assert.equal(a.shelf==='Events',!!a.when,a.id)
    if(a.setting)assert.ok(articles.get(a.setting)?.place,'Map setting for '+a.id)
    for(const p of a.text)checkText(p.body,a.id)
    for(const f of a.facts??[])checkText(f.value,a.id)
    if(a.note)checkText(a.note,a.id)
    for(const part of [...a.text,...a.facts??[]]){
      assert.ok(part.sources.length,a.id)
      assert.equal(part.sources.length,new Set(part.sources).size,a.id)
      for(const key of part.sources){
        assert.ok(sources.has(key),a.id+' / '+key)
        assert.ok(a.refs.includes(key)&&mentions.get(key)?.includes(a),a.id+' / '+key)
      }
    }
    for(const to of a.outgoing)assert.ok(articles.get(to)?.incoming.has(a.id),a.id+' → '+to)
    for(const from of a.incoming)assert.ok(articles.get(from)?.outgoing.has(a.id),a.id+' ← '+from)
    if(a.gateway){
      const link=new URL(gatewayUrl(a.gateway))
      assert.equal(link.origin,'https://tolkiengateway.net')
      assert.equal(decodeURIComponent(link.pathname),'/wiki/'+a.gateway.replaceAll(' ','_'))
    }
  }
  assert.equal(shelves.flatMap(s=>byShelf(s)).length,library.length)
  assert.equal(sources.size,mentions.size)
  assert.deepEqual(Object.keys(chapterNotes).sort(),Array.from(sources.keys()).sort())
  for(const [key,citation] of sources){
    assert.ok(citation.book&&citation.title&&citation.part)
    assert.ok(mentions.get(key)?.length,key)
    checkText(chapterNotes[key],key)
  }
})

test('Search finds names across languages, titles, accents, chapter numbers and body text',()=>{
  for(const [q,id] of Object.entries({
    'Imladris':'rivendell','the ring':'one-ring','Strider':'aragorn',Narsil:'anduril',Mithrandir:'gandalf',
    'Khazad-dum':'moria',Eowyn:'eowyn','Merry':'merry','Tinuviel':'luthien',Nazgul:'nazgul','Pippin':'pippin',
    'The Green Dragon':'green-dragon','Smeagol':'gollum','Frodo':'frodo','The Shire':'region-the-shire','Lórien':'region-lothlorien'
  }))assert.equal(lookup(q)[0]?.id,id,q)
  assert.ok(lookup('twelve silver pennies').some(a=>a.id==='bill-the-pony'))
  assert.equal(lookup('twelve silver pennies',library,true).length,0)
  assert.equal(lookup('',library,true).length,0)
  for(const query of ['Book II Chapter 2','Book 2 Ch. 2','II.2','The Council of Elrond']){
    assert.deepEqual(chaptersMatching(query).map(c=>c.key),['II2'])
  }
  assert.equal(chaptersMatching('flies and spiders')[0].key,'H8')
  assert.equal(lookup('Noldor',byShelf('Peoples'))[0].id,'noldor')
  for(const [q,id] of Object.entries({
    'Faramir':'faramir','Prince Faramir':'faramir-prince','Turgon':'turgon',
    'Turgon the Steward':'turgon-steward','Falmari':'falmari','Longbeards':'longbeards',
    'King of Rhovanion':'vidugavia','garden box':'garden-box'
  }))assert.equal(lookup(q)[0]?.id,id,q)
})

test('Browsing uses the main part of the name and gives the context for search hits',()=>{
  assert.ok(library.every(e=>/^[A-Z]$/.test(initial(e))))
  assert.deepEqual(library.map(initial),library.map(initial).sort())
  assert.equal(initial(articles.get('eomer')!),'E')
  assert.equal(initial(articles.get('region-the-shire')!),'S')
  assert.equal(nameMatch('the prancing pony')?.id,'prancing-pony')
  assert.equal(nameMatch('Bree-land')?.id,'bree-land')
  assert.equal(searchCaption(articles.get('aragorn')!,'strider'),'Strider')
  assert.match(searchCaption(articles.get('bill-the-pony')!,'twelve silver pennies')!,/twelve silver pennies/)
  assert.equal(searchCaption(articles.get('eomer')!,'eomer'),undefined)
})

test('Timeline follows the books including Shire dates, same-day events and period filters',()=>{
  assert.ok(chronology.length>=129)
  for(const [i,e] of chronology.entries()){
    assert.match(e.when!,/^[0-4]-\d{4}(?:-\d\d(?:-\d\d)?)?$/)
    assert.ok(e.date,e.id)
    if(i)assert.ok(chronology[i-1].when!<=e.when!,e.id)
  }
  assert.ok(articles.get('entmoot')?.when?.startsWith('3-3019-02-30'))
  const onDay=chronology.filter(e=>e.when==='3-3019-03-15').map(e=>e.id)
  assert.ok(['healing-king','battle-pelennor','pyre-denethor'].every(id=>onDay.includes(id)))
  assert.ok(periodOf('3-3019-03-15','war'))
  assert.equal(articles.get('battle-pelennor')?.setting,'pelennor-fields')
  assert.equal(articles.get('ring-destroyed')?.setting,'mount-doom')
  assert.equal(articles.get('fall-gondolin')?.setting,undefined)
  assert.ok(!periodOf('3-2941','war'))
  assert.ok(!periodOf('4-0061','3'))
  assert.ok(periodOf('3-2941','3'))
})

test('Family links preserve sibling, half-sibling, marriage and omitted generations',()=>{
  const relatives=familyList()
  assert.ok(relatives.length>=225)
  const ties={Parent:'Child',Child:'Parent',Spouse:'Spouse',Sibling:'Sibling','Half-sibling':'Half-sibling',Ancestor:'Descendant',Descendant:'Ancestor'}
  for(const line of households){
    for(const id of [...line.parents,...line.children])assert.equal(articles.get(id)?.shelf,'Characters',id)
    assert.ok(line.sources.length&&line.sources.every(key=>sources.has(key)))
  }
  for(const id of houses.flatMap(h=>h.ids))assert.ok(kin(id).length,id)
  for(const a of relatives){
    const visited=new Set<string>()
    function checkAncestors(id:string,path:string[]){
      assert.ok(!path.includes(id),'Ancestry cycle '+path.join(' → ')+' → '+id)
      if(visited.has(id))return
      visited.add(id)
      for(const edge of kin(id)){
        if(['Parent','Ancestor'].includes(edge.tie))checkAncestors(edge.id,[...path,id])
      }
    }
    checkAncestors(a.id,[])
    const paths=pathsFrom(a.id)
    for(const edge of kin(a.id)){
      assert.equal(kin(edge.id).find(k=>k.id===a.id)?.tie,ties[edge.tie],a.id+' '+edge.id)
      if(!['Descendant','Ancestor'].includes(edge.tie))assert.equal(paths.get(edge.id)?.steps.length,1,a.id+' → '+edge.id)
    }
  }
  assert.ok(kin('feanor').some(k=>k.id==='fingolfin'&&k.tie==='Half-sibling'))
  assert.ok(kin('aragorn').some(k=>k.id==='arwen'&&k.tie==='Spouse'))
  assert.ok(kin('ted-sandyman').some(k=>k.id==='sandyman'&&k.tie==='Parent'))
  const children=kin('sam').filter(k=>k.tie==='Child').map(k=>k.id)
  assert.equal(children.length,13)
  assert.deepEqual(kin('rose-cotton').filter(k=>k.tie==='Child').map(k=>k.id),children)
  assert.equal(children.at(-1),'tolman-gardner')
  assert.equal(kin('ruby-gardner').filter(k=>k.tie==='Sibling').length,12)
  assert.deepEqual(pathsFrom('harding').get('sam')?.steps.map(k=>k.id),['holfast','frodo-gardner','sam'])
  const describe=(a:string,b:string)=>connectionLabel(a,pathsFrom(a).get(b)!.steps)
  assert.equal(describe('sam','harding'),describe('harding','sam'))
  assert.match(describe('sam','harding'),/great-grandparent/)
  assert.match(describe('aranarth','arador'),/an ancestor/)
  assert.match(describe('feanor','fingolfin'),/half-siblings/)
  assert.equal(describe('faramir','theoden'),'')
  assert.ok(kin('arador').some(k=>k.id==='aranarth'&&k.tie==='Ancestor'))
  assert.ok(!kin('arador').some(k=>k.id==='aranarth'&&k.tie==='Parent'))
  assert.deepEqual(commonLines('bilbo','frodo').map(x=>x.label),['First cousins once removed','Second cousins once removed'])
  assert.deepEqual(commonLines('frodo','bilbo').map(x=>x.shared),[['gerontius','adamanta'],['balbo','berylla']])
  assert.deepEqual(pathsFrom('faramir').get('theoden')?.steps.map(s=>s.id),['eowyn','theodwyn','theoden'])
  assert.equal(pathsFrom('bilbo').has('smaug'),false)
  assert.deepEqual(commonLines('arador','aranarth'),[])
  const line=pathsFrom('eorl').get('eomer')!.steps
  assert.ok(line.every(edge=>edge.tie==='Child'))
  assert.deepEqual(line.map(s=>s.id),[
    'brego','aldor','frea','freawine','goldwine','deor','gram','hild','frealaf',
    'brytta','walda','folca','folcwine','fengel','thengel','theodwyn','eomer'
  ])
  assert.match(connectionLabel('eorl',line),/17 generations/)
  assert.equal(kin('gerontius').filter(r=>r.tie==='Child').length,12)
})

test('Shared reading URLs preserve an underlying map or guide fragment and reject invalid choices',()=>{
  const base='#character=frodo'
  for(const hash of ['#lore=moria','#lore=older-lands','#lore=family-bilbo&kin=frodo','#lore=timeline&era=war',
    '#lore=characters&find=Eowyn','#lore=characters&letter=E','#lore=families&find=Harding','#lore=books&find=Book+II','#lore=chapter-II2','#lore=events&era=2']){
    const visit=readingAt(hash)
    assert.equal(readingLink(visit),hash)
    assert.equal(withoutReader(readingLink(visit,base)),base)
  }
  assert.equal(withoutReader('#atlas&place=bag-end&lore=bilbo'),'#atlas&place=bag-end')
  assert.equal(readingAt('#lore=family-bilbo&kin=smaug').relative,undefined)
  assert.equal(readingAt('#lore=timeline&era=bad').period,undefined)
  assert.equal(readingAt('#lore=timeline&letter=T').letter,undefined)
  assert.equal(readingAt('#lore=library&letter=GG').letter,undefined)
  assert.equal(readingAt('#lore=characters&find=Frodo&letter=G').letter,undefined)
  assert.equal(readingAt('#lore=older-lands').filter,'Older lands')
})

test('the two cousin readings explain Frodo’s extra generation in either order',()=>{
  for(const [start,end] of [['bilbo','frodo'],['frodo','bilbo']]){
    const [,first,second]=familyReading(start,end)
    assert.match(first.text,/Primula .* share grandparents.*first cousins.*Primula’s son/)
    assert.match(second.text,/Drogo .* share great-grandparents.*second cousins.*Drogo’s son/)
  }
  assert.equal(familyReading('bilbo','primula')[1].text,'Bilbo Baggins and Primula Brandybuck are first cousins through Gerontius Took and Adamanta Chubb.')
})

test('passage paintings have descriptions and matching files',()=>{
  const ids=library.flatMap(a=>a.text.flatMap(({scene})=>{
    if(!scene)return []
    assert.ok(scene.alt.trim()&&scene.caption.trim(),a.id)
    return [scene.id+'.webp']
  }))
  assert.deepEqual(ids.sort(),readdirSync(new URL('../public/guide/passages/',import.meta.url)).sort())
})

test('The Ring of Barahir pledge points to 2980 without attributing the ornament to Appendix B',()=>{
  const ring=articles.get('ring-of-barahir')!
  const pledge=articles.get('pledge-lorien')!
  const fact=articles.get('cerin-amroth')!.facts!.find(f=>f.label==='Betrothal')!
  assert.ok(ring.text.find(p=>p.heading==='A second promise')!.sources.includes('B2980'))
  assert.ok(!ring.text[0].sources.includes('B2980'))
  assert.ok(pledge.text.find(p=>p.body.includes('ring of Barahir'))!.sources.includes('B2980'))
  assert.ok(fact.sources.includes('B2980')&&!fact.sources.includes('BW'))
  assert.match(sources.get('B2980')!.title,/Third Age 2980/)
  assert.match(chapterNotes.B2980,/Ring of Barahir/)
})
