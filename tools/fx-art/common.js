// Draws the battle's generic effects (status pops, healing, defeat, the default hits) as VFX library effects (data/fx-common.js),
// in the same painterly cel-shaded style as DRLa's kit (docs/VFX_STYLE.md): drawings on twos, three tones, silhouettes that change
// every drawing and break up instead of fading, painted with the layer brush.
// Run: node tools/fx-art/common.js   (writes data/fx-common.js; the effects stay editable in FloofStudio's VFX Studio)
const fs = require("fs"), path = require("path");
const K = require("./water-kit");
const { arc, line, ribbon, spindle, crest, slivers, drop, splat, ring, at, rot, toShapes, merge, check, rnd, r1 } = K;
const T = 1 / 12;
const D = (t, ...parts) => ({ t, parts: merge(...parts) });

// ---- pigment palettes (natural, strong in value: see the style guide) ----
const PAL = {
  gold: { dark: "#6e4310", base: "#c2841f", light: "#efcf7e", core: "#f6ecd2" },
  plum: { dark: "#33142c", base: "#7e2a48", light: "#d996a0", core: "#efd8d0" },
  green: { dark: "#1d4a2c", base: "#3d8746", light: "#b7dc95", core: "#eef2d6" },
  jade: { dark: "#123f3a", base: "#2a8270", light: "#a3d8c2", core: "#e8f3e8" },
  smoke: { dark: "#3f3730", base: "#76695c", light: "#b5a892", core: "#e4d9c6" },
  steel: { dark: "#2c3442", base: "#7d8796", light: "#d5dbe0", core: "#f3efe4" },
  azure: { dark: "#16386e", base: "#3f86d6", light: "#a9dcff", core: "#effaff" },
};
// each element's paint for the default hits and "weakness" marks: [main, light, dark] (palette order of an ability's vfxOpt)
const ELEMENT_PAINT = {
  Water: ["#2f73b5", "#a9d3e6", "#1f3566"], Fire: ["#c4502a", "#f0b26a", "#57201a"], Wind: ["#2d8a7c", "#b2e0d2", "#16433d"],
  Thunder: ["#cf9d1f", "#f5e19a", "#664512"], Earth: ["#94673a", "#dbbf8c", "#45301a"], Light: ["#d9ae52", "#f6ebc6", "#7f6126"],
  Dark: ["#634596", "#c2acde", "#281a42"], Cosmic: ["#7650ad", "#d6b8ee", "#2c1a50"], None: ["#7d7468", "#ddd2c0", "#3a332c"],
};

// key suffix -> role and tone: .dark (shadow), .base, .light / .sNl (highlight), .core (pale core), .sN / .dN (slivers, drops)
const styleFor = P => k => {
  const tail = k.split(".").pop();
  if (tail === "dark") return { role: "shadow", color: P.dark, z: 1 };
  if (tail === "light" || /^s\d+l$/.test(tail)) return { role: "highlight", color: P.light, z: 3 };
  if (tail === "core") return { role: "highlight", color: P.core, z: 4 };
  if (/^s\d+$/.test(tail) || /^d\d+$/.test(tail)) return { role: "base", color: P.base, z: 2 };
  return { role: "base", color: P.base, z: 2 };
};
const shapeLayer = (id, name, start, dur, anchor, drawings, P, brush = {}, transform = {}) => ({
  id, name, type: "shape", start, dur, anchor, transform: Object.assign({ scale: 1, alpha: 1 }, transform),
  shape: { shapes: toShapes(drawings, styleFor(P)), brush: Object.assign({ style: "gouache", size: 3.5, edge: 0.45, streaks: 0.6, seed: 3 }, brush) } });
const motion = (id, name, start, dur, m) => ({ id, name, type: "motion", start, dur, anchor: { at: "field" }, motion: m });
const particles = (id, name, start, dur, anchor, p) => ({ id, name, type: "particles", start, dur, anchor, transform: { scale: 1, alpha: 1 },
  particles: Object.assign({ emit: "burst", sizeCurve: "shrink", highlight: 0.4 }, p) });
const effect = (name, tags, end, layers, markers = []) => check({ v: 1, name, tags, markers: [...markers, { t: end, type: "end" }], layers });

