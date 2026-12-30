// The Wi-Fi edition loads art and narration on demand. The offline file carries both.
import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { build } from 'vite'
import { guidePaths } from './guide-paths.mjs'
import { packedGuideData } from './guide-data.mjs'

const root = fileURLToPath(new URL('..', import.meta.url))
const file = path => resolve(root, path)
const utf8 = path => readFileSync(file(path), 'utf8')
const encode = path => readFileSync(file(path)).toString('base64')
const wifi = process.argv.includes('--wifi')
const indexed = process.argv.includes('--indexed')
if (indexed && wifi) throw Error('--indexed requires the single-file edition')
const { directory, qr } = guidePaths()
const atlasReady = wifi && ['dist/index.html', 'generated/overview.webp', 'generated/atlas.webp',
  'generated/environment.bin.gz', 'generated/overview/0-0.bin.gz', 'generated/regional/7-7.bin.gz',
  'generated/detail/31-31.bin.gz'].every(path => existsSync(file(path)))
const bundle = await build({
  plugins: [packedGuideData()],
  define: { 'import.meta.env.GUIDE_INDEXED': JSON.stringify(indexed), 'import.meta.env.GUIDE_HAS_3D': JSON.stringify(atlasReady ? 'yes' : 'no') },
  root, configFile: false, mode: wifi ? 'wifi' : 'portable', publicDir: false, logLevel: 'error',
  build: {
    write: false, target: 'es2022', cssCodeSplit: false,
    lib: { entry: file('src/guide/portable.ts'), formats: ['iife'], name: 'MiddleEarthGuide' },
  },
})
const files = [bundle].flat().flatMap(result => result.output)
const js = files.find(part => part.type === 'chunk')
const css = files.find(part => part.fileName.endsWith('.css'))
if (!js || !css || js.imports.length || js.dynamicImports.length || files.length !== 2)
  throw Error('Expected one script and one stylesheet, with all dependencies embedded')

const pictures = { '/mountains.svg': encode('public/mountains.svg') }
if (wifi) pictures['/join.png'] = encode(qr)
else for (const id of Object.keys(JSON.parse(utf8('data/narration.json')))) {
  if (id === 'welcome') continue // The file has its own welcome without 3D instructions.
  const path = '/narration/' + id + '.m4a'
  pictures[path] = encode('public' + path)
}
for (const name of wifi ? [] : readdirSync(file('public/guide'), { recursive: true }).sort()) {
  if (!name.endsWith('.webp')) continue
  pictures['/guide/' + name.replaceAll('\\', '/')] = encode('public/guide/' + name)
}
const licenses = ['lucide', 'fflate', '@fontsource-variable/inter', '@fontsource/cinzel', '@fontsource/eb-garamond']
  .map(pkg => pkg + '\n' + utf8('node_modules/' + pkg + '/LICENSE')).join('\n\n')
// Base64 cannot contain an HTML end tag. Encode paths separately for safe IDs.
const assets = indexed
  ? Object.entries(pictures).map(([path, data]) =>
      `<script type="application/octet-stream" id="asset:${encodeURIComponent(path)}">${data}</script>\n`).join('')
  : '<script type="application/json" id="guide-art">' + JSON.stringify(pictures) + '</script>\n'
const script = assets + '<script>' + js.code.replace(/<\/script/gi, '<\\/script') + '</script>\n'
  + (wifi ? '' : '<!--\n' + licenses.replaceAll('--', '—') + '\n-->')
// The Wi-Fi server already exposes content-addressed styles under /assets/.
// Cache the fonts, layout and license notices across changes to the stories.
let style = '<style>' + css.source + '</style>'
if (wifi) {
  const sheet = css.source + '\n/*!\n' + licenses.replaceAll('*/', '* /') + '\n*/\n'
  const id = createHash('sha256').update(sheet).digest('hex').slice(0, 16)
  const path = 'assets/guide-' + id + '.css'
  mkdirSync(file('dist/assets'), { recursive: true })
  writeFileSync(file('dist/' + path), sheet)
  style = '<link rel="stylesheet" href="/' + path + '">'
}
const document = utf8('characters.html')
  .replace('href="/mountains.svg"', 'href="data:image/svg+xml;base64,' + pictures['/mountains.svg'] + '"')
  .replace('</head>', () => style + '\n  </head>')
  .replace('<script type="module" src="/src/guide/main.ts"></script>', () => script)
if (!document.includes(indexed ? 'id="asset:' : 'id="guide-art"') || !css.source.includes('data:font'))
  throw Error('The portable guide is missing pictures or fonts')

mkdirSync(file(wifi ? directory : 'exports'), { recursive: true })
const name = indexed ? 'Middle-earth-Character-Guide-indexed.html' : 'Middle-earth-Character-Guide.html'
const target = file(wifi ? directory + '/index.html' : 'exports/' + name)
const temp = target + '.' + process.pid + '.tmp'
writeFileSync(temp, document)
renameSync(temp, target)
console.log(target, '·', (Buffer.byteLength(document) / 1e6).toFixed(1), 'MB')
