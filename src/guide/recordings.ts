import { matchesPage, phrases, recordingFor, type Passage, type Phrase, type ReadingTrack } from '../audio/narrator'

// The static site serves a tiny false status. The shared and desktop servers
// replace it when a published index exists. The standalone file never probes.
export interface ClipSheet {
  duration: number
  cues: { at: number, text: string, key: string }[]
}
type Result = ClipSheet | undefined
export type Recording = ReadingTrack | Promise<Result> | undefined
const library = typeof window === 'undefined' || import.meta.env.MODE === 'portable' || !window.AudioContext
  ? Promise.resolve(false)
  : fetch('/narration/status.json', {cache:'no-store'}).then(async response =>
      response.ok && (await response.json()).library === true).catch(() => false)

// Coalesce a directory or search result page into one request. Keep neither
// the whole library nor a stale copy of a previous search on the client.
const requests = new Map<string, ((sheet: Result) => void)[]>()
async function flush() {
  const batch = Array.from(requests)
  requests.clear()
  const available = await library
  for (let i=0; i<batch.length; i+=36) {
    const group = batch.slice(i, i+36)
    let sheets: Record<string, ClipSheet> = {}
    if (available) {
      try {
        const ids = group.map(([id]) => id).join(',')
        const response = await fetch('/api/narration/pages/' + ids + '.json', {
          headers:{'X-Atlas-Reader':'1'}, signal:AbortSignal.timeout(8000),
        })
        if (response.ok) sheets = await response.json()
      } catch { /* A disconnected reader still has the bundled tracks. */ }
    }
    for (const [id, pending] of group) {
      for (const done of pending) done(sheets?.[id])
    }
  }
}

// Use this single check for results, shelves, the article and the play button.
// Never substitute another voice or play the first half of an outdated page.
export function findRecording(id: string | undefined, lines: Phrase[]): Recording {
  if (!id || !lines.length) return
  const track = recordingFor(id, lines)
  if (track || import.meta.env.MODE === 'portable') return track
  return new Promise<Result>(resolve => {
    if (!requests.size) queueMicrotask(flush)
    const pending = requests.get(id) ?? []
    pending.push(sheet => {
      if (sheet && matchesPage(sheet, lines) && sheet.cues.every(c => /^[0-9a-f]{64}$/.test(c.key))) resolve(sheet)
      else resolve(undefined)
    })
    requests.set(id, pending)
  })
}

export const unavailable = 'This page is text only. Find recorded stories in the Lore library.'

export function labelRecording(element: HTMLElement, id: string, parts: (string | Passage)[]) {
  const label = document.createElement('small')
  label.className = 'lr-audio'
  element.append(label)
  void Promise.resolve(findRecording(id, phrases(parts))).then(track => {
    label.dataset.available = String(!!track)
    label.textContent = track ? 'Audio available' : 'Text only'
  })
}