// ---- small drawing helpers ----
const wob = (pts, amt, seed) => pts.map((p, i) => [r1(p[0] + (rnd(seed, i, 0) - 0.5) * 2 * amt), r1(p[1] + (rnd(seed, i, 1) - 0.5) * 2 * amt), p[2] || 0]);
const move = (pts, dx, dy, s = 1, deg = 0) => at(deg ? rot(pts, deg) : pts, dx, dy, s);
const P2 = (pts, sx, sy) => pts.map(p => [r1(p[0] * sx), r1(p[1] * sy), p[2] || 0]);
// a tapered stroke along a centre line (pointed at both ends): emphasis lines, cracks, arcs of a ring
const taper = (pts, w, lean = 0.5, seed = 1) => ribbon(pts, { width: spindle(w, lean), tip: "point", seed, boil: 0.18 });
// an arrowhead / chevron pointing up (dir 1) or down (-1): w half-width, h height, t thickness
const chevron = (w, h, t, dir = 1) => {
  const pts = [[-w, 0, 1], [0, -h, 1], [w, 0, 1], [w - t * 0.55, t * 0.85, 1], [0, -h + t * 1.55, 0], [-w + t * 0.55, t * 0.85, 1]];
  return dir > 0 ? pts : pts.map(p => [p[0], -p[1], p[2]]);
};
// a chevron with its three tones: a dark underside, the body, a pale stroke along the upper-left edge (light from above)
const chev3 = (key, x, y, w, h, t, dir, seed) => {
  const body = wob(chevron(w, h, t, dir), t * 0.12, seed);
  const lit = dir > 0 ? [[-w * 0.78, -h * 0.1, 1], [-w * 0.05, -h * 0.94, 1], [w * 0.32, -h * 0.62, 1], [0, -h * 0.72, 0]]
                      : [[-w * 0.78, h * 0.02, 1], [-w * 0.1, h * 0.5, 0], [0, h * 0.8, 1], [-w * 0.05, h * 0.62, 0]];
  return { [`${key}.dark`]: move(body, x, y + t * 0.45 * (dir > 0 ? 1 : 0.6), 1.04), [`${key}.base`]: move(body, x, y), [`${key}.light`]: move(wob(lit, t * 0.08, seed + 1), x, y) };
};
// the two arms of a chevron flying apart (its break-up)
const chevArms = (key, x, y, w, h, t, dir, spread, seed) => {
  const s = dir > 0 ? 1 : -1, arm = (sx) => taper(line({ x0: x + sx * (w + spread), y0: y + spread * 0.3 * s, x1: x + sx * spread * 0.4, y1: y - h * s * 0.9 - spread * 0.6 * s, n: 8 }), t * 0.42, 0.5, seed);
  return { [`${key}.s0`]: arm(-1), [`${key}.s1`]: arm(1) };
};
// a plus / cross (healing): arm length a, thickness t
const cross = (a, t) => [[-t, -a, 1], [t, -a, 1], [t, -t, 0], [a, -t, 1], [a, t, 1], [t, t, 0], [t, a, 1], [-t, a, 1], [-t, t, 0], [-a, t, 1], [-a, -t, 1], [-t, -t, 0]];
const cross3 = (key, x, y, a, t, seed, deg = 0) => {
  const body = wob(cross(a, t), t * 0.15, seed);
  const lit = [[-t * 0.7, -a * 0.85, 1], [t * 0.1, -a * 0.9, 1], [-t * 0.2, -t * 0.4, 0], [-a * 0.85, -t * 0.4, 1], [-a * 0.8, -t * 0.9, 1], [-t * 0.75, -t * 0.9, 0]];
  return { [`${key}.dark`]: move(body, x + t * 0.2, y + t * 0.55, 1.05, deg), [`${key}.base`]: move(body, x, y, 1, deg), [`${key}.light`]: move(wob(lit, t * 0.1, seed + 1), x, y, 1, deg) };
};
// a star: n points, radius r, inner ratio k; sharp tips
const starPts = (n, r, k, deg = -90, seed = 1) => {
  const out = []; for (let i = 0; i < n * 2; i++) { const a = (deg + i * 180 / n) * Math.PI / 180, rr = (i % 2 ? r * k : r) * (1 + (rnd(seed, i, 1) - 0.5) * 0.16); out.push([r1(Math.cos(a) * rr), r1(Math.sin(a) * rr), i % 2 ? 0 : 1]); }
  return out;
};
const star3 = (key, x, y, n, r, k, deg, seed) => ({
  [`${key}.dark`]: move(starPts(n, r * 1.08, k * 1.05, deg, seed), x + r * 0.06, y + r * 0.12),
  [`${key}.base`]: move(starPts(n, r, k, deg, seed), x, y),
  [`${key}.light`]: move(starPts(n, r * 0.5, k * 1.1, deg + 8, seed + 3), x - r * 0.1, y - r * 0.12) });
// a heater shield: w half-width, h height (top edge at -h/2)
const shieldPts = (w, h) => [[-w, -h * 0.44, 1], [-w * 0.4, -h * 0.5, 0], [0, -h * 0.42, 1], [w * 0.4, -h * 0.5, 0], [w, -h * 0.44, 1], [w * 0.98, -h * 0.05, 0], [w * 0.82, h * 0.2, 0], [w * 0.45, h * 0.38, 0], [0, h * 0.5, 1], [-w * 0.45, h * 0.38, 0], [-w * 0.82, h * 0.2, 0], [-w * 0.98, -h * 0.05, 0]];
const shield3 = (key, x, y, w, h, seed, glint = null) => {
  const body = wob(shieldPts(w, h), 1.2, seed);
  const parts = {
    [`${key}.dark`]: move(wob(shieldPts(w * 1.12, h * 1.1), 1.4, seed + 1), x, y + h * 0.05),
    [`${key}.base`]: move(body, x, y),
    [`${key}.light`]: move(wob([[-w * 0.8, -h * 0.36, 1], [-w * 0.1, -h * 0.4, 0], [-w * 0.18, h * 0.3, 1], [-w * 0.55, h * 0.16, 0], [-w * 0.74, 0, 0]], 1, seed + 2), x, y) };
  if (glint !== null) parts[`${key}.core`] = move(taper(line({ x0: -w * 0.6 + glint * w * 1.2, y0: -h * 0.36, x1: -w * 0.9 + glint * w * 1.2, y1: h * 0.2, n: 6 }), w * 0.09, 0.5, seed + 5), x, y);
  return parts;
};
// a cloud puff: lobes round a circle
const puff = (r, lobes, seed, sq = 1) => Array.from({ length: 20 }, (_, i) => { const a = i / 20 * Math.PI * 2, b = 1 + 0.2 * Math.abs(Math.sin(a * lobes / 2 + seed)) + (rnd(seed, i, 1) - 0.5) * 0.12;
  return [r1(Math.cos(a) * r * b), r1(Math.sin(a) * r * b * sq), 0]; });
