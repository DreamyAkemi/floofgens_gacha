// Draws Soloko's kit as VFX library effects (data/fx-soloko.js), in the painterly cel-shaded style of docs/VFX_STYLE.md.
// Soloko is a Thunder tank, a mafia boss who loves gambling and money: a baseball bat, a fat gold chain, casino chips, a roulette
// wheel, and for his [Lucky Seven] payout (Jackpot) a finger snap and a rain of gold coins bouncing over the whole enemy board.
// His Thunder is bling and static, not sorcery: little yellow sparks crackle off the gold.
// Run: node tools/fx-art/soloko.js   (writes data/fx-soloko.js; the effects stay editable in FloofStudio's VFX Studio)
const fs = require("fs"), path = require("path");
const K = require("./water-kit");
const { line, ring, at, merge, rnd, r1 } = K;
const CM = require("./common");
const { styleFor, motion, particles, effect, wob, move, taper, starPts, puff } = CM;
const T = 1 / 12;
const D = (t, ...parts) => ({ t, parts: merge(...parts) });
const ms = t => r1(t * 1000) / 1000;

// ---- palettes: gold, casino red, felt green, chip white, the bat's wood, thunder yellow, his plum feathers, ink ----
const PALS = {
  G: { dark: "#6a3c0c", base: "#d99a22", light: "#f8d66e", core: "#fff8dc" },
  R: { dark: "#4f0e10", base: "#b52628", light: "#e8735f", core: "#f8cfc3" },
  N: { dark: "#0d3a24", base: "#1f7f4c", light: "#63be86", core: "#d2f0dc" },
  W: { dark: "#8a8172", base: "#ece5d6", light: "#fbf8f0", core: "#ffffff" },
  B: { dark: "#4a2a12", base: "#a8713d", light: "#dcac74", core: "#f3dcbc" },
  Z: { dark: "#7a5410", base: "#f5cf2e", light: "#fff3a0", core: "#ffffff" },
  P: { dark: "#2a1844", base: "#6c3f9e", light: "#ad86d8", core: "#e6d8f5" },
  K: { dark: "#120d10", base: "#241a20", light: "#4c3c44", core: "#9a8a90" },
};
const mstyle = k => styleFor(PALS[k[0]] || PALS.G)(k);
const layer = (id, name, start, dur, anchor, drawings, brush = {}, extra = {}) => Object.assign({
  id, name, type: "shape", start, dur, anchor, transform: { scale: 1, alpha: 1 },
  shape: { shapes: K.toShapes(drawings, mstyle), brush: Object.assign({ style: "gouache", size: 2.4, edge: 0.32, streaks: 0.45, seed: 3 }, brush) } }, extra);
const CRISP = { size: 1.8, edge: 0.25, bites: 0.1, streaks: 0.3 };
const sx = (pts, k) => pts.map(p => [r1(p[0] * k), p[1], p[2] || 0]);

// ---- pieces ----
// a gold coin turned by `ph` (0 face on, 0.5 edge on): rim, face, a fleur-de-lis-ish emboss, a glint
const coin = (key, x, y, r, ph = 0, deg = 0) => {
  const k = Math.max(0.14, Math.abs(Math.cos(ph * Math.PI)));
  const out = { [`G${key}.dark`]: move(sx(ring(r, { n: 14 }), k + 0.1), x + r * 0.12, y + r * 0.16, 1, deg), [`G${key}.base`]: move(sx(ring(r, { n: 14 }), k), x, y, 1, deg) };
  if (k > 0.4) {
    out[`G${key}f.light`] = move(sx(ring(r * 0.72, { n: 12 }), k), x, y, 1, deg);
    out[`G${key}e.base`] = move(sx([[0, -r * 0.5, 1], [r * 0.2, -r * 0.1, 0], [r * 0.42, r * 0.05, 1], [r * 0.12, r * 0.12, 0], [0, r * 0.45, 1], [-r * 0.12, r * 0.12, 0], [-r * 0.42, r * 0.05, 1], [-r * 0.2, -r * 0.1, 0]], k), x, y, 1, deg);
    out[`G${key}g.core`] = move(sx([[-r * 0.62, -r * 0.2, 1], [-r * 0.38, -r * 0.62, 1], [-r * 0.26, -r * 0.5, 1], [-r * 0.5, -r * 0.1, 1]], k), x, y, 1, deg);
  }
  return out;
};
// a casino chip (palette letter c: R red, N green, K black) with white edge notches, seen at a tilt `sq`
const chip = (key, c, x, y, r, sq = 1, deg = 0) => {
  const out = { [`${c}${key}.dark`]: move(ring(r, { sq, n: 16 }), x + 1, y + r * 0.22 * sq + 1.5, 1, deg), [`${c}${key}.base`]: move(ring(r, { sq, n: 16 }), x, y, 1, deg),
    [`${c}${key}i.light`]: move(ring(r * 0.6, { sq, n: 12 }), x, y, 1, deg) };
  for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2, cx = Math.cos(a) * r * 0.82, cy = Math.sin(a) * r * 0.82 * sq, w = r * 0.17;
    out[`W${key}n${i}.base`] = move([[cx - w, cy - w * sq, 1], [cx + w, cy - w * sq, 1], [cx + w, cy + w * sq, 1], [cx - w, cy + w * sq, 1]], x, y, 1, deg); }
  out[`W${key}c.core`] = move(ring(r * 0.3, { sq, n: 10 }), x, y, 1, deg);
  return out;
};
// a lightning zigzag from (x0, y0) to (x1, y1)
const bolt = (key, x0, y0, x1, y1, seed, w = 2.6, segs = 5) => {
  const pts = [];
  for (let i = 0; i <= segs; i++) { const u = i / segs, j = i && i < segs ? (rnd(seed, i, 1) - 0.5) * 16 : 0, dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy) || 1;
    pts.push([r1(x0 + dx * u - dy / L * j), r1(y0 + dy * u + dx / L * j)]); }
  return { [`Z${key}.s0`]: taper(pts, w, 0.5, seed), [`Z${key}.s0l`]: taper(pts, w * 0.42, 0.5, seed + 1) };
};
// a few sparks crackling around (cx, cy) within radius r, different every frame f
const crackle = (key, cx, cy, r, f, seed, n = 3, w = 2.2) => {
  const out = {};
  for (let i = 0; i < n; i++) { const a = rnd(seed + f, i, 1) * Math.PI * 2, d = r * (0.5 + rnd(seed + f, i, 2) * 0.5), L = 12 + rnd(seed + f, i, 3) * 14;
    const x0 = cx + Math.cos(a) * d, y0 = cy + Math.sin(a) * d * 0.8;
    Object.assign(out, bolt(`${key}${i}`, x0, y0, x0 + Math.cos(a + 0.7) * L, y0 + Math.sin(a + 0.7) * L, seed * 13 + f * 7 + i, w, 3)); }
  return out;
};
const bloom = (key, x, y, n, r, k, deg, seed) => ({
  [`${key}.dark`]: move(starPts(n, r * 1.1, k * 0.95, deg + 6, seed + 1), x, y + r * 0.04),
  [`${key}.base`]: move(starPts(n, r, k, deg, seed), x, y),
  [`${key}.light`]: move(starPts(n, r * 0.66, k * 1.05, deg - 8, seed + 2), x, y),
  [`${key}.core`]: move(puff(r * 0.28, 5, seed + 3), x, y) });
