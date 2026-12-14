"""FloofQuest music study 1: three Celtic sketches for the menu theme (reference mood: Crystal Chronicles' Celtic
"journey / fantasy / tavern" feel, with original tunes).

Usage: python audio-src/music_study.py <out_dir> [names]

Everything is generated: the tunes are note data below, the instruments are additive / noise synthesis, and the
result goes through the approved DS output stage in stereo.
"""
import os
import sys
import wave

import numpy as np
from scipy.signal import fftconvolve, resample_poly

sys.path.insert(0, os.path.dirname(__file__))
import fqsound as fq  # noqa: E402
import perform as pf  # noqa: E402

SR = fq.SR

# ---------- pitch ----------

NOTE = {"C": 0, "D": 2, "E": 4, "F": 5, "G": 7, "A": 9, "B": 11}


def midi(name):
    """'F#5' -> 78."""
    letter, rest = name[0], name[1:]
    acc = 0
    while rest and rest[0] in "#b":
        acc += 1 if rest[0] == "#" else -1
        rest = rest[1:]
    return 12 * (int(rest) + 1) + NOTE[letter] + acc


def hz(m):
    return 440.0 * 2 ** ((m - 69) / 12)


CHORDS = {  # semitones above the root
    "": (0, 4, 7), "m": (0, 3, 7), "7": (0, 4, 7, 10), "sus": (0, 5, 7), "5": (0, 7),
}


def chord(sym, octave=3):
    """'Bm' -> midi notes of a guitar-ish voicing around the given octave."""
    root = sym[0] + (sym[1] if len(sym) > 1 and sym[1] in "#b" else "")
    kind = sym[len(root):]
    r = midi(root + str(octave))
    if r < midi("E3"):
        r += 12
    iv = CHORDS[kind]
    return [r + iv[0], r + iv[-1] if kind != "7" else r + 7, r + 12, r + 12 + iv[1]]


# ---------- instruments (each returns a mono note) ----------

def _env(d, attack, release, sustain_decay=None):
    n = fq.n_of(d)
    e = np.ones(n)
    a = max(1, fq.n_of(attack))
    e[:a] = np.linspace(0, 1, a) ** 1.5
    if sustain_decay:
        e *= np.exp(-fq.tt(d) / sustain_decay)
    r = min(n, fq.n_of(release))
    e[n - r:] *= np.linspace(1, 0, r)
    return e


def _vibrato(d, rate, depth, delay):
    t = fq.tt(d)
    ramp = np.clip((t - delay) / 0.25, 0, 1)
    return 1 + depth * ramp * np.sin(2 * np.pi * rate * t + fq.rng.uniform(0, 6))


def whistle(f, d, vel=1.0, grace=None):
    """Tin whistle / recorder: an almost-pure tone, a little 2nd harmonic, breath, delayed vibrato. grace = a cut above."""
    d = d + 0.06
    fr = f * _vibrato(d, 5.2, 0.004, 0.18)
    if grace:
        g = fq.n_of(0.03)
        fr[:g] = grace
    tone = fq.osc(fr) + 0.22 * fq.osc(fr * 2) + 0.06 * fq.osc(fr * 3)
    breath = fq.filt(fq.noise(d), "bandpass", [f * 0.9, min(f * 2.2, 9000)]) * 0.05
    chiff = fq.filt(fq.noise(d), "bandpass", [1500, 3500]) * fq.env_ad(d, 0.002, 0.015) * 0.15
    return fq.filt((tone + breath + chiff) * _env(d, 0.025, 0.07), "lowpass", 3200) * vel


def fiddle(f, d, vel=1.0, grace=None):
    """Fiddle: a bowed (sawtooth) tone, warm and rounded, with vibrato that blooms on long notes."""
    d = d + 0.08
    fr = f * _vibrato(d, 5.8, 0.006, 0.2)
    phase = 2 * np.pi * np.cumsum(fr) / SR
    tone = np.zeros(fq.n_of(d))
    k = 1
    while f * k < 4500:
        tone += np.sin(k * phase) / k * (1.0 if k < 4 else 0.7)
        k += 1
    tone = fq.filt(tone, "lowpass", 2600) + 0.3 * fq.filt(tone, "bandpass", [400, 900])
    bow = fq.filt(fq.noise(d), "bandpass", [f, min(f * 3, 6000)]) * 0.04
    return (tone + bow) * _env(d, 0.07, 0.1) * vel * 0.35


def pluck(f, d, vel=1.0, bright=1.0, ring=1.2, chorus=0.0):
    """Plucked string (harp, bouzouki): harmonics that die away faster the higher they are."""
    d = max(d, ring * 1.5)
    t = fq.tt(d)
    out = np.zeros_like(t)
    k = 1
    while f * k < 5000 and k <= 14:
        a = 1 / k ** (1.9 - 0.5 * bright)
        dec = ring / (1 + 0.9 * (k - 1) / bright)
        ph = fq.rng.uniform(0, 6)
        out += a * np.sin(2 * np.pi * f * k * (1 + 0.0004 * k * k) * t + ph) * np.exp(-t / dec)
        if chorus:
            out += a * 0.7 * np.sin(2 * np.pi * f * (1 + chorus) * k * t + ph) * np.exp(-t / dec)
        k += 1
    att = fq.n_of(0.003)
    out[:att] *= np.linspace(0, 1, att)
    pick = fq.filt(fq.noise(0.015), "bandpass", [700, 2500]) * fq.env_ad(0.015, 0, 0.003) * 0.08 * bright
    out[: len(pick)] += pick
    return fq.filt(out, "lowpass", 3500) * vel


def bodhran(vel=1.0, tip=False):
    """Frame drum: a low thud falling in pitch; 'tip' strokes are lighter and higher."""
    d = 0.35
    if tip:
        body = fq.osc(fq.glide(190, 140, d)) * fq.env_ad(d, 0.001, 0.05)
        skin = fq.filt(fq.noise(d), "bandpass", [300, 1500]) * fq.env_ad(d, 0, 0.012) * 0.4
    else:
        body = fq.osc(fq.glide(130, 68, d)) * fq.env_ad(d, 0.001, 0.11)
        skin = fq.filt(fq.noise(d), "lowpass", 900) * fq.env_ad(d, 0, 0.02) * 0.5
    return (body + skin) * vel


def drone(f, d, vel=1.0):
    """Soft reed drone (pipes in the far distance): a few harmonics, slow swell, slightly beating."""
    t = fq.tt(d)
    out = np.zeros_like(t)
    for k, a in ((1, 1), (2, 0.5), (3, 0.35), (4, 0.15), (5, 0.08)):
        out += a * np.sin(2 * np.pi * f * k * t) + a * 0.6 * np.sin(2 * np.pi * f * k * 1.0015 * t)
    return fq.filt(out, "lowpass", 900) * _env(d, 1.2, 1.5) * vel * 0.25


# ---------- arrangement ----------

LAST_SONG = None  # the most recent Song, so music_measure.py can read its tagged parts


class Song:
    def __init__(self, beats, bpm, beat_note=4):
        global LAST_SONG
        LAST_SONG = self
        self.spb = 60.0 / bpm
        self.dur = beats * self.spb + 3.0
        self.mix = np.zeros((2, fq.n_of(self.dur)))
        self.wet = np.zeros((2, fq.n_of(self.dur)))
        self.parts = {}  # part name -> its own dry stereo signal (see music_measure.py)

    def put(self, sig, beat, gain=1.0, pan=0.0, send=0.25, jitter=0.006, part=None, wet_only=False):
        """part: tag the note with the part it belongs to ("lead", "bass", ...) so its level can be measured.
        wet_only: send the signal to the room only (used for phrase-end echo automation)."""
        at = max(0.0, beat * self.spb + fq.rng.uniform(-jitter, jitter))
        lg, rg = np.cos((pan + 1) * np.pi / 4), np.sin((pan + 1) * np.pi / 4)
        if part and part not in self.parts:
            self.parts[part] = np.zeros_like(self.mix)
        for ch, g in ((0, lg), (1, rg)):
            src = sig[ch] if sig.ndim == 2 else sig  # stereo recordings keep their own image, pan sets the balance
            if wet_only:
                fq.place(self.wet[ch], src, at, gain * g * 1.41 * send)
                continue
            fq.place(self.mix[ch], src, at, gain * g * 1.41)
            fq.place(self.wet[ch], src, at, gain * g * 1.41 * send)
            if part:
                fq.place(self.parts[part][ch], src, at, gain * g * 1.41)

    def line(self, inst, notes, start, gain=1.0, pan=0.0, send=0.25, octave=0, legato=1.0, lilt=0.0, part=None,
             **kw):
        """notes: list of (name or None, beats) or (name, beats, extra-kwargs).
        lilt: in 6/8, the middle eighth of each group of three comes this many beats late (the jig's swing)."""
        b = start
        for item in notes:
            name, beats = item[0], item[1]
            extra = dict(item[2]) if len(item) > 2 else {}
            if name:
                m = midi(name) + 12 * octave
                v = fq.rng.uniform(0.85, 1.0) * extra.pop("vel", 1.0)
                if "grace" in extra:
                    extra["grace"] = hz(midi(extra["grace"]) + 12 * octave)
                sig = inst(hz(m), beats * self.spb * legato, v, **{**kw, **extra})
                late = lilt if lilt and round((b - start) / 0.5) % 3 == 1 else 0.0
                self.put(sig, b + late, gain, pan, send, part=part)
            b += beats
        return b

    def render(self, reverb=1.6, verb_mix=1.0, verb_hp=None):
        """verb_hp: keep the echo off everything below this frequency, so low notes stay tight instead of booming."""
        out = self.mix.copy()
        wet_in = self.wet if not verb_hp else np.array([fq.filt(w, "highpass", verb_hp) for w in self.wet])
        for ch in range(2):
            fq.seed(f"verb{ch}")
            n = fq.n_of(reverb)
            ir = fq.noise(reverb) * np.exp(-fq.tt(reverb) / (reverb / 6))
            ir[: fq.n_of(0.02)] = 0
            ir = fq.filt(ir, "lowpass", 2800)
            ir /= np.sqrt(np.sum(ir ** 2))
            out[ch] += verb_mix * fftconvolve(wet_in[ch], ir)[: out.shape[1]]
        return out


def ds_stereo(x):
    """The approved DS output stage, applied to both channels with one shared level."""
    peak = np.max(np.abs(x)) + 1e-9
    x = x / peak
    mono_env = fq.compress(np.max(np.abs(x), axis=0), threshold_db=-14, ratio=2.5, attack=0.01, release=0.2)
    gain = mono_env / (np.max(np.abs(x), axis=0) + 1e-9)
    out = []
    for ch in x:
        y = fq.ds(ch * gain, squeeze=False)
        out.append(y)
    out = np.array(out)
    fade = fq.n_of(1.2)
    out[:, -fade:] *= np.linspace(1, 0, fade)
    return out / np.max(np.abs(out)) * 10 ** (-1.5 / 20)


def strum(song, sym, beat, gain=0.5, down=True, pan=-0.35, ring=1.0, octave=3):
    notes = chord(sym, octave)
    if not down:
        notes = notes[::-1][:3]
    for i, m in enumerate(notes):
        sig = pluck(hz(m), 0.6, fq.rng.uniform(0.8, 1.0), bright=1.4, ring=ring, chorus=0.003)
        song.put(sig, beat + i * 0.012 / song.spb, gain * (1 if down else 0.6), pan, 0.2)


# ---------- sketch A: the tavern jig ----------

