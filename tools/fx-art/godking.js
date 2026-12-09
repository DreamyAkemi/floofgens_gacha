// Draws Godking's kit as VFX library effects (data/fx-godking.js), in the painterly cel-shaded style of docs/VFX_STYLE.md.
// Godking is a Dark lifesteal tank, a crowned wraith. Only two colours: blood red and black. His magic is spirit energy, not ghosts:
// red ripples, crescent drain waves that pulse from his enemies back to him, black mist, a mantle with one red eye, a scythe, his hollow crown.
// Soul Rend is the kit's payoff and is played for the [Dread] it tears out (godkingSoulRend, played with `count`): a bigger sweep and gash,
// one more drain wave per stack, a darker frame, a red flash, more blood and a longer hit-stop.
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
  K: { dark: "#060405", base: "#181013", light: "#3d2a2f", core: "#6e4c53" },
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
    out[`R${key}${i}.base`] = move(rotd, x, y, s, deg);
    out[`R${key}${i}.light`] = move(rotd.map(p => [p[0] * 0.9, p[1] * 0.9, p[2]]).slice(0, 7), x - s, y - s, s * 0.95, deg); });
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

// ---- red-and-black spirit pieces: drain pulses, ripples, the eye, the mantle, the scythe, the hollow crown ----
// a drain pulse: a crescent of spirit energy bulging toward where it travels (down = +1, up = -1), with a fading echo behind it
const pulseWave = (key, x, y, r, w, dir = 1, echoes = 2) => {
  const out = {}, a0 = dir > 0 ? 18 : 198, a1 = dir > 0 ? 162 : 342;
  for (let e = 0; e <= echoes; e++) {
    const rr = r * 1.15 * (1 - e * 0.16), ww = w * 0.55 * (1 - e * 0.3), yy = y - dir * e * r * 0.42, k = `${key}e${e}`;
    out[`K${k}.dark`] = taper(arc({ cx: x, cy: yy + dir * 2, r: rr * 1.04, sq: 0.34, a0, a1, n: 12 }), ww * 1.6, 0.3, 3 + e);
    out[`R${k}.base`] = taper(arc({ cx: x, cy: yy, r: rr, sq: 0.34, a0, a1, n: 12 }), ww, 0.3, 5 + e);
    if (e === 0) out[`R${k}.light`] = taper(arc({ cx: x, cy: yy - dir * 1.5, r: rr * 0.97, sq: 0.34, a0: a0 + 25, a1: a1 - 25, n: 10 }), ww * 0.35, 0.5, 7);
  }
  return out;
};
// spirit ripples: rings of red edged in black, broken into pieces as they widen
const ripple = (key, x, y, r, w, sq = 0.45, seed = 1) => merge(
  Object.fromEntries(Object.entries(shock(`K${key}`, x, y + 2, r * 1.03, w * 1.4, sq, seed, 5)).map(([k, v]) => [`${k}.dark`, v])),
  Object.fromEntries(Object.entries(shock(`R${key}`, x, y, r, w, sq, seed, 5)).map(([k, v]) => [`${k}.base`, v])));
// a puff of black spirit smoke
const smoke = (key, x, y, r, seed) => ({ [`K${key}.dark`]: move(puff(r * 1.06, 5, seed), x + 1.5, y + 2), [`K${key}.base`]: move(puff(r, 5, seed + 1), x, y),
  [`K${key}.light`]: move(puff(r * 0.45, 4, seed + 2), x - r * 0.3, y - r * 0.32) });