const burstLines = (key, cx, cy, k, r0, r1v, w, seed) => Object.fromEntries(Array.from({ length: k }, (_, i) => {
  const a = (i / k * 360 + (rnd(seed, i, 1) - 0.5) * 20) * Math.PI / 180, j = 0.8 + rnd(seed, i, 2) * 0.4;
  return [`${key}.s${i}`, taper(line({ x0: cx + Math.cos(a) * r0 * j, y0: cy + Math.sin(a) * r0 * j * 0.85, x1: cx + Math.cos(a) * r1v * j, y1: cy + Math.sin(a) * r1v * j * 0.85, n: 6 }), w * (0.7 + rnd(seed, i, 3) * 0.6), 0.35, seed + i)];
}));
// a four-point twinkle (bling)
const twinkle = (key, x, y, r, deg = 0, seed = 1) => ({ [`${key}.base`]: move(starPts(4, r, 0.22, deg - 90, seed), x, y), [`${key}.core`]: move(starPts(4, r * 0.5, 0.25, deg - 45, seed + 1), x, y) });
// the baseball bat: handle at (0,0), barrel along +x for `len`, turned by deg
const bat = (key, x, y, len, deg, s = 1) => {
  const prof = [[0, 2.6], [0.08, 3.4], [0.12, 2.6], [0.4, 3.2], [0.75, 6.8], [0.94, 7.6], [1, 6.2]];
  const top = prof.map(([u, w]) => [u * len, -w, 1]), bot = prof.slice().reverse().map(([u, w]) => [u * len, w, 1]);
  const body = [...top, ...bot];
  return { [`B${key}.dark`]: move(body.map(p => [p[0] + 1, p[1] + 2, 1]), x, y, s, deg), [`B${key}.base`]: move(body, x, y, s, deg),
    [`B${key}l.light`]: move([[len * 0.42, -2.4, 1], [len * 0.92, -5.8, 1], [len * 0.92, -2.6, 1], [len * 0.45, -0.6, 1]], x, y, s, deg),
    [`K${key}t.base`]: move([[len * 0.12, -2.9, 1], [len * 0.34, -3.1, 1], [len * 0.34, 3.1, 1], [len * 0.12, 2.9, 1]], x, y, s, deg) };
};
// a swing smear: a curved wedge of motion along an arc of radius r from a0 to a1 (degrees), width w
const smear = (key, cx, cy, r, a0, a1, w, seed, pal = "W") => {
  const pts = Array.from({ length: 9 }, (_, i) => { const a = (a0 + (a1 - a0) * i / 8) * Math.PI / 180; return [r1(cx + Math.cos(a) * r), r1(cy + Math.sin(a) * r)]; });
  return { [`${pal}${key}.s0`]: taper(pts, w, 0.85, seed), [`${pal}${key}.s0l`]: taper(pts, w * 0.45, 0.85, seed + 1) };
};
// the gold chain: oval links laid along points pts, alternating face-on and edge-on
const chain = (key, pts, s = 1) => {
  const out = {};
  for (let i = 0; i < pts.length - 1; i++) {
    const [x0, y0] = pts[i], [x1, y1] = pts[i + 1], deg = Math.atan2(y1 - y0, x1 - x0) * 180 / Math.PI, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, L = Math.hypot(x1 - x0, y1 - y0) * 0.62 * s;
    const face = i % 2 === 0;
    out[`G${key}${i}.dark`] = move(ring(L, { sq: face ? 0.55 : 0.22, n: 12 }), cx + 1, cy + 1.5, 1, deg);
    out[`G${key}${i}.base`] = move(ring(L, { sq: face ? 0.55 : 0.22, n: 12 }), cx, cy, 1, deg);
    if (face) { out[`K${key}${i}h.base`] = move(ring(L * 0.55, { sq: 0.32, n: 10 }), cx, cy, 1, deg); out[`G${key}${i}g.core`] = move([[-L * 0.5, -L * 0.36, 1], [L * 0.1, -L * 0.5, 1], [L * 0.1, -L * 0.36, 1], [-L * 0.4, -L * 0.24, 1]], cx, cy, 1, deg); }
  }
  return out;
};
// a "7": thick top bar and diagonal, gold with a red face
const seven = (key, x, y, s, lit = 1) => {
  const P = [[-9, -12, 1], [9, -12, 1], [9, -7, 1], [0, 12, 1], [-6, 12, 1], [2.5, -6.5, 1], [-9, -6.5, 1]];
  const out = { [`G${key}.dark`]: move(P.map(p => [p[0] * 1.18 + 1, p[1] * 1.14 + 1.5, 1]), x, y, s), [`G${key}.base`]: move(P.map(p => [p[0] * 1.12, p[1] * 1.1, 1]), x, y, s) };
  out[`${lit ? "R" : "K"}${key}f.base`] = move(P, x, y, s * 0.82);
  if (lit) out[`R${key}f.light`] = move([[-7, -10, 1], [5, -10, 1], [4.5, -8.5, 1], [-7, -8.5, 1]], x, y, s * 0.82);
  return out;
};
// the roulette wheel: 18 wedges (red / black, one green), gold rim and hub, turned by deg, squashed by sq (a little tilt)
const wheel = (key, x, y, r, deg, sq = 0.62, ball = null) => {
  const out = {}, n = 18;
  out[`G${key}rim.dark`] = move(ring(r * 1.14, { sq, n: 28 }), x + 2, y + 4, 1);
  out[`G${key}rim.base`] = move(ring(r * 1.1, { sq, n: 28 }), x, y, 1);
  out[`G${key}rim.light`] = move(ring(r * 1.1, { sq, n: 28 }).filter((p, i) => i > 15 && i < 26).concat([[r * 0.3, -r * 0.9 * sq], [-r * 0.6, -r * 0.8 * sq]]), x, y, 1);
  for (let i = 0; i < n; i++) {
    const a0 = (deg + i * 360 / n) * Math.PI / 180, a1 = (deg + (i + 1) * 360 / n) * Math.PI / 180, c = i === 0 ? "N" : i % 2 ? "R" : "K";
    const pts = [[0, 0, 1]]; for (let j = 0; j <= 3; j++) { const a = a0 + (a1 - a0) * j / 3; pts.push([r1(Math.cos(a) * r), r1(Math.sin(a) * r * sq), j === 0 || j === 3 ? 1 : 0]); }
    out[`${c}${key}w${i}.base`] = move(pts, x, y, 1);
  }
  out[`W${key}ring.light`] = move(ring(r * 0.46, { sq, n: 18 }), x, y, 1);
  out[`G${key}hub.base`] = move(ring(r * 0.34, { sq, n: 16 }), x, y, 1);
  out[`G${key}hub.light`] = move(ring(r * 0.18, { sq, n: 12 }), x - r * 0.05, y - r * 0.05 * sq, 1);
  for (let i = 0; i < 4; i++) { const a = (deg * 1.0 + i * 90) * Math.PI / 180; out[`G${key}sp${i}.core`] = taper([[r1(x + Math.cos(a) * r * 0.2), r1(y + Math.sin(a) * r * 0.2 * sq)], [r1(x + Math.cos(a) * r * 0.44), r1(y + Math.sin(a) * r * 0.44 * sq)]], 1.6, 0.5, i); }
  if (ball !== null) { const a = ball * Math.PI / 180, bx = x + Math.cos(a) * r * 0.82, by = y + Math.sin(a) * r * 0.82 * sq;
    out[`W${key}ball.dark`] = move(ring(5.2, { n: 10 }), bx + 0.8, by + 1.2, 1); out[`W${key}ball.base`] = move(ring(4.8, { n: 10 }), bx, by, 1); out[`W${key}ball.core`] = move(ring(1.8, { n: 8 }), bx - 1.4, by - 1.4, 1); }
  return out;
};

