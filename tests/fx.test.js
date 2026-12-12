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

test("seeded randomness: same seed, same numbers; different seeds differ; always in [0, 1)", () => {
  const FX = fresh().fxCore, a = [], b = [];
  for (let i = 0; i < 200; i++) { a.push(FX.rand(7, i, 2)); b.push(FX.rand(8, i, 2)); }
  same(a, Array.from({ length: 200 }, (_, i) => FX.rand(7, i, 2)));
  assert.ok(a.every(x => x >= 0 && x < 1)); assert.ok(a.some((x, i) => x !== b[i]));
  const mean = a.reduce((x, y) => x + y) / a.length; assert.ok(mean > 0.4 && mean < 0.6, `mean ${mean}`);
});

test("particles: a frame is a pure function of time (scrubbing = playing); bursts, streams, gravity, life", () => {
  const FX = fresh().fxCore, E = () => ({ x: 0, y: 0, rot: 0, scale: 1 });
  const P = { emit: "burst", count: 10, seed: 3, dir: -90, spread: 0, speed: [100, 100], gravity: 0, life: [1, 1], size: [5, 5], sizeCurve: "constant" };
  same(FX.particlesAt(P, 0.3, 1, E), FX.particlesAt(P, 0.3, 1, E));
  const ps = FX.particlesAt(P, 0.5, 1, E);
  assert.strictEqual(ps.length, 10); near(ps[0].y, -50, 1e-6); near(ps[0].x, 0, 1e-6);   // straight up at 100 px/s for 0.5 s
  assert.strictEqual(FX.particlesAt(P, 1.01, 2, E).length, 0);                          // all dead after their life
  const fall = FX.particlesAt(Object.assign({}, P, { gravity: 200 }), 0.5, 1, E)[0]; near(fall.y, -50 + 25, 1e-6);
  const S = Object.assign({}, P, { emit: "stream", rate: 20 });
  assert.strictEqual(FX.particleBirths(S, 0.5).length, 10); assert.strictEqual(FX.particleBirths(Object.assign({}, S, { emitFor: 0.2 }), 0.5).length, 4);
  assert.strictEqual(FX.particlesAt(S, 0.12, 0.5, E).length, 3);                         // born at 0, 0.05, 0.1
  const moving = FX.particlesAt(Object.assign({}, P, { count: 1 }), 0.25, 1, t => ({ x: 100 * t, y: 0, rot: 0, scale: 1 }))[0];
  near(moving.x, 0, 1e-6);                                                               // keeps the place it was born at
  const aimed = FX.particlesAt(Object.assign({}, P, { aim: "target", dir: 0, count: 1 }), 0.5, 1, E, 0)[0]; near(aimed.x, 50, 1e-6);
});

test("flashes and combat motion evolve over their life and end at rest", () => {
  const FX = fresh().fxCore;
  const s0 = FX.flashAt({ shape: "burst", radius: 100 }, 0), s1 = FX.flashAt({ shape: "burst", radius: 100 }, 0.35), s2 = FX.flashAt({ shape: "burst", radius: 100 }, 1);
  assert.ok(s0.r < s1.r && s1.cut === 0 && s2.cut >= 1);
  const r = FX.flashAt({ shape: "ring", radius: 100, thick: 10 }, 1); assert.strictEqual(r.thick, 0); near(r.r, 100);
  same([0, 0.5, 0.8].map(u => FX.flashAt({ shape: "tint" }, u).alpha), [1, 0.45, 0]);
  const sh = t => FX.motionAt({ kind: "shake", amp: 10, freq: 30, seed: 2 }, t, 0.3);
  same(sh(0.1), sh(0.1)); assert.ok(Math.abs(sh(0.01).x) <= 10); same([sh(0.3).x, sh(0.3).y].map(Math.abs), [0, 0]);
  near(FX.motionAt({ kind: "recoil", amp: 20 }, 0.06, 0.3).d, 20); near(FX.motionAt({ kind: "recoil", amp: 20 }, 0.3, 0.3).d, 0);
});

test("overrides reach the new layers: palette recolours, intensity scales count and shake, speed scales particle time", () => {
  const FG = fresh(), FX = FG.fxCore, src = FG.VFX.fx.tidalSweep;
  const d = FX.withOverrides(src, { palette: ["#111111", "#222222", "#333333"], intensity: 2, speed: 2 });
  const drops = d.layers.find(l => l.id === "drops").particles, star = d.layers.find(l => l.id === "star").flash, shake = d.layers.find(l => l.id === "shake").motion;
  same(drops.colors, ["#111111", "#222222", "#333333"]); assert.strictEqual(drops.highlightColor, "#222222"); same([star.color, star.color2, star.color3], ["#111111", "#222222", "#333333"]);
  assert.strictEqual(drops.count, 32); assert.strictEqual(shake.amp, 14);
  near(drops.life[0], 0.15); near(drops.speed[1], 1040); near(drops.gravity, 3800);
  assert.strictEqual(d.layers.find(l => l.id === "shake").anchor.at, "field");
  assert.strictEqual(FX.withOverrides(src, { at: "each" }).layers.find(l => l.id === "shake").anchor.at, "field");   // motion is not re-anchored
});

