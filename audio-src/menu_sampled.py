"""Menu music with recorded instruments (2026-12-14): three new themes, composed from scratch.

The brief (docs/AUDIO_STYLE.md): menus are a resting place, pleasant for an hour. Slow, few parts (a melody,
something gentle under it, a bass, maybe a soft pad), no percussion, the lead a little in front, parts entering and
leaving. Each piece here has its own key, metre, lead and texture:
- `menu_hearth` "Hearthside": a 3/4 waltz in G, alto recorder, then the oboe takes the middle section.
- `menu_lantern` "Lantern Road": a slow 4/4 in D, ocarina over a concert harp, a clarinet line joining later.
- `menu_willow` "Willow Green": a lilting 4/4 in F, flute, then the clarinet sings the middle section.
Render: python audio-src/music_study.py <out_dir> menu_hearth menu_lantern menu_willow
"""
import numpy as np

import music_study as ms
import battle_sampled as bs
from battle_sampled import _fresh, _TRIM, hit, hold, melody, tones, root
from sampler import Inst

# menu leads, each recording levelled 80 % of the way to its layer's median (the libraries' own note-to-note level
# jumps made the melody dip under the harp)
_AIR, _WW = bs._AIR, bs.VSCO + "/Woodwinds"
bs.CATALOG.update({
    "m_recorder": lambda: Inst(_AIR + "/Baroque Alto Recorder", "/Sustain/", release=0.15, attack_skip=0.04,
                               anticipate=0.015, even=0.8),
    "m_psaltery": lambda: Inst(bs.VCSL + "/Chordophones/Zithers/Psaltery, Bowed and Plucked", "LongBow",
                               release=0.3, attack_skip=0.08, octave_fix=-12, join=0.05, dyn_range=10, even=0.8),
    "m_ocarina": lambda: Inst(_AIR + "/Ocarina, Typical", "/Sustains/Sus/", release=0.25, attack_skip=0.04,
                              anticipate=0.015, join=0.05, even=0.8),
    "m_oboe": lambda: Inst(_WW + "/Oboe", "/Vib/", release=0.2, attack_skip=0.05, anticipate=0.02, even=0.8),
    "m_flute": lambda: Inst(_WW + "/Flute", "susvib", release=0.2, attack_skip=0.05, anticipate=0.02, even=0.8),
    "m_clarinet": lambda: Inst(_WW + "/Clarinet", "susLong", release=0.2, attack_skip=0.05, anticipate=0.02,
                               even=0.8),
    # softer copies for "Willow Green" (creator: "spikes of the leading instrument that really pierce my ears"):
    # the edge taken off the bright upper notes, and a narrower loudness range
    "m_flute_soft": lambda: Inst(_WW + "/Flute", "susvib", release=0.2, attack_skip=0.05, anticipate=0.02,
                                 even=0.9, tone=4000, dyn_range=10),
    "m_clarinet_soft": lambda: Inst(_WW + "/Clarinet", "susLong", release=0.2, attack_skip=0.05, anticipate=0.02,
                                    even=0.9, tone=2800, dyn_range=10),
    "m_oboe_soft": lambda: Inst(_WW + "/Oboe", "/Vib/", release=0.2, attack_skip=0.05, anticipate=0.02, even=0.9,
                                tone=2800, dyn_range=10),
    "m_recorder_soft": lambda: Inst(_AIR + "/Baroque Alto Recorder", "/Sustain/", release=0.15, attack_skip=0.04,
                                    anticipate=0.015, even=0.9, tone=4000, dyn_range=10),
    "m_folk_harp": lambda: Inst(bs.VCSL + "/Chordophones/Composite Chordophones/Folk Harp", "", kind="short",
                                max_len=2.0, even=0.6),
    "m_harp": lambda: Inst(bs.VSCO + "/Strings/Harp", "", kind="short", max_len=2.5, even=0.6),
})

