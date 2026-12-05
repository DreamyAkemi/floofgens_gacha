// Draws Mlem's kit as VFX library effects (data/fx-mlem.js), in the painterly cel-shaded style of docs/VFX_STYLE.md.
// Mlem is a Cosmic saboteur, a hacker fennec running on energy drinks: painted claw marks with RGB "glitch" echoes (a cyan and a
// magenta ghost offset to either side), pixel blocks breaking off, a padlock that gets cracked open, a white energy-drink can, and
// for the ultimate a rain of painted 1s and 0s, glitch tears and a cosmic ERROR burst.
// Run: node tools/fx-art/mlem.js   (writes data/fx-mlem.js; the effects stay editable in FloofStudio's VFX Studio)
const fs = require("fs"), path = require("path");
const K = require("./water-kit");
const { arc, line, ring, at, rot, toShapes, merge, rnd, r1 } = K;
const CM = require("./common");
const { styleFor, motion, particles, effect, wob, move, taper, starPts, puff } = CM;
const T = 1 / 12;
const D = (t, ...parts) => ({ t, parts: merge(...parts) });
const ms = t => r1(t * 1000) / 1000;

// ---- palettes: Cosmic violet, a cyan and a magenta for the glitch, the white can, ink, a brass padlock ----
const PALS = {
  V: { dark: "#2c1a50", base: "#7650ad", light: "#d6b8ee", core: "#f3e8fb" },
  C: { dark: "#1b5560", base: "#3fb4c4", light: "#a8ecf0", core: "#e6fbfc" },
  M: { dark: "#5e1640", base: "#d0488e", light: "#f4a6cc", core: "#fde6f1" },
  A: { dark: "#6d7480", base: "#dfe4ea", light: "#ffffff", core: "#ffffff" },
  K: { dark: "#120c1c", base: "#1e1628", light: "#4a3e5a", core: "#9a8fb0" },
  G: { dark: "#6e4310", base: "#c2841f", light: "#efcf7e", core: "#f6ecd2" },
};
// a key's first letter picks the palette; keys starting "Xc"/"Xm" are the glitch echoes (flat cyan / magenta ghosts, drawn under everything)
const mstyle = k => {
  if (/^Xc/.test(k)) return { role: "shadow", color: PALS.C.base, z: 0.3 };
  if (/^Xm/.test(k)) return { role: "shadow", color: PALS.M.base, z: 0.2 };
  return styleFor(PALS[k[0]] || PALS.V)(k);
};
const layer = (id, name, start, dur, anchor, drawings, brush = {}, extra = {}) => Object.assign({
  id, name, type: "shape", start, dur, anchor, transform: { scale: 1, alpha: 1 },
  shape: { shapes: toShapes(drawings, mstyle), brush: Object.assign({ style: "gouache", size: 2.2, edge: 0.3, streaks: 0.45, seed: 3 }, brush) } }, extra);
const SHARP = { size: 2, edge: 0.25, bites: 0.1, streaks: 0.35 };

// the RGB echo of a drawing: its .base shapes again, flat cyan shifted left and flat magenta shifted right
const echo = (parts, dx, dy = 0) => {
  const out = {}; let i = 0;
  for (const [k, p] of Object.entries(parts)) if (/\.(base|s\d+)$/.test(k)) { out[`Xc${i}.base`] = at(p, -dx, -dy); out[`Xm${i}.base`] = at(p, dx, dy); i++; }
  return Object.assign(out, parts);
};
// painted pixel blocks flying out of (cx, cy) at frame a
const pixels = (key, cx, cy, a, n, spd, seed, size = 5) => {
  const out = {};
  for (let i = 0; i < n; i++) { const ang = (rnd(seed, i, 1) * 360) * Math.PI / 180, v = spd * (0.5 + rnd(seed, i, 2) * 0.7), t = a * T;
    const x = cx + Math.cos(ang) * v * t, y = cy + Math.sin(ang) * v * t + 200 * t * t, s = size * (0.6 + rnd(seed, i, 3) * 0.8) * (a > 4 ? 0.6 : 1), c = "VCMV"[i % 4];
    if (a <= 6) out[`${c}${key}${i}.base`] = [[x - s, y - s, 1], [x + s, y - s, 1], [x + s, y + s, 1], [x - s, y + s, 1]]; }
  return out;
};
// a claw mark: a tapered curved slash from (x0, y0) to (x1, y1)
const slash = (key, x0, y0, x1, y1, w, bend, seed) => ({ [`${key}.s0`]: taper(line({ x0, y0, x1, y1, bend, n: 10 }), w, 0.45, seed),
  [`${key}.s0l`]: taper(line({ x0: x0 + (x1 - x0) * 0.2, y0: y0 + (y1 - y0) * 0.2, x1: x0 + (x1 - x0) * 0.75, y1: y0 + (y1 - y0) * 0.75, bend: bend * 0.6, n: 8 }), w * 0.35, 0.45, seed + 1) });
