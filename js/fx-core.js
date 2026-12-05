// VFX library core: the data format of composed combat effects (FG.VFX.fx, edited in FloofStudio's VFX Studio) and the pure maths
// the player and the editor share. No DOM here, so tests run it in Node.
//
// An effect definition (version FG.FX_VERSION):
//   { v: 1, name, tags: [],
//     markers: [{ t, type: "impact" | "sound" | "number" | "end", name? }],   // seconds from the start. "impact" = when the hit lands
//                                                                           // (the battle waits that long before showing damage)
//     layers: [ layer, ... ] }                                              // drawn in order: the last one is on top
// A layer:
//   { id, name, type: "sprite", hidden?, start, dur,                         // seconds
//     anchor: { at: "target" | "each" | "caster" | "between" | "center" | "field", ox, oy, depth: "front" },
//                                                                           // ox / oy: board pixels (a card is about 111 wide)
//     transform: { scale, sx, sy, rot, alpha, flipX, flipY },                // rot in degrees
//     keys: { x | y | scale | sx | sy | rot | alpha: [[t, value, ease?], ...] },   // t from the layer's start; ease = how it gets to that key
//     sprite: { src, cols, rows, count, order?: [frame, ...], timing: "fps" | "fit", fps, loop, hold, originX, originY } }
// Effects never change combat results: the battle only reads `impact` to know how long to wait.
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
  FX.layerLocal = (L, t) => { const lt = t - (L.start || 0); return lt >= 0 && lt < (L.dur || 0) ? lt : null; };

  FX.uid = (taken = []) => { let id; do { id = `L${Math.random().toString(36).slice(2, 7)}`; } while (taken.includes(id)); return id; };
  FX.ANCHORS = { target: "The main target", each: "Every target (once per card)", caster: "The caster", between: "Halfway between caster and target", center: "Middle of the battlefield", field: "The whole battlefield (fills it)" };
  FX.MARKERS = { impact: "Impact (damage lands)", number: "Damage number", sound: "Sound", end: "Animation complete" };

  FX.newLayer = (type, taken = []) => {
    const base = { id: FX.uid(taken), name: "Layer", type, start: 0, dur: 0.5, anchor: { at: "target", ox: 0, oy: 0 }, transform: { scale: 1, rot: 0, alpha: 1 } };
    if (type === "sprite") Object.assign(base, { name: "Sprite sheet", sprite: { src: "", cols: 1, rows: 1, count: 1, timing: "fps", fps: 12, loop: false, hold: true, originX: 0.5, originY: 0.5 } });
    return base;
  };
  FX.blank = name => ({ v: FG.FX_VERSION, name: name || "New effect", tags: [], markers: [{ t: 0.15, type: "impact" }], layers: [] });

  // Older definitions are brought up to the current version here (nothing to do yet: version 1 is the first).
  FX.migrate = def => { const d = copy(def); d.v = d.v || 1; d.layers = d.layers || []; d.markers = d.markers || []; return d; };

  FX.LAYER_TYPES = ["sprite"];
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
    });
    (def.markers || []).forEach(m => { if (!FX.MARKERS[m.type]) out.push(`Unknown marker “${m.type}” at ${m.t} s.`); });
    if ((def.markers || []).filter(m => m.type === "impact").length > 1) out.push("More than one impact marker: the battle uses the first.");
    return out;
  };

  // Reuse an effect with changes for one ability: { scale, speed (2 = twice as fast), flipX, flipY, at (anchor), intensity (opacity) }.
  FX.withOverrides = (def, o = {}) => {
    const d = copy(def), sp = o.speed > 0 ? o.speed : 1;
    for (const L of d.layers || []) {
      L.start = (L.start || 0) / sp; L.dur = (L.dur || 0) / sp;
      for (const k of Object.keys(L.keys || {})) L.keys[k] = L.keys[k].map(([t, v, e]) => (e ? [t / sp, v, e] : [t / sp, v]));
      if (L.sprite && L.sprite.timing !== "fit") L.sprite.fps = (L.sprite.fps || 12) * sp;
      const T = L.transform = L.transform || {};
      if (o.scale) T.scale = (T.scale ?? 1) * o.scale;
      if (o.flipX) T.flipX = !T.flipX;
      if (o.flipY) T.flipY = !T.flipY;
      if (o.intensity !== undefined) T.alpha = clamp((T.alpha ?? 1) * o.intensity, 0, 1);
      if (o.at && L.anchor) L.anchor.at = o.at;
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
})();
