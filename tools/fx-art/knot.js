// Draws Knotanother's kit as VFX library effects (data/fx-knot.js), in the painterly cel-shaded style of docs/VFX_STYLE.md.
// Knot is an Earth tank brawler who fights with his fists, not magic: wrapped fists, comic POW stars, dust, rock chips kicked up
// from the ground, cracks, dizzy stars. His counter is a quick straight punch thrown back at whoever hit him.
// Run: node tools/fx-art/knot.js   (writes data/fx-knot.js; the effects stay editable in FloofStudio's VFX Studio)
const fs = require("fs"), path = require("path");
const K = require("./water-kit");
const { arc, line, ring, at, rot, toShapes, merge, rnd, r1 } = K;
const CM = require("./common");
const { styleFor, motion, particles, effect, wob, move, taper, starPts, puff } = CM;
const T = 1 / 12;
const D = (t, ...parts) => ({ t, parts: merge(...parts) });
const ms = t => r1(t * 1000) / 1000;

// ---- palettes: his tan fur, cream hand wraps, earth and rock, dust, the hot gold of a POW ----
const PALS = {
  F: { dark: "#4f331d", base: "#a67445", light: "#dcb27c", core: "#f1dcb6" },
  W: { dark: "#8b7558", base: "#e9dcc0", light: "#fbf5e6", core: "#ffffff" },
  E: { dark: "#45301a", base: "#94673a", light: "#dbbf8c", core: "#f1e4c6" },
  S: { dark: "#6b5a45", base: "#a8916f", light: "#d9c7a4", core: "#efe3cc" },
  Y: { dark: "#8a4a14", base: "#e39a2e", light: "#f7d77a", core: "#fdf3dc" },
  K: { dark: "#1c1412", base: "#2e2220", light: "#5a4640", core: "#a89890" },
};
const mstyle = k => styleFor(PALS[k[0]] || PALS.E)(k);
const layer = (id, name, start, dur, anchor, drawings, brush = {}, extra = {}) => Object.assign({
  id, name, type: "shape", start, dur, anchor, transform: { scale: 1, alpha: 1 },
  shape: { shapes: toShapes(drawings, mstyle), brush: Object.assign({ style: "gouache", size: 2.5, edge: 0.35, streaks: 0.5, seed: 3 }, brush) } }, extra);
const FIST = { size: 2.2, edge: 0.3, bites: 0.15, streaks: 0.4 };

