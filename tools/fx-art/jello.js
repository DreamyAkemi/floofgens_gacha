// Draws Jello's kit as VFX library effects (data/fx-jello.js), in the painterly cel-shaded style of docs/VFX_STYLE.md.
// The star of the kit is the rat explosion: the rats pile onto the enemy, the pile swells, then BOOM: a golden starburst,
// a fire cloud, a smoke mushroom, a shockwave and every rat flung out spinning (one effect per stack count, 1 to 5).
// Run: node tools/fx-art/jello.js   (writes data/fx-jello.js; the effects stay editable in FloofStudio's VFX Studio)
const fs = require("fs"), path = require("path");
const K = require("./water-kit");
const { arc, line, ribbon, splat, ring, at, rot, toShapes, merge, rnd, r1 } = K;
const CM = require("./common");
const { styleFor, motion, particles, effect, wob, move, taper, starPts, puff } = CM;
const T = 1 / 12;
const D = (t, ...parts) => ({ t, parts: merge(...parts) });

// ---- palettes ----
const RAT = { dark: "#4a3226", base: "#8a6650", light: "#d4b394", pink: "#e2a197", ink: "#2b1d17", shine: "#f6ecd2" };
const BOOM = { dark: "#a3471c", base: "#e5a032", light: "#f7d77a", core: "#fbf3dc" };   // Light element, pushed hot
const FIRE = { dark: "#b4461d", base: "#e8962f", light: "#f6d06e", core: "#fbf0d4" };   // the fire cloud: a redder underside so it reads as flame
const SMOKE = { dark: "#4a3c34", base: "#8a7a6a", light: "#c9b9a2", core: "#ece0cb" };
const CHEESE = { dark: "#a8681a", base: "#eab53c", light: "#f8de8a", core: "#fdf3cf", hole: "#c28426" };
const NOTE = { dark: "#7f6126", base: "#d9ae52", light: "#f6ebc6", core: "#fbf3dc" };

// key suffix -> tone, for rats (and the effects' extra parts); everything else falls back to the palette's three tones
const ratStyle = (P = BOOM) => k => {
  const tail = k.split(".").pop();
  if (tail === "tail") return { role: "base", color: RAT.pink, z: 0 };
  if (/^ft\d$/.test(tail)) return { role: "base", color: RAT.pink, z: 0.5 };
  if (tail === "rdark") return { role: "shadow", color: RAT.dark, z: 1 };
  if (tail === "rbase") return { role: "base", color: RAT.base, z: 2 };
  if (tail === "rlight") return { role: "highlight", color: RAT.light, z: 3 };
  if (/^earo/.test(tail)) return { role: "base", color: RAT.base, z: 3.5 };
  if (/^earp/.test(tail) || tail === "nose") return { role: "highlight", color: RAT.pink, z: 4 };
  if (/^tooth/.test(tail)) return { role: "highlight", color: RAT.shine, z: 5 };
  if (/^eye/.test(tail)) return { role: "base", color: RAT.ink, z: 6 };
  if (tail === "shine") return { role: "highlight", color: RAT.shine, z: 7 };
  if (tail === "mark") return { role: "base", color: RAT.ink, z: 8 };
  if (tail === "pd") return { role: "shadow", color: SMOKE.base, z: 8.5 };
  if (tail === "pl") return { role: "highlight", color: SMOKE.core, z: 9 };
  if (tail === "hole") return { role: "shadow", color: CHEESE.hole, z: 3.5 };
  return styleFor(P)(k);
};
const layer = (id, name, start, dur, anchor, drawings, style, brush = {}, extra = {}) => Object.assign({
  id, name, type: "shape", start, dur, anchor, transform: { scale: 1, alpha: 1 },
  shape: { shapes: toShapes(drawings, style), brush: Object.assign({ style: "gouache", size: 2.5, edge: 0.35, streaks: 0.5, seed: 3 }, brush) } }, extra);
const RATBRUSH = { size: 2, edge: 0.3, bites: 0.2, streaks: 0.45 };

// ---- the rat, seen from the side (facing right, standing on 0,0; about 32 px long at s = 1) ----
// pose: run0 (stretched), run1 (bunched), sit, leap, fly (a ragdoll: limbs out, X eyes); deg turns it; dir -1 faces left
const POSES = {
  run0: { sx: 1.12, sy: 0.88, arch: 0, ft: [[14, 0], [-13, 0]], tb: -4 },
  run1: { sx: 0.9, sy: 1.08, arch: 3, ft: [[5, 0], [-4, 0]], tb: -8 },
  sit: { sx: 1, sy: 1, arch: 1.5, ft: [[8, 0], [-7, 0]], tb: -6 },
  leap: { sx: 1.18, sy: 0.85, arch: -1, ft: [[17, -2], [-16, -1]], tb: -2 },
  fly: { sx: 0.96, sy: 1.08, arch: 2.5, tb: 4 },
};
const sideRat = (k, x, y, s, o = {}) => {
  const dir = o.dir ?? 1, P = POSES[o.pose || "sit"], sx = P.sx * (o.sx ?? 1), sy = P.sy * (o.sy ?? 1), a = P.arch, sd = o.seed ?? 1;
  const L = pts => pts.map(p => [p[0] * sx, (p[1] + 6) * sy - 6, p[2] || 0]);   // the body squashes and stretches about its middle
  const Y = v => (v + 6) * sy - 6;
  const parts = {
    [`${k}.rbase`]: L(wob([[-14, -5], [-11, -11 - a], [-3, -14 - a], [5, -12.5], [10, -9.5], [14, -6.5], [18.5, -3, 1], [13, -0.8], [6, 0], [-4, 0.5], [-12, -1]], 0.5, sd)),
    [`${k}.rdark`]: L([[-12.5, -2, 1], [-4, -3.6], [6, -2.8], [13, -1.6, 1], [6, 0.9], [-4, 1.3]]),
    [`${k}.rlight`]: L(wob([[-10, -10 - a, 1], [-3, -13 - a], [4, -11.8], [8.5, -9.2, 1], [2, -9.8], [-4, -10.4 - a * 0.7]], 0.4, sd + 1)),
    [`${k}.earo`]: at(ring(4.4, { n: 10 }), 5 * sx, Y(-13) - a * 0.4),
    [`${k}.earp`]: at(ring(2.5, { n: 8 }), 5.4 * sx, Y(-12.6) - a * 0.4),
    [`${k}.nose`]: at(ring(1.5, { n: 8 }), 18.4 * sx, Y(-3.3)),
    [`${k}.tail`]: ribbon(line({ x0: -13 * sx, y0: Y(-3), x1: -31 * sx, y1: Y(-5 + P.tb * 0.6), bend: P.tb, n: 10 }), { width: u => 1.8 * (1 - u) + 0.3, tip: "point", seed: sd, boil: 0.05 }),
  };
  const ex = 12 * sx, ey = Y(-7.6);
  if (o.pose === "fly") {   // X eyes and four limbs flung out
    parts[`${k}.eye`] = at(taper(line({ x0: -2, y0: -2, x1: 2, y1: 2, n: 4 }), 0.9), ex, ey);
    parts[`${k}.eye2`] = at(taper(line({ x0: -2, y0: 2, x1: 2, y1: -2, n: 4 }), 0.9), ex, ey);
    [[9, -1, 15, 6], [6, 0, 9, 8], [-8, -1, -15, 6], [-11, -2, -18, 3]].forEach(([x0, y0, x1, y1], i) => { parts[`${k}.ft${i}`] = taper(line({ x0: x0 * sx, y0: Y(y0), x1: x1 * sx, y1: Y(y1), n: 5 }), 1.7, 0.4, i); });
  } else {
    parts[`${k}.eye`] = at(ring(1.7, { n: 8 }), ex, ey);
    parts[`${k}.shine`] = at(ring(0.6, { n: 6 }), ex - 0.6, ey - 0.7);
    P.ft.forEach(([fx, fy], i) => { parts[`${k}.ft${i}`] = at(ring(2.4, { n: 8, sq: 0.55 }), fx * sx, fy); });
  }
  if (o.mark) {   // two little squeak lines by its head
    parts[`${k}.mark`] = taper(line({ x0: 20, y0: -12, x1: 25, y1: -17, n: 5 }), 1.1);
    parts[`${k}.mark2`] = taper(line({ x0: 22, y0: -6, x1: 28, y1: -8, n: 5 }), 1.1);
  }
  const out = {};
  for (const [key, pts] of Object.entries(parts)) {
    let p = dir < 0 ? pts.map(q => [-q[0], q[1], q[2] || 0]).reverse() : pts;
    if (o.deg) p = rot(p.map(q => [q[0], q[1] + 6, q[2] || 0]), o.deg).map(q => [q[0], q[1] - 6, q[2] || 0]);
    out[key] = at(p, x, y, s);
  }
  return out;
};
// the extra keys a "mark" needs: style falls back for mark2 -> mark
const ratStyleM = P => { const f = ratStyle(P); return k => (k.endsWith(".mark2") ? f(k.replace(/2$/, "")) : f(k)); };

