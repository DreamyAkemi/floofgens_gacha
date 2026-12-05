// VFX library tests: the effect format and the maths the player and the VFX Studio share (js/fx-core.js), and how Studio saves it.
// Run: node tests/fx.test.js
const assert = require("assert");
const load = require("../tools/load-engine");

const tests = [];
const test = (name, fn) => tests.push([name, fn]);
const fresh = () => load({ overrides: false });
const same = (a, b, msg) => assert.strictEqual(JSON.stringify(a), JSON.stringify(b), msg);   // objects made inside the loaded scripts come from another realm
const near = (a, b, eps = 1e-6) => assert.ok(Math.abs(a - b) < eps, `${a} is not ${b}`);

test("easing: every curve starts at 0 and ends at 1; stepped jumps at the end", () => {
  const FX = fresh().fxCore;
  for (const [name, f] of Object.entries(FX.EASES)) { near(f(0), 0); near(f(1), 1); assert.ok(name === "step" || (f(0.5) > 0 && f(0.5) < 1), name); }
  assert.strictEqual(FX.EASES.step(0.99), 0);
  assert.ok(FX.EASES.in(0.25) < 0.25 && FX.EASES.out(0.25) > 0.25);
});

test("key tracks: hold before the first key, ease into each key, hold after the last", () => {
  const FX = fresh().fxCore, keys = [[0.1, 0], [0.3, 10, "linear"], [0.5, 0, "step"]];
  assert.strictEqual(FX.sample(keys, 0, 99), 0);
  near(FX.sample(keys, 0.2, 99), 5);
  assert.strictEqual(FX.sample(keys, 0.45, 99), 10);   // stepped: stays until it reaches the key
  assert.strictEqual(FX.sample(keys, 2, 99), 0);
  assert.strictEqual(FX.sample(undefined, 0.2, 7), 7);
});

test("sprite frames: fps timing holds, loops or disappears; fit spreads frames over the layer; custom order", () => {
  const FX = fresh().fxCore, sp = { cols: 3, rows: 2, count: 6, timing: "fps", fps: 10 };
  same([0, 0.09, 0.1, 0.55].map(t => FX.frameAt(sp, t, 1)), [0, 0, 1, 5]);
  assert.strictEqual(FX.frameAt(sp, 0.7, 1), 5);                                   // holds the last frame by default
  assert.strictEqual(FX.frameAt(Object.assign({}, sp, { hold: false }), 0.7, 1), -1);
  assert.strictEqual(FX.frameAt(Object.assign({}, sp, { loop: true }), 0.7, 1), 1);
  assert.strictEqual(FX.frameAt({ cols: 3, rows: 2, count: 6, timing: "fit" }, 0.5, 1), 3);
  assert.strictEqual(FX.frameAt(Object.assign({}, sp, { order: [0, 0, 4] }), 0.25, 1), 4);
  assert.strictEqual(FX.frameCount({ cols: 3, rows: 2, count: 9 }), 6);            // never more frames than cells
  same(FX.cellRect(sp, 4, 300, 200), { x: 100, y: 100, w: 100, h: 100 });
  near(FX.frameTime(sp, 3, 1), 0.3);
  near(FX.naturalDur(sp), 0.6);
});

test("layer transform: base values times keyed values, mirrors, opacity clamped, anchor offset added", () => {
  const FX = fresh().fxCore;
  const L = { anchor: { at: "target", ox: 10, oy: -5 }, transform: { scale: 2, flipX: true, alpha: 0.8 }, keys: { alpha: [[0, 2]], x: [[0, 0], [1, 100]] } };
  const t = FX.transformAt(L, 0.5);
  assert.strictEqual(t.sx, -2); assert.strictEqual(t.sy, 2); assert.strictEqual(t.alpha, 1); near(t.x, 60); assert.strictEqual(t.y, -5);
});

test("effects: duration covers layers and markers; impact is the first impact marker; layers are only on during their span", () => {
  const FX = fresh().fxCore;
  const d = { layers: [{ start: 0.1, dur: 0.3 }, { start: 0, dur: 0.2 }], markers: [{ t: 0.6, type: "end" }, { t: 0.25, type: "impact" }, { t: 0.15, type: "impact" }] };
  near(FX.duration(d), 0.6); near(FX.impactTime(d), 0.15);
  assert.strictEqual(FX.layerLocal(d.layers[0], 0.05), null); near(FX.layerLocal(d.layers[0], 0.2), 0.1); assert.strictEqual(FX.layerLocal(d.layers[0], 0.4), null);
  assert.strictEqual(FX.impactTime({ layers: [], markers: [] }), 0);
});

