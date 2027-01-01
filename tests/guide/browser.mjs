import { spawn } from 'node:child_process'
import { checkWelcomeLore } from './welcome.mjs'
import { checkReading } from './reading.mjs'
import { once } from 'node:events'
import { mkdir } from 'node:fs/promises'
import assert from 'node:assert/strict'
import { chromium } from 'playwright'

// Run after npm run build. Use a fresh origin and a clean browser profile.
const port = Number(process.env.GUIDE_TEST_PORT ?? 4982)
const root = 'http://127.0.0.1:' + port + '/'
const guide = root + 'characters.html'
const server = spawn(process.execPath, ['tools/serve.mjs'], {
  env: { ...process.env, ATLAS_PORT: String(port), ATLAS_VOICE: 'off', ATLAS_NARRATION_DIR: '.cache/guide-no-library' }, stdio: ['ignore', 'pipe', 'inherit'],
})
const errors = []
let browser, page

try {
  await Promise.race([once(server.stdout, 'data'), once(server, 'exit').then(() => { throw Error('Test server exited') })])
  browser = await chromium.launch({ channel: process.env.ATLAS_BROWSER || 'chrome' })
  page = await browser.newPage({ viewport: { width: 1366, height: 840 }, reducedMotion: 'reduce' })
  page.setDefaultTimeout(12000)
  const el = selector => page.locator(selector)
  const action = name => el('[data-action="' + name + '"]:visible').first()
  const click = name => action(name).click()
  const duelStory = async () => {
    const paragraphs = el('.answer p.turning-point')
    const text = await paragraphs.allInnerTexts()
    assert.ok(text.length >= 1 && text.length <= 2 && text.every(line => line.trim()))
    assert.equal(await el('.answer p.turning-point[data-read]').count(), text.length)
    return text.join(' ')
  }
  const nav = async hash => {
    await el('#header summary').last().click()
    await el('#header [href="' + hash + '"]').click()
  }
  const visit = async fragment => {
    await page.goto(guide + fragment)
    await el('h1').first().waitFor()
  }
  const overflow = async () => assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
    'Horizontal overflow on ' + page.url())
  page.on('pageerror', e => errors.push(e.message))
  page.on('response', r => { if (r.status() >= 400) errors.push([r.url(), r.status()]) })
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()) })
  const requests = []
  page.on('request', r => requests.push(r.url()))

  // Exercise the read/stop controls without playing sound during the test.
  await page.addInitScript(() => {
    window.phrases = []
    const play = HTMLMediaElement.prototype.play
    HTMLMediaElement.prototype.play = function () {
      this.muted = true
      window.narration = this
      return play.call(this)
    }
    Object.defineProperty(window, 'speechSynthesis', { value: {
      speak: u => window.phrases.push(u.text),
      getVoices: () => [],
      cancel: () => { window.phrases = [] },
    } })
  })
  // The bare address is the guide. Atlas links stay on the atlas.
  for (const [path, landed] of [['', guide], ['?atlas', root + '?atlas'], ['#route=bilbo', root + '#route=bilbo']]) {
    const tab = await browser.newPage()
    await tab.goto(root + path)
    await tab.waitForURL(landed)
    await tab.close()
  }
  await visit('')
  assert.match(await el('h1').textContent(), /Welcome to Middle-earth/)
  assert.equal(await el('.open-atlas').getAttribute('href'), '/?atlas')
  // Every section is one click from the welcome page.
  for (const [name, title] of [['Places', 'Lore library'], ['Races', 'Lore library'], ['Family trees', 'Family'], ['Timeline', 'Timeline'], ['By book', 'book']]) {
    await page.getByRole('navigation', { name: 'Lore sections' }).getByRole('link', { name, exact: true }).click()
    await el('#lore-reader[open]').waitFor()
    await el('#lore-reader [data-lr=close]').click()
  }
  assert.equal(await page.getByRole('navigation', { name: 'Atlas sections' }).getByRole('link', { name: 'Visit places' }).getAttribute('href'), '/#places')
  assert.equal(await page.getByRole('navigation', { name: 'Atlas sections' }).getByRole('link', { name: 'Book journeys' }).getAttribute('href'), '/#route=all')
  assert.equal(await page.getByRole('link', { name: 'Plan your own journey' }).getAttribute('href'), '/#directions')
  await checkWelcomeLore(page, '/')
  assert.equal(await el('.atlas-link').getAttribute('href'), '/?atlas')
  assert.equal(await el('.paths a').count(), 3)
  await click('listen')
  await page.waitForFunction(() => window.narration?.currentTime > 0)
  assert.match(await page.evaluate(() => window.narration.src), /\/narration\/welcome\.m4a$/)
  await el('.narrator [data-voice=next]').click()
  assert.match(await el('.narrator-line').textContent(), /Tolkien/)
  await el('.paths a').first().click()
  await el('.bio').waitFor()
  assert.ok(await page.evaluate(() => window.narration.paused && !window.narration.getAttribute('src')))
  assert.equal(await page.evaluate(() => window.phrases.length), 0)
  await el('.back').click()
  await el('.realms a[href="#characters"]').click()
  const links = await el('.card a').evaluateAll(items => items.map(a => a.hash))
  assert.equal(links.length, 36)
  assert.equal(new Set(links).size, links.length)
  assert.match(await el('h1').textContent(), /Gandalf/)
  await click('spot:next')
  assert.match(await el('h1').textContent(), /Smaug/)
  await click('spot:prev')
  await click('filter:1')
  assert.equal(await el('.card').count(), 9)
  await click('filter:0')
  const search = el('main input')
  for (const [width, height] of [[1280, 800], [390, 800], [390, 400]]) {
    await page.setViewportSize({ width, height })
    for (const [query, id] of [['Gan', 'gandalf'], ['Lego', 'legolas']]) {
      await search.fill(query)
      const result = el('.card a[href="#character=' + id + '"]')
      assert.ok(await result.locator('.name').evaluate(name => name.getBoundingClientRect().bottom <= innerHeight))
      assert.ok(await search.evaluate(input => input === document.activeElement && input.getBoundingClientRect().top >= document.querySelector('#header').getBoundingClientRect().bottom))
      await result.click()
      await el('.bio').waitFor()
      assert.equal(new URL(page.url()).hash, '#character=' + id)
      await nav('#characters')
      await click('clear')
    }
  }
  await page.setViewportSize({ width: 1366, height: 840 })
  await search.fill('Eowyn')
  assert.equal(await el('.card').count(), 1)
  await click('favorite:eowyn')
  await search.fill('Strider')
  await click('favorite:aragorn')
  await search.fill('No such hero')
  await click('reset')
  assert.equal(await el('.card').count(), links.length)
  await nav('#favorites')
  await page.reload()
  await el('.favorite-pair').waitFor()
  assert.equal(await el('.card').count(), 2)
  await el('.favorite-pair').click()
  assert.match(page.url(), /compare=aragorn,eowyn/)
  await nav('#characters')
  await search.fill('Legoals')
  await search.press('Enter')
  await el('.bio').waitFor()
  assert.match(await el('h1').textContent(), /Legolas/)
  await click('favorite:legolas')
  await nav('#characters')
  await click('clear')
  await click('favorite:gimli')
  await nav('#favorites')
  await el('.favorite-pair').click()
  assert.equal(await el('#picker .portrait').count(), 4)
  await click('choose:eowyn')
  assert.equal(await el('#picker .portrait').count(), 3)
  await el('#picker [data-action="pick-favorites"]').click()
  await click('choose:gimli')
  assert.equal(await el('#picker [data-action="choose:gimli"]').count(), 0)
  await click('choose:legolas')
  assert.match(page.url(), /compare=gimli,legolas&scene=duel/)
  assert.equal(await el('.ideas a').count(), 3)
  await el('.ideas a').first().click()
  assert.doesNotMatch(page.url(), /compare=gimli,legolas|compare=legolas,gimli/)
  await nav('#favorites')
  await click('favorite:legolas')
  await click('favorite:gimli')
  await click('favorite:eowyn')
  assert.equal(await el('.favorite-pair').count(), 0)
  await click('favorite:aragorn')
  await el('.no-favorites a').click()

  await click('filter:6')
  await el('.card a[href="#character=gandalf"]').click()
  assert.equal(await el('.skill').count(), 3)
  assert.ok(await el('.profile-story .lr-cite').count() > 0)
  assert.ok(await el('.profile-story').evaluate(story =>
    story.getBoundingClientRect().bottom <= document.querySelector('.bio .actions').getBoundingClientRect().top))
  assert.match(await el('.skill-source[data-lore="chapter-II4"]').textContent(), /Tunnel light · /)
  const fire = el('.skill-source[data-lore="chapter-II3"]')
  await fire.evaluate(el => el.scrollIntoView({ block: 'center' }))
  const fireY = (await fire.boundingBox()).y
  await fire.press('Enter')
  await el('#lore-reader[open] h2').waitFor()
  await el('[data-lr=back]').click()
  await el('#lore-reader').waitFor({ state: 'hidden' })
  assert.match(page.url(), /#character=gandalf/)
  await page.waitForFunction(y => Math.abs(document.querySelector('.skill-source').getBoundingClientRect().top - y) < 2, fireY)
  assert.ok(await fire.evaluate(e => e === document.activeElement))
  await page.keyboard.press('Tab')
  assert.ok(await el('.skill-source').nth(1).evaluate(e => e === document.activeElement))
  await click('listen')
  await page.waitForFunction(() => window.narration?.currentTime > 0)
  assert.match(await page.evaluate(() => window.narration.src), /\/narration\/guide-gandalf\.m4a$/)
  await el('.narrator input').fill('11')
  assert.match(await el('.narrator-line').textContent(), /Glamdring/)
  await el('.narrator input').fill('13')
  assert.equal(await el('.profile-story h2.speaking-now').textContent(), 'The full story')
  await el('.narrator input').fill('14')
  assert.match(await el('.profile-story p.speaking-now').textContent(), /Long before hobbits/)
  await el('.friend').first().click()
  assert.equal(await page.evaluate(() => window.phrases.length), 0)
  await el('.back').click()
  await el('main .portraits').waitFor()
  assert.equal(await el('.card').count(), 3)
  await click('filter:0')
  await el('.feature .outline').click()
  assert.match(page.url(), /compare=gandalf,smaug/)
  await el('.listen[aria-disabled=true]').waitFor()
  assert.match(await el('.listen').textContent(), /Text only/)
  await el('.listen').evaluate(e => e.click())
  assert.equal(await el('.narrator').count(), 0)
  assert.equal(await page.evaluate(() => window.phrases.length), 0)
  await click('change:right')
  await page.keyboard.press('Escape')
  assert.equal(await el('dialog[open]').count(), 0)

  for (const width of [1280, 768, 390, 320]) {
    await page.setViewportSize({ width, height: 844 })
    for (const pair of ['galadriel,witch-king', 'witch-king,galadriel']) {
      await visit('#compare=' + pair + '&scene=duel')
      assert.equal(await el('.answer h2').innerText(), 'Galadriel wins narrowly!')
      assert.match(await duelStory(), /Galadriel guesses.*Witch-king has to step back/)
      await checkReading(page, 'compare-' + pair.replace(',', '.') + '.duel')
      await overflow()
    }
    await visit('#compare=boromir,balrog&scene=duel')
    assert.match(await el('.answer h2').innerText(), /Balrog wins decisively/)
    await checkReading(page, 'compare-boromir.balrog.duel')
    assert.ok(await el('.turning-point').evaluate(el => el.getBoundingClientRect().bottom <= innerHeight))
    await el('.trait-books [data-lore="chapter-II5"]').click()
    await el('#lore-reader[open] h2').waitFor()
    await el('[data-lr=back]').click()
    await el('#lore-reader').waitFor({ state: 'hidden' })
    await el('.topic[data-scene=speed]').click()
    assert.match(await el('.answer h2').innerText(), /Boromir wins narrowly/)
    await checkReading(page, 'compare-boromir.balrog.speed')
    await visit('#compare=gimli,legolas&scene=duel')
    const twins = el('.trait-books [data-lore="chapter-II3"]')
    assert.equal(await twins.count(), 2)
    for (const opener of await twins.all()) {
      await opener.evaluate(e => e.scrollIntoView({ block: 'center' }))
      const y = (await opener.boundingBox()).y
      await opener.press('Enter')
      await el('[data-lr=back]').press('Enter')
      await el('#lore-reader').waitFor({ state: 'hidden' })
      assert.ok(await opener.evaluate(e => e === document.activeElement))
      assert.ok(Math.abs((await opener.boundingBox()).y - y) < 2)
    }
    await visit('#compare=gandalf,smaug')
    for (const [side, id] of [['left', 'legolas'], ['right', 'gimli']]) {
      await click('change:' + side)
      await el('#picker input').fill(id)
      assert.equal(await el('#picker .portrait').count(), 1)
      await click('choose:' + id)
      await overflow()
    }
    assert.match(await el('.answer h2').innerText(), /Gimli/)
    await duelStory()
    await checkReading(page, 'compare-legolas.gimli.duel')
    await el('.topic[data-scene="speed"]').click()
    assert.match(await el('.answer h2').innerText(), /Legolas/)
    assert.equal(await el('.turning-point').count(), 0)
    await checkReading(page, 'compare-legolas.gimli.speed')
    await el('.next-idea').click()
    assert.match(await el('.answer h2').innerText(), /Gimli/)
    for (const row of await el('.skill-row').all()) {
      const scene = await row.getAttribute('data-scene')
      await row.click()
      await overflow()
      assert.equal(await el('.topic[aria-current]').getAttribute('data-scene'), scene)
      await checkReading(page, 'compare-legolas.gimli.' + scene)
      assert.equal(await el('.reasons [data-read]').count(), 2)
    }
    await el('.subject.left a').click()
    await el('.back').click()
    await el('.match').waitFor()
    assert.match(page.url(), /compare=legolas,gimli&scene=magic/)
    await click('shuffle')
    assert.doesNotMatch(page.url(), /legolas,gimli/)
    await nav('#characters')
    await overflow()
    for (const hash of links) {
      await visit(hash)
      await el('.profile').waitFor()
      await checkReading(page, 'guide-' + new URLSearchParams(hash.slice(1)).get('character'))
      await overflow()
      assert.ok(await el('.book-portrait img, .place img').evaluateAll(async images => {
        for (const image of images) { image.loading = 'eager'; await image.decode() }
        return images.length === 2 && images.every(i => i.naturalWidth > 450)
      }))
      assert.equal(await el('.friend').count(), 2)
    }
  }
  assert.ok(!requests.some(url => url.includes('/world/')), 'Guide should not need 3D terrain')
  assert.ok(requests.every(url => url.startsWith(root) || url.startsWith('data:')), 'External guide request')
  console.log('Verified profiles, 1 vs 1, voice controls, search, favorites and responsive layouts.')

  await page.setViewportSize({ width: 1366, height: 840 })
  await visit('#character=frodo')
  await el('.place').click()
  await el('#loading.ready').waitFor({ timeout: 30000 })
  assert.equal(page.url(), root + '#place=bag-end')
  assert.match(await el('a#brand').innerText(), /Explore the guide/)
  assert.equal(await el('a#brand').getAttribute('href'), '/characters.html')
  assert.ok(await el('#map-buttons [data-action=home]').count())
  await el('.locals a[href$="character=bilbo"]').click()
  await el('.profile').waitFor()
  await el('.route').click()
  await el('#story-time').waitFor({ timeout: 30000 })
  assert.equal(page.url(), root + '#route=bilbo')
  await click('close')
  await click('discover')
  await el('.character-guide').click()
  await el('.welcome').waitFor()
  await el('.realms a[href="#characters"]').click()
  await el('.spotlight').waitFor()
  assert.deepEqual(errors, [])
  console.log('Verified Bag End, Bilbo’s route and the atlas Explore link. No browser errors.')
} catch (e) {
  if (page && !page.isClosed()) {
    await mkdir('test-results', { recursive: true })
    await page.screenshot({ path: 'test-results/guide-failure.png' }).catch(() => {})
    console.error(page.url(), errors)
  }
  throw e
} finally {
  await browser?.close()
  server.kill()
}