// the red eye: an almond opening by `o` (0 shut .. 1 wide), a blood-red iris with a black slit, in a socket of shadow
const eye = (key, x, y, W, o, glow = 1) => {
  const H = 15 * o + 0.8, almond = (w, h) => Array.from({ length: 16 }, (_, i) => { const u = i / 15, xx = -w / 2 + w * u;
    return [r1(xx), r1(-h * Math.sin(Math.PI * u)), i === 0 || i === 15 ? 1 : 0]; }).concat(Array.from({ length: 14 }, (_, i) => { const u = 1 - (i + 1) / 15, xx = -w / 2 + w * u;
    return [r1(xx), r1(h * 0.75 * Math.sin(Math.PI * u)), 0]; }));
  const ri = Math.min(H * 0.92, 10), out = {
    [`K${key}sock.dark`]: move(almond(W * 1.45, H * 1.6 + 6), x, y),
    [`R${key}glow.dark`]: move(almond(W * 1.15, H * 1.15 + 2), x, y),
    [`R${key}.base`]: move(almond(W, H), x, y) };
  if (o > 0.15) {
    out[`R${key}iris.light`] = move(ring(ri, { n: 14 }), x, y);
    out[`I${key}pupil.core`] = move(ring(ri * 0.9, { sq: 1, n: 10 }).map(p => [r1(p[0] * 0.24), p[1]]), x, y);
    out[`R${key}hi.core`] = move(ring(ri * 0.22 * glow, { n: 8 }), x - ri * 0.42, y - ri * 0.42);
  }
  return out;
};
// the mantle: a tall pointed hood and cloak of black cloth over his whole card, a ragged hem, red-trimmed, a dark hollow for a face
const mantleCloth = (key, f) => {
  const hem = Array.from({ length: 11 }, (_, i) => { const u = i / 10, x = 72 - 144 * u, rag = (i % 2 ? 10 : -4) + Math.sin(i * 1.7 + f) * 3;
    return [r1(x), r1(84 + rag), 1]; });
  const right = [[0, -112, 1], [18, -96, 0], [36, -70, 0], [46, -46, 0], [58, -14, 0], [66, 30, 0], [72, 84, 1]];
  const left = right.slice().reverse().map(([x, y, c]) => [-x, y, c]);
  const body = right.concat(hem.slice(1, -1), left.slice(0, -1));
  const shade = [[0, -112, 1], [18, -96, 0], [36, -70, 0], [46, -46, 0], [58, -14, 0], [66, 30, 0], [72, 84, 1], [40, 92, 0], [26, 20, 0], [14, -40, 0], [4, -90, 0]];
  const hollow = move(puff(24, 3, 4, 1.25), 0, -44);
  const fold = (x0, y0, x1, y1, w, sd) => taper(line({ x0, y0, x1, y1, bend: 6, n: 8 }), w, 0.5, sd);
  return {
    [`K${key}.base`]: body, [`K${key}sh.dark`]: shade,
    [`K${key}f0.light`]: fold(-40, -6, -52, 76, 3.2, 3), [`K${key}f1.light`]: fold(-14, 8, -18, 80, 2.6, 4), [`K${key}f2.light`]: fold(22, 14, 30, 82, 2.4, 5),
    [`I${key}hole.core`]: hollow,
    [`R${key}trim.base`]: taper(right.map(p => [p[0] - 2.5, p[1] + 1]).slice(1), 3.4, 0.6, 6),
    [`R${key}triml.base`]: taper(left.slice(0, -1).map(p => [p[0] + 2.5, p[1] + 1]), 3.4, 0.4, 7),
    [`R${key}hood.dark`]: taper(arc({ cx: 0, cy: -44, r: 27, sq: 1.25, a0: 200, a1: 340, n: 10 }), 3, 0.5, 8),
  };
};
// the scythe, hanging from its grip (0, 0): a long black haft down to (0, 150) and a big hooked blade curling right from its head, red edge
const scythe = key => {
  const spine = Array.from({ length: 11 }, (_, i) => { const u = i / 10; return [r1(4 + 128 * u), r1(156 - 8 * u - 46 * u * u)]; });
  const edge = Array.from({ length: 11 }, (_, i) => { const u = 1 - i / 10, w = 34 * Math.pow(1 - u, 0.7) + 2; return [r1(4 + 128 * u), r1(156 - 8 * u - 46 * u * u - w)]; });
  const blade = spine.map((p, i) => [p[0], p[1], i === 10 ? 1 : 0]).concat(edge);
  const shaft = line({ x0: 2, y0: -14, x1: -2, y1: 162, bend: 4, n: 10 });
  return {
    [`R${key}haft.dark`]: taper(shaft.map(p => [p[0] + 1, p[1]]), 15, 0.6, 2), [`K${key}haft.dark`]: taper(shaft.map(p => [p[0] + 1.5, p[1] + 1]), 12, 0.5, 3), [`K${key}haft.base`]: taper(shaft, 8.5, 0.5, 4),
    [`R${key}bind.base`]: taper(line({ x0: -7, y0: 150, x1: 10, y1: 154, n: 4 }), 8, 0.5, 5),
    [`K${key}bl.dark`]: blade.map(p => [p[0] + 2, p[1] + 2.5, p[2]]), [`K${key}bl.base`]: blade,
    [`R${key}edge.base`]: taper(edge.map(p => [p[0], p[1] - 1.5]), 4.5, 0.25, 6),
    [`R${key}edge.light`]: taper(edge.slice(0, 7).map(p => [p[0] - 1, p[1] - 2.5]), 1.6, 0.25, 7),
  };
};
// the hollow crown (his [Communion] icon): a black iron band with tall spikes, glowing red at the edges
const ironCrown = (key, x, y, rx, glow) => {
  const out = {}, sq = 0.32;
  out[`R${key}halo.dark`] = move(puff(rx * 1.05 * glow, 6, 3, 0.55), x, y - 18);
  const spike = (a, h, i, front) => { const c = Math.cos(a * Math.PI / 180), sn = Math.sin(a * Math.PI / 180), bx = x + c * rx, by = y + sn * rx * sq, w = 7 + (h > 40 ? 3 : 0);
    const pts = [[r1(bx - w), r1(by), 1], [r1(bx + c * 3), r1(by - h), 1], [r1(bx + w), r1(by), 1]];
    out[`K${key}sp${i}${front ? "f" : ""}.base`] = pts;
    out[`R${key}sp${i}${front ? "f" : ""}.light`] = taper(line({ x0: bx - w * 0.3, y0: by - 2, x1: bx + c * 3 - 0.5, y1: by - h + 4, n: 5 }), 1.8, 0.4, i); };
  [200, 225, 250, 270, 290, 315, 340].forEach((a, i) => spike(a, [26, 36, 44, 56, 44, 36, 26][i], i, false));
  out[`K${key}band.dark`] = taper(arc({ cx: x, cy: y + 2, r: rx, sq, a0: 0, a1: 360, n: 24 }), 13, 0.5, 4);
  out[`K${key}band.base`] = taper(arc({ cx: x, cy: y, r: rx, sq, a0: 0, a1: 360, n: 24 }), 9, 0.5, 5);
  out[`R${key}band.light`] = taper(arc({ cx: x, cy: y + 3, r: rx * 1.01, sq, a0: 25, a1: 155, n: 12 }), 2.4, 0.5, 6);
  [30, 60, 90, 120, 150].forEach((a, i) => spike(a, [18, 24, 30, 24, 18][i], i + 10, true));
  return out;
};
// a drain stream: `n` pulses from the anchor (target) to the caster, staggered; each fades in the last part of its flight
const drainLayers = (id, name, t0, n, gap, fly, size, minCount, lob = 30) => Array.from({ length: n }, (_, i) => {
  const fr = Array.from({ length: 7 }, (_, f) => D(f * T, f < 6 ? pulseWave(`${id}${i}`, 0, 0, size * (1 - f * 0.06), 6 * (size / 26) * (1 - f * 0.08), 1, 1) : {}));
  const L = layer(`${id}${i}`, `${name} ${i + 1}`, ms(t0 + i * gap), fly + T, { at: "target", from: "caster", lob: lob + (i % 3) * 14 * (i % 2 ? 1 : -1) }, fr, SHARP,
    { keys: { travel: [[0, 1], [fly, 0]], alpha: [[0, 0.2], [0.06, 1], [fly * 0.75, 1], [fly, 0.2]] } });
  return minCount ? Object.assign(L, { minCount: minCount + i }) : L;
});