test("timing: the number marker sets when damage shows, else the impact", () => {
  const FX = fresh().fxCore;
  near(FX.numberTime({ markers: [{ t: 0.2, type: "impact" }, { t: 0.3, type: "number" }] }), 0.3);
  near(FX.numberTime({ markers: [{ t: 0.2, type: "impact" }] }), 0.2);
});

test("validate() checks the new layer types; new layers of every type are valid", () => {
  const FX = fresh().fxCore, ids = [];
  const layers = FX.LAYER_TYPES.map(t => { const L = FX.newLayer(t, ids); ids.push(L.id); return L; }); layers[0].sprite.src = "assets/fx/x.webp";
  same(FX.validate({ layers }, () => true), []);
  const p = FX.validate({ layers: [{ id: "a", type: "particles", dur: 1, particles: { shape: "cube", emit: "burst", count: 0 } }, { id: "b", type: "flash", dur: 1, flash: { shape: "laser" } },
    { id: "c", type: "motion", dur: 1, motion: { kind: "spin", who: "moon" } }, { id: "d", type: "flash", dur: 1, anchor: { at: "target", depth: "under" } }] }).join(" | ");
  for (const w of ["particle shape", "emits no particles", "flash shape", "unknown motion", "thing to move", "unknown depth"]) assert.ok(p.includes(w), `missing ${w} in ${p}`);
});

test("battle: an ability's animation options travel with its action event", () => {
  const FG = fresh();
  FG.characters.forEach(c => { if (c.basic) { c.basic.vfx = "tidalSweep"; c.basic.vfxOpt = { speed: 0.8 }; } });
  const team = ["DRLa", "Knotanother", "Mlem"].map(n => FG.characters.find(c => c.name === n));
  const st = FG.startBattle(team, FG.encounters.alphaEasy, 1, { autoEnemies: false }), mark = st.events.length;
  FG.act(st, "basic", st.enemies[0].id);
  const act = st.events.slice(mark).find(e => e.type === "act");
  assert.ok(act, "the basic attack was used"); assert.strictEqual(act.vfx, "tidalSweep"); same(act.vfxOpt, { speed: 0.8 });
});

test("drawn shapes: poses morph point by point, stepped poses snap, extra points are matched, outlines are closed paths", () => {
  const FX = fresh().fxCore;
  const sh = { role: "base", poses: [{ t: 0, pts: [[0, 0], [10, 0], [0, 10]] }, { t: 1, pts: [[10, 0], [20, 0], [10, 10], [5, 5]] }, { t: 2, ease: "step", pts: [[0, 0], [1, 0], [0, 1], [0, 0]] }] };
  same(FX.poseAt(sh, 0.5).pts.map(q => q.slice(0, 2)), [[5, 0], [15, 0], [5, 10], [2.5, 7.5]]);   // the 3-point pose lends its last point to the 4th
  same(FX.poseAt(sh, 1.9).pts.map(q => q.slice(0, 2)), sh.poses[1].pts.map(q => q.slice(0, 2)));  // stepped: holds until the pose
  same(FX.poseAt(sh, 5).pts, sh.poses[2].pts);
  const path = FX.shapePath(sh, FX.poseAt(sh, 0));
  assert.strictEqual(path[0][0], "M"); assert.strictEqual(path[path.length - 1][0], "Z"); assert.strictEqual(path.filter(c => c[0] === "C").length, 3);
  const sharp = FX.shapePath({ role: "base", smooth: 1 }, { pts: [[0, 0, 1], [10, 0, 1], [0, 10, 1]] });
  same(sharp[1].slice(1, 3), [0, 0]);   // a sharp point keeps its corner: the curve leaves it with no handle
  const line = FX.shapePath({ role: "line", taperStart: 0.3, taperEnd: 0.3 }, { pts: [[0, 0], [100, 0]], w: 10 });
  const ys = line.filter(c => c[0] !== "Z").map(c => c[2]); near(Math.max(...ys), 5, 0.01); near(Math.abs(ys[0]), 0, 0.01);   // swells to its width, fine points at the ends
  assert.ok(FX.pathToSvg(path).startsWith("M"));
});

