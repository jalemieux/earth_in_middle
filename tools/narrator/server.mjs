// The atlas and Wi-Fi reader share a bounded cache on the Mac. No text,
// model file, shell argument or filesystem path is supplied by a visitor.
import { createHash, randomUUID } from 'node:crypto'
import { spawn } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { mkdir, readFile, readdir, rename, rm, stat, writeFile } from 'node:fs/promises'
import { createInterface } from 'node:readline'
import { fileURLToPath } from 'node:url'
import { resolve } from 'node:path'

const root = fileURLToPath(new URL('../..', import.meta.url))
const home = resolve(root, '.cache/kokoro')
const cache = resolve(home, 'speech')
const python = resolve(home, process.platform === 'win32' ? 'venv/Scripts/python.exe' : 'venv/bin/python')
const source = resolve(root, 'tools/narrator/wizard.py')
const settings = resolve(root, 'tools/narrator/pronunciation.json')
const bytes = 256 * 1024 * 1024
const maxQueue = 16
let version
let pages
let nextSweep = 0
const queue = new Map()
let worker
let idle
let active

export function installed() {
  return process.env.ATLAS_VOICE !== 'off' && [python, resolve(home, 'voices-v1.0.bin'),
    resolve(home, 'kokoro-v1.0.onnx')].every(p => existsSync(p))
}

function stop(w) {
  if (!w || worker !== w) return
  clearTimeout(idle)
  worker = undefined
  w.kill()
}

function pump() {
  if (active) return
  clearTimeout(idle)
  const job = queue.values().next().value
  if (!job) {
    const w = worker
    if (w) idle = setTimeout(() => stop(w), 90_000).unref()
    return
  }
  active = job
  if (!worker) {
    const w = worker = spawn(python, ['-I', '-u', source], {
      cwd: home, stdio: ['pipe', 'pipe', 'inherit'],
      env: { PATH: process.env.PATH, HOME: process.env.HOME, PYTHONUTF8: '1' },
    })
    const failed = () => {
      if (w !== worker) return
      stop(w)
      complete()
    }
    w.on('error', failed)
    w.on('exit', failed)
    w.stdin.on('error', failed)
    createInterface({ input: w.stdout }).on('line', data => {
      if (w !== worker || !active) return
      complete(data === '-' ? undefined : Buffer.from(data, 'base64'))
    })
  }
  const w = worker
  job.timer = setTimeout(() => { stop(w); complete() }, 15_000)
  w.stdin.write(JSON.stringify(job.text) + '\n')
}

function complete(audio) {
  if (!active) return
  const job = active
  active = undefined
  clearTimeout(job.timer)
  queue.delete(job.path)
  if (audio?.length > 250 && audio.length < 1_000_000) {
    void save(job.path, audio).catch(() => {}) // Cached playback is optional.
    job.resolve(audio)
  } else job.resolve(null)
  pump()
}

// MP3s are disposable and keyed by both the voice recipe and the complete
// sentence. Limit disk use even if every comparison on the iPad is played.
async function save(path, audio) {
  await mkdir(cache, { recursive: true })
  const tmp = path + '.' + randomUUID() + '.tmp'
  try {
    await writeFile(tmp, audio)
    await rename(tmp, path)
  } finally { await rm(tmp, { force: true }) }
  if (nextSweep > Date.now()) return
  nextSweep = Date.now() + 60_000
  const files = []
  let sum = 0
  for (const name of await readdir(cache)) {
    if (!/^[a-f0-9]{64}\.mp3$/.test(name)) continue
    const file = resolve(cache, name)
    const info = await stat(file).catch(() => null)
    if (!info?.isFile()) continue
    sum += info.size
    files.push({ file, size: info.size, time: info.mtimeMs })
  }
  if (sum > bytes) {
    files.sort((a, b) => a.time - b.time)
    for (const { file, size } of files) {
      await rm(file, { force: true })
      sum -= size
      if (sum < bytes * .9) break
    }
  }
}

export async function render(text, signal) {
  if (!installed() || signal?.aborted) return null
  version ??= createHash('sha256').update(readFileSync(source)).update(readFileSync(settings)).digest()
  const key = createHash('sha256').update(version).update(text).digest('hex')
  const path = resolve(cache, key + '.mp3')
  const saved = await readFile(path).catch(() => null)
  if (saved?.length > 250 && saved.length < 1_000_000) return saved
  if (signal?.aborted) return null
  let job = queue.get(path)
  if (!job) {
    if (queue.size >= maxQueue) return null
    job = { path, text, clients: 0 }
    job.promise = new Promise(resolve => { job.resolve = resolve })
    queue.set(path, job)
  }
  job.clients++
  const cancel = () => {
    if (--job.clients === 0 && job !== active && queue.get(path) === job) {
      queue.delete(path)
      job.resolve(null)
    }
  }
  signal?.addEventListener('abort', cancel, { once: true })
  pump()
  try { return await job.promise } finally { signal?.removeEventListener('abort', cancel) }
}

export function closeNarrator() {
  stop(worker)
  for (const job of queue.values()) {
    clearTimeout(job.timer)
    job.resolve(null)
  }
  active = undefined
  queue.clear()
}
process.once('exit', closeNarrator)

export async function narration(req, res, path) {
  res.setHeader('Cache-Control', 'private, no-store')
  res.setHeader('X-Content-Type-Options', 'nosniff')
  res.setHeader('Cross-Origin-Resource-Policy', 'same-origin')
  const fail = code => { res.writeHead(code); res.end() }
  if (req.method !== 'GET') return fail(405)
  if (req.headers['sec-fetch-site'] && !['same-origin','none'].includes(req.headers['sec-fetch-site'])) return fail(403)
  if (path === '/api/narration') {
    res.setHeader('Content-Type', 'application/json')
    return res.end(JSON.stringify({ kokoro: installed() }))
  }
  const m = /^\/api\/narration\/([a-zA-Z0-9.-]{1,115})\/(\d{1,3})-([a-z0-9]{1,7})\.mp3$/.exec(path)
  if (!m || req.headers['x-atlas-reader'] !== '1') return fail(404)
  if (!installed()) return fail(204)
  const abort = new AbortController()
  res.once('close', () => abort.abort())
  try {
    pages ??= import('tsx/esm/api').then(({ tsImport }) => tsImport('./pages.ts', import.meta.url))
    const { script, lineRevision, readingText } = await pages
    const line = script(m[1])[Number(m[2])]
    if (!line) return fail(404)
    if (lineRevision(line.text) !== m[3]) return fail(409)
    const mp3 = await render(readingText(line.text), abort.signal)
    if (abort.signal.aborted) return
    if (!mp3) return fail(204)
    res.writeHead(200, { 'Content-Length': mp3.length, 'Content-Type': 'audio/mpeg' })
    res.end(mp3)
  } catch (err) {
    console.warn('Local narrator unavailable:', err.message)
    if (!res.headersSent && !abort.signal.aborted) fail(204)
  }
}
