"""FloofQuest performance engine: lines played like a musician, not triggered like a sampler.

A melodic line goes through two steps:

1. `plan(notes, ...)` reads the line the way a player would and makes intentional decisions, not random ones:
   - phrases (split at rests and at long held notes) swell towards their high point and relax at the end,
     with a light metric accent (downbeats a little stronger, off-beat eighths a little lighter);
   - slurs: short stepwise notes are bowed together (up to four), leaps, repeated notes, long notes and each
     bar's downbeat take a new bow;
   - notes before a breath are shortened and tapered;
   - vibrato only on held notes, growing with their length;
   - ornaments where a player would put them: a grace note at the phrase peak, a turn on the longest held
     note of every other phrase, a slide on big upward leaps into a long note;
   - the last note of each phrase sends more into the room, so the echo connects phrases.
2. `render(events, voice, ...)` plays the whole line as one continuous sound, from breakpoint curves for pitch,
   loudness and vibrato. Slurred notes glide into each other with no new attack, bow changes dip and re-attack,
   detached notes start from silence. The tone gets brighter as the instrument plays louder.

A voice (`VIOLINS`, `WHISTLE`) is a recipe: harmonics, ensemble detune, attack times, vibrato, breath noise.
"""
import numpy as np

import fqsound as fq

SR = fq.SR
_NOTE = {"C": 0, "D": 2, "E": 4, "F": 5, "G": 7, "A": 9, "B": 11}


def midi(name):
    letter, rest = name[0], name[1:]
    acc = 0
    while rest and rest[0] in "#b":
        acc += 1 if rest[0] == "#" else -1
        rest = rest[1:]
    return 12 * (int(rest) + 1) + _NOTE[letter] + acc


# ---------- 1. the phrasing plan ----------

def plan(notes, start=0.0, beats_per_bar=4, base=0.8, turns=True, scale=None):
    """notes: [(name or None, beats[, extra])] as in music_study. Returns a list of events (dicts) with:
    m (midi), start, dur (beats), vel, new_bow, accent, detached, vib (0..1), grace (midi), turn, slide, send."""
    raw, b = [], start
    for item in notes:
        name, beats = item[0], item[1]
        extra = item[2] if len(item) > 2 else {}
        if name:
            raw.append(dict(m=midi(name), start=b, dur=beats, extra=extra))
        else:
            raw.append(None)
        b += beats
    # phrases: split at rests and after held notes (2+ beats)
    phrases, cur = [], []
    for ev in raw:
        if ev is None:
            if cur:
                phrases.append(cur)
            cur = []
            continue
        cur.append(ev)
        if ev["dur"] >= 2:
            phrases.append(cur)
            cur = []
    if cur:
        phrases.append(cur)

    events = []
    for pi, ph in enumerate(phrases):
        pitches = np.array([e["m"] for e in ph], float)
        # the peak: the highest note, the longest of them if tied
        peak = max(range(len(ph)), key=lambda i: (ph[i]["m"], ph[i]["dur"]))
        lo, hi = pitches.min(), max(pitches.max(), pitches.min() + 1)
        longest = max(range(len(ph)), key=lambda i: ph[i]["dur"])
        group = 0
        for i, e in enumerate(ph):
            # dynamics: rise to the peak, fall after it, a little louder the higher the note
            arc = (i / max(peak, 1)) if i <= peak else 1 - 0.45 * (i - peak) / max(len(ph) - 1 - peak, 1)
            height = (e["m"] - lo) / (hi - lo)
            pos = e["start"] % beats_per_bar
            metric = 0.06 if abs(pos) < 1e-6 else (-0.05 if abs(pos % 1 - 0.5) < 1e-6 else 0.0)
            vel = base * (0.74 + 0.2 * arc + 0.08 * height) + metric
            prev = ph[i - 1] if i else None
            leap = abs(e["m"] - prev["m"]) if prev else 0
            # bowing: slur stepwise notes (eighths up to four per bow, quarters in pairs); leaps, repeated notes,
            # held notes and each bar's downbeat take a new bow
            new_bow = (prev is None or e["dur"] >= 1.5 or prev["dur"] >= 1.5 or leap > 4 or leap == 0
                       or abs(pos) < 1e-6 or group >= (4 if e["dur"] <= 0.5 else 2))
            group = 1 if new_bow else group + 1
            last = i == len(ph) - 1
            ev = dict(m=e["m"], start=e["start"], dur=e["dur"], vel=float(np.clip(vel, 0.3, 1.1)),
                      new_bow=new_bow, accent=i == 0 or (e["dur"] >= 1.5 and abs(pos % 1 - 0.5) < 1e-6),
                      detached=i == 0, vib=float(np.clip((e["dur"] - 0.6) / 2.0, 0, 1)),
                      grace=None, turn=False, slide=False, send=1.0, last=last)
            if last:
                ev["send"] = 2.2  # the echo carries the phrase into the next one
            if i == peak and e["dur"] >= 1 and pi % 2 == 0:
                ev["grace"] = e["m"] + (2 if scale is None or (e["m"] + 2) % 12 in scale else 1)
            if turns and i == longest and e["dur"] >= 2 and pi % 2 == 1:
                ev["turn"] = True
            if prev is not None and e["m"] - prev["m"] >= 5 and e["dur"] >= 1:
                ev["slide"] = True
            if "grace" in e["extra"]:
                ev["grace"] = midi(e["extra"]["grace"])
            events.append(ev)
    # breaths: the note before a rest or the end of a phrase is shortened and tapered
    for i, ev in enumerate(events):
        nxt = events[i + 1] if i + 1 < len(events) else None
        gap = (nxt["start"] - (ev["start"] + ev["dur"])) if nxt else 1
        ev["breath"] = ev["last"] or gap > 1e-6
    return events


