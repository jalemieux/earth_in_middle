// A compact illustrated edition of the atlas for the single-file guide.
import { articles } from '../lore/library'
import { picture } from '../lore/presentation'
import { routeEndpoints, routes, type BookRoute } from '../world/routes'
import { getPlace, metadata, type Location } from '../world/catalog'
import { art, atlasLink, fullAtlasLink, hasFullAtlas } from './art'
import { scenes } from './comparisons'
import { listenButton } from './detail'
import { portrait } from './gallery'
import { icon } from './icons'
import { profiles } from './profiles'
import { peopleAt } from './places'

function landscape(p: Location) {
  return `<img src="${picture(p.id)}" width="760" height="331" alt="">`
}

// Plot the boat leg at one scale for both stops. The banks are schematic.
function crossing(route: BookRoute, current: Location) {
  const [origin, leg] = route.stops
  const start = origin.place
  const end = leg.place
  const scale = 186 / (end.x - start.x)
  const x = (p: { x: number; z: number }) => Math.round(117 + (p.x - start.x) * scale)
  const y = (p: { x: number; z: number }) => Math.round(88 + (p.z - start.z) * scale)
  const points = leg.line.map(p => x(p) + ',' + y(p)).join(' ')
  const marker = (place: Location, labelX: number) => {
    const active = current.id === place.id
    return `<g transform="translate(${x(place)},${y(place)})">
      <circle r="${active ? 12 : 6}" fill="${active ? '#992d15' : '#163435'}" stroke="#fff1b4" stroke-width="3"/>
      ${active ? '<circle r="4" fill="white"/>' : ''}
      <text x="${labelX - x(place)}" y="34">${place.name}</text>
      ${active ? `<text x="${labelX - x(place)}" y="57" class="here">You are here</text>` : ''}
    </g>`
  }
  return `<svg class="crossing" role="img" aria-label="Across Nen Hithoel from Parth Galen to Amon Lhaw. You are at ${current.name}." viewBox="0 0 420 198">
    <rect width="420" height="198" fill="#265966"/>
    <path fill="#425938" stroke="#a6a16d" stroke-width="3" d="M-4 -4H153 Q144 42 117 88 T129 202H-4Z M424 -4H271 Q261 55 303 ${y(end)} T283 202H424Z"/>
    <text x="210" y="37">Nen Hithoel</text>
    <polyline points="${points}" stroke="#ffdf72" stroke-dasharray="7 7" stroke-width="4"/>
    ${marker(start, 82)}
    ${marker(end, 338)}
  </svg>`
}

function map(p: Location, journey?: BookRoute, km = 0) {
  const detail = journey?.id === 'frodo-and-sam' && (p.id === 'parth-galen' || p.id === 'amon-lhaw')
    ? crossing(journey, p) : ''
  const route = journey?.line.map(p => Math.round(p.x) + ',' + Math.round(p.z)).join(' ')
  const target = journey ? 'route=' + journey.id + '&at=' + km : 'place=' + p.id
  const regions = ['the-shire', 'eriador', 'mirkwood', 'gondor', 'rohan', 'mordor']
    .map(id => getPlace('region-' + id)).filter(r => Math.abs(r.x - p.x) > 340 || Math.abs(r.z - p.z) > 175)
  return `<figure class="pocket-map">
    ${detail || `<svg role="img" aria-label="${p.name} on the map of Middle-earth" viewBox="370 1210 2800 1950">
      <image href="${art('/guide/map.webp')}" x="370" y="1210" width="2800" height="1950" preserveAspectRatio="none"/>
      ${regions.map(r => `<text x="${r.x}" y="${r.z}">${r.name}</text>`).join('')}
      ${route ? `<polyline points="${route}" stroke="#382823" stroke-width="33"/>
        <polyline points="${route}" stroke="#ffdf72" stroke-width="17"/>` : ''}
      <g transform="translate(${p.x},${p.z})">
        <circle r="92" fill="#ffeaca66"/><circle r="51" stroke="#fff0b2" stroke-width="18" fill="#8e2d17"/>
        <circle r="16" fill="white"/>
      </g>
    </svg>`}
    ${hasFullAtlas ? `<a class="outline map-3d" href="${fullAtlasLink(target)}">${icon('Map', 19)}
      ${journey ? 'Follow this journey in 3D' : 'Visit in 3D'} ${icon('ArrowRight', 17)}</a>` : ''}
    ${detail ? '<figcaption>Crossing route with simplified shores</figcaption>' : `<figcaption>Atlas relief adapted from ${metadata.terrain.credit}
      <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener noreferrer">License</a>
    </figcaption>`}
  </figure>`
}

function connections(place: Location) {
  const people = peopleAt(place.id)
  if (!people.length) return ''
  return `<div class="locals">${people.map(p =>
    `<a class="friend" href="#character=${p.id}">${portrait(p, true)}<span>${p.name}</span>${icon('ChevronRight', 16)}</a>`
  ).join('')}</div>`
}

