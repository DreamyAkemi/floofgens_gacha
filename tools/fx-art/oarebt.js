// Draws Oarebt's kit as VFX library effects (data/fx-oarebt.js), in the painterly cel-shaded style of docs/VFX_STYLE.md.
// Oarebt is a cheery mouse cheerleader (Light support): twinkling sparkles, a spinning baton, pom-poms, a megaphone, and for the
// ultimate a whole cheer show: streamers, fireworks over every ally and confetti.
// Run: node tools/fx-art/oarebt.js   (writes data/fx-oarebt.js; the effects stay editable in FloofStudio's VFX Studio)
const fs = require("fs"), path = require("path");
const K = require("./water-kit");
const { arc, line, ribbon, ring, at, rot, toShapes, merge, rnd, r1 } = K;
const CM = require("./common");
const { styleFor, motion, particles, effect, wob, move, taper, starPts, puff } = CM;
const T = 1 / 12;
const D = (t, ...parts) => ({ t, parts: merge(...parts) });
const ms = t => r1(t * 1000) / 1000;

// ---- palettes: Light gold, her red (hair, pom-poms), a candy pink, cream, and the black of her hoodie ----
const PALS = {
  G: { dark: "#8a5a14", base: "#e0a93a", light: "#f7e08e", core: "#fdf6dc" },
  R: { dark: "#6a1712", base: "#c8352a", light: "#f39a6e", core: "#fbe0cc" },
  P: { dark: "#8a2c50", base: "#e27a96", light: "#f9c9d2", core: "#fdf0f2" },
  C: { dark: "#9a7b4c", base: "#f1e2bf", light: "#fffaf0", core: "#ffffff" },
  K: { dark: "#1c1418", base: "#3a2c30", light: "#7a6468", core: "#c9b8b4" },
};
// a key's first letter picks the palette (G, R, P, C, K), its last part the tone (.dark .base .light .core .sN)
const mstyle = k => styleFor(PALS[k[0]] || PALS.G)(k);
const layer = (id, name, start, dur, anchor, drawings, brush = {}, extra = {}) => Object.assign({
  id, name, type: "shape", start, dur, anchor, transform: { scale: 1, alpha: 1 },
  shape: { shapes: toShapes(drawings, mstyle), brush: Object.assign({ style: "gouache", size: 2.5, edge: 0.35, streaks: 0.5, seed: 3 }, brush) } }, extra);
const SPARK = { size: 2, edge: 0.3, bites: 0.15, streaks: 0.3 };

// ---- drawing helpers ----
// a twinkle: a long four-point star with a short diagonal one behind it and a pale core
const twinkle = (key, x, y, r, deg = -90, seed = 1, diag = true) => {
  const out = {
    [`${key}.dark`]: move(starPts(4, r * 1.08, 0.27, deg, seed), x + r * 0.05, y + r * 0.1),
    [`${key}.base`]: move(starPts(4, r, 0.24, deg, seed), x, y),
    [`${key}.light`]: move(starPts(4, r * 0.55, 0.3, deg, seed + 2), x - r * 0.05, y - r * 0.07),
    [`${key}.core`]: move(ring(Math.max(1, r * 0.13), { n: 8 }), x, y) };
  if (diag) out[`${key}.s0`] = move(starPts(4, r * 0.5, 0.3, deg + 45, seed + 4), x, y);
  return out;
};
// a bloom: a many-pointed star with a hot core (the hit flash)
const bloom = (key, x, y, n, r, k, deg, seed) => ({
  [`${key}.dark`]: move(starPts(n, r * 1.1, k * 0.95, deg + 6, seed + 1), x, y + r * 0.04),
  [`${key}.base`]: move(starPts(n, r, k, deg, seed), x, y),
  [`${key}.light`]: move(starPts(n, r * 0.66, k * 1.05, deg - 8, seed + 2), x, y),
  [`${key}.core`]: move(puff(r * 0.28, 5, seed + 3), x, y) });