def tavern_jig():
    """6/8 jig in D major: whistle lead, bouzouki strums, bodhran; the fiddle joins an octave below on the repeat."""
    fq.seed("tavern_jig")
    E = 0.5  # an eighth note, counted in quarter-note beats (dotted quarter = 1.5 beats)
    s = Song(beats=1.5 * 2 * 19, bpm=180)
    tune = [
        [("D5", E), ("F#5", E), ("A5", E), ("B5", E), ("A5", E), ("F#5", E)],
        [("G5", E), ("E5", E), ("C#5", E), ("D5", E), ("B4", E), ("A4", E)],
        [("D5", E), ("F#5", E), ("A5", E), ("B5", E), ("A5", E), ("F#5", E)],
        [("E5", E), ("F#5", E), ("G5", E), ("A5", 3 * E, {"grace": "B5"})],
        [("B5", E), ("G5", E), ("B5", E), ("A5", E), ("F#5", E), ("D5", E)],
        [("G5", E), ("F#5", E), ("E5", E), ("F#5", E), ("D5", E), ("B4", E)],
        [("A4", E), ("D5", E), ("F#5", E), ("E5", E), ("C#5", E), ("A4", E)],
    ]
    end1 = [("D5", 3 * E, {"grace": "E5"}), ("D5", E), ("E5", E), ("F#5", E)]
    end2 = [("D5", 6 * E, {"grace": "E5"})]
    chords = ["D", "G A", "D", "A", "G D", "G Bm", "D A", "D"]
    bar = 6 * E
    intro = 2
    for rep in range(2):
        b0 = (intro + rep * 8) * bar
        notes = [n for barn in tune for n in barn] + (end1 if rep == 0 else end2)
        s.line(whistle, notes, b0, gain=0.55, pan=0.1, send=0.3, legato=0.92, lilt=0.06)
        if rep == 1:
            s.line(fiddle, notes, b0, gain=0.5, pan=-0.15, send=0.35, octave=-1, legato=0.95, lilt=0.06)
    for i in range(intro + 16 + 1):
        syms = chords[(i - intro) % 8].split() if i >= intro else ["D"]
        if i == intro + 16:
            syms = ["D"]
        for half in range(2):
            sym = syms[min(half, len(syms) - 1)]
            hb = i * bar + half * 3 * E
            if i == intro + 16 and half == 1:
                break
            strum(s, sym, hb, 0.42, True)
            strum(s, sym, hb + 2 * E, 0.32, False)
            if i < intro + 16:
                s.put(bodhran(1.0), hb, 0.8, 0.0, 0.12)
                s.put(bodhran(0.5, tip=True), hb + E, 0.5, 0.0, 0.12)
                s.put(bodhran(0.6, tip=True), hb + 2 * E, 0.5, 0.0, 0.12)
    s.put(bodhran(1.0), (intro + 16) * bar, 0.9, 0.0, 0.2)
    return ds_stereo(s.render(reverb=1.2, verb_mix=0.8))


# ---------- sketch B: the caravan road ----------

def caravan_road():
    """A slow air in E dorian, 3/4: harp arpeggios and a distant drone, whistle melody, the fiddle answering."""
    fq.seed("caravan_road")
    s = Song(beats=3 * 14, bpm=84)
    chords = ["Em", "Em", "Em", "A", "Em", "D", "Em", "G", "A", "Bm", "G", "D", "Em", "Em"]
    roots = {"Em": "E", "A": "A", "D": "D", "G": "G", "Bm": "B"}
    for i, sym in enumerate(chords):
        notes = chord(sym, 3)
        r, fifth, octv, third = notes
        pattern = [r - 12, fifth, octv, third + 12 if third + 12 < midi("B5") else third, octv, fifth]
        if i == len(chords) - 1:
            pattern = [r - 12]
        for j, m in enumerate(pattern):
            sig = pluck(hz(m), 1.5, fq.rng.uniform(0.75, 0.95), bright=0.9, ring=1.6)
            s.put(sig, i * 3 + j * 0.5, 0.42 if j else 0.55, -0.3, 0.45)
    s.put(drone(hz(midi("E2")), 14 * 3 * s.spb, 1.0), 0, 0.5, 0.0, 0.3)
    s.put(drone(hz(midi("B2")), 14 * 3 * s.spb, 0.6), 0, 0.5, 0.05, 0.3)
    mel = [
        ("E5", 2), ("G5", 1),
        ("A5", 1.5), ("B5", 0.5), ("A5", 1),
        ("G5", 1), ("F#5", 1), ("E5", 1),
        ("D5", 2, {"grace": "E5"}), ("B4", 1),
        ("E5", 2), ("G5", 1),
        ("A5", 1), ("B5", 1), ("D6", 1),
        ("C#6", 1), ("B5", 1), ("A5", 1),
        ("B5", 3, {"grace": "C#6"}),
        ("D6", 1.5), ("C#6", 0.5), ("B5", 1),
        ("A5", 1), ("G5", 1), ("F#5", 1),
        ("E5", 3, {"grace": "F#5"}),
    ]
    s.line(whistle, mel, 2 * 3, gain=0.5, pan=0.15, send=0.45, legato=0.97)
    answer = [("B4", 3), ("C#5", 3), ("D5", 3), ("D5", 3), ("B4", 3), ("A4", 3), ("B4", 6)]
    s.line(fiddle, answer, 7 * 3, gain=0.32, pan=-0.2, send=0.5, legato=1.0)
    for i in range(3, 13):
        s.put(bodhran(0.7), i * 3, 0.45, 0.0, 0.3)
        s.put(bodhran(0.35, tip=True), i * 3 + 2, 0.3, 0.0, 0.3)
    return ds_stereo(s.render(reverb=2.0, verb_mix=1.0))


# ---------- sketch C: the road ahead ----------

def road_ahead():
    """A marching tune in A minor, 4/4: fiddle lead over bouzouki, drone and a driving bodhran; the whistle doubles it."""
    fq.seed("road_ahead")
    s = Song(beats=4 * 11, bpm=96)
    chords = ["Am", "Am", "Am", "G", "F", "G", "Am", "G", "F E", "Am", "Am"]
    for i, cs in enumerate(chords):
        syms = cs.split()
        if i == len(chords) - 1:
            strum(s, "Am", i * 4, 0.45, True, ring=1.6)
            s.put(bodhran(1.0), i * 4, 0.9, 0.0, 0.2)
            break
        for k in range(8):
            sym = syms[0] if k < 4 or len(syms) == 1 else syms[1]
            down = k % 2 == 0
            if k in (0, 3, 4, 6) or (k in (2, 7) and i > 1):
                strum(s, sym, i * 4 + k * 0.5, 0.4 if k in (0, 4) else 0.28, down, ring=0.6)
        for k in range(8):
            accent = k in (0, 4)
            if i >= 1 or k >= 4:
                s.put(bodhran(1.0 if accent else 0.5, tip=not accent and k % 2 == 1), i * 4 + k * 0.5,
                      0.75 if accent else 0.4, 0.0, 0.12)
    s.put(drone(hz(midi("A2")), 11 * 4 * s.spb, 1.0), 0, 0.55, 0.0, 0.25)
    s.put(drone(hz(midi("E3")), 11 * 4 * s.spb, 0.5), 0, 0.45, 0.0, 0.25)
    tune = [
        ("A4", .5), ("B4", .5), ("C5", .5), ("E5", .5), ("A5", 1.5), ("G5", .5),
        ("G5", .5), ("E5", .5), ("D5", .5), ("B4", .5), ("G4", 1), ("B4", .5), ("D5", .5),
        ("C5", .5), ("F5", .5), ("A5", 1), ("G5", .5), ("F5", .5), ("E5", .5), ("F5", .5),
        ("G5", 1.5, {"grace": "A5"}), ("D5", .5), ("B4", 2),
        ("A4", .5), ("C5", .5), ("E5", .5), ("A5", .5), ("C6", 1), ("B5", .5), ("A5", .5),
        ("B5", .5), ("G5", .5), ("D5", .5), ("G5", .5), ("B5", 1.5), ("A5", .5),
        ("A5", .5), ("F5", .5), ("C5", .5), ("F5", .5), ("E5", .5), ("G#5", .5), ("B5", 1),
        ("A5", 4, {"grace": "B5"}),
    ]
    s.line(fiddle, tune, 2 * 4, gain=0.6, pan=0.1, send=0.3, legato=0.9)
    s.line(whistle, tune[24:], 6 * 4, gain=0.35, pan=0.25, send=0.3, legato=0.88)
    return ds_stereo(s.render(reverb=1.4, verb_mix=0.8))


# =====================================================================================================
# Study 2: early-music instruments (Crystal Chronicles' palette: recorder, crumhorn, lute, hurdy-gurdy,
# psaltery) and gentler output stages than the DS filter, which was too harsh on music.
# =====================================================================================================

def recorder(f, d, vel=1.0, grace=None):
    """Recorder: softer and rounder than the whistle, more breath, a light 'chiff' at the start, little vibrato."""
    d = d + 0.05
    fr = f * _vibrato(d, 4.8, 0.0025, 0.25)
    if grace:
        fr[: fq.n_of(0.035)] = grace
    tone = fq.osc(fr) + 0.07 * fq.osc(fr * 2) + 0.09 * fq.osc(fr * 3) + 0.02 * fq.osc(fr * 4)
    breath = fq.filt(fq.noise(d), "bandpass", [f * 0.8, min(f * 3, 9000)]) * 0.07
    chiff = fq.filt(fq.noise(d), "bandpass", [f * 2, min(f * 5, 9000)]) * fq.env_ad(d, 0.003, 0.02) * 0.25
    return fq.filt((tone + breath + chiff) * _env(d, 0.03, 0.08), "lowpass", 5000) * vel


def crumhorn(f, d, vel=1.0, grace=None):
    """Crumhorn: a capped double reed, so no vibrato and a buzzy, nasal tone made mostly of odd harmonics."""
    d = d + 0.04
    fr = np.full(fq.n_of(d), f) * (1 - 0.01 * fq.env_ad(d, 0, 0.02))  # a tiny scoop up into the note
    if grace:
        fr[: fq.n_of(0.03)] = grace
    phase = 2 * np.pi * np.cumsum(fr) / SR
    tone = np.zeros(len(fr))
    k = 1
    while f * k < 5000:
        tone += np.sin(k * phase) / k * (1.0 if k % 2 else 0.18)
        k += 1
    tone = fq.filt(tone, "lowpass", 3800) + 0.5 * fq.filt(tone, "bandpass", [900, 1600])
    reed = fq.filt(fq.noise(d), "bandpass", [1200, 3000]) * 0.015
    return (tone + reed) * _env(d, 0.02, 0.05) * vel * 0.3


def string(f, d, decay=0.8, tone=2500.0, position=0.18):
    """A simulated plucked string (Karplus-Strong): a burst of noise circulates in a delay line one period long and
    loses its highs on every trip, like a real string. Unlike stacked sines (which sound like a piano), it has the
    snap, the nasal colour of the pluck point and the quick dulling of a real pluck.
    tone: how bright the finger/plectrum is; position: where on the string it is plucked (0..0.5)."""
    period = SR / f
    n_total = fq.n_of(d)
    # the loop: delay N, then an averaging (0.5, 0.5) filter, with linear interpolation for exact tuning
    loop_delay = period - 0.5
    N = int(np.floor(loop_delay))
    frac = loop_delay - N
    g = np.exp(-1 / (f * decay))
    a = np.zeros(N + 3)
    a[0] = 1
    a[N] -= g * 0.5 * (1 - frac)
    a[N + 1] -= g * 0.5
    a[N + 2] -= g * 0.5 * frac
    burst = fq.filt(fq.noise(N / SR + 1e-4)[:N], "lowpass", min(tone, SR / 2.2), order=1)
    p = max(1, int(position * N))
    burst[p:] -= burst[:-p].copy()  # plucking at a point on the string removes some harmonics (the comb)
    burst -= burst.mean()
    x = np.zeros(n_total)
    x[: len(burst)] = burst
    from scipy.signal import lfilter
    return lfilter([1.0], a, x)


def lute(f, d, vel=1.0):
    """Lute: two gut strings per note (a course) a hair apart, plucked with the finger, in a hollow round body."""
    d = max(d, 1.6)
    x = string(f, d, decay=0.55, tone=2200, position=0.2) + 0.8 * string(f * 1.0015, d, decay=0.5, tone=2000,
                                                                          position=0.23)
    body = fq.filt(x, "bandpass", [170, 400]) * 0.6 + fq.filt(x, "bandpass", [900, 1400]) * 0.25
    out = fq.filt(x + body, "lowpass", 4200)
    return out / 2.2 * vel


def psaltery(f, d, vel=1.0):
    """Psaltery: bright plucked metal strings that ring a long time. Used sparingly, for sparkle."""
    d = max(d, 2.5)
    x = string(f, d, decay=1.6, tone=6000, position=0.12)
    return fq.filt(x, "lowpass", 6000) / 2.0 * vel


def hurdy_gurdy(f, d, bar, beats_per_bar, spb, vel=1.0):
    """Hurdy-gurdy drone: a bowed wheel on a low string, and the 'trompette' buzz on each main beat."""
    t = fq.tt(d)
    tone = np.zeros_like(t)
    k = 1
    while f * k < 2500:
        tone += np.sin(2 * np.pi * f * k * t + k) / k ** 1.3
        k += 1
    wheel = fq.filt(fq.noise(d), "bandpass", [f * 2, f * 6]) * 0.03
    out = fq.filt(tone, "lowpass", 1600) * 0.5 + wheel
    # the buzz: a short rasp of the bridge on each dotted-quarter beat
    beat = bar / beats_per_bar
    buzz_len = 0.09
    b = 0.0
    while b * spb < d - buzz_len:
        n0 = fq.n_of(b * spb)
        bt = fq.tt(buzz_len)
        sq = np.sign(np.sin(2 * np.pi * f * 2 * bt))
        bz = fq.filt(sq, "bandpass", [300, 2000]) * fq.env_ad(buzz_len, 0.004, 0.03) * 0.18
        out[n0: n0 + len(bz)] += bz
        b += beat
    return out * _env(d, 0.6, 1.5) * vel * 0.45


