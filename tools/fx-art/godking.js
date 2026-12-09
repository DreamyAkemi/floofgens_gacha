// Draws Godking's kit as VFX library effects (data/fx-godking.js), in the painterly cel-shaded style of docs/VFX_STYLE.md.
// Godking is a Dark lifesteal tank, a crowned wraith: his magic is phantom ink and blood red. Black wisps and spectral claws reach out,
// pale souls are torn out of his enemies and drain back into him, embers float off a ragged mantle and a crown of red flame.
// Soul Rend is the kit's payoff and is played for the [Dread] it tears out (godkingSoulRend, played with `count`): more Dread,
// a bigger soul, one wailing little ghost per stack, a bigger blood burst, a second shockwave, a darker frame and a longer hit-stop.
// Run: node tools/fx-art/godking.js   (writes data/fx-godking.js; the effects stay editable in FloofStudio's VFX Studio)
const fs = require("fs"), path = require("path");
const K = require("./water-kit");
const { arc, line, ring, at, merge, rnd, r1 } = K;
const CM = require("./common");
const { styleFor, motion, particles, effect, move, taper, starPts, puff } = CM;
const T = 1 / 12;
const D = (t, ...parts) => ({ t, parts: merge(...parts) });
const ms = t => r1(t * 1000) / 1000;

// ---- palettes: blood red, phantom ink, pale souls, embers ----
const PALS = {
  R: { dark: "#3b0b14", base: "#9a1b2c", light: "#dc4b5c", core: "#f6c0c4" },
  K: { dark: "#0d0910", base: "#2a1d30", light: "#5b4466", core: "#9e8aa8" },
  G: { dark: "#6e3446", base: "#e6cdd0", light: "#fbefed", core: "#fffaf5" },
  E: { dark: "#5a1206", base: "#cf3b22", light: "#f5884e", core: "#fde0b6" },
  I: { dark: "#1a0d16", base: "#1a0d16", light: "#1a0d16", core: "#24101c" },   // ink for the souls' eyes and mouths (core: drawn on top)
};
const mstyle = k => styleFor(PALS[k[0]] || PALS.R)(k);
const layer = (id, name, start, dur, anchor, drawings, brush = {}, extra = {}) => Object.assign({
  id, name, type: "shape", start, dur, anchor, transform: { scale: 1, alpha: 1 },
  shape: { shapes: toShapes(drawings), brush: Object.assign({ style: "gouache", size: 2.5, edge: 0.35, streaks: 0.5, seed: 3 }, brush) } }, extra);
const toShapes = d => K.toShapes(d, mstyle);
const INK = { size: 2.2, edge: 0.3, bites: 0.2, streaks: 0.45 };
const SHARP = { size: 2.4, edge: 0.25, bites: 0.12, streaks: 0.3 };