// a pom-pom: a ball of strands (red with gold glints), turned by `spin` so the strands shimmer as it shakes; a little black grip
const pom = (key, x, y, s, spin, seed, grip = 0) => {
  const out = {
    [`R${key}.dark`]: move(starPts(22, 22 * s, 0.7, spin + 5, seed), x + 1.5 * s, y + 2.5 * s),
    [`R${key}.base`]: move(starPts(22, 20 * s, 0.68, spin, seed + 1), x, y),
    [`R${key}.light`]: move(starPts(14, 12 * s, 0.62, spin + 12, seed + 2), x - 4 * s, y - 5 * s),
    [`G${key}.light`]: move(starPts(7, 7 * s, 0.45, spin + 30, seed + 3), x + 5 * s, y - 2 * s) };
  if (grip) out[`K${key}.base`] = move(rot([[-3, 0, 1], [3, 0, 1], [2.4, 16, 1], [-2.4, 16, 1]], grip), x, y + 12 * s, s);
  return out;
};
// the baton: a gold rod with red end caps, turned by deg
const baton = (key, x, y, deg, s = 1) => {
  const P = {
    [`G${key}.dark`]: [[-24, 0.6, 1], [24, 0.6, 1], [24, 3.2, 1], [-24, 3.2, 1]],
    [`G${key}.base`]: [[-24, -2.2, 1], [24, -2.2, 1], [24, 2.2, 1], [-24, 2.2, 1]],
    [`G${key}.light`]: [[-20, -1.8, 1], [18, -1.8, 1], [18, -0.6, 1], [-20, -0.6, 1]],
    [`R${key}a.dark`]: at(ring(6, { n: 10 }), -25, 1), [`R${key}a.base`]: at(ring(5.4, { n: 10 }), -25, 0), [`R${key}a.light`]: at(ring(2, { n: 6 }), -26.5, -1.8),
    [`R${key}b.dark`]: at(ring(6, { n: 10 }), 25, 1), [`R${key}b.base`]: at(ring(5.4, { n: 10 }), 25, 0), [`R${key}b.light`]: at(ring(2, { n: 6 }), 23.5, -1.8) };
  return Object.fromEntries(Object.entries(P).map(([k, p]) => [k, move(p, x, y, s, deg)]));
};
// the blur of a spinning baton: two pale arcs round its middle
const twirl = (key, x, y, r, a0, seed) => ({
  [`C${key}.s0`]: move(taper(arc({ r, a0, a1: a0 + 120, n: 12 }), 2.4, 0.5, seed), x, y),
  [`C${key}.s1`]: move(taper(arc({ r, a0: a0 + 180, a1: a0 + 300, n: 12 }), 2.4, 0.5, seed + 1), x, y) });
// a megaphone pointing up (its bell at the top), turned by deg; s scales it
const megaphone = (key, x, y, deg, s = 1) => {
  const P = {
    [`R${key}.dark`]: [[-5, 10, 1], [5, 10, 1], [16, -17, 1], [-14, -19, 1]],
    [`R${key}.base`]: [[-4.5, 9, 1], [4.5, 9, 1], [14, -17, 1], [-14, -17, 1]],
    [`C${key}.base`]: [[-8.5, -4, 1], [8, -4, 1], [9.6, -8, 1], [-10, -8, 1]],
    [`R${key}.light`]: [[-12, -15, 1], [-9, -15, 1], [-3, 6, 1], [-4, 6, 1]],
    [`K${key}.base`]: at(ring(14, { sq: 0.32, n: 14 }), 0, -17),
    [`K${key}.light`]: at(ring(9, { sq: 0.25, n: 12 }), 0, -16.4),
    [`K${key}h.base`]: [[-3, 9, 1], [3, 9, 1], [3, 15, 1], [-3, 15, 1]] };
  return Object.fromEntries(Object.entries(P).map(([k, p]) => [k, move(p, x, y, s, deg)]));
};
// sound arcs flying out of the megaphone (in its own frame: up = out of the bell), d = how far, w = stroke width
const shout = (key, x, y, deg, d, w, n, seed, s = 1) => {
  const out = {};
  for (let i = 0; i < n; i++) { const r = d + i * 9, span = 28 + i * 6;
    out[`${key}${i}.s${i}`] = move(taper(arc({ cy: 0, r, sq: 0.55, a0: 270 - span, a1: 270 + span, n: 12 }), w * (1 - i * 0.18), 0.5, seed + i), x, y - 18 * s, s, deg); }
  return out;
};
// radial emphasis lines (the cheer "!" frame) between r0 and r1
const burstLines = (key, cx, cy, k, r0, r1v, w, seed) => Object.fromEntries(Array.from({ length: k }, (_, i) => {
  const a = (i / k * 360 + (rnd(seed, i, 1) - 0.5) * 20) * Math.PI / 180, j = 0.8 + rnd(seed, i, 2) * 0.4;
  return [`${key}.s${i}`, taper(line({ x0: cx + Math.cos(a) * r0 * j, y0: cy + Math.sin(a) * r0 * j * 0.85, x1: cx + Math.cos(a) * r1v * j, y1: cy + Math.sin(a) * r1v * j * 0.85, n: 6 }), w * (0.7 + rnd(seed, i, 3) * 0.6), 0.35, seed + i)];
}));
// a curly streamer shooting up from (x0, y0): grows for a few frames, then curls and breaks into bits
const streamer = (key, x0, y0, f, dir, seed) => {
  const L = [30, 70, 104, 124, 132, 120][Math.min(f, 5)], pts = [];
  for (let i = 0; i <= 14; i++) { const u = i / 14, y = y0 - u * L, x = x0 + dir * (u * 22 + Math.sin(u * 9 + f * 1.3 + seed) * (4 + u * 6)); pts.push([r1(x), r1(y)]); }
  if (f <= 4) return { [`${key}.base`]: ribbon(pts, { width: u => 2.6 * (0.4 + 0.6 * Math.sin(Math.PI * Math.min(1, u * 1.15))), tip: "point", seed, boil: 0.08 }),
    [`${key}.light`]: ribbon(pts.slice(2, 9), { width: () => 1, tip: "point", seed: seed + 1, boil: 0.08 }) };
  const out = {};   // breaks into curled bits
  for (let b = 0; b < 3; b++) { const seg = pts.slice(b * 5, b * 5 + 4).map(p => [p[0] + dir * b * 4, p[1] - (f - 4) * 8]); if (seg.length > 1) out[`${key}.s${b}`] = ribbon(seg, { width: () => 2.2, tip: "point", seed: seed + b, boil: 0.08 }); }
  return out;
};
// a firework: at age a (frames after it pops) the sparks fly out and droop; streaks first, then twinkles, then specks
const COLS = ["G", "R", "P", "G", "C", "R", "G", "P", "R", "G", "C", "P"];
const firework = (key, cx, cy, R, a, seed, n = 12) => {
  const out = {};
  if (a === 0) return Object.assign(bloom(`G${key}b`, cx, cy, 10, R * 0.5, 0.38, -90, seed));
  if (a === 1) Object.assign(out, twinkle(`C${key}c`, cx, cy, R * 0.42, -90, seed));
  for (let i = 0; i < n; i++) {
    const ang = (i / n * 360 + rnd(seed, i, 1) * 14) * Math.PI / 180, sp = R * (0.85 + rnd(seed, i, 2) * 0.3);
    const rr = sp * (1 - Math.pow(0.62, a)), droop = a * a * 1.6, x = cx + Math.cos(ang) * rr, y = cy + Math.sin(ang) * rr * 0.9 + droop, c = COLS[i % COLS.length];
    if (a <= 2) { const r0 = rr * 0.55; out[`${c}${key}${i}.s0`] = taper(line({ x0: cx + Math.cos(ang) * r0, y0: cy + Math.sin(ang) * r0 * 0.9 + droop * 0.5, x1: x, y1: y, n: 6 }), 4.6 - a * 0.8, 0.75, seed + i); }
    else if (a <= 5) Object.assign(out, twinkle(`${c}${key}${i}`, x, y, [0, 0, 0, 10, 8, 5][a] * R / 80 * (0.8 + rnd(seed, i, 3) * 0.4), -90 + a * 20, seed + i, a === 3));
    else if (a <= 7 && i % 2 === 0) out[`${c}${key}${i}.base`] = move(ring(a === 6 ? 1.8 : 1.1, { n: 6 }), x, y + 4);
  }
  return out;
};
// a rocket climbing from (x, y0) to (x, y1) over 4 frames: a fizzing trail with a bright head
const rocket = (key, x, y0, y1, f) => {
  const u = (f + 1) / 4, y = y0 + (y1 - y0) * u, tail = Math.min(46, (y0 - y) * 0.7);
  return { [`G${key}.base`]: taper(line({ x0: x + Math.sin(f * 2) * 2, y0: y + tail, x1: x, y1: y, n: 8 }), 3, 0.8, f + 1),
    [`C${key}.core`]: move(ring(2.8, { n: 8 }), x, y), [`G${key}.light`]: move(starPts(4, 6, 0.3, -90 + f * 30, f), x, y) };
};

