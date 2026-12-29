"""Render the highlighted stories for offline playback. Uses the same local voice as the atlas."""
import json
from pathlib import Path
import subprocess
from tempfile import TemporaryDirectory
import wave
from wizard import Wizard, RATE

ROOT = Path(__file__).resolve().parents[2]


def record(wizard, name, lines, directory):
    output = directory / (name + '.m4a')
    cues = []
    with TemporaryDirectory() as work:
        wav = Path(work) / 'reading.wav'
        with wave.open(str(wav), 'wb') as audio:
            audio.setparams((1, 2, RATE, 0, 'NONE', 'not compressed'))
            for i, line in enumerate(lines):
                cues.append(dict(at=round(audio.tell() / RATE, 3), text=line['text']))
                pcm = wizard.pcm(line['speech'])
                audio.writeframes(pcm.tobytes())
                audio.writeframes(b'\0\0' * round(.07 * RATE))
                if i % 10 == 0:
                    print(name, i + 1, '/', len(lines), flush=True)
            duration = round(audio.tell() / RATE, 3)
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', str(wav), '-ar', '44100',
                        '-c:a', 'aac', '-b:a', '80k', '-movflags', '+faststart', str(output)], check=True)
    return dict(duration=duration, cues=cues)


if __name__ == '__main__':
    directory = ROOT / '.cache/kokoro/recordings'
    directory.mkdir(parents=True, exist_ok=True)
    data = json.loads((directory.parent / 'scripts.json').read_text())
    wizard = Wizard()
    readings = {}
    for name, lines in data.items():
        readings[name] = record(wizard, name, lines, directory)
        print('Ready:', name, readings[name]['duration'], flush=True)
    # One caption per line keeps changes to individual timings easy to review.
    records = []
    for name, track in readings.items():
        cues = ',\n      '.join(json.dumps(line, ensure_ascii=False) for line in track['cues'])
        records.append(f'  "{name}": {{\n    "duration": {track["duration"]},\n    "cues": [\n      {cues}\n    ]\n  }}')
    (directory / 'narration.json').write_text('{\n' + ',\n'.join(records) + '\n}\n')
