import type { Phrase } from '../audio/narrator'

// Many sentences span a mix of text, linked names and emphasis. Use ranges
// so highlighting never replaces those nodes or interferes with selection.
function sentence({ target, text }: Phrase) {
  if (!target) return
  let start = target.textContent.indexOf(text)
  if (start === -1) return // Captions for diagrams may differ from the labels.
  let end = start + text.length
  const walker = document.createTreeWalker(target, NodeFilter.SHOW_TEXT)
  const range = new Range()
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const length = (node as Text).length
    if (start >= 0 && start < length) range.setStart(node, start)
    if (end <= length) {
      range.setEnd(node, end)
      return range
    }
    start -= length
    end -= length
  }
}

export class FollowReading {
  private events = new AbortController()
  private passage?: HTMLElement
  private range?: Range
  private following = true

  constructor(private bar: HTMLElement) {
    const leave = (e: Event) => {
      if (this.bar.contains(e.target as Node)) return
      this.following = false
      this.bar.classList.add('voice-browsing')
    }
    const options = { signal: this.events.signal, passive: true, capture: true }
    document.addEventListener('wheel', leave, options)
    document.addEventListener('touchmove', leave, options)
    document.addEventListener('keydown', e => {
      if (['ArrowDown','ArrowUp','PageDown','PageUp','Home','End'].includes(e.key)) leave(e)
    }, options)
    document.addEventListener('pointerdown', e => {
      if (e.target === this.passage?.closest('.lr-scroll') || e.target === document.documentElement) leave(e)
    }, options)
  }

  mark(line: Phrase) {
    this.passage?.classList.remove('speaking-now')
    this.passage = line.target
    this.passage?.classList.add('speaking-now')
    this.range = sentence(line)
    if (this.range && typeof Highlight !== 'undefined' && CSS.highlights) {
      CSS.highlights.set('spoken-sentence', new Highlight(this.range))
    } else CSS.highlights?.delete('spoken-sentence')
    if (this.following) this.reveal()
  }

  resume(find = false) {
    if (this.following && !find) return
    this.following = true
    this.bar.classList.remove('voice-browsing')
    this.reveal()
  }

  private reveal() {
    const p = this.passage
    if (!p?.isConnected) return
    const details = p.closest('details')
    if (details) details.open = true
    const scroller = p.closest('.lr-scroll')
    const frame = scroller?.getBoundingClientRect()
    const top = (frame?.top ?? document.getElementById('header')?.getBoundingClientRect().bottom ?? 0) + 12
    const bottom = (frame?.bottom ?? this.bar.getBoundingClientRect().top) - 12
    const height = bottom - top
    let block = p.getBoundingClientRect()
    if (block.height > height && this.range) block = this.range.getBoundingClientRect()
    if (!block.height || height < 1 || (block.top >= top && block.bottom <= bottom)) return
    const offset = Math.max(0, (height - block.height) / 3)
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
    ;(scroller ?? window).scrollBy({ top: block.top - top - offset, behavior: reduced ? 'instant' : 'smooth' })
  }

  stop() {
    this.events.abort()
    this.passage?.classList.remove('speaking-now')
    CSS.highlights?.delete('spoken-sentence')
  }
}