// ---- a wrapped fist, knuckles up (the way an ally punches), turned by deg; s scales it ----
const fist = (key, x, y, s = 1, deg = 0, o = {}) => {
  const sq = o.sq ?? 1;   // squash on impact
  const P = {
    [`F${key}.dark`]: [[-14, -9], [-12, -16], [0, -18.5], [12, -16], [14.5, -9], [14.5, 8], [10, 14], [-10, 14], [-14.5, 8]].map(p => [p[0] + 1.2, p[1] + 1.8, 1]),
    [`F${key}.base`]: wob([[-13.5, -9, 1], [-11.5, -15.5, 1], [0, -17.5, 1], [11.5, -15.5, 1], [13.5, -9, 1], [13.5, 7, 1], [9.5, 12.5, 1], [-9.5, 12.5, 1], [-13.5, 7, 1]], 0.3, 2),
    [`F${key}.light`]: [[-11, -13, 1], [-3, -15.5, 1], [2, -15.5, 1], [-2, -11, 0], [-10, -9, 1]],
    [`F${key}k0.light`]: at(ring(3, { sq: 0.7, n: 8 }), -8.5, -14), [`F${key}k1.light`]: at(ring(3, { sq: 0.7, n: 8 }), -2.8, -16),
    [`F${key}k2.light`]: at(ring(3, { sq: 0.7, n: 8 }), 3, -16), [`F${key}k3.light`]: at(ring(3, { sq: 0.7, n: 8 }), 8.6, -14),
    [`K${key}f.base`]: taper(line({ x0: -6, y0: -10.5, x1: -5.5, y1: -3, n: 4 }), 1, 0.5, 1), [`K${key}g.base`]: taper(line({ x0: 0.3, y0: -11, x1: 0.5, y1: -3, n: 4 }), 1, 0.5, 2),
    [`K${key}h.base`]: taper(line({ x0: 6, y0: -10.5, x1: 6, y1: -3, n: 4 }), 1, 0.5, 3),
    [`F${key}t.dark`]: [[-14, -2, 1], [3, -4, 1], [6, 0.5, 1], [-13, 3.5, 1]],
    [`W${key}.dark`]: [[-11, 12, 1], [11, 12, 1], [10.5, 27, 1], [-10.5, 27, 1]].map(p => [p[0] + 1, p[1] + 1.5, 1]),
    [`W${key}.base`]: [[-11, 11, 1], [11, 11, 1], [10.5, 26, 1], [-10.5, 26, 1]],
    [`W${key}.light`]: [[-9, 13, 1], [-3, 13, 1], [-4, 24, 1], [-8.5, 24, 1]],
    [`W${key}b.dark`]: taper(line({ x0: -10.5, y0: 17, x1: 10.5, y1: 15, n: 5 }), 1.1, 0.5, 4), [`W${key}c.dark`]: taper(line({ x0: -10.5, y0: 22.5, x1: 10.5, y1: 20.5, n: 5 }), 1.1, 0.5, 5),
  };
  return Object.fromEntries(Object.entries(P).map(([k, p]) => [k, move(p.map(q => [q[0], q[1] * sq, q[2] || 0]), x, y, s, deg)]));
};
// a forearm in his red jacket sleeve with the fist at its end (for the crossed-arms guard), pointing up, turned by deg
const forearm = (key, x, y, s, deg) => {
  const sleeve = { [`R${key}.dark`]: [[-11, 26, 1], [11, 26, 1], [13, 74, 1], [-13, 74, 1]].map(p => [p[0] + 1.5, p[1] + 1.5, 1]), [`R${key}.base`]: [[-11, 25, 1], [11, 25, 1], [13, 72, 1], [-13, 72, 1]],
    [`R${key}.light`]: [[-9, 28, 1], [-4, 28, 1], [-5, 68, 1], [-10, 68, 1]] };
  const out = Object.assign({}, Object.fromEntries(Object.entries(sleeve).map(([k, p]) => [k, move(p, x, y, s, deg)])), fist(key, x, y, s, deg));
  return out;
};
PALS.R = { dark: "#4e1a14", base: "#8e3324", light: "#c8664a", core: "#e9b49a" };   // his red jacket

// ---- impact pieces ----
const bloom = (key, x, y, n, r, k, deg, seed) => ({
  [`${key}.dark`]: move(starPts(n, r * 1.1, k * 0.95, deg + 6, seed + 1), x, y + r * 0.04),
  [`${key}.base`]: move(starPts(n, r, k, deg, seed), x, y),
  [`${key}.light`]: move(starPts(n, r * 0.66, k * 1.05, deg - 8, seed + 2), x, y),
  [`${key}.core`]: move(puff(r * 0.28, 5, seed + 3), x, y) });
