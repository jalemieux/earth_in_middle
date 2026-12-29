// Run npm run narrator:install and npm run build first. Use real decode and
// audio clocks, but put zero gain immediately before every hardware output.
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { once } from 'node:events'
import { chromium, webkit } from 'playwright'
import { tsImport } from 'tsx/esm/api'
const { script, lineRevision } = await tsImport('../tools/narrator/pages.ts', import.meta.url)
const { gandalf } = JSON.parse(readFileSync('data/narration.json', 'utf8'))
const port = Number(process.env.ATLAS_KOKORO_TEST_PORT || 4994)
const host = process.argv[2] || 'http://127.0.0.1:' + port + '/'
const lan = !new URL(host).hostname.startsWith('127.')
const atlas = host + (lan ? 'atlas/' : '')
const guide = host + 'characters.html'
const api = host + 'api/narration'
const server = !process.argv[2] && spawn(process.execPath, ['tools/serve.mjs'], {
  env: { ...process.env, ATLAS_PORT: String(port) }, stdio: ['ignore', 'pipe', 'inherit'],
})
const headers = { 'X-Atlas-Reader':'1' }
const url = (id, n) => api + '/' + id + '/' + n + '-' + lineRevision(script(id)[n].text) + '.mp3'

async function checkAPI() {
  assert.ok((await (await fetch(api)).json()).kokoro, 'Install the local voice to run this test')
  assert.equal((await fetch(api + '/invent-a-page/0-9.mp3', { headers })).status, 404)
  assert.equal((await fetch(api + '/gandalf/432-78.mp3', { headers })).status, 404)
  assert.equal((await fetch(api + '/gandalf/0-wrong.mp3', { headers })).status, 409)
  // Give each invalid page the valid sentence revision it would otherwise
  // inherit. A stale revision would only exercise the 409 response.
  for (const [page, aliases] of [
    ['stop-bilbo.0', ['stop-bilbo.', 'stop-bilbo.0.extra', 'stop-bilbo.-0']],
    ['stop-bilbo.1', ['stop-bilbo.1e0', 'stop-bilbo.01']],
    ['family-bilbo', ['family-bilbo.', 'family-bilbo.frodo.']],
  ]) {
    for (const alias of aliases) {
      const bad = url(page, 0).replace('/' + page + '/', '/' + alias + '/')
      assert.equal((await fetch(bad, { headers })).status, 404, alias)
    }
  }
  assert.equal((await fetch(url('gandalf',0))).status,404)
  assert.equal((await fetch(api, { method:'POST', body:'arbitrary text' })).status,405)
  const first = await fetch(url('gandalf',0), { headers })
  assert.equal(first.headers.get('content-type'), 'audio/mpeg')
  const bytes = Buffer.from(await first.arrayBuffer())
  assert.ok(bytes.length > 4096)
  const second = await fetch(url('gandalf',0), { headers })
  assert.deepEqual(Buffer.from(await second.arrayBuffer()),bytes)
}

