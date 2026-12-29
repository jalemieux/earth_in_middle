import { lineRevision, type Phrase } from '../audio/narrator'
import { speechTempo } from '../audio/tempo'

// Portable files never contact a server. In the two hosted editions ask for
// capabilities only. A click is required to download or synthesize any audio.
let available = false
if (typeof window !== 'undefined' && import.meta.env.MODE !== 'portable' && window.AudioContext) {
  available = true
  void fetch('/api/narration').then(async r => {
    available = r.ok && (await r.json()).kokoro === true
  }).catch(() => { available = false }) // A static host can use recordings and system voices.
}
export const hasLocalVoice = () => available

interface Events {
  line: (index: number) => void
  ready: (playing: boolean) => void
  done: () => void
  failed: () => void
}

// Decode into a dedicated context, so stopping the voice never pauses the
// soundtrack. Load one sentence at a time and stay two sentences ahead.
export class LocalVoice {
  private context = new AudioContext()
  private source?: { node: AudioBufferSourceNode, gain: GainNode, start: number }
  private request?: AbortController
  private parts = new Map<number,AudioBuffer>()
  private index = 0
  private speed = 1
  private paused = false
  private closed = false

  constructor(private page: string, private lines: Phrase[], private events: Events) {}

  start(speed: number) {
    this.speed = speed
    // iPad Safari needs resume() in the original tap, before any fetch.
    this.resume()
    this.seek(0)
  }

  private resume() {
    void this.context.resume().catch(() => {
      if (!this.closed && !this.paused) this.events.failed()
    })
  }

  private async load(index: number) {
    const request = this.request = new AbortController()
    const timeout = window.setTimeout(() => request.abort(), 16000)
    try {
      const rev = lineRevision(this.lines[index].text)
      const response = await fetch(`/api/narration/${this.page}/${index}-${rev}.mp3`, {
        signal: request.signal, headers: { 'X-Atlas-Reader': '1' },
      })
      if (response.status !== 200 || !response.headers.get('content-type')?.startsWith('audio/'))
        throw Error('Voice unavailable')
      const decoded = await this.context.decodeAudioData(await response.arrayBuffer())
      if (this.request !== request || this.closed) return
      this.parts.set(index, decoded)
      this.request = undefined
      this.fill()
    } catch {
      if (this.request !== request || this.closed) return
      this.request = undefined
      // Finish the current line first if a future sentence failed to load.
      if (index === this.index) this.events.failed()
    } finally { clearTimeout(timeout) }
  }

  private fill() {
    if (this.closed || this.paused) return
    if (!this.source) {
      const buffer = this.parts.get(this.index)
      this.events.ready(!!buffer)
      if (buffer) this.play(buffer, this.speed)
    }
    if (this.request) return
    for (let i = this.index; i <= this.index + 2 && i < this.lines.length; i++) {
      if (!this.parts.has(i)) return void this.load(i)
    }
  }

  private play(original: AudioBuffer, speed: number) {
    const ctx = this.context
    const node = ctx.createBufferSource()
    if (speed === 1) node.buffer = original
    else {
      const samples = speechTempo(original.getChannelData(0), original.sampleRate, speed)
      node.buffer = ctx.createBuffer(1, samples.length, original.sampleRate)
      node.buffer.getChannelData(0).set(samples)
    }
    const gain = ctx.createGain()
    node.connect(gain)
    gain.connect(ctx.destination)
    // Crossfade at the same point in the original sentence when changing
    // speed, even when the context clock is suspended for a pause.
    const now = ctx.currentTime
    const previous = this.source
    let offset = 0
    if (previous) {
      offset = (now - previous.start) * this.speed / speed
      const end = now + .012
      previous.gain.gain.cancelScheduledValues(now)
      previous.gain.gain.setValueAtTime(previous.gain.gain.value, now).linearRampToValueAtTime(0, end)
      previous.node.stop(end)
      gain.gain.setValueAtTime(0, now).linearRampToValueAtTime(1, end)
    }
    this.source = { node, gain, start: now - offset }
    node.onended = () => {
      node.disconnect()
      gain.disconnect()
      if (this.closed || this.source?.node !== node) return
      this.source = undefined
      this.parts.delete(this.index - 1)
      if (this.index + 1 === this.lines.length) return this.events.done()
      this.events.line(++this.index)
      this.fill()
    }
    node.start(now, offset)
  }

  private interrupt() {
    this.request?.abort()
    this.request = undefined
    if (this.source) {
      this.source.node.onended = null
      this.source.node.stop()
      this.source.node.disconnect()
      this.source.gain.disconnect()
      this.source = undefined
    }
  }

  seek(index: number) {
    this.interrupt()
    this.index = index
    for (const i of this.parts.keys()) if (i < index - 1 || i > index + 2) this.parts.delete(i)
    this.events.line(index)
    this.fill()
  }

  setSpeed(speed: number) {
    if (this.source && speed !== this.speed) this.play(this.parts.get(this.index)!, speed)
    this.speed = speed
  }

  setPaused(paused: boolean) {
    this.paused = paused
    if (paused) {
      void this.context.suspend().catch(() => { if (!this.closed) this.interrupt() })
    } else {
      this.resume()
      this.fill()
    }
  }

  stop() {
    this.closed = true
    this.interrupt()
    this.parts.clear()
    void this.context.close().catch(() => {})
  }
}
