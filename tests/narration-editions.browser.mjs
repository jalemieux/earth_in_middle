// Run after npm run build and node tools/export-guide.mjs. No speech model
// or terrain is needed. The static origin is deliberately missing the API.
import assert from 'node:assert/strict'
import { readFile, mkdtemp, rm, symlink } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { build, preview } from 'vite'
import { chromium, webkit } from 'playwright'
import { checkStaffTransition } from './guide/reading.mjs'

const port = Number(process.env.ATLAS_EDITION_PORT || 4987)
const standalone = new URL('../exports/Middle-earth-Character-Guide.html', import.meta.url).href
const staticSite = 'http://127.0.0.1:' + port + '/characters.html'
const temp = await mkdtemp(join(tmpdir(),'atlas-edition-'))

async function check(browser, url, stale = false) {
  const offline = url.startsWith('file:')
  const page = await browser.newPage({offline, reducedMotion:'reduce',viewport:{width:390,height:844}})
  const errors = [], audio = []
  page.on('pageerror', e=>errors.push(e.message))
  page.on('request', req=>{
    if (req.url().includes('/api/narration') || (offline && req.url().startsWith('http'))) errors.push(req.url())
    if (req.url().endsWith('.m4a')) audio.push(req.url())
  })
  page.setDefaultTimeout(9500)
  await page.addInitScript(()=>{
    window.spoken = []
    Object.defineProperty(window,'speechSynthesis',{value:{speak:item=>window.spoken.push(item)}})
    const play = HTMLMediaElement.prototype.play
    HTMLMediaElement.prototype.play = function () {this.muted=true;window.media=this;return play.call(this)}
  })
  const el = selector=>page.locator('#lore-reader '+selector).first()
  const search = el('.lr-bar input')
  const read = el('[data-lr=listen]')
  const play = async () => {
    await read.click()
    await page.waitForFunction(()=>window.media?.currentTime>0 && !window.media.paused && !!document.querySelector('.speaking-now'))
  }
  const stopped = async () => {
    assert.equal(await page.locator('.narrator,.speaking-now').count(),0)
    assert.ok(await page.evaluate(()=>window.media.paused && !window.media.getAttribute('src') &&
      !CSS.highlights?.has('spoken-sentence')))
  }
  const find = async (query,id,recorded)=>{
    await search.fill(query)
    const result = el('.lr-grid [data-lore="'+id+'"]')
    await result.locator('.lr-audio[data-available="'+recorded+'"]').waitFor()
    assert.match(await result.innerText(), recorded ? /Audio available/ : /Text only/)
    assert.match(await el('.lr-tally').innerText(), /\d+ results?\b/)
    await result.click()
    await read.waitFor()
    if (!recorded) await el('[data-lr=listen][aria-disabled=true]').waitFor()
    assert.match(await read.textContent(),recorded ? /Read to me/ : /Text only/)
  }
  try {
    await page.goto(url+'#lore=library')
    await el('.lr-covers').waitFor()
    assert.equal(await page.locator('.lr-covers [data-read-lore=gandalf]').count(),stale ? 0 : 1)
    await find('Gandalf','gandalf',!stale)
    if (stale) await read.evaluate(button=>button.click())
    assert.deepEqual(audio,[])
    if (offline) {
      await play()
      await find('Orcs','orcs',false)
      await stopped()
      const scene = el('.lr-illustrated img.lr-hero')
      assert.ok(await scene.evaluate(async img=>{
        await img.decode()
        const box=img.getBoundingClientRect()
        return box.width>0 && Math.abs(box.width*img.naturalHeight/img.naturalWidth-box.height)<1
      }))
      await el('.lr-rail .lr-card[data-lore=goblin-town]').click()
      assert.equal(await el('h2').textContent(),'Goblin-town')
      await find('Gandalf','gandalf',true)
      await play()
      await el('[data-voice=stop]').click()
      await stopped()
    }
    await find('Rivendell','rivendell',true)
    await play()
    await find('Beornings','beornings',false)
    await stopped()
    assert.match(await el('h2').textContent(),/Beornings/)
    assert.ok((await el('.lr-story').innerText()).length>100)
    await read.evaluate(button=>button.click())
    assert.deepEqual(await page.evaluate(()=>window.spoken),[])
    assert.ok(audio.every(src=>src.endsWith('/rivendell.m4a')))
    if (!stale) {
      await checkStaffTransition(page, url)
      assert.deepEqual(await page.evaluate(()=>window.spoken),[])
    }
    assert.deepEqual(errors,[])
    console.log(browser.browserType().name(),offline?'portable':stale?'stale cue':'static',
      'labels, playback, navigation to text only, zero speech calls')
  } finally { await page.close() }
}

let server
const browsers = []
try {
  const serve = outDir=>preview({configFile:false,build:{outDir},preview:{host:'127.0.0.1',port,strictPort:true}})
  server=await serve('dist')
  for(const engine of [chromium,webkit]) {
    const browser=await engine.launch(engine===chromium?{channel:'chrome',args:['--mute-audio']}: {})
    browsers.push(browser)
    await check(browser,staticSite)
    await check(browser,standalone)
  }
  await server.close()
  server=undefined

  // Deliberately age the final caption in memory. The repository and the
  // production files stay intact, and the visible text is still current.
  const fixture=JSON.parse(await readFile('data/narration.json','utf8'))
  fixture.gandalf.cues.at(-1).text += ' Earlier edition.'
  await build({
    configFile:false,publicDir:false,logLevel:'error',
    plugins:[{name:'stale-cue',enforce:'pre',load(id){
      if (id===resolve('data/narration.json')) return JSON.stringify(fixture)
    }}],
    build:{outDir:temp,rolldownOptions:{input:'characters.html'}},
  })
  for(const file of ['narration','guide','mountains.svg'])await symlink(resolve('public',file),join(temp,file))
  server=await serve(temp)
  for(const browser of browsers) await check(browser,staticSite,true)
} finally {
  await Promise.all(browsers.map(b=>b.close()))
  await server?.close()
  await rm(temp,{recursive:true,force:true})
}
