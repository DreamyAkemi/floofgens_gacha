// Sound for the whole game, made in the browser with the Web Audio API: no audio files.
// FG.audio.play("hitPhys")  one-shot sound effects (names in FG.AUDIO.sfx, data/audio-data.js)
// FG.audio.music("battle")  looping background music (names in FG.AUDIO.songs, data/audio-data.js); music(null) stops it
// FG.audio.toggle()         mute / unmute (remembered in localStorage)
// Browsers only allow sound after a click or key press, so the engine starts on the first one.
// All melodies, chords and sounds here are original, written for this game.
(() => {
  const KEY = "floofquest-muted";
  const VOL = { master: 0.8, sfx: 0.9, music: 0.11 };   // the three loudness knobs
  let ctx = null, master = null, out = null, sfxBus = null, musicBus = null, noiseBuf = null, echoIn = null, echoDelay = null;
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
    const comp = ctx.createDynamicsCompressor();   // acts as a limiter: loud moments must never clip or crackle
    comp.threshold.value = -10; comp.knee.value = 6; comp.ratio.value = 14; comp.attack.value = 0.003; comp.release.value = 0.15;
    const soft = ctx.createWaveShaper();   // a last soft clipper: peaks round off instead of hard-clipping into crackle
    const curve = new Float32Array(1024);
    for (let i = 0; i < curve.length; i++) curve[i] = Math.tanh((i / 511.5 - 1) * 1.2) * 0.92;
    soft.curve = curve; out = soft;
    master.connect(comp); comp.connect(soft); soft.connect(ctx.destination);
    sfxBus = ctx.createGain(); sfxBus.gain.value = VOL.sfx; sfxBus.connect(master);
    musicBus = ctx.createGain(); musicBus.gain.value = VOL.music; musicBus.connect(master);
    // a soft echo that instruments can send to (piano, your own instruments): delay -> dark feedback loop -> back into the music
    echoIn = ctx.createGain(); echoDelay = ctx.createDelay(1.5); echoDelay.delayTime.value = 0.32;
    const fb = ctx.createGain(), lp = ctx.createBiquadFilter(), back = ctx.createGain(); fb.gain.value = 0.42; lp.type = "lowpass"; lp.frequency.value = 2400; back.gain.value = 0.55;
    echoIn.connect(echoDelay); echoDelay.connect(lp); lp.connect(fb); fb.connect(echoDelay); lp.connect(back); back.connect(musicBus);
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
    piano(f, t, len, vol) { pianoNote(f, t, len, vol, 0, false); },
    softpiano(f, t, len, vol) { pianoNote(f, t, len, vol, 0.45, true); },   // gentle, rounder, with a soft echo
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
  const playDrum = (m, t, v) => { if (m === 36) I.kick(t, v); else if (m === 38 || m === 40) I.snare(t, v); else if (m === 42 || m === 44) I.hat(t, v, false); else if (m === 46) I.hat(t, v, true); else if (m === 49 || m === 57) I.crash(t, v); else if (m === 70 || m === 54 || m === 69) I.shaker(t, v); else if (m >= 41 && m <= 50) I.tom(t, hz(m), v); };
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
  // Jello's rats are made by code (a wobbling squeak); everything else is a list of tone / noise / run / play layers.
  const squeak = () => { const t = ctx.currentTime;
    const chirp = (at, a, b, v) => { const o = osc("sine", a), lfo = osc("sine", 38), d = ctx.createGain(); d.gain.value = 90; lfo.connect(d); d.connect(o.frequency);
      const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t + at); g.gain.linearRampToValueAtTime(v, t + at + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + at + 0.09);
      o.frequency.setValueAtTime(a, t + at); o.frequency.exponentialRampToValueAtTime(b, t + at + 0.08); o.connect(g); g.connect(sfxBus);
      o.start(t + at); o.stop(t + at + 0.12); lfo.start(t + at); lfo.stop(t + at + 0.12); };
    chirp(0, 1500, 2500, 0.3); chirp(0.1, 1800, 3000, 0.26); };
  // Infestation: a whole swarm squeaking for about two seconds, loud at first and fading out
  const squeakSwarm = () => { const t = ctx.currentTime;
    for (let i = 0; i < 26; i++) {
      const at = Math.pow(Math.random(), 0.8) * 1.9, f0 = 1200 + Math.random() * 900, v = 0.2 * (1 - at / 2.6) * (0.6 + Math.random() * 0.4);
      const o = osc("sine", f0), lfo = osc("sine", 30 + Math.random() * 20), d = ctx.createGain(); d.gain.value = 90; lfo.connect(d); d.connect(o.frequency);
      const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t + at); g.gain.linearRampToValueAtTime(v, t + at + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + at + 0.09);
      o.frequency.setValueAtTime(f0, t + at); o.frequency.exponentialRampToValueAtTime(f0 * (1.5 + Math.random() * 0.6), t + at + 0.08);
      o.connect(g); g.connect(sfxBus); o.start(t + at); o.stop(t + at + 0.12); lfo.start(t + at); lfo.stop(t + at + 0.12);
    } };
  const sfxList = () => (FG.AUDIO && FG.AUDIO.sfx) || {};
  const LAYER = {
    tone: (L, t0) => tone(sfxBus, L.note !== undefined ? hz(L.note) : L.f, t0 + (L.at || 0), L.len, L.vol, L.wave || "square", L.to || null, L.attack ?? 0.005),
    noise: (L, t0) => noise(sfxBus, t0 + (L.at || 0), L.len, L.vol, L.freq ?? 2000, L.q ?? 0.8, L.filter || "bandpass", L.sweep || null),
    run: (L, t0) => (L.notes || []).forEach((m, i) => tone(sfxBus, hz(m), t0 + (L.at || 0) + i * L.gap, L.len ?? 0.16, L.vol, L.wave || "triangle")),
    play: L => { if (L.at === undefined) playSfx(L.name); else setTimeout(() => playSfx(L.name), L.at * 1000); },
    squeak, squeakSwarm,
  };
  const playSfx = name => {
    const snd = sfxList()[name];
    if (!snd) return;
    const t0 = ctx.currentTime;
    for (const L of snd.layers || []) if (LAYER[L.type]) LAYER[L.type](L, t0);
  };

  const A = FG.audio = {
    unlock: start,
    play(name) {
      if (muted || !start() || !sfxList()[name]) return;
      const now = performance.now();
      if (now - (last[name] || 0) < 60) return;   // an area attack must not stack the same sound ten times
      last[name] = now;
      try { playSfx(name); } catch (e) { /* a sound must never break the game */ }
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
    get songs() { return Object.keys(songs()); }, get sfx() { return Object.keys(sfxList()); },
    // for FloofStudio: hear one note of an instrument, and ask where the music is
    solo: null,   // FloofStudio: a track index (or "melody") to hear alone
    note(inst, midi, seconds = 0.5, vol = 0.3) { if (!start()) return; const t = ctx.currentTime + 0.02; if (inst === "drums") playDrum(midi, t, vol); else if (inst === "timpani" || inst === "tom") I[inst](t, hz(midi), vol); else if (["kick", "snare", "crash", "shaker", "hat"].includes(inst)) I[inst](t, vol); else { const f = instOf(inst); if (f) f(hz(midi), t, seconds, vol); } },
    position() { const song = songs()[current]; return song ? { song: current, step, total: song.chords.length * song.barSteps, nextTime, now: ctx ? ctx.currentTime : 0, stepSec: stepSecOf(song) } : null; },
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
  }
})();
