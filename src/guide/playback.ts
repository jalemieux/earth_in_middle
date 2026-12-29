import { art } from './art'
import { hasLocalVoice, LocalVoice } from './localVoice'
import { wizardVoice, type ReadingTrack, type Phrase } from '../audio/narrator'

export interface ReadingEvents {
  line: (index: number) => void
  source: (name: string, description: string) => void
  finish: (error?: string) => void
}

// Start playback directly in the click handler. A recording uses a single
// audio clock for the whole page. The other pages use local speech in short
// sentences, retaining the utterances until their last callback has fired.
export class Playback {
  private local?: LocalVoice
  private audio?: HTMLAudioElement
  private speech = window.speechSynthesis
  private queue: SpeechSynthesisUtterance[] = []
  private generation = 0
  private index = 0
  private paused = false
  private rate = 1
  private disposed = false

  constructor(private lines: Phrase[], private events: ReadingEvents) {}

  start(id: string | undefined, track: ReadingTrack | undefined, speed: number) {
    this.rate = speed
    this.move(0)
    if (!id || !hasLocalVoice()) return this.fallback(track)
    const fallback = () => {
      this.local?.stop()
      this.local = undefined
      if (!this.disposed) this.fallback(track)
    }
    try {
      this.local = new LocalVoice(id, this.lines, {
        line: i => this.move(i),
        ready: playing => this.events.source(playing ? 'Kokoro' : 'Preparing…', 'Local narration · Kokoro'),
        done: () => this.events.finish(),
        failed: fallback,
      })
      this.local.start(speed)
    } catch { fallback() }
  }

  private fallback(track?: ReadingTrack) {
    if (!track) return this.speak()
    try {
      const audio = this.audio = new Audio()
      this.events.source('Recorded', 'Recorded reading · The Archivist')
      audio.onended = () => { if (this.audio === audio) this.events.finish() }
      audio.onerror = () => this.useSpeech(audio)
      audio.onloadedmetadata = () => {
        if (this.audio !== audio) return
        if (Math.abs(audio.duration - track.duration) > 0.5) return this.useSpeech(audio)
        if (this.index) audio.currentTime = track.starts[this.index]
        audio.playbackRate = this.rate
      }
      const update = () => {
        if (this.audio !== audio || !audio.readyState || audio.seeking) return
        let i = this.index
        while (i < track.starts.length - 1 && audio.currentTime >= track.starts[i + 1]) i++
        while (i && audio.currentTime + 0.002 < track.starts[i]) i--
        if (i !== this.index) this.move(i)
      }
      audio.ontimeupdate = audio.onseeked = update
      this.starts = track.starts
      audio.src = art(track.path)
      if (!this.paused) this.playAudio(audio)
    } catch { this.useSpeech(this.audio) }
  }

  private starts: number[] = []

  private move(index: number) {
    this.index = index
    this.events.line(index)
  }

  private playAudio(audio: HTMLAudioElement) {
    const token = ++this.generation
    audio.playbackRate = this.rate
    audio.play().catch(() => {
      // A quick stop, pause or seek may reject a play promise after a new
      // action. Don't let it start an unrelated device reading.
      if (this.generation === token && !this.paused) this.useSpeech(audio)
    })
  }

  private releaseAudio() {
    const audio = this.audio
    if (!audio) return
    this.audio = undefined
    audio.onended = audio.onerror = audio.onloadedmetadata = audio.ontimeupdate = audio.onseeked = null
    audio.pause()
    audio.removeAttribute('src')
    audio.load()
  }

  private useSpeech(audio?: HTMLAudioElement) {
    if (this.disposed || this.audio !== audio) return
    this.generation++
    this.releaseAudio()
    this.speak()
  }

  private speak() {
    if (!this.speech || !window.SpeechSynthesisUtterance) {
      this.events.finish('This browser has no reading voice. Try the guide in Safari or Chrome.')
      return
    }
    const token = ++this.generation
    const active = () => !this.disposed && this.generation === token
    const failed = () => {
      if (!active()) return
      if (this.paused) this.cancelSpeech()
      else this.events.finish('The reading voice stopped. Check that an English voice is available on this device.')
    }
    try {
      const voices = this.speech.getVoices()
      const voice = wizardVoice(voices)
      if (voices.length && !voice) {
        this.events.finish('Install an English voice on this device to read the page aloud.')
        return
      }
      this.events.source('Device', voice ? 'Local voice · ' + voice.name : 'Device voice · English')
      if (this.paused) return
      for (let i = this.index; i < this.lines.length && active(); i++) {
        const speech = new SpeechSynthesisUtterance(this.lines[i].spoken)
        if (voice) speech.voice = voice
        speech.lang = voice?.lang ?? 'en-GB'
        speech.rate = 0.87 * this.rate
        speech.pitch = 0.78
        speech.onstart = () => { if (active()) this.move(i) }
        speech.onerror = failed
        if (i === this.lines.length - 1) speech.onend = () => { if (active()) this.events.finish() }
        this.queue.push(speech)
        this.speech.speak(speech)
      }
    } catch { failed() }
  }

  private cancelSpeech() {
    // Some engines report an 'interrupted' error synchronously in cancel().
    this.generation++
    if (!this.queue.length) return
    this.queue.length = 0
    this.speech.cancel()
    if (this.speech.paused) this.speech.resume()
  }

  seek(index: number) {
    index = Math.max(0, Math.min(this.lines.length - 1, index))
    if (this.local) return this.local.seek(index)
    this.cancelSpeech()
    this.move(index)
    if (this.audio) {
      if (this.audio.readyState) this.audio.currentTime = this.starts[this.index]
      if (!this.paused) this.playAudio(this.audio)
    } else if (!this.paused) this.speak()
  }

  setSpeed(speed: number) {
    this.rate = speed
    if (this.local) return this.local.setSpeed(speed)
    if (this.audio) this.audio.playbackRate = speed
    else this.seek(this.index)
  }

  setPaused(paused: boolean) {
    this.paused = paused
    if (this.local) return this.local.setPaused(paused)
    if (this.audio) {
      if (paused) this.audio.pause()
      else this.playAudio(this.audio)
    } else if (paused) {
      if (typeof this.speech.pause === 'function' && typeof this.speech.resume === 'function') this.speech.pause()
      else this.cancelSpeech()
    } else if (this.queue.length) this.speech.resume()
    else this.speak()
  }

  stop() {
    this.disposed = true
    this.local?.stop()
    this.local = undefined
    this.cancelSpeech()
    this.releaseAudio()
  }
}