def bars_n(chords, bpb):
    """Like battle_sampled.bars, for any metre: 'X Y' in one bar splits it in two."""
    out = []
    for i, cs in enumerate(chords):
        syms = cs.split()
        per = bpb / len(syms)
        out += [(i * bpb + h * per, per, s) for h, s in enumerate(syms)]
    return out


def sec(name):
    return 10 ** (_TRIM.get(name, 0.0) / 20)


def harp_beats(s, start, chords, bpb, key, lo, hi, order, vel, gain, pan=-0.3, send=0.35, skip_first=False):
    """One harp note per beat (a rule: the beat needs something to hang on), walking the chord in `order`."""
    for off, per, sym in bars_n(chords, bpb):
        t = tones(sym, lo, hi)
        for k in range(int(per)):
            if skip_first and k == 0:
                continue
            accent = 1.0 if (off + k) % bpb == 0 else 0.86
            hit(s, key, start + off + k, vel * accent, gain, pan, send, "harp", t[order[k % len(order)] % len(t)])


def bowed_bass(s, start, chords, bpb, lo, beats, vel, gain):
    """The bass: a soft cello note on each chord, dry, letting go before the next chord (never lingering)."""
    for off, per, sym in bars_n(chords, bpb):
        hold(s, "vc_sus", root(sym, lo), start + off, min(beats, per - 0.3), vel, gain, 0.05, 0.05, "bass")


def pad(s, start, chords, bpb, lo, hi, vel, gain, n=3, pan=0.25):
    """Soft held violins, felt more than heard."""
    for i, (off, per, sym) in enumerate(bars_n(chords, bpb)):
        for m in tones(sym, lo, hi)[:n]:
            hold(s, "vln_sus_soft", m, start + off, per, vel, gain, pan, 0.5, "strings", legato=i > 0)


# =====================================================================================================
# 1. "Hearthside", G major, 3/4, 76 bpm. A fireside waltz. Intro (2 bars, harp alone) - A (16 bars, alto recorder;
# the soft strings join for the second eight) - B (8 bars, the oboe sings, the recorder rests) - the last
# two bars resolve home.
# =====================================================================================================
HEARTH_A = ["G", "D", "Em", "C", "G", "Am", "D", "D", "G", "D", "Em", "C", "Am", "D", "G", "G"]
HEARTH_B = ["Em", "C", "G", "D", "Em", "C", "Am", "D"]
HEARTH_TUNE = [
    ("B4", 1), ("D5", 1), ("G5", 1),
    ("F#5", 2), ("E5", 1),
    ("D5", 1), ("E5", 1), ("G5", 1),
    ("E5", 3),
    ("D5", 2), ("B4", 1),
    ("C5", 1), ("E5", 1), ("A5", 1),
    ("G5", 1), ("F#5", 1), ("E5", 1),
    ("F#5", 2), (None, 1),
    ("B4", 1), ("D5", 1), ("G5", 1),
    ("A5", 2), ("F#5", 1),
    ("G5", 1), ("E5", 1), ("B5", 1),
    ("A5", 2), ("G5", 1),
    ("E5", 1), ("A5", 1), ("C6", 1),
    ("B5", 1), ("A5", 1), ("F#5", 1),
    ("G5", 5), (None, 1),
]
HEARTH_SONG = [  # the oboe's middle section: longer notes, more open
    ("B5", 2), ("G5", 1),
    ("E5", 2), ("G5", 1),
    ("D5", 3),
    ("F#5", 2), ("A5", 1),
    ("G5", 2), ("B5", 1),
    ("C6", 2), ("B5", 1),
    ("A5", 2), ("E5", 1),
    ("F#5", 3),
]
HEARTH_END = [("G5", 6)]
HEARTH_TRIM = dict(lead=0.0, harp=-1.8, bass=-2.4, strings=-11.5)  # measured


