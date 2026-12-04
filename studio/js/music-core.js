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
})();
