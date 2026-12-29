"""Record only the missing clips for one authoring run. No playback server imports this."""
import json
from pathlib import Path
import re
import sys
from tempfile import NamedTemporaryFile

from wizard import Wizard, mp3


def render(output):
    narrator = Wizard()
    for raw in sys.stdin:
        key, text = json.loads(raw)
        if not re.fullmatch(r'[0-9a-f]{64}', key) or not 0 < len(text) <= 320:
            raise ValueError('Invalid recording job')
        audio = mp3(narrator.pcm(text))
        if not 250 < len(audio) < 1_000_000:
            raise ValueError(f'Unexpected clip size for {key}')
        with NamedTemporaryFile(dir=output, suffix='.tmp', delete=False) as staged:
            staged.write(audio)
        Path(staged.name).replace(output / (key + '.mp3'))
        print(key, flush=True)


if __name__ == '__main__':
    render(Path(sys.argv[1]))
