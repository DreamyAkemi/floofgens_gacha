"""FloofQuest audio direction study: a handful of procedural sound effects.

Usage: python audio-src/sfx_study.py <out_dir>
Writes each sound three times (44.1 kHz, 16-bit mono WAV) through the gba, ds and clean output stages. Everything is synthesised here:
no samples, no MIDI. See "master prompts/audio.txt" for the direction.
"""
import os
import sys

import numpy as np
from scipy.io import wavfile
from scipy.signal import butter, fftconvolve, resample_poly, sosfilt

SR = 44100
rng = np.random.default_rng(7)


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
    """Fast attack, exponential decay (decay = time constant in seconds)."""
    t = tt(d)
    e = np.exp(-t / decay)
    a = n_of(attack)
    if a > 0:
        e[:a] *= np.linspace(0, 1, a)
    return e


def glide(f0, f1, d, curve="exp"):
    t = np.linspace(0, 1, n_of(d))
    if curve == "exp":
        return f0 * (f1 / f0) ** t
    return f0 + (f1 - f0) * t


def osc(freq, shape="sine", duty=0.5):
    """freq: array of Hz per sample. Band-limited-ish shapes by additive odd/all harmonics."""
    ph = 2 * np.pi * np.cumsum(freq) / SR
    if shape == "sine":
        return np.sin(ph)
    if shape == "soft_square":  # first odd harmonics, rounded like a GBA pulse through a cheap speaker
        return sum(np.sin(k * ph) / k for k in (1, 3, 5, 7)) * 0.9
    if shape == "pulse":  # band-limited pulse wave with a duty cycle (12.5/25/50 %), the handheld staple
        top = int(min(40, SR / 2 / max(1.0, float(np.max(freq)))))
        return sum(2 / (k * np.pi) * np.sin(k * np.pi * duty) * np.cos(k * ph) for k in range(1, max(2, top)))
    if shape == "saw":
        top = int(min(24, SR / 2 / max(1.0, float(np.max(freq)))))
        return sum(np.sin(k * ph) / k for k in range(1, max(2, top)))
    raise ValueError(shape)


def svf(x, cutoff, q=0.7, mode="bp"):
    """Chamberlin state-variable filter with a per-sample cutoff (Hz)."""
    cutoff = np.broadcast_to(np.asarray(cutoff, dtype=float), x.shape)
    f = 2 * np.sin(np.pi * np.clip(cutoff, 20, SR / 6) / SR)
    damp = 1.0 / q
    lp = bp = 0.0
    out = np.empty_like(x)
    for i in range(len(x)):
        hp = x[i] - lp - damp * bp
        bp += f[i] * hp
        lp += f[i] * bp
        out[i] = bp if mode == "bp" else lp if mode == "lp" else hp
    return out


def pluck(freq, d, bright=0.5, decay=0.996):
    """Karplus-Strong plucked string."""
    period = max(2, int(SR / freq))
    buf = filt(rng.uniform(-1, 1, period), "lowpass", 1000 + 9000 * bright)
    out = np.empty(n_of(d))
    for i in range(len(out)):
        j = i % period
        out[i] = buf[j]
        buf[j] = decay * 0.5 * (buf[j] + buf[(j + 1) % period])
    return out


def place(dst, src, at, gain=1.0):
    i = n_of(at)
    j = min(len(dst), i + len(src))
    seg = np.array(src[: j - i], dtype=float)
    fade = min(len(seg), n_of(0.02))  # every layer ends on a short fade, never on a cut
    seg[len(seg) - fade:] *= np.linspace(1, 0, fade)
    dst[i:j] += gain * seg
    return dst


def compress(x, threshold_db=-20.0, ratio=4.0, attack=0.002, release=0.08):
    """Feed-forward compressor: evens out the level so sounds feel dense and punchy, as on handhelds."""
    level = np.abs(x)
    env = np.empty_like(x)
    a = np.exp(-1 / (attack * SR))
    r = np.exp(-1 / (release * SR))
    e = 0.0
    for i, v in enumerate(level):
        e = a * e + (1 - a) * v if v > e else r * e + (1 - r) * v
        env[i] = e
    db = 20 * np.log10(env + 1e-9)
    over = np.maximum(0, db - threshold_db)
    return x * 10 ** (-over * (1 - 1 / ratio) / 20)


