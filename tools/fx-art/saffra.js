// Draws Saffra's kit as VFX library effects (data/fx-saffra.js), in the painterly cel-shaded style of docs/VFX_STYLE.md.
// Saffra is a Fire mage, a golden cheetah in red armour. Her fire is vermilion and orange with a gold glow, over ember-brown undersides,
// and ash (warm greys) is her second colour. Every flame she makes ends by breaking into embers and ash flakes that drift up and away.
// Ashfall is the kit's payoff and is played for the [Pyre] it spends (saffraAshfall, played with `count`): more and bigger cinders fall
// from the sky, a taller pillar of fire, a redder sky, a longer hit-stop.
// Burn (a generic debuff anyone can give) ticks with `burnTick`, drawn here with her fire.
// Run: node tools/fx-art/saffra.js   (writes data/fx-saffra.js; the effects stay editable in FloofStudio's VFX Studio)
const fs = require("fs"), path = require("path");
const K = require("./water-kit");
const { arc, line, ring, merge, rnd, r1 } = K;
const CM = require("./common");
const { styleFor, motion, particles, effect, move, taper, starPts, puff } = CM;
const T = 1 / 12;
const D = (t, ...parts) => ({ t, parts: merge(...parts) });
const ms = t => r1(t * 1000) / 1000;

// ---- palettes: fire, gold glow, ash, the faceted ward ----
const PALS = {
  F: { dark: "#5e1a0c", base: "#d4502a", light: "#f7a948", core: "#fde6b0" },
  Y: { dark: "#9a4a10", base: "#f3a63a", light: "#ffd77a", core: "#fff4d6" },
  A: { dark: "#2e2622", base: "#6b5f57", light: "#a89a8d", core: "#d4c8ba" },
  D: { dark: "#6e220c", base: "#e26b2a", light: "#ffbf5e", core: "#fff3d4" },
};
const mstyle = k => styleFor(PALS[k[0]] || PALS.F)(k);
const toShapes = d => K.toShapes(d, mstyle);
const layer = (id, name, start, dur, anchor, drawings, brush = {}, extra = {}) => Object.assign({
  id, name, type: "shape", start, dur, anchor, transform: { scale: 1, alpha: 1 },
  shape: { shapes: toShapes(drawings), brush: Object.assign({ style: "gouache", size: 2.5, edge: 0.35, streaks: 0.5, seed: 3 }, brush) } }, extra);
const SHARP = { size: 2.4, edge: 0.25, bites: 0.12, streaks: 0.3 };
const FIRE = { size: 2.6, edge: 0.35, bites: 0.18, streaks: 0.55, seed: 4 };

// ---- drawing helpers ----
// a flame tongue from (x, y) toward deg (0 = up), len long, w wide, waving with the frame: ember-brown underside, vermilion body, gold crest
const flame = (key, x, y, len, w, deg, f, seed, pal = "F") => {
  const a = (deg - 90) * Math.PI / 180, ca = Math.cos(a), sa = Math.sin(a), nx = -sa, ny = ca, pts = [];
  for (let i = 0; i <= 8; i++) { const u = i / 8, wave = Math.sin(u * 5.5 + f * 1.7 + seed) * w * 0.6 * u;
    pts.push([r1(x + ca * len * u + nx * wave), r1(y + sa * len * u + ny * wave)]); }
  return { [`${pal}${key}.dark`]: taper(pts.map(p => [p[0] + 1.5, p[1] + 2]), w * 1.2, 0.22, seed),
    [`${pal}${key}.base`]: taper(pts, w, 0.22, seed + 1),
    [`Y${key}.light`]: taper(pts.slice(0, 6).map(p => [p[0] - 0.8, p[1] - 0.5]), w * 0.45, 0.3, seed + 2),
    [`Y${key}.core`]: taper(pts.slice(0, 3), w * 0.2, 0.4, seed + 3) };
};
// a row of flame tongues licking up from a line at height y, across width W (n of them), grown by g (0..1)
const fireRow = (key, y, W, n, h, w, g, f, seed) => merge(...Array.from({ length: n }, (_, i) => {
  const x = -W / 2 + W * (i + 0.5) / n, hh = h * g * (0.7 + 0.5 * rnd(seed + f, i, 1)) * (i % 2 ? 0.8 : 1);
  return hh > 2 ? flame(`${key}${i}`, r1(x), y, hh, w, (rnd(seed + f, i, 2) - 0.5) * 22, f, seed + i * 3) : {};
}));
// a painted burst star in fire (three tones and a pale core)
const bloom = (key, x, y, n, r, k, deg, seed, pal = "F") => ({
  [`${pal}${key}.dark`]: move(starPts(n, r * 1.1, k * 0.95, deg + 6, seed + 1), x, y + r * 0.05),
  [`${pal}${key}.base`]: move(starPts(n, r, k, deg, seed), x, y),
  [`Y${key}.light`]: move(starPts(n, r * 0.64, k * 1.05, deg - 8, seed + 2), x, y),
  [`Y${key}.core`]: move(puff(r * 0.26, 5, seed + 3), x, y) });
