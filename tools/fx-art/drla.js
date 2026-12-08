// Draws DRLa's kit as VFX library effects (data/fx-drla.js), frame by frame like a 2D effects animator:
// drawings on twos (12 a second, stepped) or on ones for the fastest moments, three tones, silhouettes that never repeat,
// then painted like a gouache storybook illustration (see "the gouache pass" below).
// Run: node tools/fx-art/drla.js   (writes data/fx-drla.js; the effects stay editable in FloofStudio's VFX Studio)
const fs = require("fs"), path = require("path");
const K = require("./water-kit");
const { COLORS: C, arc, line, curl, part, shift, crest, slivers, drops, crown, splat, ring, at, rot, stroke, toShapes, waterStyle, merge, check, rnd, r1 } = K;
const T2 = 1 / 12, T1 = 1 / 24;
const D = (t, ...parts) => ({ t, parts: merge(...parts) });
const shapeLayer = (id, name, start, dur, anchor, transform, drawings, over) => ({ id, name, type: "shape", start, dur, anchor, transform: Object.assign({ scale: 1, alpha: 1 }, transform), shape: { shapes: toShapes(drawings, waterStyle(over)) } });
const motion = (id, name, start, dur, m) => ({ id, name, type: "motion", start, dur, anchor: { at: "field" }, motion: m });
const flash = (id, name, start, dur, anchor, transform, f) => ({ id, name, type: "flash", start, dur, anchor, transform: Object.assign({ scale: 1, alpha: 1 }, transform), flash: f });
const particles = (id, name, start, dur, anchor, p) => ({ id, name, type: "particles", start, dur, anchor, transform: { scale: 1, alpha: 1 }, particles: Object.assign({ emit: "burst", sizeCurve: "shrink", highlight: 0.4, highlightColor: C.white }, p) });
const star = (o = {}) => Object.assign({ shape: "burst", color: C.white, color2: "#ffffff", color3: C.base, radius: 54, points: 7, inner: 0.38, jag: 0.45, seed: 8 }, o);
const tintCard = (start, a = 0.5) => flash("tint", "Hit frame on the card", start, 0.12, { at: "target" }, { alpha: a }, { shape: "tint", color: C.white });

// ================= Lazy Jab: a lazy one-handed thrust of water through the target =================
const jab = (() => {
  const L = (x0, y0, x1, y1, bend = 6) => line({ x0, y0, x1, y1, bend, n: 20 });
  const lance = [L(-150, 84, -92, 54), L(-168, 92, -6, 6), L(-158, 86, 66, -30, 10), curl(L(-130, 72, 108, -50, 14), 26, 0.72)];
  const draws = [
    D(0, crest("j", lance[0], { W: 3.5, fingers: 0, spikes: 0, dark: false, seed: 1 })),
    D(T2, crest("j", lance[1], { W: 8, fingers: 2, spikes: 1, fLen: 12, fH: 5, seed: 2 })),
    D(2 * T2, crest("j", lance[2], { W: 18, peak: 0.8, cap: 0.7, fingers: 6, spikes: 4, fLen: 20, fH: 8, seed: 3 }),
      drops("j", [[78, -44, 3.5, -30], [72, -18, 3, 0]])),
    D(3 * T2, crest("j", lance[3], { W: 21, peak: 0.74, cap: 0.6, fingers: 7, spikes: 4, fLen: 26, fH: 10, seed: 4 }),
      drops("j", [[118, -74, 4.5, -40], [124, -36, 3.5, -10], [96, -8, 3, 20], [70, -70, 3, -70]])),
    D(4 * T2, slivers("j", lance[3], { k: 5, W: 9, seed: 5, drift: 10, from: 0.15 }),
      drops("j", [[138, -92, 4, -40], [150, -42, 3, -10], [110, 2, 2.6, 30], [80, -94, 2.6, -70], [40, -40, 3, -100]])),
    D(5 * T2, slivers("j", shift_(lance[3], 8), { k: 4, W: 3, seed: 6, drift: 16, from: 0.3, light: false }),
      drops("j", [[150, -100, 2.5, -40], [166, -40, 2, -10], [120, 14, 1.8, 40], [86, -112, 1.6, -70]])),
  ];
  return check({
    v: 1, name: "DRLa: Lazy Jab", tags: ["water", "drawn", "drla"],
    markers: [{ t: 0.02, type: "sound", name: "drlaJabSwing" }, { t: 0.17, type: "impact" }, { t: 0.17, type: "sound", name: "drlaJabHit" }, { t: 0.17, type: "hitstop", ms: 50 }, { t: 0.2, type: "number" }, { t: 0.6, type: "end" }],
    layers: [
      motion("lunge", "Caster lunge", 0, 0.3, { kind: "lunge", who: "caster", amp: 16 }),
      shapeLayer("thrust", "Water thrust (drawn)", 0, 0.5, { at: "target", ox: 0, oy: 6 }, {}, draws),
      flash("star", "Impact star", 0.16, 0.2, { at: "target", ox: 14, oy: -12 }, { scale: 0.7, rot: 10 }, star({ points: 6, seed: 3 })),
      particles("spray", "Spray", 0.17, 0.55, { at: "target", ox: 20, oy: -14 }, { count: 10, seed: 4, shape: "drop", colors: [C.base, C.mid, C.shadow], dir: 62, spread: 70, speed: [220, 460], gravity: 900, drag: 1.4, life: [0.25, 0.5], size: [3, 6], stretch: 0.8, rx: 10, ry: 6 }),
      motion("shake", "Camera shake", 0.17, 0.18, { kind: "shake", who: "camera", amp: 3.5, freq: 24, seed: 2 }),
      motion("recoil", "Target recoil", 0.17, 0.26, { kind: "recoil", who: "targets", amp: 10 }),
    ],
  });
})();
function shift_(pts, d) { return K.shift(pts, d); }