def theorbo(f, d, vel=1.0, decay=1.1):
    """Theorbo / bass lute: long, low, unfretted bass strings that ring under the band (the references' bass is
    plucked or bowed around 50-100 Hz; ours had almost nothing down there)."""
    d = max(d, 2.0)
    x = string(f, d, decay=decay, tone=1100, position=0.25)
    return (fq.filt(x, "lowpass", 1500) + 0.5 * fq.filt(x, "bandpass", [60, 180])) / 1.6 * vel


def tapan(vel=1.0):
    """A big low frame drum: a deep round boom (the references' 50-70 Hz drum) under the bodhran."""
    d = 0.6
    body = fq.osc(fq.glide(78, 56, d)) * fq.env_ad(d, 0.002, 0.22)
    skin = fq.filt(fq.noise(d), "lowpass", 350) * fq.env_ad(d, 0, 0.035) * 0.6
    return (body + skin) * vel


def stage_natural(x):
    """Natural: no filter, no compression; the level is set and the dynamics are left alone."""
    return x / (np.max(np.abs(x)) + 1e-9)


def stage_clean(x):
    """Clean: no character, just a level."""
    x = x / (np.max(np.abs(x)) + 1e-9)
    return np.tanh(1.2 * x) / np.tanh(1.2)


def _glue(x):
    """Slow, gentle bus compression (attack 25 ms, release 300 ms): pulls the mix together without pumping."""
    peak = np.max(np.abs(x)) + 1e-9
    x = x / peak
    env_in = np.max(np.abs(x), axis=0)
    env = fq.compress(env_in, threshold_db=-16, ratio=1.8, attack=0.025, release=0.3)
    return x * (env / (env_in + 1e-9))


def stage_warm(x):
    """Warm: gentle glue, a touch of tape-like saturation, highs rounded off above ~9 kHz."""
    x = _glue(x)
    x = x / (np.max(np.abs(x)) + 1e-9)
    x = np.tanh(1.6 * x) / np.tanh(1.6)
    return np.array([fq.filt(fq.filt(ch, "lowpass", 9000, order=1), "highpass", 35, order=1) for ch in x])


def stage_retro(x):
    """Retro-light: the warm stage, then a faint trace of a handheld (32 kHz, 12-bit): four times finer than the
    DS filter, and no compressor squeezing the quiet parts up into the grain."""
    x = stage_warm(x)
    x = x / (np.max(np.abs(x)) + 1e-9) * 0.95
    out = []
    for ch in x:
        lo = resample_poly(ch, 32768, SR)
        step = 2.0 / 2 ** 12
        lo = np.round(lo / step) * step
        out.append(resample_poly(lo, SR, 32768)[: len(ch)])
    return np.array(out)


def _final(x, fade=2.0):
    f = fq.n_of(fade)
    x = x.copy()
    x[:, -f:] *= np.linspace(1, 0, f)
    return x / (np.max(np.abs(x)) + 1e-9) * 10 ** (-1.5 / 20)


def hearth_jig_mix():
    """A slower jig in G major for the main menu (dotted quarter = 100), AABB, the band building up as it goes:
    intro: lute and hurdy-gurdy | A1: recorder | A2: + crumhorn bass and bodhran | B1: + psaltery, crumhorn
    countermelody | B2: the crumhorn takes the tune, the recorder above it."""
    fq.seed("hearth_jig")
    E = 0.5
    bar = 6 * E
    s = Song(beats=bar * 36, bpm=150)
    A = [
        ("B4", E), ("D5", E), ("G5", E), ("G5", 2 * E), ("A5", E),
        ("E5", E), ("G5", E), ("E5", E), ("D5", 2 * E), ("B4", E),
        ("D5", E), ("G5", E), ("B5", E), ("A5", E), ("G5", E), ("E5", E),
        ("A5", 3 * E, {"grace": "B5"}), ("D5", E), ("E5", E), ("F#5", E),
        ("G5", E), ("B5", E), ("D6", E), ("B5", 2 * E), ("G5", E),
        ("C6", E), ("B5", E), ("A5", E), ("G5", 2 * E), ("E5", E),
        ("A5", E), ("C6", E), ("B5", E), ("A5", E), ("F#5", E), ("D5", E),
    ]
    A_end1 = [("G5", 3 * E, {"grace": "A5"}), ("D5", E), ("C5", E), ("A4", E)]
    A_end2 = [("G5", 3 * E, {"grace": "A5"}), ("B5", E), ("A5", E), ("F#5", E)]
    B = [
        ("G5", E), ("B5", E), ("E6", E), ("D6", 2 * E), ("B5", E),
        ("A5", E), ("D6", E), ("A5", E), ("F#5", 2 * E), ("D5", E),
        ("E5", E), ("G5", E), ("C6", E), ("B5", E), ("A5", E), ("G5", E),
        ("A5", 3 * E, {"grace": "B5"}), ("D6", E), ("C6", E), ("A5", E),
        ("B5", E), ("G5", E), ("E5", E), ("E6", 2 * E), ("D6", E),
        ("C6", E), ("B5", E), ("A5", E), ("D6", 2 * E), ("A5", E),
        ("B5", E), ("A5", E), ("G5", E), ("A5", E), ("F#5", E), ("D5", E),
    ]
    B_end1 = [("G5", 3 * E, {"grace": "A5"}), ("B5", E), ("A5", E), ("F#5", E)]
    B_end2 = [("G5", 6 * E, {"grace": "A5"})]
    chA = ["G", "C G", "G Em", "Am D", "G", "C", "Am D", "G"]
    chB = ["Em", "D", "C", "D", "Em", "C D", "Em D", "G"]
    intro = 2
    lilt = 0.05
    starts = [(intro + i * 8) * bar for i in range(4)]
    # melody
    s.line(recorder, A + A_end1, starts[0], gain=0.5, pan=0.1, send=0.35, legato=0.93, lilt=lilt)
    s.line(recorder, A + A_end2, starts[1], gain=0.5, pan=0.1, send=0.35, legato=0.93, lilt=lilt)
    s.line(recorder, B + B_end1, starts[2], gain=0.5, pan=0.1, send=0.35, legato=0.93, lilt=lilt)
    s.line(crumhorn, B + B_end2, starts[3], gain=0.5, pan=-0.1, send=0.3, octave=-1, legato=0.9, lilt=lilt)
    s.line(recorder, B + B_end2, starts[3], gain=0.3, pan=0.25, send=0.4, legato=0.93, lilt=lilt)
    # harmony per bar
    sections = [chA] * 2 + [chB] * 2
    plan = [("G", None)] * intro
    for sec in sections:
        plan += [(c, sec) for c in sec]
    plan.append(("G", "end"))
    for i, (cs, sec) in enumerate(plan):
        syms = cs.split()
        b0 = i * bar
        section = (i - intro) // 8 if i >= intro else -1
        if sec == "end":
            for j, m in enumerate(chord("G", 2) + [midi("B4")]):
                s.put(lute(hz(m), 2.0, 0.9), b0 + j * 0.06, 0.8, -0.3, 0.4)
            s.put(bodhran(0.9), b0, 0.6, 0.0, 0.2)
            break
        for half in range(2):
            sym = syms[min(half, len(syms) - 1)]
            r, fifth, octv, third = chord(sym, 2)
            hb = b0 + half * 3 * E
            # lute: bass on the beat, then a broken chord
            for k, m in enumerate([r, octv + 0, third]):
                s.put(lute(hz(m), 0.9, fq.rng.uniform(0.8, 1.0)), hb + k * E + (lilt if k == 1 else 0),
                      1.0 if k == 0 else 0.8, -0.3, 0.3)
            if section == 1:
                # A2: a crumhorn bass, the root on the beat and the fifth on the third eighth
                s.put(crumhorn(hz(r), 2 * E * s.spb * 0.9, 0.9), hb, 0.35, -0.1, 0.2)
                s.put(crumhorn(hz(fifth - 12 if fifth - 12 >= midi("G2") else fifth), E * s.spb * 0.85, 0.7),
                      hb + 2 * E, 0.28, -0.1, 0.2)
            # theorbo: the bass note an octave down on every main beat
            s.put(theorbo(hz(r - 12), 3 * E * s.spb, fq.rng.uniform(0.85, 1.0)), hb, 0.9, -0.05, 0.2)
            if section >= 1 and half == 0:
                s.put(tapan(1.0), hb, 0.9, 0.0, 0.2)
            if section >= 1:
                s.put(bodhran(0.9), hb, 0.45, 0.0, 0.15)
                s.put(bodhran(0.4, tip=True), hb + 2 * E, 0.28, 0.0, 0.15)
        if section == 2:
            # B1: the crumhorn holds a slow countermelody (the chord's third), the psaltery chimes each bar
            r, fifth, octv, third = chord(syms[0], 3)
            s.put(crumhorn(hz(third), bar * s.spb * 0.95, 0.8), b0, 0.3, -0.15, 0.3)
            for k, m in enumerate([octv + 12, third + 12]):
                s.put(psaltery(hz(m), 1.5, 0.8), b0 + k * 0.03 / s.spb, 0.16, 0.4, 0.5)
    total = (len(plan) - 1) * bar * s.spb + 2.5
    s.put(hurdy_gurdy(hz(midi("G2")), total, bar, 2, s.spb, 1.0), 0, 0.28, -0.05, 0.25)
    s.put(hurdy_gurdy(hz(midi("D3")), total, bar, 2, s.spb, 0.5) * 0.6, 0, 0.2, 0.05, 0.25)
    return s.render(reverb=1.5, verb_mix=0.7)


def _hearth(stage):
    def make():
        return _final(stage(hearth_jig_mix()))
    return make


def lute_solo_mix():
    """The lute alone: a few broken chords and a short run, so the instrument can be judged by itself."""
    fq.seed("lute_solo")
    s = Song(beats=3 * 9, bpm=100)
    for i, sym in enumerate(["G", "C", "D", "G", "Em", "C", "D", "G"]):
        r, fifth, octv, third = chord(sym, 2)
        for k, m in enumerate([r, fifth, octv, third + 12 if i % 2 else third, octv, fifth]):
            s.put(lute(hz(m), 1.2, fq.rng.uniform(0.8, 1.0)), i * 3 + k * 0.5, 0.5 if k == 0 else 0.4, -0.1, 0.3)
    for k, m in enumerate(chord("G", 2) + [midi("B4"), midi("D5")]):
        s.put(lute(hz(m), 2.5, 0.9), 24 + k * 0.05, 0.4, 0.0, 0.35)
    s.line(psaltery, [("G5", 1), ("B5", 1), ("D6", 1)], 24, gain=0.25, pan=0.3, send=0.5)
    return s.render(reverb=1.5, verb_mix=0.7)


# =====================================================================================================
# Study 3: calm menu music. The jig was too fast and busy to live behind every menu: slow tempo, long notes,
# a bed of plucked strings, space between phrases, little or no percussion. Same instruments, no filter.
# =====================================================================================================

def _bed(s, chords, beats_per_bar, step, inst=None, gain=0.75, pan=-0.25, bass=0.7, start=0, pattern=None,
         shimmer=None):
    """A bed of broken chords: one chord per bar (or 'X Y' for two), the theorbo on each chord change."""
    inst = inst or lute
    for i, cs in enumerate(chords):
        syms = cs.split()
        per = beats_per_bar / len(syms)
        for h, sym in enumerate(syms):
            r, fifth, octv, third = chord(sym, 2)
            notes = {"r": r, "5": fifth, "8": octv, "3": third + 12, "3l": third, "58": fifth + 12}
            pat = pattern or ["r", "5", "8", "3", "8", "5"]
            b0 = start + i * beats_per_bar + h * per
            k = 0
            while k * step < per - 1e-6 and k < len(pat):
                m = notes[pat[k]]
                s.put(inst(hz(m), 1.4, fq.rng.uniform(0.75, 0.95)), b0 + k * step,
                      gain * (1.15 if k == 0 else 0.9), pan, 0.4)
                if shimmer and pat[k] in shimmer:
                    s.put(psaltery(hz(m + 12), 2.0, 0.7), b0 + k * step, 0.18, 0.35, 0.6)
                k += 1
            if bass:
                s.put(theorbo(hz(r - 12), per * s.spb, 0.9), b0, bass, -0.05, 0.25)


SCALES = {"D": [2, 4, 6, 7, 9, 11, 1], "E_dorian": [4, 6, 7, 9, 11, 1, 2], "F_lydian": [5, 7, 9, 11, 0, 2, 4]}


def third_below(notes, scale):
    """The same line a diatonic third lower (for a second voice in harmony)."""
    pcs = sorted(SCALES[scale])
    out = []
    for item in notes:
        if item[0] is None:
            out.append(item)
            continue
        m = midi(item[0])
        steps, x = 0, m
        while steps < 2:
            x -= 1
            if x % 12 in pcs:
                steps += 1
        name = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"][x % 12] + str(x // 12 - 1)
        out.append((name, item[1]))
    return out


