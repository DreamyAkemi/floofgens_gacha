// Draws the "waterSlash" library effect (data/fx-library.js) as frame-by-frame poses, the way a 2D effects animator would:
// six drawings on twos (12 a second, stepped), each a little different so the outline "boils" like hand-drawn lines.
// Run: node tools/fx-art/water-slash.js > /tmp/water-slash.json   (then paste it into data/fx-library.js)
const FG = require("../load-engine")({ overrides: false }), FX = FG.fxCore;
const r1 = v => Math.round(v * 10) / 10, F = 1 / 12;
const C = { shadow: "#1d4f8c", base: "#2f7fd6", mid: "#4fa6ec", light: "#bfe9ff", white: "#eafaff" };

// the crescent, drawing by drawing: it lashes out, swells, rolls forward and frays into a thin tail
const frames = [
  { a0: 196, span: 38, thick: 9, lead: 0.3, r: 62 },
  { a0: 190, span: 122, thick: 28, lead: 0.5, r: 68 },
  { a0: 198, span: 162, thick: 34, lead: 0.62, r: 73 },
  { a0: 232, span: 144, thick: 24, lead: 0.78, r: 77 },
  { a0: 282, span: 88, thick: 12, lead: 0.9, r: 80 },
  { a0: 322, span: 38, thick: 3, lead: 0.95, r: 82 },
];
const crescent = (o, f, k = {}) => FX.crescentPts(Object.assign({ n: 10, seed: 11 + f * 7, wob: 0.18 }, o, { thick: o.thick * (k.th || 1), r: o.r + (k.dr || 0), lead: o.lead }))
  .map(q => [r1(q[0] + (k.dx || 0)), r1(q[1] + (k.dy || 0)), q[2]]);
const stepped = (fn) => frames.map((o, f) => Object.assign({ t: r1(f * F * 1000) / 1000, pts: fn(o, f) }, f ? { ease: "step" } : {}));
const shapes = [
  { id: "shadow", name: "Crescent shadow", role: "shadow", color: C.shadow, smooth: 1, poses: stepped((o, f) => crescent(o, f, { th: 1.15, dx: 3, dy: 5 })) },
  { id: "base", name: "Crescent", role: "base", color: C.base, smooth: 1, poses: stepped((o, f) => crescent(o, f)) },
  { id: "light", name: "Crest light", role: "highlight", color: C.light, smooth: 1, poses: stepped((o, f) => crescent(Object.assign({}, o, { a0: o.a0 + o.span * 0.15, span: o.span * 0.7 }), f + 20, { th: 0.32, dr: -1 })) },
];
// drops that tear off the crest from the third drawing on: hidden (a point) until then, fly out, shrink away
const drop = (x, y, s, ang) => [[0, -1.6, 1], [0.8, -0.2], [0.7, 0.8], [0, 1.1], [-0.7, 0.8], [-0.8, -0.2]].map(([u, v, sh]) => {
  const c = Math.cos(ang), si = Math.sin(ang), X = u * s, Y = v * s; return [r1(x + X * c - Y * si), r1(y + X * si + Y * c), sh];
});
[[250, 1.0, 9, 2], [275, 1.25, 7, 3], [300, 0.9, 6, 3]].forEach(([deg, fly, size, from], i) => {
  const a = deg * Math.PI / 180, base = [Math.cos(a) * 74, Math.sin(a) * 74], out = [Math.cos(a), Math.sin(a)], tang = a + Math.PI / 2;
  shapes.push({ id: `drop${i}`, name: `Drop ${i + 1}`, role: "base", color: i === 1 ? C.mid : C.base, smooth: 1, poses: frames.map((o, f) => {
    const k = f - from, s = k < 0 ? 0.01 : [1, 0.9, 0.45, 0.05][Math.min(3, k)] * size / 10 * 10, d = k < 0 ? 0 : (6 + 16 * k) * fly;
    return Object.assign({ t: r1(f * F * 1000) / 1000, pts: drop(base[0] + out[0] * d, base[1] + out[1] * d, s, tang) }, f ? { ease: "step" } : {});
  }) });
});
// two speed strokes riding the outside of the swing
const stroke = (from, to, r, w, f) => ({ t: r1(f * F * 1000) / 1000, w, pts: Array.from({ length: 5 }, (_, i) => { const a = (from + (to - from) * i / 4) * Math.PI / 180; return [r1(Math.cos(a) * r), r1(Math.sin(a) * r)]; }), ...(f ? { ease: "step" } : {}) });
const strokes = [
  { id: "s1", name: "Speed stroke", role: "line", color: C.white, smooth: 1, width: 6, taperStart: 0.2, taperEnd: 0.7, poses: [stroke(200, 205, 92, 1, 0), stroke(198, 262, 92, 6, 1), stroke(215, 300, 95, 5, 2), stroke(270, 318, 98, 3, 3), stroke(312, 322, 100, 0.5, 4)] },
  { id: "s2", name: "Inner stroke", role: "line", color: C.light, smooth: 1, width: 4, taperStart: 0.3, taperEnd: 0.6, poses: [stroke(210, 212, 45, 0.5, 0), stroke(206, 250, 46, 4, 1), stroke(230, 290, 48, 4, 2), stroke(290, 320, 50, 1.5, 3), stroke(318, 322, 50, 0.3, 4)] },
];

