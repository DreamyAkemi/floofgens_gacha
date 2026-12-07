// Draws Erlyn's kit as VFX library effects (data/fx-erlyn.js), in the painterly cel-shaded style of docs/VFX_STYLE.md.
// Erlyn is a gentle Wind healer: soft green wind, drifting leaves, orange wildflowers and blue butterflies. Serene, never loud:
// slow curls instead of slashes, blooms instead of bursts, no camera shake.
// Run: node tools/fx-art/erlyn.js   (writes data/fx-erlyn.js; the effects stay editable in FloofStudio's VFX Studio)
const fs = require("fs"), path = require("path");
const K = require("./water-kit");
const { line, ring, rot, toShapes, merge, rnd, r1 } = K;
const CM = require("./common");
const { styleFor, motion, particles, effect, move, taper, starPts, puff } = CM;
const T = 1 / 12;
const D = (t, ...parts) => ({ t, parts: merge(...parts) });
const ms = t => r1(t * 1000) / 1000;

// ---- palettes: mint wind, leaf green, wildflower orange, a golden flower heart, butterfly blue and light blue, a dark body ----
const PALS = {
  M: { dark: "#3f8f6a", base: "#a6e4bf", light: "#e4fbea", core: "#ffffff" },
  W: { dark: "#2c6630", base: "#5fae4e", light: "#a9db7c", core: "#e8f8d0" },
  O: { dark: "#a2440f", base: "#f08a2c", light: "#ffc47c", core: "#fff0d8" },
  Y: { dark: "#8a5a10", base: "#f2c040", light: "#fff0a0", core: "#fffbe6" },
  B: { dark: "#1d4a86", base: "#3f8fdc", light: "#9fd2f6", core: "#e8f6ff" },
  A: { dark: "#2f6f9a", base: "#8cd0f2", light: "#d8f2ff", core: "#ffffff" },
  K: { dark: "#16202a", base: "#2a3440", light: "#5a6878", core: "#a8b4c0" },
};
const mstyle = k => styleFor(PALS[k[0]] || PALS.M)(k);
const layer = (id, name, start, dur, anchor, drawings, brush = {}, extra = {}) => Object.assign({
  id, name, type: "shape", start, dur, anchor, transform: { scale: 1, alpha: 1 },
  shape: { shapes: toShapes(drawings, mstyle), brush: Object.assign({ style: "gouache", size: 2.2, edge: 0.3, streaks: 0.4, seed: 3 }, brush) } }, extra);
const SOFT = { style: "wash", size: 2.4, edge: 0.25, streaks: 0.3 };
const tf = (o, f) => Object.fromEntries(Object.entries(o).map(([k, p]) => [k, f(p)]));   // apply one move to every part

// ---- drawing helpers ----
// a leaf: an almond with a dark underside, a light half and a vein; s = size, deg = which way it points
const leaf = (key, x, y, s, deg, c = "W") => tf({
  [`${c}${key}.dark`]: [[0, -11, 1], [5.5, -4], [5.5, 3], [1.5, 10, 1], [-4, 4], [-5, -4]].map(p => [p[0] + 1, p[1] + 1.2, p[2] || 0]),
  [`${c}${key}.base`]: [[0, -11, 1], [5, -4], [5, 3], [0, 10, 1], [-5, 3], [-5, -4]],
  [`${c}${key}.light`]: [[0, -9, 1], [-4, -3], [-4, 3], [0, 8, 1]],
  [`${c}${key}v.dark`]: taper(line({ x0: 0, y0: -8, x1: 0, y1: 9, n: 5 }), 1, 0.5, 3) }, p => move(p, x, y, s / 10, deg));
