import { readFile } from 'node:fs/promises'
import { networkInterfaces } from 'node:os'
import { resolve } from 'node:path'

export function guidePaths(port = Number(process.env.GUIDE_WIFI_PORT || 4732)) {
  if (!Number.isInteger(port) || port < 1024 || port > 65535) throw Error('Invalid guide port.')
  const suffix = port === 4732 ? '' : '-' + port
  const directory = '.cache/guide-wifi' + suffix
  return {
    directory, port,
    state: '.cache/guide-lan' + suffix,
    qr: suffix ? directory + '/qr.png' : 'exports/Middle-earth-iPad-QR.png',
  }
}

// Only the loopback atlas reads this. Never put the Wi-Fi address in dist/ or the portable file.
export async function sharedGuide(root) {
  const { directory, state, qr, port } = guidePaths(4732)
  try {
    const { url, pid } = JSON.parse(await readFile(resolve(root, directory, 'share.json'), 'utf8'))
    if (!Number.isSafeInteger(pid) || pid < 2 || String(pid) !== await readFile(resolve(root, state + '.pid'), 'utf8')) return null
    const here = Object.values(networkInterfaces()).flat().some(i =>
      !i.internal && i.family === 'IPv4' && url === 'http://' + i.address + ':' + port + '/')
    if (!here) return null
    process.kill(pid, 0) // Test that the recorded process is still running, without sending it a signal.
    return { url, png: await readFile(resolve(root, qr), 'base64') }
  } catch { return null }
}
