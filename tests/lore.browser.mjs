// Build first. Keep personal bookmarks, location and audio output untouched.
import { spawn } from 'node:child_process'
import { freemem } from 'node:os'
import { once } from 'node:events'
import assert from 'node:assert/strict'
import { chromium, webkit } from 'playwright'

const port=Number(process.env.ATLAS_LORE_TEST_PORT??4985)
const origin='http://127.0.0.1:'+port+'/'
const guide=new URL('../exports/Middle-earth-Character-Guide.html',import.meta.url).href
const server=spawn(process.execPath,['tools/serve.mjs'],{env:{...process.env,ATLAS_PORT:String(port),ATLAS_VOICE:'off',ATLAS_NARRATION_DIR:'.cache/guide-no-library'},stdio:['ignore','pipe','inherit']})
const errors=[]
const software=process.argv.includes('--diagnose-swiftshader')

async function checkResume(page,enter,verify){
  const browser=page.context().browser()
  const session=await browser.newBrowserCDPSession()
  const {gpu}=await session.send('SystemInfo.getInfo')
  await session.detach()
  const renderer=gpu.auxAttributes?.glRenderer??'unknown'
  console.log('Bag End Resume',renderer,Math.round(freemem()/2**20),'MiB host RAM free')
  if(software)assert.match(renderer,/SwiftShader/i,'Software diagnostic requires SwiftShader')

  // The page can stop responding or navigate away. Keep the last observed stage in Node.
  await page.addInitScript(()=>{
    for(const type of ['pointerdown','click'])addEventListener(type,event=>{
      if(event.isTrusted&&event.target instanceof Element&&event.target.closest('#resume-reading'))console.log('resume-input',type)
    },true)
  })
  let stage='entering Bag End',start=performance.now(),crashed=false
  const mark=value=>{
    stage=value
    console.log('Bag End Resume',Math.round(performance.now()-start),'ms',stage)
  }
  const input=message=>{
    if(message.text()==='resume-input pointerdown')mark('pointerdown observed, awaiting click')
    if(message.text()==='resume-input click')mark('click observed, awaiting guide navigation')
  }
  const navigation=frame=>{
    if(frame===page.mainFrame()&&frame.url().startsWith(origin+'characters.html'))mark('guide reached, checking restoration')
  }
  const crash=()=>{crashed=true}
  page.on('console',input)
  page.on('crash',crash)
  try{
    await enter()
    const resume=page.getByRole('button',{name:'Resume reading Bag End'})
    start=performance.now()
    mark('waiting for pointerdown')
    page.on('framenavigated',navigation)
    await resume.click({timeout:60000})
    await verify()
    mark('article, passage and Quick facts restored')
  }catch(error){
    const failure=crashed||/target crashed|page crashed/i.test(String(error))?'page crashed':
      !browser.isConnected()?'browser disconnected':error instanceof Error?error.name:'failure'
    console.error('Bag End Resume',failure,Math.round(performance.now()-start),'ms',stage)
    throw error
  }finally{
    page.off('console',input)
    page.off('framenavigated',navigation)
    page.off('crash',crash)
  }
}