// ---- the rat seen from above, running "up" (for layers that travel with anchor.aim): f = 0 / 1 is the run cycle ----
const topRat = (k, s, f) => {
  const B = [[0, -18, 1], [2.6, -14], [4.6, -8], [5.6, -1], [5, 6], [2.6, 10], [0, 11], [-2.6, 10], [-5, 6], [-5.6, -1], [-4.6, -8], [-2.6, -14]];
  const sw = f ? 1.5 : -1.5;   // the body sways with the stride
  const body = B.map(p => [p[0] + sw * (p[1] / 18) * -0.5, p[1], p[2] || 0]);
  const parts = {
    [`${k}.rdark`]: at(body, 1.8, 2.4, 1.05),
    [`${k}.rbase`]: body,
    [`${k}.rlight`]: [[-1, -13, 1], [0.8, -8], [0.6, 0], [-1.2, 6, 1], [-2.8, 0], [-2.8, -7]],
    [`${k}.earo`]: at(ring(2.9, { n: 8 }), -4.2, -10), [`${k}.earo2`]: at(ring(2.9, { n: 8 }), 4.2, -10),
    [`${k}.earp`]: at(ring(1.6, { n: 6 }), -4.2, -10), [`${k}.earp2`]: at(ring(1.6, { n: 6 }), 4.2, -10),
    [`${k}.eye`]: at(ring(1, { n: 6 }), -2.3, -13.4), [`${k}.eye2`]: at(ring(1, { n: 6 }), 2.3, -13.4),
    [`${k}.nose`]: at(ring(1.1, { n: 6 }), 0, -18.2),
    [`${k}.tail`]: ribbon(line({ x0: 0, y0: 10, x1: -sw * 2, y1: 31, bend: f ? 6 : -6, n: 10 }), { width: u => 1.6 * (1 - u) + 0.3, tip: "point", seed: f + 1, boil: 0.05 }),
  };
  [[-5.8, f ? -9 : -5], [5.8, f ? -5 : -9], [-5.4, f ? 7 : 3], [5.4, f ? 3 : 7]].forEach(([x, y], i) => { parts[`${k}.ft${i}`] = at(ring(1.9, { n: 6, sq: 0.8 }), x, y); });
  return Object.fromEntries(Object.entries(parts).map(([key, p]) => [key, at(p, 0, 0, s)]));
};

// a smoke "poof": a puff with a dark underside and a pale top
const poof = (k, x, y, r, seed) => ({ [`${k}.pd`]: move(puff(r, 4, seed), x + r * 0.1, y + r * 0.2), [`${k}.pl`]: move(puff(r * 0.78, 4, seed + 1), x - r * 0.12, y - r * 0.14) });
// an explosion's three-tone puff (fire cloud)
const fire3 = (key, x, y, r, seed) => ({
  [`${key}.dark`]: move(puff(r * 1.04, 5, seed + 1), x + r * 0.06, y + r * 0.2),
  [`${key}.base`]: move(puff(r, 5, seed), x, y),
  [`${key}.light`]: move(puff(r * 0.6, 4, seed + 2, 0.8), x - r * 0.22, y - r * 0.26) });
const bloom = (key, x, y, n, r, k, deg, seed) => ({   // a starburst: dark rim, gold body, pale star, hot core
  [`${key}.dark`]: move(starPts(n, r * 1.1, k * 0.95, deg + 6, seed + 1), x, y + r * 0.04),
  [`${key}.base`]: move(starPts(n, r, k, deg, seed), x, y),
  [`${key}.light`]: move(starPts(n, r * 0.68, k * 1.05, deg - 8, seed + 2), x, y),
  [`${key}.core`]: move(puff(r * 0.3, 5, seed + 3), x, y) });
// radial emphasis lines (a manga "BOOM" frame) between radius r0 and r1
const burstLines = (key, cx, cy, k, r0, r1, w, seed) => Object.fromEntries(Array.from({ length: k }, (_, i) => {
  const a = (i / k * 360 + (rnd(seed, i, 1) - 0.5) * 20) * Math.PI / 180, j = 0.8 + rnd(seed, i, 2) * 0.4;
  return [`${key}.s${i}`, taper(line({ x0: cx + Math.cos(a) * r0 * j, y0: cy + Math.sin(a) * r0 * j * 0.85, x1: cx + Math.cos(a) * r1 * j, y1: cy + Math.sin(a) * r1 * j * 0.85, n: 6 }), w * (0.7 + rnd(seed, i, 3) * 0.6), 0.35, seed + i)];
}));
const ground = (key, y, rx, w, seed, gap = 0) => CM.groundRing(key, y, rx, w, seed, gap);