async function check(browser, engine) {
  const page = await browser.newPage({ viewport:{ width:engine==='webkit'?375:1230,height:834 }, reducedMotion:'reduce' })
  const errors = []
  const traffic = []
  page.on('pageerror', e=>errors.push(e.message))
  page.on('response', r=>{ if (r.status()>=400) errors.push(r.url() + ' ' + r.status()) })
  page.on('request', r=>{
    if (r.url().startsWith(api+'/')) traffic.push(r.url())
    if (/^https?:/.test(r.url()) && !r.url().startsWith(host)) errors.push('External request '+r.url())
  })
  page.setDefaultTimeout(13000)
  await page.addInitScript(()=>{
    const play = HTMLMediaElement.prototype.play
    HTMLMediaElement.prototype.play = function () {this.muted=true;window.media=this;return play.call(this)}
    Object.defineProperty(window,'speechSynthesis',{value:{speak:()=>window.fallback=true,getVoices:()=>[],cancel:()=>{}}})
    const connect = AudioNode.prototype.connect
    AudioNode.prototype.connect = function(target,...args) {
      if (target !== this.context.destination) return connect.call(this,target,...args)
      const quiet = this.context.createGain()
      quiet.gain.value = 0
      connect.call(quiet,target)
      return connect.call(this,quiet)
    }
    window.played = []
    const start = AudioBufferSourceNode.prototype.start
    AudioBufferSourceNode.prototype.start = function (...args) {
      if (this.buffer && this.buffer.numberOfChannels===1) {
        const pcm=this.buffer.getChannelData(0)
        let max=0
        for (const x of pcm) max=Math.max(max,Math.abs(x))
        window.played.push({max, seconds:this.buffer.duration})
        window.voice = this
      }
      return start.apply(this,args)
    }
  })
  const el = s=>page.locator(s).first()
  const button = id=>el('.narrator [data-voice='+id+']')
  const tag=el('.voice-source')
  const slider=el('.narrator input')
  const go=async (address,selector,id) => {
    const before=traffic.length
    await page.goto(address)
    await el(selector).waitFor()
    await page.waitForTimeout(200)
    assert.equal(traffic.length,before, 'no synthesized audio before a click')
    const t=Date.now()
    await el(selector).click()
    await page.waitForFunction(() => window.played.length || window.fallback ||
      document.querySelector('.voice-source')?.textContent==='Recorded')
    assert.equal(await tag.textContent(),'Kokoro',address)
    assert.equal(await el('.narrator-heading strong').textContent(),'The Archivist',address)
    assert.ok(traffic.slice(before).includes(url(id,0)),id)
    const read=await page.evaluate(()=>window.played.at(-1))
    assert.ok(read.max>.01&&read.seconds>.25)
    console.log(engine,id,Date.now()-t+' ms to play',read.seconds.toFixed(2)+'s')
  }
  const closed=async()=>{
    await el('.narrator').waitFor({state:'detached'})
    await page.waitForFunction(()=>window.voice.context.state==='closed')
    assert.equal(await page.locator('.speaking-now').count(),0)
    assert.ok(!await page.evaluate(()=>window.fallback))
  }
  try{
    await go(atlas+'#place=bree','#panel [data-read-lore=bree]','bree')
    await page.waitForFunction(()=>window.played.length>1)
    assert.equal(await slider.inputValue(),'2')
    await button('pause').click()
    await page.waitForFunction(()=>window.voice.context.state==='suspended')
    await button('next').click()
    assert.equal(await slider.inputValue(),'3')
    await el('.narrator select').selectOption('1.25')
    await button('pause').click()
    await page.waitForFunction(()=>window.played.length>=3)
    const fast = await page.evaluate(()=>window.voice.buffer.duration)
    await el('.narrator select').selectOption('1')
    const restored = await page.evaluate(()=>window.voice.buffer.duration)
    assert.ok(Math.abs(fast * 1.25 - restored) < .001, 'speed changes the clip length')
    assert.equal(await page.evaluate(()=>window.voice.playbackRate.value),1,'normal pitch at every speed')
    assert.equal(await slider.inputValue(),'3','speed change keeps the current sentence')
    const count = await page.evaluate(()=>window.played.length)
    await slider.fill('6')
    await page.waitForFunction(n=>window.played.length>n,count)
    assert.equal(await slider.inputValue(),'6')
    await button('prev').click()
    assert.equal(await slider.inputValue(),'5')
    await el('[data-lr=close]').click()
    await closed()
    await go(guide,'.welcome .listen','welcome')
    await button('stop').click()
    await closed()
    // Force a fresh document for each test of initial navigation.
    for(const [address, selector, id] of [
      [guide+'#character=gandalf','.listen','guide-gandalf'],
      [guide+'#compare=gandalf,smaug&scene=duel','.listen','compare-gandalf.smaug.duel'],
      [guide+'#lore=family-bilbo&kin=frodo','[data-lr=listen]','family-bilbo.frodo'],
      [guide+'#lore=chapter-A5','[data-lr=listen]','chapter-A5'],
      [guide+'#lore=library','[data-read-lore=rivendell]','rivendell'],
      [guide+'#lore=gandalf','[data-lr=listen]','gandalf'],
      ...lan ? [[host+'#atlas&place=bag-end','.listen','visit-bag-end'],
        [host+'#atlas&route=bilbo&step=1','.listen','stop-bilbo.1']] : [],
    ]) {
      await page.goto('about:blank')
      await go(address,selector,id)
      if (id==='chapter-A5') {
        await slider.fill(await slider.getAttribute('max'))
        await page.waitForFunction(()=>!document.querySelector('.narrator'),null,{timeout:24500})
      } else await button('stop').click()
      await closed()
    }
    // If the model stops after the title, the saved reading must continue
    // from the same sentence without overlapping or replaying the title.
    await page.goto('about:blank')
    await page.route(url('gandalf',1),r=>r.fulfill({status:204}))
    await go(guide+'#lore=gandalf','[data-lr=listen]','gandalf')
    await page.waitForFunction(at=>window.media?.currentTime>at && !window.media.seeking,gandalf.cues[1].at+.15)
    assert.equal(await tag.textContent(),'Recorded')
    assert.equal(await el('.narrator-heading strong').textContent(),'The Archivist')
    assert.equal(await slider.inputValue(),'2')
    assert.equal(await page.evaluate(()=>window.played.length),1)
    await button('stop').click()
    await closed()
    assert.ok(await page.evaluate(()=>window.media.paused && !window.media.hasAttribute('src')))
    console.log(engine,'continued with the saved reading after a model interruption')
    assert.deepEqual(errors,[])
  } finally {await page.close()}
}
try {
  if (server) await Promise.race([once(server.stdout,'data'),once(server,'exit').then(()=>{throw Error('Port in use')})])
  await checkAPI()
  for (const engine of [chromium,webkit]) {
    const browser=await engine.launch(engine===chromium?{channel:'chrome',args:['--mute-audio']}: {})
    try {await check(browser,engine.name())} finally {await browser.close()}
  }
} finally {if(server)server.kill()}