test("shape presets, templates and the drawn library effect are valid and evolve (their outline changes over time)", () => {
  const FG = fresh(), FX = FG.fxCore;
  for (const [k, p] of Object.entries(FX.SHAPE_PRESETS)) {
    const sh = p.make(k === "brush" ? "line" : "base");
    same(FX.validate({ layers: [{ id: "a", type: "shape", dur: 1, shape: { shapes: [sh] } }] }, () => true), [], k);
    assert.notStrictEqual(JSON.stringify(FX.poseAt(sh, 0).pts), JSON.stringify(FX.poseAt(sh, 0.15).pts), k);
  }
  for (const [k, t] of Object.entries(FX.TEMPLATES)) if (k !== "blank") same(FX.validate(t.make("x"), () => true), [], k);
  const ws = FG.VFX.fx.waterSlash, slash = ws.layers.find(l => l.id === "slash");
  same(FX.validate(ws, () => true), []);
  assert.ok(slash.shape.shapes.some(s => s.role === "shadow") && slash.shape.shapes.some(s => s.role === "highlight") && slash.shape.shapes.some(s => s.role === "line"));
  const base = slash.shape.shapes.find(s => s.id === "base"), area = pts => Math.abs(pts.reduce((a, p, i) => a + p[0] * pts[(i + 1) % pts.length][1] - pts[(i + 1) % pts.length][0] * p[1], 0) / 2);
  const areas = [0, 0.1, 0.2, 0.3, 0.45].map(t => area(FX.poseAt(base, t).pts));
  assert.ok(areas[2] > areas[0] * 3 && areas[4] < areas[2] / 4, `the slash swells then frays: ${areas.map(Math.round)}`);
});

test("shape validation and overrides: point counts, roles; palette recolours by role, speed retimes poses", () => {
  const FX = fresh().fxCore;
  const p = FX.validate({ layers: [{ id: "a", type: "shape", dur: 1, shape: { shapes: [{ role: "glow", poses: [{ t: 0, pts: [[0, 0], [1, 1]] }, { t: 1, pts: [[0, 0], [1, 1], [2, 2]] }] }] } }, { id: "b", type: "shape", dur: 1, shape: { shapes: [] } }] }).join(" | ");
  for (const w of ["unknown role", "too few points", "different numbers of points", "no shapes drawn"]) assert.ok(p.includes(w), `missing ${w} in ${p}`);
  const def = { layers: [{ id: "a", type: "shape", dur: 1, shape: { shapes: [{ role: "shadow", color: "#000000", poses: [{ t: 0.4, pts: [] }] }, { role: "line", color: "#000000", poses: [] }] } }] };
  const d = FX.withOverrides(def, { palette: ["#111111", "#222222", "#333333"], speed: 2 });
  same(d.layers[0].shape.shapes.map(s => s.color), ["#333333", "#222222"]); near(d.layers[0].shape.shapes[0].poses[0].t, 0.2);
});

test("DRLa's kit: every ability and the follow-up use a drawn library effect that is valid and lands its hit early enough", () => {
  const FG = fresh(), FX = FG.fxCore, d = FG.characters.find(c => c.name === "DRLa");
  const ids = [d.basic.vfx, ...d.moves.map(m => m.vfx), d.ultimate.vfx, d.passive.vfx];
  same(ids, ["drlaJab", "drlaMark", "drlaUndertow", "drlaMonsoon", "drlaNeedle"]);
  for (const id of ids) {
    const def = FG.VFX.fx[id]; assert.ok(def, id);
    same(FX.validate(def, () => true), [], id);
    assert.ok(def.layers.some(L => L.type === "shape"), `${id} is drawn`);
    const n = FX.numberTime(def); assert.ok(n > 0 && n < 1, `${id} damage at ${n}s`);
    assert.ok(FX.duration(def) <= 1.5, `${id} is not too long`);
    for (const L of def.layers.filter(L => L.type === "shape")) for (const sh of L.shape.shapes) assert.ok(sh.poses.every(p => p.pts.length === sh.poses[0].pts.length), `${id}/${sh.id}: same point count in every drawing`);
  }
  assert.strictEqual(FG.VFX.fx.drlaNeedle.layers.find(L => L.id === "needle").anchor.aim, true);
  assert.strictEqual(FG.VFX.fx.drlaMonsoon.layers.find(L => L.id === "wave").anchor.at, "group");
  assert.ok(FX.ANCHORS.group);
});

