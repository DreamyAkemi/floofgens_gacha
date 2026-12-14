"""The approved music as seamless loops, under generic names the game can keep using (2026-12-14).

    python audio-src/loops.py <out_dir> [battle_regular battle_boss home_screen]

Each track loops as a whole, intro included. The piece is rendered once without its ending, with room after the loop
point; everything that rings past the loop point (note releases, the room's echo) is folded back onto the start, the
way it would sound if the piece went on into its next round. The fold is exact because mixing and echo are linear,
so the join is as smooth as any other moment of the piece. Each WAV carries a "smpl" chunk marking the whole file as
a forward loop (Godot's WAV import can detect it), and the level is set like every approved track: peak -1.5 dBFS,
no compression, no fade.
"""
import os
import struct
import sys

import numpy as np

import battle_sampled as bs
import menu_sampled as mm
import sampler as sm

SR = sm.SR

# name: (render without the ending, tempo, loop length in beats, the approved piece it is)
TRACKS = {
    "battle_regular": (lambda: bs.fiddle_mix("oboe", bs.FIDDLE_OBOE_MIX2, bs.FIDDLE_OBOE_MONO, loop=True), 140, 68,
                       "battle_fiddle_oboe_final"),
    "battle_boss": (lambda: bs.siege_mix(soar=bs.SIEGE_SOAR_FINAL, loop_render=True), 172, 136,
                    "battle_boss_siege_final"),
    "home_screen": (lambda: mm.willow_mix("m_recorder_soft", 94, soft=True, loop=True), 94, 72,
                    "menu_willow_recorder"),
}


def fold(x, period):
    """Everything past the loop point, laid back over the start (as many rounds as the tail lasts)."""
    y = x[:, :period].copy()
    for k in range(1, int(np.ceil(x.shape[1] / period))):
        seg = x[:, k * period:(k + 1) * period]
        y[:, :seg.shape[1]] += seg
    return y


def loop_track(name):
    make, bpm, beats, _ = TRACKS[name]
    raw = make()
    period = int(round(beats * 60 / bpm * SR))
    y = fold(raw, period)
    return y / (np.max(np.abs(y)) + 1e-9) * 10 ** (-1.5 / 20), period


def write_loop_wav(path, x):
    """16-bit stereo WAV with a smpl chunk: one forward loop over the whole file."""
    pcm = (np.clip(x.T, -1, 1) * 32767).round().astype("<i2").tobytes()
    n = x.shape[1]
    fmt = struct.pack("<HHIIHH", 1, 2, SR, SR * 4, 4, 16)
    smpl = struct.pack("<9I", 0, 0, int(round(1e9 / SR)), 60, 0, 0, 0, 1, 0) + struct.pack("<6I", 0, 0, 0, n - 1, 0, 0)
    body = b"WAVE" + b"fmt " + struct.pack("<I", len(fmt)) + fmt + b"smpl" + struct.pack("<I", len(smpl)) + smpl
    body += b"data" + struct.pack("<I", len(pcm)) + pcm
    with open(path, "wb") as fh:
        fh.write(b"RIFF" + struct.pack("<I", len(body)) + body)


if __name__ == "__main__":
    out = sys.argv[1]
    os.makedirs(out, exist_ok=True)
    for name in sys.argv[2:] or TRACKS:
        x, period = loop_track(name)
        write_loop_wav(os.path.join(out, name + ".wav"), x)
        print(f"{name}: {period / SR:.2f} s loop ({TRACKS[name][2]} beats at {TRACKS[name][1]} bpm), "
              f"from {TRACKS[name][3]}")
