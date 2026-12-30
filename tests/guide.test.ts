import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, statSync } from 'node:fs'
import { index } from '../src/world/catalog'
import { routeIndex } from '../src/world/routes'
import { profiles } from '../src/guide/profiles'
import { comparisonLink, favoritesFrom, firstPair, groups, matches, moreQuestions, openingPair, pageFor, person, placeArt, suggestedPair, spotlights } from '../src/guide/catalog'
import { compare, scenes, takes } from '../src/guide/comparisons'
import { questions, readings } from '../src/guide/pairings'
import { peopleAt, visits } from '../src/guide/places'

function image(group: string, id: string) {
  const path = 'public/guide/' + group + '/' + id + '.webp'
  assert.ok(statSync(path).size > 1_000, path)
  const bytes = readFileSync(path)
  assert.equal(bytes.toString('ascii', 8, 12), 'WEBP', path)
}

test('the welcome page opens first and the gallery has a separate address', () => {
  for (const hash of ['', '#', '#welcome']) assert.deepEqual(pageFor(hash), { type: 'welcome' })
  assert.deepEqual(pageFor('#characters'), { type: 'characters' })
  assert.ok(statSync('public/guide/welcome.webp').size > 10_000)
})

test('the guide has complete profiles, connected people, routes and art for every character', () => {
  assert.equal(new Set(profiles.map(p => p.id)).size, profiles.length)
  assert.ok(profiles.length >= 36)
  assert.equal(profiles.filter(p => p.fellowship).length, 9)
  assert.deepEqual(new Set(Object.keys(takes)), new Set(profiles.map(p => p.id)))
  for (const p of profiles) {
    assert.match(p.id, /^[a-z-]+$/)
    assert.equal(p.powers.length, 3, p.name)
    assert.equal(new Set(p.powers.map(([, name]) => name)).size, 3)
    assert.ok(p.snag && p.secret && p.story && p.book && p.landmark, p.name)
    assert.equal(new Set(p.links.map(([id]) => id)).size, 2)
    assert.ok(index.has(p.place), p.place)
    assert.ok(statSync('public' + placeArt(p.place)).size > 1_000, p.place)
    if (p.route) assert.ok(routeIndex.has(p.route), p.route)
    const { right, scene } = suggestedPair(p)
    assert.notEqual(right, p)
    assert.ok(readings.some(([x, y, id]) => id === scene.id && [x, y].includes(p.id) && [x, y].includes(right.id)))
    for (const [id, label] of p.links) {
      assert.notEqual(person(id), p)
      assert.ok(label)
    }
    assert.deepEqual(pageFor('#character=' + p.id), { type: 'profile', profile: p })
    image('portraits', p.id)
  }
  for (const spot of spotlights) {
    image('spots', spot.person.id)
    assert.notEqual(person(spot.rival), spot.person)
  }
  for (const s of scenes) {
    assert.ok(index.has(s.place), s.place)
    image('scenes', s.id)
  }
})

test('atlas place cards lead to real profiles, including secondary stops on a journey', () => {
  assert.ok(statSync('public/guide/map.webp').size > 100_000)
  for (const [place, names] of Object.entries(visits)) {
    assert.ok(index.has(place), place)
    const linked = peopleAt(place)
    for (const id of names) assert.ok(linked.includes(person(id)))
    assert.equal(linked.length, new Set(linked).size)
  }
  for (const p of profiles) assert.ok(peopleAt(p.place).includes(p))
  assert.deepEqual(peopleAt('mount-doom').map(p => p.id).sort(), ['frodo', 'gollum', 'sam'])
})

