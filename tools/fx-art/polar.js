// Draws Polar's kit as VFX library effects (data/fx-polar.js), in the painterly cel-shaded style of docs/VFX_STYLE.md.
// Polar is a Wind gunslinger and a showman: gun kata, dance steps, a spotlight. His wind is mint and white, his guns gunmetal,
// and every shot has a hot pale-gold muzzle flash. Everything is quick and crisp: short flashes, instant tracers, small hit-stops,
// like DRLa's needle. The one slow moment is Center Stage, where the whole board goes dark and a spotlight finds him.
// Run: node tools/fx-art/polar.js   (writes data/fx-polar.js; the effects stay editable in FloofStudio's VFX Studio)
const fs = require("fs"), path = require("path");
const K = require("./water-kit");
const { arc, line, merge, rnd, r1 } = K;
const CM = require("./common");
const { styleFor, motion, particles, effect, move, taper, starPts, puff, groundRing } = CM;
const T = 1 / 12;
const D = (t, ...parts) => ({ t, parts: merge(...parts) });
const ms = t => r1(t * 1000) / 1000;

// ---- palettes: mint wind, gunmetal, the muzzle's pale gold, the spotlight's cream ----
const PALS = {
  M: { dark: "#3f8f6a", base: "#a6e4bf", light: "#e4fbea", core: "#ffffff" },
  G: { dark: "#1c232c", base: "#4a5664", light: "#9aa8b6", core: "#e6eef6" },
  Y: { dark: "#a0700f", base: "#f6c445", light: "#fff0a0", core: "#ffffff" },
  S: { dark: "#cdb67e", base: "#fff1c4", light: "#fffbe8", core: "#ffffff" },
  // deep wind: the same mint, saturated and dark enough to read on the pale parts of the board (Riposte, the tornado)
  D: { dark: "#0b3f31", base: "#178a64", light: "#5fd6a2", core: "#dfffee" },
};
const mstyle = k => styleFor(PALS[k[0]] || PALS.M)(k);
const layer = (id, name, start, dur, anchor, drawings, brush = {}, extra = {}) => Object.assign({
  id, name, type: "shape", start, dur, anchor, transform: { scale: 1, alpha: 1 },
  shape: { shapes: K.toShapes(drawings, mstyle), brush: Object.assign({ style: "gouache", size: 2.2, edge: 0.28, streaks: 0.4, seed: 3 }, brush) } }, extra);
const SHARP = { size: 2, edge: 0.2, bites: 0.08, streaks: 0.25 };
const WIND = { style: "wash", size: 2.3, edge: 0.25, streaks: 0.35, seed: 5 };

// ---- drawing helpers ----
// a muzzle flash: a hot four-to-six point star, gold outside, white heart
const muzzle = (key, x, y, r, deg, seed, n = 5) => ({
  [`Y${key}.dark`]: move(starPts(n, r * 1.08, 0.36, deg + 5, seed + 1), x + 1, y + 1.5),
  [`Y${key}.base`]: move(starPts(n, r, 0.36, deg, seed), x, y),
  [`Y${key}.light`]: move(starPts(n, r * 0.62, 0.42, deg - 6, seed + 2), x, y),
  [`Y${key}.core`]: move(puff(r * 0.24, 4, seed + 3), x, y) });
// a tracer: a thin white-mint streak trailing behind the bullet (the layer is aimed: "up" is the way it flies)
const tracer = (key, len, w) => ({
  [`M${key}.base`]: taper(line({ x0: 0, y0: len, x1: 0, y1: 0, n: 8 }), w, 0.85, 2),
  [`M${key}.core`]: taper(line({ x0: 0, y0: len * 0.55, x1: 0, y1: 0, n: 6 }), w * 0.45, 0.9, 3),
  [`Y${key}h.core`]: move(puff(w * 0.55, 3, 4), 0, 0) });
// a bold tracer: the same streak over a deep-green underlay, with a gold head (it reads on light and dark backgrounds)
const boldTracer = (key, len, w) => ({
  [`D${key}u.dark`]: taper(line({ x0: 0, y0: len * 1.05, x1: 0, y1: -w * 0.6, n: 8 }), w * 1.9, 0.85, 1),
  [`D${key}.base`]: taper(line({ x0: 0, y0: len, x1: 0, y1: 0, n: 8 }), w * 1.25, 0.85, 2),
  [`M${key}.light`]: taper(line({ x0: 0, y0: len * 0.6, x1: 0, y1: 0, n: 6 }), w * 0.6, 0.9, 3),
  [`Y${key}h.base`]: move(puff(w * 0.75, 3, 4), 0, 0), [`Y${key}h.core`]: move(puff(w * 0.4, 3, 5), 0, 0) });