// ================= Grave Touch (basic): black wisps rise under the enemy, a phantom claw rakes through, a drop of blood drains back =================
const graveTouch = (() => {
  const IMP = 0.36, FLY = 0.42;
  const rise = Array.from({ length: 6 }, (_, f) => D(f * T, f < 5 ? merge(...[-30, -8, 14, 34].map((x, i) => wisp(`w${i}`, x, 74 - f * 4, [18, 40, 62, 70, 52][f] * (i % 2 ? 0.8 : 1), 8, (i - 1.5) * 8, f, i * 5))) : {}));
  const rake = [D(0, claw("c", 0, -6, 1, 0.35, 3)), D(T, claw("c", 0, -6, 1.05, 1, 3)), D(2 * T, claw("c", 0, -6, 1.05, 1, 3)),
    ...[0, 1, 2, 3].map(a => D((3 + a) * T, clawBreak("c", 0, -6, 1.05, a, 5))), D(7 * T, {})];
  const hit = [D(0, bloom("Rb", 0, -4, 9, 34, 0.42, -90, 3)), D(T, bloom("Rb", 0, -6, 11, 46, 0.36, -80, 5), burstLines("Kl", 0, -6, 10, 46, 70, 2.6, 4)), D(2 * T, bloom("Rb", 0, -6, 7, 20, 0.45, -70, 7)), D(3 * T, {})];
  const drain = Array.from({ length: 6 }, (_, f) => D(f * T, f < 5 ? pulseWave("d", 0, 0, 18 - f, 4.2 - f * 0.4, 1, 2) : {}));
  return effect("Godking: Grave Touch (phantom claw, a red pulse drains back)", ["godking", "dark", "claw", "basic", "painted"], 1.3, [
    layer("rise", "Black wisps rise", 0, 6 * T, { at: "target", depth: "behind" }, rise, { style: "dry", size: 2.2, seed: 4 }),
    layer("rake", "Phantom claw rakes", ms(IMP - T), 8 * T, { at: "target" }, rake, INK),
    layer("hit", "Blood star", IMP, 4 * T, { at: "target" }, hit, { size: 2.8, seed: 5 }),
    particles("ink", "Ink shards", IMP, 0.5, { at: "target" }, { count: 10, seed: 4, shape: "shard", colors: [PALS.K.base, PALS.K.light, PALS.R.base], dir: -90, spread: 260, speed: [140, 320], gravity: 500, drag: 1.4, life: [0.3, 0.5], size: [2.5, 5], spin: [-600, 600], highlight: 0 }),
    layer("drain", "A red pulse drains back", ms(IMP + 2 * T), FLY + T, { at: "target", from: "caster", lob: 40 }, drain, SHARP, { keys: { travel: [[0, 1], [FLY, 0]] } }),
    motion("recoil", "Target recoil", IMP, 0.24, { kind: "recoil", who: "targets", amp: 9 }),
    motion("sip", "Godking drinks it in", ms(IMP + 2 * T + FLY), 0.2, { kind: "hop", who: "caster", amp: 4 }),
  ], [{ t: 0.01, type: "sound", name: "godkingTouchCast" }, { t: IMP, type: "impact" }, { t: IMP, type: "sound", name: "godkingTouchHit" }, { t: IMP, type: "hitstop", ms: 50 }, { t: ms(IMP + 0.02), type: "number" }]);
})();

