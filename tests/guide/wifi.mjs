// Test an already shared guide. Audio is decoded in the browser but silenced at the output.
import { checkWelcomeLore } from './welcome.mjs'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { networkInterfaces } from 'node:os'
import { chromium, devices, webkit } from 'playwright'
import { guidePaths } from '../../tools/guide-paths.mjs'

const { directory, qr } = guidePaths()
const root = new URL(process.argv[2] || JSON.parse(await readFile(directory + '/share.json', 'utf8')).url)
assert.ok(Object.values(networkInterfaces()).flat().some(i => !i.internal && i.address === root.hostname))
assert.equal(root.protocol, 'http:')
const request = (path, options) => fetch(new URL(path, root), options)
const start = await request('', { method: 'HEAD' })
assert.equal(start.status, 200)
assert.equal(start.headers.get('X-Guide-Server'), 'Middle-earth')
assert.ok(Number(start.headers.get('Content-Length')) < 1_000_000)
assert.equal((await request('', { headers: { 'If-None-Match': start.headers.get('ETag') } })).status, 304)
for (const path of ['index.html', 'api/status', 'api/plan', 'api/export', 'world/terrain.json', 'data/world.json', 'soundtrack/other.m4a', 'tools/serve.mjs', 'assets/package.json']) {
  assert.equal((await request(path)).status, 404, path)
}
for (const path of ['', 'atlas/', 'api/plan', 'api/export']) {
  assert.equal((await request(path, { method: 'POST' })).status, 405, path)
}
const isildur = await request('guide/characters/isildur.webp')
assert.equal(isildur.status, 200)
assert.equal(isildur.headers.get('Content-Type'), 'image/webp')
assert.deepEqual(Buffer.from(await isildur.arrayBuffer()), await readFile('public/guide/characters/isildur.webp'))
const armies = await request('guide/events/battle-five-armies.webp')
assert.equal(armies.status, 200)
assert.equal(armies.headers.get('Content-Type'), 'image/webp')
assert.deepEqual(Buffer.from(await armies.arrayBuffer()), await readFile('public/guide/events/battle-five-armies.webp'))
const terrain = await request('world/overview/0-0.bin.gz', { method: 'HEAD' })
assert.equal(terrain.status, 200)
assert.equal(terrain.headers.get('Content-Encoding'), 'gzip')
assert.equal((await request('world/tablet.webp', { method: 'HEAD' })).headers.get('Content-Type'), 'image/webp')
const objects = JSON.parse(await readFile('data/lore/objects.json', 'utf8'))
const paintings = objects.filter(item => item.illustrationAlt).map(item => 'objects/' + item.id)
const places = ['river-anduin', 'region-lothlorien', 'pelennor-fields', 'osgiliath', 'dale', 'road-great-east-road']
for (const id of ['landmarks/buckland', 'journeys/journey-fellowship', 'traditions/beacons', 'traditions/shire-calendar', 'passages/frodo','older-lands/gondolin','peoples/orcs', 'traditions/cirth', 'traditions/tengwar', ...paintings, ...places.map(id => 'places/' + id)]) {
  const path = 'guide/' + id + '.webp'
  const image = await request(path)
  assert.equal(image.status, 200, path)
  assert.equal(image.headers.get('Content-Type'), 'image/webp', path)
  assert.deepEqual(Buffer.from(await image.arrayBuffer()), await readFile('public/' + path), path)
}
const tracks = await (await request('api/soundtrack')).json()
const titles = JSON.parse(await readFile('data/soundtrack.json', 'utf8'))
for (const track of tracks) {
  assert.ok(titles.some(t => t.id === track.id))
  const path = 'soundtrack/' + track.id + '.m4a'
  const r = await request(path, { headers: { Range: 'bytes=0-15' } })
  assert.equal(r.status, 206)
  assert.equal(r.headers.get('Content-Type'), 'audio/mp4')
  assert.match(r.headers.get('Content-Range'), /^bytes 0-15\/\d+/)
  assert.equal((await r.arrayBuffer()).byteLength, 16)
}
console.log('Wi-Fi serves the guide, 3D atlas and', tracks.length, 'tracks. Mac planning and exports are private.')