const burstLines = (key, cx, cy, k, r0, r1v, w, seed) => Object.fromEntries(Array.from({ length: k }, (_, i) => {
  const a = (i / k * 360 + (rnd(seed, i, 1) - 0.5) * 20) * Math.PI / 180, j = 0.8 + rnd(seed, i, 2) * 0.4;
  return [`F${key}${i}.base`, taper(line({ x0: cx + Math.cos(a) * r0 * j, y0: cy + Math.sin(a) * r0 * j * 0.85, x1: cx + Math.cos(a) * r1v * j, y1: cy + Math.sin(a) * r1v * j * 0.85, n: 6 }), w * (0.7 + rnd(seed, i, 3) * 0.6), 0.35, seed + i)];
}));
// a shockwave: a ring of tapered arcs broken into pieces, dark under, fire on top
const shock = (key, x, y, r, w, sq, seed, pieces = 5) => merge(...Array.from({ length: pieces }, (_, i) => {
  const a0 = i * 360 / pieces + 8 + rnd(seed, i, 1) * 10, a1 = (i + 1) * 360 / pieces - 8 - rnd(seed, i, 2) * 10;
  return { [`F${key}${i}.dark`]: taper(arc({ cx: x, cy: y + 2, r: r * 1.03, sq, a0, a1, n: 10 }), w * 1.4, 0.5, seed + i),
    [`F${key}${i}.base`]: taper(arc({ cx: x, cy: y, r, sq, a0, a1, n: 10 }), w, 0.5, seed + i + 9) };
}));
// a puff of ash smoke
const smoke = (key, x, y, r, seed) => ({ [`A${key}.dark`]: move(puff(r * 1.06, 5, seed), x + 1.5, y + 2), [`A${key}.base`]: move(puff(r, 5, seed + 1), x, y),
  [`A${key}.light`]: move(puff(r * 0.45, 4, seed + 2), x - r * 0.3, y - r * 0.32) });
// an ember: a tiny four-point spark, gold inside
const ember = (key, x, y, r, deg = 0) => ({ [`F${key}.base`]: move(starPts(4, r, 0.35, deg, 3), x, y), [`Y${key}.core`]: move(puff(r * 0.32, 3, 4), x, y) });
// the cinder she flicks: a spinning glowing coal with a gold heart
const cinder = (key, r, deg) => ({
  [`F${key}.dark`]: move(starPts(5, r * 1.15, 0.6, deg + 8, 2), 1, 1.5), [`F${key}.base`]: move(starPts(5, r, 0.62, deg, 3), 0, 0),
  [`Y${key}.light`]: move(puff(r * 0.55, 4, 5), -r * 0.12, -r * 0.15), [`Y${key}.core`]: move(puff(r * 0.25, 3, 6), -r * 0.15, -r * 0.2) });

// ---- the ward: a faceted diamond of fire, like crystal made of flame ----
// outer rhombus (half-width W, half-height H) and inner one (share k of it); the band between them is cut into 8 facets of alternating tones
const rh = (W, H) => [[0, -H], [W, 0], [0, H], [-W, 0]];
const diamond = (key, W, H, k = 0.78, glow = 0, cy = -6) => {
  const o = rh(W, H).map(p => [p[0], p[1] + cy]), inn = rh(W * k, H * k).map(p => [p[0], p[1] + cy]), out = {};
  const mid = (a, b) => [r1((a[0] + b[0]) / 2), r1((a[1] + b[1]) / 2)];
  const tones = ["light", "base", "base", "dark", "dark", "base", "base", "light"];   // light from above: the upper facets catch it
  for (let s = 0; s < 4; s++) {
    const a = o[s], b = o[(s + 1) % 4], ia = inn[s], ib = inn[(s + 1) % 4], m = mid(a, b), im = mid(ia, ib);
    out[`D${key}f${s * 2}.${tones[s * 2]}`] = [[a[0], a[1], 1], [m[0], m[1], 1], [im[0], im[1], 1], [ia[0], ia[1], 1]];
    out[`D${key}f${s * 2 + 1}.${tones[s * 2 + 1]}`] = [[m[0], m[1], 1], [b[0], b[1], 1], [ib[0], ib[1], 1], [im[0], im[1], 1]];
  }
  // the bright edges and the facet seams
  out[`D${key}edge.core`] = taper(o.concat([o[0]]).flatMap((p, i, arr) => i < 4 ? line({ x0: p[0], y0: p[1], x1: arr[i + 1][0], y1: arr[i + 1][1], n: 4 }) : []), 2.4 + glow * 2, 0.5, 3);
  o.forEach((p, i) => { out[`D${key}seam${i}.light`] = taper(line({ x0: p[0], y0: p[1], x1: inn[i][0], y1: inn[i][1], n: 4 }), 1.8, 0.5, 4 + i); });
  return out;
};
// the diamond's outline drawn by share g of its length (the ward being traced)
const diamondTrace = (key, W, H, g, cy = -6) => {
  const o = rh(W, H).map(p => [p[0], p[1] + cy]), pts = o.concat([o[0]]).flatMap((p, i, arr) => i < 4 ? line({ x0: p[0], y0: p[1], x1: arr[i + 1][0], y1: arr[i + 1][1], n: 6 }).slice(i ? 1 : 0) : []);
  const cut = pts.slice(0, Math.max(2, Math.round(pts.length * g)));
  return { [`D${key}.dark`]: taper(cut.map(p => [p[0] + 1, p[1] + 1.5]), 6, 0.5, 2), [`D${key}.base`]: taper(cut, 4.2, 0.5, 3), [`Y${key}t.core`]: K.drop(cut[cut.length - 1][0], cut[cut.length - 1][1], 5, -90, 1) };
};
// the fire rune in its heart: a flame-shaped glyph in a small ring
const rune = (key, s, cy = -6) => ({
  [`D${key}r.dark`]: taper(arc({ cx: 0, cy: cy + 1, r: 17 * s, sq: 1, a0: 0, a1: 360, n: 20 }), 4.5 * s, 0.5, 2),
  [`Y${key}r.light`]: taper(arc({ cx: 0, cy, r: 17 * s, sq: 1, a0: 0, a1: 360, n: 20 }), 2.8 * s, 0.5, 3),
  ...flame(`${key}g`, 0, cy + 9 * s, 20 * s, 8 * s, 0, 1, 5, "D") });