// a wildflower: rounded petals round a golden heart. open 0..1 (a closed bud to fully open), droop tips the head (wilting)
const flowerPts = (n, r, k, deg, seed) => {
  const out = [], step = 360 / n;
  for (let i = 0; i < n; i++) { const c = deg + i * step, j = 1 + (rnd(seed, i, 1) - 0.5) * 0.12;
    [[-step / 2, k, 1], [-step * 0.3, 0.86, 0], [-step * 0.12, 1, 0], [step * 0.12, 1, 0], [step * 0.3, 0.86, 0]].forEach(([da, rr, corner]) => {
      const a = (c + da) * Math.PI / 180, R = r * (corner ? rr : rr * j); out.push([r1(Math.cos(a) * R), r1(Math.sin(a) * R), corner]); }); }
  return out;
};
// a thin circle outline (a flash ring), drawn as a tapered stroke
const hoop = (key, x, y, r, w, seed) => ({ [key]: move(taper(K.arc({ r, a0: -80, a1: 250, n: 24 }), w, 0.5, seed), x, y) });
const flower = (key, x, y, r, open, deg, seed, c = "O") => {
  if (open <= 0) return {};
  if (open < 0.35) return {   // a bud
    [`W${key}b.base`]: move(ring(r * 0.32, { sq: 1.4, n: 10 }), x, y + r * 0.1),
    [`${c}${key}.base`]: move(ring(r * 0.24, { sq: 1.5, n: 10 }), x, y - r * 0.12) };
  const R = r * open, sq = 0.82;
  const sqz = p => p.map(q => [q[0], r1(q[1] * sq), q[2] || 0]);
  return {
    [`${c}${key}.dark`]: move(sqz(flowerPts(5, R * 1.04, 0.32, deg + 8, seed)), x + 1, y + 1.5),
    [`${c}${key}.base`]: move(sqz(flowerPts(5, R, 0.32, deg, seed)), x, y),
    [`${c}${key}.light`]: move(sqz(flowerPts(5, R * 0.6, 0.4, deg - 4, seed + 1)), x - R * 0.08, y - R * 0.1),
    [`Y${key}.base`]: move(puff(R * 0.24, 5, seed + 2), x, y),
    [`Y${key}.light`]: move(ring(R * 0.1, { n: 6 }), x - R * 0.06, y - R * 0.07) };
};
// a stem from the ground (x, y0) up to the flower head (x + lean, y1), curving
const stem = (key, x, y0, y1, lean, w = 2.2) => ({ [`W${key}st.base`]: taper(line({ x0: x, y0, x1: x + lean, y1, bend: lean * 0.5, n: 8 }), w, 0.3, 7) });
// a grass tuft: a few blades fanning up from (x, y), h tall; sway leans the tips
const tuft = (key, x, y, h, sway, seed) => Object.fromEntries([-1, 0, 1, 0.5].map((d, i) => {
  const hh = h * (0.7 + rnd(seed, i, 1) * 0.5), tx = x + d * h * 0.35 + sway * (0.6 + i * 0.2);
  return [`W${key}${i}.${i === 1 ? "light" : i === 3 ? "dark" : "base"}`, taper(line({ x0: x + d * 3, y0: y, x1: tx, y1: y - hh, bend: d * 3 + sway * 0.4, n: 6 }), 3.2 - i * 0.4, 0.2, seed + i)];
}));
// a butterfly seen from above, flap 0..1 (wings shut to wide open), deg = heading; c = B (blue) or A (light blue)
const WING = [[0, -1, 1], [5, -11], [13, -15], [17, -10], [13, -3], [8, -1, 1], [12, 4], [10, 10], [4, 10], [0, 3, 1]];
const SPOT = [[3, -5], [9, -10], [13, -9], [10, -4]];
const butterfly = (key, x, y, s, flap, deg, c = "B") => {
  const fx = 0.22 + 0.78 * flap, side = sx => p => p.map(q => [r1(q[0] * sx * fx), q[1], q[2] || 0]);
  return tf({
    [`${c}${key}l.base`]: side(-1)(WING), [`${c}${key}r.base`]: side(1)(WING),
    [`${c}${key}l.light`]: side(-1)(SPOT), [`${c}${key}r.light`]: side(1)(SPOT),
    [`K${key}.base`]: ring(1.6, { sq: 5, n: 8 }) }, p => move(p, x, y, s, deg));
};
// a wind wisp: a soft line that runs along and ends in a curl. u0..u1 is the part of it drawn (it draws on, then trails off)
const wispPath = (x0, y0, L, amp, ph, cr, dir = 1, n = 26) => {
  const pts = [], m = Math.round(n * 0.62);
  for (let i = 0; i <= m; i++) { const u = i / m; pts.push([x0 + dir * u * L, y0 + Math.sin(u * Math.PI * 1.4 + ph) * amp]); }
  const [ex, ey] = pts[pts.length - 1];
  for (let i = 1; i <= n - m; i++) { const u = i / (n - m), a = -Math.PI / 2 + u * Math.PI * 1.7, rr = cr * (1 - u * 0.6);   // the curl
    pts.push([ex + dir * Math.cos(a) * rr, ey + cr + Math.sin(a) * rr]); }
  return pts.map(p => [r1(p[0]), r1(p[1])]);
};
const wisp = (key, pts, u0, u1, w, seed) => {
  const a = Math.max(0, Math.floor(u0 * (pts.length - 1))), b = Math.min(pts.length, Math.ceil(u1 * (pts.length - 1)) + 1);
  return b - a < 3 ? {} : { [key]: taper(pts.slice(a, b), w, 0.45, seed) };
};
// a wisp that wraps round a card: an ellipse arc that climbs as it turns
const wrapPath = (rx, ry, y0, climb, a0, turns, n = 28) => Array.from({ length: n + 1 }, (_, i) => {
  const u = i / n, a = (a0 + u * 360 * turns) * Math.PI / 180; return [r1(Math.cos(a) * rx), r1(y0 + Math.sin(a) * ry - u * climb)];
});
// a little twinkle (for the energy Healing Wind gives)
const glint = (key, x, y, r, deg = -90) => ({ [`${key}.base`]: move(starPts(4, r, 0.28, deg, 2), x, y), [`${key}.core`]: move(ring(Math.max(1, r * 0.2), { n: 6 }), x, y) });