// a bold hit: the spark with a dark rim under it, so the burst has an edge
const boldSpark = (key, x, y, r, seed) => Object.assign({ [`D${key}rim.dark`]: move(starPts(7, r * 1.16, 0.3, -90 + seed * 7, seed), x + 1, y + 1.5) }, spark(key, x, y, r, seed));
// a hit: a sharp pale burst with rays
const spark = (key, x, y, r, seed, pal = "Y") => ({
  [`${pal}${key}.base`]: move(starPts(7, r, 0.3, -90 + seed * 7, seed), x, y),
  [`${pal}${key}.light`]: move(starPts(7, r * 0.6, 0.36, -80 + seed * 7, seed + 1), x, y),
  [`${pal}${key}.core`]: move(puff(r * 0.22, 4, seed + 2), x, y) });
const rays = (key, cx, cy, k, r0, r1v, w, seed, pal = "M") => Object.fromEntries(Array.from({ length: k }, (_, i) => {
  const a = (i / k * 360 + (rnd(seed, i, 1) - 0.5) * 24) * Math.PI / 180, j = 0.8 + rnd(seed, i, 2) * 0.4;
  return [`${pal}${key}${i}.${i % 2 ? "light" : "base"}`, taper(line({ x0: cx + Math.cos(a) * r0 * j, y0: cy + Math.sin(a) * r0 * j, x1: cx + Math.cos(a) * r1v * j, y1: cy + Math.sin(a) * r1v * j, n: 5 }), w, 0.3, seed + i)];
}));
// a gust curl: a tapered arc of wind around (cx, cy), from angle a0 to a1
const curl = (key, cx, cy, r, sq, a0, a1, w, seed, tone = "base", pal = "M") => ({ [`${pal}${key}.${tone}`]: taper(arc({ cx, cy, r, sq, a0, a1, n: 16 }), w, 0.6, seed) });
// a twinkle: a four-point star (a hat-tip glint)
const twinkle = (key, x, y, r, deg = 0, pal = "S") => ({ [`${pal}${key}.base`]: move(starPts(4, r, 0.22, deg - 90, 2), x, y), [`${pal}${key}.core`]: move(puff(r * 0.2, 3, 3), x, y) });
// horizontal speed lines (a dash, a side-step)
const speed = (key, x, y, n, len, w, seed, dir = 1) => merge(...Array.from({ length: n }, (_, i) => {
  const yy = y + (i - (n - 1) / 2) * 16 + (rnd(seed, i, 1) - 0.5) * 6, l = len * (0.6 + rnd(seed, i, 2) * 0.5), x0 = x + (rnd(seed, i, 3) - 0.5) * 14;
  return { [`M${key}${i}.${i % 2 ? "light" : "base"}`]: taper(line({ x0: x0 + l * dir, y0: yy, x1: x0, y1: yy, n: 5 }), w, 0.8, seed + i) };
}));
// the outline of a card (Polar's ghost when he side-steps), slightly squashed by `k`
const cardGhost = (key, x, k, tone) => {
  const W = 52, H = 74, pts = [[-W, -H, 1], [W, -H, 1], [W, H, 1], [-W, H, 1]].map(p => [r1(p[0] * k + x), r1(p[1] * (2 - k) * 0.98), 1]);
  return { [`M${key}.${tone}`]: taper(pts.concat([pts[0]]).flatMap((p, i, a) => i < 4 ? line({ x0: p[0], y0: p[1], x1: a[i + 1][0], y1: a[i + 1][1], n: 4 }) : []), 5, 0.5, 3) };
};

