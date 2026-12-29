// Optional, explicit setup only. Launching or using the atlas never downloads a model.
import { createHash } from 'node:crypto'
import { createReadStream, existsSync } from 'node:fs'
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
const files = {
  'kokoro-v1.0.onnx': '7d5df8ecf7d4b1878015a32686053fd0eebe2bc377234608764cc0ef3636a6c5',
  'voices-v1.0.bin': 'bca610b8308e8d99f32e6fe4197e7ec01679264efed0cac9140fe9c29f1fbf7d',
}
async function checksum(path) {
  if (!existsSync(path)) return
  const hash = createHash('sha256')
  for await (const chunk of createReadStream(path)) hash.update(chunk)
  return hash.digest('hex')
}
await mkdir(dir, { recursive: true })
if (!existsSync(python)) run('uv', 'venv', '--python', '3.12', resolve(dir, 'venv'))
run('uv', 'pip', 'install', '--python', python, 'kokoro-onnx==0.7.0', 'lameenc==1.9.0')
for (const [name, digest] of Object.entries(files)) {
  const path = resolve(dir, name)
  if (await checksum(path) === digest) continue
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
console.log('The Archivist is ready. Open any story and choose Read to me.')