// ================= the rat explosion: the rats pile on, the pile swells, BOOM =================
// One effect for every stack count: the battle plays it with { count: n } (FX.withOverrides), which leaves out the rats and the
// extras (BOOM lines, a second shockwave, the bigger sounds) that need more rats (layer / marker minCount, maxCount).
// slots on the card where the rats land (x, ground y, facing) and the drawing each one arrives on
const SLOTS = [[-20, 58, 1, 0], [20, 58, -1, 0], [0, 48, 1, 1], [-34, 46, 1, 1], [34, 46, -1, 2]];
const G = 6, I = G + 3, tI = r1(I * T * 1000) / 1000, P0 = [0, 36];   // G: the pile starts to swell; I: BOOM
// a lighter puff (fewer points) for the big clouds, three tones
const lpuff = (r, lobes, seed, sq = 1) => Array.from({ length: 14 }, (_, i) => { const a = i / 14 * Math.PI * 2, b = 1 + 0.22 * Math.abs(Math.sin(a * lobes / 2 + seed)) + (rnd(seed, i, 1) - 0.5) * 0.14;
  return [r1(Math.cos(a) * r * b), r1(Math.sin(a) * r * b * sq), 0]; });
const lpuff3 = (key, x, y, r, lobes, seed, lit = 0.5) => ({
  [`${key}.dark`]: move(lpuff(r * 1.05, lobes, seed + 1), x + r * 0.1, y + r * 0.24),
  [`${key}.base`]: move(lpuff(r, lobes, seed), x, y),
  [`${key}.light`]: move(lpuff(r * lit, lobes - 1, seed + 2, 0.7), x - r * 0.3, y - r * 0.34) });
