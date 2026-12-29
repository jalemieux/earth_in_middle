import { execFileSync } from 'node:child_process'
import { copyFileSync, existsSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { script, readingText } from './pages'
import recordings from '../../data/narration.json'

const home = '.cache/kokoro'
const output = home + '/recordings'
const python = home + (process.platform === 'win32' ? '/venv/Scripts/python.exe' : '/venv/bin/python')
if (!existsSync(python)) throw Error('Run npm run narrator:install first.')
const ids = Object.keys(recordings)
const pages = Object.fromEntries(ids.map(id => {
  const lines = script(id).map(line => ({ text: line.text, speech: readingText(line.text) }))
  if (!/^[a-z0-9-]+$/.test(id) || !lines.length) throw Error('Missing reading for ' + id)
  return [id, lines]
}))

if (!process.argv.includes('--publish')) {
  writeFileSync(home + '/scripts.json', JSON.stringify(pages))
  execFileSync(python, ['tools/narrator/record.py'], {stdio:'inherit'})
  console.log('Listen in ' + output + '. To update the guide run npm run narrator:record -- --publish')
} else {
  // Validate the entire set before touching any of the bundled audio.
  const result = JSON.parse(readFileSync(output + '/narration.json', 'utf8')) as Record<string, typeof recordings.gandalf>
  for (const id of ids) {
    const track = result[id]
    if (statSync(output + '/' + id + '.m4a').size < 10000 || !track ||
      track.cues.length !== pages[id].length || track.cues[0].at !== 0 ||
      track.cues.some(({text,at},i) => text !== pages[id][i].text || at >= track.duration ||
        (i > 0 && at <= track.cues[i-1].at))) throw Error('Run npm run narrator:record again for ' + id)
  }
  for (const id of ids) copyFileSync(output + '/' + id + '.m4a', 'public/narration/' + id + '.m4a')
  copyFileSync(output + '/narration.json', 'data/narration.json')
  console.log('Published ' + ids.length + ' readings. Rebuild the atlas and export the guide.')
}