def hearth_mix(bpm=76, soft=False):
    _fresh(HEARTH_TRIM)
    bpb, a0 = 3, 6
    b0 = a0 + 16 * bpb
    e0 = b0 + 8 * bpb
    s = ms.Song(beats=e0 + 2 * bpb + 3, bpm=bpm)
    waltz = [0, 1, 2]  # low chord tone on the downbeat, then two above

    harp_beats(s, 0, ["G", "G"], bpb, "m_folk_harp", 47, 67, waltz, 0.6, 0.4)
    harp_beats(s, a0, HEARTH_A, bpb, "m_folk_harp", 47, 67, waltz, 0.6, 0.4)
    harp_beats(s, b0, HEARTH_B, bpb, "m_folk_harp", 47, 67, waltz, 0.6, 0.4)
    harp_beats(s, e0, ["G"], bpb, "m_folk_harp", 47, 67, waltz, 0.55, 0.4)
    hit(s, "m_folk_harp", e0 + bpb, 0.55, 0.4, -0.3, 0.45, "harp", 43)  # the last low G
    for k, m in enumerate((55, 59, 62, 67)):
        hit(s, "m_folk_harp", e0 + bpb + 0.25 * (k + 1), 0.5, 0.36, -0.3, 0.45, "harp", m)

    bowed_bass(s, a0, HEARTH_A, bpb, 36, 2, 0.5, 0.45)
    bowed_bass(s, b0, HEARTH_B, bpb, 36, 2, 0.5, 0.45)
    hold(s, "vc_sus", 43, e0, 5, 0.45, 0.45, 0.05, 0.05, "bass")

    melody(s, HEARTH_TUNE, a0, "m_recorder", 0.5, 0.1, 0.35, low=0.55, high=0.75, overlap=0.06, monophonic=True,
           bpb=bpb)
    pad(s, a0 + 8 * bpb, HEARTH_A[8:], bpb, 55, 67, 0.4, 0.14)
    melody(s, HEARTH_SONG, b0, "m_oboe_soft" if soft else "m_oboe", 0.5 * sec("lead_b") * (0.8 if soft else 1.0), -0.1, 0.4, low=0.55,
           high=0.68 if soft else 0.75, overlap=0.08,
           monophonic=True, bpb=bpb)
    pad(s, b0, HEARTH_B, bpb, 50, 62, 0.4, 0.14 * sec("strings_b"))
    melody(s, HEARTH_END, e0, "m_recorder", 0.5, 0.1, 0.4, low=0.5, high=0.6, bpb=bpb)
    return s.render(reverb=2.4, verb_mix=0.36, verb_hp=300)


# =====================================================================================================
# 2. "Lantern Road", D major, 4/4, 70 bpm. Walking at dusk. Intro (2 bars, harp) - A (8 bars, ocarina; a whisper of
# strings for the second half) - B (8 bars, the ocarina climbs, a clarinet line moves slowly under it) - home.
# =====================================================================================================
LANTERN_A = ["D", "Bm", "G", "A", "D", "Bm", "Em A", "D"]
LANTERN_B = ["G", "D", "Em", "Bm", "G", "A", "Bm", "A"]
LANTERN_TUNE = [
    ("F#5", 2), ("E5", 1), ("D5", 1),
    ("B4", 3), ("D5", 1),
    ("E5", 1.5), ("F#5", 0.5), ("G5", 2),
    ("A5", 3), (None, 1),
    ("A5", 2), ("F#5", 1), ("A5", 1),
    ("B5", 3), ("A5", 1),
    ("G5", 2), ("E5", 1), ("C#5", 1),
    ("D5", 3), (None, 1),
    ("B5", 2), ("A5", 1), ("G5", 1),
    ("F#5", 2), ("A5", 2),
    ("G5", 1), ("F#5", 1), ("E5", 2),
    ("D5", 3), (None, 1),
    ("B4", 1), ("D5", 1), ("G5", 2),
    ("A5", 2), ("G5", 1), ("E5", 1),
    ("F#5", 2), ("E5", 1), ("D5", 1),
    ("C#5", 2), ("E5", 2),
    ("D5", 6), (None, 2),
]
LANTERN_LINE = [("B4", 4), ("A4", 4), ("G4", 4), ("F#4", 4), ("G4", 4), ("A4", 4), ("F#4", 4), ("E4", 2),
                ("G4", 2), ("F#4", 6)]
