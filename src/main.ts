import './ui/base.css'
import { Music } from './ui/music'
import { Scene, TextureLoader, WebGLRenderer } from 'three'
import { Interface } from './ui/interface'
import { sharedAtlas } from './ui/shared-atlas'
import { readPreferences } from './ui/store'
import { Annotations } from './view/annotations'
import { Footway } from './view/footway'
import { World } from './world/terrain'
import { Navigation } from './view/navigation'
import { Meadow } from './view/meadow'
import { Woodland } from './view/woodland'
import { Districts } from './view/districts'
import { Landscape } from './view/landscape'

const loading=document.querySelector<HTMLElement>('#loading')!
const canvas=document.querySelector<HTMLCanvasElement>('#terrain')!
const read=async(path:string)=>{
  const r=await fetch('/world/'+path)
  if(!r.ok)throw Error('Missing terrain file '+path)
  return new Uint8Array(await r.arrayBuffer())
}
async function start() {
  const renderer=new WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance',alpha:false})
  renderer.shadowMap.enabled=true
  const [world,overview]=await Promise.all([new World(read).init(),new TextureLoader().loadAsync('/world/overview.webp')])
  const prefs=readPreferences()
  const layers=prefs.layers
  const scene=new Scene()
  const nav=new Navigation(canvas,world)
  const tablet = sharedAtlas && (navigator.maxTouchPoints > 0 || matchMedia('(pointer: coarse)').matches)
  const landscape=new Landscape(scene,world,nav,overview,tablet ? '/world/tablet.webp' : undefined)
  const districts=new Districts(scene,world,nav,landscape)
  const woods=new Woodland(scene,world,nav,districts)
  const meadow=new Meadow(scene,world,nav,districts)
  const notes=new Annotations(document.querySelector<HTMLCanvasElement>("#annotations")!,nav,world,layers)
  const footway=new Footway(scene)
  const ui=new Interface(world,nav,notes,prefs,districts)
  const music=new Music(nav,notes,layers,ui,()=>districts.activePlan)
  const resize=()=>{
    renderer.setPixelRatio(Math.min(devicePixelRatio,tablet ? 1.25 : 1.55))
    renderer.setSize(innerWidth,innerHeight,false)
    nav.resize(innerWidth,innerHeight)
    notes.resize()
  }
  resize()
  window.addEventListener('resize',resize)
  let last=performance.now(),elapsed=0,frameCount=0
  function frame(now:number) {
    const dt=Math.min(.085,Math.max(0,(now-last)/1000))
    last=now
    const settings=music.settings
    if(settings.motion)elapsed+=dt
    nav.exaggerate=settings.relief
    if(music.touring)music.advance(now)
    else ui.advance(now)
    nav.update(dt)
    landscape.update(settings,elapsed)
    districts.update(settings,elapsed,layers.hours)
    footway.update(nav,world,notes,districts.revision,music.touring)
    woods.update(settings)
    meadow.update(settings,elapsed)
    landscape.reflections.update(renderer,scene,nav,districts,settings,now)
    renderer.render(scene,nav.camera)
    if(!music.touring)ui.update(now)
    music.update(now)
    if(!music.touring)notes.draw()
    if(!frameCount++) loading.classList.add('ready')
    requestAnimationFrame(frame)
  }
  if(import.meta.env.DEV) Object.assign(window,{atlas:{music,woods,districts,ui,notes,nav,world,landscape,layers,renderer,scene, get frames(){return frameCount}}})
  frame(performance.now())
}
start().catch(err=>{
  console.error(err)
  if(sharedAtlas){
    loading.querySelector('p')!.textContent='The 3D map could not open. Try again or explore the illustrated map on this device.'
    loading.insertAdjacentHTML('beforeend', '<div class="atlas-fallback"><a href="/#atlas">Illustrated map</a><a href="/">Character guide</a></div>')
    return
  }
  loading.querySelector('p')!.textContent='Unable to start the 3D atlas. '+err.message+'. Check WebGL 2 and try the local launcher again.'
})
