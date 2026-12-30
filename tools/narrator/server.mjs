// Read-only, shared by the Mac and Wi-Fi servers. No model, subprocess, text
// input or writable cache is involved in a listen, even on a first visit.
import { createHash } from 'node:crypto'
import { readFile, stat } from 'node:fs/promises'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const directory = fileURLToPath(new URL('../../recordings/archivist/', import.meta.url))
const keyPattern = /^[0-9a-f]{64}$/

export function reader(dir) {
  const file = resolve(dir, 'index.json')
  let signature, loading
  // A tab may still be playing an older cue sheet when the index is replaced.
  const published = new Map()
  async function loadIndex() {
    const info = await stat(file)
    const tag = [info.ino, info.size, info.mtimeMs].join('-')
    if (signature !== tag) {
      signature = tag
      loading = readFile(file, 'utf8').then(data => {
        const index = JSON.parse(data)
        if (index.format !== 1) throw Error('Unknown recording format')
        for (const [key, meta] of Object.entries(index.clips)) published.set(key, meta)
        return index
      })
    }
    return loading
  }

  function clipPath(key) {
    if (!keyPattern.test(key)) throw Error('Invalid recording key')
    return resolve(dir, 'clips', key + '.mp3')
  }
  async function page(index, id) {
    if (!Object.hasOwn(index.pages, id)) return
    const {duration,cues} = index.pages[id]
    const lines = cues.map(([i, at]) => ({...index.lines[i], at}))
    // Do not offer a truncated reading or start it and fail several lines in.
    for (const {key} of lines) {
      const info = await stat(clipPath(key)).catch(() => null)
      if (!info?.isFile() || info.size !== index.clips[key]?.bytes) return
    }
    return { duration, cues:lines }
  }

  return async function narration(req, res, path) {
    res.setHeader('Cache-Control', 'private, no-store')
    res.setHeader('X-Content-Type-Options', 'nosniff')
    res.setHeader('Cross-Origin-Resource-Policy', 'same-origin')
    const fail = code => { res.writeHead(code); res.end() }
    const json = value => {
      res.setHeader('Content-Type', 'application/json')
      res.end(JSON.stringify(value))
    }
    if (req.method !== 'GET') return fail(405)
    if (req.headers['sec-fetch-site'] && !['same-origin','none'].includes(req.headers['sec-fetch-site'])) return fail(403)
    const index = await loadIndex().catch(() => null)
    if (path === '/narration/status.json' || path === '/api/narration') return json({library:!!index})
    if (!index || req.headers['x-atlas-reader'] !== '1') return fail(404)
    try {
      const match = /^\/api\/narration\/clips\/([0-9a-f]{64})\.mp3$/.exec(path)
      if (match) {
        const key = match[1], meta = published.get(key)
        if (!meta) return fail(404)
        const audio = await readFile(clipPath(key))
        if (audio.length !== meta.bytes || createHash('sha256').update(audio).digest('hex') !== meta.digest)
          return fail(409)
        res.writeHead(200, {'Content-Type':'audio/mpeg', 'Content-Length':audio.length})
        return res.end(audio)
      }
      // A search page requests only its visible entries. Never transmit the
      // continent-wide index or return paths, unpublished IDs or arbitrary files.
      const ids = /^\/api\/narration\/pages\/([a-zA-Z0-9.,-]{1,4600})\.json$/.exec(path)?.[1].split(',')
      if (!ids?.length || ids.length > 40 || ids.some(id => !id || id.length > 115)) return fail(404)
      const result = Object.create(null)
      await Promise.all(ids.map(async id => {
        const sheet = await page(index,id)
        if (sheet) result[id] = sheet
      }))
      if (ids.length === 1 && !result[ids[0]]) return fail(404)
      return json(result)
    } catch { return fail(404) }
  }
}
export const narration = reader(process.env.ATLAS_NARRATION_DIR || directory)
