import assert from 'node:assert/strict'
import { test } from 'node:test'
import { statSync } from 'node:fs'
import { phrases, readingText, recordingFor, recordingTime, matchesPage } from '../src/audio/narrator'
import { profiles } from '../src/guide/profiles'
import { scenes } from '../src/guide/comparisons'
import { library } from '../src/lore/library'
import { familyList } from '../src/lore/kinship'
import { sources } from '../src/lore/books'
import { locations } from '../src/world/catalog'
import { routes } from '../src/world/routes'
import { passages, script } from '../tools/narrator/pages'
import recordings from '../data/narration.json'
import { speechTempo } from '../src/audio/tempo'

test('local speech tempo changes duration while preserving a low fundamental frequency', () => {
  for (const hz of [22050, 44100, 48000]) {
    const signal = Float32Array.from({ length: hz * 2 }, (_, i) => .75 * Math.sin(2 * Math.PI * 95 * i / hz))
    assert.equal(speechTempo(signal,hz,1),signal)
    for (const speed of [.8, .9, 1.1, 1.25, 1.5]) {
      const changed = speechTempo(signal,hz,speed)
      assert.ok(Math.abs(changed.length / hz - 2 / speed) < .001)
      let cycles = 0
      for (let i=1; i<changed.length; i++) if (changed[i-1]<=0 && changed[i]>0) cycles++
      assert.ok(Math.abs(cycles * hz / changed.length - 95) < 1, 'pitch at ' + speed + 'x')
      assert.ok(changed.every(x=>Math.abs(x)<=.751))
    }
  }
})

test('pronunciations stay separate from captions, initials, dates and book labels',()=>{
  const part = 'J. R. R. Tolkien. Aragorn II met Éomer. Círdan’s ship.'
  const lines = phrases(['  ',part])
  assert.equal(lines.map(l=>l.text).join(' '),part)
  assert.deepEqual(lines.map(l=>readingText(l.text)),['J R R Tolkien.', 'Aragorn the second met Éomer.', 'Círdan’s ship.'])
  assert.equal(readingText('Book IV, Chapter II. 3018–3019.'),'Book IV, Chapter II. 3018 to 3019.')
  assert.equal(readingText('T.A. 3021, Durin VI and Théoden'),'Third Age, year 3021, Durin the sixth and Théoden')
  assert.equal(phrases(['Long '.repeat(144)+'door.']).map(a=>a.text).join(' '),'Long '.repeat(144)+'door.')
})

test('the authoring catalog resolves every article, chapter, family, profile, route stop and comparison',()=>{
  const ids = [...library.map(a=>a.id), ...Array.from(sources.keys(),k=>'chapter-'+k),
    ...familyList().map(a=>'family-'+a.id),...profiles.map(p=>'guide-'+p.id),
    ...locations.map(p=>'visit-'+p.id),...routes.flatMap(r=>r.stops.map((_,i)=>'stop-'+r.id+'.'+i)),
    'welcome','welcome-offline','family-bilbo.frodo']
  for (const id of ids) {
    assert.match(id,/^[a-zA-Z0-9.-]{1,115}$/)
    const lines = script(id)
    assert.ok(lines.length > 0 && lines.length < 1000,id)
    for (const {text} of lines) {
      assert.ok(text.length <= 176 && readingText(text).length > 0 && readingText(text).length <= 320,id+' '+text)
      assert.doesNotMatch(text,/\[|\]|<[^>]+>/,id)
    }
  }
  for (const l of profiles) for(const r of profiles) if(l!==r) for (const s of scenes) {
    const id='compare-'+l.id+'.'+r.id+'.'+s.id
    assert.equal(passages(id)[0],l.name+' versus '+r.name+'.')
  }
  for(const id of ['made-up-page','chapter-missing','compare-a.b.c','family-gandalf.sauron','visit-other','stop-bilbo.100'])
    assert.deepEqual(script(id),[])
})

test('family and journey readings require complete, unambiguous page IDs', () => {
  for (const id of ['stop-bilbo.', 'stop-bilbo.0.extra', 'stop-bilbo.1e0', 'stop-bilbo.01',
    'stop-bilbo.0.0', 'stop-bilbo.-0', 'family-bilbo.', 'family-.frodo', 'family-bilbo.frodo.']) {
    assert.deepEqual(script(id), [], id)
  }
  assert.equal(script('stop-bilbo.0')[0].text, 'Bag End')
  assert.equal(script('stop-bilbo.1')[0].text, 'Green Dragon')
  assert.ok(script('family-bilbo').length)
  assert.ok(script('family-bilbo.frodo').length)
})

test('each recorded script matches the page exactly, with ordered seek points and an audio file',()=>{
  for(const [id,record] of Object.entries(recordings)) {
    const lines = script(id)
    const track = recordingFor(id,lines)
    assert.ok(track,id)
    assert.ok(statSync('public'+track.path).size > 10000,id)
    assert.equal(track.starts[0],0)
    assert.ok(track.duration > track.starts.at(-1)!)
    assert.equal(track.duration,record.duration)
    assert.equal(track.starts.length,lines.length)
    assert.ok(track.starts.every((n,i)=>!i||n>track.starts[i-1]))
    assert.match(recordingTime(id)!,/^\d+:\d\d$/)
    lines.at(-1)!.text+=' Edited.'
    assert.equal(recordingFor(id,lines),undefined)
  }
  assert.equal(recordingFor('toString',[]),undefined)
  assert.equal(recordingTime('toString'),undefined)
})

test('a cue sheet must match the entire visible page and have ordered timings', () => {
  const lines = phrases(['A long road. A quiet door.'])
  const good = {duration: 4, cues: [{text:lines[0].text,at:0},{text:lines[1].text,at:2}]}
  assert.ok(matchesPage(good,lines))
  assert.ok(!matchesPage({...good,duration:2},lines))
  assert.ok(!matchesPage({...good,cues:good.cues.map(c=>({...c,at:0}))},lines))
  assert.ok(!matchesPage(good,phrases(['A long road. A new door.'])))
})
