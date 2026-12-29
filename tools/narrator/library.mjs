// Authoring only. The two readers never import this module or the voice model.
import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { randomUUID } from 'node:crypto'
import { digest, voiceKey } from './voice.mjs'

// Index entries share the same exact caption text and clip across any number
// of pages. Keep text separate from speech, e.g. "T.A." is read as "Third Age".
export function planLibrary(scripts, keyFor = voiceKey) {
  const lines = [], indices = new Map(), jobs = new Map(), pages = Object.create(null)
  for (const [id, parts] of scripts) {
    if (!/^[a-zA-Z0-9.-]{1,115}$/.test(id) || pages[id] || !parts.length) throw Error('Invalid page ' + id)
    pages[id] = parts.map(({text, speech}) => {
      if (!text || !speech || speech.length > 320) throw Error('Invalid sentence in ' + id)
      if (!indices.has(text)) {
        const key = keyFor(speech)
        jobs.set(key, speech)
        indices.set(text, lines.length)
        lines.push({ text, key })
      }
      return indices.get(text)
    })
  }
  return { lines, pages, jobs }
}

// Each Archivist MP3 consists of 22,050 Hz MPEG-2 Layer III frames at
// 96 kbit/s. Count complete frames, including the encoder padding. A truncated
// file from an interrupted run is never published as a usable recording.
export function inspectClip(audio) {
  if (audio.length < 250 || audio.length > 1_000_000) return
  let pos = 0, frames = 0
  while (pos < audio.length) {
    if (audio[pos] !== 0xff || audio[pos+1] !== 0xf3 || (audio[pos+2] & 0xfc) !== 0xa0) return
    pos += 313 + ((audio[pos+2] >> 1) & 1)
    frames++
  }
  if (pos !== audio.length || frames < 10) return
  return { bytes: audio.length, digest: digest(audio), ms: Math.round(frames * 576000 / 22050) }
}

async function existingFile(path) {
  try { return await readFile(path) }
  catch (err) { if (err.code !== 'ENOENT') throw err }
}

// Write every clip first, then atomically replace one complete index. Never
// delete old clips here. A reader can still be halfway through an older page.
export async function publishLibrary(dir, plan, render) {
  const folder = join(dir, 'clips'), index = join(dir, 'index.json')
  await mkdir(folder, {recursive:true})
  const previous = await existingFile(index)
  const known = previous ? JSON.parse(previous).clips : {}
  const clips = Object.create(null)
  async function verify(key, fresh = false) {
    const bytes = await existingFile(join(folder, key + '.mp3'))
    const info = bytes && inspectClip(bytes)
    if (!info || (!fresh && known[key] && info.digest !== known[key].digest)) return false
    clips[key] = info
    return true
  }
  const missing = []
  for (const job of plan.jobs) if (!await verify(job[0])) missing.push(job)
  if (missing.length) {
    await render(folder, missing)
    for (const [key] of missing) if (!await verify(key, true)) throw Error('Invalid recording ' + key)
  }

  const pages = Object.create(null)
  for (const [id, indices] of Object.entries(plan.pages)) {
    let duration = 0
    const cues = indices.map(i => {
      const start = duration
      duration += clips[plan.lines[i].key].ms
      return [i, start]
    })
    pages[id] = { duration, cues }
  }
  const ordered = Object.fromEntries(Array.from(plan.jobs.keys(), key => [key, clips[key]]))
  const contents = JSON.stringify({ format:1, lines:plan.lines, clips:ordered, pages })
  if (previous?.toString('utf8') !== contents) {
    const tmp = index + '.' + randomUUID() + '.tmp'
    try {
      await writeFile(tmp, contents)
      await rename(tmp, index)
    } finally { await rm(tmp, {force:true}) }
  }
  return { readings:Object.keys(pages).length, clips:plan.jobs.size, recorded:missing.length }
}
