import { icon, escapeHTML as esc, type Icon } from '../ui/icons'
import { art, atlasLink, portable, fullAtlasLink, hasFullAtlas } from '../guide/art'
import { interiors } from '../world/interiors'
import { routes, routeIndex, type BookRoute } from '../world/routes'
import { ways } from '../world/catalog'
import { chapterNotes, sources, type Citation } from './books'
import { kin } from './kinship'
import { course, journeyPlace, surroundings } from './geography'
import { articles, bookSections, chronology, mentions, shelves, connections, entries, gatewayUrl, inline, plain, labelFor, nameMatch, type Entry, type Shelf } from './library'

export const symbol:Record<Shelf,Icon>={
  Characters:'PersonStanding',Places:'MapPin',Landmarks:'House',Regions:'Mountain',Rivers:'Waves',Roads:'Route',
  Peoples:'Landmark',Objects:'Sparkles',Events:'Clock',Journeys:'Footprints','Older lands':'Globe',Traditions:'BookOpen'
}
// The Races links open the Peoples shelf, which also holds companies and orders.
export const shelfName=(shelf:string)=>shelf==='Peoples'?'Races':shelf
const landscapes=new Set('bag-end barad-dur beorns-hall bucklebury caras-galadhon celebdil eastemnet edoras elvenkings-halls erebor goblin-town henneth-annun house-by-the-withywindle isengard lake-town minas-morgul minas-tirith mount-doom region-the-shire rhosgobel rivendell shelobs-lair tuckborough wellinghall'.split(' '))
const views=new Set('black-gate bree fen-hollen great-chamber grey-havens high-flet pelargir rath-dinen rauros'.split(' '))
const scene:Record<string,string>={moria:'duel','region-rohan':'speed','region-mirkwood':'stealth','erebor-hidden-door':'wits','helms-deep':'strength',hobbiton:'magic'}
export function picture(id:string){
  const e=articles.get(id)
  if(e?.illustrationAlt&&!e.place)return art('/guide/'+e.shelf.toLowerCase().replaceAll(' ','-')+'/'+id+'.webp')
  if(e?.profile)return art('/guide/portraits/'+id+'.webp')
  if(landscapes.has(id))return art('/guide/places/'+id+'.webp')
  if(scene[id])return art('/guide/scenes/'+scene[id]+'.webp')
  if(!portable&&views.has(id))return '/views/'+id+'.webp'
}
// Keep the reader plates separate from atlas postcards and related-place links.
function readerPicture(a:Entry){
  return a.place&&a.illustrationAlt?art('/guide/places/'+a.id+'.webp'):picture(a.id)
}
export const portrait=(a:Entry)=>{
  // The thin crescent fades when the full sky is reduced to card size.
  const path=a.id==='durins-day'?art('/guide/durins-day-thumb.webp'):readerPicture(a)
  const crop=a.thumbnailPosition?` data-crop="${esc(a.thumbnailPosition)}"`:''
  return path?`<img${crop} alt="" width="50" height="50" loading="lazy" src="${path}">`:`<i>${icon(symbol[a.shelf],21)}</i>`
}
export function card(a:Entry,caption?:string){
  const sub=caption??a.date??(a.setting&&a.shelf!=='Characters'?labelFor(a.setting):a.place?.region&&a.place.region!==a.name?a.place.region:a.kind)
  return `<button type="button" data-lore="${a.id}" class="lr-card">${portrait(a)}
    <span>${esc(a.name)}<small>${esc(sub)}</small></span>${icon('ChevronRight',15)}</button>`
}
export function stitch(line:string){
  let start=0,html=''
  for(const m of line.matchAll(inline)){
    const [full,id,label]=m
    const target=articles.get(id)
    html+=esc(line.slice(start,m.index))
    const name=esc(label??labelFor(id))
    html+=target?`<button class="lr-ref" data-lore="${id}">${name}</button>`:name
    start=m.index+full.length
  }
  return html+esc(line.slice(start))
}
export function citationButton(key:string,n?:number){
  const ref=sources.get(key)!
  return `<button class="lr-source" data-lore="chapter-${key}">${n===undefined?icon('BookOpen',17):'<i>'+n+'</i>'}
    <span>${esc(ref.title)}<small>${esc(ref.book)} · ${esc(ref.part)}</small></span>${icon('ChevronRight',16)}</button>`
}
function footnote(key:string,n:number){
  const ref=sources.get(key)!
  const text=esc('Source '+n+' · '+ref.title+' · '+ref.book+' · '+ref.part)
  return `<button class="lr-cite" data-lore="chapter-${key}" title="${text}" aria-label="${text}">${n}</button>`
}