// ================= Trick Shot (basic): a quick spin, a muzzle star, a tracer, a crisp hit =================
const trickShot = (() => {
  const FIRE = 0.2, FLY = 0.07, IMP = ms(FIRE + FLY);
  const spin = [0, 1, 2, 3].map(f => D(f * T * 0.75, curl("s", 0, 30, 62, 0.32, 200 + f * 70, 330 + f * 70, 6, f), curl("s2", 0, 30, 50, 0.32, 20 + f * 70, 120 + f * 70, 4, f + 3, "light"))).concat([D(3 * T, {})]);
  const flash = [D(0, muzzle("m", 14, -78, 22, -90, 3)), D(T * 0.6, muzzle("m", 14, -80, 15, -70, 5, 4)), D(T * 1.2, {})];
  const fly = [D(0, tracer("t", 70, 5))];
  const hit = [D(0, spark("h", 0, -6, 20, 2)), D(T * 0.6, spark("h", 0, -8, 30, 4), rays("r", 0, -8, 8, 26, 46, 2.6, 3)), D(T * 1.4, spark("h", 0, -8, 14, 6, "M")), D(2 * T, {})];
  return effect("Polar: Trick Shot (a quick spin, a muzzle flash, a tracer and a crisp hit)", ["polar", "wind", "basic", "painted"], 0.85, [
    layer("spin", "Wind curls as he spins", 0.02, 4 * T, { at: "caster" }, spin, WIND),
    layer("flash", "Muzzle flash", FIRE, 2 * T, { at: "caster" }, flash, SHARP),
    layer("fly", "The tracer", FIRE, FLY + 0.03, { at: "target", from: "caster", aim: true }, fly, SHARP, { keys: { travel: [[0, 0], [FLY, 1]] } }),
    layer("hit", "The bullet hits", IMP, 3 * T, { at: "target" }, hit, SHARP),
    particles("ricochet", "Ricochet sparks", IMP, 0.4, { at: "target", oy: -8 }, { count: 9, seed: 4, shape: "shard", colors: [PALS.Y.base, PALS.Y.light, PALS.M.light], dir: -60, spread: 120, speed: [220, 460], gravity: 500, drag: 1.4, life: [0.2, 0.4], size: [2, 4], spin: [-600, 600], highlight: 0 }),
    motion("spinMove", "Polar spins", 0.02, 0.24, { kind: "hop", who: "caster", amp: 5 }),
    motion("recoil", "Target recoil", IMP, 0.2, { kind: "recoil", who: "targets", amp: 8 }),
  ], [{ t: 0.01, type: "sound", name: "polarSpin" }, { t: FIRE, type: "sound", name: "polarShot" }, { t: IMP, type: "impact" }, { t: IMP, type: "sound", name: "polarShotHit" }, { t: IMP, type: "hitstop", ms: 40 }, { t: ms(IMP + 0.02), type: "number" }]);
})();

// ================= Center Stage: the lights go down, Polar glides to the middle of the board, a spotlight slams on him =================
const centerStage = (() => {
  const DIM = 0.02, SLAM = 0.5, END = 2.35;
  // the cone: narrow at the rig high above, wide where it lands on him, a pool of light at his feet
  const cone = (g, f) => {
    const top = -430, bot = 96, wt = 26, wb = 92 * g, wob = Math.sin(f * 1.3) * 2;
    return { "Sc.base": [[-wt + wob, top, 1], [wt + wob, top, 1], [wb, bot, 1], [-wb, bot, 1]],
      "Sc.light": [[-wt * 0.4 + wob, top, 1], [wt * 0.4 + wob, top, 1], [wb * 0.45, bot, 1], [-wb * 0.45, bot, 1]],
      "Sp.light": move(arc({ r: wb * 1.05, sq: 0.22, a0: 0, a1: 360, n: 24 }), 0, bot), "Sp.core": move(arc({ r: wb * 0.6, sq: 0.2, a0: 0, a1: 360, n: 20 }), 0, bot) };
  };
  const light = [D(0, cone(0.6, 0)), D(T, cone(1.08, 1)), ...Array.from({ length: 16 }, (_, f) => D((2 + f) * T, cone(1 + (f % 2 ? 0.015 : 0), f)))];
  // the gold ring at his feet, then a wind swirl as he strikes a pose
  const ringD = [[30, 7], [60, 6], [82, 4.5], [92, 3], [96, 2]].map(([rx, w], i) => D(i * T, groundRing("Yr", 92, rx, w, 3 + i, i > 3 ? 20 : 0))).concat([D(5 * T, {})]);
  const pose = [0, 1, 2, 3, 4].map(f => D(f * T, curl("a", 0, 20, 70 + f * 8, 0.4, 190 + f * 40, 300 + f * 40, 6 - f, f), curl("b", 0, 20, 58 + f * 8, 0.4, 10 + f * 40, 110 + f * 40, 5 - f, f + 4, "light"))).concat([D(5 * T, {})]);
  const glints = [0, 1, 2, 3, 4, 5].map(f => D(f * T, f < 5 ? merge(twinkle("g0", -44, -60, [6, 12, 9, 5, 3][f], f * 20), twinkle("g1", 48, -30, [3, 8, 12, 7, 4][f], 45 - f * 15)) : {}));
  return effect("Polar: Center Stage (the board goes dark, he glides to the middle, a spotlight slams on)", ["polar", "wind", "skill", "allies", "covers-status", "painted"], END, [
    { id: "dark", name: "The lights go down (a lit hole on him, in the middle of the board)", type: "flash", start: DIM, dur: ms(END - DIM - 0.05), anchor: { at: "field" }, transform: { scale: 1, alpha: 0.82 },
      keys: { alpha: [[0, 0], [0.3, 0.75], [SLAM - DIM, 1, "out"], [END - 0.6, 1], [END - DIM - 0.1, 0]] }, flash: { shape: "spot", color: "#04060b", radius: 135 } },
    motion("center", "Polar glides to the middle of the board", 0.08, ms(END - 0.25), { kind: "center", who: "caster" }),
    Object.assign(layer("light", "The spotlight", SLAM, 18 * T, { at: "center", depth: "front" }, light, { style: "wash", size: 3, edge: 0.4, streaks: 0.2, seed: 7 }),
      { keys: { alpha: [[0, 0.75], [T, 0.32], [17 * T, 0.22], [18 * T, 0]] } }),
    layer("ring", "A gold ring at his feet", ms(SLAM + 0.04), 6 * T, { at: "center" }, ringD, SHARP),
    layer("pose", "Wind swirls as he strikes a pose", ms(SLAM + 0.1), 6 * T, { at: "center" }, pose, WIND),
    layer("glints", "Glints", ms(SLAM + 0.16), 6 * T, { at: "center" }, glints, SHARP),
    particles("dust", "Dust drifts in the light", ms(SLAM + 0.05), 1.3, { at: "center", oy: -60 }, { emit: "stream", rate: 18, count: 22, seed: 3, shape: "dot", colors: [PALS.S.light, PALS.S.core], dir: 90, spread: 60, speed: [8, 26], gravity: -6, drag: 0.3, life: [0.9, 1.4], size: [1.5, 3], spin: [0, 0], highlight: 0, area: 70 }),
    motion("poseMove", "He strikes a pose", ms(SLAM + 0.08), 0.32, { kind: "hop", who: "caster", amp: 8 }),
  ], [{ t: DIM, type: "sound", name: "polarSpotDim" }, { t: SLAM, type: "sound", name: "polarSpotSlam" }, { t: SLAM, type: "impact" }, { t: ms(SLAM + 0.12), type: "sound", name: "polarCymbal" }]);
})();