LANTERN_TRIM = dict(lead=0.0, harp=1.5, bass=-1.7, strings=-10.2, counter=-4.5)  # measured


def lantern_mix(bpm=70):
    _fresh(LANTERN_TRIM)
    a0, b0, e0 = 8, 40, 72
    s = ms.Song(beats=e0 + 10, bpm=bpm)
    arp = [0, 2, 1, 3]
    harp_beats(s, 0, ["D", "Bm"], 4, "m_harp", 45, 67, arp, 0.55, 0.4)
    harp_beats(s, a0, LANTERN_A, 4, "m_harp", 45, 67, arp, 0.55, 0.4)
    harp_beats(s, b0, LANTERN_B, 4, "m_harp", 45, 67, arp, 0.55, 0.4)
    for k, m in enumerate((50, 54, 57, 62, 66)):  # the last chord, rolled
        hit(s, "m_harp", e0 + 0.2 * k, 0.5, 0.36, -0.3, 0.45, "harp", m)

    bowed_bass(s, a0, LANTERN_A, 4, 36, 3, 0.5, 0.45)
    bowed_bass(s, b0, LANTERN_B, 4, 36, 3, 0.5, 0.45)
    hold(s, "vc_sus", 38, e0, 6, 0.45, 0.45, 0.05, 0.05, "bass")

    melody(s, LANTERN_TUNE, a0, "m_ocarina", 0.5, 0.1, 0.35, low=0.55, high=0.75, overlap=0.06, monophonic=True)
    pad(s, a0 + 16, LANTERN_A[4:], 4, 62, 74, 0.35, 0.1, n=2, pan=0.35)  # high, a whisper
    melody(s, LANTERN_LINE, b0, "m_clarinet", 0.4, -0.25, 0.4, part="counter", low=0.45, high=0.6, overlap=0.1,
           monophonic=True)
    return s.render(reverb=2.6, verb_mix=0.38, verb_hp=300)


# =====================================================================================================
# 3. "Willow Green", F major, 4/4, 88 bpm. A lilting walk by the water. Intro (2 bars) - A (8 bars, flute) -
# B (8 bars, the clarinet sings, warmer and lower; the flute answers once, soft strings under) - the flute
# closes it.
# =====================================================================================================
WILLOW_A = ["F", "C", "Dm", "Bb", "F", "C", "Bb C", "F"]
WILLOW_B = ["Dm", "Am", "Bb", "F", "Gm", "Dm", "Bb", "C"]
WILLOW_TUNE = [
    ("C5", 1), ("F5", 1), ("A5", 1.5), ("G5", 0.5),
    ("G5", 2), ("E5", 1), ("C5", 1),
    ("D5", 1), ("F5", 1), ("A5", 1), ("D6", 1),
    ("C6", 1.5), ("Bb5", 0.5), ("F5", 2),
    ("A5", 1.5), ("G5", 0.5), ("F5", 1), ("A5", 1),
    ("G5", 1), ("C6", 1), ("Bb5", 1), ("G5", 1),
    ("F5", 1), ("D5", 1), ("E5", 1), ("G5", 1),
    ("F5", 3), (None, 1),
]
WILLOW_SONG = [
    ("A4", 2), ("D5", 1), ("F5", 1),
    ("E5", 3), ("C5", 1),
    ("D5", 1.5), ("C5", 0.5), ("Bb4", 2),
    ("A4", 3), (None, 1),
    ("Bb4", 1), ("D5", 1), ("G5", 2),
    ("F5", 1.5), ("E5", 0.5), ("D5", 2),
    ("F5", 2), ("D5", 1), ("Bb4", 1),
    ("C5", 2), ("E5", 1), ("G5", 1),
]
WILLOW_ANSWER = [("C6", 1), ("A5", 1), ("F5", 1)]  # the flute, in the clarinet's rest (bar 4 of B)
WILLOW_END = [("A5", 1), ("G5", 1), ("F5", 6)]
WILLOW_TRIM = dict(lead=0.0, harp=-0.1, bass=2.7, strings=-10.7, counter=6.1)  # measured