// ---- drawing helpers ----
// a phantom wisp: a wavy flame-tongue from (x, y) in direction deg (0 = up), len long, w wide; three tones (ink underside, body, pale crest)
const wisp = (key, x, y, len, w, deg, f, seed, pal = "K") => {
  const a = (deg - 90) * Math.PI / 180, ca = Math.cos(a), sa = Math.sin(a), nx = -sa, ny = ca, pts = [];
  for (let i = 0; i <= 8; i++) { const u = i / 8, wave = Math.sin(u * 5 + f * 1.3 + seed) * w * 0.55 * u;
    pts.push([r1(x + ca * len * u + nx * wave), r1(y + sa * len * u + ny * wave)]); }
  return { [`${pal}${key}.dark`]: taper(pts.map(p => [p[0] + 1.5, p[1] + 2]), w * 1.15, 0.25, seed),
    [`${pal}${key}.base`]: taper(pts, w, 0.25, seed + 1),
    [`${pal}${key}.light`]: taper(pts.slice(1, 6).map(p => [p[0] - 1, p[1] - 1]), w * 0.32, 0.4, seed + 2) };
};
// a soul: a pale ghost with a round head, a wavy tail (len long, swaying by sway) and hollow wailing eyes; turned by deg
const ghostPts = (r, L, sway) => {
  const head = Array.from({ length: 10 }, (_, i) => { const a = Math.PI + Math.PI * i / 9; return [Math.cos(a) * r, Math.sin(a) * r * 1.05, 0]; });
  return head.concat([[r * 0.95, r * 0.5, 0], [r * 0.7 + sway * 0.3, L * 0.45, 0], [r * 0.25 + sway * 0.75, L * 0.78, 0], [sway, L, 1],
    [-r * 0.2 + sway * 0.55, L * 0.62, 0], [-r * 0.75 + sway * 0.2, L * 0.36, 0], [-r * 0.95, r * 0.5, 0]]).map(p => [r1(p[0]), r1(p[1]), p[2]]);
};
const ghost = (key, x, y, r, L, sway, deg = 0, wail = 1) => {
  const g = ghostPts(r, L, sway);
  return {
    [`G${key}.dark`]: move(g.map(p => [p[0] * 1.05, p[1] * 1.04 + 2.5, p[2]]), x + 1.5, y, 1, deg),
    [`G${key}.base`]: move(g, x, y, 1, deg),
    [`G${key}.light`]: move(puff(r * 0.55, 4, key.length, 0.75), x - r * 0.3, y - r * 0.4, 1, deg),
    [`I${key}e0.core`]: move(at(ring(r * 0.2, { sq: 1.35, n: 8 }), -r * 0.38, -r * 0.12), x, y, 1, deg),
    [`I${key}e1.core`]: move(at(ring(r * 0.2, { sq: 1.35, n: 8 }), r * 0.38, -r * 0.12), x, y, 1, deg),
    [`I${key}m.core`]: move(at(ring(r * 0.17 * wail, { sq: 1.6, n: 8 }), 0, r * 0.42), x, y, 1, deg),
  };
};
// a spectral claw: three curved talon slashes raking across (from upper right to lower left), grown to share g (0..1) of their length
const claw = (key, x, y, s, g, seed) => {
  const out = {};
  [-1, 0, 1].forEach((i, n) => {
    const pts = line({ x0: 46 + i * 15, y0: -58 + i * 6, x1: -40 + i * 15, y1: 54 + i * 6, bend: 16, n: 10 }).slice(0, Math.max(2, Math.round(11 * g)));
    const p = pts.map(q => [r1(x + q[0] * s), r1(y + q[1] * s)]);
    out[`K${key}${n}.dark`] = taper(p.map(q => [q[0] + 2, q[1] + 2.5]), 8.5 * s, 0.35, seed + n);
    out[`R${key}${n}.base`] = taper(p, 6.5 * s, 0.35, seed + n + 3);
    out[`R${key}${n}.light`] = taper(p.slice(0, Math.max(2, p.length - 3)).map(q => [q[0] - 1.2, q[1] - 1]), 2.2 * s, 0.4, seed + n + 6);
  });
  return out;
};
// the claw marks breaking into slivers (frame a after the rake)
const clawBreak = (key, x, y, s, a, seed) => {
  const out = {};
  [-1, 0, 1].forEach((i, n) => {
    const pts = line({ x0: 46 + i * 15, y0: -58 + i * 6, x1: -40 + i * 15, y1: 54 + i * 6, bend: 16, n: 10 });
    for (let j = 0; j < 3; j++) { const k0 = j * 4, seg = pts.slice(k0, k0 + 3 - Math.min(2, a)), dy = a * a * 3 + a * 4;
      if (seg.length > 1 && a < 4) out[`R${key}${n}_${j}.base`] = taper(seg.map(q => [r1(x + q[0] * s + (j - 1) * a * 3), r1(y + q[1] * s + dy)]), (5.5 - a) * s, 0.4, seed + n * 3 + j); }
  });
  return out;
};
// impact pieces (painted stars, burst lines), in blood red unless said otherwise
const bloom = (key, x, y, n, r, k, deg, seed) => ({
  [`${key}.dark`]: move(starPts(n, r * 1.1, k * 0.95, deg + 6, seed + 1), x, y + r * 0.04),
  [`${key}.base`]: move(starPts(n, r, k, deg, seed), x, y),
  [`${key}.light`]: move(starPts(n, r * 0.66, k * 1.05, deg - 8, seed + 2), x, y),
  [`${key}.core`]: move(puff(r * 0.28, 5, seed + 3), x, y) });