// ================= Batter Up (basic): a wind-up and a big bat swing, CRACK, sparks off the bat =================
const batter = (() => {
  const IMP = 0.3;
  // the bat swings from up-left down across the card on twos (pivot left of the target)
  const swing = [
    D(0, bat("b", -78, -40, 92, -70, 1)),
    D(T, bat("b", -78, -30, 96, -40, 1.05), smear("m", -78, -30, 84, -78, -40, 10, 2)),
    D(2 * T, bat("b", -76, -20, 100, -6, 1.1), smear("m", -76, -20, 90, -60, -6, 16, 3)),
    D(3 * T, bat("b", -74, -14, 100, 10, 1.1), smear("m", -76, -18, 92, -40, 10, 12, 4)),
    D(4 * T, bat("b", -72, -8, 96, 34, 1.05), smear("m", -72, -10, 88, 0, 34, 7, 5)),
    D(5 * T, bat("b", -70, -4, 92, 52, 1)),
    D(6 * T, {}),
  ];
  const hit = [
    D(0, bloom("Gb", 12, -14, 9, 40, 0.42, -90, 3), burstLines("Ze", 12, -14, 10, 44, 66, 2.6, 4), crackle("z", 12, -14, 40, 0, 2)),
    D(T, bloom("Gb", 12, -16, 11, 50, 0.36, -80, 5), burstLines("Ze", 12, -14, 10, 58, 84, 2, 6), crackle("z", 12, -14, 52, 1, 2)),
    D(2 * T, bloom("Gb", 12, -16, 7, 22, 0.45, -70, 7), crackle("z", 12, -14, 56, 2, 2, 2)),
    D(3 * T, {}),
  ];
  return effect("Soloko: Batter Up (bat swing, CRACK)", ["soloko", "thunder", "bat", "basic", "painted"], 1.05, [
    motion("lunge", "Soloko steps in", 0, 0.32, { kind: "lunge", who: "caster", amp: 14 }),
    layer("bat", "The swing", ms(IMP - 3 * T), 7 * T, { at: "target" }, swing, CRISP),
    layer("crack", "CRACK", IMP, 4 * T, { at: "target" }, hit, { size: 3, seed: 5 }),
    particles("sparks", "Static sparks", IMP, 0.45, { at: "target", ox: 12, oy: -14 }, { count: 10, seed: 4, shape: "shard", colors: [PALS.Z.light, PALS.Z.base, PALS.G.light], dir: 0, spread: 220, speed: [160, 360], gravity: 500, drag: 1.3, life: [0.2, 0.4], size: [2, 4], spin: [-700, 700], highlight: 0.3 }),
    motion("recoil", "Target recoil", IMP, 0.26, { kind: "recoil", who: "targets", amp: 11 }),
    motion("shake", "Camera shake", IMP, 0.14, { kind: "shake", who: "camera", amp: 3, freq: 26, seed: 2 }),
  ], [{ t: 0.01, type: "sound", name: "solokoBatSwing" }, { t: IMP, type: "impact" }, { t: IMP, type: "sound", name: "solokoBatHit" }, { t: IMP, type: "hitstop", ms: 55 }, { t: ms(IMP + 0.02), type: "number" }]);
})();