// ================= Eyes on You: a stab, then a water reticle locks on and an eye opens on the target =================
const mark = (() => {
  const A = (a0, a1, r = 96, sq = 0.62) => arc({ cx: 0, cy: 48, r, sq, a0, a1, n: 20 });
  const stab = [
    D(0, crest("m", A(196, 230), { W: 5, fingers: 1, spikes: 0, seed: 11 })),
    D(T2, crest("m", A(194, 300), { W: 13, fingers: 4, spikes: 2, fLen: 16, fH: 6, seed: 12 })),
    D(2 * T2, crest("m", curl(A(200, 338), 30), { W: 17, cap: 0.6, fingers: 6, spikes: 3, fLen: 20, fH: 8, seed: 13 }), drops("m", [[92, -20, 3.5, -10], [80, 6, 3, 30]])),
    D(3 * T2, slivers("m", A(215, 345), { k: 4, W: 7, seed: 14, drift: 8 }), drops("m", [[104, -28, 3, -10], [92, 16, 2.6, 30], [-60, -40, 2.5, -120]])),
    D(4 * T2, slivers("m", A(240, 350, 104), { k: 3, W: 3, seed: 15, drift: 12, light: false }), drops("m", [[112, -30, 2, -10], [98, 24, 1.8, 30]])),
  ];
  // the reticle and the eye (layer time: starts at 0.12)
  const almond = (w, h) => { const out = []; for (let i = 0; i <= 8; i++) { const x = -1 + i / 4; out.push([r1(x * w), r1(-h * Math.pow(Math.max(0, 1 - x * x), 0.75)), i === 0 || i === 8 ? 1 : 0]); } for (let i = 7; i >= 1; i--) { const x = -1 + i / 4; out.push([r1(x * w), r1(h * 0.8 * Math.pow(Math.max(0, 1 - x * x), 0.75)), 0]); } return out; };
  const eye = (open, look = 0) => open <= 0 ? {} : {
    "e.rim": almond(46, 25 * open + 3), "e.white": almond(40, 21 * open), "e.iris": at(ring(15, { sq: Math.min(1, 21 * open / 15) * 0.98, n: 14 }), look, 0),
    "e.pupil": at(ring(7, { sq: Math.min(1, 21 * open / 7), n: 10 }), look, 0), "e.glint": at(ring(3.4, { n: 8 }), look - 5, -5),
  };
  const reticle = (R, spin, w, k = 0) => {
    const out = {};
    for (let i = 0; i < 4; i++) { const a0 = spin + i * 90 + 8, pts = arc({ r: R, a0, a1: a0 + 64 + (rnd(31, i, k) - 0.5) * 10, n: 8 }); out[`r.a${i}`] = stroke(pts, w); }
    for (let i = 0; i < 2; i++) { const a0 = -spin * 1.3 + i * 180 + 30, pts = arc({ r: R * 0.74, a0, a1: a0 + 120, n: 8 }); out[`r.i${i}`] = stroke(pts, w * 0.45); }
    for (let i = 0; i < 8; i++) { const a = (spin + i * 45 + 4) * Math.PI / 180; out[`r.t${i}`] = stroke([[Math.cos(a) * (R + 5), Math.sin(a) * (R + 5)], [Math.cos(a) * (R + 14), Math.sin(a) * (R + 14)]], w * 0.55); }
    return out;
  };
  const brackets = (B, arm, w) => Object.fromEntries([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([sx, sy], i) => [`b.${i}`, stroke([[sx * B, sy * (B - arm)], [sx * B, sy * B, 1], [sx * (B - arm), sy * B]], w)]));
  const lock = [
    D(0, reticle(150, -40, 3), brackets(150, 20, 3)),
    D(T2, reticle(112, -10, 7, 1), brackets(118, 24, 6)),
    D(2 * T2, reticle(92, 10, 9, 2), brackets(96, 26, 8)),
    D(3 * T2, reticle(84, 20, 8, 3), brackets(86, 26, 7), eye(0.25)),
    D(4 * T2, reticle(86, 26, 8, 4), brackets(88, 26, 7), eye(0.8)),
    D(5 * T2, reticle(85, 30, 8, 5), brackets(86, 26, 7), eye(1.05)),
    D(7 * T2, reticle(86, 34, 8, 6), brackets(87, 26, 7), eye(1, 3)),
    D(9 * T2, reticle(85, 38, 8, 7), brackets(86, 26, 7), eye(1, -2)),
    D(11 * T2, reticle(88, 44, 6, 8), brackets(92, 24, 5), eye(0.35)),
    D(12 * T2, reticle(96, 52, 3, 9), brackets(104, 20, 3), eye(0.08)),
  ];
  const ink = (z, color, role = "shadow") => ({ role, color, z });
  const over = { "e.rim": ink(30, C.ink), "e.white": ink(31, C.white, "highlight"), "e.iris": ink(32, C.base, "base"), "e.pupil": ink(33, C.ink), "e.glint": ink(34, "#ffffff", "highlight") };
  for (let i = 0; i < 4; i++) over[`r.a${i}`] = { role: "line", color: C.base, z: 10, width: 8, taperStart: 0.2, taperEnd: 0.2 };
  for (let i = 0; i < 2; i++) over[`r.i${i}`] = { role: "line", color: C.light, z: 9, width: 4, taperStart: 0.4, taperEnd: 0.4 };
  for (let i = 0; i < 8; i++) over[`r.t${i}`] = { role: "line", color: C.light, z: 11, width: 4, taperStart: 0.5, taperEnd: 0.5 };
  for (let i = 0; i < 4; i++) over[`b.${i}`] = { role: "line", color: C.white, z: 12, width: 6, taperStart: 0.15, taperEnd: 0.15, smooth: 0.4 };
  return check({
    v: 1, name: "DRLa: Eyes on You", tags: ["water", "drawn", "drla", "mark"],
    markers: [{ t: 0.02, type: "sound", name: "drlaMarkStab" }, { t: 0.12, type: "impact" }, { t: 0.12, type: "sound", name: "drlaMarkLock" }, { t: 0.12, type: "hitstop", ms: 40 }, { t: 0.14, type: "number" }, { t: 1.2, type: "end" }],
    layers: [
      motion("lunge", "Caster lunge", 0, 0.26, { kind: "lunge", who: "caster", amp: 14 }),
      shapeLayer("stab", "Stab (drawn)", 0, 5 * T2, { at: "target", oy: -6 }, { rot: -8 }, stab),
      flash("star", "Impact star", 0.11, 0.18, { at: "target", ox: 10, oy: -20 }, { scale: 0.6 }, star({ points: 6, seed: 4 })),
      particles("spray", "Spray", 0.12, 0.5, { at: "target", ox: 40, oy: -16 }, { count: 8, seed: 6, shape: "drop", colors: [C.base, C.mid], dir: 20, spread: 80, speed: [180, 360], gravity: 900, drag: 1.3, life: [0.25, 0.45], size: [3, 5], rx: 8, ry: 6 }),
      motion("recoil", "Target recoil", 0.12, 0.22, { kind: "recoil", who: "targets", amp: 7 }),
      shapeLayer("lock", "Reticle and eye (drawn)", 0.12, 13 * T2, { at: "target", oy: -4 }, {}, lock, over),
      flash("ring", "Lock-on ring", 0.36, 0.3, { at: "target", oy: -4 }, { scale: 1 }, { shape: "ring", color: C.light, color3: C.shadow, radius: 120, points: 6, thick: 7, seed: 4 }),
      particles("glints", "Glints", 0.36, 0.7, { at: "target", oy: -4 }, { count: 10, seed: 9, shape: "shard", colors: [C.white, C.light], highlight: 0, dir: -90, spread: 360, speed: [30, 90], gravity: -60, drag: 1, life: [0.35, 0.6], size: [3, 6], spin: [-300, 300], rx: 70, ry: 70 }),
    ],
  });
})();