function records(a:Entry){
  if(!a.facts?.length)return ''
  return `<details class="lr-record"><summary>Quick facts</summary>
    <dl class="lr-facts">${a.facts.map(f=>`<div><dt>${esc(f.label)}</dt>
    <dd>${stitch(f.value)} <sup>${f.sources.map(key=>footnote(key,a.refs.indexOf(key)+1)).join('')}</sup></dd></div>`).join('')}</dl></details>`
}

function mapFor(a:Entry,route?:BookRoute){
  const p=a.place??route!.stops[0].place
  const path=route?.line??ways.find(w=>w.id===p.id)?.points
  const line=path?.map(q=>q.x.toFixed(1)+','+q.z.toFixed(1)).join(' ')
  // Same crop as the illustrated guide. Keep outlying islands visible.
  let x=Math.min(370,p.x-120),z=Math.min(1210,p.z-120)
  let maxX=Math.max(3170,p.x+120),maxZ=Math.max(3160,p.z+120)
  for(const q of path??[]){
    x=Math.min(x,q.x-48);z=Math.min(z,q.z-48)
    maxX=Math.max(maxX,q.x+48);maxZ=Math.max(maxZ,q.z+48)
  }
  return `<div class="lr-map">
    <svg viewBox="${x} ${z} ${maxX-x} ${maxZ-z}" role="img" aria-label="${esc(a.name)} in Middle-earth">
      <image href="${art('/guide/map.webp')}" x="370" y="1210" width="2800" height="1950" preserveAspectRatio="none"/>
      ${line?`<polyline points="${line}" stroke="#2f291e" fill="none" stroke-width="33"/><polyline points="${line}" stroke="#ffde8e" fill="none" stroke-width="18"/>`:''}
      ${route?route.stops.map(s=>`<circle cx="${s.place.x}" cy="${s.place.z}" r="19" fill="#fff3c8" stroke="#452b19" stroke-width="7"/>`).join(''):''}
      <g data-lr-pin="translate(${p.x},${p.z})" transform="translate(${p.x},${p.z})"><circle r="101" fill="#ffe0a452"/>
        <circle r="47" fill="#923c21" stroke="#fff4d0" stroke-width="17"/></g>
    </svg>
    <span class="lr-preview" hidden></span>
    <a href="https://github.com/bburns/Arda#license" target="_blank" rel="noopener noreferrer">Relief · Arda / ME-DEM</a>
  </div>`
}