def hearthside_mix():
    """A slow lullaby-waltz in D major (3/4, 66 bpm): lute bed, recorder with long notes, no drums at all."""
    fq.seed("hearthside")
    s = Song(beats=3 * 17, bpm=66)
    chords = ["D", "D", "D", "G", "Bm", "A", "D", "G", "Em", "A", "D", "Bm", "G", "A", "D", "D"]
    _bed(s, chords, 3, 0.5, gain=0.8, bass=1.8, shimmer=None)
    mel = [
        ("F#5", 2), ("A5", 1), ("B5", 3), ("A5", 2), ("F#5", 1), ("E5", 3),
        ("F#5", 2), ("A5", 1), ("D6", 2), ("B5", 1), ("B5", 2), ("G5", 1), ("A5", 3, {"grace": "B5"}),
        ("A5", 2), ("F#5", 1), ("F#5", 1), ("E5", 1), ("D5", 1), ("B4", 2), ("D5", 1), ("E5", 2), ("C#5", 1),
        ("D5", 3, {"grace": "E5"}),
    ]
    s.line(recorder, mel, 2 * 3, gain=0.2, pan=0.12, send=0.45, legato=0.98)
    for b in (2, 6, 10, 14):
        r = chord(chords[b], 3)
        s.put(psaltery(hz(r[2] + 12), 2.5, 0.7), b * 3, 0.16, 0.35, 0.6)
    for k, m in enumerate(chord("D", 2) + [midi("F#4"), midi("A4")]):
        s.put(lute(hz(m), 3.0, 0.85), 16 * 3 + k * 0.08, 0.7, -0.2, 0.5)
    s.put(theorbo(hz(midi("D2")), 3.0, 0.9), 16 * 3, 1.8, -0.05, 0.3)
    return s.render(reverb=1.8, verb_mix=0.8)


def caravan_rest_mix():
    """Resting by the caravan (E dorian, 4/4, 72 bpm): a fingerpicked lute ostinato over a soft hurdy-gurdy drone,
    the recorder singing, the crumhorn joining in harmony a third below, a frame drum like a slow heartbeat."""
    fq.seed("caravan_rest")
    s = Song(beats=4 * 13, bpm=72)
    chords = ["Em", "Em", "Em", "A", "Em", "D", "G", "A", "Bm", "G", "A", "Em", "Em"]
    _bed(s, chords[:-1], 4, 0.5, gain=0.7, bass=1.7, pattern=["r", "5", "8", "5", "3", "5", "8", "5"])
    for k, m in enumerate(chord("Em", 2)):
        s.put(lute(hz(m), 3.0, 0.85), 12 * 4 + k * 0.08, 0.7, -0.2, 0.5)
    s.put(theorbo(hz(midi("E2")), 3.0, 0.9), 12 * 4, 1.7, -0.05, 0.3)
    for i in range(2, 12):
        s.put(tapan(0.8), i * 4, 0.55, 0.0, 0.25)
    total = 13 * 4 * s.spb
    s.put(hurdy_gurdy(hz(midi("E2")), total, 4, 1, s.spb, 0.7), 0, 0.16, 0.0, 0.3)
    mel = [
        ("B4", 2), ("E5", 1), ("F#5", 1),
        ("G5", 2), ("F#5", 1), ("E5", 1),
        ("B4", 4),
        ("A4", 2), ("D5", 1), ("E5", 1),
        ("G5", 2), ("B5", 1), ("A5", 1),
        ("E5", 4, {"grace": "F#5"}),
        ("F#5", 2), ("D5", 1), ("B4", 1),
        ("D5", 2), ("E5", 1), ("G5", 1),
        ("F#5", 2), ("E5", 1), ("C#5", 1),
        ("E5", 4, {"grace": "F#5"}),
    ]
    s.line(recorder, mel, 2 * 4, gain=0.2, pan=0.15, send=0.45, legato=0.98)
    s.line(crumhorn, third_below(mel[15:], "E_dorian"), 7 * 4, gain=0.35, pan=-0.12, send=0.4, legato=0.95)
    return s.render(reverb=1.8, verb_mix=0.8)


def starlit_camp_mix():
    """Night at the camp (F lydian, slow 6/8, dotted quarter = 50): lute and psaltery in a slow sparkle, the
    theorbo holding long notes, a few recorder phrases with a lot of space. The raised fourth gives the
    'crystal', slightly magical colour. No percussion."""
    fq.seed("starlit_camp")
    E = 0.5
    s = Song(beats=3 * 17, bpm=100)
    chords = ["F", "G", "F", "G", "Am", "G", "F", "C", "F", "G", "Am", "Em", "F", "G", "F", "F"]
    _bed(s, chords, 3, E, gain=0.75, bass=1.5, shimmer={"3", "58"},
         pattern=["r", "5", "8", "3", "58", "8"])
    mel = [
        ("C5", 1), ("F5", 0.5), ("A5", 1.5), ("B5", 3), ("A5", 1.5), ("E5", 1.5), ("D5", 3),
        ("C5", 1), ("F5", 0.5), ("A5", 1.5), ("G5", 3), ("A5", 1), ("C6", 0.5), ("D6", 1.5),
        ("B5", 3, {"grace": "C6"}), ("C6", 1.5), ("A5", 1.5), ("B5", 1), ("G5", 0.5), ("E5", 1.5),
        ("F5", 1.5), ("A5", 1.5), ("G5", 3), ("F5", 3, {"grace": "G5"}),
    ]
    s.line(recorder, mel, 2 * 3, gain=0.19, pan=0.12, send=0.5, legato=0.98)
    for k, m in enumerate(chord("F", 2) + [midi("A4"), midi("C5")]):
        s.put(lute(hz(m), 3.0, 0.85), 16 * 3 + k * 0.1, 0.65, -0.2, 0.5)
    s.put(psaltery(hz(midi("F6")), 3.0, 0.7), 16 * 3 + 0.5, 0.2, 0.35, 0.7)
    return s.render(reverb=2.2, verb_mix=0.9)


def _natural(mix):
    return lambda: _final(stage_natural(mix()), fade=1.0)


# =====================================================================================================
# Study 4: one cheerful menu tune ("home base" music: medium tempo, a light bounce, a hummable hook, a warm
# sustained layer underneath), arranged with three instrument sets so the instruments can be judged on their own.
# =====================================================================================================

def organ(f, d, vel=1.0):
    """Portative organ: small flue pipes (fundamental, octave, a soft twelfth), a breathy 'chiff' as each pipe speaks."""
    d = d + 0.1
    t = fq.tt(d)
    tone = (np.sin(2 * np.pi * f * t) + 0.45 * np.sin(2 * np.pi * 2 * f * t) + 0.18 * np.sin(2 * np.pi * 3 * f * t)
            + 0.08 * np.sin(2 * np.pi * 4 * f * t))
    chiff = fq.filt(fq.noise(d), "bandpass", [f * 2, min(f * 6, 8000)]) * fq.env_ad(d, 0.004, 0.025) * 0.3
    wind = fq.filt(fq.noise(d), "bandpass", [f * 0.9, f * 1.2]) * 0.02
    return fq.filt((tone + chiff + wind) * _env(d, 0.06, 0.15), "lowpass", 3500) * vel


def harp(f, d, vel=1.0):
    """Harp: a single gut string plucked near its middle (round, few upper harmonics), ringing a while."""
    d = max(d, 2.0)
    x = string(f, d, decay=1.3 * (300 / f) ** 0.3, tone=3000, position=0.42)
    return fq.filt(x + 0.3 * fq.filt(x, "bandpass", [200, 600]), "lowpass", 5000) * vel


def pizz(f, d, vel=1.0):
    """Plucked double bass (pizzicato): a round thump of a note that dies quickly."""
    x = string(f, 0.9, decay=0.3, tone=700, position=0.3)
    return (fq.filt(x, "lowpass", 900) + 0.6 * fq.filt(x, "bandpass", [50, 160])) * vel


def marimba(f, d, vel=1.0):
    """Wooden marimba (the same family as the approved interface click): a round bar tone, its 4x and 10x partials,
    a soft mallet. Low notes ring longer than high ones."""
    tau = float(np.clip(0.45 * (300 / f) ** 0.6, 0.12, 0.8))
    d = tau * 5
    t = fq.tt(d)
    x = (np.sin(2 * np.pi * f * t) * fq.env_ad(d, 0.002, tau)
         + 0.12 * np.sin(2 * np.pi * 4 * f * t) * fq.env_ad(d, 0.001, tau / 5)
         + 0.03 * np.sin(2 * np.pi * 9.9 * f * t) * fq.env_ad(d, 0.001, tau / 12))
    knock = fq.filt(fq.noise(0.015), "lowpass", 1200) * fq.env_ad(0.015, 0, 0.003) * 0.15
    x[: len(knock)] += knock
    return fq.filt(x, "lowpass", 4500) * vel


def ocarina(f, d, vel=1.0, grace=None):
    """Ocarina: an almost pure, round tone (a vessel flute has hardly any harmonics), soft breath, gentle vibrato."""
    d = d + 0.05
    fr = f * _vibrato(d, 5.0, 0.0035, 0.2)
    if grace:
        fr[: fq.n_of(0.035)] = grace
    tone = fq.osc(fr) + 0.04 * fq.osc(fr * 2) + 0.02 * fq.osc(fr * 3)
    breath = fq.filt(fq.noise(d), "bandpass", [f * 0.85, f * 1.4]) * 0.05
    return (tone + breath) * _env(d, 0.04, 0.09) * vel


def string_pad(f, d, vel=1.0, spread=1.0, vib=1.0):
    """A soft string section: three slightly detuned bowed voices, slow to swell, rounded off.
    spread / vib scale the detuning and vibrato: low notes need much less, or the voices throb against each other."""
    d = d + 0.3
    t = fq.tt(d)
    out = np.zeros_like(t)
    for det in (-0.004 * spread, 0.0, 0.0035 * spread):
        ff = f * (1 + det) * _vibrato(d, 5.2 + det * 200, 0.003 * vib, 0.3)
        ph = 2 * np.pi * np.cumsum(ff) / SR + fq.rng.uniform(0, 6)
        k = 1
        while f * k < 3000:
            out += np.sin(k * ph) / k
            k += 1
    return fq.filt(out, "lowpass", 1800) * _env(d, 0.35, 0.4) * vel


def tambourine(vel=1.0):
    """A soft tambourine tap: a little cluster of jingles, kept quiet and below the harsh range."""
    d = 0.18
    t = fq.tt(d)
    x = np.zeros_like(t)
    for fj in (2380, 2950, 3410, 4120):
        x += np.sin(2 * np.pi * fj * t + fq.rng.uniform(0, 6)) * np.exp(-t / 0.05)
    x = x * 0.15 + fq.filt(fq.noise(d), "bandpass", [2000, 5000]) * np.exp(-t / 0.03) * 0.5
    return fq.filt(x, "lowpass", 5500) * vel


def shaker(vel=1.0):
    """A soft seed shaker: a short brush of noise."""
    d = 0.09
    x = fq.filt(fq.noise(d), "bandpass", [1800, 4500]) * fq.env_ad(d, 0.012, 0.025)
    return x * vel


def hand_drum(vel=1.0, low=True):
    """A small hand drum: a warm, short 'dum' (low) or a lighter 'tek' (high)."""
    d = 0.3
    if low:
        x = fq.osc(fq.glide(120, 95, d)) * fq.env_ad(d, 0.002, 0.09)
        x += fq.filt(fq.noise(d), "lowpass", 600) * fq.env_ad(d, 0, 0.015) * 0.4
    else:
        x = fq.osc(fq.glide(330, 300, d)) * fq.env_ad(d, 0.001, 0.035) * 0.6
        x += fq.filt(fq.noise(d), "bandpass", [700, 2500]) * fq.env_ad(d, 0, 0.01) * 0.5
    return x * vel


_LEVEL = {}


def matched(inst, ref="A4", target_db=-20.0):
    """Wraps an instrument so a one-second note at the reference pitch plays at the same loudness as any other
    matched instrument. Then mix gains mean what they say (the recorder was 16 dB hotter than the lute)."""
    if inst not in _LEVEL:
        state = fq.rng
        fq.seed("level")
        x = inst(hz(midi(ref)), 1.0)
        fq.rng = state
        rms = np.sqrt(np.mean(x[: fq.n_of(1.0)] ** 2)) + 1e-9
        _LEVEL[inst] = 10 ** (target_db / 20) / rms

    def play(f, d, vel=1.0, **kw):
        return inst(f, d, vel, **kw) * _LEVEL[inst]
    play.__name__ = inst.__name__
    return play