const burstLines = (key, cx, cy, k, r0, r1v, w, seed) => Object.fromEntries(Array.from({ length: k }, (_, i) => {
  const a = (i / k * 360 + (rnd(seed, i, 1) - 0.5) * 20) * Math.PI / 180, j = 0.8 + rnd(seed, i, 2) * 0.4;
  return [`${key}.s${i}`, taper(line({ x0: cx + Math.cos(a) * r0 * j, y0: cy + Math.sin(a) * r0 * j * 0.85, x1: cx + Math.cos(a) * r1v * j, y1: cy + Math.sin(a) * r1v * j * 0.85, n: 6 }), w * (0.7 + rnd(seed, i, 3) * 0.6), 0.35, seed + i)];
}));
// a rock chunk: an irregular five- or six-sided stone, three tones
const rock = (key, x, y, r, deg, seed) => {
  const n = 5 + (seed % 2), pts = Array.from({ length: n }, (_, i) => { const a = (i / n * 360 + rnd(seed, i, 1) * 30) * Math.PI / 180, rr = r * (0.75 + rnd(seed, i, 2) * 0.4); return [r1(Math.cos(a) * rr), r1(Math.sin(a) * rr), 1]; });
  return { [`${key}.dark`]: move(pts, x + r * 0.15, y + r * 0.25, 1.05, deg), [`${key}.base`]: move(pts, x, y, 1, deg),
    [`${key}.light`]: move([pts[n - 1], pts[0], pts[1], [0, -r * 0.1, 0]].map(p => [p[0] * 0.8, p[1] * 0.8, 1]), x - r * 0.1, y - r * 0.12, 1, deg) };
};
// rocks flung out from (cx, cy) at frame a (each on its own arc), shrinking, then gone
const rockSpray = (key, cx, cy, a, n, spd, seed, size = 6) => {
  const out = {};
  for (let i = 0; i < n; i++) { const ang = (-90 + (rnd(seed, i, 1) - 0.5) * 150) * Math.PI / 180, v = spd * (0.6 + rnd(seed, i, 2) * 0.6), t = a * T;
    const x = cx + Math.cos(ang) * v * t, y = cy + Math.sin(ang) * v * t + 0.5 * 1700 * t * t, r = size * (0.7 + rnd(seed, i, 3) * 0.6) * (a > 5 ? 0.6 : 1);
    if (a <= 7) Object.assign(out, rock(`E${key}${i}`, x, y, r, a * 40 * (i % 2 ? 1 : -1), seed + i)); }
  return out;
};
// dust puffs (three tones) billowing from the ground line at y
const dust = (key, y, a, xs, seed, k = 1) => {
  const out = {};
  xs.forEach((x0, i) => { if (a > 6) return; const r = [8, 14, 17, 16, 13, 9, 5][a] * k * (0.8 + rnd(seed, i, 1) * 0.4), x = x0 * (1 + a * 0.12);
    Object.assign(out, CM.puff3(`S${key}${i}`, x, y - a * 4 - r * 0.4, r, 5, seed + i * 7 + a)); });
  return out;
};
// ground cracks: jagged lines from (cx, cy) out to radius r (grow over the first frames)
const cracks = (key, cx, cy, n, r, seed) => Object.fromEntries(Array.from({ length: n }, (_, i) => {
  const a0 = (i / n * 360 + rnd(seed, i, 1) * 30) * Math.PI / 180, pts = [];
  for (let j = 0; j <= 4; j++) { const u = j / 4, a = a0 + (rnd(seed, i, j + 2) - 0.5) * 0.6; pts.push([r1(cx + Math.cos(a) * r * u), r1(cy + Math.sin(a) * r * u * 0.45)]); }
  return [`K${key}${i}.base`, taper(pts, 2.4, 0.3, seed + i)];
}));
// a little cartoon star (for the dizzy circle)
const star5 = (key, x, y, r, deg, seed) => ({ [`${key}.dark`]: move(starPts(5, r * 1.1, 0.45, deg, seed), x + 0.6, y + 1), [`${key}.base`]: move(starPts(5, r, 0.45, deg, seed), x, y), [`${key}.light`]: move(starPts(5, r * 0.45, 0.5, deg, seed + 1), x - 0.5, y - 0.7) });
// speed lines rushing up into the impact point (the punch coming in)
const rushLines = (key, cx, cy, f, seed) => Object.fromEntries([-22, -8, 8, 22].map((dx, i) => { const y0 = cy + 90 - f * 26, len = [30, 46, 36][f] || 20;
  return [`W${key}${i}.s${i}`, taper(line({ x0: cx + dx, y0: y0 + len, x1: cx + dx * 0.7, y1: y0, n: 5 }), 2.2, 0.7, seed + i)]; }));