// ================= Gold Chain Lariat: the chain whips round, a heavy clothesline, the chain rattles off =================
const lariat = (() => {
  const IMP = 0.42;
  const arcPts = (cx, cy, r, a0, a1, n, sq = 0.45) => Array.from({ length: n }, (_, i) => { const a = (a0 + (a1 - a0) * i / (n - 1)) * Math.PI / 180; return [cx + Math.cos(a) * r, cy + Math.sin(a) * r * sq]; });
  // the chain whirls round the target in a flat loop, then snaps straight across it
  const whirl = [
    D(0, chain("c", arcPts(0, -6, 110, 200, 260, 6))),
    D(T, chain("c", arcPts(0, -6, 106, 230, 320, 8)), smear("m", 0, -6, 104, 220, 320, 6, 2, "G")),
    D(2 * T, chain("c", arcPts(0, -6, 102, 280, 380, 9)), smear("m", 0, -6, 100, 270, 380, 8, 3, "G")),
    D(3 * T, chain("c", arcPts(0, -6, 98, 340, 450, 9)), smear("m", 0, -6, 96, 330, 450, 8, 4, "G")),
    D(4 * T, chain("c", Array.from({ length: 10 }, (_, i) => [-110 + i * 24, -10 + Math.sin(i * 0.9) * 3]), 1.05), smear("m", 0, 260, 270, 245, 295, 9, 5, "G")),
    D(5 * T, chain("c", Array.from({ length: 10 }, (_, i) => [-100 + i * 24, -6 + Math.sin(i * 0.9 + 1) * 5]), 1.05)),
    D(6 * T, chain("c", Array.from({ length: 9 }, (_, i) => [-40 + i * 24, 4 + i * i * 0.6]))),
    D(7 * T, chain("c", Array.from({ length: 8 }, (_, i) => [10 + i * 22, 24 + i * i * 1.1]))),
    D(8 * T, {}),
  ];
  const hit = [
    D(0, bloom("Gb", 0, -10, 10, 50, 0.4, -90, 9), burstLines("Ze", 0, -10, 14, 56, 90, 3, 3), crackle("z", 0, -10, 50, 0, 3, 4)),
    D(T, bloom("Gb", 0, -12, 12, 64, 0.34, -80, 10), burstLines("Ze", 0, -10, 14, 76, 112, 2.2, 4), crackle("z", 0, -10, 64, 1, 3, 4)),
    D(2 * T, bloom("Gb", 0, -12, 8, 28, 0.45, -70, 11), crackle("z", 0, -10, 70, 2, 3, 3)),
    D(3 * T, crackle("z", 0, -10, 74, 3, 3, 2)),
    D(4 * T, {}),
  ];
  const bling = Array.from({ length: 6 }, (_, f) => D(f * T, f < 5 ? Object.assign(twinkle("Gt0", -60, -40, [4, 10, 8, 5, 2][f], f * 20, 1), twinkle("Gt1", 54, -30, [2, 6, 11, 7, 3][f], f * 25, 2), twinkle("Gt2", -10, -64, [6, 12, 7, 3, 1][f], f * 30, 3)) : {}));
  return effect("Soloko: Gold Chain Lariat (chain whirl, clothesline)", ["soloko", "thunder", "chain", "skill", "painted"], 1.3, [
    motion("lunge", "Soloko charges", 0.1, 0.4, { kind: "lunge", who: "caster", amp: 20 }),
    layer("chain", "The gold chain", ms(IMP - 4 * T), 9 * T, { at: "target" }, whirl, CRISP),
    layer("hit", "Clothesline", IMP, 5 * T, { at: "target" }, hit, { size: 3.2, seed: 6 }),
    layer("bling", "Bling", ms(IMP + T), 6 * T, { at: "target" }, bling, CRISP),
    motion("recoil", "Knocked flat", IMP, 0.32, { kind: "recoil", who: "targets", amp: 14 }),
    motion("shake", "Camera shake", IMP, 0.18, { kind: "shake", who: "camera", amp: 5, freq: 24, seed: 3 }),
  ], [{ t: 0.01, type: "sound", name: "solokoChainWhirl" }, { t: IMP, type: "impact" }, { t: IMP, type: "sound", name: "solokoLariatHit" }, { t: IMP, type: "hitstop", ms: 70 }, { t: ms(IMP + 0.02), type: "number" }]);
})();