// ================= Undertow: a whirlpool hooks the target's feet, then a geyser bursts up through it =================
const undertow = (() => {
  const E = (a0, a1, r, n = 22) => arc({ cx: 0, cy: 66, r, sq: 0.34, a0, a1, n });
  const swirl = [
    D(0, crest("w1", E(120, 200, 70), { W: 6, fingers: 2, spikes: 1, fLen: 12, fH: 5, seed: 21 })),
    D(T2, crest("w1", E(110, 330, 88), { W: 11, fingers: 5, spikes: 2, fLen: 16, fH: 6, seed: 22 }), crest("w2", E(300, 420, 52), { W: 6, fingers: 2, spikes: 0, fLen: 10, fH: 4, seed: 23 })),
    D(2 * T2, crest("w1", E(170, 420, 96), { W: 14, fingers: 6, spikes: 3, fLen: 18, fH: 7, seed: 24 }), crest("w2", E(10, 220, 58), { W: 8, fingers: 3, spikes: 1, fLen: 12, fH: 5, seed: 25 })),
    D(3 * T2, crest("w1", E(250, 500, 100), { W: 15, fingers: 6, spikes: 3, fLen: 20, fH: 8, seed: 26 }), crest("w2", E(100, 320, 60), { W: 9, fingers: 3, spikes: 1, fLen: 12, fH: 5, seed: 27 })),
    D(4 * T2, slivers("w1", E(320, 560, 106), { k: 5, W: 7, seed: 28, drift: 8 }), slivers("w2", E(180, 380, 64), { k: 3, W: 5, seed: 29 })),
    D(5 * T2, slivers("w1", E(380, 600, 112), { k: 4, W: 3, seed: 30, drift: 10, light: false })),
  ];
  const col = (top, bend, n = 22) => line({ x0: -4, y0: 74, x1: 6, y1: top, bend, n });
  const geyser = [
    D(0, crest("g", col(24, 4), { W: 12, fingers: 2, spikes: 2, fLen: 14, fH: 6, seed: 41 })),
    D(T2, crest("g", col(-96, 10), { W: 20, peak: 0.85, cap: 0.75, fingers: 5, spikes: 4, fLen: 22, fH: 9, seed: 42 }), drops("g", [[-24, -60, 4, -110], [26, -40, 3.5, -70]])),
    D(2 * T2, crest("g", curl(col(-168, 14), 40, 0.75), { W: 24, peak: 0.8, cap: 0.65, fingers: 7, spikes: 5, fLen: 28, fH: 11, seed: 43 }), drops("g", [[-38, -120, 4.5, -115], [34, -110, 4, -60], [-30, -40, 3, -150], [44, -60, 3, -30]])),
    D(3 * T2, crest("g", curl(col(-182, 18), 60, 0.7), { W: 18, peak: 0.6, cap: 0.4, fingers: 7, spikes: 5, fLen: 30, fH: 12, seed: 44 }), at(crown(36, 46, { seed: 3 }), 10, -176).reduce((o, p, i, a) => (o["g.crown"] = a, o), {}),
      drops("g", [[-48, -150, 4, -120], [52, -150, 4, -50], [-40, -70, 3.5, 160], [52, -80, 3, 20], [0, -214, 3.5, -90]])),
    D(4 * T2, slivers("g", col(-170, 20), { k: 5, W: 9, seed: 45, drift: 14, from: 0.2 }),
      drops("g", [[-56, -150, 3.5, 120], [60, -140, 3.5, 60], [-46, -60, 3, 110], [58, -70, 3, 70], [4, -206, 3, 90]])),
    D(5 * T2, slivers("g", col(-150, 22), { k: 4, W: 4, seed: 46, drift: 20, from: 0.35, light: false }),
      drops("g", [[-62, -120, 2.6, 110], [66, -110, 2.6, 70], [-50, -30, 2, 100], [62, -36, 2, 80]])),
  ];
  return check({
    v: 1, name: "DRLa: Undertow", tags: ["water", "drawn", "drla"],
    markers: [{ t: 0.02, type: "sound", name: "drlaUndertowSwirl" }, { t: 0.36, type: "impact" }, { t: 0.36, type: "sound", name: "drlaUndertowGeyser" }, { t: 0.36, type: "hitstop", ms: 70 }, { t: 0.4, type: "number" }, { t: 0.95, type: "end" }],
    layers: [
      motion("lunge", "Caster lunge", 0, 0.32, { kind: "lunge", who: "caster", amp: 20 }),
      shapeLayer("swirl", "Whirlpool (drawn)", 0, 6 * T2, { at: "target" }, {}, swirl),
      particles("suck", "Pulled-in drops", 0.04, 0.32, { at: "target", oy: 66 }, { count: 10, seed: 12, shape: "drop", colors: [C.base, C.mid], dir: 0, spread: 360, speed: [-140, -80], gravity: 0, drag: 0, life: [0.25, 0.32], size: [3, 5], rx: 110, ry: 34 }),
      shapeLayer("crownBack", "Splash behind", 0.33, 0.4, { at: "target", oy: 70, depth: "behind" }, { scale: 1.3 },
        [D(0, { "c.base": crown(30, 60, { seed: 5 }) }), D(T2, { "c.base": crown(58, 76, { seed: 6 }) }), D(2 * T2, { "c.base": crown(50, 90, { seed: 7 }) }), D(3 * T2, { "c.base": crown(22, 100, { seed: 8 }) }), D(4 * T2, {})]),
      shapeLayer("geyser", "Geyser (drawn)", 0.28, 6 * T2, { at: "target", oy: 22 }, { sy: 0.7 }, geyser, { "g.crown": { role: "highlight", color: C.light, z: 7 } }),
      tintCard(0.36, 0.5),
      flash("ring", "Shockwave at the feet", 0.34, 0.32, { at: "target", oy: 70 }, { sy: 0.36 }, { shape: "ring", color: C.light, color3: C.shadow, radius: 110, points: 7, thick: 12, seed: 6 }),
      flash("star", "Impact star", 0.35, 0.2, { at: "target", oy: -20 }, { scale: 0.85, rot: 4 }, star({ points: 8, seed: 6 })),
      particles("drops", "Falling drops", 0.36, 0.75, { at: "target", oy: -40 }, { count: 18, seed: 7, shape: "drop", colors: [C.base, C.mid, C.shadow], dir: -90, spread: 70, speed: [260, 620], gravity: 1300, drag: 0.8, life: [0.4, 0.7], size: [3.5, 7], stretch: 0.7, rx: 20, ry: 30 }),
      motion("shake", "Camera shake", 0.36, 0.26, { kind: "shake", who: "camera", amp: 6, freq: 24, seed: 3 }),
      motion("recoil", "Target recoil", 0.36, 0.32, { kind: "recoil", who: "targets", amp: 14 }),
    ],
  });
})();