// ================= Sparkle Squeak (basic): a squeak, three twinkles zip over, a starry pop =================
const sparkle = (() => {
  const FLY = 0.3, starts = [0.06, 0.12, 0.18], IMP = ms(0.18 + FLY);
  // the squeak: little marks by her head, like the rats' but bright
  const squeak = [0, 1, 2, 3].map(f => {
    const parts = {}, len = [6, 13, 15, 8][f], w = [1.6, 2.6, 2.2, 1.2][f], d = [24, 28, 33, 40][f];
    [[-40], [-15], [10]].forEach(([deg], i) => { const a = deg * Math.PI / 180, cx = 14, cy = -48;
      parts[`P${i}.s${i}`] = taper(line({ x0: cx + Math.cos(a) * d, y0: cy + Math.sin(a) * d, x1: cx + Math.cos(a) * (d + len), y1: cy + Math.sin(a) * (d + len), n: 5 }), w, 0.4, i + f); });
    if (f < 3) Object.assign(parts, twinkle("Gt", 30, -66, [5, 9, 6][f], -90 + f * 15, f));
    return D(f * T, parts);
  }).concat([D(4 * T, {})]);
  // the three twinkles flying over (each a different colour, alternating between a long star and a turned one so they flicker)
  const bolts = starts.map((st, i) => {
    const c = ["G", "P", "G"][i], n = Math.round(FLY / T);
    const draws = Array.from({ length: n + 1 }, (_, f) => D(f * T, f < n ? Object.assign(twinkle(`${c}b`, 0, 0, f % 2 ? 14 : 19, f % 2 ? -45 : -90, i * 9 + f),
      f > 0 ? twinkle(`Cs`, (rnd(i, f, 1) - 0.5) * 18, 16 + rnd(i, f, 2) * 8, 5, -90, i + f, false) : {}) : {}));
    return layer(`bolt${i}`, `Twinkle ${i + 1} (flies over)`, st, FLY + T, { at: "target", from: "caster", lob: [26, -18, 44][i], ox: [-12, 12, 0][i] }, draws, SPARK, { keys: { travel: [[0, 0], [FLY, 1]] } });
  });
  // the pop: a big twinkle, then a turned one, then it breaks into four little ones flying apart
  const pop = [
    D(0, bloom("Gb", 0, -4, 9, 40, 0.42, -90, 3), twinkle("Ct", 0, -4, 46, -90, 4)),
    D(T, twinkle("Gt", 0, -6, 70, -90, 5), twinkle("Pq", 0, -6, 44, -45, 6, false), bloom("Gb", 0, -6, 10, 30, 0.4, -80, 9)),
    D(2 * T, ...[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([sx, sy], i) => twinkle(`${i % 2 ? "P" : "G"}t${i}`, sx * 30, -6 + sy * 28, 17, -90 + i * 10, 7 + i))),
    D(3 * T, ...[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([sx, sy], i) => twinkle(`${i % 2 ? "P" : "G"}t${i}`, sx * 48, -6 + sy * 44, 12, -70 + i * 10, 11 + i, false))),
    D(4 * T, ...[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([sx, sy], i) => twinkle(`${i % 2 ? "P" : "G"}t${i}`, sx * 58, -6 + sy * 54, 6, -50, 15 + i, false))),
    D(5 * T, {}),
  ];
  // after-twinkles popping one by one around the card
  const spots = [[-34, -46, 0, "G"], [30, -30, 1, "P"], [-20, 26, 2, "G"], [38, 30, 3, "P"], [4, -60, 4, "C"]];
  const pops = Array.from({ length: 9 }, (_, f) => { const parts = {};
    spots.forEach(([x, y, b, c], i) => { const a = f - b; if (a >= 0 && a < 4) Object.assign(parts, twinkle(`${c}p${i}`, x, y, [6, 13, 10, 4][a], -90 + a * 12, i + a, a === 1)); });
    return D(f * T, parts); });
  return effect("Oarebt: Sparkle Squeak (twinkles)", ["oarebt", "light", "sparkle", "basic", "painted"], 1.2, [
    motion("hop", "Oarebt squeaks (hop)", 0, 0.26, { kind: "hop", who: "caster", amp: 6 }),
    layer("squeak", "Squeak marks", 0, 5 * T, { at: "caster" }, squeak, { style: "dry", size: 2 }),
    ...bolts,
    layer("pop", "Starry pop", IMP, 6 * T, { at: "target" }, pop, SPARK),
    layer("pops", "After-twinkles", IMP + T, 9 * T, { at: "target" }, pops, SPARK),
    particles("glitter", "Glitter", IMP, 0.6, { at: "target", oy: -4 }, { count: 16, seed: 4, shape: "dot", colors: [PALS.G.core, PALS.G.light, PALS.P.light], dir: -90, spread: 360, speed: [120, 380], gravity: 220, drag: 2, life: [0.3, 0.6], size: [2, 4], highlight: 0 }),
    motion("recoil", "Target recoil", IMP, 0.22, { kind: "recoil", who: "targets", amp: 6 }),
  ], [{ t: 0.01, type: "sound", name: "oarebtSqueak" }, { t: IMP, type: "impact" }, { t: IMP, type: "sound", name: "oarebtSparkleHit" }, { t: IMP, type: "hitstop", ms: 45 }, { t: ms(IMP + 0.02), type: "number" }]);
})();