const engine = process.env.GUIDE_BROWSER === 'chrome' ? chromium : webkit
const browser = await engine.launch(engine === chromium ? { channel: 'chrome' } : {})
const errors = []
const requests = []
try {
  const page = await browser.newPage({ ...devices['iPad Pro 11'], deviceScaleFactor: 1 })
  page.setDefaultTimeout(12000)
  page.on('pageerror', e => errors.push(e.message))
  page.on('request', r => {
    const url = new URL(r.url())
    if (url.protocol === 'data:' || url.protocol === 'blob:') return
    if (url.origin !== root.origin) errors.push(url.origin)
    requests.push(url.pathname)
  })
  page.on('response', r => { if (r.status() >= 400) errors.push([r.status(), r.url()]) })
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text().slice(0, 150)) })
  await page.addInitScript(() => {
    window.songs = []
    window.spoken = []
    const play = HTMLMediaElement.prototype.play
    HTMLMediaElement.prototype.play = function () {
      this.muted = true
      window.narration = this
      return play.call(this)
    }
    Object.defineProperty(window, 'speechSynthesis', { value: {
      getVoices: () => [], cancel: () => { window.spoken = [] }, speak: u => window.spoken.push(u.text),
    } })
    if (!window.SpeechSynthesisUtterance)
      window.SpeechSynthesisUtterance = class { constructor(text) { this.text = text } }
    // Keep the real audio decoder, sources, channel count and context state.
    const start = AudioBufferSourceNode.prototype.start
    AudioBufferSourceNode.prototype.start = function (...args) {
      if (this.context === window.scoreContext)
        window.songs.push({ seconds: this.buffer.duration, state: this.context.state, channels: this.buffer.numberOfChannels })
      return start.apply(this, args)
    }
    const connect = AudioNode.prototype.connect
    AudioNode.prototype.connect = function (target, ...args) {
      if (target === this.context.destination) {
        const silent = this.context.createGain()
        silent.gain.value = 0
        connect.call(silent, target)
        const meter = this.context.createAnalyser()
        // The score is started before the reader. Meter the two contexts
        // separately to confirm the voice is audible while the music is quiet.
        window.scoreContext ??= this.context
        window[this.context === window.scoreContext ? 'signal' : 'speechSignal'] = () => {
          const data = new Float32Array(meter.fftSize)
          meter.getFloatTimeDomainData(data)
          return data.reduce((peak, value) => Math.max(peak, Math.abs(value)), 0)
        }
        connect.call(meter, silent)
        return connect.call(this, meter, ...args)
      }
      return connect.call(this, target, ...args)
    }
  })
  const el = selector => page.locator(selector)
  const tap = selector => el(selector).tap()
  const assertFits = async () => assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  await page.goto(root.href)
  await el('.join-code img').waitFor()
  const sheet = await request(await el('link[rel=stylesheet]').getAttribute('href'))
  assert.match(sheet.headers.get('Cache-Control'), /immutable/)
  const styles = await sheet.text()
  for (const pkg of ['lucide', 'fflate', '@fontsource-variable/inter', '@fontsource/cinzel', '@fontsource/eb-garamond']) {
    assert.ok(styles.includes(await readFile('node_modules/' + pkg + '/LICENSE', 'utf8')), pkg + ' license missing')
  }
  assert.match(await el('h1').innerText(), /Welcome to\s+Middle-earth/)
  assert.equal(await el('.open-atlas').getAttribute('href'), '/atlas/')
  assert.equal(await page.getByRole('link', { name: 'Plan your own journey' }).getAttribute('href'), '/atlas/#directions')
  await checkWelcomeLore(page, '/atlas/')
  assert.equal(await el('.atlas-link').getAttribute('href'), '/atlas/')
  assert.equal(await el('.map-link[href]').getAttribute('href'), '#atlas')
  assert.equal(await page.evaluate(() => JSON.parse(document.querySelector('#guide-art').textContent)['/join.png']),
    (await readFile(qr)).toString('base64'))
  assert.ok(await el('.join-code img').evaluate(async i => { await i.decode(); return i.naturalWidth >= 600 }))
  await tap('.join-code')
  assert.equal(await el('#join[open] a').getAttribute('href'), root.href)
  await tap('#join button')
  assert.equal(await el('#join[open]').count(), 0)
  for (const width of [320, 390, 620, 741, 768, 810, 820, 834, 1024, 1194, 1366]) {
    await page.setViewportSize({ width, height: width === 390 ? 800 : width > 850 ? 834 : 1100 })
    await assertFits()
    assert.ok(await page.evaluate(() => {
      const q = document.querySelector('.join-code').getBoundingClientRect()
      const a = document.querySelector('.open-atlas').getBoundingClientRect()
      const midpoint = document.elementFromPoint(a.left + a.width/2, a.top + a.height/2)
      return q.right <= innerWidth && q.height > 110 && q.width > 110 && q.bottom < innerHeight &&
        a.right <= innerWidth && a.height >= 44 && a.bottom < innerHeight && !!midpoint?.closest('.open-atlas')
    }), 'QR visibility at ' + width)
  }
  assert.ok(!requests.some(path => path.endsWith('.m4a')))
  assert.ok(!requests.some(path => path.startsWith('/world/')), 'The welcome page should be lightweight')
  await page.setViewportSize({ width: 834, height: 1194 })
  if (tracks.length === titles.length) {
    const playing = async id => {
      await page.waitForFunction(title => document.querySelector('#guide-music').title.includes('Now playing · ' + title),
        titles.find(t => t.id === id).title)
      assert.ok(requests.includes('/soundtrack/' + id + '.m4a'))
    }
    await tap('#guide-music')
    await playing('hearth')
    await page.waitForFunction(() => window.signal() > .001)
    assert.equal(await el('[data-cue]').count(), titles.length)
    await tap('[data-song=close]')
    await tap('.welcome .listen')
    await page.waitForFunction(() => window.narration?.currentTime > 0)
    assert.match(await page.evaluate(() => window.narration.src), /\/narration\/welcome\.m4a$/)
    assert.equal(await el('.voice-source').textContent(), 'Recorded')
    assert.deepEqual(await page.evaluate(() => window.spoken), [])
    await tap('.narrator [data-voice=next]')
    assert.match(await el('.narrator-line').textContent(), /Tolkien/)
    assert.match(await el('#guide-music').getAttribute('title'), /Reading aloud/)
    await page.waitForFunction(() => window.signal() < .000001)
    await tap('.narrator [data-voice=pause]')
    await page.waitForFunction(() => window.signal() > .001)
    await tap('.narrator [data-voice=pause]')
    await page.waitForFunction(() => window.signal() < .000001)
    await tap('.welcome .listen')
    await playing('hearth')
    await page.waitForFunction(() => window.signal() > .001)
    await tap('.paths a:nth-child(2)')
    assert.match(page.url(), /compare=legolas,gimli/)
    await playing('anvils')
    await tap('.topic[data-scene="stealth"]')
    await playing('boughs')
    await tap('#guide-music')
    for (const id of ['path', 'home', 'spires', 'gates']) {
      await tap('[data-cue="' + id + '"]')
      await playing(id)
      assert.equal(await el('[data-cue][aria-current=true]').getAttribute('data-cue'), id)
    }
    const decoded = await page.evaluate(() => window.songs)
    assert.equal(decoded.length, titles.length)
    assert.ok(decoded.every(t => t.seconds > 0 && t.channels > 0 && t.state === 'running'))
    assert.equal(await el('[data-song=follow]').getAttribute('aria-checked'), 'false')
    await tap('[data-song=play]')
    assert.equal((await el('[data-song=play]').innerText()).trim(), 'Play')
    await page.waitForFunction(() => window.signal() < .000001)
    await tap('[data-song=follow]')
    await tap('[data-song=close]')
    await tap('.brand')
    console.log(engine.name(), 'decoded all seven songs, followed the story and muted music during read-aloud.')
  }
  await tap('.paths a:last-child')
  assert.match(page.url(), /#atlas&route=bilbo/)
  const first = await el('.map-3d').getAttribute('href')
  assert.equal(first, '/atlas/#route=bilbo&at=0')
  await tap('.stop .gold')
  await assertFits()
  const next = await el('.map-3d').getAttribute('href')
  const distance = Number(new URLSearchParams(next.split('#')[1]).get('at'))
  assert.ok(distance > 0)
  await tap('.map-3d')
  await el('#story-time').waitFor({ timeout: 30000 })
  assert.ok(Math.abs(Number(await el('#story-time').inputValue()) - distance) < .001)
  await tap('a#brand')
  await el('.welcome').waitFor()
  await tap('.welcome a.gold')
  assert.equal(await el('.card').count(), 36)
  await tap('.card a[href="#character=frodo"]')
  await tap('.place')
  assert.equal(await el('.postcard h1').textContent(), 'Bag End')
  assert.equal(await el('.map-3d').getAttribute('href'), '/atlas/#place=bag-end')
  await assertFits()
  await tap('.brand')
  await tap('.open-atlas')
  await el('#loading.ready').waitFor({ state: 'attached', timeout: 30000 })
  assert.equal(page.url(), new URL('atlas/', root).href)
  assert.ok(await el('#terrain').evaluate(c => c.width > 0 && !!c.getContext('webgl2')))
  await el('#search').fill('Bag End')
  await el('#results [role=option]').first().tap()
  await el('[data-action=inside]').waitFor()
  assert.equal(await el('#panel h2').first().textContent(), 'Bag End')
  await tap('[data-action=inside]')
  await el('#atlas[data-mode=walk]').waitFor()
  await el('#pad [aria-label="Move forward"]').waitFor()
  assert.match(await el('#mode-hint').innerText(), /Hold an arrow/)
  assert.ok(requests.includes('/world/tablet.webp'))
  assert.ok(!requests.includes('/world/atlas.webp'))
  await tap('a#brand')
  await el('.welcome').waitFor()
  await tap('.map-link[href]')
  assert.equal(await el('.place-list a').count(), 30)
  assert.deepEqual(errors, [])
  console.log(engine.name(), 'verified the QR, welcome page, characters, comparisons, 3D walk at Bag End and return to the illustrated atlas.')

  // A device without WebGL can still reach the illustrated atlas.
  const fallback = await browser.newPage({ ...devices['iPad Pro 11'] })
  await fallback.addInitScript(() => {
    const getContext = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function (type, ...args) {
      return type === 'webgl2' ? null : getContext.call(this, type, ...args)
    }
  })
  await fallback.goto(new URL('atlas/', root).href)
  await fallback.locator('.atlas-fallback a[href="/#atlas"]').tap({ timeout: 7500 })
  await fallback.locator('.place-list').waitFor()
  console.log(engine.name(), 'verified the illustrated map fallback when WebGL 2 is unavailable.')
} finally {
  await browser.close()
}