// a facet shard flying off (the ward breaking up)
const shard = (key, x, y, r, deg) => ({ [`D${key}.base`]: move([[0, -r, 1], [r * 0.6, 0, 1], [0, r, 1], [-r * 0.6, 0, 1]], x, y, 1, deg),
  [`D${key}l.light`]: move([[0, -r, 1], [r * 0.6, 0, 1], [0, -r * 0.1, 1]], x, y, 1, deg) });

// ---- Ashfall's cinders: a burning rock with a flame tail streaming up behind it ----
const meteor = (key, s, f) => merge(
  flame(`${key}t`, 0, -4 * s, 70 * s, 16 * s, 180 + (f % 2 ? 4 : -4), f, 3),   // the tail (points up, behind it: it falls down)
  { [`A${key}.dark`]: move(puff(13 * s, 5, 3), 1.5, 2), [`A${key}.base`]: move(puff(12 * s, 5, 4), 0, 0),
    [`F${key}c.base`]: move(puff(7 * s, 4, 5), -2 * s, -2 * s), [`Y${key}c.core`]: move(puff(3.5 * s, 3, 6), -3 * s, -3 * s) });

// ================= Cinder Flick (basic): a cinder sparks at her fingertips, she flicks it, it spins across and pops into flame =================
const flick = (() => {
  const SPARK = 0.04, THROW = 0.22, FLY = 0.26, IMP = ms(THROW + FLY);
  const spark = [D(0, ember("s", 0, -30, 6)), D(T, ember("s", 0, -30, 11, 20), ember("s2", 8, -36, 4)), D(2 * T, ember("s", 0, -30, 8, 40)), D(3 * T, {})];
  const spin = Array.from({ length: 7 }, (_, f) => D(f * T * 0.5, cinder("c", 9, f * 51), ember(`t${f}`, -8 - f, 6 + f % 2 * 4, 3)));
  const hit = [D(0, bloom("b", 0, -6, 8, 26, 0.45, -90, 3)), D(T, bloom("b", 0, -8, 10, 38, 0.38, -80, 5), burstLines("l", 0, -8, 8, 36, 58, 2.6, 4)),
    D(2 * T, bloom("b", 0, -10, 7, 18, 0.5, -70, 7)), D(3 * T, {})];
  // the Burn it leaves: a few tongues licking at the bottom of the card, then breaking into embers
  const lick = Array.from({ length: 7 }, (_, f) => D(f * T, f < 5 ? fireRow("k", 70, 80, 4, [14, 30, 36, 28, 14][f], 7, 1, f, 3) : merge(ember("e0", -20, 50 - f * 6, 4), ember("e1", 16, 44 - f * 7, 3.5))));
  return effect("Saffra: Cinder Flick (a spinning cinder pops into flame; Burn)", ["saffra", "fire", "basic", "painted"], 1.25, [
    layer("spark", "A cinder sparks at her fingertips", SPARK, 4 * T, { at: "caster" }, spark, SHARP),
    layer("cinder", "The cinder spins across", THROW, FLY + T * 0.5, { at: "target", from: "caster", lob: 46 }, spin, SHARP, { keys: { travel: [[0, 0], [FLY, 1]] } }),
    layer("hit", "It pops into flame", IMP, 4 * T, { at: "target" }, hit, FIRE),
    layer("lick", "Burn licks at the card", ms(IMP + T), 8 * T, { at: "target" }, lick, FIRE),
    particles("sparks", "Sparks", IMP, 0.5, { at: "target" }, { count: 12, seed: 4, shape: "shard", colors: [PALS.F.base, PALS.Y.light, PALS.F.light], dir: -90, spread: 240, speed: [140, 320], gravity: 420, drag: 1.3, life: [0.3, 0.55], size: [2, 4.5], spin: [-500, 500], highlight: 0 }),
    motion("flick", "Saffra flicks", THROW, 0.18, { kind: "hop", who: "caster", amp: 4 }),
    motion("recoil", "Target recoil", IMP, 0.22, { kind: "recoil", who: "targets", amp: 8 }),
  ], [{ t: 0.01, type: "sound", name: "saffraFlickCast" }, { t: IMP, type: "impact" }, { t: IMP, type: "sound", name: "saffraFlickHit" }, { t: IMP, type: "hitstop", ms: 45 }, { t: ms(IMP + 0.02), type: "number" }]);
})();