const puff3 = (key, x, y, r, lobes, seed) => ({
  [`${key}.dark`]: move(puff(r * 1.02, lobes, seed + 1), x + r * 0.08, y + r * 0.16),
  [`${key}.base`]: move(puff(r, lobes, seed), x, y),
  [`${key}.light`]: move(puff(r * 0.5, lobes - 1, seed + 2, 0.7), x - r * 0.28, y - r * 0.32) });
// a flat ellipse ring on the ground under a card: two arcs (front and back) as tapered strokes
const groundRing = (key, y, rx, w, seed, gap = 0) => ({
  [`${key}.s0`]: taper(arc({ cx: 0, cy: y, r: rx, sq: 0.28, a0: 190 + gap, a1: 350 - gap, n: 16 }), w * 0.7, 0.5, seed),
  [`${key}.s1`]: taper(arc({ cx: 0, cy: y, r: rx, sq: 0.28, a0: 10 + gap, a1: 170 - gap, n: 16 }), w, 0.5, seed + 1),
  [`${key}.s1l`]: taper(arc({ cx: 0, cy: y - w * 0.25, r: rx * 0.96, sq: 0.28, a0: 40 + gap, a1: 120 - gap, n: 10 }), w * 0.35, 0.5, seed + 2) });
const groundRingAnim = (key, y, seed, t0 = 0, sizes = [[24, 5], [46, 6], [64, 4.5], [76, 2.5]]) => sizes.map(([rx, w], i) => D(t0 + i * T, groundRing(key, y, rx, w, seed + i, i === sizes.length - 1 ? 18 : 0)));

// ================= Buff: golden arrows spring up the card, a gust lifts it, a glint at the top =================
const buff = (() => {
  const xs = [-30, 30, 0], sc = [0.85, 0.85, 1.1];
  const draws = Array.from({ length: 10 }, (_, f) => {
    const parts = {};
    [0, 1, 2].forEach(i => {
      const a = f - i; if (a < 0 || a > 6) return;
      const s = sc[i], y = 54 - a * 15 - a * a * 0.9, x = xs[i] + (rnd(i, a, 4) - 0.5) * 3, k = `c${i}`;
      if (a === 0) Object.assign(parts, chev3(k, x, y, 15 * s, 6 * s, 6 * s, 1, i * 10 + a));
      else if (a === 1) Object.assign(parts, chev3(k, x, y, 15 * s, 18 * s, 8 * s, 1, i * 10 + a));
      else if (a <= 4) Object.assign(parts, chev3(k, x, y, 16 * s, 13 * s, 8 * s, 1, i * 10 + a));
      else if (a === 5) Object.assign(parts, chevArms(k, x, y, 16 * s, 13 * s, 8 * s, 1, 5, i * 10 + a));
      else Object.assign(parts, chevArms(k, x, y - 6, 12 * s, 9 * s, 3.5 * s, 1, 11, i * 10 + a));
    });
    return D(f * T, parts);
  });
  const gust = [0, 1, 2, 3, 4].map(f => {
    const parts = {};
    for (const sx of [-1, 1]) { const y0 = 62 - f * 26, len = [26, 60, 74, 56, 30][f], k = sx < 0 ? "g0" : "g1";
      parts[`${k}.base`] = taper(line({ x0: sx * 52, y0, x1: sx * 44, y1: y0 - len, bend: sx * 8, n: 10 }), [3, 5, 5, 3.5, 2][f], 0.4, f + (sx > 0 ? 5 : 0));
      parts[`${k}.light`] = taper(line({ x0: sx * 51, y0: y0 - len * 0.3, x1: sx * 45, y1: y0 - len * 0.9, bend: sx * 5, n: 8 }), [1.2, 2, 2, 1.4, 0.8][f], 0.4, f + 20); }
    return D((f + 1) * T, parts);
  });
  const glint = [[3, 0.35], [9, 0.3], [6, 0.28], [2, 0.5]].map(([r, k], f) => D((6 + f) * T, star3("t0", 22, -52, 4, r, k, -90 + f * 12, 3 + f), f < 3 ? star3("t1", -18, -40, 4, r * 0.7, k, -80, 9 + f) : {}));
  return effect("Status: Buff (gold arrows)", ["status", "buff", "painted"], 1.0, [
    shapeLayer("ring", "Ground ring", 0, 0.42, { at: "target" }, groundRingAnim("r", 62, 30), PAL.gold, { style: "wash", size: 3, seed: 4 }),
    shapeLayer("gust", "Gust (upward strokes)", 0, 0.5, { at: "target" }, gust, PAL.gold, { style: "dry", size: 2.5, edge: 0.4, seed: 7 }),
    shapeLayer("arrows", "Arrows (drawn)", 0, 0.9, { at: "target" }, draws, PAL.gold, { size: 3, seed: 5 }),
    shapeLayer("glint", "Glint", 0, 0.9, { at: "target" }, glint, PAL.gold, { size: 2, edge: 0.3, bites: 0.15, streaks: 0.3, seed: 8 }),
    motion("hop", "Card hops", 0.04, 0.42, { kind: "hop", who: "targets", amp: 7 }),
  ]);
})();