def matched_hit(hit, target_db=-20.0, **kw):
    key = (hit, tuple(sorted(kw.items())))
    if key not in _LEVEL:
        state = fq.rng
        fq.seed("level")
        x = hit(1.0, **kw)
        fq.rng = state
        _LEVEL[key] = 10 ** (target_db / 20) / (np.sqrt(np.mean(x[: fq.n_of(0.1)] ** 2)) + 1e-9)
    return lambda vel=1.0: hit(vel, **kw) * _LEVEL[key]


HOME_CHORDS = ["F", "F", "F", "Dm", "Bb", "C", "F", "Am Dm", "Gm C", "F", "F"]
HOME_TUNE = [  # 4/4, starting at bar 3 (after a two-bar intro)
    ("C5", .5), ("F5", .5), ("A5", 1), ("G5", .5), ("F5", .5), ("G5", 1),
    ("A5", 1.5), ("F5", .5), ("D5", 2),
    ("D5", .5), ("F5", .5), ("Bb5", 1), ("A5", .5), ("G5", .5), ("F5", 1),
    ("G5", 3), (None, 1),
    ("C5", .5), ("F5", .5), ("A5", 1), ("G5", .5), ("F5", .5), ("G5", 1),
    ("A5", 1), ("C6", 1), ("D6", 1.5), ("C6", .5),
    ("Bb5", 1), ("A5", .5), ("G5", .5), ("E5", 1), ("G5", 1),
    ("F5", 3, {"grace": "G5"}), (None, 1),
]


def home_theme_mix(palette):
    """'Home base' (F major, 4/4, 96 bpm): bass on 1 and 3, a sustained pad, off-beat broken chords, a light groove."""
    fq.seed("home_theme")
    s = Song(beats=4 * len(HOME_CHORDS), bpm=96)
    p = palette
    last = len(HOME_CHORDS) - 1
    for i, cs in enumerate(HOME_CHORDS):
        syms = cs.split()
        b0 = i * 4
        if i == last:
            r, fifth, octv, third = chord("F", 3)
            if p.get("pad"):
                for m in (r, fifth, third):
                    s.put(p["pad"](hz(m), 3.5 * s.spb, 0.9), b0, p["pad_gain"], -0.15, 0.4)
            for k, m in enumerate([r - 12, fifth, octv, third + 12]):
                s.put(p["comp"](hz(m), 3.0, 0.85), b0 + k * 0.08, p["comp_gain"], 0.25, 0.4)
            s.put(p["bass"](hz(chord("F", 2)[0] - 12), 3.0, 0.9), b0, p["bass_gain"], 0.0, 0.2)
            break
        per = 4 / len(syms)
        for h, sym in enumerate(syms):
            r, fifth, octv, third = chord(sym, 3)
            hb = b0 + h * per
            if p.get("pad"):
                for m in (r, fifth, third):
                    s.put(p["pad"](hz(m), per * s.spb, 0.8), hb, p["pad_gain"], -0.15, 0.4)
            # bass: root on 1, fifth on 3
            br = chord(sym, 2)[0] - 12
            s.put(p["bass"](hz(br), 1.5 * s.spb, 0.95), hb, p["bass_gain"], 0.0, 0.15)
            if per == 4:
                s.put(p["bass"](hz(br + 7), 1.5 * s.spb, 0.8), hb + 2, p["bass_gain"] * 0.85, 0.0, 0.15)
            # off-beat broken chords (the bounce): on the 'and' of each beat
            pattern = [third, fifth, octv, fifth] if per == 4 else [third, octv]
            for k, m in enumerate(pattern):
                s.put(p["comp"](hz(m), 0.8, fq.rng.uniform(0.75, 0.9)), hb + 0.5 + k, p["comp_gain"], 0.25, 0.35)
                if p.get("comp2"):
                    s.put(p["comp2"](hz(m + 12), 0.6, fq.rng.uniform(0.7, 0.85)), hb + 0.5 + k, p["comp2_gain"],
                          0.4, 0.35)
        # groove (from bar 3)
        if i >= 2 and p.get("groove"):
            p["groove"](s, b0, p.get("groove_gain", 1.0))
    s.line(p["lead"], HOME_TUNE, 2 * 4, gain=p["lead_gain"], pan=-0.05, send=0.35, legato=0.95)
    return s.render(reverb=1.4, verb_mix=0.7)


def _groove_tambourine(s, b0, g=1.0):
    t = matched_hit(tambourine)
    for k in range(8):
        accent = k in (2, 6)
        s.put(t(1.0 if accent else 0.45), b0 + k * 0.5, g * (0.18 if accent else 0.08), 0.3, 0.2)


def _groove_hands(s, b0, g=1.0):
    lo, hi, sh = matched_hit(hand_drum, low=True), matched_hit(hand_drum, low=False), matched_hit(shaker)
    s.put(lo(1.0), b0, g * 0.35, -0.1, 0.15)
    s.put(lo(0.7), b0 + 1.5, g * 0.25, -0.1, 0.15)
    s.put(hi(0.8), b0 + 1, g * 0.15, 0.15, 0.15)
    s.put(hi(0.8), b0 + 3, g * 0.15, 0.15, 0.15)
    for k in range(8):
        s.put(sh(1.0 if k % 2 else 0.6), b0 + k * 0.5, g * 0.07, 0.35, 0.15)


PALETTES = {
    "home_early": dict(  # early music, no lute: portative organ, harp, recorder, tambourine, bass lute
        lead=matched(recorder, "A5"), lead_gain=0.78,
        pad=matched(organ, "A4"), pad_gain=0.18,
        comp=matched(harp, "A4"), comp_gain=0.18,
        bass=matched(theorbo, "F2"), bass_gain=0.7,
        groove=_groove_tambourine, groove_gain=3.2),
    "home_storybook": dict(  # marimba, pizzicato bass, ocarina, string pad, shaker and hand drum
        lead=matched(ocarina, "A5"), lead_gain=0.62,
        pad=matched(string_pad, "A4"), pad_gain=0.14,
        comp=matched(marimba, "A4"), comp_gain=0.22,
        bass=matched(pizz, "F2"), bass_gain=0.6,
        groove=_groove_hands, groove_gain=1.6),
    "home_blend": dict(  # recorder lead, harp with marimba an octave up, pizzicato bass, quiet strings, hands
        lead=matched(recorder, "A5"), lead_gain=0.6,
        pad=matched(string_pad, "A4"), pad_gain=0.12,
        comp=matched(harp, "A4"), comp_gain=0.14,
        comp2=matched(marimba, "A5"), comp2_gain=0.23,
        bass=matched(pizz, "F2"), bass_gain=0.6,
        groove=_groove_hands, groove_gain=1.6),
}


# =====================================================================================================
# Study 5: the same menu tune, stripped down. Study 4 sounded machine-made because every part played all the
# time, at one strength, at one distance, at matched loudness ("everyone in the spotlight"). Here: three
# instruments, no percussion, slower; the melody breathes in phrases, the accompaniment sits back and leaves gaps.
# =====================================================================================================

def phrased(notes, phrase_beats=8.0, low=0.62, high=1.0):
    """Gives a line a human shape: each phrase swells towards its middle and relaxes at its end, the way a player
    breathes, instead of every note at the same strength."""
    out, b = [], 0.0
    for item in notes:
        name, beats = item[0], item[1]
        extra = dict(item[2]) if len(item) > 2 else {}
        pos = (b % phrase_beats) / phrase_beats
        extra.setdefault("vel", low + (high - low) * np.sin(np.pi * min(pos * 1.15, 1.0)))
        out.append((name, beats, extra))
        b += beats
    return out


def distant(inst, cutoff):
    """Pushes an instrument back in the room: duller, like it is a few steps further away."""
    def play(f, d, vel=1.0, **kw):
        return fq.filt(inst(f, d, vel, **kw), "lowpass", cutoff)
    play.__name__ = inst.__name__
    return play


def calm_home_mix():
    """Recorder up front, harp a few steps back rolling one gentle chord per bar and then leaving room, the bass
    lute one soft note per bar. A whisper of strings joins only for the second half."""
    fq.seed("calm_home")
    s = Song(beats=4 * len(HOME_CHORDS), bpm=84)
    lead = matched(recorder, "A5")
    hp = distant(matched(harp, "A4"), 2600)
    bass = distant(matched(theorbo, "F2"), 700)
    pad = distant(matched(string_pad, "A4"), 1200)
    last = len(HOME_CHORDS) - 1
    for i, cs in enumerate(HOME_CHORDS):
        syms = cs.split()
        b0 = i * 4
        per = 4 / len(syms)
        for h, sym in enumerate(syms):
            r, fifth, octv, third = chord(sym, 3)
            hb = b0 + h * per
            roll = [r - 12, fifth, octv, third + 12] if per == 4 else [r - 12, octv, third + 12]
            fade = 1.0 if i < last else 1.15
            for k, m in enumerate(roll):
                # a soft roll upward, each note a little quieter than the one before
                s.put(hp(hz(m), 2.5, (0.9 - 0.12 * k) * fade), hb + k * 0.5, 0.085, -0.3, 0.55)
            s.put(bass(hz(chord(sym, 2)[0] - 12), per * s.spb, 0.85), hb, 0.42, 0.0, 0.3)
            if 6 <= i < last:
                for m in (r, third):
                    s.put(pad(hz(m), per * s.spb, 0.7), hb, 0.08, 0.15, 0.6)
        if i == last:
            break
    s.line(lead, phrased(HOME_TUNE), 2 * 4, gain=0.62, pan=0.1, send=0.3, legato=0.97)
    return s.render(reverb=1.8, verb_mix=0.75)


def warm_home_mix(lead_gain=0.36, harp_gain=0.085, bass_gain=0.9, low_gain=0.09, pad_gain=0.08):
    """Study 5b: the calm arrangement re-weighted. Study 5 put about two-thirds of its energy in the one octave where
    the recorder sings (500-1000 Hz) and was 5-10 dB thin in the bass octaves next to the references, so a nearly
    pure tone sat alone on top: it read as piercing and 'loud' at a normal level. Here the recorder steps back and a
    low, soft string bed (cellos, in effect) and a fuller bass lute carry the weight, as in the references."""
    fq.seed("calm_home")
    s = Song(beats=4 * len(HOME_CHORDS), bpm=84)
    lead = matched(recorder, "A5")
    hp = distant(matched(harp, "A4"), 2600)
    bass = distant(matched(theorbo, "F2"), 700)
    low = distant(matched(string_pad, "A3"), 700)
    pad = distant(matched(string_pad, "A4"), 1200)
    last = len(HOME_CHORDS) - 1
    for i, cs in enumerate(HOME_CHORDS):
        syms = cs.split()
        b0 = i * 4
        per = 4 / len(syms)
        for h, sym in enumerate(syms):
            r, fifth, octv, third = chord(sym, 3)
            hb = b0 + h * per
            roll = [r - 12, fifth, octv, third + 12] if per == 4 else [r - 12, octv, third + 12]
            fade = 1.0 if i < last else 1.15
            for k, m in enumerate(roll):
                s.put(hp(hz(m), 2.5, (0.9 - 0.12 * k) * fade), hb + k * 0.5, harp_gain, -0.3, 0.55)
            dur = per * s.spb if i < last else 3.0
            s.put(bass(hz(chord(sym, 2)[0] - 12), dur, 0.85), hb, bass_gain, 0.0, 0.3)
            # the low string bed: root and fifth an octave down, held, from the first bar
            for m in (r - 12, fifth - 12):
                s.put(low(hz(m), dur, 0.75), hb, low_gain, -0.1, 0.5)
            if 6 <= i < last:
                for m in (r, third):
                    s.put(pad(hz(m), per * s.spb, 0.7), hb, pad_gain, 0.15, 0.6)
        if i == last:
            break
    s.line(lead, phrased(HOME_TUNE), 2 * 4, gain=lead_gain, pan=0.1, send=0.4, legato=0.97)
    return s.render(reverb=1.8, verb_mix=0.8)


def bowed_bass(f, d, vel=1.0):
    """A soft bowed bass (low viol / cello): one steady voice, no vibrato, a slow gentle swell, and it lets go
    before the next chord instead of ringing on (the creator found the ringing bass lute uncomfortable)."""
    d = max(0.4, d - 0.25)
    x = string_pad(f, d, vel, spread=0.0, vib=0.0) / 3
    return fq.filt(x, "lowpass", 600) * _env(len(x) / SR, 0.25, 0.5)


def muted_bass(f, d, vel=1.0):
    """A muted plucked bass: the string is damped almost at once, so it is a soft round 'dum' with no ring."""
    x = string(f, 0.7, decay=0.12, tone=450, position=0.3)
    return fq.filt(x, "lowpass", 450) * _env(0.7, 0.004, 0.3) * vel