// ================= Leaf Gust (basic): a curl of wind lifts three leaves, they gust over and whirl round the foe =================
const leafGust = (() => {
  const UP = 4 * T, FLY = 0.34, IMP = ms(UP + FLY);
  const lift = Array.from({ length: 5 }, (_, f) => D(f * T, f < 4 ? Object.assign(
    wisp("Mw.s0", wispPath(-30, 40, 40, 6, 0, 12), 0, [0.35, 0.7, 1, 1][f], 3, 1),
    f >= 2 ? wisp("Mw.s1", wispPath(-30, 40, 40, 6, 0, 12), [0, 0, 0.3, 0.7][f], 1, 2.6, 2) : {},
    leaf("a", 18 + f * 4, 20 - f * 12, 9, f * 40), leaf("b", 30 + f * 2, 34 - f * 10, 7.5, 90 + f * 35), leaf("c", 6 + f * 3, 30 - f * 9, 8, -60 + f * 45)) : {}));
  const n = Math.round(FLY / T);
  const flight = Array.from({ length: n + 1 }, (_, f) => D(f * T, f < n ? Object.assign(
    ...[0, 1, 2].map(i => { const a = (f * 70 + i * 120) * Math.PI / 180; return leaf(`l${i}`, Math.cos(a) * 14, Math.sin(a) * 9, 9, f * 60 + i * 100); }),
    wisp("Mt.s0", wispPath(-34, -6, 34, 4, f, 9), 0.1, 0.95, 2.6, f), wisp("Mt.s1", wispPath(-30, 10, 30, 3, f + 2, 7), 0.2, 0.9, 2, f + 3)) : {}));
  // the whirl: two wind bands wrap the card, the leaves race round it and then scatter outward
  const w1 = wrapPath(62, 20, 30, 70, 160, 1.1), w2 = wrapPath(56, 16, 50, 60, -20, 1);
  const whirl = Array.from({ length: 10 }, (_, f) => { const parts = {};
    if (f <= 6) { Object.assign(parts, wisp("Mr.s0", w1, Math.max(0, f / 6 - 0.45), Math.min(1, f / 4), [3.4, 4, 3.8, 3.4, 2.8, 2.2, 1.4][f], f), wisp("Mr.s1", w2, Math.max(0, (f - 1) / 6 - 0.4), Math.min(1, (f - 1) / 4), [0, 3, 3.2, 3, 2.6, 2, 1.4][f], f + 5)); }
    if (f === 0) Object.assign(parts, { "Ab.base": move(flowerPts(6, 26, 0.45, -90, 4), 0, 0), "Ab.light": move(flowerPts(6, 15, 0.5, -60, 5), 0, 0), "Ab.core": move(puff(6, 4, 6), 0, 0) });
    if (f === 1) Object.assign(parts, hoop("Ab.light", 0, 0, 36, 4, 7));
    if (f === 2) Object.assign(parts, hoop("Ab.light", 0, 0, 48, 2, 8));
    [0, 1, 2].forEach(i => { const a0 = i * 120 + f * 52, rr = f < 6 ? 52 : 52 + (f - 5) * 22, a = a0 * Math.PI / 180;
      if (f < 9) Object.assign(parts, leaf(`l${i}`, Math.cos(a) * rr, 10 + Math.sin(a) * rr * 0.4 - f * 6, f < 7 ? 9 : 7, a0 + 90)); });
    return D(f * T, parts); });
  return effect("Erlyn: Leaf Gust (wind and leaves)", ["erlyn", "wind", "leaf", "basic", "painted"], 1.3, [
    motion("sway", "Erlyn sways", 0, 0.3, { kind: "hop", who: "caster", amp: 4 }),
    layer("lift", "A curl of wind lifts the leaves", 0, UP + T, { at: "caster" }, lift),
    layer("fly", "Leaves gust over (lobbed)", UP, FLY + T, { at: "target", from: "caster", lob: 26, oy: -10 }, flight, {}, { keys: { travel: [[0, 0], [FLY, 1]] } }),
    layer("whirl", "Leaves whirl round the foe", IMP, 10 * T, { at: "target" }, whirl),
    particles("bits", "Leaf bits", IMP, 0.8, { at: "target" }, { count: 12, seed: 3, shape: "shard", colors: [PALS.W.base, PALS.W.light, PALS.M.base, PALS.O.light], dir: -90, spread: 360, speed: [80, 240], gravity: 90, drag: 1.4, life: [0.45, 0.8], size: [3, 5], spin: [-400, 400], highlight: 0 }),
    motion("recoil", "Target recoil", IMP, 0.2, { kind: "recoil", who: "targets", amp: 5 }),
  ], [{ t: 0.01, type: "sound", name: "erlynLeafGust" }, { t: IMP, type: "impact" }, { t: IMP, type: "sound", name: "erlynLeafHit" }, { t: IMP, type: "hitstop", ms: 35 }, { t: ms(IMP + 0.02), type: "number" }]);
})();

