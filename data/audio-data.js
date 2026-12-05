// Sound as data, so FloofStudio's Audio editor can change it. js/audio.js plays it.
//
// sfx: one-shot sound effects. A sound is a list of layers that start together (each shifted by `at` seconds):
//   tone     { f | note, to?, len, vol, wave?, attack?, at? }    one oscillator. f = Hz, or note = MIDI number; to = slide to this Hz;
//                                                                 wave = sine | triangle | square | sawtooth (default square)
//   noise    { len, vol, freq?, q?, filter?, sweep?, at? }       filtered noise (hits, hats, blasts). filter = bandpass | highpass | lowpass;
//                                                                 sweep = slide the filter to this Hz
//   run      { notes:[MIDI...], gap, len?, vol, wave?, at? }     a quick run of notes, `gap` seconds apart
//   note     { inst, note | notes:[MIDI...], gap?, len?, vol, at? }  a music instrument (timpani, strings, brass, bell, pluck, crash …, or your own):
//                                                                 notes together (a chord), or `gap` seconds apart (a strum / glissando)
//   fm       { f | note, ratio?, index?, bright?, to?, len, vol, attack?, at? }  an FM bell: metallic at first, then pure (chimes, magic, "tink")
//   bubbles  { n, spread, lo, hi, rise?, len?, vol, fade?, at? }  `n` little water bloops scattered over `spread` seconds (pitches lo..hi Hz)
//   noise also takes attack (swell in: whooshes) and lfo / lfoDepth (a wobbling filter: gurgles, rumbles)
//   play     { name, at? }                                       starts another sound (with `at`: after that many seconds)
//   squeak   { n?, f?, up?, step?, gap?, len?, wob?, vol?, at? } Jello's rat: n trilled chirps from f Hz, each sliding × up (below 1: a falling "eek")
//   squeakSwarm { n?, spread?, lo?, hi?, up?, vol?, fade?, at? }  a crowd of squeaks scattered over `spread` seconds
//
// A sound can also have: vary (random pitch, ± semitones, every play) and duck (the music steps back for that many seconds: big hits).
//
// songs: looping music. The song is built from steps (a step = a sixteenth note; barSteps steps per bar, bpm = quarter notes per minute):
//   chords    [[root MIDI note, 1 if minor]] per bar: the harmony; the song's length is the number of bars
//   melody    [[start step, MIDI note, length in steps]] over the whole song (the piano roll)
//   melodyVoices  [{ inst, vol, off? }]: who plays the melody (off = semitones shifted)
//   tracks    [{ name, inst, vol, len?, hits:[...] }]: patterns repeated every bar. A hit:
//               k      step in the bar (0 to barSteps - 1)
//               tone   root | third | fifth | chord  (which chord note; chord = all three together; ignored by drums)
//               off    semitones added;   len  length in steps;   vol  overrides the track's;   open  open hi-hat
//               bars   { every: n, at: [..] } only in bars where (bar number mod n) is in the list (bar 0 is the first)
//   inst: pluck flute bell strings brass bass | kick snare hat crash shaker | timpani tom | drums (a note per drum, GM numbers) | the id of one of your own instruments (see `instruments`)
//   notes: [[step, midi, length, velocity?]] on a track = free piano-roll notes (alongside or instead of hits)
FG.AUDIO = {
  // your own synth instruments, made in FloofStudio: { id: { name, osc:[{wave,detune,mult}], cutoffMul, toMul, attack, hold, vol, noise } }
  instruments: {},
  sfx: {
    // the ultimate cut-in (anyone's): a fast swipe as the painted band sweeps in, a deep hit and an orchestra stab, a short shimmer
    cutIn: { name: "Ultimate cut-in", duck: 1.2, layers: [
      { "type": "noise", "len": 0.22, "vol": 0.7, "freq": 700, "q": 1, "filter": "bandpass", "sweep": 5200, "attack": 0.12 },
      { "type": "noise", "len": 0.05, "vol": 0.7, "freq": 3000, "q": 0.7, "filter": "highpass", "at": 0.2 },
      { "type": "note", "inst": "taiko", "notes": [33], "vol": 0.455, "at": 0.2 },
      { "type": "note", "inst": "timpani", "notes": [33], "vol": 0.45, "at": 0.21 },
      { "type": "note", "inst": "orchhit", "notes": [57, 64, 69, 73], "vol": 0.34, "at": 0.2 },
      { "type": "note", "inst": "crash", "vol": 0.22, "at": 0.21 },
      { "type": "note", "inst": "brass", "notes": [45, 52, 57, 61], "len": 0.6, "vol": 0.2, "at": 0.24 },
      { "type": "note", "inst": "glock", "notes": [81, 85, 88, 93], "gap": 0.035, "vol": 0.08, "at": 0.3 } ] },
    click: { name: "Click", layers: [
      { "type": "tone", "f": 660, "len": 0.06, "vol": 0.25, "wave": "triangle", "to": 880 } ] },
    select: { name: "Select", layers: [
      { "type": "tone", "f": 520, "len": 0.08, "vol": 0.25, "wave": "triangle" },
      { "type": "tone", "f": 780, "len": 0.1, "vol": 0.25, "wave": "triangle", "at": 0.06 } ] },
    cast: { name: "Cast (no damage)", layers: [
      { "type": "tone", "f": 350, "len": 0.18, "vol": 0.18, "wave": "triangle", "to": 700 },
      { "type": "noise", "len": 0.14, "vol": 0.15, "freq": 1500, "q": 0.6, "filter": "bandpass" } ] },
    swingPhys: { name: "Physical swing", layers: [
      { "type": "noise", "len": 0.14, "vol": 0.9, "freq": 5500, "q": 1.2, "filter": "bandpass", "sweep": 1100 },
      { "type": "tone", "f": 900, "len": 0.12, "vol": 0.2, "wave": "sawtooth", "to": 250 } ] },
    hitPhys: { name: "Physical hit", layers: [
      { "type": "tone", "f": 130, "len": 0.22, "vol": 0.75, "wave": "sine", "to": 38 },
      { "type": "noise", "len": 0.09, "vol": 0.7, "freq": 3200, "q": 0.9, "filter": "highpass" },
      { "type": "noise", "len": 0.12, "vol": 0.5, "freq": 900, "q": 0.8, "filter": "lowpass" },
      { "type": "tone", "f": 2100, "len": 0.1, "vol": 0.2, "wave": "square", "to": 1200 } ] },
    chargeMagic: { name: "Magic charge", layers: [
      { "type": "tone", "f": 420, "len": 0.22, "vol": 0.2, "wave": "sine", "to": 1500, "attack": 0.04 },
      { "type": "tone", "f": 630, "len": 0.22, "vol": 0.12, "wave": "triangle", "to": 2200, "attack": 0.04 } ] },
    hitMagic: { name: "Magic hit", layers: [
      { "type": "tone", "f": 1900, "len": 0.14, "vol": 0.35, "wave": "sawtooth", "to": 260 },
      { "type": "tone", "f": 1905, "len": 0.14, "vol": 0.2, "wave": "square", "to": 270 },
      { "type": "tone", "f": 2093, "len": 0.16, "vol": 0.16, "wave": "sine", "at": 0.02 },
      { "type": "tone", "f": 2637, "len": 0.16, "vol": 0.16, "wave": "sine", "at": 0.065 },
      { "type": "tone", "f": 3136, "len": 0.16, "vol": 0.16, "wave": "sine", "at": 0.11 },
      { "type": "noise", "len": 0.1, "vol": 0.3, "freq": 4500, "q": 1, "filter": "highpass" } ] },
    hit: { name: "Plain hit", layers: [
      { "type": "noise", "len": 0.1, "vol": 0.7, "freq": 1500, "q": 0.7, "filter": "bandpass" },
      { "type": "tone", "f": 170, "len": 0.15, "vol": 0.6, "wave": "square", "to": 60 } ] },
    weakPing: { name: "Weakness ping", layers: [
      { "type": "tone", "f": 1320, "len": 0.22, "vol": 0.28, "wave": "triangle", "at": 0.03 },
      { "type": "tone", "f": 1760, "len": 0.3, "vol": 0.26, "wave": "triangle", "at": 0.1 } ] },
    block: { name: "Block", layers: [
      { "type": "tone", "f": 900, "len": 0.1, "vol": 0.3, "wave": "square", "to": 500 },
      { "type": "noise", "len": 0.05, "vol": 0.3, "freq": 4000, "q": 1, "filter": "highpass" } ] },
    heal: { name: "Heal", layers: [
      { "type": "run", "notes": [72,76,79,84], "gap": 0.07, "len": 0.3, "vol": 0.3, "wave": "triangle" } ] },
    buff: { name: "Buff", layers: [
      { "type": "run", "notes": [67,72,76], "gap": 0.06, "len": 0.22, "vol": 0.26, "wave": "triangle" } ] },
    debuff: { name: "Debuff", layers: [
      { "type": "run", "notes": [72,67,62], "gap": 0.07, "len": 0.2, "vol": 0.28, "wave": "sawtooth" } ] },
    squeak: { name: "Rat squeak", layers: [
      { "type": "squeak" } ] },
    squeakSwarm: { name: "Rat swarm", layers: [
      { "type": "squeakSwarm" } ] },
    cheer: { name: "Cheer", layers: [
      { "type": "run", "notes": [76,79,83,88], "gap": 0.06, "len": 0.2, "vol": 0.24, "wave": "triangle" },
      { "type": "play", "name": "squeak" } ] },
    cheerBig: { name: "Big cheer (ultimate)", layers: [
      { "type": "run", "notes": [72,76,79,84,88,91], "gap": 0.07, "len": 0.3, "vol": 0.26, "wave": "triangle" },
      { "type": "play", "name": "squeak", "at": 0 },
      { "type": "play", "name": "squeak", "at": 0.12 },
      { "type": "play", "name": "squeak", "at": 0.3 },
      { "type": "play", "name": "squeak", "at": 0.46 },
      { "type": "play", "name": "squeak", "at": 0.62 },
      { "type": "tone", "len": 0.5, "vol": 0.18, "wave": "sine", "note": 96, "at": 0.5 },
      { "type": "noise", "len": 0.4, "vol": 0.12, "freq": 6000, "q": 1, "filter": "highpass", "at": 0.45 } ] },
    boom: { name: "Explosion", layers: [
      { "type": "noise", "len": 0.12, "vol": 0.8, "freq": 6000, "q": 0.6, "filter": "highpass" },
      { "type": "tone", "f": 95, "len": 1.1, "vol": 1, "wave": "sine", "to": 22, "attack": 0.004 },
      { "type": "tone", "f": 160, "len": 0.5, "vol": 0.6, "wave": "sawtooth", "to": 40, "attack": 0.004 },
      { "type": "noise", "len": 1.3, "vol": 0.9, "freq": 1400, "q": 0.5, "filter": "lowpass", "sweep": 70 },
      { "type": "noise", "len": 0.45, "vol": 0.6, "freq": 3500, "q": 0.6, "filter": "bandpass", "sweep": 500, "at": 0.04 },
      { "type": "noise", "len": 0.12, "vol": 0.45, "freq": 2200, "q": 1, "filter": "bandpass", "at": 0.18 },
      { "type": "noise", "len": 0.12, "vol": 0.37, "freq": 1900, "q": 1, "filter": "bandpass", "at": 0.3 },
      { "type": "noise", "len": 0.12, "vol": 0.29, "freq": 1600, "q": 1, "filter": "bandpass", "at": 0.45 },
      { "type": "noise", "len": 0.12, "vol": 0.21, "freq": 1300, "q": 1, "filter": "bandpass", "at": 0.62 } ] },
    ult: { name: "Ultimate", layers: [
      { "type": "tone", "f": 220, "len": 0.7, "vol": 0.35, "wave": "sawtooth", "to": 880, "attack": 0.05 },
      { "type": "tone", "f": 330, "len": 0.7, "vol": 0.25, "wave": "square", "to": 1320, "attack": 0.05 },
      { "type": "tone", "len": 0.5, "vol": 0.28, "wave": "triangle", "note": 69, "at": 0.65 },
      { "type": "tone", "len": 0.5, "vol": 0.28, "wave": "triangle", "note": 73, "at": 0.65 },
      { "type": "tone", "len": 0.5, "vol": 0.28, "wave": "triangle", "note": 76, "at": 0.65 },
      { "type": "tone", "len": 0.5, "vol": 0.28, "wave": "triangle", "note": 81, "at": 0.65 },
      { "type": "noise", "len": 0.35, "vol": 0.5, "freq": 2500, "q": 0.6, "filter": "bandpass", "at": 0.6 } ] },
    down: { name: "Knocked out", layers: [
      { "type": "tone", "f": 330, "len": 0.5, "vol": 0.4, "wave": "sawtooth", "to": 70 },
      { "type": "noise", "len": 0.3, "vol": 0.4, "freq": 600, "q": 0.6, "filter": "lowpass" } ] },
    summon: { name: "Summon", layers: [
      { "type": "run", "notes": [60,64,67,72], "gap": 0.05, "len": 0.14, "vol": 0.3, "wave": "square" } ] },
    wave: { name: "New wave", layers: [
      { "type": "run", "notes": [57,64,69,76], "gap": 0.1, "len": 0.3, "vol": 0.32, "wave": "square" } ] },
    victory: { name: "Victory", layers: [
      { "type": "run", "notes": [67,72,76,79,84], "gap": 0.13, "len": 0.32, "vol": 0.35, "wave": "square" },
      { "type": "run", "notes": [60,64,67,72,76], "gap": 0.13, "len": 0.5, "vol": 0.25, "wave": "triangle" } ] },
    defeat: { name: "Defeat", layers: [
      { "type": "run", "notes": [69,65,62,57,50], "gap": 0.22, "len": 0.5, "vol": 0.35, "wave": "sawtooth" } ] },
    // ---- DRLa (water). Retro-RPG style: instruments, bells and bloops, never recordings. Key of D minor (D F A C) so the kit sounds like one voice.
    // Every hit is built the same way: a crack (short bright noise), a body (taiko / timpani: the weight), the element's texture (splash, bubbles), a tail.
    drlaJabSwing: { name: "DRLa · Jab (flick)", vary: 1, layers: [
      { "type": "noise", "len": 0.11, "vol": 0.9, "freq": 2400, "q": 1.4, "filter": "bandpass", "sweep": 7000, "attack": 0.05 },
      { "type": "tone", "f": 520, "len": 0.08, "vol": 0.12, "wave": "sine", "to": 1500 } ] },
    drlaJabHit: { name: "DRLa · Jab (hit)", vary: 0.8, layers: [
      { "type": "noise", "len": 0.04, "vol": 0.7, "freq": 4500, "q": 0.8, "filter": "highpass" },
      { "type": "note", "inst": "taiko", "notes": [45], "vol": 0.55 },
      { "type": "noise", "len": 0.2, "vol": 0.4, "freq": 1900, "q": 0.9, "filter": "bandpass", "sweep": 500 },
      { "type": "bubbles", "n": 4, "spread": 0.16, "lo": 700, "hi": 1300, "vol": 0.16, "at": 0.03 },
      { "type": "note", "inst": "glock", "notes": [86], "len": 0.3, "vol": 0.12, "at": 0.01 } ] },
    drlaMarkStab: { name: "DRLa · Mark (thrust)", vary: 0.6, layers: [
      { "type": "noise", "len": 0.09, "vol": 0.9, "freq": 3000, "q": 1.6, "filter": "bandpass", "sweep": 8000, "attack": 0.05 },
      { "type": "fm", "f": 1200, "to": 2600, "ratio": 3.5, "index": 1.5, "len": 0.09, "vol": 0.1 } ] },
    drlaMarkLock: { name: "DRLa · Mark (hit, lock-on, the eye opens)", layers: [
      { "type": "noise", "len": 0.04, "vol": 0.6, "freq": 4200, "q": 0.8, "filter": "highpass" },
      { "type": "note", "inst": "tom", "notes": [52], "vol": 0.5 },
      { "type": "noise", "len": 0.14, "vol": 0.3, "freq": 1600, "q": 1, "filter": "bandpass", "sweep": 600 },
      { "type": "run", "notes": [81, 84, 86, 89], "gap": 0.055, "len": 0.035, "vol": 0.08, "wave": "square", "at": 0.08 },
      { "type": "fm", "note": 50, "ratio": 1.41, "index": 2.5, "bright": 0.5, "len": 1.1, "vol": 0.26, "at": 0.27 },
      { "type": "note", "inst": "glock", "notes": [74, 77, 81, 86], "gap": 0.025, "len": 0.6, "vol": 0.2, "at": 0.27 },
      { "type": "note", "inst": "strings", "notes": [62, 65, 69], "len": 0.55, "vol": 0.16, "at": 0.27 } ] },
    drlaUndertowSwirl: { name: "DRLa · Undertow (the swirl)", layers: [
      { "type": "noise", "len": 0.4, "vol": 0.45, "freq": 380, "q": 1.4, "filter": "bandpass", "sweep": 1500, "attack": 0.25, "lfo": 11, "lfoDepth": 220 },
      { "type": "note", "inst": "harp", "notes": [62, 65, 69, 72, 74, 77, 81], "gap": 0.04, "len": 0.4, "vol": 0.17 },
      { "type": "bubbles", "n": 8, "spread": 0.32, "lo": 400, "hi": 1100, "vol": 0.13, "fade": 0 },
      { "type": "note", "inst": "timpani", "notes": [38, 38, 38, 38], "gap": 0.07, "vol": 0.16, "at": 0.08 } ] },
    drlaUndertowGeyser: { name: "DRLa · Undertow (the geyser)", vary: 0.4, duck: 0.6, layers: [
      { "type": "noise", "len": 0.05, "vol": 0.65, "freq": 4000, "q": 0.8, "filter": "highpass" },
      { "type": "note", "inst": "taiko", "notes": [40], "vol": 0.7 },
      { "type": "note", "inst": "timpani", "notes": [38], "vol": 0.6 },
      { "type": "noise", "len": 0.55, "vol": 0.55, "freq": 1300, "q": 0.7, "filter": "bandpass", "sweep": 300 },
      { "type": "note", "inst": "brass", "notes": [50, 57, 62], "len": 0.28, "vol": 0.24, "at": 0.01 },
      { "type": "noise", "len": 0.45, "vol": 0.09, "freq": 6000, "q": 0.8, "filter": "highpass", "attack": 0.05, "at": 0.08 },
      { "type": "bubbles", "n": 10, "spread": 0.5, "lo": 450, "hi": 1300, "vol": 0.16, "at": 0.1 } ] },
    drlaNeedleZip: { name: "DRLa · Wait For It (the needle flies)", vary: 1, layers: [
      { "type": "fm", "f": 2200, "to": 3900, "ratio": 7.1, "index": 1.2, "len": 0.11, "vol": 0.11 },
      { "type": "noise", "len": 0.11, "vol": 0.6, "freq": 5000, "q": 2, "filter": "bandpass", "sweep": 9000, "attack": 0.08 } ] },
    drlaNeedleHit: { name: "DRLa · Wait For It (the needle hits)", vary: 0.8, layers: [
      { "type": "noise", "len": 0.03, "vol": 0.6, "freq": 6000, "q": 0.8, "filter": "highpass" },
      { "type": "note", "inst": "glock", "notes": [93], "len": 0.4, "vol": 0.3 },
      { "type": "note", "inst": "tom", "notes": [55], "vol": 0.6 },
      { "type": "noise", "len": 0.12, "vol": 0.25, "freq": 2200, "q": 1, "filter": "bandpass", "sweep": 700 },
      { "type": "bubbles", "n": 3, "spread": 0.12, "lo": 900, "hi": 1600, "vol": 0.13, "at": 0.03 } ] },
    drlaMonsoonCharge: { name: "DRLa · Monsoon (the wind-up)", layers: [
      { "type": "note", "inst": "harp", "notes": [50, 53, 57, 62, 65, 69, 74, 77, 81], "gap": 0.045, "len": 0.5, "vol": 0.15 },
      { "type": "note", "inst": "strings", "notes": [50, 57, 62, 65], "len": 0.62, "vol": 0.18 },
      { "type": "note", "inst": "choir", "notes": [62, 69], "len": 0.55, "vol": 0.12, "at": 0.08 },
      { "type": "noise", "len": 0.72, "vol": 0.35, "freq": 160, "q": 0.8, "filter": "lowpass", "attack": 0.55, "lfo": 5, "lfoDepth": 70 },
      { "type": "note", "inst": "timpani", "notes": [38, 38, 38, 38, 38, 38], "gap": 0.06, "vol": 0.22, "at": 0.34 } ] },
    drlaMonsoonSky: { name: "DRLa · Monsoon (the sky darkens)", layers: [
      { "type": "note", "inst": "gong", "notes": [38], "len": 1.2, "vol": 0.32 },
      { "type": "noise", "len": 0.75, "vol": 0.3, "freq": 300, "q": 0.9, "filter": "lowpass", "lfo": 7, "lfoDepth": 150 } ] },
    drlaMonsoonWave: { name: "DRLa · Monsoon (the wave rises)", layers: [
      { "type": "noise", "len": 0.26, "vol": 0.95, "freq": 350, "q": 1.2, "filter": "bandpass", "sweep": 2600, "attack": 0.22 },
      { "type": "note", "inst": "brass", "notes": [57, 62], "gap": 0.12, "len": 0.14, "vol": 0.2 } ] },
    drlaMonsoonImpact: { name: "DRLa · Monsoon (the wave crashes)", duck: 1.2, layers: [
      { "type": "noise", "len": 0.06, "vol": 0.7, "freq": 3800, "q": 0.8, "filter": "highpass" },
      { "type": "note", "inst": "orchhit", "notes": [50], "vol": 0.5 },
      { "type": "note", "inst": "taiko", "notes": [36], "vol": 0.75 },
      { "type": "note", "inst": "timpani", "notes": [38], "vol": 0.6, "at": 0.01 },
      { "type": "note", "inst": "crash", "vol": 0.3 },
      { "type": "noise", "len": 0.85, "vol": 0.6, "freq": 900, "q": 0.7, "filter": "bandpass", "sweep": 220 },
      { "type": "note", "inst": "brass", "notes": [62, 65, 69], "len": 0.5, "vol": 0.22, "at": 0.02 },
      { "type": "bubbles", "n": 14, "spread": 0.7, "lo": 400, "hi": 1300, "vol": 0.15, "at": 0.12 },
      { "type": "noise", "len": 1.2, "vol": 0.12, "freq": 5500, "q": 0.8, "filter": "highpass", "attack": 0.15, "lfo": 3, "lfoDepth": 1500, "at": 0.15 } ] },
    // ---- Jello: F major (F A C; MIDI 41 / 53 / 65 / 69 / 72 / 77 …), bouncy and cartoony: slide whistles, squeaks, taiko, glockenspiel ----
    jelloCheeseThrow: { name: "Jello · Cheese Toss (throw)", vary: 0.6, layers: [
      { "type": "noise", "len": 0.22, "vol": 0.16, "freq": 1200, "q": 1.2, "filter": "bandpass", "sweep": 3200, "attack": 0.1 },
      { "type": "tone", "f": 520, "to": 1150, "len": 0.2, "vol": 0.12, "wave": "sine", "attack": 0.02 },
      { "type": "squeak", "n": 1, "f": 1700, "up": 1.5, "vol": 0.12, "at": 0.03 } ] },
    jelloCheeseHit: { name: "Jello · Cheese Toss (splat)", vary: 0.8, layers: [
      { "type": "noise", "len": 0.05, "vol": 0.75, "freq": 5000, "q": 0.7, "filter": "highpass" },
      { "type": "note", "inst": "tom", "notes": [53], "vol": 1 },
      { "type": "noise", "len": 0.24, "vol": 0.8, "freq": 900, "q": 1.4, "filter": "bandpass", "sweep": 260, "lfo": 38, "lfoDepth": 300 },
      { "type": "bubbles", "n": 4, "spread": 0.15, "lo": 240, "hi": 520, "rise": 1.6, "vol": 0.2, "at": 0.02 },
      { "type": "note", "inst": "glock", "notes": [77, 81], "gap": 0.05, "vol": 0.12, "at": 0.06 } ] },
    jelloRatAdd: { name: "Jello · a rat joins (Rats stack)", vary: 1, layers: [
      { "type": "noise", "len": 0.02, "vol": 0.14, "freq": 4200, "q": 2, "filter": "bandpass" },
      { "type": "noise", "len": 0.02, "vol": 0.14, "freq": 3800, "q": 2, "filter": "bandpass", "at": 0.06 },
      { "type": "noise", "len": 0.02, "vol": 0.14, "freq": 4400, "q": 2, "filter": "bandpass", "at": 0.12 },
      { "type": "squeak", "n": 2, "f": 1600, "vol": 0.24, "at": 0.25 },
      { "type": "note", "inst": "glock", "notes": [84], "vol": 0.08, "at": 0.25 } ] },
    jelloRatCall: { name: "Jello · Call the Pack (whistle, the rats come running)", layers: [
      { "type": "tone", "note": 77, "to": 1046, "len": 0.14, "vol": 0.16, "wave": "sine", "attack": 0.01 },
      { "type": "run", "notes": [84, 81, 89], "gap": 0.11, "len": 0.14, "vol": 0.16, "wave": "sine", "at": 0.16 },
      { "type": "note", "inst": "pluck", "notes": [65, 69, 72], "gap": 0.05, "vol": 0.18, "at": 0.12 },
      { "type": "squeakSwarm", "n": 9, "spread": 0.55, "lo": 1400, "hi": 2300, "vol": 0.17, "fade": 0.3, "at": 0.3 },
      { "type": "noise", "len": 0.6, "vol": 0.1, "freq": 3500, "q": 2.5, "filter": "bandpass", "lfo": 22, "lfoDepth": 1600, "attack": 0.1, "at": 0.25 } ] },
    jelloGnawCast: { name: "Jello · Gnaw (wind-up)", layers: [
      { "type": "squeak", "n": 3, "f": 1500, "step": 1.12, "gap": 0.06, "vol": 0.18 },
      { "type": "noise", "len": 0.14, "vol": 0.1, "freq": 2500, "q": 1, "filter": "bandpass", "sweep": 5000, "attack": 0.08 } ] },
    jelloGnawChomp: { name: "Jello · Gnaw (first chomp)", vary: 0.7, layers: [
      { "type": "noise", "len": 0.07, "vol": 0.36, "freq": 1800, "q": 1.6, "filter": "bandpass", "lfo": 70, "lfoDepth": 900 },
      { "type": "note", "inst": "tom", "notes": [60], "vol": 0.4 } ] },
    jelloGnawHit: { name: "Jello · Gnaw (CHOMP)", duck: 0.4, vary: 0.5, layers: [
      { "type": "noise", "len": 0.04, "vol": 0.55, "freq": 5200, "q": 0.7, "filter": "highpass" },
      { "type": "noise", "len": 0.16, "vol": 0.55, "freq": 1500, "q": 1.4, "filter": "bandpass", "sweep": 700, "lfo": 64, "lfoDepth": 900 },
      { "type": "note", "inst": "taiko", "notes": [41], "vol": 0.7 },
      { "type": "fm", "note": 89, "ratio": 3.5, "index": 4, "len": 0.25, "vol": 0.12, "at": 0.03 },
      { "type": "fm", "note": 93, "ratio": 3.5, "index": 4, "len": 0.2, "vol": 0.09, "at": 0.08 },
      { "type": "squeak", "n": 1, "f": 1900, "up": 1.4, "vol": 0.2, "at": 0.12 } ] },
    jelloInfestation: { name: "Jello · Infestation (the stampede)", duck: 1.6, layers: [
      { "type": "note", "inst": "brass", "notes": [65, 69, 72, 77], "gap": 0.09, "len": 0.3, "vol": 0.24 },
      { "type": "tone", "note": 89, "to": 2093, "len": 0.25, "vol": 0.13, "wave": "sine", "attack": 0.02, "at": 0.05 },
      { "type": "note", "inst": "timpani", "notes": [41, 41, 41, 41, 41, 41, 41, 41, 41, 41, 41, 41], "gap": 0.06, "vol": 0.3, "at": 0.3 },
      { "type": "noise", "len": 1.0, "vol": 0.35, "freq": 220, "q": 0.7, "filter": "lowpass", "attack": 0.35, "lfo": 11, "lfoDepth": 120, "at": 0.3 },
      { "type": "squeakSwarm", "n": 42, "spread": 1.3, "lo": 1300, "hi": 2500, "vol": 0.2, "fade": 0.5, "at": 0.3 },
      { "type": "noise", "len": 0.9, "vol": 0.12, "freq": 3800, "q": 2.5, "filter": "bandpass", "lfo": 25, "lfoDepth": 1800, "attack": 0.2, "at": 0.35 },
      { "type": "note", "inst": "crash", "vol": 0.3, "at": 1.1 },
      { "type": "note", "inst": "brass", "notes": [65, 69, 72], "len": 0.5, "vol": 0.22, "at": 1.1 } ] },
    jelloRatGather: { name: "Jello · rats pile on (before the explosion)", layers: [
      { "type": "noise", "len": 0.02, "vol": 0.14, "freq": 4200, "q": 2, "filter": "bandpass" },
      { "type": "noise", "len": 0.02, "vol": 0.13, "freq": 3600, "q": 2, "filter": "bandpass", "at": 0.05 },
      { "type": "noise", "len": 0.02, "vol": 0.14, "freq": 4600, "q": 2, "filter": "bandpass", "at": 0.1 },
      { "type": "noise", "len": 0.02, "vol": 0.13, "freq": 3900, "q": 2, "filter": "bandpass", "at": 0.15 },
      { "type": "squeakSwarm", "n": 7, "spread": 0.4, "lo": 1500, "hi": 2300, "vol": 0.16, "fade": 0.2 } ] },
    jelloRatFuse: { name: "Jello · the rat pile swells (fuse)", layers: [
      { "type": "tone", "f": 420, "to": 1700, "len": 0.25, "vol": 0.13, "wave": "sine", "attack": 0.03 },
      { "type": "noise", "len": 0.25, "vol": 0.12, "freq": 6500, "q": 0.8, "filter": "highpass", "attack": 0.2, "lfo": 30, "lfoDepth": 2500 },
      { "type": "squeak", "n": 3, "f": 2000, "step": 1.15, "gap": 0.07, "len": 0.06, "vol": 0.15 } ] },
    jelloRatBoom: { name: "Jello · rat explosion (1-2 rats)", vary: 0.4, duck: 0.4, layers: [
      { "type": "play", "name": "boom" },
      { "type": "note", "inst": "taiko", "notes": [41], "vol": 0.6 },
      { "type": "tone", "f": 1500, "to": 320, "len": 0.5, "vol": 0.12, "wave": "sine", "attack": 0.01, "at": 0.06 },
      { "type": "squeak", "n": 2, "f": 2400, "up": 0.55, "step": 0.9, "gap": 0.12, "len": 0.14, "vol": 0.2, "at": 0.08 },
      { "type": "note", "inst": "glock", "notes": [77, 81, 84], "gap": 0.07, "vol": 0.1, "at": 0.3 } ] },
    jelloRatBoomBig: { name: "Jello · rat explosion (3-4 rats)", vary: 0.4, duck: 0.7, layers: [
      { "type": "play", "name": "boom" },
      { "type": "note", "inst": "taiko", "notes": [41], "vol": 0.8 },
      { "type": "note", "inst": "timpani", "notes": [29], "vol": 0.6, "at": 0.01 },
      { "type": "note", "inst": "crash", "vol": 0.28 },
      { "type": "tone", "f": 1700, "to": 300, "len": 0.55, "vol": 0.13, "wave": "sine", "attack": 0.01, "at": 0.05 },
      { "type": "tone", "f": 1300, "to": 260, "len": 0.6, "vol": 0.1, "wave": "sine", "attack": 0.01, "at": 0.14 },
      { "type": "squeak", "n": 4, "f": 2500, "up": 0.5, "step": 0.88, "gap": 0.09, "len": 0.14, "vol": 0.22, "at": 0.08 },
      { "type": "note", "inst": "glock", "notes": [77, 81, 84, 89], "gap": 0.06, "vol": 0.12, "at": 0.3 } ] },
    jelloRatBoomHuge: { name: "Jello · rat explosion (5 rats)", vary: 0.3, duck: 1.2, layers: [
      { "type": "play", "name": "boom" },
      { "type": "note", "inst": "orchhit", "notes": [53, 57, 60], "vol": 0.55 },
      { "type": "note", "inst": "taiko", "notes": [36], "vol": 0.85 },
      { "type": "note", "inst": "timpani", "notes": [29], "vol": 0.7, "at": 0.01 },
      { "type": "note", "inst": "crash", "vol": 0.35 },
      { "type": "note", "inst": "gong", "notes": [41], "vol": 0.25, "at": 0.02 },
      { "type": "note", "inst": "brass", "notes": [65, 69, 72, 77], "len": 0.6, "vol": 0.22, "at": 0.03 },
      { "type": "tone", "f": 1800, "to": 280, "len": 0.6, "vol": 0.13, "wave": "sine", "attack": 0.01, "at": 0.05 },
      { "type": "tone", "f": 1400, "to": 240, "len": 0.65, "vol": 0.11, "wave": "sine", "attack": 0.01, "at": 0.12 },
      { "type": "tone", "f": 2100, "to": 350, "len": 0.55, "vol": 0.1, "wave": "sine", "attack": 0.01, "at": 0.2 },
      { "type": "squeakSwarm", "n": 10, "spread": 0.5, "lo": 2000, "hi": 2800, "up": 0.5, "vol": 0.2, "fade": 0.4, "at": 0.08 },
      { "type": "note", "inst": "glock", "notes": [77, 81, 84, 89, 93], "gap": 0.05, "vol": 0.13, "at": 0.32 } ] },
    // ---- Oarebt (A major: A C# E, MIDI 57 / 61 / 64 / 69 / 73 / 76 …): squeaks, glockenspiel, chimes, snare, brass fanfares, fireworks ----
    oarebtSqueak: { name: "Oarebt · Sparkle Squeak (squeak)", vary: 0.6, layers: [
      { "type": "squeak", "n": 2, "f": 1750, "up": 1.35, "step": 1.12, "gap": 0.07, "vol": 0.22 },
      { "type": "fm", "note": 88, "ratio": 3.5, "index": 2, "len": 0.25, "vol": 0.07, "at": 0.05 },
      { "type": "noise", "len": 0.3, "vol": 0.05, "freq": 7000, "q": 1, "filter": "highpass", "attack": 0.12, "at": 0.08 } ] },
    oarebtSparkleHit: { name: "Oarebt · Sparkle Squeak (starry pop)", vary: 0.7, layers: [
      { "type": "noise", "len": 0.04, "vol": 0.85, "freq": 6000, "q": 0.8, "filter": "highpass" },
      { "type": "note", "inst": "tom", "notes": [64], "vol": 0.65 },
      { "type": "fm", "note": 81, "ratio": 3.5, "index": 3, "bright": 1, "len": 0.35, "vol": 0.28 },
      { "type": "note", "inst": "glock", "notes": [81, 85, 88, 93], "gap": 0.035, "vol": 0.14, "at": 0.02 },
      { "type": "noise", "len": 0.35, "vol": 0.08, "freq": 8000, "q": 1, "filter": "highpass", "at": 0.04 } ] },
    oarebtBatonTwirl: { name: "Oarebt · Baton Pass (twirl)", layers: [
      { "type": "noise", "len": 0.32, "vol": 0.16, "freq": 2600, "q": 2, "filter": "bandpass", "lfo": 16, "lfoDepth": 1400, "attack": 0.06 },
      { "type": "note", "inst": "glock", "notes": [76, 81], "gap": 0.08, "vol": 0.08, "at": 0.05 } ] },
    oarebtBatonThrow: { name: "Oarebt · Baton Pass (toss)", layers: [
      { "type": "tone", "note": 69, "to": 1760, "len": 0.32, "vol": 0.12, "wave": "sine", "attack": 0.02 },
      { "type": "noise", "len": 0.45, "vol": 0.14, "freq": 3200, "q": 2.4, "filter": "bandpass", "lfo": 20, "lfoDepth": 1800, "attack": 0.05 } ] },
    oarebtBatonCatch: { name: "Oarebt · Baton Pass (catch, fired up)", vary: 0.4, layers: [
      { "type": "noise", "len": 0.03, "vol": 0.45, "freq": 4500, "q": 1.2, "filter": "bandpass" },
      { "type": "note", "inst": "tom", "notes": [69], "vol": 0.35 },
      { "type": "fm", "note": 85, "ratio": 3.5, "index": 2.5, "len": 0.4, "vol": 0.15, "at": 0.01 },
      { "type": "note", "inst": "brass", "notes": [69, 73, 76], "len": 0.12, "vol": 0.16, "at": 0.08 },
      { "type": "note", "inst": "brass", "notes": [73, 76, 81], "len": 0.3, "vol": 0.18, "at": 0.2 },
      { "type": "note", "inst": "glock", "notes": [81, 85, 88], "gap": 0.04, "vol": 0.1, "at": 0.22 } ] },
    oarebtPepShout: { name: "Oarebt · Pep Talk (megaphone)", layers: [
      { "type": "squeak", "n": 1, "f": 1500, "up": 1.5, "vol": 0.18 },
      { "type": "note", "inst": "brass", "notes": [64, 69], "len": 0.14, "vol": 0.16, "at": 0.04 },
      { "type": "note", "inst": "brass", "notes": [69, 73, 76], "len": 0.2, "vol": 0.18, "at": 0.16 } ] },
    oarebtPepShake: { name: "Oarebt · Pep Talk (pom-poms shake)", layers: [
      { "type": "note", "inst": "shaker", "vol": 1.00 },
      { "type": "note", "inst": "shaker", "vol": 0.88, "at": 0.085 },
      { "type": "note", "inst": "shaker", "vol": 1.00, "at": 0.17 },
      { "type": "note", "inst": "shaker", "vol": 0.88, "at": 0.25 },
      { "type": "note", "inst": "shaker", "vol": 1.12, "at": 0.335 },
      { "type": "note", "inst": "snare", "vol": 0.18, "at": 0.42 } ] },
    oarebtPepBuff: { name: "Oarebt · Pep Talk (and up!)", layers: [
      { "type": "note", "inst": "snare", "vol": 0.3 },
      { "type": "note", "inst": "glock", "notes": [69, 73, 76, 81, 85], "gap": 0.045, "vol": 0.14 },
      { "type": "note", "inst": "brass", "notes": [69, 73, 76, 81], "len": 0.35, "vol": 0.2, "at": 0.05 },
      { "type": "tone", "note": 76, "to": 1760, "len": 0.22, "vol": 0.06, "wave": "triangle", "at": 0.02 } ] },
    oarebtCheerShout: { name: "Oarebt · Rallying Cheer (shout, drumroll)", duck: 2.2, layers: [
      { "type": "squeak", "n": 2, "f": 1500, "up": 1.5, "step": 1.2, "gap": 0.08, "vol": 0.2 },
      { "type": "note", "inst": "brass", "notes": [57, 64, 69], "len": 0.16, "vol": 0.2, "at": 0.04 },
      { "type": "note", "inst": "brass", "notes": [61, 69, 73], "len": 0.16, "vol": 0.2, "at": 0.18 },
      { "type": "note", "inst": "snare", "vol": 0.14, "at": 0.3 }, { "type": "note", "inst": "snare", "vol": 0.16, "at": 0.34 },
      { "type": "note", "inst": "snare", "vol": 0.18, "at": 0.38 }, { "type": "note", "inst": "snare", "vol": 0.2, "at": 0.42 },
      { "type": "note", "inst": "snare", "vol": 0.22, "at": 0.46 }, { "type": "note", "inst": "snare", "vol": 0.24, "at": 0.5 },
      { "type": "note", "inst": "snare", "vol": 0.26, "at": 0.54 }, { "type": "note", "inst": "snare", "vol": 0.28, "at": 0.58 },
      { "type": "note", "inst": "snare", "vol": 0.3, "at": 0.62 }, { "type": "note", "inst": "snare", "vol": 0.32, "at": 0.66 } ] },
    oarebtFireworkUp: { name: "Oarebt · Rallying Cheer (rockets go up)", layers: [
      { "type": "tone", "f": 600, "to": 2400, "len": 0.32, "vol": 0.09, "wave": "sine", "attack": 0.03 },
      { "type": "noise", "len": 0.34, "vol": 0.12, "freq": 3000, "q": 1.5, "filter": "bandpass", "sweep": 7000, "lfo": 30, "lfoDepth": 900, "attack": 0.08 } ] },
    oarebtCheerBoom: { name: "Oarebt · Rallying Cheer (fireworks, fanfare)", duck: 1.4, layers: [
      { "type": "noise", "len": 0.06, "vol": 0.8, "freq": 4000, "q": 0.7, "filter": "highpass" },
      { "type": "note", "inst": "taiko", "notes": [45], "vol": 0.6 },
      { "type": "note", "inst": "orchhit", "notes": [57, 61, 64], "vol": 0.45 },
      { "type": "note", "inst": "crash", "vol": 0.3, "at": 0.01 },
      { "type": "note", "inst": "brass", "notes": [69, 73, 76], "len": 0.18, "vol": 0.24, "at": 0.04 },
      { "type": "note", "inst": "brass", "notes": [73, 76, 81], "len": 0.18, "vol": 0.24, "at": 0.24 },
      { "type": "note", "inst": "brass", "notes": [69, 76, 81, 85], "len": 0.7, "vol": 0.26, "at": 0.44 },
      { "type": "note", "inst": "glock", "notes": [81, 85, 88, 93, 97], "gap": 0.04, "vol": 0.13, "at": 0.08 },
      { "type": "noise", "len": 0.9, "vol": 0.13, "freq": 6500, "q": 1, "filter": "highpass", "lfo": 34, "lfoDepth": 3000, "at": 0.12 },
      { "type": "note", "inst": "clap", "vol": 0.3, "at": 0.62 }, { "type": "note", "inst": "clap", "vol": 0.3, "at": 0.84 },
      { "type": "note", "inst": "clap", "vol": 0.25, "at": 0.95 }, { "type": "note", "inst": "clap", "vol": 0.32, "at": 1.06 } ] },
    oarebtFireworkPop: { name: "Oarebt · Rallying Cheer (second firework)", vary: 0.5, layers: [
      { "type": "noise", "len": 0.05, "vol": 0.5, "freq": 3500, "q": 0.8, "filter": "highpass" },
      { "type": "note", "inst": "tom", "notes": [57], "vol": 0.35 },
      { "type": "noise", "len": 0.6, "vol": 0.1, "freq": 7000, "q": 1, "filter": "highpass", "lfo": 40, "lfoDepth": 3000, "at": 0.06 },
      { "type": "fm", "note": 88, "ratio": 3.5, "index": 2, "len": 0.4, "vol": 0.08, "at": 0.08 } ] },
    // ---- Knotanother (E minor: E G B, MIDI 40 / 43 / 47 / 52 / 55 / 59 …): fists and earth, no magic: whooshes, taiko and tom thumps,
    //      cracks, rubble, a cartoon "bonk", low brass ----
    knotHeadbuttSwing: { name: "Knot · Headbutt (charge)", layers: [
      { "type": "noise", "len": 0.22, "vol": 0.5, "freq": 900, "q": 1, "filter": "bandpass", "sweep": 2400, "attack": 0.12 },
      { "type": "note", "inst": "tom", "notes": [45], "vol": 0.18, "at": 0.04 }, { "type": "note", "inst": "tom", "notes": [45], "vol": 0.22, "at": 0.14 } ] },
    knotHeadbuttHit: { name: "Knot · Headbutt (BONK, dizzy)", vary: 0.6, layers: [
      { "type": "noise", "len": 0.05, "vol": 0.8, "freq": 4500, "q": 0.8, "filter": "highpass" },
      { "type": "note", "inst": "taiko", "notes": [43], "vol": 0.5 },
      { "type": "tone", "f": 900, "to": 300, "len": 0.12, "vol": 0.22, "wave": "triangle" },
      { "type": "noise", "len": 0.14, "vol": 0.35, "freq": 600, "q": 0.8, "filter": "lowpass" },
      { "type": "note", "inst": "glock", "notes": [83, 79, 76, 79, 83, 79], "gap": 0.07, "vol": 0.08, "at": 0.14 } ] },
    knotBrawlSwing: { name: "Knot · Brawl & Brace (steps in)", layers: [
      { "type": "noise", "len": 0.12, "vol": 0.45, "freq": 1800, "q": 1, "filter": "bandpass", "sweep": 4200 },
      { "type": "note", "inst": "tom", "notes": [43], "vol": 0.2, "at": 0.03 } ] },
    knotJab: { name: "Knot · jab", vary: 0.8, layers: [
      { "type": "noise", "len": 0.04, "vol": 0.6, "freq": 5000, "q": 0.8, "filter": "highpass" },
      { "type": "note", "inst": "tom", "notes": [52], "vol": 0.85 },
      { "type": "noise", "len": 0.08, "vol": 0.4, "freq": 700, "q": 0.8, "filter": "lowpass" } ] },
    knotJab2: { name: "Knot · jab (second)", vary: 0.8, layers: [
      { "type": "noise", "len": 0.04, "vol": 0.6, "freq": 5200, "q": 0.8, "filter": "highpass" },
      { "type": "note", "inst": "tom", "notes": [55], "vol": 0.9 },
      { "type": "noise", "len": 0.08, "vol": 0.4, "freq": 700, "q": 0.8, "filter": "lowpass" } ] },
    knotUppercut: { name: "Knot · Brawl & Brace (UPPERCUT)", duck: 0.5, vary: 0.4, layers: [
      { "type": "noise", "len": 0.06, "vol": 0.9, "freq": 4500, "q": 0.7, "filter": "highpass" },
      { "type": "note", "inst": "taiko", "notes": [40], "vol": 0.9 },
      { "type": "note", "inst": "timpani", "notes": [40], "vol": 0.55, "at": 0.01 },
      { "type": "noise", "len": 0.5, "vol": 0.4, "freq": 420, "q": 1, "filter": "lowpass", "lfo": 26, "lfoDepth": 260, "at": 0.02 },
      { "type": "note", "inst": "brass", "notes": [40, 47, 52], "len": 0.3, "vol": 0.2, "at": 0.03 },
      { "type": "noise", "len": 0.3, "vol": 0.14, "freq": 2600, "q": 1.4, "filter": "bandpass", "lfo": 40, "lfoDepth": 1200, "at": 0.1 } ] },
    knotCounterCall: { name: "Knot · Counter (!)", layers: [
      { "type": "note", "inst": "brass", "notes": [52, 59], "len": 0.1, "vol": 0.2 },
      { "type": "noise", "len": 0.16, "vol": 0.4, "freq": 1600, "q": 1, "filter": "bandpass", "sweep": 4500, "at": 0.2 } ] },
    knotCounterHit: { name: "Knot · Counter (POW)", vary: 0.7, layers: [
      { "type": "noise", "len": 0.05, "vol": 0.8, "freq": 4800, "q": 0.8, "filter": "highpass" },
      { "type": "note", "inst": "taiko", "notes": [45], "vol": 0.5 },
      { "type": "note", "inst": "tom", "notes": [52], "vol": 0.45 },
      { "type": "noise", "len": 0.12, "vol": 0.4, "freq": 650, "q": 0.8, "filter": "lowpass" } ] },
    knotCoverDash: { name: "Knot · Cover (bounds over)", layers: [
      { "type": "note", "inst": "tom", "notes": [43], "vol": 0.35 },
      { "type": "noise", "len": 0.4, "vol": 0.35, "freq": 800, "q": 1, "filter": "bandpass", "sweep": 2200, "attack": 0.15, "at": 0.04 } ] },
    knotCoverLand: { name: "Knot · Cover (stomp, guard)", duck: 0.4, layers: [
      { "type": "note", "inst": "taiko", "notes": [40], "vol": 0.75 },
      { "type": "noise", "len": 0.35, "vol": 0.35, "freq": 450, "q": 1, "filter": "lowpass", "lfo": 22, "lfoDepth": 200 },
      { "type": "noise", "len": 0.04, "vol": 0.45, "freq": 4000, "q": 0.8, "filter": "highpass", "at": 0.08 },
      { "type": "note", "inst": "tom", "notes": [47], "vol": 0.4, "at": 0.08 },
      { "type": "note", "inst": "brass", "notes": [40, 47, 52, 55], "len": 0.45, "vol": 0.2, "at": 0.1 } ] },
    knotFortressCall: { name: "Knot · Nobody Gets Hurt! (wind-up)", duck: 2, layers: [
      { "type": "note", "inst": "timpani", "notes": [40], "vol": 0.3 },
      { "type": "note", "inst": "strings", "notes": [40, 47], "len": 0.9, "vol": 0.14 } ] },
    knotFistBump: { name: "Knot · fists pound together", vary: 0.5, layers: [
      { "type": "noise", "len": 0.04, "vol": 0.55, "freq": 4200, "q": 0.8, "filter": "highpass" },
      { "type": "note", "inst": "taiko", "notes": [47], "vol": 0.55 },
      { "type": "note", "inst": "brass", "notes": [52, 59], "len": 0.12, "vol": 0.16, "at": 0.02 } ] },
    knotFortressSlam: { name: "Knot · Nobody Gets Hurt! (GROUND SLAM)", duck: 1.4, layers: [
      { "type": "noise", "len": 0.07, "vol": 1, "freq": 4000, "q": 0.7, "filter": "highpass" },
      { "type": "note", "inst": "taiko", "notes": [36], "vol": 1 },
      { "type": "note", "inst": "timpani", "notes": [28], "vol": 0.8, "at": 0.01 },
      { "type": "note", "inst": "orchhit", "notes": [40, 47, 52], "vol": 0.5 },
      { "type": "note", "inst": "crash", "vol": 0.3, "at": 0.01 },
      { "type": "note", "inst": "gong", "notes": [40], "vol": 0.25, "at": 0.02 },
      { "type": "noise", "len": 1.1, "vol": 0.5, "freq": 380, "q": 1, "filter": "lowpass", "lfo": 18, "lfoDepth": 240, "at": 0.03 },
      { "type": "note", "inst": "brass", "notes": [40, 47, 52, 56], "len": 0.9, "vol": 0.26, "at": 0.12 },
      { "type": "noise", "len": 0.6, "vol": 0.14, "freq": 2600, "q": 1.4, "filter": "bandpass", "lfo": 36, "lfoDepth": 1200, "at": 0.15 } ] },
    // ---- Mlem (B minor: B D F#, MIDI 47 / 50 / 54 / 59 / 62 / 66 …): a hacker on energy drinks: square-wave blips, modem chirps,
    //      bitcrushed glitches (fast-wobbling noise), FM "data" bells, a tin can ----
    mlemScratchSwing: { name: "Mlem · Scratch.exe (pounce)", layers: [
      { "type": "noise", "len": 0.12, "vol": 0.45, "freq": 5000, "q": 1.2, "filter": "bandpass", "sweep": 1600 },
      { "type": "run", "notes": [83, 78, 74], "gap": 0.03, "len": 0.04, "vol": 0.07, "wave": "square" } ] },
    mlemScratchHit: { name: "Mlem · Scratch.exe (claws, glitch)", vary: 0.8, layers: [
      { "type": "noise", "len": 0.05, "vol": 0.9, "freq": 5200, "q": 0.8, "filter": "highpass" },
      { "type": "noise", "len": 0.04, "vol": 0.45, "freq": 4200, "q": 1.4, "filter": "bandpass", "at": 0.05 },
      { "type": "noise", "len": 0.04, "vol": 0.45, "freq": 3600, "q": 1.4, "filter": "bandpass", "at": 0.1 },
      { "type": "note", "inst": "tom", "notes": [59], "vol": 0.9 },
      { "type": "noise", "len": 0.18, "vol": 0.22, "freq": 2400, "q": 2, "filter": "bandpass", "lfo": 90, "lfoDepth": 2000, "at": 0.04 },
      { "type": "run", "notes": [90, 86, 95, 83], "gap": 0.025, "len": 0.03, "vol": 0.06, "wave": "square", "at": 0.06 } ] },
    mlemZeroDayType: { name: "Mlem · Zero-Day (typing)", layers: [
      { "type": "noise", "len": 0.02, "vol": 0.25, "freq": 3000, "q": 2, "filter": "bandpass" }, { "type": "noise", "len": 0.02, "vol": 0.22, "freq": 3400, "q": 2, "filter": "bandpass", "at": 0.05 },
      { "type": "noise", "len": 0.02, "vol": 0.25, "freq": 2800, "q": 2, "filter": "bandpass", "at": 0.09 }, { "type": "noise", "len": 0.02, "vol": 0.22, "freq": 3200, "q": 2, "filter": "bandpass", "at": 0.15 },
      { "type": "run", "notes": [71, 74, 78, 83], "gap": 0.04, "len": 0.05, "vol": 0.07, "wave": "square", "at": 0.17 },
      { "type": "tone", "f": 900, "to": 2400, "len": 0.25, "vol": 0.06, "wave": "square", "at": 0.24 } ] },
    mlemZeroDayLock: { name: "Mlem · Zero-Day (the padlock, glitching)", layers: [
      { "type": "note", "inst": "tom", "notes": [62], "vol": 0.3 },
      { "type": "fm", "note": 66, "ratio": 2.7, "index": 3, "len": 0.25, "vol": 0.1 },
      { "type": "noise", "len": 0.35, "vol": 0.16, "freq": 2000, "q": 2, "filter": "bandpass", "lfo": 70, "lfoDepth": 1600, "at": 0.15 } ] },
    mlemZeroDayOpen: { name: "Mlem · Zero-Day (lock pops, shatters)", vary: 0.4, layers: [
      { "type": "noise", "len": 0.04, "vol": 0.6, "freq": 4800, "q": 0.8, "filter": "highpass" },
      { "type": "fm", "note": 71, "ratio": 3.5, "index": 4, "bright": 1, "len": 0.4, "vol": 0.2 },
      { "type": "note", "inst": "glock", "notes": [83, 78, 74, 71, 66], "gap": 0.035, "vol": 0.11, "at": 0.03 },
      { "type": "run", "notes": [95, 90, 86, 83, 78], "gap": 0.03, "len": 0.03, "vol": 0.06, "wave": "square", "at": 0.05 } ] },
    mlemCanThrow: { name: "Mlem · Littering (toss)", layers: [
      { "type": "noise", "len": 0.3, "vol": 0.3, "freq": 1400, "q": 1.2, "filter": "bandpass", "sweep": 3600, "lfo": 14, "lfoDepth": 800, "attack": 0.06 },
      { "type": "tone", "f": 520, "to": 1300, "len": 0.25, "vol": 0.06, "wave": "triangle" } ] },
    mlemCanBonk: { name: "Mlem · Littering (BONK, can clatters)", vary: 0.6, layers: [
      { "type": "noise", "len": 0.04, "vol": 0.7, "freq": 5000, "q": 0.8, "filter": "highpass" },
      { "type": "fm", "note": 78, "ratio": 2.4, "index": 6, "len": 0.3, "vol": 0.34 },
      { "type": "note", "inst": "tom", "notes": [62], "vol": 0.95 },
      { "type": "tone", "f": 1100, "to": 380, "len": 0.14, "vol": 0.14, "wave": "triangle" },
      { "type": "fm", "note": 81, "ratio": 2.4, "index": 5, "len": 0.12, "vol": 0.1, "at": 0.42 },
      { "type": "fm", "note": 83, "ratio": 2.4, "index": 5, "len": 0.1, "vol": 0.08, "at": 0.56 },
      { "type": "fm", "note": 80, "ratio": 2.4, "index": 5, "len": 0.08, "vol": 0.06, "at": 0.65 } ] },
    mlemMatrixRain: { name: "Mlem · Matrix Breach (code rain)", duck: 2, layers: [
      { "type": "tone", "f": 220, "to": 110, "len": 0.5, "vol": 0.12, "wave": "square", "attack": 0.02 },
      { "type": "note", "inst": "strings", "notes": [47, 54, 59], "len": 0.9, "vol": 0.14 },
      { "type": "run", "notes": [71, 74, 78, 83, 86, 83, 78, 74, 78, 83, 90, 86], "gap": 0.06, "len": 0.05, "vol": 0.06, "wave": "square", "at": 0.1 },
      { "type": "noise", "len": 0.7, "vol": 0.08, "freq": 6000, "q": 1, "filter": "highpass", "lfo": 24, "lfoDepth": 3000, "attack": 0.2, "at": 0.1 } ] },
    mlemGlitch: { name: "Mlem · glitch", vary: 0.5, layers: [
      { "type": "noise", "len": 0.24, "vol": 0.6, "freq": 1800, "q": 2.5, "filter": "bandpass", "lfo": 110, "lfoDepth": 1600 },
      { "type": "run", "notes": [95, 83, 90, 78, 86], "gap": 0.03, "len": 0.03, "vol": 0.08, "wave": "square" } ] },
    mlemMatrixHit: { name: "Mlem · Matrix Breach (cosmic ERROR burst)", duck: 1.2, layers: [
      { "type": "noise", "len": 0.06, "vol": 0.9, "freq": 4000, "q": 0.7, "filter": "highpass" },
      { "type": "note", "inst": "taiko", "notes": [35], "vol": 0.8 },
      { "type": "note", "inst": "orchhit", "notes": [47, 50, 54], "vol": 0.5 },
      { "type": "note", "inst": "crash", "vol": 0.25, "at": 0.01 },
      { "type": "fm", "note": 59, "ratio": 3.5, "index": 4, "bright": 1, "len": 0.8, "vol": 0.22, "at": 0.01 },
      { "type": "note", "inst": "choir", "notes": [59, 62, 66], "len": 0.9, "vol": 0.16, "at": 0.04 },
      { "type": "tone", "f": 1600, "to": 120, "len": 0.5, "vol": 0.1, "wave": "square", "at": 0.02 },
      { "type": "note", "inst": "glock", "notes": [83, 86, 90, 95, 98], "gap": 0.04, "vol": 0.11, "at": 0.12 } ] },
    // ---- Soloko (G major: G B D, MIDI 55 / 59 / 62 / 67 / 71 / 74 / 79 …): a mafia boss who gambles: a wooden bat crack, a heavy
    //      gold chain, clacking clay chips, a roulette ball ticking to a stop, a finger snap, slot dings, coins and a brass jackpot.
    //      His Thunder is a short electric crackle (fast-wobbling bright noise) under the hits ----
    statusParalyze: { name: "Paralyzed (static crackle, anyone)", vary: 0.6, layers: [
      { "type": "noise", "len": 0.3, "vol": 0.4, "freq": 3800, "q": 1.6, "filter": "bandpass", "lfo": 55, "lfoDepth": 2800 },
      { "type": "tone", "f": 1400, "to": 500, "len": 0.18, "vol": 0.05, "wave": "square" },
      { "type": "noise", "len": 0.03, "vol": 0.3, "freq": 5200, "q": 0.8, "filter": "highpass", "at": 0.12 } ] },
    solokoBatSwing: { name: "Soloko · Batter Up (swing)", layers: [
      { "type": "noise", "len": 0.2, "vol": 0.8, "freq": 900, "q": 1.1, "filter": "bandpass", "sweep": 2400, "attack": 0.05 } ] },
    solokoBatHit: { name: "Soloko · Batter Up (wooden crack)", vary: 0.6, layers: [
      { "type": "noise", "len": 0.03, "vol": 0.9, "freq": 3200, "q": 0.9, "filter": "highpass" },
      { "type": "fm", "note": 67, "ratio": 1.5, "index": 2, "len": 0.09, "vol": 0.42 },
      { "type": "note", "inst": "tom", "notes": [55], "vol": 1 },
      { "type": "note", "inst": "taiko", "notes": [43], "vol": 0.45 },
      { "type": "noise", "len": 0.12, "vol": 0.16, "freq": 4200, "q": 1.4, "filter": "bandpass", "lfo": 80, "lfoDepth": 2400, "at": 0.03 } ] },
    solokoChainWhirl: { name: "Soloko · Gold Chain Lariat (chain whirling)", layers: [
      { "type": "noise", "len": 0.4, "vol": 0.6, "freq": 1200, "q": 1.2, "filter": "bandpass", "lfo": 9, "lfoDepth": 700, "attack": 0.08 },
      { "type": "noise", "len": 0.36, "vol": 0.14, "freq": 5200, "q": 2, "filter": "bandpass", "lfo": 28, "lfoDepth": 1800, "at": 0.04 } ] },
    solokoLariatHit: { name: "Soloko · Gold Chain Lariat (clothesline, chain jangle)", vary: 0.6, layers: [
      { "type": "noise", "len": 0.05, "vol": 0.8, "freq": 2400, "q": 0.8, "filter": "highpass" },
      { "type": "note", "inst": "taiko", "notes": [43], "vol": 0.75 },
      { "type": "note", "inst": "tom", "notes": [50], "vol": 0.7 },
      { "type": "fm", "note": 79, "ratio": 2.9, "index": 4, "len": 0.2, "vol": 0.1, "at": 0.03 },
      { "type": "fm", "note": 83, "ratio": 2.9, "index": 4, "len": 0.16, "vol": 0.08, "at": 0.08 },
      { "type": "fm", "note": 86, "ratio": 2.9, "index": 4, "len": 0.14, "vol": 0.06, "at": 0.13 },
      { "type": "noise", "len": 0.16, "vol": 0.16, "freq": 4400, "q": 1.4, "filter": "bandpass", "lfo": 70, "lfoDepth": 2200, "at": 0.04 } ] },
    solokoChipsToss: { name: "Soloko · Chip In (chips flicked)", layers: [
      { "type": "noise", "len": 0.02, "vol": 0.6, "freq": 3600, "q": 3, "filter": "bandpass" },
      { "type": "noise", "len": 0.02, "vol": 0.55, "freq": 3000, "q": 3, "filter": "bandpass", "at": 0.04 },
      { "type": "noise", "len": 0.25, "vol": 0.4, "freq": 1600, "q": 1.2, "filter": "bandpass", "sweep": 3200, "attack": 0.05, "at": 0.03 } ] },
    solokoChipsShield: { name: "Soloko · Chip In (chips stack, shields up)", layers: [
      { "type": "noise", "len": 0.02, "vol": 0.4, "freq": 3400, "q": 3, "filter": "bandpass" },
      { "type": "noise", "len": 0.02, "vol": 0.36, "freq": 3000, "q": 3, "filter": "bandpass", "at": 0.05 },
      { "type": "noise", "len": 0.02, "vol": 0.32, "freq": 2700, "q": 3, "filter": "bandpass", "at": 0.1 },
      { "type": "note", "inst": "glock", "notes": [67, 71, 74, 79], "gap": 0.04, "vol": 0.13, "at": 0.12 },
      { "type": "note", "inst": "bell", "notes": [79], "vol": 0.09, "at": 0.24 } ] },
    solokoRouletteSpin: { name: "Soloko · Roulette Spin (the wheel spins, the ball ticks to a stop)", duck: 1.2, layers: [
      { "type": "noise", "len": 1.0, "vol": 0.12, "freq": 700, "q": 1, "filter": "lowpass", "lfo": 6, "lfoDepth": 300, "attack": 0.1 },
      { "type": "noise", "len": 0.014, "vol": 0.512, "freq": 2700, "q": 3, "filter": "bandpass", "at": 0 },
      { "type": "noise", "len": 0.014, "vol": 0.493, "freq": 3200, "q": 3, "filter": "bandpass", "at": 0.045 },
      { "type": "noise", "len": 0.014, "vol": 0.474, "freq": 2700, "q": 3, "filter": "bandpass", "at": 0.098 },
      { "type": "noise", "len": 0.014, "vol": 0.454, "freq": 3200, "q": 3, "filter": "bandpass", "at": 0.16 },
      { "type": "noise", "len": 0.014, "vol": 0.435, "freq": 2700, "q": 3, "filter": "bandpass", "at": 0.232 },
      { "type": "noise", "len": 0.014, "vol": 0.416, "freq": 3200, "q": 3, "filter": "bandpass", "at": 0.316 },
      { "type": "noise", "len": 0.014, "vol": 0.397, "freq": 2700, "q": 3, "filter": "bandpass", "at": 0.415 },
      { "type": "noise", "len": 0.014, "vol": 0.378, "freq": 3200, "q": 3, "filter": "bandpass", "at": 0.53 },
      { "type": "noise", "len": 0.014, "vol": 0.358, "freq": 2700, "q": 3, "filter": "bandpass", "at": 0.665 },
      { "type": "noise", "len": 0.014, "vol": 0.339, "freq": 3200, "q": 3, "filter": "bandpass", "at": 0.823 },
      { "type": "noise", "len": 0.014, "vol": 0.32, "freq": 2700, "q": 3, "filter": "bandpass", "at": 1.008 },
      { "type": "note", "inst": "strings", "notes": [55, 62, 67], "len": 1.0, "vol": 0.1, "at": 0.1 },
      { "type": "tone", "f": 300, "to": 150, "len": 0.9, "vol": 0.05, "wave": "triangle", "attack": 0.05 } ] },
    solokoRouletteHit: { name: "Soloko · Roulette Spin (it lands... THUNDER)", duck: 1.2, layers: [
      { "type": "noise", "len": 0.08, "vol": 0.95, "freq": 3600, "q": 0.7, "filter": "highpass" },
      { "type": "note", "inst": "taiko", "notes": [31], "vol": 0.95 },
      { "type": "note", "inst": "timpani", "notes": [31], "vol": 0.7, "at": 0.01 },
      { "type": "note", "inst": "orchhit", "notes": [55, 59, 62], "vol": 0.45 },
      { "type": "note", "inst": "crash", "vol": 0.3, "at": 0.01 },
      { "type": "noise", "len": 0.9, "vol": 0.45, "freq": 420, "q": 1, "filter": "lowpass", "lfo": 16, "lfoDepth": 260, "at": 0.03 },
      { "type": "noise", "len": 0.4, "vol": 0.2, "freq": 4600, "q": 1.4, "filter": "bandpass", "lfo": 60, "lfoDepth": 2600, "at": 0.03 },
      { "type": "note", "inst": "brass", "notes": [43, 50, 55, 59], "len": 0.7, "vol": 0.22, "at": 0.1 },
      { "type": "note", "inst": "glock", "notes": [86, 83, 79, 74, 71], "gap": 0.05, "vol": 0.09, "at": 0.18 } ] },
    solokoSnap: { name: "Soloko · *snap*", layers: [
      { "type": "noise", "len": 0.03, "vol": 1, "freq": 2600, "q": 1.6, "filter": "bandpass" },
      { "type": "noise", "len": 0.015, "vol": 0.8, "freq": 6000, "q": 0.8, "filter": "highpass" },
      { "type": "note", "inst": "clap", "vol": 0.55 },
      { "type": "noise", "len": 0.05, "vol": 0.25, "freq": 4800, "q": 1.4, "filter": "bandpass", "lfo": 70, "lfoDepth": 2000, "at": 0.01 } ] },
    solokoCoinRain: { name: "Soloko · Jackpot (coins pour and bounce)", duck: 1.6, layers: [
      { "type": "noise", "len": 0.5, "vol": 0.22, "freq": 6500, "q": 0.9, "filter": "highpass", "lfo": 30, "lfoDepth": 2500, "attack": 0.25 },
      { "type": "note", "inst": "glock", "notes": [79, 83, 86, 91, 95, 98], "gap": 0.05, "vol": 0.06, "at": 0.05 },
      { "type": "noise", "len": 0.9, "vol": 0.16, "freq": 7200, "q": 1, "filter": "highpass", "lfo": 45, "lfoDepth": 3000, "at": 0.42 },
      { "type": "fm", "note": 98, "ratio": 2.9, "index": 3, "len": 0.07, "vol": 0.084, "at": 0.42 },
      { "type": "fm", "note": 100, "ratio": 2.9, "index": 3, "len": 0.07, "vol": 0.082, "at": 0.488 },
      { "type": "fm", "note": 88, "ratio": 2.9, "index": 3, "len": 0.07, "vol": 0.08, "at": 0.542 },
      { "type": "fm", "note": 88, "ratio": 2.9, "index": 3, "len": 0.07, "vol": 0.078, "at": 0.604 },
      { "type": "fm", "note": 86, "ratio": 2.9, "index": 3, "len": 0.07, "vol": 0.076, "at": 0.645 },
      { "type": "fm", "note": 93, "ratio": 2.9, "index": 3, "len": 0.07, "vol": 0.074, "at": 0.711 },
      { "type": "fm", "note": 100, "ratio": 2.9, "index": 3, "len": 0.07, "vol": 0.073, "at": 0.738 },
      { "type": "fm", "note": 93, "ratio": 2.9, "index": 3, "len": 0.07, "vol": 0.071, "at": 0.782 },
      { "type": "fm", "note": 100, "ratio": 2.9, "index": 3, "len": 0.07, "vol": 0.07, "at": 0.811 },
      { "type": "fm", "note": 98, "ratio": 2.9, "index": 3, "len": 0.07, "vol": 0.069, "at": 0.839 },
      { "type": "fm", "note": 93, "ratio": 2.9, "index": 3, "len": 0.07, "vol": 0.068, "at": 0.869 },
      { "type": "fm", "note": 98, "ratio": 2.9, "index": 3, "len": 0.07, "vol": 0.066, "at": 0.922 },
      { "type": "fm", "note": 98, "ratio": 2.9, "index": 3, "len": 0.07, "vol": 0.064, "at": 0.99 },
      { "type": "fm", "note": 86, "ratio": 2.9, "index": 3, "len": 0.07, "vol": 0.062, "at": 1.041 },
      { "type": "fm", "note": 86, "ratio": 2.9, "index": 3, "len": 0.07, "vol": 0.06, "at": 1.11 },
      { "type": "fm", "note": 91, "ratio": 2.9, "index": 3, "len": 0.07, "vol": 0.058, "at": 1.16 },
      { "type": "fm", "note": 91, "ratio": 2.9, "index": 3, "len": 0.07, "vol": 0.057, "at": 1.199 },
      { "type": "fm", "note": 98, "ratio": 2.9, "index": 3, "len": 0.07, "vol": 0.055, "at": 1.248 } ] },
    solokoJackpotHit: { name: "Soloko · Jackpot (gold lands, brass fanfare)", duck: 1.2, layers: [
      { "type": "noise", "len": 0.05, "vol": 0.8, "freq": 3600, "q": 0.7, "filter": "highpass" },
      { "type": "note", "inst": "taiko", "notes": [36], "vol": 0.8 },
      { "type": "note", "inst": "crash", "vol": 0.26, "at": 0.01 },
      { "type": "note", "inst": "brass", "notes": [55, 59, 62, 67], "len": 0.22, "vol": 0.22, "at": 0.02 },
      { "type": "note", "inst": "brass", "notes": [59, 62, 67, 71], "len": 0.7, "vol": 0.24, "at": 0.22 },
      { "type": "note", "inst": "glock", "notes": [79, 83, 86, 91, 95, 98], "gap": 0.04, "vol": 0.1, "at": 0.06 },
      { "type": "note", "inst": "bell", "notes": [91, 86, 95, 91], "gap": 0.09, "vol": 0.06, "at": 0.3 },
      { "type": "noise", "len": 0.3, "vol": 0.14, "freq": 4800, "q": 1.4, "filter": "bandpass", "lfo": 60, "lfoDepth": 2400, "at": 0.02 } ] },
  },
  songs: {
    home: { name: "Home (title screen)", bpm: 76, barSteps: 16,
      chords: [
      [41, 0], [38, 1], [46, 0], [48, 0], [41, 0], [45, 1], [46, 0], [48, 0],
      [38, 1], [46, 0], [41, 0], [48, 0], [38, 1], [46, 0], [48, 0], [41, 0] ],
      melody: [
        [0, 72, 6], [6, 74, 2], [8, 76, 4], [12, 77, 4], [16, 81, 8], [24, 79, 4], [28, 77, 4], [32, 74, 6], [38, 77, 2], [40, 79, 4],
        [44, 82, 4], [48, 81, 8], [56, 79, 4], [60, 76, 4], [64, 77, 6], [70, 79, 2], [72, 81, 4], [76, 84, 4], [80, 83, 8], [88, 81, 4],
        [92, 79, 4], [96, 82, 6], [102, 81, 2], [104, 79, 4], [108, 77, 4], [112, 76, 12], [124, 79, 4], [128, 77, 6], [134, 81, 2], [136, 86, 8],
        [144, 84, 6], [150, 82, 2], [152, 81, 4], [156, 77, 4], [160, 81, 6], [166, 79, 2], [168, 77, 4], [172, 72, 4], [176, 74, 6], [182, 76, 2],
        [184, 79, 8], [192, 81, 6], [198, 77, 2], [200, 74, 4], [204, 77, 4], [208, 82, 8], [216, 79, 4], [220, 77, 4], [224, 76, 4], [228, 79, 4],
        [232, 84, 8], [240, 77, 16] ],
      melodyVoices: [{ "inst": "bell", "vol": 0.3 }],
      tracks: [
        { name: "Bass pluck", inst: "pluck", vol: 0.45, len: 7, hits: [
          { "k": 0, "tone": "root" },
          { "k": 8, "tone": "fifth", "vol": 0.3 } ] },
        { name: "Harp", inst: "pluck", vol: 0.13, len: 3, hits: [
          { "k": 0, "tone": "root", "off": 24 },
          { "k": 2, "tone": "third", "off": 24 },
          { "k": 4, "tone": "fifth", "off": 24 },
          { "k": 6, "tone": "root", "off": 36 },
          { "k": 8, "tone": "third", "off": 36 },
          { "k": 10, "tone": "root", "off": 36 },
          { "k": 12, "tone": "fifth", "off": 24 },
          { "k": 14, "tone": "third", "off": 24 } ] },
        { name: "Pad", inst: "strings", vol: 0.1, len: 16, hits: [
          { "k": 0, "tone": "chord", "off": 12 } ] } ] },
    battle: { name: "Battle", bpm: 156, barSteps: 16,
      chords: [
      [40, 1], [36, 0], [38, 0], [35, 1], [40, 1], [36, 0], [38, 0], [35, 0],
      [36, 0], [38, 0], [40, 1], [35, 1], [36, 0], [38, 0], [35, 0], [40, 1] ],
      melody: [
        [0, 76, 4], [4, 79, 4], [8, 83, 6], [14, 81, 2], [16, 79, 4], [20, 76, 4], [24, 72, 6], [30, 76, 2], [32, 78, 4], [36, 81, 4],
        [40, 86, 6], [46, 83, 2], [48, 83, 8], [56, 81, 4], [60, 78, 4], [64, 79, 4], [68, 83, 4], [72, 88, 6], [78, 86, 2], [80, 84, 4],
        [84, 79, 4], [88, 76, 6], [94, 79, 2], [96, 81, 4], [100, 78, 4], [104, 74, 4], [108, 78, 4], [112, 75, 4], [116, 78, 4], [120, 83, 8],
        [128, 84, 6], [134, 83, 2], [136, 79, 4], [140, 84, 4], [144, 86, 6], [150, 84, 2], [152, 81, 4], [156, 86, 4], [160, 83, 6], [166, 79, 2],
        [168, 76, 4], [172, 79, 4], [176, 78, 4], [180, 83, 4], [184, 86, 8], [192, 84, 4], [196, 79, 4], [200, 84, 4], [204, 88, 4], [208, 86, 4],
        [212, 81, 4], [216, 86, 4], [220, 90, 4], [224, 87, 6], [230, 83, 2], [232, 87, 4], [236, 90, 4], [240, 88, 12] ],
      melodyVoices: [{ "inst": "brass", "vol": 0.32 }],
      tracks: [
        { name: "Bass", inst: "bass", vol: 0.42, len: 1.7, hits: [
          { "k": 0, "tone": "root", "off": 0 },
          { "k": 2, "tone": "root", "off": 0 },
          { "k": 4, "tone": "root", "off": 0 },
          { "k": 6, "tone": "root", "off": 12 },
          { "k": 8, "tone": "root", "off": 0 },
          { "k": 10, "tone": "root", "off": 0 },
          { "k": 12, "tone": "root", "off": 0 },
          { "k": 14, "tone": "root", "off": 12 } ] },
        { name: "Arpeggio", inst: "pluck", vol: 0.11, len: 1.6, hits: [
          { "k": 0, "tone": "root", "off": 24 },
          { "k": 1, "tone": "third", "off": 24 },
          { "k": 2, "tone": "fifth", "off": 24 },
          { "k": 3, "tone": "third", "off": 24 },
          { "k": 4, "tone": "root", "off": 24 },
          { "k": 5, "tone": "third", "off": 24 },
          { "k": 6, "tone": "fifth", "off": 24 },
          { "k": 7, "tone": "third", "off": 24 },
          { "k": 8, "tone": "root", "off": 24 },
          { "k": 9, "tone": "third", "off": 24 },
          { "k": 10, "tone": "fifth", "off": 24 },
          { "k": 11, "tone": "third", "off": 24 },
          { "k": 12, "tone": "root", "off": 24 },
          { "k": 13, "tone": "third", "off": 24 },
          { "k": 14, "tone": "fifth", "off": 24 },
          { "k": 15, "tone": "third", "off": 24 } ] },
        { name: "Strings", inst: "strings", vol: 0.15, len: 16, hits: [
          { "k": 0, "tone": "chord", "off": 24 } ] },
        { name: "Kick", inst: "kick", vol: 0.7, hits: [
          { "k": 0 },
          { "k": 8 },
          { "k": 10, "vol": 0.5, "bars": {"every": 2, "at": [1]} } ] },
        { name: "Snare", inst: "snare", vol: 0.4, hits: [
          { "k": 4 },
          { "k": 12 },
          { "k": 12, "vol": 0.2, "bars": {"every": 8, "at": [7]} },
          { "k": 13, "vol": 0.3, "bars": {"every": 8, "at": [7]} },
          { "k": 14, "vol": 0.4, "bars": {"every": 8, "at": [7]} },
          { "k": 15, "vol": 0.5, "bars": {"every": 8, "at": [7]} } ] },
        { name: "Hi-hat", inst: "hat", vol: 0.07, hits: [
          { "k": 0 },
          { "k": 2 },
          { "k": 4 },
          { "k": 6 },
          { "k": 8 },
          { "k": 10 },
          { "k": 12 },
          { "k": 14, "open": true } ] },
        { name: "Crash", inst: "crash", vol: 0.25, hits: [
          { "k": 0, "bars": {"every": 8, "at": [0]} } ] } ] },
    boss: { name: "Void Titan (boss)", bpm: 168, barSteps: 16,
      chords: [
      [38, 1], [34, 0], [31, 1], [33, 0], [38, 1], [34, 0], [36, 0], [33, 0] ],
      melody: [
        [0, 74, 4], [4, 77, 4], [8, 81, 4], [12, 86, 4], [16, 84, 6], [22, 82, 2], [24, 81, 4], [28, 77, 4], [32, 82, 4], [36, 79, 4],
        [40, 74, 4], [44, 79, 4], [48, 85, 8], [56, 81, 4], [60, 85, 4], [64, 86, 6], [70, 84, 2], [72, 82, 4], [76, 81, 4], [80, 82, 6],
        [86, 81, 2], [88, 79, 4], [92, 77, 4], [96, 79, 4], [100, 84, 4], [104, 79, 4], [108, 76, 4], [112, 81, 4], [116, 85, 4], [120, 88, 8] ],
      melodyVoices: [{ "inst": "brass", "vol": 0.34 },{ "inst": "strings", "vol": 0.16, "off": -12 }],
      tracks: [
        { name: "Galloping bass", inst: "bass", vol: 0.28, len: 0.95, hits: [
          { "k": 0, "tone": "root", "vol": 0.5 },
          { "k": 1, "tone": "root" },
          { "k": 2, "tone": "root", "off": 12 },
          { "k": 3, "tone": "root" },
          { "k": 4, "tone": "root", "vol": 0.5 },
          { "k": 5, "tone": "root" },
          { "k": 6, "tone": "root", "off": 12 },
          { "k": 7, "tone": "root" },
          { "k": 8, "tone": "root", "vol": 0.5 },
          { "k": 9, "tone": "root" },
          { "k": 10, "tone": "root", "off": 12 },
          { "k": 11, "tone": "root" },
          { "k": 12, "tone": "root", "vol": 0.5 },
          { "k": 13, "tone": "root" },
          { "k": 14, "tone": "root", "off": 12 },
          { "k": 15, "tone": "root" } ] },
        { name: "Strings", inst: "strings", vol: 0.17, len: 16, hits: [
          { "k": 0, "tone": "chord", "off": 24 } ] },
        { name: "Brass stabs", inst: "brass", vol: 0.12, len: 6, hits: [
          { "k": 0, "tone": "chord", "off": 24 },
          { "k": 10, "tone": "chord", "off": 24, "len": 2, "vol": 0.1 } ] },
        { name: "Timpani", inst: "timpani", vol: 0.55, hits: [
          { "k": 0, "tone": "root", "off": 12 },
          { "k": 3, "tone": "root", "off": 12 },
          { "k": 6, "tone": "root", "off": 12 } ] },
        { name: "Kick", inst: "kick", vol: 0.6, hits: [
          { "k": 0 },
          { "k": 4 },
          { "k": 8 },
          { "k": 12 } ] },
        { name: "Snare", inst: "snare", vol: 0.5, hits: [
          { "k": 4 },
          { "k": 12 } ] },
        { name: "Hi-hat", inst: "hat", vol: 0.05, hits: [
          { "k": 0 },
          { "k": 1 },
          { "k": 2 },
          { "k": 3 },
          { "k": 4 },
          { "k": 5 },
          { "k": 6 },
          { "k": 7 },
          { "k": 8 },
          { "k": 9 },
          { "k": 10 },
          { "k": 11 },
          { "k": 12 },
          { "k": 13 },
          { "k": 14, "open": true },
          { "k": 15 } ] },
        { name: "Crash", inst: "crash", vol: 0.3, hits: [
          { "k": 0, "bars": {"every": 4, "at": [0]} } ] } ] }
  },
};