def pluck_bow_bass(f, d, vel=1.0):
    """One bass note that starts as the soft muted pluck and, as the pluck dies away, is taken over by the bowed
    sound swelling in underneath: a gentle 'dum' that flows into a held tone, then lets go before the next chord."""
    pl = muted_bass(f, d)
    bw = bowed_bass(f, d)
    pl = pl / (np.max(np.abs(pl)) + 1e-9)
    bw = bw / (np.max(np.abs(bw)) + 1e-9)
    n = max(len(pl), len(bw))
    out = np.zeros(n)
    out[: len(pl)] += pl
    # the bow comes in under the pluck: silent at first, fully there by the time the pluck has faded (~0.35 s)
    hand = np.clip(fq.tt(n / SR) / 0.35, 0, 1) ** 1.5
    out[: len(bw)] += 0.55 * bw * hand[: len(bw)]
    return out * vel


def clear_home_mix(bass_kind="lute", bass_gain=0.9, even_harp=False):
    """Study 5c: the warm arrangement with its low end untangled. In 5b three instruments (bass lute, the harp's
    lowest note and the detuned low string bed) sat on the same low note: they drifted against each other and
    throbbed, and the echo kept that pile-up ringing. Now each part has its own register (bass lute alone at the
    bottom, strings in the middle, harp above them), the low strings barely detune, the bass lute rings shorter,
    and the echo is kept off everything below 300 Hz."""
    fq.seed("calm_home")
    s = Song(beats=4 * len(HOME_CHORDS), bpm=84)
    lead = matched(recorder, "A5")
    hp = distant(matched(harp, "A4"), 2600)
    bass = distant(matched({"lute": lambda f, d, vel=1.0: theorbo(f, d, vel, decay=0.6),
                            "bowed": bowed_bass, "muted": muted_bass, "pluck_bow": pluck_bow_bass}[bass_kind],
                           "F2"), 700)
    mid = distant(matched(lambda f, d, vel=1.0: string_pad(f, d, vel, spread=0.25, vib=0.4), "A3"), 900)
    pad = distant(matched(string_pad, "A4"), 1200)
    last = len(HOME_CHORDS) - 1
    for i, cs in enumerate(HOME_CHORDS):
        syms = cs.split()
        b0 = i * 4
        per = 4 / len(syms)
        for h, sym in enumerate(syms):
            r, fifth, octv, third = chord(sym, 3)
            hb = b0 + h * per
            roll = [fifth, octv, third, fifth + 12] if per == 4 else [fifth, octv, third]
            fade = 1.0 if i < last else 1.15
            # even_harp: one note per beat instead of a quick roll and a long gap. In the sparse opening the roll left
            # nothing to mark the beat, so the next roll seemed to come early.
            step = 1.0 if even_harp else 0.5
            for k, m in enumerate(roll[: int(per / step)] if even_harp else roll):
                s.put(hp(hz(m), 2.0, (0.9 - 0.12 * k) * fade), hb + k * step, 0.085, -0.3, 0.5,
                      jitter=0.003 if even_harp else 0.006, part="harp")
            dur = per * s.spb if i < last else 2.5
            s.put(bass(hz(chord(sym, 2)[0] - 12), dur, 0.85), hb, bass_gain, 0.0, 0.0 if bass_kind != "lute" else 0.3,
                  part="bass")
            for m in (r, third - 12):
                s.put(mid(hz(m), dur, 0.75), hb, 0.075, -0.1, 0.45, part="strings")
            if 6 <= i < last:
                for m in (octv, third):
                    s.put(pad(hz(m), per * s.spb, 0.7), hb, 0.06, 0.15, 0.55, part="high strings")
        if i == last:
            break
    s.line(lead, phrased(HOME_TUNE), 2 * 4, gain=0.36, pan=0.1, send=0.4, legato=0.97, part="lead")
    return s.render(reverb=1.5, verb_mix=0.8, verb_hp=300)


# =====================================================================================================
# Battle music, stage 1 (melody and chords only, for the creator's sign-off before anything is arranged).
# Brief: a regular battle against trash mobs (slimes): purposeful and light, not epic, not fast. Composed fresh.
# Each idea is 8 bars, played twice to hear the loop seam, over a plain held chord. The instruments here are only
# a neutral voice; they are chosen at stage 3.
# =====================================================================================================

BATTLE_IDEAS = {
    # A: D dorian, 116 bpm. Determined but light: a short-short-long motif that climbs, answered by a falling line.
    "battle_a_skirmish": dict(bpm=116, chords=["Dm", "C", "Bb", "A", "Dm", "C", "Bb C", "Dm"], tune=[
        ("D5", .5), ("E5", .5), ("F5", 1), ("A5", 1.5), ("G5", .5),
        ("G5", 1), ("E5", .5), ("C5", .5), ("D5", .5), ("E5", 1.5),
        ("D5", .5), ("F5", .5), ("Bb5", 1), ("A5", .5), ("G5", .5), ("F5", 1),
        ("E5", 1.5), ("C#5", .5), ("A4", 2),
        ("D5", .5), ("E5", .5), ("F5", 1), ("A5", 1.5), ("D6", .5),
        ("C6", 1), ("G5", .5), ("E5", .5), ("G5", .5), ("A5", .5), ("Bb5", 1),
        ("A5", 1), ("F5", 1), ("G5", 1), ("E5", 1),
        ("D5", 2), (None, 1), ("A4", .5), ("C5", .5),
    ]),
    # B: G mixolydian, 108 bpm. Bouncy and a bit cheeky (slimes): short notes with little gaps, the flat seventh.
    "battle_b_scuffle": dict(bpm=108, chords=["G", "F", "G", "D", "Em", "C", "Am D", "G"], tune=[
        ("G4", .5), ("B4", .5), ("D5", .5), (None, .5), ("G5", .5), ("F5", .5), ("D5", 1),
        ("C5", .5), ("F5", .5), ("A5", 1), ("G5", .5), ("F5", .5), ("D5", 1),
        ("G4", .5), ("B4", .5), ("D5", .5), (None, .5), ("G5", .5), ("A5", .5), ("B5", 1),
        ("A5", 1.5), ("F#5", .5), ("D5", 2),
        ("E5", .5), ("G5", .5), ("B5", 1), ("A5", .5), ("G5", .5), ("E5", 1),
        ("G5", .5), ("E5", .5), ("C5", 1), ("E5", .5), ("G5", .5), ("C6", 1),
        ("B5", .5), ("A5", .5), ("G5", .5), ("E5", .5), ("F#5", 1), ("A5", 1),
        ("G5", 2), (None, 1.5), ("D5", .5),
    ]),
    # C: A minor, 104 bpm. A light march: dotted rhythms, a motif repeated a step lower, then lifted.
    "battle_c_stand": dict(bpm=104, chords=["Am", "Em", "F", "G", "C", "Dm", "E", "Am"], tune=[
        ("A4", .75), ("C5", .25), ("E5", 1), ("D5", .75), ("C5", .25), ("B4", 1),
        ("B4", .75), ("E5", .25), ("G5", 1), ("E5", .75), ("D5", .25), ("B4", 1),
        ("A4", .75), ("C5", .25), ("F5", 1), ("E5", .75), ("D5", .25), ("C5", 1),
        ("D5", 1.5), ("B4", .5), ("G4", 2),
        ("E5", .75), ("G5", .25), ("C6", 1), ("B5", .75), ("A5", .25), ("G5", 1),
        ("F5", .75), ("A5", .25), ("D6", 1), ("C6", .75), ("A5", .25), ("F5", 1),
        ("E5", .75), ("G#5", .25), ("B5", 1), ("A5", .5), ("G#5", .5), ("B5", 1),
        ("A5", 2), (None, 1.5), ("E5", .5),
    ]),
}


def melody_sketch_mix(name):
    """Stage 1 render: the tune on a plain recorder over a soft held chord, played twice, then the home chord."""
    idea = BATTLE_IDEAS[name]
    fq.seed(name)
    bars = len(idea["chords"])
    s = Song(beats=4 * (2 * bars + 1), bpm=idea["bpm"])
    lead = matched(recorder, "A5")
    pad = distant(matched(lambda f, d, vel=1.0: string_pad(f, d, vel, spread=0.3, vib=0.4), "A4"), 1500)
    for rep in range(2):
        for i, cs in enumerate(idea["chords"]):
            syms = cs.split()
            per = 4 / len(syms)
            for h, sym in enumerate(syms):
                r, fifth, octv, third = chord(sym, 3)
                for m in (r, fifth, third):
                    s.put(pad(hz(m), per * s.spb, 0.8), (rep * bars + i) * 4 + h * per, 0.06, -0.1, 0.4,
                          part="chords")
        s.line(lead, phrased(idea["tune"]), rep * bars * 4, gain=0.4, pan=0.05, send=0.3, legato=0.92,
               part="melody")
    r, fifth, octv, third = chord(idea["chords"][0], 3)
    for m in (r, fifth, third):
        s.put(pad(hz(m), 2.5, 0.8), 2 * bars * 4, 0.06, -0.1, 0.4, part="chords")
    s.line(lead, [(idea["tune"][0][0], 3)], 2 * bars * 4, gain=0.4,
           pan=0.05, send=0.3, part="melody")
    return s.render(reverb=1.2, verb_mix=0.6, verb_hp=300)


# =====================================================================================================
# Battle music, stage 1, second attempt. The first (recorder melodies over a pad, 104-116 bpm) was rejected: a battle
# theme is carried by its groove. The creator's five references share: a pulse of ~150-180 bpm, minor keys, the full
# band in within seconds, a bass pumping steady eighth notes locked to the drums, bright and full. Each sketch here is
# groove + chords + melody together: a one-bar pickup, then 8 bars played twice to hear the loop.
# =====================================================================================================

def kick(vel=1.0):
    """Kick drum: a fast pitch drop (110 -> 45 Hz) with a short click on top."""
    d = 0.3
    x = fq.osc(fq.glide(110, 45, d)) * fq.env_ad(d, 0.001, 0.08)
    x += fq.filt(fq.noise(d), "lowpass", 3000) * fq.env_ad(d, 0, 0.004) * 0.4
    return x * vel


def snare(vel=1.0):
    """Snare drum: a short tone (the drum head) and a burst of bright noise (the wires)."""
    d = 0.25
    x = fq.osc(fq.glide(220, 180, d)) * fq.env_ad(d, 0.001, 0.04) * 0.6
    x += fq.filt(fq.noise(d), "bandpass", [1500, 7000]) * fq.env_ad(d, 0.001, 0.07)
    return x * vel


def hat(vel=1.0, open_=False):
    """Hi-hat: high, thin noise; closed is a tick, open rings a little."""
    d = 0.25 if open_ else 0.08
    x = fq.filt(fq.filt(fq.noise(d), "highpass", 6000), "lowpass", 12000)
    return x * fq.env_ad(d, 0.0005, 0.12 if open_ else 0.022) * vel


def crash(vel=1.0):
    """Crash cymbal: a wash of high noise with a few metallic partials, fading over a second."""
    d = 1.6
    t = fq.tt(d)
    x = fq.filt(fq.noise(d), "highpass", 3500)
    for fm in (3150, 4270, 5610, 6920):
        x += 0.08 * np.sin(2 * np.pi * fm * t + fq.rng.uniform(0, 6))
    return fq.filt(x, "lowpass", 11000) * fq.env_ad(d, 0.002, 0.45) * vel


def brass(f, d, vel=1.0, grace=None):
    """Brass-like lead: two slightly detuned sawtooth voices, the tone opening up as the note speaks (a fast
    swell from dark to bright, settling a little), delayed vibrato on long notes."""
    d = d + 0.06
    n = fq.n_of(d)
    out = np.zeros(n)
    for det in (-0.004, 0.004):
        ph = 2 * np.pi * np.cumsum(f * (1 + det) * _vibrato(d, 5.5, 0.004, 0.3)) / SR
        k = 1
        while f * k < 8000:
            out += np.sin(k * ph + det * 300 * k) / k
            k += 1
    dark = fq.filt(out, "lowpass", 700)
    bright = fq.filt(out, "lowpass", 3200)
    t = fq.tt(d)
    opening = np.clip(t / 0.06, 0, 1) * (1 - 0.35 * np.clip((t - 0.06) / 0.3, 0, 1))  # 0 -> 1 -> 0.65
    x = dark * (1 - opening) + bright * opening
    return x * _env(d, 0.03, 0.08) * vel


def strings_staccato(f, d, vel=1.0):
    """A string section playing short, bitten notes (the battle ostinato)."""
    d = min(d, 0.2) + 0.06
    out = np.zeros(fq.n_of(d))
    for det in (-0.003, 0.0, 0.003):
        ph = 2 * np.pi * np.cumsum(np.full(fq.n_of(d), f * (1 + det))) / SR + fq.rng.uniform(0, 6)
        k = 1
        while f * k < 6000:
            out += np.sin(k * ph) / k
            k += 1
    x = fq.filt(out, "lowpass", 3800) + 0.4 * fq.filt(out, "bandpass", [600, 1400])
    return x * _env(d, 0.008, 0.06) * vel


