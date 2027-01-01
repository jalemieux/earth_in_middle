import './style.css'
import { articles } from '../lore/library'
import { articleReading } from '../lore/spoken'
import { labelRecording } from './recordings'
import { profileReading } from './profileReading'
import { withoutReader } from '../lore/navigation'
import { LoreReader } from '../lore/reader'
import { guideLinks } from '../lore/presentation'
import { profiles, type Profile } from './profiles'
import { comparisonLink, favoritesFrom, firstPair, groups, matches, openingPair, pageFor, spotlights } from './catalog'
import { furtherReading, gallery, header, heart, picker, resetFilters, results, spotlight } from './gallery'
import { characterPage, comparisonPage } from './detail'
import { stopReading, prepareReading, readAloud, onReadingChange } from './read'
import { refreshSharing, welcomePage } from './welcome'
import { musicAt, setupMusic, quietForReading } from './music'
import { hasFullAtlas } from './art'

type AtlasPage = (params: URLSearchParams) => { title: string, content: string, place?: string }
let atlasPage: AtlasPage | undefined

const top = document.querySelector<HTMLElement>('#header')!
const main = document.querySelector<HTMLElement>('main')!
const dialog = document.querySelector<HTMLDialogElement>('#picker')!
const status = document.querySelector<HTMLElement>('.notice')!
const favoritesKey = 'middle-earth/guide/favorites/v1'

function loadFavorites() {
  try { return favoritesFrom(localStorage.getItem(favoritesKey)) }
  catch { return new Set<string>() }
}

let favorites = loadFavorites()
let page = pageFor(location.hash)
let pair = firstPair
let featured = 0
type Selection = { side: 'left' | 'right' } | { saved: true, first?: Profile }
let selection: Selection = { side: 'left' }
const filters = { characters: resetFilters(), favorites: resetFilters(), picker: resetFilters() }
let noticeTimer = 0

function notice(text: string) {
  clearTimeout(noticeTimer)
  status.textContent = text
  status.hidden = false
  noticeTimer = window.setTimeout(() => status.hidden = true, 3500)
}

function list() {
  if (dialog.open) return { entries: candidates(selection), filter: filters.picker, container: dialog }
  if (page.type === 'favorites') return { entries: profiles.filter(p => favorites.has(p.id)), filter: filters.favorites, container: main }
  return { entries: profiles, filter: filters.characters, container: main }
}

function candidates(choice?: Selection) {
  if (choice && 'saved' in choice) return profiles.filter(p => favorites.has(p.id) && p !== choice.first)
  return profiles.filter(p => p !== pair.left && p !== pair.right)
    .sort((a, b) => Number(favorites.has(b.id)) - Number(favorites.has(a.id)))
}

function render(hash = location.hash) {
  stopReading()
  if (dialog.open) dialog.close()
  page = pageFor(hash)
  if (page.type === 'compare') pair = page.pair
  top.innerHTML = header(page, pair)
  let title: string
  let place: string | undefined
  if (page.type === 'welcome') {
    title = 'Welcome'
    place = 'bag-end'
    main.innerHTML = welcomePage()
    void refreshSharing()
  } else if (atlasPage && page.type === 'atlas') {
    const atlas = atlasPage(new URLSearchParams(hash.slice(1)))
    title = atlas.title
    place = atlas.place
    main.innerHTML = atlas.content
  } else if (page.type === 'profile') {
    title = page.profile.heading
    place = page.profile.place
    const source = history.state?.source
    const back = source === 'favorites' ? { href: '#favorites', label: 'Favorites' }
      : source === 'welcome' ? { href: '#welcome', label: 'Welcome' }
      : source === 'atlas' ? { href: '#atlas', label: 'World atlas' }
      : source === 'compare' ? { href: comparisonLink(pair), label: '1 vs 1' }
      : { href: '#characters', label: 'All characters' }
    main.innerHTML = characterPage(page.profile, favorites, back)
  } else if (page.type === 'compare') {
    title = pair.left.name + ' vs ' + pair.right.name + ' · ' + pair.scene.label
    place = pair.scene.place
    main.innerHTML = comparisonPage(pair)
  } else {
    title = page.type === 'favorites' ? 'My favorites' : 'Character guide'
    const { entries, filter } = list()
    main.innerHTML = gallery(entries, filter, favorites, page.type === 'favorites', featured)
    labelMatches(main)
    const selected = main.querySelector<HTMLElement>('.chips [aria-pressed=true]')
    if (selected) selected.parentElement!.scrollLeft = selected.offsetLeft - selected.parentElement!.clientWidth / 2
  }
  const listen = main.querySelector<HTMLButtonElement>('[data-action="listen"]')
  if (listen) {
    const parts = [...main.querySelectorAll<HTMLElement>('[data-read]')].map(target => ({
      text: target.dataset.read || target.textContent!, target,
    }))
    const script = page.type === 'profile' ? 'guide-' + page.profile.id :
      page.type === 'welcome' ? (hasFullAtlas ? 'welcome' : 'welcome-offline') :
      page.type === 'compare' ? 'compare-' + [pair.left.id,pair.right.id,pair.scene.id].join('.') :
      main.querySelector<HTMLElement>('[data-reading-id]')?.dataset.readingId
    prepareReading(listen, parts, script)
  }
  document.title = title + ' · Middle-earth'
  musicAt(place)
}