test("Wait For It plays the passive's own effect", () => {
  const FG = fresh(), seen = [];
  const owner = { id: "d", name: "DRLa", stack: { count: 1 }, alive: true }, foe = { id: "e", name: "Foe", alive: true, effects: [{ buffKey: "marked", sourceId: "d" }] };
  const E = FG.engine, keep = { emit: E.emit, setCharge: E.setCharge, log: E.log, dealDamage: E.dealDamage, singleHit: E.singleHit, gainEnergy: E.gainEnergy };
  Object.assign(E, { emit: (s, ev) => seen.push(ev.vfx), setCharge() {}, log() {}, dealDamage: (s, o, ab) => seen.push(ab.vfx), singleHit: (s, o, ab) => seen.push(ab.vfx), gainEnergy() {} });
  try { FG.PASSIVES.waitForIt.allyActionEnd({}, owner, { id: "x" }, {}, [foe], { power: 60, energy: 8, vfx: "drlaNeedle" }); }
  finally { Object.assign(E, keep); }
  same(seen, ["drlaNeedle", "drlaNeedle"]);
});

test("painterly brush: optional, deterministic, shape-based (outline wobble, streaks inside the shape, mask gaps), pigment mixing", () => {
  const FX = fresh().fxCore;
  assert.strictEqual(FX.brushOf({ shapes: [] }), null);
  assert.strictEqual(FX.brushOf({ brush: { style: "" } }), null);
  const B = FX.brushOf({ brush: { style: "dry", size: 5 } });
  assert.strictEqual(B.mask, "split"); assert.strictEqual(B.size, 5);
  const sh = FX.SHAPE_PRESETS.crescent.make("base"), P = FX.flattenPath(FX.shapePath(sh, FX.poseAt(sh, 0.1)));
  const o1 = FX.brushOutline(P, B, 4), o2 = FX.brushOutline(P, B, 4), o3 = FX.brushOutline(P, B, 5);
  same(o1, o2, "same seed, same brushwork"); assert.notStrictEqual(JSON.stringify(o1), JSON.stringify(o3));
  const near = (p, Q) => Math.min(...Q.map(q => Math.hypot(p[0] - q[0], p[1] - q[1])));
  assert.ok(o1.every(p => near(p, P) < B.size * 2.5), "the wobble stays close to the drawn outline");
  const st = FX.brushStreaks(o1, B, 4); assert.ok(st.length > 0);
  assert.ok(st.every(x => x.tone === 1 || x.tone === -1));
  const straight = FX.brushStreaks(o1, Object.assign({}, B, { dir: "angle", angle: 30 }), 4); assert.ok(straight.length > 0);
  assert.ok(FX.brushMask(o1, B, 4).length > 0); same(FX.brushMask(o1, Object.assign({}, B, { mask: "none" }), 4), []);
  assert.strictEqual(FX.pigment("#3f93ea", 0), "#3f93ea");
  assert.strictEqual(FX.pigment("#000000", 1), "#f4ecd8"); assert.strictEqual(FX.pigment("#ffffff", -1), "#1c2747");
  const d = FX.blank("x"); d.layers.push(Object.assign(FX.newLayer("shape"), { shape: { shapes: [sh], brush: { style: "oil" } } }));
  assert.ok(FX.validate(d, () => true).some(p => p.includes("unknown brush")));
});

test("DRLa's kit is painted: brushwork on every drawn layer, painted stars and rings, no flat card flash", () => {
  const FG = fresh(), FX = FG.fxCore;
  for (const id of ["drlaJab", "drlaMark", "drlaUndertow", "drlaNeedle", "drlaMonsoon"]) {
    const d = FG.VFX.fx[id];
    assert.ok(d.layers.filter(L => L.type === "shape").every(L => FX.brushOf(L.shape)), `${id}: every drawn layer has a brush`);
    assert.ok(!d.layers.some(L => L.type === "flash" && L.flash.shape !== "tint"), `${id}: stars and rings are painted drawings`);
    assert.ok(!d.layers.some(L => L.type === "flash" && ["target", "each"].includes(L.anchor.at)), `${id}: no flat card flash`);
  }
  assert.ok(!FG.VFX.fx.drlaUndertowPaint, "the comparison copy is gone: Undertow itself is painted");
});

test("hit-stop and own sounds: freezes count toward the damage number; an effect with its own swing / hit sounds replaces the generic ones", () => {
  const FG = fresh(), FX = FG.fxCore;
  const def = { markers: [{ t: 0.02, type: "sound", name: "a" }, { t: 0.3, type: "impact" }, { t: 0.3, type: "hitstop", ms: 80 }, { t: 0.34, type: "number" }, { t: 0.5, type: "hitstop" }] };
  near(FX.holdBefore(def, 0.3), 0); near(FX.holdBefore(def, 0.34), 0.08); near(FX.holdBefore(def, 1), 0.15);
  same(FX.ownSounds(def), { cast: true, hit: false });
  def.markers.push({ t: 0.3, type: "sound", name: "b" });
  same(FX.ownSounds(def), { cast: true, hit: true });
  same(FX.ownSounds({ markers: [{ t: 0.3, type: "impact" }] }), { cast: false, hit: false });
  same(FX.validate(def).filter(x => /marker/.test(x)), []);
});