// ================= Headbutt (basic): he charges in, BONK, the enemy sees stars =================
const headbutt = (() => {
  const IMP = 0.3;
  const hit = [
    D(0, bloom("Yb", 0, -6, 9, 40, 0.42, -90, 3), burstLines("Ye", 0, -6, 12, 46, 70, 3, 4)),
    D(T, bloom("Yb", 0, -8, 11, 52, 0.36, -80, 5), burstLines("Ye", 0, -6, 12, 62, 88, 2.4, 6)),
    D(2 * T, bloom("Yb", 0, -8, 7, 26, 0.45, -70, 7)),
    D(3 * T, {}),
  ];
  // dizzy stars circling over the enemy's head
  const dizzy = Array.from({ length: 11 }, (_, f) => { const parts = {};
    if (f < 10) [0, 1, 2].forEach(i => { const a = (f * 40 + i * 120) * Math.PI / 180, s = [0.5, 0.9, 1, 1, 1, 1, 1, 0.9, 0.7, 0.4][f];
      Object.assign(parts, star5(`Yd${i}`, Math.cos(a) * 26, -66 + Math.sin(a) * 8, 7 * s, -90 + f * 25, i + f)); });
    return D(f * T, parts); });
  return effect("Knot: Headbutt (bonk, dizzy stars)", ["knot", "earth", "headbutt", "basic", "painted"], 1.3, [
    motion("lunge", "Knot charges in", 0, 0.3, { kind: "lunge", who: "caster", amp: 18 }),
    layer("rush", "Speed lines", 0.06, 3 * T, { at: "target" }, [0, 1, 2].map(f => D(f * T, rushLines("r", 0, 0, f, 3))), { style: "dry", size: 2 }),
    layer("bonk", "BONK", IMP, 4 * T, { at: "target" }, hit, { size: 3, seed: 5 }),
    layer("dizzy", "Dizzy stars", IMP + 2 * T, 11 * T, { at: "target" }, dizzy, FIST),
    particles("chips", "Dust chips", IMP, 0.5, { at: "target", oy: -6 }, { count: 10, seed: 4, shape: "shard", colors: [PALS.S.light, PALS.S.base, PALS.E.base], dir: -90, spread: 260, speed: [140, 340], gravity: 700, drag: 1.2, life: [0.3, 0.55], size: [2.5, 5], spin: [-600, 600], highlight: 0 }),
    motion("recoil", "Target recoil", IMP, 0.26, { kind: "recoil", who: "targets", amp: 10 }),
    motion("shake", "Camera shake", IMP, 0.14, { kind: "shake", who: "camera", amp: 3, freq: 26, seed: 2 }),
  ], [{ t: 0.01, type: "sound", name: "knotHeadbuttSwing" }, { t: IMP, type: "impact" }, { t: IMP, type: "sound", name: "knotHeadbuttHit" }, { t: IMP, type: "hitstop", ms: 50 }, { t: ms(IMP + 0.02), type: "number" }]);
})();