// three claw marks across the card; u = how far they have been drawn (0..1)
const claws = (key, u, w, seed, dx = 0) => Object.assign({}, ...[-18, 0, 18].map((o, i) => {
  const x0 = -34 + o + dx, y0 = -46 + o * 0.3, x1 = x0 + 62 * u, y1 = y0 + 80 * u;
  return slash(`V${key}${i}`, x0, y0, x1, y1, w * (i === 1 ? 1.15 : 1), -8, seed + i);
}));
// a painted digit (0 or 1), as brush strokes
const digit = (key, ch, x, y, s) => ch === "0"
  ? { [`${key}.s0`]: move(K.ribbon(arc({ r: 4.4, sq: 1.55, a0: -100, a1: 275, n: 20 }), { width: () => 1.35, tip: "round", seed: 1, boil: 0.15 }), x, y, s) }
  : { [`${key}.s0`]: move(taper(line({ x0: 0.5, y0: -7.5, x1: 0, y1: 7.5, n: 6 }), 2.2, 0.5, 2), x, y, s), [`${key}.s1`]: move(taper(line({ x0: -3.5, y0: -4, x1: 0.5, y1: -7.5, n: 4 }), 1.6, 0.5, 3), x, y, s) };
const bloom = (key, x, y, n, r, k, deg, seed) => ({
  [`${key}.dark`]: move(starPts(n, r * 1.1, k * 0.95, deg + 6, seed + 1), x, y + r * 0.04),
  [`${key}.base`]: move(starPts(n, r, k, deg, seed), x, y),
  [`${key}.light`]: move(starPts(n, r * 0.66, k * 1.05, deg - 8, seed + 2), x, y),
  [`${key}.core`]: move(puff(r * 0.28, 5, seed + 3), x, y) });
const twinkle = (key, x, y, r, deg = -90, seed = 1) => ({ [`${key}.base`]: move(starPts(4, r, 0.24, deg, seed), x, y), [`${key}.core`]: move(ring(Math.max(1, r * 0.14), { n: 8 }), x, y) });
// a glitch tear: horizontal bars slid sideways across the card (cyan, magenta, violet), different every frame
const tear = (key, f, seed, w = 70, n = 5, y0 = -60, y1 = 60) => {
  const out = {};
  for (let i = 0; i < n; i++) { const y = y0 + (y1 - y0) * rnd(seed + f, i, 1), h = 3 + rnd(seed + f, i, 2) * 7, x = (rnd(seed + f, i, 3) - 0.5) * w, len = 30 + rnd(seed + f, i, 4) * 60, c = "CMVK"[i % 4];
    out[`${c}${key}${i}.base`] = [[x - len / 2, y, 1], [x + len / 2, y, 1], [x + len / 2, y + h, 1], [x - len / 2, y + h, 1]]; }
  return out;
};

