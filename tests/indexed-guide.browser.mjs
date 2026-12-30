// Run after node tools/export-guide.mjs --indexed.
import assert from 'node:assert/strict'
import { chromium } from 'playwright'

const url = new URL('../exports/Middle-earth-Character-Guide-indexed.html', import.meta.url)
const browser = await chromium.launch()
try {
  const page = await browser.newPage({ offline: true, reducedMotion: 'reduce' })
  const network = []
  page.on('request', request => {
    if (/^https?:/.test(request.url())) network.push(request.url())
  })
  await page.goto(url.href)
  const asset = page.locator('script[id$="firefoot.webp"]')
  assert.equal(await asset.count(), 1)
  await page.getByRole('button', { name: 'Explore lore' }).click()
  await page.locator('#lore-reader input').fill('Firefoot')
  const card = page.locator('.lr-card[data-lore=firefoot]').first()
  const picture = card.locator('img')
  await picture.evaluate(img => img.decode())
  const src = await picture.getAttribute('src')
  assert.match(src, /^blob:/)
  assert.equal(await asset.count(), 0)
  for (let visit = 0; visit < 2; visit++) {
    await card.click()
    const hero = page.locator('img.lr-hero')
    await hero.evaluate(img => img.decode())
    assert.equal(await hero.getAttribute('src'), src)
    await page.locator('[data-lr=back]').first().click()
    await card.waitFor()
  }
  assert.deepEqual(network, [])
} finally {
  await browser.close()
}