// ================= Gentle Breeze: a butterfly carries a breeze over, it wraps the ally, a flower opens and two butterflies fly off =================
const gentleBreeze = (() => {
  const UP = 3 * T, FLY = 0.46, IMP = ms(UP + FLY);
  const takeoff = [0, 1, 2, 3].map(f => D(f * T, f < 3 ? Object.assign(butterfly("t", 24, -40 - f * 8, 1.1, [0.2, 1, 0.3][f], 10, "A"),
    wisp("Mw.s0", wispPath(-20, -10, 44, 5, 1, 10), 0, [0.4, 0.8, 1][f], 2.6, f)) : {}));
  const n = Math.round(FLY / T);
  const flight = Array.from({ length: n + 1 }, (_, f) => D(f * T, f < n ? Object.assign(butterfly("f", 0, Math.sin(f * 1.6) * 4, 1.2, f % 2 ? 0.25 : 1, Math.sin(f) * 12, "A"),
    wisp("Mt.s0", wispPath(-46, 8, 40, 4, f * 0.8, 8), 0.05, 0.95, 2.4, f), wisp("Mt.s1", wispPath(-40, -14, 30, 3, f * 0.8 + 1, 6), 0.15, 0.9, 1.8, f + 2)) : {}));
  // the breeze wraps the card twice, softly, climbing
  const w1 = wrapPath(60, 18, 56, 110, 180, 1.4);
  const wrap = Array.from({ length: 10 }, (_, f) => D(f * T, f < 9 ? Object.assign(
    wisp("Mr.s0", w1, Math.max(0, f / 8 - 0.35), Math.min(1, (f + 1) / 6), [2.6, 3.4, 3.8, 3.8, 3.4, 3, 2.4, 1.8, 1.2][f], f),
    f >= 2 ? wisp("Mr.s1", w1.map(p => [p[0] * -0.9, p[1] + 14]), Math.max(0, (f - 2) / 7 - 0.3), Math.min(1, (f - 1) / 6), 2.4, f + 4) : {}) : {}));
  // a wildflower opens on top of the card, holds, then two butterflies leave it
  const opens = [0.2, 0.5, 0.8, 1.05, 1, 1, 1, 1, 1, 0.96, 0.9, 0.7];
  const bloom = opens.map((o, f) => D(f * T, flower("f", 0, -70, 22, o, -90 + f * 3, 2), f >= 4 && f <= 6 ? glint("Yg", 18, -84, [8, 5, 3][f - 4]) : {})).concat([D(12 * T, {})]);
  const flies = Array.from({ length: 14 }, (_, f) => { if (f < 4) return D(f * T, {});
    const a = f - 4; return D(f * T, a < 9 ? Object.assign(butterfly("b1", -6 - a * 9, -76 - a * 8 - Math.sin(a) * 5, 0.95, a % 2 ? 0.3 : 1, -20, "B"),
      butterfly("b2", 8 + a * 8, -78 - a * 6 + Math.cos(a) * 4, 0.85, a % 2 ? 1 : 0.3, 20, "A")) : {}); });
  return effect("Erlyn: Gentle Breeze (a flower and butterflies)", ["erlyn", "wind", "heal", "skill", "allies", "covers-status", "painted"], 2, [
    motion("sway", "Erlyn sways", 0, 0.3, { kind: "hop", who: "caster", amp: 4 }),
    layer("takeoff", "A butterfly takes off", 0, UP + T, { at: "caster" }, takeoff),
    layer("fly", "It carries the breeze over", UP, FLY + T, { at: "target", from: "caster", lob: 40, oy: -20 }, flight, {}, { keys: { travel: [[0, 0], [FLY, 1]] } }),
    layer("wrap", "The breeze wraps the ally", IMP, 10 * T, { at: "target" }, wrap, SOFT),
    layer("bloom", "A wildflower opens", IMP, 13 * T, { at: "target" }, bloom),
    layer("flies", "Two butterflies fly off", IMP, 14 * T, { at: "target" }, flies),
    particles("motes", "Soft green motes", IMP, 1, { at: "target", oy: 40 }, { emit: "stream", rate: 18, emitFor: 0.6, seed: 5, shape: "dot", colors: [PALS.M.light, PALS.M.base, PALS.W.light], dir: -90, spread: 30, speed: [30, 80], gravity: -30, drag: 0.6, life: [0.5, 0.9], size: [2.5, 4], rx: 44, ry: 10 }),
    particles("petals", "Drifting petals", ms(IMP + 8 * T), 0.9, { at: "target", oy: -70 }, { count: 6, seed: 6, shape: "blob", colors: [PALS.O.base, PALS.O.light], dir: 90, spread: 140, speed: [20, 60], gravity: 40, drag: 1, life: [0.6, 0.9], size: [3, 4.5], highlight: 0 }),
    motion("lift", "The ally breathes easier", IMP, 0.45, { kind: "hop", who: "targets", amp: 5 }),
  ], [{ t: 0.01, type: "sound", name: "erlynBreeze" }, { t: IMP, type: "impact" }, { t: IMP, type: "sound", name: "erlynBreezeHeal" }]);
})();