// ================= Scratch.exe (basic): three claw marks rip across, glitch echoes, pixels break off =================
const scratch = (() => {
  const IMP = 0.2;
  const draws = [
    D(0, echo(claws("c", 0.45, 4, 3), 3)),
    D(T, echo(claws("c", 1, 5, 4), 6)),
    D(2 * T, echo(claws("c", 1, 5.2, 5), 3), pixels("p", 0, 0, 1, 10, 220, 3)),
    D(3 * T, claws("c", 1, 4.6, 6, 4), pixels("p", 0, 0, 2, 10, 220, 3)),
    D(4 * T, echo(claws("c", 1, 3.8, 7, -3), 5), pixels("p", 0, 0, 3, 10, 220, 3)),
    D(5 * T, claws("c", 0.9, 2.6, 8), pixels("p", 0, 0, 4, 10, 220, 3)),
    D(6 * T, claws("c", 0.8, 1.4, 9), pixels("p", 0, 0, 5, 10, 220, 3)),
    D(7 * T, {}),
  ];
  return effect("Mlem: Scratch.exe (glitch claws)", ["mlem", "cosmic", "claws", "basic", "painted"], 1.0, [
    motion("lunge", "Mlem pounces", 0, 0.22, { kind: "lunge", who: "caster", amp: 12 }),
    layer("claws", "Claw marks (with glitch echoes)", ms(IMP - T), 8 * T, { at: "target" }, draws, SHARP),
    layer("tear", "Glitch tear", IMP + T, 3 * T, { at: "target" }, [D(0, tear("t", 0, 3)), D(T, tear("t", 1, 3)), D(2 * T, {})], { size: 1.5, edge: 0.2 }),
    motion("recoil", "Target recoil", IMP, 0.22, { kind: "recoil", who: "targets", amp: 7 }),
    motion("jitter", "Glitch jitter", IMP, 0.16, { kind: "shake", who: "targets", amp: 3, freq: 40, seed: 3 }),
  ], [{ t: 0.01, type: "sound", name: "mlemScratchSwing" }, { t: IMP, type: "impact" }, { t: IMP, type: "sound", name: "mlemScratchHit" }, { t: IMP, type: "hitstop", ms: 45 }, { t: ms(IMP + 0.02), type: "number" }]);
})();

