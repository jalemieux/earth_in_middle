// Render every reading at several widths using the browser's own font metrics.
// tests/lore.browser.mjs separately exercises user interactions in the two builds.
import assert from 'node:assert/strict'
import { createServer } from 'vite'
import { chromium, webkit } from 'playwright'

async function checkLayouts(browser, url, widths) {
  const page = await browser.newPage({ reducedMotion: 'reduce' })
  const errors = []
  page.on('pageerror', e => errors.push(e.message))
  page.on('response', r => {
    if (r.status() >= 400) errors.push(r.status() + ' ' + r.url())
  })
  await page.goto(url + 'characters.html#lore=library')
  await page.locator('#lore-reader[open] .lr-directory').waitFor()
  const pages = await page.evaluate(async () => {
    const { library, mentions, chronology } = await import('/src/lore/library.ts')
    const { articlePage, chapterPage, guideLinks, timeRow } = await import('/src/lore/presentation.ts')
    const { familyList, pathsFrom } = await import('/src/lore/kinship.ts')
    const { familyTree, familyIndex, familyReading } = await import('/src/lore/families.ts')
    const { sources } = await import('/src/lore/books.ts')
    const links = guideLinks()
    const views = new Map()
    for (const entry of library) views.set(entry.id, () => articlePage(entry, false, links))
    for (const entry of familyList()) {
      // Choose a long path to include wrapping in the connection view.
      const [end] = [...pathsFrom(entry.id)].sort((a, b) => b[1].steps.length - a[1].steps.length)[0]
      views.set('family-' + entry.id, () => familyTree(entry, end))
    }
    for (const source of sources.values()) {
      views.set('chapter-' + source.key, () => chapterPage(source, mentions.get(source.key)?.[0]))
    }
    views.set('timeline', () => '<div class="lr-directory">' + chronology.map(e => timeRow(e, links)).join('') + '</div>')
    views.set('families', () => familyIndex())
    const targets = new Set(['library', 'books', 'saved', ...views.keys()])
    const container = document.querySelector('#lore-reader .lr-scroll')
    await document.fonts.ready
    window.renderReadings = ids => {
      const issues = []
      for (const id of ids) {
        container.innerHTML = views.get(id)()
        if(id.startsWith('family-')){
          const to=container.querySelector('[data-lr-destination]').value
          for(const relative of [undefined,to]){
            const script=familyReading(id.slice(7),relative,container)
            if(script.length<2||script.some(p=>!p.target||!p.text.trim()||p.text.includes('undefined'))){
              issues.push([id,relative,'invalid spoken family connection'])
            }
          }
        }
        for (const details of container.querySelectorAll('details')) details.open = true
        for (const el of container.querySelectorAll('[data-lore]')) {
          if (!targets.has(el.dataset.lore)) issues.push([id, 'unknown target', el.dataset.lore])
          if (!el.textContent.trim() && !el.getAttribute('aria-label')) issues.push([id, 'unnamed button'])
        }
        const parts = container.querySelectorAll('.lr-line,.lr-story,.lr-facts,.lr-itinerary ol,.lr-tree,.lr-intro,.lr-dated-event,.lr-chapter-nav')
        for (const el of [container, ...parts]) {
          if (el.scrollWidth > el.clientWidth + 3) issues.push([id, el.className, el.scrollWidth, el.clientWidth])
        }
        if (container.querySelector('a[href*="undefined"],a[href*="NaN"]')) issues.push([id, 'invalid link'])
        if (container.textContent.includes('undefined')) issues.push([id, 'missing content'])
      }
      return issues
    }
    return [...views.keys()]
  })
  for (const width of widths) {
    const issues = []
    await page.setViewportSize({ width, height: 830 })
    for (let i = 0; i < pages.length; i += 40) {
      issues.push(...await page.evaluate(ids => window.renderReadings(ids), pages.slice(i, i + 40)))
    }
    console.log(browser.browserType().name(), width + 'px', pages.length, 'views', issues.length, 'issues')
    assert.deepEqual(issues.slice(0, 15), [])
  }
  assert.deepEqual(errors.slice(0, 15), [])
}

const server = await createServer({
  server: { host: '127.0.0.1', port: 0, hmr: false, open: false },
  cacheDir: '.cache/vite-lore-tests',
  logLevel: 'error',
})
try {
  await server.listen()
  const url = server.resolvedUrls.local[0]
  for (const [engine, widths] of [[chromium, [320, 375, 711, 965, 1024, 1280]], [webkit, [320, 390, 744, 1024]]]) {
    const browser = await engine.launch(engine === chromium ? { channel: process.env.ATLAS_BROWSER || 'chrome', args: ['--mute-audio'] } : {})
    try { await checkLayouts(browser, url, widths) } finally { await browser.close() }
  }
} finally {
  await server.close()
}