// ================= Pyre Ward: a gold diamond is traced around the ally, its facets fill with flame-glass, a rune glows, a glint sweeps across =================
const ward = (() => {
  const TRACE = 0.04, FILL = 0.34, GLINT = 0.62, BREAK = 1.12, W = 72, H = 104;
  const trace = [0.15, 0.35, 0.55, 0.75, 0.92, 1].map((g, i) => D(i * T * 0.5, diamondTrace("t", W, H, g)));
  const fill = [D(0, diamond("d", W * 0.9, H * 0.9, 0.86)), D(T, diamond("d", W * 1.06, H * 1.06, 0.78, 1), rune("r", 0.7)), D(2 * T, diamond("d", W, H, 0.8, 0.6), rune("r", 1.1)),
    ...Array.from({ length: 4 }, (_, f) => D((3 + f) * T, diamond("d", W, H, 0.8, f % 2 ? 0.2 : 0.5), rune("r", f % 2 ? 1 : 1.05))), D(7 * T, diamond("d", W * 0.97, H * 0.97, 0.84), rune("r", 0.9)), D(8 * T, {})];
  // the glint: a pale bar sweeping across the facets (upper left to lower right)
  const glint = [D(0, { "Yg.core": taper(line({ x0: -20, y0: -70, x1: -60, y1: -10, n: 5 }), 7, 0.5, 3) }), D(T, { "Yg.core": taper(line({ x0: 10, y0: -60, x1: -40, y1: 20, n: 5 }), 9, 0.5, 4) }),
    D(2 * T, { "Yg.core": taper(line({ x0: 40, y0: -30, x1: -6, y1: 50, n: 5 }), 7, 0.5, 5) }), D(3 * T, { "Yg.light": taper(line({ x0: 60, y0: 0, x1: 26, y1: 60, n: 5 }), 4, 0.5, 6) }), D(4 * T, {})];
  // it breaks into shards that fly off a little and are gone, leaving embers circling the card's base
  const brk = [0, 1, 2, 3].map(a => D(a * T, merge(...Array.from({ length: 8 }, (_, i) => { const ang = i * 45 + 22, rr = 58 + a * 14, x = Math.cos(ang * Math.PI / 180) * rr * 0.75, y = Math.sin(ang * Math.PI / 180) * rr - 6;
    return a < 3 ? shard(`s${i}`, r1(x), r1(y), 9 - a * 2.5, ang + a * 30) : {}; })))).concat([D(4 * T, {})]);
  const embers = Array.from({ length: 10 }, (_, f) => D(f * T, f < 9 ? merge(...[0, 1, 2, 3, 4].map(i => { const a = (i * 72 + f * 26) * Math.PI / 180;
    return ember(`e${i}`, r1(Math.cos(a) * 62), r1(80 + Math.sin(a) * 14 - f * 1.5), 4 - f * 0.3, f * 30); })) : {}));
  return effect("Saffra: Pyre Ward (a faceted diamond of flame-glass around the ally)", ["saffra", "fire", "ward", "skill", "allies", "covers-status", "painted"], 1.95, [
    layer("trace", "The diamond is traced", TRACE, 4 * T, { at: "target" }, trace, SHARP),
    layer("fill", "Its facets fill with flame-glass", FILL, 9 * T, { at: "target" }, fill, { size: 2.4, edge: 0.22, bites: 0.08, streaks: 0.4, seed: 5 }),
    layer("glint", "A glint sweeps across", GLINT, 5 * T, { at: "target" }, glint, SHARP),
    layer("break", "It settles, breaking into shards", BREAK, 5 * T, { at: "target" }, brk, SHARP),
    layer("embers", "Embers circle the ward", ms(BREAK + T), 10 * T, { at: "target" }, embers, SHARP),
    motion("lift", "The ally stands tall", FILL, 0.25, { kind: "hop", who: "targets", amp: 5 }),
  ], [{ t: 0.01, type: "sound", name: "saffraWardCast" }, { t: FILL, type: "impact" }, { t: FILL, type: "sound", name: "saffraWardChime" }]);
})();

