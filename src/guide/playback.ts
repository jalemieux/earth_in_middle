import { art } from './art'
import { ClipPlayer } from './clipPlayer'
import { unavailable, type Recording } from './recordings'

export interface ReadingEvents {
  line: (index: number) => void
  source: (name: string, description: string) => void
  finish: (error?: string) => void
}

// Both paths play saved audio. Start the media element or unlock Web Audio
// synchronously in the tap handler, including on iPad Safari.
export class Playback {
  private clips?: ClipPlayer
  private audio?: HTMLAudioElement
  private generation = 0
  private index = 0
  private paused = false
  private rate = 1
  private starts: number[] = []

  constructor(private size: number, private events: ReadingEvents) {}

  start(recording: Recording, speed: number) {
    if (!recording) return this.events.finish(unavailable)
    this.rate = speed
    this.move(0)
    try {
      if (recording instanceof Promise) {
        this.clips = new ClipPlayer(recording, this.size, {
          line: i => this.move(i),
          ready: playing => this.events.source(playing ? 'Recorded' : 'Loading…', 'Saved on the Mac'),
          done: () => this.events.finish(),
          failed: () => this.events.finish(unavailable),
        })
        this.clips.start(speed)
        return
      }
      const audio = this.audio = new Audio()
      this.events.source('Recorded', 'Recorded reading · The Archivist')
      audio.onended = () => { if (this.audio === audio) this.events.finish() }
      audio.onerror = () => { if (this.audio === audio) this.events.finish(unavailable) }
      audio.onloadedmetadata = () => {
        if (this.audio !== audio) return
        if (Math.abs(audio.duration - recording.duration) > 0.5) return this.events.finish(unavailable)
        if (this.index) audio.currentTime = this.starts[this.index]
        audio.playbackRate = this.rate
      }
      const update = () => {
        if (this.audio !== audio || !audio.readyState || audio.seeking) return
        let i = this.index
        while (i < this.starts.length - 1 && audio.currentTime >= this.starts[i + 1]) i++
        while (i && audio.currentTime + 0.002 < this.starts[i]) i--
        if (i !== this.index) this.move(i)
      }
      audio.ontimeupdate = audio.onseeked = update
      this.starts = recording.starts
      audio.src = art(recording.path)
      this.playAudio(audio)
    } catch { this.events.finish(unavailable) }
  }

  private move(index: number) {
    this.index = index
    this.events.line(index)
  }

  private playAudio(audio: HTMLAudioElement) {
    const token = ++this.generation
    audio.playbackRate = this.rate
    audio.play().catch(() => {
      if (this.generation === token && !this.paused) this.events.finish(unavailable)
    })
  }

  seek(index: number) {
    index = Math.max(0, Math.min(this.size - 1, index))
    if (this.clips) return this.clips.seek(index)
    this.move(index)
    if (this.audio) {
      if (this.audio.readyState) this.audio.currentTime = this.starts[this.index]
      if (!this.paused) this.playAudio(this.audio)
    }
  }

  setSpeed(speed: number) {
    this.rate = speed
    if (this.clips) this.clips.setSpeed(speed)
    if (this.audio) this.audio.playbackRate = speed
  }

  setPaused(paused: boolean) {
    this.paused = paused
    if (this.clips) return this.clips.setPaused(paused)
    if (this.audio) {
      if (paused) this.audio.pause()
      else this.playAudio(this.audio)
    }
  }

  stop() {
    this.generation++
    this.clips?.stop()
    this.clips = undefined
    const audio = this.audio
    if (!audio) return
    this.audio = undefined
    audio.onended = audio.onerror = audio.onloadedmetadata = audio.ontimeupdate = audio.onseeked = null
    audio.pause()
    audio.removeAttribute('src')
    audio.load()
  }
}