const def = {
  v: 1, name: "Water slash (drawn)", tags: ["water", "drawn", "slash"],
  markers: [{ t: 0.02, type: "sound", name: "wave" }, { t: 0.17, type: "impact" }, { t: 0.6, type: "end" }],
  layers: [
    { id: "lunge", name: "Caster lunge", type: "motion", start: 0, dur: 0.3, anchor: { at: "field" }, motion: { kind: "lunge", who: "caster", amp: 22 } },
    { id: "crown", name: "Splash behind", type: "shape", start: 0.15, dur: 0.4, anchor: { at: "target", ox: 8, oy: 34, depth: "behind" }, transform: { scale: 0.9, alpha: 1 },
      shape: { shapes: ["shadow", "base"].map(role => Object.assign(FX.SHAPE_PRESETS.splash.make(role), { id: `crown-${role}` })) } },
    { id: "slash", name: "Slash (drawn)", type: "shape", start: 0, dur: 0.5, anchor: { at: "target", ox: -2, oy: 30 }, transform: { scale: 1.4, rot: -14, alpha: 1 }, shape: { shapes: [...shapes, ...strokes] } },
    { id: "star", name: "Impact star", type: "flash", start: 0.16, dur: 0.2, anchor: { at: "target", ox: 18, oy: -10 }, transform: { scale: 0.8, rot: 12, alpha: 1 },
      flash: { shape: "burst", color: C.white, color2: "#ffffff", color3: C.base, radius: 52, points: 7, inner: 0.38, jag: 0.45, seed: 8 } },
    { id: "drops", name: "Droplets", type: "particles", start: 0.17, dur: 0.6, anchor: { at: "target", ox: 10, oy: -4 }, transform: { scale: 1, alpha: 1 },
      particles: { emit: "burst", count: 12, seed: 5, shape: "drop", colors: [C.base, C.mid, C.shadow], highlight: 0.4, highlightColor: C.white, dir: 0, aim: "target", spread: 120,
        speed: [200, 460], gravity: 950, drag: 1.3, life: [0.28, 0.55], size: [4, 8], sizeCurve: "shrink", stretch: 0.7, rx: 18, ry: 10 } },
    { id: "shake", name: "Camera shake", type: "motion", start: 0.17, dur: 0.24, anchor: { at: "field" }, motion: { kind: "shake", who: "camera", amp: 6, freq: 24, seed: 3 } },
    { id: "recoil", name: "Target recoil", type: "motion", start: 0.17, dur: 0.3, anchor: { at: "field" }, motion: { kind: "recoil", who: "targets", amp: 13 } },
  ],
};
const problems = FX.validate(def, () => true);
if (problems.length) { console.error(problems.join("\n")); process.exit(1); }
console.log(JSON.stringify(def));
