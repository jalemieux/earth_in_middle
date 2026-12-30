import readings from '../../data/narration.json'

/** Keep spelling, accents and quotations intact for captions and highlighting. */
export interface Passage {
  text: string
  target?: HTMLElement
}
export type Phrase = Passage

type Script = { duration: number, cues: { at: number, text: string }[] }
const scripts: Record<string, Script> = readings

export function recordingTime(id: string) {
  if (!Object.hasOwn(scripts, id)) return
  const s = Math.round(scripts[id].duration)
  return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0')
}

export function matchesPage(script: Script | undefined, lines: readonly Phrase[]): script is Script {
  return !!script && Array.isArray(script.cues) && lines.length > 0 &&
    script.cues.length === lines.length && script.cues[0]?.at === 0 &&
    Number.isFinite(script.duration) && script.cues.every((cue, i) =>
      cue?.text === lines[i].text && Number.isFinite(cue.at) && cue.at < script.duration &&
      (i === 0 || cue.at > script.cues[i-1].at))
}

/** Never read out-of-date prose, even if an edit leaves the line count unchanged. */
export function recordingFor(id: string | undefined, lines: readonly Phrase[]) {
  const script = id && Object.hasOwn(scripts, id) ? scripts[id] : undefined
  if (!matchesPage(script, lines)) return
  return { path: '/narration/' + id + '.m4a', starts: script.cues.map(c => c.at), duration: script.duration }
}

export type ReadingTrack = NonNullable<ReturnType<typeof recordingFor>>

const ordinals: Record<string, string> = {
  I:'first', II:'second', III:'third', IV:'fourth', V:'fifth', VI:'sixth',
  VII:'seventh', VIII:'eighth', IX:'ninth', X:'tenth', XI:'eleventh', XII:'twelfth',
}

export function readingText(text: string) {
  return text
    .replace(/J\.\s*R\.\s*R\.\s*Tolkien/g, 'J R R Tolkien')
    .replace(/\b3D\b/g,'three D')
    .replace(/(\d+)\s*–\s*(\d+)/g,'$1 to $2')
    .replace(/\b(T|S|F)\.A\.\s*(?=\d)/g,(_,era) =>
      (era === 'T' ? 'Third' : era === 'S' ? 'Second' : 'First') + ' Age, year ')
    .replace(/(\b\p{Lu}[\p{L}’-]+)\s+([IVX]+)\b/gu,(all,who,n) =>
      ordinals[n] && !/^(?:Book|Part|Volume|Chapter|Appendix)$/.test(who) ? who+' the '+ordinals[n] : all)
    .replace(/\s+/g, ' ').trim()
}

function shortLines(text: string) {
  const parts: string[] = []
  // Bound each clip, including exceptionally long sentences. Prefer
  // natural pauses, and never break the initials in a name.
  const lines = text.trim().replace(/\s+/g,' ').split(/(?<!\b[A-Z]\.)(?<!\bMr\.)(?<!\bDr\.)(?<=[.?!])\s+/)
  for (let line of lines) {
    while (line.length > 176) {
      const before = line.slice(0, 175)
      const pause = Math.max(before.lastIndexOf(', '), before.lastIndexOf(' — '), before.lastIndexOf('; '))
      const cut = (pause > 68 ? pause : before.lastIndexOf(' ')) + 1 || 175
      parts.push(line.slice(0,cut).trim())
      line = line.slice(cut).trim()
    }
    if (line) parts.push(line)
  }
  return parts
}

export function phrases(parts: readonly (string | Passage)[]): Phrase[] {
  return parts.flatMap(part => {
    const { text, target } = typeof part === 'string' ? {text: part, target: undefined} : part
    return shortLines(text).map(text => ({ text, target }))
  })
}