def resample_hold(x, rate):
    """Down to the console's mixing rate, then back up with NO smoothing (sample-and-hold),
    the way the GBA plays its PCM: this is where the metallic grit comes from."""
    idx = np.arange(int(len(x) * rate / SR))
    lo = x[np.minimum(len(x) - 1, (idx * SR / rate).astype(int))]
    up = np.floor(np.arange(len(x)) * rate / SR).astype(int)
    return lo[np.minimum(len(lo) - 1, up)], lo


def quantise(x, bits):
    step = 2.0 / (2 ** bits)
    return np.round(x / step) * step


def console(x, kind, squeeze=True):
    """Output stage. gba: 8-bit samples mixed at ~18 kHz, no interpolation, small-speaker roll-off.
    ds: 10-bit output at ~32 kHz with interpolation, a little cleaner. clean: compression only."""
    x = x / (np.max(np.abs(x)) + 1e-9)
    if squeeze:  # dialogue skips this: the compressor lets each letter's first milliseconds through louder, a "hit"
        x = compress(x)
    if kind == "clean":
        return x
    if kind == "gba":
        x = filt(x, "lowpass", 8000, order=2)  # the console's own anti-alias is weak: leave some aliasing
        x = x / (np.max(np.abs(x)) + 1e-9)
        held, _ = resample_hold(quantise(x, 8), 18157)
        return filt(filt(held, "lowpass", 9000, order=1), "highpass", 90, order=1)
    if kind == "ds":
        x = x / (np.max(np.abs(x)) + 1e-9)
        lo = resample_poly(x, 32768, SR)
        x = resample_poly(quantise(lo, 10), SR, 32768)[: len(x)]
        return filt(x, "highpass", 60, order=1)
    raise ValueError(kind)


def finish(x, peak_db=-1.0):
    x = x - np.mean(x)
    fade = min(len(x), n_of(0.015))
    x[-fade:] *= np.linspace(1, 0, fade)
    return x / (np.max(np.abs(x)) + 1e-9) * 10 ** (peak_db / 20)


# ---------- the study sounds ----------

def click_tap():
    """Click 1, wooden tap: a crisp band-limited transient with a short mid knock under it. Barely any pitch."""
    out = silence(0.12)
    place(out, filt(noise(0.03), "bandpass", [900, 2600]) * env_ad(0.03, 0.0003, 0.005), 0, 1.0)
    place(out, osc(glide(820, 700, 0.04)) * env_ad(0.04, 0.0005, 0.01), 0, 0.5)
    return out


def click_switch():
    """Click 2, button: a press and a quieter release 40 ms later, like a real switch."""
    out = silence(0.14)
    for at, g, f in ((0, 1.0, 1000), (0.04, 0.45, 1250)):
        place(out, filt(noise(0.02), "bandpass", [f * 0.7, f * 2]) * env_ad(0.02, 0.0003, 0.004), at, g)
        place(out, osc(np.full(n_of(0.025), f * 0.6)) * env_ad(0.025, 0.0005, 0.006), at, g * 0.5)
    return out


def click_pip():
    """Click 3, cursor pip: a short soft pop that falls in pitch, with a tap at the front."""
    out = silence(0.12)
    place(out, osc(glide(950, 600, 0.05)) * env_ad(0.05, 0.001, 0.014), 0, 0.9)
    place(out, filt(noise(0.006), "bandpass", [1200, 3000]) * env_ad(0.006, 0, 0.0015), 0, 0.5)
    return out