// ================= Brawl & Brace: jab, jab, UPPERCUT; rocks fly, the ground cracks =================
const brawl = (() => {
  const H = [0.16, 0.34, 0.6];   // the three hits
  // a punch: the fist rushes up from below on twos, squashes on the hit, pulls back
  const punch = (key, x, y, s, deg) => [
    D(0, fist(key, x, y + 70, s * 0.85, deg), rushLines(`${key}r`, x, y, 0, 2)),
    D(T, fist(key, x, y + 26, s, deg), rushLines(`${key}r`, x, y, 1, 3)),
    D(2 * T, fist(key, x, y, s * 1.08, deg, { sq: 0.86 })),
    D(3 * T, fist(key, x, y + 6, s, deg)),
    D(4 * T, fist(key, x, y + 34, s * 0.9, deg)),
    D(5 * T, {}),
  ];
  const at0 = t => ms(t - 2 * T);
  const pow = (key, x, y, r, seed) => [D(0, bloom(`Y${key}`, x, y, 8, r, 0.42, -90, seed)), D(T, bloom(`Y${key}`, x, y - 2, 10, r * 1.25, 0.36, -80, seed + 1)), D(2 * T, {})];
  const big = [
    D(0, bloom("Yb", 0, -16, 11, 52, 0.4, -90, 9), burstLines("Ee", 0, -16, 16, 62, 96, 3.2, 3)),
    D(T, bloom("Yb", 0, -20, 12, 68, 0.34, -80, 10), burstLines("Ee", 0, -16, 16, 84, 122, 2.4, 4)),
    D(2 * T, bloom("Yb", 0, -20, 8, 30, 0.45, -70, 11)),
    D(3 * T, {}),
  ];
  const rocks = Array.from({ length: 9 }, (_, a) => D(a * T, rockSpray("r", 0, 40, a, 7, 420, 5, 7)));
  const ground = Array.from({ length: 8 }, (_, a) => D(a * T, a < 6 ? cracks("c", 0, 62, 6, [30, 60, 70, 70, 66, 50][a], 7) : {}, dust("d", 66, a, [-40, -14, 14, 40], 3)));
  return effect("Knot: Brawl & Brace (jab, jab, uppercut)", ["knot", "earth", "fists", "skill", "painted"], 1.5, [
    motion("lunge", "Knot steps in", 0, 0.5, { kind: "lunge", who: "caster", amp: 14 }),
    layer("jab1", "Left jab", at0(H[0]), 6 * T, { at: "target" }, punch("a", -22, 4, 1.25, -12), FIST),
    layer("jab2", "Right jab", at0(H[1]), 6 * T, { at: "target" }, punch("b", 22, -2, 1.25, 12), FIST),
    layer("upper", "Uppercut", at0(H[2]), 6 * T, { at: "target" }, punch("c", 0, -8, 1.7, 0), FIST),
    layer("pow1", "Jab hit", H[0], 3 * T, { at: "target" }, pow("p", -22, -16, 24, 2), { size: 2.5, seed: 4 }),
    layer("pow2", "Jab hit", H[1], 3 * T, { at: "target" }, pow("q", 22, -22, 24, 5), { size: 2.5, seed: 4 }),
    layer("pow3", "UPPERCUT", H[2], 4 * T, { at: "target" }, big, { size: 3.5, seed: 6 }),
    layer("rocks", "Rocks kicked up", H[2], 9 * T, { at: "target" }, rocks, { size: 2.2, edge: 0.3, seed: 8 }),
    layer("ground", "Cracks and dust", H[2], 8 * T, { at: "target", depth: "behind" }, ground, { size: 3, edge: 0.4, seed: 9 }),
    motion("j1", "Jab", H[0], 0.12, { kind: "recoil", who: "targets", amp: 4 }),
    motion("j2", "Jab", H[1], 0.12, { kind: "recoil", who: "targets", amp: 4 }),
    motion("recoil", "Uppercut lifts them", H[2], 0.34, { kind: "hop", who: "targets", amp: 16 }),
    motion("shake", "Camera shake", H[2], 0.22, { kind: "shake", who: "camera", amp: 6, freq: 24, seed: 3 }),
  ], [{ t: 0.01, type: "sound", name: "knotBrawlSwing" }, { t: H[0], type: "sound", name: "knotJab" }, { t: H[1], type: "sound", name: "knotJab2" },
    { t: H[2], type: "impact" }, { t: H[2], type: "sound", name: "knotUppercut" }, { t: H[2], type: "hitstop", ms: 75 }, { t: ms(H[2] + 0.02), type: "number" }]);
})();