// ================= Wait For It (follow-up): a water needle flies from DRLa to the marked enemy and bursts =================
const needle = (() => {
  // drawn pointing "up" with aim: +y is back toward DRLa
  const N = (y0, y1, bend = 3) => line({ x0: 0, y0, x1: 0, y1, bend, n: 18 });
  const draws = [
    D(0, crest("n", N(300, 230), { W: 4, fingers: 1, spikes: 0, dark: false, seed: 51 })),
    D(T1, crest("n", N(290, 130), { W: 7, fingers: 3, spikes: 2, fLen: 14, fH: 5, seed: 52 })),
    D(2 * T1, crest("n", N(230, 30), { W: 9, peak: 0.85, cap: 0.7, fingers: 4, spikes: 3, fLen: 18, fH: 6, seed: 53 })),
    D(3 * T1, crest("n", N(150, -6), { W: 10, peak: 0.8, cap: 0.7, fingers: 4, spikes: 3, fLen: 18, fH: 6, seed: 54 }), { "n.splat": splat(28, { seed: 3 }), "n.splatL": splat(14, { seed: 13 }) }),
    D(4 * T1, slivers("n", N(130, -10), { k: 3, W: 5, seed: 55, drift: 6 }), { "n.splat": splat(44, { seed: 4, rot: 12 }), "n.splatL": splat(26, { seed: 14, rot: 30 }), "n.core": ring(12, { n: 10 }) },
      drops("n", [[-40, -40, 4, -135], [44, -34, 3.5, -45], [-50, 24, 3, 160], [50, 30, 3, 20]])),
    D(6 * T1, slivers("n", N(110, 0), { k: 3, W: 2.5, seed: 56, drift: 10, light: false }), { "n.splat": splat(34, { seed: 15, rot: 20 }) },
      drops("n", [[-56, -54, 3, -135], [62, -48, 2.6, -45], [-66, 34, 2.4, 160], [66, 42, 2.4, 20]])),
    D(8 * T1, {},
      drops("n", [[-66, -62, 2, -135], [72, -56, 1.8, -45]])),
    D(10 * T1, {}),
  ];
  return check({
    v: 1, name: "DRLa: Wait For It (water needle)", tags: ["water", "drawn", "drla", "follow-up"],
    // the hit lands hard, like Knot's counter: a long hitstop, a big star and a splash ring, a heavy knock-back
    markers: [{ t: 0.01, type: "sound", name: "drlaNeedleZip" }, { t: 0.125, type: "impact" }, { t: 0.125, type: "sound", name: "drlaNeedleHit" }, { t: 0.125, type: "hitstop", ms: 85 }, { t: 0.14, type: "number" }, { t: 0.65, type: "end" }],
    layers: [
      shapeLayer("caster", "Flick at DRLa", 0, 0.3, { at: "caster", oy: -40 }, { scale: 0.55 },
        [D(0, { "c.base": crown(20, 40, { seed: 2 }) }), D(T2, { "c.base": crown(40, 56, { seed: 3 }) }), D(2 * T2, { "c.base": crown(22, 66, { seed: 4 }) }), D(3 * T2, {})]),
      motion("lunge", "Caster lunge", 0, 0.2, { kind: "lunge", who: "caster", amp: 14 }),
      shapeLayer("needle", "Needle and splat (drawn)", 0, 10 * T1, { at: "target", aim: true }, { scale: 1.2 }, draws, { "n.splat": { role: "base", color: C.base, z: 0 }, "n.splatL": { role: "highlight", color: C.light, z: 0.5 }, "n.core": { role: "highlight", color: C.white, z: 8 } }),
      flash("ring", "Splash ring", 0.125, 0.3, { at: "target" }, { scale: 1 }, { shape: "ring", color: C.light, color3: C.shadow, radius: 95, points: 7, thick: 9, seed: 12 }),
      flash("star", "Impact star", 0.12, 0.22, { at: "target" }, { scale: 0.95, rot: 20 }, star({ points: 8, seed: 9 })),
      particles("drops", "Droplets", 0.125, 0.6, { at: "target" }, { count: 22, seed: 8, shape: "drop", colors: [C.base, C.mid, C.shadow], dir: -90, spread: 360, speed: [240, 560], gravity: 800, drag: 1.4, life: [0.3, 0.55], size: [3.5, 7], rx: 8, ry: 8 }),
      motion("shake", "Camera shake", 0.125, 0.24, { kind: "shake", who: "camera", amp: 7, freq: 24, seed: 5 }),
      motion("recoil", "Target knocked back", 0.125, 0.3, { kind: "recoil", who: "targets", amp: 22 }),
    ],
  });
})();

