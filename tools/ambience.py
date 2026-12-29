# /// script
# requires-python = ">=3.11,<3.15"
# dependencies = ["numpy>=2.1", "scipy>=1.14"]
# ///
"""Prepare the six optional environmental loops. This never reads the score.
Original field effects stay in .cache/location-audio. Only the edited, looping
PCM copies go to the viewer. Run once when replacing an effect.
"""
from pathlib import Path
import math
import subprocess
import json
import tempfile

import numpy as np
from scipy.io import wavfile
from scipy.ndimage import maximum_filter1d, gaussian_filter1d
from scipy.signal import butter, resample_poly, sosfiltfilt

ROOT = Path(__file__).resolve().parents[1]
PRIVATE = ROOT / '.cache/location-audio'
OUT = ROOT / 'public/ambience'
RATE = 24000
# Head trim, tail trim and splice length, in seconds.
EDITS = {
    'fire': (.32, .24, 1.07),
    'water': (.29, .4, 1.94),
    'wind': (.37, 1.34, 2.11),
    'forest': (.32, .4, 2.56),
    'coast': (.32, .3, 1.95),
    'cavern': (.38, .48, 1.78),
}


def loudness(target):
    result = subprocess.run(['ffmpeg', '-hide_banner', '-nostats', '-i', str(target),
                             '-af', 'loudnorm=print_format=json', '-f', 'null', '-'],
                            text=True, check=True, capture_output=True)
    stats, _ = json.JSONDecoder().raw_decode(result.stderr[result.stderr.rfind('{'):])
    return float(stats['input_i']), float(stats['input_tp'])


def bake(name, head, tail, seconds):
    raw, = (PRIVATE / name).glob('*.wav')
    rate, pcm = wavfile.read(raw)
    if pcm.dtype != np.int16 or pcm.ndim != 2:
        raise ValueError('Expected signed 16-bit stereo input')
    signal = resample_poly(pcm.astype(float)/32768., RATE, rate, axis=0)
    filtered = sosfiltfilt(butter(2, 54, 'highpass', fs=RATE, output='sos'), signal, axis=0)
    cut = filtered[round(head*RATE):-round(tail*RATE)]
    if name == 'fire':
        # A few sharp pops mask the embers when the mix is peak limited.
        # Stereo-linked, lookahead reduction leaves the room tone intact.
        envelope = np.max(np.abs(cut), axis=1)
        threshold = np.quantile(envelope, .9975)
        transient = maximum_filter1d(envelope, round(.013*RATE))
        db = 20*np.log10(np.maximum(1., transient/threshold))
        reduction = gaussian_filter1d(db, .002*RATE)
        cut = cut * 10**(-.81*reduction[:, None]/20)
    n = round(seconds*RATE)
    # Put the start of the file inside the original take. At playback wrap
    # the two adjacent samples are neighbours from the source.
    angle = np.linspace(0, math.pi/2, n)[:, None]
    splice = cut[-n:]*np.cos(angle) + cut[:n]*np.sin(angle)
    joined = np.roll(np.concatenate((cut[n:-n], splice)), len(cut)//3, axis=0)
    with tempfile.TemporaryDirectory() as tmp:
        working = Path(tmp) / 'working.wav'
        wavfile.write(working, RATE, joined.astype(np.float32))
        level, peak = loudness(working)
    if not math.isfinite(level+peak):
        raise ValueError('Silent source')
    gain = min(-22-level, -4-peak)
    scaled = np.rint(joined*32767.*10**(gain/20))
    if np.abs(scaled).max() > 32767:
        raise ValueError('Peak clipping')
    wav = OUT / (name+'.wav')
    wavfile.write(wav, RATE, scaled.astype(np.int16))
    print(name, round(len(joined)/RATE, 2), 'seconds, LUFS/peak', loudness(wav))


if __name__ == '__main__':
    OUT.mkdir(parents=True, exist_ok=True)
    for key, edit in EDITS.items():
        bake(key, *edit)