// ================= Zero-Day: a code bracket zips over, a padlock appears, glitches, pops open and shatters into pixels =================
const lock = (key, x, y, s, open = 0, crack = false) => {
  const sh = open ? rot(arc({ cx: 0, cy: 0, r: 11, sq: 1.1, a0: 180, a1: 360, n: 12 }).map(p => [p[0] + 11, p[1]]), -40 * open).map(p => [p[0] - 11, p[1] - 8 * open]) : arc({ cx: 0, cy: 0, r: 11, sq: 1.1, a0: 180, a1: 360, n: 12 });
  const P = {
    [`A${key}h.s0`]: at(taper(sh.map(p => [p[0], p[1] - 4]), 4.4, 0.5, 2), 0, 0),
    [`G${key}.dark`]: [[-16, -3, 1], [16, -3, 1], [17, 22, 1], [-15, 22, 1]].map(p => [p[0] + 1.5, p[1] + 1.5, 1]),
    [`G${key}.base`]: wob([[-16, -4, 1], [16, -4, 1], [16, 20, 1], [-16, 20, 1]], 0.4, 3),
    [`G${key}.light`]: [[-13, -1, 1], [-6, -1, 1], [-8, 16, 1], [-13, 16, 1]],
    [`K${key}k.base`]: at(ring(3.4, { n: 10 }), 0, 6), [`K${key}l.base`]: [[-1.6, 7, 1], [1.6, 7, 1], [2.4, 14, 1], [-2.4, 14, 1]],
  };
  if (crack) P[`K${key}c.base`] = taper([[-14, -2], [-5, 5], [-9, 10], [2, 14], [-2, 20]], 1.6, 0.4, 5);
  return Object.fromEntries(Object.entries(P).map(([k, p]) => [k, move(p, x, y, s)]));
};
const zeroDay = (() => {
  const FLY = 0.3, ST = 2 * T, L0 = ms(ST + FLY), IMP = ms(L0 + 6 * T);
  // "</>" flying over: three painted strokes
  const bracket = s => ({ "Cb.s0": move(taper([[-8, -9], [-15, 0], [-8, 9]], 2.8, 0.5, 1), 0, 0, s), "Cb.s1": move(taper([[2.5, -10], [-2.5, 10]], 2.6, 0.5, 2), 0, 0, s), "Cb.s2": move(taper([[8, -9], [15, 0], [8, 9]], 2.8, 0.5, 3), 0, 0, s) });
  const n = Math.round(FLY / T);
  const flight = Array.from({ length: n + 1 }, (_, f) => D(f * T, f < n ? echo(bracket(2.4), f % 2 ? 5 : 3) : {}));
  const lockD = [
    D(0, lock("L", 0, -14, 1.4)),
    D(T, echo(lock("L", 2, -14, 1.5), 5)),
    D(2 * T, lock("L", -1, -14, 1.5)),
    D(3 * T, echo(lock("L", 0, -14, 1.5, 0, true), 7), tear("t", 3, 5, 60, 4, -40, 20)),
    D(4 * T, lock("L", 1, -14, 1.5, 0, true)),
    D(5 * T, echo(lock("L", 0, -16, 1.55, 0.6, true), 4)),
    D(6 * T, lock("L", 0, -18, 1.6, 1, true), bloom("Vb", 0, -14, 9, 40, 0.42, -90, 4)),
    D(7 * T, pixels("p", 0, -10, 1, 16, 360, 7, 6), bloom("Vb", 0, -14, 11, 54, 0.36, -80, 5)),
    D(8 * T, pixels("p", 0, -10, 2, 16, 360, 7, 6)), D(9 * T, pixels("p", 0, -10, 3, 16, 360, 7, 6)), D(10 * T, pixels("p", 0, -10, 4, 16, 360, 7, 6)),
    D(11 * T, pixels("p", 0, -10, 5, 16, 360, 7, 6)), D(12 * T, {}),
  ];
  // Mlem typing: a little terminal prompt flickering above him
  const term = f => ({ "Kp.base": [[-24, -14, 1], [24, -14, 1], [24, 10, 1], [-24, 10, 1]], "Kp.light": [[-24, -14, 1], [24, -14, 1], [24, -9, 1], [-24, -9, 1]],
    "Cq.s0": taper([[-17, -4], [-12, 0], [-17, 4]], 2, 0.5, 1), "Cq.s1": taper([[-8, 3], [-8 + [6, 14, 20][f], 3]], 2.2, 0.5, 2) });
  const prompt = [0, 1, 2, 3].map(f => D(f * T, f < 3 ? Object.fromEntries(Object.entries(term(f)).map(([k, p]) => [k, at(p, 30, -70)])) : {}));
  return effect("Mlem: Zero-Day (padlock exploit)", ["mlem", "cosmic", "hack", "skill", "painted"], ms(IMP + 0.7), [
    layer("prompt", "Terminal prompt", 0, 4 * T, { at: "caster" }, prompt, SHARP),
    motion("type", "Mlem types", 0, 0.24, { kind: "shake", who: "caster", amp: 1.5, freq: 30, seed: 2 }),
    layer("code", "</> flies over", ST, FLY + T, { at: "target", from: "caster", aim: true }, flight, SHARP, { keys: { travel: [[0, 0], [FLY, 1]] } }),
    layer("lock", "The padlock is cracked", L0, 13 * T, { at: "target" }, lockD, SHARP),
    motion("jitter", "Glitch jitter", ms(L0 + 3 * T), 0.2, { kind: "shake", who: "targets", amp: 3, freq: 40, seed: 5 }),
  ], [{ t: 0.01, type: "sound", name: "mlemZeroDayType" }, { t: L0, type: "sound", name: "mlemZeroDayLock" }, { t: IMP, type: "impact" }, { t: IMP, type: "sound", name: "mlemZeroDayOpen" }]);
})();

