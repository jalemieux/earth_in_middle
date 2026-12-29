# /// script
# requires-python = ">=3.11,<3.15"
# dependencies = ["numpy>=2.1", "opencv-python-headless>=4.10", "pillow>=11"]
# ///
"""Build the atlas elevation pyramid from Pete Lewis's 16-bit grid.

The canonical levels share samples at tile and LOD boundaries. Heights are
signed little-endian metres. Transport applies a horizontal delta then gzip.
"""
import argparse
import gzip
import hashlib
import json
import os
from pathlib import Path
import shutil
import urllib.request
import zipfile

import cv2
import numpy as np

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "data"
CACHE = ROOT / ".cache" / "input"
OUT = ROOT / os.environ.get("WORLD_OUTPUT","generated")
WORLD = json.loads((DATA / "world.json").read_text())
TERRAIN = WORLD["terrain"]
EXTENT = WORLD["coordinates"]["extentKm"]
CELLS = 4032
SIDE = 8 * CELLS


def source():
    CACHE.mkdir(parents=True, exist_ok=True)
    path = CACHE / "medem-tiles.zip"
    if not path.exists():
        print("Downloading the 731 MiB elevation source…", flush=True)
        part = path.with_suffix(".part")
        with urllib.request.urlopen(TERRAIN["source"], timeout=120) as response, part.open("wb") as dst:
            shutil.copyfileobj(response, dst)
        part.replace(path)
    with path.open("rb") as f:
        if hashlib.file_digest(f, 'sha256').hexdigest() != TERRAIN["sha256"]:
            raise ValueError(f"Elevation archive failed verification. Remove {path} and retry.")
    return zipfile.ZipFile(path)


def encode(path, h):
    delta = h.astype("<i2")
    delta[:, 1:] -= delta[:, :-1]
    tmp = path.with_suffix(".temp")
    tmp.write_bytes(gzip.compress(delta.tobytes(), compresslevel=3, mtime=0))
    tmp.replace(path)


def elevation():
    curve = np.array(TERRAIN["heightCurve"]).T
    # The 5584 shelf belongs to both inland lakes and shallow coastal seas.
    lut = np.interp(np.arange(65536), *curve).round().astype(np.int16)
    for level in TERRAIN["levels"]:
        (OUT / level["id"]).mkdir(parents=True, exist_ok=True)
    overview = np.empty((2017, 2017), np.int16)
    regional = np.empty((8065, 8065), np.int16)
    north = [None] * 8
    with source() as archive:
        for j in range(8):
            for i in range(8):
                path = f"tiles/MEDEM_x{i}_y{7-j}.png"
                raw = cv2.imdecode(np.frombuffer(archive.read(path), np.uint8), cv2.IMREAD_UNCHANGED)
                assert raw.shape == (CELLS + 1, CELLS + 1) and raw.dtype == np.uint16
                h = lut[raw]
                # The exported engine grid has an artificial high rim in its
                # outer 8 km. Continue the interior back over that padding.
                pad = 88
                if not i:
                    h[:, :pad] = h[:, 2*pad:pad:-1]
                if i == 7:
                    h[:, -pad:] = h[:, -pad-2:-2*pad-2:-1]
                if not j:
                    h[:pad, :] = h[2*pad:pad:-1, :]
                if j == 7:
                    h[-pad:, :] = h[-pad-2:-2*pad-2:-1, :]
                # Shared edges in the source differ by a few quantization steps.
                # Let the northern/western tile own the shared row/column.
                if i:
                    h[:, 0] = west
                if j:
                    h[0, :] = north[i]
                north[i], west = h[-1, :].copy(), h[:, -1].copy()
                for tz in range(4):
                    for tx in range(4):
                        sub = h[tz*1008:tz*1008+1009, tx*1008:tx*1008+1009]
                        encode(OUT / "detail" / f"{i*4+tx}-{j*4+tz}.bin.gz", sub)
                sample = h[::4, ::4]
                if i:
                    assert np.array_equal(sample[:,0], regional[j*1008:j*1008+1009, i*1008])
                if j:
                    assert np.array_equal(sample[0,:], regional[j*1008, i*1008:i*1008+1009])
                regional[j*1008:j*1008+1009, i*1008:i*1008+1009] = sample
                overview[j*252:j*252+253, i*252:i*252+253] = h[::16, ::16]
                encode(OUT / "regional" / f"{i}-{j}.bin.gz", sample)
            print(f"Built rows {j*4+1}–{j*4+4} of 32", flush=True)
    encode(OUT / "overview" / "0-0.bin.gz", overview)
    np.save(CACHE / "regional.npy", regional)
    return regional


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--colors-only", action="store_true")
    parser.add_argument("--elevation-only", action="store_true")
    parser.add_argument("--preview", action="store_true")
    args = parser.parse_args()
    OUT.mkdir(exist_ok=True)
    h = np.load(CACHE / "regional.npy") if args.colors_only else elevation()
    if not args.elevation_only:
        from relief import bake
        bake(h, WORLD, OUT, DATA, args.preview)


if __name__ == "__main__":
    main()