test("generic hits: a core per weight, a layer per element, a weakness crack; all synth (no instruments), every layer type known", () => {
  const FG = fresh(), sfx = FG.AUDIO.sfx;
  const SYNTH = ["tone", "noise", "fm", "bubbles", "thump", "crackle"];
  const names = ["impactLight", "impactMed", "impactHeavy", "weakCrack", "shieldHit", "cutIn", ...Object.keys(FG.ELEMENTS).map(e => `el${e}`)];
  for (const n of names) {
    assert.ok(sfx[n] && sfx[n].layers.length, `${n} exists`);
    for (const L of sfx[n].layers) {
      assert.ok(SYNTH.includes(L.type), `${n}: ${L.type} is a synth layer (no orchestra instruments in hits)`);
      assert.ok(L.drive === undefined || (L.drive >= 0 && L.drive <= 1), `${n}: drive 0..1`);
    }
  }
  assert.ok(sfx.impactLight.layers.some(L => L.type === "thump") && sfx.impactHeavy.layers.some(L => L.type === "thump"), "the cores punch");
  assert.ok(!sfx.weakCrack.layers.some(L => L.type === "run"), "no chime run on weakness hits");
});

test("DRLa's kit has its own sounds: a swing and a hit on every ability, a hit-stop on the impact, all built from instruments", () => {
  const FG = fresh(), FX = FG.fxCore, sfx = FG.AUDIO.sfx;
  const LAYERS = ["tone", "noise", "run", "play", "squeak", "squeakSwarm", "note", "fm", "bubbles"];
  for (const id of ["drlaJab", "drlaMark", "drlaUndertow", "drlaNeedle", "drlaMonsoon"]) {
    const d = FG.VFX.fx[id], names = d.markers.filter(m => m.type === "sound").map(m => m.name);
    same(FX.ownSounds(d), { cast: true, hit: true }, id);
    assert.ok(d.markers.some(m => m.type === "hitstop" && Math.abs(m.t - FX.impactTime(d)) < 1e-6), `${id}: a hit-stop on the impact`);
    for (const n of names) {
      assert.ok(sfx[n], `${id}: sound ${n} exists`);
      assert.ok(n.startsWith("drla"), `${id}: ${n} is DRLa's own sound, not a generic one`);
      for (const L of sfx[n].layers) assert.ok(LAYERS.includes(L.type), `${n}: layer ${L.type}`);
    }
  }
  assert.ok(Object.values(sfx).filter((s, i) => Object.keys(sfx)[i].startsWith("drla")).some(s => s.layers.some(L => L.type === "note")), "uses instruments");
});

test("generic effects are painted library effects: every moment the battle names exists, is valid, brushed, and has element paint", () => {
  const FG = fresh(), FX = FG.fxCore, G = FG.FX_GENERIC;
  for (const k of ["buff", "debuff", "heal", "brace", "cheer", "encore", "glitch", "cover", "vanish", "physical", "magic", "weak"]) {
    const d = FG.VFX.fx[G[k]];
    assert.ok(d, `${k} -> ${G[k]} exists`);
    same(FX.validate(d, () => true), []);
    assert.ok(d.layers.filter(L => L.type === "shape").every(L => FX.brushOf(L.shape)), `${G[k]}: painted`);
    assert.ok(!d.layers.some(L => L.type === "flash"), `${G[k]}: no flat flashes`);
  }
  for (const el of [...Object.keys(FG.ELEMENTS), "None"]) assert.strictEqual(FG.FX_PAINT[el].length, 3, el);
  const recoloured = FX.withOverrides(FG.VFX.fx[G.physical], { palette: FG.FX_PAINT.Fire });
  assert.ok(recoloured.layers.some(L => L.shape && L.shape.shapes.some(sh => sh.color === FG.FX_PAINT.Fire[0])), "the element paint recolours the default hit");
});

test("hop and sink motions move cards up / down and come back", () => {
  const FX = fresh().fxCore;
  assert.ok(FX.motionAt({ kind: "hop", amp: 8 }, 0.1, 0.4).y < -4);
  assert.ok(FX.motionAt({ kind: "sink", amp: 8 }, 0.1, 0.4).y > 4);
  for (const kind of ["hop", "sink"]) near(FX.motionAt({ kind, amp: 8 }, 0.4, 0.4).y, 0, 1e-6);
});