def click_step(pitch=1250.0, level=0.3):
    """Interface click (from the creator's reference, 2026-12-14): a short tone in two steps,
    a quiet lead-in a little below the pitch for 40 ms, then the main tone for ~110 ms,
    with a soft hiss over it. The reference sat at ~1810 Hz, which the creator found too high."""
    out = silence(0.2)
    def tone(f, d):
        t = osc(np.full(n_of(d), f)) + 0.25 * osc(np.full(n_of(d), 2 * f))
        hiss = filt(noise(d), "bandpass", [f * 1.2, min(f * 3.5, 9000)]) * 0.12
        return t + hiss
    lead = tone(pitch * 0.89, 0.04) * level
    lead[: n_of(0.002)] *= np.linspace(0, 1, n_of(0.002))
    main = tone(pitch, 0.115) * np.linspace(1.0, 0.5, n_of(0.115))
    place(out, np.concatenate([lead, main]), 0, 1.0)  # one piece, so only the very end fades
    return out


LINE = "Hey! The path up the mountain is open now."
VOICES = [("low", 250), ("mid", 380), ("high", 560)]
SOFT_VOICES = [("low", 240), ("mid", 315), ("high", 450)]  # the reference voice sat at ~315 Hz


def blips_tick(gap=0.034):
    """Dialogue (approved style): one soft tick per letter at a steady pitch per voice.
    Rounded attack and no bright harmonics, so a long line never gets harsh."""
    out = silence(16.0)
    at = 0.1
    d = 0.032
    for _, base in VOICES:
        for ch in LINE:
            if ch.isalpha():
                b = osc(np.full(n_of(d), float(base)), "pulse", duty=0.5) * env_ad(d, 0.004, 0.011)
                place(out, filt(b, "lowpass", 1900), at, 0.7)
            at += gap * 5 if ch in "!?.," else gap
        at += 0.5
    return out[: n_of(at)]


def blips_soft(gap=0.06):
    """Dialogue (from the creator's reference, 2026-12-14): a nearly pure, softly started tone per letter
    that fades gently (about 11 dB over its length), with a touch of harmonics so it stays audible."""
    out = silence(16.0)
    at = 0.1
    d = 0.058
    for _, base in SOFT_VOICES:
        for ch in LINE:
            if ch.isalpha():
                f = np.full(n_of(d), float(base))
                b = osc(f) + 0.1 * osc(2 * f) + 0.08 * osc(3 * f)
                place(out, b * env_ad(d, 0.003, 0.045), at, 0.8)
            at += gap * 4 if ch in "!?.," else gap
        at += 0.5
    return out[: n_of(at)]


def click_then_line():
    """The two together, the way they play in a dialogue box: the click, then a line of ticks."""
    c = click_step(1250.0)
    out = np.concatenate([c, silence(0.05)])
    line = silence(6.0)
    at = 0.0
    for ch in LINE:
        if ch.isalpha():
            f = np.full(n_of(0.058), 315.0)
            place(line, (osc(f) + 0.1 * osc(2 * f) + 0.08 * osc(3 * f)) * env_ad(0.058, 0.003, 0.045), at, 0.45)
        at += 0.24 if ch in "!?.," else 0.06
    return np.concatenate([out, line[: n_of(at + 0.1)]])


def blips_chatter():
    """Dialogue style B: a pitched blip per syllable, hopping between a few notes like a voice."""
    out = silence(8.0)
    at = 0.1
    steps = [0, 2, 4, 5, 7]
    for _, base in VOICES:
        for word in LINE.split():
            for _ in range(max(1, sum(c in "aeiouy" for c in word.lower()))):
                f = base * 2 ** (rng.choice(steps) / 12)
                d = 0.055
                b = osc(glide(f * 1.03, f, d), "pulse", duty=0.25) * env_ad(d, 0.002, 0.02)
                place(out, filt(b, "bandpass", [base * 0.9, 3000]), at, 0.8)
                at += 0.085
            at += 0.25 if word[-1] in "!?.," else 0.05
        at += 0.5
    return out[: n_of(at)]


