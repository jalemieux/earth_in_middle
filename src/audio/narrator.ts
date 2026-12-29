import readings from '../../data/narration.json'

/** Spoken forms only. Keep spelling, accents, and quotations intact on the page. */
export interface Passage {
  text: string
  target?: HTMLElement
}
export interface Phrase extends Passage {
  spoken: string
}

type Script = { duration: number, cues: { at: number, text: string }[] }
const scripts: Record<string, Script> = readings

export function recordingTime(id: string) {
  if (!Object.hasOwn(scripts, id)) return
  const s = Math.round(scripts[id].duration)
  return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0')
}

/** Never read out-of-date prose, even if an edit leaves the line count unchanged. */
export function recordingFor(id: string | undefined, lines: readonly Phrase[]) {
  const script = id && Object.hasOwn(scripts, id) ? scripts[id] : undefined
  if (!script || script.cues.length !== lines.length || script.cues.some((cue, i) => cue.text !== lines[i].text)) return
  return { path: '/narration/' + id + '.m4a', starts: script.cues.map(c => c.at), duration: script.duration }
}

export type ReadingTrack = NonNullable<ReturnType<typeof recordingFor>>

/** Detect an older tab requesting a different sentence after a page edit.
 * This is only a revision tag. The server always supplies its own text. */
export function lineRevision(text: string) {
  let n = 0
  for (let i=0; i<text.length; i++) n = (Math.imul(n, 31) + text.charCodeAt(i)) | 0
  return (n >>> 0).toString(36)
}

type Voice = Pick<SpeechSynthesisVoice, 'name' | 'lang' | 'localService' | 'default'>
// Do not send the text of the book to an online speech service. Some engines
// return many novelty and character voices before the regular local narrators.
export function wizardVoice<T extends Voice>(voices: readonly T[]): T | undefined {
  const british = /^en[-_]GB/i
  const english = voices.filter(v => v.localService && /^en($|[-_])/i.test(v.lang))
  const rank = (v: T) => {
    const uk = british.test(v.lang)
    const name = v.name
    const mature = /\b(Daniel|Oliver|Arthur|George|Malcolm|Jamie|Ryan|Thomas|Stewart|Brian|Male)\b/i.test(name)
    const other = /\b(Alex|Aaron|Tom|Nathan|James|Gordon|Evan|Rishi|Lee|Oliver|David|Guy|Mark|Matthew|Gareth|Graham)\b/i.test(name)
    const quality = /\b(premium|natural)\b/i.test(name) ? 4 : /\benhanced\b/i.test(name) ? 2 : 0
    if (uk && mature) return 100 + quality + (/\bDaniel\b/i.test(name) ? 1 : 0)
    if (mature || other) return 75 + quality
    if (/Grandma|Grandpa|\(English|Bad News|Good News|Albert|Bahh|Bells|Boing|Bubbles|Cellos|Jester|Junior|Organ|Superstar|Trinoids|Whisper|Wobble|Zarvox/i.test(name)) return 0
    return (uk ? 50 : v.default ? 30 : 10) + quality
  }
  return english.sort((a, b) => rank(b) - rank(a))[0]
}

const ordinals: Record<string, string> = {
  I:'first', II:'second', III:'third', IV:'fourth', V:'fifth', VI:'sixth',
  VII:'seventh', VIII:'eighth', IX:'ninth', X:'tenth', XI:'eleventh', XII:'twelfth',
}

// The English voices need a hard C in Elvish names. The substitutions are
// deliberately limited to whole words, including names with a possessive.
const names: Record<string, string> = {
  Celeborn:'Keleborn', Celebrían:'Kelebreean', Celebrimbor:'Kelebrimbor',
  Celebrant:'Kelebrant', Celebdil:'Kelebdil', Cerin:'Kerin', Círdan:'Keerdan',
  Cirith:'Kirith', Cirion:'Kirion', Cirth:'Kirth',
  Celduin:'Kelduin',
  Isengard:'Eyesengard', Théoden:'Thayoden', Éowyn:'Ayohwin', Éomer:'Ayomer',
  Númenor:'Noomenor', Nazgûl:'Nazgool', 'Khazad-dûm':'Khazad doom',
  'Barad-dûr':'Barad door', 'Sûl':'Sool', Andúril:'Andooril',
}
const name = new RegExp('(?<![\\p{L}])(' + Object.keys(names).join('|') + ')(?!\\p{L})','gu')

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

export function spokenForm(text: string) {
  return readingText(text).replace(name, n => names[n])
}

function shortLines(text: string) {
  const parts: string[] = []
  // Bound each utterance, including exceptional long sentences. Prefer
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
    return shortLines(text).map(text => ({ text, target, spoken: spokenForm(text) }))
  })
}