// ================= Debuff: plum arrows press down on the card, drip and leave an ink stain =================
const debuff = (() => {
  const xs = [-28, 28, 0], sc = [0.85, 0.85, 1.1];
  const draws = Array.from({ length: 10 }, (_, f) => {
    const parts = {};
    [0, 1, 2].forEach(i => {
      const a = f - i; if (a < 0 || a > 6) return;
      const s = sc[i], y = -58 + a * 13 + a * a * 1.1, x = xs[i], k = `c${i}`;
      if (a === 0) Object.assign(parts, chev3(k, x, y, 15 * s, 6 * s, 6 * s, -1, i * 10 + a));
      else if (a === 1) Object.assign(parts, chev3(k, x, y, 14 * s, 19 * s, 8 * s, -1, i * 10 + a));
      else if (a <= 4) Object.assign(parts, chev3(k, x, y, 17 * s, 12 * s, 8.5 * s, -1, i * 10 + a));
      else {   // it melts into drips
        const n = a === 5 ? 3 : 2;
        for (let d = 0; d < n; d++) parts[`${k}.d${d}`] = drop(x + (d - (n - 1) / 2) * 12 * s, y + 6 + d * 3 + (a - 5) * 14, (a === 5 ? 4.5 : 3) * s, 90, 1.6);
      }
    });
    return D(f * T, parts);
  });
  const stain = [[10, 0], [24, 1], [34, 2], [38, 3], [30, 4], [16, 5]].map(([r, f]) => D((3 + f) * T, { "k.base": P2(splat(r, { arms: 7, seed: 4 + f, rot: f * 9 }), 1, 0.3).map(p => [p[0], r1(p[1] + 64), p[2]]), ...(f < 4 ? { "k.dark": P2(splat(r * 0.6, { arms: 6, seed: 9 + f }), 1, 0.3).map(p => [p[0], r1(p[1] + 66), p[2]]) } : {}) }));
  return effect("Status: Debuff (plum arrows)", ["status", "debuff", "painted"], 1.05, [
    shapeLayer("stain", "Ink stain", 0, 0.75, { at: "target" }, stain, PAL.plum, { style: "wash", size: 4, seed: 6 }),
    shapeLayer("arrows", "Arrows (drawn)", 0, 0.9, { at: "target" }, draws, PAL.plum, { size: 3, seed: 5 }),
    motion("sink", "Card sags", 0.1, 0.5, { kind: "sink", who: "targets", amp: 6 }),
  ]);
})();

// ================= Heal: green crosses drift up, swaying like leaves; motes rise; a soft ring =================
const heal = (() => {
  const seeds = [[-26, 0.9, 0], [24, 0.8, 1], [-2, 1.1, 2], [34, 0.6, 3]];
  const draws = Array.from({ length: 11 }, (_, f) => {
    const parts = {};
    seeds.forEach(([x0, s, b], i) => {
      const a = f - b; if (a < 0 || a > 7) return;
      const y = 50 - a * 13, x = x0 + Math.sin(a * 0.9 + i) * 6, deg = Math.sin(a * 0.8 + i) * 12, k = `p${i}`;
      if (a === 0) Object.assign(parts, cross3(k, x, y, 5 * s, 3 * s, i * 9, deg));
      else if (a <= 5) Object.assign(parts, cross3(k, x, y, [0, 13, 11, 12, 11, 10][a] * s, [0, 4.5, 4, 4.2, 3.8, 3.4][a] * s, i * 9 + a, deg));
      else parts[`${k}.base`] = move(puff(a === 6 ? 3.5 * s : 2 * s, 4, i + a), x, y);   // it closes into a mote
    });
    return D(f * T, parts);
  });
  return effect("Status: Heal (green crosses)", ["status", "heal", "painted"], 1.05, [
    shapeLayer("ring", "Ground ring", 0, 0.42, { at: "target" }, groundRingAnim("r", 62, 40), PAL.green, { style: "wash", size: 3, seed: 4 }),
    particles("motes", "Rising motes", 0.05, 0.9, { at: "target", oy: 30 }, { emit: "stream", rate: 22, emitFor: 0.5, seed: 3, shape: "dot", colors: [PAL.green.light, PAL.green.core, PAL.green.base], dir: -90, spread: 30, speed: [40, 90], gravity: -40, drag: 0.6, life: [0.45, 0.8], size: [2.5, 4.5], rx: 40, ry: 10 }),
    shapeLayer("crosses", "Crosses (drawn)", 0, 0.95, { at: "target" }, draws, PAL.green, { size: 3, seed: 5 }),
    motion("hop", "Card lifts", 0.05, 0.4, { kind: "hop", who: "targets", amp: 4 }),
  ]);
})();

// ================= Brace: a golden shield slams onto the card, a glint runs across it, then it breaks into shards =================
const braceLike = (P, name, tags, settle = false) => {   // settle: it sinks into the card and fades (a Shield stays up) instead of breaking
  const shards = (spread, s, seed) => {
    const quads = [[-1, -1], [1, -1], [-1, 1], [1, 1]], parts = {};
    quads.forEach(([qx, qy], i) => { const cx = qx * (12 + spread), cy = qy * (14 + spread) - 4;
      parts[`b.s${i}`] = move(wob([[0, 0, 1], [qx * 16 * s, -3 * qy * s, 1], [qx * 13 * s, qy * 17 * s, 1], [qx * 3 * s, qy * 14 * s, 0]], 1, seed + i), cx - qx * 10, cy - qy * 10 - 8, 1, qx * qy * spread * 0.6); });
    return parts;
  };
  const draws = [
    D(0, shield3("b", 0, -30, 14, 58, 1)),
    D(T, shield3("b", 0, -2, 40, 38, 2)),
    D(2 * T, shield3("b", 0, -8, 29, 54, 3, 0.05)),
    D(3 * T, shield3("b", 0, -7, 31, 52, 4, 0.3)),
    D(4 * T, shield3("b", 0, -8, 30, 53, 5, 0.6)),
    D(5 * T, shield3("b", 0, -7, 31, 52, 6, 0.9)),
    D(6 * T, shield3("b", 0, -8, 30, 53, 7)),
    ...(settle ? [D(7 * T, shield3("b", 0, 2, 24, 42, 8)), D(8 * T, shield3("b", 0, 12, 16, 28, 9)), D(9 * T, {})]
      : [D(7 * T, shards(4, 1, 10)), D(8 * T, shards(14, 0.7, 20)), D(9 * T, shards(24, 0.35, 30))]),
  ];
  return effect(name, tags, 1.0, [
    shapeLayer("ring", "Ground ring", 1 / 12, 0.42, { at: "target" }, groundRingAnim("r", 62, 50), P, { style: "wash", size: 3, seed: 4 }),
    shapeLayer("shield", "Shield (drawn)", 0, 0.85, { at: "target" }, draws, P, { size: 3.5, seed: 9 }),
    motion("shake", "Card braces", 1 / 12, 0.2, { kind: "shake", who: "targets", amp: 3, freq: 24, seed: 3 }),
  ], [{ t: 1 / 12, type: "hitstop", ms: 40 }]);
};
const brace = braceLike(PAL.gold, "Status: Brace (golden shield)", ["status", "buff", "shield", "painted"]);
// anyone's Shield (Soloko's chips, Knot's Fortress...): the same pop-up shield in blue, with a glint
const shieldUp = braceLike(PAL.azure, "Status: Shield (blue shield)", ["status", "shield", "painted"], true);

