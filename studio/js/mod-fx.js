// VFX Studio: the composed effects of the VFX library (FG.VFX.fx, data/fx-library.js; format in js/fx-core.js).
//   left    the effect library: search, new, import (sprite sheet / frames / effect file), duplicate, export, delete
//   centre  the real battle board (the game itself, ?fxstage) playing the effect with the game's own player (js/fx-player.js),
//           transport (play, pause, restart, loop, frame step, speed) and a multi-track timeline (scrub, move / resize layers, drag markers)
//   right   the layers (drawing order, visibility) and the inspector of the selected layer or of the effect
// Edits go through the Studio's history (undo / redo), autosave and Save like every other tab: they are part of FG.VFX.
FG.Studio = FG.Studio || {};
FG.Studio.modules = FG.Studio.modules || {};
(() => {
  const S = FG.Studio, { h } = S, FX = FG.fxCore;
  const sel = { id: null, layer: null, q: "", key: null, shape: 0, pt: -1 };   // shape: index of the selected drawn shape, pt: its selected point   // key: { track, i } the selected keyframe   // survives switching tabs
  const pv = { caster: "ally0", target: "enemy1", all: false, loop: true, speed: 1, zoom: 1, as: "" };   // as: preview with an ability's options ("char|slot")
  let clip = null;   // a copied layer, to paste into any effect
  const lib = () => FG.VFX.fx = FG.VFX.fx || {};
  const cur = () => lib()[sel.id];
  const curLayer = () => { const d = cur(); return d && (d.layers || []).find(L => L.id === sel.layer); };
  const slug = (name, taken) => { let id = name.replace(/[^A-Za-z0-9]+(.)?/g, (m, c) => (c ? c.toUpperCase() : "")).replace(/^./, c => c.toLowerCase()) || "effect"; while (taken[id]) id += "2"; return id; };
  const iconBtn = (text, title, fn, extra = "") => h("button", { class: `icon-btn ${extra}`, title, onclick: e => { e.preventDefault(); e.stopPropagation(); fn(e); } }, text);
  const round = (v, d = 3) => Math.round(v * 10 ** d) / 10 ** d;
  const fmt = t => `${t.toFixed(2)} s`;
  const hasAsset = p => S.assets.list().some(e => e.path === p && S.assets.state(p) !== "deleted");
  const download = (name, text) => { const a = h("a", { href: URL.createObjectURL(new Blob([text], { type: "application/json" })), download: name }); document.body.append(a); a.click(); a.remove(); };
  const askFiles = (accept, multiple) => new Promise(resolve => {
    const input = h("input", { type: "file", accept, multiple, style: { display: "none" } });
    input.addEventListener("change", () => { resolve([...input.files]); input.remove(); });
    input.addEventListener("cancel", () => { resolve([]); input.remove(); });
    document.body.append(input); input.click();
  });
  const loadImg = src => new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = () => rej(new Error("That file is not a picture this browser can open.")); im.src = src; });

  // ================= sprite sheet import: chroma key, grid, frames =================
  // files: one sheet, or several single frames (packed into a sheet). Resolves to { path, cols, rows, count, fps } or null.
  S.importSpriteSheet = async files => {
    if (!files || !files.length) return null;
    let ims;
    try { ims = await Promise.all(files.map(f => loadImg(URL.createObjectURL(f)))); } catch (e) { S.toast(e.message, "error"); return null; }
    const packed = ims.length > 1 ? FX.packFrames(ims.map(im => ({ w: im.naturalWidth, h: im.naturalHeight }))) : null;
    const src = h("canvas", { width: packed ? packed.W : ims[0].naturalWidth, height: packed ? packed.H : ims[0].naturalHeight });
    const sg = src.getContext("2d", { willReadFrequently: true });
    if (packed) ims.forEach((im, i) => sg.drawImage(im, packed.at[i].x, packed.at[i].y)); else sg.drawImage(ims[0], 0, 0);
    const original = sg.getImageData(0, 0, src.width, src.height);
    const corner = original.data, isMagenta = (i => corner[i] > 200 && corner[i + 1] < 70 && corner[i + 2] > 200)(0);
    const o = { name: S.slugify(files[0].name).replace(/-?\d+$/, "") || "sheet", key: isMagenta, color: "#ff00ff", tol: 90, soft: 60,
      cols: packed ? packed.cols : 1, rows: packed ? packed.rows : 1, count: packed ? ims.length : 1, fps: 12 };
    const out = h("canvas", { width: src.width, height: src.height }), og = out.getContext("2d");
    const process = () => {
      const img = new ImageData(new Uint8ClampedArray(original.data), src.width, src.height);
      if (o.key) { const c = o.color.replace("#", ""); FX.chromaKey(img.data, { key: [0, 2, 4].map(i => parseInt(c.slice(i, i + 2), 16)), tol: o.tol, soft: o.soft }); }
      og.putImageData(img, 0, 0);
    };
    // previews: the whole sheet on a checkerboard with the grid, and the frames playing
    const VW = 560, fit = Math.min(1, VW / src.width, 300 / src.height), view = h("canvas", { class: "fx-import-view", width: Math.round(src.width * fit), height: Math.round(src.height * fit) });
    const anim = h("canvas", { class: "fx-import-anim", width: 220, height: 160 });
    const drawView = () => {
      const g = view.getContext("2d"); g.clearRect(0, 0, view.width, view.height); g.drawImage(out, 0, 0, view.width, view.height);
      g.strokeStyle = "#f2c14e"; g.lineWidth = 1; const cw = view.width / o.cols, ch = view.height / o.rows;
      for (let i = 0; i < o.cols * o.rows; i++) { g.globalAlpha = i < o.count ? 0.9 : 0.25; g.strokeRect((i % o.cols) * cw + 0.5, Math.floor(i / o.cols) * ch + 0.5, cw - 1, ch - 1); g.fillStyle = "#f2c14e"; g.fillText(String(i + 1), (i % o.cols) * cw + 4, Math.floor(i / o.cols) * ch + 12); }
      g.globalAlpha = 1;
    };
    let frame = 0; const animTimer = setInterval(() => {
      if (!document.body.contains(anim)) return clearInterval(animTimer);
      const g = anim.getContext("2d"), n = Math.max(1, Math.min(o.count, o.cols * o.rows)), cw = out.width / o.cols, ch = out.height / o.rows, f = frame++ % n, k = Math.min(anim.width / cw, anim.height / ch);
      g.clearRect(0, 0, anim.width, anim.height); g.drawImage(out, (f % o.cols) * cw, Math.floor(f / o.cols) * ch, cw, ch, (anim.width - cw * k) / 2, (anim.height - ch * k) / 2, cw * k, ch * k);
    }, 1000 / 12);
    let t = null; const redo = () => { clearTimeout(t); t = setTimeout(() => { process(); drawView(); }, 60); };
    const ctx = { changed: () => redo(), rerender: () => {} };
    const body = h("div", { class: "fx-import" },
      h("p", { class: "muted" }, packed ? `${ims.length} frames packed into one sheet (${packed.cols} × ${packed.rows}).` : "A sheet is frames side by side or in a grid. Tell it how many columns and rows; frames are read left to right, top to bottom."),
      h("div", { class: "fx-import-previews" }, h("div", { class: "checker" }, view), h("div", { class: "checker" }, anim)),
      S.fields([{ key: "name", label: "File name (in assets/fx/)", type: "text" }, { key: "key", label: "Remove a flat background colour (chroma key)", type: "bool" },
        { key: "color", label: "Background colour", type: "text", help: "#ff00ff = magenta", show: x => x.key }, { key: "tol", label: "Tolerance", type: "int", min: 0, max: 400, show: x => x.key, help: "How close to the colour a pixel must be to vanish" },
        { key: "soft", label: "Soft edge", type: "int", min: 0, max: 300, show: x => x.key, help: "Width of the fade between gone and kept" }], o, ctx),
      S.fields([{ key: "cols", label: "Columns", type: "int", min: 1 }, { key: "rows", label: "Rows", type: "int", min: 1 }, { key: "count", label: "Frames", type: "int", min: 1, help: "Fewer than columns × rows when the last row is not full" },
        { key: "fps", label: "Frames per second", type: "int", min: 1 }], o, Object.assign({}, ctx, { changed: () => { redo(); } })));
    process(); drawView();
    const ok = await new Promise(res => S.modal("Import sprite sheet", body, [{ label: "Cancel", onclick: cl => { cl(); res(false); } }, { label: "Import", primary: true, onclick: cl => { cl(); res(true); } }]));
    clearInterval(animTimer);
    if (!ok) return null;
    process();
    let path = `assets/fx/${S.slugify(o.name)}.webp`, n = 2;
    while (hasAsset(path)) path = `assets/fx/${S.slugify(o.name)}-${n++}.webp`;
    const blob = await new Promise(res => out.toBlob(res, "image/webp", 0.95));
    S.assets.put(path, blob, { w: out.width, h: out.height, isNew: true });
    S.toast(`${path} is staged. Press Save to publish it with the effect.`, "info", 5000);
    return { path, cols: Math.max(1, o.cols), rows: Math.max(1, o.rows), count: Math.max(1, Math.min(o.count, o.cols * o.rows)), fps: Math.max(1, o.fps) };
  };
  const spriteLayerFrom = (res, taken) => {
    const L = FX.newLayer("sprite", taken);
    L.name = res.path.split("/").pop().replace(/\.[a-z]+$/, "");
    Object.assign(L.sprite, { src: res.path, cols: res.cols, rows: res.rows, count: res.count, fps: res.fps, hold: false });
    L.dur = round(FX.naturalDur(L.sprite), 3);
    return L;
  };

  S.modules.fx = {
    mount(main, app) {
      main.classList.add("three", "fx-studio");
      const list = h("aside", { class: "list" }), center = h("section", { class: "center fx-center" }), side = h("aside", { class: "inspector" });
      main.append(list, center, side);
      if (!cur()) sel.id = Object.keys(lib())[0] || null;
      let alive = true, raf = 0;
      const commit = (label, merge) => app.commit(label, merge);

      // ---------- the preview: the game itself in a frame ----------
      // The Studio and the game page only talk through messages (postMessage), so this works however the Studio is opened:
      // from the site, a local server or straight from the disk (file://, where the browser forbids reaching into the frame).
      const frame = h("iframe", { class: "fx-frame", title: "Battle preview", src: `../index.html?studio&fxstage&t=${Date.now()}` });
      const stage = { ready: false, time: 0, playing: false, seq: 0, sent: new Map(), started: Date.now() };
      const send = m => { try { frame.contentWindow.postMessage(Object.assign({ fxStudio: 1, seq: ++stage.seq }, m), "*"); } catch (e) { /* the frame is gone */ } };
      // pictures staged in the Studio (not saved yet) are sent along, once per version
      const stagedImages = d => {
        const out = {};
        for (const L of d.layers || []) for (const src of [L.sprite && L.sprite.src, L.particles && L.particles.shape === "image" && L.particles.src]) {
          const st = src && S.assets.staged.get(src);
          if (st && st.kind === "put" && st.blob && stage.sent.get(src) !== st.blob) { out[src] = st.blob; stage.sent.set(src, st.blob); }
        }
        return out;
      };
      const push = () => {
        const d = cur(); if (!stage.ready) return;
        if (!d) return send({ clear: true });
        const opt = asOpt();
        send({ images: stagedImages(d), load: opt ? FX.withOverrides(d, opt) : d, caster: pv.caster, target: pv.target, all: pv.all, loop: pv.loop, speed: pv.speed });
      };
      // "As used by": preview the effect with one ability's animation options (vfxOpt); the timeline still shows the effect as made
      const users = () => FG.characters.flatMap(ch => [["basic", ch.basic], ["ultimate", ch.ultimate], ...(ch.moves || []).map((m, i) => [`moves.${i}`, m])].filter(([, a]) => a && a.vfx === sel.id && a.vfxOpt).map(([slot, a]) => ({ key: `${ch.name}|${slot}`, label: `${ch.name}: ${a.name}`, opt: a.vfxOpt })));
      const asOpt = () => { const u = users().find(x => x.key === pv.as); return u ? u.opt : null; };
      const dur = () => { const d = cur(); if (!d) return 0; const o = asOpt(); return FX.duration(o ? FX.withOverrides(d, o) : d); };
      const proxy = {   // the preview as the rest of this module uses it; time and playing come back from the frame
        seek(t) { stage.time = Math.max(0, Math.min(dur(), t)); send({ seek: stage.time }); },
        play() { if (stage.time >= dur() - 1e-6) stage.time = 0; stage.playing = true; send({ play: true }); },
        pause() { stage.playing = false; send({ pause: true }); },
        set loop(v) { send({ loop: v }); }, set speed(v) { send({ speed: v }); },
        get time() { return stage.time; }, get playing() { return stage.playing; },
      };
      const P = () => (stage.ready ? proxy : null);
      const onMessage = e => {
        if (e.source !== frame.contentWindow || !e.data || e.data.fxStage !== 1) return;
        const m = e.data, first = m.ready && !stage.ready;
        if (m.ready) stage.ready = true;
        if (m.seq >= stage.seq) { stage.time = m.time; stage.playing = m.playing; }   // ignore reports older than the last command
        if (first) { stage.sent.clear(); push(); proxy.seek(0); proxy.play(); }
      };
      addEventListener("message", onMessage);
      frame.addEventListener("load", () => { stage.ready = false; stage.sent.clear(); stage.started = Date.now(); });
      const stepSize = () => { const L = curLayer(); return L && L.type === "sprite" && L.sprite.timing !== "fit" ? 1 / Math.max(1, L.sprite.fps || 12) : 1 / 60; };
      const transport = {
        toggle: () => { const p = P(); if (!p) return; if (p.playing) p.pause(); else p.play(); },
        restart: () => { const p = P(); if (!p) return; p.seek(0); p.play(); },
        step: dir => { const p = P(); if (!p) return; p.pause(); p.seek(round(p.time + dir * stepSize(), 4)); },
        seek: t => { const p = P(); if (!p) return; p.pause(); p.seek(t); },
      };

      // ---------- left: the library ----------
      const drawList = () => {
        S.clear(list);
        const q = sel.q.trim().toLowerCase();
        const rows = Object.entries(lib()).filter(([id, d]) => !q || id.toLowerCase().includes(q) || (d.name || "").toLowerCase().includes(q) || (d.tags || []).some(t => t.toLowerCase().includes(q)));
        const search = h("input", { class: "text", type: "search", placeholder: "Search effects…", value: sel.q, oninput: e => { sel.q = e.target.value; drawRows(); } });
        const body = h("div", { class: "list-body" });
        const drawRows = () => {
          S.clear(body);
          const q2 = sel.q.trim().toLowerCase();
          const shown = Object.entries(lib()).filter(([id, d]) => !q2 || id.toLowerCase().includes(q2) || (d.name || "").toLowerCase().includes(q2) || (d.tags || []).some(t => t.toLowerCase().includes(q2)));
          body.append(h("div", { class: "group" }, `Effects (${shown.length})`),
            ...shown.map(([id, d]) => { const probs = FX.validate(d, hasAsset).length, users = S.vfxUsers(id).length, edited = Object.keys(app.overrides.vfx || {}).some(k => k === `fx.${id}` || k.startsWith(`fx.${id}.`));
              return h("button", { class: `row-item ${sel.id === id ? "on" : ""}`, onclick: () => { sel.id = id; sel.layer = null; sel.key = null; drawAll(); push(); const p = P(); if (p) { p.seek(0); p.play(); } } },
                h("span", { class: "dot-ico" }, "✷"), h("span", { class: "names" }, h("b", null, d.name || id), h("small", null, `${(d.layers || []).length} layer${(d.layers || []).length === 1 ? "" : "s"} · ${FX.duration(d).toFixed(2)} s${users ? ` · used by ${users}` : ""}`)),
                probs ? h("span", { class: "mark bad", title: "Problems" }, "!") : null, edited ? h("span", { class: "mark edit", title: "Changed from the data files" }, "●") : null); }),
            ...(shown.length ? [] : [h("p", { class: "muted" }, "No effect matches.")]));
        };
        drawRows();
        list.append(search, h("div", { class: "fx-lib-btns" },
          h("button", { class: "btn small", onclick: newEffect }, "+ New"),
          h("button", { class: "btn small", title: "Make an effect from a sprite sheet (or from several frame images)", onclick: importSheetEffect }, "Import sheet…"),
          h("button", { class: "btn small", title: "An effect file (.fx.json); pick its pictures with it to stage them in one go", onclick: importFile }, "Import file…")), body);
        void rows;
      };
      const addEffect = (def, label) => { const id = slug(def.name || "effect", lib()); lib()[id] = def; sel.id = id; sel.layer = (def.layers[0] || {}).id || null; commit(label); drawAll(); push(); const p = P(); if (p) { p.seek(0); p.play(); } return id; };
      const newEffect = () => new Promise(resolve => {
        const o = { name: "", tpl: "slash" };
        const body = h("div", null, S.fields([{ key: "name", label: "Name", type: "text" }, { key: "tpl", label: "Start from", type: "select", options: Object.entries(FX.TEMPLATES).map(([value, t]) => ({ value, label: t.label })) }], o, { changed: () => {}, rerender: () => {} }));
        S.modal("New effect", body, [{ label: "Cancel", onclick: cl => { cl(); resolve(); } }, { label: "Create", primary: true, onclick: cl => { const name = (o.name || "").trim() || "New effect"; cl(); addEffect(FX.TEMPLATES[o.tpl].make(name), `New effect ${name}`); resolve(); } }]);
        body.querySelector("input").focus();
      });
      const importSheetEffect = async () => {
        const files = await askFiles("image/png,image/webp,image/*", true); const res = await S.importSpriteSheet(files); if (!res) return;
        const d = FX.blank(res.path.split("/").pop().replace(/\.[a-z]+$/, "").replace(/-/g, " ")); const L = spriteLayerFrom(res, []);
        d.layers.push(L); d.markers = [{ t: round(L.dur * 0.35, 2), type: "impact" }, { t: L.dur, type: "end" }];
        addEffect(d, `Import ${res.path}`);
      };
      // re-encode any picture as WebP (what the effect paths and Save expect)
      const toWebp = async file => { const im = await loadImg(URL.createObjectURL(file)); const cv = h("canvas", { width: im.naturalWidth, height: im.naturalHeight }); cv.getContext("2d").drawImage(im, 0, 0); return { blob: await new Promise(r => cv.toBlob(r, "image/webp", 0.95)), w: cv.width, h: cv.height }; };
      const importFile = async () => {
        const files = await askFiles(".json,application/json,image/png,image/webp,image/*", true); if (!files.length) return;
        const file = files.find(f => /\.json$/i.test(f.name) || f.type === "application/json"), pics = files.filter(f => f !== file);
        if (!file) return S.toast("Pick the effect file (.fx.json), with its pictures if it has new ones.", "error");
        let data; try { data = JSON.parse(await file.text()); } catch (e) { return S.toast("That file is not valid JSON.", "error"); }
        const def = data && (data.format === "floofquest-fx" || data.format === "floofgens-fx") ? data.effect : data;   // (floofgens-fx: files exported before the rename)
        if (!def || !Array.isArray(def.layers)) return S.toast("That file is not an effect exported from the VFX Studio.", "error");
        // pictures picked with it go where the effect expects them: matched by file name (tidal-slash.png -> assets/fx/tidal-slash.webp)
        const srcs = new Set(); for (const L of def.layers) for (const src of [L.sprite && L.sprite.src, L.particles && L.particles.src]) if (src) srcs.add(src);
        const base = p => p.split("/").pop().replace(/\.[a-z0-9]+$/i, "").toLowerCase(), placed = [];
        for (const pic of pics) {
          const target = [...srcs].find(src => base(src) === base(pic.name) || base(src) === S.slugify(pic.name));
          if (!target) { S.toast(`${pic.name}: no layer of this effect uses a picture of that name.`, "error", 6000); continue; }
          try { const r = await toWebp(pic); S.assets.put(target, r.blob, { w: r.w, h: r.h, isNew: !hasAsset(target) }); placed.push(target); } catch (e) { S.toast(`${pic.name}: ${e.message}`, "error"); }
        }
        if (placed.length) S.toast(`${placed.length} picture${placed.length === 1 ? "" : "s"} staged: ${placed.join(", ")}. Press Save to publish them with the effect.`, "info", 6000);
        const probs = FX.validate(def, hasAsset);
        addEffect(FX.migrate(def), `Import ${def.name || file.name}`);
        if (probs.length) S.toast(`Imported, with ${probs.length} problem${probs.length === 1 ? "" : "s"} (see the list under the timeline).`, "info", 5000);
      };
      const duplicate = async () => { const d = cur(); const name = await S.prompt("Duplicate", "Name of the copy", `${d.name} copy`); if (!name) return; addEffect(Object.assign(S.copy(d), { name }), `Duplicate ${d.name}`); };
      const exportFx = () => { const d = cur(); download(`${sel.id}.fx.json`, JSON.stringify({ format: "floofquest-fx", v: FG.FX_VERSION, id: sel.id, effect: d }, null, 1)); };
      const remove = async () => {
        const d = cur(), users = S.vfxUsers(sel.id);
        if (!await S.confirm("Delete", `Delete “${d.name}”?${users.length ? ` ${users.length} abilit${users.length === 1 ? "y uses" : "ies use"} it and will fall back to the default look.` : ""} You can undo it until you close the page.`, "Delete", true)) return;
        delete lib()[sel.id]; commit(`Delete ${d.name}`); sel.id = Object.keys(lib())[0] || null; sel.layer = null; drawAll(); push();
      };

      // ---------- centre: preview, transport, timeline ----------
      const clock = h("span", { class: "fx-clock" }, "0.00 s");
      const playBtn = h("button", { class: "btn primary fx-play", title: "Play / pause (Space)", onclick: transport.toggle }, "▶");
      const cardOptions = () => [["ally0", "Ally 1"], ["ally1", "Ally 2"], ["ally2", "Ally 3"], ["enemy0", "Enemy A"], ["enemy1", "Enemy B"], ["enemy2", "Enemy C"]];
      const selectOf = (key, opts) => h("select", { class: "sel", onchange: e => { pv[key] = e.target.value; push(); } }, opts.map(([v, t]) => h("option", { value: v, selected: pv[key] === v }, t)));
      const stageNote = h("div", { class: "fx-stage-note", hidden: true }, h("b", null, "The battle preview has not started."),
        h("p", null, "The game page inside this window did not answer. Reload the Studio (Ctrl+R). If it keeps happening, open the game itself in another tab to see whether it loads, and tell us what the browser console (F12) says."));
      const asBox = h("span", { class: "fx-as" });
      const drawAs = () => {
        S.clear(asBox); const list = users(); if (!list.some(x => x.key === pv.as)) pv.as = "";
        if (!list.length) return;
        asBox.append(h("label", { class: "stack inline", title: "Preview with the animation options an ability gives this effect (preview only: the timeline shows the effect as made)" }, h("span", null, "As used by"),
          h("select", { class: "sel", onchange: e => { pv.as = e.target.value; push(); } }, h("option", { value: "" }, "(as made)"), list.map(u => h("option", { value: u.key, selected: pv.as === u.key }, u.label)))));
      };
      const previewBox = () => h("div", { class: "fx-preview" }, h("div", { class: "fx-frame-wrap" }, frame, stageNote),
        h("div", { class: "fx-transport" },
          h("button", { class: "btn small", title: "Back to the start (Home)", onclick: transport.restart }, "⏮"),
          h("button", { class: "btn small", title: "One frame back (←)", onclick: () => transport.step(-1) }, "◀ |"), playBtn,
          h("button", { class: "btn small", title: "One frame on (→)", onclick: () => transport.step(1) }, "| ▶"), clock,
          h("label", { class: "chk-row" }, h("input", { type: "checkbox", checked: pv.loop, onchange: e => { pv.loop = e.target.checked; const p = P(); if (p) p.loop = pv.loop; } }), " Loop"),
          h("div", { class: "seg small", title: "Preview speed" }, [[0.1, "0.1×"], [0.25, "0.25×"], [0.5, "0.5×"], [1, "1×"]].map(([v, t]) => h("button", { class: pv.speed === v ? "on" : "", onclick: e => { pv.speed = v; const p = P(); if (p) p.speed = v; e.target.parentNode.querySelectorAll("button").forEach(b => b.classList.toggle("on", b === e.target)); } }, t))),
          h("span", { class: "grow" }),
          h("label", { class: "stack inline" }, h("span", null, "Caster"), selectOf("caster", cardOptions())),
          h("label", { class: "stack inline" }, h("span", null, "Target"), selectOf("target", cardOptions())),
          h("label", { class: "chk-row", title: "Play it as an area attack: every card on the target's side is a target" }, h("input", { type: "checkbox", checked: pv.all, onchange: e => { pv.all = e.target.checked; push(); } }), " Whole row"), asBox));

      // the timeline: ruler (scrub, markers), one lane per layer (move / resize), playhead
      const tl = { el: h("div", { class: "fxt" }), total: 1 };
      const xOf = t => `${(t / tl.total) * 100}%`;
      const tAt = (lane, e) => { const r = lane.getBoundingClientRect(); return Math.max(0, Math.min(tl.total, (e.clientX - r.left) / r.width * tl.total)); };
      const snap = (t, e) => (e && e.shiftKey ? round(t, 3) : Math.round(t * 100) / 100);
      // keyframe tracks of the selected layer: one lane per keyed property. Drag a key to move it, double-click a lane to add one, right-click removes.
      const trackKeys = L => Object.keys(FX.TRACKS).filter(k => L.keys && L.keys[k] && L.keys[k].length);
      const sampleNow = (L, track, lt) => FX.sample(L.keys && L.keys[track], lt, FX.TRACKS[track].def);
      const addKey = (L, track, lt, label) => {
        L.keys = L.keys || {}; const list = L.keys[track] = L.keys[track] || [];
        lt = round(Math.max(0, Math.min(L.dur || 0, lt)), 3);
        const v = round(sampleNow(L, track, lt), 3), same = list.findIndex(k => Math.abs(k[0] - lt) < 0.0005);
        if (same >= 0) list[same][1] = v; else list.push([lt, v]);
        list.sort((a, b) => a[0] - b[0]); sel.key = { track, i: list.findIndex(k => Math.abs(k[0] - lt) < 0.0005) };
        commit(label || `${L.name}: add ${FX.TRACKS[track].label} key`); drawSide(); drawCenterParts();
      };
      const removeKey = (L, track, i) => { L.keys[track].splice(i, 1); if (!L.keys[track].length) delete L.keys[track]; if (!Object.keys(L.keys).length) delete L.keys; sel.key = null; commit(`${L.name}: remove key`); drawSide(); drawCenterParts(); };
      const keyRows = (d, L) => {
        const rows = trackKeys(L).map(track => {
          const list = L.keys[track], lane = h("div", { class: "fxt-lane fxt-keys", title: "Double-click to add a key here" });
          lane.append(h("div", { class: "fxt-span", style: { left: xOf(L.start || 0), width: xOf(L.dur || 0) } }));
          list.forEach((k, i) => {
            const on = sel.key && sel.key.track === track && sel.key.i === i;
            const dia = h("i", { class: `fxt-key ${k[2] || "linear"} ${on ? "on" : ""}`, style: { left: xOf((L.start || 0) + k[0]) }, title: `${FX.TRACKS[track].label} ${k[1]} at ${fmt(k[0])} of the layer (${FX.EASE_LABELS[k[2] || "linear"]}). Drag to move; right-click removes.` });
            dia.addEventListener("pointerdown", e => {
              e.stopPropagation(); if (e.button !== 0) return;
              sel.key = { track, i }; lane.querySelectorAll(".fxt-key").forEach(x => x.classList.toggle("on", x === dia)); transport.seek((L.start || 0) + k[0]);
              dia.setPointerCapture(e.pointerId); let movedIt = false;
              const mv = ev => { movedIt = true; k[0] = Math.max(0, Math.min(L.dur || 0, snap(tAt(lane, ev) - (L.start || 0), ev))); dia.style.left = xOf((L.start || 0) + k[0]); push(); transport.seek((L.start || 0) + k[0]); };
              const up = () => { dia.removeEventListener("pointermove", mv); dia.removeEventListener("pointerup", up); if (movedIt) { k[0] = round(k[0], 3); list.sort((a, b) => a[0] - b[0]); sel.key = { track, i: list.indexOf(k) }; commit(`${L.name}: move key`); drawCenterParts(); } drawSide(); };
              dia.addEventListener("pointermove", mv); dia.addEventListener("pointerup", up);
            });
            dia.addEventListener("contextmenu", e => { e.preventDefault(); e.stopPropagation(); removeKey(L, track, i); });
            lane.append(dia);
          });
          lane.addEventListener("dblclick", e => addKey(L, track, tAt(lane, e) - (L.start || 0)));
          return h("div", { class: "fxt-row fxt-sub" }, h("div", { class: "fxt-name" }, h("small", null, `◆ ${FX.TRACKS[track].label}`)), lane);
        });
        const free = Object.keys(FX.TRACKS).filter(k => !trackKeys(L).includes(k));
        const adder = h("select", { class: "sel small", title: "Animate a property: adds a key at the playhead", onchange: e => { const tr = e.target.value; if (!tr) return; const p = P(); addKey(L, tr, (p ? p.time : 0) - (L.start || 0)); } },
          h("option", { value: "" }, "+ Animate…"), free.map(k => h("option", { value: k }, FX.TRACKS[k].label)));
        rows.push(h("div", { class: "fxt-row fxt-sub" }, h("div", { class: "fxt-name" }, adder), h("div", { class: "fxt-lane fxt-keys empty" })));
        return rows;
      };
      // ---------- drawn shapes: poses on the timeline, and the drawing pad ----------
      const shapesOf = L => (L && L.shape && L.shape.shapes) || [];
      const curShape = L => { const list = shapesOf(L); if (sel.shape >= list.length) sel.shape = Math.max(0, list.length - 1); return list[sel.shape]; };
      const layerTime = L => { const p = P(); return Math.max(0, Math.min(L.dur || 0, round((p ? p.time : 0) - (L.start || 0), 3))); };
      const cleanPts = pts => pts.map(q => (q[2] ? [round(q[0], 1), round(q[1], 1), 1] : [round(q[0], 1), round(q[1], 1)]));
      // the pose being edited at local time lt: the one there, or a new one made from what shows at that moment
      const poseHere = (sh, lt) => {
        sh.poses = sh.poses || [];
        let i = sh.poses.findIndex(p => Math.abs(p.t - lt) < 0.004);
        if (i < 0) { const now = FX.poseAt(sh, lt), np = { t: round(lt, 3), pts: cleanPts(now.pts) }; if (sh.role === "line") np.w = round(now.w, 1); sh.poses.push(np); sh.poses.sort((a, b) => a.t - b.t); i = sh.poses.indexOf(np); }
        return sh.poses[i];
      };
      const poseRows = (d, L) => shapesOf(L).map((sh, si) => {
        const lane = h("div", { class: "fxt-lane fxt-keys", title: "Poses of this shape. Drag one to retime it, double-click to add one here, right-click removes." });
        lane.append(h("div", { class: "fxt-span", style: { left: xOf(L.start || 0), width: xOf(L.dur || 0) } }));
        (sh.poses || []).forEach(pose => {
          const dia = h("i", { class: `fxt-key pose ${pose.ease || "linear"} ${sel.shape === si ? "" : "dim"}`, style: { left: xOf((L.start || 0) + pose.t) }, title: `Pose at ${fmt(pose.t)} of the layer (${FX.EASE_LABELS[pose.ease || "linear"]} into it)` });
          dia.addEventListener("pointerdown", e => {
            e.stopPropagation(); if (e.button !== 0) return;
            sel.shape = si; transport.seek((L.start || 0) + pose.t); dia.setPointerCapture(e.pointerId); let movedIt = false;
            const mv = ev => { movedIt = true; pose.t = Math.max(0, Math.min(L.dur || 0, snap(tAt(lane, ev) - (L.start || 0), ev))); dia.style.left = xOf((L.start || 0) + pose.t); push(); transport.seek((L.start || 0) + pose.t); };
            const up = () => { dia.removeEventListener("pointermove", mv); dia.removeEventListener("pointerup", up); if (movedIt) { pose.t = round(pose.t, 3); sh.poses.sort((a, b) => a.t - b.t); commit(`${L.name}: retime pose`); } drawCenterParts(); drawSide(); };
            dia.addEventListener("pointermove", mv); dia.addEventListener("pointerup", up);
          });
          dia.addEventListener("contextmenu", e => { e.preventDefault(); e.stopPropagation(); if (sh.poses.length < 2) return S.toast("A shape needs at least one pose.", "info"); sh.poses.splice(sh.poses.indexOf(pose), 1); commit(`${L.name}: remove pose`); drawCenterParts(); drawSide(); });
          lane.append(dia);
        });
        lane.addEventListener("dblclick", e => { sel.shape = si; const lt = Math.max(0, Math.min(L.dur || 0, round(tAt(lane, e) - (L.start || 0), 3))); poseHere(sh, lt); commit(`${L.name}: add pose`); transport.seek((L.start || 0) + lt); drawCenterParts(); drawSide(); });
        return h("div", { class: `fxt-row fxt-sub ${sel.shape === si ? "on" : ""}` }, h("div", { class: "fxt-name", onclick: () => { sel.shape = si; drawCenterParts(); drawSide(); } },
          h("i", { class: "fx-swatch", style: { background: sh.color || FX.SHAPE_ROLES[sh.role || "base"].color } }), h("small", null, sh.name || sh.role)), lane);
      });

      // the drawing pad: the selected shape layer in its own space (board px, y down), at the playhead's moment
      const padBox = h("div", { class: "fx-pad", hidden: true });
      const SVG = (tag, attrs = {}) => { const el = document.createElementNS("http://www.w3.org/2000/svg", tag); for (const [k, v] of Object.entries(attrs)) if (v !== undefined && v !== null) el.setAttribute(k, v); return el; };
      let padSvg = null, padLayerG = null, padT = -1;
      const toPad = (e) => { const pt = padSvg.createSVGPoint(); pt.x = e.clientX; pt.y = e.clientY; const r = pt.matrixTransform(padSvg.getScreenCTM().inverse()); return [r.x, r.y]; };
      const drawPadShapes = () => {
        const L = curLayer(); if (!padSvg || !L || L.type !== "shape") return;
        const lt = layerTime(L), sh = curShape(L); padT = lt;
        while (padLayerG.firstChild) padLayerG.firstChild.remove();
        shapesOf(L).forEach((x, si) => {
          if (x.hidden) return;
          const path = SVG("path", { d: FX.pathToSvg(FX.shapePath(x, FX.poseAt(x, lt))), fill: x.color || FX.SHAPE_ROLES[x.role || "base"].color, class: `pad-shape ${si === sel.shape ? "on" : ""}` });
          path.addEventListener("pointerdown", e => { if (e.button !== 0) return; e.stopPropagation(); if (si !== sel.shape) { sel.shape = si; sel.pt = -1; drawSide(); drawTimeline(); return; } dragShape(e); });
          padLayerG.append(path);
        });
        if (!sh) return;
        // onion skin: the poses before and after this moment, as outlines
        const before = (sh.poses || []).filter(p => p.t < lt - 0.004).pop(), after = (sh.poses || []).find(p => p.t > lt + 0.004);
        for (const [pose, cls] of [[before, "onion prev"], [after, "onion next"]]) if (pose) padLayerG.append(SVG("path", { d: FX.pathToSvg(FX.shapePath(sh, { pts: pose.pts, w: pose.w ?? sh.width ?? 10 })), class: `pad-${cls.replace(" ", " pad-")}` }));
        const now = FX.poseAt(sh, lt), exact = (sh.poses || []).some(p => Math.abs(p.t - lt) < 0.004);
        if (sh.role === "line") padLayerG.append(SVG("polyline", { points: now.pts.map(q => q.join(",")).join(" "), class: "pad-spine" }));
        now.pts.forEach((q, j) => {
          const hnd = q[2] ? SVG("rect", { x: q[0] - 3.5, y: q[1] - 3.5, width: 7, height: 7, class: `pad-pt ${j === sel.pt ? "on" : ""} ${exact ? "" : "between"}` }) : SVG("circle", { cx: q[0], cy: q[1], r: 4, class: `pad-pt ${j === sel.pt ? "on" : ""} ${exact ? "" : "between"}` });
          hnd.addEventListener("pointerdown", e => { e.stopPropagation(); if (e.button !== 0) return; if (e.shiftKey) return toggleSharp(j); dragPoint(e, j); });
          hnd.addEventListener("contextmenu", e => { e.preventDefault(); e.stopPropagation(); removePoint(j); });
          padLayerG.append(hnd);
        });
      };
      const padDrag = (e, onMove, label) => {
        const L = curLayer(), sh = curShape(L), pose = poseHere(sh, layerTime(L)), start = toPad(e), orig = pose.pts.map(q => q.slice());
        padSvg.setPointerCapture(e.pointerId);
        const mv = ev => { const [x, y] = toPad(ev); onMove(pose, orig, x - start[0], y - start[1], ev); push(); drawPadShapes(); };
        const up = () => { padSvg.removeEventListener("pointermove", mv); padSvg.removeEventListener("pointerup", up); pose.pts = cleanPts(pose.pts); commit(`${L.name}: ${label}`); drawPadShapes(); drawTimeline(); drawSide(); };
        padSvg.addEventListener("pointermove", mv); padSvg.addEventListener("pointerup", up);
      };
      const dragPoint = (e, j) => { sel.pt = j; padDrag(e, (pose, orig, dx, dy, ev) => { const g = ev.altKey ? 1 : 0.5; pose.pts[j] = [Math.round((orig[j][0] + dx) / g) * g, Math.round((orig[j][1] + dy) / g) * g, orig[j][2]]; if (!pose.pts[j][2]) pose.pts[j].length = 2; }, "move a point"); };
      const dragShape = e => padDrag(e, (pose, orig, dx, dy) => { pose.pts = orig.map(q => [q[0] + dx, q[1] + dy, q[2]]); }, "move the shape");
      const everyPose = (fn, label) => { const L = curLayer(), sh = curShape(L); if (!sh) return; (sh.poses || []).forEach(fn); commit(`${L.name}: ${label}`); push(); drawPadShapes(); drawSide(); };
      const toggleSharp = j => everyPose(p => { const q = p.pts[j]; if (q) p.pts[j] = q[2] ? [q[0], q[1]] : [q[0], q[1], 1]; }, "corner");
      const removePoint = j => { const sh = curShape(curLayer()); if (!sh || (sh.poses[0].pts.length <= (sh.role === "line" ? 2 : 3))) return S.toast("A shape needs at least " + (sh && sh.role === "line" ? "2" : "3") + " points.", "info"); sel.pt = -1; everyPose(p => p.pts.splice(j, 1), "remove a point"); };
      const insertPoint = e => {   // double-click: a new point on the nearest edge, in every pose (so they keep matching)
        const L = curLayer(), sh = curShape(L); if (!sh) return;
        const [x, y] = toPad(e), lt = layerTime(L), now = FX.poseAt(sh, lt).pts, closed = sh.role !== "line", n = now.length;
        let best = 0, bd = Infinity;
        for (let i = 0; i < (closed ? n : n - 1); i++) { const a = now[i], b = now[(i + 1) % n], dx = b[0] - a[0], dy = b[1] - a[1], u = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / ((dx * dx + dy * dy) || 1))), d = Math.hypot(a[0] + dx * u - x, a[1] + dy * u - y); if (d < bd) { bd = d; best = i; } }
        const exact = (sh.poses || []).find(p => Math.abs(p.t - lt) < 0.004);
        sh.poses.forEach(p => { const a = p.pts[best], b = p.pts[(best + 1) % p.pts.length] || a; p.pts.splice(best + 1, 0, p === exact ? [round(x, 1), round(y, 1)] : [round((a[0] + b[0]) / 2, 1), round((a[1] + b[1]) / 2, 1)]); });
        sel.pt = best + 1; commit(`${L.name}: add a point`); push(); drawPadShapes(); drawSide();
      };
      const drawPad = () => {
        const L = curLayer(); padBox.hidden = !(L && L.type === "shape"); if (padBox.hidden) { padSvg = null; return; }
        S.clear(padBox);
        const sh = curShape(L), lt = layerTime(L), z = pv.zoom, W = 340 / z, H = 220 / z;
        padSvg = SVG("svg", { class: "fx-pad-svg", viewBox: `${-W / 2} ${-H / 2} ${W} ${H}`, preserveAspectRatio: "xMidYMid meet" });
        const grid = SVG("g", { class: "pad-grid" });
        for (let v = -400; v <= 400; v += 20) { grid.append(SVG("line", { x1: v, y1: -400, x2: v, y2: 400, class: v === 0 ? "axis" : "" })); grid.append(SVG("line", { x1: -400, y1: v, x2: 400, y2: v, class: v === 0 ? "axis" : "" })); }
        padSvg.append(grid);
        const a = L.anchor || {};
        if (["target", "each", "caster", "between"].includes(a.at || "target")) padSvg.append(SVG("rect", { x: -(a.ox || 0) - 55.7, y: -(a.oy || 0) - 73.3, width: 111.4, height: 146.6, rx: 4, class: "pad-card" }));
        padLayerG = SVG("g"); padSvg.append(padLayerG);
        padSvg.addEventListener("dblclick", insertPoint);
        const roleSel = h("select", { class: "sel small", title: "Role of the new shape" }, Object.entries(FX.SHAPE_ROLES).map(([v, r]) => h("option", { value: v }, r.label.replace(/ \(.*/, ""))));
        const addSel = h("select", { class: "sel small", onchange: e => { const k = e.target.value; if (!k) return; const role = k === "brush" ? "line" : roleSel.value === "line" ? "base" : roleSel.value, x = FX.SHAPE_PRESETS[k].make(role); x.id = FX.uid(shapesOf(L).map(y => y.id)); L.shape = L.shape || { shapes: [] }; L.shape.shapes.push(x); sel.shape = L.shape.shapes.length - 1; commit(`${L.name}: add ${x.name}`); push(); drawSide(); drawCenterParts(); } },
          h("option", { value: "" }, "+ Add a shape…"), Object.entries(FX.SHAPE_PRESETS).map(([k, v]) => h("option", { value: k }, v.label)));
        const chips = shapesOf(L).map((x, si) => h("button", { class: `chip ${si === sel.shape ? "on" : ""} ${x.hidden ? "off" : ""}`, title: FX.SHAPE_ROLES[x.role || "base"].label, onclick: () => { sel.shape = si; sel.pt = -1; drawSide(); drawCenterParts(); } }, h("i", { class: "fx-swatch", style: { background: x.color || FX.SHAPE_ROLES[x.role || "base"].color } }), x.name || x.role));
        const list = shapesOf(L), i = sel.shape;
        const ops = sh ? [iconBtn(sh.hidden ? "◌" : "◉", "Hide / show this shape", () => { if (sh.hidden) delete sh.hidden; else sh.hidden = true; commit(`${L.name}: hide / show shape`); push(); drawSide(); }),
          iconBtn("↑", "Draw it above the next shape", () => { if (i < list.length - 1) { [list[i], list[i + 1]] = [list[i + 1], list[i]]; sel.shape = i + 1; commit(`${L.name}: reorder shapes`); push(); drawSide(); drawCenterParts(); } }),
          iconBtn("↓", "Draw it below", () => { if (i > 0) { [list[i], list[i - 1]] = [list[i - 1], list[i]]; sel.shape = i - 1; commit(`${L.name}: reorder shapes`); push(); drawSide(); drawCenterParts(); } }),
          iconBtn("⧉", "Duplicate this shape", () => { const c2 = Object.assign(S.copy(sh), { id: FX.uid(list.map(y => y.id)), name: `${sh.name} copy` }); list.splice(i + 1, 0, c2); sel.shape = i + 1; commit(`${L.name}: duplicate shape`); push(); drawSide(); drawCenterParts(); }),
          iconBtn("✕", "Delete this shape", () => { list.splice(i, 1); sel.shape = Math.max(0, i - 1); commit(`${L.name}: delete shape`); push(); drawSide(); drawCenterParts(); }, "danger")] : [];
        const exact = sh && (sh.poses || []).some(p => Math.abs(p.t - lt) < 0.004);
        padBox.append(h("div", { class: "fx-pad-head" }, h("b", null, "Draw"), h("div", { class: "chips" }, chips), ...ops, h("span", { class: "grow" }), roleSel, addSel,
            h("div", { class: "seg small", title: "Zoom" }, [[0.5, "½×"], [1, "1×"], [2, "2×"], [3, "3×"]].map(([v, t]) => h("button", { class: pv.zoom === v ? "on" : "", onclick: () => { pv.zoom = v; drawPad(); } }, t)))),
          padSvg,
          h("div", { class: "fx-pad-foot" }, h("span", { class: "muted" }, sh ? `${fmt(lt)} into the layer · ${exact ? "on a pose: edits change it" : "between poses: an edit adds a pose here"}` : "No shape: add one."),
            h("span", { class: "grow" }), sh ? h("button", { class: "btn small", title: "A pose for every shape at this moment (holds the drawing here)", onclick: () => { shapesOf(L).forEach(x => poseHere(x, lt)); commit(`${L.name}: pose all shapes`); drawCenterParts(); drawSide(); } }, "Pose all shapes here") : null),
          h("p", { class: "muted fx-pad-help" }, "Drag a point, or drag inside the selected shape to move it (Alt: finer steps). Double-click an edge to add a point; right-click a point to remove it; Shift+click for a sharp corner. Dashed outlines: the poses before (red) and after (green). Shapes are drawn bottom to top in the order of the chips."));
        drawPadShapes();
      };
      const drawTimeline = () => {
        const d = cur(); S.clear(tl.el); if (!d) return;
        const dur = FX.duration(d); tl.total = Math.max(0.6, Math.ceil(dur * 1.25 * 4) / 4);
        const ruler = h("div", { class: "fxt-lane fxt-ruler", title: "Drag to scrub. Double-click to add a marker." });
        for (let i = 0, step = tl.total > 2 ? 0.25 : 0.1; i * step <= tl.total + 1e-9; i++) { const t = i * step, major = Math.abs(t * 2 - Math.round(t * 2)) < 1e-6 || tl.total <= 1.2; ruler.append(h("i", { class: `tick ${major ? "major" : ""}`, style: { left: xOf(t) } }, major ? h("span", null, `${round(t, 2)}`) : null)); }
        ruler.append(h("div", { class: "fxt-end", style: { left: xOf(dur) }, title: `Ends at ${fmt(dur)}` }));
        (d.markers || []).forEach((m, i) => {
          const flag = h("div", { class: `fxt-marker ${m.type}`, style: { left: xOf(m.t) }, title: `${FX.MARKERS[m.type] || m.type} at ${fmt(m.t)} (drag; right-click removes)` }, h("span", null, m.type === "impact" ? "✸" : m.type === "sound" ? "♪" : m.type === "number" ? "#" : m.type === "hitstop" ? "⏸" : "⚑"));
          flag.addEventListener("pointerdown", e => { e.stopPropagation(); flag.setPointerCapture(e.pointerId); const mv = ev => { m.t = snap(tAt(ruler, ev), ev); flag.style.left = xOf(m.t); push(); }; const up = () => { flag.removeEventListener("pointermove", mv); flag.removeEventListener("pointerup", up); m.t = round(m.t, 3); d.markers.sort((a, b) => a.t - b.t); commit(`${d.name}: move ${m.type} marker`); drawCenterParts(); }; flag.addEventListener("pointermove", mv); flag.addEventListener("pointerup", up); });
          flag.addEventListener("contextmenu", e => { e.preventDefault(); d.markers.splice(i, 1); commit(`${d.name}: remove marker`); drawCenterParts(); });
          ruler.append(flag);
        });
        ruler.addEventListener("pointerdown", e => { ruler.setPointerCapture(e.pointerId); transport.seek(tAt(ruler, e)); const mv = ev => transport.seek(tAt(ruler, ev)); const up = () => { ruler.removeEventListener("pointermove", mv); ruler.removeEventListener("pointerup", up); }; ruler.addEventListener("pointermove", mv); ruler.addEventListener("pointerup", up); });
        ruler.addEventListener("dblclick", e => { d.markers = d.markers || []; d.markers.push({ t: snap(tAt(ruler, e), e), type: "impact" }); d.markers.sort((a, b) => a.t - b.t); commit(`${d.name}: add marker`); drawCenterParts(); });
        const head = h("div", { class: "fxt-row fxt-head" }, h("div", { class: "fxt-name" }, h("b", null, "Time"), h("small", { class: "muted" }, " s")), ruler);
        const rows = d.layers.slice().reverse().map(L => {
          const bar = h("div", { class: `fxt-bar ${L.type}`, style: { left: xOf(L.start || 0), width: xOf(L.dur || 0) } }, h("i", { class: "grip l" }), h("span", null, L.name || L.type), h("i", { class: "grip r" }));
          if (L.type === "sprite" && L.sprite) { const n = FX.frameList(L.sprite).length; for (let f = 1; f < n; f++) { const ft = FX.frameTime(L.sprite, f, L.dur); if (ft < L.dur) bar.append(h("i", { class: "fxt-frame", style: { left: `${ft / L.dur * 100}%` } })); } }
          const lane = h("div", { class: "fxt-lane" }, bar);
          bar.addEventListener("pointerdown", e => {
            e.stopPropagation(); const was = sel.layer; sel.layer = L.id; if (was !== L.id) sel.key = null; drawSide(); markRows();
            const mode = e.target.classList.contains("l") ? "l" : e.target.classList.contains("r") ? "r" : "move", t0 = tAt(lane, e), s0 = L.start || 0, d0 = L.dur || 0;
            bar.setPointerCapture(e.pointerId);
            const mv = ev => { const dt = tAt(lane, ev) - t0;
              if (mode === "move") L.start = Math.max(0, snap(s0 + dt, ev));
              else if (mode === "r") L.dur = Math.max(0.02, snap(d0 + dt, ev));
              else { const ns = Math.max(0, Math.min(s0 + d0 - 0.02, snap(s0 + dt, ev))); L.dur = round(s0 + d0 - ns, 3); L.start = ns; }
              bar.style.left = xOf(L.start); bar.style.width = xOf(L.dur); push(); };
            const up = () => { bar.removeEventListener("pointermove", mv); bar.removeEventListener("pointerup", up); L.start = round(L.start, 3); L.dur = round(L.dur, 3); if (L.start !== s0 || L.dur !== d0) commit(`${L.name}: timing`); drawCenterParts(); drawSide(); };
            bar.addEventListener("pointermove", mv); bar.addEventListener("pointerup", up);
          });
          const eye = iconBtn(L.hidden ? "◌" : "◉", L.hidden ? "Hidden: show it" : "Hide it (preview and game)", () => { L.hidden = !L.hidden || undefined; if (!L.hidden) delete L.hidden; commit(`${L.name}: ${L.hidden ? "hide" : "show"}`); drawAll(); });
          const row = h("div", { class: `fxt-row ${L.hidden ? "off" : ""}`, "data-id": L.id }, h("div", { class: "fxt-name", onclick: () => { sel.layer = L.id; sel.key = null; drawAll(); } }, eye, h("span", null, L.name || L.type)), lane);
          return L.id === sel.layer ? [row, ...(L.type === "shape" ? poseRows(d, L) : []), ...keyRows(d, L)] : [row];
        }).flat();
        const playhead = h("div", { class: "fxt-playhead" });
        const lanes = h("div", { class: "fxt-body" }, head, ...rows, h("div", { class: "fxt-ph-holder" }, playhead));
        tl.playhead = playhead;
        tl.el.append(lanes, ...(d.layers.length ? [] : [h("p", { class: "muted fxt-empty" }, "No layers yet: add one on the right (or import a sprite sheet).")]));
        markRows();
      };
      const markRows = () => tl.el.querySelectorAll(".fxt-row[data-id]").forEach(r => r.classList.toggle("on", r.dataset.id === sel.layer));
      const probsBox = h("div", { class: "fx-probs" });
      const drawProbs = () => { S.clear(probsBox); const d = cur(); if (!d) return; const p = FX.validate(d, hasAsset); if (p.length) probsBox.append(h("ul", { class: "problems" }, p.map(x => h("li", null, x)))); };
      const drawCenterParts = () => { drawTimeline(); drawProbs(); drawList(); drawPad(); };
      // the preview is built once: putting an iframe back into the page would reload the game
      const headBox = h("div"), emptyNote = h("p", { class: "empty-note" }, "No effect yet. Make one on the left, or import a sprite sheet.");
      let previewEl = null;
      const drawCenter = () => {
        if (!previewEl) { previewEl = previewBox(); center.append(headBox, emptyNote, previewEl, h("div", { class: "fx-tl-wrap" }, tl.el), padBox, probsBox); }
        const d = cur();
        S.clear(headBox); emptyNote.hidden = !!d; previewEl.hidden = !d; tl.el.parentNode.hidden = !d;
        if (!d) { drawProbs(); return; }
        headBox.append(h("header", { class: "ed-head" }, h("div", null, h("h2", null, d.name), h("small", { class: "muted" }, `fx: ${sel.id} · format v${d.v || 1}`)), h("span", { class: "grow" }),
          h("button", { class: "btn small", onclick: duplicate }, "Duplicate"), h("button", { class: "btn small", onclick: exportFx, title: "Download this effect as a file (.fx.json); its pictures stay in assets/fx/" }, "Export"), h("button", { class: "btn small danger", onclick: remove }, "Delete")));
        drawTimeline(); drawProbs(); drawPad(); drawAs();
      };

      // ---------- right: layers and the inspector ----------
      const fctx = (label, rerender) => ({ where: label, changed: (l, m) => { commit(l, m); }, rerender: rerender || (() => drawSide()) });
      const frameStrip = L => {
        const sp = L.sprite, strip = h("div", { class: "fx-frames" });
        if (!sp.src) return strip;
        loadImg(S.assets.url(sp.src)).then(im => {
          FX.frameList(sp).forEach((f, pos) => {
            const c = FX.cellRect(sp, f, im.naturalWidth, im.naturalHeight), k = Math.min(64 / c.w, 44 / c.h), cv = h("canvas", { width: 64, height: 44, title: `Frame ${f + 1} (jump to it)` });
            cv.getContext("2d").drawImage(im, c.x, c.y, c.w, c.h, (64 - c.w * k) / 2, (44 - c.h * k) / 2, c.w * k, c.h * k);
            strip.append(h("button", { class: "fx-frame-btn", onclick: () => transport.seek((L.start || 0) + FX.frameTime(sp, pos, L.dur) + 1e-4) }, cv, h("small", null, String(f + 1))));
          });
        }).catch(() => strip.append(h("p", { class: "muted" }, "The picture could not be loaded.")));
        return strip;
      };
      const keyInspector = L => {   // the keys of every animated property, editable as numbers
        const tracks = trackKeys(L), c = fctx(L.name, () => { drawSide(); drawCenterParts(); });
        const body = h("div", null, h("p", { class: "muted" }, "Keys animate a property over the layer's life. Time is from the layer's start. Position keys add to the offset; scale, stretch and opacity keys multiply. The ease is how the value travels into that key: “Stepped” jumps, for frame-by-frame timing."));
        for (const track of tracks) {
          const list = L.keys[track];
          body.append(h("div", { class: "fld-label" }, FX.TRACKS[track].label),
            ...list.map((k, i) => {
              const o = { t: k[0], v: k[1], e: k[2] || "linear" }, on = sel.key && sel.key.track === track && sel.key.i === i;
              const kc = Object.assign({}, c, { changed: (l, m) => { k[0] = Math.max(0, Math.min(L.dur || 0, o.t ?? 0)); k[1] = o.v ?? FX.TRACKS[track].def; if (o.e && o.e !== "linear") k[2] = o.e; else k.length = 2; commit(l, m); } });
              return h("div", { class: `fx-key-row ${on ? "on" : ""}` }, S.fields([{ key: "t", label: "At", type: "number", unit: "s", min: 0, step: 0.01 }, { key: "v", label: "Value", type: "number", unit: FX.TRACKS[track].unit, step: track === "rot" || track === "x" || track === "y" ? 1 : 0.05 },
                { key: "e", label: "Ease in", type: "select", options: Object.entries(FX.EASE_LABELS).map(([value, label]) => ({ value, label })) }], o, kc),
                iconBtn("⌖", "Go to this key", () => { sel.key = { track, i }; transport.seek((L.start || 0) + k[0]); drawSide(); drawTimeline(); }),
                iconBtn("✕", "Remove this key", () => { list.sort((x, y) => x[0] - y[0]); removeKey(L, track, list.indexOf(k)); }, "danger"));
            }),
            h("button", { class: "btn small", onclick: () => { const p = P(); addKey(L, track, (p ? p.time : 0) - (L.start || 0)); } }, `+ ${FX.TRACKS[track].label} key at the playhead`));
        }
        const free = Object.keys(FX.TRACKS).filter(k => !tracks.includes(k));
        body.append(h("div", { class: "row" }, h("select", { class: "sel", onchange: e => { const tr = e.target.value; if (!tr) return; const p = P(); addKey(L, tr, (p ? p.time : 0) - (L.start || 0)); } },
          h("option", { value: "" }, "+ Animate a property…"), free.map(k => h("option", { value: k }, FX.TRACKS[k].label)))));
        return S.section(`Keyframes${tracks.length ? ` (${tracks.length})` : ""}`, body, { id: "fx|keys" });
      };
      const colorSpec = (key, label, extra = {}) => Object.assign({ key, label, type: "color", element: false }, extra);
      const layerInspector = (d, L) => {
        const c = fctx(L.name, () => { drawSide(); drawCenterParts(); });
        L.anchor = L.anchor || { at: "target" }; L.transform = L.transform || {};
        const parts = [S.section("Layer", S.fields([{ key: "name", label: "Name", type: "text" }, { key: "start", label: "Starts at", type: "number", unit: "s", min: 0, step: 0.01 }, { key: "dur", label: "Lasts", type: "number", unit: "s", min: 0.01, step: 0.01 }], L, c), { id: "fx|layer" })];
        if (L.type !== "motion") parts.push(
          S.section("Placement", S.fields([{ key: "at", label: "Anchored to", type: "select", options: Object.entries(FX.ANCHORS).map(([value, label]) => ({ value, label })) },
            { key: "ox", label: "Offset X", type: "number", unit: "px", step: 1, optional: true, help: "Board pixels: a card is about 111 wide. When an enemy casts, up and down swap." }, { key: "oy", label: "Offset Y", type: "number", unit: "px", step: 1, optional: true },
            { key: "depth", label: "Depth", type: "select", options: Object.entries(FX.DEPTHS).map(([value, label]) => ({ value, label })), optional: true, blank: "In front of the cards" },
            { key: "aim", label: "Turn toward the target", type: "bool", optional: true, help: "Its “up” points from the caster to the target (draw projectiles pointing up)." },
            { key: "from", label: "Travel from", type: "select", options: [{ value: "caster", label: "The caster" }], optional: true, blank: "(stays at the anchor)", help: "Rides the caster → anchor line: key the Travel track from 0 (caster) to 1 (anchor)." },
            { key: "lob", label: "Lob height", type: "number", unit: "px", step: 5, optional: true, show: a => a.from === "caster", help: "How high it arcs on the way" }], L.anchor, c), { id: "fx|place" }),
          S.section("Transform", S.fields([{ key: "scale", label: "Scale", type: "number", step: 0.05, optional: true }, { key: "sx", label: "Stretch X", type: "number", step: 0.05, optional: true }, { key: "sy", label: "Stretch Y", type: "number", step: 0.05, optional: true },
            { key: "rot", label: "Rotation", type: "number", unit: "°", step: 1, optional: true }, { key: "alpha", label: "Opacity", type: "number", min: 0, max: 1, step: 0.05, optional: true },
            { key: "flipX", label: "Mirror left-right", type: "bool", optional: true }, { key: "flipY", label: "Mirror up-down", type: "bool", optional: true }], L.transform, c), { id: "fx|tf" }));
        if (L.type === "sprite") {
          const sp = L.sprite = L.sprite || {};
          parts.push(S.section("Sprite sheet", h("div", null, S.fields([{ key: "src", label: "Picture", type: "asset", folder: "fx" },
            { key: "cols", label: "Columns", type: "int", min: 1 }, { key: "rows", label: "Rows", type: "int", min: 1 }, { key: "count", label: "Frames", type: "int", min: 1, optional: true },
            { key: "order", label: "Frame order", type: "numlist", optional: true, placeholder: "e.g. 0, 1, 2, 2, 3", help: "Frame numbers from 0, in the order to show them (repeat one to hold it). Empty = all in order." },
            { key: "timing", label: "Timing", type: "select", options: [{ value: "fps", label: "Frames per second" }, { value: "fit", label: "Spread over the layer's length" }] },
            { key: "fps", label: "Frames per second", type: "number", min: 1, step: 1, show: x => x.timing !== "fit" },
            { key: "loop", label: "Loop the frames", type: "bool", optional: true, show: x => x.timing !== "fit" }, { key: "hold", label: "Hold the last frame", type: "bool", show: x => x.timing !== "fit" && !x.loop },
            { key: "originX", label: "Pivot X", type: "number", min: 0, max: 1, step: 0.05, help: "0 = left edge, 0.5 = middle, 1 = right edge (what it rotates and scales around)" }, { key: "originY", label: "Pivot Y", type: "number", min: 0, max: 1, step: 0.05 }], sp, c),
            h("div", { class: "fld-label" }, "Frames (click one to jump to it)"), frameStrip(L),
            h("button", { class: "btn small", title: "Set the layer's length to exactly its frames at this speed", onclick: () => { L.dur = round(FX.naturalDur(sp), 3); commit(`${L.name}: fit length to frames`); drawSide(); drawCenterParts(); } }, "Fit length to frames")), { id: "fx|sprite" }));
        }
        if (L.type === "particles") {
          const Pt = L.particles = L.particles || {};
          parts.push(S.section("Emission", h("div", null, S.fields([
            { key: "emit", label: "Emit", type: "select", options: [{ value: "burst", label: "Burst (all at once)" }, { value: "stream", label: "Stream (over time)" }] },
            { key: "count", label: "Count", type: "int", min: 1, show: x => (x.emit || "burst") === "burst" }, { key: "rate", label: "Per second", type: "number", min: 1, show: x => x.emit === "stream" },
            { key: "emitFor", label: "Emit for", type: "number", unit: "s", min: 0, step: 0.05, optional: true, placeholder: "the layer", show: x => x.emit === "stream", help: "Empty = for the whole layer" },
            { key: "seed", label: "Seed", type: "int", help: "Same seed = exactly the same particles every time. Change it for a different scatter." },
            { key: "rx", label: "Spawn width", type: "number", unit: "px", min: 0, optional: true, help: "Particles start anywhere in this oval around the anchor" }, { key: "ry", label: "Spawn height", type: "number", unit: "px", min: 0, optional: true }], Pt, c),
            h("button", { class: "btn small", onclick: () => { Pt.seed = 1 + Math.floor(Math.random() * 9999); commit(`${L.name}: new seed`); drawSide(); } }, "🎲 New scatter")), { id: "fx|emit" }),
            S.section("Look", S.fields([{ key: "shape", label: "Shape", type: "select", options: Object.entries(FX.PARTICLE_SHAPES).map(([value, label]) => ({ value, label })) },
              { key: "src", label: "Picture", type: "asset", folder: "fx", show: x => x.shape === "image" }, { key: "cols", label: "Columns", type: "int", min: 1, optional: true, show: x => x.shape === "image", help: "A sheet: each particle takes a random frame" }, { key: "rows", label: "Rows", type: "int", min: 1, optional: true, show: x => x.shape === "image" },
              colorSpec("colors", "Tones", { help: "1 to 3 flat colours, separated by commas: each particle takes one" }),
              { key: "highlight", label: "Highlight size", type: "number", min: 0, max: 1, step: 0.05, optional: true, show: x => x.shape !== "image", help: "A smaller flat shape on top in the highlight colour. 0 = none" },
              colorSpec("highlightColor", "Highlight colour", { optional: true, show: x => x.shape !== "image" && x.highlight > 0 }),
              { key: "size", label: "Size", type: "pair", unit: "px", help: "Radius, from … to (each particle picks one)" }, { key: "sizeCurve", label: "Size over life", type: "select", options: Object.entries(FX.SIZE_CURVES).map(([value, label]) => ({ value, label })) },
              { key: "stretch", label: "Smear", type: "number", min: 0, step: 0.1, optional: true, show: x => ["drop", "streak"].includes(x.shape || "drop"), help: "How much fast particles stretch along their path" },
              { key: "spin", label: "Spin", type: "pair", unit: "°/s", optional: true, show: x => ["shard", "blob", "image"].includes(x.shape) },
              { key: "fade", label: "Fade at the end", type: "number", min: 0, max: 1, step: 0.05, optional: true, help: "Part of the life spent fading. 0 = they shrink away instead (cleaner for flat art)" }], Pt, c), { id: "fx|plook" }),
            S.section("Movement", S.fields([{ key: "dir", label: "Direction", type: "number", unit: "°", step: 5, help: "-90 = up, 0 = right, 90 = down, 180 = left (as an ally attacking upward)" },
              { key: "aim", label: "Relative to", type: "select", options: [{ value: "fixed", label: "The screen" }, { value: "target", label: "The caster → target line" }] },
              { key: "spread", label: "Spread", type: "number", unit: "°", min: 0, step: 5 }, { key: "speed", label: "Speed", type: "pair", unit: "px/s" },
              { key: "gravity", label: "Gravity", type: "number", unit: "px/s²", step: 50, optional: true }, { key: "drag", label: "Drag", type: "number", min: 0, step: 0.5, optional: true, help: "How fast they slow down" },
              { key: "life", label: "Life", type: "pair", unit: "s" }], Pt, c), { id: "fx|pmove" }));
        }
        if (L.type === "flash") {
          const F = L.flash = L.flash || {};
          parts.push(S.section("Flash", S.fields([{ key: "shape", label: "Shape", type: "select", options: Object.entries(FX.FLASH_SHAPES).map(([value, label]) => ({ value, label })) },
            colorSpec("color", "Main colour"), colorSpec("color2", "Highlight colour", { optional: true, show: x => (x.shape || "burst") === "burst" }), colorSpec("color3", "Shadow colour", { optional: true, show: x => x.shape !== "tint" }),
            { key: "radius", label: "Size", type: "number", unit: "px", min: 1, show: x => x.shape !== "tint" }, { key: "points", label: "Points / pieces", type: "int", min: 3, show: x => x.shape !== "tint" },
            { key: "inner", label: "Spike depth", type: "number", min: 0.05, max: 1, step: 0.05, show: x => (x.shape || "burst") === "burst", help: "Inner radius of the star: small = long thin spikes" },
            { key: "jag", label: "Irregular", type: "number", min: 0, max: 1, step: 0.05, show: x => (x.shape || "burst") === "burst" },
            { key: "thick", label: "Thickness", type: "number", unit: "px", min: 1, show: x => x.shape === "ring" },
            { key: "seed", label: "Seed", type: "int", show: x => x.shape !== "tint" }], F, c), { id: "fx|flash" }));
        }
        if (L.type === "motion") {
          const M = L.motion = L.motion || {};
          parts.push(S.section("Combat motion", h("div", null, h("p", { class: "muted" }, "Moves the camera or cards for the length of the layer. It only changes how the fight looks. Opacity keys scale its strength."),
            S.fields([{ key: "kind", label: "Motion", type: "select", options: Object.entries(FX.MOTION_KINDS).map(([value, label]) => ({ value, label })) },
              { key: "who", label: "Moves", type: "select", options: Object.entries(FX.MOTION_WHO).map(([value, label]) => ({ value, label })) },
              { key: "amp", label: "Strength", type: "number", unit: "px", min: 0, step: 1 }, { key: "freq", label: "Jolts per second", type: "number", min: 1, step: 1, show: x => (x.kind || "shake") === "shake" },
              { key: "seed", label: "Seed", type: "int", show: x => (x.kind || "shake") === "shake" }], M, c)), { id: "fx|motion" }));
        }
        if (L.type === "shape") {
          const sh = curShape(L);
          if (sh) {
            const lt = layerTime(L);
            const poseRowsUi = (sh.poses || []).map((pose, pi) => {
              const o = { t: pose.t, e: pose.ease || "linear", w: pose.w };
              const pc = Object.assign({}, c, { changed: (l, m) => { pose.t = Math.max(0, Math.min(L.dur || 0, o.t ?? 0)); if (o.e && o.e !== "linear") pose.ease = o.e; else delete pose.ease; if (sh.role === "line") { if (o.w === undefined) delete pose.w; else pose.w = o.w; } sh.poses.sort((a, b) => a.t - b.t); commit(l, m); } });
              const on = Math.abs(pose.t - lt) < 0.004;
              return h("div", { class: `fx-key-row ${on ? "on" : ""}` }, S.fields([{ key: "t", label: `Pose ${pi + 1} at`, type: "number", unit: "s", min: 0, step: 0.01 },
                ...(sh.role === "line" ? [{ key: "w", label: "Width", type: "number", unit: "px", min: 0, step: 1, optional: true }] : []),
                { key: "e", label: "Into it", type: "select", options: Object.entries(FX.EASE_LABELS).map(([value, label]) => ({ value, label })) }], o, pc),
                iconBtn("⌖", "Go to this pose", () => { transport.seek((L.start || 0) + pose.t); drawSide(); }),
                iconBtn("✕", "Remove this pose", () => { if (sh.poses.length < 2) return; sh.poses.splice(pi, 1); commit(`${L.name}: remove pose`); drawSide(); drawCenterParts(); }, "danger"));
            });
            parts.push(S.section(`Shape: ${sh.name || sh.role}`, h("div", null,
              S.fields([{ key: "name", label: "Name", type: "text" }, { key: "role", label: "Role", type: "select", options: Object.entries(FX.SHAPE_ROLES).map(([value, r]) => ({ value, label: r.label })), help: "Base, shadow and highlight are filled shapes; a brush stroke is an open line with tapered ends. A palette override recolours by role." },
                colorSpec("color", "Colour"), { key: "smooth", label: "Roundness", type: "number", min: 0, max: 1.5, step: 0.1, optional: true, placeholder: "1", help: "0 = straight edges between points, 1 = smooth curves" },
                { key: "width", label: "Stroke width", type: "number", unit: "px", min: 0, step: 1, optional: true, show: x => x.role === "line" },
                { key: "taperStart", label: "Taper at the start", type: "number", min: 0, max: 1, step: 0.05, optional: true, show: x => x.role === "line" }, { key: "taperEnd", label: "Taper at the end", type: "number", min: 0, max: 1, step: 0.05, optional: true, show: x => x.role === "line" }], sh, c),
              h("div", { class: "fld-label" }, "Poses (the outline morphs from one to the next; “Stepped” snaps, for frame-by-frame drawing)"), ...poseRowsUi,
              h("button", { class: "btn small", onclick: () => { poseHere(sh, lt); commit(`${L.name}: add pose`); drawSide(); drawCenterParts(); } }, "+ Pose at the playhead")), { id: "fx|shape" }));
          } else parts.push(S.section("Shapes", h("p", { class: "muted" }, "No shape yet: add one with “+ Add a shape…” above the drawing pad."), { id: "fx|shape" }));
          // painterly brushwork for the whole layer (optional): the values left empty come from the chosen brush
          const br = Object.assign({}, L.shape.brush || {}), base = FX.BRUSHES[br.style] || {};
          const bc = Object.assign({}, c, { changed: (l, m) => { const o = {}; for (const [k, v] of Object.entries(br)) if (v !== undefined && v !== "") o[k] = v; if (o.style) L.shape.brush = o; else delete L.shape.brush; commit(l, m); } });
          const ph = k => (base[k] !== undefined ? String(base[k]) : "");
          parts.push(S.section("Brush (painterly look)", h("div", null,
            h("p", { class: "muted" }, "Paints every shape of this layer like gouache: wobbly loaded-brush edges, bristle bites, streaks that follow the form in lighter and darker pigment, and dry-brush gaps. No blur or fading. Off = flat cel shapes."),
            S.fields([{ key: "style", label: "Brush", type: "select", options: Object.entries(FX.BRUSHES).map(([value, b]) => ({ value, label: b.label })), optional: true, blank: "Off (flat cel shapes)" },
              { key: "size", label: "Brush size", type: "number", unit: "px", min: 1, step: 0.5, optional: true, placeholder: ph("size"), show: x => x.style, help: "Width of the bristle marks and wobbles, in board pixels" },
              { key: "edge", label: "Edge wobble", type: "number", min: 0, max: 2, step: 0.05, optional: true, placeholder: ph("edge"), show: x => x.style },
              { key: "bites", label: "Bristle bites", type: "number", min: 0, max: 2, step: 0.05, optional: true, placeholder: ph("bites"), show: x => x.style, help: "Small notches along the edge (highlights get more)" },
              { key: "streaks", label: "Streaks", type: "number", min: 0, max: 2, step: 0.05, optional: true, placeholder: ph("streaks"), show: x => x.style, help: "How many brush marks inside each fill" },
              { key: "tone", label: "Streak contrast", type: "number", min: 0, max: 2, step: 0.05, optional: true, placeholder: ph("tone"), show: x => x.style, help: "Lighter pigment on the lit side, darker on the shadow side" },
              { key: "dir", label: "Streak direction", type: "select", options: Object.entries(FX.BRUSH_DIRS).map(([value, label]) => ({ value, label })), optional: true, blank: "From the brush", show: x => x.style },
              { key: "angle", label: "Angle", type: "number", unit: "°", step: 5, optional: true, show: x => x.style && (x.dir || base.dir) === "angle" },
              { key: "mask", label: "Alpha mask", type: "select", options: Object.entries(FX.BRUSH_MASKS).map(([value, label]) => ({ value, label })), optional: true, blank: "From the brush", show: x => x.style, help: "Gaps cut fully out of each shape" },
              { key: "still", label: "Same brushwork on every drawing", type: "bool", optional: true, show: x => x.style, help: "Off: the brush marks change with each drawing, like hand-painted frames" },
              { key: "seed", label: "Seed", type: "int", optional: true, show: x => x.style }], br, bc)), { id: "fx|brush" }));
        }
        parts.push(keyInspector(L));
        return parts;
      };
      const effectInspector = d => {
        const c = fctx(d.name, () => { drawSide(); drawCenterParts(); });
        d.markers = d.markers || [];
        const markerRows = d.markers.map((m, i) => h("div", { class: "fx-marker-row" }, S.fields([{ key: "type", label: "Marker", type: "select", options: Object.entries(FX.MARKERS).map(([value, label]) => ({ value, label })) },
          { key: "t", label: "At", type: "number", unit: "s", min: 0, step: 0.01 }, { key: "name", label: "Sound", type: "select", options: () => FG.audio ? FG.audio.sfx : [], optional: true, show: x => x.type === "sound" },
          { key: "ms", label: "Freeze", type: "number", unit: "ms", min: 10, max: 400, step: 10, optional: true, help: "How long the effect (and the cards it shakes) freezes: 40 to 120 ms feels like a heavy hit (default 70)", show: x => x.type === "hitstop" }], m, c),
          iconBtn("✕", "Remove this marker", () => { d.markers.splice(i, 1); commit(`${d.name}: remove marker`); drawSide(); drawCenterParts(); }, "danger")));
        const tags = { tags: (d.tags || []).join(", ") };
        return [S.section("Effect", h("div", null, S.fields([{ key: "name", label: "Name", type: "text" }], d, c),
          S.fields([{ key: "tags", label: "Tags", type: "text", optional: true, help: "Words to find it by, separated by commas" }], tags, Object.assign({}, c, { changed: (l, m) => { d.tags = (tags.tags || "").split(",").map(x => x.trim()).filter(Boolean); commit(l, m); } }))), { id: "fx|eff" }),
          S.section("Event markers", h("div", null, h("p", { class: "muted" }, "Impact = when the hit lands. Damage number = when the battle shows the damage (without one: at the impact). Sound = plays a game sound (an effect with its own sounds replaces the battle's generic swing and hit). Hit-stop = freezes the effect for a moment: the crunch of a heavy hit. Effects never change damage. You can also drag markers on the timeline, double-click it to add one, and right-click to remove."),
            ...markerRows, h("button", { class: "btn small", onclick: () => { d.markers.push({ t: round(P() ? P().time : 0, 2), type: "impact" }); d.markers.sort((a, b) => a.t - b.t); commit(`${d.name}: add marker`); drawSide(); drawCenterParts(); } }, "+ Marker at the playhead")), { id: "fx|markers" }),
          S.section("Used by", (() => { const users = S.vfxUsers(sel.id); return users.length ? h("ul", { class: "plain" }, users.map(u => h("li", null, u))) : h("p", { class: "muted" }, `No ability uses it yet. Pick “${sel.id}” in an ability's Animation field (Data tab).`); })(), { id: "fx|users" })];
      };
      const drawSide = () => {
        const top = side.scrollTop; S.clear(side);
        const d = cur(); if (!d) return;
        const layersPanel = h("div", { class: "fx-layers" },
          h("div", { class: `fx-layer fx-effect-row ${sel.layer ? "" : "on"}`, onclick: () => { sel.layer = null; sel.key = null; drawAll(); } }, h("span", { class: "dot-ico" }, "✷"), h("b", null, "Effect settings"), h("small", { class: "muted" }, " markers, name")),
          ...d.layers.slice().reverse().map(L => { const i = d.layers.indexOf(L);
            return h("div", { class: `fx-layer ${sel.layer === L.id ? "on" : ""} ${L.hidden ? "off" : ""}`, onclick: () => { sel.layer = L.id; sel.key = null; drawAll(); } },
              iconBtn(L.hidden ? "◌" : "◉", L.hidden ? "Show" : "Hide", () => { if (L.hidden) delete L.hidden; else L.hidden = true; commit(`${L.name}: ${L.hidden ? "hide" : "show"}`); drawAll(); }),
              h("span", { class: "names" }, h("b", null, L.name || L.type), h("small", null, `${FX.LAYER_LABELS[L.type] || L.type} · ${L.type === "motion" ? FX.MOTION_WHO[(L.motion || {}).who || "camera"] : `${(L.anchor || {}).at || "target"}${(L.anchor || {}).depth === "behind" ? " · behind" : ""}`}`)),
              iconBtn("↑", "Draw above the next layer", () => { if (i < d.layers.length - 1) { [d.layers[i], d.layers[i + 1]] = [d.layers[i + 1], d.layers[i]]; commit(`${d.name}: reorder layers`); drawAll(); } }),
              iconBtn("↓", "Draw below", () => { if (i > 0) { [d.layers[i], d.layers[i - 1]] = [d.layers[i - 1], d.layers[i]]; commit(`${d.name}: reorder layers`); drawAll(); } }),
              iconBtn("⧉", "Duplicate", () => { const c2 = Object.assign(S.copy(L), { id: FX.uid(d.layers.map(x => x.id)), name: `${L.name} copy` }); d.layers.splice(i + 1, 0, c2); sel.layer = c2.id; commit(`${d.name}: duplicate layer`); drawAll(); }),
              iconBtn("✕", "Delete this layer", () => { d.layers.splice(i, 1); if (sel.layer === L.id) sel.layer = null; commit(`${d.name}: delete layer`); drawAll(); }, "danger")); }));
        const add = h("div", { class: "fx-add" },
          h("button", { class: "btn small", onclick: async () => { const res = await S.importSpriteSheet(await askFiles("image/png,image/webp,image/*", true)); if (!res) return; const L = spriteLayerFrom(res, d.layers.map(x => x.id)); d.layers.push(L); sel.layer = L.id; commit(`${d.name}: add ${L.name}`); drawAll(); } }, "+ Sprite sheet from a file…"),
          ...["sprite", "shape", "particles", "flash", "motion"].map(type => h("button", { class: "btn small", onclick: () => { const L = FX.newLayer(type, d.layers.map(x => x.id)); if (!["sprite", "shape"].includes(type)) L.start = round(Math.max(0, FX.impactTime(d) - (type === "motion" ? 0 : 0.02)), 2); d.layers.push(L); sel.layer = L.id; sel.key = null; sel.shape = 0; commit(`${d.name}: add ${FX.LAYER_LABELS[type]}`); drawAll(); } }, `+ ${type === "sprite" ? "Empty sprite layer" : FX.LAYER_LABELS[type]}`)));
        add.append(h("button", { class: "btn small", title: "Copy the selected layer (paste it into any effect)", disabled: !curLayer(), onclick: () => { clip = S.copy(curLayer()); S.toast(`Copied “${clip.name}”.`, "info"); drawSide(); } }, "Copy layer"),
          h("button", { class: "btn small", title: clip ? `Paste “${clip.name}”` : "Copy a layer first", disabled: !clip, onclick: () => { const c2 = Object.assign(S.copy(clip), { id: FX.uid(d.layers.map(x => x.id)) }); d.layers.push(c2); sel.layer = c2.id; commit(`${d.name}: paste ${c2.name}`); drawAll(); } }, "Paste layer"));
        const L = curLayer();
        side.append(h("h3", null, "Layers"), h("p", { class: "muted small-note" }, "Top of the list is drawn on top."), layersPanel, add, h("h3", null, L ? `Layer: ${L.name}` : "Effect"), ...(L ? layerInspector(d, L) : effectInspector(d)));
        side.scrollTop = top;
        drawPad();
      };
      const drawAll = () => { drawList(); drawCenter(); drawSide(); };

      // ---------- keeping everything in step ----------
      const tickUi = () => {
        if (!alive) return;
        const p = P(), d = cur();
        stageNote.hidden = stage.ready || Date.now() - stage.started < 10000;
        { const L = curLayer(); if (padSvg && L && L.type === "shape" && Math.abs(layerTime(L) - padT) > 0.0005) drawPadShapes(); }
        if (!p && d) clock.textContent = "loading…";
        if (p && d) { const t = p.time, dur = asOpt() ? FX.duration(FX.withOverrides(d, asOpt())) : FX.duration(d); clock.textContent = `${t.toFixed(2)} / ${dur.toFixed(2)} s`; playBtn.textContent = p.playing ? "⏸" : "▶"; if (tl.playhead) tl.playhead.style.left = xOf(Math.min(t, tl.total)); }
        raf = requestAnimationFrame(tickUi);
      };
      raf = requestAnimationFrame(tickUi);
      app.on("change", () => { if (!document.body.contains(center)) return; push(); drawTimeline(); drawProbs(); drawList(); }, "module");
      app.on("restore", () => { if (!document.body.contains(center)) return; if (!cur()) sel.id = Object.keys(lib())[0] || null; if (!curLayer()) sel.layer = null; drawAll(); push(); }, "module");
      app.on("assets", () => { if (!document.body.contains(center)) return; push(); }, "module");
      const keys = e => {
        if (!document.body.contains(center) || /input|select|textarea/i.test(e.target.tagName) || e.ctrlKey || e.metaKey) return;
        if (e.key === " ") { e.preventDefault(); transport.toggle(); } else if (e.key === "ArrowLeft") { e.preventDefault(); transport.step(-1); } else if (e.key === "ArrowRight") { e.preventDefault(); transport.step(1); } else if (e.key === "Home") { e.preventDefault(); transport.restart(); }
      };
      addEventListener("keydown", keys);
      this._off = () => { alive = false; cancelAnimationFrame(raf); removeEventListener("keydown", keys); removeEventListener("message", onMessage); };
      drawAll();
    },
    unmount() { if (this._off) this._off(); },
  };
})();