// ================= Black Mantle: a black mantle falls over Godking's card, he sinks beneath it; a red eye opens in the hood and stares one enemy down =================
const mantle = (() => {
  const DROP = 0.04, OPEN = 0.48, SURGE = 0.62, MARK = 0.84, LIFT = 1.32;
  const cloth = Array.from({ length: 16 }, (_, f) => D(f * 2 * T, mantleCloth("m", f)));
  const eyeD = [D(0, eye("e", 0, -44, 34, 0.05)), D(T, eye("e", 0, -44, 34, 0.35)), D(2 * T, eye("e", 0, -44, 34, 0.8)), D(3 * T, eye("e", 0, -44, 38, 1.1, 1.3)),
    D(4 * T, eye("e", 0, -44, 36, 1)), D(LIFT - OPEN - 2 * T, eye("e", 0, -44, 34, 0.6)), D(LIFT - OPEN - T, eye("e", 0, -44, 34, 0.15)), D(LIFT - OPEN, {})];
  const surge = [D(0, bloom("Rs", 0, -44, 10, 30, 0.4, -90, 3), ripple("w", 0, -44, 30, 4, 0.7, 2)), D(T, bloom("Rs", 0, -44, 12, 44, 0.32, -80, 5), ripple("w", 0, -44, 52, 3.4, 0.7, 3)),
    D(2 * T, ripple("w", 0, -44, 74, 2.4, 0.7, 4)), D(3 * T, ripple("w", 0, -44, 92, 1.4, 0.7, 5)), D(4 * T, {})];
  const stare = Array.from({ length: 5 }, (_, f) => D(f * T, f < 4 ? pulseWave("st", 0, 0, 26 - f * 2, 5 - f * 0.6, -1, 2) : {}));
  const mark = [D(0, anger("a", 0, -84, 0.45)), D(T, anger("a", 0, -86, 1.1)), D(2 * T, anger("a", 0, -86, 0.92)), D(4 * T, anger("a", 0, -86, 0.96, 6)),
    D(6 * T, anger("a", 0, -88, 0.92, -6)), D(8 * T, anger("a", 0, -90, 0.7)), D(9 * T, {})];
  return effect("Godking: Black Mantle (he sinks under his mantle, a red eye opens: Provoke)", ["godking", "dark", "mantle", "skill", "painted"], 1.7, [
    layer("cloth", "The mantle falls over him", DROP, LIFT + 0.22 - DROP, { at: "caster" }, cloth, INK,
      { keys: { y: [[0, -110], [0.16, 8], [0.22, 0]], sy: [[0.16, 1], [0.2, 0.9], [0.28, 1]], alpha: [[0, 0], [0.06, 1], [LIFT - DROP, 1], [LIFT + 0.22 - DROP, 0]] } }),
    motion("sink", "Godking sinks beneath it", ms(DROP + 0.14), 0.3, { kind: "recoil", who: "caster", amp: 6 }),
    layer("eye", "A red eye opens", OPEN, LIFT - OPEN + T, { at: "caster" }, eyeD, SHARP),
    layer("surge", "The eye surges", SURGE, 5 * T, { at: "caster" }, surge, { size: 2.6, seed: 5 }),
    { id: "redflash", name: "Red flash", type: "flash", start: SURGE, dur: 0.22, anchor: { at: "field" }, transform: { scale: 1, alpha: 0.22 }, flash: { shape: "tint", color: "#5a0812" } },
    layer("stare", "Its stare reaches the enemy", ms(SURGE + T), 0.22 + T, { at: "target", from: "caster", lob: 10 }, stare, SHARP, { keys: { travel: [[0, 0], [0.22, 1]] } }),
    layer("mark", "Anger mark (Provoke)", MARK, 10 * T, { at: "each" }, mark, { size: 2.4, edge: 0.25, bites: 0.1, streaks: 0.3, seed: 6 }),
    motion("jolt", "The enemy bristles", MARK, 0.22, { kind: "shake", who: "targets", amp: 5, freq: 30, seed: 3 }),
  ], [{ t: 0.01, type: "sound", name: "godkingMantleSwirl" }, { t: SURGE, type: "sound", name: "godkingProvoke" }, { t: MARK, type: "impact" }]);
})();

