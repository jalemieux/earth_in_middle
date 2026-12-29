import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { tsImport } from 'tsx/esm/api'

const { script } = await tsImport('../../tools/narrator/pages.ts', import.meta.url)
const { phrases } = await tsImport('../../src/audio/narrator.ts', import.meta.url)
const recordings = JSON.parse(readFileSync(new URL('../../data/narration.json', import.meta.url), 'utf8'))

// Compare the whole reading, including the end of the page where a changed
// or missing paragraph could otherwise cause a late switch to device speech.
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
  assert.deepEqual(lines, script(id).map(line => line.text), id + ' local speech')
  if (recordings[id]) assert.deepEqual(lines, recordings[id].cues.map(cue => cue.text), id + ' recording')
}
