import { art, atlasLink, fullAtlasLink, hasFullAtlas } from './art'
import { escapeHTML as esc } from '../ui/icons'
import { comparisonLink, groups, matches, openingPair, person, spotlights, suggestedPair, type Group, type Page, type Pair } from './catalog'
import { icon } from './icons'
import { profiles, type Profile } from './profiles'
import { byShelf, lookup } from '../lore/library'

const biographies = byShelf('Characters')

export function furtherReading(pool: Profile[], { query, group }: Filters) {
  if (pool !== profiles || !query.trim() || group !== groups[0]) return []
  const visible = new Set(matches(pool, group, query).map(p => p.id))
  return lookup(query, biographies, true).filter(a => !visible.has(a.id))
}

// The header menus and the welcome page list the same sections.
export function loreSections() {
  const shelf = (name: string, label: string) => `<a href="#lore=library" data-lore="library" data-lore-shelf="${name}">${label}</a>`
  const reading = (id: string, label: string) => `<a href="#lore=${id}" data-lore="${id}">${label}</a>`
  return `<a href="#characters">Characters</a>${shelf('Places', 'Places')}${shelf('Peoples', 'Races')}` +
    reading('families', 'Family trees') + reading('timeline', 'Timeline') + reading('books', 'By book')
}

// The offline guide has one illustrated map in place of the 3D destinations.
export function atlasSections() {
  const link = (target: string, label: string) => `<a href="${hasFullAtlas ? fullAtlasLink(target) : atlasLink()}">${label}</a>`
  return link('route=all', 'Book journeys') + link('places', 'Visit places')
}

export function header(page: Page, pair: Pair) {
  const compare = page.type === 'profile' && page.profile !== pair.left && page.profile !== pair.right
    ? suggestedPair(page.profile) : pair
  const active = (name: string) => (page.type === name || (page.type === 'profile' && name === 'characters')) ? ' aria-current="page"' : ''
  const atlasTitle = hasFullAtlas ? '3D Atlas' : 'World atlas'
  return `<div class="wrap mast">
    <a class="brand" href="#welcome" aria-label="Middle-earth home"${active('welcome')}><img src="${art('/mountains.svg')}" width="54" height="42" alt="">Middle-earth</a>
    <nav aria-label="Guide">
      <details class="menu" name="mast-menu">
        <summary>${icon('Map', 20)} Atlas ${icon('ChevronDown', 15)}</summary>
        <div>${atlasSections()}${hasFullAtlas ? `<a href="${fullAtlasLink('directions')}">Plan your own journey</a>` : ''}</div>
      </details>
      <details class="menu" name="mast-menu">
        <summary${['characters', 'profile', 'compare', 'favorites'].includes(page.type) ? ' aria-current="true"' : ''}>${icon('ScrollText', 20)} Lore ${icon('ChevronDown', 15)}</summary>
        <div>
          <a href="#lore=library" data-lore="library">All lore</a>
          ${loreSections().replace('href="#characters"', 'href="#characters"' + active('characters'))}
          <a href="${comparisonLink(compare)}"${active('compare')}>1 vs 1</a>
          <a href="#favorites"${active('favorites')}>Favorites</a>
        </div>
      </details>
    </nav>
    <div class="mast-tools">
      <a class="atlas-link" aria-label="${atlasTitle}" href="${fullAtlasLink()}"${hasFullAtlas ? '' : active('atlas')}>${icon('Map', 19)} <span>${atlasTitle}</span> ${icon('ArrowUpRight', 15)}</a>
    </div>
  </div>`
}

export function heart(p: Profile, favorites: Set<string>) {
  const saved = favorites.has(p.id)
  const label = saved ? 'Remove ' + p.name + ' from favorites' : 'Add ' + p.name + ' to favorites'
  return `<button class="heart" data-action="favorite:${p.id}" aria-label="${label}" title="${label}" aria-pressed="${saved}">${icon('Heart', 20)}</button>`
}

export function portrait(p: Profile, eager = false) {
  return `<img alt="" width="560" height="700" src="${art('/guide/portraits/' + p.id + '.webp')}"${eager ? '' : ' loading="lazy"'}>`
}

export function spotlight(n: number) {
  const { person: p, intro, rival } = spotlights[n]
  const compare = comparisonLink(openingPair(p, person(rival)))
  return `<img class="panorama" src="${art('/guide/spots/' + p.id + '.webp')}" fetchpriority="high" width="2172" height="724" alt="">
    <div class="wrap feature">
      <div class="feature-text" aria-live="polite" aria-atomic="true">
        <div class="kicker">${icon('Sparkles', 19)} Featured character <i></i></div>
        <h1>${p.heading}</h1>
        <p>${intro}</p>
        <div class="actions">
          <a class="gold" href="#character=${p.id}">Meet ${p.name} ${icon('ArrowRight', 20)}</a>
          <a class="outline" href="${compare}">${icon('Swords', 21)} Who would win?</a>
        </div>
      </div>
      <div class="spot-controls" role="group" aria-label="Featured characters">
        <button data-action="spot:prev" aria-label="Previous featured character">${icon('ChevronLeft', 20)}</button>
        ${spotlights.map((entry, i) => `<button class="dot" data-action="spot:${i}" aria-label="Feature ${entry.person.name}" aria-pressed="${n === i}"><i></i></button>`).join('')}
        <button data-action="spot:next" aria-label="Next featured character">${icon('ChevronRight', 20)}</button>
      </div>
    </div>`
}

