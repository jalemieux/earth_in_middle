// Run after node tools/export-guide.mjs. Use GUIDE_BROWSER=webkit for Safari's rendering engine.
import { checkWelcomeLore } from './welcome.mjs'
import assert from 'node:assert/strict'
import { chromium, webkit } from 'playwright'
import { readFile } from 'node:fs/promises'

const engine = process.env.GUIDE_BROWSER === 'webkit' ? webkit : chromium
const url = new URL('../../exports/Middle-earth-Character-Guide.html', import.meta.url).href
const routes = JSON.parse(await readFile(new URL('../../data/book-routes.json', import.meta.url), 'utf8'))
const browser = await engine.launch()
const errors = []

try {
  const context = await browser.newContext({ offline: true, viewport: { width: 390, height: 844 } })
  const page = await context.newPage()
  context.setDefaultTimeout(6000)
  context.on('weberror', error => errors.push(error.error().message))
  context.on('console', message => { if (message.type() === 'error') errors.push(message.text().slice(0, 200)) })
  context.on('request', req => {
    const resource = new URL(req.url())
    if (!['data:', 'blob:'].includes(resource.protocol) && req.url().split('#')[0] !== url) errors.push(req.url().slice(0, 160))
  })
  const el = selector => page.locator(selector)
  const tap = selector => el(selector).click()
  const fits = async () => assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), page.url())
  const checkImages = async () => assert.ok(await page.evaluate(async () => {
    const images = [...document.images]
    for (const img of images) img.loading = 'eager'
    await Promise.all(images.map(img => img.decode()))
    return images.every(img => img.naturalWidth && img.src.startsWith('blob:'))
  }))
  await page.goto(url)
  await el('.welcome').waitFor()
  await checkImages()
  await fits()
  assert.equal(await el('.join-code, #guide-music').count(), 0)
  assert.equal(await el('.open-atlas').getAttribute('href'), '#atlas')
  assert.equal(await page.getByRole('link', { name: 'Plan your own journey' }).count(), 0)
  await checkWelcomeLore(page)
  assert.equal(await el('.atlas-link').getAttribute('href'), '#atlas')
  await tap('.paths a:last-child')
  await el('.stop').waitFor()
  assert.equal(await el('.map-3d').count(), 0)
  assert.match(page.url(), /#atlas&route=bilbo/)
  await tap('.brand')
  await tap('.realms a[href="#characters"]')
  await el('.card').first().waitFor()
  await checkImages()
  await fits()
  assert.equal(await el('.card').count(), 36)
  await tap('[data-action="favorite:bilbo"]')
  await tap('[data-action="favorite:goldberry"]')
  await tap('[data-action="favorite:tom"]')
  await tap('#header .menu:last-child summary')
  await tap('#header [href="#favorites"]')
  await tap('.favorite-pair')
  assert.equal(await el('dialog .portrait').count(), 3)
  await tap('[data-action="choose:tom"]')
  assert.equal(await el('dialog .portrait').count(), 2)
  await tap('[data-action="choose:goldberry"]')
  assert.match(page.url(), /#compare=tom,goldberry&scene=magic/)
  await tap('#header .menu:last-child summary')
  await tap('#header [href="#characters"]')
  await el('.find input').fill('bow')
  assert.equal(await el('.card').count(), 2)
  await tap('[data-action="clear"]')
  await tap('.card [href="#character=bilbo"]')
  await tap('.bio .gold')
  assert.match(page.url(), /#compare=bilbo,smaug&scene=wits/)
  await tap('.topic[data-scene="speed"]')
  await tap('.subject.right .change')
  await tap('[data-action="choose:shadowfax"]')
  assert.match(await el('.answer h2').textContent(), /Shadowfax/)
  await tap('.subject.left a')
  await tap('.place')
  await el('.postcard').waitFor()
  assert.equal(await el('h1').textContent(), 'Bag End')
  await tap('.locals a[href="#character=frodo"]')
  await tap('.back')
  await el('.postcard').waitFor()
  await tap('.back')
  await el('.bio').waitFor()
  assert.match(await el('h1').innerText(), /Bilbo/)
  await tap('.route')
  assert.ok(await el('a[data-stop]').first().evaluate(a => a.getBoundingClientRect().bottom < innerHeight))
  const before = await el('.pocket-map g').getAttribute('transform')
  await tap('[data-stop].gold')
  assert.notEqual(await el('.pocket-map g').getAttribute('transform'), before)
  await tap('[data-stop].outline')
  assert.equal(await el('.pocket-map g').getAttribute('transform'), before)
  await tap('.atlas-link')
  await tap('.map-tabs a[href="#atlas&journeys"]')
  await tap('.journey-list a[href="#atlas&route=frodo-and-sam"]')
  const crossing = el('.crossing')
  const bounds = await crossing.boundingBox()
  for (const [index, shore] of ['Parth Galen', 'Amon Lhaw', 'Parth Galen'].entries()) {
    assert.deepEqual(await crossing.boundingBox(), bounds)
    assert.deepEqual(await crossing.locator('g text:first-of-type').allTextContents(), ['Parth Galen', 'Amon Lhaw'])
    assert.equal(await crossing.locator('g:has(.here) text').first().textContent(), shore)
    if (index === 0) await tap('[data-stop].gold')
    if (index === 1) await tap('[data-stop].outline')
  }
  await tap('.atlas-link')
  const places = await el('.place-list a').evaluateAll(list => list.map(a => a.hash))
  assert.equal(places.length, 30)
  await checkImages()

  // Traverse all stops and illustrated places using the actual links and hash router.
  async function checkPages(width, batch, checkPlaces) {
    // WebKit limits history changes to 100 per 10 seconds per tab.
    const tab = await context.newPage()
    await tab.setViewportSize({ width, height: 850 })
    await tab.goto(url)
    const result = await tab.evaluate(({ places, routes, routeCount }) => {
      const problems = []
      const check = (condition, note) => { if (!condition) problems.push(location.hash + ' ' + note) }
      const visit = hash => {
        history.replaceState(null, '', hash)
        window.dispatchEvent(new PopStateEvent('popstate'))
        check(document.documentElement.scrollWidth <= innerWidth, 'overflow')
      }
      for (const hash of places) {
        visit(hash)
        check(document.querySelector('.postcard img')?.src.startsWith('blob:'), 'missing place')
        check(document.querySelector('.locals a[href^="#character="]'), 'missing local characters')
        check(document.querySelector('.pocket-map image')?.getAttribute('href').startsWith('blob:'), 'missing relief')
      }
      visit('#atlas&journeys')
      check(document.querySelectorAll('.journey-list a').length === routeCount, 'journey count')
      const rows = new Map([...document.querySelectorAll('.journey-list a')].map(a => [a.hash, a.innerText]))
      let seen = 0
      for (const route of routes) {
        visit('#atlas&route=' + route.id)
        const origin = document.querySelector('.stop h2').innerText
        for (const stop of route.stops) {
          if (stop === route.stops.at(-1)) {
            const destination = document.querySelector('.stop h2').innerText
            check(rows.get('#atlas&route=' + route.id)?.includes(origin + ' → ' + destination), 'missing endpoints')
          }
          check(document.querySelector('.stop p').textContent === stop.note, 'stop text')
          const path = document.querySelector('.pocket-map polyline').getAttribute('points')
          check(path.length > 30 && /^[\d, ]+$/.test(path), 'route points')
          check(document.documentElement.scrollWidth <= innerWidth, 'stop overflow')
          document.querySelector('.stop .gold').click()
          seen++
        }
        check(document.querySelector('.stop p').textContent === route.stops[0].note, 'start again')
      }
      return { problems, seen }
    }, { places: checkPlaces ? places : [], routes: batch, routeCount: routes.length })
    await tab.close()
    assert.deepEqual(result.problems, [])
    return result.seen
  }
  for (const width of [320, 820, 1366]) {
    let stops = 0
    for (let i = 0; i < routes.length; i += 3) {
      stops += await checkPages(width, routes.slice(i, i + 3), i === 0)
    }
    console.log(engine.name(), width + 'px ·', places.length, 'illustrated locations,', routes.length, 'journeys,', stops, 'stops')
  }
  await tap('#header .menu:last-child summary')
  await tap('#header [href="#favorites"]')
  await page.reload()
  await el('.card [href="#character=bilbo"]').waitFor()
  await fits()
  assert.deepEqual(errors, [])
  console.log('Verified the standalone file offline, including images, saved favorites and return navigation.')
} finally {
  await browser.close()
}
