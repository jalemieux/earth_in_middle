// Optional, explicit setup only. Launching or using the atlas never downloads a model.
import { checksum, dependencies, models } from './voice.mjs'
import { existsSync } from 'node:fs'
import { mkdir, rename, rm } from 'node:fs/promises'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { resolve } from 'node:path'

const root = fileURLToPath(new URL('../..', import.meta.url))
process.chdir(root)
const dir = resolve('.cache/kokoro')
const python = resolve(dir, process.platform === 'win32' ? 'venv/Scripts/python.exe' : 'venv/bin/python')
const run = (cmd, ...args) => execFileSync(cmd, args, { stdio: 'inherit' })
const release = 'https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/'
await mkdir(dir, { recursive: true })
if (!existsSync(python)) run('uv', 'venv', '--python', '3.12', resolve(dir, 'venv'))
run('uv', 'pip', 'install', '--python', python, ...dependencies)
for (const [name, digest] of Object.entries(models)) {
  const path = resolve(dir, name)
  if (existsSync(path) && await checksum(path) === digest) continue
  const staging = path + '.' + process.pid + '.part'
  try {
    run('curl', '--fail', '--show-error', '--location', '--retry', '2', '--max-time', '600', '--output', staging, release + name)
    if (await checksum(staging) !== digest) throw Error('Unexpected contents in ' + name)
    await rename(staging, path)
  } finally {
    await rm(staging, { force: true })
  }
}
run(python, 'tools/narrator/wizard.py', '--check')
console.log('Kokoro is installed for authoring. Run npm run narrator:prepare to save the readings.')