// ================= Baton Pass: she twirls her baton, tosses it high over to the ally, who catches it and is Fired Up =================
const batonPass = (() => {
  const TW = 4 * T, FLY = 0.5, IMP = ms(TW + FLY);
  const twirlD = [0, 1, 2, 3].map(f => D(f * T, baton("b", 8, -64 - f * 3, f * 70, 1.4), f ? twirl("w", 8, -64 - f * 3, 38, f * 70 + 40, f) : {})).concat([D(4 * T, {})]);
  const n = Math.round(FLY / T);
  const flight = Array.from({ length: n + 1 }, (_, f) => D(f * T, f < n ? Object.assign(baton("b", 0, 0, 40 + f * 75, 1.45), twirl("w", 0, 0, 40, f * 75 + 70, f + 3)) : {}));
  // the catch: the baton lands on top of the card and wobbles, a gold bloom, then it twinkles away
  const catchD = [
    D(0, bloom("Gb", 0, -62, 9, 44, 0.4, -90, 4), baton("b", 0, -62, 12, 1.5)),
    D(T, baton("b", 0, -60, -8, 1.52), twinkle("Ct", 0, -62, 30, -90, 5)),
    D(2 * T, baton("b", 0, -62, 4, 1.5)),
    D(3 * T, baton("b", 0, -63, 0, 1.48)),
    D(5 * T, twinkle("Gt", 0, -63, 22, -90, 8), twinkle("Pt2", -16, -70, 8, -70, 9, false), twinkle("Pt3", 18, -56, 7, -100, 10, false)),
    D(6 * T, twinkle("Gt", 0, -66, 10, -60, 11, false)),
    D(7 * T, {}),
  ];
  // "your turn, go!": red chevrons racing across the card and speed lines
  const rush = Array.from({ length: 7 }, (_, f) => { const parts = {};
    [0, 1, 2].forEach(i => { const a = f - i; if (a < 0 || a > 4) return; const x = -46 + a * 22 + i * 4, s = [0.6, 1, 1, 0.9, 0.6][a];
      parts[`R${i}.dark`] = move([[-6, -14, 1], [8, 0, 1], [-6, 14, 1], [-11, 14, 1], [1, 0, 0], [-11, -14, 1]], x + 1.2, 10 + i * 0, s * 1.06);
      parts[`R${i}.base`] = move([[-6, -14, 1], [8, 0, 1], [-6, 14, 1], [-11, 14, 1], [1, 0, 0], [-11, -14, 1]], x, 8, s);
      parts[`R${i}.light`] = move([[-6.5, -12, 1], [5, -1, 1], [2, -1, 0], [-8, -12, 1]], x, 8, s); });
    if (f >= 1 && f <= 4) [[-30, 0], [-18, 1], [-36, 2]].forEach(([y, i]) => { const x0 = -64 + f * 10, len = [0, 40, 56, 44, 20][f];
      parts[`Cs${i}.s${i}`] = taper(line({ x0, y0: y + 48, x1: x0 + len, y1: y + 48, n: 6 }), 2.2, 0.7, f + i); });
    return D(f * T, parts); });
  return effect("Oarebt: Baton Pass (twirl, toss, catch)", ["oarebt", "light", "baton", "skill", "allies", "covers-status", "painted"], 1.6, [
    motion("hop", "Oarebt twirls (hop)", 0, 0.3, { kind: "hop", who: "caster", amp: 7 }),
    layer("twirl", "Baton twirl", 0, TW + T, { at: "caster" }, twirlD, SPARK),
    layer("toss", "Baton tossed over (lobbed)", TW, FLY + T, { at: "target", from: "caster", lob: 80, oy: -50 }, flight, SPARK, { keys: { travel: [[0, 0], [FLY, 1]] } }),
    layer("catch", "The catch", IMP, 8 * T, { at: "target" }, catchD, SPARK),
    layer("rush", "Fired up: chevrons racing ahead", ms(IMP + 2 * T), 8 * T, { at: "target" }, rush, { size: 2.5, seed: 6 }),
    particles("glitter", "Glitter", IMP, 0.6, { at: "target", oy: -62 }, { count: 12, seed: 6, shape: "dot", colors: [PALS.G.core, PALS.G.light, PALS.R.light], dir: -90, spread: 300, speed: [100, 300], gravity: 380, drag: 1.6, life: [0.3, 0.6], size: [2, 4], highlight: 0 }),
    motion("catchHop", "The ally catches it (hop)", IMP, 0.36, { kind: "hop", who: "targets", amp: 10 }),
  ], [{ t: 0.01, type: "sound", name: "oarebtBatonTwirl" }, { t: ms(TW), type: "sound", name: "oarebtBatonThrow" }, { t: IMP, type: "impact" }, { t: IMP, type: "sound", name: "oarebtBatonCatch" }]);
})();

