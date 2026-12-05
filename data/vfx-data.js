// Animation presets as data, so FloofStudio's Effects editor can change them. js/vfx.js plays them.
//
// A preset is a list of layers. Each layer says what to draw, where, and when:
//   type    ring | flash | slash | fang | burst | sparks | cheerLines | stars | sparkles | cheer | rise | projectile | glitch
//           cel-shaded: swoosh (a tapered crescent trail) | crown (splash spikes) | ripple (flat ground ring) | speedlines | hitstop (freeze frames) | punch (zoom pop)
//           ("burst" shape "tear" is a cel droplet; "shape" ring/line take `ink` for a dark outline)
//   at      "target" (default) or "caster": which card the layer is placed on
//   ox, oy  pixel offset from the middle of that card;  oyf  offset as a fraction of the card's height
//   delay   seconds before the layer starts;  life  seconds it lasts
//   color   "#rrggbb", a list (one is picked at random), or "$color" = the colour of the attack's element ("$color|#ff4de0" = with a fallback)
//   [a, b]  wherever a number is a pair, the game picks a random value in between each time
//   skipIfSelf  skip this layer when the caster and the target are the same card
// "cast" presets (what happens before damage lands) also have `ms`: how long the game waits before the hit shows.
// Presets the game still draws with code (not editable yet): cast swarm, matrix, rallyingCheer, fortress; effect rat, ratGather.
FG.VFX = {
  impact: {
    jab: { name: "Halberd jab (cel)", layers: [
      { type: "swoosh", r: 95, thick: 26, a0: -165, a1: -15, oy: 60, tilt: -8, color: "$color", life: 0.24 },
      { type: "burst", n: 7, speed: [120, 300], life: [0.35, 0.6], size: [4, 7], shape: "tear", color: "$color", g: 560, drag: 0.95, angle: -1.57, spread: 2.2, delay: 0.08 },
      { type: "crown", n: 5, h: 48, w: 18, r: 28, oyf: 0.28, color: "$color", delay: 0.08 },
      { type: "hitstop", ms: 55, delay: 0.08 } ] },
    mark: { name: "Eyes on You (cel)", layers: [
      { type: "swoosh", r: 150, thick: 20, a0: -138, a1: -52, oy: 130, color: "$color", life: 0.22 },
      { type: "burst", n: 6, speed: [100, 240], life: [0.3, 0.55], size: [4, 6], shape: "tear", color: "$color", g: 520, drag: 0.95, angle: -1.57, spread: 2, delay: 0.1 },
      { type: "shape", shape: "ring", size: 150, lineW: 8, color: "$color", ink: "#0b2547", life: 0.9, delay: 0.1, keys: { scale: [[0, 2.5], [0.22, 1, "out"], [0.7, 1], [0.9, 1.2]], alpha: [[0, 0], [0.05, 1], [0.7, 1], [0.9, 0]], rot: [[0, 0], [0.9, 60]] } },
      { type: "shape", shape: "ring", size: 84, lineW: 5, color: "#ffffff", ink: "#0b2547", life: 0.9, delay: 0.14, keys: { scale: [[0, 0.2], [0.18, 1, "back"], [0.9, 0.9]], alpha: [[0, 0], [0.05, 1], [0.7, 1], [0.9, 0]] } },
      { type: "shape", shape: "line", size: 200, lineW: 6, color: "$color", ink: "#0b2547", life: 0.9, delay: 0.1, keys: { scale: [[0, 1.9], [0.2, 1, "out"]], alpha: [[0, 0], [0.05, 1], [0.7, 1], [0.9, 0]] } },
      { type: "shape", shape: "line", size: 200, lineW: 6, rot0: 90, color: "$color", ink: "#0b2547", life: 0.9, delay: 0.1, keys: { scale: [[0, 1.9], [0.2, 1, "out"]], alpha: [[0, 0], [0.05, 1], [0.7, 1], [0.9, 0]] } },
      { type: "hitstop", ms: 60, delay: 0.1 }, { type: "sound", name: "weakPing", delay: 0.12 } ] },
    undertow: { name: "Undertow (cel)", layers: [
      { type: "swoosh", r: 104, thick: 32, a0: 190, a1: -30, squash: 0.72, color: "$color", life: 0.34 },
      { type: "swoosh", r: 66, thick: 24, a0: 30, a1: 350, squash: 0.72, color: "$color", color2: "#ffffff", delay: 0.07, life: 0.34 },
      { type: "swoosh", r: 32, thick: 18, a0: 200, a1: 520, squash: 0.72, color: "$color", delay: 0.14, life: 0.3 },
      { type: "ripple", r0: 20, r1: 140, w: 14, oyf: 0.3, color: "$color", delay: 0.1, life: 0.55 },
      { type: "crown", n: 8, h: 92, w: 26, r: 40, oyf: 0.3, color: "$color", delay: 0.2 },
      { type: "burst", n: 14, speed: [140, 340], life: [0.4, 0.7], size: [4, 8], shape: "tear", color: "$color", g: 620, drag: 0.95, angle: -1.57, spread: 2.6, delay: 0.2 },
      { type: "hitstop", ms: 70, delay: 0.2 }, { type: "punch", amp: 0.025, life: 0.26, delay: 0.2 }, { type: "shake", amp: 4, life: 0.24, delay: 0.2 } ] },
    followUp: { name: "Follow-up cross (cel)", layers: [
      { type: "swoosh", r: 112, thick: 28, a0: -172, a1: -18, oy: 76, color: "$color", life: 0.2 },
      { type: "swoosh", r: 112, thick: 28, a0: -8, a1: -162, oy: 76, color: "$color", color2: "#ffffff", delay: 0.07, life: 0.2 },
      { type: "speedlines", n: 9, r0: 24, r1: 120, w: 7, life: 0.22, delay: 0.1 },
      { type: "burst", n: 8, speed: [130, 320], life: [0.3, 0.55], size: [4, 7], shape: "tear", color: "$color", g: 580, drag: 0.95, angle: -1.57, spread: 2.6, delay: 0.1 },
      { type: "crown", n: 5, h: 54, w: 18, r: 30, oyf: 0.28, color: "$color", delay: 0.1 },
      { type: "hitstop", ms: 45, delay: 0.1 } ] },
    monsoon: { name: "Monsoon Reap (cel)", layers: [
      { type: "swoosh", r: 140, thick: 50, a0: -195, a1: 15, oy: 95, color: "$color", life: 0.32 },
      { type: "swoosh", r: 100, thick: 32, a0: -10, a1: -170, oy: 70, color: "$color", color2: "#ffffff", delay: 0.1, life: 0.28 },
      { type: "speedlines", n: 18, r0: 40, r1: 200, w: 11, life: 0.3, delay: 0.14 },
      { type: "ripple", r0: 20, r1: 180, w: 16, oyf: 0.32, color: "$color", delay: 0.14, life: 0.6 },
      { type: "ripple", r0: 10, r1: 120, w: 10, oyf: 0.32, color: "#ffffff", delay: 0.2, life: 0.5 },
      { type: "crown", n: 11, h: 130, w: 32, r: 48, oyf: 0.3, color: "$color", delay: 0.16, life: 0.65 },
      { type: "burst", n: 18, speed: [160, 400], life: [0.5, 0.9], size: [5, 9], shape: "tear", color: "$color", g: 640, drag: 0.95, angle: -1.57, spread: 3, delay: 0.16 },
      { type: "tint", color: "#ffffff", alpha: 0.4, life: 0.14, delay: 0.14 },
      { type: "hitstop", ms: 110, delay: 0.14 }, { type: "punch", amp: 0.04, life: 0.3, delay: 0.14 }, { type: "shake", amp: 9, life: 0.4, delay: 0.14 } ] },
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
    monsoon: { name: "Monsoon Reap (spin)", ms: 560, layers: [
      { type: "tint", at: "caster", color: "$color", alpha: 0.2, life: 0.6 },
      { type: "swoosh", at: "caster", r: 120, thick: 52, a0: -90, a1: 280, squash: 0.75, color: "$color", life: 0.5 },
      { type: "swoosh", at: "caster", r: 82, thick: 34, a0: 90, a1: 460, squash: 0.75, color: "$color", color2: "#ffffff", delay: 0.08, life: 0.46 },
      { type: "speedlines", at: "caster", n: 14, r0: 60, r1: 180, w: 9, life: 0.4, delay: 0.1 },
      { type: "ripple", at: "caster", r0: 20, r1: 150, w: 12, oyf: 0.35, color: "$color", life: 0.5 },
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