const ratBoom = (() => {
  const s = 1.3, pw = 1.25;   // drawn at the size of the biggest blast; the battle scales it down for fewer rats
  const order = SLOTS.map((sl, i) => [sl, i]).sort((A, B) => A[0][1] - B[0][1]);   // back rows (higher up) first
  const gather = order.map(([[sx0, sy0, dir, a0], i]) => {
    const draws = [];
    for (let f = 0; f <= I; f++) {
      const r = f - a0;
      let parts = {};
      if (f === I || r < 0) parts = {};
      else if (r === 0) parts = sideRat("r", sx0 - dir * 72, sy0, s, { dir, pose: "run0", seed: i });
      else if (r === 1) parts = sideRat("r", sx0 - dir * 44, sy0, s, { dir, pose: "run1", seed: i + 1 });
      else if (r === 2) parts = sideRat("r", sx0 - dir * 16, sy0 - 15, s, { dir, pose: "leap", deg: -dir * 14, seed: i + 2 });
      else if (r === 3) parts = sideRat("r", sx0, sy0, s, { dir, pose: "sit", sx: 1.14, sy: 0.8, seed: i + 3 });
      else if (f < G) parts = sideRat("r", sx0, sy0, s, { dir, pose: "sit", sy: r % 2 ? 0.95 : 1, seed: i + 4 });
      else {   // the pile swells and trembles
        const j = f - G, k = [1.06, 1.14, 1.24][j], jx = (rnd(i, f, 5) - 0.5) * 5, jy = (rnd(i, f, 6) - 0.5) * 4;
        parts = sideRat("r", P0[0] + (sx0 - P0[0]) * k + jx, P0[1] + (sy0 - P0[1]) * k + jy, s * (1 + j * 0.06), { dir, pose: j === 2 ? "run1" : "sit", sy: j === 2 ? 1.12 : 1, mark: j >= 1, seed: i + f });
      }
      if (r >= 0 || f === I) draws.push(D(f * T, parts));
    }
    return Object.assign(layer(`rat${i}`, `Rat ${i + 1} piles on`, 0, (I + 1) * T, { at: "target" }, draws, ratStyleM(BOOM), RATBRUSH), i ? { minCount: i + 1 } : {});
  });
  // every rat is flung out spinning (one drawing moved by keys on twos), then goes "poof"
  const flung = SLOTS.map((sl, i) => {
    const th = [-150, -30, -95, -170, -10][i] + (rnd(7, i, 1) - 0.5) * 14, rad = th * Math.PI / 180, sp = 560 * (0.85 + rnd(7, i, 2) * 0.3), spin = (rnd(7, i, 3) > 0.5 ? 1 : -1) * (700 + rnd(7, i, 4) * 500);
    const pos = q => { const t = q * T; return [r1(P0[0] + Math.cos(rad) * (30 + sp * t)), r1(P0[1] + Math.sin(rad) * (26 + sp * t) + 0.5 * 950 * t * t)]; };
    const keys = { x: [], y: [], rot: [], scale: [] };
    for (let q = 0; q <= 8; q++) { const [x, y] = pos(q), e = q ? "step" : undefined, K2 = (k, v) => keys[k].push(e ? [r1(q * T * 1000) / 1000, v, e] : [0, v]);
      K2("x", x); K2("y", y); K2("rot", q <= 6 ? Math.round(spin * q * T) : Math.round(spin * 6 * T)); K2("scale", r1(1 + Math.min(q, 6) * 0.07)); }
    const dirx = Math.cos(rad) >= 0 ? 1 : -1;
    const draws = [D(0, sideRat("r", 0, 6, s, { dir: dirx, pose: "fly", seed: i })), D(7 * T, poof("p", 0, -4, 11, i)), D(8 * T, poof("p", -5, -10, 6, i + 1), poof("q", 6, -7, 4.5, i + 2)), D(9 * T, {})];
    return Object.assign(layer(`fly${i}`, `Rat ${i + 1} flung`, tI + T, 9 * T, { at: "target" }, draws, ratStyleM(BOOM), RATBRUSH, { keys }), i ? { minCount: i + 1 } : {});
  });
  const glow = layer("glow", "Glow behind the pile", G * T, 3 * T, { at: "target" }, [0, 1, 2].map(j => D(j * T,
    { "g.base": move(starPts(14, (34 + j * 12) * pw, 0.72, j * 9, 3 + j), P0[0], P0[1]), "g.light": move(starPts(12, (22 + j * 9) * pw, 0.7, j * 13, 6 + j), P0[0], P0[1]), "g.core": move(lpuff((10 + j * 6) * pw, 5, j), P0[0], P0[1]) })),
    styleFor(BOOM), { size: 3, seed: 4 });
  const R0 = 60 * pw;
  const star = layer("star", "BOOM star", tI, 2 * T, { at: "target" }, [
    D(0, bloom("b", P0[0], P0[1] - 6, 9, R0, 0.42, -90, 11)),
    D(T, bloom("b", P0[0], P0[1] - 12, 11, R0 * 1.35, 0.36, -80, 12)),
  ], styleFor(BOOM), { size: 4, seed: 9 });
  const fire = (x, y, r, k, seed) => lpuff3(k, P0[0] + x * pw, P0[1] + y * pw, r * pw, 5, seed, 0.38);
  const cloud = layer("cloud", "Fire cloud", tI + T, 6 * T, { at: "target" }, [
    D(0, ...[[0, -16, 34], [-30, 0, 26], [30, -4, 26], [-14, 22, 22], [18, 20, 22]].map(([x, y, r], i) => fire(x, y, r, `f${i}`, i * 7)), { "h.core": move(lpuff(22 * pw, 5, 3), P0[0], P0[1] - 6 * pw) }),
    D(T, ...[[0, -32, 34], [-36, -10, 26], [36, -14, 25], [-18, 14, 19], [20, 10, 19]].map(([x, y, r], i) => fire(x, y, r, `f${i}`, i * 7 + 1))),
    D(2 * T, ...[[0, -46, 28], [-40, -20, 18], [40, -24, 17], [-22, 6, 12], [22, 2, 12]].map(([x, y, r], i) => fire(x, y, r, `f${i}`, i * 7 + 2))),
    D(3 * T, ...[[0, -58], [-44, -30], [44, -34]].map(([x, y], i) => ({ [`f${i}.s0`]: move(lpuff(9 * pw, 4, i), P0[0] + x * pw - 10, P0[1] + y * pw), [`f${i}.s1`]: move(lpuff(6 * pw, 4, i + 3), P0[0] + x * pw + 12, P0[1] + y * pw - 6), [`f${i}.s1l`]: move(lpuff(3 * pw, 4, i + 5), P0[0] + x * pw + 11, P0[1] + y * pw - 8) }))),
    D(4 * T, ...[[0, -66], [-48, -38], [48, -40]].map(([x, y], i) => ({ [`f${i}.s0`]: move(lpuff(4 * pw, 4, i + 1), P0[0] + x * pw - 14, P0[1] + y * pw - 4), [`f${i}.s1`]: move(lpuff(3 * pw, 4, i + 4), P0[0] + x * pw + 16, P0[1] + y * pw - 10) }))),
    D(5 * T, {}),
  ], styleFor(FIRE), { size: 4, edge: 0.5, seed: 5 });
  // the smoke mushroom rising out of it (on twos for the first half, then on threes as it slows)
  const puffs = [[0, 10, 30, 0], [-26, 4, 22, 0], [26, 2, 22, 0], [0, -22, 32, 1], [-34, -26, 20, 2], [34, -30, 20, 2], [0, -50, 26, 3]];
  const smokeAt = [0, 1, 2, 3, 4, 5, 6.5, 8, 9.5, 11];
  const smoke = layer("smoke", "Smoke mushroom", tI + 2 * T, 12 * T, { at: "target", depth: "behind" }, smokeAt.map(f => {
    const parts = {};
    puffs.forEach(([x, y, r, b], i) => {
      const a = f - b; if (a < 0) return;
      const yy = P0[1] + (y - a * 6 - a * a * 0.5) * pw, xx = P0[0] + x * pw * (1 + a * 0.07), rr = r * pw * [0.5, 0.85, 1, 1.05, 1, 0.92, 0.75, 0.7][Math.min(Math.round(a), 7)];
      if (a <= 6.5) Object.assign(parts, lpuff3(`p${i}`, xx, yy, rr, 5 + (Math.round(a) % 2), i * 13 + Math.round(a * 2)));
      else if (a <= 9) for (let w = 0; w < 3; w++) parts[`p${i}.s${w}`] = move(lpuff(rr * 0.34 * (a < 8 ? 1 : 0.55), 4, i + w + Math.round(a)), xx + (w - 1) * rr * 0.7, yy - w * 4 - (a - 7) * 8);
    });
    return D(f * T, parts);
  }).concat([D(12 * T, {})]), styleFor(SMOKE), { style: "wash", size: 5, edge: 0.5, streaks: 0.5, seed: 6 });
  const shock = layer("ring", "Shockwave", tI, 5 * T, { at: "target", depth: "behind" }, [[30, 6], [60, 7], [88, 6], [104, 4], [112, 2]].map(([rx, w], i) => D(i * T, ground("w", 60, rx * pw, w, 40 + i, i === 4 ? 18 : 0))), styleFor(BOOM), { style: "wash", size: 3, seed: 4 });
  const ring2 = Object.assign(layer("ring2", "Second shockwave (5 rats)", tI + 3 * T, 4 * T, { at: "target", depth: "behind" },
    [[40, 5], [80, 5], [116, 3.5], [132, 2]].map(([rx, w], i) => D(i * T, ground("w", 60, rx * pw, w, 60 + i, i === 3 ? 18 : 0))), styleFor(BOOM), { style: "wash", size: 3, seed: 8 }), { minCount: 5 });
  const lines = Object.assign(layer("lines", "BOOM lines (3+ rats)", tI, 3 * T, { at: "target" }, [
    D(0, burstLines("e", P0[0], P0[1] - 8, 20, 74 * pw, 116 * pw, 3.4, 5)),
    D(T, burstLines("e", P0[0], P0[1] - 8, 20, 98 * pw, 150 * pw, 2.4, 6)),
    D(2 * T, {}),
  ], () => ({ role: "shadow", color: BOOM.dark, z: 1 }), { style: "dry", size: 2, edge: 0.3, seed: 7 }), { minCount: 3 });
  const crumbs = c => ({ shape: "shard", colors: [CHEESE.base, CHEESE.light, CHEESE.dark], dir: -90, spread: 200, gravity: 900, drag: 0.8, life: [0.45, 0.8], size: [3, 6], spin: [-600, 600], highlight: 0, count: c });
  const layers = [smoke, ring2, shock, glow, ...gather, cloud, ...flung, star, lines,
    particles("crumbs", "Cheese crumbs", tI, 0.8, { at: "target", oy: 30 }, Object.assign(crumbs(10), { seed: 4, speed: [180, 480] })),
    Object.assign(particles("crumbs2", "More crumbs (3+ rats)", tI, 0.9, { at: "target", oy: 30 }, Object.assign(crumbs(10), { seed: 5, speed: [260, 600] })), { minCount: 3 }),
    particles("sparks", "Sparks", tI, 0.6, { at: "target", oy: 30 }, { count: 18, seed: 9, shape: "dot", colors: [BOOM.core, BOOM.light, BOOM.base], dir: -90, spread: 360, speed: [200, 600], gravity: 300, drag: 2, life: [0.25, 0.5], size: [2, 4], highlight: 0 }),
    motion("sink", "The pile weighs the card down", G * T, 3 * T + 0.05, { kind: "sink", who: "targets", amp: 5 }),
    motion("recoil", "Target recoil", tI, 0.3, { kind: "recoil", who: "targets", amp: 11 }),
    Object.assign(motion("shake", "Camera shake (1-2 rats)", tI, 0.3, { kind: "shake", who: "camera", amp: 5, freq: 24, seed: 3 }), { maxCount: 2 }),
    Object.assign(motion("shake3", "Camera shake (3-4 rats)", tI, 0.38, { kind: "shake", who: "camera", amp: 8, freq: 24, seed: 3 }), { minCount: 3, maxCount: 4 }),
    Object.assign(motion("shake5", "Camera shake (5 rats)", tI, 0.5, { kind: "shake", who: "camera", amp: 12, freq: 22, seed: 3 }), { minCount: 5 }),
  ];
  return effect("Jello: Rat explosion", ["jello", "light", "rats", "explosion", "painted"], r1((I + 14) * T * 100) / 100, layers, [
    { t: 0.01, type: "sound", name: "jelloRatGather" },
    { t: r1(G * T * 1000) / 1000, type: "sound", name: "jelloRatFuse" },
    { t: tI, type: "impact" },
    { t: tI, type: "sound", name: "jelloRatBoom", maxCount: 2 }, { t: tI, type: "sound", name: "jelloRatBoomBig", minCount: 3, maxCount: 4 }, { t: tI, type: "sound", name: "jelloRatBoomHuge", minCount: 5 },
    { t: tI, type: "hitstop", ms: 50, maxCount: 2 }, { t: tI, type: "hitstop", ms: 70, minCount: 3, maxCount: 4 }, { t: tI, type: "hitstop", ms: 90, minCount: 5 },
    { t: r1((tI + 0.02) * 1000) / 1000, type: "number" },
  ]);
})();

