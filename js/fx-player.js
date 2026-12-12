// VFX library player: plays the composed effects of FG.VFX.fx (see js/fx-core.js) in the battle and in FloofStudio's VFX Studio preview.
// Rendering is a pure function of time: the effect is drawn as it looks at time t, so the editor can scrub, step and loop exactly,
// and the battle shows the same thing the editor showed.
//   FG.fx.has(id)                                   is this a library effect?
//   FG.fx.playAction(id, { caster, targets, color, opt }) battle: play it, return how many ms until the damage shows (number or impact marker)
//   FG.fx.preview                                   editor: one effect held on screen, driven by Studio (seek / play / pause / loop)
FG.fx = (() => {
  const C = FG.fxCore;
  const reduced = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
  const lib = () => (FG.VFX && FG.VFX.fx) || {};
  let cv = null, g = null, W = 0, H = 0, dpr = 1, raf = 0, lastT = 0;
  let back = null, bg = null;   // the canvas behind the cards (inside the board, under the card rows)
  const insts = [];
  const ctl = { speed: 1 };

  const setup = () => {
    if (cv) return;
    cv = document.createElement("canvas"); cv.id = "fxlib-canvas";
    cv.style.cssText = "position:fixed;inset:0;z-index:46;pointer-events:none";
    document.body.append(cv); g = cv.getContext("2d");
    const fit = () => { dpr = Math.min(2, devicePixelRatio || 1); W = innerWidth; H = innerHeight; cv.width = W * dpr; cv.height = H * dpr; cv.style.width = W + "px"; cv.style.height = H + "px"; };
    fit(); addEventListener("resize", fit);
  };
  // behind the cards: a canvas as the board's first child, drawn in screen coordinates through a transform
  const backSurface = () => {
    const table = document.querySelector("#stage-box .table"); if (!table) return null;
    if (!back || !back.isConnected || back.parentNode !== table) {
      back = document.createElement("canvas"); back.className = "fxlib-back";
      back.style.cssText = "position:absolute;left:0;top:0;z-index:0;pointer-events:none";
      table.prepend(back); bg = back.getContext("2d");
    }
    const TW = table.offsetWidth || 1600, TH = table.offsetHeight || 900;   // the board's own size (1600x900, or the portrait board)
    if (back.style.width !== `${TW}px` || back.style.height !== `${TH}px`) { back.style.width = `${TW}px`; back.style.height = `${TH}px`; }
    const r = table.getBoundingClientRect(), k = Math.min(2, devicePixelRatio || 1) * r.width / TW, w = Math.round(TW * k), h2 = Math.round(TH * k);
    if (back.width !== w || back.height !== h2) { back.width = w; back.height = h2; }
    const s = back.width / r.width;
    bg.setTransform(1, 0, 0, 1, 0, 0); bg.clearRect(0, 0, back.width, back.height);
    bg.setTransform(s, 0, 0, s, -r.left * s, -r.top * s);
    return bg;
  };

  // ---- pictures (Studio swaps in pictures that are staged but not saved yet) ----
  const imgs = new Map();
  const image = src => {
    const url = FG.fxImageUrl ? FG.fxImageUrl(src) : src;
    let e = imgs.get(url);
    if (!e) { e = { img: new Image(), ready: false }; e.img.onload = () => { e.ready = true; }; e.img.src = url; imgs.set(url, e); }
    return e.ready ? e.img : null;
  };

  // ---- where layers go ----
  const moved = new Map();   // card -> { x, y } screen px it is pushed by combat motion right now (anchors ignore it, so effects stay put)
  const R = el => { const r = el.getBoundingClientRect(), o = moved.get(el) || { x: 0, y: 0 }; return { x: r.left - o.x, y: r.top - o.y, w: r.width, h: r.height, cx: r.left - o.x + r.width / 2, cy: r.top - o.y + r.height / 2 }; };
  const fieldEl = () => document.querySelector("#stage-box .table") || document.querySelector("#stage-box") || document.body;
  const unitOf = inst => { const el = inst.ctx.targets[0] || inst.ctx.caster || document.querySelector(".fcard"); return el ? R(el).w / 111.4 : 1; };   // board pixels -> screen pixels
  // anchor.from "caster": the layer rides the caster -> anchor line (its travel track: 0 at the caster, 1 at the anchor), lifted by anchor.lob px;
  // anchor.fromOy moves the caster's end of that line up or down (board px, like oy: Godking's crown floats above his card)
  const fromPoint = (L, inst) => { const c = R(inst.ctx.caster), oy = (L.anchor && L.anchor.fromOy) || 0;
    return oy ? Object.assign({}, c, { cy: c.cy + oy * unitOf(inst) * (inst.mirror ? -1 : 1) }) : c; };
  const points = (L, inst, lt) => {
    const P = anchorPoints(L, inst), A = L.anchor || {};
    if (A.from !== "caster" || !inst.ctx.caster || lt === undefined) return P;
    const c = fromPoint(L, inst), k = C.transformAt(L, lt).travel, lift = Math.sin(Math.PI * Math.max(0, Math.min(1, k))) * (A.lob || 0) * unitOf(inst);
    return P.map(p => Object.assign({}, p, { cx: c.cx + (p.cx - c.cx) * k, cy: c.cy + (p.cy - c.cy) * k - lift }));
  };
  const anchorPoints = (L, inst) => {
    const { caster, targets } = inst.ctx, at = (L.anchor && L.anchor.at) || "target";
    const live = targets.filter(el => el.isConnected);
    if (at === "each") return live.map(R);
    if (at === "target") return live.length ? [R(live[0])] : caster ? [R(caster)] : [];
    if (at === "caster") return caster ? [R(caster)] : [];
    if (at === "group") { if (!live.length) return caster ? [R(caster)] : []; const rs = live.map(R), x0 = Math.min(...rs.map(r => r.x)), y0 = Math.min(...rs.map(r => r.y)), x1 = Math.max(...rs.map(r => r.x + r.w)), y1 = Math.max(...rs.map(r => r.y + r.h));
      return [{ x: x0, y: y0, w: x1 - x0, h: y1 - y0, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2 }]; }
    if (at === "between") { if (!caster || !live.length) return live.length ? [R(live[0])] : []; const a = R(caster), b = R(live[0]); return [{ cx: (a.cx + b.cx) / 2, cy: (a.cy + b.cy) / 2, w: a.w, h: a.h }]; }
    const f = R(fieldEl());
    return [Object.assign(f, { fill: at === "field" })];
  };
  // the caster -> target line on screen (unit vector); without one, "toward the other side"
  const lineOf = inst => {
    const { caster, targets } = inst.ctx, t = targets.find(el => el.isConnected);
    if (caster && t && caster !== t) { const a = R(caster), b = R(t), dx = b.cx - a.cx, dy = b.cy - a.cy, n = Math.hypot(dx, dy) || 1; return { x: dx / n, y: dy / n }; }
    const ref = t || caster, enemy = ref && ref.classList.contains("enemy");
    return t ? { x: 0, y: enemy ? -1 : 1 } : { x: 0, y: enemy ? 1 : -1 };
  };

  // anchor.aim: turn the layer so its "up" (the way an ally attacks) points along the caster -> target line (a thrown needle, a beam)
  // (a layer that travels from the caster aims each copy along its own caster -> point line, so rats running to every target face their own)
  const aimOf = (L, inst, A) => {
    if (!(L.anchor && L.anchor.aim)) return 0;
    let l = lineOf(inst), m = inst.mirror ? -1 : 1;
    if (A && L.anchor.from === "caster" && inst.ctx.caster) { const c = fromPoint(L, inst), dx = A.cx - c.cx, dy = A.cy - c.cy, n = Math.hypot(dx, dy); if (n > 2) l = { x: dx / n, y: dy / n }; }
    return Math.atan2(l.y, l.x) - Math.atan2(-m, 0);
  };

  // ---- drawing (author space: an ally attacking upward; enemies' casts are mirrored top to bottom) ----
  const drawSprite = (L, inst, lt, g) => {
    const sp = L.sprite || {}; if (!sp.src) return;
    const im = image(sp.src); if (!im) return;
    const frame = C.frameAt(sp, lt, L.dur); if (frame < 0) return;
    const cell = C.cellRect(sp, frame, im.naturalWidth, im.naturalHeight), tf = C.transformAt(L, lt), u = unitOf(inst), m = inst.mirror ? -1 : 1;
    for (const P of points(L, inst, lt)) {
      const k = P.fill ? P.w / cell.w : u;
      g.save();
      g.globalAlpha = tf.alpha;
      g.translate(P.cx + tf.x * u, P.cy + tf.y * u * m);
      g.rotate(tf.rot * m * Math.PI / 180 + aimOf(L, inst, P));
      g.scale(tf.sx * k, tf.sy * k * m);
      g.drawImage(im, cell.x, cell.y, cell.w, cell.h, -(sp.originX ?? 0.5) * cell.w, -(sp.originY ?? 0.5) * cell.h, cell.w, cell.h);
      g.restore();
    }
  };

  // particle shapes, centred on 0,0, size = radius in board px, heading = direction of travel (radians)
  const SHAPES = {
    dot: (g, p, s) => { g.beginPath(); g.arc(0, 0, s, 0, Math.PI * 2); g.fill(); },
    drop: (g, p, s, P) => {   // a round head with a tail that stretches the faster it goes (a smear, not a blur)
      const tail = s * (1.2 + (P.stretch ?? 0.6) * p.speed / 120);
      g.rotate(p.heading); g.beginPath(); g.arc(0, 0, s, -Math.PI / 2, Math.PI / 2); g.quadraticCurveTo(-tail * 0.45, s * 0.7, -tail, 0); g.quadraticCurveTo(-tail * 0.45, -s * 0.7, 0, -s); g.fill();
    },
    streak: (g, p, s, P) => {   // a tapered brush stroke: thick at the head, a fine point at the tail, slightly bent
      const len = s * (2 + (P.stretch ?? 0.6) * p.speed / 60), bend = (p.shape - 0.5) * s * 1.4;
      g.rotate(p.heading); g.beginPath(); g.moveTo(s * 0.6, 0); g.quadraticCurveTo(-len * 0.3, -s * 0.9 + bend, -len, bend * 0.6); g.quadraticCurveTo(-len * 0.3, s * 0.5 + bend, s * 0.6, 0); g.fill();
    },
    shard: (g, p, s) => {   // 3 to 5 jagged corners, its own shape per particle
      const n = 3 + Math.floor(p.shape * 3); g.rotate(p.rot * Math.PI / 180); g.beginPath();
      for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2 + (C.rand(p.i, i, 41) - 0.5) * 0.9, r = s * (0.55 + C.rand(p.i, i, 42) * 0.7); g[i ? "lineTo" : "moveTo"](Math.cos(a) * r, Math.sin(a) * r); }
      g.closePath(); g.fill();
    },
    blob: (g, p, s) => {   // a soft lump whose outline keeps changing as it lives
      const n = 7, pts = [];
      for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2, r = s * (0.8 + 0.28 * Math.sin(a * 2 + p.shape * 9 + p.age * 9) + 0.15 * Math.sin(a * 3 - p.age * 13 + p.i)); pts.push([Math.cos(a) * r, Math.sin(a) * r]); }
      g.rotate(p.rot * Math.PI / 180); g.beginPath();
      const mid = i => [(pts[i][0] + pts[(i + 1) % n][0]) / 2, (pts[i][1] + pts[(i + 1) % n][1]) / 2];
      g.moveTo(...mid(n - 1)); for (let i = 0; i < n; i++) g.quadraticCurveTo(pts[i][0], pts[i][1], ...mid(i)); g.fill();
    },
    image: (g, p, s, P) => {
      const im = P.src && image(P.src); if (!im) return;
      const cols = Math.max(1, P.cols || 1), rows = Math.max(1, P.rows || 1), f = Math.floor(p.frame * cols * rows), c = C.cellRect({ cols, rows }, f, im.naturalWidth, im.naturalHeight), k = (s * 2) / Math.max(c.w, c.h);
      g.rotate(p.rot * Math.PI / 180); g.drawImage(im, c.x, c.y, c.w, c.h, -c.w * k / 2, -c.h * k / 2, c.w * k, c.h * k);
    },
  };
  const drawParticles = (L, inst, lt, g) => {
    const P0 = L.particles || {}, tf = C.transformAt(L, lt), u = unitOf(inst), m = inst.mirror ? -1 : 1;
    const P = Object.assign({}, P0, { gravity: (P0.gravity || 0) * m });   // mirrored casts still fall down the screen
    if ((L.transform || {}).flipX) P.dir = 180 - (P0.dir ?? -90);
    const emitterAt = t => { const e = C.transformAt(L, t); return { x: e.x, y: e.y, rot: e.rot, scale: Math.abs(e.sx) }; };
    const line = lineOf(inst), aim = Math.atan2(line.y * m, line.x) * 180 / Math.PI;   // the line in author space
    const parts = C.particlesAt(P, lt, L.dur, emitterAt, aim), draw = SHAPES[P.shape || "drop"] || SHAPES.dot, hl = P.highlight || 0;
    for (const A of points(L, inst, lt)) {
      g.save(); g.translate(A.cx, A.cy); g.scale(u, u * m);
      for (const p of parts) {
        g.save(); g.globalAlpha = tf.alpha * p.alpha; g.translate(p.x, p.y);
        g.fillStyle = p.color; g.save(); draw(g, p, p.size, P); g.restore();
        if (hl > 0 && P.shape !== "image") { g.fillStyle = P.highlightColor || "#ffffff"; g.translate(-p.size * 0.22, -p.size * 0.28); draw(g, p, p.size * hl, P); }   // a flat highlight shape, not a gradient
        g.restore();
      }
      g.restore();
    }
  };

  // an irregular impact star (outline only)
  const starPath = (g, F, r, seed) => {
    const n = Math.max(3, F.points || 9), inner = F.inner ?? 0.45, jag = F.jag ?? 0.35;
    g.beginPath();
    for (let i = 0; i < n * 2; i++) { const a = (i / (n * 2)) * Math.PI * 2 + (C.rand(seed, i, 3) - 0.5) * jag * 0.5, rr = r * (i % 2 ? inner * (1 + (C.rand(seed, i, 4) - 0.5) * jag) : 1 - C.rand(seed, i, 5) * jag * 0.6); g[i ? "lineTo" : "moveTo"](Math.cos(a) * rr, Math.sin(a) * rr); }
    g.closePath();
  };
  // fill a star with a ragged hole of size cut (0..1) eaten out of its middle: the hole is a mask, so it never adds paint
  const holedStar = (g, F, r, cut, seed, hseed) => {
    g.save();
    if (cut > 0) {
      const hr = r * Math.min(1.2, cut * 1.15); g.beginPath(); g.rect(-r * 3, -r * 3, r * 6, r * 6);
      for (let i = 7; i >= 0; i--) { const a = (i / 8) * Math.PI * 2, rr = hr * (0.7 + C.rand(hseed, i, 6) * 0.6); g[i === 7 ? "moveTo" : "lineTo"](Math.cos(a) * rr, Math.sin(a) * rr); }
      g.closePath(); g.clip("evenodd");
    }
    starPath(g, F, r, seed); g.fill(); g.restore();
  };
  const drawFlash = (L, inst, lt, g) => {
    const F = L.flash || {}, tf = C.transformAt(L, lt), uu = lt / Math.max(1e-6, L.dur), st = C.flashAt(F, uu), u = unitOf(inst), m = inst.mirror ? -1 : 1, seed = F.seed ?? 1;
    for (const A of points(L, inst, lt)) {
      g.save();
      if (F.shape === "spot") {   // darkness over the area with a soft lit hole in its middle (a spotlight)
        const hx = A.cx + ((L.anchor && L.anchor.ox) || 0) * u, hy = A.cy + ((L.anchor && L.anchor.oy) || 0) * u * m, rr = (F.radius || 120) * u;
        const grad = g.createRadialGradient(hx, hy, rr * 0.55, hx, hy, rr);
        grad.addColorStop(0, "rgba(0,0,0,0)"); grad.addColorStop(1, F.color || "#000000");
        g.globalAlpha = tf.alpha; g.fillStyle = grad; g.fillRect(A.cx - A.w / 2, A.cy - A.h / 2, A.w, A.h);
        g.restore(); continue;
      }
      if ((F.shape || "burst") === "tint") {   // the area itself: the whole battlefield, or the card
        g.globalAlpha = tf.alpha * st.alpha; g.fillStyle = F.color || "#ffffff";
        if (st.alpha > 0) g.fillRect(A.cx - A.w / 2, A.cy - A.h / 2, A.w, A.h);
        g.restore(); continue;
      }
      g.globalAlpha = tf.alpha;
      g.translate(A.cx + tf.x * u, A.cy + tf.y * u * m); g.rotate(tf.rot * m * Math.PI / 180 + aimOf(L, inst, A)); g.scale(tf.sx * u, tf.sy * u * m);
      if (F.shape === "ring") {
        const n = Math.max(3, F.points || 9), th = st.thick;
        if (th > 0.3) for (const [col, ox, oy] of [[F.color3, 2, 3], [F.color || "#ffffff", 0, 0]]) {
          if (!col) continue;
          g.strokeStyle = col; g.lineWidth = th; g.lineCap = "round";
          for (let i = 0; i < n; i++) {   // each arc shrinks from both ends at its own pace: the ring breaks into pieces
            const a0 = (i / n) * Math.PI * 2 + C.rand(seed, i, 7) * 0.3, span = (Math.PI * 2 / n) * (1 - Math.min(1, st.gap * (0.6 + C.rand(seed, i, 8) * 0.9))) * 0.92;
            if (span <= 0.02) continue;
            g.beginPath(); g.arc(ox, oy, st.r, a0, a0 + span); g.stroke();
          }
        }
      } else {
        if (st.cut < 1) {
          if (F.color3) { g.save(); g.translate(4, 5); g.fillStyle = F.color3; holedStar(g, F, st.r, st.cut, seed, seed); g.restore(); }   // flat shadow shape
          g.fillStyle = F.color || "#ffffff"; holedStar(g, F, st.r, st.cut, seed, seed);
          if (F.color2 && st.cut < 0.6) { g.fillStyle = F.color2; holedStar(g, F, st.r * 0.55, Math.min(1, st.cut * 1.7), seed + 7, seed); }   // flat inner highlight, gone first
        }
      }
      g.restore();
    }
  };

  // combat motion: collected from every playing effect each frame, then put on the cards / the board
  const motionOf = (L, inst, lt, out) => {
    const M = L.motion || {}, tf = C.transformAt(L, lt), mv = C.motionAt(M, lt, L.dur), k = tf.alpha, who = M.who || "camera", u = unitOf(inst);
    const add = (el, x, y) => { if (!el || !el.isConnected) return; const o = out.get(el) || { x: 0, y: 0 }; o.x += x * u * k; o.y += y * u * k; out.set(el, o); };
    const line = lineOf(inst), live = inst.ctx.targets.filter(el => el.isConnected);
    const els = who === "camera" ? [document.getElementById("stage-box")] : who === "caster" ? [inst.ctx.caster] : who === "target" ? live.slice(0, 1) : live;
    for (const el of els) {
      if (M.kind === "center") { const f = R(fieldEl()), r = R(el), uu = unitOf(inst) || 1; add(el, (f.cx - r.cx) / uu * mv.c, (f.cy - r.cy) / uu * mv.c); if (mv.c > 0) out.get(el).z = true; }   // to the middle of the board (Polar's Center Stage), over the other cards
      else if (["shake", "hop", "sink", "step"].includes(M.kind || "shake")) add(el, mv.x, mv.y);
      else add(el, line.x * mv.d, line.y * mv.d);   // recoil and lunge both move along the caster -> target line
    }
  };
  let shaken = new Map();
  const applyMotion = next => {
    for (const el of shaken.keys()) if (!next.has(el)) { el.style.left = ""; el.style.top = ""; el.style.zIndex = ""; }
    for (const [el, o] of next) {   // cards live inside the scaled board: their offsets are in board px
      const s = el.id === "stage-box" ? 1 : (unitOf({ ctx: { targets: [el] } }) || 1);
      el.style.left = `${(o.x / s).toFixed(2)}px`; el.style.top = `${(o.y / s).toFixed(2)}px`; el.style.zIndex = o.z ? "20" : "";
    }
    moved.clear(); for (const [el, o] of next) if (el.id !== "stage-box") moved.set(el, o);
    shaken = next;
  };

  // drawn shapes: every shape's outline at this moment of its poses, flat colour, in list order (shadow, base, highlight, strokes …)
  const tracePath = (g, cmds) => { g.beginPath(); for (const c of cmds) { if (c[0] === "M") g.moveTo(c[1], c[2]); else if (c[0] === "L") g.lineTo(c[1], c[2]); else if (c[0] === "C") g.bezierCurveTo(c[1], c[2], c[3], c[4], c[5], c[6]); else g.closePath(); } };
  const polyPath = (g, P) => { g.moveTo(P[0][0], P[0][1]); for (let i = 1; i < P.length; i++) g.lineTo(P[i][0], P[i][1]); g.closePath(); };
  // one shape painted with the layer's brush (shape.brush): brush-shaped outline, streaks clipped inside it, mask gaps cut out of it
  const paintShape = (g, color, br) => {
    g.save();
    if (br.mask.length) { g.beginPath(); g.rect(-1e5, -1e5, 2e5, 2e5); for (const P of br.mask) polyPath(g, P); g.clip("evenodd"); }
    g.fillStyle = color; g.beginPath(); polyPath(g, br.outline); g.fill();
    if (br.streaks.length) { g.clip(); for (const st of br.streaks) { g.fillStyle = C.pigment(color, st.tone * br.tone * 0.32); g.beginPath(); polyPath(g, st.pts); g.fill(); } }
    g.restore();
  };
  const brushCache = new WeakMap();   // a held drawing's brushwork (pose -> { sig, br }); recomputed when the pose, the brush or the seed changes
  const brushFor = (sh, i, B, lt, cmds) => {
    const poses = sh.poses || [], n = poses.filter(p => p.t <= lt + 1e-6).length, drawing = !B.still ? n : 0, seed = (B.seed || 1) + i * 31 + drawing * 7;   // new brushwork every drawing
    const pose = poses[Math.max(0, n - 1)], next = poses[n], held = pose && (!next || next.ease === "step") && n > 0;   // the drawing holds still until the next one
    const sig = held ? `${JSON.stringify(B)}|${seed}|${sh.role}|${pose.pts.length}|${pose.pts.reduce((a, q) => a + q[0] * 3 + q[1], 0)}|${pose.w}` : null, hit = held && brushCache.get(pose);
    if (hit && hit.sig === sig) return hit.br;
    cmds = cmds || C.shapePath(sh, C.poseAt(sh, lt)); if (!cmds.length) return null;
    const outline = C.brushOutline(C.flattenPath(cmds), B, seed, sh.role);
    const br = { outline, streaks: C.brushStreaks(outline, B, seed), mask: C.brushMask(outline, B, seed), tone: B.tone ?? 0.5 };
    if (held) brushCache.set(pose, { sig, br });
    return br;
  };
  // paint every drawing of the library's brushed effects ahead of time, a little at a time while the page is idle, so a fight never waits on it
  const warmBrushes = () => {
    const jobs = [];
    for (const def of Object.values((FG.VFX && FG.VFX.fx) || {})) for (const L of (def && def.layers) || []) {
      const B = L.type === "shape" && C.brushOf(L.shape); if (!B) continue;
      (L.shape.shapes || []).filter(sh => !sh.hidden).forEach((sh, i) => (sh.poses || []).forEach(p => jobs.push(() => brushFor(sh, i, B, p.t))));
    }
    const run = () => { const t0 = performance.now(); while (jobs.length && performance.now() - t0 < 6) { try { jobs.shift()(); } catch (e) { /* a broken drawing just paints later */ } } if (jobs.length) setTimeout(run, 30); };
    setTimeout(run, 400);
  };
  if (typeof window !== "undefined") window.addEventListener("load", warmBrushes);
  const drawShape = (L, inst, lt, g) => {
    const tf = C.transformAt(L, lt), u = unitOf(inst), m = inst.mirror ? -1 : 1, list = (L.shape && L.shape.shapes) || [], B = C.brushOf(L.shape);
    const paths = list.filter(sh => !sh.hidden).map((sh, i) => {
      const color = sh.color || C.SHAPE_ROLES[sh.role || "base"].color, cmds = C.shapePath(sh, C.poseAt(sh, lt));
      if (!B || !cmds.length) return [color, cmds, null];
      return [color, cmds, brushFor(sh, i, B, lt, cmds)];
    });
    for (const A of points(L, inst, lt)) {
      g.save(); g.globalAlpha = tf.alpha;
      g.translate(A.cx + tf.x * u, A.cy + tf.y * u * m); g.rotate(tf.rot * m * Math.PI / 180 + aimOf(L, inst, A)); g.scale(tf.sx * u, tf.sy * u * m);
      for (const [color, cmds, br] of paths) { if (!cmds.length) continue; if (br !== null && br !== undefined) { if (br.outline.length > 2) paintShape(g, color, br); continue; } g.fillStyle = color; tracePath(g, cmds); g.fill(); }
      g.restore();
    }
  };

  const DRAW = { sprite: drawSprite, shape: drawShape, particles: drawParticles, flash: drawFlash };
  const render = (inst, gFront, gBack, motion) => {
    for (const L of inst.def.layers || []) {
      if (L.hidden) continue;
      const lt = C.layerLocal(L, inst.t); if (lt === null) continue;
      try {
        if (L.type === "motion") { if (motion) motionOf(L, inst, lt, motion); continue; }
        if (!DRAW[L.type]) continue;
        const surface = L.anchor && L.anchor.depth === "behind" ? gBack : gFront;
        if (surface) DRAW[L.type](L, inst, lt, surface);
      } catch (e) { console.warn("fx:", e.message); }
    }
  };

  // markers between t0 (excluded) and t1 (included): sounds play; the rest are for the battle and the editor
  const fire = (inst, t0, t1) => { for (const m of inst.def.markers || []) if (m.t > t0 && m.t <= t1) { if (m.type === "sound" && m.name && FG.audio && !inst.silent) FG.audio.play(m.name, inst.pitch ? { pitch: inst.pitch } : undefined); if (m.type === "hitstop") inst.hold = (m.ms ?? 70) / 1000; if (inst.onMarker) inst.onMarker(m); } };

  const tick = now => {
    const dt = Math.min(0.05, (now - lastT) / 1000) * ctl.speed; lastT = now;
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
    const gb = backSurface(), motion = new Map();
    for (let i = insts.length - 1; i >= 0; i--) {
      const o = insts[i], dur = C.duration(o.def);
      if (o.hold > 0) o.hold -= dt;   // hit-stop: frozen on this drawing
      else if (!o.paused) {
        const t0 = o.t; o.t += dt * (o.speed || 1);
        fire(o, t0, Math.min(o.t, dur));
        if (o.t >= dur) { if (o.loop) { o.t = 0; fire(o, -1, 0); } else if (o.keep) { o.t = dur; o.paused = true; } else { insts.splice(i, 1); if (o.onEnd) o.onEnd(); continue; } }
      }
      render(o, g, gb, motion);
    }
    applyMotion(motion);
    raf = insts.length ? requestAnimationFrame(tick) : 0;
    if (!raf) { g.clearRect(0, 0, W, H); if (gb) { gb.setTransform(1, 0, 0, 1, 0, 0); gb.clearRect(0, 0, back.width, back.height); } }
  };
  const wake = () => { if (!raf) { lastT = performance.now(); raf = requestAnimationFrame(tick); } };
  const start = (def, ctx, opts = {}) => {
    setup();
    const inst = Object.assign({ def: C.migrate(def), t: 0, ctx: { caster: ctx.caster || null, targets: (ctx.targets || []).filter(Boolean), color: ctx.color }, mirror: !!(ctx.caster && ctx.caster.classList.contains("enemy")) }, opts);
    insts.push(inst); fire(inst, -1, 0); wake();
    return inst;
  };

  // ---- the battle ----
  const recent = new Map();   // id -> { until, cards } of its last cast, so the per-target hit calls do not replay an effect the cast already played
  const has = id => !!(id && lib()[id]);
  // ctx.opt: the ability's overrides (scale, speed, flipX, flipY, at, intensity, palette; see FG.fxCore.withOverrides)
  const playAction = (id, ctx) => {
    let def = lib()[id]; if (!def || reduced()) return 0;
    if (ctx.opt) def = C.withOverrides(def, ctx.opt);
    start(def, ctx); recent.set(id, { until: performance.now() + (C.duration(def) + 2.5) * 1000, cards: new Set(ctx.targets || []), status: (def.tags || []).includes("covers-status") ? performance.now() + (C.duration(def) + 0.6) * 1000 : 0 });   // the cast covers its own targets' hits
    const nt = C.numberTime(def); return Math.round((nt + C.holdBefore(def, nt)) * 1000);
  };
  // a cast tagged "covers-status" (a buff move with its own painted pop) still playing on this card: the generic buff / cheer pop is left out
  const covers = card => { const now = performance.now(); for (const r of recent.values()) if (r.status > now && r.cards.has(card)) return true; return false; };
  // a hit on one card when no cast played it (counters, passives without a wind-up)
  const playHit = (id, card) => {
    if (!has(id) || reduced()) return;
    const r = recent.get(id);   // the cast already played it on this card (an area attack's later targets included, however long the numbers take)
    if (r && performance.now() < r.until && (r.cards.has(card) || !r.cards.size)) return;
    start(lib()[id], { targets: [card] }); recent.set(id, { until: performance.now() + 400, cards: new Set() });
  };

  // ---- the editor preview: one instance that Studio drives ----
  let pv = null;
  const preview = {
    load(def, ctx) { const t = pv ? pv.t : 0, paused = pv ? pv.paused : false, loop = pv ? pv.loop : true; if (pv) insts.splice(insts.indexOf(pv), 1); pv = start(def, ctx, { keep: true, silent: true, loop, paused }); pv.t = Math.min(t, C.duration(pv.def)); wake(); },
    seek(t) { if (!pv) return; pv.t = Math.max(0, Math.min(C.duration(pv.def), t)); wake(); },
    play() { if (!pv) return; if (pv.t >= C.duration(pv.def) - 1e-6) pv.t = 0; pv.paused = false; pv.silent = false; wake(); },
    pause() { if (pv) { pv.paused = true; wake(); } },
    clear() { if (pv) { insts.splice(insts.indexOf(pv), 1); pv = null; wake(); } },
    set loop(v) { if (pv) pv.loop = v; }, get loop() { return pv ? pv.loop : true; },
    set speed(v) { ctl.speed = v; }, get speed() { return ctl.speed; },
    get time() { return pv ? pv.t : 0; }, get playing() { return !!pv && !pv.paused; },
  };

  // ---- ?fxstage: the real battle board with nothing happening, for the editor's preview window ----
  const stage = () => {
    const q = new URLSearchParams(location.search), names = (q.get("team") || "DRLa,Knotanother,Mlem").split(",");
    const team = names.map(n => FG.characters.find(c => c.name === n)).filter(Boolean);
    while (team.length < 3 && FG.characters[team.length]) { const c = FG.characters.find(x => !team.includes(x)); if (!c) break; team.push(c); }
    const enc = FG.encounters[q.get("enc")] || FG.encounters.alphaEasy || Object.values(FG.encounters)[0];
    if (FG.audio) FG.audio.music = () => {};   // no battle music in the editor
    document.body.classList.add("fx-stage");
    FG.startBoard(team, enc);
    if (window.parent !== window) bridge();
  };
  // FloofStudio drives the preview with messages only (it may not be allowed to reach into this page, e.g. opened from the disk):
  //   in:  { fxStudio: 1, seq, images: { path: Blob }, load: def, caster, target: "ally0".."enemy2", all, loop, speed, seek, play, pause, clear }
  //   out: { fxStage: 1, seq, ready, time, playing } every frame
  const bridge = () => {
    const staged = new Map(), card = key => (key ? document.querySelectorAll(key.startsWith("ally") ? ".fcard.ally" : ".fcard.enemy")[Number(key.slice(-1))] || null : null);
    FG.fxImageUrl = p => staged.get(p) || p;
    let seq = 0;
    addEventListener("message", e => {
      const m = e.data; if (e.source !== window.parent || !m || m.fxStudio !== 1) return;
      seq = m.seq || seq;
      for (const [path, blob] of Object.entries(m.images || {})) { if (staged.has(path)) URL.revokeObjectURL(staged.get(path)); staged.set(path, URL.createObjectURL(blob)); }
      if (m.load) {
        const t = card(m.target), targets = m.all && t ? [t, ...[...document.querySelectorAll(t.classList.contains("ally") ? ".fcard.ally" : ".fcard.enemy")].filter(c => c !== t)] : [t];
        preview.load(m.load, { caster: card(m.caster), targets });
      }
      if (m.clear) preview.clear();
      if ("loop" in m) preview.loop = m.loop;
      if ("speed" in m) preview.speed = m.speed;
      if ("seek" in m) preview.seek(m.seek);
      if (m.pause) preview.pause();
      if (m.play) preview.play();
    });
    const report = () => { window.parent.postMessage({ fxStage: 1, seq, ready: !!document.querySelector(".fcard.enemy"), time: preview.time, playing: preview.playing }, "*"); requestAnimationFrame(report); };
    report();
  };

  // a library effect on one or more cards with no cast (status pops, heals, the default hits); never deduplicated: a team buff plays on every card
  const playOn = (id, cards, opt) => {
    let def = lib()[id]; cards = [].concat(cards).filter(Boolean); if (!def || !cards.length || reduced()) return 0;
    if (opt) def = C.withOverrides(def, opt);
    start(def, { targets: cards, caster: opt && opt.caster }, opt && opt.pitch ? { pitch: opt.pitch } : {}); return Math.round(C.numberTime(def) * 1000);
  };
  // which of the battle's generic sounds this effect replaces with its own (none when effects are off: the generic ones play then)
  const sounds = id => has(id) && !reduced() ? C.ownSounds(lib()[id]) : { cast: false, hit: false };
  // a painted effect is still playing, its last fade (tail seconds of effect time) aside; the editor's preview does not count
  const busy = (tail = 0.3) => insts.some(o => !o.loop && !o.keep && !o.paused && C.duration(o.def) - o.t > tail);
  return { has, playAction, playHit, playOn, sounds, covers, busy, preview, stage, ctl, render };
})();
