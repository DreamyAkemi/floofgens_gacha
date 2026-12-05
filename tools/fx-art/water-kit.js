// Drawing kit for hand-drawn-looking water, used by the tools/fx-art scripts that draw the VFX library's effects.
// The look: flat tones (a dark underside with spikes, a mid-blue body, a pale crest with "fingers" sweeping back),
// silhouettes that change every drawing, and a break-up into slivers and drops until nothing is left.
// Everything is in board px, "author space" (an ally attacking upward; y grows downward).
const FG = require("../load-engine")({ overrides: false }), FX = FG.fxCore;
const r1 = v => Math.round(v * 10) / 10;
const rnd = (seed, i, k = 0) => FX.rand(seed, i, k);
const COLORS = { dark: "#1f47b8", shadow: "#2a5fd0", base: "#3f93ea", mid: "#69b6f4", light: "#cdeeff", white: "#f4fcff", ink: "#11307e" };

// ---- centre lines (tail first, head last) ----
// an arc of an ellipse: centre cx, cy; radius r (sq squashes it vertically); angles a0 -> a1 in degrees (0 = right, 90 = down)
const arc = ({ cx = 0, cy = 0, r = 80, sq = 1, a0 = 200, a1 = 340, n = 22 }) => Array.from({ length: n + 1 }, (_, i) => {
  const a = (a0 + (a1 - a0) * i / n) * Math.PI / 180; return [cx + Math.cos(a) * r, cy + Math.sin(a) * r * sq];
});
// a straight or bent line from (x0, y0) to (x1, y1); bend pushes its middle sideways (px, to the left of travel)
const line = ({ x0, y0, x1, y1, bend = 0, n = 18 }) => {
  const dx = x1 - x0, dy = y1 - y0, d = Math.hypot(dx, dy) || 1, nx = dy / d, ny = -dx / d;
  return Array.from({ length: n + 1 }, (_, i) => { const u = i / n, b = Math.sin(Math.PI * u) * bend; return [x0 + dx * u + nx * b, y0 + dy * u + ny * b]; });
};
// curl the last `from`..1 of a centre line by `ang` degrees (positive turns toward the crest side), more and more toward the head
const curl = (pts, ang, from = 0.7) => {
  const n = pts.length - 1, k0 = Math.round(n * from), out = pts.slice(0, k0 + 1).map(p => p.slice());
  let [px, py] = pts[k0], dir = Math.atan2(pts[k0][1] - pts[k0 - 1][1], pts[k0][0] - pts[k0 - 1][0]);
  for (let i = k0 + 1; i <= n; i++) {
    const seg = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]), base = Math.atan2(pts[i][1] - pts[i - 1][1], pts[i][0] - pts[i - 1][0]);
    const u = (i - k0) / (n - k0); dir = base - ang * Math.PI / 180 * u * u * 1.6 * (i - k0) / (n - k0 + 1);
    px += Math.cos(dir) * seg; py += Math.sin(dir) * seg; out.push([px, py]);
  }
  return out;
};
const frame = pts => pts.map((p, i) => {   // tangent and the crest-side normal at every point
  const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy) || 1;
  return { x: p[0], y: p[1], tx: dx / d, ty: dy / d, nx: dy / d, ny: -dx / d };
});
// keep only part of a centre line (u from 0 to 1 along it), resampled to n segments
const part = (pts, u0, u1, n = 14) => {
  const L = [0]; for (let i = 1; i < pts.length; i++) L.push(L[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const T = L[L.length - 1], at = s => { s *= T; let i = 1; while (i < L.length - 1 && L[i] < s) i++; const k = (s - L[i - 1]) / ((L[i] - L[i - 1]) || 1); return [pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * k, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * k]; };
  return Array.from({ length: n + 1 }, (_, i) => at(u0 + (u1 - u0) * i / n));
};
const shift = (pts, d) => frame(pts).map(f => [f.x + f.nx * d, f.y + f.ny * d]);   // move a centre line toward the crest side

// ---- the ribbon: a body along a centre line, pointed at the tail, round at the head ----
// width(u): half thickness; off(u): moves the band toward the crest side (+) or the underside (-) in half-widths
// fingers: [{ u, len, h, side }]: tongues that sweep back toward the tail (side 1 crest, -1 underside)
// tip: "round" (a full head) or "point" (a sliver, pointed at both ends)
const ribbon = (pts, { width, off = () => 0, fingers = [], tip = "round", seed = 1, boil = 0.12 }) => {
  const F = frame(pts), n = F.length - 1, top = [], bot = [];
  F.forEach((f, i) => {
    const u = i / n, w = Math.max(0, width(u)) * (1 + (rnd(seed, i, 1) - 0.5) * boil), o = off(u) * w;
    top.push({ x: f.x + f.nx * (o + w), y: f.y + f.ny * (o + w), f, i, w });
    bot.push({ x: f.x + f.nx * (o - w), y: f.y + f.ny * (o - w), f, i, w });
  });
  const near = (side, i) => fingers.filter(g => (g.side || 1) === side && Math.round(g.u * n) === i);
  const out = [[r1(top[0].x), r1(top[0].y), 1]];
  for (let i = 1; i <= n; i++) {
    const p = top[i], gs = near(1, i);
    out.push([r1(p.x), r1(p.y), gs.length ? 1 : 0]);
    for (const g of gs) out.push([r1(p.x + p.f.nx * g.h - p.f.tx * g.len), r1(p.y + p.f.ny * g.h - p.f.ty * g.len), 1]);
  }
  if (tip === "round") {   // a rounded head: half a circle from the crest edge to the underside
    const h = F[n], c = { x: (top[n].x + bot[n].x) / 2, y: (top[n].y + bot[n].y) / 2 }, rr = Math.hypot(top[n].x - bot[n].x, top[n].y - bot[n].y) / 2;
    for (let k = 1; k < 4; k++) { const a = Math.PI / 2 - Math.PI * k / 4, ex = h.tx * Math.cos(a) + h.nx * Math.sin(a), ey = h.ty * Math.cos(a) + h.ny * Math.sin(a); out.push([r1(c.x + ex * rr * 1.15), r1(c.y + ey * rr * 1.15), 0]); }
  }
  for (let i = n; i >= 1; i--) {
    const p = bot[i], gs = near(-1, i);
    if (i < n || tip === "round") out.push([r1(p.x), r1(p.y), gs.length ? 1 : 0]);
    for (const g of gs) out.push([r1(p.x - p.f.nx * g.h - p.f.tx * g.len), r1(p.y - p.f.ny * g.h - p.f.ty * g.len), 1]);
  }
  return out;
};
// thickness profiles
const crestW = (W, peak = 0.78, cap = 0.55) => u => u < peak ? W * Math.pow(Math.sin(Math.PI / 2 * u / peak), 1.3) : W * (1 - (1 - cap) * Math.pow((u - peak) / (1 - peak), 2));
const spindle = (W, lean = 0.6) => u => W * Math.pow(Math.sin(Math.PI * Math.pow(u, Math.log(0.5) / Math.log(lean))), 0.85);

// fingers spread along the crest; k: how many; size grows toward the head; seed varies each drawing (so the outline boils)
const fingerSet = (k, { from = 0.25, to = 0.88, len = 18, h = 7, grow = 1.6, side = 1, seed = 1 } = {}) => Array.from({ length: k }, (_, i) => {
  const u = from + (to - from) * (k === 1 ? 0.5 : i / (k - 1)) + (rnd(seed, i, 4) - 0.5) * 0.05, s = 1 + (grow - 1) * (i / Math.max(1, k - 1)), j = 0.75 + rnd(seed, i, 5) * 0.5;
  return { u, len: len * s * j, h: h * s * j, side };
});

// ---- a whole water crest in three flat tones: underside (dark, spiky), body, crest light (pale, with fingers) ----
// returns parts { key: pts } for one drawing; keys are prefixed with `name`
const crest = (name, pts, { W, peak, cap, fingers = 4, fLen = 18, fH = 7, spikes = 3, seed = 1, light = true, dark = true, tip = "round" }) => {
  const width = tip === "round" ? crestW(W, peak, cap) : spindle(W);
  const parts = {};
  parts[`${name}.base`] = ribbon(pts, { width, seed, tip });
  if (dark) parts[`${name}.dark`] = ribbon(pts, { width: u => width(u) * 0.42, off: () => -1.38, tip: "point", seed: seed + 3, boil: 0.25,
    fingers: fingerSet(spikes, { from: 0.3, to: 0.85, len: fLen * 0.9, h: fH * 0.8, side: -1, seed: seed + 9 }) });
  if (light) parts[`${name}.light`] = ribbon(pts, { width: u => width(u) * 0.36, off: () => 1.3, tip: "point", seed: seed + 5, boil: 0.3,
    fingers: fingerSet(fingers, { from: 0.22, to: 0.9, len: fLen, h: fH, seed: seed + 7 }) });
  return parts;
};
// break-up: the crest torn into slivers along its centre line, each a pointed body with a pale top (and maybe a finger)
const slivers = (name, pts, { k = 4, W = 8, seed = 1, drift = 0, gap = 0.08, light = true, from = 0, to = 1 }) => {
  const parts = {}, span = (to - from - gap * (k - 1)) / k;
  for (let i = 0; i < k; i++) {
    const a = from + i * (span + gap) + (rnd(seed, i, 1) - 0.5) * gap, b = a + span * (0.7 + rnd(seed, i, 2) * 0.5), w = W * (0.6 + rnd(seed, i, 3) * 0.7);
    const c = shift(part(pts, Math.max(0, a), Math.min(1, b), 10), drift * (rnd(seed, i, 6) - 0.3));
    parts[`${name}.s${i}`] = ribbon(c, { width: spindle(w, 0.62), tip: "point", seed: seed + i, fingers: rnd(seed, i, 7) > 0.5 ? [{ u: 0.55, len: w * 2.2, h: w * 0.9, side: 1 }] : [] });
    if (light) parts[`${name}.s${i}l`] = ribbon(c, { width: u => spindle(w, 0.62)(u) * 0.45, off: () => 1.1, tip: "point", seed: seed + i + 20 });
  }
  return parts;
};
// a teardrop at (x, y), size s, flying toward angle ang (degrees; the tail trails behind)
const drop = (x, y, s, ang = -90, stretch = 1.3) => {
  const a = ang * Math.PI / 180, c = Math.cos(a), si = Math.sin(a);
  return [[-1.3 * stretch, 0], [-0.45, -0.85], [0.55, -0.9], [1, 0], [0.55, 0.9], [-0.45, 0.85]].map(([u, v], i) => [r1(x + (u * c - v * si) * s), r1(y + (u * si + v * c) * s), i === 0 ? 1 : 0]);
};
const drops = (name, list) => Object.fromEntries(list.map(([x, y, s, ang, st], i) => [`${name}.d${i}`, drop(x, y, s, ang, st)]));
// a splash crown seen from the side, standing on (0, 0): lobes that end in round drops
const crown = (h, spread, { k = 5, seed = 1 } = {}) => {
  const out = [[-spread, 0, 1]];
  for (let i = 0; i < k; i++) {
    const u = (i + 0.5) / k, x = (u - 0.5) * 2 * spread * 0.85, hh = h * (0.55 + 0.45 * Math.sin(Math.PI * u)) * (0.8 + rnd(seed, i, 1) * 0.4), lean = (u - 0.5) * 0.6;
    out.push([r1(x - spread * 0.09), r1(-hh * 0.25), 0], [r1(x + lean * hh * 0.5 - spread * 0.05), r1(-hh), 1], [r1(x + lean * hh * 0.5 + spread * 0.04), r1(-hh * 0.95), 1], [r1(x + spread * 0.08), r1(-hh * 0.2), 0]);
  }
  out.push([spread, 0, 1], [r1(spread * 0.4), r1(h * 0.12), 0], [r1(-spread * 0.4), r1(h * 0.12), 0]);
  return out;
};
// a round splat seen from above: arms ending in blobs, centred on 0, 0
const splat = (r, { arms = 8, seed = 1, rot = 0 } = {}) => {
  const out = [];
  for (let i = 0; i < arms; i++) {
    const a = (rot + 360 * i / arms + (rnd(seed, i, 1) - 0.5) * 18) * Math.PI / 180, L = r * (0.75 + rnd(seed, i, 2) * 0.5), w = 0.16;
    const P = (d, da) => [r1(Math.cos(a + da) * d), r1(Math.sin(a + da) * d)];
    out.push([...P(r * 0.35, -0.42), 0], [...P(L * 0.8, -w), 1], [...P(L, -w * 1.4), 0], [...P(L * 1.12, 0), 0], [...P(L, w * 1.4), 0], [...P(L * 0.8, w), 1]);
  }
  return out;
};
const ring = (r, { sq = 1, rot = 0, n = 18 } = {}) => Array.from({ length: n }, (_, i) => { const a = (rot + 360 * i / n) * Math.PI / 180; return [r1(Math.cos(a) * r), r1(Math.sin(a) * r * sq)]; });
const at = (pts, dx, dy, s = 1) => pts.map(p => [r1(p[0] * s + dx), r1(p[1] * s + dy), p[2] || 0]);
const rot = (pts, deg) => { const a = deg * Math.PI / 180, c = Math.cos(a), s = Math.sin(a); return pts.map(p => [r1(p[0] * c - p[1] * s), r1(p[0] * s + p[1] * c), p[2] || 0]); };
const stroke = (pts, w) => ({ w, pts: pts.map(p => [r1(p[0]), r1(p[1]), p[2] || 0]) });   // an open brush stroke for a "line" shape

// ---- drawings -> a shape layer: every part keeps its identity across drawings; a part that is not in a drawing is hidden (a dot) ----
// drawings: [{ t, parts: { key: pts | { w, pts } } }]; style(key) -> { role, color, z, width, taperStart, taperEnd }
const toShapes = (drawings, style) => {
  const keys = []; for (const d of drawings) for (const k of Object.keys(d.parts)) if (!keys.includes(k)) keys.push(k);
  const order = keys.map(k => [k, style(k)]).sort((a, b) => (a[1].z || 0) - (b[1].z || 0));
  return order.map(([k, st]) => {
    const isLine = st.role === "line";
    let last = [0, 0];
    const poses = drawings.map((d, f) => {
      const v = d.parts[k], pose = { t: r1(d.t * 1000) / 1000 };
      if (f) pose.ease = "step";
      if (v) { const pts = isLine ? v.pts : v; last = pts[0]; Object.assign(pose, isLine ? { w: v.w, pts } : { pts }); }
      else Object.assign(pose, isLine ? { w: 0, pts: [last.slice(0, 2), last.slice(0, 2)] } : { pts: [0, 1, 2].map(() => [last[0], last[1]]) });
      return pose;
    });
    const most = Math.max(...poses.map(p => p.pts.length));   // every drawing gets the same number of points (repeats of its last one)
    for (const p of poses) while (p.pts.length < most) p.pts.push(p.pts[p.pts.length - 1].slice(0, 2));
    const sh = { id: k.replace(/[^a-z0-9]/gi, "_"), name: st.name || k, role: st.role || "base", color: st.color, smooth: st.smooth ?? 1, poses };
    if (isLine) Object.assign(sh, { width: st.width || 6, taperStart: st.taperStart ?? 0.25, taperEnd: st.taperEnd ?? 0.6 });
    return sh;
  });
};
// the usual tones for keys ending .base / .dark / .light / .sN / .sNl / .dN
const waterStyle = (over = {}) => k => {
  if (over[k]) return over[k];
  const tail = k.split(".").pop();
  if (tail === "dark") return { role: "shadow", color: COLORS.shadow, z: 2 };
  if (tail === "light") return { role: "highlight", color: COLORS.light, z: 3 };
  if (tail === "base") return { role: "base", color: COLORS.base, z: 1 };
  if (/^s\d+l$/.test(tail)) return { role: "highlight", color: COLORS.light, z: 5 };
  if (/^s\d+$/.test(tail)) return { role: "base", color: COLORS.base, z: 4 };
  if (/^d\d+$/.test(tail)) return { role: "base", color: Number(tail.slice(1)) % 3 === 1 ? COLORS.mid : COLORS.base, z: 6 };
  return { role: "base", color: COLORS.base, z: 1 };
};
const merge = (...ps) => Object.assign({}, ...ps);
const check = def => { const problems = FX.validate(def, () => true); if (problems.length) throw new Error(def.name + ":\n" + problems.join("\n")); return def; };

module.exports = { FX, r1, rnd, COLORS, arc, line, curl, part, shift, ribbon, crestW, spindle, fingerSet, crest, slivers, drop, drops, crown, splat, ring, at, rot, stroke, toShapes, waterStyle, merge, check };