const burstLines = (key, cx, cy, k, r0, r1v, w, seed) => Object.fromEntries(Array.from({ length: k }, (_, i) => {
  const a = (i / k * 360 + (rnd(seed, i, 1) - 0.5) * 20) * Math.PI / 180, j = 0.8 + rnd(seed, i, 2) * 0.4;
  return [`${key}.s${i}`, taper(line({ x0: cx + Math.cos(a) * r0 * j, y0: cy + Math.sin(a) * r0 * j * 0.85, x1: cx + Math.cos(a) * r1v * j, y1: cy + Math.sin(a) * r1v * j * 0.85, n: 6 }), w * (0.7 + rnd(seed, i, 3) * 0.6), 0.35, seed + i)];
}));
// a ring of tapered arcs (a shockwave), radius r, broken into `gaps` pieces as it widens
const shock = (key, x, y, r, w, sq, seed, pieces = 4) => Object.fromEntries(Array.from({ length: pieces }, (_, i) => {
  const a0 = i * 360 / pieces + 8 + rnd(seed, i, 1) * 10, a1 = (i + 1) * 360 / pieces - 8 - rnd(seed, i, 2) * 10;
  return [`${key}.s${i}`, taper(arc({ cx: x, cy: y, r, sq, a0, a1, n: 10 }), w, 0.5, seed + i)];
}));
// the anger mark of Provoke: four flaring pieces with their points toward the middle (the status icon's shape), scale s
const angerPiece = [[2, 17], [15, 16], [19, 19], [16, 15], [17, 2], [21, 0], [25, 3], [23, 18], [28, 28], [18, 23], [3, 25], [0, 21]];
const anger = (key, x, y, s, deg = 0) => {
  const out = {};
  [0, 90, 180, 270].forEach((a, i) => { const pts = angerPiece.map(([px, py], j) => [px - 32, py - 32, j % 4 === 3 || j === 8 ? 1 : 0]);
    const rotd = K.rot(pts, a);
    out[`R${key}${i}.dark`] = move(rotd.map(p => [p[0] + 1.2, p[1] + 1.6, p[2]]), x, y, s, deg);
    out[`E${key}${i}.base`] = move(rotd, x, y, s, deg);
    out[`E${key}${i}.light`] = move(rotd.map(p => [p[0] * 0.9, p[1] * 0.9, p[2]]).slice(0, 7), x - s, y - s, s * 0.95, deg); });
  return out;
};
// a crown of red flame: n tongues on a ring above (x, y), each flickering with the frame
const crown = (key, x, y, rx, f, k = 1) => {
  const out = {};
  for (let i = 0; i < 7; i++) { const a = Math.PI * (1.05 + 0.9 * i / 6), px = x + Math.cos(a) * rx, py = y + Math.sin(a) * rx * 0.3,
    h = (i === 3 ? 46 : i % 2 ? 30 : 38) * k * (0.85 + 0.3 * rnd(f, i, 1));
    Object.assign(out, wisp(`c${key}${i}`, r1(px), r1(py), h, 9 * k, (i - 3) * 7 + (rnd(f, i, 2) - 0.5) * 10, f, i * 3 + f, i % 2 ? "K" : "R"));
  }
  out[`R${key}band.base`] = taper(arc({ cx: x, cy: y + 4, r: rx * 1.05, sq: 0.3, a0: 10, a1: 170, n: 12 }), 7 * k, 0.5, 4);
  out[`R${key}band.dark`] = taper(arc({ cx: x, cy: y + 7, r: rx * 1.05, sq: 0.3, a0: 15, a1: 165, n: 12 }), 6 * k, 0.5, 5);
  return out;
};
// a blood drop / mote
const mote = (key, x, y, r, deg = 180) => ({ [`R${key}.dark`]: move(K.drop(0, 0, r * 1.1, deg, 1.5), x + 1, y + 1.5), [`R${key}.base`]: move(K.drop(0, 0, r, deg, 1.5), x, y),
  [`R${key}.light`]: move(K.drop(0, 0, r * 0.4, deg, 1.4), x - r * 0.25, y - r * 0.3) });