function visit(place: Location) {
  return `<div class="pocket-spread">
    <section class="postcard" data-reading-id="visit-${place.id}">
      ${picture(place.id)?landscape(place):''}
      <div class="map-tools"><div class="kicker">${icon('MapPin', 18)} ${place.region ?? 'Middle-earth'}</div>${listenButton()}</div>
      <h1 data-read>${place.name}</h1>
      <p data-read>${place.description}</p>
      ${articles.has(place.id)?`<button class="lr-bio-link" data-lore="${place.id}">${icon('BookOpenText',17)} Read the lore ${icon('ArrowRight',16)}</button>`:''}
      ${connections(place)}
    </section>
    ${map(place)}
  </div>`
}

function journeyPage(route: BookRoute, step: number, illustrated: Set<string>) {
  const { stops } = route
  const at = stops[step] ? step : 0
  const stop = stops[at]
  const place = stop.place
  const stopLink = (n: number) => atlasLink('route=' + route.id + '&step=' + n)
  return `<div class="pocket-spread travel">
    <section>
      <div class="journey-title">
        <div class="kicker">${icon('Route', 19)} ${route.book} <i></i></div>
        <h1>${route.name}</h1>
      </div>
      <p class="journey-intro">${route.description}</p>
      <button class="lr-bio-link" data-lore="journey-${route.id}">${icon('BookOpenText',17)} Read the journey ${icon('ArrowRight',16)}</button>
      <div class="stop" data-reading-id="stop-${route.id}.${at}">
        <div class="map-tools"><div class="kicker">Stop ${at + 1} of ${stops.length}</div>${listenButton()}</div>
        <h2 data-read tabindex="-1">${place.name}</h2><p data-read>${stop.note}</p>
        ${articles.has(place.id)?`<button class="lr-bio-link" data-lore="${place.id}">${icon('BookOpenText',17)} Read the lore</button>`:''}
        <div class="actions">
          ${at > 0 ? `<a data-stop class="outline" href="${stopLink(at - 1)}">${icon('ArrowLeft')} Back</a>` : ''}
          ${at + 1 < stops.length
            ? `<a data-stop class="gold" href="${stopLink(at + 1)}">Next stop ${icon('ArrowRight')}</a>`
            : `<a data-stop class="gold" href="${stopLink(0)}">${icon('RotateCcw')} Start again</a>`}
        </div>
      </div>
      ${connections(place)}
      ${illustrated.has(place.id) ? `<a class="place" href="${atlasLink('place=' + place.id)}">
        ${landscape(place)}<span class="visit-place">${icon('MapPin', 19)} Visit ${place.name}</span>${icon('ChevronRight', 19)}</a>` : ''}
    </section>
    ${map(place, route, stop.total)}
  </div>`
}

export function atlasPage(params: URLSearchParams) {
  const illustrated = new Set([...profiles.map(p => p.place), ...scenes.map(s => s.place), 'mount-doom', 'region-the-shire'])
  const placeId = params.get('place') ?? ''
  const place = illustrated.has(placeId) ? getPlace(placeId) : articles.get(placeId)?.place
  const route = routes.find(r => r.id === params.get('route'))
  const journeys = !!route || params.has('journeys')
  const tabs = `<nav class="map-tabs" aria-label="Browse the atlas">
    <a class="topic" href="#atlas"${journeys ? '' : ' aria-current="page"'}>${icon('MapPin')} Places</a>
    <a class="topic" href="#atlas&journeys"${journeys ? ' aria-current="page"' : ''}>${icon('Route')} Journeys</a>
  </nav>`
  const title = route?.name ?? place?.name ?? (journeys ? 'Journeys' : 'Story places')
  let body: string
  const step = Number(params.get('step'))
  const setting = route ? (route.stops[step] ?? route.stops[0]).place.id : place?.id
  if (route) body = journeyPage(route, step, illustrated)
  else if (place) body = visit(place)
  else if (journeys) body = `<h1>${title}</h1><div class="journey-list">${routes.map(r =>
    `<a class="friend" href="${atlasLink('route=' + r.id)}">${icon('Route', 24)}
      <span>${r.name}<small>${routeEndpoints(r)}</small><small>${r.book} · ${r.stops.length} stops</small></span>${icon('ChevronRight')}</a>`
    ).join('')}</div>`
  else body = `<h1>${title}</h1><div class="lr-extra-links">
      <button data-lore="places">${icon('MapPin',17)} All places</button>
      <button data-lore="regions">${icon('Mountain',17)} Regions</button>
      <button data-lore="landmarks">${icon('House',17)} Landmarks</button>
    </div><div class="place-list">${[...illustrated].map(getPlace).map(p =>
    `<a class="place" href="${atlasLink('place=' + p.id)}">${landscape(p)}
      <div><h2>${p.name}</h2><p>${peopleAt(p.id).map(c => c.name).join(' · ')}</p></div>${icon('ChevronRight')}</a>`
    ).join('')}</div>`
  const back = route ? '#atlas&journeys' : place ? '#atlas' : '#characters'
  return { title, place: setting, content: `<section class="wrap pocket"><div class="page-nav">
    <a href="${back}" class="back">${icon('ArrowLeft')} Back</a>${tabs}
    </div>${body}</section>` }
}
