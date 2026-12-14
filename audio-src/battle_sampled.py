"""Regular battle studies played with recorded instruments (sampler.py). Three new compositions, each with its own
melody, instruments and arrangement, written to the creator's brief (docs/AUDIO_STYLE.md):

- a clear lead and a clear hierarchy; 5-6 parts; the accompaniment steady inside a section, different between
  sections, and the parts answering each other instead of all playing all the time;
- expressiveness from dynamics, articulation and phrasing only: exact tuning, a precise grid, no pitch bends, no
  automatic ornaments.

Every piece is: one bar of intro, an 8-bar A section, an 8-bar B section, a closing bar.
"""
import numpy as np

import fqsound as fq
import music_study as ms
import sampler as sm
from sampler import VCSL, VSCO, Inst

_STR, _WW, _BR, _PERC = VSCO + "/Strings", VSCO + "/Woodwinds", VSCO + "/Brass", VSCO + "/Percussion"
_MEM, _IDI = VCSL + "/Membranophones/Struck Membranophones", VCSL + "/Idiophones/Struck Idiophones"
_AIR = VCSL + "/Aerophones/Edge-blown Aerophones"

CATALOG = {
    # strings
    "vln_sus": lambda: Inst(_STR + "/Violin Section", "susVib", release=0.3, attack_skip=0.09, anticipate=0.03),
    "vln_spic": lambda: Inst(_STR + "/Violin Section", "Spic", kind="short", max_len=0.5),
    "vln_pizz": lambda: Inst(_STR + "/Violin Section", "Pizz", kind="short", max_len=0.9),
    "vla_spic": lambda: Inst(_STR + "/Viola Section", "spic", kind="short", max_len=0.5),
    "vc_spic": lambda: Inst(_STR + "/Cello Section", "spic", kind="short", max_len=0.5),
    "vc_pizz": lambda: Inst(_STR + "/Cello Section", "pizzT", kind="short", max_len=1.2),
    "vc_sus": lambda: Inst(_STR + "/Cello Section", "susvib", release=0.35, attack_skip=0.09, anticipate=0.03),
    "solo_vln": lambda: Inst(_STR + "/Solo Violin", "Arco Vib", release=0.25, attack_skip=0.07, anticipate=0.02),
    # gentler leads (2026-12-14, after "too rough, too rigid"): only the soft recordings, the edge taken off,
    # connected notes entering further past the attack with a longer, smoother join
    "solo_vln_soft": lambda: Inst(_STR + "/Solo Violin", "Arco Vib", exclude=("_f.wav",), release=0.35,
                                  attack_skip=0.12, anticipate=0.03, tone=5500, join=0.07, dyn_range=10),
    "vln_sus_soft": lambda: Inst(_STR + "/Violin Section", "susVib", exclude=("_v2",), release=0.4,
                                 attack_skip=0.12, anticipate=0.035, tone=6500, join=0.07, dyn_range=10),
    "psaltery": lambda: Inst(VCSL + "/Chordophones/Zithers/Psaltery, Bowed and Plucked", "LongBow", release=0.3,
                             attack_skip=0.08, octave_fix=-12, join=0.05, dyn_range=10),
    "psaltery_spic": lambda: Inst(VCSL + "/Chordophones/Zithers/Psaltery, Bowed and Plucked", "Spiccato",
                                  kind="short", max_len=0.6),
    "rec_alto_stac": lambda: Inst(_AIR + "/Baroque Alto Recorder", "/Staccato/", kind="short", max_len=0.4),
    "cb_pizz": lambda: Inst(_STR + "/Solo Contrabass", "Pizz", kind="short", max_len=1.2),
    "harp": lambda: Inst(_STR + "/Harp", "", kind="short", max_len=2.5),
    "folk_harp": lambda: Inst(VCSL + "/Chordophones/Composite Chordophones/Folk Harp", "", kind="short", max_len=2.0),
    # winds
    "flute_sus": lambda: Inst(_WW + "/Flute", "susvib", release=0.2, attack_skip=0.05, anticipate=0.02),
    "flute_stac": lambda: Inst(_WW + "/Flute", "stac", kind="short", max_len=0.4),
    "oboe_stac": lambda: Inst(_WW + "/Oboe", "Stacc", kind="short", max_len=0.4),
    "oboe_sus": lambda: Inst(_WW + "/Oboe", "/Vib/", release=0.2, attack_skip=0.05, anticipate=0.02),
    "clar_stac": lambda: Inst(_WW + "/Clarinet", "/stac/", kind="short", max_len=0.4),
    "clar_sus": lambda: Inst(_WW + "/Clarinet", "susLong", release=0.2, attack_skip=0.05, anticipate=0.02),
    "bsn_stac": lambda: Inst(_WW + "/Bassoon", "/stac/", kind="short", max_len=0.45, octave_fix=-12),
    "rec_alto": lambda: Inst(_AIR + "/Baroque Alto Recorder", "/Sustain/", release=0.15, attack_skip=0.04,
                             anticipate=0.015),
    "horn_sus": lambda: Inst(_BR + "/F Horn", "/sus/", release=0.35, attack_skip=0.08, anticipate=0.03,
                             octave_fix=-12),
    # percussion
    "timp": lambda: Inst(_PERC + "/Timpani", "Timpani5_Hit", pitched=False, kind="short", max_len=2.5),
    "bdrum": lambda: Inst(_MEM + "/Bass Drum 2", "bassdrum_hit", pitched=False, kind="short", max_len=1.5),
    "snare": lambda: Inst(_MEM + "/Snare Drum, Rope Tension", "hi_sn", pitched=False, kind="short", max_len=0.6),
    "cymbal": lambda: Inst(_IDI + "/Suspended Cymbal 1", "susCymb1_hit_", exclude=("bell", "stick"), pitched=False,
                           kind="short", max_len=3.0),
    "cym_swell": lambda: Inst(_IDI + "/Suspended Cymbal 1", "cresc_1.5s", pitched=False, kind="short"),
    "frame_lo": lambda: Inst(_MEM + "/Frame Drum", "HDrumL_Hit_", pitched=False, kind="short", max_len=1.0),
    "frame_mute": lambda: Inst(_MEM + "/Frame Drum", "HDrumS_HitMuted", pitched=False, kind="short", max_len=0.4),
    "tamb": lambda: Inst(_IDI + "/Tambourine 1", "Tamb1_Hit", pitched=False, kind="short", max_len=0.6),
    "glock": lambda: Inst(_PERC + "/Glock", "", kind="short", max_len=2.0),
}
_LOADED = {}
_TRIM = {}  # per-part level trim (dB) of the piece being rendered, set from music_measure.py readings