// ================= Counter (passive): "!" over Knot, a straight punch thrown back across the field, POW =================
const counter = (() => {
  const FLY = 0.18, ST = 3 * T, IMP = ms(ST + FLY);
  const bang = [0, 1, 2, 3].map(f => D(f * T, f < 3 ? Object.assign(
    { "Yx.dark": move([[-4, -18, 1], [5, -18, 1], [2.5, 4, 1], [-2, 4, 1]], 1, 1.5, [0.7, 1.25, 1][f]), "Yx.base": move([[-4.5, -19, 1], [4.5, -19, 1], [2, 3, 1], [-2, 3, 1]], 0, 0, [0.7, 1.25, 1][f]),
      "Yy.base": move(ring(3.4, { n: 8 }), 0, 9 * [0.7, 1.25, 1][f]), "Yx.light": move([[-3, -17, 1], [-1, -17, 1], [-1, -4, 1], [-2.2, -4, 1]], 0, 0, [0.7, 1.25, 1][f]) },
    burstLines("Ee", 0, -4, 8, 22 * [0.7, 1.2, 1.3][f], 34 * [0.7, 1.2, 1.4][f], [1.6, 2.4, 1.4][f], f)) : {})).map(d => ({ t: d.t, parts: Object.fromEntries(Object.entries(d.parts).map(([k, p]) => [k, at(p, 30, -66, 1.7)])) }));
  const n = Math.round(FLY / T);
  const flight = Array.from({ length: n + 1 }, (_, f) => D(f * T, f < n ? Object.assign(fist("f", 0, 0, 1.6), rushLines("r", 0, -30, 1, f)) : {}));
  const hit = [
    D(0, bloom("Yb", 0, 0, 9, 40, 0.42, -90, 3), fist("f", 0, 14, 1.6, 0, { sq: 0.85 }), burstLines("Ee", 0, -2, 12, 48, 74, 2.8, 4)),
    D(T, bloom("Yb", 0, -2, 11, 52, 0.36, -80, 5), fist("f", 0, 22, 1.55), burstLines("Ee", 0, -2, 12, 64, 92, 2, 6)),
    D(2 * T, bloom("Yb", 0, -2, 7, 22, 0.45, -70, 7), fist("f", 0, 46, 1.4)),
    D(3 * T, {}),
  ];
  return effect("Knot: Counter (a punch thrown back)", ["knot", "earth", "fists", "counter", "painted"], 1.0, [
    layer("bang", "! over Knot", 0, 4 * T, { at: "caster" }, bang, { size: 2.2, seed: 3 }),
    motion("lunge", "Knot swings back", ST, 0.24, { kind: "lunge", who: "caster", amp: 12 }),
    layer("punch", "The punch (flies over)", ST, FLY + T, { at: "target", from: "caster", aim: true }, flight, FIST, { keys: { travel: [[0, 0], [FLY, 1]] } }),
    layer("pow", "POW", IMP, 4 * T, { at: "target" }, hit, FIST),
    particles("chips", "Dust chips", IMP, 0.45, { at: "target" }, { count: 8, seed: 5, shape: "shard", colors: [PALS.S.light, PALS.S.base, PALS.E.base], dir: -90, spread: 260, speed: [140, 320], gravity: 700, drag: 1.2, life: [0.25, 0.45], size: [2.5, 4.5], spin: [-600, 600], highlight: 0 }),
    motion("recoil", "Target recoil", IMP, 0.24, { kind: "recoil", who: "targets", amp: 9 }),
  ], [{ t: 0.01, type: "sound", name: "knotCounterCall" }, { t: IMP, type: "impact" }, { t: IMP, type: "sound", name: "knotCounterHit" }, { t: IMP, type: "hitstop", ms: 50 }, { t: ms(IMP + 0.02), type: "number" }]);
})();

