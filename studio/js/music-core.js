// Music helpers that need no browser: note names, scales, and the melody writer used by the Audio module.
FG.Studio = FG.Studio || {};
(() => {
  const S = FG.Studio;
  const NAMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
  S.noteName = m => `${NAMES[((Math.round(m) % 12) + 12) % 12]}${Math.floor(Math.round(m) / 12) - 1}`;   // 60 -> C4 (middle C)
  S.chordLabel = ([root, minor]) => `${NAMES[((root % 12) + 12) % 12]}${minor ? "m" : ""}`;
  S.SCALES = {
    major: { label: "Major (happy)", steps: [0, 2, 4, 5, 7, 9, 11] }, minor: { label: "Minor (serious)", steps: [0, 2, 3, 5, 7, 8, 10] },
    dorian: { label: "Dorian (minor but hopeful, folk)", steps: [0, 2, 3, 5, 7, 9, 10] }, mixolydian: { label: "Mixolydian (major with a swagger, tavern)", steps: [0, 2, 4, 5, 7, 9, 10] },
    majorPent: { label: "Major pentatonic (simple, bright)", steps: [0, 2, 4, 7, 9] }, minorPent: { label: "Minor pentatonic (simple, moody)", steps: [0, 3, 5, 7, 10] },
  };
  // small seeded random generator: the same seed always gives the same melody
  S.rng = seed => { let a = (seed >>> 0) || 1; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };

  // note lengths that fill one bar of 16 steps, from calm to busy
  const RHYTHMS12 = [[12], [6, 6], [6, 3, 3], [3, 3, 6], [4, 4, 4], [3, 3, 3, 3], [6, 2, 2, 2], [4, 2, 2, 4], [2, 2, 2, 2, 2, 2], [3, 3, 2, 2, 2], [6, 3, 2, 1], [4, 4, 2, 2], [3, 1, 2, 3, 3], [2, 2, 2, 3, 3]];
  const RHYTHMS16 = [[16], [8, 8], [8, 4, 4], [4, 4, 8], [6, 2, 8], [4, 4, 4, 4], [6, 2, 4, 4], [6, 2, 6, 2], [4, 2, 2, 4, 4], [2, 2, 4, 4, 4], [4, 4, 2, 2, 2, 2], [2, 2, 2, 2, 4, 4], [2, 2, 2, 2, 2, 2, 2, 2]];
  const RHYTHMS = RHYTHMS16.concat(RHYTHMS12);

  // Writes a melody over the chords like a tune, not a random walk: it invents a short motif (a rhythm and a contour), repeats it
  // with variations, answers it with a contrasting phrase, leaves rests, and ends on the home note. Strong beats land on chord notes.
  // opts: { chords: [[root, minor]], barSteps, mode, seed, density 0..1 (calm..busy), lo, hi (MIDI range), tonic (pitch class) }
  // Returns [[step, midi, length]] sorted by step; every bar has at least one note.
  S.composeMelody = ({ chords, barSteps = 16, mode = "major", seed = 1, density = 0.5, lo = 60, hi = 88, tonic }) => {
    const rnd = S.rng(seed * 2654435 + 97), ri = (a, b) => a + Math.floor(rnd() * (b - a + 1)), chance = p => rnd() < p, pickOf = arr => arr[Math.floor(rnd() * arr.length)];
    const scale = (S.SCALES[mode] || S.SCALES.major).steps;
    if (tonic === undefined) tonic = ((chords[0][0] % 12) + 12) % 12;
    const pc = m => ((m % 12) + 12) % 12;
    const cands = []; for (let m = lo; m <= hi; m++) if (scale.includes(pc(m - tonic))) cands.push(m);
    const nearest = (m) => { let bi = 0; cands.forEach((c, i) => { if (Math.abs(c - m) < Math.abs(cands[bi] - m)) bi = i; }); return bi; };
    const rhythms = RHYTHMS.filter(r => r.reduce((a, b) => a + b, 0) === barSteps);
    const dens = Math.max(0, Math.min(1, density + (rnd() - 0.5) * 0.5));   // every tune is a bit busier or calmer than the setting
    const bars = chords.length, half = Math.round(barSteps / 2);
    const rhythmFor = () => { const i = Math.min(rhythms.length - 1, Math.floor(Math.max(0, Math.min(0.999, rnd() * 0.5 + dens * 0.6)) * rhythms.length)); return rhythms[i]; };
    // a motif: two bars of [length, rest?] plus a contour of scale-step intervals
    const makeMotif = (echo) => {
      const r1 = rhythmFor(), r2 = echo && chance(0.6) ? r1.slice() : rhythmFor();
      const bar = r => r.map((len, i) => ({ len, rest: i > 0 && chance(0.18 * (1.1 - dens)) }));
      const notes = [...bar(r1), ...bar(r2)];
      const leapy = chance(0.35), moves = leapy ? [-4, -3, -2, -1, -1, 0, 1, 1, 2, 3, 4, 5] : [-2, -1, -1, -1, 0, 1, 1, 1, 2, 2, 3];
      const cont = notes.map((n, i) => (i === 0 ? 0 : pickOf(moves)));
      if (chance(0.5)) { const k = ri(1, Math.max(1, notes.length - 2)); cont[k] = pickOf([-5, -4, 4, 5]); }   // one bigger jump gives the tune its character
      return { bar1: r1.length, notes, cont };
    };
    const A = makeMotif(true), B = makeMotif(false), form = pickOf([["A", "A2", "B", "A3"], ["A", "B", "A2", "B2"], ["A", "A", "B", "A2"], ["A", "A2", "A", "B"]]);
    const out = []; let prevIdx = nearest((lo + hi) / 2 + ri(-3, 3));
    const chordTones = bar => { const [root, minor] = chords[bar]; return [0, minor ? 3 : 4, 7].map(i => pc(root + i)); };
    const snapToChord = (idx, bar) => { const t = chordTones(bar); let best = idx; for (let d = 0; d <= 3; d++) for (const j of [idx - d, idx + d]) if (cands[j] !== undefined && t.includes(pc(cands[j])) && (best === idx && !t.includes(pc(cands[idx])) || false)) best = j; return t.includes(pc(cands[idx])) ? idx : best; };
    for (let ph = 0; ph * 2 < bars; ph++) {
      const kind = form[ph % form.length], base = kind[0] === "B" ? B : A, variant = kind.length > 1;
      let cont = base.cont.slice();
      if (kind === "A2" || kind === "B2") { for (let k = cont.length - 3; k < cont.length; k++) if (k > 0) cont[k] = pickOf([-2, -1, 1, 2, 3]); }   // same start, different ending
      if (kind === "A3") cont = cont.map((v, k) => (k && chance(0.3) ? v + pickOf([-1, 1]) : v));
      if (kind === "B" && chance(0.4)) cont = cont.map(v => -v);   // upside down answer
      let at = 0, idx = prevIdx, notesIn = 0;
      const startBar = ph * 2;
      base.notes.forEach((n, i) => {
        const bar = startBar + (i < base.bar1 ? 0 : 1);
        if (bar >= bars) return;
        const barStart = bar * barSteps, inBarStart = i === 0 || i === base.bar1;
        if (inBarStart) at = bar * barSteps - startBar * barSteps;
        if (i === 0) idx = nearest(cands[prevIdx] + (kind[0] === "B" ? ri(0, 4) : ri(-2, 2)));
        else idx = Math.max(0, Math.min(cands.length - 1, idx + cont[i]));
        if (idx === 0 && cont[i] < 0 || idx === cands.length - 1 && cont[i] > 0) idx = Math.max(0, Math.min(cands.length - 1, idx - cont[i] * 2));   // bounce off the top and bottom of the range
        const step = startBar * barSteps + at, strong = inBarStart || step % half === 0;
        if (!n.rest) {
          let useIdx = strong || chance(0.2) ? snapToChord(idx, bar) : idx;
          if (strong) idx = useIdx;
          out.push([step, cands[useIdx], Math.min(n.len, barStart + barSteps - step)]); prevIdx = useIdx;
        }
        at += n.len;
      });
    }
    // every bar needs a note (rests could have emptied one): fill from the chord
    for (let b = 0; b < bars; b++) if (!out.some(n => n[0] >= b * barSteps && n[0] < (b + 1) * barSteps)) {
      const t = chordTones(b), m = cands.filter(c => t.includes(pc(c))).sort((x, y) => Math.abs(x - cands[prevIdx]) - Math.abs(y - cands[prevIdx]))[0] ?? cands[prevIdx];
      out.push([b * barSteps, m, half]);
    }
    // the ending: the last bar is the home note, long
    const lastStart = (bars - 1) * barSteps, home = cands.filter(c => pc(c) === tonic), prevNote = out.filter(n => n[0] < lastStart).pop();
    const tonicNote = home.sort((x, y) => Math.abs(x - (prevNote ? prevNote[1] : cands[prevIdx])) - Math.abs(y - (prevNote ? prevNote[1] : cands[prevIdx])))[0] ?? cands[0];
    for (let i = out.length - 1; i >= 0; i--) if (out[i][0] >= lastStart) out.splice(i, 1);
    if (bars > 1 && prevNote) { const up = cands[Math.min(cands.length - 1, Math.max(0, cands.indexOf(tonicNote) + (prevNote[1] > tonicNote ? 1 : -1)))]; out.push([lastStart, up, Math.round(barSteps * 0.25)], [lastStart + Math.round(barSteps * 0.25), tonicNote, barSteps - Math.round(barSteps * 0.25)]); }
    else out.push([lastStart, tonicNote, barSteps]);
    return out.sort((x, y) => x[0] - y[0]);
  };

  // ---- drums: a drum track's notes pick the piece by pitch (General MIDI numbers) ----
  S.DRUM_ROWS = [[49, "Crash"], [46, "Open hat"], [42, "Hi-hat"], [70, "Shaker"], [56, "Cowbell"], [54, "Tambourine"], [39, "Clap"], [50, "High tom"], [47, "Mid tom"], [45, "Low tom"], [38, "Snare"], [36, "Kick"]];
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
  // Every style is a bundle of pools (meter, scales, tempo range, instruments, bass / rhythm-guitar / drum feels); the seed picks from them,
  // and also decides the arrangement over time (who plays in the intro, who drops out for a break, when the counter-melody joins).
  const MODES = {
    major: { scale: "major", q: [0, 1, 1, 0, 0, 1, 1], next: { 0: [3, 4, 5, 1, 2], 1: [4, 5], 2: [5, 3], 3: [0, 4, 1, 4], 4: [0, 5, 0], 5: [3, 1, 4, 0], 6: [0, 2] } },
    minor: { scale: "minor", q: [1, 1, 0, 1, 1, 0, 0], next: { 0: [5, 6, 3, 2, 4], 2: [5, 6, 3, 0], 3: [4, 0, 6], 4: [0, 5, 0], 5: [2, 3, 6, 4], 6: [0, 2, 5, 3], 1: [4, 0] } },
    dorian: { scale: "dorian", q: [1, 1, 0, 0, 1, 1, 0], next: { 0: [3, 6, 2, 4], 1: [4, 6, 0], 2: [3, 6, 0], 3: [0, 6, 4], 4: [0, 3, 6], 5: [0, 4], 6: [0, 3, 2] } },
    mixolydian: { scale: "mixolydian", q: [0, 1, 1, 0, 1, 1, 0], next: { 0: [6, 3, 4, 5], 1: [4, 6], 2: [3, 5], 3: [0, 6, 4], 4: [0, 3, 6], 5: [3, 6, 0], 6: [0, 3, 4] } },
  };
  const RANGE = { whistle: [72, 94], recorder: [69, 92], ocarina: [67, 90], panflute: [67, 90], bell: [69, 93], kalimba: [65, 89], flute: [64, 90], strings: [57, 81], organ: [57, 81], accordion: [58, 82], harmonica: [62, 86], fiddle: [62, 90], tuba: [40, 60],
    softpiano: [60, 84], piano: [60, 86], harp: [60, 88], guitar: [58, 82], mandolin: [64, 88], banjo: [60, 84], clarinet: [60, 86], oboe: [62, 86], bagpipes: [62, 84], horn: [55, 79], trumpet: [64, 88], brass: [62, 88], pluck: [62, 86], harpsichord: [60, 86] };
  const STYLES = {
    cozy: { label: "Cozy (title screen)", meters: [16, 16, 12], modes: ["major", "major", "mixolydian", "majorPent"], bpm: [64, 92], density: 0.3, lead: ["softpiano", "bell", "harp", "kalimba", "whistle", "guitar", "ocarina"], second: ["flute", "strings", "harp"],
      bass: [["pluck", "bass", "harp", "guitar"], ["halves", "walk"]], comp: [["strings", "harp", "guitar", "softpiano"], ["pad", "arp8", "strum"]], drums: ["none", "none", "sparse"] },
    adventure: { label: "Adventure (travelling)", meters: [16], modes: ["major", "mixolydian", "dorian", "majorPent"], bpm: [108, 140], density: 0.55, lead: ["flute", "whistle", "fiddle", "trumpet", "horn", "recorder", "banjo"], second: ["strings", "horn", "accordion"],
      bass: [["bass", "guitar", "tuba"], ["eighths", "walk", "sync", "offbeat"]], comp: [["guitar", "mandolin", "banjo", "strings", "accordion"], ["strum", "arp", "stabs", "pad"]], drums: ["light", "rock", "march", "tavern"] },
    battle: { label: "Battle (fighting)", meters: [16], modes: ["minor", "minor", "dorian", "minorPent"], bpm: [140, 176], density: 0.6, lead: ["brass", "trumpet", "fiddle", "horn", "organ", "flute"], second: ["strings", "horn", "organ"],
      bass: [["bass", "tuba", "guitar"], ["eighths", "sync", "gallop", "walk"]], comp: [["pluck", "strings", "organ", "harpsichord", "mandolin"], ["arp", "stabs", "pad", "strum"]], drums: ["rock", "heavy", "four", "half"] },
    boss: { label: "Boss (heavy)", meters: [16], modes: ["minor", "dorian", "minor"], bpm: [150, 180], density: 0.7, lead: ["brass", "horn", "organ", "trumpet", "bagpipes"], second: ["strings", "horn", "brass"],
      bass: [["bass", "tuba"], ["gallop", "sync", "eighths"]], comp: [["strings", "organ", "harpsichord", "pluck"], ["pad", "stabs", "arp"]], drums: ["heavy", "taiko", "rock"] },
    spooky: { label: "Spooky (mystery)", meters: [16, 12], modes: ["minorPent", "minor", "dorian"], bpm: [66, 100], density: 0.25, lead: ["flute", "ocarina", "bell", "harpsichord", "panflute", "organ", "oboe", "kalimba"], second: ["strings", "organ", "clarinet"],
      bass: [["bass", "tuba", "harp"], ["halves", "walk"]], comp: [["strings", "harp", "organ", "harpsichord"], ["pad", "arp8", "waltz"]], drums: ["none", "sparse", "none"] },
    tavern: { label: "Tavern jig (folk dance)", meters: [12], modes: ["major", "mixolydian", "dorian"], bpm: [128, 172], density: 0.7, lead: ["fiddle", "whistle", "accordion", "banjo", "recorder", "mandolin", "clarinet"], second: ["accordion", "fiddle", "whistle"],
      bass: [["tuba", "bass", "guitar"], ["oompah"]], comp: [["banjo", "guitar", "mandolin", "accordion", "harmonica"], ["stabs", "strum", "arp8"]], drums: ["jig", "jig", "none"] },
    waltz: { label: "Waltz (3 beats, elegant)", meters: [12], modes: ["major", "minor", "dorian"], bpm: [84, 128], density: 0.4, lead: ["accordion", "fiddle", "clarinet", "softpiano", "harp", "oboe", "flute", "harmonica"], second: ["strings", "horn", "flute"],
      bass: [["bass", "tuba", "harp", "guitar"], ["waltz", "oompah"]], comp: [["guitar", "harp", "mandolin", "softpiano", "strings"], ["waltz", "arp8", "pad"]], drums: ["none", "waltz", "none"] },
    ballad: { label: "Folk ballad (gentle story)", meters: [16, 12], modes: ["major", "minor", "dorian", "mixolydian"], bpm: [66, 100], density: 0.35, lead: ["whistle", "flute", "fiddle", "ocarina", "recorder", "harmonica", "guitar", "oboe"], second: ["strings", "accordion", "harp"],
      bass: [["bass", "guitar", "harp", "tuba"], ["walk", "halves"]], comp: [["guitar", "harp", "mandolin", "softpiano"], ["arp8", "strum", "pad"]], drums: ["none", "none", "sparse"] },
    march: { label: "March (proud, brass band)", meters: [16], modes: ["major", "minor", "mixolydian"], bpm: [100, 132], density: 0.5, lead: ["trumpet", "horn", "bagpipes", "whistle", "brass", "clarinet"], second: ["horn", "trumpet", "accordion"],
      bass: [["tuba", "bass"], ["march"]], comp: [["horn", "accordion", "organ", "brass"], ["stabs", "pad"]], drums: ["march", "march", "half"] },
    epic: { label: "Epic (big, cinematic)", meters: [16, 12], modes: ["minor", "major", "dorian"], bpm: [84, 128], density: 0.45, lead: ["horn", "trumpet", "oboe", "strings", "clarinet", "brass"], second: ["strings", "horn", "organ"],
      bass: [["tuba", "bass"], ["halves", "walk", "eighths"]], comp: [["strings", "harp", "organ"], ["pad", "arp8", "arp"]], drums: ["taiko", "sparse", "heavy"] },
  };
  STYLES.surprise = { label: "Surprise me (random style)" };
  S.STYLES = STYLES;
  const TRIAD = (root, minor) => [0, minor ? 3 : 4, 7].map(i => root + i);
  // opts: { style, bars, tonic (0-11), seed, bpm?, mode? } -> a complete song: { bpm, barSteps, chords, melody, melodyVoices, tracks }
  S.composeSong = ({ style = "battle", bars = 8, tonic = 4, seed = 1, bpm, mode }) => {
    const rnd = S.rng(seed * 7919 + 13), ri = (a, b) => a + Math.floor(rnd() * (b - a + 1)), chance = p => rnd() < p, pickOf = arr => arr[Math.floor(rnd() * arr.length)];
    if (style === "surprise" || !STYLES[style]) style = pickOf(["cozy", "adventure", "battle", "boss", "spooky", "tavern", "waltz", "ballad", "march", "epic"]);
    const st = STYLES[style], bs = pickOf(st.meters), M = MODES[mode && MODES[mode] ? mode : (() => { const m0 = pickOf(st.modes); return m0 === "majorPent" ? "major" : m0 === "minorPent" ? "minor" : m0; })()];
    const melMode = mode || (pickOf(st.modes) && (chance(0.25) ? (M.scale === "minor" ? "minorPent" : M.scale === "major" ? "majorPent" : M.scale) : M.scale));
    const scale = S.SCALES[M.scale].steps;
    const loopLen = bars >= 4 && chance(0.65) ? 4 : 2, prog = [0]; while (prog.length < loopLen) prog.push(pickOf(M.next[prog[prog.length - 1]]));
    const chords = Array.from({ length: bars }, (_, b) => { const d = b === bars - 1 ? 0 : prog[b % prog.length]; return [36 + (((tonic + scale[d]) % 12) + 12) % 12, M.q[d]]; });
    const total = bars * bs, tracks = [], at = b => b * bs;
    // ---- who plays when ----
    const long = bars >= 8, intro = long ? pickOf([0, 2, 4]) : 0;
    const enter = { bass: long && chance(0.3) ? 2 : 0, comp: long ? pickOf([0, 0, 2]) : 0, drums: long ? pickOf([0, intro, intro, 4].filter(x => x < bars - 2)) : 0, melody: intro, counter: long ? Math.min(bars - 3, Math.max(intro, Math.floor(bars / 2))) : bars };
    const brk = long && bars >= 12 && chance(0.6) ? Math.floor(bars * 0.5) - 1 : -1;   // one bar where the groove drops out
    const last = bars - 1, on = (who, b) => b >= enter[who] && !(b === brk && who !== "melody" && who !== "comp") ;
    const clip = notes => notes.filter(n => n[0] < total).map(n => [n[0], n[1], Math.min(n[2], total - n[0]), n[3]]);
    // ---- the lead ----
    const lead = pickOf(st.lead), rng0 = RANGE[lead] || [62, 86], shift = ri(-2, 2), dens = Math.max(0.1, Math.min(0.95, st.density + (rnd() - 0.5) * 0.3));
    const melodyAll = S.composeMelody({ chords, barSteps: bs, mode: melMode, seed, density: dens, lo: rng0[0] + shift, hi: rng0[1] + shift, tonic });
    const melody = melodyAll.filter(n => Math.floor(n[0] / bs) >= enter.melody || Math.floor(n[0] / bs) === last).map(n => [...n, 1]);
    const voices = [{ inst: lead, vol: 0.3 }];
    const second = pickOf(st.second.filter(x => x !== lead).length ? st.second.filter(x => x !== lead) : st.second);
    if (chance(0.3)) voices.push({ inst: second, vol: 0.13, off: pickOf([-12, -12, 12]) });   // doubled an octave away
    // ---- bass ----
    const bassInst = pickOf(st.bass[0]), bassPat = pickOf(st.bass[1].filter(p => (bs === 12) === ["oompah", "waltz"].includes(p) || (bs === 16 && !["oompah", "waltz"].includes(p) && true)));
    const bassVol = bassInst === "bass" ? 0.36 : bassInst === "tuba" ? 0.4 : 0.45, bpat = bassPat || (bs === 12 ? "waltz" : "halves");
    const bassNotes = chords.flatMap(([root], b) => {
      if (!on("bass", b)) return []; const o = at(b), r = root;
      if (b === last) return [[o, r, bs, 1.1]];
      switch (bpat) {
        case "halves": return [[o, r, 7, 1], [o + 8, r + 7, 7, 0.75]];
        case "gallop": return Array.from({ length: 16 }, (_, k) => [o + k, r + (k % 4 === 2 ? 12 : 0), 0.95, k % 4 === 0 ? 1.8 : 1]);
        case "walk": return [[o, r, 3.5, 1], [o + 4, r + 7, 3.5, 0.8], [o + 8, r + 12, 3.5, 0.9], [o + 12, r + 7, 3.5, 0.8]];
        case "offbeat": return [2, 6, 10, 14].map(k => [o + k, r + (k === 14 ? 7 : 0), 1.8, 1]);
        case "sync": return [0, 3, 6, 8, 11, 14].map((k, i) => [o + k, r + (i % 3 === 2 ? 7 : 0), 2.2, k === 0 ? 1.4 : 1]);
        case "march": return [[o, r, 3, 1.2], [o + 4, r + 7, 3, 0.8], [o + 8, r, 3, 1.1], [o + 12, r + 7, 3, 0.8]];
        case "oompah": return [[o, r, 3, 1.2], [o + 6, r + 7, 3, 1]];
        case "waltz": return [[o, r, 3.5, 1.2], [o + 4, r + 7, 3, 0.7], [o + 8, r + 7, 3, 0.7]];
        default: return [0, 2, 4, 6, 8, 10, 12, 14].map(k => [o + k, r + (k % 8 === 6 ? 12 : 0), 1.7, 1]);
      }
    });
    if (bassNotes.length) tracks.push({ name: "Bass", inst: bassInst, vol: bassVol, hits: [], notes: clip(bassNotes) });
    // ---- the rhythm / chord instrument ----
    const compInst = pickOf(st.comp[0]), compPat0 = pickOf(st.comp[1]), compPat = bs === 12 && ["arp", "strum", "stabs"].includes(compPat0) ? pickOf(["waltz", "arp8", "stabs12"]) : bs === 16 && compPat0 === "waltz" ? "strum" : compPat0;
    const arpShape = pickOf([[0, 1, 2, 1], [0, 2, 1, 2], [0, 1, 2, 3], [2, 1, 0, 1], [0, 0, 1, 2]]), strumSteps = pickOf(bs === 16 ? [[0, 3, 6, 10, 12], [0, 4, 8, 12], [0, 2, 4, 6, 8, 10, 12, 14], [0, 6, 8, 14], [0, 4, 6, 8, 12]] : [[0, 4, 8], [0, 3, 6, 9], [0, 6], [0, 2, 4, 6, 8, 10]]);
    const compVol = compInst === "strings" || compInst === "organ" ? 0.13 : compInst === "harp" || compInst === "softpiano" ? 0.2 : 0.2;
    const compNotes = chords.flatMap(([root, minor], b) => {
      if (!on("comp", b)) return []; const o = at(b), tr = TRIAD(root + 12, minor), chordAt = (k, len, vel = 1) => tr.map(n => [o + k, n, len, vel]);
      if (b === last) return tr.map(n => [o, n, bs, 1]);
      switch (compPat) {
        case "pad": return tr.map(n => [o, n + 12, bs, 1]);
        case "arp8": return Array.from({ length: bs / 2 }, (_, k) => [o + k * 2, tr[arpShape[k % 4] % 3] + (k % 4 === 3 ? 12 : 12), 3.2, 1]);
        case "arp": return Array.from({ length: bs }, (_, k) => [o + k, tr[arpShape[k % 4] % 3] + 12 + (arpShape[k % 4] === 3 ? 12 : 0), 1.6, 1]);
        case "stabs": return (bs === 16 ? [4, 12] : [4, 8]).flatMap(k => chordAt(k, 2, 1));
        case "stabs12": return [3, 9].flatMap(k => chordAt(k, 2, 1));
        case "waltz": return [4, 8].flatMap(k => chordAt(k, 3, 0.9));
        default: return strumSteps.flatMap((k, i) => chordAt(k, Math.max(1.5, (strumSteps[i + 1] ?? bs) - k - 0.5), k === 0 ? 1.15 : 0.9));
      }
    });
    if (compNotes.length) tracks.push({ name: compPat === "pad" ? "Pad" : compPat.startsWith("arp") ? "Arpeggio" : "Rhythm", inst: compInst, vol: compVol, hits: [], notes: clip(compNotes) });
    // ---- a counter-melody that joins later ----
    if (long && chance(0.55)) {
      const r2 = RANGE[second] || [57, 81], cm = S.composeMelody({ chords, barSteps: bs, mode: melMode, seed: seed + 101, density: 0.2, lo: r2[0], hi: r2[1], tonic }).filter(n => Math.floor(n[0] / bs) >= enter.counter && Math.floor(n[0] / bs) !== last).map(n => [...n, 0.9]);
      if (cm.length) tracks.push({ name: "Counter melody", inst: second, vol: 0.2, hits: [], notes: clip(cm) });
    }
    // ---- drums ----
    const groove = pickOf(st.drums), D = { kick: 36, snare: 38, hat: 42, open: 46, crash: 49, tamb: 54, clap: 39, cow: 56, tomH: 47, tomL: 41 };
    const kickPat = pickOf([[0, 8], [0, 6, 8, 14], [0, 10], [0, 3, 8, 11], [0, 8, 10]]), snarePat = pickOf([[4, 12], [4, 12], [12], [4, 12, 15], [4, 10, 12]]), hatStep = pickOf([2, 2, 1, 4]);
    const dn = [], put = (b, k, piece, vel = 1) => dn.push([at(b) + k, D[piece], 1, vel]);
    for (let b = 0; b < bars; b++) {
      if (groove === "none" || !on("drums", b)) continue;
      if (b === last) { put(b, 0, "kick", 1); put(b, 0, "crash", 0.9); continue; }
      const fill = b % 8 === 7 && b !== last;
      if (bs === 12) {
        if (groove === "waltz") { put(b, 0, "kick", 0.9); put(b, 4, "tamb", 0.6); put(b, 8, "tamb", 0.6); }
        else if (groove === "jig") { put(b, 0, "kick", 1); put(b, 6, "kick", 0.8); [3, 9].forEach(k => put(b, k, "clap", 0.9)); for (let k = 0; k < 12; k += 2) put(b, k, "tamb", k % 6 === 0 ? 0.7 : 0.4); }
        else { put(b, 0, "kick", 0.9); put(b, 6, "hat", 0.5); }
        if (fill) [9, 10, 11].forEach((k, i) => put(b, k, "snare", 0.5 + i * 0.25));
        continue;
      }
      if (groove === "sparse") { put(b, 0, "kick", 0.8); if (b % 2) put(b, 8, "kick", 0.6); put(b, 12, "hat", 0.5); if (chance(0.3)) put(b, 6, "hat", 0.4); continue; }
      if (groove === "light") { kickPat.slice(0, 2).forEach(k => put(b, k, "kick", 0.7)); put(b, 4, "hat", 0.8); put(b, 12, "hat", 0.8); put(b, 12, "snare", 0.5); continue; }
      if (groove === "tavern") { [0, 8].forEach(k => put(b, k, "kick", 1)); [4, 12].forEach(k => put(b, k, "clap", 1)); [2, 6, 10, 14].forEach(k => put(b, k, "tamb", 0.5)); if (b % 2) put(b, 14, "cow", 0.4); continue; }
      if (groove === "march") { [0, 8].forEach(k => put(b, k, "kick", 1)); [4, 12].forEach(k => put(b, k, "snare", 1)); [6, 7, 10, 14, 15].forEach((k, i) => put(b, k, "snare", 0.5 + (i % 2) * 0.15)); continue; }
      if (groove === "taiko") { put(b, 0, "tomL", 1.1); put(b, 0, "kick", 1); if (b % 2) put(b, 8, "tomL", 0.9); put(b, 12, "tomH", 0.7); if (b % 4 === 0) put(b, 0, "crash", 1); continue; }
      if (groove === "half") { put(b, 0, "kick", 1); put(b, 8, "snare", 1.1); for (let k = 0; k < 16; k += 4) put(b, k, "hat", 0.6); if (b % 4 === 0) put(b, 0, "crash", 1); continue; }
      if (groove === "four") { [0, 4, 8, 12].forEach(k => put(b, k, "kick", 0.95)); [4, 12].forEach(k => put(b, k, "clap", 0.9)); [2, 6, 10, 14].forEach(k => put(b, k, k === 14 ? "open" : "hat", 0.6)); if (b % 4 === 0) put(b, 0, "crash", 1); continue; }
      kickPat.forEach(k => put(b, k, "kick", groove === "heavy" ? 1 : 0.95)); if (groove === "heavy") [4, 12].forEach(k => put(b, k, "kick", 0.9));
      snarePat.forEach(k => put(b, k, "snare", (groove === "heavy" ? 1.2 : 1) * (k === 15 ? 0.4 : 1)));
      for (let k = 0; k < 16; k += hatStep) put(b, k, k === 14 ? "open" : "hat", k % 4 === 0 ? 0.8 : 0.6);
      if (b % 4 === 0) put(b, 0, "crash", 1);
      if (fill) [12, 13, 14, 15].forEach((k, i) => put(b, k, "snare", 0.5 + i * 0.2));
    }
    if (dn.length) tracks.push({ name: "Drums", inst: "drums", vol: 0.45, hits: [], notes: clip(dn) });
    const outBpm = bpm || ri(st.bpm[0], st.bpm[1]);
    return { bpm: outBpm, barSteps: bs, chords, melody, melodyVoices: voices, tracks };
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
    if ((song.melody || []).length) lanes.push({ name: "Melody", notes: song.melody, vol: 1, drums: false, inst: (song.melodyVoices && song.melodyVoices[0] || {}).inst });
    for (const t of song.tracks || []) if ((t.notes || []).length) lanes.push({ name: t.name || t.inst, notes: t.notes, vol: 1, drums: t.inst === "drums", inst: t.inst });
    chunks.push(chunk("MThd", [...u16(1), ...u16(lanes.length + 1), ...u16(PPQ)]));
    chunks.push(chunk("MTrk", [0, 0xff, 0x51, 3, (mpqn >> 16) & 255, (mpqn >> 8) & 255, mpqn & 255, 0, 0xff, 0x58, 4, Math.max(1, Math.round((song.barSteps || 16) / 4)), 2, 24, 8, ...text(3, song.name || "Song").slice(0), 0, 0xff, 0x2f, 0]));
    let ch = 0;
    for (const lane of lanes) {
      const c = lane.drums ? 9 : (ch === 9 ? ++ch : ch++) & 15, ev = [];
      for (const [st, m, len, vel] of lane.notes) {
        const v = Math.max(1, Math.min(127, Math.round(100 * (vel ?? 1))));
        ev.push([Math.round(st * T), 1, m, v], [Math.round((st + Math.max(0.25, len)) * T), 0, m, 0]);
      }
      ev.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
      const GM = { piano: 0, softpiano: 4, bell: 10, pluck: 45, flute: 73, strings: 48, brass: 56, bass: 33, harpsichord: 6, organ: 19, accordion: 21, harmonica: 22, fiddle: 40, harp: 46, trumpet: 56, horn: 60, tuba: 58, oboe: 68, clarinet: 71, whistle: 78, recorder: 74, panflute: 75, ocarina: 79, banjo: 105, guitar: 25, mandolin: 25, kalimba: 108, bagpipes: 109 }, bytes = [0, ...text(3, lane.name)]; let last = 0;
      if (!lane.drums) bytes.push(0, 0xc0 | c, GM[lane.inst] ?? 80);
      for (const [tick, on, m, v] of ev) { bytes.push(...vlq(tick - last), (on ? 0x90 : 0x80) | c, m, v); last = tick; }
      bytes.push(0, 0xff, 0x2f, 0); chunks.push(chunk("MTrk", bytes));
    }
    return Uint8Array.from(chunks.flat());
  };
  // General MIDI program number (0-127) -> the closest instrument we have
  S.gmInstrument = p => {
    if (p === undefined) return null;
    const exact = { 6: "harpsichord", 8: "bell", 9: "bell", 10: "bell", 11: "bell", 13: "bell", 19: "organ", 16: "organ", 17: "organ", 18: "organ", 20: "organ", 21: "accordion", 22: "harmonica", 23: "accordion", 40: "fiddle", 41: "fiddle", 45: "pluck",
      46: "harp", 56: "trumpet", 57: "horn", 58: "tuba", 59: "trumpet", 60: "horn", 61: "horn", 62: "horn", 63: "horn", 68: "oboe", 69: "oboe", 70: "clarinet", 71: "clarinet", 72: "whistle", 73: "flute", 74: "recorder", 75: "panflute", 76: "panflute",
      77: "flute", 78: "whistle", 79: "ocarina", 105: "banjo", 106: "banjo", 107: "pluck", 108: "kalimba", 109: "bagpipes", 110: "fiddle", 111: "oboe", 14: "bell", 12: "bell", 15: "bell" };
    if (exact[p]) return exact[p];
    return p <= 3 ? "piano" : p <= 7 ? "softpiano" : p <= 15 ? "bell" : p <= 23 ? "organ" : p <= 25 ? "guitar" : p <= 31 ? "guitar" : p <= 39 ? "bass" : p <= 54 ? "strings" : p === 55 ? "brass" : p <= 63 ? "brass" : p <= 79 ? "flute" : p <= 87 ? "brass" : p <= 95 ? "strings" : p <= 103 ? "bell" : p <= 111 ? "pluck" : p <= 119 ? "bell" : "pluck";
  };
  // bytes of a .mid file -> { bpm, tracks: [{ name, drums, program, notes: [[step, midi, length, velocity]] }], steps }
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
      const open = new Map(), byChan = new Map(), prog = new Map(), pedal = new Map(), held = new Map();
      const finish = (c, t0, tickEnd, m, v0) => (byChan.get(c) || byChan.set(c, []).get(c)).push([t0, Math.min(tickEnd - t0, stepTicks * 32), m, v0]);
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
          else if (open.has(key)) { const [t0, v0] = open.get(key); open.delete(key); if (pedal.get(c) && c !== 9) (held.get(c) || held.set(c, []).get(c)).push([t0, m, v0]); else finish(c, t0, tick, m, v0); }
        } else if (kind === 0xc0) { prog.set(c, b[i++]); }
        else if (kind === 0xb0) {   // the sustain pedal (controller 64) keeps notes ringing after the key is let go: that is what makes piano pieces flow
          const cc = b[i++], val = b[i++];
          if (cc === 64) { const down = val >= 64; if (!down && pedal.get(c)) { for (const [t0, m, v0] of held.get(c) || []) finish(c, t0, tick, m, v0); held.set(c, []); } pedal.set(c, down); }
        } else if (kind === 0xd0) i++; else i += 2;
      }
      for (const [c, list] of held) for (const [t0, m, v0] of list) finish(c, t0, tick, m, v0);
      for (const [c, list] of byChan) out.push({ name: name || `Track ${t + 1}`, drums: c === 9, program: prog.get(c), notes: list.map(([t0, d, m, v]) => [Math.round(t0 / stepTicks), Math.max(1, Math.round(d / stepTicks)), m, v]).map(([st, len, m, v]) => [st, m, len, Math.round(v / 100 * 100) / 100]).sort((a, b) => a[0] - b[0]) });
      pos = end;
    }
    const steps = Math.max(0, ...out.flatMap(t => t.notes.map(n => n[0] + n[2])));
    return { bpm: bpm || 120, tracks: out, steps };
  };
})();
