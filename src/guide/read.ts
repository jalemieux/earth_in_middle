import './read.css'
import { icon, type Icon } from './icons'
import { phrases, type Passage, type Phrase } from '../audio/narrator'
import { Playback } from './playback'
import { FollowReading } from './follow'
import { findRecording, unavailable, type Recording } from './recordings'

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
    <span class="narrator-heading">${icon('WandSparkles',15)} <strong></strong><span class="voice-source"></span><small></small></span>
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
  private follow: FollowReading
  private scrubbing = false
  private player: Playback

  constructor(private button: HTMLButtonElement, private lines: Phrase[], notice: (text: string) => void) {
    this.player = new Playback(lines.length, {
      line: index => this.display(index),
      source: (name, description) => {
        this.part('.narrator-heading strong').textContent = 'The Archivist'
        const tag = this.part('.voice-source')
        tag.textContent = name
        tag.title = description
      },
      finish: error => {
        if (current !== this) return
        stopReading()
        if (error) { textOnly(this.button); notice(error) }
      },
    })
    this.original = button.innerHTML
    this.oldTitle = button.title
    this.bar = controls(lines.length)
    this.follow = new FollowReading(this.bar)
  }

  isReading(button: HTMLButtonElement) { return this.button === button }

  private part<T extends HTMLElement = HTMLElement>(selector: string) {
    return this.bar.querySelector<T>(selector)!
  }

  start(recording: Recording) {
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
      if (action === 'show' || action === 'next' || action === 'prev') this.follow.resume(action === 'show')
    }
    const slider = this.part<HTMLInputElement>('input')
    slider.oninput = () => {
      this.scrubbing = true
      this.preview(slider.valueAsNumber - 1)
    }
    slider.onchange = () => {
      this.scrubbing = false
      this.player.seek(slider.valueAsNumber - 1)
      this.follow.resume()
    }
    slider.onblur = slider.onpointercancel = () => {
      if (!this.scrubbing || current !== this) return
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
    this.player.start(recording, speed)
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
    this.follow.mark(line)
    this.part<HTMLButtonElement>('[data-voice=show]').disabled = !line.target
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
    this.follow.stop()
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

const prepared = new WeakMap<HTMLButtonElement, {lines:Phrase[], recording:Recording}>()

function textOnly(button: HTMLButtonElement) {
  button.setAttribute('aria-disabled', 'true')
  button.title = unavailable
  button.innerHTML = icon('BookOpen', 16) + ' Text only'
}

export function prepareReading(button: HTMLButtonElement, parts: Passage[], id?: string) {
  const lines = phrases(parts)
  const recording = findRecording(id, lines)
  const item = { lines, recording }
  prepared.set(button, item)
  button.removeAttribute('aria-disabled')
  button.title = 'Read with the Archivist'
  button.innerHTML = icon('Volume2', 17) + ' Read to me'
  if (!recording) return textOnly(button)
  if (recording instanceof Promise) void recording.then(sheet => {
    if (!sheet && prepared.get(button) === item && !current?.isReading(button)) textOnly(button)
  })
}

export function readAloud(button: HTMLButtonElement, notice: (text: string) => void) {
  if (current?.isReading(button)) return stopReading()
  stopReading()
  const item = prepared.get(button)
  if (!item?.recording || button.hasAttribute('aria-disabled')) return notice(unavailable)
  current = new Reading(button, item.lines, notice)
  current.start(item.recording)
}