// ================= Cover: Knot bounds over to the ally, lands with a stomp and throws up a crossed-arms guard =================
const cover = (() => {
  const FLY = 0.36, IMP = ms(T + FLY);
  const n = Math.round(FLY / T);
  // Knot's dash: a tumbling dust ball with his fists poking out the front
  const flight = Array.from({ length: n + 1 }, (_, f) => D(f * T, f < n ? Object.assign(CM.puff3("Sb", 0, 6, 28, 5, f * 3), CM.puff3("Sc", -20, 20, 16, 4, f * 3 + 1), fist("f", 10, -16, 1.2, 20 + (f % 2) * 10)) : {}));
  const takeoff = Array.from({ length: 6 }, (_, a) => D(a * T, dust("t", 62, a, [-24, 0, 24], 2, 0.8)));
  const land = Array.from({ length: 8 }, (_, a) => D(a * T, a < 6 ? cracks("c", 0, 62, 5, [26, 52, 60, 60, 56, 40][a], 3) : {}, dust("d", 66, a, [-46, -18, 18, 46], 5)));
  // the guard: two forearms slam into an X in front of the card, hold, then break away
  const guard = [
    D(0, forearm("a", 44, 28, 0.95, 42), forearm("b", -44, 28, 0.95, -42)),
    D(T, forearm("a", 20, 8, 1.05, 34), forearm("b", -20, 8, 1.05, -34), bloom("Yb", 0, -6, 9, 34, 0.42, -90, 4)),
    D(2 * T, forearm("a", 16, 4, 1.08, 32), forearm("b", -16, 4, 1.08, -32), burstLines("Ee", 0, -6, 12, 50, 74, 2.6, 3)),
    D(3 * T, forearm("a", 16, 5, 1.06, 32), forearm("b", -16, 5, 1.06, -32)),
    D(5 * T, forearm("a", 17, 4, 1.06, 33), forearm("b", -17, 4, 1.06, -33)),
    D(7 * T, forearm("a", 30, 22, 0.98, 40), forearm("b", -30, 22, 0.98, -40)),
    D(8 * T, {}),
  ];
  return effect("Knot: Cover (bound over, guard)", ["knot", "earth", "guard", "skill", "allies", "painted"], 1.5, [
    motion("hop", "Knot takes off", 0, 0.2, { kind: "hop", who: "caster", amp: 9 }),
    layer("takeoff", "Takeoff dust", 0, 6 * T, { at: "caster", depth: "behind" }, takeoff, { size: 3, seed: 4 }),
    layer("dash", "Knot bounds over", T, FLY + T, { at: "target", from: "caster", lob: 60 }, flight, { size: 3, edge: 0.4, seed: 6 }, { keys: { travel: [[0, 0], [FLY, 1]] } }),
    layer("land", "Landing stomp", IMP, 8 * T, { at: "target", depth: "behind" }, land, { size: 3, edge: 0.4, seed: 7 }),
    layer("guard", "Crossed-arms guard", IMP, 9 * T, { at: "target" }, guard, FIST),
    particles("rocks", "Pebbles", IMP, 0.5, { at: "target", oy: 60 }, { count: 10, seed: 3, shape: "shard", colors: [PALS.E.base, PALS.E.dark, PALS.S.light], dir: -90, spread: 140, speed: [160, 340], gravity: 900, drag: 1, life: [0.3, 0.5], size: [3, 5], spin: [-500, 500], highlight: 0 }),
    motion("stomp", "The stomp", IMP, 0.2, { kind: "sink", who: "targets", amp: 5 }),
    motion("shake", "Camera shake", IMP, 0.16, { kind: "shake", who: "camera", amp: 3, freq: 22, seed: 4 }),
  ], [{ t: 0.01, type: "sound", name: "knotCoverDash" }, { t: IMP, type: "impact" }, { t: IMP, type: "sound", name: "knotCoverLand" }]);
})();