// the blast catching a neighbour: a smaller burst, one rat flung, crumbs
const ratSplash = (() => {
  const P0 = [0, 20], pw = 0.7, th = -60, sp = 420, draws = [];
  for (let q = 0; q <= 10; q++) {
    const t = q * T, x = P0[0] + Math.cos(th * Math.PI / 180) * (20 + sp * t), y = P0[1] + Math.sin(th * Math.PI / 180) * (20 + sp * t) + 0.5 * 950 * t * t;
    draws.push(D(t, q >= 1 && q <= 6 ? sideRat("r", x, y, 1.05, { pose: "fly", deg: 800 * t, seed: q }) : q === 7 ? poof("p", x, y - 6, 9, 2) : q === 8 ? poof("p", x - 3, y - 12, 5, 3) : {}));
  }
  return effect("Jello: Rat explosion (splash on a neighbour)", ["jello", "light", "rats", "explosion", "painted"], 1.0, [
    layer("cloud", "Burst", 0, 5 * T, { at: "target" }, [
      D(0, bloom("b", P0[0], P0[1], 8, 40, 0.42, -90, 21)),
      D(T, ...[[0, -6, 24], [-22, 6, 17], [22, 4, 17]].map(([x, y, r], i) => fire3(`f${i}`, P0[0] + x, P0[1] + y, r, i * 5))),
      D(2 * T, ...[[0, -18, 20], [-26, -4, 12], [26, -6, 12]].map(([x, y, r], i) => fire3(`f${i}`, P0[0] + x, P0[1] + y, r, i * 5 + 1))),
      D(3 * T, ...[[0, -28], [-30, -12], [30, -14]].map(([x, y], i) => ({ [`f${i}.s0`]: move(puff(5, 4, i), P0[0] + x - 6, P0[1] + y), [`f${i}.s1`]: move(puff(3.5, 4, i + 3), P0[0] + x + 8, P0[1] + y - 5) }))),
      D(4 * T, {}),
    ], styleFor(BOOM), { size: 3.5, seed: 5 }),
    layer("rat", "Flung rat", 0, 11 * T, { at: "target" }, draws, ratStyleM(BOOM), RATBRUSH),
    particles("crumbs", "Cheese crumbs", 0, 0.6, { at: "target", oy: 20 }, { count: 6, seed: 5, shape: "shard", colors: [CHEESE.base, CHEESE.light, CHEESE.dark], dir: -90, spread: 200, speed: [150, 320], gravity: 900, drag: 0.8, life: [0.35, 0.6], size: [2.5, 5], spin: [-600, 600], highlight: 0 }),
    motion("recoil", "Target recoil", 0, 0.26, { kind: "recoil", who: "targets", amp: 7 }),
  ], [{ t: 0, type: "impact" }, { t: 0.02, type: "number" }]);
})();

// ================= a rat joins the enemy (every [Rats] stack gained) =================
const ratPop = (() => {
  const seq = [
    ["run0", -70, 58, 0], ["run1", -42, 58, 0], ["leap", -14, 42, -14], ["sit", 6, 54, 0, 1.14, 0.8], ["sit", 6, 54, 0, 1, 1, true], ["sit", 6, 54, 0, 1, 0.95, true], ["run1", 10, 54, 0],
  ];
  const draws = seq.map(([pose, x, y, deg, sx, sy, mark], f) => D(f * T, sideRat("r", x, y, 1.5, { pose, deg, sx, sy, mark, seed: f })));
  draws.push(D(7 * T, poof("p", 14, 46, 12, 1), poof("q", 0, 52, 7, 2)), D(8 * T, poof("p", 16, 38, 7, 3), poof("q", -4, 46, 4, 4)), D(9 * T, {}));
  const dust = [[0, 8, 1], [1, 14, 2], [2, 18, 1.2]].map(([f, rx, w]) => D(f * T, ground("d", 60, rx, w * 2, 3 + f)));
  dust.push(D(3 * T, {}));
  return effect("Jello: a rat joins (Rats stack)", ["jello", "rats", "status", "painted"], 0.85, [
    layer("dust", "Landing dust", 3 * T, 4 * T, { at: "target", depth: "behind" }, dust, styleFor(SMOKE), { style: "wash", size: 2.5, seed: 4 }),
    layer("rat", "Rat (drawn)", 0, 10 * T, { at: "target" }, draws, ratStyleM(BOOM), RATBRUSH),
    motion("hop", "The card jolts", 3 * T, 0.2, { kind: "sink", who: "targets", amp: 3 }),
  ], [{ t: 0.01, type: "sound", name: "jelloRatAdd" }, { t: r1(3 * T * 1000) / 1000, type: "impact" }]);
})();

