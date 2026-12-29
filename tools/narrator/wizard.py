"""Kokoro inference for the atlas. Called on a private pipe, never a network listener."""
import base64
import json
from pathlib import Path
import re
import sys
import time

import lameenc
import numpy as np
import onnxruntime as rt
from kokoro_onnx import Kokoro
from phonemizer.backend import EspeakBackend

HERE = Path(__file__).resolve().parent
MODELS = HERE.parents[1] / '.cache/kokoro'
# The Archivist was auditioned at this rate. Both encoders resample the same
# waveform to standard delivery rates without changing its pitch or pace.
RATE = 20950
SPEED = .81
NAMES = json.loads((HERE / 'pronunciation.json').read_text())
NAMES = {word.replace('’', "'"): phones for word, phones in NAMES.items()}
NAME = re.compile(r"(?<!\w)(" + '|'.join(map(re.escape, sorted(NAMES, key=len, reverse=True))) + r")('s)?(?!\w)")
ONES = 'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split()
TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety']
DATE = re.compile(r'\b([1-9]|[12]\d|3[01]) (January|February|March|April|May|June|July|August|September|October|November|December)\b')


def number(n):
    return ONES[n] if n < 20 else TENS[n // 10] + ((' ' + ONES[n % 10]) if n % 10 else '')


def year(m):
    n = int(m[0])
    a, b = divmod(n, 100)
    if not b or n % 1000 < 10:
        return m[0]
    return number(a) + (' oh ' if b < 10 else ' ') + number(b)


def day(m):
    n = int(m[1])
    irregular = {1:'first', 2:'second', 3:'third', 5:'fifth', 8:'eighth', 9:'ninth',
                 12:'twelfth', 20:'twentieth', 30:'thirtieth'}
    last = n % 10 if n > 20 and n % 10 else n
    ordinal = irregular.get(last, number(last)+'th')
    if last != n:
        ordinal = number(n-last) + ' ' + ordinal
    return 'the ' + ordinal + ' of ' + m[2]


def words(text):
    # Keep the rendering independent of the browser's own pronunciation hints.
    text = text.replace('’', "'").replace('—', ', ').replace('–', ' to ')
    text = DATE.sub(day, text)
    text = re.sub(r'\b[1-4]\d{3}\b', year, text)
    text = re.sub(r'\b3D\b', 'three D', text)
    text = re.sub(r'\bJ\.?\s*R\.?\s*R\.?\s*Tolkien', 'Jay Ar Ar Tolkien', text)
    return (text if text.endswith(('.', '?', '!', ',', ';', ':')) else text + '.').strip()


class Wizard:
    def __init__(self):
        options = rt.SessionOptions()
        options.intra_op_num_threads = 5
        options.inter_op_num_threads = 1
        options.add_session_config_entry('session.intra_op.allow_spinning', '0')
        session = rt.InferenceSession(str(MODELS / 'kokoro-v1.0.onnx'), sess_options=options,
                                      providers=['CPUExecutionProvider'])
        self.engine = Kokoro.from_session(session, str(MODELS / 'voices-v1.0.bin'))
        # Kokoro's first 128 features shape the timbre, the rest the prosody.
        # Use the same blend as sample D, without adding any rasp to the audio.
        get = self.engine.get_voice_style
        lewis, santa, michael = get('bm_lewis'), get('am_santa'), get('am_michael')
        timbre = .67 * lewis + .33 * santa
        prosody = .51 * michael + .33 * lewis + .16 * santa
        self.voice = np.concatenate((timbre[..., :128], prosody[..., 128:]), axis=-1).astype(np.float32)
        self.sounds = EspeakBackend('en-gb', preserve_punctuation=True, with_stress=True)
        assert not set(''.join(NAMES.values())).difference(self.engine.tokenizer.vocab)

    def phonemes(self, text):
        # Keep punctuation between adjacent names. Phonemize ordinary English
        # spans together so their natural weak forms survive.
        string = words(text)
        parts, end = [], 0
        def ordinary(s):
            s = s.strip()
            if s:
                parts.append(self.sounds.phonemize([s], strip=True)[0] if any(c.isalnum() for c in s) else s)
        for match in NAME.finditer(string):
            ordinary(string[end:match.start()])
            suffix = ''
            phone = NAMES[match[1]]
            if match[2]:
                suffix = 'ɪz' if phone.endswith(('s','z','ʃ','ʒ')) else 's' if phone[-1] in 'ptkfθ' else 'z'
            parts.append(phone + suffix)
            end = match.end()
        ordinary(string[end:])
        ipa = re.sub(r'\s+([,.;:!?])', r'\1', ' '.join(parts))
        return self.engine.tokenizer.known(ipa).strip()

    def pcm(self, text):
        ipa = self.phonemes(text)
        x, _ = self.engine.create(ipa, self.voice, speed=SPEED, lang='en-gb', is_phonemes=True)
        if not len(x) or not np.all(np.isfinite(x)):
            raise ValueError('No usable samples')
        # A single gain per line preserves the quiet consonants and natural
        # breaths. Leave headroom for the MP3 and AAC encoders.
        n = min(140, len(x)//2)
        x[:n] *= np.linspace(0, 1, n)
        x[-n:] *= np.linspace(1, 0, n)
        rms = max(.015, float(np.sqrt(np.mean(x*x))))
        x *= min(.105 / rms, .88 / max(.01, float(np.max(np.abs(x)))))
        return np.pad((x * 32767).astype('<i2'), (round(.04 * RATE), round(.30 * RATE)))


def mp3(x):
    encoder = lameenc.Encoder()
    encoder.set_bit_rate(96)
    encoder.set_in_sample_rate(RATE)
    encoder.set_out_sample_rate(22050)
    encoder.set_channels(1)
    encoder.set_quality(2)
    return bytes(encoder.encode(x.tobytes()) + encoder.flush())


def serve():
    wizard = Wizard()
    for line in sys.stdin:
        try:
            text = json.loads(line)
            if not isinstance(text, str) or not 0 < len(text) <= 320:
                raise ValueError('Unexpected passage')
            print(base64.b64encode(mp3(wizard.pcm(text))).decode('ascii'), flush=True)
        except Exception as e:
            print('Narration failed:', type(e).__name__, file=sys.stderr, flush=True)
            print('-', flush=True)


if __name__ == '__main__':
    if '--check' in sys.argv:
        start = time.monotonic()
        assert mp3(Wizard().pcm('Welcome to Middle-earth.'))
        print(f'Kokoro verified in {time.monotonic() - start:.2f}s')
    else:
        serve()