// ================= Littering: a white energy-drink can lobbed spinning, BONK, it bounces off and clatters away =================
const can = (key, x, y, deg, s = 1, dent = 0) => {
  const P = {
    [`A${key}.dark`]: [[-8, -15, 1], [8, -15, 1], [9, 16, 1], [-7, 16, 1]].map(p => [p[0] + 1.4, p[1] + 1.4, 1]),
    [`A${key}.base`]: [[-8, -15, 1], [8 - dent, -15, 1], [8, 0, 0], [8 - dent * 0.5, 15, 1], [-8, 15, 1]],
    [`A${key}.light`]: [[-6, -12, 1], [-3, -12, 1], [-3, 12, 1], [-6, 12, 1]],
    [`K${key}s.base`]: [[-8, -2, 1], [8 - dent * 0.6, -2, 1], [8 - dent * 0.6, 5, 1], [-8, 5, 1]],
    [`C${key}z.base`]: [[-1, -10, 1], [3, -10, 1], [0, -6, 1], [3, -6, 1], [-2, -1, 1], [0, -5, 1], [-3, -5, 1]],
    [`A${key}r.dark`]: at(ring(8, { sq: 0.3, n: 12 }), 0, -15), [`A${key}r.core`]: at(ring(5.5, { sq: 0.25, n: 10 }), 0, -15.3),
  };
  return Object.fromEntries(Object.entries(P).map(([k, p]) => [k, move(p, x, y, s, deg)]));
};
const littering = (() => {
  const FLY = 0.36, IMP = ms(T + FLY);
  const n = Math.round(FLY / T);
  const flight = Array.from({ length: n + 1 }, (_, f) => D(f * T, f < n ? can("c", 0, 0, f * 95, 1.5) : {}));
  // the bonk, then the can bounces up and off to the side, tumbling, and clatters down
  const bounce = Array.from({ length: 11 }, (_, q) => { const t = q * T, x = 24 + 150 * t, y = -40 - 300 * t + 0.5 * 1500 * t * t, parts = {};
    if (q < 10) Object.assign(parts, can("c", x, Math.min(y, 70), 30 + q * 70, 1.45, 4));
    return D(t, parts); });
  const bonk = [
    D(0, bloom("Mb", 0, -38, 9, 36, 0.42, -90, 3), twinkle("Ct", 0, -38, 40, -90, 4)),
    D(T, bloom("Mb", 0, -40, 11, 48, 0.36, -80, 5)),
    D(2 * T, bloom("Mb", 0, -40, 7, 20, 0.45, -70, 7)),
    D(3 * T, {}),
  ];
  // a few drips of the last bit of drink, and a little "bonk" star circle
  const drips = Array.from({ length: 8 }, (_, a) => D(a * T, a < 7 ? Object.fromEntries([[-10, 0], [6, 1], [16, 2]].map(([x, i]) => [`Cd${i}.base`, move(K.drop(0, 0, 3, 90, 1.4), x + i * 2, -34 + a * 9 + a * a * 1.2, 1)])) : {}));
  return effect("Mlem: Littering (energy-drink can)", ["mlem", "cosmic", "can", "skill", "painted"], 1.5, [
    motion("toss", "Mlem tosses", 0, 0.24, { kind: "lunge", who: "caster", amp: 8 }),
    layer("can", "The can (lobbed)", T, FLY + T, { at: "target", from: "caster", lob: 70, oy: -36 }, flight, SHARP, { keys: { travel: [[0, 0], [FLY, 1]] } }),
    layer("bonk", "BONK", IMP, 4 * T, { at: "target" }, bonk, { size: 3, seed: 5 }),
    layer("bounce", "The can bounces off", IMP, 11 * T, { at: "target" }, bounce, SHARP),
    layer("drips", "Drips", IMP, 8 * T, { at: "target" }, drips, SHARP),
    particles("sparks", "Cosmic sparks", IMP, 0.5, { at: "target", oy: -38 }, { count: 12, seed: 4, shape: "dot", colors: [PALS.V.light, PALS.C.light, PALS.M.light], dir: -90, spread: 360, speed: [120, 320], gravity: 300, drag: 1.8, life: [0.3, 0.55], size: [2, 4], highlight: 0 }),
    motion("recoil", "Target recoil", IMP, 0.24, { kind: "recoil", who: "targets", amp: 8 }),
  ], [{ t: 0.01, type: "sound", name: "mlemCanThrow" }, { t: IMP, type: "impact" }, { t: IMP, type: "sound", name: "mlemCanBonk" }, { t: IMP, type: "hitstop", ms: 60 }, { t: ms(IMP + 0.02), type: "number" }]);
})();