// ================= Pyre Ward strikes back: a facet of the ward flashes and a burning shard ricochets into the attacker =================
const wardHit = (() => {
  const FLY = 0.2, IMP = ms(0.08 + FLY);
  const flash = [D(0, shard("f", 0, -10, 18, 0), bloom("fb", 0, -10, 6, 20, 0.4, -90, 3, "D")), D(T, shard("f", 0, -10, 13, 20)), D(2 * T, {})];
  const fly = Array.from({ length: 5 }, (_, f) => D(f * T * 0.5, shard("s", 0, 0, 11, f * 70), flame(`t${f}`, -6, 2, 20, 6, 250, f, f)));
  const hit = [D(0, bloom("b", 0, -6, 6, 24, 0.45, -90, 3, "D")), D(T, bloom("b", 0, -8, 8, 34, 0.38, -80, 5), burstLines("l", 0, -8, 6, 32, 52, 2.4, 4)), D(2 * T, fireRow("k", 66, 70, 3, 26, 7, 1, 2, 3)), D(3 * T, fireRow("k", 66, 70, 3, 14, 6, 1, 3, 3)), D(4 * T, {})];
  return effect("Saffra: Pyre Ward strikes back (a burning shard ricochets into the attacker)", ["saffra", "fire", "ward", "counter", "painted"], 0.85, [
    layer("flash", "A facet flashes", 0, 3 * T, { at: "caster" }, flash, SHARP),
    layer("fly", "The shard ricochets", 0.08, FLY + T * 0.5, { at: "target", from: "caster", lob: 12, aim: true }, fly, SHARP, { keys: { travel: [[0, 0], [FLY, 1]] } }),
    layer("hit", "It bursts on the attacker", IMP, 5 * T, { at: "target" }, hit, FIRE),
    motion("recoil", "Attacker recoils", IMP, 0.2, { kind: "recoil", who: "targets", amp: 7 }),
  ], [{ t: 0.01, type: "sound", name: "saffraWardFlash" }, { t: IMP, type: "impact" }, { t: IMP, type: "sound", name: "saffraWardHit" }, { t: IMP, type: "hitstop", ms: 40 }, { t: ms(IMP + 0.02), type: "number" }]);
})();

// ================= Flare (Blast): a fireball swells over the target, then detonates; a ring of flame rolls out to its neighbours =================
// Played with count 1 when the main target was Burning: its Burn flares up and is pulled into the fireball first.
const flare = (() => {
  const FORM = 0.06, IMP = 0.62, Y0 = -26;
  const ball = Array.from({ length: 7 }, (_, f) => { const r = 10 + f * 3.4, k = f / 6;
    return D(f * T, { [`F${"o"}.dark`]: move(puff(r * 1.12, 5, f + 1), 1.5, Y0 + 2), "Fo.base": move(puff(r, 5, f + 2), 0, Y0), "Yo.light": move(puff(r * 0.62, 4, f + 3), -r * 0.18, Y0 - r * 0.2),
      "Yo.core": move(puff(r * 0.28, 3, f + 4), -r * 0.22, Y0 - r * 0.25) },
      merge(...[0, 1, 2, 3, 4].map(i => flame(`w${i}`, r1(Math.cos(i * 1.26 + f) * r * 0.9), r1(Y0 + Math.sin(i * 1.26 + f) * r * 0.9), 10 + 10 * k, 5, i * 72 + f * 20, f, i)))); });
  const pull = Array.from({ length: 6 }, (_, f) => D(f * T, f < 5 ? fireRow("p", 70 - f * 18, 90 - f * 14, 4, 26 - f * 3, 7, 1, f, 5) : {}));
  const boom = [D(0, bloom("b", 0, Y0, 10, 48, 0.4, -90, 3)), D(T, bloom("b", 0, Y0, 12, 70, 0.34, -80, 5), burstLines("l", 0, Y0, 12, 64, 100, 3.2, 4), shock("w", 0, Y0 + 30, 60, 6, 0.45, 2)),
    D(2 * T, bloom("b", 0, Y0 - 4, 9, 46, 0.42, -70, 7), shock("w", 0, Y0 + 30, 96, 4.2, 0.45, 3)), D(3 * T, shock("w", 0, Y0 + 30, 124, 2.4, 0.45, 4), bloom("b", 0, Y0 - 8, 7, 24, 0.5, -60, 9)), D(4 * T, {})];
  const side = [D(0, bloom("s", 0, -6, 8, 26, 0.42, -90, 6)), D(T, bloom("s", 0, -8, 9, 36, 0.36, -80, 8), fireRow("k", 64, 70, 3, 22, 7, 1, 1, 4)),
    D(2 * T, fireRow("k", 64, 70, 3, 16, 6, 1, 2, 4), bloom("s", 0, -10, 6, 16, 0.5, -70, 9)), D(3 * T, {})];
  const smokeD = Array.from({ length: 9 }, (_, f) => D(f * T, f < 8 ? merge(...[-34, 0, 34].map((x, i) => smoke(`m${i}`, x + (i - 1) * f * 3, Y0 - 20 - f * 12 - i % 2 * 8, 18 - f * 1.8, i + 3))) : {}));
  return effect("Saffra: Flare (a fireball swells, detonates and rolls out to the neighbours)", ["saffra", "fire", "blast", "skill", "painted"], 1.75, [
    layer("pull", "Its Burn is pulled into the fireball", FORM, 6 * T, { at: "target" }, pull, FIRE, { minCount: 1 }),
    layer("ball", "The fireball swells", FORM, 7 * T, { at: "target" }, ball, FIRE),
    layer("boom", "It detonates", IMP, 5 * T, { at: "target" }, boom, { size: 3, edge: 0.35, bites: 0.18, streaks: 0.55, seed: 6 }),
    layer("side", "Flame rolls over each target", ms(IMP + 0.06), 4 * T, { at: "each" }, side, FIRE),
    layer("smoke", "Ash smoke rises", ms(IMP + T), 9 * T, { at: "target" }, smokeD, { style: "dry", size: 2.4, seed: 3 }),
    particles("embers", "Embers rain down", ms(IMP + 0.05), 0.9, { at: "target", oy: Y0 }, { count: 22, seed: 7, shape: "shard", colors: [PALS.F.base, PALS.Y.light, PALS.A.light], dir: -90, spread: 300, speed: [160, 380], gravity: 520, drag: 1.1, life: [0.45, 0.8], size: [2, 5], spin: [-500, 500], highlight: 0 }),
    motion("recoil", "Targets recoil", IMP, 0.28, { kind: "recoil", who: "targets", amp: 12 }),
    motion("shake", "Camera shake", IMP, 0.22, { kind: "shake", who: "camera", amp: 5, freq: 26, seed: 3 }),
  ], [{ t: 0.01, type: "sound", name: "saffraFlareCast" }, { t: IMP, type: "impact" }, { t: IMP, type: "sound", name: "saffraFlareHit" }, { t: IMP, type: "hitstop", ms: 70 }, { t: ms(IMP + 0.02), type: "number" }]);
})();