def _fresh(trim):
    """Starts a piece: sets its part trims and restarts every instrument's take rotation, so a render is repeatable."""
    _TRIM.clear()
    _TRIM.update(trim)
    for i in _LOADED.values():
        i._rr.clear()


def _g(gain, part):
    return gain * 10 ** (_TRIM.get(part, 0.0) / 20)


def inst(key):
    if key not in _LOADED:
        _LOADED[key] = CATALOG[key]()
    return _LOADED[key]


# ---------- harmony helpers ----------

_PC = {"C": 0, "D": 2, "E": 4, "F": 5, "G": 7, "A": 9, "B": 11}
_QUAL = {"": (0, 4, 7), "m": (0, 3, 7), "7": (0, 4, 7, 10), "m7": (0, 3, 7, 10)}


def _chord(sym):
    n = 2 if len(sym) > 1 and sym[1] in "#b" else 1
    root = (_PC[sym[0]] + {"#": 1, "b": -1}.get(sym[1:2], 0) if n == 2 else _PC[sym[0]]) % 12
    return root, _QUAL[sym[n:]]


def tones(sym, lo, hi):
    """The chord's notes between midi lo and hi, low to high."""
    root, iv = _chord(sym)
    pcs = {(root + i) % 12 for i in iv}
    return [m for m in range(lo, hi + 1) if m % 12 in pcs]


def root(sym, lo):
    """The chord's root at or above midi lo (within an octave)."""
    r, _ = _chord(sym)
    return lo + (r - lo) % 12


def fifth(sym, lo):
    r, iv = _chord(sym)
    return lo + (r + 7 - lo) % 12


def bars(chords):
    """'X Y' in one bar = two chords of two beats. Returns [(beat offset, beats, symbol)]."""
    out = []
    for i, cs in enumerate(chords):
        syms = cs.split()
        per = 4 / len(syms)
        out += [(i * 4 + h * per, per, s) for h, s in enumerate(syms)]
    return out


# ---------- placing notes ----------

def hit(song, key, beat, vel, gain, pan=0.0, send=0.2, part=None, m=None):
    """A short note or a drum hit, exactly on the beat."""
    song.put(inst(key).note(m, None, vel), beat, _g(gain, part), pan, send, jitter=0, part=part)


def hold(song, key, m, beat, beats, vel, gain, pan=0.0, send=0.3, part=None, legato=False, swell=0.0):
    """A sustained note, entering a little early if the instrument's attack swells."""
    i = inst(key)
    sig = i.note(m, beats * song.spb, vel, legato_in=legato, swell=swell)
    song.put(sig, beat - i.last_lead / song.spb, _g(gain, part), pan, send, jitter=0, part=part)


def melody(song, notes, start, sus, gain, pan=0.0, send=0.3, part="lead", stac=None, short=0.75, low=0.55,
           high=0.85, overlap=0.06, mono=()):
    """A phrased melodic line (sampler.phrase decides dynamics and which notes connect). Notes shorter than `short`
    beats are played by the staccato articulation when there is one, the rest by the sustained one, so the
    articulation follows the rhythm: short notes are crisp, long notes sing.
    mono: beats of notes that must end exactly where the next note starts (15 ms crossfade), for local corrections
    where a note's tail sounds under the next one (a wind instrument plays one note at a time)."""
    events = sm.phrase(notes, start, low=low, high=high)
    for n, (m, b, beats, vel, legato) in enumerate(events):
        if stac and beats < short:
            i, gain_n = inst(stac), gain * 0.9
            sig = i.note(m, None, vel)
        else:
            i, gain_n = inst(sus), gain
            sig = i.note(m, beats * song.spb + overlap, vel, legato_in=legato, swell=0.08 if beats >= 2 else 0.0)
        lead = i.last_lead
        if b in mono and n + 1 < len(events):
            end = fq.n_of((events[n + 1][1] - b) * song.spb + lead + 0.015)
            sig = sig[:, :end].copy()
            k = min(sig.shape[1], fq.n_of(0.015))
            sig[:, sig.shape[1] - k:] *= np.linspace(1, 0, k)
        song.put(sig, b - lead / song.spb, _g(gain_n, part), pan, send, jitter=0, part=part)


