import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { createInterface } from 'node:readline'
import { access } from 'node:fs/promises'
import { join } from 'node:path'
import { chromium } from 'playwright'
import { metadata } from '../src/world/catalog.ts'
import { root } from './model.ts'

// Compare the real renderer on its own loopback origin. This keeps visitor
// preferences, personal overlays and soundtrack playback out of every build.
export async function preview(stages,original){
  await access(join(root,'dist/index.html')).catch(()=>{throw Error('Build the viewer first with npm run build.')})
  const host=spawn(process.execPath,['tools/serve.mjs'],{
    cwd:root,env:{...process.env,ATLAS_PORT:'0'},stdio:['ignore','pipe','inherit']
  })
  const messages=createInterface({input:host.stdout})
  let browser
  try{
    const [line]=await eventsReady(host,messages)
    const origin=line.match(/http:\/\/127\.0\.0\.1:\d+\//)?.[0]
    if(!origin)throw Error('Missing preview address.')
    browser=await chromium.launch({channel:process.env.ATLAS_BROWSER||'chrome',args:['--mute-audio']})
    const shots=[]
    // Each pass is compared with its immediate predecessor. The camera,
    // weather, lighting and time of day remain fixed within every pair.
    for(const [i,stage] of stages.entries()){
      const prior=i?[stages[i-1].patch]:original
      shots.push(await inspectPass(browser,origin,prior,stage.patch))
    }
    return shots
  }finally{
    messages.close()
    host.kill()
    await browser?.close()
  }
}
async function eventsReady(host,lines){
  const gate=new AbortController(),signal=gate.signal
  const timeout=setTimeout(()=>gate.abort(),14000)
  try{
    return await Promise.race([once(lines,'line',{signal}),once(host,'exit',{signal}).then(()=>{
      throw Error('The preview server stopped before opening.')
    })])
  }finally{clearTimeout(timeout);gate.abort()}
}

async function inspectPass(browser,origin,prior,patch){
  const page=await browser.newPage({viewport:{width:1280,height:760},reducedMotion:'reduce'})
  const errors=[]
  const action=name=>page.locator('[data-action="'+name+'"]').first()
  const click=name=>action(name).evaluate(element=>element.click())
  page.setDefaultTimeout(20000)
  page.on('pageerror',e=>errors.push(e.message))
  page.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url())})
  try{
    await page.addInitScript(patches=>{
      localStorage.setItem('west-of-middle-earth/v1',JSON.stringify({
        layers:{hours:15,motion:false,people:false},saved:[],routes:[],patches
      }))
    },prior)
    const home=await page.goto(origin+'?atlas')
    if(!home?.ok())throw Error('The preview server returned '+home?.status())
    await page.locator('#loading.ready').waitFor({state:'attached'})
    await page.addStyleTag({content:'#interface,#annotations,#loading{opacity:0!important;pointer-events:none!important}'})
    const payload={world:metadata.id,version:metadata.version,patch}
    await page.locator('#import').setInputFiles({
      name:'region.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(payload))
    })
    await action('compare:after').waitFor({state:'attached'})
    const delay=()=>page.evaluate(async()=>{
      for(let i=0;i<12;i++)await new Promise(resolve=>requestAnimationFrame(resolve))
    })
    await page.waitForLoadState('networkidle')
    await delay()
    const snap=()=>page.screenshot({animations:'disabled',type:'png',timeout:12000})
    let best
    for(let view=0;view<4;view++){
      if(view){
        if(!await action('inspect:next').count())break
        await click('inspect:next')
        await delay()
      }
      const label=(await action('inspect:change').locator('span').allTextContents())[0]??'Overview'
      await click('compare:before')
      await delay()
      const before=await snap()
      await click('compare:after')
      await delay()
      const after=await snap()
      const stats=await page.evaluate(comparePixels,[before,after].map(b=>'data:image/png;base64,'+b.toString('base64')))
      if(!best||stats.changed>best.stats.changed)best={label,before,after,stats}
      if(stats.changed>.026&&stats.contrast>13)break
    }
    if(errors.length)throw Error(errors.join('\n'))
    if(!best||best.stats.contrast<5||best.stats.changed<.0003)
      throw Error('Cannot confirm a visible addition at '+patch.name+' on pass '+patch.detail+'.')
    return best
  }finally{await page.close()}
}

// Downsample both images identically and ignore small pixel fluctuations.
// This catches blank and unchanged frames. Artistic judgement stays with the viewer.
async function comparePixels(urls){
  const canvas=document.createElement('canvas')
  canvas.width=640;canvas.height=380
  const ctx=canvas.getContext('2d',{willReadFrequently:true})
  const pixels=[]
  for(const url of urls){
    const image=new Image()
    image.src=url
    await image.decode()
    ctx.drawImage(image,0,0,640,380)
    pixels.push(ctx.getImageData(0,0,640,380).data)
  }
  const [a,b]=pixels,n=a.length/4
  let change=0,total=0,energy=0
  for(let i=0;i<a.length;i+=4){
    const l=.2126*b[i]+.7152*b[i+1]+.0722*b[i+2]
    total+=l;energy+=l*l
    if(Math.abs(a[i]-b[i])+Math.abs(a[i+1]-b[i+1])+Math.abs(a[i+2]-b[i+2])>57)change++
  }
  return {contrast:Math.sqrt(Math.max(0,energy/n-(total/n)**2)),changed:change/n}
}
