// The portable guide includes its reading material, maps and search data
// even on a plane. Compress the data only. The code stays normal JS and
// works with the same content security policy on a local Wi-Fi network.
import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { deflateRawSync } from 'node:zlib'

const root = fileURLToPath(new URL('../data/', import.meta.url))
const prefix = '\0atlas-data:'
export function packedGuideData() {
  return {
    name: 'packed-guide-data',
    enforce: 'pre',
    apply: 'build',
    resolveId(source, importer) {
      if (!importer || !source.endsWith('.json') || !source.startsWith('.')) return
      const path = resolve(dirname(importer), source)
      if (path.startsWith(root)) return prefix + path.slice(0, -5)
    },
    load(id) {
      if (!id.startsWith(prefix)) return
      const path = id.slice(prefix.length) + '.json'
      this.addWatchFile(path)
      const json = JSON.stringify(JSON.parse(readFileSync(path, 'utf8')))
      const data = deflateRawSync(json, { level: 9 }).toString('base64')
      return `import { inflateSync } from 'fflate'
        const raw = atob('${data}')
        const bytes = new Uint8Array(raw.length)
        for (let i = 0; i < bytes.length; i++) bytes[i] = raw.charCodeAt(i)
        export default JSON.parse(new TextDecoder().decode(inflateSync(bytes)))`
    },
  }
}
