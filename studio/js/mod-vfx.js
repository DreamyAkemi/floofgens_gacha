// Effects module: the animation presets of data/vfx-data.js (hit looks, casts, status effects) with a live preview.
FG.Studio = FG.Studio || {};
FG.Studio.modules = FG.Studio.modules || {};
(() => {
  const S = FG.Studio, { h } = S;
  const sel = { kind: "impact", id: "slash" };   // survives switching tabs
  const pv = { element: "Light", replay: true, loop: false, weak: false, thenHit: true };
  const KINDS = {
    impact: { title: "Hit looks", help: "What a hit looks like on the target. An ability picks one with its Animation field; without one, physical hits slash and magic hits zap." },
    cast: { title: "Casts", help: "What happens before the hit lands (a thrown object, a cheer). “Waits” is how long the fight pauses before the hit shows." },
    effect: { title: "Status effects", help: "What a card does when it gains a status. The game picks the preset by what happened (see each one)." },
  };
  const EFFECT_WHEN = { heal: "when a heal lands", buff: "any helpful status", debuff: "any harmful status", brace: "Braced / Unyielding", cheer: "Rallying Cheer / Baton Pass / Fired Up", encore: "Buffs +N", glitch: "an implanted weakness", cover: "Covered (the snap when the link forms)" };
  // drawn by code, so they can be played here but not edited yet
  const CODE = [["cast", "swarm", "Rat swarm"], ["cast", "matrix", "Matrix rain"], ["cast", "rallyingCheer", "Rallying cheer"], ["cast", "fortress", "Fortress dome"], ["effect", "rat", "Rat appears"], ["effect", "ratGather", "Rats gather"]];
  const slug = (name, taken) => { let id = name.replace(/[^A-Za-z0-9]+(.)?/g, (m, c) => (c ? c.toUpperCase() : "")).replace(/^./, c => c.toLowerCase()) || "look"; while (taken[id]) id += "2"; return id; };
  const iconBtn = (text, title, fn, extra = "") => h("button", { class: `icon-btn ${extra}`, title, onclick: e => { e.preventDefault(); e.stopPropagation(); fn(); } }, text);
  const swap = (arr, i, j) => { if (j < 0 || j >= arr.length) return false; [arr[i], arr[j]] = [arr[j], arr[i]]; return true; };
  const cur = () => (FG.VFX[sel.kind] || {})[sel.id];
  const isCode = () => CODE.some(([k, id]) => k === sel.kind && id === sel.id);
  const colorOf = () => (FG.ELEMENTS[pv.element] || FG.ELEMENT_NONE).color;

  S.lintVfx = (kind, p) => {
    const out = [];
    if (!p.layers || !p.layers.length) out.push("No layers: this animation shows nothing.");
    (p.layers || []).forEach((L, i) => {
      if (!S.VFX_LAYERS[L.type]) out.push(`Layer ${i + 1}: unknown type "${L.type}" (it is skipped).`);
      if (L.type === "sprite" && !L.img) out.push(`Layer ${i + 1}: no picture chosen yet.`);
      if (L.type === "sound" && !FG.AUDIO.sfx[L.name]) out.push(`Layer ${i + 1}: the sound “${L.name}” does not exist.`);
      if (L.keys && L.keys.p && kind !== "cast") out.push(`Layer ${i + 1}: “travel caster → target” only works in casts.`);
      if (kind === "impact" && (L.at === "caster" || L.type === "projectile")) out.push(`Layer ${i + 1}: a hit look has no caster, so this layer is skipped.`);
    });
    return out;
  };

  S.modules.vfx = {
    mount(main, app) {
      main.classList.add("three");
      const list = h("aside", { class: "list" }), center = h("section", { class: "center" }), side = h("aside", { class: "inspector" });
      main.append(list, center, side);
      if (!cur() && !isCode()) { sel.kind = "impact"; sel.id = Object.keys(FG.VFX.impact)[0]; }
      let timer = null, loopTimer = null, clockTimer = null;
      FG.vfxImageUrl = p => S.assets.url(p);   // pictures staged in the Assets tab show up before they are saved
      const KEYSEL = {};
      const stage = { caster: h("div", { class: "mock-card ally" }, h("b", null, "Caster")), target: h("div", { class: "mock-card enemy" }, h("b", null, "Target")) };
      const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
      const ctx = { refreshers: [], changed: (label, merge) => app.commit(label, merge), rerender: () => drawCenter(true) };
      const edited = (kind, id) => Object.keys(app.overrides.vfx || {}).some(k => k === `${kind}.${id}` || k.startsWith(`${kind}.${id}.`));
      const pick = (kind, id) => { sel.kind = kind; sel.id = id; drawAll(); play(); };

      // ---- playing ----
      const play = () => {
        if (!document.body.contains(center) || reduced) return;
        if (FG.audio && FG.audio.studioOn) FG.audio.studioOn();
        FG.vfx.ctl.clock = 0;
        const color = colorOf(), t = stage.target, c = stage.caster;
        const code = CODE.find(([k, id]) => k === sel.kind && id === sel.id);
        if (sel.kind === "impact") FG.vfx.impact(t, { vfx: sel.id, dtype: "physical", color, weak: pv.weak, amount: 1 });
        else if (sel.kind === "cast") {
          const ms = code ? FG.vfx.cast(sel.id, { caster: c, targets: [t], color }) : FG.vfx.play("cast", sel.id, { caster: c, target: t, color });
          if (pv.thenHit && FG.VFX.impact[sel.id]) setTimeout(() => FG.vfx.impact(t, { vfx: sel.id, dtype: "magic", color, weak: pv.weak, amount: 1 }), ms);
        } else if (code && sel.id === "rat") FG.vfx.effect(t, { stackId: "rats" }, c, color);
        else if (code) FG.vfx.ratsAppear(t);
        else FG.vfx.play("effect", sel.id, { caster: c, target: t, color });
      };
      const replay = () => { if (!pv.replay) return; clearTimeout(timer); timer = setTimeout(play, 220); };
      const setLoop = on => { pv.loop = on; clearInterval(loopTimer); if (on) loopTimer = setInterval(() => { if (!document.body.contains(center)) return clearInterval(loopTimer); play(); }, 1700); };

      // ---- list ----
      const drawList = () => {
        S.clear(list);
        const row = (kind, id, title, sub, bad, code) => h("button", { class: `row-item ${sel.kind === kind && sel.id === id ? "on" : ""}`, onclick: () => pick(kind, id) },
          h("span", { class: "dot-ico" }, code ? "‹›" : "✦"), h("span", { class: "names" }, h("b", null, title), h("small", null, sub)),
          bad ? h("span", { class: "mark bad", title: "Problems" }, "!") : null, !code && edited(kind, id) ? h("span", { class: "mark edit", title: "Changed from the data files" }, "●") : null);
        const body = h("div", { class: "list-body" });
        for (const kind of ["impact", "cast", "effect"]) {
          const entries = Object.entries(FG.VFX[kind]);
          body.append(h("div", { class: "group" }, `${KINDS[kind].title} (${entries.length})`),
            ...entries.map(([id, p]) => row(kind, id, p.name || id, kind === "effect" ? EFFECT_WHEN[id] || "" : `${(p.layers || []).length} layer${(p.layers || []).length === 1 ? "" : "s"}${S.vfxUsers(id).length ? ` · used by ${S.vfxUsers(id).length}` : ""}`, S.lintVfx(kind, p).length)),
            kind !== "effect" ? h("button", { class: "btn small wide", onclick: () => newPreset(kind) }, `+ New ${kind === "impact" ? "hit look" : "cast"}`) : null);
        }
        body.append(h("div", { class: "group" }, "Drawn by code (play only)"), ...CODE.map(([kind, id, name]) => row(kind, id, name, "not editable yet", 0, true)));
        list.append(body);
      };
      const newPreset = async kind => {
        const o = { name: "", start: "pop" };
        const ok = await new Promise(res => S.modal(kind === "impact" ? "New hit look" : "New cast", S.fields([{ key: "name", label: "Name", type: "text" },
          { key: "start", label: "Start from", type: "select", options: [{ value: "pop", label: "A shape that pops (easy to restyle)" }, { value: "sprite", label: "A picture / frame animation" }, { value: "burst", label: "A ring and sparks" }, { value: "blank", label: "Nothing (add layers myself)" }] }], o, { changed: () => {}, rerender: () => {} }),
          [{ label: "Cancel", onclick: cl => { cl(); res(false); } }, { label: "Create", primary: true, onclick: cl => { cl(); res(true); } }]));
        const name = o.name && o.name.trim(); if (!ok || !name) return;
        const id = slug(name, FG.VFX[kind]);
        const L = { pop: () => [S.VFX_LAYERS.shape.make(), S.VFX_LAYERS.emitter.make()], sprite: () => [S.VFX_LAYERS.sprite.make()], burst: () => [S.VFX_LAYERS.ring.make(), S.VFX_LAYERS.sparks.make()], blank: () => [] }[o.start]();
        FG.VFX[kind][id] = kind === "cast" ? { name, ms: 500, layers: [S.VFX_LAYERS.projectile.make(), ...L] } : { name, layers: L };
        app.commit(`New ${name}`); pick(kind, id);
      };
      const duplicate = async () => {
        const src = cur(); const name = await S.prompt("Duplicate", "Name of the copy", `${src.name} copy`); if (!name) return;
        const id = slug(name, FG.VFX[sel.kind]); FG.VFX[sel.kind][id] = Object.assign(S.copy(src), { name });
        app.commit(`Duplicate ${src.name}`); pick(sel.kind, id);
      };
      const remove = async () => {
        const p = cur(), users = S.vfxUsers(sel.id);
        if (!await S.confirm("Delete", `Delete “${p.name}”?${users.length ? ` ${users.length} abilit${users.length === 1 ? "y uses" : "ies use"} this name and will fall back to the default look.` : ""} You can undo it until you close the page.`, "Delete", true)) return;
        delete FG.VFX[sel.kind][sel.id]; app.commit(`Delete ${p.name}`);
        sel.id = Object.keys(FG.VFX[sel.kind])[0]; drawAll();
      };

      // ---- keyframe curves of one layer ----
      const curveBox = (L, i, tr, c, p) => {
        const T = S.VFX_TRACKS[tr], keys = L.keys[tr], W = 560, Hh = 92, PAD = 8, life = Math.max(0.05, L.life ?? 0.6), id = `${sel.kind}.${sel.id}|${i}|${tr}`;
        const cv = h("canvas", { class: "key-canvas", width: W, height: Hh }), info = h("div", { class: "key-info" });
        const range = () => { let lo = T.range[0], hi = T.range[1]; for (const k of keys) { lo = Math.min(lo, k[1]); hi = Math.max(hi, k[1]); } if (hi - lo < 1e-6) hi = lo + 1; return [lo, hi]; };
        const X = t => PAD + (t / life) * (W - PAD * 2), Y = (v, [lo, hi]) => Hh - PAD - ((v - lo) / (hi - lo)) * (Hh - PAD * 2);
        const rnd = v => (T.range[1] - T.range[0] > 20 ? Math.round(v) : Math.round(v * 100) / 100);
        const draw = () => {
          const g = cv.getContext("2d"), r = range(); g.clearRect(0, 0, W, Hh); g.fillStyle = "#120d0a"; g.fillRect(0, 0, W, Hh);
          g.strokeStyle = "#2a2119"; g.lineWidth = 1; for (let k = 0; k <= 10; k++) { const x = X(life * k / 10); g.beginPath(); g.moveTo(x, 0); g.lineTo(x, Hh); g.stroke(); }
          const y0 = Y(T.def, r); g.strokeStyle = "#4a3827"; g.beginPath(); g.moveTo(0, y0); g.lineTo(W, y0); g.stroke();
          g.strokeStyle = "#d9a441"; g.lineWidth = 2; g.beginPath(); for (let k = 0; k <= 120; k++) { const t = life * k / 120, v = FG.vfx.sample(keys, t, T.def); k ? g.lineTo(X(t), Y(v, r)) : g.moveTo(X(t), Y(v, r)); } g.stroke();
          keys.forEach((kk, n) => { g.beginPath(); g.arc(X(kk[0]), Y(kk[1], r), n === KEYSEL[id] ? 6 : 4.5, 0, 6.283); g.fillStyle = n === KEYSEL[id] ? "#ffe9a8" : "#d9a441"; g.fill(); g.strokeStyle = "#000"; g.lineWidth = 1; g.stroke(); });
          g.fillStyle = "#8b7a63"; g.font = "10px sans-serif"; g.fillText(`${rnd(r[1])}`, 2, 10); g.fillText(`${rnd(r[0])}`, 2, Hh - 2); g.fillText(`${life.toFixed(2)} s`, W - 44, Hh - 2);
        };
        const hit = e => { const b = cv.getBoundingClientRect(), mx = (e.clientX - b.left) * W / b.width, my = (e.clientY - b.top) * Hh / b.height, r = range(); let best = -1, bd = 12; keys.forEach((kk, n) => { const d = Math.hypot(X(kk[0]) - mx, Y(kk[1], r) - my); if (d < bd) { bd = d; best = n; } }); return { n: best, mx, my, r }; };
        const toVal = (my, r) => rnd(r[0] + (1 - (my - PAD) / (Hh - PAD * 2)) * (r[1] - r[0])), toTime = mx => Math.max(0, Math.min(life, Math.round((mx - PAD) / (W - PAD * 2) * life * 100) / 100));
        const sortKeys = () => keys.sort((a, b) => a[0] - b[0]);
        const drawInfo = () => { S.clear(info); const n = KEYSEL[id]; if (n === undefined || !keys[n]) return info.append(h("span", { class: "muted" }, "Drag a dot to move it. Double-click empty space to add one; right-click a dot to remove it."));
          const kk = keys[n]; info.append(S.fields([{ key: "0", label: "Time", type: "number", unit: "s", min: 0, step: 0.01 }, { key: "1", label: `${T.label}`, type: "number", step: "any", unit: T.unit },
            { key: "2", label: "Gets there", type: "select", options: S.EASES.map(([v, t]) => ({ value: v, label: t })), optional: true, blank: "Straight" }], kk, Object.assign({}, c, { changed: (l, m) => { if (kk[2] == null) kk.length = 2; c.changed(`${p.name}: ${T.label}`, true); draw(); }, rerender: () => {} }))); };
        let drag = -1;
        cv.addEventListener("pointerdown", e => { if (e.button !== 0) return; const h0 = hit(e); if (h0.n < 0) return; drag = h0.n; KEYSEL[id] = drag; cv.setPointerCapture(e.pointerId); draw(); drawInfo(); });
        cv.addEventListener("pointermove", e => { if (drag < 0) return; const h0 = hit({ clientX: e.clientX, clientY: e.clientY }), b = cv.getBoundingClientRect(), mx = (e.clientX - b.left) * W / b.width, my = (e.clientY - b.top) * Hh / b.height, r = range(); const kk = keys[drag]; kk[0] = toTime(mx); kk[1] = toVal(my, r); draw(); c.changed(`${p.name}: ${T.label}`, true); });
        cv.addEventListener("pointerup", () => { if (drag < 0) return; const kk = keys[drag]; sortKeys(); KEYSEL[id] = keys.indexOf(kk); drag = -1; draw(); drawInfo(); c.changed(`${p.name}: ${T.label}`, true); });
        cv.addEventListener("dblclick", e => { const h0 = hit(e); if (h0.n >= 0) return; const t = toTime(h0.mx); keys.push([t, toVal(h0.my, h0.r)]); sortKeys(); KEYSEL[id] = keys.findIndex(k => k[0] === t); draw(); drawInfo(); c.changed(`${p.name}: ${T.label}`); });
        cv.addEventListener("contextmenu", e => { e.preventDefault(); const h0 = hit(e); if (h0.n < 0 || keys.length <= 1) return; keys.splice(h0.n, 1); KEYSEL[id] = undefined; draw(); drawInfo(); c.changed(`${p.name}: ${T.label}`); });
        draw(); drawInfo();
        return h("div", { class: "key-box" }, h("div", { class: "key-head" }, h("b", null, T.label), h("span", { class: "muted" }, `${T.unit} over time`), h("span", { class: "grow" }), iconBtn("✕", "Stop animating this", () => { delete L.keys[tr]; c.changed(`${p.name}: ${T.label} off`); drawCenter(true); }, "danger")), cv, info);
      };
      const keysEditor = (L, i, c, p) => {
        L.keys = L.keys || {};
        const present = Object.keys(S.VFX_TRACKS).filter(t => L.keys[t]), life = L.life ?? 0.6;
        return h("div", { class: "keys-ed" }, h("div", { class: "fld-label" }, "Animate over time (keyframes)"), h("p", { class: "muted" }, "Each curve changes one thing over the layer's lifetime. Nothing animated = it just sits there."),
          present.map(t => curveBox(L, i, t, c, p)),
          h("select", { class: "sel", onchange: e => { const t = e.target.value; if (!t) return; const T = S.VFX_TRACKS[t]; L.keys[t] = [[0, T.def], [life, t === "scale" ? 1.5 : t === "alpha" ? 0 : t === "p" ? 1 : T.def + (t === "rot" ? 180 : 60)]]; c.changed(`${p.name}: animate ${T.label}`); drawCenter(true); } },
            h("option", { value: "" }, "+ Animate…"), Object.entries(S.VFX_TRACKS).filter(([t]) => !L.keys[t]).map(([t, T]) => h("option", { value: t }, `${T.label}${T.needsBoth ? " (casts only)" : ""}`))));
      };

      // ---- editor ----
      const layerEditor = (p, c) => {
        const wrap = h("div", { class: "editor" });
        const layers = p.layers = p.layers || [];
        layers.forEach((L, i) => {
          const def = S.VFX_LAYERS[L.type];
          const body = def ? h("div", null, S.fields(def.fields, L, c), def.tracks ? keysEditor(L, i, c, p) : null, h("details", { class: "mini-det" }, h("summary", null, "Where"), S.fields(S.LAYER_PLACE.filter(f => !(sel.kind === "impact" && f.key === "at")), L, c)),
            sel.kind === "effect" ? S.fields([{ key: "skipIfSelf", label: "Skip when the caster is the target", type: "bool", optional: true }], L, c) : null)
            : h("p", { class: "muted" }, `Unknown layer type "${L.type}". Edit it in the raw JSON below.`);
          wrap.append(S.section(`${i + 1}. ${def ? def.label : L.type}`, body, { id: `vfx|${sel.kind}|${sel.id}|${i}|${L.type}`, open: layers.length <= 4, actions: [
            iconBtn("↑", "Earlier (drawn below)", () => { if (swap(layers, i, i - 1)) { c.changed(`${p.name}: reorder layers`); drawCenter(true); } }),
            iconBtn("↓", "Later (drawn on top)", () => { if (swap(layers, i, i + 1)) { c.changed(`${p.name}: reorder layers`); drawCenter(true); } }),
            iconBtn("⧉", "Duplicate this layer", () => { layers.splice(i + 1, 0, S.copy(L)); c.changed(`${p.name}: duplicate layer`); drawCenter(true); }),
            iconBtn("✕", "Delete this layer", () => { layers.splice(i, 1); c.changed(`${p.name}: delete layer`); drawCenter(true); }, "danger")] }));
        });
        const add = h("select", { class: "sel", onchange: e => { if (!e.target.value) return; layers.push(S.VFX_LAYERS[e.target.value].make()); c.changed(`${p.name}: add layer`); drawCenter(true); } },
          h("option", { value: "" }, "+ Add layer…"), Object.entries(S.VFX_LAYERS).map(([k, d]) => h("option", { value: k }, d.label)));
        wrap.append(add);
        wrap.append(S.section("Raw JSON of this animation", S.field({ key: "layers", label: "Layers", type: "json", rows: 14, help: "For anything the forms do not cover. Invalid JSON is ignored until it is fixed." }, p, Object.assign({}, c, { rerender: () => {} })), { id: `vfx|raw`, open: false }));
        return wrap;
      };
      const timeline = p => {
        const spans = (p.layers || []).map(L => { const d = S.VFX_LAYERS[L.type]; return d ? d.span(L) : [0, 0]; });
        const total = Math.max(1, ...spans.map(s => s[1]), (p.ms || 0) / 1000);
        const rows = (p.layers || []).map((L, i) => h("div", { class: "tl-row" }, h("span", { class: "tl-name" }, `${i + 1} ${(S.VFX_LAYERS[L.type] || {}).label || L.type}`),
          h("div", { class: "tl-track" }, h("div", { class: "tl-bar", style: { left: `${spans[i][0] / total * 100}%`, width: `${Math.max(1, (spans[i][1] - spans[i][0]) / total * 100)}%` }, title: `${spans[i][0].toFixed(2)} s → ${spans[i][1].toFixed(2)} s` }))));
        if (p.ms) rows.push(h("div", { class: "tl-row" }, h("span", { class: "tl-name" }, "hit shows"), h("div", { class: "tl-track" }, h("div", { class: "tl-mark", style: { left: `${p.ms / 1000 / total * 100}%` } }))));
        return h("div", { class: "timeline" }, h("div", { class: "tl-scale muted" }, `0 s`, h("span", { class: "grow" }), `${total.toFixed(1)} s (rough: random values vary)`), rows);
      };
      const previewBar = () => h("div", { class: "vfx-preview" },
        h("div", { class: "vfx-stage" }, stage.caster, stage.target),
        h("div", { class: "vfx-controls" },
          h("button", { class: "btn primary", onclick: play }, "▶ Play"),
          h("div", { class: "seg small", title: "Slow motion" }, [[0.1, "0.1×"], [0.25, "0.25×"], [0.5, "0.5×"], [1, "1×"]].map(([v, t]) => h("button", { class: FG.vfx.ctl.speed === v ? "on" : "", onclick: e => { FG.vfx.ctl.speed = v; e.target.parentNode.querySelectorAll("button").forEach(b => b.classList.toggle("on", b === e.target)); } }, t))),
          h("button", { class: `btn small ${FG.vfx.ctl.paused ? "on" : ""}`, title: "Freeze the animation, then press Play and step through it", onclick: e => { FG.vfx.ctl.paused = !FG.vfx.ctl.paused; e.target.classList.toggle("on", FG.vfx.ctl.paused); e.target.textContent = FG.vfx.ctl.paused ? "▶ Resume" : "⏸ Pause"; } }, FG.vfx.ctl.paused ? "▶ Resume" : "⏸ Pause"),
          h("button", { class: "btn small", title: "Advance one frame (while paused)", onclick: () => { FG.vfx.ctl.paused = true; FG.vfx.ctl.step++; } }, "⏭ Frame"),
          h("span", { class: "muted clock" }, "0.00 s"),
          h("label", { class: "chk-row" }, h("input", { type: "checkbox", checked: pv.replay, onchange: e => { pv.replay = e.target.checked; } }), " Play again when I change something"),
          h("label", { class: "chk-row" }, h("input", { type: "checkbox", checked: pv.loop, onchange: e => setLoop(e.target.checked) }), " Loop"),
          sel.kind !== "effect" ? h("label", { class: "chk-row" }, h("input", { type: "checkbox", checked: pv.weak, onchange: e => { pv.weak = e.target.checked; } }), " As a weakness hit") : null,
          sel.kind === "cast" ? h("label", { class: "chk-row" }, h("input", { type: "checkbox", checked: pv.thenHit, onchange: e => { pv.thenHit = e.target.checked; } }), " Then show the hit look of the same name") : null,
          h("label", { class: "stack inline" }, h("span", null, "Element colour"), h("select", { class: "sel", onchange: e => { pv.element = e.target.value; play(); } }, Object.keys(FG.ELEMENTS).map(el => h("option", { value: el, selected: pv.element === el }, el))))),
        reduced ? h("p", { class: "muted" }, "Your system asks for reduced motion, so the game (and this preview) skip animations.") : null);

      const drawCenter = keep => {
        const top = keep ? center.scrollTop : 0;
        ctx.refreshers.length = 0; S.clear(center);
        const p = cur();
        if (isCode()) {
          const [, , name] = CODE.find(([k, id]) => k === sel.kind && id === sel.id);
          center.append(h("header", { class: "ed-head" }, h("div", null, h("h2", null, name), h("small", { class: "muted" }, `${sel.kind}: ${sel.id}`))),
            previewBar(), h("p", { class: "muted" }, "This one is drawn by code in js/vfx.js (it has crowds of moving parts that the layer editor cannot describe yet). You can play it here; turning it into data is on the list."));
          return;
        }
        if (!p) return center.append(h("p", { class: "empty-note" }, "Pick an animation on the left."));
        const c = Object.assign({}, ctx, { entity: sel.id, where: p.name });
        center.append(h("header", { class: "ed-head" }, h("div", null, h("h2", null, p.name), h("small", { class: "muted" }, `${sel.kind}: ${sel.id}`)), h("span", { class: "grow" }),
          sel.kind !== "effect" ? [h("button", { class: "btn small", onclick: duplicate }, "Duplicate"), h("button", { class: "btn small danger", onclick: remove }, "Delete")] : null),
          h("p", { class: "muted" }, KINDS[sel.kind].help + (sel.kind === "effect" && EFFECT_WHEN[sel.id] ? ` This one plays on: ${EFFECT_WHEN[sel.id]}.` : "")),
          previewBar(),
          S.section("Animation", S.fields([{ key: "name", label: "Name", type: "text" }, sel.kind === "cast" ? { key: "ms", label: "Waits before the hit", type: "int", unit: "ms", min: 0 } : null].filter(Boolean), p, c), { id: "vfx|profile" }),
          S.section("Timeline", h("div", { class: "tl-holder" }, timeline(p)), { id: "vfx|timeline" }),
          layerEditor(p, c));
        ctx.refreshers.push(() => { const holder = center.querySelector(".tl-holder"); if (holder) { S.clear(holder); holder.append(timeline(cur() || { layers: [] })); } });
        center.scrollTop = top;
      };
      const drawSide = () => {
        S.clear(side);
        side.append(h("h3", null, "Changes here"));
        const p = cur();
        if (p) {
          const o = app.overrides.vfx || {}, prefix = `${sel.kind}.${sel.id}`, keys = Object.keys(o).filter(k => k === prefix || k.startsWith(`${prefix}.`));
          if (o[prefix] && !FG.getPath(app.pristine.vfx, prefix)) side.append(h("p", { class: "muted" }, "New: not in the data files yet. Saving adds it to the game."));
          else if (!keys.length) side.append(h("p", { class: "muted" }, "Nothing changed here."));
          else side.append(h("ul", { class: "changes" }, keys.map(k => { const before = FG.getPath(app.pristine.vfx, k);
            return h("li", null, h("code", null, k.slice(prefix.length + 1) || "(whole animation)"),
              h("div", { class: "delta" }, h("s", null, before === undefined ? "(none)" : JSON.stringify(before).slice(0, 60)), " → ", h("b", null, o[k] && o[k].$unset ? "(removed)" : JSON.stringify(o[k]).slice(0, 60))),
              before === undefined ? null : h("button", { class: "link", onclick: () => { FG.setPath(FG.VFX, k, S.copy(before)); app.commit(`Revert ${k}`); drawAll(); } }, "revert")); })));
          const probs = S.lintVfx(sel.kind, p);
          side.append(h("h3", null, "Problems"), probs.length ? h("ul", { class: "problems" }, probs.map(x => h("li", null, x))) : h("p", { class: "ok-note" }, "✓ Nothing wrong."));
          if (sel.kind !== "effect") { const users = S.vfxUsers(sel.id); side.append(h("h3", null, "Used by"), users.length ? h("ul", { class: "plain" }, users.map(u => h("li", null, u))) : h("p", { class: "muted" }, "No ability uses this name yet. Pick it in an ability's Animation field (Data tab).")); }
        }
      };
      const drawAll = () => { drawList(); drawCenter(false); drawSide(); };
      app.on("change", () => { if (!document.body.contains(center)) return; ctx.refreshers.forEach(f => f()); drawSide(); drawList(); replay(); }, "module");
      app.on("restore", () => { if (!document.body.contains(center)) return; if (!cur() && !isCode()) { sel.kind = "impact"; sel.id = Object.keys(FG.VFX.impact)[0]; } drawList(); drawCenter(true); }, "module");
      clockTimer = setInterval(() => { const e = center.querySelector(".clock"); if (!e) return clearInterval(clockTimer); e.textContent = `${FG.vfx.ctl.clock.toFixed(2)} s`; }, 80);
      drawAll();
      setTimeout(play, 300);
    },
    unmount() { Object.assign(FG.vfx.ctl, { speed: 1, paused: false, step: 0 }); },
  };
})();