def swing_hit():
    """Physical: a directional swoosh, then a punchy impact (thump, knock and crack)."""
    out = silence(0.75)
    d = 0.2
    sweep = np.concatenate([glide(350, 2600, d * 0.6), glide(2600, 900, d * 0.4)])
    sw = svf(noise(d), sweep[: n_of(d)], q=1.6) * np.sin(np.linspace(0, np.pi, n_of(d))) ** 1.5
    place(out, sw, 0, 0.9)
    hit = 0.19
    place(out, osc(np.concatenate([glide(170, 42, 0.16), np.full(n_of(0.06), 42.0)])) * env_ad(0.22, 0.001, 0.07), hit, 1.0)
    place(out, filt(noise(0.08), "bandpass", [500, 1600]) * env_ad(0.08, 0.0005, 0.02), hit, 0.9)
    place(out, filt(noise(0.03), "highpass", 2500) * env_ad(0.03, 0, 0.006), hit, 0.7)
    out = np.tanh(2.2 * out)
    return out


def water():
    """Water: a splash, a run of rising bubbles and a short flowing tail."""
    out = silence(1.3)
    place(out, filt(noise(0.4), "lowpass", 2800) * env_ad(0.4, 0.004, 0.09), 0, 0.9)
    place(out, svf(noise(0.3), glide(3500, 900, 0.3), q=2) * env_ad(0.3, 0.002, 0.08), 0, 0.6)
    for _ in range(16):
        f0 = rng.uniform(550, 1500)
        d = rng.uniform(0.04, 0.08)
        bub = osc(glide(f0, f0 * 1.6, d)) * env_ad(d, 0.002, d / 2.5)
        place(out, bub, rng.uniform(0.06, 0.85), rng.uniform(0.25, 0.5))
    d = 0.9
    wob = 800 + 350 * np.sin(2 * np.pi * np.cumsum(rng.uniform(3, 7, n_of(d))) / SR)
    flow = svf(noise(d), wob, q=3) * np.sin(np.linspace(0, np.pi, n_of(d))) ** 2
    place(out, flow, 0.25, 0.22)
    return out


def fire():
    """Fire: an igniting whoosh, a burst and crackling embers."""
    out = silence(1.5)
    d = 1.2
    ign = svf(noise(d), np.concatenate([glide(180, 3200, 0.3), glide(3200, 900, d - 0.3)])[: n_of(d)], q=0.8, mode="lp")
    ign *= np.minimum(1, tt(d) / 0.25) * np.exp(-np.maximum(0, tt(d) - 0.25) / 0.35)
    place(out, ign, 0, 0.8)
    b = 0.24
    place(out, osc(glide(95, 38, 0.4)) * env_ad(0.4, 0.002, 0.12), b, 0.9)
    place(out, filt(noise(0.35), "lowpass", 450) * env_ad(0.35, 0.002, 0.09), b, 0.9)
    for _ in range(70):
        at = rng.uniform(0, 1.35) if rng.random() < 0.3 else rng.uniform(b, 1.1)
        d = rng.uniform(0.001, 0.004)
        pop = filt(noise(d + 0.004), "highpass", rng.uniform(1500, 4500)) * env_ad(d + 0.004, 0, d)
        place(out, pop, at, rng.uniform(0.15, 0.6))
    out = np.tanh(1.8 * out)
    return out


def light():
    """Light: a delicate shimmer of harmonic partials that bloom upward, with a few sparkles."""
    d = 1.6
    out = silence(d)
    base = 523.25 / 2
    for k, h in enumerate(range(4, 14)):
        start = 0.03 * k
        n = d - start
        trem = 0.7 + 0.3 * np.sin(2 * np.pi * rng.uniform(5, 11) * tt(n) + rng.uniform(0, 6))
        partial = osc(np.full(n_of(n), base * h * (1 + rng.uniform(-0.002, 0.002)))) * trem
        partial *= env_ad(n, 0.06, 0.5 - 0.02 * k) / (1 + 0.15 * k)
        place(out, partial, start, 0.35)
    for _ in range(9):
        f = rng.uniform(3000, 6000)
        place(out, osc(np.full(n_of(0.12), f)) * env_ad(0.12, 0.001, 0.03), rng.uniform(0.05, 0.9), 0.12)
    return out