// ================= Pep Talk: a megaphone shout, pom-poms shake on the ally, then two arrows (ATK, MATK) spring up =================
const pepTalk = (() => {
  const S0 = 0.24, IMP = ms(S0 + 6 * T);
  const megaD = [
    D(0, megaphone("m", 34, -52, 30, 0.7)),
    D(T, megaphone("m", 34, -54, 34, 1.15), shout("Cw", 34, -54, 34, 8, 3.2, 1, 1, 1.15)),
    D(2 * T, megaphone("m", 34, -54, 30, 1.05), shout("Cw", 34, -54, 30, 16, 3.4, 2, 2, 1.05)),
    D(3 * T, megaphone("m", 34, -54, 34, 1.1), shout("Cw", 34, -54, 34, 24, 3, 3, 3, 1.1)),
    D(4 * T, megaphone("m", 34, -54, 30, 1.05), shout("Cw", 34, -54, 30, 36, 2.2, 3, 4, 1.05)),
    D(5 * T, megaphone("m", 34, -53, 30, 0.9), shout("Cw", 34, -54, 30, 48, 1.2, 2, 5, 1.05)),
    D(6 * T, twinkle("Gt", 34, -60, 10, -90, 6, false)), D(7 * T, {}),
  ];
  // shake, shake, shake ... and up!
  const ys = [-4, 10, -12, 8, -14, 6], pomD = ys.map((y, f) => D(f * T, pom("L", -50, y, 1, f * 17, f, -20), pom("R", 50, -y * 0.8, 1, -f * 17, f + 9, 20)))
    .concat([D(6 * T, pom("L", -44, -46, 1.15, 120, 7, -10), pom("R", 44, -46, 1.15, -120, 16, 10)), D(7 * T, pom("L", -40, -56, 1.05, 150, 8, -6), pom("R", 40, -56, 1.05, -150, 17, 6)), D(9 * T, {})]);
  // the shake marks beside each pom-pom
  const marks = [1, 3, 5].map(f => D(f * T, ...[-1, 1].map(sx => ({ [`P${sx < 0 ? "a" : "b"}.s0`]: taper(line({ x0: sx * 72, y0: -14, x1: sx * 80, y1: -24, n: 4 }), 1.8, 0.4, f), [`P${sx < 0 ? "a" : "b"}.s1`]: taper(line({ x0: sx * 74, y0: 4, x1: sx * 84, y1: 2, n: 4 }), 1.8, 0.4, f + 1) }))))
    .flatMap((d, i) => [d, D(d.t + T, {})]);
  // two arrows spring up the middle: red (ATK) then gold (MATK), and split apart at the top
  const arrows = Array.from({ length: 9 }, (_, f) => { const parts = {};
    [["R", -14, 0], ["G", 14, 1]].forEach(([c, x, b]) => { const a = f - b; if (a < 0 || a > 6) return; const y = 46 - a * 17 - a * a, s = 1.1;
      if (a <= 4) Object.assign(parts, CM.chev3(`${c}c`, x, y, 16 * s, [6, 18, 14, 13, 12][a] * s, 7 * s, 1, a + b * 7));
      else parts[`${c}c.s0`] = taper(line({ x0: x - 18, y0: y + 2, x1: x - 4, y1: y - 16, n: 6 }), 3, 0.5, a), parts[`${c}c.s1`] = taper(line({ x0: x + 18, y0: y + 2, x1: x + 4, y1: y - 16, n: 6 }), 3, 0.5, a + 1); });
    return D(f * T, parts); });
  return effect("Oarebt: Pep Talk (megaphone, pom-poms)", ["oarebt", "light", "cheer", "skill", "allies", "covers-status", "painted"], 1.7, [
    motion("hop", "Oarebt cheers (hop)", 0, 0.3, { kind: "hop", who: "caster", amp: 6 }),
    layer("mega", "Megaphone shout", 0, 8 * T, { at: "caster" }, megaD, SPARK),
    layer("poms", "Pom-poms shake", S0, 10 * T, { at: "target" }, pomD, { size: 2.2, edge: 0.3, bites: 0.2, seed: 5 }),
    layer("marks", "Shake marks", S0, 7 * T, { at: "target" }, marks, { style: "dry", size: 2 }),
    layer("arrows", "ATK and MATK arrows", IMP, 9 * T, { at: "target" }, arrows, { size: 3, seed: 5 }),
    particles("confetti", "Confetti", IMP, 0.9, { at: "target", oy: -50 }, { count: 16, seed: 8, shape: "shard", colors: [PALS.R.base, PALS.G.base, PALS.P.base, PALS.C.base], dir: -90, spread: 160, speed: [140, 320], gravity: 420, drag: 1.4, life: [0.5, 0.9], size: [3, 5], spin: [-600, 600], highlight: 0 }),
    motion("shake", "The ally gets pumped (shake)", S0, 6 * T, { kind: "shake", who: "targets", amp: 2.5, freq: 12, seed: 2 }),
    motion("lift", "... and up!", IMP, 0.4, { kind: "hop", who: "targets", amp: 11 }),
  ], [{ t: 0.01, type: "sound", name: "oarebtPepShout" }, { t: S0, type: "sound", name: "oarebtPepShake" }, { t: IMP, type: "impact" }, { t: IMP, type: "sound", name: "oarebtPepBuff" }]);
})();