test("a count picks the layers and markers that fit it (Jello's rat explosion: more rats, bigger extras, one boom sound per tier)", () => {
  const FG = fresh(), FX = FG.fxCore, d = FG.VFX.fx.jelloRatBoom;
  assert.ok(d, "jelloRatBoom is in the library");
  const rats = c => FX.withOverrides(d, { count: c }).layers.filter(L => /^rat\d$/.test(L.id)).length;
  same([1, 2, 3, 4, 5].map(rats), [1, 2, 3, 4, 5]);
  const booms = c => FX.withOverrides(d, { count: c }).markers.filter(m => m.type === "sound" && /Boom/.test(m.name)).map(m => m.name);
  same([1, 2, 3, 4, 5].map(booms), [["jelloRatBoom"], ["jelloRatBoom"], ["jelloRatBoomBig"], ["jelloRatBoomBig"], ["jelloRatBoomHuge"]]);
  const holds = c => FX.withOverrides(d, { count: c }).markers.filter(m => m.type === "hitstop").map(m => m.ms);
  same([1, 3, 5].map(holds), [[50], [70], [90]]);
  assert.ok(!FX.withOverrides(d, { count: 2 }).layers.some(L => L.id === "lines") && FX.withOverrides(d, { count: 3 }).layers.some(L => L.id === "lines"), "BOOM lines from 3 rats");
  same(FX.withOverrides(d, {}).layers.length, d.layers.length, "without a count everything plays (the Studio preview)");
});

test("travelling layers: anchor.from caster with a travel track; validate() rejects another `from`", () => {
  const FG = fresh(), FX = FG.fxCore;
  const L = { id: "a", type: "shape", start: 0, dur: 1, anchor: { at: "target", from: "caster", lob: 40 }, keys: { travel: [[0, 0], [1, 1]] }, shape: { shapes: [] } };
  near(FX.transformAt(L, 0).travel, 0); near(FX.transformAt(L, 0.5).travel, 0.5); near(FX.transformAt({ transform: {} }, 0).travel, 1);
  same(FX.validate({ v: 1, name: "x", markers: [], layers: [L] }).filter(x => /from/.test(x)), []);
  assert.ok(FX.validate({ v: 1, name: "x", markers: [], layers: [Object.assign({}, L, { anchor: { at: "target", from: "target" } })] }).some(x => /from/.test(x)));
});

test("Jello's kit: every ability plays its own painted effect with its own sounds; the rat effects exist", () => {
  const FG = fresh(), FX = FG.fxCore, sfx = FG.AUDIO.sfx, J = FG.characters.find(c => c.name === "Jello");
  const abilities = [J.basic, ...J.moves, J.ultimate];
  for (const a of abilities) {
    const d = FG.VFX.fx[a.vfx]; assert.ok(d, `${a.name}: ${a.vfx} is in the library`);
    assert.ok(FX.ownSounds(d).cast, `${a.name}: its own cast sound`);
    if (a.damageType) { assert.ok(FX.ownSounds(d).hit, `${a.name}: its own hit sound`); assert.ok(d.markers.some(m => m.type === "hitstop"), `${a.name}: a hit-stop`); }
  }
  for (const id of ["jelloRatPop", "jelloRatBoom", "jelloRatSplash"]) assert.ok(FG.VFX.fx[id], id);
  for (const [id, d] of Object.entries(FG.VFX.fx)) if (id.startsWith("jello")) {
    same(FX.validate(d), [], id);
    for (const m of d.markers) if (m.type === "sound") assert.ok(sfx[m.name] && m.name.startsWith("jello"), `${id}: ${m.name}`);
  }
});

test("Oarebt's kit: painted effects with their own sounds; ally moves are tagged to cast on her side and cover the generic buff pop", () => {
  const FG = fresh(), FX = FG.fxCore, sfx = FG.AUDIO.sfx, O = FG.characters.find(c => c.name === "Oarebt");
  for (const a of [O.basic, ...O.moves, O.ultimate]) {
    const d = FG.VFX.fx[a.vfx]; assert.ok(d && a.vfx.startsWith("oarebt"), `${a.name}: ${a.vfx} is in the library`);
    same(FX.validate(d), [], a.vfx);
    assert.ok(FX.ownSounds(d).cast && FX.ownSounds(d).hit, `${a.name}: its own cast and hit sounds`);
    for (const m of d.markers) if (m.type === "sound") assert.ok(sfx[m.name] && m.name.startsWith("oarebt"), `${a.vfx}: ${m.name}`);
    if (a.target !== "enemy") assert.ok(d.tags.includes("allies") && d.tags.includes("covers-status"), `${a.name}: tagged`);
    if (a.damageType) assert.ok(d.markers.some(m => m.type === "hitstop"), `${a.name}: a hit-stop`);
  }
});