function focusAction(name: string) {
  main.querySelector<HTMLElement>(`[data-action="${name}"]`)?.focus({ preventScroll: true })
}

function navigate(hash: string, keepY = false) {
  // Back to the gallery should skip the whole chain of connected profiles.
  const related = page.type === 'profile' && hash.startsWith('#character=')
  const source = related ? history.state?.source : page.type
  const depth = related ? (history.state?.depth ?? 0) + 1 : 1
  const y = keepY ? scrollY : 0
  history.replaceState({ ...history.state, scroll: scrollY }, '')
  history.pushState({ source, depth, scroll: y }, '', hash)
  render()
  main.focus({ preventScroll: true })
  window.scrollTo(0, y)
}

function labelMatches(container: HTMLElement) {
  for (const link of container.querySelectorAll<HTMLAnchorElement>('.matches .card a')) {
    const id = link.hash.slice('#character='.length)
    const profile = profiles.find(p => p.id === id)
    if (profile) labelRecording(link.querySelector('.name')!, 'guide-' + id, profileReading(profile))
  }
  for (const link of container.querySelectorAll<HTMLButtonElement>('.lr-extra-people div button[data-lore]')) {
    const article = articles.get(link.dataset.lore!)
    if (article) labelRecording(link.querySelector('span')!, article.id, articleReading(article))
  }
}

function filterResults() {
  const { entries, filter, container } = list()
  const target = container.querySelector<HTMLElement>('.results')!
  target.innerHTML = results(entries, filter, favorites, dialog.open)
  if (!dialog.open) labelMatches(target)
  const count = container.querySelector('.count')
  if (count) count.textContent = String(matches(entries, filter.group, filter.query).length + furtherReading(entries, filter).length)
  container.querySelectorAll('[data-action^="filter:"]').forEach((el, i) => {
    el.setAttribute('aria-pressed', String(filter.group === groups[i]))
  })
  container.querySelector<HTMLButtonElement>('[data-action="clear"]')!.hidden = !filter.query
}

function toggleFavorite(p: Profile, button: HTMLButtonElement) {
  if (favorites.has(p.id)) favorites.delete(p.id)
  else favorites.add(p.id)
  try { localStorage.setItem(favoritesKey, JSON.stringify([...favorites])) }
  catch { notice('Favorites will stay here until you close the page.') }
  if (page.type === 'favorites') {
    const index = [...main.querySelectorAll('button.heart')].indexOf(button)
    render()
    const hearts = main.querySelectorAll<HTMLButtonElement>('button.heart')
    const next = hearts[Math.min(index, hearts.length - 1)] ?? main.querySelector<HTMLElement>('.empty a, .empty button')
    next?.focus({ preventScroll: true })
  } else {
    button.outerHTML = heart(p, favorites)
    focusAction('favorite:' + p.id)
  }
}

function pick(choice: Selection) {
  stopReading()
  selection = choice
  filters.picker = resetFilters()
  const rival = 'saved' in choice ? choice.first : choice.side === 'left' ? pair.right : pair.left
  dialog.innerHTML = picker(candidates(choice), filters.picker, favorites, 'saved' in choice, rival)
  if (!dialog.open) dialog.showModal()
  dialog.querySelector<HTMLElement>('#picker-title')!.focus({ preventScroll: true })
  dialog.scrollTop = 0
}

function surprise() {
  const random = (pool: Profile[]) => pool[Math.floor(Math.random() * pool.length)]
  const left = random(candidates())
  const right = random(profiles.filter(entry => entry !== left && entry !== pair.right))
  navigate(comparisonLink({ ...pair, left, right }), true)
  focusAction('shuffle')
}

document.addEventListener('input', event => {
  const input = event.target
  if (!(input instanceof HTMLInputElement) || !input.matches('.library .find input[type="search"]')) return
  list().filter.query = input.value
  filterResults()
  if (!dialog.open && input.value.trim()) {
    main.querySelector('.results .portrait, .results .lr-extra-people div button')?.scrollIntoView({ block: 'nearest' })
  }
})

document.addEventListener('keydown', event => {
  if (event.key !== 'Enter' || event.isComposing) return
  if (!(event.target instanceof HTMLInputElement) || !event.target.matches('.library .find input[type="search"]')) return
  event.preventDefault()
  const people = list().container.querySelectorAll<HTMLElement>('.portrait, .lr-extra-people div button')
  if (people.length === 1) people[0].click()
  else people[0]?.focus()
})