export type ViewLinks={profile:(id:string)=>string,atlas:(hash:string)=>string,walk?:(hash:string)=>string}
export function guideLinks():ViewLinks {
  return {profile:id=>'#character='+id,atlas:atlasLink,walk:hasFullAtlas?fullAtlasLink:undefined}
}
export function atlasLinks():ViewLinks {
  return {profile:id=>'/characters.html#character='+id,atlas:hash=>'#'+hash,walk:hash=>'#'+hash}
}
function travel(href:string,label:string,sym:Icon){
  return `<a data-lr-travel href="${esc(href)}" class="lr-travel">${icon(sym,17)}${esc(label)}${icon('ArrowUpRight',16)}</a>`
}
function stopHash(r:BookRoute,step:number){
  // Round up by a fraction of a metre so the 3D view lands on the
  // intended stop even when it falls between two slider increments.
  const km=Math.ceil(r.stops[step].total*1e5)/1e5
  return 'route='+r.id+(portable?'&step='+step:'&at='+km)
}
function itinerary(r:BookRoute,links:ViewLinks){
  return `<details class="lr-itinerary"><summary>All ${r.stops.length} stops</summary>
    <ol>${r.stops.map((s,i)=>`<li data-lr-step="${s.at}">
      <button data-lore="${s.at}"><i>${i+1}</i><span>${esc(s.place.name)}<small>${esc(s.label)}</small></span></button>
      <a data-lr-travel href="${esc(links.atlas(stopHash(r,i)))}" title="Go to stop ${i+1}" aria-label="Follow the route at ${esc(s.place.name)}">${icon('Map',15)}</a>
    </li>`).join('')}</ol></details>`
}
function measure(km:number){
  return km<1?Math.round(km*1000)+' m':km.toLocaleString('en',{maximumFractionDigits:km<10?1:0})+' km'
}
function onCourse(a:Entry,links:ViewLinks){
  const way=course(a.id)
  if(!way)return ''
  const total=`<div class="lr-length">${icon(a.shelf==='Rivers'?'Waves':'Route',16)}Mapped length <b>${measure(way.km)}</b></div>`
  if(!way.near.length)return total
  return `<div class="lr-course">${total}
    <details class="lr-itinerary"><summary>Places along the way · ${way.near.length}</summary>
      <p>Distances follow the line drawn in this atlas. Some places lie a little way off it.</p>
      <ol>${way.near.map(({place,km,offset})=>`<li data-lr-step="${place.id}">
        <button data-lore="${place.id}">${icon('MapPin',15)}<span>${esc(place.name)}
          <small>${km<.001?'Start':measure(km)}${offset>.05?' · '+measure(offset)+' away':''}</small></span></button>
        <a data-lr-travel href="${esc(links.atlas('place='+place.id))}" aria-label="Show ${esc(place.name)} on atlas">${icon('Map',15)}</a>
      </li>`).join('')}</ol>
    </details>
  </div>`
}
function areaGuide(a:Entry,links:ViewLinks){
  const {centres,places}=surroundings(a.id)
  const broader=centres.filter(e=>!places.includes(e)).slice(0,3)
  const courseGuide=a.shelf==='Roads'||a.shelf==='Rivers'?onCourse(a,links):''
  if(!places.length&&!broader.length&&!courseGuide)return ''
  return `<div class="lr-local">${courseGuide}
    ${broader.length?`<div>${broader.map(e=>`<button class="lr-chip" data-lore="${e.id}" data-lr-step="${e.id}">${icon('MapPin',14)}${esc(e.name)}</button>`).join('')}</div>`:''}
    ${places.length?`<details class="lr-itinerary lr-vicinity"><summary>Explore the area · ${places.length}</summary>
      <ol>${places.map(e=>`<li data-lr-step="${e.id}">
        <button data-lore="${e.id}">${icon(symbol[e.shelf],15)}<span>${esc(e.name)}<small>${esc(e.kind)}</small></span></button>
        <a data-lr-travel href="${esc(links.atlas('place='+e.id))}" title="Show on atlas" aria-label="Show ${esc(e.name)} on atlas">${icon('Map',15)}</a>
      </li>`).join('')}</ol>
    </details>`:''}
  </div>`
}
function journeys(a:Entry,links:ViewLinks){
  if(!a.place)return ''
  const items=routes.flatMap(r=>{
    const stop=r.stops.findIndex(s=>s.at===a.id||s.way===a.name)
    if(stop<0)return []
    const s=r.stops[stop]
    const hash=stopHash(r,stop)
    return [`<a data-lr-travel href="${esc(links.atlas(hash))}" class="lr-stop">
      <small>${esc(s.label)}</small><b>${esc(r.name)} ${icon('ArrowUpRight',14)}</b>
      <span>${esc(s.note)}</span></a>`]
  })
  return items.length?`<section class="lr-passages"><h3>Journeys through here</h3>${items.join('')}</section>`:''
}
export function timeRow(e:Entry,links?:ViewLinks){
  const event=`<button class="lr-event" data-lore="${e.id}"><time>${esc(e.date!)}</time>
    ${e.illustrationAlt?portrait(e):''}
    <span><b>${esc(e.name)}</b>${links?esc(plain(e.text[0].body)):''}</span>${icon('ChevronRight',15)}</button>`
  if(!links||!e.setting)return event
  const name=esc(labelFor(e.setting))
  return `<div class="lr-dated-event">${event}
    <a class="lr-chip" data-lr-travel href="${esc(links.atlas('place='+e.setting))}" aria-label="Show ${name} on the atlas">${icon('MapPin',15)}${name}</a></div>`
}
const compactEvent=(e:Entry)=>timeRow(e)

export function storyText(a:Entry, readInProfile = false){
  return a.text.map((p,i)=>{
    const scene=p.scene
    const plate=scene?`<figure class="lr-scene">
      <img width="1536" height="1024" loading="lazy" src="${art('/guide/passages/'+scene.id+'.webp')}" alt="${esc(scene.alt)}">
      <figcaption>${esc(scene.caption)}</figcaption></figure>`:''
    const heading = p.heading ? `<h3${readInProfile ? ' data-read' : ''}>${esc(p.heading)}</h3>` : ''
    // Speak the linked prose without turning footnote buttons into numbers.
    const reading = readInProfile ? ` data-read="${esc(plain(p.body))}"` : ''
    return `${heading}<p class="${i===0?'lr-lead':'lr-copy'}"${reading}>${stitch(p.body)}
      <sup>${p.sources.map(key=>footnote(key,a.refs.indexOf(key)+1)).join('')}</sup></p>${plate}`
  }).join('')
}