// ================= Cut In: a gold-edged gust streaks him to the ally, a boot stomp, a hat-tip glint =================
const cutIn = (() => {
  const GO = 0.04, FLY = 0.18, IMP = ms(GO + FLY);
  const streak = [0, 1, 2].map(f => D(f * T * 0.5, { [`Ms${f}.base`]: taper(line({ x0: 0, y0: 120 + f * 10, x1: 0, y1: 0, n: 8 }), 20 - f * 3, 0.85, f), "Ms.light": taper(line({ x0: 0, y0: 80, x1: 0, y1: 4, n: 6 }), 8, 0.9, 5),
    "Ye.light": taper(line({ x0: 9, y0: 100, x1: 7, y1: 6, n: 6 }), 2.6, 0.9, 6), [`Ys${f}.core`]: move(puff(6, 4, f), 0, 0) }));
  const stomp = [D(0, groundRing("Ms", 70, 36, 7, 2), spark("p", 0, 60, 14, 3, "M")), D(T, groundRing("Ms", 70, 64, 5, 3, 0), rays("r", 0, 66, 6, 30, 56, 3, 2)), D(2 * T, groundRing("Ms", 70, 84, 3, 4, 20)), D(3 * T, {})];
  const glint = [0, 1, 2, 3, 4].map(f => D(f * T, f < 4 ? twinkle("t", 30, -72, [8, 16, 11, 5][f], f * 22) : {}));
  return effect("Polar: Cut In (a gust carries him to the ally, a boot stomp, a hat-tip glint)", ["polar", "wind", "skill", "allies", "painted"], 1.05, [
    layer("streak", "A gust streaks him across", GO, FLY + 0.04, { at: "target", from: "caster", aim: true }, streak, WIND, { keys: { travel: [[0, 0], [FLY, 1, "out"]] } }),
    layer("stomp", "Boot stomp", IMP, 4 * T, { at: "target" }, stomp, SHARP),
    layer("glint", "Hat-tip glint", ms(IMP + 0.16), 5 * T, { at: "target" }, glint, SHARP),
    particles("dust", "Dust kicks up", IMP, 0.5, { at: "target", oy: 66 }, { count: 10, seed: 6, shape: "dot", colors: [PALS.M.base, PALS.M.light, PALS.G.light], dir: -90, spread: 160, speed: [90, 220], gravity: 380, drag: 1.5, life: [0.3, 0.5], size: [2.5, 5], spin: [0, 0], highlight: 0 }),
    motion("dash", "Polar dashes in", GO, 0.34, { kind: "lunge", who: "caster", amp: 60 }),
    motion("brace", "The ally is braced", IMP, 0.24, { kind: "hop", who: "targets", amp: 4 }),
  ], [{ t: 0.01, type: "sound", name: "polarDash" }, { t: IMP, type: "impact" }, { t: IMP, type: "sound", name: "polarStomp" }, { t: ms(IMP + 0.18), type: "sound", name: "polarTwinkle" }]);
})();

