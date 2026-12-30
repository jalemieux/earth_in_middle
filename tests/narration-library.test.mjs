import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createServer } from 'node:http'
import { once } from 'node:events'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { mkdtemp, readFile, rm, stat, writeFile } from 'node:fs/promises'
import { planLibrary, publishLibrary, inspectClip } from '../tools/narrator/library.mjs'
import { voiceKey } from '../tools/narrator/voice.mjs'
import { reader } from '../tools/narrator/server.mjs'

// Minimal MPEG frames for testing indexing and publication without a model
// or encoder. Browser tests separately decode the real saved recordings.
function sample(n) {
  const frame = Buffer.alloc(313)
  frame.set([0xff, 0xf3, 0xa0, 0xc4])
  return Buffer.concat(Array(n).fill(frame))
}

test('the recording key tracks the words, model recipe and relevant pronunciations', () => {
  const key = voiceKey('Bree.', 'voice1', { Bree:'bri' })
  assert.notEqual(key, voiceKey('Bree!', 'voice1', { Bree:'bri' }))
  assert.notEqual(key, voiceKey('Bree.', 'voice2', { Bree:'bri' }))
  assert.notEqual(key, voiceKey('Bree.', 'voice1', { Bree:'bre' }))
  assert.equal(key, voiceKey('Bree.', 'voice1', { Bree:'bri', Frodo:'fro' }))
  assert.equal(inspectClip(sample(20).subarray(0,-1)), undefined)
})

test('one edit updates its clip and following cues, while unchanged pages and in-flight readers keep their audio', async t => {
  const dir = await mkdtemp(join(tmpdir(), 'archivist-'))
  t.after(() => rm(dir, {recursive:true,force:true}))
  const server = createServer((req,res) => serve(req,res,req.url))
  const serve = reader(dir)
  server.listen(0, '127.0.0.1')
  await once(server,'listening')
  t.after(() => server.close())
  const base = 'http://127.0.0.1:' + server.address().port + '/api/narration'
  const get = (path = '') => fetch(base+path, {headers:{'X-Atlas-Reader':'1'}})
  const pages = async () => (await get('/pages/beornings,compare-a.b.duel.json')).json()
  const sentences = (...lines) => lines.map(text=>({text,speech:text}))
  const plan = wording => planLibrary([
    ['beornings', sentences('The Beornings',wording,'Their neighbours.')],
    ['compare-a.b.duel', sentences('Our guess', 'Their neighbours.')],
  ])
  const calls = []
  const record = async (folder,jobs) => {
    for (const [key,text] of jobs) {
      calls.push(text)
      await writeFile(join(folder,key+'.mp3'),sample(20 + text.length))
    }
  }
  const before = plan('Old sentence.')
  const after = plan('Updated sentence with new details.')
  const index = join(dir,'index.json')
  const clip = key => join(dir,'clips',key+'.mp3')
  assert.equal((await (await get()).json()).library,false)
  assert.deepEqual(await publishLibrary(dir,before,record), {readings:2,clips:4,recorded:4})
  const first = await pages()
  const unchanged = first.beornings.cues[2].key
  const old = first.beornings.cues[1].key
  const stamp = await stat(clip(unchanged))
  const saved = await readFile(index)
  const publishedAt = await stat(index)
  const disabled = async () => { throw Error('Author offline') }
  for (let n=0; n<2; n++) {
    assert.deepEqual(await pages(),first)
    const response = await get('/clips/'+old+'.mp3')
    assert.equal(response.status,200)
    assert.deepEqual(Buffer.from(await response.arrayBuffer()),await readFile(clip(old)))
  }
  assert.equal((await publishLibrary(dir,before,disabled)).recorded,0)
  assert.equal((await stat(index)).ino,publishedAt.ino)
  await assert.rejects(publishLibrary(dir,after,disabled),/Author offline/)
  assert.deepEqual(await readFile(index),saved)
  assert.deepEqual(await pages(),first)
  calls.length=0
  assert.equal((await publishLibrary(dir,after,record)).recorded,1)
  assert.deepEqual(calls,['Updated sentence with new details.'])
  const second = await pages()
  assert.deepEqual(second['compare-a.b.duel'],first['compare-a.b.duel'])
  assert.deepEqual(second.beornings.cues[0],first.beornings.cues[0])
  assert.notEqual(second.beornings.cues[1].key,old)
  assert.equal(second.beornings.cues[1].text,calls[0])
  assert.ok(second.beornings.cues[2].at > first.beornings.cues[2].at)
  assert.equal(second.beornings.cues[2].key,unchanged)
  assert.equal((await stat(clip(unchanged))).mtimeMs,stamp.mtimeMs)
  assert.equal((await get('/clips/'+old+'.mp3')).status,200)
  assert.equal((await get('/clips/'+('f'.repeat(64))+'.mp3')).status,404)
  assert.equal((await get('/pages/stop-bilbo..json')).status,404)

  // No retries, regeneration or playback of damaged assets on a read.
  const broken = await readFile(clip(unchanged))
  broken[10] ^= 1
  await writeFile(clip(unchanged), broken)
  assert.equal((await get('/clips/'+unchanged+'.mp3')).status,409)
  await rm(clip(unchanged))
  assert.equal((await get('/pages/beornings.json')).status,404)
  assert.equal((await get('/clips/'+unchanged+'.mp3')).status,404)
  assert.equal(calls.length,1)
})