// ================= Chip In: a flick of chips arcs over to every ally; they stack up and pop into a gold-rimmed chip shield =================
const chipIn = (() => {
  const FLY = 0.42, IMP = ms(T + FLY), n = Math.round(FLY / T);
  const flight = Array.from({ length: n + 1 }, (_, f) => D(f * T, f < n ? Object.assign(chip("a", "R", -10, 0, 9, 0.55 + 0.4 * Math.abs(Math.cos(f * 1.3)), f * 40), chip("b", "N", 12, -10, 8, 0.55 + 0.4 * Math.abs(Math.sin(f * 1.1)), -f * 35), chip("c", "K", 2, 12, 8.5, 0.5 + 0.45 * Math.abs(Math.cos(f * 0.9 + 1)), f * 50)) : {}));
  // the chips land in a little stack with a gold pop (the blue Shield that comes up after is the generic statusShield)
  const land = [
    D(0, chip("s0", "R", 0, 40, 14, 0.4), chip("s1", "N", 0, 30, 14, 0.4), chip("s2", "K", 0, 20, 14, 0.4), bloom("Gb", 0, 10, 8, 26, 0.42, -90, 2)),
    D(T, chip("s0", "R", 0, 40, 14, 0.4), chip("s1", "N", 0, 30, 14, 0.4), chip("s2", "K", 0, 20, 14, 0.4), burstLines("Gl", 0, 18, 10, 30, 46, 2, 3)),
    D(2 * T, chip("s0", "R", 0, 40, 14, 0.4), chip("s1", "N", 0, 30, 14, 0.4), chip("s2", "K", 0, 20, 14, 0.4), twinkle("Gt", 22, 4, 9, 0, 1)),
    D(4 * T, chip("s0", "R", 0, 41, 13, 0.3), chip("s1", "N", 0, 32, 13, 0.3), twinkle("Gt", 22, 4, 5, 30, 1)),
    D(5 * T, {}),
  ];
  return effect("Soloko: Chip In (chips to every ally, chip shields)", ["soloko", "thunder", "chips", "shield", "skill", "allies", "painted"], 1.45, [
    motion("hop", "Soloko flicks the chips", 0, 0.2, { kind: "hop", who: "caster", amp: 6 }),
    layer("toss", "The chips arc over", T, FLY + T, { at: "each", from: "caster", lob: 90, oy: -10 }, flight, CRISP, { keys: { travel: [[0, 0], [FLY, 1]] } }),
    layer("shield", "Chip stack", IMP, 6 * T, { at: "each" }, land, CRISP, { transform: { scale: 1, alpha: 0.85 } }),
    particles("glitter", "Gold glitter", IMP, 0.6, { at: "each", oy: -10 }, { count: 10, seed: 6, shape: "shard", colors: [PALS.G.light, PALS.G.core, PALS.G.base], dir: -90, spread: 300, speed: [80, 220], gravity: 120, drag: 1.6, life: [0.35, 0.6], size: [2, 4], spin: [-400, 400], highlight: 0.4 }),
  ], [{ t: 0.01, type: "sound", name: "solokoChipsToss" }, { t: IMP, type: "impact" }, { t: IMP, type: "sound", name: "solokoChipsShield" }]);
})();