def dark():
    """Dark: detuned voices descending through a closing resonant filter, with distortion and a sub."""
    d = 1.4
    out = silence(d + 0.1)
    voices = sum(osc(glide(220 * r, 66 * r, d), "saw") for r in (1.0, 1.012, 0.497))
    cut = glide(2200, 140, d)
    body = svf(voices, cut, q=5, mode="lp")
    body *= np.minimum(1, tt(d) / 0.08) * np.exp(-tt(d) / 0.7)
    body *= 1 + 0.35 * np.sin(2 * np.pi * 31 * tt(d))  # uneasy ring
    place(out, np.tanh(3.5 * body / (np.max(np.abs(body)) + 1e-9)), 0, 0.7)
    place(out, osc(glide(58, 34, d)) * env_ad(d, 0.03, 0.5), 0, 0.6)
    return out


# ---------- study 5: four very different clicks ----------

def click_bell():
    """Click A, glass bell: a short soft FM ping, crystalline but mid-pitched."""
    d = 0.12
    t = tt(d)
    mod = 1.4 * np.exp(-t / 0.02) * np.sin(2 * np.pi * 2 * 880 * t)
    return np.sin(2 * np.pi * 880 * t + mod) * env_ad(d, 0.001, 0.03)


def click_marimba():
    """Click B, wooden mallet: a warm wooden bar struck once (fundamental plus the bar's ~4x partial)."""
    d = 0.12
    f = 620.0
    bar = osc(np.full(n_of(d), f)) * env_ad(d, 0.001, 0.04) + 0.3 * osc(np.full(n_of(d), f * 3.93)) * env_ad(d, 0.0005, 0.008)
    thump = filt(noise(0.01), "lowpass", 1500) * env_ad(0.01, 0, 0.002)
    out = silence(d)
    place(out, bar, 0)
    place(out, thump, 0, 0.4)
    return out


def click_plip():
    """Click C, plip: a tiny upward bubble, quick and cute."""
    d = 0.06
    return osc(glide(480, 1150, d)) * env_ad(d, 0.002, 0.018)


def click_paper():
    """Click D, parchment flick: a soft paper swish with a muted knock, no pitch at all. Easiest on the ear when repeated."""
    out = silence(0.1)
    d = 0.045
    place(out, filt(svf(noise(d), glide(1500, 800, d), q=1.5), "lowpass", 2200, order=4) * np.sin(np.linspace(0, np.pi, n_of(d))), 0, 0.8)
    place(out, osc(glide(170, 120, 0.04)) * env_ad(0.04, 0.001, 0.01), 0.018, 0.7)
    return out


def click_repeat():
    """The 1250 Hz click ten times, each with a slightly different pitch (+-3%) and level, as Godot would play it."""
    out = silence(10 * 0.22)
    for k in range(10):
        place(out, click_step(1250.0 * 2 ** (rng.uniform(-0.5, 0.5) / 12)), k * 0.22, rng.uniform(0.8, 1.0))
    return out


# ---------- study 5: four very different dialogue voices ----------

def _line(make, gap=0.062, per="letter"):
    """Plays LINE with one sound per letter (or per syllable), pausing at punctuation."""
    out = silence(12.0)
    at = 0.1
    if per == "letter":
        for i, ch in enumerate(LINE):
            if ch.isalpha():
                place(out, make(i), at, 0.8)
            at += gap * 4 if ch in "!?.," else gap
    else:
        k = 0
        for w, word in enumerate(LINE.split()):
            for _ in range(max(1, sum(c in "aeiouy" for c in word.lower()))):
                place(out, make(k, word), at, 0.8)
                at += gap
                k += 1
            at += gap * 3 if word[-1] in "!?.," else gap * 0.5
    return out[: n_of(at + 0.1)]


def voice_wood():
    """Voice A, wooden: a small mallet on a wooden bar for each letter."""
    def make(i):
        d = 0.06
        f = np.full(n_of(d), 330.0)
        return osc(f) * env_ad(d, 0.001, 0.03) + 0.2 * osc(f * 3.93) * env_ad(d, 0.0005, 0.006)
    return _line(make, 0.064)


