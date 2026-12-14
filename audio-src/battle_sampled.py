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
    # menu leads (2026-12-14)
    "ocarina": lambda: Inst(_AIR + "/Ocarina, Typical", "/Sustains/Sus/", release=0.25, attack_skip=0.04,
                            anticipate=0.015, join=0.05),
    "rec_sop": lambda: Inst(_AIR + "/Baroque Soprano Recorder", "_Sus_", release=0.15, attack_skip=0.04,
                            anticipate=0.015),
    "horn_stab": lambda: Inst(_BR + "/F Horn", "stac", kind="short", max_len=0.5),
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
    "timp_roll": lambda: Inst(_PERC + "/Timpani", "Timpani5_Roll", pitched=False, release=0.3),
    "vc_sus_low": lambda: Inst(_STR + "/Cello Section", "susvib", release=0.5, attack_skip=0.12, dyn_range=10),
    "tom": lambda: Inst(_MEM + "/Tom 1", "/Mallet/TomH_HitM", pitched=False, kind="short", max_len=0.8),
}
_LOADED = {}
_TRIM = {}  # per-part level trim (dB) of the piece being rendered, set from music_measure.py readings


def _fresh(trim, eq=None, keys=None):
    """Starts a piece: sets its part trims, tone shaping and instrument trims, and restarts every instrument's take
    rotation, so a render is repeatable."""
    _TRIM.clear()
    _TRIM.update(trim)
    _EQ.clear()
    _EQ.update(eq or {})
    _KEY.clear()
    _KEY.update(keys or {})
    for i in _LOADED.values():
        i._rr.clear()


_EQ = {}   # per-part tone shaping of the piece being rendered: part -> dict(presence=dB at 2.5-6 kHz, mid=dB at 400-700 Hz)
_KEY = {}  # per-instrument level trims (dB) of the piece being rendered, for instruments that share a part


def _g(gain, part, key=None):
    return gain * 10 ** ((_TRIM.get(part, 0.0) + _KEY.get(key, 0.0)) / 20)


def _shape(sig, part):
    """Gentle tone shaping per part (adds or removes a band-passed copy, so the rest of the sound is untouched)."""
    eq = _EQ.get(part)
    if not eq:
        return sig
    out = sig.copy()
    for (lo, hi), db in (((2500, 6000), eq.get("presence", 0.0)), ((400, 700), eq.get("mid", 0.0))):
        if db:
            out += (10 ** (db / 20) - 1) * np.stack([fq.filt(ch, "bandpass", [lo, hi]) for ch in sig])
    return out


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
    song.put(_shape(inst(key).note(m, None, vel), part), beat, _g(gain, part, key), pan, send, jitter=0, part=part)


def hold(song, key, m, beat, beats, vel, gain, pan=0.0, send=0.3, part=None, legato=False, swell=0.0):
    """A sustained note, entering a little early if the instrument's attack swells."""
    i = inst(key)
    sig = i.note(m, beats * song.spb, vel, legato_in=legato, swell=swell)
    song.put(_shape(sig, part), beat - i.last_lead / song.spb, _g(gain, part, key), pan, send, jitter=0, part=part)


def melody(song, notes, start, sus, gain, pan=0.0, send=0.3, part="lead", stac=None, short=0.75, low=0.55,
           high=0.85, overlap=0.06, mono=(), monophonic=False, bpb=4):
    """A phrased melodic line (sampler.phrase decides dynamics and which notes connect). Notes shorter than `short`
    beats are played by the staccato articulation when there is one, the rest by the sustained one, so the
    articulation follows the rhythm: short notes are crisp, long notes sing.
    mono: beats of notes that must end exactly where the next note starts (15 ms crossfade), for local corrections
    where a note's tail sounds under the next one (a wind instrument plays one note at a time).
    monophonic: apply that rule to the whole line: every note ends where the next one starts unless the next one is a
    connected sustained note (which enters over the previous one's short overlap). Use it for every new lead."""
    events = sm.phrase(notes, start, beats_per_bar=bpb, low=low, high=high)
    for n, (m, b, beats, vel, legato) in enumerate(events):
        if stac and beats < short:
            i, gain_n = inst(stac), gain * 0.9
            sig = i.note(m, None, vel)
        else:
            i, gain_n = inst(sus), gain
            sig = i.note(m, beats * song.spb + overlap, vel, legato_in=legato, swell=0.08 if beats >= 2 else 0.0)
        lead = i.last_lead
        nxt = events[n + 1] if n + 1 < len(events) else None
        nxt_detached = nxt is not None and ((stac and nxt[2] < short) or not nxt[4])
        if nxt is not None and (b in mono or (monophonic and nxt_detached)):
            end = fq.n_of((events[n + 1][1] - b) * song.spb + lead + 0.015)
            sig = sig[:, :end].copy()
            k = min(sig.shape[1], fq.n_of(0.015))
            sig[:, sig.shape[1] - k:] *= np.linspace(1, 0, k)
        song.put(_shape(sig, part), b - lead / song.spb, _g(gain_n, part, stac if gain_n != gain else sus), pan, send,
                 jitter=0, part=part)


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


def fiddle_mix(lead="rough", mix=None, mono=(), loop=False):
    """mix: extra level changes (dB) per part on top of the piece's trims, for mix-only refinements. "recorder_b" is
    the recorder's quiet line under the lead in B (its answers in A are "recorder")."""
    _fresh(dict(lead=0.6, harp=-2.4, bass=-0.4, drums=1.5, recorder=4.7))
    if lead != "rough":
        _TRIM.update(FIDDLE_LEAD_TRIM.get(lead, {}))
    for k, v in (mix or {}).items():
        _TRIM[k] = _TRIM.get(k, 0.0) + v
    s = ms.Song(beats=68 + 12 if loop else 4 * 18, bpm=140)  # loop: no ending, room for the tails (see loops.py)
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
    if loop:
        return s.render(reverb=1.6, verb_mix=0.35, verb_hp=250)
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

# =====================================================================================================
# BOSS: "Last Stand", D minor, 172 bpm (2026-12-14, "faster, more stakes and epicness, you're fighting for your
# life"). A new theme on the approved Celtic palette (oboe, recorder, folk harp, plucked bass, frame drum) with epic
# reinforcements (violin section, horns, spiccato violas and cellos, timpani, bass drum, cymbals).
# Intro: the strings' pedal ostinato alone, then a horn call that announces the hook.
# A: the hook, oboe doubled by the violin section, over the falling progression Dm C Bb A; horns hold power chords;
#    the folk harp rolls; the recorder answers high on the lead's long notes.
# B: the horns take a broad heroic theme with the violins an octave above; the ostinato switches to a 3+3+2 lift;
#    harp runs mark the phrase ends; the dominant (A) builds back to the top.
# =====================================================================================================