// ================= Cheese Toss: a tumbling wedge lobbed at the enemy, a cheesy splat =================
const cheese = (() => {
  const wedge = (deg, s = 1.8) => {
    const W = { "w.base": [[-15, -9, 1], [0, -5], [17, 0, 1], [0, 4.5], [-15, 9, 1], [-17.5, 0]], "w.dark": [[-15, 3, 1], [0, 2.5], [16, 0.6, 1], [0, 5.5], [-15, 9.5, 1], [-17, 6]],
      "w.light": [[-14, -8, 1], [0, -4.4], [14, -1.2, 1], [0, -2.4], [-13, -4.5]], "w.hole": at(ring(2.4, { n: 8 }), -7, -1), "w.hole2": at(ring(1.6, { n: 6 }), 4, 1.5), "w.hole3": at(ring(1.3, { n: 6 }), -11, 5) };
    return Object.fromEntries(Object.entries(W).map(([k, p]) => [k, at(rot(p, deg), 0, 0, s)]));
  };
  const cst = k => (k.endsWith("hole2") || k.endsWith("hole3") ? ratStyle(CHEESE)("w.hole") : ratStyle(CHEESE)(k));
  const flight = [0, 1, 2, 3].map(f => D(f * T, wedge(-30 + f * 80)));
  const IMP = 0.36, splatD = [
    D(0, { "s.base": splat(22, { arms: 7, seed: 3 }), "s.light": splat(11, { arms: 6, seed: 4, rot: 20 }), "s.core": move(puff(5, 4, 1), -2, -3) }),
    D(T, { "s.base": splat(36, { arms: 8, seed: 5, rot: 10 }), "s.dark": at(splat(30, { arms: 8, seed: 6, rot: 14 }), 2, 4), "s.light": splat(18, { arms: 7, seed: 7, rot: 24 }), "s.hole": at(ring(4, { n: 8 }), 8, 4), "s.hole2": at(ring(2.6, { n: 6 }), -9, -6) }),
    D(2 * T, { "s.base": splat(30, { arms: 8, seed: 8, rot: 18 }), "s.dark": at(splat(26, { arms: 8, seed: 9, rot: 20 }), 2, 5), "s.light": splat(12, { arms: 6, seed: 10, rot: 30 }), "s.hole": at(ring(3, { n: 8 }), 8, 6), "s.hole2": at(ring(2, { n: 6 }), -9, -4) },
      K.drops("s", [[-40, -30, 4, -140], [42, -26, 3.6, -40], [-46, 20, 3.2, 160], [44, 26, 3.2, 20]])),
    D(4 * T, { "s.base": at(splat(16, { arms: 6, seed: 11 }), 0, 8), "s.dark": at(splat(14, { arms: 6, seed: 12 }), 2, 12) }, K.drops("s", [[-50, -12, 3, -150], [54, -8, 2.6, -30], [-54, 40, 2.4, 140], [52, 46, 2.4, 40]])),
    D(6 * T, { "s.base": at(splat(7, { arms: 5, seed: 13 }), 0, 18) }),
    D(8 * T, {}),
  ];
  return effect("Jello: Cheese Toss (tumbling wedge)", ["jello", "light", "cheese", "basic", "painted"], 1.1, [
    motion("lunge", "Jello tosses", 0, 0.24, { kind: "lunge", who: "caster", amp: 8 }),
    layer("wedge", "Cheese wedge (lobbed)", 0.04, IMP - 0.04, { at: "target", from: "caster", lob: 70 }, flight, cst, { size: 2.2, edge: 0.3, seed: 4 },
      { keys: { travel: [[0, 0], [IMP - 0.04, 1]], rot: [[0, 0], [IMP - 0.04, 120]] } }),
    layer("splat", "Cheese splat", IMP, 9 * T, { at: "target" }, splatD, cst, { size: 3, seed: 6 }),
    layer("star", "Hit star", IMP, 2 * T, { at: "target" }, [D(0, bloom("b", 0, -2, 7, 30, 0.42, -90, 4)), D(T, {})], styleFor(BOOM), { size: 3, seed: 7 }),
    particles("crumbs", "Crumbs", IMP, 0.55, { at: "target" }, { count: 10, seed: 3, shape: "shard", colors: [CHEESE.base, CHEESE.light, CHEESE.dark], dir: -90, spread: 300, speed: [140, 340], gravity: 800, drag: 1, life: [0.3, 0.55], size: [2.5, 5], spin: [-500, 500], highlight: 0 }),
    motion("recoil", "Target recoil", IMP, 0.22, { kind: "recoil", who: "targets", amp: 7 }),
  ], [{ t: 0.02, type: "sound", name: "jelloCheeseThrow" }, { t: IMP, type: "impact" }, { t: IMP, type: "sound", name: "jelloCheeseHit" }, { t: IMP, type: "hitstop", ms: 45 }, { t: IMP + 0.02, type: "number" }]);
})();

