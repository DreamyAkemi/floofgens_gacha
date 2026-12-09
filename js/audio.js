// Sound for the whole game, made in the browser with the Web Audio API: no audio files.
// FG.audio.play("impactMed")  one-shot sound effects (names in FG.AUDIO.sfx, data/audio-data.js)
// FG.audio.music("battle")  looping background music (names in FG.AUDIO.songs, data/audio-data.js); music(null) stops it
// FG.audio.toggle()         mute / unmute (remembered in localStorage)
// FG.audio.setLevel("music" | "sfx", 0..1)   the player's own volume for music and for sound effects (the Options panel; remembered)
// Browsers only allow sound after a click or key press, so the engine starts on the first one.
// All melodies, chords and sounds here are original, written for this game.
(() => {
  const KEY = "floofquest-muted";
  const VOL = { master: 0.8, sfx: 0.9, music: 0.11 };   // the three loudness knobs
  let ctx = null, master = null, out = null, sfxBus = null, musicBus = null, noiseBuf = null, echoIn = null, echoDelay = null;
  let muted = localStorage.getItem(KEY) === "1";
  // the player's volume sliders (0..1, heard on a squared curve so the low end is usable), remembered between visits
  const LEVEL_KEY = "floofquest-volume";
  const level = Object.assign({ music: 1, sfx: 1 }, (() => { try { return JSON.parse(localStorage.getItem(LEVEL_KEY)) || {}; } catch (e) { return {}; } })());
  const gainOf = which => VOL[which] * level[which] * level[which];
  const last = {};
  let current = null, wanted = null, timer = null, nextTime = 0, step = 0;

  const hz = m => 440 * Math.pow(2, (m - 69) / 12);

  // sound stops while the game is out of sight (another tab, the phone's home screen, the screen off) and comes back with it
  document.addEventListener("visibilitychange", () => { if (ctx) document.hidden ? ctx.suspend() : ctx.resume(); });

  const start = () => {
    if (ctx) { if (ctx.state === "suspended") ctx.resume(); return ctx; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    ({ master, out } = buildMaster(ctx)); master.gain.value = muted ? 0 : VOL.master;
    sfxBus = ctx.createGain(); sfxBus.gain.value = gainOf("sfx"); sfxBus.connect(master);
    musicBus = ctx.createGain(); musicBus.gain.value = musicBus.base = gainOf("music"); musicBus.connect(master);
    ({ echoIn, echoDelay } = buildEcho(ctx, musicBus));
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    if (wanted) A.music(wanted);
    return ctx;
  };

  // master gain -> limiter -> soft clipper -> speakers
  const buildMaster = c => {
    const m = c.createGain(); m.gain.value = VOL.master;
    const comp = c.createDynamicsCompressor();   // acts as a limiter: loud moments must never clip or crackle
    comp.threshold.value = -10; comp.knee.value = 6; comp.ratio.value = 14; comp.attack.value = 0.003; comp.release.value = 0.15;
    const soft = c.createWaveShaper();   // a last soft clipper: peaks round off instead of hard-clipping into crackle
    const curve = new Float32Array(1024);
    for (let i = 0; i < curve.length; i++) curve[i] = Math.tanh((i / 511.5 - 1) * 1.2) * 0.92;
    soft.curve = curve;
    m.connect(comp); comp.connect(soft); soft.connect(c.destination);
    return { master: m, out: soft };
  };
  // a soft echo that instruments can send to: delay -> dark feedback loop -> back into the music bus
  const buildEcho = (c, bus) => {
    const input = c.createGain(), delay = c.createDelay(1.5), fb = c.createGain(), lp = c.createBiquadFilter(), back = c.createGain();
    delay.delayTime.value = 0.32; fb.gain.value = 0.42; lp.type = "lowpass"; lp.frequency.value = 2400; back.gain.value = 0.55;
    input.connect(delay); delay.connect(lp); lp.connect(fb); fb.connect(delay); lp.connect(back); back.connect(bus);
    return { echoIn: input, echoDelay: delay };
  };

  // ---- building blocks ----
  // an oscillator with an attack/decay envelope and an optional pitch slide (to)
  const tone = (bus, f, t, len, vol, type = "square", to = null, attack = 0.005) => {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t);
    if (to) o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + len);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    o.connect(g); g.connect(bus); o.start(t); o.stop(t + len + 0.03);
  };
  // filtered noise (hits, snares, hats, explosions); sweep slides the filter to that frequency
  const noise = (bus, t, len, vol, freq = 2000, q = 0.8, type = "bandpass", sweep = null) => {
    const s = ctx.createBufferSource(); s.buffer = noiseBuf;
    const f = ctx.createBiquadFilter(); f.type = type; f.frequency.setValueAtTime(freq, t); f.Q.value = q;
    if (sweep) f.frequency.exponentialRampToValueAtTime(sweep, t + len);
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    s.connect(f); f.connect(g); g.connect(bus); s.start(t, Math.random() * 0.5); s.stop(t + len + 0.03);
  };
  const filtered = (bus, o, t, len, vol, cutoff, to = null, attack = 0.01, hold = 1) => {   // oscillator(s) -> lowpass -> envelope
    const f = ctx.createBiquadFilter(), g = ctx.createGain();
    f.type = "lowpass"; f.frequency.setValueAtTime(cutoff, t); f.Q.value = 0.7;
    if (to) f.frequency.exponentialRampToValueAtTime(to, t + len);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + attack);
    g.gain.setValueAtTime(vol * hold, t + Math.max(attack, len * 0.7));
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    f.connect(g); g.connect(bus);
    for (const x of o) { x.connect(f); x.start(t); x.stop(t + len + 0.05); }
    return g;
  };
  const osc = (type, f, detune = 0) => { const o = ctx.createOscillator(); o.type = type; o.frequency.value = f; o.detune.value = detune; return o; };

  // sends a copy of a note to the echo: amount 0..1 of its loudness, for as long as it rings
  const toEcho = (g, amount) => { if (!amount || !echoIn) return; const s = ctx.createGain(); s.gain.value = amount; g.connect(s); s.connect(echoIn); };
  // piano: a few harmonics that die away at different speeds (the high ones first), a soft hammer thump, and the note keeps ringing after its length
  const pianoNote = (f, t, len, vol, echo, soft) => {
    const ring = Math.min(3.4, Math.max(len * 1.1, 0.35) + 700 / Math.max(80, f) * 0.6), master = ctx.createGain(), lp = ctx.createBiquadFilter();
    lp.type = "lowpass"; lp.frequency.setValueAtTime(Math.min(9000, f * (soft ? 5 : 9)), t); lp.frequency.exponentialRampToValueAtTime(Math.max(300, f * 1.6), t + ring); lp.Q.value = 0.5;
    master.gain.setValueAtTime(0.0001, t); master.gain.linearRampToValueAtTime(vol * 0.8, t + (soft ? 0.012 : 0.004)); master.gain.exponentialRampToValueAtTime(0.0001, t + ring);
    lp.connect(master); master.connect(musicBus); toEcho(master, echo);
    [[1, 1, 1], [2, 0.42, 0.6], [3, 0.2, 0.4], [4, 0.1, 0.3], [5, 0.05, 0.22]].forEach(([k, a, d], n) => {
      if (soft && k > 3) return;
      const o = osc(n === 0 && soft ? "triangle" : "sine", f * k * (n ? 1.0008 : 1)), g = ctx.createGain(), life = ring * d + 0.08;
      g.gain.setValueAtTime(a, t); g.gain.exponentialRampToValueAtTime(0.0001, t + life); o.connect(g); g.connect(lp); o.start(t); o.stop(t + life + 0.05);
    });
    if (!soft) noise(musicBus, t, 0.03, vol * 0.1, f * 3, 0.9);   // the hammer
  };
  // ---- instruments (music) ----
  const I = {
    piano(f, t, len, vol) { pianoNote(f, t, len, vol * LV.piano, 0, false); },
    softpiano(f, t, len, vol) { pianoNote(f, t, len, vol * LV.softpiano, 0.45, true); },   // gentle, rounder, with a soft echo
    pluck(f, t, len, vol) {   // lute / harp: bright, dies away fast
      filtered(musicBus, [osc("triangle", f), osc("sine", f * 2)], t, len, vol, f * 7, f * 1.4, 0.003, 0.0001);
    },
    flute(f, t, len, vol) {   // soft, breathy, a little vibrato
      const o = osc("sine", f), lfo = osc("sine", 5.2), depth = ctx.createGain();
      depth.gain.value = f * 0.007; lfo.connect(depth); depth.connect(o.frequency); lfo.start(t); lfo.stop(t + len + 0.05);
      filtered(musicBus, [o, osc("triangle", f * 2)], t, len, vol, 5000, null, Math.min(0.07, len * 0.4), 0.85);
      noise(musicBus, t, Math.min(0.2, len), vol * 0.12, f * 2, 1.2);
    },
    bell(f, t, len, vol) {   // music-box / glockenspiel: soft, ringing
      tone(musicBus, f, t, Math.max(len, 0.9), vol, "sine", null, 0.004);
      tone(musicBus, f * 2.005, t, 0.6, vol * 0.3, "sine", null, 0.004);
    },
    strings(f, t, len, vol) {   // swelling bowed pad
      filtered(musicBus, [osc("sawtooth", f, -7), osc("sawtooth", f, 7)], t, len, vol * 0.55, 1700, null, Math.min(0.14, len * 0.4), 0.9);
    },
    brass(f, t, len, vol) {   // heroic lead: saw with an opening filter
      filtered(musicBus, [osc("sawtooth", f, -4), osc("sawtooth", f, 4), osc("square", f / 2)], t, len, vol * 0.6, 500, 2600, 0.025, 0.9);
    },
    bass(f, t, len, vol) {
      filtered(musicBus, [osc("sawtooth", f), osc("sine", f)], t, len, vol, 650, 300, 0.008, 0.6);
    },
    kick(t, v = 0.7) { tone(musicBus, 150, t, 0.14, v, "sine", 42); noise(musicBus, t, 0.02, v * 0.3, 3000, 1); },
    snare(t, v = 0.4) { noise(musicBus, t, 0.15, v, 1900, 0.7); tone(musicBus, 190, t, 0.08, v * 0.5, "triangle", 120); },
    hat(t, v = 0.08, open = false) { noise(musicBus, t, open ? 0.14 : 0.04, v, 8000, 1, "highpass"); },
    tom(t, f, v = 0.5) { tone(musicBus, f, t, 0.28, v, "sine", f * 0.6); noise(musicBus, t, 0.05, v * 0.25, 500, 0.8, "lowpass"); },
    timpani(t, f, v = 0.6) { tone(musicBus, f, t, 0.55, v, "sine", f * 0.82); noise(musicBus, t, 0.08, v * 0.3, 400, 0.7, "lowpass"); },
    crash(t, v = 0.25) { noise(musicBus, t, 1.3, v, 6000, 0.6, "highpass"); },
    shaker(t, v = 0.05) { noise(musicBus, t, 0.05, v, 6500, 1, "highpass"); },
  };
  // ---- the songs (data/audio-data.js: FG.AUDIO.songs; edited in FloofStudio) ----
  // A song is chords (one per bar), a melody (steps, MIDI notes, lengths) and tracks of hits that repeat every bar.
  const songs = () => (FG.AUDIO && FG.AUDIO.songs) || {};
  const stepSecOf = song => 60 / song.bpm / 4;
  // ---- folk, tavern and fantasy instruments ----
  const vibrato = (o, f, t, len, rate = 5.5, depth = 0.008, delay = 0.25) => {   // pitch wobble that fades in
    const l = osc("sine", rate), d = ctx.createGain(); d.gain.setValueAtTime(0, t); d.gain.linearRampToValueAtTime(f * depth, t + Math.min(len * 0.6, delay + 0.2));
    l.connect(d); d.connect(o.frequency); l.start(t); l.stop(t + len + 0.1);
  };
  const dur = (len, min, max, k = 1.2) => Math.max(min, Math.min(len * k, max));
  // per-instrument loudness trims (measured with renderNote), so a banjo, a harp and a tuba are equally loud at the same volume
  const LV = { taiko: 1.9, gong: 3.3, glock: 2.5, choir: 6.5, orchhit: 1.45, piano: 2.3, softpiano: 2.6, harp: 3.1, harpsichord: 1.75, kalimba: 2.5, organ: 1.05, fiddle: 1.8, accordion: 1.4, harmonica: 1.7, whistle: 1.3, recorder: 1.3, ocarina: 1.15, panflute: 1.25, clarinet: 1.13, oboe: 1.6, bagpipes: 1.55, horn: 1.4, trumpet: 1.18, tuba: 0.74, mandolin: 0.92 };
  const folk = {
    banjo(f, t, len, v) { const d = dur(len, 0.4, 1.1); filtered(musicBus, [osc("sawtooth", f), osc("square", f * 2, 4)], t, d, v * 0.55, f * 16, f * 2.5, 0.002, 0.0001); noise(musicBus, t, 0.03, v * 0.22, 3500, 1.2); },
    guitar(f, t, len, v) { const d = dur(len, 0.7, 2.2, 1.6); filtered(musicBus, [osc("sawtooth", f), osc("triangle", f * 2, 3)], t, d, v * 0.6, f * 7, f * 1.8, 0.004, 0.0001); noise(musicBus, t, 0.025, v * 0.12, 2200, 0.8); },
    mandolin(f, t, len, v) { const d = dur(len, 0.35, 0.7); filtered(musicBus, [osc("triangle", f), osc("square", f, 9), osc("sine", f * 2)], t, d, v * 0.5, f * 12, f * 3, 0.002, 0.0001); noise(musicBus, t, 0.02, v * 0.15, 4000, 1); },
    harp(f, t, len, v) { stack(f, t, dur(len, 1, 2.8, 1.2) + 0.5, v * 0.9, [[1, 1, 1], [2, 0.35, 0.6], [3, 0.12, 0.4]], 0.15, f * 6); },
    harpsichord(f, t, len, v) { const d = dur(len, 0.4, 0.9); filtered(musicBus, [osc("sawtooth", f), osc("sawtooth", f * 2, 5)], t, d, v * 0.45, f * 14, f * 4, 0.002, 0.0001); noise(musicBus, t, 0.02, v * 0.2, 5000, 1.2); },
    kalimba(f, t, len, v) { tone(musicBus, f, t, dur(len, 0.8, 1.6), v * 0.9, "sine", null, 0.002); tone(musicBus, f * 5.4, t, 0.1, v * 0.18, "sine", null, 0.001); },
    fiddle(f, t, len, v) { const a = osc("sawtooth", f), b = osc("sawtooth", f, 6); vibrato(a, f, t, len, 5.8, 0.009); vibrato(b, f, t, len, 5.8, 0.009); filtered(musicBus, [a, b], t, len, v * 0.5, f * 5, null, Math.min(0.08, len * 0.4), 0.95); noise(musicBus, t, Math.min(len, 0.3), v * 0.05, f * 3, 1.5); },
    accordion(f, t, len, v) { filtered(musicBus, [osc("sawtooth", f, -9), osc("sawtooth", f, 9), osc("square", f * 2, 0)], t, len, v * 0.4, f * 5, null, Math.min(0.04, len * 0.3), 1); },
    harmonica(f, t, len, v) { const a = osc("sawtooth", f, -12), b = osc("sawtooth", f, 12); vibrato(a, f, t, len, 6.2, 0.006, 0.3); vibrato(b, f, t, len, 6.2, 0.006, 0.3); filtered(musicBus, [a, b, osc("square", f)], t, len, v * 0.4, f * 5, null, Math.min(0.035, len * 0.3), 0.95); },
    organ(f, t, len, v) { filtered(musicBus, [osc("sine", f), osc("sine", f * 2), osc("sine", f * 3, 2), osc("sine", f / 2)], t, len, v * 0.4, f * 6, null, 0.02, 1); },
    whistle(f, t, len, v) { const o = osc("sine", f); vibrato(o, f, t, len, 5.4, 0.006, 0.3); filtered(musicBus, [o, osc("sine", f * 2)], t, len, v * 0.45, f * 4, null, Math.min(0.06, len * 0.4), 0.9); noise(musicBus, t, Math.min(len, 0.4), v * 0.1, f * 2, 2); },
    recorder(f, t, len, v) { filtered(musicBus, [osc("triangle", f), osc("sine", f * 2)], t, len, v * 0.5, f * 5, null, Math.min(0.045, len * 0.4), 0.9); noise(musicBus, t, Math.min(len, 0.3), v * 0.08, f * 2, 1.5); },
    ocarina(f, t, len, v) { const o = osc("sine", f); vibrato(o, f, t, len, 5, 0.005, 0.4); filtered(musicBus, [o, osc("sine", f * 2)], t, len, v * 0.5, f * 3, null, Math.min(0.06, len * 0.4), 0.92); },
    panflute(f, t, len, v) { filtered(musicBus, [osc("sine", f), osc("triangle", f)], t, len, v * 0.4, f * 4, null, Math.min(0.08, len * 0.4), 0.9); noise(musicBus, t, Math.min(len, 0.5), v * 0.22, f, 8); },
    clarinet(f, t, len, v) { filtered(musicBus, [osc("square", f), osc("sine", f * 3)], t, len, v * 0.4, f * 4.5, null, Math.min(0.045, len * 0.4), 1); },
    oboe(f, t, len, v) { const o = osc("sawtooth", f); vibrato(o, f, t, len, 5.6, 0.005); filtered(musicBus, [o, osc("square", f, 5)], t, len, v * 0.35, f * 8, null, Math.min(0.04, len * 0.4), 0.95); },
    bagpipes(f, t, len, v) { filtered(musicBus, [osc("sawtooth", f), osc("sawtooth", f * 1.003), osc("square", f / 2)], t, len, v * 0.35, f * 9, null, Math.min(0.03, len * 0.3), 1); },
    horn(f, t, len, v) { filtered(musicBus, [osc("sawtooth", f), osc("sawtooth", f, 3)], t, len, v * 0.55, f * 2.6, f * 4.5, Math.min(0.09, len * 0.4), 0.95); },
    trumpet(f, t, len, v) { filtered(musicBus, [osc("sawtooth", f), osc("square", f, 4)], t, len, v * 0.45, f * 3, f * 9, Math.min(0.03, len * 0.3), 0.95); },
    tuba(f, t, len, v) { filtered(musicBus, [osc("sawtooth", f), osc("sine", f)], t, len, v * 0.7, f * 2.2, null, Math.min(0.05, len * 0.3), 0.95); },
    // cinematic / battle instruments (also good in songs): low note = bigger
    taiko(f, t, len, v) {   // a huge drum: a deep thud that drops in pitch, a skin slap and a short boom underneath
      tone(musicBus, f * 1.6, t, 0.5, v * 0.9, "sine", f * 0.7, 0.002); tone(musicBus, f, t, 0.75, v * 0.8, "sine", f * 0.55, 0.002);
      noise(musicBus, t, 0.06, v * 0.45, 900, 0.7, "lowpass"); noise(musicBus, t, 0.025, v * 0.22, 2500, 1);
    },
    gong(f, t, len, v) {   // a long metallic shimmer: inharmonic partials that bloom and fade slowly
      const ring = dur(len, 1.6, 4, 2);
      [[1, 1], [1.48, 0.55], [2.13, 0.4], [2.69, 0.3], [3.31, 0.22], [4.2, 0.12]].forEach(([k, a], i) => tone(musicBus, f * k, t, ring * (1 - i * 0.1), v * a * 0.35, "sine", f * k * 0.995, 0.02 + i * 0.01));
      noise(musicBus, t, ring * 0.6, v * 0.06, f * 6, 2);
    },
    glock(f, t, len, v) {   // glockenspiel / celesta: a hard bright "ting"
      tone(musicBus, f, t, dur(len, 0.7, 1.5), v * 0.8, "sine", null, 0.001); tone(musicBus, f * 2.76, t, 0.25, v * 0.35, "sine", null, 0.001); tone(musicBus, f * 5.4, t, 0.08, v * 0.2, "sine", null, 0.001);
    },
    choir(f, t, len, v) {   // "aah": detuned saws through two vowel formants, swelling in
      const src = [osc("sawtooth", f, -8), osc("sawtooth", f, 8), osc("sawtooth", f * 2, 3)], g = ctx.createGain(), sum = ctx.createGain(); sum.gain.value = 1;
      src.forEach(o => o.connect(sum));
      const a = Math.min(0.25, len * 0.45);
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v * 0.5, t + a); g.gain.setValueAtTime(v * 0.5, t + Math.max(a, len * 0.8)); g.gain.exponentialRampToValueAtTime(0.0001, t + len + 0.3);
      for (const [fq, q] of [[750, 6], [1150, 7], [2600, 9]]) { const bp = ctx.createBiquadFilter(); bp.type = "bandpass"; bp.frequency.value = fq; bp.Q.value = q; sum.connect(bp); bp.connect(g); }
      g.connect(musicBus); toEcho(g, 0.2); src.forEach(o => { o.start(t); o.stop(t + len + 0.4); });
    },
    orchhit(f, t, len, v) {   // orchestra hit: brass + strings + timpani all at once, short and huge
      const d = dur(len, 0.25, 0.6, 1);
      filtered(musicBus, [osc("sawtooth", f, -6), osc("sawtooth", f, 6), osc("sawtooth", f * 1.5), osc("sawtooth", f * 2, 4)], t, d, v * 0.5, f * 10, f * 2, 0.004, 0.0001);
      tone(musicBus, f / 2, t, 0.5, v * 0.6, "sine", f * 0.35, 0.002); noise(musicBus, t, 0.08, v * 0.25, 1500, 0.6);
    },
    // extra percussion for drum tracks
    tambourine(t, v = 0.2) { noise(musicBus, t, 0.14, v, 7500, 1, "highpass"); noise(musicBus, t + 0.02, 0.1, v * 0.6, 9000, 2, "bandpass"); },
    clap(t, v = 0.3) { for (const d of [0, 0.012, 0.026]) noise(musicBus, t + d, 0.09, v, 1500, 1.2); },
    cowbell(t, v = 0.25) { tone(musicBus, 540, t, 0.22, v * 0.5, "square", null, 0.002); tone(musicBus, 810, t, 0.2, v * 0.4, "square", null, 0.002); },
  };
  // a few harmonics that die away at different speeds (the high ones first) through a low-pass that closes: harps, bells, pianos
  function stack(f, t, ring, vol, parts, echo, cutoff) {
    const master = ctx.createGain(), lp = ctx.createBiquadFilter();
    lp.type = "lowpass"; lp.frequency.setValueAtTime(cutoff, t); lp.frequency.exponentialRampToValueAtTime(Math.max(300, f * 1.6), t + ring); lp.Q.value = 0.5;
    master.gain.setValueAtTime(0.0001, t); master.gain.linearRampToValueAtTime(vol * 0.8, t + 0.004); master.gain.exponentialRampToValueAtTime(0.0001, t + ring);
    lp.connect(master); master.connect(musicBus); toEcho(master, echo);
    parts.forEach(([k, a, d]) => { const o = osc("sine", f * k), g = ctx.createGain(), life = ring * d + 0.08; g.gain.setValueAtTime(a, t); g.gain.exponentialRampToValueAtTime(0.0001, t + life); o.connect(g); g.connect(lp); o.start(t); o.stop(t + life + 0.05); });
  }
  for (const [id, fn] of Object.entries(folk)) I[id] = (...a) => { if (["tambourine", "clap", "cowbell"].includes(id)) return fn(...a); const [f, t, len, v] = a; return fn(f, t, len, v * (LV[id] ?? 1)); };

  // instruments you make in FloofStudio (FG.AUDIO.instruments): oscillators -> low-pass filter -> envelope, like the built-in ones
  const custom = id => {
    const d = FG.AUDIO && FG.AUDIO.instruments && FG.AUDIO.instruments[id];
    if (!d) return null;
    return (f, t, len, vol) => {
      const o = (d.osc && d.osc.length ? d.osc : [{ wave: "sawtooth" }]).map(x => osc(x.wave || "sawtooth", f * (x.mult || 1), x.detune || 0));
      const g = filtered(musicBus, o, t, len, vol * (d.vol ?? 1), Math.max(120, f * (d.cutoffMul ?? 8)), d.toMul ? Math.max(120, f * d.toMul) : null, d.attack ?? 0.01, d.hold ?? 0.8);
      toEcho(g, d.echo);
      if (d.noise) noise(musicBus, t, Math.min(0.2, len), vol * d.noise, f * 2, 1.2);
    };
  };
  const instOf = id => I[id] || custom(id);
  const DRUMS = { kick: (t, v) => I.kick(t, v), snare: (t, v) => I.snare(t, v), crash: (t, v) => I.crash(t, v), shaker: (t, v) => I.shaker(t, v) };
  // a drum track's notes pick the piece by pitch (General MIDI numbers): 36 kick, 38 snare, 42 hat, 46 open hat, 49 crash, 70 shaker, toms 41-50
  const playDrum = (m, t, v) => { if (m === 36) I.kick(t, v); else if (m === 38 || m === 40) I.snare(t, v); else if (m === 42 || m === 44) I.hat(t, v, false); else if (m === 46) I.hat(t, v, true); else if (m === 49 || m === 57) I.crash(t, v); else if (m === 54) I.tambourine(t, v); else if (m === 39) I.clap(t, v); else if (m === 56) I.cowbell(t, v); else if (m === 70 || m === 69) I.shaker(t, v); else if (m >= 41 && m <= 50) I.tom(t, hz(m), v); };
  const playStep = (song, s, t, bar, k) => {
    const [root, minor] = song.chords[bar], sec = stepSecOf(song);
    if (echoDelay && s === 0) echoDelay.delayTime.setTargetAtTime(Math.max(0.15, Math.min(0.7, sec * 3)), ctx.currentTime, 0.05);   // the echo repeats on a dotted eighth: in time with the song
    const third = root + (minor ? 3 : 4), fifth = root + 7;
    (song.tracks || []).forEach((track, ti) => {
      if (track.mute || (A.solo !== null && A.solo !== undefined && A.solo !== ti)) return;
      for (const n of track.notes || []) {   // piano-roll notes: [step, MIDI note, length in steps, velocity (default 1)]
        if (n[0] !== s) continue;
        const v = track.vol * (n[3] ?? 1);
        if (track.inst === "drums") playDrum(n[1], t, v);
        else if (track.inst === "timpani" || track.inst === "tom") I[track.inst](t, hz(n[1]), v);
        else { const f = instOf(track.inst); if (f) f(hz(n[1]), t, sec * n[2], v); }
      }
      for (const hit of track.hits || []) {
        if (hit.k !== k) continue;
        if (hit.bars && !(hit.bars.at || []).includes(bar % hit.bars.every)) continue;
        const vol = hit.vol ?? track.vol, off = hit.off || 0;
        const notes = (hit.tone === "chord" ? [root, third, fifth] : hit.tone === "third" ? [third] : hit.tone === "fifth" ? [fifth] : [root]).map(n => n + off);
        if (DRUMS[track.inst]) DRUMS[track.inst](t, vol);
        else if (track.inst === "hat") I.hat(t, vol, !!hit.open);
        else if (track.inst === "timpani" || track.inst === "tom") I[track.inst](t, hz(notes[0]), vol);
        else { const f = instOf(track.inst); if (f) for (const n of notes) f(hz(n), t, sec * (hit.len ?? track.len ?? 1), vol); }
      }
    });
    if (!song.melodyMute && (A.solo === null || A.solo === undefined || A.solo === "melody")) for (const [at, m, len, vel] of song.melody || []) if (at === s) for (const v of song.melodyVoices || []) { const f = instOf(v.inst); if (f) f(hz(m + (v.off || 0)), t, sec * len * 0.97, v.vol * (vel ?? 1)); }
  };

  const schedule = () => {
    const song = songs()[current];
    if (!song || !ctx || !song.chords || !song.chords.length) return;
    const total = song.chords.length * song.barSteps;
    while (nextTime < ctx.currentTime + 0.4) {
      step %= total;
      try { playStep(song, step, Math.max(nextTime, ctx.currentTime), Math.floor(step / song.barSteps), step % song.barSteps); } catch (e) { /* a bad edit must never stop the game */ }
      nextTime += stepSecOf(song);
      step = (step + 1) % total;
    }
  };

  // ---- sound effects (data/audio-data.js: FG.AUDIO.sfx; edited in FloofStudio) ----
  // Jello's rats: a squeak is a sine chirp with a fast wobble (a rodent's trill). Layer fields (data/audio-data.js):
  //   squeak:      n chirps, f start Hz, up (end / start; below 1 falls: a scared "eek"), step (each chirp's pitch × this), gap s, len s, vol, wob Hz
  //   squeakSwarm: n squeaks scattered over `spread` s (more at the start), lo..hi Hz, vol, fade (0..1, how much quieter the last ones are)
  const chirp = (t, a, b, v, len = 0.09, wob = 38) => { const o = osc("sine", a), lfo = osc("sine", wob), d = ctx.createGain(); d.gain.value = a * 0.06; lfo.connect(d); d.connect(o.frequency);
    const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    o.frequency.setValueAtTime(a, t); o.frequency.exponentialRampToValueAtTime(b, t + len * 0.9); o.connect(g); g.connect(sfxBus);
    o.start(t); o.stop(t + len + 0.03); lfo.start(t); lfo.stop(t + len + 0.03); };
  const squeak = (L = {}, t0 = ctx.currentTime) => {
    const n = L.n ?? 2, f = (L.f ?? 1500) * pk, up = L.up ?? 1.67, step = L.step ?? 1.2, gap = L.gap ?? 0.1, v = L.vol ?? 0.3, t = t0 + (L.at || 0);
    for (let i = 0; i < n; i++) { const a = f * Math.pow(step, i); chirp(t + i * gap, a, a * up, v * (1 - 0.13 * i), L.len ?? 0.09, L.wob ?? 38); }
  };
  const squeakSwarm = (L = {}, t0 = ctx.currentTime) => {
    const n = L.n ?? 26, spread = L.spread ?? 1.9, lo = L.lo ?? 1200, hi = L.hi ?? 2100, fade = L.fade ?? 0.73, t = t0 + (L.at || 0);
    for (let i = 0; i < n; i++) {
      const at = Math.pow(Math.random(), 0.8) * spread, f0 = (lo + Math.random() * (hi - lo)) * pk, v = (L.vol ?? 0.2) * (1 - fade * at / spread) * (0.6 + Math.random() * 0.4);
      chirp(t + at, f0, f0 * (L.up ?? 1.5 + Math.random() * 0.6), v, L.len ?? 0.09, 30 + Math.random() * 20);
    } };
  const sfxList = () => (FG.AUDIO && FG.AUDIO.sfx) || {};
  // ---- richer building blocks for sound effects (retro RPG style: instruments, FM bells, bloops, wobbling noise) ----
  let pk = 1;   // this play's pitch factor (a sound's `vary` nudges every play a little, so repeated hits never sound identical)
  let instBus = null;   // music instruments played as sound effects go through here into the sound-effect bus
  const busFor = () => { if (!instBus || instBus.context !== ctx) { instBus = ctx.createGain(); instBus.gain.value = 0.45; instBus.connect(sfxBus); } return instBus; };
  // a music instrument (timpani, strings, brass, bell, harp …) as a sound effect: notes together, or one after another with `gap` (a strum)
  const instNote = (L, t0) => {
    const id = L.inst || "bell", notes = [].concat(L.notes || L.note || 60), t = t0 + (L.at || 0), shift = 12 * Math.log2(pk), saved = musicBus;
    musicBus = busFor();
    try {
      notes.forEach((m, i) => {
        const tt = t + i * (L.gap || 0), mm = m + shift, v = L.vol ?? 0.3, len = L.len ?? 0.4;
        if (id === "drums") playDrum(Math.round(mm), tt, v);
        else if (id === "timpani" || id === "tom") I[id](tt, hz(mm), v);
        else if (["kick", "snare", "crash", "shaker", "hat", "tambourine", "clap", "cowbell"].includes(id)) I[id](tt, v);
        else { const f = instOf(id); if (f) f(hz(mm), tt, len, v); }
      });
    } finally { musicBus = saved; }
  };
  // FM: a sine whose pitch is wobbled by another sine; the wobble dies away fast, so it starts bright and metallic and ends pure (bells, chimes, magic)
  const fm = (L, t0) => {
    const t = t0 + (L.at || 0), f = (L.note !== undefined ? hz(L.note) : L.f || 880) * pk, len = L.len || 0.4, ratio = L.ratio ?? 2.0, index = L.index ?? 3;
    const car = osc(L.wave || "sine", f), mod = osc("sine", Math.min(18000, f * ratio)), depth = ctx.createGain(), g = ctx.createGain();
    depth.gain.setValueAtTime(f * index, t); depth.gain.exponentialRampToValueAtTime(Math.max(1, f * index * 0.02), t + len * (L.bright ?? 0.35));
    mod.connect(depth); depth.connect(car.frequency);
    if (L.to) { car.frequency.setValueAtTime(f, t); car.frequency.exponentialRampToValueAtTime(L.to * pk, t + len); mod.frequency.setValueAtTime(f * ratio, t); mod.frequency.exponentialRampToValueAtTime(Math.min(18000, L.to * pk * ratio), t + len); }
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(L.vol ?? 0.3, t + (L.attack ?? 0.003)); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    car.connect(g); g.connect(sfxBus); car.start(t); mod.start(t); car.stop(t + len + 0.05); mod.stop(t + len + 0.05);
  };
  // bubbles: little "bloop" drops (a sine that jumps up in pitch as it dies), scattered over `spread` seconds: the retro sound of water
  const bubbles = (L, t0) => {
    const n = L.n ?? 5, spread = L.spread ?? 0.3, lo = L.lo ?? 500, hi = L.hi ?? 1400, rise = L.rise ?? 1.9, len = L.len ?? 0.07, fade = L.fade ?? 0.5;
    for (let i = 0; i < n; i++) {
      const u = n > 1 ? i / (n - 1) : 0, t = t0 + (L.at || 0) + spread * (Math.pow(Math.random(), 0.8) * 0.85 + u * 0.15), f = (lo + (hi - lo) * Math.random()) * pk;
      tone(sfxBus, f, t, len * (0.7 + Math.random() * 0.6), (L.vol ?? 0.2) * (1 - fade * u) * (0.7 + Math.random() * 0.3), "sine", f * rise, 0.002);
    }
  };
  // noise that can swell in (attack) and whose filter can wobble (lfo / lfoDepth): whooshes, gurgles, rumbles, rain
  const noiseLayer = (L, t0) => {
    const t = t0 + (L.at || 0), len = L.len || 0.1, vol = L.vol ?? 0.3;
    if (!L.attack && !L.lfo) return noise(sfxBus, t, len, vol, (L.freq ?? 2000) * pk, L.q ?? 0.8, L.filter || "bandpass", L.sweep ? L.sweep * pk : null);
    const s = ctx.createBufferSource(); s.buffer = noiseBuf; s.loop = true;
    const f = ctx.createBiquadFilter(); f.type = L.filter || "bandpass"; f.frequency.setValueAtTime((L.freq ?? 2000) * pk, t); f.Q.value = L.q ?? 0.8;
    if (L.sweep) f.frequency.exponentialRampToValueAtTime(L.sweep * pk, t + len);
    let lfo = null; if (L.lfo) { lfo = osc("sine", L.lfo); const d = ctx.createGain(); d.gain.value = L.lfoDepth ?? (L.freq ?? 2000) * 0.4; lfo.connect(d); d.connect(f.frequency); lfo.start(t); lfo.stop(t + len + 0.05); }
    const g = ctx.createGain(), a = Math.min(L.attack || 0.003, len * 0.9);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    s.connect(f); f.connect(g); g.connect(sfxBus); s.start(t, Math.random() * 0.5); s.stop(t + len + 0.05);
  };
  // thump: the punch of an impact, a sine that starts high and drops fast (like a kick drum), then rings out low
  const thump = (L, t0) => {
    const t = t0 + (L.at || 0), len = L.len ?? 0.25, f = (L.f ?? 150) * pk, to = (L.to ?? 45) * pk, drop = Math.min(L.drop ?? 0.045, len * 0.9);
    const o = osc("sine", f), g = ctx.createGain();
    o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + drop);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(L.vol ?? 0.8, t + 0.002); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    o.connect(g); g.connect(sfxBus); o.start(t); o.stop(t + len + 0.05);
  };
  // crackle: `n` tiny noise ticks scattered over `spread` seconds (fire crackle, flying debris, electric sparks)
  const crackle = (L, t0) => {
    const n = L.n ?? 6, spread = L.spread ?? 0.2, fade = L.fade ?? 0.6;
    for (let i = 0; i < n; i++) {
      const u = n > 1 ? i / (n - 1) : 0, t = t0 + (L.at || 0) + spread * Math.random();
      noise(sfxBus, t, (L.len ?? 0.014) * (0.6 + Math.random() * 0.8), (L.vol ?? 0.25) * (1 - fade * u) * (0.6 + Math.random() * 0.4),
        (L.freq ?? 3000) * pk * (0.7 + Math.random() * 0.6), L.q ?? 1, L.filter || "bandpass");
    }
  };
  // drive: any layer with `drive` (0 to 1) goes through a saturator first: grit, crunch, punch (0.3 warm, 0.6 crunchy, 1 fuzzy)
  const curves = {};
  const driveInto = (bus, amount) => {
    // tanh(k x) / k: quiet parts pass at about their own level, loud peaks round off into grit (so `vol` still sets the loudness)
    const k = 1 + amount * 12, key = Math.round(amount * 100);
    if (!curves[key]) { const c = new Float32Array(1024); for (let i = 0; i < c.length; i++) c[i] = Math.tanh(k * (i / 511.5 - 1)) / k; curves[key] = c; }
    const sh = ctx.createWaveShaper(), g = ctx.createGain();
    sh.curve = curves[key]; sh.oversample = "2x"; g.gain.value = 1 + amount * 1.5;   // a little make-up gain for what the rounding took off
    sh.connect(g); g.connect(bus);   // (freed by the browser once the layer's sources stop)
    return sh;
  };
  // the music steps back for a moment (big hits), then comes back
  const duck = (secs, t) => { if (!secs || !musicBus) return; const gn = musicBus.gain, base = musicBus.base ?? VOL.music; gn.cancelScheduledValues(t); gn.setValueAtTime(gn.value, t); gn.linearRampToValueAtTime(base * 0.2, t + 0.03); gn.setValueAtTime(base * 0.2, t + secs); gn.linearRampToValueAtTime(base, t + secs + 0.45); };
  const LAYER = {
    tone: (L, t0) => tone(sfxBus, (L.note !== undefined ? hz(L.note) : L.f) * pk, t0 + (L.at || 0), L.len, L.vol, L.wave || "square", L.to ? L.to * pk : null, L.attack ?? 0.005),
    noise: noiseLayer,
    run: (L, t0) => (L.notes || []).forEach((m, i) => tone(sfxBus, hz(m) * pk, t0 + (L.at || 0) + i * L.gap, L.len ?? 0.16, L.vol, L.wave || "triangle")),
    note: instNote, fm, bubbles,
    play: (L, t0) => playSfx(L.name, t0 + (L.at || 0), 12 * Math.log2(pk)),   // scheduled on the audio clock (exact, and right in offline renders)
    squeak, squeakSwarm, thump, crackle,
  };
  // pitch: semitones up for this play (Jello's chained rat explosions climb)
  const playSfx = (name, t0 = ctx.currentTime, pitch = 0) => {
    const snd = sfxList()[name];
    if (!snd) return;
    const keep = pk; pk = (snd.vary ? Math.pow(2, (Math.random() * 2 - 1) * snd.vary / 12) : 1) * Math.pow(2, (pitch || 0) / 12);
    try {
      for (const L of snd.layers || []) {
        if (!LAYER[L.type]) continue;
        const bus = sfxBus;
        if (L.drive > 0) sfxBus = driveInto(bus, Math.min(1, L.drive));
        try { LAYER[L.type](L, t0); } finally { sfxBus = bus; }
      }
      if (snd.duck) duck(snd.duck, t0);
    }
    finally { pk = keep; }
  };

  const A = FG.audio = {
    unlock: start,
    // opt.pitch: semitones up (a combo that climbs)
    play(name, opt) {
      if (muted || !level.sfx || !start() || !sfxList()[name]) return;
      const now = performance.now();
      if (now - (last[name] || 0) < 60) return;   // an area attack must not stack the same sound ten times
      last[name] = now;
      try { playSfx(name, undefined, opt && opt.pitch); } catch (e) { /* a sound must never break the game */ }
    },
    music(name) {
      wanted = name;
      if (!ctx || name === current) return;
      current = name; step = 0; clearInterval(timer);
      if (!name || !songs()[name]) { current = null; return; }
      nextTime = ctx.currentTime + 0.1;
      timer = setInterval(schedule, 100);
      schedule();
    },
    toggle() {
      muted = !muted;
      localStorage.setItem(KEY, muted ? "1" : "0");
      if (master) master.gain.value = muted ? 0 : VOL.master;
      if (!muted) start();
      return !muted;
    },
    get muted() { return muted; },
    level: which => level[which],
    setLevel(which, v) {
      if (!(which in level)) return;
      level[which] = Math.max(0, Math.min(1, +v || 0));
      localStorage.setItem(LEVEL_KEY, JSON.stringify(level));
      const bus = which === "music" ? musicBus : sfxBus;
      if (bus && ctx) { bus.base = gainOf(which); bus.gain.cancelScheduledValues(ctx.currentTime); bus.gain.setValueAtTime(bus.base, ctx.currentTime); }
    },
    get songs() { return Object.keys(songs()); }, get sfx() { return Object.keys(sfxList()); },
    // for FloofStudio: hear one note of an instrument, and ask where the music is
    solo: null,   // FloofStudio: a track index (or "melody") to hear alone
    note(inst, midi, seconds = 0.5, vol = 0.3) { if (!start()) return; const t = ctx.currentTime + 0.02; if (inst === "drums") playDrum(midi, t, vol); else if (inst === "timpani" || inst === "tom") I[inst](t, hz(midi), vol); else if (["kick", "snare", "crash", "shaker", "hat"].includes(inst)) I[inst](t, vol); else { const f = instOf(inst); if (f) f(hz(midi), t, seconds, vol); } },
    position() { const song = songs()[current]; return song ? { song: current, step, total: song.chords.length * song.barSteps, nextTime, now: ctx ? ctx.currentTime : 0, stepSec: stepSecOf(song) } : null; },
    // renders one note into an array of samples (FloofStudio's loudness check); never touches the live sound
    async renderNote(id, midi, len = 0.5, vol = 0.3, secs = 2.5) {
      const saved = [ctx, musicBus, echoIn, echoDelay, noiseBuf], rate = 22050, oc = new OfflineAudioContext(1, Math.floor(rate * secs), rate);
      try {
        ctx = oc; musicBus = oc.createGain(); musicBus.connect(oc.destination); ({ echoIn, echoDelay } = buildEcho(oc, musicBus));
        noiseBuf = oc.createBuffer(1, rate, rate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
        if (id === "drums") playDrum(midi, 0.02, vol); else { const f = instOf(id); if (f) f(hz(midi), 0.02, len, vol); }
        const buf = await oc.startRendering(); return buf.getChannelData(0);
      } finally { [ctx, musicBus, echoIn, echoDelay, noiseBuf] = saved; }
    },
    // renders one sound effect into samples (FloofStudio's loudness check, the tests, exporting a preview); never touches the live sound
    // `name` can also be a list of [name, seconds] (an effect's whole soundtrack); live: true goes through the game's limiter, as heard in a fight
    async renderSfx(name, secs = 2.5, rate = 44100, live = false) {
      const saved = [ctx, musicBus, sfxBus, echoIn, echoDelay, noiseBuf, instBus], oc = new OfflineAudioContext(1, Math.floor(rate * secs), rate);
      try {
        ctx = oc; const dest = live ? buildMaster(oc).master : oc.destination;
        sfxBus = oc.createGain(); sfxBus.gain.value = VOL.sfx; sfxBus.connect(dest); musicBus = oc.createGain(); musicBus.gain.value = VOL.music; musicBus.connect(dest);
        ({ echoIn, echoDelay } = buildEcho(oc, musicBus)); instBus = null;
        noiseBuf = oc.createBuffer(1, rate, rate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
        for (const [n, at] of Array.isArray(name) ? name : [[name, 0]]) playSfx(n, 0.01 + at);
        const buf = await oc.startRendering(); return buf.getChannelData(0);
      } finally { [ctx, musicBus, sfxBus, echoIn, echoDelay, noiseBuf, instBus] = saved; }
    },
    studioOn() { muted = false; start(); if (master) master.gain.value = VOL.master; },   // FloofStudio: previews are always audible (not saved as a setting)
    stopMusic() { A.music(null); wanted = null; },
    _tap: () => { start(); return { ctx, master: out }; },   // for tests
  };

  // first click or key press unlocks the audio and starts whatever music was asked for
  if (!FG.IN_STUDIO) {   // FloofStudio starts audio only when you press Play, never on a random click or key
    addEventListener("pointerdown", start, { once: true });
    addEventListener("keydown", start, { once: true });
  }

  // every button gets a click sound (FloofStudio sets FG.IN_STUDIO and has no sounds on its own buttons)
  if (!FG.IN_STUDIO) {
    document.addEventListener("click", e => {
      if (e.target.closest("#mute-btn, #options-btn, #options-panel, .opt-proxy")) return;
      const b = e.target.closest("button, .ccard, .chip, .enc");
      if (b && !b.disabled) A.play("click");
    });

    // the mute button, in the corner of every screen
    const btn = document.createElement("button");
    btn.id = "mute-btn"; btn.type = "button";
    const label = () => { btn.innerHTML = FG.icon(muted ? "muted" : "sound"); btn.classList.toggle("muted", muted); btn.title = muted ? "Sound off (click to turn on)" : "Sound on (click to mute)"; };
    btn.onclick = () => { A.toggle(); label(); document.dispatchEvent(new Event("fg-mute")); };   // (the phone board's own Sound button listens)
    label();
    document.body.appendChild(btn);

    // the Options button next to it: a small panel with a music slider and a sound-effects slider
    const opt = document.createElement("button");
    opt.id = "options-btn"; opt.type = "button"; opt.innerHTML = FG.icon("options"); opt.title = "Options";
    const panel = document.createElement("div");
    panel.id = "options-panel"; panel.hidden = true;
    const row = (which, name) => `<label class="opt-row"><span>${name}</span><input type="range" min="0" max="100" step="1" data-level="${which}" value="${Math.round(level[which] * 100)}"><b data-pct="${which}">${Math.round(level[which] * 100)}%</b></label>`;
    panel.innerHTML = `<div class="opt-title">Options</div>${row("music", "Music")}${row("sfx", "Sound effects")}`;
    panel.addEventListener("input", e => {
      const which = e.target.dataset && e.target.dataset.level; if (!which) return;
      A.setLevel(which, e.target.value / 100);
      panel.querySelector(`[data-pct="${which}"]`).textContent = `${e.target.value}%`;
    });
    panel.addEventListener("change", e => { if (e.target.dataset && e.target.dataset.level === "sfx") A.play("click"); });   // hear the new loudness
    opt.onclick = () => { panel.style.cssText = ""; panel.hidden = !panel.hidden; opt.classList.toggle("on", !panel.hidden); };
    document.addEventListener("pointerdown", e => { if (!panel.hidden && !e.target.closest("#options-panel, #options-btn, .opt-proxy")) { panel.hidden = true; opt.classList.remove("on"); } });
    document.addEventListener("keydown", e => { if (e.key === "Escape" && !panel.hidden) { panel.hidden = true; opt.classList.remove("on"); } });
    document.body.appendChild(opt); document.body.appendChild(panel);
  }
})();
