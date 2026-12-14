"""FloofQuest sampler: plays recorded instruments (VSCO 2 CE and VCSL, both CC0) from note data.

The samples live outside the repository, in D:/Projects/FloofQuest/samples (see docs/AUDIO_STYLE.md for what to
download). The first use of an instrument measures every recording and caches it in samples/_index.json:
- its real pitch (libraries number octaves differently, and a recording can be a few cents off): every note is
  played back exactly in tune, from the measured pitch, never from the file name alone;
- where the sound really starts, so notes land on the beat instead of after a few milliseconds of silence;
- its loudness, so the dynamic layers of one instrument stay in proportion.

Playing a note picks the nearest recording, the dynamic layer that matches the velocity, and the next take
(round-robin) so repeated notes never sound copy-pasted. Sustained notes end with the instrument's own release.
Connected (legato) notes enter past the recording's attack and overlap the previous note slightly: smooth
transitions without any pitch bending.
"""
import json
import os
import re

import numpy as np
from scipy.io import wavfile
from scipy.signal import resample_poly

import fqsound as fq

SR = fq.SR
ROOT = os.environ.get("FQ_SAMPLES", "D:/Projects/FloofQuest/samples")
VSCO = ROOT + "/VSCO-2-CE"
VCSL = ROOT + "/VCSL"
_INDEX_PATH = ROOT + "/_index.json"
_NOTE = {"C": 0, "D": 2, "E": 4, "F": 5, "G": 7, "A": 9, "B": 11}
_DYN = {"pp": 1, "p": 2, "mp": 3, "mf": 4, "f": 5, "ff": 6, "fff": 7}


def _name_midi(tok):
    m = re.fullmatch(r"([A-G])([#b]?)(-?\d)", tok)
    if not m:
        return None
    acc = {"#": 1, "b": -1, "": 0}[m.group(2)]
    return 12 * (int(m.group(3)) + 1) + _NOTE[m.group(1)] + acc


def _parse(fname):
    """Note, dynamic layer and take from a file name like VlnEns_Spic_A2_v1_rr2.wav or KSHarp_A2_mf.wav."""
    toks = re.split(r"[_ ]", os.path.splitext(fname)[0])
    note = layer = None
    take = 1
    for t in toks:
        if note is None and _name_midi(t) is not None:
            note = _name_midi(t)
        elif re.fullmatch(r"v[l]?(\d)", t, re.I):
            layer = int(re.fullmatch(r"v[l]?(\d)", t, re.I).group(1))
        elif re.fullmatch(r"(pp|p|mp|mf|f|ff|fff)\d?", t.lower()):
            layer = _DYN[re.fullmatch(r"(pp|p|mp|mf|f|ff|fff)\d?", t.lower()).group(1)]
        elif re.fullmatch(r"rr(\d)", t, re.I):
            take = int(t[2:])
    if note is not None and layer is None and toks[-1].isdigit() and len(toks[-1]) == 1:
        take = int(toks[-1])
    return note, layer or 1, take


