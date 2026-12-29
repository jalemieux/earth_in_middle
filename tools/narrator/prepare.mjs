// This is an authoring command. Neither local server can start the renderer.
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { existsSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { tsImport } from 'tsx/esm/api'
import { planLibrary, publishLibrary } from './library.mjs'
import { checksum, models } from './voice.mjs'

process.chdir(fileURLToPath(new URL('../..', import.meta.url)))
const dir = resolve('recordings/archivist')
const model = resolve('.cache/kokoro')
const python = join(model, process.platform === 'win32' ? 'venv/Scripts/python.exe' : 'venv/bin/python')

// The first full recording run is explicitly opted into. On established
// authoring machines builds refresh the library before shipping new text.
// Copies of the published library can be served without Python or Kokoro.
const refresh = process.argv.includes('--refresh')
if (refresh && (!existsSync(join(dir, 'index.json')) || !existsSync(python) || process.env.ATLAS_VOICE === 'off')) {
  process.exit(0)
}

const { readingIds, script, readingText } = await tsImport('./pages.ts', import.meta.url)
function* catalog() {
  for (const id of readingIds()) {
    yield [id, script(id).map(({ text }) => ({text, speech:readingText(text)}))]
  }
}

async function render(folder, jobs) {
  if (process.env.ATLAS_VOICE === 'off') throw Error('Recording is disabled on this machine.')
  if (!existsSync(python)) throw Error('Run npm run narrator:install before preparing new recordings.')
  for (const [name, expected] of Object.entries(models)) {
    if (await checksum(join(model, name)) !== expected) throw Error('Unexpected model. Run npm run narrator:install.')
  }
  console.log('Recording', jobs.length, jobs.length === 1 ? 'new sentence.' : 'new sentences.',
    'You can resume an interrupted run with npm run narrator:prepare.')
  const child = spawn(python, ['-u','tools/narrator/render.py',folder], {stdio:['pipe','pipe','inherit']})
  let done = 0
  child.stdout.setEncoding('utf8').on('data', data => {
    for (const c of data) if (c === '\n' && ++done % 100 === 0) console.log(done, 'of', jobs.length, 'recorded')
  })
  const closed = once(child, 'close')
  child.stdin.on('error', () => {}) // Report renderer failures via its exit status.
  child.stdin.end(jobs.map(job => JSON.stringify(job)).join('\n') + '\n')
  const [code] = await closed
  if (code !== 0 || done !== jobs.length) throw Error('Recording interrupted. The published index has not changed.')
}

console.log('Checking the Archivist library…')
const { readings, clips, recorded } = await publishLibrary(dir, planLibrary(catalog()), render)
console.log(readings, 'readings ready,', recorded, recorded === 1 ? 'new clip,' : 'new clips,', clips - recorded, 'reused.')