// ================= Soul Rend: the scythe is drawn back slowly, then whips through the enemy; blood splashes, its spirit drains to Godking (one wave per Dread) =================
// One effect for every [Dread] count (0 to 9 with the Gauntlet's Hollow Throne): the battle plays it with { count } and layers with minCount / maxCount fit the tier.
const soulRend = (() => {
  const S0 = 0.06, HOLD = 0.6, SWING = 0.68, SW = 0.07;   // fade in, the windup ends (a held tremble), the swing starts, how long it takes
  const IMP = ms(SWING + 0.058), RIP = ms(IMP + 2 * T), FLY = 0.42;   // the blade crosses the card's middle (rot 0) at IMP
  const tiers = [[0, 1, 1], [2, 4, 1.25], [5, 99, 1.55]];   // count range, size
  const PIV = -100, SC = 0.9, RB = 150 * SC;   // the grip hangs this far above the target's middle; RB: the blade's head, from the grip
  const layers = [], markers = [];
  const mist = Array.from({ length: 8 }, (_, f) => D(f * 1.5 * T, f < 7 ? merge(...[0, 1, 2, 3, 4].map(i => { const a = (i * 72 + f * 14) * Math.PI / 180, r = 92 - f * 10;
    return smoke(`g${i}`, r1(Math.cos(a) * r), r1(Math.sin(a) * r * 0.7 - 10), 12 - f, i + 2); })) : {}));
  // the arc the blade's head draws around the grip (angles: 0 = right, 90 = straight down), from a0 to a1
  const sweep = (key, a0, a1, w, rr = 1) => ({
    [`K${key}.dark`]: taper(arc({ cx: 0, cy: 0, r: (RB + 16) * rr, sq: 1, a0, a1, n: 16 }), w * 1.5, 0.8, 3),
    [`R${key}.base`]: taper(arc({ cx: 0, cy: -2, r: (RB + 12) * rr, sq: 1, a0: a0 + 3, a1, n: 16 }), w, 0.8, 4),
    [`R${key}.light`]: taper(arc({ cx: 0, cy: -3, r: (RB + 10) * rr, sq: 1, a0: a0 + 10, a1: a1 - 3, n: 12 }), w * 0.3, 0.8, 5) });
  const speedLines = (key, a0, a1, k) => merge(...[0.72, 0.86, 1.18, 1.3].map((rr, i) => ({
    [`K${key}${i}.base`]: taper(arc({ cx: 0, cy: 0, r: RB * rr, sq: 1, a0: a0 + 12 + i * 6, a1, n: 12 }), (2.6 - i * 0.3) * k, 0.85, 6 + i) })));
  tiers.forEach(([lo, hi, k], ti) => {
    const fit = { minCount: lo, maxCount: hi };
    // the woosh: the smear behind the blade, thick for a blink, then thinning (the head goes 165° -> 15° around the grip)
    const smear = [D(0, sweep("sm", 150, 165, 6 * k)), D(T * 0.5, sweep("sm", 110, 160, 10 * k), speedLines("sl", 110, 160, k)),
      D(T, sweep("sm", 40, 150, 12 * k), speedLines("sl", 40, 150, k)), D(2 * T, sweep("sm", 20, 120, 7 * k), speedLines("sl", 20, 110, k * 0.7)),
      D(3 * T, sweep("sm", 15, 70, 4 * k)), D(4 * T, {})];
    // the flare where the blade bit: a white-hot line along the cut that flashes and narrows
    const flare = [D(0, { [`Rf.core`]: taper(arc({ cx: 0, cy: 0, r: RB + 8, sq: 1, a0: 125, a1: 55, n: 12 }), 7 * k, 0.5, 3) }),
      D(T, { [`Rf.light`]: taper(arc({ cx: 0, cy: 0, r: RB + 8, sq: 1, a0: 132, a1: 48, n: 12 }), 4 * k, 0.5, 4) }), D(2 * T, {})];
    // the cut: a long red gash across the card that stays a moment, then its edges flake off
    const kk = Math.min(k, 1.3), gash = (g, w) => { const pts = line({ x0: -64 * kk, y0: -26 * kk, x1: 60 * kk, y1: 6 * kk, bend: 14, n: 12 }), cut = pts.slice(0, Math.max(2, Math.round(13 * g)));
      return { [`Kg.dark`]: taper(cut.map(p => [p[0] + 2, p[1] + 3]), (w + 4) * k, 0.5, 3), [`Rg.base`]: taper(cut, w * k, 0.5, 4), [`Rg.light`]: taper(cut.slice(1, -1).map(p => [p[0] - 1, p[1] - 1.5]), w * 0.3 * k, 0.5, 5) }; };
    const cut = [D(0, gash(1, 13)), D(T, gash(1, 12)), D(3 * T, gash(1, 9)), D(5 * T, gash(1, 6)), D(7 * T, gash(1, 3)), D(8 * T, {})];
    // the splash: blood flung the way the blade went (to the right): a fan of streaks that shoot out, with a drop on each end, and a small splat where it bit
    const fan = [[-58, 1], [-34, 0.8], [-14, 1.15], [6, 0.9], [26, 1.05], [48, 0.75], [-150, 0.55], [170, 0.45]];
    const splash = (g, fade) => merge(
      { [`Rsp.dark`]: move(K.splat(14 * k * (0.6 + 0.4 * g), { arms: 7, seed: 3 + ti }), 6, -8, 1), [`Rsp.base`]: move(K.splat(12 * k * (0.6 + 0.4 * g), { arms: 7, seed: 3 + ti }), 4, -10, 1) },
      ...fan.map(([a, L], n) => { const rad = a * Math.PI / 180, len = (26 + 70 * g) * L * k, x0 = 4 + Math.cos(rad) * 10, y0 = -10 + Math.sin(rad) * 10,
        x1 = 4 + Math.cos(rad) * len, y1 = -10 + Math.sin(rad) * len + 10 * g * g, w = (7 - n * 0.4) * k * (1 - 0.55 * fade);
        const pts = line({ x0, y0, x1, y1, bend: (n % 2 ? 6 : -6) * g, n: 8 }).slice(Math.round(7 * fade * 0.8));
        return { [`Rsf${n}.dark`]: taper(pts.map(p => [p[0] + 1, p[1] + 1.5]), w * 1.35, 0.75, 3 + n), [`Rsf${n}.base`]: taper(pts, w, 0.75, 4 + n),
          [`Rsfd${n}.base`]: K.drop(r1(x1 + Math.cos(rad) * 4), r1(y1 + Math.sin(rad) * 4), r1(w * 0.75), a, 1.7) }; }));
    const splashD = [D(0, splash(0.3, 0)), D(T * 0.5, splash(0.7, 0)), D(T, splash(1, 0.2)), D(2 * T, splash(1.08, 0.55)), D(3 * T, splash(1.12, 0.85)), D(4 * T, {})];
    const ring = [D(0, ripple("r", 0, -10, 46 * k, 5, 0.5, 2)), D(T, ripple("r", 0, -10, 78 * k, 3.6, 0.5, 3)), D(2 * T, ripple("r", 0, -10, 104 * k, 2.2, 0.5, 4)), D(3 * T, {})];
    // its spirit pulled up out of the cut: crescents of red light rising from the card, bigger with the tier
    const rise = Array.from({ length: 5 }, (_, f) => D(f * T, f < 4 ? merge(...[0, 1, 2].map(i => pulseWave(`u${i}`, 0, -10 - f * 16 * k - i * 18 * k, (22 + i * 6) * k * (1 - f * 0.1), 4.5 * k, -1, 0))) : {}));
    const eat = [D(0, ripple("e", 0, -10, 40 * k, 4.5, 0.5, 6)), D(T, ripple("e", 0, -10, 66 * k, 3.4, 0.5, 7), bloom("Re", 0, -14, 10, 30 * k, 0.4, -90, 9)),
      D(2 * T, ripple("e", 0, -10, 88 * k, 2, 0.5, 8)), D(3 * T, {})];
    const EAT = ms(RIP + FLY + 0.04 * (ti === 2 ? 6 : ti === 1 ? 3 : 1));
    layers.push(
      Object.assign(layer(`smear${ti}`, `The woosh (${lo}-${hi} Dread)`, SWING, 4 * T, { at: "target", oy: PIV }, smear, { size: 2.8, seed: 3 }), fit),
      Object.assign(layer(`flare${ti}`, `The blade bites (${lo}-${hi})`, IMP, 2 * T, { at: "target", oy: PIV }, flare, SHARP), fit),
      Object.assign(layer(`cut${ti}`, `The gash (${lo}-${hi})`, IMP, 8 * T, { at: "target" }, cut, SHARP), fit),
      Object.assign(layer(`splash${ti}`, `Blood splash (${lo}-${hi})`, IMP, 4 * T, { at: "target" }, splashD, { size: 2.6, edge: 0.3, seed: 7 }), fit),
      Object.assign(layer(`ring${ti}`, `Shock ring (${lo}-${hi})`, IMP, 3 * T, { at: "target" }, ring, { size: 2.6, seed: 5 }), fit),
      Object.assign(layer(`rise${ti}`, `Its spirit rises (${lo}-${hi})`, ms(IMP + 2 * T), 5 * T, { at: "target" }, rise, SHARP), fit),
      Object.assign(layer(`eat${ti}`, `Godking drinks it (${lo}-${hi})`, EAT, 4 * T, { at: "caster" }, eat, { size: 3, seed: 6 }), fit),
      Object.assign(particles(`spray${ti}`, `Blood spray (${lo}-${hi})`, IMP, 0.7, { at: "target", oy: -10 }, { count: 14 + ti * 10, seed: 6 + ti, shape: "drop", colors: [PALS.R.base, PALS.R.light, PALS.R.dark],
        dir: -12, spread: 70 + ti * 20, speed: [260 + ti * 60, 560 + ti * 120], gravity: 1100, drag: 0.9, life: [0.35, 0.65], size: [3, 6 + ti], highlight: 0 }), fit),
      { id: `flash${ti}`, name: `Red flash (${lo}-${hi})`, type: "flash", start: IMP, dur: 0.12 + ti * 0.04, anchor: { at: "field" }, transform: { scale: 1, alpha: 0.14 + ti * 0.08 }, flash: { shape: "tint", color: "#7a0a18" }, ...fit },
      Object.assign(motion(`recoil${ti}`, "Target recoil", IMP, 0.3 + ti * 0.06, { kind: "recoil", who: "targets", amp: 12 + ti * 6 }), fit),
      Object.assign(motion(`shake${ti}`, "Camera shake", IMP, 0.22 + ti * 0.1, { kind: "shake", who: "camera", amp: 5 + ti * 4, freq: 26, seed: 3 }), fit),
      Object.assign(motion(`gulp${ti}`, "Godking swells", EAT, 0.3, { kind: "hop", who: "caster", amp: 5 + ti * 3 }), fit));
    markers.push(Object.assign({ t: IMP, type: "sound", name: ti === 2 ? "godkingRendHitBig" : "godkingRendHit" }, fit), Object.assign({ t: IMP, type: "hitstop", ms: 90 + ti * 25 }, fit),
      Object.assign({ t: EAT, type: "sound", name: "godkingDevour" }, fit));
  });
  return effect("Godking: Soul Rend (a slow windup, a whip-fast scythe swing, a blood splash; one drain wave per Dread)", ["godking", "dark", "scythe", "skill", "painted"], 2.45, [
    { id: "dark", name: "The frame darkens", type: "flash", start: 0.02, dur: 1.2, anchor: { at: "field" }, transform: { scale: 1, alpha: 0.22 }, flash: { shape: "tint", color: "#14040a" }, maxCount: 3 },
    { id: "dark4", name: "The frame darkens more (4+ Dread)", type: "flash", start: 0.02, dur: 1.5, anchor: { at: "field" }, transform: { scale: 1, alpha: 0.42 }, flash: { shape: "tint", color: "#14040a" }, minCount: 4 },
    layer("mist", "Black mist gathers", 0.04, 12 * T, { at: "target" }, mist, { style: "dry", size: 2.2, seed: 2 }),
    // windup: it hangs to the left, is drawn back slowly (easing out), trembles at the top, then whips through (easing in) and follows through
    layer("scythe", "The scythe: windup, then the swing", S0, 0.95, { at: "target", oy: PIV }, [D(0, scythe("s"))], INK,
      { keys: { rot: [[0, 58], [HOLD - S0, 100, "out"], [HOLD - S0 + 0.03, 103], [SWING - S0 - 0.02, 101], [SWING - S0, 104], [SWING - S0 + SW, -78, "in"], [SWING - S0 + SW + 0.2, -86, "out"]],
        alpha: [[0, 0], [0.1, 1], [SWING - S0 + SW + 0.12, 1], [SWING - S0 + SW + 0.26, 0]], scale: [[0, SC * 0.92], [HOLD - S0, SC, "out"]] } }),
    ...layers,
    // the base drain (always), then one more wave per [Dread]: the count you see is the Dread it tore out
    ...drainLayers("base", "Spirit drains to Godking", RIP, 1, 0, FLY, 30, 0),
    ...drainLayers("dread", "Dread wave", ms(RIP + 0.08), 9, 0.075, FLY, 22, 1),
  ], [{ t: 0.01, type: "sound", name: "godkingRendCast" }, { t: ms(SWING - 0.02), type: "sound", name: "godkingRendWhoosh" }, { t: IMP, type: "impact" }, ...markers, { t: ms(IMP + 0.02), type: "number" }]);
})();

