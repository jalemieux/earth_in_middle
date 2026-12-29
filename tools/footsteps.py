# /// script
# requires-python = ">=3.11,<3.15"
# dependencies = ["numpy>=2.1", "scipy>=1.14"]
# ///
"""Turn the four private Sound Foley takes into short, individual footfalls.

Each mono file contains six half-second slots. The viewer triggers just one
slot per stride. No generated pacing or background from the take is looped.
"""
from pathlib import Path

import numpy as np
from scipy.io import wavfile
from scipy.signal import butter, resample_poly, sosfiltfilt

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / ".cache/location-audio"
OUTPUT = ROOT / "public/ambience"
RATE = 24_000
# Audible contacts in each reviewed original. Exclude tail movement, stray
# scuffs and the very soft beginning and end of the lawn recording.
MARKS = {
    "stone": [1.43, 2.54, 3.63, 4.75, 5.80, 6.90],
    "wood": [1.25, 2.37, 3.44, 4.53, 5.63, 6.71],
    "trail": [.22, 1.25, 2.23, 3.22, 4.14, 5.15],
    "grass": [2.46, 3.54, 4.53, 5.60, 6.66, 7.63],
}


def high(x, hz):
    return sosfiltfilt(butter(2, hz, fs=RATE, btype="highpass", output="sos"), x)


def footfall(x, at):
    # Look for the first contact just before the strongest part of the step.
    start = round((at - .159) * RATE)
    search = x[start:start + round(.22 * RATE)]
    amplitude = np.sqrt(np.mean(search.reshape(-1, 48) ** 2, axis=1))
    onset = int(np.argmax(amplitude >= amplitude.max() * .089)) * 48
    start += max(0, onset - round(.012 * RATE))
    sample = x[start:start + RATE // 2].copy()
    sample[:120] *= np.sin(np.linspace(0, np.pi / 2, 120)) ** 2
    sample[6720:] *= np.cos(np.linspace(0, np.pi / 2, len(sample) - 6720)) ** 2
    # Match short contacts using a weighted average. A peak ceiling keeps
    # the sharper gravel transients below full scale without hard clipping.
    weighted = high(sample, 95) + .56 * high(sample, 2000)
    rms = np.sqrt(np.mean(weighted ** 2))
    if rms < 1e-6 or not np.isfinite(rms):
        raise ValueError(f"Missing contact at {at:.2f} s")
    return sample * min(.052 / rms, .82 / np.max(np.abs(sample)))


def main():
    OUTPUT.mkdir(parents=True, exist_ok=True)
    for name, times in MARKS.items():
        source, = (SOURCE / (name + "-step")).glob("*.wav")
        rate, raw = wavfile.read(source)
        x = raw.astype(np.float64)
        if x.ndim == 2:
            x = x.mean(axis=1)
        clean = high(resample_poly(x, RATE, rate), 57)
        steps = [footfall(clean, peak) for peak in times]
        reel = np.concatenate(steps)
        if len(reel) != 3 * RATE:
            raise ValueError("Short take")
        wavfile.write(OUTPUT / f"step-{name}.wav", RATE, np.rint(reel * 32767).astype(np.int16))
        print(name, "dB RMS per contact", " ".join(f"{10*np.log10(np.mean(s*s)):.1f}" for s in steps))


if __name__ == "__main__":
    main()
