"""FloofQuest sound library: the agreed style (docs/AUDIO_STYLE.md) as code.

Building blocks, the output stage and the approved recipes. build.py renders the game's sounds with it.
sfx_study.py is the archive of the listening studies that led here. Do not change it, so the studies stay reproducible.
"""
import zlib

import numpy as np
from scipy.signal import butter, fftconvolve, resample_poly, sosfilt

SR = 44100
rng = np.random.default_rng(0)


def seed(name):
    """Each sound gets its own fixed random stream, so a rebuild gives the same file."""
    global rng
    rng = np.random.default_rng(zlib.crc32(name.encode()))


# ---------- building blocks ----------

def n_of(d):
    return int(round(d * SR))


def tt(d):
    return np.arange(n_of(d)) / SR


def silence(d):
    return np.zeros(n_of(d))


def noise(d):
    return rng.standard_normal(n_of(d))


def filt(x, kind, f, order=2):
    return sosfilt(butter(order, f, kind, fs=SR, output="sos"), x)


def env_ad(d, attack, decay):
    """Linear attack, then exponential decay (decay = time constant in seconds)."""
    t = tt(d)
    e = np.exp(-t / decay)
    a = n_of(attack)
    if a > 0:
        e[:a] *= np.linspace(0, 1, a)
    return e


def glide(f0, f1, d):
    return f0 * (f1 / f0) ** np.linspace(0, 1, n_of(d))


def osc(freq):
    """Sine oscillator; freq is Hz per sample."""
    return np.sin(2 * np.pi * np.cumsum(freq) / SR)


def place(dst, src, at, gain=1.0):
    """Mixes src into dst at time `at`. Every layer ends on a short fade, never on a cut (a cut is a click)."""
    i = n_of(at)
    j = min(len(dst), i + len(src))
    seg = np.array(src[: j - i], dtype=float)
    fade = min(len(seg), n_of(0.02))
    seg[len(seg) - fade:] *= np.linspace(1, 0, fade)
    dst[i:j] += gain * seg
    return dst


def room(x, size=0.15, mix=0.06):
    """The approved tiny, dark room: a few close reflections and a very short tail, felt more than heard."""
    n = n_of(size)
    ir = np.zeros(n)
    for t, g in ((0.011, 0.5), (0.017, 0.35), (0.023, 0.3), (0.031, 0.22), (0.043, 0.15)):
        ir[n_of(t)] += g
    ir += noise(size) * np.exp(-tt(size) / (size / 5)) * 0.12
    ir = filt(ir, "lowpass", 2500)
    ir /= np.max(np.abs(ir))
    wet = fftconvolve(np.concatenate([x, silence(size)]), ir)[: len(x) + n]
    return np.concatenate([x, silence(size)]) + mix * wet / (np.max(np.abs(wet)) + 1e-9) * np.max(np.abs(x))


# ---------- output stage ----------

def compress(x, threshold_db=-20.0, ratio=4.0, attack=0.002, release=0.08):
    level = np.abs(x)
    env = np.empty_like(x)
    a = np.exp(-1 / (attack * SR))
    r = np.exp(-1 / (release * SR))
    e = 0.0
    for i, v in enumerate(level):
        e = a * e + (1 - a) * v if v > e else r * e + (1 - r) * v
        env[i] = e
    over = np.maximum(0, 20 * np.log10(env + 1e-9) - threshold_db)
    return x * 10 ** (-over * (1 - 1 / ratio) / 20)


def ds(x, squeeze=True):
    """The approved output filter (DS): optional compression, then 10-bit at 32 kHz.
    squeeze=False for dialogue: the compressor makes each letter's start hit (the 'woodpecker')."""
    x = x / (np.max(np.abs(x)) + 1e-9)
    if squeeze:
        x = compress(x)
    x = x / (np.max(np.abs(x)) + 1e-9)
    lo = resample_poly(x, 32768, SR)
    step = 2.0 / 2 ** 10
    x = resample_poly(np.round(lo / step) * step, SR, 32768)[: len(x)]
    return filt(x, "highpass", 60, order=1)


def finish(x, peak_db=-1.0):
    x = x - np.mean(x)
    fade = min(len(x), n_of(0.015))
    x[-fade:] *= np.linspace(1, 0, fade)
    return x / (np.max(np.abs(x)) + 1e-9) * 10 ** (peak_db / 20)


# ---------- approved recipes ----------

def mallet(f=620.0, decay=0.04, partial=0.3):
    """A warm wooden bar struck once: the fundamental, the bar's ~3.93x partial and a soft low thump."""
    d = max(0.12, decay * 4)
    fr = np.full(n_of(d), f)
    bar = osc(fr) * env_ad(d, 0.001, decay) + partial * osc(fr * 3.93) * env_ad(d, 0.0005, decay / 5)
    out = silence(d)
    place(out, bar, 0)
    place(out, filt(noise(0.01), "lowpass", 1500) * env_ad(0.01, 0, 0.002), 0, 0.4)
    return out


def ui_click():
    """APPROVED interface click (study 6): a quiet grace-note tap ~11% lower, then the main mallet strike 40 ms later."""
    out = silence(0.22)
    place(out, mallet(620.0 * 0.89, 0.02, partial=0.15), 0, 0.35)
    place(out, mallet(620.0, 0.05), 0.04, 1.0)
    return out


DIALOGUE_HZ = 330.0  # the tick is rendered at this pitch; Godot shifts it per character


def wood_tick(f=DIALOGUE_HZ, d=0.07):
    """Soft wooden tick: a gentle mallet (3 ms start), the bright partial at 8%, rounded off at 1.6 kHz."""
    fr = np.full(n_of(d), f)
    bar = osc(fr) * env_ad(d, 0.003, 0.032) + 0.08 * osc(fr * 3.93) * env_ad(d, 0.002, 0.006)
    return filt(bar, "lowpass", 1600)


def dialogue_tick():
    """APPROVED dialogue tick (study 7): one letter, with the tiny room baked in. Godot plays one per letter, 64 ms apart."""
    return room(wood_tick(), 0.15, 0.06)