// ================= Gnaw: a big rat face chomps twice, leaving bite marks =================
const gnaw = (() => {
  const upper = (y, s, open) => {
    const B = [[-38, -34], [-34, -12], [-22, -2], [-8, 1], [0, 2, 1], [8, 1], [22, -2], [34, -12], [38, -34], [20, -46], [0, -50], [-20, -46]];
    const parts = {
      "u.rdark": at(B.map(p => [p[0] * 1.02, p[1] + 3]), 0, 0),
      "u.rbase": wob(B, 0.8, Math.round(y)),
      "u.rlight": [[-30, -36, 1], [-12, -46], [8, -46], [22, -40, 1], [6, -40], [-14, -36]],
      "u.nose": [[-6, -18, 1], [6, -18, 1], [0, -10, 1]],
      "u.eyeL": at(ring(5.2, { n: 10 }), -15, -28), "u.eyeR": at(ring(5.2, { n: 10 }), 15, -28),
      "u.shine": at(ring(1.9, { n: 6 }), -16.6, -30), "u.shine2": at(ring(1.9, { n: 6 }), 13.4, -30),
      "u.earoL": at(ring(15, { n: 12 }), -34, -50), "u.earoR": at(ring(15, { n: 12 }), 34, -50),
      "u.earpL": at(ring(9, { n: 10 }), -33, -49), "u.earpR": at(ring(9, { n: 10 }), 33, -49),
      "u.wh0": taper(line({ x0: -14, y0: -12, x1: -46, y1: -18, n: 5 }), 1.1), "u.wh1": taper(line({ x0: -14, y0: -9, x1: -46, y1: -4, n: 5 }), 1.1),
      "u.wh2": taper(line({ x0: 14, y0: -12, x1: 46, y1: -18, n: 5 }), 1.1), "u.wh3": taper(line({ x0: 14, y0: -9, x1: 46, y1: -4, n: 5 }), 1.1),
      "u.toothL": [[-9, 0, 1], [-1, 0, 1], [-1.5, 18 + open, 1], [-8.5, 17 + open, 1]], "u.toothR": [[1, 0, 1], [9, 0, 1], [8.5, 17 + open, 1], [1.5, 18 + open, 1]],
    };
    return Object.fromEntries(Object.entries(parts).map(([k, p]) => [k, at(p, 0, y, s)]));
  };
  const lower = (y, s) => {
    const B = [[-28, 22], [-24, 6], [-12, -1], [0, -2, 1], [12, -1], [24, 6], [28, 22], [0, 30]];
    const parts = { "l.rdark": at(B, 0, 3), "l.rbase": wob(B, 0.6, Math.round(y)), "l.rlight": [[-20, 6, 1], [-8, 0], [6, 0], [-6, 3]],
      "l.toothL": [[-7, 0, 1], [-1, 0, 1], [-1.5, -9, 1], [-6.5, -8.5, 1]], "l.toothR": [[1, 0, 1], [7, 0, 1], [6.5, -8.5, 1], [1.5, -9, 1]] };
    return Object.fromEntries(Object.entries(parts).map(([k, p]) => [k, at(p, 0, y, s)]));
  };
  const st = k => { const t = k.split(".").pop(); if (/^eye/.test(t)) return ratStyle()("x.eye"); if (/^shine/.test(t)) return ratStyle()("x.shine");
    if (/^earo/.test(t)) return { role: "base", color: RAT.base, z: 0.5 }; if (/^wh/.test(t)) return { role: "base", color: RAT.ink, z: 6 }; return ratStyle()(k); };
  const C1 = 2 * T, C2 = 5 * T;
  const draws = [
    D(0, upper(-64, 0.8, 0), lower(52, 0.8)),
    D(T, upper(-78, 1.05, 2), lower(64, 1.05)),
    D(2 * T, upper(-20, 1.1, 0), lower(16, 1.1)),          // chomp
    D(3 * T, upper(-36, 1.12, 0), lower(30, 1.12)),
    D(4 * T, upper(-62, 1.18, 3), lower(54, 1.18)),
    D(5 * T, upper(-18, 1.24, 0), lower(14, 1.24)),        // CHOMP
    D(6 * T, upper(-24, 1.26, 0), lower(20, 1.26)),
    D(7 * T, upper(-70, 1.1, 0), lower(62, 1.1)),
    D(8 * T, {}),
  ];
  // bite marks: two dark notches left on the card, then they crumble
  const notch = (x, y, r, seed) => ({ [`m${seed}.dark`]: at(arc({ r, sq: 0.7, a0: 200, a1: 340, n: 8 }).concat(arc({ r: r * 0.55, sq: 0.5, a0: 340, a1: 200, n: 8 })).map(p => [p[0], p[1], 0]), x, y) });
  const marks = [D(0, notch(-8, 2, 14, 1), notch(10, 2, 14, 2)), D(3 * T, notch(-8, 4, 12, 1), notch(10, 4, 12, 2)), D(5 * T, notch(-8, 6, 7, 1), notch(10, 6, 7, 2)), D(6 * T, {})];
  return effect("Jello: Gnaw (rat jaws)", ["jello", "light", "bite", "skill", "painted"], 1.0, [
    layer("jaws", "Rat jaws (drawn)", 0, 8 * T, { at: "target" }, draws, st, { size: 2, edge: 0.3, bites: 0.15, seed: 5 }),
    layer("marks", "Bite marks", C2 + T, 7 * T, { at: "target" }, marks, styleFor(RAT), { style: "dry", size: 2.5, seed: 6 }),
    layer("star", "Chomp star", C1, T, { at: "target", oy: 0 }, [D(0, bloom("b", 0, 0, 6, 22, 0.45, -90, 3))], styleFor(BOOM), { size: 3, seed: 3 }),
    layer("star2", "CHOMP star", C2, 2 * T, { at: "target" }, [D(0, bloom("b", 0, 0, 8, 40, 0.4, -80, 5)), D(T, bloom("b", 0, -2, 9, 50, 0.34, -70, 6))], styleFor(BOOM), { size: 3.5, seed: 4 }),
    particles("chips", "Chips", C2, 0.5, { at: "target" }, { count: 12, seed: 7, shape: "shard", colors: [RAT.shine, RAT.light, BOOM.light], dir: -90, spread: 360, speed: [160, 360], gravity: 700, drag: 1.2, life: [0.25, 0.5], size: [2.5, 5], spin: [-700, 700], highlight: 0 }),
    motion("shake1", "Chomp", C1, 0.1, { kind: "shake", who: "targets", amp: 4, freq: 30, seed: 2 }),
    motion("recoil", "Target recoil", C2, 0.26, { kind: "recoil", who: "targets", amp: 9 }),
    motion("shake", "Camera shake", C2, 0.16, { kind: "shake", who: "camera", amp: 4, freq: 26, seed: 5 }),
  ], [{ t: 0.01, type: "sound", name: "jelloGnawCast" }, { t: r1(C1 * 1000) / 1000, type: "sound", name: "jelloGnawChomp" },
    { t: r1(C2 * 1000) / 1000, type: "impact" }, { t: r1(C2 * 1000) / 1000, type: "sound", name: "jelloGnawHit" }, { t: r1(C2 * 1000) / 1000, type: "hitstop", ms: 70 }, { t: r1((C2 + 0.02) * 1000) / 1000, type: "number" }]);
})();

