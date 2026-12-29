import './music.css'
import { Score, type Recording } from '../audio/player'
import { scoreZone, soundtrack, type Cue, type Zone } from '../audio/regions'
import { getPlace } from '../world/catalog'
import { icon } from './icons'
import { art } from './art'

let zone: Zone = 'hearth'
let player: Score | undefined
let readingNow = false
let quietForVoice = false
const button = document.createElement('button')
const panel = document.createElement('dialog')
const cover = document.createElement('img')
cover.alt = ''
const find = <T extends HTMLElement = HTMLElement>(selector: string) => panel.querySelector<T>(selector)!
const trackPictures: Record<Cue, string> = {
  hearth: 'bag-end', anvils: 'erebor', boughs: 'rivendell', spires: 'minas-tirith',
  gates: 'barad-dur', path: 'edoras', home: 'house-by-the-withywindle',
}

// A page has one story setting, even when it compares two people from different places.
export function musicAt(place?: string) {
  zone = place ? scoreZone(getPlace(place), 200) : 'atlas'
  if (panel.open) panel.close()
  if (player) {
    document.querySelector('.mast-tools')!.prepend(button)
    player.update(performance.now())
  }
}

// Keep the same track and audio clock, without changing the listener's saved volume.
export function quietForReading(reading: boolean) {
  readingNow = reading
  if (!player) return
  if (reading && !player.muted && player.volume > 0) {
    quietForVoice = true
    player.mute()
  } else if (!reading && quietForVoice) {
    quietForVoice = false
    if (player.muted) player.mute()
  }
}

function controls() {
  return `<div class="song-head">
      <h2 id="song-title">Atlas music</h2>
      <button data-song="close">Done ${icon('Check', 17)}</button>
    </div>
    <div class="song-current" aria-live="polite" aria-atomic="true">
      <div><small></small><h3></h3></div>
    </div>
    <div class="song-buttons">
      <button data-song="previous" aria-label="Previous song">${icon('SkipBack', 20)}</button>
      <button data-song="play"></button>
      <button data-song="next" aria-label="Next song">${icon('SkipForward', 20)}</button>
    </div>
    <div class="song-volume">
      <button data-song="mute"></button>
      <input type="range" min="0" max="100" step="1" aria-label="Music volume">
      <span></span>
    </div>
    <p role="alert" hidden></p>
    <button data-song="follow" role="switch">
      ${icon('MapPin', 20)} <span>Follow the story <small>Change music as you explore</small></span><i></i>
    </button>
    <div class="songs">
      ${soundtrack.map(t => `<button data-cue="${t.id}">
        <span>${t.title}</span><small>${t.setting}</small>
      </button>`).join('')}
    </div>`
}

function refresh() {
  const p = player!
  const track = soundtrack.find(t => t.id === p.id)!
  const state = p.loading ? 'Loading' : quietForVoice ? 'Reading aloud' : p.playing ? 'Now playing' : 'Paused'
  const off = p.muted || p.volume === 0
  const label = p.playing ? 'Music controls. ' + state + ' · ' + track.title : 'Play music'
  button.setAttribute('aria-label', label)
  button.title = label
  button.classList.toggle('active', p.playing && !off)
  button.innerHTML = icon(off && p.playing ? 'VolumeX' : p.playing ? 'Volume2' : 'Music2', 20) + '<span>Music</span>'
  if (!panel.open) return
  if (!cover.isConnected) find('.song-current').prepend(cover)
  if (cover.dataset.track !== p.id) {
    cover.dataset.track = p.id
    cover.src = art('/guide/places/' + trackPictures[p.id] + '.webp')
  }
  find('.song-current small').textContent = state + ' · ' + track.setting
  find('.song-current h3').textContent = track.title
  const play = find('[data-song=play]')
  play.innerHTML = p.playing ? icon('Pause', 20) + ' Pause' : icon('Play', 19) + ' Play'
  const mute = find('[data-song=mute]')
  mute.innerHTML = icon(off ? 'VolumeX' : 'Volume2', 20)
  mute.setAttribute('aria-label', off ? 'Unmute music' : 'Mute music')
  const volume = find<HTMLInputElement>('input')
  volume.value = String(off ? 0 : Math.round(p.volume * 100))
  volume.setAttribute('aria-valuetext', volume.value + '%')
  find('.song-volume span').textContent = volume.value + '%'
  find('[data-song=follow]').setAttribute('aria-checked', String(p.follow))
  find('p').hidden = !p.error
  find('p').textContent = p.error
  for (const row of panel.querySelectorAll<HTMLElement>('[data-cue]')) {
    row.setAttribute('aria-current', String(row.dataset.cue === p.id))
  }
}

function bind() {
  const p = player!
  button.id = 'guide-music'
  button.setAttribute('aria-haspopup', 'dialog')
  button.setAttribute('aria-controls', 'song-panel')
  panel.id = 'song-panel'
  panel.setAttribute('aria-labelledby', 'song-title')
  panel.innerHTML = controls()
  document.body.append(panel)
  document.querySelector('.mast-tools')!.prepend(button)
  button.onclick = () => {
    if (!p.playing) {
      if (readingNow) quietForReading(true)
      p.toggle()
    }
    panel.showModal()
    panel.scrollTop = 0
    refresh()
  }
  panel.onclick = e => {
    if (e.target === panel) {
      const rect = panel.getBoundingClientRect()
      if (e.clientX < rect.left || e.clientX > rect.right || e.clientY < rect.top || e.clientY > rect.bottom) panel.close()
    }
    const b = (e.target as HTMLElement).closest('button')
    if (!b) return
    if (b.dataset.song === 'close') return panel.close()
    if (b.dataset.song === 'follow') return p.toggleFollow()
    if (b.dataset.song === 'mute') quietForVoice = false
    if (b.dataset.cue) return p.select(b.dataset.cue as Cue)
    switch (b.dataset.song) {
      case 'play': p.toggle(); break
      case 'previous': p.skip(-1); break
      case 'next': p.skip(1); break
      case 'mute': p.mute(); break
    }
  }
  const volume = find<HTMLInputElement>('input')
  volume.oninput = () => {
    quietForVoice = false
    p.setVolume(Number(volume.value) / 100)
  }
  refresh()
  window.setInterval(() => p.update(performance.now()), 250)
}

export async function setupMusic() {
  // Only request a small inventory on launch. Audio starts on a deliberate tap.
  let tracks: Recording[]
  try {
    const response = await fetch('/api/soundtrack')
    if (!response.ok) return
    tracks = await response.json()
  } catch { return }
  if (!Array.isArray(tracks) || !soundtrack.every(cue => tracks.some(t => t.id === cue.id))) return
  player = new Score(tracks, () => zone, refresh)
  bind()
}