// ================= Cheer: radiating emphasis strokes and spinning stars burst out of the card =================
const cheer = (() => {
  const N = 10, lines = f => {
    const parts = {};
    for (let i = 0; i < N; i++) {
      const a = (i * 360 / N + rnd(7, i, 1) * 14) * Math.PI / 180, c = Math.cos(a), s = Math.sin(a) * 1.1;
      const r0 = [50, 54, 62, 74, 88][f] + rnd(7, i, 2) * 6, len = [8, 30, 34, 22, 10][f] * (0.8 + rnd(7, i, 3) * 0.4), w = [2.5, 4.5, 4, 3, 1.6][f];
      parts[`e${i}.base`] = taper([[c * r0, s * r0], [c * (r0 + len * 0.5), s * (r0 + len * 0.5)], [c * (r0 + len), s * (r0 + len)]], w, 0.35, i + f);
    }
    return D(f * T, parts);
  };
  const stars = Array.from({ length: 8 }, (_, f) => {
    const parts = {};
    for (let i = 0; i < 5; i++) {
      const a = (i * 72 - 70 + rnd(3, i, 1) * 30) * Math.PI / 180, d = 14 + f * 13 - f * f * 0.5, r = [4, 9, 10, 9, 8, 6, 4, 2][f] * (0.8 + rnd(3, i, 2) * 0.4);
      if (f < 7) Object.assign(parts, star3(`t${i}`, Math.cos(a) * d, Math.sin(a) * d - 6 + f * f * 0.6, 5, r, 0.45, -90 + f * 35 * (i % 2 ? 1 : -1), i * 5 + f));
    }
    return D((f + 1) * T, parts);
  });
  return effect("Status: Cheer (emphasis lines and stars)", ["status", "buff", "cheer", "painted"], 1.0, [
    shapeLayer("lines", "Emphasis lines", 0, 0.45, { at: "target" }, [0, 1, 2, 3, 4].map(lines), PAL.gold, { style: "dry", size: 2.5, edge: 0.35, seed: 3 }),
    shapeLayer("stars", "Stars (drawn)", 0, 0.75, { at: "target" }, stars, PAL.gold, { size: 2.5, edge: 0.35, bites: 0.2, seed: 6 }),
    motion("hop", "Card bounces", 0.02, 0.4, { kind: "hop", who: "targets", amp: 9 }),
  ]);
})();

// ================= Encore (buffs extended): three little stars twinkle on the card =================
const encore = (() => {
  const spots = [[-26, -40, 0], [24, -24, 1], [-4, -60, 2]], sizes = [3, 8, 10, 6, 2.5];
  const draws = Array.from({ length: 7 }, (_, f) => { const parts = {};
    spots.forEach(([x, y, b], i) => { const a = f - b; if (a >= 0 && a < sizes.length) Object.assign(parts, star3(`t${i}`, x, y, 4, sizes[a], a === 2 ? 0.3 : 0.38, -90 + a * 10, i + a)); });
    return D(f * T, parts); });
  return effect("Status: Encore (twinkles)", ["status", "buff", "painted"], 0.7, [shapeLayer("twinkle", "Twinkles (drawn)", 0, 0.6, { at: "target" }, draws, PAL.gold, { size: 2, edge: 0.3, bites: 0.15, streaks: 0.3, seed: 4 })]);
})();