export function articlePage(a:Entry,saved:boolean,links:ViewLinks){
  const image=readerPicture(a)
  const relatedNames=a.place||(a.setting&&a.shelf!=='Characters')
  const names=a.aliases.map(name=>{
    const related=relatedNames?nameMatch(name):undefined
    return related&&related!==a?`<button class="lr-ref" data-lore="${related.id}">${esc(name)}</button>`:esc(name)
  })
  const painting=image&&`<img class="lr-hero ${a.profile?'lr-face':''}" src="${image}" alt="${esc(a.illustrationAlt??a.name)}"/>`
  const plate=painting&&a.illustrationCaption?`<figure class="lr-plate">${painting}<figcaption>${esc(a.illustrationCaption)}</figcaption></figure>`:painting
  const anchor=journeyPlace(a.id)
  const inside=a.interior?a.setting:a.place?.id
  const walk=inside&&links.walk&&interiors[inside]?travel(links.walk('place='+inside+'&mode=inside'),'Enter '+interiors[inside].title,'House'):''
  const nav=a.place?travel(links.atlas('place='+a.id),'Show on atlas','Map'):
    anchor?travel(links.atlas('place='+anchor.id),'Visit '+anchor.name,'Map'):''
  const route=a.id.startsWith('journey-')?routeIndex.get(a.id.slice(8)):a.profile?.route?routeIndex.get(a.profile.route):undefined
  const storyRoute=!a.profile?route:undefined
  const relations=a.bonds?.flatMap(b=>entries([b.id]).map(c=>card(c,b.label))).join('')??''
  const base=connections(a).filter(c=>!a.bonds?.some(b=>b.id===c.id))
  const sameDay=a.when?.match(/^3-\d{4}-\d\d-\d\d$/)?chronology.filter(e=>e!==a&&e.when===a.when):[]
  const timeline=base.filter(c=>c.when&&!sameDay.includes(c)).sort((a,b)=>a.when!.localeCompare(b.when!))
  const groups=new Map<string,Entry[]>()
  for(const c of base){
    if(c.when)continue
    const key=c.place?'On the map':c.shelf==='Landmarks'?'Landmarks':c.shelf==='Characters'?'People and creatures':c.shelf==='Objects'?'Objects':'More to discover'
    if(!groups.has(key))groups.set(key,[])
    groups.get(key)!.push(c)
  }
  const items=[...groups].sort(([a],[b])=>Number(b==='Landmarks')-Number(a==='Landmarks')).map(([label,list])=>`<section class="lr-related"><h3>${label}</h3>
    <div class="lr-grid">${list.slice(0,6).map(e=>card(e)).join('')}</div>
    ${list.length>6?`<details><summary>${list.length-6} more</summary><div class="lr-grid">${list.slice(6).map(e=>card(e)).join('')}</div></details>`:''}</section>`).join('')
  const note=a.note?`<aside class="lr-note"><b>${a.place?'About this map':'A note on the accounts'}</b>${stitch(a.note)}</aside>`:''
  const places=[...groups.get('On the map')??[]]
  const location=anchor??(a.shelf==='Characters'?undefined:places.find(c=>picture(c.id)))
  const altImage=location?picture(location.id):undefined
  const relatedImage=!a.place&&!image&&location&&altImage?
    `<button class="lr-linked-image" data-lore="${location.id}"><img src="${altImage}" alt=""/><span>${icon('MapPin',14)}${esc(location.name)}</span></button>`:''
  const credit=a.gateway?`<a class="lr-gateway" href="${esc(gatewayUrl(a.gateway))}" target="_blank" rel="noopener noreferrer">Tolkien Gateway · ${esc(a.gateway)} ${icon('ExternalLink',14)}</a>`:''
  return `<article class="lr-article${a.illustrationAlt?' lr-illustrated':''}">
    <header class="lr-intro">
      <div class="lr-overline">${icon(symbol[a.shelf],16)}${esc(a.date??a.kind)}${a.place?.region&&a.place.region!==a.name?' · '+esc(a.place.region):''}</div>
      <h2 tabindex="-1">${esc(a.name)}</h2>
      ${names.length?'<div class="lr-names">'+(relatedNames?'<b>Related names</b> ':'')+names.join(' · ')+'</div>':''}
      <div class="lr-tools">
        <button data-lr="listen" title="Read with the Archivist" aria-pressed="false">${icon('Volume2',17)}Read to me</button>
        <button data-lr="mark" aria-pressed="${saved}">${icon('Bookmark',16)}${saved?'Saved':'Save'}</button>
        <button data-lr="copy">${icon('Share2',16)}Copy link</button>
      </div>
    </header>
    <aside class="lr-rail${a.shelf==='Characters'?' lr-person':''}">
      ${plate?plate:a.place||storyRoute?mapFor(a,storyRoute):relatedImage||(anchor?mapFor(anchor):'')}
      ${a.illustrationAlt&&!a.place&&!storyRoute&&location&&(a.shelf!=='Events'||altImage)?card(location):''}
      ${records(a)}
      ${walk}
      ${a.when?`<button class="lr-travel lr-branch" data-lore="timeline">${icon('Clock',17)}Browse the timeline${icon('ChevronRight',16)}</button>`:''}
      ${kin(a.id).length?`<button class="lr-travel lr-branch" data-lore="family-${a.id}">${icon('Network',17)}Family tree${icon('ChevronRight',16)}</button>`:''}
      ${nav}
      ${a.illustrationAlt&&(a.shelf==='Characters'||a.shelf==='Events')&&anchor&&!altImage?mapFor(anchor):''}
      ${image&&(a.place||storyRoute)?mapFor(a,storyRoute):''}
      ${a.place?areaGuide(a,links):''}
      ${a.profile?travel(links.profile(a.id),'Character guide','PersonStanding'):''}
      ${route?travel(links.atlas('route='+route.id),'Follow the journey','Route'):''}
      ${storyRoute?itinerary(storyRoute,links):''}
      ${relations?`<div class="lr-bonds"><h3>Connections</h3>${relations}</div>`:''}
      ${journeys(a,links)}
    </aside>
    <div class="lr-story">
      ${storyText(a)}${note}
      ${sameDay.length?`<section class="lr-chronicle"><h3>On the same day</h3>${sameDay.map(compactEvent).join('')}</section>`:''}
      ${timeline.length?`<section class="lr-chronicle"><h3>In the timeline</h3>${timeline.slice(0,4).map(compactEvent).join('')}
        ${timeline.length>4?`<details><summary>${timeline.length-4} more events</summary>${timeline.slice(4).map(compactEvent).join('')}</details>`:''}</section>`:''}
      ${items}
      <section class="lr-reading"><h3>Where to read</h3>
        ${a.refs.map((key,i)=>citationButton(key,i+1)).join('')}${credit}
      </section>
    </div>
  </article>`
}

