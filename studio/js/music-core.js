// Music helpers that need no browser: note names, scales, and the melody writer used by the Audio module.
FG.Studio = FG.Studio || {};
(() => {
  const S = FG.Studio;
  const NAMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
  S.noteName = m => `${NAMES[((Math.round(m) % 12) + 12) % 12]}${Math.floor(Math.round(m) / 12) - 1}`;   // 60 -> C4 (middle C)
  S.chordLabel = ([root, minor]) => `${NAMES[((root % 12) + 12) % 12]}${minor ? "m" : ""}`;
  S.SCALES = {
    major: { label: "Major (happy)", steps: [0, 2, 4, 5, 7, 9, 11] }, minor: { label: "Minor (serious)", steps: [0, 2, 3, 5, 7, 8, 10] },
    majorPent: { label: "Major pentatonic (simple, bright)", steps: [0, 2, 4, 7, 9] }, minorPent: { label: "Minor pentatonic (simple, moody)", steps: [0, 3, 5, 7, 10] },
  };
  // small seeded random generator: the same seed always gives the same melody
  S.rng = seed => { let a = (seed >>> 0) || 1; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };

  // note lengths that fill one bar of 16 steps, from calm to busy
  const RHYTHMS = [[16], [8, 8], [8, 4, 4], [4, 4, 8], [6, 2, 8], [4, 4, 4, 4], [6, 2, 4, 4], [6, 2, 6, 2], [4, 2, 2, 4, 4], [2, 2, 4, 4, 4], [4, 4, 2, 2, 2, 2], [2, 2, 2, 2, 4, 4], [2, 2, 2, 2, 2, 2, 2, 2]];

  // Writes a melody over the chords: chord tones on the strong beats, steps through the scale in between, an ending on the home chord.
  // opts: { chords: [[root, minor]], barSteps, mode, seed, density 0..1 (calm..busy), lo, hi (MIDI range), tonic (pitch class) }
  // Returns [[step, midi, length]] sorted by step.
  S.composeMelody = ({ chords, barSteps = 16, mode = "major", seed = 1, density = 0.5, lo = 60, hi = 88, tonic }) => {
    const rnd = S.rng(seed), scale = (S.SCALES[mode] || S.SCALES.major).steps;
    if (tonic === undefined) tonic = ((chords[0][0] % 12) + 12) % 12;
    const inScale = m => scale.includes((((m - tonic) % 12) + 12) % 12);
    const cands = []; for (let m = lo; m <= hi; m++) if (inScale(m)) cands.push(m);
    const out = []; let prev = cands[Math.floor(cands.length / 2)];
    const rhythms = RHYTHMS.filter(r => barSteps === 16 || r.reduce((a, b) => a + b, 0) === barSteps);
    chords.forEach(([root, minor], bar) => {
      const tones = [0, minor ? 3 : 4, 7].map(i => (((root + i) % 12) + 12) % 12);
      const last = bar === chords.length - 1;
      const pattern = last ? [Math.round(barSteps / 2), Math.round(barSteps / 2)] : rhythms[Math.min(rhythms.length - 1, Math.floor(Math.max(0, Math.min(0.999, rnd() * 0.55 + density * 0.55)) * rhythms.length))];
      let at = 0;
      pattern.forEach((len, i) => {
        const strong = i === 0 || at % (barSteps / 2) === 0, final = last && i === pattern.length - 1;
        let pool = cands.filter(m => Math.abs(m - prev) <= (strong ? 7 : 4));
        if (final) pool = cands.filter(m => ((m % 12) + 12) % 12 === tones[0]);
        else if (strong) { const ct = pool.filter(m => tones.includes(((m % 12) + 12) % 12)); if (ct.length) pool = ct; }
        if (!pool.length) pool = cands;
        pool = pool.slice().sort((a, b) => Math.abs(a - prev) - Math.abs(b - prev));
        const near = final ? pool.slice(0, 2) : pool.slice(0, Math.max(2, Math.ceil(pool.length * 0.7)));   // mostly close to the last note, sometimes a leap
        const m = near[Math.floor(rnd() * near.length)];
        out.push([bar * barSteps + at, m, len]); prev = m; at += len;
      });
    });
    return out;
  };

  // ---- drums: a drum track's notes pick the piece by pitch (General MIDI numbers) ----
  S.DRUM_ROWS = [[49, "Crash"], [46, "Open hat"], [42, "Hi-hat"], [70, "Shaker"], [50, "High tom"], [47, "Mid tom"], [45, "Low tom"], [38, "Snare"], [36, "Kick"]];
  const DRUM_OF_INST = { kick: 36, snare: 38, crash: 49, shaker: 70 };

  // Turns the repeating pattern hits of a track into piano-roll notes over the whole song (the sound stays the same).
  // Returns the new track fields { inst, notes } (hits are emptied by the caller).
  S.patternToNotes = (song, track) => {
    const notes = [], bs = song.barSteps || 16, base = track.vol || 1, drum = DRUM_OF_INST[track.inst] || track.inst === "hat";
    song.chords.forEach(([root, minor], bar) => {
      for (const hit of track.hits || []) {
        if (hit.bars && !(hit.bars.at || []).includes(bar % hit.bars.every)) continue;
        const third = root + (minor ? 3 : 4), fifth = root + 7, off = hit.off || 0, vel = Math.round(((hit.vol ?? track.vol) / base) * 1e6) / 1e6;
        const step = bar * bs + hit.k;
        if (drum) notes.push([step, track.inst === "hat" ? (hit.open ? 46 : 42) : DRUM_OF_INST[track.inst], 1, vel]);
        else {
          const tones = hit.tone === "chord" ? [root, third, fifth] : hit.tone === "third" ? [third] : hit.tone === "fifth" ? [fifth] : [root];
          const tuned = track.inst === "timpani" || track.inst === "tom";
          for (const t of (tuned ? [tones[0]] : tones)) notes.push([step, t + off, hit.len ?? track.len ?? 1, vel]);
        }
      }
    });
    return { inst: drum ? "drums" : track.inst, notes };
  };

  // ---- writing a whole song ----
  const QUALITY = { major: [0, 1, 1, 0, 0, 1, 1], minor: [1, 1, 0, 1, 1, 0, 0] };   // 1 = minor chord, per scale degree
  const PROGRESSIONS = { major: [[0, 4, 5, 3], [5, 3, 0, 4], [0, 5, 3, 4], [0, 3, 4, 3]], minor: [[0, 5, 2, 6], [0, 3, 6, 5], [0, 6, 5, 4], [0, 2, 6, 3]] };
  S.STYLES = {
    cozy: { label: "Cozy (title screen)", mode: "major", bpm: 78, density: 0.3, lo: 67, hi: 88, voices: [{ inst: "bell", vol: 0.3 }], bass: ["pluck", 0.4, "halves"], arp: ["pluck", 0.12], pad: ["strings", 0.1], drums: "none" },
    adventure: { label: "Adventure (travelling)", mode: "major", bpm: 124, density: 0.55, lo: 64, hi: 88, voices: [{ inst: "flute", vol: 0.3 }], bass: ["bass", 0.4, "eighths"], arp: ["pluck", 0.1], pad: ["strings", 0.12], drums: "light" },
    battle: { label: "Battle (fighting)", mode: "minor", bpm: 156, density: 0.6, lo: 64, hi: 90, voices: [{ inst: "brass", vol: 0.32 }], bass: ["bass", 0.42, "eighths"], arp: ["pluck", 0.11], pad: ["strings", 0.15], drums: "rock" },
    boss: { label: "Boss (heavy)", mode: "minor", bpm: 168, density: 0.7, lo: 62, hi: 90, voices: [{ inst: "brass", vol: 0.34 }, { inst: "strings", vol: 0.16, off: -12 }], bass: ["bass", 0.45, "gallop"], arp: null, pad: ["strings", 0.17], drums: "heavy" },
    spooky: { label: "Spooky (mystery)", mode: "minorPent", bpm: 92, density: 0.25, lo: 62, hi: 86, voices: [{ inst: "flute", vol: 0.3 }], bass: ["bass", 0.35, "halves"], arp: ["bell", 0.1], pad: ["strings", 0.12], drums: "sparse" },
  };
  // opts: { style, bars, tonic (0-11), seed, bpm?, mode? } -> a complete song: { bpm, barSteps, chords, melody, melodyVoices, tracks }
  S.composeSong = ({ style = "battle", bars = 8, tonic = 4, seed = 1, bpm, mode }) => {
    const st = S.STYLES[style] || S.STYLES.battle, rnd = S.rng(seed * 7919 + 13), m = mode || st.mode, key = m.startsWith("minor") ? "minor" : "major";
    const scale = S.SCALES[key].steps, prog = PROGRESSIONS[key][Math.floor(rnd() * PROGRESSIONS[key].length)];
    const chords = Array.from({ length: bars }, (_, b) => { const d = b === bars - 1 ? 0 : prog[b % prog.length]; return [36 + (((tonic + scale[d]) % 12) + 12) % 12, QUALITY[key][d]]; });
    const hits = (list, f) => list.flatMap(f), tracks = [];
    const steps = Array.from({ length: bars * 16 }, (_, i) => i);
    const bar = b => b * 16;
    const track = (name, inst, vol, notes) => tracks.push({ name, inst, vol, hits: [], notes });
    if (st.bass) {
      const [inst, vol, pat] = st.bass;
      const notes = chords.flatMap(([root], b) => pat === "halves" ? [[bar(b), root, 7, 1], [bar(b) + 8, root + 7, 7, 0.75]]
        : pat === "gallop" ? Array.from({ length: 16 }, (_, k) => [bar(b) + k, root + (k % 4 === 2 ? 12 : 0), 0.95, k % 4 === 0 ? 1.8 : 1])
        : [0, 2, 4, 6, 8, 10, 12, 14].map(k => [bar(b) + k, root + (k % 8 === 6 ? 12 : 0), 1.7, 1]));
      track("Bass", inst, vol, notes);
    }
    if (st.pad) track("Pad", st.pad[0], st.pad[1], chords.flatMap(([root, minor], b) => [0, minor ? 3 : 4, 7].map(i => [bar(b), root + 24 + i, 16, 1])));
    if (st.arp) track("Arpeggio", st.arp[0], st.arp[1], chords.flatMap(([root, minor], b) => Array.from({ length: 16 }, (_, k) => [bar(b) + k, root + 24 + [0, minor ? 3 : 4, 7, minor ? 3 : 4][k % 4], 1.6, 1])));
    const D = { kick: 36, snare: 38, hat: 42, open: 46, crash: 49 };
    const drumNotes = [];
    const put = (b, k, piece, vel = 1) => drumNotes.push([bar(b) + k, D[piece], 1, vel]);
    if (st.drums !== "none") for (let b = 0; b < bars; b++) {
      if (st.drums === "sparse") { put(b, 0, "kick", 0.8); if (b % 2) put(b, 8, "kick", 0.6); put(b, 12, "hat", 0.5); continue; }
      if (st.drums === "light") { [0, 8].forEach(k => put(b, k, "kick", 0.7)); put(b, 4, "hat", 0.8); put(b, 12, "hat", 0.8); put(b, 12, "snare", 0.5); continue; }
      [0, 8].forEach(k => put(b, k, "kick")); if (st.drums === "heavy") [4, 12].forEach(k => put(b, k, "kick", 0.9));
      [4, 12].forEach(k => put(b, k, "snare", st.drums === "heavy" ? 1.2 : 1));
      for (let k = 0; k < 16; k += 2) put(b, k, k === 14 ? "open" : "hat", 0.7);
      if (b % 4 === 0) put(b, 0, "crash", 1);
      if (b % 8 === 7) [12, 13, 14, 15].forEach((k, i) => put(b, k, "snare", 0.5 + i * 0.2));
    }
    if (drumNotes.length) track("Drums", "drums", 0.45, drumNotes);
    const melody = S.composeMelody({ chords, barSteps: 16, mode: m, seed, density: st.density, lo: st.lo, hi: st.hi, tonic }).map(n => [...n, 1]);
    return { bpm: bpm || st.bpm, barSteps: 16, chords, melody, melodyVoices: S.copy ? S.copy(st.voices) : JSON.parse(JSON.stringify(st.voices)), tracks };
  };

  // ---- MIDI files (format 0 / 1) ----
  const vlq = n => { const out = [n & 0x7f]; while ((n >>= 7)) out.unshift((n & 0x7f) | 0x80); return out; };
  // song -> bytes of a .mid file. 1 step = a sixteenth note; 120 ticks per quarter.
  S.midiExport = song => {
    const PPQ = 120, T = PPQ / 4, chunks = [];
    const u32 = n => [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255], u16 = n => [(n >> 8) & 255, n & 255];
    const chunk = (id, bytes) => [...id.split("").map(c => c.charCodeAt(0)), ...u32(bytes.length), ...bytes];
    const text = (type, str) => [0xff, type, ...vlq(str.length), ...str.split("").map(c => c.charCodeAt(0) & 127)];
    const mpqn = Math.round(60000000 / (song.bpm || 120));
    const lanes = [];
    if ((song.melody || []).length) lanes.push({ name: "Melody", notes: song.melody, vol: 1, drums: false });
    for (const t of song.tracks || []) if ((t.notes || []).length) lanes.push({ name: t.name || t.inst, notes: t.notes, vol: 1, drums: t.inst === "drums" });
    chunks.push(chunk("MThd", [...u16(1), ...u16(lanes.length + 1), ...u16(PPQ)]));
    chunks.push(chunk("MTrk", [0, 0xff, 0x51, 3, (mpqn >> 16) & 255, (mpqn >> 8) & 255, mpqn & 255, 0, 0xff, 0x58, 4, 4, 2, 24, 8, ...text(3, song.name || "Song").slice(0), 0, 0xff, 0x2f, 0]));
    let ch = 0;
    for (const lane of lanes) {
      const c = lane.drums ? 9 : (ch === 9 ? ++ch : ch++) & 15, ev = [];
      for (const [st, m, len, vel] of lane.notes) {
        const v = Math.max(1, Math.min(127, Math.round(100 * (vel ?? 1))));
        ev.push([Math.round(st * T), 1, m, v], [Math.round((st + Math.max(0.25, len)) * T), 0, m, 0]);
      }
      ev.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
      const bytes = [0, ...text(3, lane.name)]; let last = 0;
      for (const [tick, on, m, v] of ev) { bytes.push(...vlq(tick - last), (on ? 0x90 : 0x80) | c, m, v); last = tick; }
      bytes.push(0, 0xff, 0x2f, 0); chunks.push(chunk("MTrk", bytes));
    }
    return Uint8Array.from(chunks.flat());
  };
  // bytes of a .mid file -> { bpm, tracks: [{ name, drums, notes: [[step, midi, length, velocity]] }], steps }
  S.midiImport = data => {
    const b = data instanceof Uint8Array ? data : new Uint8Array(data), str = (i, n) => String.fromCharCode(...b.slice(i, i + n));
    if (str(0, 4) !== "MThd") throw new Error("This is not a MIDI file.");
    const n16 = i => (b[i] << 8) | b[i + 1], n32 = i => ((b[i] << 24) | (b[i + 1] << 16) | (b[i + 2] << 8) | b[i + 3]) >>> 0;
    const ntrks = n16(10), div = n16(12);
    if (div & 0x8000) throw new Error("This MIDI file uses time-code timing, which is not supported.");
    const stepTicks = div / 4; let pos = 8 + n32(4), bpm = null; const out = [];
    for (let t = 0; t < ntrks && pos + 8 <= b.length; t++) {
      if (str(pos, 4) !== "MTrk") break;
      const end = pos + 8 + n32(pos + 4); let i = pos + 8, tick = 0, status = 0, name = "";
      const open = new Map(), byChan = new Map();
      const rv = () => { let v = 0, c; do { c = b[i++]; v = (v << 7) | (c & 127); } while (c & 128 && i < end); return v; };
      while (i < end) {
        tick += rv(); let s = b[i];
        if (s === 0xff) { const type = b[i + 1]; i += 2; const len = rv(); if (type === 0x51 && bpm === null) bpm = Math.round(60000000 / ((b[i] << 16) | (b[i + 1] << 8) | b[i + 2])); if (type === 0x03 && !name) name = str(i, len); i += len; continue; }
        if (s === 0xf0 || s === 0xf7) { i++; i += rv(); continue; }
        if (s & 0x80) { status = s; i++; }
        const kind = status & 0xf0, c = status & 15;
        if (kind === 0x90 || kind === 0x80) {
          const m = b[i++], v = b[i++], key = `${c}:${m}`;
          if (kind === 0x90 && v > 0) open.set(key, [tick, v]);
          else if (open.has(key)) { const [t0, v0] = open.get(key); open.delete(key); (byChan.get(c) || byChan.set(c, []).get(c)).push([t0, tick - t0, m, v0]); }
        } else if (kind === 0xc0 || kind === 0xd0) i++; else i += 2;
      }
      for (const [c, list] of byChan) out.push({ name: name || `Track ${t + 1}`, drums: c === 9, notes: list.map(([t0, d, m, v]) => [Math.round(t0 / stepTicks), Math.max(1, Math.round(d / stepTicks)), m, v]).map(([st, len, m, v]) => [st, m, len, Math.round(v / 100 * 100) / 100]).sort((a, b) => a[0] - b[0]) });
      pos = end;
    }
    const steps = Math.max(0, ...out.flatMap(t => t.notes.map(n => n[0] + n[2])));
    return { bpm: bpm || 120, tracks: out, steps };
  };
})();