// ================= Weakness: the card cracks open in the element's colour (palette from the element) =================
const weakness = (() => {
  const P = PAL.steel, cx = 6, cy = -12;
  const paths = Array.from({ length: 6 }, (_, i) => { const a = (i * 60 + rnd(11, i, 1) * 30) * Math.PI / 180, pts = [[cx, cy]];
    for (let j = 1; j <= 4; j++) { const d = j * 9 * (0.75 + rnd(11, i, 2) * 0.5), ja = a + (j % 2 ? 1 : -1) * 0.35 * rnd(11, i * 7 + j, 3); pts.push([cx + Math.cos(ja) * d, cy + Math.sin(ja) * d * 1.1]); }
    return pts; });
  const crack = (u, w, seed) => { const parts = {}; paths.forEach((p, i) => { const n = Math.max(2, Math.round(p.length * u)); parts[`k${i}.dark`] = taper(K.part(p, 0, 1, 10).slice(0, Math.max(3, Math.round(11 * u))), w * (i % 2 ? 0.8 : 1), 0.2, seed + i); }); return parts; };
  const shard = (i, d, s, seed) => { const a = (i * 72 + 20) * Math.PI / 180; return move(wob([[0, -6 * s, 1], [5 * s, 2 * s, 1], [-4 * s, 4 * s, 1]], 0.6, seed), cx + Math.cos(a) * d, cy + Math.sin(a) * d, 1, d * 3 + i * 40); };
  const draws = [
    D(0, crack(0.35, 2.5, 1), { "o.base": move(puff(9, 5, 2), cx, cy), "o.core": move(puff(4, 4, 3), cx, cy) }),
    D(T, crack(0.7, 3.5, 2), { "o.base": move(puff(16, 6, 3), cx, cy), "o.core": move(puff(7, 4, 4), cx, cy) }),
    D(2 * T, crack(1, 5, 3), Object.fromEntries([0, 1, 2, 3, 4].map(i => [`x.s${i}`, shard(i, 26, 1, i)]))),
    D(3 * T, crack(1, 4.4, 4), Object.fromEntries([0, 1, 2, 3, 4].map(i => [`x.s${i}`, shard(i, 44, 0.9, i + 9)]))),
    D(4 * T, crack(0.85, 3.4, 5), Object.fromEntries([0, 1, 2, 3, 4].map(i => [`x.s${i}`, shard(i, 58, 0.6, i + 19)]))),
    D(5 * T, crack(0.6, 2.2, 6)),
    D(6 * T, crack(0.3, 1.4, 7)),
  ];
  return effect("Status: Weakness (cracks, element colour)", ["status", "debuff", "weakness", "painted"], 0.85, [
    shapeLayer("cracks", "Cracks and shards (drawn)", 0, 0.72, { at: "target" }, draws, P, { style: "dry", size: 2.5, edge: 0.4, seed: 3 }),
    motion("shake", "Card shudders", 0, 0.25, { kind: "shake", who: "targets", amp: 4, freq: 24, seed: 5 }),
  ], [{ t: 0, type: "hitstop", ms: 40 }]);
})();

// ================= Cover: a jade shield arc snaps over the protected card =================
const cover = (() => {
  const A = (r, sq, a0, a1, n = 22) => arc({ cy: 14, r, sq, a0, a1, n });
  const dome = (r, sq, w, seed) => ({ "d.base": taper(A(r, sq, 150, 390), w, 0.5, seed),
    "d.light": taper(A(r * 0.95, sq, 205, 265, 10).map(p => [p[0], p[1] + w * 0.3]), w * 0.45, 0.5, seed + 1),
    "d.dark": taper(A(r * 1.04, sq, 155, 385).map(p => [p[0], p[1] + w * 0.3]), w * 0.8, 0.5, seed + 2) });
  const draws = [D(0, dome(30, 1.3, 4, 1)), D(T, dome(70, 1.2, 9, 2)), D(2 * T, dome(80, 1.15, 8, 3)), D(3 * T, dome(75, 1.2, 7.5, 4)), D(4 * T, dome(76, 1.2, 7, 5)), D(5 * T, dome(75, 1.2, 6.5, 6)),
    D(6 * T, slivers("d", A(77, 1.2, 155, 385), { k: 5, W: 5, seed: 7 })),
    D(7 * T, slivers("d", A(84, 1.2, 165, 375), { k: 4, W: 2.2, seed: 8, light: false }))];
  return effect("Status: Cover (jade shield arc)", ["status", "buff", "shield", "painted"], 0.85, [
    shapeLayer("dome", "Shield arc (drawn)", 0, 0.75, { at: "target" }, draws, PAL.jade, { size: 3, seed: 4 }),
    particles("sparks", "Sparks at the caster", 0, 0.5, { at: "caster" }, { count: 8, seed: 2, shape: "streak", colors: [PAL.jade.light, PAL.jade.base], dir: -90, spread: 160, speed: [80, 200], gravity: 300, drag: 1.2, life: [0.25, 0.45], size: [2.5, 4] }),
    motion("hop", "Card is held", 0.05, 0.3, { kind: "hop", who: "targets", amp: 3 }),
  ]);
})();

// ================= A defeated enemy: puffs of painted smoke billow up and come apart =================
const vanish = (() => {
  const puffs = [[-22, 10, 22, 0], [20, 4, 20, 1], [0, -18, 26, 0], [-34, -24, 14, 2], [32, -30, 15, 2]];
  const draws = Array.from({ length: 10 }, (_, f) => {
    const parts = {};
    puffs.forEach(([x, y, r, b], i) => {
      const a = f - b; if (a < 0) return;
      const yy = y - a * 7 - a * a * 0.6, xx = x * (1 + a * 0.08), rr = r * [0.35, 0.8, 1, 1.05, 1, 0.9, 0.7][Math.min(a, 6)];
      if (a <= 5) Object.assign(parts, puff3(`p${i}`, xx, yy, rr, 5 + (a % 2), i * 13 + a));
      else if (a <= 7) for (let w = 0; w < 3; w++) parts[`p${i}.s${w}`] = move(puff(rr * 0.35 * (a === 6 ? 1 : 0.6), 4, i + w + a), xx + (w - 1) * rr * 0.7, yy - w * 4 - (a - 6) * 8);
    });
    return D(f * T, parts);
  });
  return effect("Defeat: smoke puff", ["system", "defeat", "painted"], 1.0, [
    shapeLayer("smoke", "Smoke (drawn)", 0, 0.9, { at: "target" }, draws, PAL.smoke, { style: "wash", size: 5, edge: 0.5, streaks: 0.5, seed: 6 }),
    particles("ash", "Ash and embers", 0.1, 0.8, { at: "target" }, { count: 14, seed: 5, shape: "dot", colors: [PAL.gold.light, PAL.smoke.light, PAL.gold.base], dir: -90, spread: 120, speed: [40, 130], gravity: -60, drag: 0.8, life: [0.4, 0.8], size: [2, 3.5], rx: 40, ry: 40 }),
  ]);
})();

