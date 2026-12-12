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
//     anchor: { at: "target" | "each" | "group" | "caster" | "between" | "center" | "field", ox, oy, depth: "front" | "behind", aim },
//                  aim: true turns a sprite or shape layer so its "up" points from the caster to the target
//                  from: "caster" puts the layer on the caster -> anchor line at its "travel" track (0 = caster, 1 = anchor), lob px high
//                  fromOy: moves the caster's end of that line (board px, + is down), e.g. to a crown floating over the caster
//                                                                           // ox / oy: board pixels (a card is about 111 wide)
//     transform: { scale, sx, sy, rot, alpha, flipX, flipY },                // rot in degrees
//     keys: { x | y | scale | sx | sy | rot | alpha | travel: [[t, value, ease?], ...] },   // t from the layer's start; ease = how it gets to that key
//     minCount?, maxCount?   (layers and markers: only played when the effect is played for a count in that range, e.g. Jello's rats)
//     sprite:    { src, cols, rows, count, order?, timing: "fps" | "fit", fps, loop, hold, originX, originY },
//     particles: { emit: "burst" | "stream", count, rate, emitFor, seed, shape, src, cols, rows, colors, highlight, highlightColor,
//                  dir, spread, aim, speed, gravity, drag, life, size, sizeCurve, spin, stretch, rx, ry, fade },
//     flash:     { shape: "burst" | "ring" | "tint" | "spot", color, color2, color3, radius, points, inner, jag, thick, seed },
//     motion:    { kind: "shake" | "recoil" | "lunge" | "hop" | "sink" | "center" | "step", who: "camera" | "target" | "targets" | "caster", amp, freq, seed },
//     shape:     { shapes: [{ id, name, role: "base" | "shadow" | "highlight" | "line", color, smooth, width, taperStart, taperEnd,
//                             poses: [{ t, ease?, pts: [[x, y, sharp?], ...], w? }] }],     // drawn poses the outline morphs (or snaps) between
//                  brush?: { style: "gouache" | "dry" | "wash", edge, streaks, tone, size, dir: "along" | "angle", angle, mask: "none" | "split" | "dry", bites, still, seed } } }
//                  (optional painterly brushwork for the whole layer; see FX.BRUSHES)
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
    travel: { label: "Travel (from → anchor)", unit: "", def: 1 },
  };

  // The transform of a layer at its local time lt (seconds since it started): base values times / plus the keyed ones.
  FX.transformAt = (L, lt) => {
    const T = L.transform || {}, K = L.keys || {}, s = k => FX.sample(K[k], lt, FX.TRACKS[k].def);
    const scale = (T.scale ?? 1) * s("scale");
    return {
      x: (L.anchor && L.anchor.ox || 0) + s("x"), y: (L.anchor && L.anchor.oy || 0) + s("y"),
      sx: scale * (T.sx ?? 1) * s("sx") * (T.flipX ? -1 : 1), sy: scale * (T.sy ?? 1) * s("sy") * (T.flipY ? -1 : 1),
      rot: (T.rot || 0) + s("rot"), alpha: clamp((T.alpha ?? 1) * s("alpha"), 0, 1), travel: s("travel"),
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
  // hit-stop markers freeze the effect (and the cards it moves) for `ms` milliseconds: the "crunch" of a heavy hit. Real time spent frozen before t:
  FX.holdBefore = (def, t) => (def.markers || []).filter(x => x.type === "hitstop" && x.t < t).reduce((a, x) => a + (x.ms ?? 70) / 1000, 0);
  // does the effect bring its own sounds? cast: a sound before the impact (the swing); hit: one at or after it (the hit). The battle then skips its generic ones.
  FX.ownSounds = def => { const imp = FX.impactTime(def), s = (def.markers || []).filter(x => x.type === "sound" && x.name); return { cast: s.some(x => x.t < imp - 0.001), hit: s.some(x => x.t >= imp - 0.001) }; };
  FX.numberTime = def => { const m = (def.markers || []).filter(x => x.type === "number").map(x => x.t); return m.length ? Math.min(...m) : FX.impactTime(def); };
  FX.layerLocal = (L, t) => { const lt = t - (L.start || 0); return lt >= 0 && lt < (L.dur || 0) ? lt : null; };

  FX.uid = (taken = []) => { let id; do { id = `L${Math.random().toString(36).slice(2, 7)}`; } while (taken.includes(id)); return id; };
  FX.ANCHORS = { target: "The main target", each: "Every target (once per card)", caster: "The caster", group: "Middle of all the targets (an area attack's whole group)", between: "Halfway between caster and target", center: "Middle of the battlefield", field: "The whole battlefield (fills it)" };
  FX.MARKERS = { impact: "Impact (damage lands)", number: "Damage number", sound: "Sound", hitstop: "Hit-stop (freeze)", end: "Animation complete" };

  FX.DEPTHS = { front: "In front of the cards", behind: "Behind the cards" };
  FX.newLayer = (type, taken = []) => {
    const base = { id: FX.uid(taken), name: "Layer", type, start: 0, dur: 0.5, anchor: { at: "target", ox: 0, oy: 0 }, transform: { scale: 1, rot: 0, alpha: 1 } };
    if (type === "sprite") Object.assign(base, { name: "Sprite sheet", sprite: { src: "", cols: 1, rows: 1, count: 1, timing: "fps", fps: 12, loop: false, hold: true, originX: 0.5, originY: 0.5 } });
    if (type === "particles") Object.assign(base, { name: "Droplets", dur: 0.6, particles: { emit: "burst", count: 14, rate: 30, seed: 1, shape: "drop", colors: ["#2f7fd6", "#8fd3ff", "#1d4f8c"],
      highlight: 0.4, highlightColor: "#eafaff", dir: -90, spread: 120, aim: "fixed", speed: [180, 420], gravity: 700, drag: 1.5, life: [0.3, 0.55], size: [6, 12], sizeCurve: "shrink", spin: [0, 0], stretch: 0.6, rx: 10, ry: 6, fade: 0 } });
    if (type === "flash") Object.assign(base, { name: "Impact burst", dur: 0.3, flash: { shape: "burst", color: "#ffffff", color2: "#8fd3ff", color3: "#1d4f8c", radius: 70, points: 9, inner: 0.45, jag: 0.35, thick: 14, seed: 1 } });
    if (type === "shape") Object.assign(base, { name: "Drawn shapes", dur: 0.4, shape: { shapes: [FX.SHAPE_PRESETS.crescent.make("shadow"), FX.SHAPE_PRESETS.crescent.make("base"), FX.SHAPE_PRESETS.crescent.make("highlight")] } });
    if (type === "motion") Object.assign(base, { name: "Camera shake", start: 0.15, dur: 0.3, anchor: { at: "field" }, motion: { kind: "shake", who: "camera", amp: 8, freq: 30, seed: 1 } });
    return base;
  };
  FX.blank = name => ({ v: FG.FX_VERSION, name: name || "New effect", tags: [], markers: [{ t: 0.15, type: "impact" }], layers: [] });

  // Older definitions are brought up to the current version here (nothing to do yet: version 1 is the first).
  FX.migrate = def => { const d = copy(def); d.v = d.v || 1; d.layers = d.layers || []; d.markers = d.markers || []; return d; };

  FX.LAYER_TYPES = ["sprite", "shape", "particles", "flash", "motion"];
  FX.LAYER_LABELS = { sprite: "Sprite sheet", shape: "Drawn shapes", particles: "Particles", flash: "Flash / impact", motion: "Combat motion" };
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
      if (L.anchor && L.anchor.from && L.anchor.from !== "caster") out.push(`${n}: “from” can only be "caster".`);
      if (L.anchor && L.anchor.depth && !FX.DEPTHS[L.anchor.depth]) out.push(`${n}: unknown depth “${L.anchor.depth}”.`);
      if (L.type === "particles") {
        const P = L.particles || {};
        if (!FX.PARTICLE_SHAPES[P.shape || "drop"]) out.push(`${n}: unknown particle shape “${P.shape}”.`);
        if (P.shape === "image" && !P.src) out.push(`${n}: no picture chosen for the particles.`);
        else if (P.shape === "image" && hasAsset && !hasAsset(P.src)) out.push(`${n}: the file ${P.src} does not exist.`);
        if (!FX.particleBirths(P, L.dur || 0).length) out.push(`${n}: it emits no particles.`);
        if (!(Math.max(...[].concat(P.life ?? 0.5)) > 0)) out.push(`${n}: particles live 0 seconds.`);
      }
      if (L.type === "shape") {
        const list = (L.shape && L.shape.shapes) || [];
        if (!list.length) out.push(`${n}: no shapes drawn yet.`);
        const br = L.shape && L.shape.brush;
        if (br && br.style && !FX.BRUSHES[br.style]) out.push(`${n}: unknown brush “${br.style}”.`);
        if (br && br.mask && !FX.BRUSH_MASKS[br.mask]) out.push(`${n}: unknown brush mask “${br.mask}”.`);
        list.forEach((sh, j) => {
          const m = `${n}, shape ${j + 1} (${sh.name || sh.role || "shape"})`, poses = sh.poses || [];
          if (!FX.SHAPE_ROLES[sh.role || "base"]) out.push(`${m}: unknown role “${sh.role}”.`);
          if (!poses.length) out.push(`${m}: it has no pose.`);
          if (poses.some(p => (p.pts || []).length < (sh.role === "line" ? 2 : 3))) out.push(`${m}: a pose has too few points.`);
          if (new Set(poses.map(p => (p.pts || []).length)).size > 1) out.push(`${m}: its poses have different numbers of points (the extra ones are matched to the last point).`);
        });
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
    if (o.count !== undefined) {   // a count (Jello's rats): layers and markers with minCount / maxCount outside it are left out
      const fits = x => !((x.minCount !== undefined && o.count < x.minCount) || (x.maxCount !== undefined && o.count > x.maxCount));
      d.layers = (d.layers || []).filter(fits); d.markers = (d.markers || []).filter(fits);
    }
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
      } else if (L.type === "shape" && L.shape) {
        for (const sh of L.shape.shapes || []) {
          if (sp !== 1) sh.poses = (sh.poses || []).map(p => Object.assign(p, { t: p.t / sp }));
          if (pal.length) sh.color = tone(FX.SHAPE_ROLES[sh.role || "base"].tone);
        }
        if (k !== 1) T.alpha = clamp((T.alpha ?? 1) * k, 0, 1);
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
  FX.FLASH_SHAPES = { burst: "Impact star (bursts, then breaks apart from the inside)", ring: "Shockwave ring (thins and breaks into arcs)", tint: "Impact frame (flat colour over the area, in steps)", spot: "Spotlight darkness (colour over the area with a soft lit hole of Size px at its middle; held, fade it with alpha keys)" };
  FX.flashAt = (F, u) => {
    u = clamp(u, 0, 1);
    const shape = F.shape || "burst", R = F.radius ?? 70;
    if (shape === "tint") return { alpha: u < 0.4 ? 1 : u < 0.7 ? 0.45 : 0 };   // stepped like hand-drawn impact frames
    if (shape === "spot") return { alpha: 1 };   // held for the whole layer (its alpha keys fade it)
    if (shape === "ring") return { r: R * FX.EASES.out(u), thick: (F.thick ?? 14) * Math.pow(1 - u, 1.2), gap: u };   // gap: how much of the ring has broken away
    const grow = clamp(u / 0.35, 0, 1);
    return { r: R * (0.25 + 0.75 * FX.EASES.out(grow)), cut: u <= 0.35 ? 0 : Math.pow((u - 0.35) / 0.65, 0.8) };   // cut: the hole eating it from the middle
  };

  // ---- combat motion: moving cards and the camera (never changes the fight, only how it looks) ----
  FX.MOTION_KINDS = { shake: "Shake (jitters, then settles)", recoil: "Recoil (pushed away from the caster, then back)", lunge: "Lunge (toward the target, then back)",
    hop: "Hop (springs up, then settles: buffs, heals)", sink: "Sink (sags down, then recovers: debuffs)",
    center: "Center stage (glides to the middle of the board, holds, glides back)", step: "Side-step (slides aside, holds, slides back: a dodge)" };
  FX.MOTION_WHO = { camera: "The camera (whole board)", target: "The main target", targets: "Every target", caster: "The caster" };
  // shake, hop, sink -> { x, y } in board px; recoil / lunge -> { d }: distance in board px along the caster-to-target line
  FX.motionAt = (M, lt, dur) => {
    const u = clamp(lt / Math.max(1e-6, dur), 0, 1), amp = M.amp ?? 8, kind = M.kind || "shake";
    if (kind === "shake") {
      const step = Math.floor(lt * Math.max(1, M.freq ?? 30)), env = Math.pow(1 - u, 2), seed = M.seed ?? 1;   // a new offset each "drawing", like a hand-animated shake
      return { x: (FX.rand(seed, step, 0) * 2 - 1) * amp * env, y: (FX.rand(seed, step, 1) * 2 - 1) * amp * env * 0.7, d: 0 };
    }
    if (kind === "hop") return { x: 0, y: -amp * (u < 0.55 ? Math.sin(Math.PI * u / 0.55) : -0.22 * Math.sin(Math.PI * (u - 0.55) / 0.45)), d: 0 };
    if (kind === "center") return { x: 0, y: 0, d: 0, c: u < 0.16 ? FX.EASES.inOut(u / 0.16) : u < 0.86 ? 1 : 1 - FX.EASES.inOut((u - 0.86) / 0.14) };   // share of the way to the middle
    if (kind === "step") return { x: -amp * (u < 0.32 ? FX.EASES.out(u / 0.32) : u < 0.5 ? 1 : 1 - FX.EASES.inOut((u - 0.5) / 0.5)), y: 0, d: 0 };   // amp > 0: to the left
    if (kind === "sink") return { x: 0, y: amp * (u < 0.25 ? FX.EASES.out(u / 0.25) : 1 - FX.EASES.inOut((u - 0.25) / 0.75)), d: 0 };
    return { x: 0, y: 0, d: amp * (u < 0.2 ? FX.EASES.out(u / 0.2) : 1 - FX.EASES.inOut((u - 0.2) / 0.8)) };
  };

  // ================= drawn shapes (Phase 3): poses, outlines, presets =================
  // A shape is a list of poses: { t (seconds from the layer's start), ease (how it gets to this pose), pts: [[x, y, sharp?]], w? }.
  // Between two poses every point travels from one to the other: "step" snaps (frame-by-frame drawing), the others tween.
  FX.SHAPE_ROLES = { shadow: { label: "Shadow", tone: 2, color: "#1d4f8c" }, base: { label: "Base", tone: 0, color: "#2f7fd6" }, highlight: { label: "Highlight", tone: 1, color: "#bfe9ff" }, line: { label: "Brush stroke (open, tapered)", tone: 1, color: "#eafaff" } };
  const padTo = (pts, n) => (pts.length >= n ? pts : pts.concat(Array.from({ length: n - pts.length }, () => pts[pts.length - 1])));
  FX.poseAt = (sh, lt) => {
    const P = (sh.poses || []).filter(p => p.pts && p.pts.length);
    if (!P.length) return { pts: [], w: sh.width ?? 10 };
    const w0 = p => p.w ?? sh.width ?? 10;
    if (lt <= P[0].t) return { pts: P[0].pts, w: w0(P[0]) };
    for (let i = 1; i < P.length; i++) {
      const a = P[i - 1], b = P[i];
      if (lt <= b.t) {
        const span = b.t - a.t, f = (FX.EASES[b.ease] || FX.EASES.linear)(span > 0 ? (lt - a.t) / span : 1), n = Math.max(a.pts.length, b.pts.length), pa = padTo(a.pts, n), pb = padTo(b.pts, n);
        return { pts: pa.map((q, j) => [q[0] + (pb[j][0] - q[0]) * f, q[1] + (pb[j][1] - q[1]) * f, f < 1 ? q[2] : pb[j][2]]), w: w0(a) + (w0(b) - w0(a)) * f };
      }
    }
    const L = P[P.length - 1]; return { pts: L.pts, w: w0(L) };
  };
  // Outline of a shape at a pose as path commands [["M", x, y], ["C", x1, y1, x2, y2, x, y], ["L", x, y], ["Z"]] (the player draws them on a
  // canvas, the Studio's drawing pad as SVG). Closed shapes are smoothed through their points (sharp points stay corners);
  // a "line" is an open brush stroke: a filled outline that swells from a fine point and tapers off again.
  const bez = (pts, smooth, closed) => {
    const n = pts.length, k = (smooth ?? 1) / 6, at = i => pts[closed ? (i + n) % n : Math.max(0, Math.min(n - 1, i))], out = [];
    for (let i = 0; i < (closed ? n : n - 1); i++) {
      const p0 = at(i - 1), p1 = at(i), p2 = at(i + 1), p3 = at(i + 2);
      const c1 = p1[2] ? [p1[0], p1[1]] : [p1[0] + (p2[0] - p0[0]) * k, p1[1] + (p2[1] - p0[1]) * k];
      const c2 = p2[2] ? [p2[0], p2[1]] : [p2[0] - (p3[0] - p1[0]) * k, p2[1] - (p3[1] - p1[1]) * k];
      out.push([p1, c1, c2, p2]);
    }
    return out;
  };
  const onCurve = ([p1, c1, c2, p2], u) => { const v = 1 - u; return [v * v * v * p1[0] + 3 * v * v * u * c1[0] + 3 * v * u * u * c2[0] + u * u * u * p2[0], v * v * v * p1[1] + 3 * v * v * u * c1[1] + 3 * v * u * u * c2[1] + u * u * u * p2[1]]; };
  FX.shapePath = (sh, pose) => {
    const pts = pose.pts;
    if ((sh.role || "base") !== "line") {
      if (pts.length < 3) return [];
      const segs = bez(pts, sh.smooth, true);
      return [["M", pts[0][0], pts[0][1]], ...segs.map(([, c1, c2, p2]) => ["C", c1[0], c1[1], c2[0], c2[1], p2[0], p2[1]]), ["Z"]];
    }
    if (pts.length < 2) return [];
    const line = []; bez(pts, sh.smooth, false).forEach((seg, i) => { for (let j = i ? 1 : 0; j <= 12; j++) line.push(onCurve(seg, j / 12)); });
    const lens = [0]; for (let i = 1; i < line.length; i++) lens.push(lens[i - 1] + Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]));
    const total = lens[lens.length - 1] || 1, ts = Math.max(0.01, sh.taperStart ?? 0.3), te = Math.max(0.01, sh.taperEnd ?? 0.5);
    const width = u => pose.w * Math.sin(Math.min(1, u / ts) * Math.PI / 2) * Math.sin(Math.min(1, (1 - u) / te) * Math.PI / 2);
    const left = [], right = [];
    line.forEach((p, i) => {
      const a = line[Math.max(0, i - 1)], b = line[Math.min(line.length - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy) || 1, w = width(lens[i] / total) / 2;
      left.push([p[0] - dy / d * w, p[1] + dx / d * w]); right.push([p[0] + dy / d * w, p[1] - dx / d * w]);
    });
    const ring = left.concat(right.reverse());
    return [["M", ring[0][0], ring[0][1]], ...ring.slice(1).map(p => ["L", p[0], p[1]]), ["Z"]];
  };
  // ---- painterly brushwork (optional, per shape layer: shape.brush = { style, edge, streaks, tone, size, dir, angle, mask, bites, still, seed }) ----
  // The look comes from the shape of the brushwork, never from blur, transparency or noise: outlines wobble like a loaded brush and get
  // bristle "bites", each fill carries directional streaks in pigment-shifted tones (lighter on the lit side, darker on the shadow side),
  // and an optional alpha mask cuts dry-brush gaps out of the shape (fully cut, not faded).
  FX.BRUSHES = {
    gouache: { label: "Gouache (soft wobbly edges, long brush streaks)", edge: 0.55, streaks: 0.6, tone: 0.5, size: 6, dir: "along", mask: "none", bites: 0.35 },
    dry: { label: "Dry brush (bristle bites, split ends)", edge: 0.7, streaks: 0.8, tone: 0.6, size: 5, dir: "along", mask: "split", bites: 0.8 },
    wash: { label: "Loose wash (big slow wobble, few streaks)", edge: 0.9, streaks: 0.3, tone: 0.35, size: 9, dir: "along", mask: "none", bites: 0.15 },
  };
  FX.BRUSH_MASKS = { none: "No mask", split: "Split ends (dry-brush gaps at the shape's tips)", dry: "Dry edges (bristle gaps along the long edges)" };
  FX.BRUSH_DIRS = { along: "Along the shape's length", angle: "A fixed angle" };
  FX.brushOf = shape => { const b = shape && shape.brush; return b && FX.BRUSHES[b.style] ? Object.assign({ seed: 1, angle: 0 }, FX.BRUSHES[b.style], b) : null; };
  // pigment mixing: toward a warm paper white (amt > 0) or a deep indigo ink (amt < 0), like adding white gouache or a darker pigment
  FX.pigment = (hex, amt) => {
    const m = /^#?([0-9a-f]{6})$/i.exec(String(hex || "").trim()); if (!m || !amt) return hex;
    const c = parseInt(m[1], 16), a = [c >> 16, (c >> 8) & 255, c & 255], to = amt > 0 ? [244, 236, 216] : [28, 39, 71], k = Math.min(1, Math.abs(amt));
    return "#" + a.map((v, i) => Math.round(v + (to[i] - v) * k).toString(16).padStart(2, "0")).join("");
  };
  // a path (shapePath commands) as a closed polyline
  FX.flattenPath = (cmds, k = 8) => {
    const out = []; let cur = null;
    for (const c of cmds) {
      if (c[0] === "M" || c[0] === "L") { cur = [c[1], c[2]]; out.push(cur); }
      else if (c[0] === "C") { const p = cur; for (let j = 1; j <= k; j++) { const u = j / k, v = 1 - u; out.push([v * v * v * p[0] + 3 * v * v * u * c[1] + 3 * v * u * u * c[3] + u * u * u * c[5], v * v * v * p[1] + 3 * v * v * u * c[2] + 3 * v * u * u * c[4] + u * u * u * c[6]]); } cur = [c[5], c[6]]; }
    }
    if (out.length > 1 && Math.hypot(out[0][0] - out[out.length - 1][0], out[0][1] - out[out.length - 1][1]) < 1e-6) out.pop();
    return out;
  };
  const perim = P => { let L = 0; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length]; L += Math.hypot(b[0] - a[0], b[1] - a[1]); } return L; };
  const resample = (P, step) => {   // evenly spaced points around a closed polyline
    const L = perim(P), n = Math.max(8, Math.min(400, Math.round(L / step))), out = []; let i = 0, acc = 0;
    for (let j = 0; j < n; j++) {
      const s = j * L / n;
      while (true) { const a = P[i % P.length], b = P[(i + 1) % P.length], d = Math.hypot(b[0] - a[0], b[1] - a[1]); if (acc + d >= s || i > P.length * 2) { const u = d ? (s - acc) / d : 0; out.push([a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, s]); break; } acc += d; i++; }
    }
    return out;
  };
  // the brush direction: the shape's long axis (principal axis of its points), or a fixed angle in degrees
  FX.brushAxis = (P, B) => {
    if (B.dir === "angle") return (B.angle || 0) * Math.PI / 180;
    let mx = 0, my = 0; for (const p of P) { mx += p[0]; my += p[1]; } mx /= P.length || 1; my /= P.length || 1;
    let a = 0, b = 0, c = 0; for (const p of P) { const x = p[0] - mx, y = p[1] - my; a += x * x; b += x * y; c += y * y; }
    return 0.5 * Math.atan2(2 * b, a - c);
  };
  // the outline as a loaded brush leaves it: a slow wobble plus a few bristle bites (notches); thin shapes wobble less so they never break
  FX.brushOutline = (P, B, seed = 1, role = "base") => {
    if (P.length < 3) return P;
    const size = Math.max(1, B.size), pts = resample(P, Math.max(1.2, size * 0.45)), L = perim(P), r = k => FX.rand(seed, 0, k);
    let area = 0; for (let i = 0; i < P.length; i++) { const p = P[i], q = P[(i + 1) % P.length]; area += p[0] * q[1] - q[0] * p[1]; }
    const out = area > 0 ? 1 : -1, amp = (B.edge ?? 0.5) * size * Math.min(1, L / (size * 40)), ph = [r(1), r(2), r(3)].map(v => v * 6.283);
    const nb = Math.round(L / (size * 9) * (B.bites ?? 0.3) * (role === "highlight" ? 1.7 : 1)), bites = Array.from({ length: nb }, (_, i) => ({ s: FX.rand(seed, i, 11) * L, w: size * (0.7 + FX.rand(seed, i, 12) * 0.9), d: amp * (0.6 + FX.rand(seed, i, 13) * 0.7) }));
    return pts.map((p, i) => {
      const a = pts[(i + pts.length - 1) % pts.length], b = pts[(i + 1) % pts.length], dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy) || 1, nx = dy / d * out, ny = -dx / d * out, s = p[2];
      let off = amp * (0.6 * Math.sin(s / (size * 6) + ph[0]) + 0.3 * Math.sin(s / (size * 2.6) + ph[1]) + 0.1 * Math.sin(s / (size * 1.3) + ph[2]));
      for (const t of bites) { let ds = Math.abs(s - t.s); ds = Math.min(ds, L - ds); if (ds < t.w) off -= t.d * (1 - ds / t.w); }
      return [p[0] + nx * off, p[1] + ny * off];
    });
  };
  const frameOf = (P, th) => { const c = Math.cos(th), si = Math.sin(th); let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity;
    for (const p of P) { const u = p[0] * c + p[1] * si, v = -p[0] * si + p[1] * c; u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v); }
    return { c, si, u0, u1, v0, v1, at: (u, v) => [u * c - v * si, u * si + v * c] }; };
  // one tapered brush mark along the brush direction from u to u + len at height v; a split tail (two prongs) like a lifting brush
  const mark = (F, u, len, v, w, bend, split) => {
    const top = [], bot = [], n = 7;
    for (let j = 0; j <= n; j++) { const t = j / n, hw = w * Math.pow(Math.sin(Math.PI * Math.min(0.999, Math.max(0.001, t * 0.9 + 0.08))), 0.6), vv = v + bend * Math.sin(Math.PI * t); top.push(F.at(u + len * t, vv - hw)); bot.push(F.at(u + len * t, vv + hw)); }
    const tail = split ? [F.at(u + len * 0.12, v + bend * 0.35)] : [];
    return top.concat(bot.reverse(), tail);
  };
  // directional streaks inside a fill: lighter strokes on the lit side, darker ones on the shadow side (tone: +1 / -1).
  // "along": each streak follows the outline a little inside it, so it bends with the form like a brush following the shape;
  // "angle": straight streaks at a fixed angle across the shape.
  const inside = (P, x, y) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const a = P[i], b = P[j]; if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
  const contourStreaks = (P, B, seed, k) => {
    const size = Math.max(1, B.size), pts = resample(P, Math.max(1.2, size * 0.5)), n = pts.length, L = perim(P), out = [];
    let area = 0; for (let i = 0; i < P.length; i++) { const p = P[i], q = P[(i + 1) % P.length]; area += p[0] * q[1] - q[0] * p[1]; }
    const sgn = area > 0 ? 1 : -1, nrm = i => { const a = pts[(i + n - 1) % n], b = pts[(i + 1) % n], dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy) || 1; return [dy / d * sgn, -dx / d * sgn]; };   // outward
    const N = Math.max(1, Math.min(30, Math.round(L / (size * 10) * k * 1.6)));
    for (let j = 0; j < N; j++) {
      const r = i => FX.rand(seed, j, 200 + i), i0 = Math.floor(r(0) * n), m = Math.max(4, Math.round(n * (0.06 + r(1) * 0.14))), depth = size * (0.7 + r(2) * 1.1), w = size * (0.16 + r(3) * 0.24);
      const mid = nrm((i0 + (m >> 1)) % n), line = [];
      let run = [], best = [];   // keep the longest stretch that stays inside the shape (thin shapes would make it cross to the other side)
      for (let t = 0; t <= m; t++) { const i = (i0 + t) % n, q = nrm(i), p = [pts[i][0] - q[0] * depth, pts[i][1] - q[1] * depth, q];
        if (inside(P, p[0], p[1]) && inside(P, p[0] - q[0] * w, p[1] - q[1] * w)) { run.push(p); if (run.length > best.length) best = run; } else run = []; }
      if (best.length < 4) continue;
      line.push(...best); const mm = line.length - 1;
      const top = [], bot = [];
      line.forEach((p, t) => { const u = t / mm, hw = w * Math.pow(Math.sin(Math.PI * (0.06 + u * 0.9)), 0.6); top.push([p[0] + p[2][0] * hw, p[1] + p[2][1] * hw]); bot.push([p[0] - p[2][0] * hw, p[1] - p[2][1] * hw]); });
      out.push({ tone: mid[1] < -0.2 ? 1 : mid[1] > 0.2 ? -1 : (r(4) < 0.5 ? 1 : -1), pts: top.concat(bot.reverse()) });
    }
    return out;
  };
  FX.brushStreaks = (P, B, seed = 1) => {
    const k = B.streaks ?? 0.5; if (k <= 0 || P.length < 3) return [];
    if (B.dir !== "angle") return contourStreaks(P, B, seed, k);
    const size = Math.max(1, B.size), F = frameOf(P, FX.brushAxis(P, B)), H = F.v1 - F.v0, W = F.u1 - F.u0, gap = size * 1.3 / Math.max(0.15, k), rows = Math.min(40, Math.floor(H / gap)), out = [];
    for (let j = 0; j <= rows; j++) {
      const r = i => FX.rand(seed, j, 20 + i), v = F.v0 + (rows ? (j + 0.15 + r(0) * 0.7) * H / (rows + 1) : H / 2), side = (v - F.v0) / (H || 1);
      const per = 1 + (r(1) < k * 0.6 ? 1 : 0);
      for (let m = 0; m < per; m++) {
        const len = W * (0.25 + FX.rand(seed, j, 30 + m) * 0.5), u = F.u0 + FX.rand(seed, j, 40 + m) * (W - len), w = size * (0.18 + FX.rand(seed, j, 50 + m) * 0.3);
        out.push({ tone: side < 0.45 ? 1 : side > 0.6 ? -1 : (FX.rand(seed, j, 60 + m) < 0.5 ? 1 : -1), pts: mark(F, u, len, v, w, (FX.rand(seed, j, 70 + m) - 0.5) * size, FX.rand(seed, j, 80 + m) < 0.5) });
      }
    }
    return out;
  };
  // the alpha mask: thin gaps cut fully out of the shape (dry-brush splits at the tips, or bristle gaps along the long edges); never overlapping
  FX.brushMask = (P, B, seed = 1) => {
    const mode = B.mask || "none"; if (mode === "none" || P.length < 3) return [];
    const size = Math.max(1, B.size), F = frameOf(P, FX.brushAxis(P, B)), H = F.v1 - F.v0, W = F.u1 - F.u0, gap = size * 1.25, rows = Math.floor(H / gap), out = [];
    for (let j = 1; j < rows; j++) {
      const r = i => FX.rand(seed, j, 90 + i), v = F.v0 + j * gap + (r(0) - 0.5) * gap * 0.3, w = size * (0.12 + r(1) * 0.12);
      if (mode === "split") {
        if (r(2) < 0.45) continue;
        const len = W * (0.1 + r(3) * 0.16), end = r(4) < 0.5;
        out.push(mark(F, end ? F.u1 - len : F.u0 - size, len + size, v, w, 0, false));
      } else {
        const edge = Math.min(v - F.v0, F.v1 - v); if (edge > H * 0.3 || r(2) < 0.35) continue;
        const len = W * (0.12 + r(3) * 0.25); out.push(mark(F, F.u0 + r(4) * (W - len), len, v, w, 0, false));
      }
    }
    return out;
  };
  FX.pathToSvg = cmds => cmds.map(c => c[0] + c.slice(1).map(v => Math.round(v * 100) / 100).join(" ")).join(" ");

  // ---- shape presets: hand-tuned starting drawings, each already animated (it appears, peaks and breaks up) ----
  const R2 = v => Math.round(v * 10) / 10;
  const crescentPts = ({ r = 70, a0 = 200, span = 150, thick = 24, lead = 0.4, n = 9, seed = 1, wob = 0.12 }) => {
    const out = [], inner = [];
    for (let i = 0; i <= n; i++) {
      const u = i / n, a = (a0 + span * u) * Math.PI / 180, prof = Math.pow(Math.sin(Math.PI * u), 0.75) * (1 - lead + lead * u * 1.6), jit = 1 + (FX.rand(seed, i, 1) - 0.5) * wob;
      out.push([R2(Math.cos(a) * r), R2(Math.sin(a) * r), i === 0 || i === n ? 1 : 0]);
      if (i > 0 && i < n) inner.push([R2(Math.cos(a) * (r - thick * prof * jit)), R2(Math.sin(a) * (r - thick * prof * jit))]);
    }
    return out.concat(inner.reverse());
  };
  FX.crescentPts = crescentPts;   // also used to draw the library's effects (tools/draw-fx.js style scripts)
  const roleColor = role => FX.SHAPE_ROLES[role].color;
  FX.SHAPE_PRESETS = {
    crescent: { label: "Crescent slash", make: (role = "base") => {
      const k = role === "highlight" ? { th: 0.45, r: -6 } : role === "shadow" ? { th: 1.1, r: 4 } : { th: 1, r: 0 }, R = 70 + k.r;
      const pose = (t, o, ease) => ({ t, ease, pts: crescentPts(Object.assign({ r: R, seed: 3 }, o, { thick: o.thick * k.th })) });
      return { id: FX.uid(), name: `Crescent (${FX.SHAPE_ROLES[role].label.toLowerCase()})`, role, color: roleColor(role), smooth: 1,
        poses: [pose(0, { a0: 190, span: 30, thick: 6 }), pose(0.06, { a0: 196, span: 150, thick: 30, lead: 0.55 }, "out"), pose(0.18, { a0: 230, span: 140, thick: 18, lead: 0.7 }), pose(0.3, { a0: 320, span: 50, thick: 3, lead: 0.9 }, "in")] };
    } },
    drop: { label: "Teardrop", make: (role = "base") => {
      const d = (t, s, st, ease) => ({ t, ease, pts: [[0, R2(-16 * s * st), 1], [R2(8 * s), R2(-2 * s)], [R2(7 * s), R2(8 * s)], [0, R2(11 * s)], [R2(-7 * s), R2(8 * s)], [R2(-8 * s), R2(-2 * s)]] });
      return { id: FX.uid(), name: "Teardrop", role, color: roleColor(role), smooth: 1, poses: [d(0, 0.3, 1.6), d(0.1, 1, 1.2, "out"), d(0.25, 0.9, 0.8), d(0.4, 0.1, 0.5, "in")] };
    } },
    spikes: { label: "Impact spikes", make: (role = "base") => {
      const star = (t, r, inner, ease) => ({ t, ease, pts: Array.from({ length: 14 }, (_, i) => { const a = (i / 14) * Math.PI * 2 + (FX.rand(9, i, 2) - 0.5) * 0.3, rr = (i % 2 ? r * inner : r * (0.7 + FX.rand(9, i, 3) * 0.3)); return [R2(Math.cos(a) * rr), R2(Math.sin(a) * rr), i % 2 ? 0 : 1]; }) });
      return { id: FX.uid(), name: "Impact spikes", role, color: roleColor(role), smooth: 0.6, poses: [star(0, 10, 0.5), star(0.05, 60, 0.35, "out"), star(0.14, 70, 0.15), star(0.24, 40, 0.02, "in")] };
    } },
    splash: { label: "Splash crown", make: (role = "base") => {
      const crown = (t, h, spread, ease) => ({ t, ease, pts: [[-50 * spread, 0, 1], [-38 * spread, R2(-h * 0.7), 1], [-26 * spread, R2(-h * 0.2)], [-12 * spread, R2(-h), 1], [0, R2(-h * 0.35)], [14 * spread, R2(-h * 0.9), 1], [28 * spread, R2(-h * 0.25)], [40 * spread, R2(-h * 0.6), 1], [50 * spread, 0, 1], [R2(20 * spread), 8], [R2(-20 * spread), 8]].map(p => [R2(p[0]), p[1], p[2]]) });
      return { id: FX.uid(), name: "Splash crown", role, color: roleColor(role), smooth: 1, poses: [crown(0, 4, 0.4), crown(0.08, 46, 1, "out"), crown(0.22, 30, 1.25), crown(0.36, 2, 1.4, "in")] };
    } },
    brush: { label: "Brush stroke", make: () => {
      const arc = (t, from, to, ease, w) => ({ t, ease, w, pts: Array.from({ length: 6 }, (_, i) => { const u = from + (to - from) * i / 5, a = (200 + 140 * u) * Math.PI / 180; return [R2(Math.cos(a) * 60), R2(Math.sin(a) * 60)]; }) });
      return { id: FX.uid(), name: "Brush stroke", role: "line", color: roleColor("line"), smooth: 1, width: 10, taperStart: 0.25, taperEnd: 0.6,
        poses: [arc(0, 0, 0.05, undefined, 2), arc(0.08, 0, 1, "out", 12), arc(0.2, 0.5, 1, "linear", 8), arc(0.3, 0.97, 1, "in", 1)] };
    } },
  };

  // ---- effect templates: whole starting effects for "+ New" (palette: main, light, dark) ----
  FX.TEMPLATES = {
    blank: { label: "Empty", make: name => FX.blank(name) },
    slash: { label: "Drawn slash (crescent, brush strokes, sparks, shake)", make: name => {
      const d = FX.blank(name), ids = [];
      const L = (type, o) => { const x = Object.assign(FX.newLayer(type, ids), o); ids.push(x.id); d.layers.push(x); return x; };
      L("shape", { name: "Crescent", dur: 0.36, anchor: { at: "target", ox: -6, oy: 4 }, transform: { scale: 1, rot: -8, alpha: 1 },
        shape: { shapes: [Object.assign(FX.SHAPE_PRESETS.crescent.make("shadow"), { poses: FX.SHAPE_PRESETS.crescent.make("shadow").poses.map(p => Object.assign(p, { pts: p.pts.map(q => [q[0] + 3, q[1] + 5, q[2]]) })) }),
          FX.SHAPE_PRESETS.crescent.make("base"), FX.SHAPE_PRESETS.crescent.make("highlight")] } });
      L("shape", { name: "Brush trails", start: 0.02, dur: 0.32, anchor: { at: "target", ox: -6, oy: 4 }, transform: { scale: 1.12, rot: -14, alpha: 1 }, shape: { shapes: [FX.SHAPE_PRESETS.brush.make()] } });
      L("particles", { name: "Sparks", start: 0.08, dur: 0.4, particles: Object.assign(FX.newLayer("particles").particles, { count: 9, shape: "shard", colors: ["#eafaff", "#8fd3ff"], highlight: 0, dir: 0, aim: "target", spread: 80, speed: [260, 460], gravity: 300, drag: 3, life: [0.18, 0.32], size: [3, 6], spin: [-500, 500], seed: 2 }) });
      L("motion", { name: "Shake", start: 0.08, dur: 0.22, motion: { kind: "shake", who: "camera", amp: 5, freq: 30, seed: 1 } });
      L("motion", { name: "Recoil", start: 0.08, dur: 0.3, motion: { kind: "recoil", who: "targets", amp: 12 } });
      d.markers = [{ t: 0.08, type: "impact" }, { t: 0.4, type: "end" }];
      return d;
    } },
    splash: { label: "Drawn splash (crown, drops, ring)", make: name => {
      const d = FX.blank(name), ids = [];
      const L = (type, o) => { const x = Object.assign(FX.newLayer(type, ids), o); ids.push(x.id); d.layers.push(x); return x; };
      L("shape", { name: "Crown", dur: 0.4, anchor: { at: "target", oy: 30 }, shape: { shapes: [FX.SHAPE_PRESETS.splash.make("shadow"), FX.SHAPE_PRESETS.splash.make("base"), Object.assign(FX.SHAPE_PRESETS.splash.make("highlight"), { poses: FX.SHAPE_PRESETS.splash.make("highlight").poses.map(p => Object.assign(p, { pts: p.pts.map(q => [Math.round(q[0] * 0.6), Math.round(q[1] * 0.55), q[2]]) })) })] } });
      L("particles", { name: "Drops", start: 0.04, dur: 0.6, anchor: { at: "target", oy: 20 } });
      L("flash", { name: "Ring", start: 0.02, dur: 0.3, anchor: { at: "target", oy: 30 }, transform: { scale: 1, sy: 0.45, alpha: 1 }, flash: { shape: "ring", color: "#8fd3ff", color3: "#1d4f8c", radius: 80, points: 6, thick: 9, seed: 2 } });
      d.markers = [{ t: 0.06, type: "impact" }, { t: 0.6, type: "end" }];
      return d;
    } },
  };
})();
