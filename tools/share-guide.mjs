// The Mac launcher owns just the read-only Wi-Fi process. Atlas processes are independent.
import { execFileSync, spawn, spawnSync } from 'node:child_process'
import { closeSync, existsSync, mkdirSync, openSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { networkInterfaces } from 'node:os'
import { fileURLToPath } from 'node:url'
import { setTimeout as delay } from 'node:timers/promises'
import { guidePaths } from './guide-paths.mjs'

process.chdir(fileURLToPath(new URL('..', import.meta.url)))
const { directory, state, port, qr } = guidePaths()
const run = (program, ...args) => execFileSync(program, args, { stdio: 'inherit' })
const output = (program, ...args) => execFileSync(program, args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim()
const pidFile = state + '.pid'
const welcome = 'tools/guide-lan.mjs'

function wifiAddress() {
  const ports = output('/usr/sbin/networksetup', '-listallhardwareports')
  const wifi = ports.match(/Hardware Port: Wi-Fi\s+Device: (\S+)/)?.[1] ?? 'en0'
  const ip = networkInterfaces()[wifi]?.find(i => i.family === 'IPv4' && !i.internal)?.address
  if (!ip || !/^(192\.168|10|172\.(1[6-9]|2\d|3[01]))\./.test(ip))
    throw Error('Connect the Mac to home Wi-Fi, then open Share Character Guide again.')
  return ip
}

// A stale PID can be reused by another program. Verify command, port and directory.
function owner() {
  if (!existsSync(pidFile)) return
  const pid = Number(readFileSync(pidFile, 'utf8'))
  if (!Number.isSafeInteger(pid) || pid < 2) return
  try {
    const command = output('/bin/ps', '-ww', '-p', String(pid), '-o', 'command=')
    const match = command.match(/\/node tools\/guide-lan\.mjs ([\d.]+) (\d+)$/)
    if (!match || Number(match[2]) !== port) return
    const cwd = output('/usr/sbin/lsof', '-a', '-p', String(pid), '-d', 'cwd', '-Fn')
    if (cwd.split('\n').includes('n' + process.cwd())) return { pid, address: match[1] }
  } catch { /* The old process has already exited. */ }
}
async function stop() {
  const current = owner()
  if (current) {
    process.kill(current.pid, 'SIGTERM')
    for (let i = 0; i < 60 && owner()?.pid === current.pid; i++) await delay(50)
    if (owner()?.pid === current.pid) throw Error('The guide is finishing a transfer. Try again in a moment.')
  }
  rmSync(pidFile, { force: true })
  rmSync(directory + '/share.json', { force: true })
}

async function ready(url) {
  try {
    const r = await fetch(url, { method: 'HEAD', signal: AbortSignal.timeout(1000) })
    return r.ok && r.headers.get('X-Guide-Server') === 'Middle-earth' && r.headers.get('X-Atlas-Viewer') === '1'
  } catch { return false }
}

// The large desktop terrain texture alone expands to over 250 MB on the GPU.
// Cache a smaller mip level for touch devices. Only the colour texture changes.
function prepareViewer() {
  const source = 'generated/atlas.webp'
  if (!existsSync(source)) {
    console.log('Sharing the illustrated map. Open the desktop atlas once to prepare its 3D terrain.')
    return
  }
  run(process.execPath, 'node_modules/vite/bin/vite.js', 'build', '--logLevel', 'error')
  const dest = '.cache/guide-atlas/tablet.webp'
  if (existsSync(dest) && statSync(dest).mtimeMs >= statSync(source).mtimeMs) return
  mkdirSync('.cache/guide-atlas', { recursive: true })
  const temp = dest + '.' + process.pid
  try {
    const result = spawnSync('cwebp', ['-quiet', '-mt', '-resize', '4032', '4032', '-q', '90', source, '-o', temp])
    if (result.status === 0) renameSync(temp, dest)
    else console.log('Using the atlas overview for the tablet colour layer.')
  } finally { rmSync(temp, { force: true }) }
}
async function start() {
  const address = wifiAddress()
  const url = 'http://' + address + ':' + port + '/'
  mkdirSync(directory, { recursive: true })
  mkdirSync('exports', { recursive: true })
  if (!existsSync('node_modules/vite/package.json')) run('npm', 'ci')
  run(process.execPath, 'tools/narrator/prepare.mjs', '--refresh')
  prepareViewer()
  const temp = directory + '/new-' + process.pid + '.png'
  try {
    run('/usr/bin/swift', 'tools/guide-qr.swift', url, temp)
    renameSync(temp, qr)
  } finally { rmSync(temp, { force: true }) }
  run(process.execPath, 'tools/export-guide.mjs', '--wifi')
  const current = owner()
  if (current && (current.address !== address || !await ready(url) || process.argv.includes('--restart'))) await stop()
  if (!owner()) {
    const log = openSync(state + '.log', 'a')
    const child = spawn(process.execPath, [welcome, address, String(port)], { detached: true, stdio: ['ignore', log, log] })
    closeSync(log)
    child.unref()
    writeFileSync(pidFile, String(child.pid))
    for (let i = 0; i < 50 && child.exitCode === null; i++) {
      await delay(75)
      if (await ready(url)) break
    }
  }
  const active = owner()
  if (active?.address !== address || !await ready(url)) throw Error('Could not start the guide. See ' + state + '.log.')
  writeFileSync(directory + '/share.json', JSON.stringify({ url, pid: active.pid }))
  console.log('Middle-earth is ready at ' + url + '\nScan the code on the welcome page with the iPad Camera on the same Wi-Fi.')
  if (!process.argv.includes('--no-open')) run('/usr/bin/open', url)
}

try {
  if (process.argv.includes('--stop')) {
    await stop()
    console.log('Character guide sharing is off on port ' + port + '.')
  } else await start()
} catch (error) {
  console.error(error.message)
  process.exitCode = 1
}
