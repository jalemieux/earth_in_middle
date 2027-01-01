import { chromium } from 'playwright'
import { mkdir,writeFile } from 'node:fs/promises'

// Capture the live 3D renderer, so every destination card is a place one can actually visit.
const tour=process.argv.includes('--tour')
const dir=new URL(tour?'../public/views/tour/':'../public/views/',import.meta.url)
const browser=await chromium.launch({channel:process.env.CHANNEL||'chrome',args:['--enable-unsafe-swiftshader']})
try {
  await mkdir(dir,{recursive:true})
  const page=await browser.newPage({viewport:{width:768,height:448}})
  page.on('pageerror',e=>{throw e})
  await page.routeWebSocket('**/*',()=>{})
  await page.goto(process.env.ATLAS_DEV_URL??'http://127.0.0.1:5198/?atlas')
  await page.waitForFunction(()=>window.atlas?.landscape?.detailReady)
  const featured=await page.evaluate(async()=>(await import('/src/ui/panels.ts')).featured)
  const views=await page.evaluate(async()=>(await import('/src/world/viewpoints.ts')).viewpoints.map(v=>'view-'+v.id))
  const shots=await page.evaluate(async()=>Object.entries((await import('/src/view/scenery.ts')).chapters)
    .flatMap(([key,part])=>part.map((_,index)=>key+'-'+index)))
  const targets=tour?shots:process.argv.includes('--views')?views:process.argv.length>2?process.argv.slice(2):[...featured,'bag-end',...views]
  for(const name of targets){
    const bytes=await page.evaluate(async ({id,tour})=>{
      const {nav,renderer,world,scene,layers}=window.atlas
      const {getPlace}=await import('/src/world/catalog.ts')
      const {destination,viewpoint}=await import('/src/view/navigation.ts')
      const {viewpoints}=await import('/src/world/viewpoints.ts')
      if(tour){
        const {chapters,frame}=await import('/src/view/scenery.ts')
        const [cue,index]=id.split('-'),shot=chapters[cue][index]
        layers.hours=shot.hours
        nav.set(frame(shot,.5,nav.width/nav.height))
        await world.focus(nav.state,2,5)
        for(let j=0;j<8;j++)await new Promise(r=>requestAnimationFrame(r))
        renderer.render(scene,nav.camera)
        const card=document.createElement('canvas')
        card.width=336
        card.height=196
        const ctx=card.getContext('2d')
        ctx.imageSmoothingQuality='high'
        ctx.drawImage(renderer.domElement,0,0,card.width,card.height)
        return card.toDataURL('image/webp',.86).split(',')[1]
      }
      const view=viewpoints.find(v=>id==='view-'+v.id)
      const p=getPlace(view?.site??id)
      await world.focus(p,1,330)
      await world.focus(p,2,92)
      const target=view?viewpoint(view):destination(p,true)
      const frame={
        'hobbiton':[.239,17,-33,15.92],
        'bag-end':[.028,10,-11,15.5],
        'isengard':[1.18,17,19,16.2],
        'bree':[.265,18,-23,16.32],
        'caras-galadhon':[.296,14,17,15.35],
        'grey-havens':[.43,21,-27,16.1],
        'erebor':[.153,14,14,14.65],
        'minas-tirith':[.941,16,-102,9.21],
        'view-great-gate':[.158,20,-65,9.19],
        'view-citadel':[.38,17,-57,10.38],
        'view-seven-levels':[.647,43,-127,9.5],
        'view-hallows':[.107,22,-85,9.4],
        'view-white-tree':[.027,13,-98,10.7],
      }[id]
      layers.hours=frame?.[3]??15.34
      layers.people=false
      if(frame)Object.assign(target,{range:frame[0],pitch:frame[1]*Math.PI/180,heading:frame[2]*Math.PI/180})
      nav.set(target)
      for(let j=0;j<5;j++)await new Promise(r=>requestAnimationFrame(r))
      return new Promise(r=>requestAnimationFrame(()=>{
        renderer.render(scene,nav.camera)
        r(renderer.domElement.toDataURL('image/webp',.91).split(',')[1])
      }))
    },{id:name,tour})
    if(!bytes)throw Error('No frame for '+name)
    await writeFile(new URL(name+'.webp',dir),Buffer.from(bytes,'base64'))
    console.log(name,Math.round(bytes.length*.75/1024)+' kB')
  }
}finally{await browser.close()}