# =====================================================================================================
# 1. "Skirmish": orchestral strings and horns, G minor, 152 bpm. A: the violins sing the tune over driving
#    spiccato violas and cellos in a 3+3+2 pulse, horns hold soft chords. B: the horns take a broad answer tune,
#    doubled by the cellos below; the violins drop to a light spiccato figure; a harp sweep and a cymbal swell
#    carry A into B.
# =====================================================================================================

SKIRMISH_A = ["Gm", "Eb", "F", "D", "Gm", "Eb", "Cm D", "Gm"]
SKIRMISH_B = ["Eb", "F", "Gm", "Gm", "Eb", "F", "D", "D"]
SKIRMISH_TUNE_A = [
    ("G4", 1.5), ("A4", .5), ("Bb4", 1), ("D5", 1),
    ("Eb5", 1.5), ("D5", .5), ("C5", 1), ("Bb4", 1),
    ("A4", 1.5), ("Bb4", .5), ("C5", 1), ("F5", 1),
    ("D5", 3), (None, 1),
    ("G4", 1.5), ("A4", .5), ("Bb4", 1), ("D5", 1),
    ("G5", 2), ("F5", .5), ("Eb5", .5), ("D5", 1),
    ("C5", 1), ("Eb5", 1), ("D5", 1), ("C5", .5), ("A4", .5),
    ("G4", 3), (None, 1),
]
SKIRMISH_TUNE_B = [
    ("G4", 1.5), ("F4", .5), ("Eb4", 1), ("Bb3", 1),
    ("C4", 1.5), ("D4", .5), ("Eb4", 1), ("F4", 1),
    ("G4", 2), ("A4", 1), ("Bb4", 1),
    ("A4", 1.5), ("G4", .5), ("D4", 2),
    ("G4", 1.5), ("F4", .5), ("Eb4", 1), ("G4", 1),
    ("A4", 1.5), ("Bb4", .5), ("C5", 2),
    ("A4", 2), ("F#4", 1), ("D4", 1),
    ("D4", 2), (None, 2),
]
# the horns' soft chords in A (upper and lower note per chord), moving as little as possible
SKIRMISH_HORNS_A = [("D4", "Bb3"), ("Eb4", "G3"), ("C4", "A3"), ("D4", "F#3"), ("D4", "Bb3"), ("Eb4", "G3"),
                    ("Eb4", "G3", "D4", "F#3"), ("D4", "Bb3")]


