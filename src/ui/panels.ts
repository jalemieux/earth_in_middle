import { articles, type Entry } from '../lore/library'
import { supportsLife } from '../world/community'
import { interiors,siteFor } from '../world/interiors'
import type { Inspection } from './inspection'
import { viewsAt } from '../world/viewpoints'
import { getPlace, places, regions, journeys, type Location, regionAt, type Way } from '../world/catalog'
import { length } from '../world/math'
import { paths, profile } from '../world/paths'
import { review } from '../world/planning'
import { details, type DetailKind } from '../world/details'
import { planSite } from '../world/settlement'
import { buildSites, type Patch } from '../world/refinement'
import { type World } from '../world/terrain'
import { type Pin } from '../view/annotations'
import { type Layers } from '../view/options'
import { button, icon, kindIcon, escapeHTML as esc, type Icon } from './icons'
import { type Stored } from './store'
import { coordinates, elevation, formatDistance } from './units'
import { peopleAt } from '../guide/places'
import { sharedAtlas } from './shared-atlas'

export const featured=['hobbiton','rivendell','minas-tirith','mount-doom','moria','edoras','isengard','caras-galadhon','erebor','bree','grey-havens','barad-dur','lake-town','pelargir','rauros']
export function title(name:string,pre='',close='close') {
  return `<div class="panel-title"><div>${pre?`<div class="eyebrow">${esc(pre)}</div>`:''}<h2>${esc(name)}</h2></div>${button(close,'X','Close panel','','round')}</div>`
}
export function note(text:string) { return `<p class="note">${esc(text)}</p>` }
export function roundIcon(i:Icon) {return `<i class="medal">${icon(i,17)}</i>`}
export function row(p:Location,action='choose',sub?:string,last:Icon='ChevronRight') {
  return `<button class="row" data-action="${action}:${p.id}">${roundIcon(kindIcon(p.kind))}<span>${esc(p.name)}
    <small>${esc(sub??[p.kind,p.region].filter(Boolean).join(' · '))}</small></span>${icon(last,15)}</button>`
}
export function tabs(names:string[],tab:string,prefix='tab') {
  return `<div class="tabs">${names.map(t=>`<button class="${tab===t?'on':''}" aria-pressed="${tab===t}" data-action="${prefix}:${t}">${esc(t)}</button>`).join('')}</div>`
}
export function art(p:Location) {
  return `<div aria-hidden="true" class="landscape-shot" style="background-image:url('/views/${p.id}.webp'),url('/world/index.webp')"></div>`
}
export function searchRows(results:Location[],q:string,measuring:boolean,readings:Entry[]=[]) {
  const label=measuring?'Add a waypoint':!q?'Suggested destinations':'Search results'
  const atlas=results.map((p,i)=>row(p,'choose',undefined,measuring?'Plus':'ArrowUpRight')
    .replace('<button ',`<button id="result-${i}" role="option" aria-selected="false" `)).join('')
  const books=readings.map((a,i)=>`<button class="row" id="result-${results.length+i}" role="option" aria-selected="false" data-lore="${a.id}">
      ${roundIcon('BookOpen')}<span>${esc(a.name)}<small>${esc(a.kind)} · Lore</small></span>${icon('ChevronRight',15)}</button>`).join('')
  return `<div class="eyebrow">${label}</div>`+(atlas+books||note('Try a place, a river or a name.')+
    (measuring?'':'<button class="row" data-lore="library">Search the lore library</button>'))
}
export function placeConditions(p:Location,world:World,layers:Layers) {
  const h=world.height(p.x,p.z)
  const env=world.environment(p.x,p.z,h)
  const sub=p.id.startsWith('site-') ? env.biome : p.region&&p.region!==p.name ? p.region : p.kind
  const facts=`<div><small>Elevation</small><strong>${h<=0?'Water level':elevation(h,layers.miles)}</strong></div>
      <div><small>Terrain</small><strong>${esc(env.biome)}</strong></div>
      <div><small>Climate</small><strong>${env.celsius}°C</strong></div>`
  return {sub,facts}
}
export function placeDetails(p:Location,world:World,saved:boolean,layers:Layers) {
  const interior=interiors[p.id]
  const site=world.sites.find(s=>s.id===p.id&&s.place)
  const watching=site&&supportsLife(planSite(site))
  const views=viewsAt(p.id)
  const locals=peopleAt(p.id)
  const record=articles.get(p.id)
  const {sub,facts}=placeConditions(p,world,layers)
  const selected=featured.includes(p.id)||p.id==='bag-end'
  const patch=world.patches.find(v=>v.id===siteFor(p.id))
  const change=(patch?.detail??0)>=3?'View saved detail':patch?'Add more detail':'Add detail'
  const way=paths.find(w=>w.id===p.id)
  return `<div class="place-head ${selected?'has-art':''}">
    ${selected?art(p):''}
    <div class="row-actions">${button('save','Bookmark',saved?'Remove from saved':'Save place','',saved?'round on':'round')}${button('share','Share2','Copy view link','','round')}${button('close','X','Close place','','round')}</div>
    <div class="place-heading"><div class="eyebrow">${esc(sub)}</div><h2>${esc(p.name)}</h2></div>
  </div>
  <div class="panel-body details">
    ${way?`<p class="lore">${formatDistance(length(way.points),layers.miles,true)} along the mapped ${way.category==='river'?'river course':'road'}.</p>`:p.description?`<p class="lore">${esc(p.description)}</p>`:''}
    ${record?`<div class="lr-panel-actions"><button class="lr-panel-link" data-lore="${record.id}">${icon('BookOpen',18)}
      <span>Read the lore<small>${esc(record.text[1]?.heading??record.kind)} · ${record.refs.length} ${record.refs.length===1?'source':'sources'}</small></span>${icon('ChevronRight',16)}</button>
      <button class="lr-panel-play" data-read-lore="${record.id}" title="Listen to the Grey Wizard" aria-label="Read the lore of ${esc(p.name)} aloud">${icon('Volume2',19)}Listen</button></div>`:''}
    <div class="facts">${facts}</div>
    <div class="row-actions visits">
      ${button('visit','ZoomIn',p.rx||way?'Show extent':'Visit '+p.name,p.rx||way?'View on map':'Visit','primary')}
      ${button('fly-here','Navigation','Fly here','Fly','outlined')}
      ${button('walk-here','Footprints','Walk here','Walk','outlined')}
    </div>
    ${p.id==='minas-tirith'||p.id==='court-of-the-fountain'?button('citadel-route','Route','Show the ascent through all seven gates','Route to the White Tree','text-action'):''}
    ${siteFor(p.id)==='minas-tirith'?button('hallows-route','Route','Follow the way from the court through Fen Hollen','Route to the Hallows','text-action'):''}
    ${siteFor(p.id)==='caras-galadhon'?button('flet-route','Route','Climb the great mallorn to the High Flet','Route to the High Flet','text-action'):''}
    ${siteFor(p.id)==='erebor'?button('erebor-route','Route','Walk from the Front Gate up the stone stair','Route to the Great Chamber','text-action'):''}
    ${siteFor(p.id)==='moria'?button('archive-route','Route','Walk through the north door to the Chamber of Mazarbul','Route to Balin’s Tomb','text-action'):''}
    ${siteFor(p.id)==='edoras'?button('golden-route','Route','Walk the Barrowfield to Meduseld','Route to the Golden Hall','text-action'):''}
    ${interior?button('inside','House','Enter '+interior.title,'Enter '+interior.title,'text-action'):''}
    ${watching?button('life-watch','PersonStanding','Follow one of the local residents','Watch daily life','text-action'):''}
    ${way?button('follow-way','Route','Show the entire '+p.kind+' and its length','Trace the full '+p.kind,'text-action'):''}
    <div class="row-actions place-directions">
      ${button('directions-from','Route','Directions from here','From here','outlined',16)}
      ${button('directions-to','MapPin','Directions to here','To here','outlined',16)}
    </div>
    <button data-action="refine" class="text-action detail-action">${icon('Sparkles',18)}
      <span>${change}<small>${(patch?.detail??0)>=3?'Compare with the original landscape':'Preview a more detailed scene automatically'}</small></span>${icon('ChevronRight',16)}</button>
    ${views.length?`<section class="view-links"><div class="eyebrow">Look around</div>
      <div>${views.map(v=>`<button data-action="view:${v.id}"><img alt="" src="/views/view-${v.id}.webp"><span>${esc(v.name)}</span></button>`).join('')}</div></section>`:''}
    ${locals.length?`<nav class="locals" aria-label="Characters connected to this place">${locals.map(c=>
      `<a href="/characters.html#character=${c.id}"><img src="/guide/portraits/${c.id}.webp" width="30" height="30" alt="">${c.name}</a>`
    ).join('')}</nav>`:''}
    <div class="grid-location">${icon('Crosshair',14)}<span>${coordinates(p.x,p.z)}</span><small>km</small></div>
  </div>`
}
export function discovery(tab:string,prefs:Stored) {
  const nav=tabs(['Places','Journeys','Saved','Regions'],tab)
  let body=''
  if(tab==='Places') {
    body=`<button class="row lr-panel-link" data-lore="library">${icon('BookOpen',20)}
      <span>Lore library<small>Characters, history and places by chapter</small></span>${icon('ChevronRight',16)}</button>
      <a href="/characters.html" class="row character-guide">
        <img src="/guide/portraits/gandalf.webp" alt="" width="40" height="40">
        <span>Character guide<small>Discover powers and compare 1 vs 1</small></span>${icon('ChevronRight',16)}
      </a>
      <div class="cards">${featured.map(getPlace).map(p=>`<button data-action="feature:${p.id}" class="postcard">${art(p)}<span>${p.name}</span></button>`).join('')}</div>
      <div class="eyebrow list-title">All places</div>`+[...places,...regions].sort((a,b)=>a.name.localeCompare(b.name)).map(p=>row(p)).join('')
  } else if(tab==='Journeys') {
    body=`<button class="row book-link" data-action="books">${roundIcon('Route')}<span>Book routes<small>Compare paths and play the timeline</small></span>${icon('ChevronRight',15)}</button><div class="eyebrow list-title">Guided tours</div>`+journeys.map(j=>{
      const stops=j.stops.map(getPlace)
      return `<button class="journey-card" data-action="journey:${j.id}">
        <small>${icon('Route',15)} ${stops.length} stops · ${formatDistance(length(stops),prefs.layers.miles)}</small>
        <strong>${esc(j.name)}</strong><span>${esc(j.description)}</span></button>`
    }).join('')
  } else if(tab==='Saved') {
    body=prefs.saved.length?prefs.saved.map(({location:p})=>`<div class="saved-row">${row(p,'favorite','Saved view','ArrowUpRight')}${button('forget:'+p.id,'X','Remove '+p.name,'','round',15)}</div>`).join(''):
      `<div class="empty">${icon('Bookmark',30)}<h3>Save a view</h3>${note('Select a place or click the terrain, then use the bookmark to return to that view.')}</div>`
  } else if(tab==='Regions') {
    body=note('Choose a place and click Add detail. Compare the two views, then keep the version you like. Your changes appear here.')+
      `<div class="row-actions section">${button('refine-centre','Sparkles','Add detail at map centre','Add detail here','primary')}${button('import','Upload','Import region JSON','Import','outlined')}</div>`+
      prefs.patches.map(p=>`<div class="saved-row">${row({...p,rank:1,kind:'region',description:''},'revisit',p.radius+' km radius')}${button('export:'+p.id,'Download','Export region','','round')}${button('revert:'+p.id,'Trash2','Restore original region','','round')}</div>`).join('')
  }
  return title('Explore')+nav+`<div class="list discover">${body}</div>`
}
export function measurePanel(points:Pin[],world:World,layers:Layers,measuring:boolean,trace?:Way) {
  const data=profile(trace?.points??points,(x,z)=>world.height(x,z))
  const total=formatDistance(data.total,layers.miles,true)
  const high=data.samples.reduce((h,s)=>Math.max(h,s.height),0)
  const labels=trace?'':points.map((p,i)=>`<div><i>${i+1}</i><span>${esc(p.name??regionAt(p).name)}</span>${button('remove-point:'+i,'X','Remove waypoint '+(i+1),'','round',15)}</div>`).join('')
  const plot=data.samples.map(s=>(s.at/(data.total||1)*300).toFixed(2)+','+(64-60*s.height/Math.max(1,high)).toFixed(2)).join(' ')
  const hasLine=points.length>1
  return title(trace?.name??'Measure distance',trace?'Measured '+trace.category:'')+`<div class="panel-body">
    ${note(trace?'The ruler follows the mapped centreline. Elevations are estimated.':measuring?'Choose places on the map or use search to add points in order.':'Distances follow straight segments on the atlas grid. Elevations are estimated.')}
    <div class="measure-total"><span>${total}</span>${button('units','RotateCcw','Switch units',layers.miles?'km':'mi','subtle',13)}</div>
    ${hasLine?`<div class="profile"><div class="hint"><span>${trace?.category==='river'?'Water surface':'Terrain profile'}</span><span>Peak ${elevation(high,layers.miles)}</span></div>
    <svg viewBox="0 0 300 66" aria-label="Elevation profile">
      <defs><linearGradient id="rise" x2="0" y2="1"><stop stop-color="#efc97f" stop-opacity=".49"/><stop offset="100%" stop-color="#efc97f" stop-opacity=".02"/></linearGradient></defs>
      <path d="M0 15h300M0 40h300M0 64h300" stroke="#ffffff23"/>
      <polygon fill="url(#rise)" points="0,65 ${plot} 300,65"/><polyline points="${plot}" fill="none" stroke="#f3d18a" stroke-width="1.6"/></svg>
    <div class="hint"><span>Rise ${elevation(data.ascent,layers.miles)}</span><span>Fall ${elevation(data.descent,layers.miles)}</span></div></div>`:''}
    <div class="waypoint-list">${labels}</div>
    <div class="row-actions section">
      ${trace?button('clear','Ruler','Measure a new path','New path','primary'):` 
      ${button('undo','Undo2','Undo last point','Undo','outlined').replace('<button',points.length?'<button':'<button disabled')}
      ${button('clear','Trash2','Clear path','Clear','outlined').replace('<button',points.length?'<button':'<button disabled')}
      ${button('finish','Check',measuring?'Finish path':'Edit path',measuring?'Finish':'Edit','primary').replace('<button',hasLine?'<button':'<button disabled')}`}
    </div>
    ${hasLine?button('export-path','Download','Download the chosen waypoints','Export path','text-action'):points.length?'':button('earth','Earth','Compare scale','Compare with a country or state','text-action')}
  </div>`
}
const toggles:Partial<Record<keyof Layers,string>>={
  names:'Places & landmarks',regions:'Region names',rivers:'River courses',roads:'Roads & paths',
  contours:'Elevation contours',relief:'Exaggerate distant peaks',clouds:'Clouds',trees:'Vegetation',
  structures:'Buildings',people:'Inhabitants',motion:'Animate the world',miles:'Use miles & feet'
}
export function timeName(h:number) {
  const m=Math.round(h*60)%1440
  return String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0')
}
export function layersPanel(l:Layers) {
  return title('Map layers')+`<div class="panel-body">
    ${tabs(['Satellite','Elevation','Biomes'],['Satellite','Elevation','Biomes'][l.style],'style')}
    ${l.style===1?`<div class="ramp"></div><div class="hint"><span>0 m</span><span>1,400 m</span><span>4,000 m</span></div>`:''}
    ${l.style===2?`<div class="biomes">${['Forest','Meadow','Wetland','Steppe','Ash','Rock','Snow'].map((b,i)=>`<span><i style="background:#${['16503b','8ba257','387d79','d0a570','534849','85756e','e8ecf2'][i]}"></i>${b}</span>`).join('')}</div>`:''}
    <div class="time-control"><label for="daytime">${icon('Sun',16)}Time of day</label><output for="daytime">${timeName(l.hours)}</output>
    <input id="daytime" type="range" min="0" max="23.75" step=".25" value="${l.hours}" /></div>
    ${button('earth','Earth','Compare scale','Compare scale','text-action')}
    ${button('books','Route','Book routes','Book routes','text-action')}
    ${button('measure','Ruler','Draw a custom line','Draw a custom line','text-action')}
    ${Object.entries(toggles).map(([k,t],i)=>([0,6,11].includes(i)?'<hr>':'')+`<button data-action="toggle:${k}" role="switch" aria-checked="${l[k as keyof Layers]}" class="switch">${t}<i></i></button>`).join('')}
    <label class="select-line">Rendering quality<select id="quality">${[[.76,'Efficient'],[1,'Balanced'],[1.32,'High']].map(([v,s])=>`<option value="${v}" ${v===l.quality?'selected':''}>${s}</option>`).join('')}</select></label>
    ${button('reset-layers','RotateCcw','Restore layer defaults','Restore defaults','text-action')}
  </div>`
}
export function tourPanel(j:typeof journeys[number],stop:number,running:boolean,mi:boolean) {
  const places=j.stops.map(getPlace),p=places[stop]
  return title(j.name,'Journey · '+formatDistance(length(places),mi))+`<div class="panel-body">
    <div class="tour-stop"><small>Stop ${stop+1} of ${places.length}</small><h3>${p.name}</h3><p class="lore">${p.description}</p></div>
    <div class="row-actions section">
      ${button('prev','ChevronLeft','Previous stop','','outlined')}
      ${button('play',running?'Pause':'Play',running?'Pause':'Play journey',running?'Pause':'Play journey','primary')}
      ${button('next','ChevronRight','Next stop','','outlined')}
    </div>
    <div class="tour-list">${places.map((l,i)=>`<button data-action="stop:${i}" class="${stop===i?'here':''}"><span>${String(i+1).padStart(2,'0')}</span>${l.name}</button>`).join('')}</div>
    ${note('Legs show straight connections between stops. Historical paths and walking distances vary.')}
    ${button('all-tours','ChevronLeft','All journeys','All journeys','text-action')}
  </div>`
}
export function refinePanel(p:Patch,busy:boolean,exporting:boolean,world:World,before:boolean,saved:boolean,shots:Inspection[]=[],shot=-1,since=0,pass=0) {
  const heading=title(p.name,busy?'Adding detail':saved?'Saved region':'Detail preview')
  if(busy) return heading+`<div class="panel-body refine preparing" role="status">
    ${icon('LoaderCircle',22)}<div>${pass?'Adding detail · '+pass+' of 3':'Building the scene…'}${note('Checking the landscape and local architecture.')}</div>
  </div>`
  const report=review(world,p).review
  const site=buildSites([p]).find(s=>s.id===p.id)!
  const additions=details(planSite(site),report.biome==='Open water').filter(o=>saved||o.pass>since)
  const counts=new Map<DetailKind,number>()
  for(const a of additions)counts.set(a.kind,1+(counts.get(a.kind)??0))
  const count=(...keys:DetailKind[])=>keys.reduce((n,k)=>n+(counts.get(k)??0),0)
  const stats:[number,string,Icon][]=[
    [count('arbour'),count('arbour')===1?'garden arbour':'garden arbours','Trees'],
    [count('stall'),count('stall')===1?'market stall':'market stalls','House'],
    [count('workshop'),count('workshop')===1?'workshop':'workshops','House'],
    [count('fishrack'),count('fishrack')===1?'fish drying rack':'fish drying racks','Waves'],
    [count('garden','fern'),'planting beds and shrubs','Trees'],
    [count('lantern','brazier','standard'),'lanterns and braziers','Flame'],
    [count('bench','goods','trough'),'street and market details','House'],
    [count('deadwood'),'fallen trees','TreePine'],
    [count('boulder','basalt'),'rock formations','Mountain'],
    [count('buoy','mooring'),'floating markers','Waves']
  ]
  const changes=stats.filter(([n])=>n).map(([n,label,symbol])=>`<li>${icon(symbol,16)}<span>${n} ${label}</span></li>`).join('')
  const comparison=`<div class="tabs comparison" role="group" aria-label="Compare the same view">
    <button data-action="compare:before" class="${before?'on':''}" aria-pressed="${before}">Before</button>
    <button data-action="compare:after" class="${before?'':'on'}" aria-pressed="${!before}">After</button>
  </div>`
  return heading+`<div class="panel-body refine">
    ${comparison}
    ${shots.length?`<div class="see-change">
      ${shots.length>1?button('inspect:prev','ChevronLeft','Previous detail'):''}
      <button data-action="inspect:change"><small>${shot<0?'View details':(shot+1)+' / '+shots.length}</small>
        <span>${shot<0?'See what changed':esc(shots[shot].label)}</span></button>
      ${shots.length>1?button('inspect:next','ChevronRight','Next detail'):''}</div>`:''}
    <p class="compare-copy" role="status">${before?'Showing the previous landscape.':saved?'Showing your saved landscape.':'Showing the new landscape. Nothing saved yet.'}</p>
    ${!saved&&(p.detail??0)>0&&(p.detail??0)<3?button('finish-area','Sparkles','Add all remaining detail to this preview','Finish this area','text-action'):''}
    <div class="detail-overview">
      ${changes?`<ul class="detail-list">${changes}</ul>`:note('Local terrain, planting and settlement settings.')}
      ${report.warnings.filter(t=>!t.startsWith('Steep')).map(t=>note(t)).join('')}
      <div class="inspection">
        ${button('inspect:close','ZoomIn','See the whole site','Overview','subtle',15)}
        ${button('inspect:walk','Footprints','Explore the scene on foot','Walk','subtle',15)}
        ${button('inspect:area','Map','Show the affected area',p.radius+' km area','subtle',15)}
      </div>
    </div>
    <details class="region-files"><summary>${icon('Folder',16)}Region files and references${icon('ChevronDown',14)}</summary>
      ${report.checks.edgeDifferenceMM===0?note('Checked '+report.checks.edgeSamples+' points along the boundary. Elevations match the surrounding terrain within 1 mm.'):''}
      ${note(sharedAtlas ? 'Your changes stay in this browser. Download the region file to keep a copy.' : 'The region file stores the settings. The landscape ZIP covers the central 2 km with terrain, masks, plans and available building meshes.')}
      ${button('copy-region','Share2','Copy a link to this unsaved or saved preview','Copy preview link','text-action')}
      ${button('export-plan','Download','Save region settings','Download region file','text-action')}
      ${sharedAtlas ? '' : `<button class="text-action" data-action="bake" ${exporting?'disabled':''}>${icon(exporting?'LoaderCircle':'Mountain')}${exporting?'Preparing landscape…':'Download 3D landscape'}</button>`}
      ${report.sources.map(r=>`<p class="note">${esc(r.notes)} <a href="${r.url}" target="_blank" rel="noopener">${esc(getPlace(r.place).name)} ↗</a></p>`).join('')}
    </details>
  </div>
  <div class="region-choice">
    ${saved?`<div class="row-actions">${(p.detail??0)<3?button('refine','Sparkles','Add more detail','Add more detail','outlined'):''}${button('done-region','Check','Done','Done','primary')}</div>`:`
    <div class="row-actions">${button('discard','Undo2','Discard changes','Discard','outlined')}${button('publish','Check','Keep changes','Keep changes','primary')}</div>
    ${note('Save here and undo anytime in Explore → Regions.')}`}
  </div>`
}
export function helpPanel() {
  const keys=[['Drag','Pan the map or look around'],['Right drag','Rotate and tilt the map'],['Scroll','Zoom or adjust flight speed'],['W A S D','Move forward, left, back and right'],['Q E','Descend or climb in flight'],['↑ ↓ ← →','Look around'],['Shift','Move faster'],['1 2 3','Map, fly or walk'],['/','Search places and lore'],['O','Open the lore library'],['J','Show book routes'],['C','Compare countries and states'],['M','Plan walking directions'],['P','Play or pause music'],['L','Map layers'],['H','Return to the opening view'],['Esc','Close a panel or leave flight']]
  return title('Using the atlas','','close-help')+`<div class="panel-body">
    <p class="lore">Select a label to read about a place, or click anywhere on the land to visit it. Open Explore for guided journeys and saved regions.</p>
    <p class="note">In Directions, choose From and To by name or on the map. Drag pins to reroute. Tap the path and choose Walk here to follow the arrows. Press Auto-walk to follow them hands-free. Drag or use a movement key to take control. Close the panel to keep the route on the map. Use × on the route name to clear it.</p>
    <p class="note">Blue follows roads and trails. Gold dashes show estimated cross-country sections. Lavender shows passages and periwinkle shows boats. To draw a straight line, use Layers → Draw a custom line.</p>
    <p class="note">Select a place and scroll to Look around for close views. Use the arrows to switch views or tap the title to return to the place.</p>
    <p class="note">Compare scale places a real country or state over the map. Drag the shape, then choose Keep on map to plan a route across it. Choose its name to edit or × to remove it.</p>
    <p class="note">Press P for music. Open Music to follow the map, pick a track or mix in ambient sounds. Scenic tour pairs all seven tracks with a sequence of views. Tap to show controls. Press B to save the camera view in Explore → Saved. Use × to return to the map.</p>
    <p class="note">Select Watch daily life in a settlement, or tap a resident up close. Switch people with the arrows or choose Walk to join them.</p>
    <p class="note">Open Book routes to display several paths together. Select a party to follow its journey, or play the timeline after the Fellowship splits.</p><p class="note">Choose Add detail to preview local improvements. Finish this area adds all remaining detail. Compare Before and After from the same viewpoint. Keep changes saves the area in this browser. Open Explore → Regions to restore the original.</p>
    <div class="key-list">${keys.map(([k,h])=>`<div><span>${h}</span><kbd>${k}</kbd></div>`).join('')}</div>
    ${note('On a touch screen, drag to move and pinch to zoom. Use two fingers to rotate or tilt. In flight or on foot, drag to look and use the direction pad to travel.')}
    <details><summary>About this world & credits</summary>
      <p>Fan atlas of the late Third Age. Place names and geography belong to the world created by J. R. R. Tolkien. This independent interpretation is unaffiliated with the Tolkien Estate.</p>
      <p>The 4,000 km square grid uses east and south distances from its northwest corner. Distances follow the model. Temperatures, elevations, routes, buildings and remote lands are interpretive.</p>
      <p>Height source by <a href="https://github.com/therealJiko" target="_blank" rel="noopener">Pete Lewis</a> via <a href="https://github.com/bburns/Arda" target="_blank" rel="noopener">Arda</a>, <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a>. Based on ME-DEM by monks and Redrobes. Rescaled, tiled and shaded here. ME-GIS reference by monks, SeerBlue and Redrobes.</p>
      <p>Earth outlines from <a href="https://www.naturalearthdata.com/" target="_blank" rel="noopener">Natural Earth</a>. Dates and journeys follow the books with chronology cross-checked against <a href="https://tolkiengateway.net/wiki/Third_Age_3019" target="_blank" rel="noopener">Tolkien Gateway</a>. Materials from <a href="https://polyhaven.com/" target="_blank" rel="noopener">Poly Haven</a>.</p>
      <p>Unrecorded areas are imagined. The source grid is about 124 m at full resolution. Smaller features are generated from local seeds.</p>
    </details>
  </div>`
}