// ================= The default hits for abilities without their own effect (palette = the attack's element) =================
// physical: two crescent slashes cross the card; magic: a painted burst with a ring of crests. Both drawn in neutral steel and
// recoloured with the element's paint when played (ELEMENT_PAINT).
const hitPhysical = (() => {
  const P = PAL.steel, A = (a0, a1, r, cx, cy, sq = 0.5) => arc({ cx, cy, r, sq, a0, a1, n: 18 });
  const cut1 = [A(200, 240, 70, 0, 30), A(196, 300, 70, 0, 30), A(200, 340, 70, 0, 30)], cut2 = [A(20, 60, 64, 4, -30), A(16, 120, 64, 4, -30), A(20, 160, 64, 4, -30)];
  const draws = [
    D(0, crest("a", cut1[0], { W: 4, fingers: 0, spikes: 0, dark: false, seed: 1, tip: "point" })),
    D(T, crest("a", cut1[1], { W: 9, fingers: 3, spikes: 2, fLen: 12, fH: 5, seed: 2, tip: "point" })),
    D(2 * T, crest("a", cut1[2], { W: 11, fingers: 4, spikes: 3, fLen: 14, fH: 6, seed: 3, tip: "point" }), crest("b", cut2[1], { W: 9, fingers: 3, spikes: 2, fLen: 12, fH: 5, seed: 4, tip: "point" })),
    D(3 * T, slivers("a", cut1[2], { k: 4, W: 6, seed: 5, drift: 6 }), crest("b", cut2[2], { W: 10, fingers: 4, spikes: 2, fLen: 13, fH: 5, seed: 6, tip: "point" })),
    D(4 * T, slivers("a", A(210, 345, 76, 0, 30), { k: 3, W: 2.5, seed: 7, drift: 8, light: false }), slivers("b", cut2[2], { k: 4, W: 5, seed: 8, drift: 6 })),
    D(5 * T, slivers("b", A(30, 165, 70, 4, -30), { k: 3, W: 2, seed: 9, drift: 8, light: false })),
  ];
  const star = [[0.6, 0.3], [1, 0.38], [0.6, 0.5]].map(([s, k], f) => D((2 + f) * T, star3("x", 8, -2, 6, 30 * s, k, -80 + f * 15, f)));
  return effect("Default hit: physical (painted slashes)", ["hit", "default", "physical", "painted"], 0.6, [
    shapeLayer("cuts", "Slashes (drawn)", 0, 0.5, { at: "target" }, draws, P, { style: "dry", size: 3.5, edge: 0.5, bites: 0.4, streaks: 0.7, seed: 2 }),
    shapeLayer("star", "Impact star", 0, 0.42, { at: "target" }, star, P, { size: 3, seed: 5 }),
    particles("chips", "Chips", 2 * T, 0.5, { at: "target" }, { count: 8, seed: 4, shape: "shard", colors: [P.base, P.light, P.dark], dir: -60, spread: 140, speed: [160, 360], gravity: 800, drag: 1.2, life: [0.25, 0.5], size: [3, 6] }),
    motion("recoil", "Target recoil", 2 * T, 0.24, { kind: "recoil", who: "targets", amp: 9 }),
  ], [{ t: 2 * T, type: "impact" }]);
})();
const hitMagic = (() => {
  const P = PAL.steel, bloom = (r, k, deg, seed) => star3("x", 0, -4, 8, r, k, deg, seed);
  const rim = (r, w, frac, seed) => merge(...[0, 1, 2].map(i => { const a0 = i * 120 + rnd(seed, i, 3) * 20; return crest(`o${i}`, arc({ r, sq: 0.9, a0, a1: a0 + 120 * frac, n: 16 }).map(p => [p[0], p[1] - 4]), { W: w, fingers: 1, spikes: 1, fLen: w * 1.5, fH: w * 0.6, seed: seed + i, tip: "point" }); }));
  const draws = [
    D(0, bloom(10, 0.5, -90, 1), { "c.core": move(puff(6, 4, 1), 0, -4) }),
    D(T, bloom(34, 0.42, -80, 2), { "c.core": move(puff(12, 5, 2), 0, -4) }, rim(30, 5, 0.85, 3)),
    D(2 * T, bloom(44, 0.36, -70, 3), { "c.core": move(puff(10, 5, 3), 0, -4) }, rim(52, 6, 0.9, 4)),
    D(3 * T, ...[0, 1, 2].map(i => slivers(`o${i}`, arc({ r: 66, sq: 0.9, a0: i * 120, a1: i * 120 + 100, n: 16 }).map(p => [p[0], p[1] - 4]), { k: 2, W: 3.5, seed: 10 + i }))),
    D(4 * T, ...[0, 1, 2].map(i => slivers(`o${i}`, arc({ r: 76, sq: 0.9, a0: i * 120 + 10, a1: i * 120 + 90, n: 16 }).map(p => [p[0], p[1] - 4]), { k: 2, W: 1.6, seed: 20 + i, light: false }))),
  ];
  return effect("Default hit: magic (painted burst)", ["hit", "default", "magic", "painted"], 0.6, [
    shapeLayer("burst", "Burst (drawn)", 0, 0.45, { at: "target" }, draws, P, { size: 3.5, seed: 3 }),
    particles("motes", "Motes", T, 0.55, { at: "target" }, { count: 12, seed: 6, shape: "dot", colors: [P.light, P.base, P.core], dir: -90, spread: 360, speed: [80, 240], gravity: 120, drag: 1.4, life: [0.3, 0.55], size: [2.5, 4.5] }),
    motion("recoil", "Target recoil", T, 0.24, { kind: "recoil", who: "targets", amp: 7 }),
  ], [{ t: T, type: "impact" }]);
})();
// a weakness hit: a golden painted star behind the number
const weakHit = (() => {
  const draws = [[0.5, 0.42, 6], [1, 0.36, 7], [1.15, 0.3, 7], [0.7, 0.24, 8]].map(([s, k, n], f) => D(f * T, star3("x", 30, -30, n, 34 * s, k, -90 + f * 12, f + 2)));
  return effect("Default hit: weakness star", ["hit", "weak", "painted"], 0.45, [shapeLayer("star", "Golden star (drawn)", 0, 0.36, { at: "target" }, draws, PAL.gold, { size: 3.5, seed: 7 }, { alpha: 1 })]);
})();