// ================= Wildflower Meadow: grass and wildflowers grow up under every ally, butterflies drift, then it all sways and wilts away =================
const meadow = (() => {
  const G = 4 * T;   // the grass is up; the flowers open from here
  const FL = [[-66, 4, 16, 0, "O"], [-44, 0, 13, 1, "Y"], [46, 2, 14, 2, "O"], [68, 6, 17, 3, "O"]];   // x, delay, size, seed, colour
  const TUF = [[-60, 18, 1], [-36, 14, 2], [-12, 10, 3], [12, 10, 4], [36, 14, 5], [60, 18, 6]];
  const groundY = 82, N = 30;
  const draws = Array.from({ length: N + 1 }, (_, f) => { const parts = {}; if (f === N) return D(f * T, {});
    const grow = Math.min(1, (f + 1) / 4), wilt = f >= 22 ? (f - 21) / 8 : 0, sway = Math.sin(f * 0.55) * 4 * (1 - wilt);
    TUF.forEach(([x, h, s]) => Object.assign(parts, tuft(`g${s}`, x, groundY, h * grow * (1 - wilt * 0.7), sway + wilt * 6, s)));
    FL.forEach(([x, dl, r, s, c]) => { const a = f - 4 - dl; if (a < 0) return;
      const open = Math.min(1, 0.2 + a * 0.24) * (1 - wilt * 0.5), stemH = Math.min(1, 0.4 + a * 0.2) * (16 + r * 1.2) * (1 - wilt * 0.45), lean = sway * 1.4 + wilt * 10 * (s % 2 ? 1 : -1);
      Object.assign(parts, stem(`s${s}`, x, groundY, groundY - stemH, lean), wilt < 0.95 ? flower(`f${s}`, x + lean, groundY - stemH, r, open, -90 + sway * 3 + wilt * 40, s + 3, c) : {}); });
    return D(f * T, parts); });
  const flutter = (k, c, x0, y0, rx, ry, ph, s) => Array.from({ length: 21 }, (_, f) => { if (f === 20) return D(f * T, {});
    const a = ph + f * 0.42; return D(f * T, butterfly(k, r1(x0 + Math.cos(a) * rx), r1(y0 + Math.sin(a * 2) * ry - f * 2), s, f % 2 ? 0.3 : 1, Math.cos(a) * 30, c)); });
  // a breeze drifting across the whole field
  const breeze = Array.from({ length: 13 }, (_, f) => { const parts = {}; if (f === 12) return D(f * T, {});
    [[-320, -40, 0, 3], [-260, 60, 1, 2.6], [-380, 120, 2, 2.2]].forEach(([x, y, i, w]) => { const p = wispPath(x + f * 34, y, 180, 10, i + f * 0.3, 18);
      Object.assign(parts, wisp(`Mb${i}.s${i}`, p, Math.max(0, f / 11 - 0.4), Math.min(1, (f + 1) / 6), w, i + f)); });
    return D(f * T, parts); });
  return effect("Erlyn: Wildflower Meadow (flowers bloom under everyone)", ["erlyn", "wind", "meadow", "skill", "allies", "covers-status", "painted"], 2.7, [
    { id: "glow", name: "A soft green glow", type: "flash", start: 0.05, dur: 2.2, anchor: { at: "field" }, transform: { scale: 1, alpha: 0.12 }, flash: { shape: "tint", color: "#8fdc9a" } },
    motion("sway", "Erlyn sways", 0, 0.4, { kind: "hop", who: "caster", amp: 5 }),
    layer("breeze", "A breeze across the field", 0, 13 * T, { at: "field" }, breeze, SOFT),
    layer("meadow", "Grass and wildflowers", 0.15, N * T + T, { at: "each" }, draws),
    layer("bf1", "Blue butterfly", ms(0.15 + G + 2 * T), 21 * T, { at: "each" }, flutter("b1", "B", -24, -10, 30, 14, 0, 0.9)),
    layer("bf2", "Light blue butterfly", ms(0.15 + G + 5 * T), 21 * T, { at: "each" }, flutter("b2", "A", 26, -36, 26, 12, 2, 0.8)),
    particles("petals", "Drifting petals", ms(0.15 + G + 6 * T), 1.6, { at: "each", oy: 20 }, { emit: "stream", rate: 6, emitFor: 1.2, seed: 7, shape: "blob", colors: [PALS.O.base, PALS.O.light, PALS.Y.light], dir: -60, spread: 60, speed: [20, 50], gravity: -10, drag: 0.4, life: [0.8, 1.2], size: [2.5, 4], rx: 50, ry: 20, highlight: 0 }),
    particles("pollen", "Pollen motes", ms(0.15 + G), 1.8, { at: "each", oy: 40 }, { emit: "stream", rate: 10, emitFor: 1.4, seed: 8, shape: "dot", colors: [PALS.Y.core, PALS.M.light, PALS.W.light], dir: -90, spread: 50, speed: [15, 45], gravity: -20, drag: 0.5, life: [0.7, 1.2], size: [2, 3.5], rx: 54, ry: 14, highlight: 0 }),
    motion("lift", "Everyone settles in", ms(0.15 + G + 4 * T), 0.5, { kind: "hop", who: "targets", amp: 4 }),
  ], [{ t: 0.01, type: "sound", name: "erlynMeadow" }, { t: ms(0.15 + G + 4 * T), type: "impact" }, { t: ms(0.15 + G + 4 * T), type: "sound", name: "erlynMeadowBloom" }]);
})();

