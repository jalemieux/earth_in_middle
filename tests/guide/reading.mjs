import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { tsImport } from 'tsx/esm/api'

const { script } = await tsImport('../../tools/narrator/pages.ts', import.meta.url)
const { phrases } = await tsImport('../../src/audio/narrator.ts', import.meta.url)
const recordings = JSON.parse(readFileSync(new URL('../../data/narration.json', import.meta.url), 'utf8'))

// Check every sentence against the visible prose, including the last paragraph.
export async function checkReading(page, id) {
  if (id.startsWith('guide-')) {
    const story = await page.locator('.profile-story').evaluate(section =>
      [...section.querySelectorAll('h2, h3, p, .lr-bio-link')].map(node => {
        const prose = node.cloneNode(true)
        prose.querySelectorAll('sup, svg').forEach(item => item.remove())
        return [node.hasAttribute('data-read'), (node.dataset.read || node.textContent).trim(), prose.textContent.trim()]
      }))
    assert.ok(story.length >= 3 && story.every(([read, text, shown]) => read && text === shown),
      id + ' full story without citation numbers')
  }
  const parts = await page.locator('main [data-read]').evaluateAll(nodes =>
    nodes.map(node => node.dataset.read || node.textContent))
  const lines = phrases(parts).map(line => line.text)
  assert.ok(lines.length, id)
  assert.deepEqual(lines, script(id).map(line => line.text), id + ' reading script')
  if (recordings[id]) assert.deepEqual(lines, recordings[id].cues.map(cue => cue.text), id + ' recording')
}

// Play through the revised Staff of light sentence. A stale end time would
// leave the paragraph highlighted when the reader starts saying “Glamdring”.
export async function checkStaffTransition(page, guide) {
  const { cues } = recordings['guide-gandalf']
  const index = cues.findIndex(cue => cue.text === 'He lights the way through black tunnels.')
  assert.ok(index > 0)
  assert.equal(cues[index + 1].text, 'Glamdring')
  await page.goto('about:blank')
  await page.goto(guide + '#character=gandalf')
  await checkReading(page, 'guide-gandalf')
  await page.locator('.listen').first().click()
  await page.waitForFunction(() => window.media?.currentTime > 0)
  await page.locator('.narrator input').fill(String(index + 1))
  for (const cue of cues.slice(index, index + 2)) {
    await page.waitForFunction(({ text, at }) => !window.media.seeking && window.media.currentTime >= at &&
      document.querySelector('.narrator-line')?.textContent === text &&
      document.querySelector('.skill .speaking-now')?.textContent === text, cue)
    assert.ok(await page.evaluate(at => window.media.currentTime - at < .8, cue.at), cue.text)
  }
  await page.locator('[data-voice=stop]').click()
  await page.locator('.narrator').waitFor({state:'detached'})
}