// ================= Monsoon Reap: a whirling wind-up around DRLa, then one huge breaking wave across the whole enemy group =================
const monsoon = (() => {
  const Wr = (a0, a1, r = 1, n = 24) => arc({ cx: 0, cy: 0, r: 92 * r, sq: 1.25, a0, a1, n });
  const windup = [
    D(0, crest("u", Wr(60, 120), { W: 6, fingers: 2, spikes: 1, fLen: 12, fH: 5, seed: 61 })),
    D(T2, crest("u", Wr(40, 200), { W: 12, fingers: 4, spikes: 3, fLen: 16, fH: 6, seed: 62 })),
    D(2 * T2, crest("u", Wr(80, 320), { W: 16, fingers: 6, spikes: 4, fLen: 20, fH: 8, seed: 63 }), drops("u", [[-110, -40, 4, -150], [96, -110, 3.5, -60]])),
    D(3 * T2, crest("u", Wr(160, 420), { W: 18, fingers: 7, spikes: 4, fLen: 22, fH: 9, seed: 64 }), drops("u", [[120, 60, 4, 30], [-100, -150, 3.5, -120], [10, 160, 3, 90]])),
    D(4 * T2, crest("u", Wr(240, 500, 1.04), { W: 20, fingers: 7, spikes: 5, fLen: 24, fH: 10, seed: 65 }), crest("u2", Wr(300, 420, 0.7), { W: 8, fingers: 2, spikes: 0, fLen: 12, fH: 5, seed: 66 }),
      drops("u", [[130, -50, 4, -20], [-130, 70, 3.5, 160], [-60, -170, 3, -110]])),
    D(5 * T2, crest("u", curl(Wr(330, 560, 1.08), 30), { W: 20, cap: 0.6, fingers: 7, spikes: 5, fLen: 26, fH: 10, seed: 67 }), crest("u2", Wr(390, 520, 0.72), { W: 8, fingers: 2, spikes: 0, fLen: 12, fH: 5, seed: 68 })),
    D(6 * T2, slivers("u", Wr(380, 620, 1.2), { k: 6, W: 8, seed: 69, drift: 14 })),
    D(7 * T2, slivers("u", Wr(420, 660, 1.35), { k: 5, W: 3, seed: 70, drift: 18, light: false })),
  ];
  // the big wave: an arc whose bottom passes through the enemy cards; it lashes in from the left and breaks at the right
  const S = (a0, a1, rr = 1, n = 30) => arc({ cx: 0, cy: -175, r: 300 * rr, sq: 0.64, a0, a1, n });
  const wave = [
    D(0, crest("v", S(166, 140), { W: 12, fingers: 3, spikes: 2, fLen: 18, fH: 7, seed: 71 }), drops("v", [[-230, -40, 4, 180], [-250, -96, 3.5, -150]])),
    D(T2, crest("v", S(170, 105), { W: 26, fingers: 6, spikes: 4, fLen: 30, fH: 12, seed: 72 }), drops("v", [[-270, -60, 5, 170], [-200, 20, 4, 150], [-150, -110, 4, -140]])),
    D(2 * T2, crest("v", curl(S(170, 62), 20), { W: 40, cap: 0.6, fingers: 8, spikes: 6, fLen: 42, fH: 16, seed: 73 }), drops("v", [[-260, -10, 5, 170], [-120, -120, 4.5, -130], [80, -40, 5, -60], [30, 60, 4, 60]])),
    D(3 * T2, crest("v", curl(S(166, 26), 30, 0.75), { W: 48, peak: 0.66, cap: 0.4, fingers: 10, spikes: 7, fLen: 52, fH: 20, seed: 74 }),
      drops("v", [[-200, -140, 5, -140], [-40, -130, 5, -100], [150, -130, 6, -60], [210, -20, 5, -20], [60, 70, 4.5, 60], [-120, 60, 4, 120]])),
    D(4 * T2, crest("v", curl(S(150, 10), 38, 0.72), { W: 44, peak: 0.62, cap: 0.32, fingers: 10, spikes: 7, fLen: 58, fH: 22, seed: 75 }), crest("v2", S(175, 120, 0.92), { W: 14, fingers: 3, spikes: 2, fLen: 18, fH: 7, seed: 76 }),
      drops("v", [[-150, -180, 5, -130], [20, -170, 5, -100], [200, -190, 6, -60], [290, -110, 5, -20], [120, 60, 4.5, 50], [-80, 70, 4, 110]])),
    D(5 * T2, slivers("v", S(150, 8, 1.03), { k: 7, W: 18, seed: 77, drift: 26 }), slivers("v2", S(170, 110, 0.95), { k: 2, W: 7, seed: 78 }),
      drops("v", [[-120, -210, 4.5, -120], [40, -200, 4.5, -100], [230, -210, 5, -60], [310, -130, 4.5, -20], [150, 80, 4, 60], [-60, 90, 3.5, 110]])),
    D(6 * T2, slivers("v", S(140, 6, 1.07), { k: 6, W: 9, seed: 79, drift: 34 }),
      drops("v", [[-100, -224, 3.5, -100], [56, -214, 3.5, -90], [250, -220, 4, -60], [320, -120, 3.5, 10], [160, 100, 3, 80], [-50, 110, 3, 100]])),
    D(7 * T2, slivers("v", S(130, 4, 1.1), { k: 5, W: 4, seed: 80, drift: 40, light: false }),
      drops("v", [[60, -218, 2.6, -80], [256, -214, 3, -60], [330, -100, 2.6, 30], [170, 124, 2.4, 90]])),
    D(8 * T2, {}),
  ];
  const IMPACT = 0.5 + 3 * T2;
  return check({
    v: 1, name: "DRLa: Monsoon Reap", tags: ["water", "drawn", "drla", "ultimate"],
    markers: [{ t: 0.02, type: "sound", name: "drlaMonsoonCharge" }, { t: 0.42, type: "sound", name: "drlaMonsoonSky" }, { t: 0.5, type: "sound", name: "drlaMonsoonWave" },
      { t: r1(IMPACT * 100) / 100, type: "impact" }, { t: r1(IMPACT * 100) / 100, type: "sound", name: "drlaMonsoonImpact" }, { t: r1(IMPACT * 100) / 100, type: "hitstop", ms: 90 }, { t: r1((IMPACT + 0.04) * 100) / 100, type: "number" }, { t: 1.4, type: "end" }],
    layers: [
      shapeLayer("windup", "Wind-up around DRLa (drawn)", 0, 8 * T2, { at: "caster" }, {}, windup),
      particles("rise", "Rising drops", 0.05, 0.55, { at: "caster" }, { emit: "stream", rate: 30, emitFor: 0.4, seed: 13, shape: "drop", colors: [C.base, C.mid, C.light], dir: -90, spread: 30, speed: [80, 200], gravity: -200, drag: 0.5, life: [0.3, 0.5], size: [2.5, 4.5], rx: 70, ry: 60 }),
      motion("charge", "DRLa braces", 0.05, 0.4, { kind: "shake", who: "caster", amp: 2.5, freq: 18, seed: 8 }),
      flash("dark", "The sky darkens", 0.42, 0.9, { at: "field" }, { alpha: 0.3 }, { shape: "tint", color: "#0a1d4d" }),
      particles("rain", "Monsoon rain", 0.45, 0.95, { at: "center", oy: -40 }, { emit: "stream", rate: 70, emitFor: 0.75, seed: 14, shape: "streak", colors: [C.light, C.mid], highlight: 0, dir: 104, spread: 4, speed: [900, 1100], gravity: 0, drag: 0, life: [0.25, 0.35], size: [2, 3], stretch: 1.2, rx: 420, ry: 260, sizeCurve: "constant" }),
      motion("lunge", "DRLa lunges", 0.48, 0.4, { kind: "lunge", who: "caster", amp: 30 }),
      shapeLayer("wave", "The great wave (drawn)", 0.5, 9 * T2, { at: "group", oy: 6 }, {}, wave),
      tintCard(IMPACT, 0.55),
      shapeLayer("crowns", "Splash behind each target", IMPACT - 0.01, 0.42, { at: "each", oy: 60, depth: "behind" }, { scale: 1.1 },
        [D(0, { "c.base": crown(34, 60, { seed: 9 }) }), D(T2, { "c.base": crown(64, 80, { seed: 10 }) }), D(2 * T2, { "c.base": crown(48, 96, { seed: 11 }) }), D(3 * T2, { "c.base": crown(18, 104, { seed: 12 }) }), D(4 * T2, {})]),
      flash("star", "Impact star on each", IMPACT - 0.01, 0.24, { at: "each", oy: -8 }, { scale: 0.9, rot: 6 }, star({ points: 8, seed: 11, radius: 60 })),
      particles("drops", "Droplets on each", IMPACT, 0.7, { at: "each" }, { count: 12, seed: 15, shape: "drop", colors: [C.base, C.mid, C.shadow], dir: -60, spread: 120, speed: [220, 520], gravity: 1000, drag: 1.2, life: [0.35, 0.6], size: [4, 7], rx: 24, ry: 14 }),
      flash("ring", "Shockwave", IMPACT, 0.36, { at: "group", oy: 30 }, { sy: 0.4 }, { shape: "ring", color: C.light, color3: C.shadow, radius: 240, points: 9, thick: 16, seed: 9 }),
      motion("shake", "Camera shake", IMPACT, 0.45, { kind: "shake", who: "camera", amp: 10, freq: 22, seed: 6 }),
      motion("recoil", "Targets recoil", IMPACT, 0.36, { kind: "recoil", who: "targets", amp: 16 }),
    ],
  });
})();