// ================= Rallying Cheer (ultimate): a huge shout, streamers, fireworks over every ally, confetti =================
const rallyingCheer = (() => {
  const UP = 0.42, IMP = ms(UP + 4 * T), IMP2 = ms(IMP + 3 * T);
  const shoutD = Array.from({ length: 9 }, (_, f) => D(f * T, f < 7 ? Object.assign(megaphone("m", 0, -58, [-6, 0, 4, -4, 3, 0, -2][f], [0.9, 1.5, 1.45, 1.55, 1.5, 1.4, 1.1][f]),
    f >= 1 ? shout("Cw", 0, -58, [0, 0, 4, -4, 3, 0, -2][f], [0, 10, 24, 40, 58, 76, 90][f], [0, 4.2, 4.4, 4, 3.2, 2.2, 1.2][f], Math.min(3, f), f, 1.5) : {},
    f >= 1 && f <= 4 ? burstLines("G", 0, -64, 14, [0, 56, 68, 82, 96][f], [0, 82, 102, 116, 124][f], [0, 3.4, 3, 2.2, 1.4][f], f) : {}) : {}));
  // streamers from the bottom of every ally's card
  const streamD = Array.from({ length: 9 }, (_, f) => D(f * T, ...[["R", -58, -1, 0], ["G", 58, 1, 1], ["P", -48, -1, 2], ["C", 48, 1, 3]].map(([c, x, dir, i]) => {
    const a = f - (i % 2); return a >= 0 && a <= 7 ? streamer(`${c}s${i}`, x, 70, a, dir, i * 5 + 1) : {}; })));
  // the fireworks: one rocket over the middle, then a second smaller one off to the side
  const fw = (x, y, R, seed) => Array.from({ length: 9 }, (_, a) => D((a + 4) * T, firework(`f${seed}`, x, y, R, a, seed)));
  const up = (x, y1, seed) => [0, 1, 2, 3].map(f => D(f * T, rocket(`r${seed}`, x, 80, y1, f)));
  const fw1 = up(0, -104, 1).concat(fw(0, -104, 96, 1)).concat([D(13 * T, {})]);
  const fw2 = up(40, -50, 2).concat(fw(40, -50, 60, 2)).concat([D(13 * T, {})]);
  const poms = [0, 1, 2, 3, 4].map(f => D(f * T, f < 4 ? Object.assign(pom("L", -52, [-30, -48, -40, -50][f], [0.8, 1, 1, 0.95][f], f * 25, f, -10), pom("R", 52, [-30, -48, -40, -50][f], [0.8, 1, 1, 0.95][f], -f * 25, f + 5, 10)) : {}));
  return effect("Oarebt: Rallying Cheer (fireworks show)", ["oarebt", "light", "cheer", "ultimate", "allies", "covers-status", "painted"], 2.4, [
    { id: "glow", name: "A warm glow", type: "flash", start: 0.05, dur: 1.9, anchor: { at: "field" }, transform: { scale: 1, alpha: 0.2 }, flash: { shape: "tint", color: "#f2b54a" } },
    motion("hop", "Oarebt shouts (hop)", 0, 0.4, { kind: "hop", who: "caster", amp: 12 }),
    layer("shout", "Megaphone shout", 0, 9 * T, { at: "caster" }, shoutD, SPARK),
    motion("rumble", "The shout shakes the field", 0.08, 0.4, { kind: "shake", who: "camera", amp: 3, freq: 20, seed: 4 }),
    layer("streamers", "Streamers", 0.24, 9 * T, { at: "each" }, streamD, { size: 2, edge: 0.3, seed: 7 }),
    layer("fw1", "Firework (big)", UP, 14 * T, { at: "each" }, fw1, SPARK),
    layer("fw2", "Firework (small)", ms(UP + 3 * T), 14 * T, { at: "each" }, fw2, SPARK),
    layer("poms", "Pom-poms up", IMP, 5 * T, { at: "each" }, poms, { size: 2.2, edge: 0.3, bites: 0.2, seed: 5 }),
    particles("confetti", "Confetti rain", IMP, 1.5, { at: "each", oy: -90 }, { count: 24, seed: 3, shape: "shard", colors: [PALS.R.base, PALS.G.base, PALS.P.base, PALS.C.base, PALS.G.light], dir: -90, spread: 150, speed: [120, 300], gravity: 260, drag: 1.8, life: [1, 1.5], size: [3, 6], spin: [-700, 700], highlight: 0 }),
    particles("glitter", "Glitter", IMP, 0.8, { at: "each", oy: -96 }, { count: 14, seed: 6, shape: "dot", colors: [PALS.G.core, PALS.G.light, PALS.P.light], dir: -90, spread: 360, speed: [80, 260], gravity: 160, drag: 1.6, life: [0.4, 0.8], size: [2, 4], highlight: 0 }),
    motion("cheerHop", "Everyone hops", IMP, 0.42, { kind: "hop", who: "targets", amp: 13 }),
    motion("boom", "Firework thump", IMP, 0.22, { kind: "shake", who: "camera", amp: 4, freq: 24, seed: 7 }),
  ], [{ t: 0.01, type: "sound", name: "oarebtCheerShout" }, { t: ms(UP), type: "sound", name: "oarebtFireworkUp" }, { t: IMP, type: "impact" }, { t: IMP, type: "sound", name: "oarebtCheerBoom" }, { t: IMP2, type: "sound", name: "oarebtFireworkPop" }]);
})();

