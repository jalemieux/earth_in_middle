// Verify the actual media clock and both readers. Keep all output silent on the host.
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { readFileSync } from 'node:fs'
import { chromium, webkit } from 'playwright'

const port = Number(process.env.ATLAS_VOICE_PORT || 4984)
const remote = process.argv[2]
const base = remote || 'http://127.0.0.1:' + port + '/'
const offline = new URL('../exports/Middle-earth-Character-Guide.html', import.meta.url).href
const { gandalf } = JSON.parse(readFileSync('data/narration.json', 'utf8'))

async function exercise(browser, url, { file = false, fallback = false, noSpeech = false } = {}) {
  const errors = []
  const page = await browser.newPage({
    reducedMotion: 'reduce', offline: file,
    viewport: file ? { width: 375, height: 815 } : { width: 1200, height: 820 },
  })
  page.setDefaultTimeout(10000)
  // Exercise the voice paths for a host without a model. The companion
  // kokoro.browser suite uses the actual model and unmodified endpoints.
  if (!file) await page.route('**/api/narration', route=>route.fulfill({ json:{kokoro:false} }))
  page.on('pageerror', e => errors.push(e.message))
  const loads = []
  page.on('request', req => {
    const u = new URL(req.url())
    if (u.pathname === '/narration/gandalf.m4a') loads.push(req.url())
    if (u.protocol.startsWith('http') && (file || u.origin !== new URL(base).origin)) errors.push(req.url())
  })
  await page.addInitScript(({ noSpeech, fallback }) => {
    const play = HTMLMediaElement.prototype.play
    HTMLMediaElement.prototype.play = function () {
      this.muted = true
      window.track = this
      if (fallback) return Promise.reject(new Error('Audio unavailable'))
      return play.call(this)
    }
    window.pending = []
    window.cancelled = []
    const voice = { name: 'Daniel', localService: true, lang: 'en-GB' }
    // Native utterances require native SpeechSynthesisVoice objects.
    Object.defineProperty(window, 'SpeechSynthesisUtterance', { value: class {
      constructor(text) { this.text = text }
    } })
    Object.defineProperty(window, 'speechSynthesis', { value: noSpeech ? undefined : {
      getVoices: () => [{ ...voice, name: 'Samantha', lang: 'en-US', default: true }, voice],
      speak(item) {
        window.pending.push(item)
        if (window.pending.length === 1) item.onstart?.()
      },
      paused: false, pause() { this.paused = true }, resume() { this.paused = false },
      cancel() {
        window.cancelled.push(...window.pending)
        window.pending = []
        window.cancelled.at(-1)?.onerror?.()
      },
    } })
  }, { noSpeech, fallback })
  const el = s => page.locator(s).first()
  const reader = el('[data-lr=listen]')
  const bar = el('.narrator')
  const control = action => el('[data-voice=' + action + ']')
  const slider = bar.locator('input')
  const caption = () => el('.narrator-line').textContent()
  const source = async () => {
    const name = await el('.voice-source').textContent()
    assert.equal(await el('.narrator-heading strong').textContent(), name === 'Device' ? 'Read aloud' : 'The Archivist')
    return name
  }
  const seek = part => slider.evaluate((input, n) => {
    input.value = String(n)
    input.dispatchEvent(new Event('input'))
    input.dispatchEvent(new Event('change'))
  }, part)
  const checkClosed = async () => {
    await bar.waitFor({ state: 'detached' })
    assert.equal(await page.locator('.speaking-now').count(), 0)
    assert.ok(!await page.evaluate(() => CSS.highlights?.has('spoken-sentence')))
    assert.ok(await page.evaluate(() => !window.pending.length && (!window.track ||
      (window.track.paused && !window.track.hasAttribute('src')))))
  }
  try {
    await page.goto(url + '#lore=gandalf')
    await reader.waitFor()
    assert.equal(loads.length, 0)
    assert.equal(await bar.count(), 0)
    await reader.click()
    await bar.waitFor()
    if (fallback) {
      await page.waitForFunction(() => window.pending.length)
      assert.equal(await source(), 'Device')
      assert.equal(await page.evaluate(() => window.pending[0].text), 'Gandalf')
      await control('stop').click()
      await checkClosed()
      return
    }
    await page.waitForFunction(() => window.track?.currentTime > .12)
    assert.equal(await source(), 'Recorded')
    assert.equal(await caption(), 'Gandalf')
    assert.equal(await slider.getAttribute('max'), String(gandalf.cues.length))
    assert.ok(await page.evaluate(d => Math.abs(d - window.track.duration) < .1, gandalf.duration))
    assert.equal(!!loads.length, !file)
    assert.equal(await page.evaluate(() => window.pending.length), 0)
    await page.waitForFunction(() => document.querySelector('.narrator input').value === '2')
    await control('pause').click()
    assert.equal(await caption(), gandalf.cues[1].text)
    assert.ok(await page.evaluate(() => window.track.paused))
    const visible = () => page.evaluate(() => {
      const frame = document.querySelector('.lr-scroll').getBoundingClientRect()
      const r = document.querySelector('.speaking-now').getBoundingClientRect()
      return r.top >= frame.top - 1 && r.bottom <= frame.bottom + 1
    })
    assert.ok(await visible(), 'the first paragraph should clear the player')
    if (await page.evaluate(() => !!CSS.highlights)) {
      const highlighted = await page.evaluate(() => Array.from(CSS.highlights.get('spoken-sentence'))[0].toString())
      assert.equal(highlighted, gandalf.cues[1].text)
    }
    // Browse the rest of the article while the recording advances. The
    // caption should be able to restore following without resuming playback.
    const viewport = el('.lr-scroll')
    const away = await viewport.evaluate(e => {
      e.dispatchEvent(new WheelEvent('wheel', { deltaY: 480, bubbles: true }))
      e.scrollTop = e.scrollHeight
      return e.scrollTop
    })
    await page.evaluate(at => { window.track.currentTime = at + .1 }, gandalf.cues[2].at)
    await page.waitForFunction(() => document.querySelector('.narrator input').value === '3')
    assert.equal(await viewport.evaluate(e => e.scrollTop), away)
    assert.ok(!await visible())
    await control('show').click()
    assert.ok(await visible())
    assert.ok(await page.evaluate(() => window.track.paused))
    await control('prev').click()
    await control('next').click()
    assert.equal(await caption(), gandalf.cues[2].text)
    await control('prev').click()
    assert.equal(await caption(), gandalf.cues[1].text)
    await bar.locator('select').selectOption('1.25')
    assert.equal(await page.evaluate(() => window.track.playbackRate), 1.25)
    await seek(37)
    await page.waitForFunction(at => !window.track.seeking && Math.abs(window.track.currentTime - at) < .05, gandalf.cues[36].at)
    assert.equal(await caption(), gandalf.cues[36].text)
    assert.ok(await el('.lr-record').evaluate(e => e.open))
    assert.ok(await visible(), 'seeking to a fact should expand and find it')
    await control('pause').click()
    await page.waitForFunction(at => window.track.currentTime > at + .1, gandalf.cues[36].at)
    await page.evaluate(() => { window.track.currentTime = window.track.duration - .3 })
    await checkClosed()
    assert.equal(await reader.getAttribute('aria-pressed'), 'false')
    await reader.click()
    await el('[data-lr=close]').click()
    await checkClosed()
    if (noSpeech) return

    const map = !file && !url.includes('characters.html')
    if (map) {
      await page.goto(url + '#place=bree')
      await el('#panel [data-read-lore=bree]').click()
    } else {
      await page.goto(url + '#lore=bree')
      await reader.click()
    }
    await bar.waitFor()
    assert.equal(await source(), 'Device')
    assert.equal(await caption(), 'Bree')
    assert.ok(await page.evaluate(() => window.pending.length > 5 &&
      window.pending.every(x => x.voice.name === 'Daniel' && x.lang === 'en-GB' &&
      x.pitch < 1 && Math.abs(x.rate - .87 * 1.25) < .001)))
    await page.evaluate(() => window.pending[3].onstart())
    await control('pause').click()
    assert.ok(await page.evaluate(() => window.speechSynthesis.paused))
    await control('prev').click()
    assert.equal(await slider.inputValue(), '3')
    assert.equal(await page.evaluate(() => window.pending.length), 0)
    await control('pause').click()
    await bar.locator('select').selectOption('0.9')
    await page.evaluate(() => {
      window.cancelled[0].onstart?.()
      window.cancelled.at(-1).onend?.()
      window.cancelled.at(-1).onerror?.()
    })
    assert.equal(await slider.inputValue(), '3')
    assert.equal(await page.evaluate(() => window.pending[0].rate), .87 * .9)
    await el('[data-lr=close]').click()
    await checkClosed()
    await page.goto(url + '#lore=family-bilbo&kin=frodo')
    await reader.click()
    assert.ok(await page.evaluate(() => /cousin/i.test(window.pending.map(p => p.text).join(' '))))
    await page.evaluate(() => window.pending[1].onstart())
    assert.match(await el('.lr-descent.speaking-now').innerText(), /first cousins/i)
    await page.evaluate(() => window.pending[2].onstart())
    assert.match(await el('.lr-descent.speaking-now').innerText(), /second cousins/i)
    await page.evaluate(() => window.pending.at(-1).onend())
    await checkClosed()
    await page.goto(url + '#lore=chapter-A5')
    await reader.click()
    assert.match(await caption(), /Aragorn and Arwen/)
    await control('stop').click()
    await checkClosed()
    await page.goto(url + '#lore=library')
    const cover = el('.lr-covers [data-read-lore=bag-end]')
    await cover.click()
    await page.waitForFunction(() => window.track?.currentTime > .15)
    assert.equal(await source(), 'Recorded')
    assert.equal(await caption(), 'Bag End')
    await el('[data-lr=back]').click()
    await checkClosed()
    assert.ok(await cover.evaluate(el => el === document.activeElement))
    if (file) {
      await page.goto(url + '#welcome')
      await el('.welcome .listen').click()
      await page.waitForFunction(() => window.track?.currentTime > .15)
      await seek(3)
      assert.match(await caption(), /make-believe/)
      await control('stop').click()
      await checkClosed()
    }
  } finally {
    await page.close()
    assert.deepEqual(errors, [])
  }
}