test('a child can search by name, role, nickname, place, power or group without accents', () => {
  const search = (q: string) => matches(profiles, groups[0], q).map(p => p.id)
  for (const p of profiles) assert.ok(search(p.name).includes(p.id), p.name)
  for (const [q, id] of Object.entries({
    '  Eowyn ': 'eowyn', 'sMEagol': 'gollum', strider: 'aragorn', 'sam': 'sam',
    'frodo': 'frodo', 'DRAGON': 'smaug', 'mithrandir': 'gandalf', 'Black Arrow': 'bard',
  })) assert.deepEqual(search(q), [id], q)
  for (const [q, id] of Object.entries({
    Gandolf: 'gandalf', Gimili: 'gimli', Legoals: 'legolas', 'golum': 'gollum', 'frood': 'frodo', 'balni': 'balin',
    'greatgoblin': 'great-goblin', 'saruon': 'sauron', 'goldbery': 'goldberry',
  })) assert.deepEqual(search(q), [id], q)
  assert.deepEqual(search('bow'), ['legolas', 'bard'])
  assert.deepEqual(search('fly').sort(), ['gwaihir', 'smaug', 'witch-king'])
  assert.deepEqual(search('Mount Doom').sort(), ['frodo', 'gollum', 'sam'])
  assert.ok(search('sneak').includes('bilbo'))
  assert.ok(search('strong').includes('treebeard'))
  assert.ok(search('fireworks').includes('gandalf'))
  assert.ok(search('rivendell').includes('elrond'))
  assert.equal(search('189219 nope').length, 0)
  const elves = groups.find(group => group.label === 'Elves')!
  assert.ok(matches(profiles, elves, '').every(p => p.kind === 'Elf'))
  assert.equal(matches(profiles, elves, 'smaug').length, 0)
  for (const g of groups) assert.ok(matches(profiles, g, '').length >= 2)
})

test('the opening story works from either direction and every custom explanation is used', () => {
  const seen = new Set<string>()
  for (const [a, b, scene, leftReason, rightReason, scores] of readings) {
    const key = [a, b].sort().join(',') + '/' + scene
    assert.ok(!seen.has(key), 'duplicate ' + key)
    seen.add(key)
    const s = scenes.find(s => s.id === scene)!
    assert.ok(s)
    const result = compare(person(a), person(b), s)
    assert.deepEqual(result.reasons, [leftReason, rightReason])
    if (scores) {
      assert.deepEqual(result.rows.find(row => row.scene === s)?.ratings, scores)
      assert.ok(scores.every(n => Number.isInteger(n) && n >= 1 && n <= 10))
    }
  }
  for (const p of profiles) {
    const { right, scene } = suggestedPair(p)
    assert.equal(openingPair(p, right).scene, scene)
    assert.equal(openingPair(right, p).scene, scene)
  }
})

test('every matchup suggests three new questions with different people and challenges', () => {
  const covered = new Set<string>()
  for (const id of Object.keys(questions)) {
    const { left, right } = suggestedPair(person(id))
    covered.add(left.id)
    covered.add(right.id)
  }
  assert.equal(covered.size, profiles.length)
  for (const [i, left] of profiles.entries()) {
    for (const right of profiles.slice(i + 1)) {
      for (const scene of scenes) {
        const ideas = moreQuestions({ left, right, scene })
        assert.equal(new Set(ideas.map(x => x.scene)).size, 3)
        assert.equal(new Set(ideas.flatMap(x => [x.left, x.right])).size, 6)
        for (const item of ideas) {
          assert.ok(item.question.endsWith('?'))
          assert.ok(![left, right].includes(item.left) || ![left, right].includes(item.right))
        }
      }
    }
  }
})

test('invalid links and malformed favorites cannot introduce unknown characters', () => {
  assert.deepEqual(pageFor('#character=<script>'), { type: 'characters' })
  assert.deepEqual(pageFor('#compare=unknown,unknown&scene=__proto__'), { type: 'compare', pair: firstPair })
  for (const id of ['gandalf', 'smaug', 'merry', 'tom']) {
    const result = pageFor('#compare=' + id + ',' + id)
    assert.ok(result.type === 'compare' && result.pair.left !== result.pair.right)
  }
  for (const raw of [null, 'null', 'invalid', '[1]', '{}', '"gandalf"', '["oops"]']) assert.equal(favoritesFrom(raw).size, 0)
  assert.deepEqual([...favoritesFrom('["sam","frodo","sam",1,null,"oops"]')], ['sam', 'frodo'])
})