BOSS_INTRO = ["Dm", "Dm"]
BOSS_A = ["Dm", "C", "Bb", "A", "Dm", "C", "Bb C", "Dm"]
BOSS_B = ["Bb", "C", "Dm", "Dm", "Gm", "Bb", "A", "A"]
BOSS_HOOK = [  # A: syncopated, driving; long notes give weight, the second phrase climbs higher
    ("D5", 1.5), ("A4", .5), ("D5", .5), ("E5", .5), ("F5", 1),
    ("E5", 1.5), ("C5", .5), ("G5", 2),
    ("F5", 1.5), ("D5", .5), ("Bb5", 1), ("A5", .5), ("G5", .5),
    ("A5", 2), ("E5", 1), ("C#5", 1),
    ("D5", 1.5), ("A4", .5), ("D5", .5), ("E5", .5), ("F5", 1),
    ("G5", 1.5), ("A5", .5), ("C6", 2),
    ("Bb5", 1), ("A5", 1), ("G5", 1), ("E5", 1),
    ("D5", 3), (None, 1),
]
BOSS_HEROIC = [  # B: broad, long notes; played by the horns an octave below and the violins at this pitch
    ("F5", 2), ("D5", 1), ("F5", 1),
    ("G5", 2), ("E5", 1), ("C5", 1),
    ("A5", 1.5), ("G5", .5), ("F5", 1), ("A5", 1),
    ("D6", 2), ("C6", 1), ("A5", 1),
    ("Bb5", 2), ("G5", 1), ("D5", 1),
    ("F5", 1.5), ("G5", .5), ("Bb5", 1), ("D6", 1),
    ("C#6", 2), ("B5", 1), ("A5", 1),
    ("A5", 3), (None, 1),
]
BOSS_CALL = [(None, 4), ("D4", 1.5), ("A3", .5), ("D4", .5), ("E4", .5), ("F4", 1)]  # intro horn call: the hook's head
# the recorder answers high while the lead holds (A bars 2, 4 and 6)
BOSS_REC = [(None, 6), ("C6", .5), ("D6", .5), ("E6", 1), (None, 6), ("E6", .5), ("C#6", .5), ("A5", 1),
            (None, 6), ("E6", .5), ("F6", .5), ("G6", 1), (None, 10)]
# the horns' power chords in A (two notes per chord, low), moving as little as possible
BOSS_HORNS_A = {"Dm": ("A3", "D3"), "C": ("G3", "C3"), "Bb": ("F3", "Bb2"), "A": ("E3", "A2")}
BOSS_TRIM = dict(lead=0.0, bass=3.7, drums=5.7, ostinato=10.4, horns=5.9, harp=1.4, recorder=0.6,  # set by measuring
                 lead_a=3.5, lead_b=-2.0, ostinato_a=-2.0, ostinato_b=-1.5)  # per section: the lead clear in every bar
# mixing pass (2026-12-14): measured boxy (the 500 Hz octave strongest, mostly the lead's own body), dull at 2-4 kHz,
# light in the lows, the muted frame drum and the cymbals competing in the lead's range
BOSS_EQ = dict(lead=dict(presence=2.5, mid=-1.5))
BOSS_MIXPASS = dict(lead=1.5)  # added to BOSS_TRIM
BOSS_KEYS = dict(frame_mute=-3.0, cymbal=-4.0, snare=-1.5, bdrum=1.5, timp=1.5, cb_pizz=1.5)