// ================= Grave Touch (basic): black wisps rise under the enemy, a phantom claw rakes through, a drop of blood drains back =================
const graveTouch = (() => {
  const IMP = 0.36, FLY = 0.42;
  const rise = Array.from({ length: 6 }, (_, f) => D(f * T, f < 5 ? merge(...[-30, -8, 14, 34].map((x, i) => wisp(`w${i}`, x, 74 - f * 4, [18, 40, 62, 70, 52][f] * (i % 2 ? 0.8 : 1), 8, (i - 1.5) * 8, f, i * 5))) : {}));
  const rake = [D(0, claw("c", 0, -6, 1, 0.35, 3)), D(T, claw("c", 0, -6, 1.05, 1, 3)), D(2 * T, claw("c", 0, -6, 1.05, 1, 3)),
    ...[0, 1, 2, 3].map(a => D((3 + a) * T, clawBreak("c", 0, -6, 1.05, a, 5))), D(7 * T, {})];
  const hit = [D(0, bloom("Rb", 0, -4, 9, 34, 0.42, -90, 3)), D(T, bloom("Rb", 0, -6, 11, 46, 0.36, -80, 5), burstLines("Kl", 0, -6, 10, 46, 70, 2.6, 4)), D(2 * T, bloom("Rb", 0, -6, 7, 20, 0.45, -70, 7)), D(3 * T, {})];
  const drain = Array.from({ length: 6 }, (_, f) => D(f * T, f < 5 ? merge(mote("d", 0, 0, 7 - f * 0.5, 180 + f * 12), wisp("t", 0, 6, 18 + f * 4, 5, 180, f, 3, "R")) : {}));
  return effect("Godking: Grave Touch (phantom claw, blood drains back)", ["godking", "dark", "claw", "basic", "painted"], 1.3, [
    layer("rise", "Black wisps rise", 0, 6 * T, { at: "target", depth: "behind" }, rise, { style: "dry", size: 2.2, seed: 4 }),
    layer("rake", "Phantom claw rakes", ms(IMP - T), 8 * T, { at: "target" }, rake, INK),
    layer("hit", "Blood star", IMP, 4 * T, { at: "target" }, hit, { size: 2.8, seed: 5 }),
    particles("ink", "Ink shards", IMP, 0.5, { at: "target" }, { count: 10, seed: 4, shape: "shard", colors: [PALS.K.base, PALS.K.light, PALS.R.base], dir: -90, spread: 260, speed: [140, 320], gravity: 500, drag: 1.4, life: [0.3, 0.5], size: [2.5, 5], spin: [-600, 600], highlight: 0 }),
    layer("drain", "A drop of blood drains back", ms(IMP + 2 * T), FLY + T, { at: "target", from: "caster", lob: 40 }, drain, SHARP, { keys: { travel: [[0, 1], [FLY, 0]] } }),
    motion("recoil", "Target recoil", IMP, 0.24, { kind: "recoil", who: "targets", amp: 9 }),
    motion("sip", "Godking drinks it in", ms(IMP + 2 * T + FLY), 0.2, { kind: "hop", who: "caster", amp: 4 }),
  ], [{ t: 0.01, type: "sound", name: "godkingTouchCast" }, { t: IMP, type: "impact" }, { t: IMP, type: "sound", name: "godkingTouchHit" }, { t: IMP, type: "hitstop", ms: 50 }, { t: ms(IMP + 0.02), type: "number" }]);
})();

