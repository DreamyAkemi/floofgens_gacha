// Sound for the whole game, made in the browser with the Web Audio API: no audio files.
// FG.audio.play("hitPhys")  one-shot sound effects (names in SFX below)
// FG.audio.music("battle")  looping background music (names in SONGS below); music(null) stops it
// FG.audio.toggle()         mute / unmute (remembered in localStorage)
// Browsers only allow sound after a click or key press, so the engine starts on the first one.
// All melodies, chords and sounds here are original, written for this game.
(() => {
  const KEY = "floofquest-muted";
  const VOL = { master: 0.9, sfx: 0.6, music: 0.3 };   // the three loudness knobs
  let ctx = null, master = null, sfxBus = null, musicBus = null, noiseBuf = null;
  let muted = localStorage.getItem(KEY) === "1";
  const last = {};
  let current = null, wanted = null, timer = null, nextTime = 0, step = 0;

  const hz = m => 440 * Math.pow(2, (m - 69) / 12);

  const start = () => {
    if (ctx) { if (ctx.state === "suspended") ctx.resume(); return ctx; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain(); master.gain.value = muted ? 0 : VOL.master;
    const comp = ctx.createDynamicsCompressor();   // keeps loud moments from clipping
    comp.threshold.value = -16; comp.ratio.value = 4;
    master.connect(comp); comp.connect(ctx.destination);
    sfxBus = ctx.createGain(); sfxBus.gain.value = VOL.sfx; sfxBus.connect(master);
    musicBus = ctx.createGain(); musicBus.gain.value = VOL.music; musicBus.connect(master);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    if (wanted) A.music(wanted);
    return ctx;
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
  };
  const osc = (type, f, detune = 0) => { const o = ctx.createOscillator(); o.type = type; o.frequency.value = f; o.detune.value = detune; return o; };

  // ---- instruments (music) ----
  const I = {
    pluck(f, t, len, vol) {   // lute / harp: bright, dies away fast
      filtered(musicBus, [osc("triangle", f), osc("sine", f * 2)], t, len, vol, f * 7, f * 1.4, 0.003, 0.0001);
    },
    flute(f, t, len, vol) {   // soft, breathy, a little vibrato
      const o = osc("sine", f), lfo = osc("sine", 5.2), depth = ctx.createGain();
      depth.gain.value = f * 0.007; lfo.connect(depth); depth.connect(o.frequency); lfo.start(t); lfo.stop(t + len + 0.05);
      filtered(musicBus, [o, osc("triangle", f * 2)], t, len, vol, 5000, null, Math.min(0.07, len * 0.4), 0.85);
      noise(musicBus, t, Math.min(0.2, len), vol * 0.12, f * 2, 1.2);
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
  const chord = (root, minor) => [root, root + (minor ? 3 : 4), root + 7];
  const playMelody = (song, s, t, play) => {
    for (const [at, m, len] of song.melody) if (at === s) play(hz(m), t, song.stepSec * len * 0.97);
  };

  // ---- the songs ----
  // stepSec: length of one step; barSteps: steps per bar; chords: [bass root (MIDI), minor?] per bar;
  // melody: [step, MIDI note, length in steps]; play(s, t, bar, k): schedules everything at step s
  const SONGS = {
    // title screen: a chill tavern jig in D major (6/8), lute, flute and a soft hand drum
    home: {
      stepSec: 0.19, barSteps: 12,
      chords: [[50, 0], [47, 1], [43, 0], [45, 0], [50, 0], [47, 1], [43, 0], [45, 0], [43, 0], [50, 0], [40, 1], [45, 0], [43, 0], [50, 0], [45, 0], [50, 0]],
      melody: [
        [0, 78, 3], [3, 76, 3], [6, 74, 3], [9, 76, 3], [12, 78, 6], [18, 81, 3], [21, 78, 3], [24, 79, 3], [27, 78, 3], [30, 76, 3], [33, 74, 3], [36, 73, 6], [42, 76, 6],
        [48, 74, 3], [51, 78, 3], [54, 81, 3], [57, 78, 3], [60, 83, 6], [66, 81, 3], [69, 78, 3], [72, 79, 3], [75, 81, 3], [78, 79, 3], [81, 78, 3], [84, 73, 3], [87, 76, 3], [90, 78, 6],
        [96, 79, 6], [102, 83, 3], [105, 81, 3], [108, 78, 6], [114, 74, 3], [117, 78, 3], [120, 76, 6], [126, 79, 3], [129, 76, 3], [132, 81, 6], [138, 78, 3], [141, 76, 3],
        [144, 83, 6], [150, 81, 3], [153, 79, 3], [156, 78, 3], [159, 81, 3], [162, 78, 3], [165, 74, 3], [168, 76, 3], [171, 78, 3], [174, 76, 3], [177, 73, 3], [180, 74, 12]],
      play(s, t, bar, k) {
        const [root, minor] = this.chords[bar], c = chord(root + 12, minor);
        if (k === 0) I.pluck(hz(root), t, this.stepSec * 5, 0.5);
        if (k === 6) I.pluck(hz(root + 7), t, this.stepSec * 5, 0.38);
        if (k === 3 || k === 9) c.forEach((n, i) => I.pluck(hz(n + 12), t + i * 0.014, this.stepSec * 2.5, 0.16));   // a gentle strum
        if (bar % 4 === 3 && k === 10) I.pluck(hz(c[2] + 12), t, this.stepSec * 1.5, 0.14);
        if (k === 0) I.tom(t, 95, 0.45);
        if (k === 6) I.tom(t, 125, 0.28);
        I.shaker(t, k % 3 === 0 ? 0.07 : 0.035);
        playMelody(this, s, t, (f, tt, len) => I.flute(f, tt, len, 0.34));
      },
    },
    // fights: an adventure theme in E minor, strings, brass and a driving beat
    battle: {
      stepSec: 60 / 156 / 4, barSteps: 16,
      chords: [[40, 1], [36, 0], [38, 0], [35, 1], [40, 1], [36, 0], [38, 0], [35, 0],
               [36, 0], [38, 0], [40, 1], [35, 1], [36, 0], [38, 0], [35, 0], [40, 1]],
      melody: [
        [0, 76, 4], [4, 79, 4], [8, 83, 6], [14, 81, 2], [16, 79, 4], [20, 76, 4], [24, 72, 6], [30, 76, 2], [32, 78, 4], [36, 81, 4], [40, 86, 6], [46, 83, 2], [48, 83, 8], [56, 81, 4], [60, 78, 4],
        [64, 79, 4], [68, 83, 4], [72, 88, 6], [78, 86, 2], [80, 84, 4], [84, 79, 4], [88, 76, 6], [94, 79, 2], [96, 81, 4], [100, 78, 4], [104, 74, 4], [108, 78, 4], [112, 75, 4], [116, 78, 4], [120, 83, 8],
        [128, 84, 6], [134, 83, 2], [136, 79, 4], [140, 84, 4], [144, 86, 6], [150, 84, 2], [152, 81, 4], [156, 86, 4], [160, 83, 6], [166, 79, 2], [168, 76, 4], [172, 79, 4], [176, 78, 4], [180, 83, 4], [184, 86, 8],
        [192, 84, 4], [196, 79, 4], [200, 84, 4], [204, 88, 4], [208, 86, 4], [212, 81, 4], [216, 86, 4], [220, 90, 4], [224, 87, 6], [230, 83, 2], [232, 87, 4], [236, 90, 4], [240, 88, 12]],
      play(s, t, bar, k) {
        const [root, minor] = this.chords[bar], c = chord(root, minor), sec = this.stepSec;
        if (k % 2 === 0) I.bass(hz(root + 12 * (k % 8 === 6 ? 1 : 0)), t, sec * 1.7, 0.42);
        const arp = [c[0] + 24, c[1] + 24, c[2] + 24, c[1] + 24][k % 4];
        I.pluck(hz(arp), t, sec * 1.6, 0.11);
        if (k === 0) c.forEach(n => I.strings(hz(n + 24), t, sec * 16, 0.15));
        if (k === 0 || k === 8) I.kick(t);
        if (k === 10 && bar % 2 === 1) I.kick(t, 0.5);
        if (k === 4 || k === 12) I.snare(t);
        if (bar % 8 === 7 && k >= 12) I.snare(t, 0.2 + (k - 12) * 0.1);   // a little fill every 8 bars
        if (k % 2 === 0) I.hat(t, 0.07, k === 14);
        if (k === 0 && bar % 8 === 0) I.crash(t);
        playMelody(this, s, t, (f, tt, len) => I.brass(f, tt, len, 0.32));
      },
    },
    // the Void Titan: D minor, faster and heavier, timpani and a galloping bass
    boss: {
      stepSec: 60 / 168 / 4, barSteps: 16,
      chords: [[38, 1], [34, 0], [31, 1], [33, 0], [38, 1], [34, 0], [36, 0], [33, 0]],
      melody: [
        [0, 74, 4], [4, 77, 4], [8, 81, 4], [12, 86, 4], [16, 84, 6], [22, 82, 2], [24, 81, 4], [28, 77, 4], [32, 82, 4], [36, 79, 4], [40, 74, 4], [44, 79, 4], [48, 85, 8], [56, 81, 4], [60, 85, 4],
        [64, 86, 6], [70, 84, 2], [72, 82, 4], [76, 81, 4], [80, 82, 6], [86, 81, 2], [88, 79, 4], [92, 77, 4], [96, 79, 4], [100, 84, 4], [104, 79, 4], [108, 76, 4], [112, 81, 4], [116, 85, 4], [120, 88, 8]],
      play(s, t, bar, k) {
        const [root, minor] = this.chords[bar], c = chord(root, minor), sec = this.stepSec;
        I.bass(hz(root + (k % 4 === 2 ? 12 : 0)), t, sec * 0.95, k % 4 === 0 ? 0.5 : 0.28);
        if (k === 0) c.forEach(n => I.strings(hz(n + 24), t, sec * 16, 0.17));
        if (k === 0) c.forEach(n => I.brass(hz(n + 24), t, sec * 6, 0.12));
        if (k === 10) c.forEach(n => I.brass(hz(n + 24), t, sec * 2, 0.1));
        if (k === 0 || k === 3 || k === 6) I.timpani(t, hz(root + 12), 0.55);
        if (k % 4 === 0) I.kick(t, 0.6);
        if (k === 4 || k === 12) I.snare(t, 0.5);
        I.hat(t, 0.05, k === 14);
        if (k === 0 && bar % 4 === 0) I.crash(t, 0.3);
        playMelody(this, s, t, (f, tt, len) => { I.brass(f, tt, len, 0.34); I.strings(f / 2, tt, len, 0.16); });
      },
    },
  };

  const schedule = () => {
    const song = SONGS[current];
    if (!song || !ctx) return;
    const total = song.chords.length * song.barSteps;
    while (nextTime < ctx.currentTime + 0.4) {
      song.play(step, Math.max(nextTime, ctx.currentTime), Math.floor(step / song.barSteps), step % song.barSteps);
      nextTime += song.stepSec;
      step = (step + 1) % total;
    }
  };

  // ---- sound effects ----
  const run = (notes, gap, vol, type = "triangle", len = 0.16) =>   // a quick run of notes
    notes.forEach((m, i) => tone(sfxBus, hz(m), ctx.currentTime + i * gap, len, vol, type));
  const SFX = {
    click:   () => { const t = ctx.currentTime; tone(sfxBus, 660, t, 0.06, 0.25, "triangle", 880); },
    select:  () => { const t = ctx.currentTime; tone(sfxBus, 520, t, 0.08, 0.25, "triangle"); tone(sfxBus, 780, t + 0.06, 0.1, 0.25, "triangle"); },
    cast:    () => { const t = ctx.currentTime; tone(sfxBus, 350, t, 0.18, 0.18, "triangle", 700); noise(sfxBus, t, 0.14, 0.15, 1500, 0.6); },   // a skill with no damage
    // physical: a whoosh for the swing, then a crisp thud with a metallic edge
    swingPhys: () => { const t = ctx.currentTime; noise(sfxBus, t, 0.16, 0.4, 700, 0.9, "bandpass", 3500); },
    hitPhys:   () => { const t = ctx.currentTime; noise(sfxBus, t, 0.08, 0.8, 2800, 0.8); tone(sfxBus, 190, t, 0.14, 0.7, "square", 55); tone(sfxBus, 1500, t, 0.05, 0.18, "square", 900); },
    // magic: a rising charge, then a zap with sparkles
    chargeMagic: () => { const t = ctx.currentTime; tone(sfxBus, 420, t, 0.22, 0.2, "sine", 1500, 0.04); tone(sfxBus, 630, t, 0.22, 0.12, "triangle", 2200, 0.04); },
    hitMagic:    () => { const t = ctx.currentTime; tone(sfxBus, 1900, t, 0.14, 0.35, "sawtooth", 260); tone(sfxBus, 1905, t, 0.14, 0.2, "square", 270);
                         [2093, 2637, 3136].forEach((f, i) => tone(sfxBus, f, t + 0.02 + i * 0.045, 0.16, 0.16, "sine")); noise(sfxBus, t, 0.1, 0.3, 4500, 1, "highpass"); },
    hit:     () => { const t = ctx.currentTime; noise(sfxBus, t, 0.1, 0.7, 1500, 0.7); tone(sfxBus, 170, t, 0.15, 0.6, "square", 60); },
    weakPing: () => { const t = ctx.currentTime + 0.03; tone(sfxBus, 1320, t, 0.22, 0.28, "triangle"); tone(sfxBus, 1760, t + 0.07, 0.3, 0.26, "triangle"); },
    block:   () => { const t = ctx.currentTime; tone(sfxBus, 900, t, 0.1, 0.3, "square", 500); noise(sfxBus, t, 0.05, 0.3, 4000, 1, "highpass"); },
    heal:    () => run([72, 76, 79, 84], 0.07, 0.3, "triangle", 0.3),
    buff:    () => run([67, 72, 76], 0.06, 0.26, "triangle", 0.22),
    debuff:  () => run([72, 67, 62], 0.07, 0.28, "sawtooth", 0.2),
    // Jello's rats: a squeak when one appears, a big boom when they go off
    squeak:  () => { const t = ctx.currentTime;
               const chirp = (at, a, b, v) => { const o = osc("sine", a), lfo = osc("sine", 38), d = ctx.createGain(); d.gain.value = 90; lfo.connect(d); d.connect(o.frequency);
                 const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t + at); g.gain.linearRampToValueAtTime(v, t + at + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + at + 0.09);
                 o.frequency.setValueAtTime(a, t + at); o.frequency.exponentialRampToValueAtTime(b, t + at + 0.08); o.connect(g); g.connect(sfxBus);
                 o.start(t + at); o.stop(t + at + 0.12); lfo.start(t + at); lfo.stop(t + at + 0.12); };
               chirp(0, 1500, 2500, 0.3); chirp(0.1, 1800, 3000, 0.26); },
    boom:    () => { const t = ctx.currentTime;
               noise(sfxBus, t, 0.7, 0.7, 1800, 0.5, "lowpass", 120); tone(sfxBus, 110, t, 0.7, 0.7, "sine", 28);
               tone(sfxBus, 70, t, 0.5, 0.45, "sawtooth", 30); noise(sfxBus, t + 0.05, 0.25, 0.45, 3500, 0.7, "bandpass", 600);
               [0.12, 0.2, 0.3].forEach(d => noise(sfxBus, t + d, 0.08, 0.35, 2500, 1)); },   // crackle as it dies away
    ult:     () => { const t = ctx.currentTime;
               tone(sfxBus, 220, t, 0.7, 0.35, "sawtooth", 880, 0.05); tone(sfxBus, 330, t, 0.7, 0.25, "square", 1320, 0.05);
               [69, 73, 76, 81].forEach(m => tone(sfxBus, hz(m), t + 0.65, 0.5, 0.28, "triangle")); noise(sfxBus, t + 0.6, 0.35, 0.5, 2500, 0.6); },
    down:    () => { const t = ctx.currentTime; tone(sfxBus, 330, t, 0.5, 0.4, "sawtooth", 70); noise(sfxBus, t, 0.3, 0.4, 600, 0.6, "lowpass"); },
    summon:  () => run([60, 64, 67, 72], 0.05, 0.3, "square", 0.14),
    wave:    () => run([57, 64, 69, 76], 0.1, 0.32, "square", 0.3),
    victory: () => { run([67, 72, 76, 79, 84], 0.13, 0.35, "square", 0.32); run([60, 64, 67, 72, 76], 0.13, 0.25, "triangle", 0.5); },
    defeat:  () => run([69, 65, 62, 57, 50], 0.22, 0.35, "sawtooth", 0.5),
  };

  const A = FG.audio = {
    unlock: start,
    play(name) {
      if (muted || !start() || !SFX[name]) return;
      const now = performance.now();
      if (now - (last[name] || 0) < 60) return;   // an area attack must not stack the same sound ten times
      last[name] = now;
      try { SFX[name](); } catch (e) { /* a sound must never break the game */ }
    },
    music(name) {
      wanted = name;
      if (!ctx || name === current) return;
      current = name; step = 0; clearInterval(timer);
      if (!name || !SONGS[name]) { current = null; return; }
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
    songs: Object.keys(SONGS), sfx: Object.keys(SFX),
    _tap: () => { start(); return { ctx, master }; },   // for tests
  };

  // first click or key press unlocks the audio and starts whatever music was asked for
  addEventListener("pointerdown", start, { once: true });
  addEventListener("keydown", start, { once: true });

  // every button gets a click sound
  document.addEventListener("click", e => {
    if (e.target.closest("#mute-btn")) return;
    const b = e.target.closest("button, .ccard, .chip, .enc");
    if (b && !b.disabled) A.play("click");
  });

  // the mute button, in the corner of every screen
  const btn = document.createElement("button");
  btn.id = "mute-btn"; btn.type = "button";
  const label = () => { btn.textContent = muted ? "🔇" : "🔊"; btn.title = muted ? "Sound off (click to turn on)" : "Sound on (click to mute)"; };
  btn.onclick = () => { A.toggle(); label(); };
  label();
  document.body.appendChild(btn);
})();