// Header menus close on a choice, a click elsewhere or Escape. This runs before the
// lore reader takes the click.
window.addEventListener('click', event => {
  for (const menu of top.querySelectorAll<HTMLDetailsElement>('.menu[open]')) {
    const target = event.target as Element
    if (!menu.contains(target) || target.closest('a')) menu.open = false
  }
}, true)
top.addEventListener('keydown', event => {
  const menu = (event.target as Element).closest<HTMLDetailsElement>('.menu[open]')
  if (event.key !== 'Escape' || !menu) return
  menu.open = false
  menu.querySelector('summary')!.focus()
})

document.addEventListener('click', event => {
  if (event.defaultPrevented) return
  const element = event.target as Element
  if (element === dialog) {
    const rect = dialog.getBoundingClientRect()
    if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) dialog.close()
    return
  }
  const a = element.closest<HTMLAnchorElement>('a[href^="#"]')
  if (a) {
    if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey || event.button !== 0) return
    event.preventDefault()
    if (a.classList.contains('skip')) return main.focus()
    if (a.classList.contains('back') && history.state?.source && history.state.depth > 0) {
      history.go(-history.state.depth)
      return
    }
    if (atlasPage && a.hasAttribute('data-stop')) {
      history.replaceState(history.state, '', a.hash)
      render()
      const stop = main.querySelector<HTMLElement>('.stop')!
      stop.querySelector('h2')!.focus({ preventScroll: true })
      stop.scrollIntoView({ block: 'nearest' })
      return
    }
    if (a.dataset.scene) {
      const topic = a.classList.contains('topic')
      if (a.hash !== location.hash) navigate(a.hash, topic)
      else if (!topic) window.scrollTo(0, 0)
      main.querySelector<HTMLElement>(`.topic[aria-current]`)?.focus({ preventScroll: true })
      return
    }
    if (a.hash === location.hash) return window.scrollTo(0, 0)
    navigate(a.hash)
    return
  }
  const button = element.closest<HTMLButtonElement>('button[data-action]')
  if (!button) return
  const [action, arg] = button.dataset.action!.split(':')
  switch (action) {
    case 'join': main.querySelector<HTMLDialogElement>('#join')!.showModal(); break
    case 'spot': {
      const total = spotlights.length
      featured = arg === 'prev' ? (featured + total - 1) % total : arg === 'next' ? (featured + 1) % total : Number(arg)
      main.querySelector('.spotlight')!.innerHTML = spotlight(featured)
      focusAction('spot:' + arg)
      break
    }
    case 'filter':
      list().filter.group = groups[Number(arg)]
      button.scrollIntoView({ inline: 'nearest', block: 'nearest' })
      filterResults()
      break
    case 'reset':
    case 'clear': {
      const { container, filter } = list()
      if (action === 'reset') filter.group = groups[0]
      if (action === 'reset') container.querySelector('.chips')!.scrollLeft = 0
      const field = container.querySelector('input')!
      filter.query = field.value = ''
      field.focus()
      filterResults()
      break
    }
    case 'favorite': {
      const p = profiles.find(entry => entry.id === arg)
      if (p) toggleFavorite(p, button)
      break
    }
    case 'change': pick({ side: arg === 'left' ? 'left' : 'right' }); break
    case 'pick-favorites': pick({ saved: true }); break
    case 'close': dialog.close(); break
    case 'choose': {
      const p = candidates(selection).find(entry => entry.id === arg)
      if (!p) return
      if ('saved' in selection) {
        if (!selection.first) return pick({ saved: true, first: p })
        return navigate(comparisonLink(openingPair(selection.first, p)))
      }
      navigate(comparisonLink({ ...pair, [selection.side]: p }), true)
      focusAction('change:' + selection.side)
      break
    }
    case 'shuffle': surprise(); break
    case 'listen': readAloud(button, notice); break
  }
})

dialog.addEventListener('close', () => {
  if (!dialog.open) dialog.replaceChildren()
})

history.scrollRestoration = 'manual'
window.addEventListener('pagehide', stopReading)
window.addEventListener('focus', refreshSharing)
window.addEventListener('storage', event => {
  if (event.key && event.key !== favoritesKey) return
  favorites = loadFavorites()
  if (page.type === 'favorites' || (!dialog.open && page.type !== 'compare')) render()
})

export function startGuide(map?: AtlasPage) {
  atlasPage = map
  new LoreReader(guideLinks(), () => {
    // Back from the illustrated atlas must also rebuild the page behind the reader.
    if (history.state?.lorePosition?.stack) {
      render(withoutReader(location.hash))
      window.scrollTo(0, history.state.scroll ?? 0)
    }
  })
  // Let the reader handle its own history entries before replacing the opener.
  window.addEventListener('popstate', () => {
    render()
    window.scrollTo(0, history.state?.scroll ?? 0)
  })
  onReadingChange(quietForReading)
  render()
  if (import.meta.env.MODE !== 'portable') void setupMusic()
}