def synth_bass(f, d, vel=1.0):
    """Driving bass for the classic battle: a short sawtooth growl, rounded off, with a sine underneath."""
    d = min(d, 0.25) + 0.04
    t = fq.tt(d)
    saw = np.zeros_like(t)
    k = 1
    while f * k < 3000:
        saw += np.sin(2 * np.pi * f * k * t) / k
        k += 1
    x = fq.filt(saw, "lowpass", 700) + 0.8 * np.sin(2 * np.pi * f * t)
    return x * _env(d, 0.004, 0.05) * vel


def pick_bass(f, d, vel=1.0):
    """Driving bass for the Celtic battle: a short picked string, damped quickly (never ringing), with body."""
    x = string(f, 0.4, decay=0.16, tone=1000, position=0.25)
    sub = np.sin(2 * np.pi * f * fq.tt(0.4)) * fq.env_ad(0.4, 0.003, 0.12) * 0.25
    return (fq.filt(x, "lowpass", 900) + sub) * _env(0.4, 0.002, 0.15) * vel


def fiddle_fast(f, d, vel=1.0, grace=None):
    """The fiddle with a quicker bow (25 ms start) and a little more bite, for fast reel-like lines."""
    d = d + 0.06
    fr = f * _vibrato(d, 6.0, 0.005, 0.18)
    if grace:
        fr[: fq.n_of(0.03)] = grace
    phase = 2 * np.pi * np.cumsum(fr) / SR
    tone = np.zeros(fq.n_of(d))
    k = 1
    while f * k < 6000:
        tone += np.sin(k * phase) / k
        k += 1
    tone = fq.filt(tone, "lowpass", 3400) + 0.35 * fq.filt(tone, "bandpass", [500, 1200])
    bow = fq.filt(fq.noise(d), "bandpass", [f, min(f * 4, 8000)]) * 0.05
    return (tone + bow) * _env(d, 0.025, 0.07) * vel


def chop(song, sym, beat, gain, pan=0.35, part="strum"):
    """A bouzouki chop: the chord strummed and damped at once (a rhythmic 'chk', not a ringing strum)."""
    for i, m in enumerate(chord(sym, 3)):
        x = string(hz(m), 0.3, decay=0.09, tone=2600, position=0.2)
        song.put(fq.filt(x, "lowpass", 4500), beat + i * 0.008 / song.spb, gain, pan, 0.2, part=part)


def _bars(chords):
    """Expands 'X Y' chords into (start beat, length, symbol) per half bar."""
    out = []
    for i, cs in enumerate(chords):
        syms = cs.split()
        per = 4 / len(syms)
        out += [(i * 4 + h * per, per, sym) for h, sym in enumerate(syms)]
    return out


CELTIC_BATTLE = dict(bpm=150, chords=["Em", "D", "C", "D", "Em", "D", "C B7", "Em"], tune=[
    ("E5", .5), ("B4", .5), ("E5", .5), ("G5", .5), ("B5", 1), ("A5", .5), ("G5", .5),
    ("F#5", .5), ("D5", .5), ("A4", .5), ("D5", .5), ("F#5", 1), ("E5", .5), ("D5", .5),
    ("E5", .5), ("G5", .5), ("C6", 1), ("B5", .5), ("A5", .5), ("G5", 1),
    ("A5", 1.5), ("F#5", .5), ("D5", 1), ("F#5", .5), ("A5", .5),
    ("B5", .5), ("E6", .5), ("B5", .5), ("G5", .5), ("E5", 1), ("G5", .5), ("B5", .5),
    ("A5", .5), ("D6", .5), ("A5", .5), ("F#5", .5), ("D5", 1), ("F#5", .5), ("A5", .5),
    ("G5", .5), ("C6", .5), ("B5", .5), ("A5", .5), ("F#5", .5), ("A5", .5), ("D#5", .5), ("F#5", .5),
    ("E5", 2), (None, 1), ("B4", .5), ("D5", .5),
])


def battle_celtic_mix():
    """Celtic battle (E minor, 150 bpm): fiddle lead, a picked bass pumping eighths, bouzouki chops on the
    off-beats, frame drum on 1 and 3 and bodhran driving eighths with the backbeat; the crumhorn joins in harmony on
    the repeat. Starts with a one-bar bodhran roll."""
    idea = CELTIC_BATTLE
    fq.seed("battle_celtic")
    bars = len(idea["chords"])
    s = Song(beats=4 * (1 + 2 * bars + 1), bpm=idea["bpm"])
    lead = matched(fiddle_fast, "A5")
    harm = matched(crumhorn, "A4")
    bass = matched(pick_bass, "E2")
    td, bd, bt = matched_hit(tapan), matched_hit(bodhran), matched_hit(bodhran, tip=True)
    # pickup: a bodhran roll that grows, the bass and a chop on the last beat
    for k in range(16):
        s.put(bt(0.3 + 0.7 * k / 15), k * 0.25, 0.22, 0.0, 0.15, part="drums")
    for rep in range(2):
        b0 = 4 + rep * bars * 4
        for start, per, sym in _bars(idea["chords"]):
            root = chord(sym, 2)[0] - 12
            for k in range(int(per * 2)):
                m = root + (12 if k % 4 == 2 else 0)
                s.put(bass(hz(m), 0.2, 0.95 if k % 2 == 0 else 0.75), b0 + start + k * 0.5, 0.35, 0.0, 0.05,
                      part="bass")
            for k in range(int(per)):
                chop(s, sym, b0 + start + k + 0.5, 0.11 if k % 2 else 0.08)
        for bar in range(bars):
            bb = b0 + bar * 4
            for beat in (0, 2):
                s.put(td(1.0), bb + beat, 0.55, 0.0, 0.1, part="drums")
            for k in range(8):
                back = k in (2, 6)
                s.put((bd if back else bt)(1.0 if back else 0.55), bb + k * 0.5, 0.42 if back else 0.16, 0.05, 0.12,
                      part="drums")
        s.line(lead, phrased(idea["tune"], 8, 0.75, 1.0), b0, gain=0.66, pan=0.1, send=0.25, legato=0.9,
               part="lead")
        if rep == 1:
            s.line(harm, third_below(idea["tune"], "E_dorian"), b0, gain=0.32, pan=-0.25, send=0.3, legato=0.85,
                   part="harmony")
    end = 4 + 2 * bars * 4
    s.put(td(1.0), end, 0.5, 0.0, 0.2, part="drums")
    s.put(bass(hz(chord("Em", 2)[0] - 12), 0.2, 1.0), end, 0.5, 0.0, 0.05, part="bass")
    chop(s, "Em", end, 0.12)
    s.line(lead, [("E5", 2)], end, gain=0.66, pan=0.1, send=0.3, part="lead")
    return s.render(reverb=1.0, verb_mix=0.45, verb_hp=300)


CLASSIC_BATTLE = dict(bpm=160, chords=["Dm", "Bb", "C", "A", "Dm", "Bb", "Gm", "A"], tune=[
    ("D5", 1.5), ("A4", .5), ("D5", 1), ("F5", 1),
    ("F5", .5), ("E5", .5), ("D5", 1), ("Bb4", 1), ("D5", 1),
    ("E5", 1.5), ("C5", .5), ("G5", 1), ("E5", 1),
    ("A5", 2), ("G5", .5), ("F5", .5), ("E5", 1),
    ("D5", 1.5), ("A4", .5), ("D5", 1), ("F5", .5), ("A5", .5),
    ("Bb5", 1.5), ("A5", .5), ("F5", 1), ("D5", 1),
    ("G5", 1), ("Bb5", 1), ("D6", 1), ("C6", .5), ("Bb5", .5),
    ("A5", 2), ("E5", 1), ("C#5", 1),
])


def violin_section(f, d, vel=1.0, grace=None):
    """Violins: a section of four slightly detuned bowed voices, a smooth bow (40 ms start), singing vibrato that
    blooms on long notes. The classic JRPG lead."""
    d = d + 0.08
    n = fq.n_of(d)
    out = np.zeros(n)
    for det, rate in ((-0.004, 5.6), (-0.0013, 6.1), (0.0015, 5.8), (0.0042, 6.3)):
        fr = f * (1 + det) * _vibrato(d, rate, 0.006, 0.12)
        ph = 2 * np.pi * np.cumsum(fr) / SR + fq.rng.uniform(0, 6)
        k = 1
        while f * k < 7000:
            out += np.sin(k * ph) / k
            k += 1
    body = fq.filt(out, "lowpass", 4200) + 0.35 * fq.filt(out, "bandpass", [2200, 3200]) \
        + 0.3 * fq.filt(out, "bandpass", [400, 700])
    bow = fq.filt(fq.noise(d), "bandpass", [f * 2, min(f * 6, 9000)]) * 0.03
    return (body + bow) * _env(d, 0.04, 0.09) * vel


def rock_lead(f, d, vel=1.0, grace=None):
    """Overdriven guitar-like lead: two saws driven into soft clipping, a cabinet-like rolloff, the note bent up
    into pitch at the start and a wide vibrato on long notes (Star Ocean / FF9-era rock battle colour)."""
    d = d + 0.06
    t = fq.tt(d)
    bend = 1 - 0.012 * np.exp(-t / 0.04)  # starts ~20 cents flat and slides up
    out = np.zeros(len(t))
    for det in (-0.003, 0.003):
        ph = 2 * np.pi * np.cumsum(f * (1 + det) * bend * _vibrato(d, 5.0, 0.009, 0.25)) / SR
        k = 1
        while f * k < 5000:
            out += np.sin(k * ph) / k
            k += 1
    x = fq.filt(out, "lowpass", 2800)
    x = np.tanh(3.5 * x / (np.max(np.abs(x)) + 1e-9))
    x = fq.filt(x, "lowpass", 4500) + 0.4 * fq.filt(x, "bandpass", [1200, 2400])
    return x * _env(d, 0.006, 0.08) * vel


def pulse_lead(f, d, vel=1.0, grace=None):
    """Handheld synth lead: a 25% pulse wave (the GBA / DS square-wave voice), a quick start, delayed vibrato."""
    d = d + 0.05
    fr = f * _vibrato(d, 5.8, 0.007, 0.15)
    ph = 2 * np.pi * np.cumsum(fr) / SR
    out = np.zeros(fq.n_of(d))
    k = 1
    while f * k < 9000:
        out += np.sin(np.pi * k * 0.25) / k * np.cos(k * ph)
        k += 1
    return fq.filt(out, "lowpass", 6000) * _env(d, 0.005, 0.07) * vel


def battle_classic_mix(lead_inst=None):
    """Classic JRPG battle (D minor, 160 bpm): brass-like lead, a staccato string ostinato in eighths, a synth bass
    pumping eighths with octave kicks, a drum kit (kick, snare on 2 and 4, closed hi-hat eighths, a crash at the top
    of each loop). Starts with a one-bar snare fill under a held chord."""
    idea = CLASSIC_BATTLE
    fq.seed("battle_classic")
    bars = len(idea["chords"])
    s = Song(beats=4 * (1 + 2 * bars + 1), bpm=idea["bpm"])
    lead = matched(lead_inst or brass, "A4")
    ost = matched(strings_staccato, "A4")
    bass = matched(synth_bass, "D2")
    k_, sn, hh, cr = matched_hit(kick), matched_hit(snare), matched_hit(hat), matched_hit(crash)
    # pickup: snare fill growing over the last two beats, a held brass chord
    for k in range(8):
        s.put(sn(0.35 + 0.65 * k / 7), 2 + k * 0.25, 0.3, 0.05, 0.15, part="drums")
    for m in chord("A", 3)[:3]:
        s.put(lead(hz(m), 3.6 * s.spb, 0.6), 0, 0.18, -0.1, 0.3, part="lead")
    for rep in range(2):
        b0 = 4 + rep * bars * 4
        s.put(cr(1.0), b0, 0.16, 0.3, 0.3, part="drums")
        for start, per, sym in _bars(idea["chords"]):
            r, fifth, octv, third = chord(sym, 3)
            pattern = [r, fifth, octv, fifth]
            for k in range(int(per * 2)):
                s.put(ost(hz(pattern[k % 4]), 0.15, 0.95 if k % 2 == 0 else 0.7), b0 + start + k * 0.5, 0.19,
                      -0.4, 0.25, part="ostinato")
            root = chord(sym, 2)[0] - 12
            for k in range(int(per * 2)):
                m = root + (12 if k % 8 in (3, 6) else 0)
                s.put(bass(hz(m), 0.2, 0.95 if k % 2 == 0 else 0.8), b0 + start + k * 0.5, 0.32, 0.0, 0.05,
                      part="bass")
        for bar in range(bars):
            bb = b0 + bar * 4
            for beat in (0, 1.5, 2):
                s.put(k_(1.0), bb + beat, 0.5, 0.0, 0.05, part="drums")
            for beat in (1, 3):
                s.put(sn(1.0), bb + beat, 0.32, 0.05, 0.2, part="drums")
            for k in range(8):
                s.put(hh(1.0 if k % 2 == 0 else 0.6), bb + k * 0.5, 0.07, 0.35, 0.1, part="drums")
        s.line(lead, phrased(idea["tune"], 8, 0.8, 1.0), b0, gain=0.5, pan=0.05, send=0.3, legato=0.92,
               part="lead")
    end = 4 + 2 * bars * 4
    s.put(cr(1.0), end, 0.18, 0.3, 0.3, part="drums")
    s.put(k_(1.0), end, 0.55, 0.0, 0.05, part="drums")
    s.put(bass(hz(chord("Dm", 2)[0] - 12), 0.2, 1.0), end, 0.45, 0.0, 0.05, part="bass")
    for m in chord("Dm", 3)[:3]:
        s.put(lead(hz(m), 2.0, 0.8), end, 0.2, -0.1, 0.3, part="lead")
    return s.render(reverb=1.1, verb_mix=0.5, verb_hp=300)


