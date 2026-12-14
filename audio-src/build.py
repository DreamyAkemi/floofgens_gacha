"""Renders FloofQuest's game sounds into godot/assets/audio/sfx/ (44.1 kHz, 16-bit mono WAV).

Usage (from the repository root):  python audio-src/build.py [name ...]
With no names it rebuilds every sound. Each file plays in Godot as FQSound.play("<name>").

To add a sound: write a recipe in fqsound.py in the agreed style (docs/AUDIO_STYLE.md), add a line to SOUNDS below,
run this script, then reimport (godot --headless --path godot --import), then audition it with the creator before using it in the game.
"""
import os
import re
import sys

import numpy as np
from scipy.io import wavfile

import fqsound as fq

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "godot", "assets", "audio", "sfx")

# name: (recipe, compress?). Dialogue is never compressed (see docs/AUDIO_STYLE.md).
SOUNDS = {
    "ui_click": (fq.ui_click, True),
    "dialogue_tick": (fq.dialogue_tick, False),
}


def keep_uncompressed(path):
    """Godot imports WAVs with lossy QOA compression by default, which would alter the approved sounds,
    and FQSound's dialogue voice reads the raw samples. Import them as plain 16-bit PCM instead."""
    imp = path + ".import"
    if os.path.exists(imp):
        text = open(imp, encoding="utf-8").read()
        text = re.sub(r"compress/mode=\d+", "compress/mode=0", text)
    else:  # Godot fills in the rest on the next import
        text = '[remap]\n\nimporter="wav"\ntype="AudioStreamWAV"\n\n[params]\n\ncompress/mode=0\n'
    open(imp, "w", encoding="utf-8", newline="\n").write(text)


def build(name):
    recipe, squeeze = SOUNDS[name]
    fq.seed(name)
    x = fq.finish(fq.ds(recipe(), squeeze))
    path = os.path.normpath(os.path.join(OUT, name + ".wav"))
    wavfile.write(path, fq.SR, (x * 32767).astype(np.int16))
    keep_uncompressed(path)
    print(f"{name}: {len(x) / fq.SR:.2f}s -> {path}")


if __name__ == "__main__":
    os.makedirs(OUT, exist_ok=True)
    for n in sys.argv[1:] or SOUNDS:
        build(n)
