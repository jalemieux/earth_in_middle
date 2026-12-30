// Run npm run narrator:prepare and npm run build first. Use real decode and
// audio clocks, but put zero gain immediately before every hardware output.
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { chromium, webkit } from 'playwright'
import { tsImport } from 'tsx/esm/api'
import { checkStaffTransition } from './guide/reading.mjs'
const { script } = await tsImport('../tools/narrator/pages.ts', import.meta.url)
const port = Number(process.env.ATLAS_KOKORO_TEST_PORT || 4994)
const host = process.argv[2] || 'http://127.0.0.1:' + port + '/'
const lan = !new URL(host).hostname.startsWith('127.')
const atlas = host + (lan ? 'atlas/' : '')
const guide = host + 'characters.html'
const api = host + 'api/narration'
const server = !process.argv[2] && spawn(process.execPath, ['tools/serve.mjs'], {
  env: { ...process.env, ATLAS_VOICE:'off', ATLAS_PORT: String(port) }, stdio: ['ignore', 'pipe', 'inherit'],
})
const headers = { 'X-Atlas-Reader':'1' }
const pageUrl = id => api + '/pages/' + id + '.json'
const clip = key => api + '/clips/' + key + '.mp3'
async function sheet(id) {
  const response = await fetch(pageUrl(id), { headers })
  assert.equal(response.status, 200, id)
  const page = (await response.json())[id]
  assert.deepEqual(page.cues.map(c=>c.text), script(id).map(p=>p.text))
  assert.equal(page.cues[0].at, 0)
  assert.ok(page.cues.every((c,i)=>c.at < page.duration && (!i || page.cues[i-1].at < c.at)))
  return page
}

async function checkAPI() {
  assert.ok((await (await fetch(api)).json()).library, 'Prepare the saved library first')
  for (const id of ['invent-a-page','stop-bilbo.', 'stop-bilbo.0.extra', 'stop-bilbo.-0',
    'stop-bilbo.1e0','stop-bilbo.01','family-bilbo.','family-bilbo.frodo.']) {
    assert.equal((await fetch(pageUrl(id), { headers })).status, 404, id)
  }
  assert.equal((await fetch(pageUrl('guide-frodo'))).status,404)
  assert.equal((await fetch(api, {method:'POST',body:'arbitrary text'})).status,405)
  assert.equal((await fetch(host+'recordings/archivist/index.json')).status,404)
  const saved = await sheet('guide-frodo')
  const url = clip(saved.cues[0].key)
  const first = await fetch(url, {headers})
  assert.equal(first.headers.get('content-type'), 'audio/mpeg')
  const bytes = Buffer.from(await first.arrayBuffer())
  assert.ok(bytes.length > 4096)
  assert.deepEqual(Buffer.from(await (await fetch(url,{headers})).arrayBuffer()),bytes)
}

async function check(browser, engine) {
  const page = await browser.newPage({ viewport:{ width:engine==='webkit'?375:1230,height:834 }, reducedMotion:'reduce' })
  const errors = []
  const traffic = []
  page.on('pageerror', e=>errors.push(e.message))
  page.on('response', r=>{ if (r.status()>=400) errors.push(r.url() + ' ' + r.status()) })
  page.on('request', r=>{
    if (r.url().startsWith(api+'/clips/')) traffic.push(r.url())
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
    const saved=await sheet(id)
    const before=traffic.length
    await page.goto('about:blank')
    await page.goto(address)
    await el(selector).waitFor()
    await page.waitForTimeout(200)
    assert.equal(traffic.length,before, 'no audio downloads before a click')
    const t=Date.now()
    await el(selector).click()
    await page.waitForFunction(() => window.played.length || window.fallback)
    assert.equal(await tag.textContent(),'Recorded',address)
    assert.equal(await el('.narrator-heading strong').textContent(),'The Archivist',address)
    assert.ok(traffic.slice(before).includes(clip(saved.cues[0].key)),id)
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
    // A fresh client can play a non-featured page twice with no model.
    const profile=guide+'#character=frodo'
    await go(profile,'.listen','guide-frodo')
    await button('stop').click()
    await closed()
    await go(profile,'.listen','guide-frodo')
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
    await button('stop').click()
    await closed()
    for(const [address, selector, id] of [
      [guide+'#lore=family-bilbo&kin=frodo','[data-lr=listen]','family-bilbo.frodo'],
      [guide+'#lore=chapter-A5','[data-lr=listen]','chapter-A5'],
      [atlas+'#place=bree','#panel [data-read-lore=bree]','bree'],
      [guide+'#compare=gandalf,smaug&scene=duel','.listen','compare-gandalf.smaug.duel'],
      ...lan ? [[host+'#atlas&place=bag-end','.listen','visit-bag-end'],
        [host+'#atlas&route=bilbo&step=1','.listen','stop-bilbo.1']] : [],
    ]) {
      await go(address,selector,id)
      if (id==='chapter-A5') {
        await slider.fill(await slider.getAttribute('max'))
        await page.waitForFunction(()=>!document.querySelector('.narrator'),null,{timeout:24500})
      } else if (id==='family-bilbo.frodo') {
        await slider.fill('2')
        assert.match(await el('.lr-descent.speaking-now').innerText(),/first cousins/i)
        await slider.fill('3')
        assert.match(await el('.lr-descent.speaking-now').innerText(),/second cousins/i)
        await button('stop').click()
      } else await button('stop').click()
      await closed()
    }
    // A clip lost after opening the page must never trigger device speech,
    // including after seeking and resuming.
    const saved=await sheet('guide-frodo')
    await page.route(clip(saved.cues[9].key),r=>r.fulfill({status:204}))
    await go(profile,'.listen','guide-frodo')
    await button('pause').click()
    await slider.fill('10')
    // A transient "closed" state is insufficient if a late resume reopens it.
    await page.evaluate(()=>{
      const ctx=window.voice.context
      const resume=ctx.resume.bind(ctx)
      const settled=()=>{window.resumeSettled=true}
      ctx.resume=()=>resume().finally(settled)
    })
    await button('pause').click()
    await page.waitForFunction(()=>window.resumeSettled)
    await closed()
    assert.match(await el('.listen').textContent(),/Text only/)
    console.log(engine,'missing clip stopped playback and cleared the highlight')
    await checkStaffTransition(page, guide)
    assert.ok(!await page.evaluate(()=>window.fallback))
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