// ================= Healing Wind (ultimate): a great green wind spirals round every ally, flowers burst open, butterflies everywhere =================
const healingWind = (() => {
  const UP = 8 * T, IMP = ms(UP + 6 * T);
  // Erlyn calls the wind: a spiral rises round him with leaves
  const sp = wrapPath(52, 16, 70, 160, 90, 1.8, 34);
  const call = Array.from({ length: 11 }, (_, f) => D(f * T, f < 10 ? Object.assign(
    wisp("Mc.s0", sp, Math.max(0, f / 9 - 0.4), Math.min(1, (f + 1) / 6), [3, 4, 4.6, 5, 5, 4.6, 4, 3.2, 2.4, 1.4][f], f),
    wisp("Mc.s1", sp.map(p => [-p[0] * 0.8, p[1] + 10]), Math.max(0, (f - 1) / 9 - 0.4), Math.min(1, f / 6), 3, f + 3),
    ...[0, 1, 2, 3].map(i => { const a = (i * 90 + f * 40) * Math.PI / 180; return leaf(`l${i}`, Math.cos(a) * 46, 40 - f * 13 + Math.sin(a) * 12, 8, f * 50 + i * 90); })) : {}));
  // a great gust sweeping across the field
  const gust = Array.from({ length: 13 }, (_, f) => { const parts = {}; if (f === 12) return D(f * T, {});
    [[-420, -90, 0, 5], [-360, 0, 1, 6], [-460, 90, 2, 4.4], [-300, 160, 3, 3.4]].forEach(([x, y, i, w]) => { const p = wispPath(x + f * 60, y, 260, 16, i + f * 0.4, 26);
      Object.assign(parts, wisp(`Mg${i}.s${i}`, p, Math.max(0, f / 11 - 0.35), Math.min(1, (f + 1) / 5), w, i + f)); });
    return D(f * T, parts); });
  // round every ally: a vortex of wind and leaves, then a big wildflower bursts open over the card
  const v1 = wrapPath(64, 20, 64, 120, 200, 1.5, 30), v2 = wrapPath(58, 16, 70, 110, 20, 1.4, 30);
  const vortex = Array.from({ length: 13 }, (_, f) => D(f * T, f < 12 ? Object.assign(
    wisp("Mv.s0", v1, Math.max(0, f / 10 - 0.4), Math.min(1, (f + 1) / 6), [3, 4, 4.4, 4.6, 4.4, 4, 3.6, 3, 2.4, 1.8, 1.2, 0.8][f], f),
    wisp("Mv.s1", v2, Math.max(0, (f - 1) / 10 - 0.4), Math.min(1, f / 6), 3.4, f + 6),
    ...(f < 8 ? [0, 1, 2].map(i => { const a = (i * 120 + f * 55) * Math.PI / 180; return leaf(`l${i}`, Math.cos(a) * 54, 50 - f * 12 + Math.sin(a) * 14, 8, f * 60 + i * 120); }) : [])) : {}));
  const opens = [0.25, 0.6, 1.1, 1.25, 1.15, 1.1, 1.1, 1.1, 1.05, 1, 0.9, 0.7];
  const burst = opens.map((o, f) => D(f * T, flower("f", 0, -66, 26, o, -90 + f * 4, 5),
    f === 2 ? hoop("Yr.light", 0, -66, 40, 4.5, 3) : {}, f === 3 ? hoop("Yr.light", 0, -66, 54, 2.6, 4) : {}, f === 4 ? hoop("Yr.light", 0, -66, 62, 1.2, 5) : {})).concat([D(12 * T, {})]);
  // three butterflies burst out of the flower and drift up and away
  const bfs = Array.from({ length: 15 }, (_, f) => { if (f < 3) return D(f * T, {}); const a = f - 3; if (a >= 11) return D(f * T, {});
    return D(f * T, ...[[-1, "B", 0.95], [1, "A", 0.9], [0.2, "B", 0.75]].map(([dx, c, s], i) =>
      butterfly(`b${i}`, r1(dx * (10 + a * 9) + Math.sin(a + i) * 4), r1(-70 - a * (7 + i * 2)), s, (a + i) % 2 ? 0.3 : 1, dx * 18, c))); });
  // the +30 energy: little blue glints rising up the card
  const glints = Array.from({ length: 11 }, (_, f) => { const parts = {}; if (f === 10) return D(f * T, {});
    [[-34, 0], [30, 2], [-6, 4], [44, 5]].forEach(([x, b], i) => { const a = f - b; if (a < 0 || a > 5) return; Object.assign(parts, glint(`A${i}`, x, 50 - a * 14, [4, 9, 7, 6, 4, 2][a], -90 + a * 15)); });
    return D(f * T, parts); });
  return effect("Erlyn: Healing Wind (wind, flowers, butterflies)", ["erlyn", "wind", "heal", "ultimate", "allies", "covers-status", "painted"], 2.8, [
    { id: "glow", name: "A green-gold glow", type: "flash", start: 0.05, dur: 2.3, anchor: { at: "field" }, transform: { scale: 1, alpha: 0.16 }, flash: { shape: "tint", color: "#9fe0a0" } },
    motion("rise", "Erlyn rises with the wind", 0, 0.5, { kind: "hop", who: "caster", amp: 9 }),
    layer("call", "The wind spirals round Erlyn", 0, 11 * T, { at: "caster" }, call),
    layer("gust", "A great gust across the field", ms(4 * T), 13 * T, { at: "field" }, gust, SOFT),
    layer("vortex", "Wind wraps every ally", UP, 13 * T, { at: "each" }, vortex),
    layer("burst", "A wildflower bursts open", IMP, 13 * T, { at: "each" }, burst),
    layer("bfs", "Butterflies fly out", IMP, 15 * T, { at: "each" }, bfs),
    layer("glints", "Energy glints (+30)", ms(IMP + 3 * T), 11 * T, { at: "each" }, glints, { size: 2, edge: 0.3 }),
    particles("petals", "A storm of petals", IMP, 1.4, { at: "each", oy: -20 }, { count: 18, seed: 9, shape: "blob", colors: [PALS.O.base, PALS.O.light, PALS.Y.base, PALS.O.core], dir: -90, spread: 360, speed: [60, 200], gravity: 50, drag: 1.2, life: [0.8, 1.3], size: [3, 5], highlight: 0 }),
    particles("leaves", "Leaves", ms(UP), 1.2, { at: "each" }, { count: 10, seed: 10, shape: "shard", colors: [PALS.W.base, PALS.W.light, PALS.M.base], dir: -90, spread: 200, speed: [60, 180], gravity: 30, drag: 1, life: [0.7, 1.1], size: [3, 5], spin: [-300, 300], highlight: 0 }),
    particles("motes", "Healing motes", IMP, 1.2, { at: "each", oy: 50 }, { emit: "stream", rate: 20, emitFor: 0.8, seed: 11, shape: "dot", colors: [PALS.M.light, PALS.M.core, PALS.W.light], dir: -90, spread: 30, speed: [40, 100], gravity: -40, drag: 0.6, life: [0.5, 0.9], size: [2.5, 4.5], rx: 46, ry: 10, highlight: 0 }),
    motion("lift", "Everyone is lifted", IMP, 0.55, { kind: "hop", who: "targets", amp: 9 }),
  ], [{ t: 0.01, type: "sound", name: "erlynHealingWind" }, { t: IMP, type: "impact" }, { t: IMP, type: "sound", name: "erlynHealingBloom" }]);
})();

