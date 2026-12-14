"""Measures a music sketch the way we learned to check one before the creator hears it.

Usage: python audio-src/music_measure.py <sketch name> [reference.wav ...]

Prints, for the sketch:
- each tagged part's level against the whole dry mix (tag notes with part="..." in Song.put / Song.line),
- the octave balance (share of energy per octave, in dB of the total),
- peak-to-average (dB).
Reference recordings (for example a soundtrack track the creator supplied) get the same octave balance and
peak-to-average, for comparison. Keep reference recordings out of the repository.
Targets are in docs/AUDIO_STYLE.md (Music, "Mixing targets").
"""
import os
import sys
import wave

import numpy as np
from scipy.signal import welch

sys.path.insert(0, os.path.dirname(__file__))
import music_study as ms  # noqa: E402

OCTAVES = [(63, 125), (125, 250), (250, 500), (500, 1000), (1000, 2000), (2000, 4000)]


def db(x):
    return 20 * np.log10(np.sqrt(np.mean(np.square(x))) + 1e-12)


def octaves(mono, sr):
    fr, p = welch(mono, sr, nperseg=8192)
    tot = p.sum()
    return " ".join(f"{10 * np.log10(p[(fr >= a) & (fr < b)].sum() / tot + 1e-12):6.1f}" for a, b in OCTAVES)


def crest(x):
    return 20 * np.log10(np.max(np.abs(x)) / (np.sqrt(np.mean(np.square(x))) + 1e-12))


def read_wav(path):
    with wave.open(path) as w:
        sr, ch, width = w.getframerate(), w.getnchannels(), w.getsampwidth()
        data = np.frombuffer(w.readframes(w.getnframes()), {2: "<i2", 4: "<i4"}[width]).astype(float)
    data = data.reshape(-1, ch) / (2 ** (8 * width - 1))
    return data.mean(1), sr


if __name__ == "__main__":
    name = sys.argv[1]
    out = ms.SKETCHES[name]()
    song = ms.LAST_SONG
    print(f"{name}: {out.shape[1] / ms.SR:.1f} s, peak-to-average {crest(out.mean(0)):.1f} dB")
    print("octaves 63|125|250|500|1k|2k Hz (dB of total):", octaves(out.mean(0), ms.SR))
    if song.parts:
        whole = db(song.mix)
        for part, sig in sorted(song.parts.items(), key=lambda kv: -db(kv[1])):
            print(f"  {part:14s} {db(sig) - whole:+6.1f} dB against the whole mix")
    else:
        print("  (no tagged parts: add part=... to Song.put / Song.line to measure them)")
    for path in sys.argv[2:]:
        mono, sr = read_wav(path)
        print(f"{os.path.basename(path)}: peak-to-average {crest(mono):.1f} dB; octaves {octaves(mono, sr)}")
