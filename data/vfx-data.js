// Animation presets as data, so FloofStudio's Effects editor can change them. js/vfx.js plays them.
//
// A preset is a list of layers. Each layer says what to draw, where, and when:
//   type    ring | flash | slash | fang | burst | sparks | cheerLines | stars | sparkles | cheer | rise | projectile | glitch
//           blade (thin razor-sharp water cuts: arc or aimed needle, 1 to 3 claw strokes) | eyeMark (lock-on sigil)
//           liquid (gooey blob water in three flat tones, no outlines; mode splash | wave | burst | jet)
//           cel-shaded: swoosh (a tapered crescent trail) | crown (splash spikes) | ripple (flat ground ring) | speedlines | hitstop (freeze frames) | punch (zoom pop)
//           ("burst" shape "tear" is a cel droplet; "shape" ring/line take `ink` for a dark outline)
//   at      "target" (default) or "caster": which card the layer is placed on
//   ox, oy  pixel offset from the middle of that card;  oyf  offset as a fraction of the card's height
//   delay   seconds before the layer starts;  life  seconds it lasts
//   color   "#rrggbb", a list (one is picked at random), or "$color" = the colour of the attack's element ("$color|#ff4de0" = with a fallback)
//   [a, b]  wherever a number is a pair, the game picks a random value in between each time
//   skipIfSelf  skip this layer when the caster and the target are the same card
//   once        area attacks play a hit look on every target: with once, this layer plays only for the first one (a wide sweep across the whole row)
// "cast" presets (what happens before damage lands) also have `ms`: how long the game waits before the hit shows.
// Presets the game still draws with code (not editable yet): cast swarm, matrix, rallyingCheer, fortress; effect rat, ratGather.
FG.VFX = {
  impact: {
    jab: { name: "Halberd jab (water)", layers: [
      { type: "blade", r: 105, a0: -160, a1: -20, oy: 60, thick: 17, drops: 6, life: 0.26, color: "$color" },
      { type: "liquid", mode: "splash", r: 26, n: 14, size: [2.4, 5], speed: [240, 520], spread: 140, oyf: 0.1, delay: 0.08, life: 0.75, color: "$color" },
      { type: "emitter", n: 5, shape: "soft", color: "#dff6ff", size0: [16, 30], size1: 0, alpha0: 0.55, alpha1: 0, speed: [20, 80], life: [0.45, 0.8], gravity: -50, drag: 0.93, radius: 30, delay: 0.08 },
      { type: "emitter", n: 6, over: 0.12, shape: "diamond", color: "#ffffff", size0: [5, 10], size1: 0, alpha0: 1, alpha1: 0, speed: [50, 190], life: [0.3, 0.55], drag: 0.9, radius: 40, add: true, spin: 200, delay: 0.08 },
      { type: "ripple", ink: false, r0: 10, r1: 90, w: 9, oyf: 0.3, delay: 0.08, life: 0.5, color: "$color" },
      { type: "hitstop", ms: 50, delay: 0.08 } ] },
    mark: { name: "Eyes on You (water)", layers: [
      { type: "blade", r: 165, a0: -135, a1: -48, oy: 140, thick: 13, drops: 7, life: 0.24, color: "$color" },
      { type: "eyeMark", size: 170, life: 1, delay: 0.1, color: "$color" },
      { type: "liquid", mode: "splash", r: 26, n: 10, size: [2.4, 4.5], speed: [200, 420], spread: 140, oyf: 0.1, delay: 0.1, life: 0.75, color: "$color" },
      { type: "emitter", n: 5, shape: "soft", color: "#dff6ff", size0: [16, 30], size1: 0, alpha0: 0.55, alpha1: 0, speed: [20, 80], life: [0.45, 0.8], gravity: -50, drag: 0.93, radius: 30, delay: 0.12 },
      { type: "emitter", n: 14, over: 0.3, shape: "diamond", color: "#ffffff", size0: [5, 9], size1: 0, alpha0: 1, alpha1: 0, speed: [10, 50], life: [0.4, 0.7], radius: 85, gravity: -30, add: true, spin: 160, delay: 0.14 },
      { type: "ripple", ink: false, r0: 10, r1: 120, w: 9, oyf: 0.3, delay: 0.1, life: 0.5, color: "$color" },
      { type: "hitstop", ms: 60, delay: 0.1 }, { type: "sound", name: "weakPing", delay: 0.14 } ] },
    undertow: { name: "Undertow (water)", layers: [
      { type: "blade", r: 100, a0: 190, a1: -30, squash: 0.72, thick: 18, claws: 2, gap: 17, drops: 6, life: 0.36, color: "$color" },
      { type: "blade", r: 62, a0: 30, a1: 350, squash: 0.72, thick: 15, drops: 4, delay: 0.06, life: 0.34, color: "$color" },
      { type: "blade", r: 30, a0: 200, a1: 520, squash: 0.72, thick: 12, drops: 3, delay: 0.12, life: 0.3, color: "$color" },
      { type: "liquid", mode: "splash", r: 26, n: 22, size: [2.4, 5], speed: [260, 560], spread: 140, oyf: 0.1, delay: 0.2, life: 0.75, color: "$color" },
      { type: "emitter", n: 8, shape: "soft", color: "#dff6ff", size0: [20, 38], size1: 0, alpha0: 0.55, alpha1: 0, speed: [20, 80], life: [0.45, 0.8], gravity: -50, drag: 0.93, radius: 50, delay: 0.2 },
      { type: "emitter", n: 10, over: 0.12, shape: "diamond", color: "#ffffff", size0: [5, 10], size1: 0, alpha0: 1, alpha1: 0, speed: [50, 190], life: [0.3, 0.55], drag: 0.9, radius: 60, add: true, spin: 200, delay: 0.2 },
      { type: "ripple", ink: false, r0: 10, r1: 150, w: 9, oyf: 0.3, delay: 0.18, life: 0.5, color: "$color" },
      { type: "hitstop", ms: 70, delay: 0.2 }, { type: "punch", amp: 0.025, life: 0.26, delay: 0.2 }, { type: "shake", amp: 4, life: 0.24, delay: 0.2 } ] },
    followUp: { name: "Needle hit (water)", layers: [
      { type: "liquid", mode: "burst", arms: 7, n: 28, size: [3, 6], speed: [150, 300], delay: 0, life: 0.5, color: "$color" },
      { type: "liquid", mode: "splash", r: 26, n: 16, size: [2.6, 5.5], speed: [240, 520], spread: 150, oyf: 0.1, delay: 0, life: 0.75, color: "$color" },
      { type: "emitter", n: 6, shape: "soft", color: "#dff6ff", size0: [16, 30], size1: 0, alpha0: 0.55, alpha1: 0, speed: [20, 80], life: [0.45, 0.8], gravity: -50, drag: 0.93, radius: 26, delay: 0 },
      { type: "emitter", n: 8, over: 0.12, shape: "diamond", color: "#ffffff", size0: [5, 10], size1: 0, alpha0: 1, alpha1: 0, speed: [50, 190], life: [0.3, 0.55], drag: 0.9, radius: 36, add: true, spin: 200, delay: 0 },
      { type: "ripple", ink: false, r0: 10, r1: 100, w: 9, oyf: 0.3, delay: 0, life: 0.5, color: "$color" },
      { type: "hitstop", ms: 45 } ] },
    monsoon: { name: "Monsoon Reap (water)", layers: [
      { type: "blade", at: "row", once: true, r: 330, a0: -162, a1: -18, squash: 0.5, oy: 150, thick: 34, claws: 3, gap: 26, drops: 14, grow: 0.45, life: 0.5, color: "$color" },
      { type: "blade", at: "row", once: true, r: 300, a0: -22, a1: -160, squash: 0.5, oy: 165, thick: 22, claws: 2, gap: 24, drops: 8, grow: 0.45, delay: 0.1, life: 0.45, color: "$color" },
      { type: "liquid", at: "row", once: true, mode: "splash", r: 250, n: 46, size: [2.6, 5.5], speed: [260, 620], spread: 150, delay: 0.14, life: 0.85, color: "$color", box: 330 },
      { type: "emitter", at: "row", once: true, n: 16, shape: "soft", color: "#dff6ff", size0: [26, 48], size1: 0, alpha0: 0.5, alpha1: 0, speed: [20, 90], life: [0.5, 0.9], gravity: -40, drag: 0.93, radius: 230, delay: 0.14 },
      { type: "emitter", at: "row", once: true, n: 22, over: 0.25, shape: "diamond", color: "#ffffff", size0: [6, 12], size1: 0, alpha0: 1, alpha1: 0, speed: [50, 200], life: [0.3, 0.6], drag: 0.9, radius: 240, add: true, spin: 220, delay: 0.1 },
      { type: "ripple", at: "row", once: true, ink: false, r0: 20, r1: 330, w: 12, oyf: 0.3, delay: 0.14, life: 0.6, color: "$color" },
      { type: "tint", color: "#ffffff", alpha: 0.28, life: 0.14, delay: 0.1 },
      { type: "hitstop", ms: 110, delay: 0.14 }, { type: "punch", amp: 0.035, life: 0.3, delay: 0.14 }, { type: "shake", amp: 8, life: 0.4, delay: 0.14 } ] },
    slash: { name: "Slash", layers: [
      { type: "slash", angle: [-0.9, -0.4], len: 170, w: 10, color: "$color" },
      { type: "sparks", n: 8, color: "$color" } ] },
    claws: { name: "Claws", layers: [
      { type: "slash", ox: -17.6, oy: -11, angle: -0.9, len: 160, w: 7, color: "$color", delay: 0, life: 0.28 },
      { type: "slash", ox: 0, oy: 0, angle: -0.9, len: 160, w: 7, color: "$color", delay: 0.055, life: 0.28 },
      { type: "slash", ox: 17.6, oy: 11, angle: -0.9, len: 160, w: 7, color: "$color", delay: 0.11, life: 0.28 },
      { type: "sparks", n: 8, color: "$color" } ] },
    bite: { name: "Bite", layers: [
      { type: "fang", oy: -6, up: true, size: 66, color: "#fff4e6" },
      { type: "fang", oy: 6, up: false, size: 66, color: "#fff4e6" },
      { type: "burst", n: 6, speed: [40, 130], life: [0.3, 0.6], size: [3, 5], color: "#ff6a6a", g: 200 },
      { type: "ring", r0: 8, r1: 70, life: 0.3, w0: 6, color: "#e0402a", delay: 0.12 } ] },
    headbutt: { name: "Headbutt", layers: [
      { type: "flash", r: 120, life: 0.28, color: "#ffb22e" },
      { type: "ring", r0: 10, r1: 140, life: 0.4, w0: 13, color: "#ff9a1a" },
      { type: "burst", n: 8, speed: [60, 190], life: [0.5, 0.9], size: [6, 10], shape: "square", color: "#c79a5a", g: 500, add: false, drag: 0.95 },
      { type: "burst", n: 5, speed: [20, 70], life: [0.5, 0.9], size: [18, 30], shape: "soft", color: "#8a6a44", add: false, alpha: 0.5, g: -20 },
      { type: "burst", n: 4, speed: [40, 120], life: [0.5, 0.9], size: [9, 13], shape: "plus", color: "#fff2a8" } ] },
    cheese: { name: "Cheese", layers: [
      { type: "burst", n: 14, speed: [50, 200], life: [0.4, 0.8], size: [6, 13], shape: "soft", color: "#ffd24d", g: 340, drag: 0.93 },
      { type: "burst", n: 8, speed: [60, 200], life: [0.4, 0.8], size: [3, 6], color: "#fff0a0", g: 340 },
      { type: "ring", r0: 8, r1: 80, life: 0.35, w0: 8, color: "#ffc21a" } ] },
    can: { name: "Can", layers: [
      { type: "flash", r: 80, life: 0.18, color: "$color" },
      { type: "sparks", n: 12, speed: [100, 300], color: "#dfe6ee" },
      { type: "ring", r0: 6, r1: 90, life: 0.3, w0: 7, color: "$color" },
      { type: "burst", n: 5, speed: [60, 160], life: [0.5, 0.8], size: [7, 10], shape: "square", color: "#b8bec6", g: 500, add: false } ] },
    matrix: { name: "Matrix", layers: [
      { type: "glitch", color: "#12c26a" },
      { type: "flash", r: 130, life: 0.3, color: "#3dff9d" },
      { type: "ring", r0: 10, r1: 150, life: 0.5, w0: 11, color: "#12c26a" } ] },
    glitch: { name: "Glitch", layers: [ { type: "glitch", color: "$color" } ] },
    fortress: { name: "Fortress", layers: [
      { type: "flash", r: 150, life: 0.32, color: "#ffb22e" },
      { type: "ring", r0: 10, r1: 180, life: 0.5, w0: 15, color: "#d6892a" },
      { type: "burst", n: 12, speed: [90, 300], life: [0.6, 1], size: [7, 13], shape: "square", color: "#b88a52", g: 560, add: false, drag: 0.95 },
      { type: "burst", n: 6, speed: [20, 90], life: [0.7, 1.1], size: [24, 40], shape: "soft", color: "#7a5a3a", add: false, alpha: 0.5, g: -30 } ] },
    sparkle: { name: "Sparkle", layers: [
      { type: "flash", r: 100, life: 0.25, color: "#ffb22e" },
      { type: "cheerLines", n: 10, r0: 20, r1: 90, life: 0.4, w: 4 },
      { type: "stars", n: 6, speed: [60, 190], size: [12, 20] },
      { type: "sparkles", n: 8, speed: [60, 200] },
      { type: "ring", r0: 8, r1: 90, life: 0.4, w0: 7, color: "#ffd96a" } ] },
    counter: { name: "Counter", layers: [
      { type: "slash", angle: -2.4, len: 140, w: 8, color: "#ffd9a0" },
      { type: "sparks", n: 6, color: "#ffd9a0" } ] },
    zap: { name: "Zap", layers: [
      { type: "flash", r: 100, life: 0.22, color: "$color" },
      { type: "ring", r0: 8, r1: 110, life: 0.4, w0: 8, color: "$color" },
      { type: "sparks", n: 12, speed: [80, 260], color: "$color" },
      { type: "burst", n: 5, speed: [30, 110], life: [0.4, 0.8], size: [8, 12], shape: "plus", color: "#fff" } ] },
  },
  cast: {
    followUp: { name: "Water needle", ms: 210, layers: [
      { type: "liquid", at: "caster", mode: "splash", r: 14, n: 10, size: [2.4, 4.5], speed: [200, 420], spread: 120, dir: -45, life: 0.6, color: "$color" },
      { type: "blade", kind: "line", aim: true, thick: 26, claws: 2, gap: 15, drops: 9, grow: 0.8, hold: 0.3, life: 0.2, color: "$color" } ] },
    monsoon: { name: "Monsoon Reap (wind-up)", ms: 560, layers: [
      { type: "blade", at: "caster", r: 115, a0: -90, a1: 280, squash: 0.75, thick: 22, claws: 2, gap: 20, drops: 10, grow: 0.5, life: 0.55, color: "$color" },
      { type: "liquid", at: "caster", mode: "splash", r: 70, n: 22, size: [2.4, 5], speed: [200, 460], spread: 360, dir: -90, delay: 0.1, life: 0.7, color: "$color" },
      { type: "emitter", at: "caster", n: 14, over: 0.3, shape: "diamond", color: "#ffffff", size0: [5, 10], size1: 0, alpha0: 1, alpha1: 0, speed: [40, 150], life: [0.3, 0.6], drag: 0.9, radius: 90, add: true, spin: 200 },
      { type: "punch", amp: 0.02, life: 0.5 } ] },
    cheese: { name: "Cheese throw", ms: 440, layers: [ { type: "projectile", shape: "cheese", color: "#ffd24d", life: 0.42, arc: 90 } ] },
    can: { name: "Can throw", ms: 440, layers: [ { type: "projectile", shape: "can", color: "$color", life: 0.42, arc: 110 } ] },
    batonPass: { name: "Baton pass", ms: 700, layers: [
      { type: "stars", at: "caster", n: 4, speed: [40, 120], size: [12, 18] },
      { type: "projectile", shape: "baton", color: "#ffc83a", life: 0.5, arc: 110 },
      { type: "cheer", big: 0.9, delay: 0.5 } ] },
    pepTalk: { name: "Pep talk", ms: 650, layers: [
      { type: "sparkles", at: "caster", oyf: -0.2, n: 7 },
      { type: "stars", at: "caster", oyf: -0.2, n: 4, speed: [40, 130], size: [11, 16] },
      { type: "cheer", big: 1, delay: 0.12 },
      { type: "cheerLines", n: 18, r0: 60, r1: 150, life: 0.55, delay: 0.3, color: "#fff2a8", w: 3 } ] },
  },
  effect: {
    heal: { name: "Heal", layers: [
      { type: "rise", color: "#7dffb0", shape: "plus", n: 9 },
      { type: "ring", oyf: 0.2, r0: 10, r1: 80, life: 0.6, w0: 5, color: "#7dffb0" } ] },
    buff: { name: "Buff", layers: [ { type: "rise", color: "#8de7ff", shape: "chev", n: 7 } ] },
    debuff: { name: "Debuff", layers: [ { type: "rise", color: "#ff7a7a", shape: "chev", n: 7 } ] },
    brace: { name: "Brace", layers: [
      { type: "ring", r0: 20, r1: 120, life: 0.6, w0: 10, color: "#ffd96a" },
      { type: "rise", color: "#ffd96a", shape: "chev", n: 8 },
      { type: "flash", r: 120, life: 0.35, color: "#ffd07a" } ] },
    glitch: { name: "Glitch", layers: [ { type: "glitch", color: "$color|#ff4de0" } ] },
    cheer: { name: "Cheer", layers: [ { type: "cheer", big: 0.8 } ] },
    encore: { name: "Encore", layers: [
      { type: "stars", n: 4, speed: [30, 100], size: [10, 15] },
      { type: "sparkles", n: 5 } ] },
    cover: { name: "Cover snap", layers: [
      { type: "ring", r0: 10, r1: 90, life: 0.5, w0: 6, color: "#3fd66a" },
      { type: "sparks", n: 10, speed: [60, 200], color: "#9dffb4" },
      { type: "sparks", at: "caster", skipIfSelf: true, n: 8, speed: [60, 160], color: "#9dffb4" } ] },
  },
};