test("Knot's kit: painted effects with their own sounds, his counter included", () => {
  const FG = fresh(), FX = FG.fxCore, sfx = FG.AUDIO.sfx, C = FG.characters.find(c => c.name === "Knotanother");
  for (const id of [C.basic.vfx, ...C.moves.map(m => m.vfx), C.ultimate.vfx, C.passive.vfx]) {
    const d = FG.VFX.fx[id]; assert.ok(d && id.startsWith("knot"), `${id} is in the library`);
    same(FX.validate(d), [], id);
    assert.ok(FX.ownSounds(d).cast && FX.ownSounds(d).hit, `${id}: its own cast and hit sounds`);
    for (const m of d.markers) if (m.type === "sound") assert.ok(sfx[m.name] && m.name.startsWith("knot"), `${id}: ${m.name}`);
  }
  assert.ok(FG.VFX.fx[C.moves[0].vfx].tags.includes("allies") && FG.VFX.fx[C.ultimate.vfx].tags.includes("allies"), "Cover and the ultimate are cast on his side");
});

test("Mlem's kit: painted glitch effects with their own sounds", () => {
  const FG = fresh(), FX = FG.fxCore, sfx = FG.AUDIO.sfx, C = FG.characters.find(c => c.name === "Mlem");
  const ids = [C.basic.vfx, ...C.moves.map(m => m.vfx), C.ultimate.vfx];
  same(ids, ["mlemScratch", "mlemZeroDay", "mlemLittering", "mlemMatrix"]);
  for (const id of ids) {
    const d = FG.VFX.fx[id]; assert.ok(d, `${id} is in the library`);
    same(FX.validate(d), [], id);
    assert.ok(FX.ownSounds(d).cast && FX.ownSounds(d).hit, `${id}: its own cast and hit sounds`);
    for (const m of d.markers) if (m.type === "sound") assert.ok(sfx[m.name] && m.name.startsWith("mlem"), `${id}: ${m.name}`);
  }
});

test("Soloko's kit: painted bling effects, his Jackpot follow-up, and anyone's Paralyzed", () => {
  const FG = fresh(), FX = FG.fxCore, sfx = FG.AUDIO.sfx, C = FG.characters.find(c => c.name === "Soloko");
  const ids = [C.basic.vfx, ...C.moves.map(m => m.vfx), C.ultimate.vfx, C.passive.payday.vfx];
  same(ids, ["solokoBat", "solokoLariat", "solokoChips", "solokoRoulette", "solokoJackpot"]);
  for (const id of ids) {
    const d = FG.VFX.fx[id]; assert.ok(d, `${id} is in the library`);
    same(FX.validate(d), [], id);
    for (const m of d.markers) if (m.type === "sound") assert.ok(sfx[m.name] && m.name.startsWith("soloko"), `${id}: ${m.name}`);
  }
  for (const id of ["solokoBat", "solokoLariat", "solokoRoulette", "solokoJackpot"]) assert.ok(FX.ownSounds(FG.VFX.fx[id]).cast && FX.ownSounds(FG.VFX.fx[id]).hit, `${id}: its own cast and hit sounds`);
  assert.ok(FG.VFX.fx.solokoChips.tags.includes("allies"), "Chip In is cast on his own side");
  assert.ok(!FG.VFX.fx.solokoChips.tags.includes("covers-status"), "the generic blue Shield pops on each ally after the chips land");
  assert.equal(FG.FX_GENERIC.shield, "statusShield"); same(FX.validate(FG.VFX.fx.statusShield), []);
  // the snap comes before the coins land
  const jm = FG.VFX.fx.solokoJackpot.markers, at = n => jm.find(m => m.name === n).t;
  assert.ok(at("solokoSnap") < at("solokoCoinRain") && at("solokoCoinRain") < FX.impactTime(FG.VFX.fx.solokoJackpot));
  assert.ok(FG.VFX.fx.solokoJackpot.layers.some(L => L.id === "rain" && L.anchor.at === "group"), "the coins rain over the whole enemy board");
  // Paralyzed is generic: its own painted crackle and sound, not Soloko's
  assert.equal(FG.FX_GENERIC.paralyze, "statusParalyze");
  same(FX.validate(FG.VFX.fx.statusParalyze), []);
  assert.ok(sfx.statusParalyze && FG.VFX.fx.statusParalyze.markers.some(m => m.name === "statusParalyze"));
});