// ================= Feast of Sorrows (ultimate): the field goes blood-dark, the hollow crown rises over him, and every enemy's soul is pulled up a red link into it =================
const feast = (() => {
  const IMP = 1.0, CROWN = -104, LINK = ms(IMP + T), N = 28, GAP = 0.03, FLY = 0.5, FULL = ms(LINK + FLY), EAT = ms(LINK + (N - 1) * GAP + FLY + 0.05);
  const crownD = Array.from({ length: 22 }, (_, f) => D(f * 2 * T, ironCrown("c", 0, CROWN, 46, 1 + 0.12 * Math.sin(f * 1.6) + (f >= 7 && f <= 18 ? 0.25 : 0))));
  const call = [D(0, ripple("c", 0, CROWN, 50, 3.4, 0.4, 2)), D(T, ripple("c", 0, CROWN, 76, 2.6, 0.4, 3)), D(2 * T, ripple("c", 0, CROWN, 98, 1.6, 0.4, 4)), D(3 * T, {})];
  // on each enemy: rings that close IN on it, then keep throbbing while its soul is pulled out
  const seize = [D(0, ripple("s", 0, -8, 112, 2, 0.5, 2)), D(T, ripple("s", 0, -8, 86, 3.2, 0.5, 3)),
    D(2 * T, ripple("s", 0, -10, 60, 4.2, 0.5, 4)), D(3 * T, ripple("s", 0, -12, 36, 5, 0.5, 5)), D(4 * T, ripple("s", 0, -14, 18, 4, 0.5, 6)),
    ...Array.from({ length: 12 }, (_, f) => D((5 + f) * T, ripple("s", 0, -14, [28, 20][f % 2] * (1 - f * 0.03), [3, 4][f % 2] * (1 - f * 0.05), 0.5, 7 + f))), D(17 * T, {})];
  // the link: a stream of red beads, each a short streak pointing along the way, from the enemy up to the crown; every fourth one a crescent wave
  const bead = i => i % 4 === 3
    ? pulseWave(`w${i}`, 0, 0, 24, 6, -1, 0)
    : { [`K${"b" + i}.dark`]: taper(line({ x0: 0, y0: 22, x1: 0, y1: -22, n: 6 }), 11, 0.5, 3 + i), [`R${"b" + i}.base`]: taper(line({ x0: 0, y0: 20, x1: 0, y1: -20, n: 6 }), 7.5, 0.5, 4 + i),
        [`R${"b" + i}.light`]: taper(line({ x0: -1, y0: 12, x1: -1, y1: -14, n: 5 }), 2.4, 0.5, 5 + i) };
  const links = Array.from({ length: N }, (_, i) => layer(`link${i}`, `Soul link ${i + 1}`, ms(LINK + i * GAP), FLY, { at: "each", from: "caster", fromOy: CROWN, lob: r1(34 + 9 * Math.sin(i * 0.9)), aim: true }, [D(0, bead(i))], SHARP,
    { keys: { travel: [[0, 1], [FLY, 0, i < 3 ? "in" : "linear"]], alpha: [[0, 0], [0.05, 1], [FLY * 0.8, 1], [FLY, 0]], scale: [[0, 0.7], [0.1, 1], [FLY, 0.6]] } }));
  // the crown drinks: rings closing in on it while the souls arrive
  const drink = Array.from({ length: 16 }, (_, f) => D(f * T, f < 15 ? ripple("d", 0, CROWN - 10, [66, 48, 32][f % 3], [2, 3, 3.6][f % 3], 0.45, 3 + f) : {}));
  const pulse = [D(0, bloom("Re", 0, -20, 12, 56, 0.36, -90, 9), ripple("p", 0, -10, 50, 5, 0.5, 6)), D(T, bloom("Re", 0, -24, 14, 76, 0.3, -80, 10), ripple("p", 0, -10, 90, 4, 0.5, 7), CM.groundRing("Rg", 66, 110, 7, 4)),
    D(2 * T, ripple("p", 0, -10, 130, 3, 0.5, 8), CM.groundRing("Rg", 66, 170, 5, 5)), D(3 * T, ripple("p", 0, -10, 170, 1.8, 0.5, 9), CM.groundRing("Rg", 66, 220, 3, 6, 18)), D(4 * T, {})];
  return effect("Godking: Feast of Sorrows (the hollow crown pulls every enemy's soul up a red link; Communion)", ["godking", "dark", "feast", "ultimate", "painted"], ms(EAT + 0.7), [
    { id: "dark", name: "The field goes blood-dark (held, then faded by its alpha key)", type: "flash", start: 0.02, dur: ms((EAT + 0.5) / 0.4), anchor: { at: "field" }, transform: { scale: 1, alpha: 0.48 },
      keys: { alpha: [[0, 1], [EAT, 1], [EAT + 0.45, 0]] }, flash: { shape: "tint", color: "#1c0509" } },
    layer("crown", "The hollow crown rises over him", 0.05, 44 * T, { at: "caster" }, crownD, { size: 2.4, edge: 0.3, seed: 5 },
      { keys: { y: [[0, 40], [0.35, -6], [0.5, 0]], scale: [[0, 0.5], [0.35, 1.08], [0.5, 1], [EAT - 0.05, 1], [EAT + 0.05, 1.15], [EAT + 0.2, 1]], alpha: [[0, 0], [0.15, 1], [EAT + 0.1, 1], [44 * T, 0]] } }),
    layer("call", "The crown calls", 0.55, 4 * T, { at: "caster" }, call, { size: 2.6, seed: 4 }),
    motion("rise", "Godking rises", 0.05, 0.6, { kind: "hop", who: "caster", amp: 10 }),
    { id: "redflash", name: "Red flash", type: "flash", start: IMP, dur: 0.24, anchor: { at: "field" }, transform: { scale: 1, alpha: 0.3 }, flash: { shape: "tint", color: "#6a0a16" } },
    layer("seize", "Every enemy's soul is seized (rings close in)", IMP, 17 * T, { at: "each" }, seize, { size: 2.8, seed: 6 }),
    ...links,
    layer("drink", "The crown drinks them in", FULL, 16 * T, { at: "caster" }, drink, { size: 2.6, seed: 8 }),
    layer("pulse", "Communion: a red pulse spreads to the allies", EAT, 5 * T, { at: "caster" }, pulse, { size: 3.2, seed: 7 }),
    particles("ash", "Black ash", IMP, 0.8, { at: "each" }, { count: 12, seed: 3, shape: "shard", colors: [PALS.K.base, PALS.K.light, PALS.R.dark], dir: -90, spread: 200, speed: [80, 220], gravity: -120, drag: 1.5, life: [0.5, 0.8], size: [2.5, 5], spin: [-400, 400], highlight: 0 }),
    particles("sparks", "Red sparks rise off him", EAT, 1.0, { at: "caster" }, { count: 16, seed: 5, shape: "shard", colors: [PALS.R.base, PALS.R.light, PALS.K.base], dir: -90, spread: 120, speed: [60, 160], gravity: -160, drag: 1.2, life: [0.6, 1.0], size: [2, 4], spin: [-300, 300], highlight: 0 }),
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
