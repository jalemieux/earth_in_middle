// Assemble featured stories from the same published clips as the local reader.
// The preview and publication steps neither load a model nor synthesize speech.
import { execFileSync } from 'node:child_process'
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { tsImport } from 'tsx/esm/api'
import { digest, voiceKey } from './voice.mjs'
import { inspectClip } from './library.mjs'

const { script, readingText } = await tsImport('./pages.ts', import.meta.url)
const { matchesPage } = await tsImport('../../src/audio/narrator.ts', import.meta.url)
const dir = 'recordings/archivist'
const output = '.cache/archivist-preview'
const publishing = process.argv.includes('--publish')
const manifest = 'data/narration.json'
const read = path => JSON.parse(readFileSync(path,'utf8'))
const bundled = read(manifest)
const preview = publishing ? read(join(output,'preview.json')) : {}
const changed = []
let library

function assemble(id, lines, keys, path) {
  library ??= read(join(dir, 'index.json'))
  const page = library.pages[id]
  const refresh = () => { throw Error('Run npm run narrator:prepare to refresh ' + id) }
  if (page?.cues.length !== lines.length) refresh()
  let frames = 0
  const seconds = () => Math.round(frames * 576000 / 22050) / 1000
  const cues = []
  const buffers = lines.map(({ text }, i) => {
    const line = library.lines[page.cues[i][0]]
    if (line?.text !== text || line.key !== keys[i]) refresh()
    const audio = readFileSync(join(dir, 'clips', line.key + '.mp3'))
    const info = inspectClip(audio)
    if (!info || info.digest !== library.clips[line.key]?.digest) refresh()
    cues.push({ at:seconds(), text })
    // Accumulate complete MPEG frames to avoid rounding drift on longer pages.
    frames += Math.round(info.ms * 22050 / 576000)
    return audio
  })
  execFileSync('ffmpeg', ['-v','error','-y','-f','mp3','-i','pipe:0','-ar','44100',
    '-c:a','aac','-b:a','80k','-movflags','+faststart',path], {input:Buffer.concat(buffers)})
  return {duration:seconds(), cues}
}

mkdirSync(output, {recursive:true})
for (const [id, track] of Object.entries(bundled)) {
  if (!/^[a-z0-9-]+$/.test(id)) throw Error('Invalid recording ID')
  const lines = script(id)
  const keys = lines.map(({text}) => voiceKey(readingText(text)))
  const revision = digest(JSON.stringify(keys))
  const path = join(output, id + '.m4a')
  if (track.revision === revision && matchesPage(track, lines)) continue
  changed.push(id)
  if (!publishing) {
    const entry = assemble(id, lines, keys, path)
    preview[id] = { ...entry, revision, checksum:digest(readFileSync(path)) }
    console.log('Preview', path)
  } else {
    const entry = preview[id]
    if (!entry || entry.revision !== revision || !matchesPage(entry, lines) ||
        digest(readFileSync(path)) !== entry.checksum) throw Error('Rebuild the preview for ' + id)
    bundled[id] = { revision, duration:entry.duration, cues:entry.cues }
  }
}

if (!publishing) {
  writeFileSync(join(output,'preview.json'), JSON.stringify(preview))
  if (changed.length) console.log('Listen first, then run npm run narrator:record -- --publish')
} else if (changed.length) {
  // Check the whole set before replacing anything. Keep one line per caption.
  for (const id of changed) copyFileSync(join(output,id+'.m4a'), 'public/narration/'+id+'.m4a')
  const tracks = Object.entries(bundled).map(([id, track]) => {
    const cues = track.cues.map(({at,text}) => `      {"at": ${Number.isInteger(at) ? at.toFixed(1) : at}, "text": ${JSON.stringify(text)}}`)
    return `  "${id}": {\n    "revision": "${track.revision}",\n    "duration": ${track.duration},\n    "cues": [\n${cues.join(',\n')}\n    ]\n  }`
  })
  writeFileSync(manifest, '{\n' + tracks.join(',\n') + '\n}\n')
  console.log('Updated', changed.join(', ') + '. Rebuild and export the guide.')
}
if (!changed.length) console.log('All featured readings are current.')
