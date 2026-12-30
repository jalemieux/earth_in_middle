import { createHash } from 'node:crypto'
import { createReadStream, readFileSync } from 'node:fs'

export const dependencies = ['kokoro-onnx==0.7.0', 'lameenc==1.9.0']
export const models = {
  'kokoro-v1.0.onnx': '7d5df8ecf7d4b1878015a32686053fd0eebe2bc377234608764cc0ef3636a6c5',
  'voices-v1.0.bin': 'bca610b8308e8d99f32e6fe4197e7ec01679264efed0cac9140fe9c29f1fbf7d',
}

export async function checksum(path) {
  const hash = createHash('sha256')
  for await (const chunk of createReadStream(path)) hash.update(chunk)
  return hash.digest('hex')
}

export const digest = text => createHash('sha256').update(text).digest('hex')
const recipe = readFileSync(new URL('./wizard.py', import.meta.url))
const names = JSON.parse(readFileSync(new URL('./pronunciation.json', import.meta.url), 'utf8'))
export const voice = digest(JSON.stringify([digest(recipe), models, dependencies]))

// Only a sentence that uses an edited pronunciation needs recording again.
// Model digests are verified before starting any synthesis.
export function voiceKey(text, version = voice, dictionary = names) {
  const normalized = text.replaceAll('’', "'")
  const relevant = Object.entries(dictionary).filter(([name]) => normalized.includes(name.replaceAll('’', "'")))
  return digest(JSON.stringify([version, text, relevant]))
}
