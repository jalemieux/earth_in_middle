import { spawn } from 'node:child_process'
import { once } from 'node:events'
import assert from 'node:assert/strict'
import { chromium, webkit } from 'playwright'
import { chapters } from '../src/view/scenery'
import { sequences, soundtrack } from '../src/audio/regions'

// Play the complete programme without changing playback speed or the user's
// system audio. Observe real decoded samples upstream of our silent monitor.
const port=Number(process.env.ATLAS_TOUR_PORT??4982)
const origin='http://127.0.0.1:'+port+'/'
const small=process.argv.includes('--webkit')
const browser=small?await webkit.launch():await chromium.launch({channel:process.env.ATLAS_BROWSER||'chrome'})
const instance=spawn(process.execPath,['tools/serve.mjs'],{env:{...process.env,ATLAS_PORT:String(port)},stdio:['ignore','pipe','inherit']})
try{
  if(instance.exitCode!==null)throw Error('Tour server could not start')
  const status=await fetch(origin+'api/soundtrack').catch(async()=>{
    await Promise.race([once(instance.stdout!,'data'),new Promise(resolve=>setTimeout(resolve,500))])
    return fetch(origin+'api/soundtrack')
  })
  const tracks=await status.json() as {duration:number}[]
  assert.ok(Array.isArray(tracks)&&tracks.length===soundtrack.length,'Run npm run soundtrack before this test')
  const duration=tracks.reduce((sum,t)=>sum+t.duration,0)-3.5*(tracks.length-1)
  const exp=sequences.atlas.flatMap(id=>chapters[id].map(s=>s.site+' / '+s.title))
  const page=await browser.newPage({viewport:small?{width:390,height:844}:{width:932,height:585}})
  const errors:string[]=[]
  page.on('pageerror',e=>{console.error(e);errors.push(e.message)})
  page.on('response',r=>{if(r.status()>=400)errors.push(r.url()+' '+r.status())})
  await page.addInitScript(()=>{
    const old=GainNode.prototype.connect
    Object.assign(GainNode.prototype,{connect(this:GainNode,target:AudioNode,...args:number[]){
      if(target!==this.context.destination)return Reflect.apply(old,this,[target,...args])
      const silence=this.context.createGain()
      silence.gain.value=0
      Reflect.apply(old,silence,[target])
      const meter=this.context.createAnalyser()
      Object.assign(window,{sampleTour(){
        const data=new Float32Array(meter.fftSize)
        meter.getFloatTimeDomainData(data)
        return Math.max(...data.map(Math.abs))
      }})
      Reflect.apply(old,this,[meter])
      return meter.connect(silence)
    }})
  })
  const hash='#from=barrowfield&to=meduseld'
  await page.goto(origin+'?music'+hash)
  await page.locator('.dir-step').first().waitFor()
  const route=await page.locator('.dir-step').allInnerTexts()
  const start=Date.now()
  await page.locator('[data-music=tour]').click()
  await page.locator('#scenic[open]').waitFor()
  const seen:string[]=[],peaks=new Map<string,number>()
  while(true){
    const seconds=(Date.now()-start)/1000
    assert.ok(seconds<duration+45,'Tour did not finish in the expected time')
    const state=await page.evaluate(()=>{
      const d=document.querySelector<HTMLDialogElement>('#scenic')!
      if(!d.open)return
      return {
        track:d.querySelector('h3')!.textContent,
        shot:d.dataset.site+' / '+d.querySelector('h2')!.textContent,
        peak:(window as unknown as {sampleTour?:()=>number}).sampleTour?.()??0
      }
    })
    if(!state)break
    assert.doesNotMatch(state.track,/Could not play/)
    assert.deepEqual(errors,[])
    if(state.shot!==seen.at(-1)&&!state.shot.startsWith('undefined')){
      seen.push(state.shot)
      console.log(seen.length,Math.round(seconds)+'s',state.track,'·',state.shot)
    }
    if(state.track)peaks.set(state.track,Math.max(peaks.get(state.track)??0,state.peak))
    await page.waitForTimeout(1600)
  }
  const total=Math.round((Date.now()-start)/1000)
  console.log('Returned after',total,'seconds across',seen.length,'shots.')
  assert.deepEqual(errors,[])
  assert.deepEqual(await page.locator('.dir-step').allInnerTexts(),route)
  assert.equal(new URL(page.url()).hash,hash)
  assert.equal(await page.locator('[data-music=play]').getAttribute('title'),'Play music')
  for(const t of soundtrack)assert.ok((peaks.get(t.title)??0)>.003,'Missing audio for '+t.title)
  assert.deepEqual(seen,exp)
  assert.ok(Math.abs(total-duration)<20)
  console.log('Verified all tracks, scenic views and return to the original map.')
} finally{
  await browser.close()
  instance.kill()
}