let server
try {
  if (!remote) {
    server = spawn(process.execPath, ['tools/serve.mjs'], { env: { ...process.env, ATLAS_PORT: String(port) }, stdio: ['ignore', 'pipe', 'inherit'] })
    await Promise.race([once(server.stdout, 'data'), once(server, 'exit').then(() => { throw Error('Test server exited') })])
  }
  const head = await fetch(new URL('narration/gandalf.m4a', base), { headers: { Range: 'bytes=4-27' } })
  assert.equal(head.status, 206)
  assert.equal(head.headers.get('content-type'), 'audio/mp4')
  assert.equal((await head.arrayBuffer()).byteLength, 24)
  for (const engine of [chromium, webkit]) {
    const browser = await engine.launch(engine === chromium ? { channel: 'chrome', args: ['--mute-audio'] } : {})
    try {
      await exercise(browser, remote ? base + 'atlas/' : base)
      console.log(engine.name(), 'atlas recorded playback, navigation and place narration passed')
      await exercise(browser, base + 'characters.html', { noSpeech: true })
      await exercise(browser, base + 'characters.html', { fallback: true })
      if (!remote) await exercise(browser, offline, { file: true })
      console.log(engine.name(), 'guide narration, speech fallback and synchronized controls passed')
    } finally { await browser.close() }
  }
} finally { server?.kill() }