# ---------- 2. voices ----------

VIOLINS = dict(
    harmonics=lambda k: 1.0 / k, max_hz=7000, ensemble=((-6, 5.6), (-2, 6.1), (2.5, 5.8), (7, 6.3)),
    attack=0.045, accent_attack=0.018, release=0.12, vib_depth=0.0065, vib_delay=0.14, vib_ramp=0.35,
    dark=1400, bright=4600, body=((400, 700, 0.3), (2200, 3200, 0.35)), breath=0.025, chiff=0.05,
    glide=0.035, slide=0.09, level=0.22,
)

WHISTLE = dict(
    harmonics=lambda k: {1: 1.0, 2: 0.22, 3: 0.06}.get(k, 0.0), max_hz=9000, ensemble=((0, 5.2),),
    attack=0.022, accent_attack=0.012, release=0.06, vib_depth=0.004, vib_delay=0.2, vib_ramp=0.3,
    dark=2500, bright=5000, body=(), breath=0.05, chiff=0.18, glide=0.018, slide=0.05, level=1.0,
)


def _hz(m):
    return 440.0 * 2 ** ((np.asarray(m) - 69) / 12)


def render(events, voice, spb, length_beats, seed="line"):
    """Plays the planned line as one continuous sound. Returns (dry, send_curve) as mono arrays; the send curve
    tells the mixer how much of each moment to put in the room."""
    fq.seed(seed)
    v = voice
    n = fq.n_of(length_beats * spb + 1.5)
    t_end = n / SR
    pt, pv = [0.0], [events[0]["m"]]          # pitch breakpoints (midi)
    at, av = [0.0], [0.0]                     # loudness breakpoints
    vt, vv = [0.0], [0.0]                     # vibrato depth breakpoints
    st, sv = [0.0], [1.0]                     # room send breakpoints
    chiffs = []                               # (time, level) of each articulation, for breath/bow noise
    for i, ev in enumerate(events):
        t0 = ev["start"] * spb
        dur = ev["dur"] * spb
        t1 = t0 + dur * (0.82 if ev["breath"] else 1.0)
        L = ev["vel"]
        prev = events[i - 1] if i else None
        joined = prev is not None and not prev["breath"] and abs(prev["start"] + prev["dur"] - ev["start"]) < 1e-6
        # pitch: glide in when joined (longer for an expressive slide), jump when starting from silence
        if joined and not ev["new_bow"]:
            g = v["slide"] if ev["slide"] else v["glide"]
            pt += [t0 - g * 0.5, t0 + g * 0.5]
            pv += [prev["m"], ev["m"]]
        elif joined and ev["slide"]:
            pt += [t0 - v["slide"] * 0.3, t0 + v["slide"] * 0.7]
            pv += [prev["m"], ev["m"]]
        else:
            pt += [t0 - 0.002, t0]
            pv += [pv[-1], ev["m"]]
        if ev["grace"] is not None:
            pt += [t0 + 0.001, t0 + 0.04, t0 + 0.055]
            pv += [ev["grace"], ev["grace"], ev["m"]]
        if ev["turn"]:
            step = 0.055
            for j, off in enumerate((2, 0, -1, 0)):
                pt += [t0 + 0.08 + j * step, t0 + 0.08 + (j + 1) * step - 0.012]
                pv += [ev["m"] + off, ev["m"] + off]
            pt += [t0 + 0.08 + 4 * step]
            pv += [ev["m"]]
        pt += [t1]
        pv += [ev["m"]]
        # loudness
        if not joined:
            a = v["accent_attack"] if ev["accent"] else v["attack"]
            at += [t0, t0 + a, t0 + a + 0.12]
            av += [0.0, L * (1.18 if ev["accent"] else 1.0), L]
            chiffs.append((t0, L))
        elif ev["new_bow"]:
            at += [t0 - 0.025, t0 + 0.012, t0 + 0.09]
            av += [av[-1] * 0.55, L * (1.12 if ev["accent"] else 1.04), L]
            chiffs.append((t0, L * 0.6))
        else:
            at += [t0 + 0.03]
            av += [L]
        if dur >= 1.0 * spb:  # held notes swell a little in the middle (messa di voce)
            at += [t0 + dur * 0.55]
            av += [L * 1.08]
        if ev["breath"]:
            at += [t1 - v["release"] * 0.5, t1 + v["release"]]
            av += [L * 0.85, 0.0]
        else:
            at += [t0 + dur - 0.02]
            av += [L * 0.97]
        # vibrato only on held notes, blooming after the start
        depth = v["vib_depth"] * ev["vib"]
        vt += [t0, t0 + v["vib_delay"], t0 + v["vib_delay"] + v["vib_ramp"], max(t1, t0 + 0.01)]
        vv += [0.0, 0.0, depth, depth * 1.15]
        st += [t0, t1, t1 + 0.4]
        sv += [ev["send"] * 0.9, ev["send"], ev["send"]]
    order = np.argsort(pt, kind="stable")
    t = np.arange(n) / SR
    pitch = np.interp(t, np.array(pt)[order], np.array(pv)[order])
    amp = np.interp(t, *_sorted(at, av))
    vib = np.interp(t, *_sorted(vt, vv))
    send = np.interp(t, *_sorted(st, sv))
    f = _hz(pitch)
    out = np.zeros(n)
    for cents, rate in v["ensemble"]:
        drift = np.interp(t, np.linspace(0, t_end, 40), fq.rng.normal(0, 2.0, 40))  # slow, tiny tuning drift
        fv = f * 2 ** ((cents + drift) / 1200) * (1 + vib * np.sin(2 * np.pi * rate * t + fq.rng.uniform(0, 6)))
        ph = 2 * np.pi * np.cumsum(fv) / SR + fq.rng.uniform(0, 6)
        k = 1
        while k < 40:
            a = v["harmonics"](k)
            if a:
                limit = np.clip((v["max_hz"] - k * fv) / 600, 0, 1)  # fade out harmonics near the top
                if not limit.any():
                    break
                out += a * limit * np.sin(k * ph)
            k += 1
    out /= len(v["ensemble"])
    # the tone brightens with loudness
    bright = np.clip(amp / (np.max(amp) + 1e-9), 0, 1) ** 0.8
    x = fq.filt(out, "lowpass", v["dark"]) * (1 - bright) + fq.filt(out, "lowpass", v["bright"]) * bright
    for lo, hi, g in v["body"]:
        x += g * fq.filt(out, "bandpass", [lo, hi])
    if v["breath"]:  # bow hiss / breath, following the loudness
        x += fq.filt(fq.noise(len(x) / SR)[: len(x)], "bandpass", [900, 6000]) * v["breath"]
    y = x * amp
    for tc, level in chiffs:  # the bow bite / breath chiff at each articulation
        c = fq.filt(fq.noise(0.05), "bandpass", [2000, 7000]) * fq.env_ad(0.05, 0.002, 0.012)
        i0 = int(tc * SR)
        seg = c[: max(0, min(len(c), n - i0))] * level * v["chiff"]
        y[i0: i0 + len(seg)] += seg
    return y * v["level"], send


def _sorted(ts, vs):
    ts, vs = np.array(ts), np.array(vs)
    o = np.argsort(ts, kind="stable")
    return ts[o], vs[o]
