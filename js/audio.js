// Sound for the whole game, made in the browser with the Web Audio API: no audio files.
// FG.audio.play("hit")   one-shot sound effects (names in SFX below)
// FG.audio.music("battle") looping background music (names in SONGS below); music(null) stops it
// FG.audio.toggle()      mute / unmute (remembered in localStorage)
// Browsers only allow sound after a click or key press, so the engine starts on the first one.
// All melodies, chords and sounds here are original, written for this game.
(() => {
  const KEY = "floofquest-muted";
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
    master = ctx.createGain(); master.gain.value = muted ? 0 : 0.9; master.connect(ctx.destination);
    sfxBus = ctx.createGain(); sfxBus.gain.value = 0.55; sfxBus.connect(master);
    musicBus = ctx.createGain(); musicBus.gain.value = 0.22; musicBus.connect(master);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    if (wanted) A.music(wanted);
    return ctx;
  };

  // ---- building blocks ----
  // one note: type, start time, length, volume; optional pitch slide (to) and attack time
  const tone = (bus, f, t, len, vol, type = "square", to = null, attack = 0.005) => {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t);
    if (to) o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + len);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    o.connect(g); g.connect(bus); o.start(t); o.stop(t + len + 0.03);
  };
  // filtered noise (hits, snares, hats)
  const noise = (bus, t, len, vol, freq = 2000, q = 0.8, type = "bandpass") => {
    const s = ctx.createBufferSource(); s.buffer = noiseBuf;
    const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    s.connect(f); f.connect(g); g.connect(bus); s.start(t, Math.random() * 0.5); s.stop(t + len + 0.03);
  };
  const run = (notes, gap, vol, type = "triangle", len = 0.16, t0 = 0) =>   // a quick run of notes
    notes.forEach((m, i) => tone(sfxBus, hz(m), ctx.currentTime + t0 + i * gap, len, vol, type));

  // ---- sound effects ----
  const SFX = {
    click:   () => { const t = ctx.currentTime; tone(sfxBus, 660, t, 0.06, 0.25, "triangle", 880); },
    select:  () => { const t = ctx.currentTime; tone(sfxBus, 520, t, 0.08, 0.25, "triangle"); tone(sfxBus, 780, t + 0.06, 0.1, 0.25, "triangle"); },
    cast:    () => { const t = ctx.currentTime; noise(sfxBus, t, 0.18, 0.35, 1800, 0.6); tone(sfxBus, 300, t, 0.16, 0.2, "sawtooth", 700); },
    hit:     () => { const t = ctx.currentTime; noise(sfxBus, t, 0.12, 0.7, 1400, 0.7); tone(sfxBus, 170, t, 0.16, 0.6, "square", 60); },
    weak:    () => { const t = ctx.currentTime; noise(sfxBus, t, 0.14, 0.7, 1800, 0.7); tone(sfxBus, 200, t, 0.18, 0.6, "square", 60);
               tone(sfxBus, 1320, t + 0.03, 0.22, 0.28, "triangle"); tone(sfxBus, 1760, t + 0.09, 0.28, 0.25, "triangle"); },
    block:   () => { const t = ctx.currentTime; tone(sfxBus, 900, t, 0.1, 0.3, "square", 500); noise(sfxBus, t, 0.05, 0.3, 4000, 1, "highpass"); },
    heal:    () => run([72, 76, 79, 84], 0.07, 0.3, "triangle", 0.3),
    buff:    () => run([67, 72, 76], 0.06, 0.26, "triangle", 0.22),
    debuff:  () => run([72, 67, 62], 0.07, 0.28, "sawtooth", 0.2),
    stack:   () => { const t = ctx.currentTime; tone(sfxBus, 440, t, 0.07, 0.25, "square", 560); },
    summon:  () => run([60, 64, 67, 72], 0.05, 0.3, "square", 0.14),
    boom:    () => { const t = ctx.currentTime; noise(sfxBus, t, 0.5, 0.9, 500, 0.5, "lowpass"); tone(sfxBus, 120, t, 0.45, 0.8, "sawtooth", 38); },
    ult:     () => { const t = ctx.currentTime;
               tone(sfxBus, 220, t, 0.7, 0.35, "sawtooth", 880, 0.05); tone(sfxBus, 330, t, 0.7, 0.25, "square", 1320, 0.05);
               [69, 73, 76, 81].forEach(m => tone(sfxBus, hz(m), t + 0.65, 0.5, 0.28, "triangle")); noise(sfxBus, t + 0.6, 0.35, 0.5, 2500, 0.6); },
    down:    () => { const t = ctx.currentTime; tone(sfxBus, 330, t, 0.5, 0.4, "sawtooth", 70); noise(sfxBus, t, 0.3, 0.4, 600, 0.6, "lowpass"); },
    wave:    () => run([57, 64, 69, 76], 0.1, 0.32, "square", 0.3),
    turn:    () => { const t = ctx.currentTime; tone(sfxBus, 880, t, 0.09, 0.2, "triangle"); },
    victory: () => { run([67, 72, 76, 79, 84], 0.13, 0.35, "square", 0.32); run([60, 64, 67, 72, 76], 0.13, 0.25, "triangle", 0.5, 0.0); },
    defeat:  () => run([69, 65, 62, 57, 50], 0.22, 0.35, "sawtooth", 0.5),
  };

  // ---- music ----
  // A song: bpm, one chord per bar (root MIDI note of the chord and whether it is minor), a drum style,
  // and a melody as [step, midi note, length in steps] over the whole loop (16 steps = 1 bar).
  const SONGS = {
    // calm menu music: C major, soft plucks
    home: { bpm: 84, vol: 0.8, wave: "triangle", drums: 0,
      chords: [[48, 0], [45, 1], [41, 0], [43, 0], [48, 0], [45, 1], [41, 0], [43, 0]],
      melody: [[0, 76, 6], [8, 79, 4], [12, 77, 4], [16, 76, 8], [24, 72, 8], [32, 74, 6], [40, 77, 4], [44, 76, 4], [48, 74, 8], [56, 67, 8],
               [64, 76, 6], [72, 79, 4], [76, 81, 4], [80, 79, 8], [88, 76, 8], [96, 77, 6], [104, 76, 4], [108, 74, 4], [112, 72, 12]] },
    // fights: A minor, driving
    battle: { bpm: 132, vol: 1, wave: "square", drums: 1,
      chords: [[45, 1], [41, 0], [48, 0], [43, 0], [45, 1], [41, 0], [43, 0], [40, 1]],
      melody: [[0, 69, 3], [4, 72, 3], [8, 76, 4], [12, 74, 2], [14, 72, 2], [16, 72, 3], [20, 69, 3], [24, 77, 6], [30, 76, 2],
               [32, 76, 3], [36, 79, 3], [40, 76, 4], [44, 74, 2], [46, 72, 2], [48, 74, 4], [52, 71, 4], [56, 74, 8],
               [64, 69, 3], [68, 72, 3], [72, 76, 4], [76, 81, 4], [80, 79, 3], [84, 77, 3], [88, 76, 8],
               [96, 74, 3], [100, 76, 3], [104, 77, 4], [108, 76, 2], [110, 74, 2], [112, 71, 6], [118, 72, 2], [120, 76, 8]] },
    // the Titan: D minor, heavier and faster
    boss: { bpm: 148, vol: 1, wave: "sawtooth", drums: 2,
      chords: [[38, 1], [34, 0], [43, 1], [45, 0], [38, 1], [34, 0], [43, 1], [45, 0]],
      melody: [[0, 74, 2], [2, 74, 2], [4, 77, 4], [8, 76, 2], [10, 74, 2], [12, 72, 4], [16, 70, 4], [20, 74, 4], [24, 73, 8],
               [32, 74, 2], [34, 77, 2], [36, 79, 4], [40, 77, 2], [42, 76, 2], [44, 74, 4], [48, 76, 4], [52, 81, 4], [56, 80, 8],
               [64, 77, 4], [68, 74, 4], [72, 82, 4], [76, 81, 4], [80, 79, 4], [84, 77, 4], [88, 76, 8],
               [96, 74, 2], [98, 77, 2], [100, 81, 4], [104, 79, 2], [106, 77, 2], [108, 76, 4], [112, 73, 6], [120, 74, 8]] },
  };

  const playStep = (song, s, t) => {
    const stepLen = 60 / song.bpm / 4, bar = Math.floor(s / 16) % song.chords.length, k = s % 16;
    const [root, minor] = song.chords[bar];
    const third = root + (minor ? 3 : 4), fifth = root + 7;
    const vol = song.vol;
    // bass: root on the beat, octave pop on the off-beats (fights); long notes for the menu
    if (song.drums === 0) {
      if (k === 0) tone(musicBus, hz(root), t, stepLen * 14, 0.55, "sine");
      const arp = [root + 12, third + 12, fifth + 12, third + 12][(k / 2) % 4 | 0];
      if (k % 2 === 0) tone(musicBus, hz(arp + 12), t, stepLen * 3, 0.18, "triangle");
    } else {
      if (k % 2 === 0) tone(musicBus, hz(root + (k % 4 === 2 ? 12 : 0)), t, stepLen * 1.8, 0.5 * vol, song.drums === 2 ? "sawtooth" : "square");
      const arp = [root + 12, third + 12, fifth + 12, root + 24][k % 4];
      tone(musicBus, hz(arp), t, stepLen * 0.9, 0.09, "square");
      // drums
      if (k % 4 === 0 || (song.drums === 2 && k % 8 === 6)) { tone(musicBus, 150, t, 0.12, 0.7, "sine", 45); }
      if (k === 4 || k === 12) noise(musicBus, t, 0.14, 0.35, 1800, 0.7);
      if (k % 2 === 0) noise(musicBus, t, 0.04, 0.12, 7000, 1, "highpass");
    }
    // melody
    for (const [at, m, len] of song.melody) {
      if (at === s % (song.chords.length * 16)) tone(musicBus, hz(m), t, stepLen * len * 0.95, 0.3 * vol, song.wave === "sawtooth" ? "sawtooth" : song.wave, null, 0.01);
    }
  };

  const schedule = () => {
    const song = SONGS[current];
    if (!song || !ctx) return;
    while (nextTime < ctx.currentTime + 0.4) {
      playStep(song, step, Math.max(nextTime, ctx.currentTime));
      nextTime += 60 / song.bpm / 4;
      step = (step + 1) % (song.chords.length * 16);
    }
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
      if (!ctx) return;
      if (name === current) return;
      current = name; step = 0; clearInterval(timer);
      if (!name || !SONGS[name]) { current = null; return; }
      nextTime = ctx.currentTime + 0.1;
      timer = setInterval(schedule, 100);
      schedule();
    },
    toggle() {
      muted = !muted;
      localStorage.setItem(KEY, muted ? "1" : "0");
      if (master) master.gain.value = muted ? 0 : 0.9;
      if (!muted) start();
      return !muted;
    },
    get muted() { return muted; },
    // for tests: render a sound or a stretch of a song offline and return its loudness
    songs: Object.keys(SONGS), sfx: Object.keys(SFX),
    _tap: () => { start(); return { ctx, master }; },
  };

  // first click or key press unlocks the audio and starts whatever music was asked for
  const unlock = () => { start(); };
  addEventListener("pointerdown", unlock, { once: true });
  addEventListener("keydown", unlock, { once: true });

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