// ================= Roulette Spin (ultimate): a giant roulette wheel over the enemy spins, the ball rattles, lands... and thunder strikes =================
const roulette = (() => {
  const W0 = 0.12, STOP = 1.08, IMP = ms(STOP + 0.1);
  const n = Math.round((STOP - W0) / T);
  // the wheel spins fast then slows, the ball runs the other way and settles; the wheel pops in big and shrinks away after
  let deg = 0, ball = 0;
  const spin = Array.from({ length: n + 1 }, (_, f) => {
    const u = f / n, sp = 70 * (1 - u) * (1 - u) + 4, bs = -95 * (1 - u) * (1 - u) - 2;
    deg += sp; ball += bs;
    const s = f === 0 ? 0.6 : f === 1 ? 1.08 : 1;
    return D(f * T, wheel("w", 0, -96, 70 * s, deg, 0.6, f > 1 ? ball : null), f % 2 ? twinkle("Gt", -62, -132, 7, f * 30, f) : twinkle("Gt", 66, -70, 6, f * 30, f));
  });
  spin.push(D((n + 1) * T, wheel("w", 0, -96, 70, deg, 0.6, ball), burstLines("Gl", 0, -96, 14, 80, 104, 2.4, 3)));
  spin.push(D((n + 3) * T, wheel("w", 0, -100, 54, deg, 0.6, ball)));
  spin.push(D((n + 4) * T, {}));
  // the strike: a fat bolt from the wheel down onto the enemy, a gold-and-yellow burst, the coins it knocks loose
  const strike = [
    D(0, bolt("a", 0, -84, 4, -4, 3, 7, 6), bolt("b", -6, -84, -24, 0, 5, 3.4, 4), bloom("Zb", 0, -8, 10, 56, 0.4, -90, 9)),
    D(T, bolt("a", 2, -84, -2, -4, 4, 8, 6), bolt("c", 4, -84, 28, -2, 6, 3.4, 4), bloom("Zb", 0, -10, 12, 80, 0.34, -80, 10), burstLines("Ge", 0, -10, 18, 90, 132, 3.4, 4)),
    D(2 * T, bloom("Gb", 0, -10, 12, 92, 0.32, -70, 11), burstLines("Ge", 0, -10, 18, 116, 160, 2.4, 5), crackle("z", 0, -10, 80, 2, 7, 5, 3)),
    D(3 * T, bloom("Gb", 0, -10, 8, 40, 0.45, -60, 12), crackle("z", 0, -10, 92, 3, 7, 5, 3)),
    D(4 * T, crackle("z", 0, -10, 100, 4, 7, 4, 2.6)),
    D(5 * T, crackle("z", 0, -10, 104, 5, 7, 3, 2.2)),
    D(6 * T, {}),
  ];
  const loose = Array.from({ length: 10 }, (_, f) => { const parts = {};
    for (let i = 0; i < 7; i++) { const a = (-90 + (rnd(4, i, 1) - 0.5) * 160) * Math.PI / 180, v = 260 + rnd(4, i, 2) * 220, t = f * T;
      const x = Math.cos(a) * v * t, y = -10 + Math.sin(a) * v * t + 0.5 * 1500 * t * t;
      if (f < 9) Object.assign(parts, coin(`l${i}`, x, y, 7 + rnd(4, i, 3) * 3, f * 0.18 + i * 0.3, f * 20)); }
    return D(f * T, parts); });
  return effect("Soloko: Roulette Spin (the wheel spins, thunder strikes)", ["soloko", "thunder", "roulette", "ultimate", "painted"], 2.1, [
    layer("wheel", "Roulette wheel", W0, (n + 4) * T, { at: "target" }, spin, CRISP),
    motion("pump", "Soloko waits for it", 0.3, 0.6, { kind: "hop", who: "caster", amp: 6 }),
    layer("strike", "Thunder strike", IMP, 6 * T, { at: "target" }, strike, { size: 3.4, seed: 6 }),
    layer("loose", "Coins knocked loose", IMP, 10 * T, { at: "target" }, loose, CRISP),
    particles("sparks", "Sparks", IMP, 0.6, { at: "target", oy: -10 }, { count: 18, seed: 9, shape: "shard", colors: [PALS.Z.light, PALS.Z.base, PALS.G.light, "#ffffff"], dir: -90, spread: 360, speed: [200, 480], gravity: 400, drag: 1.4, life: [0.25, 0.55], size: [2.5, 5], spin: [-700, 700], highlight: 0.4 }),
    motion("recoil", "Target recoil", IMP, 0.34, { kind: "recoil", who: "targets", amp: 16 }),
    motion("shake", "Camera shake", IMP, 0.3, { kind: "shake", who: "camera", amp: 8, freq: 22, seed: 5 }),
  ], [{ t: 0.01, type: "sound", name: "solokoRouletteSpin" }, { t: IMP, type: "impact" }, { t: IMP, type: "sound", name: "solokoRouletteHit" }, { t: IMP, type: "hitstop", ms: 90 }, { t: ms(IMP + 0.02), type: "number" }]);
})();