// ================= Ashfall (ultimate): the sky goes smoky amber, ash drifts down, burning cinders streak onto every enemy, each one explodes into a pillar of fire =================
// One effect for every [Pyre] spent (50 to 100): the battle plays it with { count } and layers with minCount / maxCount fit the tier.
// It hits every enemy (Split below 100 [Pyre], Full at 100), so everything lands on each of them ("each").
const ashfall = (() => {
  const tiers = [[0, 74, 3, 1], [75, 99, 5, 1.2], [100, 999, 7, 1.45]];   // Pyre range, cinders, size (the top tier is the Full AoE one)
  const FALL = 0.36, FIRST = 0.55, IMP = 1.42;   // each cinder's fall, when the first one starts, when the last one lands (the same for every tier: more cinders fall faster)
  const layers = [], markers = [];
  tiers.forEach(([lo, hi, n, k], ti) => {
    const fit = { minCount: lo, maxCount: hi }, GAP = (IMP - FALL - FIRST) / (n - 1);
    // the cinders: each falls from high above to a spot on the card, then bursts (the last one dead centre, the biggest at the top tier)
    for (let i = 0; i < n; i++) {
      const last = i === n - 1, s = (last ? 1.25 : 0.8 + 0.25 * rnd(3, i, 1)) * k * (last && ti === 2 ? 1.35 : 1), x = last ? 0 : r1((rnd(5, i, 2) - 0.5) * 90), y = last ? -10 : r1(-30 + rnd(7, i, 3) * 60);
      const t0 = ms(FIRST + i * GAP), land = ms(t0 + FALL), dx = r1(60 + rnd(9, i, 4) * 50);
      const fall = Array.from({ length: 5 }, (_, f) => D(f * T, meteor(`m${i}`, s, f)));
      const burst = [D(0, bloom(`b${i}`, 0, 0, 8, 22 * s, 0.42, -90, i)), D(T, bloom(`b${i}`, 0, -2, 9, 32 * s, 0.36, -80, i + 2), burstLines(`l${i}`, 0, -2, 7, 28 * s, 46 * s, 2.4, i)), D(2 * T, smoke(`s${i}`, 0, -18 * s, 12 * s, i)), D(3 * T, {})];
      layers.push(Object.assign(layer(`fall${ti}_${i}`, `Cinder ${i + 1} falls (${lo}-${hi} Pyre)`, t0, FALL, { at: "each", ox: x, oy: y }, fall, FIRE,
        { keys: { x: [[0, dx], [FALL, 0, "in"]], y: [[0, -460], [FALL, 0, "in"]] } }), fit),
        Object.assign(layer(`land${ti}_${i}`, `Cinder ${i + 1} lands (${lo}-${hi})`, land, 4 * T, { at: "each", ox: x, oy: y }, burst, FIRE), fit));
      markers.push(Object.assign({ t: ms(t0 + 0.02), type: "sound", name: "saffraCinderFall" }, fit));
      if (!last) markers.push(Object.assign({ t: land, type: "sound", name: "saffraCinderLand" }, fit));
    }
    // the pillar of fire: tongues stacked up from the card's base, taller at higher tiers, then breaking into embers and ash
    const H = [150, 200, 270][ti], pillar = Array.from({ length: 12 }, (_, f) => { const g = [0.3, 0.75, 1, 1.05, 1, 0.95, 0.85, 0.7, 0.5, 0.3, 0.15, 0][f];
      return D(f * T, g ? merge(fireRow("p", 70, 110 * k, 6, H * g, 15 * k, 1, f, 3 + ti), ...[0, 1, 2].map(j => flame(`c${j}`, (j - 1) * 22 * k, 40 - j % 2 * 30, H * g * 0.9, 20 * k, (j - 1) * 6, f, j * 5))) : {}); });
    const ringD = [D(0, shock("r", 0, 60, 60 * k, 7, 0.32, 2)), D(T, shock("r", 0, 60, 110 * k, 5, 0.32, 3)), D(2 * T, shock("r", 0, 60, 160 * k, 3.4, 0.32, 4)), D(3 * T, shock("r", 0, 60, 200 * k, 1.8, 0.32, 5)), D(4 * T, {})];
    const cloud = Array.from({ length: 12 }, (_, f) => D(f * T, f < 11 ? merge(...[-1, 0, 1].map(j => smoke(`k${j}`, r1(j * (26 + f * 4) * k), r1(-H * 0.75 - f * 8 + Math.abs(j) * 10), (22 + f * 1.5 - Math.abs(j) * 5) * k * (f > 7 ? (11 - f) / 4 : 1), j + 4))) : {}));
    // the explosion where the last cinder lands: a white-hot core, a fireball tearing apart with rays, a double shockwave
    const blast = [D(0, bloom("x", 0, -10, 12, 56 * k, 0.4, -90, 1, "D"), { "Yx0.core": move(puff(11 * k, 6, 2), 0, -10) }),
      D(T, bloom("x", 0, -14, 13, 88 * k, 0.3, -84, 3), burstLines("xl", 0, -14, 14, 44 * k, 160 * k, 4.4, 2), shock("xs", 0, 40, 84 * k, 8, 0.4, 3, 6), { "Yx0.core": move(puff(8 * k, 6, 3), 0, -14) }),
      D(2 * T, bloom("x", 0, -20, 11, 74 * k, 0.36, -76, 5), burstLines("xl", 0, -20, 14, 90 * k, 200 * k, 2.6, 3), shock("xs", 0, 40, 150 * k, 5, 0.4, 4, 6)),
      D(3 * T, bloom("x", 0, -26, 9, 58 * k, 0.5, -66, 7), shock("xs", 0, 40, 200 * k, 2.6, 0.4, 5, 6)), D(4 * T, smoke("xm", 0, -40, 26 * k, 3)), D(5 * T, {})];
    layers.push(
      Object.assign(layer(`blast${ti}`, `It explodes (${lo}-${hi})`, IMP, 6 * T, { at: "each" }, blast, { size: 3.2, edge: 0.4, bites: 0.22, streaks: 0.65, seed: 8 }), fit),
      Object.assign({ id: `flash${ti}`, name: `White-hot flash (${lo}-${hi})`, type: "flash", start: IMP, dur: 0.1 + ti * 0.03, anchor: { at: "field" }, transform: { scale: 1, alpha: 0.28 + ti * 0.08 }, flash: { shape: "tint", color: "#ffe2a8" } }, fit),
      Object.assign(particles(`debris${ti}`, `Burning debris flies (${lo}-${hi})`, IMP, 1, { at: "each", oy: -10 }, { count: 10 + ti * 6, seed: 9 + ti, shape: "shard", colors: [PALS.A.dark, PALS.A.base, PALS.F.dark, PALS.F.base],
        dir: -90, spread: 240, speed: [320 + ti * 80, 640 + ti * 140], gravity: 900, drag: 0.8, life: [0.5, 0.85], size: [4, 8 + ti * 2], spin: [-700, 700], highlight: 0 }), fit),
      Object.assign(layer(`pillar${ti}`, `Pillar of fire (${lo}-${hi})`, ms(IMP + T), 12 * T, { at: "each" }, pillar, { size: 3, edge: 0.35, bites: 0.2, streaks: 0.6, seed: 7 }), fit),
      Object.assign(layer(`ring${ti}`, `Shockwave (${lo}-${hi})`, IMP, 4 * T, { at: "each" }, ringD, FIRE), fit),
      Object.assign(layer(`cloud${ti}`, `Smoke mushroom (${lo}-${hi})`, ms(IMP + 2 * T), 12 * T, { at: "each" }, cloud, { style: "dry", size: 2.6, seed: 5 }), fit),
      Object.assign(particles(`embers${ti}`, `Embers fly (${lo}-${hi})`, IMP, 1.1, { at: "each", oy: -40 }, { count: 20 + ti * 12, seed: 6 + ti, shape: "shard", colors: [PALS.F.base, PALS.Y.light, PALS.F.light, PALS.A.light],
        dir: -90, spread: 200, speed: [220 + ti * 60, 520 + ti * 120], gravity: 600, drag: 1, life: [0.5, 0.9], size: [2.5, 5 + ti], spin: [-500, 500], highlight: 0 }), fit),
      Object.assign(motion(`recoil${ti}`, "Target recoil", IMP, 0.32 + ti * 0.06, { kind: "recoil", who: "targets", amp: 16 + ti * 8 }), fit),
      Object.assign(motion(`shake${ti}`, "Camera shake", IMP, 0.3 + ti * 0.12, { kind: "shake", who: "camera", amp: 9 + ti * 5, freq: 22, seed: 4 }), fit));
    markers.push(Object.assign({ t: IMP, type: "sound", name: ti === 2 ? "saffraAshfallHitBig" : "saffraAshfallHit" }, fit), Object.assign({ t: IMP, type: "hitstop", ms: 110 + ti * 30 }, fit));
    if (ti === 2) layers.push(Object.assign({ id: "redsky", name: "The sky glows red (100 Pyre)", type: "flash", start: IMP, dur: 0.3, anchor: { at: "field" }, transform: { scale: 1, alpha: 0.3 }, flash: { shape: "tint", color: "#8a2a0e" } }, fit));
  });
  const END = ms(IMP + 1.25);
  return effect("Saffra: Ashfall (ash and burning cinders fall from a smoky sky; a pillar of fire; more cinders for more Pyre)", ["saffra", "fire", "ashfall", "ultimate", "painted"], END, [
    { id: "sky", name: "The sky goes smoky amber (held, then faded by its alpha key)", type: "flash", start: 0.02, dur: ms((END - 0.2) / 0.4), anchor: { at: "field" }, transform: { scale: 1, alpha: 0.42 },
      keys: { alpha: [[0, 0], [0.3, 1], [END - 0.7, 1], [END - 0.25, 0]] }, flash: { shape: "tint", color: "#2a1810" } },
    particles("ash", "Ash flakes drift down over the board", 0.1, ms(END - 0.4), { at: "group", oy: -260 }, { emit: "stream", rate: 40, count: 90, seed: 2, shape: "shard", colors: [PALS.A.base, PALS.A.light, PALS.A.core, PALS.F.light],
      dir: 90, spread: 50, speed: [40, 110], gravity: 40, drag: 0.4, life: [1.4, 2.2], size: [2.5, 5], spin: [-200, 200], highlight: 0, area: 340 }),
    motion("rise", "Saffra raises her hands", 0.05, 0.4, { kind: "hop", who: "caster", amp: 8 }),
    ...layers,
  ], [{ t: 0.01, type: "sound", name: "saffraAshfallCall" }, { t: IMP, type: "impact" }, ...markers, { t: ms(IMP + 0.02), type: "number" }]);
})();

