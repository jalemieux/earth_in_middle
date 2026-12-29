import './read.css'
import { icon, type Icon } from './icons'
import { phrases, recordingFor, type Passage, type Phrase, type ReadingTrack } from '../audio/narrator'
import { Playback } from './playback'

// Browsers populate this list asynchronously. Prime the list before the first
// user gesture, then read it again on each play, including after new installs.
if (typeof window !== 'undefined') window.speechSynthesis?.getVoices()

let quietForReading: (reading: boolean) => void = () => {}
export function onReadingChange(fn: (reading: boolean) => void) {
  quietForReading = fn
}

const speeds = [0.8, 0.9, 1, 1.1, 1.25, 1.5]
const speedKey = 'middle-earth/narration/speed'
function savedSpeed() {
  try {
    const speed = Number(localStorage.getItem(speedKey))
    if (speeds.includes(speed)) return speed
  } catch { /* Preferences are optional on a file URL. */ }
  return 1
}
let speed = savedSpeed()
let current: Reading | undefined

const control = (id: string, label: string, symbol: Icon) =>
  `<button type="button" data-voice="${id}" title="${label}" aria-label="${label}">${icon(symbol,18)}</button>`

function controls(size: number) {
  const bar = document.createElement('div')
  bar.className = 'narrator'
  bar.setAttribute('role', 'region')
  bar.setAttribute('aria-label', 'Narration controls')
  bar.innerHTML = `<button class="narrator-text" type="button" title="Find the spoken passage" data-voice="show">
    <span class="narrator-heading">${icon('WandSparkles',15)} <strong>The Grey Wizard</strong><span class="voice-source"></span><small></small></span>
    <span class="narrator-line" dir="auto"></span>
  </button>
  <div class="narrator-buttons">
    ${control('prev','Previous sentence','SkipBack')}
    ${control('pause','Pause reading','Pause')}
    ${control('next','Next sentence','SkipForward')}
    <select aria-label="Reading speed" title="Reading speed">
      ${speeds.map(v=>`<option value="${v}"${speed===v?' selected':''}>${v}×</option>`).join('')}
    </select>
    ${control('stop','Stop reading','CircleStop')}
  </div>
  <input type="range" min="1" max="${size}" value="1" step="1" aria-label="Reading position">`
  return bar
}

class Reading {
  private bar: HTMLElement
  private original: string
  private oldTitle: string
  private index = 0
  private paused = false
  private target?: HTMLElement
  private scrubbing = false
  private player: Playback

  constructor(private button: HTMLButtonElement, private lines: Phrase[], notice: (text: string) => void) {
    this.player = new Playback(lines, {
      line: index => this.display(index),
      source: (name, description) => {
        const tag = this.part('.voice-source')
        tag.textContent = name
        tag.title = description
      },
      finish: error => {
        if (current !== this) return
        stopReading()
        if (error) notice(error)
      },
    })
    this.original = button.innerHTML
    this.oldTitle = button.title
    this.bar = controls(lines.length)
  }

  isReading(button: HTMLButtonElement) { return this.button === button }

  private part<T extends HTMLElement = HTMLElement>(selector: string) {
    return this.bar.querySelector<T>(selector)!
  }

  start(track?: ReadingTrack) {
    this.button.setAttribute('aria-pressed', 'true')
    this.button.title = 'Stop reading'
    this.button.innerHTML = icon('CircleStop', 18) + ' Stop reading'
    const dialog = this.button.closest('dialog')
    const parent = dialog ?? document.body
    parent.appendChild(this.bar)
    if (!dialog) document.documentElement.classList.add('narrating-guide')
    this.bar.onclick = e => {
      const action = (e.target as Element).closest<HTMLElement>('[data-voice]')?.dataset.voice
      if (action === 'stop') stopReading()
      if (action === 'pause') this.pause()
      if (action === 'prev') this.player.seek(this.index - 1)
      if (action === 'next') this.player.seek(this.index + 1)
      if (action === 'show' && this.target) {
        const section = this.target.closest('details')
        if (section) section.open = true
        this.target.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' })
      }
    }
    const slider = this.part<HTMLInputElement>('input')
    slider.oninput = () => {
      this.scrubbing = true
      this.preview(slider.valueAsNumber - 1)
    }
    slider.onchange = () => {
      this.scrubbing = false
      this.player.seek(slider.valueAsNumber - 1)
    }
    slider.onblur = slider.onpointercancel = () => {
      this.scrubbing = false
      this.display(this.index)
    }
    const select = this.part<HTMLSelectElement>('select')
    select.onchange = () => {
      speed = Number(select.value)
      try { localStorage.setItem(speedKey, String(speed)) } catch { /* Session only. */ }
      this.player.setSpeed(speed)
    }
    quietForReading(true)
    this.player.start(track, speed)
  }

  private preview(index: number) {
    this.part('small').textContent = `${index + 1} / ${this.lines.length}`
    this.part('.narrator-line').textContent = this.lines[index].text
    this.part('input').style.setProperty('--played', 100 * index / Math.max(1, this.lines.length - 1) + '%')
    this.part('input').setAttribute('aria-valuetext', `Part ${index + 1} of ${this.lines.length}`)
  }

  private display(index: number) {
    this.index = index
    const line = this.lines[index]
    this.target?.classList.remove('speaking-now')
    this.target = line.target
    this.target?.classList.add('speaking-now')
    this.part<HTMLButtonElement>('[data-voice=show]').disabled = !this.target
    if (!this.scrubbing) {
      this.preview(index)
      this.part<HTMLInputElement>('input').value = String(index + 1)
    }
    this.part<HTMLButtonElement>('[data-voice=prev]').disabled = index === 0
    this.part<HTMLButtonElement>('[data-voice=next]').disabled = index === this.lines.length - 1
  }

  private pause() {
    this.paused = !this.paused
    const button = this.part('[data-voice=pause]')
    button.innerHTML = icon(this.paused ? 'Play' : 'Pause', 18)
    button.title = this.paused ? 'Resume reading' : 'Pause reading'
    button.setAttribute('aria-label', button.title)
    this.bar.classList.toggle('voice-paused', this.paused)
    quietForReading(!this.paused)
    this.player.setPaused(this.paused)
  }

  stop() {
    this.player.stop()
    this.target?.classList.remove('speaking-now')
    if (this.bar.contains(document.activeElement)) this.button.focus({ preventScroll: true })
    this.bar.remove()
    document.documentElement.classList.remove('narrating-guide')
    this.button.setAttribute('aria-pressed', 'false')
    this.button.title = this.oldTitle
    this.button.innerHTML = this.original
    quietForReading(false)
  }
}

export function stopReading() {
  const old = current
  current = undefined
  old?.stop()
}

export function readAloud(button: HTMLButtonElement, parts: readonly (string | Passage)[], notice: (text: string) => void, id?: string) {
  if (current?.isReading(button)) return stopReading()
  const lines = phrases(parts)
  if (!lines.length) return
  stopReading()
  current = new Reading(button, lines, notice)
  current.start(recordingFor(id, lines))
}