def willow_mix(lead="m_flute", bpm=88, soft=False, loop=False):
    """lead: the A section's and the ending's instrument. soft: the second round's mix (the bright spikes tamed,
    a gentler dynamic range)."""
    _fresh(WILLOW_TRIM)
    a0, b0, e0 = 8, 40, 72
    s = ms.Song(beats=e0 + (16 if loop else 10), bpm=bpm)  # loop: no ending, room for the tails (loops.py)
    clar = "m_clarinet_soft" if soft else "m_clarinet"
    hi_ = 0.68 if soft else 0.75
    gb = sec("lead_b") * (10 ** (-1.5 / 20) if soft else 1.0)
    lilt = [0, 2, 1, 2]
    harp_beats(s, 0, ["F", "C"], 4, "m_folk_harp", 48, 69, lilt, 0.6, 0.4)
    harp_beats(s, a0, WILLOW_A, 4, "m_folk_harp", 48, 69, lilt, 0.6, 0.4)
    harp_beats(s, b0, WILLOW_B, 4, "m_folk_harp", 48, 69, lilt, 0.6, 0.4)
    if not loop:
        harp_beats(s, e0, ["F"], 4, "m_folk_harp", 48, 69, lilt, 0.55, 0.4)

    def plucked_bass(start, chords):
        for off, per, sym in bars_n(chords, 4):
            r = root(sym, 36)
            hit(s, "vc_pizz", start + off, 0.7, 0.5, 0.05, 0.05, "bass", r)
            if per == 4:
                hit(s, "vc_pizz", start + off + 2, 0.55, 0.5, 0.05, 0.05, "bass", r + 7 if r + 7 <= 50 else r - 5)

    plucked_bass(a0, WILLOW_A)
    plucked_bass(b0, WILLOW_B)
    if not loop:
        hold(s, "vc_sus", 41, e0, 6, 0.45, 0.4, 0.05, 0.05, "bass")

    melody(s, WILLOW_TUNE, a0, lead, 0.5, 0.1, 0.35, low=0.55, high=hi_, overlap=0.06, monophonic=True)
    melody(s, WILLOW_SONG, b0, clar, 0.5 * gb, -0.1, 0.35, low=0.55, high=hi_, overlap=0.08, monophonic=True)
    melody(s, WILLOW_ANSWER, b0 + 13, lead, 0.38 * (0.8 if soft else 1.0), 0.3, 0.45, part="counter", low=0.45, high=0.55)
    pad(s, b0, WILLOW_B, 4, 57, 69, 0.38, 0.12)
    if not loop:
        melody(s, WILLOW_END, e0, lead, 0.5, 0.1, 0.4, low=0.5, high=0.6)
    return s.render(reverb=2.4, verb_mix=0.35, verb_hp=300)


SKETCHES = {
    "menu_hearth": lambda: ms._final(ms.stage_natural(hearth_mix()), fade=2.5),
    "menu_lantern": lambda: ms._final(ms.stage_natural(lantern_mix()), fade=2.5),
    "menu_willow": lambda: ms._final(ms.stage_natural(willow_mix()), fade=2.5),
    # second round: a smidge faster ("not too sleepy"), and Willow's spikes tamed
    "menu_hearth_82": lambda: ms._final(ms.stage_natural(hearth_mix(bpm=82, soft=True)), fade=2.5),
    "menu_lantern_76": lambda: ms._final(ms.stage_natural(lantern_mix(bpm=76)), fade=2.5),
    "menu_willow_soft": lambda: ms._final(ms.stage_natural(willow_mix("m_flute_soft", 94, soft=True)), fade=2.5),
    "menu_willow_recorder": lambda: ms._final(ms.stage_natural(willow_mix("m_recorder_soft", 94, soft=True)),
                                              fade=2.5),
}
