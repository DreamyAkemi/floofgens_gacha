// Animation presets as data, so FloofStudio's Effects editor can change them. js/vfx.js plays them.
//
// A preset is a list of layers. Each layer says what to draw, where, and when:
//   type    ring | flash | slash | fang | burst | sparks | cheerLines | stars | sparkles | cheer | rise | projectile | glitch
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
    jab: { name: "Jab (water)", layers: [
      { type: "slash", angle: [-0.25, -0.1], len: 150, w: 6, color: "#eaffff", life: 0.2 },
      { type: "flash", r: 70, life: 0.18, color: "$color" },
      { type: "burst", n: 12, speed: [90, 260], life: [0.3, 0.6], size: [3, 7], shape: "circle", color: ["$color", "#eaffff"], g: 520, drag: 0.94 },
      { type: "ring", oyf: 0.1, r0: 6, r1: 70, life: 0.3, w0: 5, color: "$color" } ] },
    mark: { name: "Mark (reticle)", layers: [
      { type: "flash", r: 90, life: 0.2, color: "$color" },
      { type: "burst", n: 10, speed: [80, 220], life: [0.3, 0.6], size: [3, 6], shape: "circle", color: ["$color", "#eaffff"], g: 480, drag: 0.94 },
      { type: "shape", shape: "ring", size: 150, lineW: 5, color: "$color", glow: 18, add: true, life: 0.9, keys: { scale: [[0, 2.4], [0.28, 1, "out"], [0.7, 1], [0.9, 1.15]], alpha: [[0, 0], [0.08, 1], [0.65, 1], [0.9, 0]], rot: [[0, 0], [0.9, 50]] } },
      { type: "shape", shape: "ring", size: 92, lineW: 3, color: "#eaffff", glow: 10, add: true, life: 0.9, keys: { scale: [[0, 0.3], [0.2, 1, "out"], [0.9, 0.9]], alpha: [[0, 0], [0.1, 1], [0.65, 1], [0.9, 0]] } },
      { type: "shape", shape: "line", size: 190, lineW: 4, color: "$color", glow: 14, add: true, life: 0.9, keys: { scale: [[0, 1.8], [0.25, 1, "out"]], alpha: [[0, 0], [0.1, 1], [0.65, 1], [0.9, 0]] } },
      { type: "shape", shape: "line", size: 190, lineW: 4, rot0: 90, color: "$color", glow: 14, add: true, life: 0.9, keys: { scale: [[0, 1.8], [0.25, 1, "out"]], alpha: [[0, 0], [0.1, 1], [0.65, 1], [0.9, 0]] } },
      { type: "sound", name: "weakPing" } ] },
    undertow: { name: "Undertow", layers: [
      { type: "ring", r0: 170, r1: 14, life: 0.5, w0: 7, color: "$color" },
      { type: "ring", r0: 120, r1: 8, life: 0.45, w0: 6, color: "#eaffff", delay: 0.1 },
      { type: "slash", angle: [0.6, 0.9], len: 190, w: 9, color: "#eaffff", life: 0.3, delay: 0.12 },
      { type: "burst", n: 18, speed: [120, 340], life: [0.4, 0.8], size: [3, 8], shape: "circle", color: ["$color", "#eaffff"], g: 620, drag: 0.94, angle: -1.57, spread: 1.6, delay: 0.14 },
      { type: "burst", n: 6, speed: [30, 90], life: [0.5, 0.9], size: [20, 34], shape: "soft", color: "$color", add: false, alpha: 0.5, g: -30, delay: 0.14 },
      { type: "shake", amp: 5, life: 0.28, delay: 0.12 } ] },
    followUp: { name: "Follow-up", layers: [
      { type: "slash", angle: -0.85, len: 190, w: 8, color: "#eaffff", life: 0.22 },
      { type: "slash", angle: 0.85, len: 190, w: 8, color: "$color", life: 0.22, delay: 0.05 },
      { type: "flash", r: 90, life: 0.2, color: "$color" },
      { type: "sparks", n: 10, speed: [120, 320], color: "#eaffff" },
      { type: "burst", n: 12, speed: [100, 300], life: [0.3, 0.6], size: [3, 7], shape: "circle", color: "$color", g: 560, drag: 0.94 },
      { type: "shake", amp: 4, life: 0.16 } ] },
    monsoon: { name: "Monsoon", layers: [
      { type: "flash", r: 190, life: 0.35, color: "$color" },
      { type: "ring", r0: 10, r1: 200, life: 0.55, w0: 16, color: "$color" },
      { type: "ring", r0: 6, r1: 140, life: 0.45, w0: 9, color: "#eaffff", delay: 0.07 },
      { type: "slash", angle: -0.08, len: 280, w: 14, color: "#eaffff", life: 0.38 },
      { type: "burst", n: 26, speed: [120, 380], life: [0.5, 1], size: [4, 10], shape: "circle", color: ["$color", "#eaffff"], g: 620, drag: 0.94, angle: -1.57, spread: 2.6 },
      { type: "burst", n: 8, speed: [40, 140], life: [0.6, 1.1], size: [26, 46], shape: "soft", color: "$color", add: false, alpha: 0.5, g: -20 },
      { type: "shake", amp: 10, life: 0.4 } ] },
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
    jab: { name: "Water jab", ms: 240, layers: [
      { type: "burst", at: "caster", n: 8, angle: -0.9, spread: 1.4, speed: [90, 220], life: [0.25, 0.5], size: [3, 6], shape: "circle", color: ["$color", "#eaffff"], g: 260, drag: 0.94 },
      { type: "projectile", shape: "lance", color: "$color", life: 0.18, arc: 0, delay: 0.04 } ] },
    mark: { name: "Marking lance", ms: 300, layers: [
      { type: "ring", at: "caster", r0: 8, r1: 60, life: 0.25, w0: 6, color: "$color" },
      { type: "projectile", shape: "lance", color: "$color", life: 0.22, arc: 10, delay: 0.06 } ] },
    undertow: { name: "Undertow", ms: 420, layers: [
      { type: "ring", at: "caster", r0: 10, r1: 90, life: 0.3, w0: 8, color: "$color" },
      { type: "projectile", shape: "lance", color: "$color", life: 0.32, arc: 90, delay: 0.08 },
      { type: "projectile", shape: "lance", color: "#eaffff", life: 0.32, arc: -90, delay: 0.12 },
      { type: "burst", at: "caster", n: 10, angle: -1.2, spread: 1.6, speed: [100, 260], life: [0.3, 0.6], size: [3, 7], shape: "circle", color: "$color", g: 300, drag: 0.94 } ] },
    followUp: { name: "Follow-up lance", ms: 190, layers: [
      { type: "projectile", shape: "lance", color: "$color", life: 0.13, arc: 0 },
      { type: "projectile", shape: "lance", color: "#eaffff", life: 0.13, arc: 0, delay: 0.05 },
      { type: "burst", at: "caster", n: 6, speed: [90, 200], life: [0.2, 0.4], size: [3, 5], shape: "circle", color: "#eaffff", g: 200 } ] },
    monsoon: { name: "Monsoon Reap", ms: 760, layers: [
      { type: "tint", color: "$color", alpha: 0.3, life: 0.95 },
      { type: "shake", amp: 3, life: 0.7 },
      { type: "ring", at: "caster", r0: 10, r1: 170, life: 0.5, w0: 12, color: "$color" },
      { type: "burst", at: "caster", n: 24, speed: [80, 300], life: [0.4, 0.9], size: [4, 9], shape: "circle", color: ["$color", "#eaffff"], g: 300, drag: 0.94, angle: -1.57, spread: 2.4 },
      { type: "emitter", n: 70, over: 0.5, radius: 150, oyf: -1.1, dir0: 90, spread: 18, speed: [650, 950], life: [0.22, 0.34], size0: [10, 20], size1: 4, alpha0: 1, alpha1: 0.3, shape: "line", lineW: 3, rot: 90, color: "$color", add: true, drag: 1 },
      { type: "projectile", shape: "lance", color: "$color", life: 0.3, arc: 0, delay: 0.12 },
      { type: "projectile", shape: "lance", color: "#eaffff", life: 0.3, arc: 30, delay: 0.24 },
      { type: "projectile", shape: "lance", color: "$color", life: 0.3, arc: -30, delay: 0.36 } ] },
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