def _load(path):
    sr, x = wavfile.read(path)
    if x.dtype.kind == "i":
        x = x / float(np.iinfo(x.dtype).max)
    elif x.dtype.kind == "u":
        x = (x - 128) / 128.0
    x = np.asarray(x, float)
    x = np.stack([x, x]) if x.ndim == 1 else x[:, :2].T
    if sr != SR:
        g = np.gcd(sr, SR)
        x = resample_poly(x, SR // g, sr // g, axis=1)
    return x


def _measure(x, named):
    """Pitch (midi, fractional), how sure that is, start of the sound (seconds) and loudness of one recording.

    The pitch is read from the first four harmonics over the body of the note, each weighted by its strength. The
    spread between them says how much to trust the reading: short plucked notes often give a noisy answer."""
    mono = x.mean(axis=0)
    env = np.abs(mono)
    peak = env.max() + 1e-12
    onset = int(np.argmax(env > peak * 0.03))
    onset = max(0, onset - fq.n_of(0.004))
    a = onset + fq.n_of(0.1)
    seg = mono[a: a + fq.n_of(1.0)]
    pitch, spread = (float(named) if named is not None else None), 99.0
    if named is not None and len(seg) > fq.n_of(0.15):
        n = 1 << 19
        spec = np.abs(np.fft.rfft(seg * np.hanning(len(seg)), n))
        freqs = np.fft.rfftfreq(n, 1 / SR)

        def harmonic(f0, k, width=0.7):
            lo, hi = np.searchsorted(freqs, [k * f0 * 2 ** (-width / 12), k * f0 * 2 ** (width / 12)])
            if hi - lo < 3:
                return None
            i = lo + int(np.argmax(spec[lo:hi]))
            y0, y1, y2 = np.log(spec[i - 1:i + 2] + 1e-12)
            d = 0.5 * (y0 - y2) / (y0 - 2 * y1 + y2 + 1e-12)
            return 69 + 12 * np.log2((i + d) * SR / n / k / 440), spec[i]

        best = None
        for octv in (-24, -12, 0, 12, 24):
            f0 = 440 * 2 ** ((named + octv - 69) / 12)
            if f0 < 25 or f0 > 5000:
                continue
            hs = [h for h in (harmonic(f0, k) for k in (1, 2, 3, 4)) if h]
            if not hs:
                continue
            score = sum(amp / k for k, (_, amp) in enumerate(hs, 1))
            if best is None or score > best[0]:
                best = (score, hs)
        if best:
            ms = np.array([m for m, _ in best[1]])
            w = np.array([a for _, a in best[1]])
            pitch = float(np.sum(ms * w) / np.sum(w))
            spread = float(np.sqrt(np.sum(w * (ms - pitch) ** 2) / np.sum(w)) * 100)
    body = mono[onset: onset + fq.n_of(0.5)]
    rms = float(np.sqrt(np.mean(body ** 2)) + 1e-12)
    return dict(pitch=pitch, spread=spread, onset=onset / SR, rms=rms, peak=float(peak), length=x.shape[1] / SR)


def _rise(x, onset):
    """Seconds from the start of the sound until it reaches half its early loudness: how slowly the note swells."""
    mono = x.mean(axis=0)
    i0 = fq.n_of(onset)
    seg = np.abs(mono[i0: i0 + fq.n_of(0.6)])
    w = fq.n_of(0.01)
    env = np.convolve(seg, np.ones(w) / w, "same")
    peak = env[: fq.n_of(0.4)].max() + 1e-12
    return float(np.argmax(env > 0.5 * peak) / SR)


def _index():
    if os.path.exists(_INDEX_PATH):
        with open(_INDEX_PATH) as f:
            return json.load(f)
    return {}


class Inst:
    """One articulation of one instrument, from every .wav under the given folders whose path contains `match`.

    kind: "sustain" (the note lasts as long as written, then releases) or "short" (the recording plays out,
    spiccato, pizzicato, harp, percussion). release: seconds of fade after a sustained note. attack_skip: how far
    into the recording a connected (legato) note enters. anticipate: seconds the sound starts before the beat, for
    instruments whose attack swells (so the note is heard on the beat, not after it). pitched=False for drums.
    tone: lowpass (Hz) to soften a rough recording. join: seconds of fade-in when a note connects to the previous one.
    octave_fix: octaves (in semitones) to add when the automatic check lands outside the instrument's real range
    (instruments with a weak lowest harmonic read an octave high)."""

    def __init__(self, folders, match="", exclude=(), kind="sustain", release=0.25, attack_skip=0.06,
                 anticipate=0.0, pitched=True, level=1.0, max_len=None, octave_fix=0,
                 dyn_range=18.0, tone=None, join=0.03, even=0.0):
        if isinstance(folders, str):
            folders = [folders]
        self.kind, self.release, self.attack_skip = kind, release, attack_skip
        self.anticipate, self.pitched, self.level, self.max_len = anticipate, pitched, level, max_len
        self.dyn_range, self.tone, self.join = dyn_range, tone, join
        # even (0..1): how far to level each recording to its layer's median. Some libraries recorded neighbouring
        # notes up to 12 dB apart; 0 keeps the recordings' own levels (all approved pieces)
        self.even = even
        self.files = []
        for folder in folders:
            for dirpath, _, names in os.walk(folder):
                for name in sorted(names):
                    p = os.path.join(dirpath, name).replace("\\", "/")
                    if not name.lower().endswith(".wav") or match.lower() not in p.lower():
                        continue
                    if any(e.lower() in p.lower() for e in exclude):
                        continue
                    note, layer, take = _parse(name)
                    if pitched and note is None:
                        continue
                    self.files.append(dict(path=p, note=note, layer=layer, take=take))
        if not self.files:
            raise FileNotFoundError(f"no samples for {folders} / {match!r}")
        idx = _index()
        changed = False
        for f in self.files:
            key = f["path"][len(ROOT):]
            if key not in idx:
                idx[key] = _measure(_load(f["path"]), f["note"])
                changed = True
            if "rise" not in idx[key]:
                idx[key]["rise"] = _rise(_load(f["path"]), idx[key]["onset"])
                changed = True
            f.update(idx[key])
        if changed:
            with open(_INDEX_PATH, "w") as fh:
                json.dump(idx, fh, indent=0)
        if pitched:
            # one octave correction for the whole instrument (libraries number octaves differently), then a fine
            # correction per recording only when its harmonics agree (spread under 12 cents) and it is small
            offsets = [round(f["pitch"] - f["note"]) for f in self.files]
            octave = max(set(offsets), key=offsets.count) + octave_fix
            for f in self.files:
                cents = (f["pitch"] - f["note"] - octave + 6) % 12 - 6
                ok = f["spread"] < 12 and abs(cents) < 0.3
                f["measured"] = f["pitch"]
                f["pitch"] = f["note"] + octave + (cents if ok else 0.0)
        self.layers = sorted({f["layer"] for f in self.files})
        # loudness of each dynamic layer (median), so velocity sets a smooth loudness and the layer sets the tone
        self.layer_ref = {l: float(np.median([f["rms"] for f in self.files if f["layer"] == l])) for l in self.layers}
        self._cache, self._rr = {}, {}

    def _audio(self, path):
        if path not in self._cache:
            self._cache[path] = _load(path)
        return self._cache[path]

    def _pick(self, m, vel):
        """The recording to use: nearest pitch, then the matching dynamic layer, then the next take."""
        if self.pitched:
            dist = min(abs(f["pitch"] - m) for f in self.files)
            near = [f for f in self.files if abs(f["pitch"] - m) <= dist + 0.6]
        else:
            near = self.files
        want = self.layers[min(len(self.layers) - 1, int(np.clip(vel, 0, 0.999) * len(self.layers)))]
        best_layer = min({f["layer"] for f in near}, key=lambda l: abs(l - want))
        cands = [f for f in near if f["layer"] == best_layer]
        if self.pitched:
            p = min(cands, key=lambda f: abs(f["pitch"] - m))["pitch"]
            cands = [f for f in cands if abs(f["pitch"] - p) < 0.3]
        key = (round(cands[0]["pitch"] or 0, 1), best_layer)
        i = self._rr.get(key, 0)
        self._rr[key] = i + 1
        return sorted(cands, key=lambda f: f["take"])[i % len(cands)]

    def note(self, m=None, dur=None, vel=0.8, legato_in=False, swell=0.0):
        """A stereo note: midi m (exact; any fraction is played as asked), dur seconds (sustain only), vel 0..1.
        legato_in: enter past the attack with a short fade (connected to the previous note).
        swell: for held notes, how much the note grows towards its middle and relaxes (0.1 = 10 %)."""
        f = self._pick(m, vel)
        x = self._audio(f["path"])
        # timing: every sustained note must reach the same loudness at the same moment relative to the beat, however
        # slowly its recording swells (the soft solo violin takes 40-390 ms). A fresh note skips into a slow swell so
        # it is half loud 40 ms after it starts; a connected note enters past the swell. last_lead is how early to
        # place the note so that moment falls on the beat.
        skip, fade = 0.0, 0.0
        if self.kind == "sustain":
            if legato_in:
                skip, fade = max(self.attack_skip, f.get("rise", 0.0)), self.join
                self.last_lead = self.join * 0.5
            else:
                skip = max(0.0, f.get("rise", 0.0) - 0.04)
                fade = 0.02 if skip else 0.0
                self.last_lead = min(0.04, f.get("rise", 0.0)) - 0.01
        else:
            self.last_lead = self.anticipate
        x = x[:, fq.n_of(f["onset"] + skip):]
        if self.pitched:
            ratio = 2 ** ((m - f["pitch"]) / 12)
            if abs(ratio - 1) > 1e-4:
                n_out = int(x.shape[1] / ratio)
                pos = np.arange(n_out) * ratio
                x = np.stack([np.interp(pos, np.arange(x.shape[1]), ch) for ch in x])
        if self.kind == "sustain" and dur is not None:
            n = min(x.shape[1], fq.n_of(dur + self.release))
            x = x[:, :n].copy()
            r = min(n, fq.n_of(self.release))
            x[:, n - r:] *= np.exp(-np.linspace(0, 5, r))
        elif self.max_len:
            n = min(x.shape[1], fq.n_of(self.max_len))
            x = x[:, :n].copy()
        else:
            x = x.copy()
        if fade:
            k = min(x.shape[1], fq.n_of(fade))
            x[:, :k] *= np.linspace(0, 1, k) ** 0.7
        if swell and dur:
            t = np.arange(x.shape[1]) / SR
            x *= 1 + swell * np.sin(np.pi * np.clip(t / max(dur, 1e-3), 0, 1)) - 0.5 * swell * (t > dur)
        if self.tone:  # a gentle lowpass to take the edge off a bright or scratchy recording
            x = np.stack([fq.filt(ch, "lowpass", self.tone, order=1) for ch in x])
        # velocity sets the loudness (dyn_range dB from vel 0 to 1), the layer only sets the tone
        amp = 10 ** (-self.dyn_range * (1 - vel) / 20) / self.layer_ref[f["layer"]] * 0.1 * self.level
        if self.even:
            amp *= (self.layer_ref[f["layer"]] / f["rms"]) ** self.even
        return x * amp


def phrase(notes, start=0.0, beats_per_bar=4, low=0.55, high=0.85):
    """Intentional dynamics and connection for a melodic line, the way a player would shape it.

    notes: [(name or None, beats[, {"vel": x, "detached": True}])]. Returns [(midi, start, beats, vel, legato_in)].
    - phrases are split at rests; each grows towards its highest note and relaxes after it;
    - the bar's downbeat leans a little, off-beat eighths are a little lighter;
    - notes in a phrase connect (legato_in) unless repeated, marked detached, or after a rest."""
    raw, b = [], start
    for item in notes:
        if item[0]:
            raw.append(dict(m=_name_midi(item[0]) if isinstance(item[0], str) else item[0], start=b, dur=item[1],
                            extra=item[2] if len(item) > 2 else {}))
        else:
            raw.append(None)
        b += item[1]
    out, ph = [], []

    def flush():
        if not ph:
            return
        peak = max(range(len(ph)), key=lambda i: (ph[i]["m"], ph[i]["dur"]))
        for i, e in enumerate(ph):
            arc = i / max(peak, 1) if i <= peak else 1 - 0.6 * (i - peak) / max(len(ph) - 1 - peak, 1)
            pos = e["start"] % beats_per_bar
            lean = 0.05 if abs(pos) < 1e-6 else (-0.04 if abs(pos % 1 - 0.5) < 1e-6 else 0.0)
            vel = low + (high - low) * arc + lean
            vel *= e["extra"].get("vel", 1.0)
            prev = ph[i - 1] if i else None
            legato = bool(prev) and prev["m"] != e["m"] and not e["extra"].get("detached")
            out.append((e["m"], e["start"], e["dur"], float(np.clip(vel, 0.1, 1.0)), legato))
        ph.clear()

    for e in raw:
        if e is None:
            flush()
        else:
            ph.append(e)
    flush()
    return out


def play(song, inst, notes, start, gain=1.0, pan=0.0, send=0.25, part=None, octave=0, overlap=0.05,
         low=0.55, high=0.85, swell=0.08, length=1.0):
    """Places a phrased line in a music_study Song. overlap: seconds a connected note's predecessor keeps sounding
    under it (sustained instruments). length: fraction of the written length that sounds (1.0 = full)."""
    for m, b, beats, vel, legato in phrase(notes, start, low=low, high=high):
        dur = beats * song.spb * length + overlap
        sig = inst.note(m + 12 * octave, dur, vel, legato_in=legato and inst.kind == "sustain",
                        swell=swell if beats >= 2 else 0.0)
        song.put(sig, b - inst.last_lead / song.spb, gain, pan, send, jitter=0, part=part)