// ---- music notes Jello whistles (rising and swaying like the heal crosses) ----
const note3 = (key, x, y, s, deg) => {
  const head = ring(4.8, { sq: 0.74, rot: -24, n: 10 }), stem = taper(line({ x0: 4.2, y0: -1, x1: 4.6, y1: -22, n: 6 }), 1.5, 0.5), flag = taper(line({ x0: 4.6, y0: -22, x1: 11, y1: -11, bend: -4, n: 6 }), 1.8, 0.3);
  const P = { [`${key}.dark`]: at(head, 1.2, 1.4), [`${key}.base`]: head, [`${key}.s0`]: stem, [`${key}.s1`]: flag, [`${key}.light`]: at(ring(1.6, { n: 6 }), -1.6, -1.2) };
  return Object.fromEntries(Object.entries(P).map(([k, p]) => [k, at(rot(p, deg), x, y, s)]));
};
const notesAt = (n0, frames, spots) => Array.from({ length: frames }, (_, f) => {
  const parts = {};
  spots.forEach(([x0, s, b], i) => {
    const a = f - b; if (a < 0 || a > 6) return;
    const y = -40 - a * 11, x = x0 + Math.sin(a * 0.9 + i) * 7, deg = Math.sin(a * 0.8 + i) * 16;
    if (a <= 5) Object.assign(parts, note3(`n${i}`, x, y, 1.5 * s * [0.5, 1, 1.05, 1, 0.95, 0.8][a], deg));
    else parts[`n${i}.base`] = move(puff(2.2 * s, 4, i + a), x, y);
  });
  return D(f * T, parts);
});
// a running rat that travels from the caster to a target (anchor.from), seen from above
const runner = (id, name, start, dur, ox, at_ = "target", s = 1.2) => layer(id, name, start, dur, { at: at_, from: "caster", aim: true, ox }, Array.from({ length: Math.ceil(dur / T) + 1 }, (_, f) => D(f * T, f * T < dur - 0.02 ? topRat("t", s, f % 2) : {})), ratStyle(BOOM), RATBRUSH,
  { keys: { travel: [[0, 0], [dur, 1]] } });

// ================= Call the Pack: Jello whistles, rats scurry across and leap onto the enemy =================
const ratCall = (() => {
  const runs = [[-16, 0.22], [14, 0.3], [0, 0.38]];
  const arrive = 0.38 + 0.42;
  return effect("Jello: Call the Pack (whistle, rats run)", ["jello", "rats", "skill", "painted"], 1.1, [
    layer("notes", "Whistled notes", 0, 10 * T, { at: "caster" }, notesAt(0, 10, [[-20, 1, 0], [18, 0.9, 1], [-2, 1.1, 3]]), styleFor(NOTE), { size: 2, edge: 0.3, bites: 0.15, seed: 5 }),
    motion("hop", "Jello hops", 0, 0.3, { kind: "hop", who: "caster", amp: 6 }),
    ...runs.map(([ox, st], i) => runner(`run${i}`, `Running rat ${i + 1}`, st, 0.42, ox)),
  ], [{ t: 0.01, type: "sound", name: "jelloRatCall" }, { t: r1(arrive * 100) / 100, type: "impact" }, { t: r1(arrive * 100) / 100, type: "number" }]);
})();

// ================= Infestation: the sky dims, Jello whistles, a stampede of rats floods every enemy =================
const infestation = (() => {
  const runs = [[-30, 0.3], [24, 0.36], [-8, 0.42], [36, 0.48], [-38, 0.54], [10, 0.6], [-20, 0.66]];
  const arrive = 0.66 + 0.45;
  const dust = Array.from({ length: 9 }, (_, f) => { const parts = {}; [[-34, 0], [30, 1], [0, 2], [-12, 4]].forEach(([x, b], i) => { const a = f - b; if (a < 0 || a > 5) return;
    Object.assign(parts, CM.puff3(`d${i}`, x + a * 2, 56 - a * 5, [8, 14, 17, 16, 12, 6][a], 5, i * 7 + a)); }); return D(f * T, parts); });
  return effect("Jello: Infestation (rat stampede)", ["jello", "rats", "ultimate", "painted"], 1.7, [
    { id: "dark", name: "The sky dims", type: "flash", start: 0.05, dur: 1.4, anchor: { at: "field" }, transform: { scale: 1, alpha: 0.32 }, flash: { shape: "tint", color: "#2a1a22" } },
    layer("lines", "Whistle lines", 0, 4 * T, { at: "caster" }, [D(0, burstLines("e", 0, -10, 10, 50, 74, 2.6, 3)), D(T, burstLines("e", 0, -10, 10, 62, 92, 2.2, 4)), D(2 * T, burstLines("e", 0, -10, 10, 74, 104, 1.4, 5)), D(3 * T, {})],
      k => ({ role: "highlight", color: NOTE.light, z: 1 }), { style: "dry", size: 2, seed: 7 }),
    layer("notes", "Whistled notes", 0, 12 * T, { at: "caster" }, notesAt(0, 12, [[-24, 1.1, 0], [20, 1, 1], [-4, 1.2, 2], [30, 0.8, 4], [-30, 0.8, 5]]), styleFor(NOTE), { size: 2, edge: 0.3, bites: 0.15, seed: 5 }),
    motion("hop", "Jello hops", 0, 0.34, { kind: "hop", who: "caster", amp: 9 }),
    ...runs.map(([ox, st], i) => runner(`run${i}`, `Stampede rat ${i + 1}`, st, 0.45, ox, "each", 1.25)),
    layer("dust", "Stampede dust", 0.78, 9 * T, { at: "each", depth: "behind" }, dust, styleFor(SMOKE), { style: "wash", size: 4, seed: 6 }),
    motion("rumble", "Stampede rumble", 0.4, 0.8, { kind: "shake", who: "camera", amp: 2.5, freq: 18, seed: 9 }),
    motion("shake", "The rats pile on", r1(arrive * 100) / 100, 0.3, { kind: "shake", who: "targets", amp: 5, freq: 26, seed: 4 }),
  ], [{ t: 0.01, type: "sound", name: "jelloInfestation" }, { t: r1(arrive * 100) / 100, type: "impact" }, { t: r1(arrive * 100) / 100, type: "number" }]);
})();

const out = { jelloCheese: cheese, jelloRatCall: ratCall, jelloGnaw: gnaw, jelloInfestation: infestation, jelloRatPop: ratPop, jelloRatBoom: ratBoom, jelloRatSplash: ratSplash };
module.exports = { out };
if (require.main === module) {
  const body = Object.entries(out).map(([id, def]) => `  ${id}: ${JSON.stringify(def)},`).join("\n");
  const file = path.join(__dirname, "../../data/fx-jello.js");
  fs.writeFileSync(file, `// Jello's kit, drawn by tools/fx-art/jello.js (run it again after changing the drawings). Format: js/fx-core.js.
// Edits made in FloofStudio's VFX Studio are saved to data/dev-overrides.js and win over this file.
// jelloRatBoom: the rat explosion, played with { count: stacks } (js/battle-board.js); jelloRatSplash: its neighbours.
Object.assign(FG.VFX.fx, {\n${body}\n});
`);
  for (const [id, def] of Object.entries(out)) fs.writeFileSync(`${process.env.FXOUT || "/tmp"}/${id}.json`, JSON.stringify(def));
  console.log("wrote", file, Object.keys(out).join(", "));
}
