// VFX library core: the data format of composed combat effects (FG.VFX.fx, edited in FloofStudio's VFX Studio) and the pure maths
// the player and the editor share. No DOM here, so tests run it in Node. Full description for authors: docs/VFX_FORMAT.md.
//
// An effect definition (version FG.FX_VERSION):
//   { v: 1, name, tags: [],
//     markers: [{ t, type: "impact" | "number" | "sound" | "end", name? }],  // seconds from the start. "impact" = when the hit lands,
//                                                                           // "number" = when damage shows (default: the impact)
//     layers: [ layer, ... ] }                                              // drawn in order: the last one is on top
// A layer:
//   { id, name, type: "sprite" | "particles" | "flash" | "motion", hidden?, start, dur,   // seconds
//     anchor: { at: "target" | "each" | "caster" | "between" | "center" | "field", ox, oy, depth: "front" | "behind" },
//                                                                           // ox / oy: board pixels (a card is about 111 wide)
//     transform: { scale, sx, sy, rot, alpha, flipX, flipY },                // rot in degrees
//     keys: { x | y | scale | sx | sy | rot | alpha: [[t, value, ease?], ...] },   // t from the layer's start; ease = how it gets to that key
//     sprite:    { src, cols, rows, count, order?, timing: "fps" | "fit", fps, loop, hold, originX, originY },
//     particles: { emit: "burst" | "stream", count, rate, emitFor, seed, shape, src, cols, rows, colors, highlight, highlightColor,
//                  dir, spread, aim, speed, gravity, drag, life, size, sizeCurve, spin, stretch, rx, ry, fade },
//     flash:     { shape: "burst" | "ring" | "tint", color, color2, color3, radius, points, inner, jag, thick, seed },
//     motion:    { kind: "shake" | "recoil" | "lunge", who: "camera" | "target" | "targets" | "caster", amp, freq, seed } }
// Effects never change combat results: the battle only reads the impact / number time to know how long to wait.
(() => {
  const FX = FG.fxCore = {};
  FG.FX_VERSION = 1;
  const copy = o => JSON.parse(JSON.stringify(o));
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  // ---- easing: how a value travels to the next key ----
  FX.EASES = {
    linear: t => t,
    step: t => (t < 1 ? 0 : 1),
    in: t => t * t * t,
    out: t => 1 - Math.pow(1 - t, 3),
    inOut: t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
  };
  FX.EASE_LABELS = { linear: "Linear", step: "Stepped (jump)", in: "Ease in (slow start)", out: "Ease out (slow end)", inOut: "Ease in-out" };

  // Value of a key track at time t. keys: [[t, v, ease], ...] sorted by t. Before the first key = its value; after the last = its value.
  FX.sample = (keys, t, def) => {
    if (!keys || !keys.length) return def;
    if (t <= keys[0][0]) return keys[0][1];
    for (let i = 1; i < keys.length; i++) {
      const a = keys[i - 1], b = keys[i];
      if (t <= b[0]) { const span = b[0] - a[0], u = span > 0 ? (t - a[0]) / span : 1, f = FX.EASES[b[2]] || FX.EASES.linear; return a[1] + (b[1] - a[1]) * f(u); }
    }
    return keys[keys.length - 1][1];
  };

  // ---- tracks that can be keyframed, with their resting value ----
  FX.TRACKS = {
    x: { label: "Position X", unit: "px", def: 0 }, y: { label: "Position Y", unit: "px", def: 0 },
    scale: { label: "Scale", unit: "×", def: 1 }, sx: { label: "Scale X", unit: "×", def: 1 }, sy: { label: "Scale Y", unit: "×", def: 1 },
    rot: { label: "Rotation", unit: "°", def: 0 }, alpha: { label: "Opacity", unit: "", def: 1 },
  };

  // The transform of a layer at its local time lt (seconds since it started): base values times / plus the keyed ones.
  FX.transformAt = (L, lt) => {
    const T = L.transform || {}, K = L.keys || {}, s = k => FX.sample(K[k], lt, FX.TRACKS[k].def);
    const scale = (T.scale ?? 1) * s("scale");
    return {
      x: (L.anchor && L.anchor.ox || 0) + s("x"), y: (L.anchor && L.anchor.oy || 0) + s("y"),
      sx: scale * (T.sx ?? 1) * s("sx") * (T.flipX ? -1 : 1), sy: scale * (T.sy ?? 1) * s("sy") * (T.flipY ? -1 : 1),
      rot: (T.rot || 0) + s("rot"), alpha: clamp((T.alpha ?? 1) * s("alpha"), 0, 1),
    };
  };

  // ---- sprite sheets ----
  FX.frameList = sp => (Array.isArray(sp.order) && sp.order.length ? sp.order : Array.from({ length: FX.frameCount(sp) }, (_, i) => i));
  FX.frameCount = sp => Math.max(1, Math.min(sp.count || (sp.cols || 1) * (sp.rows || 1), (sp.cols || 1) * (sp.rows || 1)));
  // Which sheet frame shows at local time lt of a layer lasting dur, or -1 for nothing.
  //   timing "fps": each frame lasts 1 / fps (then loops, holds the last frame, or disappears)
  //   timing "fit": the frames are spread evenly over the layer's duration
  FX.frameAt = (sp, lt, dur) => {
    const list = FX.frameList(sp), n = list.length;
    if (lt < 0) return -1;
    let i;
    if (sp.timing === "fit") i = Math.min(n - 1, Math.floor(lt / Math.max(1e-6, dur) * n));
    else {
      i = Math.floor(lt * Math.max(0.1, sp.fps || 12) + 1e-9);
      if (i >= n) { if (sp.loop) i %= n; else if (sp.hold !== false) i = n - 1; else return -1; }
    }
    return list[clamp(i, 0, n - 1)];
  };
  FX.cellRect = (sp, frame, imgW, imgH) => {
    const cols = Math.max(1, sp.cols || 1), rows = Math.max(1, sp.rows || 1), w = imgW / cols, h = imgH / rows;
    return { x: (frame % cols) * w, y: Math.floor(frame / cols) * h, w, h };
  };
  // the time a given frame (position in the frame list) starts, for "jump to this frame"
  FX.frameTime = (sp, pos, dur) => (sp.timing === "fit" ? pos * dur / FX.frameList(sp).length : pos / Math.max(0.1, sp.fps || 12));
  FX.naturalDur = sp => FX.frameList(sp).length / Math.max(0.1, sp.fps || 12);

  // ---- whole effects ----
  FX.duration = def => Math.max(0.05, ...(def.layers || []).map(L => (L.start || 0) + (L.dur || 0)), ...(def.markers || []).map(m => m.t || 0));
  FX.impactTime = def => { const m = (def.markers || []).filter(x => x.type === "impact").map(x => x.t); return m.length ? Math.min(...m) : 0; };
  // when the battle shows the damage: the first "number" marker, or the impact
  FX.numberTime = def => { const m = (def.markers || []).filter(x => x.type === "number").map(x => x.t); return m.length ? Math.min(...m) : FX.impactTime(def); };
  FX.layerLocal = (L, t) => { const lt = t - (L.start || 0); return lt >= 0 && lt < (L.dur || 0) ? lt : null; };

  FX.uid = (taken = []) => { let id; do { id = `L${Math.random().toString(36).slice(2, 7)}`; } while (taken.includes(id)); return id; };
  FX.ANCHORS = { target: "The main target", each: "Every target (once per card)", caster: "The caster", between: "Halfway between caster and target", center: "Middle of the battlefield", field: "The whole battlefield (fills it)" };
  FX.MARKERS = { impact: "Impact (damage lands)", number: "Damage number", sound: "Sound", end: "Animation complete" };

  FX.DEPTHS = { front: "In front of the cards", behind: "Behind the cards" };
  FX.newLayer = (type, taken = []) => {
    const base = { id: FX.uid(taken), name: "Layer", type, start: 0, dur: 0.5, anchor: { at: "target", ox: 0, oy: 0 }, transform: { scale: 1, rot: 0, alpha: 1 } };
    if (type === "sprite") Object.assign(base, { name: "Sprite sheet", sprite: { src: "", cols: 1, rows: 1, count: 1, timing: "fps", fps: 12, loop: false, hold: true, originX: 0.5, originY: 0.5 } });
    if (type === "particles") Object.assign(base, { name: "Droplets", dur: 0.6, particles: { emit: "burst", count: 14, rate: 30, seed: 1, shape: "drop", colors: ["#2f7fd6", "#8fd3ff", "#1d4f8c"],
      highlight: 0.4, highlightColor: "#eafaff", dir: -90, spread: 120, aim: "fixed", speed: [180, 420], gravity: 700, drag: 1.5, life: [0.3, 0.55], size: [6, 12], sizeCurve: "shrink", spin: [0, 0], stretch: 0.6, rx: 10, ry: 6, fade: 0 } });
    if (type === "flash") Object.assign(base, { name: "Impact burst", dur: 0.3, flash: { shape: "burst", color: "#ffffff", color2: "#8fd3ff", color3: "#1d4f8c", radius: 70, points: 9, inner: 0.45, jag: 0.35, thick: 14, seed: 1 } });
    if (type === "motion") Object.assign(base, { name: "Camera shake", start: 0.15, dur: 0.3, anchor: { at: "field" }, motion: { kind: "shake", who: "camera", amp: 8, freq: 30, seed: 1 } });
    return base;
  };
  FX.blank = name => ({ v: FG.FX_VERSION, name: name || "New effect", tags: [], markers: [{ t: 0.15, type: "impact" }], layers: [] });

  // Older definitions are brought up to the current version here (nothing to do yet: version 1 is the first).
  FX.migrate = def => { const d = copy(def); d.v = d.v || 1; d.layers = d.layers || []; d.markers = d.markers || []; return d; };

  FX.LAYER_TYPES = ["sprite", "particles", "flash", "motion"];
  FX.LAYER_LABELS = { sprite: "Sprite sheet", particles: "Particles", flash: "Flash / impact", motion: "Combat motion" };
  // Problems with a definition, as sentences. hasAsset(path) -> bool is optional (Studio passes its file list).
  FX.validate = (def, hasAsset) => {
    const out = [];
    if (!def || typeof def !== "object") return ["Not an effect definition."];
    if ((def.v || 1) > FG.FX_VERSION) out.push(`Made by a newer version of the editor (format ${def.v}); some parts may not play.`);
    if (!def.layers || !def.layers.length) out.push("No layers: this effect shows nothing.");
    const ids = new Set();
    (def.layers || []).forEach((L, i) => {
      const n = `Layer ${i + 1} (${L.name || L.type})`;
      if (!FX.LAYER_TYPES.includes(L.type)) out.push(`${n}: unknown type “${L.type}” (it is skipped).`);
      if (ids.has(L.id)) out.push(`${n}: its id “${L.id}” is used twice.`); ids.add(L.id);
      if (!(L.dur > 0)) out.push(`${n}: it lasts 0 seconds.`);
      if (L.anchor && !FX.ANCHORS[L.anchor.at]) out.push(`${n}: unknown anchor “${L.anchor.at}”.`);
      if (L.type === "sprite") {
        const sp = L.sprite || {};
        if (!sp.src) out.push(`${n}: no sprite sheet chosen yet.`);
        else if (hasAsset && !hasAsset(sp.src)) out.push(`${n}: the file ${sp.src} does not exist.`);
        if ((sp.order || []).some(f => !(f >= 0 && f < (sp.cols || 1) * (sp.rows || 1)))) out.push(`${n}: the frame order names a frame the sheet does not have.`);
      }
      if (L.anchor && L.anchor.depth && !FX.DEPTHS[L.anchor.depth]) out.push(`${n}: unknown depth “${L.anchor.depth}”.`);
      if (L.type === "particles") {
        const P = L.particles || {};
        if (!FX.PARTICLE_SHAPES[P.shape || "drop"]) out.push(`${n}: unknown particle shape “${P.shape}”.`);
        if (P.shape === "image" && !P.src) out.push(`${n}: no picture chosen for the particles.`);
        else if (P.shape === "image" && hasAsset && !hasAsset(P.src)) out.push(`${n}: the file ${P.src} does not exist.`);
        if (!FX.particleBirths(P, L.dur || 0).length) out.push(`${n}: it emits no particles.`);
        if (!(Math.max(...[].concat(P.life ?? 0.5)) > 0)) out.push(`${n}: particles live 0 seconds.`);
      }
      if (L.type === "flash" && !FX.FLASH_SHAPES[(L.flash || {}).shape || "burst"]) out.push(`${n}: unknown flash shape “${(L.flash || {}).shape}”.`);
      if (L.type === "motion") {
        const M = L.motion || {};
        if (!FX.MOTION_KINDS[M.kind || "shake"]) out.push(`${n}: unknown motion “${M.kind}”.`);
        if (!FX.MOTION_WHO[M.who || "camera"]) out.push(`${n}: unknown thing to move “${M.who}”.`);
      }
    });
    (def.markers || []).forEach(m => { if (!FX.MARKERS[m.type]) out.push(`Unknown marker “${m.type}” at ${m.t} s.`); });
    if ((def.markers || []).filter(m => m.type === "impact").length > 1) out.push("More than one impact marker: the battle uses the first.");
    return out;
  };

  // Reuse an effect with changes for one ability (the ability's "vfxOpt"):
  //   scale, speed (2 = twice as fast), flipX, flipY, at (anchor of every layer except combat motion),
  //   intensity (more / fewer particles, stronger / weaker motion, more / less opaque pictures and flashes),
  //   palette: [main, light, dark] colours for particles and flashes (sprite sheets keep their own colours)
  FX.withOverrides = (def, o = {}) => {
    const d = copy(def), sp = o.speed > 0 ? o.speed : 1, k = o.intensity ?? 1, pal = [].concat(o.palette || []).filter(Boolean);
    const tone = i => pal[Math.min(i, pal.length - 1)];
    const range = (v, f) => (Array.isArray(v) ? v.map(x => x * f) : v * f);
    for (const L of d.layers || []) {
      L.start = (L.start || 0) / sp; L.dur = (L.dur || 0) / sp;
      for (const key of Object.keys(L.keys || {})) L.keys[key] = L.keys[key].map(([t, v, e]) => (e ? [t / sp, v, e] : [t / sp, v]));
      if (L.sprite && L.sprite.timing !== "fit") L.sprite.fps = (L.sprite.fps || 12) * sp;
      const T = L.transform = L.transform || {};
      if (o.scale) T.scale = (T.scale ?? 1) * o.scale;
      if (o.flipX) T.flipX = !T.flipX;
      if (o.flipY) T.flipY = !T.flipY;
      if (o.at && L.anchor && L.type !== "motion") L.anchor.at = o.at;
      if (L.type === "particles" && L.particles) {
        const P = L.particles;
        if (sp !== 1) { P.life = range(P.life ?? 0.5, 1 / sp); P.speed = range(P.speed ?? 200, sp); P.gravity = (P.gravity || 0) * sp * sp; P.drag = (P.drag || 0) * sp; P.spin = range(P.spin ?? 0, sp); P.rate = (P.rate ?? 30) * sp; if (P.emitFor) P.emitFor /= sp; }
        if (k !== 1) { P.count = Math.max(1, Math.round((P.count ?? 12) * k)); P.rate = (P.rate ?? 30) * k; }
        if (pal.length) { P.colors = [].concat(P.colors || ["#ffffff"]).map((c, i) => tone(i)); if (P.highlightColor) P.highlightColor = tone(1); }
      } else if (L.type === "motion" && L.motion) {
        if (k !== 1) L.motion.amp = (L.motion.amp ?? 8) * k;
        if (sp !== 1) L.motion.freq = (L.motion.freq ?? 30) * sp;
      } else {
        if (k !== 1) T.alpha = clamp((T.alpha ?? 1) * k, 0, 1);
        if (L.type === "flash" && L.flash && pal.length) { L.flash.color = tone(0); L.flash.color2 = tone(1); L.flash.color3 = tone(2); }
      }
    }
    d.markers = (d.markers || []).map(m => Object.assign({}, m, { t: m.t / sp }));
    return d;
  };

  // ---- sprite sheet import (pure pixel maths; the Studio dialog feeds it canvas data) ----
  // Removes a chroma-key background (magenta by default) from RGBA pixels in place: pixels close to the key become transparent, a soft
  // band around it becomes partly transparent, and the key's colour cast is pulled out of edge pixels ("despill").
  FX.chromaKey = (px, { key = [255, 0, 255], tol = 90, soft = 60, despill = true } = {}) => {
    for (let i = 0; i < px.length; i += 4) {
      const r = px[i], g = px[i + 1], b = px[i + 2], d = Math.hypot(r - key[0], g - key[1], b - key[2]);
      let a = d <= tol ? 0 : d >= tol + soft ? 1 : (d - tol) / soft;
      if (despill && a > 0 && key[0] > 200 && key[2] > 200 && key[1] < 60) {   // magenta: red and blue above green is the spill
        const m = Math.min(r, b); if (m > g) { const k = (1 - a) * 0.5 + 0.5, cut = (m - g) * k; px[i] = r - cut; px[i + 2] = b - cut; }
      }
      px[i + 3] = Math.round(px[i + 3] * a);
    }
    return px;
  };
  // Pack separate frame images into one sheet: sizes [{ w, h }] -> { cols, rows, cw, ch, W, H, at: [{ x, y }] } (each frame centred in its cell)
  FX.packFrames = sizes => {
    const n = sizes.length, cols = Math.ceil(Math.sqrt(n)), rows = Math.ceil(n / cols), cw = Math.max(...sizes.map(s => s.w)), ch = Math.max(...sizes.map(s => s.h));
    return { cols, rows, cw, ch, W: cols * cw, H: rows * ch, at: sizes.map((s, i) => ({ x: (i % cols) * cw + Math.round((cw - s.w) / 2), y: Math.floor(i / cols) * ch + Math.round((ch - s.h) / 2) })) };
  };

  // ================= Phase 2 layers: the maths (drawing is in js/fx-player.js) =================
  // Seeded randomness: the same (seed, i, k) always gives the same number in [0, 1), so a scrubbed frame matches the played one.
  FX.rand = (seed, i, k = 0) => {
    let x = (Math.imul(seed | 0, 0x27d4eb2d) ^ Math.imul((i | 0) + 0x9e3779b9, 0x85ebca6b) ^ Math.imul((k | 0) + 0x632be5ab, 0xc2b2ae35)) | 0;
    x = Math.imul(x ^ (x >>> 15), 0x2c1b3c6d); x = Math.imul(x ^ (x >>> 12), 0x297a2d39); x ^= x >>> 15;
    return (x >>> 0) / 4294967296;
  };
  const pick = (r, v, def) => { v = v ?? def; return Array.isArray(v) ? v[0] + ((v[1] ?? v[0]) - v[0]) * r : v; };

  // ---- particles ----
  FX.PARTICLE_SHAPES = { drop: "Droplet (stretches along its path)", streak: "Brush streak (tapered trail)", shard: "Shard (jagged, spins)", blob: "Blob (wobbles, changes shape)", dot: "Round dot", image: "Picture" };
  FX.SIZE_CURVES = { shrink: "Shrink away", pop: "Pop out, then shrink", grow: "Grow", constant: "Same size" };
  FX.sizeCurve = (name, u) => (name === "grow" ? 0.3 + 0.7 * u : name === "constant" ? 1 : name === "pop" ? (u < 0.2 ? 0.4 + 3 * u : Math.pow(1 - (u - 0.2) / 0.8, 0.7)) : 1 - Math.pow(u, 1.6));
  // Birth times (seconds from the layer's start): a burst is born at once; a stream emits `rate` per second for `emitFor` seconds (default: the layer's length).
  FX.particleBirths = (P, dur) => {
    if ((P.emit || "burst") === "burst") return Array.from({ length: Math.max(0, Math.round(P.count ?? 12)) }, () => 0);
    const rate = Math.max(0, P.rate ?? 30), span = Math.max(0, Math.min(P.emitFor ?? dur, dur)), n = Math.min(2000, Math.floor(rate * span + 1e-9));
    return Array.from({ length: n }, (_, i) => i / rate);
  };
  // Every particle alive at local time lt. Positions are in board pixels from the anchor, in "author space" (an ally attacking upward).
  //   emitterAt(t) -> { x, y, rot, scale }: where the emitter was at time t (particles keep the place and heading they were born with)
  //   aim: angle in degrees from the caster to the target (used when P.aim is "target")
  FX.particlesAt = (P, lt, dur, emitterAt, aim = -90) => {
    const out = [], births = FX.particleBirths(P, dur), seed = P.seed ?? 1, g = P.gravity || 0, drag = Math.max(0, P.drag || 0), colors0 = [].concat(P.colors || []).filter(Boolean), colors = colors0.length ? colors0 : ["#ffffff"];
    births.forEach((b, i) => {
      const r = k => FX.rand(seed, i, k), life = Math.max(0.01, pick(r(0), P.life, 0.5)), a = lt - b;
      if (a < 0 || a >= life) return;
      const E = emitterAt(b), u = a / life;
      const ang = ((P.aim === "target" ? aim : 0) + (P.dir ?? -90) + E.rot + (r(1) - 0.5) * (P.spread ?? 90)) * Math.PI / 180;
      const spd = pick(r(2), P.speed, 200) * E.scale, ea = drag > 0 ? Math.exp(-drag * a) : 1, disp = drag > 0 ? (1 - ea) / drag : a;
      const sa = r(3) * Math.PI * 2, sr = Math.sqrt(r(4));
      const x = E.x + Math.cos(sa) * sr * (P.rx || 0) * E.scale + Math.cos(ang) * spd * disp;
      const y = E.y + Math.sin(sa) * sr * (P.ry || 0) * E.scale + Math.sin(ang) * spd * disp + 0.5 * g * a * a;
      const vx = Math.cos(ang) * spd * ea, vy = Math.sin(ang) * spd * ea + g * a;
      const size = pick(r(5), P.size, 8) * E.scale * FX.sizeCurve(P.sizeCurve, u);
      if (size <= 0.05) return;
      const fade = clamp(P.fade || 0, 0, 1);
      out.push({ i, x, y, size, u, age: a, life, heading: Math.atan2(vy, vx), speed: Math.hypot(vx, vy), rot: r(6) * 360 + pick(r(7), P.spin, 0) * a,
        color: colors[Math.floor(r(8) * colors.length) % colors.length], alpha: fade > 0 && u > 1 - fade ? (1 - u) / fade : 1, shape: r(9), frame: r(10) });
    });
    return out;
  };

  // ---- flashes and impact shapes: how they look at u = 0..1 of the layer's life ----
  FX.FLASH_SHAPES = { burst: "Impact star (bursts, then breaks apart from the inside)", ring: "Shockwave ring (thins and breaks into arcs)", tint: "Impact frame (flat colour over the area, in steps)" };
  FX.flashAt = (F, u) => {
    u = clamp(u, 0, 1);
    const shape = F.shape || "burst", R = F.radius ?? 70;
    if (shape === "tint") return { alpha: u < 0.4 ? 1 : u < 0.7 ? 0.45 : 0 };   // stepped like hand-drawn impact frames
    if (shape === "ring") return { r: R * FX.EASES.out(u), thick: (F.thick ?? 14) * Math.pow(1 - u, 1.2), gap: u };   // gap: how much of the ring has broken away
    const grow = clamp(u / 0.35, 0, 1);
    return { r: R * (0.25 + 0.75 * FX.EASES.out(grow)), cut: u <= 0.35 ? 0 : Math.pow((u - 0.35) / 0.65, 0.8) };   // cut: the hole eating it from the middle
  };

  // ---- combat motion: moving cards and the camera (never changes the fight, only how it looks) ----
  FX.MOTION_KINDS = { shake: "Shake (jitters, then settles)", recoil: "Recoil (pushed away from the caster, then back)", lunge: "Lunge (toward the target, then back)" };
  FX.MOTION_WHO = { camera: "The camera (whole board)", target: "The main target", targets: "Every target", caster: "The caster" };
  // shake -> { x, y } in board px; recoil / lunge -> { d }: distance in board px along the caster-to-target line
  FX.motionAt = (M, lt, dur) => {
    const u = clamp(lt / Math.max(1e-6, dur), 0, 1), amp = M.amp ?? 8, kind = M.kind || "shake";
    if (kind === "shake") {
      const step = Math.floor(lt * Math.max(1, M.freq ?? 30)), env = Math.pow(1 - u, 2), seed = M.seed ?? 1;   // a new offset each "drawing", like a hand-animated shake
      return { x: (FX.rand(seed, step, 0) * 2 - 1) * amp * env, y: (FX.rand(seed, step, 1) * 2 - 1) * amp * env * 0.7, d: 0 };
    }
    return { x: 0, y: 0, d: amp * (u < 0.2 ? FX.EASES.out(u / 0.2) : 1 - FX.EASES.inOut((u - 0.2) / 0.8)) };
  };
})();