// ================= Paralyzed (anyone's debuff): yellow static zigzags crackle around the card, it jitters =================
const paralyze = (() => {
  const P = { dark: "#664512", base: "#f2c62e", light: "#fff2a0", core: "#ffffff" };
  // a short zigzag bolt of `segs` legs from (x0, y0) toward angle a, jittered by seed
  const zig = (x0, y0, a, L, segs, seed) => { const pts = [[x0, y0]];
    for (let i = 1; i <= segs; i++) { const u = i / segs, j = (i % 2 ? 1 : -1) * (5 + rnd(seed, i, 1) * 5); pts.push([r1(x0 + Math.cos(a) * L * u - Math.sin(a) * j), r1(y0 + Math.sin(a) * L * u + Math.cos(a) * j)]); }
    return pts; };
  const spots = [[-26, -30, -2.4], [28, -22, -0.6], [-24, 14, 2.6], [26, 18, 0.6], [2, -44, -1.6], [-2, 30, 1.6]];
  const draws = Array.from({ length: 9 }, (_, f) => { const parts = {};
    spots.forEach(([x, y, a], i) => { if ((f + i) % 3 === 2 || f > 7) return; const s = f < 2 ? 0.6 + f * 0.4 : 1.2 - f * 0.08;
      const pts = zig(x, y, a + (rnd(31, f, i) - 0.5) * 0.6, 34 * s, 4, f * 7 + i);
      parts[`z${i}.dark`] = taper(pts.map(p => [p[0] + 1.5, p[1] + 2]), 8 * s, 0.5, f + i + 9);
      parts[`z${i}.s0`] = taper(pts, 7 * s, 0.5, f + i); parts[`z${i}.s0l`] = taper(pts, 2.6 * s, 0.5, f + i + 3); });
    return D(f * T, parts); });
  return effect("Status: Paralyzed (static crackle)", ["status", "debuff", "thunder", "painted"], 0.85, [
    shapeLayer("static", "Static zigzags (drawn)", 0, 0.75, { at: "target" }, draws, P, { size: 2, edge: 0.28, bites: 0.1, streaks: 0.3, seed: 6 }),
    particles("sparks", "Sparks", 0, 0.5, { at: "target", oy: -6 }, { count: 10, seed: 4, shape: "shard", colors: [P.light, P.base, "#ffffff"], dir: -90, spread: 360, speed: [120, 300], gravity: 200, drag: 1.6, life: [0.2, 0.45], size: [2, 4], spin: [-600, 600] }),
    motion("jitter", "Jitter", 0, 0.4, { kind: "shake", who: "targets", amp: 3, freq: 30, seed: 2 }),
  ], [{ t: 0.01, type: "sound", name: "statusParalyze" }]);
})();

const GENERIC = { buff: "statusBuff", debuff: "statusDebuff", heal: "statusHeal", brace: "statusBrace", cheer: "statusCheer", encore: "statusEncore",
  glitch: "statusWeakness", cover: "statusCover", vanish: "statusVanish", paralyze: "statusParalyze", shield: "statusShield", physical: "hitPhysical", magic: "hitMagic", weak: "hitWeak" };
const out = { statusBuff: buff, statusDebuff: debuff, statusHeal: heal, statusBrace: brace, statusCheer: cheer, statusEncore: encore, statusWeakness: weakness, statusCover: cover, statusVanish: vanish, statusParalyze: paralyze, statusShield: shieldUp, hitPhysical, hitMagic, hitWeak: weakHit };
module.exports = { out, ELEMENT_PAINT, PAL, styleFor, shapeLayer, motion, particles, effect, wob, move, P2, taper, star3, starPts, puff, puff3, groundRing, groundRingAnim, cross3, chev3 };
if (require.main === module) {
  const body = Object.entries(out).map(([id, def]) => `  ${id}: ${JSON.stringify(def)},`).join("\n");
  const file = path.join(__dirname, "../../data/fx-common.js");
  fs.writeFileSync(file, `// The battle's generic effects (status pops, healing, defeat, the default hits), drawn by tools/fx-art/common.js (run it again after
// changing the drawings). Format: js/fx-core.js. Edits made in FloofStudio's VFX Studio are saved to data/dev-overrides.js and win over this file.
Object.assign(FG.VFX.fx, {\n${body}\n});
// each element's paint for the default hits and weakness marks: [main, light, dark]
FG.FX_PAINT = ${JSON.stringify(ELEMENT_PAINT)};
// which library effect the battle plays for each generic moment (js/vfx.js); the classic presets in data/vfx-data.js are the fallback
FG.FX_GENERIC = ${JSON.stringify(GENERIC)};
`);
  for (const [id, def] of Object.entries(out)) fs.writeFileSync(`${process.env.FXOUT || "/tmp"}/${id}.json`, JSON.stringify(def));
  console.log("wrote", file, Object.keys(out).join(", "));
}
