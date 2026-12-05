// VFX library player: plays the composed effects of FG.VFX.fx (see js/fx-core.js) in the battle and in FloofStudio's VFX Studio preview.
// Rendering is a pure function of time: the effect is drawn as it looks at time t, so the editor can scrub, step and loop exactly,
// and the battle shows the same thing the editor showed.
//   FG.fx.has(id)                                   is this a library effect?
//   FG.fx.playAction(id, { caster, targets, color }) battle: play it, return how many ms until the hit lands (its impact marker)
//   FG.fx.preview                                   editor: one effect held on screen, driven by Studio (seek / play / pause / loop)
FG.fx = (() => {
  const C = FG.fxCore;
  const reduced = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
  const lib = () => (FG.VFX && FG.VFX.fx) || {};
  let cv = null, g = null, W = 0, H = 0, dpr = 1, raf = 0, lastT = 0;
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

  // ---- pictures (Studio swaps in pictures that are staged but not saved yet) ----
  const imgs = new Map();
  const image = src => {
    const url = FG.fxImageUrl ? FG.fxImageUrl(src) : src;
    let e = imgs.get(url);
    if (!e) { e = { img: new Image(), ready: false }; e.img.onload = () => { e.ready = true; }; e.img.src = url; imgs.set(url, e); }
    return e.ready ? e.img : null;
  };

  // ---- where layers go ----
  const R = el => { const r = el.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height, cx: r.left + r.width / 2, cy: r.top + r.height / 2 }; };
  const fieldEl = () => document.querySelector("#stage-box .table") || document.querySelector("#stage-box") || document.body;
  const unitOf = inst => { const el = inst.ctx.targets[0] || inst.ctx.caster || document.querySelector(".fcard"); return el ? R(el).w / 111.4 : 1; };   // board pixels -> screen pixels
  const points = (L, inst) => {
    const { caster, targets } = inst.ctx, at = (L.anchor && L.anchor.at) || "target";
    const live = targets.filter(el => el.isConnected);
    if (at === "each") return live.map(R);
    if (at === "target") return live.length ? [R(live[0])] : caster ? [R(caster)] : [];
    if (at === "caster") return caster ? [R(caster)] : [];
    if (at === "between") { if (!caster || !live.length) return live.length ? [R(live[0])] : []; const a = R(caster), b = R(live[0]); return [{ cx: (a.cx + b.cx) / 2, cy: (a.cy + b.cy) / 2, w: a.w, h: a.h }]; }
    const f = R(fieldEl());
    return [Object.assign(f, { fill: at === "field" })];
  };

  // ---- drawing one effect at time t ----
  const drawSprite = (L, inst, lt) => {
    const sp = L.sprite || {}; if (!sp.src) return;
    const im = image(sp.src); if (!im) return;
    const frame = C.frameAt(sp, lt, L.dur); if (frame < 0) return;
    const cell = C.cellRect(sp, frame, im.naturalWidth, im.naturalHeight), tf = C.transformAt(L, lt), u = unitOf(inst), m = inst.mirror ? -1 : 1;
    for (const P of points(L, inst)) {
      const k = P.fill ? P.w / cell.w : u;
      g.save();
      g.globalAlpha = tf.alpha;
      g.translate(P.cx + tf.x * u, P.cy + tf.y * u * m);
      g.rotate(tf.rot * m * Math.PI / 180);
      g.scale(tf.sx * k, tf.sy * k * m);
      g.drawImage(im, cell.x, cell.y, cell.w, cell.h, -(sp.originX ?? 0.5) * cell.w, -(sp.originY ?? 0.5) * cell.h, cell.w, cell.h);
      g.restore();
    }
  };
  const DRAW = { sprite: drawSprite };
  const render = inst => {
    for (const L of inst.def.layers || []) {
      if (L.hidden || !DRAW[L.type]) continue;
      const lt = C.layerLocal(L, inst.t); if (lt === null) continue;
      try { DRAW[L.type](L, inst, lt); } catch (e) { console.warn("fx:", e.message); }
    }
  };

  // markers between t0 (excluded) and t1 (included): sounds play; the rest are for the battle and the editor
  const fire = (inst, t0, t1) => { for (const m of inst.def.markers || []) if (m.t > t0 && m.t <= t1) { if (m.type === "sound" && m.name && FG.audio && !inst.silent) FG.audio.play(m.name); if (inst.onMarker) inst.onMarker(m); } };

  const tick = now => {
    const dt = Math.min(0.05, (now - lastT) / 1000) * ctl.speed; lastT = now;
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
    for (let i = insts.length - 1; i >= 0; i--) {
      const o = insts[i], dur = C.duration(o.def);
      if (!o.paused) {
        const t0 = o.t; o.t += dt * (o.speed || 1);
        fire(o, t0, Math.min(o.t, dur));
        if (o.t >= dur) { if (o.loop) { o.t = 0; fire(o, -1, 0); } else if (o.keep) { o.t = dur; o.paused = true; } else { insts.splice(i, 1); if (o.onEnd) o.onEnd(); continue; } }
      }
      render(o);
    }
    raf = insts.length ? requestAnimationFrame(tick) : 0;
    if (!raf) g.clearRect(0, 0, W, H);
  };
  const wake = () => { if (!raf) { lastT = performance.now(); raf = requestAnimationFrame(tick); } };
  const start = (def, ctx, opts = {}) => {
    setup();
    const inst = Object.assign({ def: C.migrate(def), t: 0, ctx: { caster: ctx.caster || null, targets: (ctx.targets || []).filter(Boolean), color: ctx.color }, mirror: !!(ctx.caster && ctx.caster.classList.contains("enemy")) }, opts);
    insts.push(inst); fire(inst, -1, 0); wake();
    return inst;
  };

  // ---- the battle ----
  const recent = new Map();   // id -> time it last started, so the per-target hit calls do not replay an effect the cast already played
  const has = id => !!(id && lib()[id]);
  const playAction = (id, ctx) => {
    const def = lib()[id]; if (!def || reduced()) return 0;
    start(def, ctx); recent.set(id, performance.now());
    return Math.round(C.impactTime(def) * 1000);
  };
  // a hit on one card when no cast played it (counters, passives without a wind-up)
  const playHit = (id, card) => {
    if (!has(id) || reduced()) return;
    if (performance.now() - (recent.get(id) || 0) < 1500) return;
    start(lib()[id], { targets: [card] }); recent.set(id, performance.now());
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
  };

  return { has, playAction, playHit, preview, stage, ctl, render };
})();