// ================= Black Mantle: a ragged black mantle sweeps up around Godking, his eyes glint; every enemy flares with an anger mark =================
const mantle = (() => {
  const PEAK = 0.42, MARK = 0.6;
  // the mantle: two wing-like tatters of ink rising from behind his card and folding round it
  const tatter = (side, f) => {
    const s = side, h = [40, 96, 130, 140, 132, 120, 90, 50][f], spread = [30, 70, 92, 96, 88, 80, 70, 50][f], out = {};
    const edge = Array.from({ length: 9 }, (_, i) => { const u = i / 8, y = 70 - h * u, x = s * (spread * Math.sin(Math.PI * u * 0.9) + 20) + Math.sin(u * 9 + f) * 4 * s;
      return [r1(x), r1(y), i % 2]; });
    const inner = Array.from({ length: 9 }, (_, i) => { const u = 1 - i / 8; return [r1(s * (14 + 10 * Math.sin(Math.PI * u))), r1(70 - h * u * 0.92), 0]; });
    const rag = edge.map((p, i) => i % 2 && i < 8 ? [r1(p[0] + s * 9), r1(p[1] + 6), 1] : p);
    out[`Km${side > 0 ? "r" : "l"}.dark`] = rag.concat(inner).map(p => [p[0] + s * 3, p[1] + 3, p[2]]);
    out[`Km${side > 0 ? "r" : "l"}.base`] = rag.concat(inner);
    out[`Km${side > 0 ? "r" : "l"}.light`] = edge.slice(2, 7).map(p => [r1(p[0] - s * 4), r1(p[1] + 4), 0]).concat(inner.slice(3, 6).map(p => [r1(p[0] + s * 8), p[1], 0]));
    return out;
  };
  const cloak = Array.from({ length: 9 }, (_, f) => D(f * T, f < 8 ? merge(tatter(1, f), tatter(-1, f)) : {}));
  const eyes = [D(0, {}), D(PEAK - 0.08, ...[-14, 14].map((x, i) => bloom(`Re${i}`, x, -40, 4, 7, 0.3, 0, i))), D(PEAK, ...[-14, 14].map((x, i) => bloom(`Re${i}`, x, -40, 4, 12, 0.22, 0, i))),
    D(PEAK + T, ...[-14, 14].map((x, i) => bloom(`Re${i}`, x, -40, 4, 8, 0.3, 0, i))), D(PEAK + 3 * T, {})];
  const embers = Array.from({ length: 10 }, (_, f) => D(f * T, f < 9 ? merge(...[[-60, 40], [52, 30], [-34, 0], [40, -10], [-6, 20]].map(([x, y], i) => mote(`m${i}`, r1(x + Math.sin(f + i) * 6), y - f * 11 - i * 3, 3.5 - f * 0.25, 0))) : {}));
  const mark = [D(0, anger("a", 0, -84, 0.45)), D(T, anger("a", 0, -86, 1.05)), D(2 * T, anger("a", 0, -86, 0.9)), D(3 * T, anger("a", 0, -86, 0.95)), D(5 * T, anger("a", 0, -86, 0.9, 6)),
    D(7 * T, anger("a", 0, -88, 0.92, -6)), D(9 * T, anger("a", 0, -90, 0.7)), D(10 * T, {})];
  return effect("Godking: Black Mantle (mantle, Provoke on every enemy)", ["godking", "dark", "mantle", "skill", "painted"], 1.7, [
    layer("cloak", "The mantle rises", 0.04, 9 * T, { at: "caster", depth: "behind" }, cloak, INK),
    layer("eyes", "His eyes glint", 0, PEAK + 3 * T, { at: "caster" }, eyes, SHARP),
    layer("embers", "Embers float off", 0.2, 10 * T, { at: "caster" }, embers, SHARP),
    motion("rise", "Godking rises", 0.04, 0.4, { kind: "hop", who: "caster", amp: 7 }),
    layer("mark", "Anger mark (Provoke)", MARK, 10 * T, { at: "each" }, mark, { size: 2.4, edge: 0.25, bites: 0.1, streaks: 0.3, seed: 6 }),
    motion("jolt", "Enemies bristle", MARK, 0.22, { kind: "shake", who: "targets", amp: 4, freq: 30, seed: 3 }),
  ], [{ t: 0.01, type: "sound", name: "godkingMantleSwirl" }, { t: MARK, type: "impact" }, { t: MARK, type: "sound", name: "godkingProvoke" }]);
})();