test("Saffra's kit: painted fire effects, a diamond Pyre Ward, Ashfall sized by its Pyre, and anyone's Burn", () => {
  const FG = fresh(), FX = FG.fxCore, sfx = FG.AUDIO.sfx, C = FG.characters.find(c => c.name === "Saffra");
  const ids = [C.basic.vfx, ...C.moves.map(m => m.vfx), C.ultimate.vfx];
  same(ids, ["saffraFlick", "saffraWard", "saffraFlare", "saffraAshfall"]);
  for (const id of [...ids, "saffraWardHit"]) {
    const d = FG.VFX.fx[id]; assert.ok(d, `${id} is in the library`);
    same(FX.validate(d), [], id);
    for (const m of d.markers) if (m.type === "sound") assert.ok(sfx[m.name] && m.name.startsWith("saffra"), `${id}: ${m.name}`);
  }
  for (const id of ["saffraFlick", "saffraFlare", "saffraAshfall", "saffraWardHit"]) assert.ok(FX.ownSounds(FG.VFX.fx[id]).cast && FX.ownSounds(FG.VFX.fx[id]).hit, `${id}: its own cast and hit sounds`);
  assert.ok(FG.VFX.fx.saffraWard.tags.includes("allies") && FG.VFX.fx.saffraWard.tags.includes("covers-status"), "Pyre Ward is cast on her own side and draws its own diamond");
  // Ashfall's tiers: more Pyre, more cinders (one impact at any count)
  const cinders = n => FX.withOverrides(FG.VFX.fx.saffraAshfall, { count: n }).markers.filter(m => m.name === "saffraCinderFall").length;
  assert.ok(cinders(50) < cinders(75) && cinders(75) < cinders(100), `${cinders(50)} < ${cinders(75)} < ${cinders(100)}`);
  // Burn is generic: its tick plays anyone's crackle
  assert.ok(FG.VFX.fx.burnTick && sfx.burnCrackle); same(FX.validate(FG.VFX.fx.burnTick), []);
});

test("Polar's kit: Wind gunfire, a Center Stage that darkens the board and takes him to the middle, a volley, a snappy Riposte", () => {
  const FG = fresh(), FX = FG.fxCore, sfx = FG.AUDIO.sfx, C = FG.characters.find(c => c.name === "Polar");
  const ids = [C.basic.vfx, ...C.moves.map(m => m.vfx), C.ultimate.vfx, C.passive.riposte.vfx];
  same(ids, ["polarTrickShot", "polarCenterStage", "polarCutIn", "polarBallet", "polarRiposte"]);
  for (const id of [...ids, "polarBalletShot", "polarBalletFinale", "polarWaltz", "polarDodge"]) {
    const d = FG.VFX.fx[id]; assert.ok(d, `${id} is in the library`);
    same(FX.validate(d), [], id);
    for (const m of d.markers) if (m.type === "sound") assert.ok(sfx[m.name] && m.name.startsWith("polar"), `${id}: ${m.name}`);
  }
  const cs = FG.VFX.fx.polarCenterStage;
  assert.ok(cs.layers.some(L => L.type === "flash" && L.flash.shape === "spot" && L.anchor.at === "field"), "the board goes dark around a lit hole");
  assert.ok(cs.layers.some(L => L.type === "motion" && L.motion.kind === "center" && L.motion.who === "caster"), "he glides to the middle");
  // the "center" motion: there and back, held in between
  const at = u => FX.motionAt({ kind: "center" }, u, 1).c;
  assert.ok(at(0) === 0 && at(0.5) === 1 && at(1) === 0);
  // Riposte is snappy: its hit lands within a tenth of a second
  const imp = FG.VFX.fx.polarRiposte.markers.find(m => m.type === "impact").t;
  assert.ok(imp <= 0.1, `Riposte impact at ${imp}s`);
  // the finish: only 8 shots end on the gold bang
  const bang = n => FX.withOverrides(FG.VFX.fx.polarBalletFinale, { count: n }).markers.some(m => m.name === "polarBalletBang");
  assert.ok(!bang(3) && !bang(6) && bang(8) && bang(9), "8 shots, and 9 with Showstopper (Gauntlet)");
  assert.ok(C.basic.approach === "ranged" && C.ultimate.approach === "ranged", "he shoots from where he stands");
});

let failed = 0;
for (const [name, fn] of tests) {
  try { fn(); console.log("  ok  ", name); }
  catch (e) { failed++; console.log("  FAIL", name, "\n      ", e.message); }
}
console.log(failed ? `\n${failed} failed` : `\nall ${tests.length} passed`);
process.exit(failed ? 1 : 0);