// ================= Encore (Gauntlet: Megaphone): after her ultimate, her basic becomes a megaphone squeak; twinkles rain on every enemy and pop into fireworks =================
const encore = (() => {
  const FLY = 0.34, IMP = ms(0.3 + FLY);
  const shoutD = Array.from({ length: 7 }, (_, f) => D(f * T, f < 5 ? Object.assign(megaphone("m", 0, -58, [-6, 0, 4, -4, 0][f], [0.9, 1.4, 1.4, 1.45, 1.2][f]),
    f >= 1 ? shout("Cw", 0, -58, [0, 0, 4, -4, 0][f], [0, 10, 24, 40, 58][f], [0, 4, 4.2, 3.6, 2.4][f], Math.min(3, f), f, 1.4) : {}) : {}));
  // three twinkles fly from her to every enemy (each copy on its own line)
  const bolts = [0.12, 0.2, 0.28].map((st, i) => {
    const c = ["G", "P", "C"][i], n = Math.round(FLY / T);
    const draws = Array.from({ length: n + 1 }, (_, f) => D(f * T, f < n ? twinkle(`${c}b`, 0, 0, f % 2 ? 15 : 21, f % 2 ? -45 : -90, i * 9 + f) : {}));
    return layer(`bolt${i}`, `Twinkle ${i + 1} (flies to every enemy)`, st, FLY + T, { at: "each", from: "caster", lob: [30, -20, 52][i], ox: [-14, 14, 0][i] }, draws, SPARK, { keys: { travel: [[0, 0], [FLY, 1]] } });
  });
  const pop = [
    D(0, bloom("Gb", 0, -4, 10, 48, 0.42, -90, 3), twinkle("Ct", 0, -4, 54, -90, 4)),
    D(T, twinkle("Gt", 0, -6, 84, -90, 5), twinkle("Pq", 0, -6, 52, -45, 6, false), bloom("Gb", 0, -6, 12, 40, 0.4, -80, 9)),
    D(2 * T, ...[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([sx, sy], i) => twinkle(`${i % 2 ? "P" : "G"}t${i}`, sx * 34, -6 + sy * 32, 19, -90 + i * 10, 7 + i))),
    D(3 * T, ...[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([sx, sy], i) => twinkle(`${i % 2 ? "P" : "G"}t${i}`, sx * 54, -6 + sy * 50, 12, -70 + i * 10, 11 + i, false))),
    D(4 * T, {}),
  ];
  const fwD = Array.from({ length: 9 }, (_, a) => D(a * T, firework("f", 0, -40, 84, a, 3))).concat([D(9 * T, {})]);
  return effect("Oarebt: Encore (Gauntlet: a megaphone squeak, twinkles and fireworks on every enemy)", ["oarebt", "light", "sparkle", "basic", "aoe", "painted"], 1.7, [
    { id: "glow", name: "A warm glow", type: "flash", start: 0.05, dur: 1.2, anchor: { at: "field" }, transform: { scale: 1, alpha: 0.18 }, flash: { shape: "tint", color: "#f2b54a" } },
    motion("hop", "Oarebt squeaks (hop)", 0, 0.32, { kind: "hop", who: "caster", amp: 10 }),
    layer("shout", "Megaphone squeak", 0, 7 * T, { at: "caster" }, shoutD, SPARK),
    ...bolts,
    layer("pop", "Starry pop on each", IMP, 5 * T, { at: "each" }, pop, SPARK),
    layer("fw", "A firework over each", ms(IMP + T), 10 * T, { at: "each" }, fwD, SPARK),
    particles("glitter", "Glitter", IMP, 0.8, { at: "each", oy: -10 }, { count: 18, seed: 4, shape: "dot", colors: [PALS.G.core, PALS.G.light, PALS.P.light], dir: -90, spread: 360, speed: [140, 420], gravity: 220, drag: 2, life: [0.4, 0.8], size: [2, 4], highlight: 0 }),
    particles("confetti", "Confetti", IMP, 1.0, { at: "each", oy: -60 }, { count: 12, seed: 3, shape: "shard", colors: [PALS.R.base, PALS.G.base, PALS.P.base, PALS.C.base], dir: -90, spread: 160, speed: [100, 260], gravity: 260, drag: 1.8, life: [0.7, 1], size: [3, 5], spin: [-700, 700], highlight: 0 }),
    motion("recoil", "Every enemy recoils", IMP, 0.26, { kind: "recoil", who: "targets", amp: 9 }),
    motion("boom", "Thump", IMP, 0.22, { kind: "shake", who: "camera", amp: 4, freq: 24, seed: 7 }),
  ], [{ t: 0.01, type: "sound", name: "oarebtCheerShout" }, { t: IMP, type: "impact" }, { t: IMP, type: "sound", name: "oarebtSparkleHit" }, { t: ms(IMP + T), type: "sound", name: "oarebtFireworkPop" }, { t: IMP, type: "hitstop", ms: 60 }, { t: ms(IMP + 0.02), type: "number" }]);
})();

const out = { oarebtSparkle: sparkle, oarebtBatonPass: batonPass, oarebtPepTalk: pepTalk, oarebtRallyingCheer: rallyingCheer, oarebtEncore: encore };
module.exports = { out };
if (require.main === module) {
  const body = Object.entries(out).map(([id, def]) => `  ${id}: ${JSON.stringify(def)},`).join("\n");
  const file = path.join(__dirname, "../../data/fx-oarebt.js");
  fs.writeFileSync(file, `// Oarebt's kit, drawn by tools/fx-art/oarebt.js (run it again after changing the drawings). Format: js/fx-core.js.
// Edits made in FloofStudio's VFX Studio are saved to data/dev-overrides.js and win over this file.
// Effects tagged "allies" are cast on the caster's own side; "covers-status" ones replace the generic buff / cheer pops on their targets.
Object.assign(FG.VFX.fx, {\n${body}\n});
`);
  console.log("wrote", file, Object.keys(out).join(", "), (fs.statSync(file).size / 1024).toFixed(0) + " KB");
}