async function check(browser,offline){
  const page=await browser.newPage({
    offline,reducedMotion:'reduce',viewport:offline?{width:375,height:812}:{width:1280,height:840}
  })
  page.setDefaultTimeout(8500)
  page.on('pageerror',e=>errors.push(e.stack??e.message))
  page.on('response',r=>{if(r.status()>=400)errors.push(r.url()+' '+r.status())})
  page.on('request',r=>{
    const u=new URL(r.url())
    if(/^https?:$/.test(u.protocol)&&(offline||u.origin!==new URL(origin).origin))errors.push('unexpected request '+r.url())
  })
  // Inspect what the local reader would say, without speaking to the user.
  await page.addInitScript(()=>{
    // Exercise the copy action without replacing a system clipboard.
    let copied=''
    Object.defineProperty(navigator,'clipboard',{value:{
      writeText:async s=>{copied=s},readText:async()=>copied
    }})
    window.said=[]
    Object.defineProperty(window,'speechSynthesis',{value:{
      getVoices:()=>[],speak:u=>window.said.push(u.text),cancel:()=>{window.said=[]}
    }})
    if(!window.SpeechSynthesisUtterance)window.SpeechSynthesisUtterance=class{constructor(text){this.text=text}}
  })
  const base=offline?guide:origin
  const root=page.locator('#lore-reader')
  const pick=s=>root.locator(s).first()
  const click=s=>pick(s).click()
  const read=id=>click('[data-lore="'+id+'"]')
  const back=()=>click('[data-lr="back"]')
  const close=async()=>{
    await click('[data-lr="close"]')
    await root.waitFor({state:'hidden'})
  }
  const title=async expected=>{
    await pick('h2').waitFor()
    assert.equal((await pick('h2').textContent()).trim(),expected)
    assert.ok(await pick('.lr-scroll').evaluate(el=>el.scrollWidth<=el.clientWidth+2),expected)
  }
  const type=q=>pick('.lr-bar input').fill(q)
  try{
    if(!offline){
      await page.goto(origin+'characters.html')
      await page.locator('#header summary').last().click()
      await page.locator('#header [data-lore=library]:not([data-lore-shelf])').click()
      await read('bag-end')
      await title('Bag End')
      await pick('.lr-record').evaluate(el=>el.open=false)
      await page.evaluate(()=>document.fonts.ready)
      await pick('.lr-scroll').evaluate(el=>el.scrollTop=100)
      await click('a[href*="mode=inside"]')
      await page.waitForURL(origin+'#place=bag-end&mode=inside')
      await page.goBack()
      await title('Bag End')
      await page.reload()
      await title('Bag End')
      await page.evaluate(()=>document.fonts.ready)
      assert.ok(await pick('.lr-scroll').evaluate(el=>Math.abs(el.scrollTop-100)<12))
      assert.equal(await pick('.lr-record').evaluate(el=>el.open),false)
      await checkResume(page,()=>click('a[href*="mode=inside"]'),async()=>{
        await title('Bag End')
        assert.ok(await pick('.lr-scroll').evaluate(el=>Math.abs(el.scrollTop-100)<12))
        assert.equal(await pick('.lr-record').evaluate(el=>el.open),false)
      })
      if(software)return
      await close()
      assert.equal(page.url(),origin+'characters.html')

      await page.goForward()
      await title('Bag End')
      await page.evaluate(()=>history.replaceState(history.state,'','#lore=rivendell'))
      await page.reload()
      await title('Rivendell')
      assert.equal(await pick('.lr-scroll').evaluate(el=>el.scrollTop),0)
      await close()

      await page.goto(origin+'#place=bag-end&mode=inside')
      await page.locator('#atlas[data-mode=walk]').waitFor({timeout:60000})
      assert.equal(await page.getByRole('button',{name:'Resume reading Bag End'}).count(),0)
      await page.goto(origin+'#place=rivendell')
      const panel=page.locator('#panel .lr-panel-link')
      await panel.click()
      await title('Rivendell')
      await click('.lr-story .lr-ref[data-lore="elrond"]')
      await title('Elrond Half-elven')
      await page.keyboard.press('Escape')
      await root.waitFor({state:'hidden'})
      assert.equal(new URL(page.url()).hash,'#place=rivendell')
      assert.ok(await panel.evaluate(el=>document.activeElement===el))
      await page.keyboard.press('o')
    }else await page.goto(base+'#lore=library')
    await title('Lore library')
    for(const [id,name,related] of [['trolls','Trolls','pippin'],['orcs','Orcs','gorbag']]){
      await click('.lr-races [data-lore="'+id+'"]')
      await title(name)
      await click('.lr-story [data-lore="'+related+'"]')
      await back()
      await title(name)
      await back()
      await title('Lore library')
    }
    await click('.lr-races [data-lore-shelf="Peoples"]')
    await title('Peoples')
    await type('Goblins')
    assert.equal(await pick('.lr-card').getAttribute('data-lore'),'orcs')
    await read('library')
    await click('[data-filter="Places"]')
    await pick('[data-lr-letter]').selectOption('B')
    assert.ok(page.url().endsWith('lore=places&letter=B'))
    await read('bree')
    await click('.lr-names [data-lore="prancing-pony"]')
    await title('The Prancing Pony')
    await back()
    await title('Bree')
    assert.ok(await pick('.lr-names [data-lore="prancing-pony"]').evaluate(e=>e===document.activeElement))
    await back()
    assert.equal(await pick('[data-lr-letter]').inputValue(),'B')
    await read('library')
    await type('Balbo Baggins')
    await read('balbo')
    const portrait=pick('.lr-plate img.lr-hero')
    await portrait.evaluate(img=>img.decode())
    const largo=pick('.lr-card[data-lore="largo"]')
    await largo.evaluate(el=>el.scrollIntoView({block:'center'}))
    const top=(await largo.boundingBox()).y
    await largo.click()
    await back()
    // Even before the new image loads, its box must reserve the original space.
    await portrait.evaluate(img=>img.removeAttribute('src'))
    assert.ok(await largo.evaluate(el=>el===document.activeElement))
    assert.ok(Math.abs((await largo.boundingBox()).y-top)<0.5)
    await back()
    await type('Rivendell')
    assert.ok(await pick('[data-lore="rivendell"]').isVisible())
    await read('library')
    await type('races')
    const races=pick('.lr-match[data-lore-shelf="Peoples"]')
    assert.ok(await races.evaluate(el=>el.getBoundingClientRect().bottom<=innerHeight))
    await pick('.lr-bar input').press('ArrowDown')
    assert.ok(await races.evaluate(el=>el===document.activeElement))
    await page.keyboard.press('Enter')
    await title('Peoples')
    await back()
    assert.equal(await pick('.lr-bar input').inputValue(),'races')
    await type('twelve silver pennies')
    assert.match(await pick('.lr-card small').innerText(),/twelve silver pennies/)
    await type('Strider')
    await page.keyboard.press('Enter')
    await title('Aragorn II')
    await click('[data-lr="mark"]')
    assert.equal(await pick('[data-lr="mark"]').getAttribute('aria-pressed'),'true')
    if(!offline){
      await click('[data-lr="copy"]')
      await pick('output:not([hidden])').waitFor()
      assert.equal(await page.evaluate(()=>navigator.clipboard.readText()),origin+'#lore=aragorn')
    }
    await pick('[data-lr="listen"][aria-disabled=true]').waitFor()
    assert.match(await pick('[data-lr=listen]').textContent(), /Text only/)
    assert.deepEqual(await page.evaluate(()=>window.said),[])
    await click('.lr-lead .lr-cite[data-lore="chapter-A5"]')
    assert.deepEqual(await page.evaluate(()=>window.said),[])
    await title('The Tale of Aragorn and Arwen')
    await click('.lr-context summary')
    assert.match(await pick('.lr-context').innerText(),/Arathorn/)
    await click('.lr-context [data-lr="back"]')
    await title('Aragorn II')
    await read('library')
    await read('books')
    await type('Book II Chapter 2')
    await page.keyboard.press('Enter')
    await title('The Council of Elrond')
    await click('.lr-next')
    await title('The Ring Goes South')
    await back()
    await title('The Council of Elrond')
    await read('saved')
    await title('Saved readings')
    await read('aragorn')
    await title('Aragorn II')
    await click('.lr-story [data-lore="ring-of-barahir"]')
    await click('.lr-tools [data-lr="mark"]')
    await back()
    await page.reload()
    await title('Aragorn II')
    assert.equal(await pick('[data-lr="mark"]').getAttribute('aria-pressed'),'true')
    await read('library')
    await read('timeline')
    await click('[data-period="war"]')
    await type('Pelennor')
    await read('battle-pelennor')
    await title('The Battle of the Pelennor Fields')
    assert.ok(await pick('.lr-rail a[href$="place=pelennor-fields"]').isVisible())
    await click('.lr-chronicle [data-lore="healing-king"]')
    await back()
    await back()
    assert.equal(await pick('.lr-bar input').inputValue(),'Pelennor')
    assert.equal(await pick('[data-period="war"]').getAttribute('aria-pressed'),'true')
    await click('.lr-dated-event:has([data-lore="battle-pelennor"]) [data-lr-travel]')
    await root.waitFor({state:'hidden'})
    const placeLink=page.locator(offline?'.postcard [data-lore="pelennor-fields"]':'#panel [data-lore="pelennor-fields"]')
    await placeLink.click()
    await title('Pelennor Fields')
    await read('library')
    await click('[data-filter="Regions"]')
    await type('Shire')
    await read('region-the-shire')
    await title('The Shire')
    if(!await pick('.lr-vicinity').evaluate(el=>el.open))await click('.lr-vicinity summary')
    const site=pick('.lr-vicinity [data-lore="bag-end"]')
    await site.focus()
    assert.equal(await pick('.lr-preview').textContent(),'Bag End')
    await site.click()
    await title('Bag End')
    await click('.lr-travel[href$="place=bag-end"]')
    await root.waitFor({state:'hidden'})
    await page.locator(offline?'.postcard [data-lore="bag-end"]':'#panel [data-lore="bag-end"]').waitFor()
    await page.goto(base+'#lore=bain')
    await title('Bain')
    assert.equal(await pick('a.lr-travel[data-lr-travel]').innerText(),'Visit Dale')
    await click('a.lr-travel[href$="place=dale"]')
    await root.waitFor({state:'hidden'})
    await page.locator(offline?'.postcard [data-lore="dale"]':'#panel [data-lore="dale"]').waitFor()
    await page.goto(base+'#lore=river-anduin')
    await title('Anduin')
    assert.match(await pick('.lr-length').innerText(),/km/)
    if(!await pick('.lr-course details').evaluate(el=>el.open))await click('.lr-course summary')
    await click('.lr-course [data-lore="rauros"]')
    await title('Rauros')
    await back()
    assert.ok(await pick('.lr-course details').evaluate(el=>el.open))
    if(!await pick('.lr-record').evaluate(el=>el.open))await click('.lr-record summary')
    await click('.lr-facts [data-lore="framsburg"]')
    await title('Framsburg')
    await page.goto(base+'#lore=journey-frodo-and-sam')
    if(!await pick('.lr-itinerary').evaluate(el=>el.open))await click('.lr-itinerary summary')
    await click('[data-lr-step="henneth-annun"] button')
    await title('Henneth Annûn')
    await back()
    await click('[data-lr-step="henneth-annun"] a')
    await root.waitFor({state:'hidden'})
    await page.locator(offline?'.stop [data-lore="henneth-annun"]':'.live-book [data-lore="henneth-annun"]').waitFor()
    await page.locator('[data-lore="journey-frodo-and-sam"]').first().click()
    await close()
    await page.locator('[data-lore="henneth-annun"]').first().click()
    await click('.lr-story .lr-ref[data-lore=faramir]')
    await title('Faramir')
    await close()
    await page.goto(base+'#lore=hall-of-fire')
    await title('The Hall of Fire')
    if(offline){
      assert.equal(await root.locator('a[href*="mode=inside"]').count(),0)
      await click('a[href*="place=rivendell"]')
      await page.locator('.postcard [data-lore="rivendell"]').waitFor()
    }else{
      await click('a[href*="mode=inside"]')
      await page.locator('#atlas[data-mode=walk]').waitFor()
      assert.equal(new URL(page.url()).hash,'#place=rivendell&mode=inside')
    }
    await page.goto((offline?guide:origin+'characters.html')+'#characters')
    await page.locator('#header summary').last().click()
    await page.locator('#header [data-lore=library]:not([data-lore-shelf])').click()
    await title('Lore library')
    await close()
    assert.equal(new URL(page.url()).hash,'#characters')
    const input=page.locator('#content .find input')
    await input.fill('denethor')
    await page.locator('#content [data-lore="denethor"]').click()
    await read('family-denethor')
    await title('Denethor II')
    await type('Bilbo')
    await read('bilbo')
    await read('family-bilbo')
    await pick('[data-lr-destination]').selectOption('frodo')
    assert.ok(page.url().endsWith('lore=family-bilbo&kin=frodo'))
    await page.reload()
    await title('Bilbo Baggins')
    assert.deepEqual(await root.locator('.lr-descent b').allTextContents(),['First cousins once removed','Second cousins once removed'])
    await click('.lr-line [data-lore="family-primula"]')
    await back()
    assert.equal(await pick('[data-lr-destination]').inputValue(),'frodo')
    await read('families')
    await type('harding')
    await page.keyboard.press('Enter')
    await title('Harding of the Hill')
    await pick('[data-lr-destination]').selectOption('sam')
    assert.match(await pick('.lr-relationship').textContent(),/Samwise Gamgee is a great-grandparent/)
    await close()

    // Storage can be readable and still fail on writes (e.g. quota).
    await page.evaluate(()=>{
      const set=Storage.prototype.setItem
      Storage.prototype.setItem=function(key,value){
        if(key.includes('lore/saved'))throw new DOMException('Quota','QuotaExceededError')
        return set.call(this,key,value)
      }
    })
    await page.locator('#header summary').last().click()
    await page.locator('#header [data-lore=library]:not([data-lore-shelf])').click()
    await type('garden box')
    await page.keyboard.press('Enter')
    await title('Sam’s garden box')
    await click('[data-lr="mark"]')
    assert.match(await pick('output').textContent(),/this tab only/)
    await close()
    await page.locator('#header summary').last().click()
    await page.locator('#header [data-lore=library]:not([data-lore-shelf])').click()
    await read('saved')
    await read('garden-box')
    await click('.lr-story [data-lore="party-field"]')
    await title('The Party Field')
    await close()
    await page.goto(base+'#lore=not-a-real-entry')
    await title('Reading not found')
    await read('library')
    await title('Lore library')
    console.log(offline?'WebKit offline':'Chromium atlas','verified lore navigation, links, bookmarks, search, sources, narration, families, timeline, map and journey stops.')
  }finally{await page.close()}
}

try{
  await Promise.race([once(server.stdout,'data'),once(server,'exit').then(()=>{throw Error('Test server failed')})])
  if(software)console.log('SwiftShader diagnostic only. The full lore suite will not run.')
  const args=['--mute-audio']
  if(software)args.push('--use-angle=swiftshader','--enable-unsafe-swiftshader')
  for(const offline of software?[false]:[false,true]){
    const browser=offline?await webkit.launch():await chromium.launch({channel:process.env.ATLAS_BROWSER||'chrome',args})
    try{await check(browser,offline)}finally{await browser.close()}
  }
  assert.deepEqual(errors,[])
}finally{
  server.kill()
  if(errors.length)console.error(errors.slice(0,5))
}
