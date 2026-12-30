// Run with node tests/lore.citations.mjs > citations.csv. Optional arguments limit the run to article IDs.
import { chromium } from 'playwright'
import { createServer } from 'vite'
import { execFileSync } from 'node:child_process'

const revision = execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim()
const server = await createServer({ server: { host: '127.0.0.1', port: 0, hmr: false }, logLevel: 'error' })
const browser = await chromium.launch({ executablePath: process.env.CHROME })
try {
  await server.listen()
  const page = await browser.newPage({ reducedMotion: 'reduce' })
  page.on('pageerror', error => { throw error })
  await page.goto(server.resolvedUrls.local[0] + 'characters.html#lore=library')
  await page.locator('#lore-reader[open] .lr-directory').waitFor()
  const ids = await page.evaluate(async selected => {
    const { library, articles } = await import('/src/lore/library.ts')
    const { sources } = await import('/src/lore/books.ts')
    const root = document.querySelector('#lore-reader')
    const get = s => root.querySelector(s)
    const area = get('.lr-scroll')
    const opener = document.createElement('button')
    document.body.append(opener)
    window.audit = async id => {
      const a = articles.get(id)
      opener.dataset.lore = id
      opener.click()
      const facts = get('.lr-record')
      if (facts) facts.open = true
      await document.fonts.ready
      const selector = '.lr-story > p .lr-cite, .lr-facts .lr-cite'
      const passages = [...(a.facts ?? []), ...a.text]
      const keys = passages.flatMap(p => p.sources)
      const multiple = passages.filter(p => p.sources.length > 1).length
      const issues = new Set()
      const markers = () => root.querySelectorAll(selector)
      if (markers().length !== keys.length) throw Error(id + ' marker count')
      const clipped = el => el.scrollWidth > el.clientWidth + 1
      if (clipped(area)) issues.add('article overflow')
      const notes = root.querySelectorAll('.lr-source')
      for (const [i, key] of a.refs.entries()) {
        const ref = sources.get(key), note = notes[i]
        if (!note || note.dataset.lore !== 'chapter-' + key || note.querySelector('i').textContent !== String(i + 1)
          || !note.textContent.includes(ref.title) || !note.textContent.includes(ref.book + ' · ' + ref.part)
          || clipped(note)) issues.add('source list ' + key)
      }
      for (const [i, key] of keys.entries()) {
        const ref = sources.get(key), button = markers()[i]
        button.scrollIntoView({ block: 'center' })
        const box = button.getBoundingClientRect()
        if (button.textContent !== String(a.refs.indexOf(key) + 1) || button.dataset.lore !== 'chapter-' + key)
          issues.add('wrong marker ' + i)
        if (box.width < 24 || box.height < 24 || parseFloat(getComputedStyle(button).fontSize) < 12)
          issues.add('small marker ' + i)
        if (clipped(button) || [0.1, 0.5, 0.9].some(f => document.elementFromPoint(box.x + box.width * f, box.y + box.height / 2) !== button))
          issues.add('hidden marker ' + i)
        button.click()
        const heading = get('.lr-chapter h2'), book = get('.lr-chapter .lr-overline')
        if (heading?.textContent !== ref.title || book?.textContent !== ref.book + ' · ' + ref.part)
          issues.add('wrong destination ' + key)
        else if (clipped(heading) || clipped(book) || clipped(area)) issues.add('note overflow ' + key)
        get('[data-lr=back]').click()
        const restored = markers()[i]
        if (document.activeElement !== restored || Math.abs(restored.getBoundingClientRect().top - box.top) > 1
          || (facts && !get('.lr-record').open)) issues.add('return ' + i)
      }
      return [id, keys.length, multiple, issues.size ? [...issues].join('|') : 'pass']
    }
    return selected.length ? selected : [...library].sort((a,b) => Number(!!b.profile) - Number(!!a.profile)).map(a => a.id)
  }, process.argv.slice(2))
  console.log('revision,width,article_id,markers,multi_source_passages,result')
  for (const width of [390, 1280]) {
    await page.setViewportSize({ width, height: 800 })
    for (const id of ids) {
      const row = await page.evaluate(id => window.audit(id), id)
      console.log([revision, width, ...row].join(','))
      if (row[3] !== 'pass') process.exitCode = 1
    }
  }
} finally {
  await browser.close()
  await server.close()
}