def voice_murmur():
    """Voice B, murmur: a soft breathy vowel per syllable (filtered noise shaped like 'ah', 'oh', 'eh'),
    like a character mumbling under their breath. No pitch."""
    vowels = [(700, 1150), (450, 850), (550, 1750), (380, 1000)]
    def make(k, word):
        d = 0.075
        f1, f2 = vowels[(k * 7 + len(word)) % len(vowels)]
        n = noise(d)
        v = filt(n, "bandpass", [f1 * 0.85, f1 * 1.15]) + 0.6 * filt(n, "bandpass", [f2 * 0.9, f2 * 1.1])
        return v * np.sin(np.linspace(0, np.pi, n_of(d))) ** 1.5
    return _line(make, 0.1, per="syllable")


def voice_musicbox():
    """Voice C, music box: a small soft pluck per letter, a gentle tinkle."""
    def make(i):
        d = 0.09
        return filt(pluck(523.25, d, bright=0.1, decay=0.992), "lowpass", 1500, order=4) * env_ad(d, 0.002, 0.035)
    return _line(make, 0.066)


def voice_hum():
    """Voice D, hum: a round little creature-like 'mm' per syllable that glides between pitches,
    rising at the question-like start and falling at the end of the sentence."""
    contour = [0, 3, 5, 3, 2, 0, 2, 4, 2, 0, -2, -3, -5]
    def make(k, word):
        d = 0.1
        f0 = 300 * 2 ** (contour[k % len(contour)] / 12)
        f = glide(f0 * 0.97, f0, d) * (1 + 0.012 * np.sin(2 * np.pi * 7 * tt(d)))
        tone = osc(f) + 0.15 * osc(2 * f)
        return filt(tone, "lowpass", 1200) * np.sin(np.linspace(0, np.pi, n_of(d))) ** 0.8
    return _line(make, 0.11, per="syllable")


# ---------- study 6: wooden voice and mallet variations ----------

def room(x, size=0.15, mix=0.06):
    """A tiny, dark room: a few early reflections and a very short soft tail, mostly felt rather than heard.
    size is the tail length in seconds, mix how much of it is added."""
    n = n_of(size)
    ir = np.zeros(n)
    for t, g in ((0.011, 0.5), (0.017, 0.35), (0.023, 0.3), (0.031, 0.22), (0.043, 0.15)):  # small-room reflections
        ir[n_of(t)] += g
    ir += noise(size) * np.exp(-tt(size) / (size / 5)) * 0.12
    ir = filt(ir, "lowpass", 2500)
    ir /= np.max(np.abs(ir))
    wet = fftconvolve(np.concatenate([x, silence(size)]), ir)[: len(x) + n]
    return np.concatenate([x, silence(size)]) + mix * wet / (np.max(np.abs(wet)) + 1e-9) * np.max(np.abs(x))


def wood_tick(f=330.0, d=0.07):
    """Softened wooden tick: a gentler mallet (3 ms start), the bar's bright partial much quieter, rounded off at 1.6 kHz."""
    fr = np.full(n_of(d), f)
    bar = osc(fr) * env_ad(d, 0.003, 0.032) + 0.08 * osc(fr * 3.93) * env_ad(d, 0.002, 0.006)
    return filt(bar, "lowpass", 1600)


def voice_wood_soft(mix=0.0, size=0.15):
    out = _line(lambda i: wood_tick(), 0.064)
    return room(out, size, mix) if mix else out


def mallet(f=620.0, decay=0.04, partial=0.3, d=None):
    d = d or max(0.12, decay * 4)
    fr = np.full(n_of(d), f)
    bar = osc(fr) * env_ad(d, 0.001, decay) + partial * osc(fr * 3.93) * env_ad(d, 0.0005, decay / 5)
    out = silence(d)
    place(out, bar, 0)
    place(out, filt(noise(0.01), "lowpass", 1500) * env_ad(0.01, 0, 0.002), 0, 0.4)
    return out


def mallet_long():
    """Mallet 2, long: a lower bar that rings out longer (about a quarter second)."""
    return mallet(520.0, decay=0.09, partial=0.22)


def mallet_two_up():
    """Mallet 3, two-step up: two strikes 60 ms apart, the second a step higher, like 'do-re'."""
    out = silence(0.25)
    place(out, mallet(560.0, 0.035), 0, 0.75)
    place(out, mallet(560.0 * 2 ** (2 / 12), 0.05), 0.06, 1.0)
    return out