test("the shipped library is valid, and validate() names real problems", () => {
  const FG = fresh(), FX = FG.fxCore;
  for (const [id, d] of Object.entries(FG.VFX.fx)) same(FX.validate(d, () => true), [], id);
  const bad = { v: 99, layers: [{ id: "a", type: "sprite", dur: 0, anchor: { at: "moon" }, sprite: { src: "", cols: 2, rows: 1, order: [5] } }, { id: "a", type: "laser", dur: 1 }], markers: [{ t: 0, type: "impact" }, { t: 1, type: "impact" }, { t: 1, type: "dance" }] };
  const p = FX.validate(bad, () => false).join(" | ");
  for (const word of ["newer version", "0 seconds", "unknown anchor", "no sprite sheet", "frame order", "used twice", "unknown type", "Unknown marker", "more than one impact"]) assert.ok(p.toLowerCase().includes(word.toLowerCase()), `missing: ${word} in ${p}`);
  assert.ok(FX.validate({ layers: [{ id: "x", type: "sprite", dur: 1, sprite: { src: "assets/fx/nope.webp", cols: 1, rows: 1 } }] }, () => false).some(x => x.includes("does not exist")));
});

test("reuse with overrides: twice as fast halves every time; scale, mirror, opacity and anchor change; the original is untouched", () => {
  const FG = fresh(), FX = FG.fxCore, src = FG.VFX.fx.waterSweep, before = JSON.stringify(src);
  const d = FX.withOverrides(src, { speed: 2, scale: 2, flipX: true, intensity: 0.5, at: "each" });
  const L = d.layers[0], L0 = src.layers[0];
  near(L.dur, L0.dur / 2); near(L.sprite.fps, L0.sprite.fps * 2); near(FX.impactTime(d), FX.impactTime(src) / 2);
  near(L.transform.scale, L0.transform.scale * 2); assert.strictEqual(L.transform.flipX, true); near(L.transform.alpha, 0.5); assert.strictEqual(L.anchor.at, "each");
  assert.strictEqual(JSON.stringify(src), before);
});

test("chroma key: magenta goes, colours far from it stay, the edge band fades and loses its pink cast", () => {
  const FX = fresh().fxCore;
  const px = new Uint8ClampedArray([255, 0, 255, 255, 40, 120, 230, 255, 200, 60, 200, 255]);
  FX.chromaKey(px, { tol: 90, soft: 60 });
  assert.strictEqual(px[3], 0);                       // pure magenta: gone
  assert.strictEqual(px[7], 255);                     // water blue: kept
  assert.ok(px[11] > 0 && px[11] < 255, `edge alpha ${px[11]}`);
  assert.ok(px[8] < 200 && px[10] < 200, "spill pulled out");
});

test("frames packed into a sheet: a near-square grid of equal cells, each frame centred", () => {
  const FX = fresh().fxCore, p = FX.packFrames([{ w: 100, h: 50 }, { w: 80, h: 60 }, { w: 100, h: 60 }, { w: 40, h: 40 }, { w: 10, h: 10 }]);
  same([p.cols, p.rows, p.cw, p.ch, p.W, p.H], [3, 2, 100, 60, 300, 120]);
  same(p.at[1], { x: 110, y: 0 }); same(p.at[3], { x: 30, y: 70 });
});

test("Studio: a library effect is saved as fx.<id> in the vfx overrides, applies back, and undo restores it", () => {
  const FG = fresh(), S = FG.Studio, pristine = S.snapshot();
  FG.VFX.fx.splash = FG.fxCore.blank("Splash");
  FG.VFX.fx.waterSweep.layers[0].sprite.fps = 24;
  const o = S.diff(pristine, S.snapshot());
  assert.ok(o.vfx["fx.splash"] && o.vfx["fx.waterSweep.layers.0.sprite.fps"] === 24);
  const FG2 = fresh(); FG2.applyOverrides(JSON.parse(JSON.stringify(o)));
  assert.strictEqual(FG2.VFX.fx.splash.name, "Splash"); assert.strictEqual(FG2.VFX.fx.waterSweep.layers[0].sprite.fps, 24);
  const hist = new S.History(pristine); hist.push(S.snapshot(), "edit");
  S.restore(hist.undo());
  assert.ok(!FG.VFX.fx.splash); assert.strictEqual(FG.VFX.fx.waterSweep.layers[0].sprite.fps, 12);
});

test("Studio: abilities can pick library effects, and the sprite sheet a library effect uses counts as in use", () => {
  const FG = fresh(), S = FG.Studio;
  assert.ok(S.vfxNames().includes("waterSweep"));
  assert.ok(S.assetUsage("assets/fx/monsoon-sweep.webp").some(u => u.kind === "vfx" && u.label.includes("Water sweep")));
});

let failed = 0;
for (const [name, fn] of tests) {
  try { fn(); console.log("  ok  ", name); }
  catch (e) { failed++; console.log("  FAIL", name, "\n      ", e.message); }
}
console.log(failed ? `\n${failed} failed` : `\nall ${tests.length} passed`);
process.exit(failed ? 1 : 0);