test('all comparisons respect the selected challenge, never favor the first slot and round-trip through a link', () => {
  let reversible = 0
  for (const [i, left] of profiles.entries()) {
    for (const s of scenes) {
      const [score, reason] = takes[left.id][s.id]
      assert.ok(Number.isInteger(score) && score >= 1 && score <= 10, left.id + ' ' + s.id)
      assert.ok(reason.length >= 20)
    }
    for (const right of profiles.slice(i + 1)) {
      const results = new Set()
      for (const scene of scenes) {
        const pair = { left, right, scene }
        assert.deepEqual(pageFor(comparisonLink(pair)), { type: 'compare', pair })
        const a = compare(left, right, scene)
        const b = compare(right, left, scene)
        assert.equal(a.winner, b.winner)
        assert.equal(a.title, b.title)
        assert.equal(a.turningPoint, b.turningPoint)
        assert.deepEqual(a.ratings, b.ratings.slice().reverse())
        assert.deepEqual(a.reasons, b.reasons.slice().reverse())
        assert.equal(a.alternative, b.alternative)
        assert.notEqual(a.alternative, scene)
        const row = a.rows.find(r => r.scene === scene)!
        if (scene.id === 'duel') {
          assert.ok(a.winner && a.title.includes(a.winner.name))
          assert.ok(a.turningPoint && a.turningPoint.includes(left.name) && a.turningPoint.includes(right.name), a.turningPoint)
          assert.match(a.turningPoint, /back/)
          if (row.margin) assert.equal(a.winner, row.margin > 0 ? left : right)
        } else assert.equal(a.winner, row.margin === 0 ? undefined : row.margin > 0 ? left : right)
        assert.equal(row.margin, row.ratings[0] - row.ratings[1])
        if (a.winner) {
          results.add(a.winner)
          // Suggestions still use chart scores, not the bridge story’s tie breaker.
          const otherWins = a.rows.some(r => a.winner === left ? r.margin < 0 : r.margin > 0)
          if (otherWins) assert.notEqual(compare(left, right, a.alternative).winner, a.winner)
        }
      }
      if (results.size === 2) reversible++
    }
  }
  assert.ok(reversible > profiles.length * (profiles.length - 1) * 0.4)
})

test('the bridge rewards a close-range fighter and the race rewards the faster traveler', () => {
  const legolas = person('legolas'), gimli = person('gimli')
  assert.equal(compare(legolas, gimli, scenes.find(s => s.id === 'duel')!).winner, gimli)
  assert.equal(compare(legolas, gimli, scenes.find(s => s.id === 'speed')!).winner, legolas)
})

test('the bridge rewards reach and fire while the race rewards a steady pace', () => {
  const [duel, race] = scenes
  const bridge = compare(person('boromir'), person('balrog'), duel)
  assert.deepEqual(bridge.ratings, [5, 10])
  assert.match(bridge.title, /Balrog wins decisively/)
  assert.match(bridge.turningPoint!, /shield.*step back/)
  const hill = compare(person('boromir'), person('balrog'), race)
  assert.match(hill.title, /Boromir wins narrowly/)
  assert.match(hill.turningPoint!, /stride/)
  assert.match(compare(person('gimli'), person('legolas'), duel).title, /Gimli wins narrowly/)
  assert.match(compare(person('smaug'), person('bilbo'), duel).title, /Smaug wins decisively/)
})

test('Galadriel anticipates the mace even with equal Duel scores', () => {
  const result = compare(person('witch-king'), person('galadriel'), scenes[0])
  assert.deepEqual(result.ratings, [9, 9])
  assert.equal(result.title, 'Galadriel wins narrowly!')
  assert.match(result.turningPoint!, /Galadriel guesses.*Witch-king has to step back/)
})
