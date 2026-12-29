import './welcome.css'
import { art, atlasLink, fullAtlasLink, hasFullAtlas, portable, wifi } from './art'
import { comparisonLink, person, suggestedPair } from './catalog'
import { listenButton } from './detail'
import { icon } from './icons'
import { profiles } from './profiles'

function joinCode(image: string, target: URL) {
  return `<button class="join-code" aria-description="Tap to enlarge the QR code" aria-haspopup="dialog" data-action="join">
      <img alt="" src="${image}" width="156" height="156">
      <span>Scan with iPad <small>On the same Wi-Fi</small></span>
    </button>
    <dialog id="join" aria-labelledby="join-title">
      <form method="dialog"><button class="round" aria-label="Close QR code">${icon('X', 23)}</button></form>
      <h2 id="join-title">Open on iPad</h2>
      <p>Connect to the same Wi-Fi. Scan this code with the iPad Camera, then tap the link.</p>
      <img src="${image}" alt="QR code for this guide" width="351" height="351">
      <a href="${target.origin}/">${target.host}</a>
    </dialog>`
}

// A local atlas tab can also display the live code while the Mac is sharing.
export async function refreshSharing() {
  if (portable || !['localhost', '127.0.0.1'].includes(location.hostname)) return
  const section = document.querySelector<HTMLElement>('.welcome-inner')
  if (!section) return
  try {
    const response = await fetch('/api/status?guide')
    const { guide } = await response.json()
    if (!section.isConnected || section.querySelector('#join[open]')) return
    if (guide?.url && section.querySelector<HTMLAnchorElement>('#join a')?.href === guide.url) return
    section.querySelectorAll('.join-code, #join').forEach(node => node.remove())
    if (!guide || !/^http:\/\/[\d.]+:\d+\/$/.test(guide.url) || !/^[a-z0-9+/]+=*$/i.test(guide.png)) return
    section.insertAdjacentHTML('beforeend', joinCode('data:image/png;base64,' + guide.png, new URL(guide.url)))
  } catch { /* The atlas still works when Wi-Fi sharing is off. */ }
}

export function welcomePage() {
  const stories = [
    {
      title: 'Meet Gandalf', href: '#character=gandalf',
      art: `<img alt="" src="${art('/guide/spots/gandalf.webp')}">`,
      text: 'Find out what this wizard can do with a staff, a sword and a few fireworks.',
    },
    {
      title: 'Who would win?', href: comparisonLink(suggestedPair(person('legolas'))),
      art: `<img alt="" src="${art('/guide/portraits/legolas.webp')}">
        <img alt="" src="${art('/guide/portraits/gimli.webp')}">
        <span class="crossed" aria-hidden="true">vs</span>`,
      text: 'Pick any two characters for a made-up challenge. We’ll share our guess. Do you agree?',
    },
    {
      title: 'Follow Bilbo’s journey', href: atlasLink('route=bilbo'),
      art: `<img alt="" src="${art('/guide/places/bag-end.webp')}">`,
      text: 'Trace a hobbit’s path from his round green door to a mountain guarded by a dragon.',
    },
  ]
  return `<div class="welcome">
    <section class="threshold">
      <img class="vista" alt="" src="${art('/guide/welcome.webp')}" fetchpriority="high">
      <div class="wrap welcome-inner">
        <div class="welcome-copy">
          <div class="welcome-overline">
            <div class="kicker">${icon('BookOpen', 19)} An illustrated guide <i></i></div>
            ${listenButton()}
          </div>
          <h1 data-read>Welcome to <span>Middle-earth</span></h1>
          <p data-read>Meet the heroes and villains of J. R. R. Tolkien’s <em>The Hobbit</em> and <em>The Lord of the Rings</em>. Discover their powers, then pick two for a make-believe challenge.</p>
          <div class="actions">
            <a class="gold" href="#characters" data-read><span><span class="explore-verb">Explore </span>${profiles.length} characters</span> ${icon('ArrowRight', 19)}</a>
            <button class="gold" data-lore="library" aria-describedby="lore-examples">${icon('BookOpen', 19)} Explore lore</button>
          </div>
          <p id="lore-examples">Read about Bag End, the Hobbits and the Battle of Five Armies.</p>
          <div class="actions">
            <a class="outline open-atlas" href="${fullAtlasLink()}" data-read="Open atlas">${icon('Map', 21)} ${hasFullAtlas ? 'Open 3D Atlas' : 'Open atlas'}</a>
            ${hasFullAtlas ? `<a class="outline" href="${fullAtlasLink('directions')}">${icon('Route', 19)} Plan your own journey</a>` : ''}
          </div>
        </div>
        ${wifi ? joinCode(art('/join.png'), new URL(location.href)) : ''}
      </div>
    </section>
    <section class="wrap beginnings">
      <div class="paths-heading">
        <h2 data-read>Where will you start?</h2>
        <div class="path-links">
          <button class="map-link" data-lore="library">${icon('BookOpen', 18)} Lore library ${icon('ChevronRight', 16)}</button>
          ${wifi && hasFullAtlas ? `<a class="map-link" href="${atlasLink()}">${icon('MapPin', 18)} Illustrated map ${icon('ChevronRight', 16)}</a>` : ''}
        </div>
      </div>
      <div class="paths">
        ${stories.map(s => `<a href="${s.href}">
          <div class="glimpse">${s.art}</div>
          <div class="path-copy">
            <h3 data-read>${s.title} ${icon('ArrowRight', 20)}</h3>
            <p data-read>${s.text}</p>
          </div>
        </a>`).join('')}
      </div>
    </section>
  </div>`
}