// ================= Bullet Ballet (ultimate): he spins in a vortex twirling both guns; then the board fires one shot per hit =================
// The cast is polarBallet; each shot the battle plays polarBalletShot on the enemy it hits (one per damage), and on the last one
// polarBalletFinale with { count: shots } (3-4, 5-6, 7-8: a bigger finish; 8 ends on a big gold bang).
const ballet = (() => {
  const IMP = 0.6;
  // a funnel of wind rings around him: narrow at his feet, wide above his head, spinning. It grows from the ground, roars through the
  // whole volley (the cast plays for { count: shots }: more shots, a longer storm), then lifts and thins out. Drawn in pieces so the
  // tiers share their frames: the first stretch always plays, the longer tiers add stretches, and each tier has its own fade.
  const RINGS = 7;
  const ring = (f, fade) => merge(...Array.from({ length: RINGS }, (_, i) => {
    const grow = Math.min(1, f / 4);
    if (i / RINGS > grow + 0.05 || (fade > 0 && i / RINGS < fade * 0.9)) return {};   // grows bottom-up, dies bottom-up
    const y = 62 - i * 32 - fade * 40, r = 16 + i * 14 + Math.sin(f * 0.9 + i) * 3, a0 = f * 47 + i * 41, w = (3.4 + i * 0.6) * (1 - fade * 0.6), cx = Math.sin(f * 0.7 + i * 0.6) * 4;
    return merge(curl(`t${i}`, cx, y, r, 0.3, a0, a0 + 170, w, 3 + f + i * 5, i % 3 ? "base" : "dark", "D"),
      i % 2 ? curl(`u${i}`, cx, y, r * 0.92, 0.3, a0 + 190, a0 + 290, w * 0.6, 3 + f + i * 7, "light", "M") : {});
  }));
  const stretch = (f0, f1) => Array.from({ length: f1 - f0 }, (_, k) => D(k * T, ring(f0 + k, 0)));
  const fadeOut = f0 => Array.from({ length: 5 }, (_, k) => D(k * T, k < 4 ? ring(f0 + k, (k + 1) / 4) : {}));
  const CUT = [0, 13, 17, 23];   // frames: always to 13; 5+ shots to 17; 7+ shots to 23
  const tiers = [[0, 4, 1], [5, 6, 2], [7, 9, 3]];
  const fit = (lo, hi) => ({ minCount: lo, maxCount: hi });
  const storm = [
    layer("tornado", "The tornado rises and spins", 0.02, CUT[1] * T, { at: "caster" }, stretch(0, CUT[1]), WIND),
    Object.assign(layer("tornado2", "It keeps spinning (5+ shots)", 0.02 + CUT[1] * T, (CUT[2] - CUT[1]) * T, { at: "caster" }, stretch(CUT[1], CUT[2]), WIND), fit(5, 9)),
    Object.assign(layer("tornado3", "It keeps spinning (7+ shots)", 0.02 + CUT[2] * T, (CUT[3] - CUT[2]) * T, { at: "caster" }, stretch(CUT[2], CUT[3]), WIND), fit(7, 9)),
    ...tiers.map(([lo, hi, c], ti) => Object.assign(layer(`fade${ti}`, `It lifts and thins out (${lo}-${hi} shots)`, 0.02 + CUT[c] * T, 5 * T, { at: "caster" }, fadeOut(CUT[c]), WIND), fit(lo, hi))),
  ];
  const lifeOf = c => (CUT[c] + 4) * T;
  const rumble = tiers.map(([lo, hi, c], ti) => Object.assign(motion(`rumble${ti}`, `The board rumbles (${lo}-${hi})`, 0.15, lifeOf(c) - 0.2, { kind: "shake", who: "camera", amp: 2.5 + ti, freq: 22, seed: 4 }), fit(lo, hi)));
  const debris = tiers.map(([lo, hi, c], ti) => Object.assign(particles(`debris${ti}`, `Leaves and dust whirl up (${lo}-${hi})`, 0.1, lifeOf(c), { at: "caster", oy: 50 }, { emit: "stream", rate: 26, emitFor: lifeOf(c) - 0.5, seed: 6 + ti, shape: "shard", colors: [PALS.D.base, PALS.D.dark, PALS.M.light, PALS.Y.base], dir: -90, spread: 70, speed: [160, 300], gravity: -60, drag: 0.8, life: [0.5, 0.9], size: [2.5, 5], spin: [-900, 900], stretch: 1.3, highlight: 0 }), fit(lo, hi)));
  const twirl = Array.from({ length: 7 }, (_, f) => D(f * T, ...[0, 1].map(i => { const a = (f * 62 + i * 180) * Math.PI / 180; return twinkle(`g${i}`, r1(Math.cos(a) * 34), r1(-10 + Math.sin(a) * 16), 8 + (f % 2) * 4, f * 30, "Y"); })));
  return effect("Polar: Bullet Ballet (a tornado rises around him; the shots fly out of it, one per hit)", ["polar", "wind", "ultimate", "painted"], 2.5, [
    ...storm, ...rumble, ...debris,
    layer("twirl", "The guns twirl in the eye of the storm", 0.04, 7 * T, { at: "caster" }, twirl, SHARP),
    particles("gust", "A gust bursts out as it forms", 0.22, 0.5, { at: "caster" }, { count: 18, seed: 2, shape: "shard", colors: [PALS.D.base, PALS.M.light, PALS.M.core], dir: -90, spread: 360, speed: [220, 420], gravity: 0, drag: 1.6, life: [0.3, 0.5], size: [2.5, 5], spin: [-400, 400], stretch: 1.4, highlight: 0 }),
    motion("spinMove", "He rises in the wind", 0.02, 0.5, { kind: "hop", who: "caster", amp: 10 }),
  ], [{ t: 0.01, type: "sound", name: "polarBalletCall" }, { t: 0.1, type: "sound", name: "polarTornado" }, { t: IMP, type: "impact" }, { t: IMP, type: "number" }]);
})();
// one shot of the volley: a muzzle flash at Polar (alternating hands), an instant tracer, a hit spark, a spent casing
const balletShot = (() => {
  const FLY = 0.05, IMP = ms(0.02 + FLY);
  // where each shot's flash appears in the tornado (the battle plays shot k with { count: k })
  const SPOTS = [[30, -70], [-34, -40], [40, -10], [-26, -96], [20, 18], [-42, -64], [36, -112], [-14, 8], [6, -130]];
  const flashes = SPOTS.map(([x, y], i) => Object.assign(layer(`flash${i + 1}`, `Muzzle flash in the tornado (shot ${i + 1})`, 0, 2 * T, { at: "caster" },
    [D(0, muzzle("m", x, y, 20, -90 + x, 3 + i)), D(T * 0.6, muzzle("m", x, y - 2, 12, -70 + x, 5 + i, 4)), D(T * 1.2, {})], SHARP), { minCount: i + 1, maxCount: i + 1 }));
  return effect("Polar: Bullet Ballet shot (one per hit, out of the tornado)", ["polar", "wind", "ultimate", "painted"], 0.4, [
    ...flashes,
    layer("fly", "The tracer", 0.02, FLY + 0.03, { at: "target", from: "caster", aim: true }, [D(0, boldTracer("t", 90, 4.5))], SHARP, { keys: { travel: [[0, 0], [FLY, 1]] } }),
    layer("hit", "It hits", IMP, 2 * T, { at: "target" }, [D(0, boldSpark("h", 0, -6, 24, 2)), D(T * 0.6, spark("h", 0, -8, 16, 4, "D"), rays("r", 0, -8, 6, 20, 40, 2.6, 3, "D")), D(T * 1.3, {})], SHARP),
    particles("casing", "A spent casing", 0.01, 0.4, { at: "caster", ox: 22, oy: -66 }, { count: 1, seed: 7, shape: "shard", colors: [PALS.Y.base], dir: -30, spread: 40, speed: [140, 200], gravity: 900, drag: 0.6, life: [0.35, 0.4], size: [3.5, 4], spin: [-900, 900], highlight: 0.5 }),
    motion("recoil", "Target recoil", IMP, 0.14, { kind: "recoil", who: "targets", amp: 7 }),
  ], [{ t: 0, type: "sound", name: "polarBalletShot" }, { t: IMP, type: "impact" }, { t: IMP, type: "number" }]);
})();
// the finish on the last target: bigger for more shots; 8 shots end on a big gold bang that flashes the whole board
const balletFinale = (() => {
  const tiers = [[0, 4, 1], [5, 6, 1.3], [7, 9, 1.65]], layers = [], markers = [];
  tiers.forEach(([lo, hi, k], ti) => {
    const fit = { minCount: lo, maxCount: hi };
    const burst = [D(0, spark("b", 0, -8, 30 * k, 3), rays("r", 0, -8, 10, 30 * k, 60 * k, 3, 2, "Y")), D(T, spark("b", 0, -10, 46 * k, 5), rays("r", 0, -10, 12, 44 * k, 92 * k, 3.4, 3), groundRing("Mw", 40, 60 * k, 6, 4)),
      D(2 * T, spark("b", 0, -12, 26 * k, 7, "M"), groundRing("Mw", 40, 96 * k, 3.5, 5, 18)), D(3 * T, {})];
    layers.push(Object.assign(layer(`burst${ti}`, `The last shot bursts (${lo}-${hi} shots)`, 0, 4 * T, { at: "target" }, burst, SHARP), fit),
      Object.assign(motion(`shake${ti}`, "Camera shake", 0, 0.18 + ti * 0.08, { kind: "shake", who: "camera", amp: 3 + ti * 4, freq: 28, seed: 2 }), fit),
      Object.assign(particles(`sparks${ti}`, `Sparks (${lo}-${hi})`, 0, 0.6, { at: "target", oy: -8 }, { count: 10 + ti * 8, seed: 3 + ti, shape: "shard", colors: [PALS.Y.base, PALS.Y.light, PALS.M.light, PALS.M.core], dir: -90, spread: 360, speed: [200, 420 + ti * 120], gravity: 300, drag: 1.2, life: [0.3, 0.6], size: [2, 4.5 + ti], spin: [-600, 600], highlight: 0 }), fit));
    markers.push(Object.assign({ t: 0, type: "sound", name: ti === 2 ? "polarBalletBang" : "polarShotHit" }, fit), Object.assign({ t: 0, type: "hitstop", ms: 50 + ti * 40 }, fit));
  });
  layers.push(Object.assign({ id: "gold", name: "The board flashes gold (8+ shots)", type: "flash", start: 0, dur: 0.16, anchor: { at: "field" }, transform: { scale: 1, alpha: 0.4 }, flash: { shape: "tint", color: "#fff0b0" } }, { minCount: 8, maxCount: 9 }));
  return effect("Polar: Bullet Ballet finish (the last shot; 8+ shots: a big gold bang)", ["polar", "wind", "ultimate", "painted"], 0.6, layers, [{ t: 0, type: "impact" }, ...markers]);
})();
// [Waltz] lands on an ally: a pale ribbon of wind loops round the card
const waltz = (() => {
  const loop = Array.from({ length: 9 }, (_, f) => D(f * T, f < 8 ? merge(curl("w", 0, 10 - f * 6, 66, 0.36, f * 50 + 160, f * 50 + 160 + Math.min(220, 60 + f * 40), 6 - f * 0.4, f), curl("w2", 0, 16 - f * 6, 58, 0.36, f * 50 - 20, f * 50 + 40, 3.5, f + 5, "light")) : {}));
  return effect("Polar: [Waltz] (a pale ribbon of wind loops round the ally)", ["polar", "wind", "status", "painted"], 0.85, [
    layer("loop", "A ribbon of wind loops round the card", 0, 9 * T, { at: "target" }, loop, WIND),
    motion("sway", "The ally sways", 0.05, 0.4, { kind: "hop", who: "targets", amp: 4 }),
  ], [{ t: 0, type: "sound", name: "polarWaltz" }, { t: 0.05, type: "impact" }]);
})();