// ================= the gouache pass: DRLa's effects as moving gouache illustrations =================
// The same drawings and timing, painted: natural pigments (deep indigo, prussian and cerulean blues, bluish sea-foam) kept strong in
// value so they still read over painted battlefields, and the layer brush (loaded-brush edges, bristle bites, streaks that follow
// the form, dry-brush gaps). Impact stars and shockwave rings become painted drawings too; the flat card flash is dropped.
const PAINT = { "#1f47b8": "#1f3566", "#2a5fd0": "#264a86", "#3f93ea": "#2f73b5", "#69b6f4": "#4f93c8", "#cdeeff": "#a9d3e6", "#f4fcff": "#e3f1f2", "#ffffff": "#eef6f3", "#11307e": "#18294d" };
const BRUSH = { style: "gouache", size: 4.5, edge: 0.5, streaks: 0.7 };
// an impact star, painted: a rim, a body and a pale core burst out, then the spikes tear apart into shards that fly off and thin away
const paintStar = (F, dur) => {
  const n = F.points || 7, R = F.radius || 54, inner = F.inner ?? 0.38, jag = F.jag ?? 0.4, seed = F.seed || 1, step = dur / 4;
  const ang = i => (i * 360 / n + (rnd(seed, i, 1) - 0.5) * 40 * jag) * Math.PI / 180, len = i => 1 - jag * 0.5 * rnd(seed, i, 2);
  const starPts = (r, k) => { const out = []; for (let i = 0; i < n; i++) { const a = ang(i), a2 = a + Math.PI / n; out.push([r1(Math.cos(a) * r * len(i)), r1(Math.sin(a) * r * len(i)), 1], [r1(Math.cos(a2) * r * k), r1(Math.sin(a2) * r * k), 0]); } return out; };
  const shard = (i, r0, r1_, w) => { const a = ang(i), d = w * Math.PI / n, P = (rr, aa) => [r1(Math.cos(aa) * rr), r1(Math.sin(aa) * rr)];
    return [[...P(r0, a - d), 0], [...P(r1_ * len(i), a), 1], [...P(r0, a + d), 0], [...P(r0 * 0.85, a), 0]]; };
  const shards = (r0, r1_, w) => Object.fromEntries(Array.from({ length: n }, (_, i) => [`x.k${i}`, shard(i, r0, r1_, w)]));
  return [
    D(0, { "x.rim": starPts(R * 0.6, inner + 0.08), "x.body": starPts(R * 0.52, inner), "x.core": ring(R * 0.2, { n: 9 }) }),
    D(step, { "x.rim": starPts(R * 1.05, inner + 0.06), "x.body": starPts(R * 0.92, inner), "x.core": ring(R * 0.34, { n: 10 }) }),
    D(2 * step, shards(R * 0.38, R * 1.15, 0.5), { "x.core": ring(R * 0.16, { n: 8 }) }),
    D(3 * step, shards(R * 0.7, R * 1.3, 0.22)),
  ];
};
// a shockwave ring, painted: water crests running round a circle, spreading out, then torn into slivers
const paintRing = (F, dur) => {
  const R = F.radius || 100, k = Math.max(3, F.points || 6), seed = F.seed || 1, th = F.thick || 10, step = dur / 4, parts = [];
  const arcs = (r, W, frac, fingers) => merge(...Array.from({ length: 3 }, (_, i) => { const a0 = i * 120 + rnd(seed, i, 3) * 20; return crest(`o${i}`, arc({ r, a0, a1: a0 + 120 * frac, n: 18 }), { W, fingers, spikes: 1, fLen: W * 1.6, fH: W * 0.6, seed: seed + i, tip: "point" }); }));
  parts.push(D(0, arcs(R * 0.45, th * 0.5, 0.9, 1)), D(step, arcs(R * 0.8, th * 0.6, 0.95, 2)), D(2 * step, ...Array.from({ length: 3 }, (_, i) => slivers(`o${i}`, arc({ r: R, a0: i * 120, a1: i * 120 + 110, n: 18 }), { k: Math.ceil(k / 3) + 1, W: th * 0.4, seed: seed + 10 + i }))),
    D(3 * step, ...Array.from({ length: 3 }, (_, i) => slivers(`o${i}`, arc({ r: R * 1.12, a0: i * 120 + 10, a1: i * 120 + 100, n: 18 }), { k: Math.ceil(k / 3), W: th * 0.18, seed: seed + 20 + i, light: false }))));
  return parts;
};
const paint = (def, name, brushes = {}) => {
  const d = JSON.parse(JSON.stringify(def)), re = c => (typeof c === "string" && PAINT[c.toLowerCase()]) || c;
  d.name = name;
  d.layers = d.layers.filter(L => !(L.type === "flash" && (L.flash.shape === "tint") && (L.anchor.at === "target" || L.anchor.at === "each")));
  for (const L of d.layers) {
    if (L.type === "flash" && (L.flash.shape || "burst") !== "tint") {
      const F = L.flash, star = (F.shape || "burst") === "burst", drawings = star ? paintStar(F, L.dur) : paintRing(F, L.dur);
      const style = star ? k => ({ "x.rim": { role: "shadow", color: re(F.color3 || C.base), z: 1 }, "x.body": { role: "base", color: re(F.color || C.white), z: 2 }, "x.core": { role: "highlight", color: re(F.color2 || "#ffffff"), z: 3 } })[k] || { role: "base", color: re(F.color || C.white), z: 2 }
        : waterStyle({});
      L.type = "shape"; delete L.flash;
      L.shape = { shapes: toShapes(drawings, style) };
      if (!star) for (const sh of L.shape.shapes) sh.color = sh.role === "highlight" ? re(F.color || C.light) : sh.role === "shadow" ? re(F.color3 || C.shadow) : re(C.base);
      L.shape.brush = Object.assign({}, BRUSH, { size: 3.5, seed: 9 }, brushes[L.id] || {});
      continue;
    }
    if (L.shape) { for (const sh of L.shape.shapes) sh.color = re(sh.color); L.shape.brush = Object.assign({ seed: 3 }, BRUSH, brushes[L.id] || {}); }
    if (L.particles) { L.particles.colors = [].concat(L.particles.colors || []).map(re); if (L.particles.highlightColor) L.particles.highlightColor = re(L.particles.highlightColor); }
  }
  return check(d);
};
const painted = {
  drlaJab: paint(jab, "DRLa: Lazy Jab", { thrust: { style: "dry", size: 4.5, edge: 0.5, bites: 0.5, streaks: 0.8, seed: 2 } }),
  drlaMark: paint(mark, "DRLa: Eyes on You", { stab: { seed: 4 }, lock: { size: 2.5, edge: 0.35, bites: 0.15, streaks: 0.5, tone: 0.4, seed: 6 } }),
  drlaUndertow: paint(undertow, "DRLa: Undertow", { swirl: { seed: 3 }, geyser: { style: "dry", size: 5, edge: 0.55, streaks: 0.8, bites: 0.5, seed: 5 }, crownBack: { style: "wash", size: 6, seed: 7 } }),
  drlaNeedle: paint(needle, "DRLa: Wait For It (water needle)", { needle: { size: 3.5, seed: 8 }, caster: { style: "wash", size: 5, seed: 2 } }),
  drlaMonsoon: paint(monsoon, "DRLa: Monsoon Reap", { windup: { size: 5, seed: 11 }, wave: { size: 7, edge: 0.55, streaks: 0.75, seed: 13 }, crowns: { style: "wash", size: 6, seed: 7 } }),
};

module.exports = { flat: { jab, mark, undertow, needle, monsoon }, painted, paint };
if (require.main === module) {
  const out = painted;   // the flat cel versions stay available from this script (module.exports.flat) for comparisons
  const body = Object.entries(out).map(([id, def]) => `  ${id}: ${JSON.stringify(def)},`).join("\n");
  const file = path.join(__dirname, "../../data/fx-drla.js");
  fs.writeFileSync(file, `// DRLa's attacks, drawn by tools/fx-art/drla.js (run it again after changing the drawings). Format: js/fx-core.js.\n// Edits made in FloofStudio's VFX Studio are saved to data/dev-overrides.js and win over this file.\nObject.assign(FG.VFX.fx, {\n${body}\n});\n`);
  for (const [id, def] of Object.entries(out)) fs.writeFileSync(`${process.env.FXOUT || "/tmp"}/${id}.json`, JSON.stringify(def));
  console.log("wrote", file, Object.keys(out).join(", "));
}