def mallet_grace():
    """Mallet 4, grace note: a quiet lower tap just before the main strike, the shape of your reference click."""
    out = silence(0.22)
    place(out, mallet(620.0 * 0.89, 0.02, partial=0.15), 0, 0.35)
    place(out, mallet(620.0, 0.05), 0.04, 1.0)
    return out


def mallet_long_room():
    """Mallet 5: the long mallet in the same tiny room as the dialogue."""
    return room(mallet_long(), 0.15, 0.08)


# ---------- study 7: the wooden tick, popped like a bubble instead of struck ----------

def pop_tick(f=330.0, d=0.075, swell=0.006, rise=0.94, wood=0.12):
    """A tick that swells in and rises slightly in pitch like a bubble popping, instead of being struck.
    swell: how long it takes to swell in (no hard edge). rise: starting pitch as a fraction of the final one.
    wood: how much of the warm wooden overtone (2nd harmonic) stays. The bright strike partial is gone."""
    n = n_of(d)
    t = tt(d)
    fr = f * (1 - (1 - rise) * np.exp(-t / 0.012))  # quick upward glide into the note
    shape = np.where(t < swell, 0.5 - 0.5 * np.cos(np.pi * t / swell), np.exp(-(t - swell) / 0.03))
    tone = osc(fr) + wood * osc(2 * fr)
    return filt(tone * shape, "lowpass", 1400)


def voice_pop(**kw):
    return room(_line(lambda i: pop_tick(**kw), 0.064), 0.15, 0.06)


SOUNDS = {
    "voice_pop_light": lambda: voice_pop(swell=0.005, rise=0.95, wood=0.15),
    "voice_pop_round": lambda: voice_pop(swell=0.008, rise=0.9, wood=0.1),
    "voice_pop_bubble": lambda: voice_pop(swell=0.011, rise=0.82, wood=0.05),
    "voice_wood_soft": voice_wood_soft,
    "voice_wood_soft_tiny": lambda: voice_wood_soft(0.06, 0.15),
    "voice_wood_soft_small": lambda: voice_wood_soft(0.12, 0.25),
    "mallet_long": mallet_long,
    "mallet_two_up": mallet_two_up,
    "mallet_grace": mallet_grace,
    "mallet_long_room": mallet_long_room,
    "click_bell": click_bell,
    "click_marimba": click_marimba,
    "click_plip": click_plip,
    "click_paper": click_paper,
    "click_repeat": click_repeat,
    "voice_wood": voice_wood,
    "voice_murmur": voice_murmur,
    "voice_musicbox": voice_musicbox,
    "voice_hum": voice_hum,
    "click_step_1810": lambda: click_step(1810.0),
    "click_step_1250": lambda: click_step(1250.0),
    "click_step_950": lambda: click_step(950.0),
    "blips_soft": blips_soft,
    "click_then_line": click_then_line,
    "click_tap": click_tap,
    "click_switch": click_switch,
    "click_pip": click_pip,
    "blips_tick": blips_tick,
    "blips_tick_medium": lambda: blips_tick(0.05),
    "blips_tick_slow": lambda: blips_tick(0.065),
    "blips_chatter": blips_chatter,
    "swing_hit": swing_hit,
    "water": water,
    "fire": fire,
    "light": light,
    "dark": dark,
}

if __name__ == "__main__":
    out_dir = sys.argv[1]
    only = sys.argv[2].split(",") if len(sys.argv) > 2 else None
    KINDS = ("ds",) if only else ("gba", "ds", "clean")
    os.makedirs(out_dir, exist_ok=True)
    for name, fn in SOUNDS.items():
        if only and name not in only:
            continue
        dry = fn()
        for kind in KINDS:
            x = finish(console(dry, kind, squeeze=not name.startswith("voice_")))
            wavfile.write(os.path.join(out_dir, f"{name}_{kind}.wav"), SR, (x * 32767).astype(np.int16))
        print(f"{name}: {len(dry) / SR:.2f}s")