// ================= Nobody Gets Hurt! (ultimate): fists pound together twice, then he slams the ground; the whole row shakes =================
const fortress = (() => {
  const B1 = 0.1, B2 = 0.34, SLAM = 0.62;
  const bump = (y) => [
    D(0, fist("a", -40, y, 1.3, 70), fist("b", 40, y, 1.3, -70)),
    D(T, fist("a", -14, y, 1.35, 82, { sq: 0.9 }), fist("b", 14, y, 1.35, -82, { sq: 0.9 }), bloom("Yb", 0, y - 4, 8, 22, 0.42, -90, 3)),
    D(2 * T, fist("a", -16, y, 1.3, 80), fist("b", 16, y, 1.3, -80), burstLines("Ee", 0, y - 4, 10, 30, 48, 2.2, 4)),
    D(3 * T, {}),
  ];
  // the slam: both fists come down from above onto the ground line
  const slam = [
    D(0, fist("a", -18, -40, 1.5, 180), fist("b", 18, -40, 1.5, 180)),
    D(T, fist("a", -16, 10, 1.55, 180), fist("b", 16, 10, 1.55, 180), rushLines("r", 0, -80, 0, 2)),
    D(2 * T, fist("a", -16, 46, 1.6, 180, { sq: 0.85 }), fist("b", 16, 46, 1.6, 180, { sq: 0.85 })),
    D(4 * T, fist("a", -16, 42, 1.55, 180), fist("b", 16, 42, 1.55, 180)),
    D(5 * T, {}),
  ];
  const T2 = ms(SLAM + 2 * T);   // the fists hit the ground
  const blast = [
    D(0, bloom("Yb", 0, 50, 12, 76, 0.38, -90, 9), burstLines("Ee", 0, 40, 18, 86, 130, 4, 5)),
    D(T, bloom("Yb", 0, 46, 13, 96, 0.32, -80, 10), burstLines("Ee", 0, 40, 18, 116, 170, 3, 6)),
    D(2 * T, bloom("Yb", 0, 48, 9, 46, 0.45, -70, 11)),
    D(3 * T, {}),
  ];
  // a shockwave rolling along the whole row (wide flat rings) with dust and rocks thrown up all along it
  const wave = [[70, 12], [160, 14], [250, 12], [320, 8], [360, 4]].map(([rx, w], i) => D(i * T, CM.groundRing("Sw", 62, rx, w, 20 + i, i === 4 ? 18 : 0)));
  const rowDust = Array.from({ length: 8 }, (_, a) => D(a * T, dust("d", 70, a, [-280, -190, -110, -40, 40, 110, 190, 280].map(x => x * Math.min(1, (a + 1) / 3)), 6, 1.9), a < 6 ? cracks("c", 0, 64, 8, [50, 110, 160, 180, 180, 150][a], 9) : {}));
  const rocks = Array.from({ length: 9 }, (_, a) => D(a * T, rockSpray("r", -90, 50, a, 6, 520, 3, 10), rockSpray("q", 90, 50, a, 6, 520, 9, 10), rockSpray("p", 0, 50, a, 5, 600, 14, 13), rockSpray("o", -200, 56, a, 4, 420, 21, 8), rockSpray("n", 200, 56, a, 4, 420, 27, 8)));
  return effect("Knot: Nobody Gets Hurt! (fists, ground slam)", ["knot", "earth", "fists", "ultimate", "allies", "painted"], 2.0, [
    layer("bump1", "Fists pound together", B1, 4 * T, { at: "caster" }, bump(-70), FIST),
    layer("bump2", "... twice", B2, 4 * T, { at: "caster" }, bump(-74), FIST),
    motion("pump", "Knot pumps up", B2, 0.3, { kind: "hop", who: "caster", amp: 8 }),
    layer("slam", "Ground slam", SLAM, 6 * T, { at: "caster" }, slam, FIST),
    layer("blast", "SLAM", T2, 4 * T, { at: "caster" }, blast, { size: 3.5, seed: 6 }),
    layer("wave", "Shockwave along the row", T2, 6 * T, { at: "caster", depth: "behind" }, wave, { style: "wash", size: 3.5, seed: 4 }),
    layer("dust", "Dust and cracks along the row", T2, 8 * T, { at: "caster", depth: "behind" }, rowDust, { size: 3, edge: 0.4, seed: 8 }),
    layer("rocks", "Rocks thrown up", T2, 9 * T, { at: "caster" }, rocks, { size: 2.4, edge: 0.3, seed: 9 }),
    motion("sink", "The slam", T2, 0.24, { kind: "sink", who: "caster", amp: 8 }),
    motion("shake", "The ground shakes", T2, 0.5, { kind: "shake", who: "camera", amp: 10, freq: 20, seed: 5 }),
  ], [{ t: 0.01, type: "sound", name: "knotFortressCall" }, { t: B1 + T, type: "sound", name: "knotFistBump" }, { t: ms(B2 + T), type: "sound", name: "knotFistBump" },
    { t: T2, type: "impact" }, { t: T2, type: "sound", name: "knotFortressSlam" }, { t: T2, type: "hitstop", ms: 90 }]);
})();

const out = { knotHeadbutt: headbutt, knotBrawl: brawl, knotCounter: counter, knotCover: cover, knotFortress: fortress };
module.exports = { out };
if (require.main === module) {
  const body = Object.entries(out).map(([id, def]) => `  ${id}: ${JSON.stringify(def)},`).join("\n");
  const file = path.join(__dirname, "../../data/fx-knot.js");
  fs.writeFileSync(file, `// Knotanother's kit, drawn by tools/fx-art/knot.js (run it again after changing the drawings). Format: js/fx-core.js.
// Edits made in FloofStudio's VFX Studio are saved to data/dev-overrides.js and win over this file.
// knotCounter is his passive's punch (the counter's act and hit); effects tagged "allies" are cast on his own side.
Object.assign(FG.VFX.fx, {\n${body}\n});
`);
  console.log("wrote", file, Object.keys(out).join(", "), (fs.statSync(file).size / 1024).toFixed(0) + " KB");
}