// ================= Soul Rend: a claw plunges in, the soul is torn out (bigger with each Dread), flies to Godking and he devours it =================
// One effect for every [Dread] count (0 to 9 with the Gauntlet's Hollow Throne): the battle plays it with { count } and layers with minCount / maxCount fit the tier.
const soulRend = (() => {
  const IMP = 0.5, RIP = ms(IMP + 3 * T), FLY = 0.4, EAT = ms(RIP + 4 * T + FLY);
  const tiers = [[0, 1, 1], [2, 4, 1.3], [5, 99, 1.65]];   // count range, size
  const plunge = [D(0, claw("p", 0, -60, 0.9, 0.4, 7)), D(T, claw("p", 0, -30, 1, 0.8, 7)), D(2 * T, claw("p", 0, -6, 1.1, 1, 7)), D(3 * T, claw("p", 0, 0, 1.1, 1, 7)), D(4 * T, {})];
  const gather = Array.from({ length: 6 }, (_, f) => D(f * T, f < 5 ? merge(...[0, 1, 2, 3, 4, 5].map(i => { const a = i * 60 + f * 14, r = 110 - f * 18;
    return wisp(`g${i}`, r1(Math.cos(a * Math.PI / 180) * r), r1(Math.sin(a * Math.PI / 180) * r * 0.8), 26, 7, a - 90 + 180, f, i); })) : {}));
  const layers = [], markers = [];
  tiers.forEach(([lo, hi, k], ti) => {
    const fit = { minCount: lo, maxCount: hi };
    // the soul is pulled out of the card: stretched with its tail still inside, then it snaps free
    const rip = [D(0, ghost(`s${ti}`, 0, -10, 14 * k, 30 * k, 0, 0, 0.6)), D(T, ghost(`s${ti}`, 0, -34 * k, 18 * k, 64 * k, 4, 0, 1)),
      D(2 * T, ghost(`s${ti}`, 0, -58 * k, 21 * k, 86 * k, -6, 0, 1.3), merge(...[0, 1, 2].map(i => wisp(`t${i}`, -14 + i * 14, 30, 50 * k, 5, (i - 1) * 12, 2, i, "K")))),
      D(3 * T, ghost(`s${ti}`, 0, -76 * k, 20 * k, 52 * k, 8, 0, 1.4), merge(...[0, 1, 2].map(i => wisp(`t${i}`, -14 + i * 14, 8 - 30 * k, 22, 4, (i - 1) * 30, 3, i, "K")))),
      D(4 * T, {})];
    const hit = [D(0, bloom("Rb", 0, -10, 10, 40 * k, 0.4, -90, 3), burstLines("Kl", 0, -10, 12, 46 * k, 76 * k, 3, 4)),
      D(T, bloom("Rb", 0, -14, 12, 56 * k, 0.34, -80, 5), burstLines("Kl", 0, -10, 12, 66 * k, 104 * k, 2.4, 6)),
      D(2 * T, bloom("Rb", 0, -14, 8, 30 * k, 0.45, -70, 7)), D(3 * T, {})];
    const flight = Array.from({ length: 6 }, (_, f) => D(f * T, f < 5 ? merge(wisp(`ft${ti}`, 0, -10 * k, 44 * k, 9 * k, 0, f, 2, "K"), ghost(`f${ti}`, 0, 0, (20 - f * 2.2) * k, (40 - f * 3) * k, Math.sin(f) * 8, 180, 1.4)) : {}));
    const eat = [D(0, bloom("Re", 0, -10, 9, 34 * k, 0.4, -90, 9)), D(T, bloom("Re", 0, -12, 11, 48 * k, 0.34, -80, 10), shock("Ks", 0, 20, 50 * k, 5, 0.35, 4)),
      D(2 * T, bloom("Re", 0, -12, 8, 24 * k, 0.45, -70, 11), shock("Ks", 0, 20, 80 * k, 3.5, 0.35, 5)), D(3 * T, shock("Ks", 0, 20, 100 * k, 2, 0.35, 6, 6)), D(4 * T, {})];
    layers.push(
      Object.assign(layer(`rip${ti}`, `The soul is torn out (${lo}-${hi} Dread)`, IMP, 4 * T, { at: "target" }, rip, { size: 2.6, seed: 4 + ti }), fit),
      Object.assign(layer(`hit${ti}`, `Blood burst (${lo}-${hi})`, IMP, 4 * T, { at: "target" }, hit, { size: 3 + ti * 0.4, seed: 5 }), fit),
      Object.assign(layer(`fly${ti}`, `The soul flies to Godking (${lo}-${hi})`, RIP, FLY + T, { at: "target", from: "caster", lob: 70 }, flight, INK, { keys: { travel: [[0, 1], [FLY, 0]] } }), fit),
      Object.assign(layer(`eat${ti}`, `He devours it (${lo}-${hi})`, EAT, 5 * T, { at: "caster" }, eat, { size: 3, seed: 6 }), fit),
      Object.assign(motion(`recoil${ti}`, "Target recoil", IMP, 0.3 + ti * 0.06, { kind: "recoil", who: "targets", amp: 10 + ti * 6 }), fit),
      Object.assign(motion(`shake${ti}`, "Camera shake", IMP, 0.2 + ti * 0.1, { kind: "shake", who: "camera", amp: 4 + ti * 4, freq: 24, seed: 3 }), fit),
      Object.assign(motion(`gulp${ti}`, "Godking swells", EAT, 0.3, { kind: "hop", who: "caster", amp: 5 + ti * 3 }), fit));
    markers.push(Object.assign({ t: IMP, type: "sound", name: ti === 2 ? "godkingRendHitBig" : "godkingRendHit" }, fit), Object.assign({ t: IMP, type: "hitstop", ms: 70 + ti * 20 }, fit));
  });
  // one little wailing ghost torn out for each [Dread] (they spiral up and dive into Godking with the soul)
  for (let i = 1; i <= 9; i++) {
    const a0 = -90 + (i - 4) * 28;
    const spiral = Array.from({ length: 8 }, (_, f) => { const a = (a0 + f * 22) * Math.PI / 180, r = 30 + f * 11;
      return D(f * T, f < 7 ? ghost(`d${i}`, r1(Math.cos(a) * r), r1(Math.sin(a) * r * 0.8 - 20), 9 + Math.min(f, 3) * 1.3, 20 + f * 2, Math.sin(f + i) * 5, (a0 + 90) * 0.4, 1.2) : {}); });
    const dive = Array.from({ length: 6 }, (_, f) => D(f * T, f < 5 ? ghost(`v${i}`, (i - 4) * 9, (i % 2) * 12, 11 - f, 24, 4, 180, 1.3) : {}));
    layers.push(Object.assign(layer(`dread${i}`, `Dread ghost ${i}`, ms(IMP + T + (i - 1) * 0.025), 8 * T, { at: "target" }, spiral, SHARP), { minCount: i }),
      Object.assign(layer(`dive${i}`, `Dread ghost ${i} flies over`, ms(RIP + (i - 1) * 0.035), FLY + T, { at: "target", from: "caster", lob: 50 + i * 14 }, dive, SHARP, { keys: { travel: [[0, 1], [FLY, 0]] } }), { minCount: i }));
  }
  return effect("Godking: Soul Rend (the soul is torn out; played per Dread)", ["godking", "dark", "soul", "skill", "painted"], 2.1, [
    { id: "dark", name: "The frame darkens (4+ Dread)", type: "flash", start: ms(IMP - 0.04), dur: 0.5, anchor: { at: "field" }, transform: { scale: 1, alpha: 0.34 }, flash: { shape: "tint", color: "#1a0610" }, minCount: 4 },
    layer("gather", "Wisps gather", 0, 6 * T, { at: "target" }, gather, { style: "dry", size: 2, seed: 2 }),
    layer("plunge", "A claw plunges in", ms(IMP - 3 * T), 5 * T, { at: "target" }, plunge, INK),
    ...layers,
    particles("blood", "Blood drops", IMP, 0.6, { at: "target", oy: -10 }, { count: 14, seed: 6, shape: "drop", colors: [PALS.R.base, PALS.R.light, PALS.R.dark], dir: -90, spread: 300, speed: [160, 380], gravity: 900, drag: 0.8, life: [0.35, 0.6], size: [3, 6], highlight: 0 }),
    Object.assign(particles("blood2", "More blood (5+ Dread)", IMP, 0.7, { at: "target", oy: -10 }, { count: 22, seed: 8, shape: "drop", colors: [PALS.R.base, PALS.R.light, PALS.E.base], dir: -90, spread: 360, speed: [220, 520], gravity: 900, drag: 0.8, life: [0.4, 0.7], size: [3, 7], highlight: 0 }), { minCount: 5 }),
  ], [{ t: 0.01, type: "sound", name: "godkingRendCast" }, { t: IMP, type: "impact" }, ...markers, { t: EAT, type: "sound", name: "godkingDevour" }, { t: ms(IMP + 0.02), type: "number" }]);
})();

