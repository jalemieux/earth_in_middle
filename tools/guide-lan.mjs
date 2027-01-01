// Share the guide and viewer on one private interface. Only known, read-only
// resources are served here. Never forward requests to the Mac's atlas server.
import { createServer } from 'node:http'
import { BlockList } from 'node:net'
import { networkInterfaces } from 'node:os'
import { createReadStream, existsSync, readFileSync, statSync } from 'node:fs'
import { extname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { guidePaths } from './guide-paths.mjs'
import { narration } from './narrator/server.mjs'

process.chdir(fileURLToPath(new URL('..', import.meta.url)))
const [address, portText = '4732'] = process.argv.slice(2)
const port = Number(portText)
const { directory } = guidePaths(port)
const iface = Object.values(networkInterfaces()).flat().find(i => !i.internal && i.family === 'IPv4' && i.address === address)
if (!iface?.cidr || !/^(192\.168|10|172\.(1[6-9]|2\d|3[01]))\./.test(address)) throw Error('Choose a local Wi-Fi address.')
const lan = new BlockList()
lan.addSubnet(address, Number(iface.cidr.split('/')[1]))
const music = '.cache/soundtrack/'
const cues = new Set(JSON.parse(readFileSync('data/soundtrack.json', 'utf8')).map(t => t.id))
const policy = [
  "default-src 'none'", "connect-src 'self'", "img-src 'self' blob: data:",
  "style-src 'self' 'unsafe-inline'", "base-uri 'none'", "frame-ancestors 'none'", "form-action 'none'",
].join('; ')
const viewerPolicy = policy + "; script-src 'self'; worker-src 'self'; font-src 'self'; media-src blob: 'self'"
const guidePolicy = policy + "; script-src 'unsafe-inline'; font-src data:; media-src 'self'"
const types = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript',
  '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.webp': 'image/webp',
  '.json': 'application/json', '.gz': 'application/octet-stream', '.m4a': 'audio/mp4', '.wav': 'audio/wav',
}

function fileFor(path) {
  if (path === '/' || path === '/characters.html') return directory + '/index.html'
  if (path === '/atlas/' || path === '/atlas') return 'dist/index.html'
  if (path === '/world/tablet.webp')
    return existsSync('.cache/guide-atlas/tablet.webp') ? '.cache/guide-atlas/tablet.webp' : 'generated/overview.webp'
  if (/^\/assets\/[a-zA-Z0-9_-]+\.(?:js|css|woff2)$/.test(path)) return 'dist' + path
  if (/^\/world\/(?:(?:overview|atlas|index)\.webp|(?:environment|(?:overview|regional|detail)\/\d{1,2}-\d{1,2})\.bin\.gz)$/.test(path))
    return 'generated/' + path.slice(7)
  if (path === '/mountains.svg' || path === '/earth.json' || path === '/home.js'
      || /^\/guide\/(?:(?:places|landmarks|journeys|scenes|spots|portraits|passages|older-lands|peoples|objects|traditions|characters|events)\/)?[a-z0-9-]+\.webp$/.test(path)
      || /^\/views\/(?:tour\/)?[a-z0-9-]+\.webp$/.test(path)
      || /^\/materials\/[a-z0-9_-]+\.jpg$/.test(path)
      || /^\/narration\/[a-z0-9-]+\.m4a$/.test(path)
      || /^\/ambience\/[a-z0-9-]+\.wav$/.test(path)) return 'public' + path
  const track = /^\/soundtrack\/([a-z]+)\.m4a$/.exec(path)?.[1]
  if (cues.has(track)) return music + track + '.m4a'
}

const server = createServer((req, res) => {
  const fail = code => { res.writeHead(code); res.end() }
  if (!lan.check(req.socket.remoteAddress) || req.headers.host !== address + ':' + port) return fail(403)
  if (!['GET', 'HEAD'].includes(req.method)) return fail(405)
  const path = req.url.split('?')[0]
  res.setHeader('Cache-Control', 'private, no-cache')
  res.setHeader('X-Content-Type-Options', 'nosniff')
  res.setHeader('Referrer-Policy', 'no-referrer')
  res.setHeader('Cross-Origin-Resource-Policy', 'same-origin')
  res.setHeader('X-Guide-Server', 'Middle-earth')
  res.setHeader('X-Atlas-Viewer', '1')
  if (path === '/narration/status.json' || path === '/api/narration' || path.startsWith('/api/narration/')) return narration(req,res,path)
  if (path === '/api/soundtrack') {
    let tracks = []
    try {
      const items = JSON.parse(readFileSync(music + 'index.json', 'utf8'))
      tracks = items.filter(t => cues.has(t.id) && existsSync(music + t.id + '.m4a'))
        .map(({ id, duration, digest, gain }) => ({ id, duration, digest, gain }))
    } catch { /* Music is optional. */ }
    res.setHeader('Content-Type', 'application/json')
    return res.end(JSON.stringify(tracks))
  }
  const file = fileFor(path)
  if (!file) return fail(404)
  const stat = statSync(file, { throwIfNoEntry: false })
  if (!stat?.isFile()) return fail(404)
  const ext = extname(file)
  const etag = '"' + stat.size + '-' + stat.mtimeMs + '"'
  res.setHeader('ETag', etag)
  if (ext === '.html') res.setHeader('Content-Security-Policy', file === 'dist/index.html' ? viewerPolicy : guidePolicy)
  if (ext === '.gz') res.setHeader('Content-Encoding', 'gzip')
  if (path.startsWith('/assets/')) res.setHeader('Cache-Control', 'private, max-age=31536000, immutable')
  if (req.headers['if-none-match'] === etag) return fail(304)
  res.setHeader('Content-Type', types[ext])
  let start = 0, end = stat.size - 1
  if (ext === '.m4a' || ext === '.wav') {
    res.setHeader('Accept-Ranges', 'bytes')
    const range = req.headers.range?.match(/^bytes=(\d*)-(\d*)$/)
    if (range && (range[1] || range[2])) {
      start = range[1] ? Number(range[1]) : Math.max(0, stat.size - Number(range[2]))
      if (range[1] && range[2]) end = Math.min(end, Number(range[2]))
      if (start > end) {
        res.setHeader('Content-Range', 'bytes */' + stat.size)
        return fail(416)
      }
      res.statusCode = 206
      res.setHeader('Content-Range', 'bytes ' + start + '-' + end + '/' + stat.size)
    }
  }
  res.setHeader('Content-Length', end - start + 1)
  if (req.method === 'HEAD') return res.end()
  const stream = createReadStream(file, { start, end })
  res.once('close', () => stream.destroy())
  stream.on('error', () => res.destroy()).pipe(res)
})
server.listen(port, address, () => console.log('Serving the guide at http://' + address + ':' + port + '/'))
process.on('SIGTERM', () => server.close())