// ================= Burn (generic debuff): at the start of the holder's turn, fire bursts from the card's centre and spreads out over it =================
// (the board also flashes the card orange: see FG.vfx.dotFlash)
const burnTick = (() => {
  const Y0 = -6, dirs = [0, 1, 2, 3, 4, 5, 6, 7].map(i => i * 45 + 22);
  // tongues of flame racing out from the centre, each pointing the way it goes
  const spread = (g, f) => merge(...dirs.map((d, i) => { const a = (d - 90) * Math.PI / 180, r = 10 + g * 56, len = 20 + g * 22 - Math.max(0, g - 0.7) * 40;
    return len > 3 ? flame(`r${i}`, r1(Math.cos(a) * r * 0.8), r1(Y0 + Math.sin(a) * r), len, 9, d, f, i * 3) : {}; }));
  const draws = [D(0, bloom("c", 0, Y0, 8, 20, 0.45, -90, 2)), D(T, bloom("c", 0, Y0, 9, 32, 0.38, -84, 3), spread(0.25, 1)),
    D(2 * T, bloom("c", 0, Y0, 8, 22, 0.45, -76, 4), spread(0.55, 2)), D(3 * T, spread(0.85, 3), fireRow("k", 72, 90, 5, 30, 8, 1, 3, 6)),
    D(4 * T, spread(1.05, 4), fireRow("k", 72, 90, 5, 22, 7, 1, 4, 6)), D(5 * T, merge(ember("e0", -30, -40, 5), ember("e1", 34, -26, 4.5), ember("e2", -36, 30, 4), ember("e3", 30, 40, 4.5), ember("e4", 0, -56, 4))),
    D(6 * T, merge(ember("e0", -34, -52, 3.5), ember("e1", 38, -38, 3), ember("e3", 32, 28, 3), ember("e4", 2, -68, 3))), D(7 * T, {})];
  return effect("Burn: fire bursts from the card's centre and spreads over it (start of the holder's turn)", ["burn", "fire", "status", "painted"], 0.8, [
    layer("burst", "Fire bursts from the centre and spreads out", 0, 8 * T, { at: "target" }, draws, FIRE),
    particles("sparks", "Sparks", 0.04, 0.5, { at: "target", oy: Y0 }, { count: 12, seed: 5, shape: "shard", colors: [PALS.F.base, PALS.Y.light, PALS.F.light], dir: -90, spread: 360, speed: [120, 280], gravity: 260, drag: 1.4, life: [0.3, 0.5], size: [2, 4.5], spin: [-500, 500], highlight: 0 }),
    motion("flinch", "The holder flinches", 0.06, 0.24, { kind: "shake", who: "targets", amp: 5, freq: 30, seed: 2 }),
  ], [{ t: 0.01, type: "sound", name: "burnCrackle" }, { t: 0.08, type: "impact" }, { t: 0.1, type: "number" }]);
})();

const out = { saffraFlick: flick, saffraWard: ward, saffraWardHit: wardHit, saffraFlare: flare, saffraAshfall: ashfall, burnTick };
module.exports = { out };
if (require.main === module) {
  const body = Object.entries(out).map(([id, def]) => `  ${id}: ${JSON.stringify(def)},`).join("\n");
  const file = path.join(__dirname, "../../data/fx-saffra.js");
  fs.writeFileSync(file, `// Saffra's kit (and the generic Burn tick), drawn by tools/fx-art/saffra.js (run it again after changing the drawings). Format: js/fx-core.js.
// Edits made in FloofStudio's VFX Studio are saved to data/dev-overrides.js and win over this file.
// saffraAshfall is played with { count: the [Pyre] it spends } (layers with minCount / maxCount fit that count); saffraFlare with count 1 on a Burning target.
Object.assign(FG.VFX.fx, {\n${body}\n});
`);
  console.log("wrote", file, Object.keys(out).join(", "), (fs.statSync(file).size / 1024).toFixed(0) + " KB");
}