// ================= Feast of Sorrows (ultimate): the field goes blood-dark, a crown of red flame, every enemy's soul is pulled up and drained into him =================
const feast = (() => {
  const IMP = 1.05, FLY = 0.45, EAT = ms(IMP + 3 * T + FLY);
  const crownD = Array.from({ length: 20 }, (_, f) => D(f * T, f < 19 ? crown("k", 0, -98, 44, f, f < 2 ? 0.5 + f * 0.25 : f > 16 ? 0.6 : 1) : {}));
  const pull = [D(0, ghost("s", 0, -20, 14, 40, 0, 0, 0.8)), D(T, ghost("s", 0, -46, 18, 70, -5, 0, 1.2)), D(2 * T, ghost("s", 0, -70, 18, 52, 6, 0, 1.4)), D(3 * T, {})];
  const hit = [D(0, bloom("Rb", 0, -8, 10, 46, 0.4, -90, 3), burstLines("Kl", 0, -8, 12, 52, 86, 3, 4)), D(T, bloom("Rb", 0, -10, 12, 62, 0.34, -80, 5)), D(2 * T, bloom("Rb", 0, -10, 8, 30, 0.45, -70, 7)), D(3 * T, {})];
  const flight = Array.from({ length: 7 }, (_, f) => D(f * T, f < 6 ? merge(wisp("ft", 0, -8, 40, 8, 0, f, 2, "R"), ghost("f", 0, 0, 15 - f, 34 - f * 2, Math.sin(f) * 6, 180, 1.3)) : {}));
  const pulse = [D(0, bloom("Re", 0, -20, 12, 60, 0.36, -90, 9), CM.groundRing("Rg", 66, 60, 8, 3)), D(T, bloom("Re", 0, -24, 14, 84, 0.3, -80, 10), CM.groundRing("Rg", 66, 110, 7, 4)),
    D(2 * T, bloom("Re", 0, -24, 9, 40, 0.45, -70, 11), CM.groundRing("Rg", 66, 160, 5, 5)), D(3 * T, CM.groundRing("Rg", 66, 200, 3, 6, 18)), D(4 * T, {})];
  const motes = Array.from({ length: 14 }, (_, f) => D(f * T, f < 13 ? merge(...[[-70, 50], [64, 40], [-40, 10], [50, -4], [-10, 30], [20, 56]].map(([x, y], i) => mote(`u${i}`, r1(x + Math.sin(f * 0.8 + i) * 8), y - f * 9 - i * 4, 4 - f * 0.22, 0))) : {}));
  return effect("Godking: Feast of Sorrows (crown, souls drained, Communion)", ["godking", "dark", "feast", "ultimate", "painted"], 2.8, [
    { id: "dark", name: "The field goes blood-dark", type: "flash", start: 0.02, dur: 2.0, anchor: { at: "field" }, transform: { scale: 1, alpha: 0.4 }, flash: { shape: "tint", color: "#1c0509" } },
    layer("crown", "A crown of red flame", 0.05, 20 * T, { at: "caster" }, crownD, { size: 2.4, edge: 0.3, seed: 5 }),
    motion("rise", "Godking rises", 0.05, 0.6, { kind: "hop", who: "caster", amp: 10 }),
    layer("pull", "Every soul is pulled up", ms(IMP - T), 4 * T, { at: "each" }, pull, { size: 2.6, seed: 4 }),
    layer("hit", "Blood bursts", IMP, 4 * T, { at: "each" }, hit, { size: 3.2, seed: 6 }),
    layer("fly", "The souls fly to him", ms(IMP + 3 * T), FLY + T, { at: "each", from: "caster", lob: 90 }, flight, INK, { keys: { travel: [[0, 1], [FLY, 0]] } }),
    layer("pulse", "Communion: a pulse of red", EAT, 5 * T, { at: "caster" }, pulse, { size: 3.2, seed: 7 }),
    layer("motes", "Blood motes rise", EAT, 14 * T, { at: "caster" }, motes, SHARP),
    particles("ash", "Ink ash", IMP, 0.8, { at: "each" }, { count: 12, seed: 3, shape: "shard", colors: [PALS.K.base, PALS.K.light, PALS.R.dark], dir: -90, spread: 200, speed: [80, 220], gravity: -120, drag: 1.5, life: [0.5, 0.8], size: [2.5, 5], spin: [-400, 400], highlight: 0 }),
    motion("recoil", "Targets recoil", IMP, 0.32, { kind: "recoil", who: "targets", amp: 12 }),
    motion("shake", "Camera shake", IMP, 0.36, { kind: "shake", who: "camera", amp: 8, freq: 22, seed: 4 }),
    motion("gulp", "Godking swells", EAT, 0.36, { kind: "hop", who: "caster", amp: 9 }),
  ], [{ t: 0.01, type: "sound", name: "godkingFeastCall" }, { t: IMP, type: "impact" }, { t: IMP, type: "sound", name: "godkingFeastHit" }, { t: IMP, type: "hitstop", ms: 90 },
    { t: EAT, type: "sound", name: "godkingDevour" }, { t: ms(IMP + 0.02), type: "number" }]);
})();

const out = { godkingGraveTouch: graveTouch, godkingMantle: mantle, godkingSoulRend: soulRend, godkingFeast: feast };
module.exports = { out };
if (require.main === module) {
  const body = Object.entries(out).map(([id, def]) => `  ${id}: ${JSON.stringify(def)},`).join("\n");
  const file = path.join(__dirname, "../../data/fx-godking.js");
  fs.writeFileSync(file, `// Godking's kit, drawn by tools/fx-art/godking.js (run it again after changing the drawings). Format: js/fx-core.js.
// Edits made in FloofStudio's VFX Studio are saved to data/dev-overrides.js and win over this file.
// godkingSoulRend is played with { count: the [Dread] it tears out } (layers with minCount / maxCount fit that count).
Object.assign(FG.VFX.fx, {\n${body}\n});
`);
  console.log("wrote", file, Object.keys(out).join(", "), (fs.statSync(file).size / 1024).toFixed(0) + " KB");
}