// ================= Dodge: the card hops aside (CSS) and leaves a mint ghost of itself, with speed lines =================
const dodge = (() => {
  const ghost = [D(0, cardGhost("g", 0, 1, "light"), speed("s", 40, -10, 4, 50, 4, 2)), D(T, cardGhost("g", -4, 0.97, "base"), speed("s", 30, -10, 4, 44, 3, 3)), D(2 * T, cardGhost("g", -8, 0.94, "base")), D(3 * T, {})];
  return effect("Polar: dodge (the card side-steps, leaving a mint ghost and speed lines where it stood)", ["polar", "wind", "dodge", "painted"], 0.62, [
    Object.assign(layer("ghost", "A ghost of the card", 0, 3 * T, { at: "target" }, ghost, WIND), { transform: { scale: 1, alpha: 0.75 } }),
    motion("step", "The card side-steps (slides aside, holds, slides back)", 0, 0.6, { kind: "step", who: "targets", amp: 30 }),
  ], [{ t: 0, type: "sound", name: "polarWhiff" }, { t: 0.02, type: "impact" }]);
})();

// ================= Riposte: a quick-draw, an instant tracer, a sharp crack (snappy, like DRLa's needle) =================
const riposte = (() => {
  const FLY = 0.045, IMP = ms(0.03 + FLY);
  const flash = [D(0, muzzle("m", 0, -76, 26, -90, 7, 6)), D(T * 0.5, muzzle("m", 0, -78, 14, -66, 9, 4)), D(T, {})];
  const hit = [D(0, boldSpark("h", 0, -6, 36, 5), rays("d", 0, -6, 10, 24, 74, 4.6, 2, "D"), rays("r", 0, -6, 10, 26, 70, 2.6, 2, "Y")),
    D(T * 0.5, boldSpark("h", 0, -8, 28, 7), rays("r", 0, -8, 10, 50, 100, 3.2, 3, "D")),
    D(T * 1.1, spark("h", 0, -8, 14, 9, "D")), D(T * 1.6, {})];
  return effect("Polar: Riposte (a quick-draw shot back at the attacker)", ["polar", "wind", "counter", "painted"], 0.5, [
    layer("flash", "Quick-draw flash", 0, 2 * T, { at: "caster" }, flash, SHARP),
    layer("fly", "The tracer", 0.03, FLY + 0.025, { at: "target", from: "caster", aim: true }, [D(0, boldTracer("t", 120, 6.5))], SHARP, { keys: { travel: [[0, 0], [FLY, 1]] } }),
    { id: "white", name: "White impact frame (under the crack)", type: "flash", start: IMP, dur: 0.06, anchor: { at: "target" }, transform: { scale: 1, alpha: 0.45 }, flash: { shape: "tint", color: "#ffffff" } },
    layer("hit", "A sharp crack", IMP, 2 * T, { at: "target" }, hit, SHARP),
    particles("sparks", "Sparks", IMP, 0.3, { at: "target", oy: -8 }, { count: 10, seed: 8, shape: "shard", colors: [PALS.Y.base, PALS.D.base, PALS.D.dark, PALS.Y.light], dir: -90, spread: 300, speed: [300, 560], gravity: 400, drag: 1.6, life: [0.15, 0.3], size: [2, 4], spin: [-700, 700], stretch: 1.4, highlight: 0 }),
    motion("recoil", "Attacker recoils", IMP, 0.16, { kind: "recoil", who: "targets", amp: 10 }),
    motion("shake", "Camera kick", IMP, 0.12, { kind: "shake", who: "camera", amp: 3, freq: 34, seed: 5 }),
  ], [{ t: 0, type: "sound", name: "polarRiposte" }, { t: IMP, type: "impact" }, { t: IMP, type: "sound", name: "polarRiposteHit" }, { t: IMP, type: "hitstop", ms: 60 }, { t: ms(IMP + 0.01), type: "number" }]);
})();

const out = { polarTrickShot: trickShot, polarCenterStage: centerStage, polarCutIn: cutIn, polarBallet: ballet, polarBalletShot: balletShot, polarBalletFinale: balletFinale,
  polarWaltz: waltz, polarDodge: dodge, polarRiposte: riposte };
module.exports = { out };
if (require.main === module) {
  const body = Object.entries(out).map(([id, def]) => `  ${id}: ${JSON.stringify(def)},`).join("\n");
  const file = path.join(__dirname, "../../data/fx-polar.js");
  fs.writeFileSync(file, `// Polar's kit, drawn by tools/fx-art/polar.js (run it again after changing the drawings). Format: js/fx-core.js.
// Edits made in FloofStudio's VFX Studio are saved to data/dev-overrides.js and win over this file.
// polarBallet is the cast; the battle plays polarBalletShot on each enemy hit and polarBalletFinale (with { count: shots }) on the last.
// polarWaltz plays when [Waltz] lands on an ally, polarDodge on a card that dodges.
Object.assign(FG.VFX.fx, {\n${body}\n});
`);
  console.log("wrote", file, Object.keys(out).join(", "), (fs.statSync(file).size / 1024).toFixed(0) + " KB");
}