def skirmish_mix():
    _fresh(dict(lead=-2.3, bass=0.6, drums=3.9, ostinato=5.8, horns=4.2, harp=3.6))
    s = ms.Song(beats=4 * 18, bpm=152)
    m = sm._name_midi
    a0, b0, end = 4, 36, 68
    # ---- the pulse: violas, cellos and basses in 3+3+2 (accents on eighths 1, 4 and 7) ----
    accent = [1.0, 0.55, 0.62, 0.95, 0.55, 0.62, 0.9, 0.6]

    def pulse(start, chords, section):
        for off, per, sym in bars(chords):
            r_vc = root(sym, 43)                      # cellos around G2-F#3
            r_cb = root(sym, 31)                      # basses an octave lower
            vla = tones(sym, 55, 67)                  # violas around G3-G4
            bar = int(off // 4)
            phrase_pos = (bar % 4) / 3                # the second half of each 4-bar phrase pushes a little
            for k in range(int(per * 2)):
                beat = start + off + k * 0.5
                slot = int(((off % 4) + k * 0.5) * 2) % 8
                v = accent[slot] * (0.72 + 0.12 * phrase_pos)
                # cellos: the root, jumping an octave on the last accent of the bar
                hit(s, "vc_spic", beat, v, 0.5, -0.15, 0.15, "bass", r_vc + (12 if slot == 6 else 0))
                if slot in (0, 3, 6):
                    hit(s, "cb_pizz", beat, v, 0.5, 0.0, 0.1, "bass", r_cb)
                # violas: root on the accents, the third and fifth between; in B they climb through the chord
                if section == "A":
                    note = vla[0] if slot in (0, 3, 6) else vla[min(1 + slot % 3 // 2, len(vla) - 1)]
                else:
                    note = vla[[0, 1, 2, 1, 0, 1, 2, 3][slot] % len(vla)]
                hit(s, "vla_spic", beat, v * 0.92, 0.34, -0.4, 0.25, "ostinato", note)

    # intro: the pulse alone, the snare growing into the first bar
    pulse(0, ["Gm"], "A")
    for j in range(8):
        hit(s, "snare", 2 + j * 0.25, 0.35 + 0.5 * j / 7, 0.3, 0.1, 0.2, "drums")
    pulse(a0, SKIRMISH_A, "A")
    pulse(b0, SKIRMISH_B, "B")
    # ---- A: the violins sing, the horns hold soft chords ----
    melody(s, SKIRMISH_TUNE_A, a0, "vln_sus", 0.62, 0.1, 0.3, low=0.6, high=0.88)
    for i, voices in enumerate(SKIRMISH_HORNS_A):
        bar = a0 + i * 4
        v = 0.38 if i < 4 else 0.48                    # the second phrase a touch fuller
        pairs = [voices[:2]] if len(voices) == 2 else [voices[:2], voices[2:]]
        for h, (up, lo) in enumerate(pairs):
            beats = 4 / len(pairs)
            for n_, pan in ((up, 0.3), (lo, 0.35)):
                hold(s, "horn_sus", m(n_), bar + h * beats, beats, v, 0.34, pan, 0.4, "horns", legato=i > 0)
    # harp sweep and cymbal swell into B
    run = [m(x) for x in ("G3", "A3", "Bb3", "C4", "D4", "Eb4", "F4", "G4", "A4", "Bb4", "C5", "D5", "Eb5", "F5",
                          "G5", "A5")]
    for j, n_ in enumerate(run):
        hit(s, "harp", b0 - 2 + j * 0.125, 0.45 + 0.4 * j / len(run), 0.2, -0.3, 0.5, "harp", n_)
    hit(s, "cym_swell", b0 - 1.5 / s.spb, 0.7, 0.16, 0.3, 0.4, "drums")  # the swell peaks on B's downbeat
    # ---- B: horns and cellos take the tune, the violins drop to a light spiccato figure ----
    melody(s, SKIRMISH_TUNE_B, b0, "horn_sus", 0.5, 0.25, 0.35, part="lead", low=0.6, high=0.9)
    melody(s, [(m(n) - 12 if n else None, d) for n, d in SKIRMISH_TUNE_B], b0, "vc_sus", 0.3, -0.2, 0.3,
           part="lead", low=0.55, high=0.8)
    for off, per, sym in bars(SKIRMISH_B):
        hi = tones(sym, 67, 81)
        for k in range(int(per * 2)):
            if k % 4 == 3:                              # breathing: every fourth eighth is left out
                continue
            hit(s, "vln_spic", b0 + off + k * 0.5, 0.5 + 0.1 * (k % 2 == 0), 0.2, -0.05, 0.3, "ostinato",
                hi[(k * 2) % len(hi)])
    # the violins come back with a falling pickup into the last bar
    melody(s, [(None, 2), ("D5", .5), ("C5", .5), ("Bb4", .5), ("A4", .5), ("G4", 4)], end - 4, "vln_sus", 0.62,
           0.1, 0.3, low=0.6, high=0.85)
    # ---- drums: bass drum on the accents, snare on 2 and 4, timpani and cymbals mark the phrases ----
    for bar in range(16):
        bb = a0 + bar * 4
        for beat, v in ((0, 0.75), (1.5, 0.5), (3, 0.55)):
            hit(s, "bdrum", bb + beat, v, 0.5, 0.0, 0.1, "drums")
        for beat in (1, 3):
            hit(s, "snare", bb + beat, 0.55, 0.26, 0.1, 0.2, "drums")
        if bar % 4 == 3:                                # a short roll into the next phrase
            n_fill = 4 if bar != 15 else 8
            for j in range(n_fill):
                hit(s, "snare", bb + 4 - n_fill * 0.25 + j * 0.25, 0.4 + 0.45 * j / max(n_fill - 1, 1), 0.24,
                    0.1, 0.2, "drums")
        if bar % 4 == 0:
            hit(s, "timp", bb, 0.85, 0.5, -0.1, 0.25, "drums")
    for b in (a0, b0):
        hit(s, "cymbal", b, 0.8, 0.22, 0.35, 0.35, "drums")
    # the end: everyone on G
    for key, n_, g in (("vc_spic", "G2", 0.55), ("cb_pizz", "G1", 0.6), ("vla_spic", "D4", 0.4)):
        hit(s, key, end, 0.95, g, 0.0, 0.2, "bass", m(n_))
    hold(s, "horn_sus", m("D4"), end, 3, 0.7, 0.36, 0.3, 0.4, "horns")
    hold(s, "horn_sus", m("Bb3"), end, 3, 0.7, 0.36, 0.35, 0.4, "horns")
    hit(s, "timp", end, 1.0, 0.55, -0.1, 0.25, "drums")
    hit(s, "cymbal", end, 0.95, 0.25, 0.35, 0.35, "drums")
    hit(s, "bdrum", end, 0.95, 0.55, 0.0, 0.1, "drums")
    return s.render(reverb=1.8, verb_mix=0.35, verb_hp=250)


# =====================================================================================================
# 2. "Fiddle and Harp": a small Celtic-fantasy band, A dorian, 140 bpm. A solo violin leads; an alto recorder
#    answers in the violin's rests. A folk harp keeps rolling eighths, cello and double bass pluck the bass, a
#    frame drum drives. B: the harp changes to a higher broken pattern, the bass walks, a tambourine joins on the
#    backbeat, and the recorder adds a quiet harmony under the violin's long notes.
# =====================================================================================================

FIDDLE_A = ["Am", "G", "D", "Em", "Am", "G", "F", "E"]
FIDDLE_B = ["C", "G", "Am", "Em", "F", "C", "Dm", "E"]
FIDDLE_TUNE_A = [
    ("A4", 1), ("C5", .5), ("E5", .5), ("A5", 1.5), ("G5", .5),
    ("G5", 1), ("E5", .5), ("D5", .5), ("B4", 1), ("D5", 1),
    ("F#5", 1.5), ("E5", .5), ("D5", 1), ("A4", 1),
    ("E5", 2), (None, 2),
    ("A4", 1), ("C5", .5), ("E5", .5), ("A5", 1), ("B5", 1),
    ("C6", 1.5), ("B5", .5), ("A5", 1), ("G5", 1),
    ("A5", 1), ("F5", .5), ("E5", .5), ("D5", 1), ("C5", 1),
    ("B4", 2), (None, 2),
]
FIDDLE_TUNE_B = [
    ("E5", 1.5), ("G5", .5), ("C6", 2),
    ("B5", 1), ("A5", .5), ("G5", .5), ("D5", 2),
    ("C5", 1), ("E5", 1), ("A5", 1), ("G5", 1),
    ("G5", 1.5), ("F#5", .5), ("E5", 2),
    ("F5", 1.5), ("A5", .5), ("C6", 2),
    ("E6", 1), ("D6", .5), ("C6", .5), ("G5", 2),
    ("F5", 1), ("A5", 1), ("D6", 1), ("C6", 1),
    ("B5", 2), ("G#5", 1), ("E5", 1),
]
# the recorder: answers in the violin's rests (A), a quiet line under its long notes (B)
FIDDLE_REC_A = [(None, 14), ("B5", .5), ("A5", .5), ("G5", .5), ("F#5", .5),
                (None, 14), ("E5", .5), ("G#5", .5), ("B5", 1)]
FIDDLE_REC_B = [(None, 2), ("G5", 1), ("E5", 1), (None, 2), ("B4", 1), ("D5", 1), (None, 6), ("B4", 1), ("C5", 1),
                (None, 2), ("A4", 1), ("F5", 1), (None, 2), ("C5", 1), ("E5", 1)]


FIDDLE_LEADS = {
    # name: the lead [(sustained, staccato or None, gain, pan)] played together, and who answers in its rests
    "rough": dict(lead=[("solo_vln", None, 0.6, 0.1)], answer=("rec_alto", None)),        # the first version
    "soft": dict(lead=[("solo_vln_soft", None, 0.6, 0.1)], answer=("rec_alto", None)),    # soft solo violin
    "section": dict(lead=[("vln_sus_soft", None, 0.6, 0.05)], answer=("rec_alto", None)),
    "blend": dict(lead=[("solo_vln_soft", None, 0.45, 0.1), ("vln_sus_soft", None, 0.35, -0.05)],
                  answer=("rec_alto", None)),
    # other Celtic / fantasy leads (2026-12-14, "not sure if violin fits the celtic vibe")
    "recorder": dict(lead=[("rec_alto", "rec_alto_stac", 0.6, 0.1)], answer=("oboe_sus", "oboe_stac")),
    "oboe": dict(lead=[("oboe_sus", "oboe_stac", 0.6, 0.1)], answer=("rec_alto", None)),
    "psaltery": dict(lead=[("psaltery", "psaltery_spic", 0.6, 0.1)], answer=("rec_alto", None)),
}


def fiddle_mix(lead="rough", mix=None, mono=()):
    """mix: extra level changes (dB) per part on top of the piece's trims, for mix-only refinements. "recorder_b" is
    the recorder's quiet line under the lead in B (its answers in A are "recorder")."""
    _fresh(dict(lead=0.6, harp=-2.4, bass=-0.4, drums=1.5, recorder=4.7))
    if lead != "rough":
        _TRIM.update(FIDDLE_LEAD_TRIM.get(lead, {}))
    for k, v in (mix or {}).items():
        _TRIM[k] = _TRIM.get(k, 0.0) + v
    s = ms.Song(beats=4 * 18, bpm=140)
    m = sm._name_midi
    a0, b0, end = 4, 36, 68

    def harp(start, chords, section):
        for off, per, sym in bars(chords):
            if section == "A":                      # rolling up and back through two octaves
                t = tones(sym, 45, 76)
                shape = [0, 2, 3, 4, 5, 4, 3, 2]
            else:                                   # higher, a broken pattern around a held top
                t = tones(sym, 57, 84)
                shape = [0, 3, 1, 4, 2, 4, 1, 3]
            for k in range(int(per * 2)):
                slot = int(((off % 4) + k * 0.5) * 2) % 8
                v = 0.62 if slot in (0, 4) else 0.5
                hit(s, "folk_harp", start + off + k * 0.5, v, 0.4, -0.35, 0.35, "harp", t[shape[slot] % len(t)])

    def bass(start, chords, section):
        for i, (off, per, sym) in enumerate(bars(chords)):
            r = root(sym, 40)
            f = fifth(sym, 40) if fifth(sym, 40) > r else fifth(sym, 40) + 12
            if section == "A":                      # root, a lift to the fifth, back to the root
                pat = [(0, r, 0.9), (1.5, r, 0.6), (2, f, 0.8), (3, r + 12, 0.65)]
            else:                                   # walking quarters towards the next chord
                nxt = bars(chords)[(i + 1) % len(chords)][2]
                nr = root(nxt, 40)
                third = tones(sym, r + 1, r + 5)[0]
                pat = [(0, r, 0.9), (1, third, 0.65), (2, f, 0.8), (3, nr + (1 if nr < f else -1), 0.65)]
            for beat, n_, v in pat:
                hit(s, "vc_pizz", start + off + beat, v, 0.5, 0.1, 0.15, "bass", n_)
                if beat in (0, 2):
                    hit(s, "cb_pizz", start + off + beat, v, 0.45, 0.0, 0.1, "bass", n_ - 12)

    harp(0, ["Am"], "A")
    harp(a0, FIDDLE_A, "A")
    harp(b0, FIDDLE_B, "B")
    bass(a0, FIDDLE_A, "A")
    bass(b0, FIDDLE_B, "B")
    if lead == "rough":
        melody(s, FIDDLE_TUNE_A, a0, "solo_vln", 0.6, 0.1, 0.3, low=0.6, high=0.9)
        melody(s, FIDDLE_TUNE_B, b0, "solo_vln", 0.6, 0.1, 0.3, low=0.65, high=0.95)
    else:  # small phrase dynamics (about 2 dB), longer overlaps so the line flows
        for key, stac, gain, pan in FIDDLE_LEADS[lead]["lead"]:
            melody(s, FIDDLE_TUNE_A, a0, key, gain, pan, 0.35, stac=stac, low=0.7, high=0.82, overlap=0.1)
            melody(s, FIDDLE_TUNE_B, b0, key, gain, pan, 0.35, stac=stac, low=0.72, high=0.85, overlap=0.1,
                   mono=mono)
    ans, ans_stac = FIDDLE_LEADS[lead]["answer"]
    melody(s, FIDDLE_REC_A, a0, ans, 0.42, 0.35, 0.35, part="recorder", stac=ans_stac, low=0.6, high=0.75)
    melody(s, FIDDLE_REC_B, b0, ans, 0.3 * 10 ** (_TRIM.get("recorder_b", 0.0) / 20), 0.35, 0.35, part="recorder",
           stac=ans_stac, low=0.5, high=0.6)
    # drums: frame drum low on 1 and 3 and the "and" of 2, muted taps between; tambourine on 2 and 4 in B
    for bar in range(-1, 16):
        bb = a0 + bar * 4
        for k in range(8):
            beat = bb + k * 0.5
            if k in (0, 4):
                hit(s, "frame_lo", beat, 0.85 if k == 0 else 0.7, 0.6, -0.05, 0.2, "drums")
            elif k == 3:
                hit(s, "frame_lo", beat, 0.55, 0.5, -0.05, 0.2, "drums")
            else:
                hit(s, "frame_mute", beat, 0.45 + 0.15 * (k % 2 == 0), 0.35, 0.1, 0.2, "drums")
        if bar >= 8:
            for beat in (1, 3):
                hit(s, "tamb", bb + beat, 0.6, 0.18, 0.4, 0.3, "drums")
    # the end: A, everyone together
    for key, _, gain, pan in FIDDLE_LEADS[lead]["lead"]:
        hold(s, key, m("A4"), end, 3, 0.8, gain * 0.9, pan, 0.35, "lead")
    hold(s, ans, m("E5"), end, 3, 0.6, 0.3, 0.35, 0.35, "recorder")
    for j, n_ in enumerate(tones("Am", 45, 81)):
        hit(s, "folk_harp", end + j * 0.08, 0.7, 0.4, -0.35, 0.35, "harp", n_)
    hit(s, "vc_pizz", end, 0.95, 0.55, 0.1, 0.15, "bass", m("A2"))
    hit(s, "cb_pizz", end, 0.95, 0.5, 0.0, 0.1, "bass", m("A1"))
    hit(s, "frame_lo", end, 0.95, 0.65, -0.05, 0.2, "drums")
    return s.render(reverb=1.6, verb_mix=0.35, verb_hp=250)


# =====================================================================================================
# 3. "Slime Scramble": playful woodwinds, D minor, 148 bpm. A: a clarinet tune, crisp on short notes and singing
#    on long ones, with the oboe answering at the phrase ends; bassoon and cello pluck an oom-pah bass, the violins
#    pluck the off-beat chords. B: the flute takes over higher, the clarinet drops to a soft low arpeggio, the
#    violins pluck off-beat eighths; a glockenspiel touches the phrase ends.
# =====================================================================================================

SLIME_A = ["Dm", "Bb", "Gm", "A7", "Dm", "Bb", "Gm A7", "Dm"]
SLIME_B = ["Bb", "F", "Gm", "Dm", "Bb", "C", "A7", "A7"]
SLIME_TUNE_A = [
    ("D5", .5), ("A4", .5), (None, .5), ("A4", .5), ("D5", .5), ("E5", .5), ("F5", 1),
    ("D5", .5), ("Bb4", .5), (None, .5), ("Bb4", .5), ("D5", .5), ("F5", .5), ("Bb5", 1),
    ("G5", .5), ("F5", .5), ("E5", .5), ("D5", .5), ("Bb4", 1), ("G4", 1),
    ("A4", .5), ("C#5", .5), ("E5", .5), ("A5", .5), ("G5", 1), (None, 1),
    ("D5", .5), ("A4", .5), (None, .5), ("A4", .5), ("D5", .5), ("E5", .5), ("F5", 1),
    ("D5", .5), ("Bb4", .5), (None, .5), ("Bb4", .5), ("F5", .5), ("G5", .5), ("A5", 1),
    ("Bb5", .5), ("A5", .5), ("G5", .5), ("D5", .5), ("E5", .5), ("C#5", .5), ("A4", 1),
    ("D5", 1), (None, .5), ("A4", .5), ("D4", 1), (None, 1),
]
SLIME_OBOE_A = [(None, 14), ("C#5", .5), ("D5", .5), ("E5", 1), (None, 14), ("F5", .5), ("E5", .5), ("D5", 1)]
SLIME_TUNE_B = [
    ("F5", 1), ("D5", .5), ("F5", .5), ("Bb5", 2),
    ("A5", 1), ("F5", .5), ("A5", .5), ("C6", 2),
    ("Bb5", .5), ("A5", .5), ("G5", .5), ("F5", .5), ("G5", 1), ("D5", 1),
    ("F5", 1.5), ("E5", .5), ("D5", 2),
    ("F5", 1), ("D5", .5), ("F5", .5), ("Bb5", 1), ("D6", 1),
    ("C6", 1), ("G5", .5), ("E5", .5), ("G5", 1), ("C6", 1),
    ("C#6", 1.5), ("B5", .5), ("A5", 1), ("E5", 1),
    ("A5", 2), (None, 2),
]


def slime_mix():
    _fresh(dict(lead=-2.9, bass=2.7, drums=4.9, oboe=1.9, ostinato=5.2, clarinet=10.6, glock=7.7))
    s = ms.Song(beats=4 * 18, bpm=148)
    m = sm._name_midi
    a0, b0, end = 4, 36, 68

    def oompah(start, chords, section):
        cs = bars(chords)
        for i, (off, per, sym) in enumerate(cs):
            r = root(sym, 38)
            f = fifth(sym, 38) if fifth(sym, 38) > r else fifth(sym, 38) + 12
            mid = tones(sym, 60, 72)[:3]
            for beat in np.arange(0, per, 1.0):
                b = start + off + beat
                pos = (off + beat) % 4
                if pos in (0, 2):                    # "oom": bassoon and cello together, root then fifth
                    n_ = r if pos == 0 or per == 2 else f
                    hit(s, "bsn_stac", b, 0.75, 0.42, 0.15, 0.15, "bass", n_)
                    hit(s, "vc_pizz", b, 0.75, 0.4, 0.05, 0.15, "bass", n_)
                if section == "A" and pos in (1, 3):  # "pah": a plucked chord off the beat
                    for j, n_ in enumerate(mid):
                        hit(s, "vln_pizz", b, 0.55, 0.16, -0.35 + 0.15 * j, 0.25, "ostinato", n_)
            if section == "B":                       # B: plucked chords on the off-beat eighths instead
                for k in range(int(per)):
                    for j, n_ in enumerate(mid[:2]):
                        hit(s, "vln_pizz", start + off + k + 0.5, 0.45, 0.14, -0.3 + 0.2 * j, 0.25, "ostinato", n_)
            # a little chromatic step into the next chord at the end of each bar
            if (off + per) % 4 == 0:
                nr = root(cs[(i + 1) % len(cs)][2], 38)
                hit(s, "bsn_stac", start + off + per - 0.5, 0.55, 0.36, 0.15, 0.15, "bass", nr + (1 if nr < f else -1))

    oompah(0, ["Dm"], "A")
    oompah(a0, SLIME_A, "A")
    oompah(b0, SLIME_B, "B")
    melody(s, SLIME_TUNE_A, a0, "clar_sus", 0.62, 0.05, 0.3, stac="clar_stac", low=0.6, high=0.9)
    melody(s, SLIME_OBOE_A, a0, "oboe_sus", 0.42, 0.35, 0.35, part="oboe", stac="oboe_stac", low=0.6, high=0.75)
    melody(s, SLIME_TUNE_B, b0, "flute_sus", 0.62, -0.05, 0.3, stac="flute_stac", low=0.6, high=0.9)
    # B: the clarinet's soft low arpeggio under the flute
    for off, per, sym in bars(SLIME_B):
        t = tones(sym, 50, 65)
        for k in range(int(per * 2)):
            hit(s, "clar_stac", b0 + off + k * 0.5, 0.4 + 0.08 * (k % 2 == 0), 0.22, 0.3, 0.3, "clarinet",
                t[[0, 1, 2, 1][k % 4] % len(t)])
    # glockenspiel touches: answering the ends of the phrases
    for b, notes in ((a0 + 30, ("A5", "D6")), (b0 + 14, ("F6", "D6")), (b0 + 30, ("C#6", "E6"))):
        for j, n_ in enumerate(notes):
            hit(s, "glock", b + j * 0.5, 0.6, 0.18, 0.4, 0.4, "glock", m(n_))
    # drums: soft bass drum on 1 and 3, snare on 2 and 4, a short roll before each new phrase
    for bar in range(-1, 16):
        bb = a0 + bar * 4
        for beat in (0, 2):
            hit(s, "bdrum", bb + beat, 0.6, 0.45, 0.0, 0.1, "drums")
        for beat in (1, 3):
            hit(s, "snare", bb + beat, 0.45, 0.22, 0.1, 0.2, "drums")
        if bar % 4 == 3:
            for j in range(4):
                hit(s, "snare", bb + 3 + j * 0.25, 0.35 + 0.15 * j, 0.2, 0.1, 0.2, "drums")
    # the end
    hit(s, "clar_stac", end, 0.85, 0.55, 0.05, 0.3, "lead", m("D5"))
    hit(s, "flute_stac", end, 0.85, 0.45, -0.05, 0.3, "lead", m("A5"))
    hit(s, "bsn_stac", end, 0.9, 0.5, 0.15, 0.15, "bass", m("D2"))
    hit(s, "vc_pizz", end, 0.9, 0.45, 0.05, 0.15, "bass", m("D2"))
    hit(s, "glock", end, 0.7, 0.2, 0.4, 0.4, "glock", m("D6"))
    hit(s, "bdrum", end, 0.8, 0.5, 0.0, 0.1, "drums")
    return s.render(reverb=1.4, verb_mix=0.3, verb_hp=250)


FIDDLE_LEAD_TRIM = {  # set by measuring: lead about -5 dB, the answering instrument about -13, bass about -6.6
    "soft": dict(lead=-7.9, recorder=4.8, bass=-1.5), "recorder": dict(lead=-2.2, recorder=2.9, bass=-1.5),
    "oboe": dict(lead=-2.5, recorder=4.7, bass=-1.5), "psaltery": dict(lead=-2.5, recorder=4.8, bass=-1.4),
    "section": dict(lead=-7.9, bass=-1.9), "blend": dict(lead=-7.0, bass=-1.9),
}

# mix refinement of the approved oboe version (2026-12-14): "the lead oboe occasionally gets buried". Measured per bar in
# 400 Hz-4 kHz: the folk harp is the main competitor, and the recorder's line under the oboe's long notes in B.
FIDDLE_OBOE_MIX2 = dict(lead=2.5, harp=-1.5, recorder_b=-2.0)

# surgical correction of the approved mix (2026-12-14), "an unusual pitch irregularity around 0:24.4-0:24.8": the held
# E6 (beat 56) rang 0.3 s into the staccato D6 and C6 that follow, and each staccato tail into the next note. Only these
# three notes now end where the next begins.
FIDDLE_OBOE_MONO = (56, 57, 57.5)

def fiddle_oboe_final():
    """The approved mix2, corrected only where the correction changes it. Both are rendered; the corrected one gets
    exactly the approved one's level scaling, and every sample outside the changed stretch is the approved sample, so
    the rest of the track stays bit-identical. The changed stretch is where the two differ by more than 2 bits of
    16-bit audio (inaudible), widened by 10 ms; at its edges the difference is below that, so the join cannot click."""
    ref_raw = fiddle_mix("oboe", FIDDLE_OBOE_MIX2)
    new_raw = fiddle_mix("oboe", FIDDLE_OBOE_MIX2, FIDDLE_OBOE_MONO)
    p1 = np.max(np.abs(ref_raw)) + 1e-9                      # stage_natural's peak, then _final's fade and peak
    fade = fq.n_of(1.5)

    def stage(x):
        y = x / p1
        y[:, -fade:] *= np.linspace(1, 0, fade)
        return y
    ref, new = stage(ref_raw), stage(new_raw)
    p2 = np.max(np.abs(ref)) + 1e-9
    ref, new = ref / p2 * 10 ** (-1.5 / 20), new / p2 * 10 ** (-1.5 / 20)
    changed = np.nonzero(np.max(np.abs(ref - new), axis=0) > 2 / 32768)[0]
    out = ref.copy()
    if len(changed):
        a, b = max(0, changed[0] - fq.n_of(0.01)), changed[-1] + fq.n_of(0.01)
        out[:, a:b] = new[:, a:b]
    return out


SKETCHES = {
    "battle_skirmish": lambda: ms._final(ms.stage_natural(skirmish_mix()), fade=1.5),
    "battle_fiddle": lambda: ms._final(ms.stage_natural(fiddle_mix()), fade=1.5),
    "battle_fiddle_soft": lambda: ms._final(ms.stage_natural(fiddle_mix("soft")), fade=1.5),
    "battle_fiddle_section": lambda: ms._final(ms.stage_natural(fiddle_mix("section")), fade=1.5),
    "battle_fiddle_blend": lambda: ms._final(ms.stage_natural(fiddle_mix("blend")), fade=1.5),
    "battle_fiddle_recorder": lambda: ms._final(ms.stage_natural(fiddle_mix("recorder")), fade=1.5),
    "battle_fiddle_oboe": lambda: ms._final(ms.stage_natural(fiddle_mix("oboe")), fade=1.5),  # approved: keep as is
    "battle_fiddle_oboe_mix2": lambda: ms._final(ms.stage_natural(fiddle_mix("oboe", FIDDLE_OBOE_MIX2)), fade=1.5),
    # the approved track: mix2 with the local correction at 0:24.4
    "battle_fiddle_oboe_final": lambda: fiddle_oboe_final(),
    "battle_fiddle_psaltery": lambda: ms._final(ms.stage_natural(fiddle_mix("psaltery")), fade=1.5),
    "battle_slime": lambda: ms._final(ms.stage_natural(slime_mix()), fade=1.5),
}