export function chapterPage(source:Citation,reading?:Entry){
  const key=source.key
  const list=mentions.get(key)??[]
  const sections=bookSections(source.book)
  const at=sections.indexOf(source)
  const before=sections[at-1],after=sections[at+1]
  const context=reading?.refs.includes(key)?[
    ...reading.text.filter(p=>p.sources.includes(key)).map(p=>`<p>${stitch(p.body)}</p>`),
    ...reading.facts?.filter(f=>f.sources.includes(key)).map(f=>`<p><b>${esc(f.label)}</b> · ${stitch(f.value)}</p>`)??[]
  ]:[]
  return `<div class="lr-directory lr-chapter">
    <div class="lr-overline">${esc(source.book)} · ${esc(source.part)}</div>
    <h2 tabindex="-1">${esc(source.title)}</h2>
    <p class="lr-lead">${stitch(chapterNotes[key])}</p>
    <div class="lr-chapter-links"><button class="lr-chip" data-lore="books">${icon('BookOpen',16)}All sources</button>
    <button data-lr="listen" title="Read with the Archivist" class="lr-chip" aria-pressed="false">${icon('Volume2',16)}Read to me</button>
    <button data-lr="copy" class="lr-chip">${icon('Share2',16)}Copy link</button>
    </div>
    ${context.length?`<details class="lr-context"><summary>Cited in ${esc(reading!.name)}</summary>${context.join('')}
      <button data-lr="back" class="lr-chip">${icon('ChevronLeft',16)}Return to the entry</button></details>`:''}
    ${before||after?`<nav class="lr-chapter-nav" aria-label="Adjacent readings">
      ${before?`<button data-lore="chapter-${before.key}">${icon('ChevronLeft',16)}<span><small>Previous</small>${esc(before.title)}</span></button>`:''}
      ${after?`<button class="lr-next" data-lore="chapter-${after.key}"><span><small>Next</small>${esc(after.title)}</span>${icon('ChevronRight',16)}</button>`:''}</nav>`:''}
    <div class="lr-tally">${list.length+(list.length===1?' entry':' entries')} citing this source</div>
    ${shelves.flatMap(s=>{
      const matches=list.filter(a=>a.shelf===s)
      return matches.length?[`<h3>${shelfName(s)}</h3><div class="lr-grid">${matches.map(e=>card(e)).join('')}</div>`]:[]
    }).join('')}</div>`
}