// ================= Matrix Breach (ultimate): the field goes dark, 1s and 0s rain over the enemies, glitch tears, a cosmic ERROR burst =================
const matrix = (() => {
  const IMP = 1.0;
  const cols = [-54, -34, -14, 6, 26, 46], rainD = Array.from({ length: 13 }, (_, f) => { const parts = {};
    cols.forEach((x, c) => { for (let j = 0; j < 4; j++) { const y = -110 + ((f * 22 + j * 34 + rnd(c, j, 1) * 30) % 170), ch = rnd(c, j + f, 2) > 0.5 ? "1" : "0", col = j === 0 ? "C" : (c + j) % 3 ? "V" : "M";
      if (f < 12) Object.assign(parts, digit(`${col}r${c}_${j}`, ch, x + (j % 2) * 4, y, j === 0 ? 1.3 : 1.05)); } });
    return D(f * T, parts); });
  const tearD = Array.from({ length: 6 }, (_, f) => D(f * T, f < 5 ? tear("t", f, 11, 120, 7, -80, 70) : {}));
  const burst = [
    D(0, bloom("Vb", 0, -6, 12, 56, 0.38, -90, 9), bloom("Cc", 0, -6, 8, 26, 0.4, -60, 4)),
    D(T, bloom("Vb", 0, -8, 14, 76, 0.32, -80, 10), twinkle("At", 0, -8, 60, -90, 5)),
    D(2 * T, bloom("Vb", 0, -8, 10, 44, 0.42, -70, 11), pixels("p", 0, -6, 1, 18, 420, 9, 6)),
    D(3 * T, pixels("p", 0, -6, 2, 18, 420, 9, 6)), D(4 * T, pixels("p", 0, -6, 3, 18, 420, 9, 6)), D(5 * T, pixels("p", 0, -6, 4, 18, 420, 9, 6)), D(6 * T, {}),
  ];
  // the starfield of a cosmic breach: little twinkles around the card after the burst
  const stars = Array.from({ length: 9 }, (_, f) => { const parts = {};
    [[-46, -50, 0], [40, -40, 1], [-30, 30, 2], [44, 36, 3], [0, -74, 4]].forEach(([x, y, b], i) => { const a = f - b; if (a >= 0 && a < 4) Object.assign(parts, twinkle(`${"CVMA"[i % 4]}s${i}`, x, y, [5, 11, 8, 3][a], -90 + a * 10, i + a)); });
    return D(f * T, parts); });
  return effect("Mlem: Matrix Breach (code rain, glitch, cosmic burst)", ["mlem", "cosmic", "matrix", "ultimate", "painted"], 2.1, [
    { id: "dark", name: "The screen goes dark", type: "flash", start: 0.02, dur: 1.6, anchor: { at: "field" }, transform: { scale: 1, alpha: 0.38 }, flash: { shape: "tint", color: "#160c26" } },
    motion("type", "Mlem hacks in", 0, 0.5, { kind: "shake", who: "caster", amp: 1.5, freq: 30, seed: 2 }),
    layer("rain", "1s and 0s rain down", 0.12, 13 * T, { at: "each" }, rainD, { style: "dry", size: 1.8, edge: 0.2, seed: 4 }),
    layer("tear", "Glitch tears", ms(IMP - 3 * T), 6 * T, { at: "each" }, tearD, { size: 1.5, edge: 0.2 }),
    motion("jitter", "The enemies glitch", ms(IMP - 3 * T), 0.3, { kind: "shake", who: "targets", amp: 4, freq: 40, seed: 5 }),
    layer("burst", "Cosmic ERROR burst", IMP, 7 * T, { at: "each" }, burst, SHARP),
    layer("stars", "Starfield", IMP + T, 9 * T, { at: "each" }, stars, SHARP),
    motion("recoil", "Targets recoil", IMP, 0.3, { kind: "recoil", who: "targets", amp: 11 }),
    motion("shake", "Camera shake", IMP, 0.3, { kind: "shake", who: "camera", amp: 7, freq: 24, seed: 4 }),
  ], [{ t: 0.01, type: "sound", name: "mlemMatrixRain" }, { t: ms(IMP - 3 * T), type: "sound", name: "mlemGlitch" }, { t: IMP, type: "impact" }, { t: IMP, type: "sound", name: "mlemMatrixHit" }, { t: IMP, type: "hitstop", ms: 90 }, { t: ms(IMP + 0.02), type: "number" }]);
})();

const out = { mlemScratch: scratch, mlemZeroDay: zeroDay, mlemLittering: littering, mlemMatrix: matrix };
module.exports = { out };
if (require.main === module) {
  const body = Object.entries(out).map(([id, def]) => `  ${id}: ${JSON.stringify(def)},`).join("\n");
  const file = path.join(__dirname, "../../data/fx-mlem.js");
  fs.writeFileSync(file, `// Mlem's kit, drawn by tools/fx-art/mlem.js (run it again after changing the drawings). Format: js/fx-core.js.
// Edits made in FloofStudio's VFX Studio are saved to data/dev-overrides.js and win over this file.
Object.assign(FG.VFX.fx, {\n${body}\n});
`);
  console.log("wrote", file, Object.keys(out).join(", "), (fs.statSync(file).size / 1024).toFixed(0) + " KB");
}