def boss_mix(mix=True):
    """mix=False renders the first draft's balance (no mixing pass)."""
    trim = {k: v + (BOSS_MIXPASS.get(k, 0.0) if mix else 0.0) for k, v in BOSS_TRIM.items()}
    _fresh(trim, BOSS_EQ if mix else None, BOSS_KEYS if mix else None)
    bars_total = 2 + 8 + 8 + 1
    s = ms.Song(beats=4 * bars_total, bpm=172)
    m = sm._name_midi
    i0, a0, b0, end = 0, 8, 40, 72

    def ostinato(start, chords, section):
        """Cellos: the root as a pedal in eighths (octave leap on the bar's last accent). Violas: the pedal
        alternating with chord tones above it, so the harmony moves over a fixed floor."""
        for off, per, sym in bars(chords):
            r = root(sym, 38)
            up = [t for t in tones(sym, r + 13, r + 24) if t <= 62] or tones(sym, r + 7, r + 12)  # under the melody
            pos_bar = int(off // 4) % 4
            for k in range(int(per * 2)):
                beat = start + off + k * 0.5
                slot = int(((off % 4) + k * 0.5) * 2) % 8
                if section == "B":
                    acc = [1.0, 0.6, 0.6, 0.95, 0.6, 0.6, 0.9, 0.62][slot]     # the 3+3+2 lift
                else:
                    acc = [1.0, 0.6, 0.72, 0.6, 0.9, 0.6, 0.72, 0.62][slot]    # downbeat drive
                v = acc * (0.74 + 0.08 * pos_bar / 3)
                if section == "B" and off < 8:
                    # B opens with space for the heroic theme: the violas rest, the cellos keep only the accents
                    if slot in (0, 3, 6):
                        hit(s, "vc_spic", beat, v, 0.5, -0.15, 0.15, "bass", r)
                    continue
                hit(s, "vc_spic", beat, v, 0.5, -0.15, 0.15, "bass", r + (12 if slot in (3, 7) else 0))
                vla = r + 12 if slot % 2 == 0 else up[(slot // 2) % len(up)]
                g_sec = 10 ** (_TRIM.get("ostinato_" + section.lower(), 0.0) / 20)
                hit(s, "vla_spic", beat, v * 0.9, 0.36 * g_sec, -0.4, 0.25, "ostinato", vla)
            for beat in (0, 1.5) if per == 4 else (0,):
                hit(s, "cb_pizz", start + off + beat, 0.9, 0.5, 0.0, 0.1, "bass", r - 12)
            if per == 4:
                hit(s, "cb_pizz", start + off + 2.5, 0.7, 0.45, 0.0, 0.1, "bass", r - 12)

    ostinato(i0, BOSS_INTRO, "A")
    ostinato(a0, BOSS_A, "A")
    ostinato(b0, BOSS_B, "B")
    # ---- intro: the horn call over the ostinato, a cymbal swell into A ----
    melody(s, BOSS_CALL, i0, "horn_sus", 0.55, 0.25, 0.4, part="horns", low=0.82, high=0.9, monophonic=True)
    melody(s, [(n and m(n) - 12, d) for n, d in BOSS_CALL], i0, "horn_sus", 0.4, 0.3, 0.4, part="horns",
           low=0.8, high=0.88, monophonic=True)
    hit(s, "cym_swell", a0 - 1.5 / s.spb, 0.75, 0.13, 0.3, 0.4, "drums")
    # ---- A: the hook, oboe doubled by the violins ----
    ga, gb = 10 ** (_TRIM.get("lead_a", 0.0) / 20), 10 ** (_TRIM.get("lead_b", 0.0) / 20)  # per-section balance
    melody(s, BOSS_HOOK, a0, "oboe_sus", 0.5 * ga, 0.1, 0.3, stac="oboe_stac", low=0.74, high=0.86, overlap=0.08,
           monophonic=True)
    melody(s, BOSS_HOOK, a0, "vln_sus", 0.45 * ga, -0.1, 0.3, stac="vln_spic", low=0.74, high=0.86, overlap=0.08,
           monophonic=True)
    melody(s, BOSS_REC, a0, "rec_alto", 0.4, 0.4, 0.35, part="recorder", low=0.6, high=0.7, monophonic=True)
    for off, per, sym in bars(BOSS_A):
        up, lo = BOSS_HORNS_A[sym]
        for n_, pan in ((up, 0.3), (lo, 0.35)):
            hold(s, "horn_sus", m(n_), a0 + off, per, 0.62, 0.36, pan, 0.4, "horns")
    # folk harp: rolling eighths in A, kept under the melody (which starts at A4)
    for off, per, sym in bars(BOSS_A):
        t = tones(sym, 45, 69)
        for k in range(int(per * 2)):
            slot = int(((off % 4) + k * 0.5) * 2) % 8
            hit(s, "folk_harp", a0 + off + k * 0.5, 0.62 if slot in (0, 4) else 0.5, 0.4, -0.35, 0.35, "harp",
                t[[0, 2, 3, 4, 5, 4, 3, 2][slot] % len(t)])
    # ---- B: the heroic theme, horns with the violins an octave above ----
    melody(s, [(n and m(n) - 12, d) for n, d in BOSS_HEROIC], b0, "horn_sus", 0.6 * gb, 0.25, 0.4, low=0.8, high=0.9,
           overlap=0.08, monophonic=True)
    # all sustained, like the horns: a lone spiccato note inside the broad theme popped out (creator, 0:17)
    melody(s, BOSS_HEROIC, b0, "vln_sus", 0.42 * gb, -0.1, 0.3, low=0.76, high=0.86, overlap=0.08, monophonic=True)
    # harp runs into each phrase end of B (bars 4 and 8): the chord, rising over two octaves in sixteenths
    for bar in (3, 7):
        sym = BOSS_B[bar]
        t = tones(sym, 57, 88)
        for j, n_ in enumerate(t[:8]):
            hit(s, "folk_harp", b0 + bar * 4 + 2 + j * 0.25, 0.5 + 0.05 * j, 0.42, -0.35, 0.4, "harp", n_)
    # ---- drums: timpani and bass drum drive, frame drum keeps the Celtic pulse, cymbals mark the sections ----
    for bar in range(bars_total - 1):
        bb = bar * 4
        section_bar = bar - 2
        for k in range(8):
            beat = bb + k * 0.5
            if k in (0, 4):
                hit(s, "frame_lo", beat, 0.85 if k == 0 else 0.72, 0.5, -0.05, 0.2, "drums")
            else:
                hit(s, "frame_mute", beat, 0.42 + 0.12 * (k % 2 == 0), 0.32, 0.1, 0.2, "drums")
        if bar >= 2:
            for beat, v in ((0, 0.85), (2, 0.65)):
                hit(s, "bdrum", bb + beat, v, 0.5, 0.0, 0.1, "drums")
        if bar % 2 == 0 or bar < 2:
            hit(s, "timp", bb, 0.9, 0.45, -0.1, 0.25, "drums")
        if section_bar >= 0 and section_bar % 4 == 3:  # snare roll into each new phrase, bigger into B and the end
            n_fill = 8 if section_bar in (7, 15) else 4
            for j in range(n_fill):
                hit(s, "snare", bb + 4 - n_fill * 0.25 + j * 0.25, 0.4 + 0.5 * j / (n_fill - 1), 0.26, 0.1, 0.2,
                    "drums")
    for b in (a0, b0):
        hit(s, "cymbal", b, 0.85, 0.13, 0.35, 0.35, "drums")
    hit(s, "cymbal", a0 + 16, 0.7, 0.16, -0.3, 0.35, "drums")
    hit(s, "cymbal", b0 + 16, 0.7, 0.16, -0.3, 0.35, "drums")
    # ---- the end: everyone on D ----
    hold(s, "oboe_sus", m("D5"), end, 2.5, 0.88, 0.5, 0.1, 0.3, "lead")
    hold(s, "vln_sus", m("D5"), end, 2.5, 0.88, 0.45, -0.1, 0.3, "lead")
    for n_, pan in (("A3", 0.3), ("D3", 0.35)):
        hold(s, "horn_sus", m(n_), end, 2.5, 0.85, 0.4, pan, 0.4, "horns")
    hit(s, "vc_spic", end, 1.0, 0.55, -0.15, 0.15, "bass", m("D2"))
    hit(s, "cb_pizz", end, 1.0, 0.55, 0.0, 0.1, "bass", m("D1"))
    for j, n_ in enumerate(tones("Dm", 50, 86)):
        hit(s, "folk_harp", end + j * 0.06, 0.7, 0.4, -0.35, 0.35, "harp", n_)
    for key, v, g in (("timp", 1.0, 0.55), ("bdrum", 1.0, 0.55), ("frame_lo", 0.95, 0.5), ("cymbal", 1.0, 0.28)):
        hit(s, key, end, v, g, 0.0, 0.3, "drums")
    return s.render(reverb=1.8, verb_mix=0.35, verb_hp=250)


# =====================================================================================================
# BOSS option 2: "Cairn Breaker", E minor with the phrygian F, 180 bpm. Darker and heavier than "Last Stand".
# A: a grim theme low in the horns, the cellos an octave below, over galloping violas and cellos (eighth and two
#    sixteenths), toms, timpani and bass drum; the recorder cries out high in the theme's rests.
# B: the oboe and the violins break out high and heroic; the folk harp rolls under them, the horns hold chords, the
#    gallop continues.
# =====================================================================================================

CAIRN_A = ["Em", "F", "Em", "D", "Em", "F", "G F", "Em"]
CAIRN_B = ["C", "D", "Em", "Em", "C", "D", "B", "B"]
CAIRN_GRIM = [  # horn pitch; the cellos play it an octave lower
    ("E4", 1.5), ("B3", .5), ("E4", 1), ("G4", 1),
    ("F4", 1.5), ("E4", .5), ("C4", 2),
    ("E4", 1), ("G4", 1), ("B4", 1), ("C5", 1),
    ("A4", 2), ("F#4", 1), ("D4", 1),
    ("E4", 1.5), ("B3", .5), ("E4", 1), ("G4", 1),
    ("A4", 1.5), ("G4", .5), ("F4", 1), ("C5", 1),
    ("B4", 1), ("D5", 1), ("C5", 1), ("A4", 1),
    ("B4", 3), (None, 1),
]
CAIRN_SOAR = [
    ("E5", 2), ("G5", 1), ("C6", 1),
    ("B5", 1.5), ("A5", .5), ("F#5", 2),
    ("G5", 1.5), ("A5", .5), ("B5", 1), ("E6", 1),
    ("D6", 2), ("B5", 2),
    ("C6", 1.5), ("B5", .5), ("G5", 1), ("E5", 1),
    ("F#5", 1.5), ("G5", .5), ("A5", 2),
    ("D#6", 2), ("B5", 1), ("F#5", 1),
    ("F#5", 2), (None, 2),
]
CAIRN_CRY = [(None, 14), ("B5", .5), ("C6", .5), ("B5", 1), (None, 14), ("E6", .5), ("D6", .5), ("B5", 1)]
CAIRN_TRIM = dict(lead=0.0, bass=1.0, drums=4.6, ostinato=0.8, horns=0.0, harp=0.6, recorder=9.5,  # measured
                  lead_a=3.0, lead_b=3.5, ostinato_a=-2.5)  # per section: the lead clear in every bar
CAIRN_KEYS = dict(tom=-4.5, timp=-3.0)
CAIRN_EQ = dict(lead=dict(presence=2.5, mid=-1.0))


def cairn_mix():
    _fresh(CAIRN_TRIM, CAIRN_EQ, CAIRN_KEYS)
    bars_total = 2 + 8 + 8 + 1
    s = ms.Song(beats=4 * bars_total, bpm=180)
    m = sm._name_midi
    a0, b0, end = 8, 40, 72

    def gallop(start, chords, section="A"):
        """Eighth and two sixteenths on every beat: cellos on the root, violas on the fifth above, under everything."""
        for off, per, sym in bars(chords):
            r = root(sym, 40)
            f5 = fifth(sym, r)
            for beat in np.arange(0, per, 1.0):
                for sub, v in ((0, 1.0), (0.5, 0.62), (0.75, 0.7)):
                    b = start + off + beat + sub
                    acc = v * (1.05 if (off + beat) % 4 == 0 and sub == 0 else 1.0) * 0.8
                    hit(s, "vc_spic", b, acc, 0.5, -0.15, 0.15, "bass", r)
                    # violas low (C3-G3), under the grim theme in the horns
                    g_sec = 10 ** (_TRIM.get("ostinato_" + section.lower(), 0.0) / 20)
                    hit(s, "vla_spic", b, acc * 0.9, 0.34 * g_sec, -0.4, 0.25, "ostinato", f5 if f5 <= 55 else f5 - 12)
            for beat in (0, 2) if per == 4 else (0,):
                hit(s, "cb_pizz", start + off + beat, 0.9, 0.5, 0.0, 0.1, "bass", r - 12)

    gallop(0, ["Em", "Em"])
    gallop(a0, CAIRN_A)
    gallop(b0, CAIRN_B, "B")
    ga, gb = 10 ** (_TRIM.get("lead_a", 0.0) / 20), 10 ** (_TRIM.get("lead_b", 0.0) / 20)  # per-section balance
    # A: the grim theme, low
    melody(s, CAIRN_GRIM, a0, "horn_sus", 0.62 * ga, 0.2, 0.4, low=0.8, high=0.9, overlap=0.08, monophonic=True)
    melody(s, [(n and m(n) - 12, d) for n, d in CAIRN_GRIM], a0, "vc_sus", 0.42 * ga, -0.2, 0.3, low=0.78,
           high=0.88, overlap=0.08, monophonic=True)
    melody(s, CAIRN_CRY, a0, "rec_alto", 0.4, 0.4, 0.4, part="recorder", stac="rec_alto_stac", low=0.65, high=0.72,
           monophonic=True)
    # B: oboe and violins soar, the harp rolls under, the horns hold chords
    melody(s, CAIRN_SOAR, b0, "oboe_sus", 0.5 * gb, 0.1, 0.3, low=0.76, high=0.86, overlap=0.08, monophonic=True)
    melody(s, CAIRN_SOAR, b0, "vln_sus", 0.42 * gb, -0.1, 0.3, low=0.76, high=0.86, overlap=0.08, monophonic=True)
    for off, per, sym in bars(CAIRN_B):
        t = tones(sym, 45, 69)
        for k in range(int(per * 2)):
            slot = int(((off % 4) + k * 0.5) * 2) % 8
            hit(s, "folk_harp", b0 + off + k * 0.5, 0.6 if slot in (0, 4) else 0.48, 0.4, -0.35, 0.35, "harp",
                t[[0, 1, 2, 3, 4, 3, 2, 1][slot] % len(t)])
        lo2 = tones(sym, 52, 64)[:2]
        for n_, pan in zip(lo2, (0.3, 0.35)):
            hold(s, "horn_sus", n_, b0 + off, per, 0.6, 0.32, pan, 0.4, "horns", legato=off > 0)
    # drums: toms drive the gallop's downbeats, timpani and bass drum on 1 and 3, the frame drum on the off-beats
    for bar in range(bars_total - 1):
        bb = bar * 4
        for beat in range(4):
            hit(s, "tom", bb + beat, 0.85 if beat % 2 == 0 else 0.65, 0.34, 0.2, 0.2, "drums")
            hit(s, "frame_mute", bb + beat + 0.5, 0.5, 0.26, -0.1, 0.2, "drums")
        for beat in (0, 2):
            hit(s, "bdrum", bb + beat, 0.85 if beat == 0 else 0.7, 0.5, 0.0, 0.1, "drums")
        if bar % 2 == 0:
            hit(s, "timp", bb, 0.95, 0.5, -0.1, 0.25, "drums")
        sb = bar - 2
        if sb >= 0 and sb % 4 == 3:
            n_fill = 8 if sb in (7, 15) else 4
            for j in range(n_fill):
                hit(s, "snare", bb + 4 - n_fill * 0.25 + j * 0.25, 0.4 + 0.5 * j / (n_fill - 1), 0.22, 0.1, 0.2,
                    "drums")
    hit(s, "cym_swell", a0 - 1.5 / s.spb, 0.7, 0.12, 0.3, 0.4, "drums")
    for b in (a0, b0):
        hit(s, "cymbal", b, 0.8, 0.1, 0.35, 0.35, "drums")
    # the end: E, everyone
    hold(s, "horn_sus", m("E4"), end, 2.5, 0.85, 0.45, 0.2, 0.4, "lead")
    hold(s, "vc_sus", m("E3"), end, 2.5, 0.85, 0.4, -0.2, 0.3, "lead")
    hold(s, "oboe_sus", m("B5"), end, 2.5, 0.8, 0.35, 0.1, 0.3, "lead")
    hit(s, "vc_spic", end, 1.0, 0.55, -0.15, 0.15, "bass", m("E2"))
    hit(s, "cb_pizz", end, 1.0, 0.55, 0.0, 0.1, "bass", m("E1"))
    for key, v, g in (("timp", 1.0, 0.55), ("bdrum", 1.0, 0.55), ("tom", 1.0, 0.4), ("cymbal", 1.0, 0.2)):
        hit(s, key, end, v, g, 0.0, 0.3, "drums")
    return s.render(reverb=2.0, verb_mix=0.35, verb_hp=250)


# =====================================================================================================
# BOSS option 3: "The Wild Hunt", A minor, 168 bpm. The most Celtic: oboe and recorder in unison like pipes, a
# driving folk harp, plucked cello and double bass, frame drum and tambourine throughout.
# A: the pipes' tune over the band, soft violin chords held low underneath.
# B: the violins join the tune, the horns punch the accents, the bass walks.
# =====================================================================================================

HUNT_A = ["Am", "F", "C", "G", "Am", "F", "E", "E"]
HUNT_B = ["Dm", "Am", "Dm", "E", "F", "G", "Am", "E"]
HUNT_TUNE_A = [
    ("A5", .5), ("E5", .5), ("A5", .5), ("B5", .5), ("C6", 1), ("B5", .5), ("A5", .5),
    ("A5", 1), ("F5", .5), ("A5", .5), ("C6", 1.5), ("A5", .5),
    ("G5", .5), ("E5", .5), ("G5", .5), ("A5", .5), ("G5", 1), ("E5", 1),
    ("D5", 1.5), ("E5", .5), ("G5", 2),
    ("A5", .5), ("E5", .5), ("A5", .5), ("B5", .5), ("C6", 1), ("D6", 1),
    ("E6", 1.5), ("D6", .5), ("C6", 1), ("A5", 1),
    ("B5", 1), ("G#5", 1), ("E5", 1), ("B5", 1),
    ("G#5", 2), ("E5", 1), (None, 1),
]
HUNT_TUNE_B = [
    ("F5", 2), ("A5", 1), ("D6", 1),
    ("C6", 2), ("B5", 1), ("A5", 1),
    ("D6", 1.5), ("C6", .5), ("A5", 1), ("F5", 1),
    ("G#5", 2), ("B5", 2),
    ("C6", 1.5), ("A5", .5), ("F5", 1), ("C6", 1),
    ("B5", 1.5), ("D6", .5), ("B5", 1), ("G5", 1),
    ("A5", 1), ("C6", 1), ("E6", 1), ("D6", 1),
    ("B5", 2), ("G#5", 1), ("E5", 1),
]
HUNT_TRIM = dict(lead=0.0, bass=-1.6, drums=1.2, harp=-6.7, strings=-4.0, horns=5.0)  # measured
HUNT_EQ = dict(lead=dict(presence=2.0, mid=-1.0))


def hunt_mix():
    _fresh(HUNT_TRIM, HUNT_EQ)
    bars_total = 1 + 8 + 8 + 1
    s = ms.Song(beats=4 * bars_total, bpm=168)
    m = sm._name_midi
    a0, b0, end = 4, 36, 68

    def harp(start, chords):
        for off, per, sym in bars(chords):
            t = tones(sym, 45, 69)
            for k in range(int(per * 2)):
                slot = int(((off % 4) + k * 0.5) * 2) % 8
                hit(s, "folk_harp", start + off + k * 0.5, 0.64 if slot in (0, 3, 6) else 0.5, 0.42, -0.35, 0.35,
                    "harp", t[[0, 2, 4, 1, 3, 5, 2, 4][slot] % len(t)])

    def bass(start, chords, walk):
        cs = bars(chords)
        for i, (off, per, sym) in enumerate(cs):
            r = root(sym, 40)
            f5 = fifth(sym, r)
            if walk:
                nr = root(cs[(i + 1) % len(cs)][2], 40)
                third = tones(sym, r + 1, r + 5)[0]
                pat = [(0, r, 0.95), (1, third, 0.7), (2, f5, 0.85), (3, nr + (1 if nr < f5 else -1), 0.7)]
            else:
                pat = [(0, r, 0.95), (1.5, r, 0.7), (2, f5, 0.85), (3, r + 12, 0.7), (3.5, f5, 0.6)]
            for beat, n_, v in pat:
                hit(s, "vc_pizz", start + off + beat, v, 0.5, 0.1, 0.15, "bass", n_)
                if beat in (0, 2):
                    hit(s, "cb_pizz", start + off + beat, v, 0.5, 0.0, 0.1, "bass", n_ - 12)

    harp(0, ["Am"])
    harp(a0, HUNT_A)
    harp(b0, HUNT_B)
    bass(a0, HUNT_A, False)
    bass(b0, HUNT_B, True)
    # the pipes: oboe and recorder in unison
    for tune, st in ((HUNT_TUNE_A, a0), (HUNT_TUNE_B, b0)):
        melody(s, tune, st, "oboe_sus", 0.5, 0.1, 0.3, stac="oboe_stac", low=0.76, high=0.86, overlap=0.06,
               monophonic=True)
        melody(s, tune, st, "rec_alto", 0.32, 0.25, 0.3, stac="rec_alto_stac", low=0.72, high=0.82, overlap=0.06,
               monophonic=True)
    melody(s, HUNT_TUNE_B, b0, "vln_sus", 0.4, -0.1, 0.3, low=0.76, high=0.86, overlap=0.08, monophonic=True)
    # A: soft violin chords held low; B: horn stabs on the accents
    for off, per, sym in bars(HUNT_A):
        for n_ in tones(sym, 55, 66)[:3]:
            hold(s, "vln_sus_soft", n_, a0 + off, per, 0.5, 0.18, -0.25, 0.4, "strings", legato=off > 0)
    for off, per, sym in bars(HUNT_B):
        for beat in (0, 1.5) if per == 4 else (0,):
            for n_ in tones(sym, 50, 62)[:2]:
                hit(s, "horn_stab", b0 + off + beat, 0.8, 0.3, 0.3, 0.4, "horns", n_)
    # drums: frame drum reel pattern throughout, tambourine on the off-beats, bass drum and timpani for weight
    for bar in range(bars_total - 1):
        bb = bar * 4
        for k in range(8):
            beat = bb + k * 0.5
            if k in (0, 3, 4):
                hit(s, "frame_lo", beat, 0.85 if k == 0 else 0.68, 0.55, -0.05, 0.2, "drums")
            else:
                hit(s, "frame_mute", beat, 0.45 + 0.1 * (k % 2 == 0), 0.28, 0.1, 0.2, "drums")
            if k % 2 == 1 and bar >= 1:
                hit(s, "tamb", beat, 0.5, 0.14, 0.4, 0.3, "drums")
        if bar >= 1:
            hit(s, "bdrum", bb, 0.8, 0.45, 0.0, 0.1, "drums")
            hit(s, "bdrum", bb + 2, 0.6, 0.4, 0.0, 0.1, "drums")
        if bar >= 9 and bar % 2 == 1:
            hit(s, "timp", bb, 0.9, 0.45, -0.1, 0.25, "drums")
        sb = bar - 1
        if sb >= 0 and sb % 4 == 3:
            for j in range(4 if sb not in (7, 15) else 8):
                n_fill = 4 if sb not in (7, 15) else 8
                hit(s, "snare", bb + 4 - n_fill * 0.25 + j * 0.25, 0.4 + 0.5 * j / (n_fill - 1), 0.2, 0.1, 0.2,
                    "drums")
    for b in (a0, b0):
        hit(s, "cymbal", b, 0.8, 0.1, 0.35, 0.35, "drums")
    # the end: A
    hold(s, "oboe_sus", m("A5"), end, 2.5, 0.85, 0.5, 0.1, 0.3, "lead")
    hold(s, "rec_alto", m("A5"), end, 2.5, 0.8, 0.3, 0.25, 0.3, "lead")
    hold(s, "vln_sus", m("A5"), end, 2.5, 0.85, 0.4, -0.1, 0.3, "lead")
    for j, n_ in enumerate(tones("Am", 45, 81)):
        hit(s, "folk_harp", end + j * 0.06, 0.7, 0.42, -0.35, 0.35, "harp", n_)
    hit(s, "vc_pizz", end, 1.0, 0.55, 0.1, 0.15, "bass", m("A2"))
    hit(s, "cb_pizz", end, 1.0, 0.55, 0.0, 0.1, "bass", m("A1"))
    for key, v, g in (("frame_lo", 1.0, 0.55), ("bdrum", 1.0, 0.5), ("timp", 1.0, 0.5), ("cymbal", 1.0, 0.18)):
        hit(s, key, end, v, g, 0.0, 0.3, "drums")
    return s.render(reverb=1.8, verb_mix=0.35, verb_hp=250)


# =====================================================================================================
# BOSS, extended: "Breaking the Cairn", E minor, 172 bpm, about 47 s, built to loop (2026-12-14). What the creator
# liked, put together: Cairn's two leads (a quiet grim theme low in the horns and cellos, then the oboe and violins
# soaring), the Wild Hunt's band groove (driving folk harp, plucked bass, frame drum and tambourine, horn stabs), and
# Last Stand's moment where the attack stops, made into a section of its own.
# Intro (2 bars) - A (8): the grim theme over the gallop - B (8): the soaring theme over the Hunt groove -
# C (8): "analysis", half-time: a heartbeat in the drums, held strings, the oboe alone in long notes, then a build -
# D (8): the climax, the grim theme high in oboe and violins with the horns below, everything together - back to A.
# =====================================================================================================

SIEGE_C = ["Em", "F", "Em", "F", "C", "Am", "B", "B"]
SIEGE_ANALYSIS = [  # the oboe alone, long notes; the phrygian F against E is the tension
    ("B5", 4),
    ("C6", 2), ("B5", 2),
    ("G5", 4),
    ("A5", 2), ("G5", 1), ("F5", 1),
    ("E5", 4),
    ("E5", 2), ("C6", 2),
    ("B5", 2), ("A5", 1), ("F#5", 1),
    ("D#5", 2), (None, 2),
]
SIEGE_TRIM = dict(lead=0.0, bass=-0.1, drums=3.9, ostinato=1.5, horns=-7.7, harp=-1.9, recorder=9.3, strings=1.3,  # measured
                  lead_a=3.0, ostinato_a=-2.5, lead_c=5.5, strings_c=-3.0, lead_d=2.0, horns_d=-6.0)  # per section
SIEGE_EQ = dict(lead=dict(presence=2.5, mid=-1.0))
SIEGE_KEYS = dict(tom=-4.5, timp=-3.0)


SIEGE_SOAR_FINAL = CAIRN_SOAR[:-2] + [("D#5", 2), (None, 2)]  # creator, 0:23.7: F#5 twice into the cadence fell flat


def siege_mix(preview=True, soar=None, loop_render=False):
    """preview: after the loop's end, play the first two bars of A again, so the loop point can be heard.
    soar: B's soaring theme (default CAIRN_SOAR, the approved render; SIEGE_SOAR_FINAL for the corrected cadence)."""
    soar = soar or CAIRN_SOAR
    _fresh(SIEGE_TRIM, SIEGE_EQ, SIEGE_KEYS)
    i0, a0, b0, c0, d0, loop = 0, 8, 40, 72, 104, 136
    if loop_render:  # the loop render (loops.py): no preview, room for the tails
        preview = False
    s = ms.Song(beats=loop + (16 if loop_render else 8 if preview else 4), bpm=172)
    m = sm._name_midi
    sec = lambda name: 10 ** (_TRIM.get(name, 0.0) / 20)  # noqa: E731  per-section level

    # ---------- accompaniment patterns ----------
    def gallop(start, chords, gain_violas=1.0, cellos_only=False):
        """Cairn's gallop: eighth and two sixteenths; cellos on the root, violas low on the fifth."""
        for off, per, sym in bars(chords):
            r = root(sym, 40)
            f5 = fifth(sym, r)
            for beat in np.arange(0, per, 1.0):
                for sub, v in ((0, 1.0), (0.5, 0.62), (0.75, 0.7)):
                    b = start + off + beat + sub
                    acc = v * (1.05 if (off + beat) % 4 == 0 and sub == 0 else 1.0) * 0.8
                    hit(s, "vc_spic", b, acc, 0.5, -0.15, 0.15, "bass", r)
                    if not cellos_only:
                        hit(s, "vla_spic", b, acc * 0.9, 0.34 * gain_violas, -0.4, 0.25, "ostinato",
                            f5 if f5 <= 55 else f5 - 12)
            for beat in (0, 2) if per == 4 else (0,):
                hit(s, "cb_pizz", start + off + beat, 0.9, 0.5, 0.0, 0.1, "bass", r - 12)

    def hunt_groove(start, chords, stabs=True):
        """The Wild Hunt's band: driving harp, plucked reel bass, horn stabs on the accents."""
        for off, per, sym in bars(chords):
            t = tones(sym, 45, 69)
            r = root(sym, 40)
            f5 = fifth(sym, r)
            for k in range(int(per * 2)):
                slot = int(((off % 4) + k * 0.5) * 2) % 8
                hit(s, "folk_harp", start + off + k * 0.5, 0.64 if slot in (0, 3, 6) else 0.5, 0.42, -0.35, 0.35,
                    "harp", t[[0, 2, 4, 1, 3, 5, 2, 4][slot] % len(t)])
            pat = [(0, r, 0.95), (1.5, r, 0.7), (2, f5, 0.85), (3, r + 12, 0.7), (3.5, f5, 0.6)]
            for beat, n_, v in pat:
                if beat < per:
                    hit(s, "vc_pizz", start + off + beat, v, 0.5, 0.1, 0.15, "bass", n_)
                    if beat in (0, 2):
                        hit(s, "cb_pizz", start + off + beat, v, 0.5, 0.0, 0.1, "bass", n_ - 12)
            if stabs:
                for beat in (0, 1.5) if per == 4 else (0,):
                    for n_ in tones(sym, 50, 62)[:2]:
                        hit(s, "horn_stab", start + off + beat, 0.8, 0.3, 0.3, 0.4, "horns", n_)

    def drums_attack(bar0, n_bars, tamb=False, toms=True):
        for bar in range(n_bars):
            bb = bar0 + bar * 4
            for k in range(8):
                beat = bb + k * 0.5
                if k in (0, 3, 4):
                    hit(s, "frame_lo", beat, 0.85 if k == 0 else 0.68, 0.5, -0.05, 0.2, "drums")
                else:
                    hit(s, "frame_mute", beat, 0.45 + 0.1 * (k % 2 == 0), 0.26, 0.1, 0.2, "drums")
                if tamb and k % 2 == 1:
                    hit(s, "tamb", beat, 0.5, 0.14, 0.4, 0.3, "drums")
            if toms:
                for beat in range(4):
                    hit(s, "tom", bb + beat, 0.85 if beat % 2 == 0 else 0.65, 0.34, 0.2, 0.2, "drums")
            for beat in (0, 2):
                hit(s, "bdrum", bb + beat, 0.85 if beat == 0 else 0.7, 0.5, 0.0, 0.1, "drums")
            if bar % 2 == 0:
                hit(s, "timp", bb, 0.95, 0.5, -0.1, 0.25, "drums")
            if bar % 4 == 3:
                n_fill = 8 if bar == n_bars - 1 else 4
                for j in range(n_fill):
                    hit(s, "snare", bb + 4 - n_fill * 0.25 + j * 0.25, 0.4 + 0.5 * j / (n_fill - 1), 0.22, 0.1,
                        0.2, "drums")

    # ---------- intro: the gallop and the drums alone ----------
    gallop(i0, ["Em", "Em"])
    drums_attack(i0, 2)
    hit(s, "cym_swell", a0 - 1.5 / s.spb, 0.7, 0.12, 0.3, 0.4, "drums")

    # ---------- A: the grim theme, low and quiet ----------
    gallop(a0, CAIRN_A, gain_violas=sec("ostinato_a"))
    drums_attack(a0, 8)
    ga = sec("lead_a")
    melody(s, CAIRN_GRIM, a0, "horn_sus", 0.62 * ga, 0.2, 0.4, low=0.8, high=0.9, overlap=0.08, monophonic=True)
    melody(s, [(n and m(n) - 12, d) for n, d in CAIRN_GRIM], a0, "vc_sus", 0.42 * ga, -0.2, 0.3, low=0.78,
           high=0.88, overlap=0.08, monophonic=True)
    melody(s, CAIRN_CRY, a0, "rec_alto", 0.4, 0.4, 0.4, part="recorder", stac="rec_alto_stac", low=0.65, high=0.72,
           monophonic=True)
    hit(s, "cymbal", a0, 0.8, 0.1, 0.35, 0.35, "drums")

    # ---------- B: the soaring theme over the Hunt groove ----------
    hunt_groove(b0, CAIRN_B)
    drums_attack(b0, 8, tamb=True, toms=False)
    gb = sec("lead_b")
    melody(s, soar, b0, "oboe_sus", 0.5 * gb, 0.1, 0.3, low=0.76, high=0.86, overlap=0.08, monophonic=True)
    melody(s, soar, b0, "vln_sus", 0.42 * gb, -0.1, 0.3, low=0.76, high=0.86, overlap=0.08, monophonic=True)
    hit(s, "cymbal", b0, 0.8, 0.1, 0.35, 0.35, "drums")

    # ---------- C: analysis. Half-time: the attack stops, the music watches ----------
    gc = sec("lead_c")
    melody(s, SIEGE_ANALYSIS, c0, "oboe_sus", 0.5 * gc, 0.1, 0.4, low=0.66, high=0.78, overlap=0.1, monophonic=True)
    for off, per, sym in bars(SIEGE_C):
        r = root(sym, 36)
        hold(s, "vc_sus_low", r, c0 + off, per, 0.6, 0.4, -0.15, 0.35, "bass", legato=off > 0)
        for n_ in tones(sym, 55, 66)[:3] if off >= 4 else ():  # the oboe and the cello pedal begin alone
            hold(s, "vln_sus_soft", n_, c0 + off, per, 0.45, 0.16 * sec("strings_c"), -0.25, 0.45, "strings",
                 legato=off > 4)
        t = tones(sym, 45, 69)
        for k in range(4):  # the harp slows to quarter notes, one slow arpeggio a bar
            hit(s, "folk_harp", c0 + off + k, 0.45, 0.36, -0.35, 0.45, "harp", t[[0, 2, 3, 4][k] % len(t)])
    for bar in range(8):
        bb = c0 + bar * 4
        hit(s, "bdrum", bb, 0.75, 0.45, 0.0, 0.15, "drums")            # a heartbeat: lub ...
        hit(s, "frame_lo", bb + 0.5, 0.6, 0.45, -0.05, 0.2, "drums")    # ... dub
        if bar < 6:
            hit(s, "cb_pizz", bb, 0.8, 0.45, 0.0, 0.1, "bass", root(SIEGE_C[bar], 40) - 12)
    # the build back into the fight: the gallop returns in the cellos, timpani roll and snare grow, a cymbal swell
    gallop(c0 + 24, ["B", "B"], cellos_only=True)
    roll = inst("timp_roll").note(None, 8 * s.spb, 0.8)
    roll *= np.linspace(0.25, 1.0, roll.shape[1]) ** 1.5
    s.put(roll, c0 + 24, _g(0.5, "drums", "timp"), -0.1, 0.25, jitter=0, part="drums")
    for j in range(16):
        hit(s, "snare", c0 + 28 + j * 0.25, 0.3 + 0.6 * j / 15, 0.22, 0.1, 0.2, "drums")
    hit(s, "cym_swell", d0 - 1.5 / s.spb, 0.8, 0.14, 0.3, 0.4, "drums")

    # ---------- D: the climax, the grim theme high, everyone ----------
    hunt_groove(d0, CAIRN_A, stabs=False)
    gallop(d0, CAIRN_A, cellos_only=True)
    drums_attack(d0, 8, tamb=True)
    gd = sec("lead_d")
    melody(s, [(n and m(n) + 12, d) for n, d in CAIRN_GRIM], d0, "oboe_sus", 0.5 * gd, 0.1, 0.3, low=0.8, high=0.9,
           overlap=0.08, monophonic=True)
    melody(s, [(n and m(n) + 12, d) for n, d in CAIRN_GRIM], d0, "vln_sus", 0.42 * gd, -0.1, 0.3, low=0.8,
           high=0.9, overlap=0.08, monophonic=True)
    melody(s, CAIRN_GRIM, d0, "horn_sus", 0.5 * sec("horns_d"), 0.25, 0.4, part="horns", low=0.82, high=0.9, overlap=0.08,
           monophonic=True)
    hit(s, "cymbal", d0, 0.9, 0.12, 0.35, 0.35, "drums")

    # ---------- the loop point: A again (preview only) ----------
    if preview:
        gallop(loop, ["Em", "F"], gain_violas=sec("ostinato_a"))
        drums_attack(loop, 2)
        melody(s, CAIRN_GRIM[:7], loop, "horn_sus", 0.62 * ga, 0.2, 0.4, low=0.8, high=0.9, overlap=0.08,
               monophonic=True)
        melody(s, [(n and m(n) - 12, d) for n, d in CAIRN_GRIM[:7]], loop, "vc_sus", 0.42 * ga, -0.2, 0.3,
               low=0.78, high=0.88, overlap=0.08, monophonic=True)
        hit(s, "cymbal", loop, 0.8, 0.1, 0.35, 0.35, "drums")
    return s.render(reverb=2.0, verb_mix=0.35, verb_hp=250)


def splice(ref_raw, new_raw, fade):
    """A surgical edit: new_raw rendered with exactly ref_raw's level scaling (stage_natural, then _final with this
    fade), and ref_raw's own samples everywhere except where the two differ by more than 2 bits of 16-bit audio
    (widened by 10 ms). Outside the changed stretch the result is bit-identical to the approved render."""
    p1 = np.max(np.abs(ref_raw)) + 1e-9
    n_fade = fq.n_of(fade)

    def stage(x):
        y = x / p1
        y[:, -n_fade:] *= np.linspace(1, 0, n_fade)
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
    "battle_boss_laststand": lambda: ms._final(ms.stage_natural(boss_mix()), fade=1.5),  # renamed: "battle_boss" is the final loop (loops.py)
    "battle_boss_cairn": lambda: ms._final(ms.stage_natural(cairn_mix()), fade=1.5),
    "battle_boss_hunt": lambda: ms._final(ms.stage_natural(hunt_mix()), fade=1.5),
    "battle_boss_siege": lambda: ms._final(ms.stage_natural(siege_mix()), fade=2.5),  # approved: keep as is
    # the approved track with the cadence at 0:23.7 corrected (F#5 F#5 -> F#5 D#5), everything else bit-identical
    "battle_boss_siege_final": lambda: splice(siege_mix(), siege_mix(soar=SIEGE_SOAR_FINAL), 2.5),
    # the approved track: mix2 with the local correction at 0:24.4
    "battle_fiddle_oboe_final": lambda: fiddle_oboe_final(),
    "battle_fiddle_psaltery": lambda: ms._final(ms.stage_natural(fiddle_mix("psaltery")), fade=1.5),
    "battle_slime": lambda: ms._final(ms.stage_natural(slime_mix()), fade=1.5),
}