# =====================================================================================================
# Battle, expressive performance (the creator's brief: phrasing, legato, intentional dynamics, ornaments,
# instruments that respond to each other, varied accompaniment, phrase-connecting echo; the battle's rhythmic
# precision kept). Same tune and chords as battle_classic; the violins are played by perform.py.
# =====================================================================================================

def _performed(s, notes, start, voice, gain, pan, send, part, seed, base=0.8, turns=True, length=None):
    """Plans and renders a line with perform.py and places it in the song, with the phrase-end echo automation."""
    events = pf.plan(notes, start=start, base=base, turns=turns)
    dry, send_curve = pf.render(events, voice, s.spb, length or (s.dur / s.spb), seed=seed)
    s.put(dry, 0, gain, pan, send, jitter=0, part=part)
    s.put(dry * (send_curve - 1).clip(0), 0, gain, pan, send, jitter=0, wet_only=True)
    return events


def _lead_activity(events, spb):
    """For each eighth-note slot: +1 when the lead is holding a long note (room to fill), -1 when it is busy."""
    def at(beat):
        for e in events:
            if e["start"] <= beat < e["start"] + e["dur"]:
                if e["dur"] >= 1.5 and beat >= e["start"] + 0.5:
                    return 1
                if e["dur"] <= 0.5:
                    return -1
                return 0
        return 1
    return at


def battle_expressive_mix(colours=False):
    """battle_classic re-performed. The violins phrase (perform.py). The string ostinato swells over each 4-bar
    phrase, accents chord changes, varies its pattern at phrase ends, and fills in when the lead holds a note. The
    bass adds walk-ups into each new phrase. The drums accent the beat, open the hi-hat now and then and play small
    fills at phrase ends. colours=True adds Celtic / fantasy colours: a tin whistle answering the violins on the
    repeat, harp flourishes at the phrase joins, the bodhran doubling the backbeat."""
    idea = CLASSIC_BATTLE
    seed = "battle_expressive" + ("_colours" if colours else "")
    fq.seed(seed)
    bars = len(idea["chords"])
    s = Song(beats=4 * (1 + 2 * bars + 1), bpm=idea["bpm"])
    ost = matched(strings_staccato, "A4")
    bass = matched(synth_bass, "D2")
    k_, sn, hh, cr = matched_hit(kick), matched_hit(snare), matched_hit(hat), matched_hit(crash)
    ho = matched_hit(hat, open_=True)
    tune = list(idea["tune"]) * 2 + [("D5", 2)]
    events = _performed(s, [(None, 0)] + tune, 4, pf.VIOLINS, 0.6, 0.05, 0.3, "lead", seed + "_violins")
    activity = _lead_activity(events, s.spb)
    fq.seed(seed)
    # pickup: a snare fill growing into the first bar, a held violin chord
    for k in range(8):
        s.put(sn(0.35 + 0.65 * k / 7), 2 + k * 0.25, 0.3, 0.05, 0.15, part="drums")
    pick = pf.plan([("A4", 3.8)], start=0, base=0.6)
    for m in chord("A", 3)[:3]:
        pick[0]["m"] = m
        dry, _ = pf.render(pick, pf.VIOLINS, s.spb, 5, seed=f"{seed}_pick{m}")
        s.put(dry, 0, 0.27, -0.1, 0.3, jitter=0, part="lead")
    for rep in range(2):
        b0 = 4 + rep * bars * 4
        s.put(cr(1.0), b0, 0.16, 0.3, 0.3, part="drums")
        s.put(cr(0.6), b0 + 16, 0.09, -0.3, 0.3, part="drums")  # a lighter crash at the second phrase
        chords = _bars(idea["chords"])
        for ci, (start, per, sym) in enumerate(chords):
            bar = int(start // 4)
            r, fifth, octv, third = chord(sym, 3)
            tones = {"r": r, "5": fifth, "8": octv, "10": third + 12, "12": fifth + 12}
            if bar % 4 == 3:
                pattern = ["r", "5", "8", "10", "12", "10", "8", "5"]  # the turnaround climbs
            elif rep == 1 and bar % 2 == 1:
                pattern = ["r", "8", "5", "8"] * 2  # the repeat answers with a different shape
            else:
                pattern = ["r", "5", "8", "5"] * 2
            for k in range(int(per * 2)):
                beat = b0 + start + k * 0.5
                phrase_pos = ((beat - b0) % 16) / 16
                vel = 0.72 + 0.22 * phrase_pos                       # swell across the 4-bar phrase
                vel *= 1.15 if k == 0 else (0.82 if k % 2 else 1.0)  # chord changes accented, off-beats lighter
                vel *= {1: 1.25, -1: 0.85, 0: 1.0}[activity(beat)]  # fill when the lead holds, back off when busy
                s.put(ost(hz(tones[pattern[k % len(pattern)]]), 0.15, min(vel, 1.2)), beat, 0.2, -0.4, 0.25,
                      part="ostinato")
            root = chord(sym, 2)[0] - 12
            nxt = chords[(ci + 1) % len(chords)][2]
            nroot = chord(nxt, 2)[0] - 12
            for k in range(int(per * 2)):
                beat = b0 + start + k * 0.5
                m = root + (12 if k % 8 in (3, 6) else 0)
                vel = 1.0 if k % 2 == 0 else 0.7
                if bar % 4 == 3 and per == 4 and k >= 6:  # walk up into the next phrase
                    m = nroot - (2 if k == 6 else 1)
                    vel = 0.9
                s.put(bass(hz(m), 0.2, vel), beat, 0.34, 0.0, 0.05, part="bass")
        for bar in range(bars):
            bb = b0 + bar * 4
            kicks = (0, 1.5, 2) if bar % 2 == 0 else (0, 1.5, 2, 3.5)
            for beat in kicks:
                s.put(k_(1.0 if beat in (0, 2) else 0.8), bb + beat, 0.5, 0.0, 0.05, part="drums")
            for beat in (1, 3):
                s.put(sn(1.0), bb + beat, 0.32, 0.05, 0.2, part="drums")
                if colours:
                    s.put(matched_hit(bodhran)(1.0), bb + beat, 0.25, -0.05, 0.15, part="drums")
            accents = [1.0, 0.45, 0.75, 0.45, 0.9, 0.45, 0.75, 0.5]
            for k in range(8):
                if k == 7 and bar % 4 == 1:
                    s.put(ho(0.8), bb + 3.5, 0.06, 0.35, 0.15, part="drums")  # an open hi-hat lifts bar 2 of each phrase
                    continue
                if bar % 4 == 3 and k >= 6:
                    continue
                s.put(hh(accents[k]), bb + k * 0.5, 0.075, 0.35, 0.1, part="drums")
            if bar % 4 == 3:  # phrase-end fill: snare sixteenths, bigger at the end of the 8 bars
                n_fill = 4 if bar < bars - 1 else 8
                for j in range(n_fill):
                    s.put(sn(0.4 + 0.6 * j / max(n_fill - 1, 1)), bb + 4 - n_fill * 0.25 + j * 0.25, 0.26, 0.05,
                          0.2, part="drums")
            if colours and bar % 4 == 3:  # harp flourish into the next phrase: the next chord, two octaves, rising
                nxt = idea["chords"][(bar + 1) % bars].split()[0]
                r, fifth, octv, third = chord(nxt, 3)
                run = [r, third, fifth, octv, third + 12, fifth + 12, octv + 12, third + 24]
                hp = distant(matched(harp, "A4"), 4000)
                for j, m in enumerate(run):
                    s.put(hp(hz(m), 1.5, 0.5 + 0.5 * j / 7), bb + 3 + j * 0.125, 0.1, 0.3, 0.5, part="harp")
    if colours:
        # the tin whistle answers the violins on the repeat, in the bars where they hold a long note
        b0 = 4 + bars * 4
        answers = [(None, 12.5), ("E6", .25), ("D6", .25), ("C#6", .5), ("E6", .5), (None, 14.5),
                   ("E6", .25), ("F6", .25), ("E6", .25), ("D6", .25), ("C#6", .5)]
        _performed(s, answers, b0, pf.WHISTLE, 0.22, 0.3, 0.35, "whistle", seed + "_whistle", base=0.7,
                   turns=False)
    end = 4 + 2 * bars * 4
    s.put(cr(1.0), end, 0.18, 0.3, 0.3, part="drums")
    s.put(k_(1.0), end, 0.55, 0.0, 0.05, part="drums")
    s.put(bass(hz(chord("Dm", 2)[0] - 12), 0.2, 1.0), end, 0.45, 0.0, 0.05, part="bass")
    return s.render(reverb=1.4, verb_mix=0.55, verb_hp=300)


SKETCHES = {"tavern_jig": tavern_jig, "caravan_road": caravan_road, "road_ahead": road_ahead,
            "hearth_jig_clean": _hearth(stage_clean), "hearth_jig_warm": _hearth(stage_warm),
            "hearth_jig_retro": _hearth(stage_retro),
            "hearth_jig_natural": _hearth(stage_natural),
            "hearthside": _natural(hearthside_mix), "caravan_rest": _natural(caravan_rest_mix),
            "starlit_camp": _natural(starlit_camp_mix),
            **{name: _natural(lambda p=pal: home_theme_mix(p)) for name, pal in PALETTES.items()},
            "home_calm": _natural(calm_home_mix), "home_warm": _natural(warm_home_mix),
            "home_clear": _natural(clear_home_mix),
            "home_clear_bowed": _natural(lambda: clear_home_mix("bowed", 0.17)),
            "home_clear_muted": _natural(lambda: clear_home_mix("muted", 0.27)),
            "home_flow": _natural(lambda: clear_home_mix("pluck_bow", 0.14, even_harp=True)),
            **{name: _natural(lambda n=name: melody_sketch_mix(n)) for name in BATTLE_IDEAS},
            "battle_celtic": _natural(battle_celtic_mix), "battle_classic": _natural(battle_classic_mix),
            "battle_expressive": _natural(battle_expressive_mix),
            "battle_expressive_colours": _natural(lambda: battle_expressive_mix(colours=True)),
            "battle_classic_violins": _natural(lambda: battle_classic_mix(violin_section)),
            "battle_classic_rock": _natural(lambda: battle_classic_mix(rock_lead)),
            "battle_classic_handheld": _natural(lambda: battle_classic_mix(pulse_lead)),
            "lute_solo": lambda: _final(stage_warm(lute_solo_mix()), fade=0.5)}


def write_wav(path, x):
    loud = np.nonzero(np.max(np.abs(x), axis=0) > 1e-3)[0]
    x = x[:, : loud[-1] + fq.n_of(0.3)]
    pcm = (np.clip(x.T, -1, 1) * 32767).astype("<i2")
    with wave.open(path, "wb") as w:
        w.setnchannels(2)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(pcm.tobytes())


try:  # the sampled studies (battle_sampled.py) need the sample libraries; without them the rest still works
    import battle_sampled  # noqa: E402
    SKETCHES.update(battle_sampled.SKETCHES)
except (ImportError, AttributeError):  # AttributeError: imported while battle_sampled itself is loading
    pass

try:  # the sampled menu themes (menu_sampled.py)
    import menu_sampled  # noqa: E402
    SKETCHES.update(menu_sampled.SKETCHES)
except (ImportError, AttributeError):
    pass

if __name__ == "__main__":
    out = sys.argv[1]
    os.makedirs(out, exist_ok=True)
    for name in sys.argv[2:] or SKETCHES:
        x = SKETCHES[name]()
        write_wav(os.path.join(out, name + ".wav"), x)
        print(name, f"{x.shape[1] / SR:.1f}s")