// ================= Jackpot ([Lucky Seven] payout): a sharp *snap*, then gold coins pour over the whole enemy board and bounce =================
const jackpot = (() => {
  const SNAP = 0.1, RAIN = 0.3, T2 = 1 / 24;
  // the snap by his raised hand (top right of his card): a hard white click star, a ring, spark lines, all gone in a blink
  const HX = 50, HY = -92;
  const snap = [
    D(0, bloom("Zs", HX, HY, 4, 40, 0.16, -45, 2), burstLines("Zc", HX, HY, 10, 26, 50, 3.4, 3)),
    D(T2, bloom("Zs", HX, HY, 4, 62, 0.14, -45, 3), bloom("Wc", HX, HY, 4, 30, 0.18, 0, 4), burstLines("Zc", HX, HY, 10, 46, 86, 3, 4)),
    D(2 * T2, bloom("Zs", HX, HY, 4, 46, 0.16, -40, 4), bloom("Wc", HX, HY, 4, 18, 0.2, 0, 5), burstLines("Zc", HX, HY, 10, 70, 104, 2.2, 5), twinkle("Gt", HX + 34, HY - 34, 12, 0, 2)),
    D(3 * T2, bloom("Zs", HX, HY, 4, 20, 0.22, -35, 5), burstLines("Zc", HX, HY, 10, 92, 112, 1.4, 6), twinkle("Gt", HX + 34, HY - 34, 9, 30, 2), twinkle("Gu", HX - 30, HY - 16, 10, 10, 3)),
    D(5 * T2, twinkle("Gu", HX - 30, HY - 16, 6, 40, 3)),
    D(7 * T2, {}),
  ];
  // the coin rain over the whole enemy board ("group" anchor: the middle of every enemy card), computed with real bounces:
  // each coin drops in from far above, hits the cards' lower half, bounces twice (smaller each time), lies down and fades out
  const NC = 56, G = 3000, SPAN = 340, F = Math.round(1.15 / T2);
  const path = Array.from({ length: NC }, (_, i) => {
    const r = k => rnd(17, i, k), t0 = Math.pow(r(1), 1.3) * 0.38, x0 = (r(2) * 2 - 1) * SPAN, y0 = -210 - r(3) * 110, floor = 18 + r(4) * 58, vx0 = (r(5) - 0.5) * 60;
    const fall = (-480 + Math.sqrt(480 * 480 + 2 * G * (floor - y0))) / G;   // starts already falling at 480 px/s
    return { i, t0, x0, y0, floor, vx0, fall, vy: 480 + G * fall, side: r(6) < 0.5 ? -1 : 1, r: 9 + r(7) * 6, ph0: r(8), bx: 60 + r(9) * 90 };
  });
  const where = (c, t) => {   // position, spin phase and "lying flat" amount of coin c, t seconds after it starts falling
    if (t < c.fall) return { x: c.x0 + c.vx0 * t, y: c.y0 + 480 * t + 0.5 * G * t * t, ph: c.ph0 + t * 3.2, flat: 0 };
    let x = c.x0 + c.vx0 * c.fall, u = t - c.fall, v = c.vy * 0.42;
    for (let b = 0; b < 2; b++) {
      const air = 2 * v / G;
      if (u < air) return { x: x + c.side * c.bx * (b ? 0.4 : 1) * u, y: c.floor - (v * u - 0.5 * G * u * u), ph: c.ph0 + 1 + u * (b ? 4 : 6), flat: 0 };
      x += c.side * c.bx * (b ? 0.4 : 1) * air; u -= air; v *= 0.35;
    }
    return { x, y: c.floor, ph: 0.42, flat: Math.min(1, u * 8), rest: u };
  };
  const rainCoin = (key, x, y, r, ph, deg, alpha) => {   // a lighter coin for the rain: rim, face, glint
    const k = Math.max(0.16, Math.abs(Math.cos(ph * Math.PI))), rr = r * (0.55 + 0.45 * alpha);
    const out = { [`G${key}.dark`]: move(sx(ring(rr, { n: 9 }), k + 0.12), x + rr * 0.14, y + rr * 0.18, 1, deg), [`G${key}.base`]: move(sx(ring(rr, { n: 9 }), k), x, y, 1, deg) };
    if (k > 0.45) out[`G${key}g.core`] = move(sx([[-rr * 0.6, -rr * 0.15, 1], [-rr * 0.3, -rr * 0.6, 1], [-rr * 0.15, -rr * 0.45, 1], [-rr * 0.42, -rr * 0.02, 1]], k), x, y, 1, deg);
    else out[`G${key}g.light`] = move(sx(ring(rr * 0.6, { n: 8 }), k), x, y, 1, deg);
    return out;
  };
  const rain = Array.from({ length: F + 1 }, (_, f) => { const parts = {};
    if (f < F) for (const c of path) { const t = f * T2 - c.t0; if (t < 0) continue;
      const w = where(c, t); if (w.rest > 0.35) continue;   // lies there a moment, then goes
      const fade = w.rest ? 1 - Math.max(0, w.rest - 0.15) / 0.2 : 1;
      Object.assign(parts, rainCoin(`c${c.i}`, r1(w.x), r1(w.y), c.r, w.flat ? 0.5 - 0.08 * (1 - w.flat) : w.ph, (c.side * f * 14) % 360, fade)); }
    return D(f * T2, parts); });
  // when the coins land (the first ones reach the cards: impact), a gold flash and burst on every enemy, glitter, a clink each
  const firstLand = Math.min(...path.map(c => c.t0 + c.fall)), IMP = ms(RAIN + firstLand + 0.04);
  const burst = [
    D(0, bloom("Gb", 0, 0, 9, 30, 0.42, -90, 9), burstLines("Ge", 0, 0, 12, 40, 66, 2.4, 3), crackle("z", 0, 0, 44, 0, 11, 3, 2.2)),
    D(T, bloom("Gb", 0, -2, 9, 38, 0.38, -80, 10), burstLines("Ge", 0, 0, 12, 58, 86, 1.8, 4), crackle("z", 0, 0, 56, 1, 11, 3, 2.2)),
    D(2 * T, bloom("Gb", 0, -2, 7, 16, 0.45, -70, 11), crackle("z", 0, 0, 64, 2, 11, 3), twinkle("Gt", 30, -40, 10, 0, 3)),
    D(3 * T, twinkle("Gt", 30, -40, 6, 30, 3), twinkle("Gu", -36, -18, 9, 10, 4)),
    D(5 * T, twinkle("Gu", -36, -18, 5, 40, 4)),
    D(6 * T, {}),
  ];
  return effect("Soloko: Jackpot (a finger snap, then gold coins rain and bounce over the whole enemy board)", ["soloko", "thunder", "coins", "follow-up", "painted"], ms(RAIN + 1.3), [
    motion("snapHop", "The snap", 0.02, 0.14, { kind: "hop", who: "caster", amp: 6 }),
    layer("snap", "*snap*", SNAP, 7 * T2, { at: "caster" }, snap, CRISP),
    { id: "snapRing", name: "Snap ring", type: "flash", start: ms(SNAP + T2), dur: 0.2, anchor: { at: "caster", ox: HX, oy: HY }, transform: { scale: 1, alpha: 1 }, flash: { shape: "ring", color: "#fff6c8", radius: 110, thick: 9 } },
    { id: "snapTint", name: "Snap flash", type: "flash", start: ms(SNAP + 0.02), dur: 0.12, anchor: { at: "field" }, transform: { scale: 1, alpha: 0.18 }, flash: { shape: "tint", color: "#fff2b0" } },
    motion("snapShake", "Snap jolt", SNAP, 0.1, { kind: "shake", who: "camera", amp: 3, freq: 30, seed: 2 }),
    layer("rain", "Coin rain (whole enemy board)", RAIN, ms((F + 1) * T2), { at: "group" }, rain, { size: 1.6, edge: 0.22, bites: 0.08, streaks: 0.25, seed: 5 }),
    { id: "tint", name: "Gold flash", type: "flash", start: IMP, dur: 0.24, anchor: { at: "field" }, transform: { scale: 1, alpha: 0.14 }, flash: { shape: "tint", color: "#ffd75e" } },
    layer("burst", "Golden burst", IMP, 6 * T, { at: "each" }, burst, { size: 3, seed: 7 }),
    particles("glitter", "Glitter", IMP, 0.8, { at: "each", oy: -6 }, { count: 14, seed: 8, shape: "shard", colors: [PALS.G.light, PALS.G.core, PALS.G.base, PALS.Z.light], dir: -90, spread: 260, speed: [160, 400], gravity: 620, drag: 1.2, life: [0.35, 0.7], size: [2.5, 5], spin: [-600, 600], highlight: 0.5 }),
    motion("recoil", "Pelted with gold", IMP, 0.3, { kind: "recoil", who: "targets", amp: 9 }),
    motion("shake", "Camera shake", IMP, 0.28, { kind: "shake", who: "camera", amp: 6, freq: 24, seed: 4 }),
  ], [{ t: SNAP, type: "sound", name: "solokoSnap" }, { t: RAIN, type: "sound", name: "solokoCoinRain" },
    { t: IMP, type: "impact" }, { t: IMP, type: "sound", name: "solokoJackpotHit" }, { t: IMP, type: "hitstop", ms: 60 }, { t: ms(IMP + 0.02), type: "number" }]);
})();

const out = { solokoBat: batter, solokoLariat: lariat, solokoChips: chipIn, solokoRoulette: roulette, solokoJackpot: jackpot };
module.exports = { out, bolt, crackle };
if (require.main === module) {
  const body = Object.entries(out).map(([id, def]) => `  ${id}: ${JSON.stringify(def)},`).join("\n");
  const file = path.join(__dirname, "../../data/fx-soloko.js");
  fs.writeFileSync(file, `// Soloko's kit, drawn by tools/fx-art/soloko.js (run it again after changing the drawings). Format: js/fx-core.js.
// Edits made in FloofStudio's VFX Studio are saved to data/dev-overrides.js and win over this file.
// solokoJackpot is his passive's [Lucky Seven] payout; effects tagged "allies" are cast on his own side.
Object.assign(FG.VFX.fx, {\n${body}\n});
`);
  console.log("wrote", file, Object.keys(out).join(", "), (fs.statSync(file).size / 1024).toFixed(0) + " KB");
}