export type Filters = { group: Group, query: string }
export const resetFilters = (): Filters => ({ group: groups[0], query: '' })

function search({ query }: Filters) {
  return `<div class="find">
    ${icon('Search', 19)}
    <input type="search" value="${esc(query)}" placeholder="Name or power" aria-label="Search characters by name, power or place" autocomplete="off" spellcheck="false">
    <button data-action="clear" aria-label="Clear search"${query ? '' : ' hidden'}>${icon('X', 17)}</button>
  </div>`
}

function chips(filters: Filters) {
  return `<div class="chips" role="group" aria-label="Character groups">${groups.map((g, i) =>
    `<button data-action="filter:${i}" aria-pressed="${g === filters.group}">${g.icon ? icon(g.icon, 17) : ''}${g.label}</button>`).join('')}</div>`
}

export function results(pool: Profile[], filters: Filters, favorites: Set<string>, choosing: boolean) {
  const people = matches(pool, filters.group, filters.query)
  const more = choosing ? [] : furtherReading(pool, filters)
  const count = people.length + more.length
  const label = count + (count === 1 ? ' character' : ' characters')
  const stories = more.length ? `<div class="lr-extra-people">
    <h3>In the lore library</h3>
    <div>${more.slice(0, 9).map(a => `<button data-lore="${a.id}">${icon('BookOpen', 20)}
      <span>${esc(a.name)}<small>${esc(a.kind)}</small></span>${icon('ChevronRight', 17)}</button>`).join('')}</div>
    ${more.length > 9 ? `<button class="outline" data-lore="library" data-lore-shelf="Characters" data-lore-query="${esc(filters.query)}">See all matches ${icon('ArrowRight', 16)}</button>` : ''}
  </div>` : ''
  return `<span class="sr-only" role="status">${label}</span>` + (people.length ? `<div class="portraits${!choosing && filters.query.trim() ? ' matches' : ''}">
    ${people.map((p, i) => {
      const content = `${portrait(p, i < 6)}<span class="name">${p.name}<small>${p.kind}</small></span>`
      return choosing
        ? `<button class="portrait" data-action="choose:${p.id}">${content}</button>`
        : `<article class="card"><a class="portrait" href="#character=${p.id}">${content}</a>${heart(p, favorites)}</article>`
    }).join('')}
  </div>` : count ? '' : `<div class="empty">
    ${icon('Search', 32)}<h3>No characters found</h3><p>Try another name or group.</p>
    <button class="outline" data-action="reset">Show all</button>
  </div>`) + stories
}

export function gallery(pool: Profile[], filters: Filters, favorites: Set<string>, isFavorites: boolean, spot: number) {
  const title = isFavorites ? 'My favorites' : 'Explore characters'
  if (!pool.length) {
    return `<section class="wrap empty no-favorites">
      ${icon('Heart', 46)}<h1>My favorites</h1><p>Tap the heart on a character to keep them here.</p>
      <a class="gold" href="#characters">Explore characters ${icon('ArrowRight')}</a></section>`
  }
  const heading = isFavorites ? 'h1' : 'h2'
  const label = icon('Swords') + ' Compare favorites'
  const compareFavorites = pool.length === 2
    ? `<a class="gold favorite-pair" href="${comparisonLink(openingPair(pool[0], pool[1]))}">${label}</a>`
    : `<button class="gold favorite-pair" data-action="pick-favorites" aria-haspopup="dialog">${label}</button>`
  return `${isFavorites ? '' : `<section class="spotlight" aria-label="Character spotlight">${spotlight(spot)}</section>`}
    <section class="wrap library${isFavorites ? ' favorites' : ''}" aria-label="${title}">
      <div class="toolbar">
        <${heading}>${title}<span class="count">${matches(pool, filters.group, filters.query).length + furtherReading(pool, filters).length}</span></${heading}>
        ${isFavorites && pool.length >= 2 ? compareFavorites : ''}
        ${search(filters)}
      </div>
      ${chips(filters)}
      ${isFavorites ? '' : `<div class="lr-extra-links">
        <button data-lore="library" data-lore-shelf="Characters">${icon('BookOpen', 17)} All ${biographies.length} biographies</button>
        <button data-lore="families">${icon('UsersRound', 17)} Family trees</button>
      </div>`}
      <div class="results">${results(pool, filters, favorites, false)}</div>
    </section>`
}

export function picker(pool: Profile[], filters: Filters, favorites: Set<string>, savedOnly: boolean, rival?: Profile) {
  const compact = savedOnly && pool.length <= 8
  const title = rival ? `Who will face ${rival.heading.startsWith('The ') ? 'the ' : ''}${rival.name}?` : 'Pick your first favorite'
  return `<section class="library${compact ? ' shortlist' : ''}">
    <div class="picker-head">
      ${savedOnly && rival ? `<button class="round" data-action="pick-favorites" aria-label="Choose a different first favorite">${icon('ArrowLeft', 20)}</button>` : ''}
      <h2 id="picker-title" tabindex="-1">${title}</h2>
      <button class="round" data-action="close" aria-label="Close character picker" autofocus>${icon('X', 23)}</button>
    </div>
    ${compact ? '' : search(filters) + chips(filters)}
    <div class="results">${results(pool, filters, favorites, true)}</div>
  </section>`
}