// ================= Tailwind (passive): a fresh wind rushes past every ally, pushing them forward =================
const tailwind = (() => {
  const rush = Array.from({ length: 10 }, (_, f) => { const parts = {}; if (f === 9) return D(f * T, {});
    [[-40, 0, 3.4], [-10, 1, 2.6], [24, 2, 3], [50, 1, 2.2], [-60, 3, 2]].forEach(([y, b, w], i) => { const a = f - b; if (a < 0 || a > 5) return;
      const x0 = -90 + a * 26, len = [30, 60, 80, 70, 50, 26][a];
      parts[`${i % 2 ? "A" : "M"}r${i}.s${i}`] = taper(line({ x0, y0: y, x1: x0 + len, y1: y - 4, bend: 3, n: 6 }), w, 0.7, f + i); });
    // green chevrons pushing forward
    [0, 1].forEach(i => { const a = f - 1 - i * 2; if (a < 0 || a > 4) return; Object.assign(parts, tf(CM.chev3(`${i ? "A" : "W"}c${i}`, 0, 0, 14, [10, 18, 16, 14, 10][a], 6, 1, a + i * 5), p => move(p, -30 + a * 22 + i * 10, 8, 1, 90))); });
    return D(f * T, parts); });
  const zip = Array.from({ length: 8 }, (_, f) => D(f * T, f < 7 ? butterfly("z", -70 + f * 24, -52 - Math.sin(f) * 8, 0.9, f % 2 ? 0.3 : 1, 70, "B") : {}));
  return effect("Erlyn: Tailwind (the whole team acts)", ["erlyn", "wind", "passive", "allies", "covers-status", "painted"], 1.3, [
    { id: "glow", name: "A fresh green glow", type: "flash", start: 0.02, dur: 0.6, anchor: { at: "field" }, transform: { scale: 1, alpha: 0.1 }, flash: { shape: "tint", color: "#a6e4bf" } },
    layer("rush", "Wind rushes past", 0.05, 10 * T, { at: "each" }, rush, SOFT),
    layer("zip", "A butterfly zips by", 0.1, 8 * T, { at: "each" }, zip),
    particles("leaves", "Leaves carried along", 0.08, 0.7, { at: "each", ox: -50 }, { count: 6, seed: 12, shape: "shard", colors: [PALS.W.base, PALS.W.light, PALS.O.light], dir: 0, spread: 30, speed: [200, 320], gravity: 0, drag: 0.8, life: [0.4, 0.6], size: [3, 4.5], spin: [-500, 500], highlight: 0 }),
    motion("lean", "Everyone leans forward", 0.1, 0.4, { kind: "hop", who: "targets", amp: 6 }),
  ], [{ t: 0.01, type: "sound", name: "erlynTailwind" }, { t: 0.2, type: "impact" }]);
})();

const out = { erlynLeafGust: leafGust, erlynGentleBreeze: gentleBreeze, erlynMeadow: meadow, erlynHealingWind: healingWind, erlynTailwind: tailwind };
module.exports = { out };
if (require.main === module) {
  const body = Object.entries(out).map(([id, def]) => `  ${id}: ${JSON.stringify(def)},`).join("\n");
  const file = path.join(__dirname, "../../data/fx-erlyn.js");
  fs.writeFileSync(file, `// Erlyn's kit, drawn by tools/fx-art/erlyn.js (run it again after changing the drawings). Format: js/fx-core.js.
// Edits made in FloofStudio's VFX Studio are saved to data/dev-overrides.js and win over this file.
// Effects tagged "allies" are cast on the caster's own side; "covers-status" ones replace the generic buff / heal pops on their targets.
Object.assign(FG.VFX.fx, {\n${body}\n});
`);
  console.log("wrote", file, Object.keys(out).join(", "), (fs.statSync(file).size / 1024).toFixed(0) + " KB");
}
