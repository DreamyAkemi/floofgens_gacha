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
      let timer = null, loopTimer = null;
      const stage = { caster: h("div", { class: "mock-card ally" }, h("b", null, "Caster")), target: h("div", { class: "mock-card enemy" }, h("b", null, "Target")) };
      const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
      const ctx = { refreshers: [], changed: (label, merge) => app.commit(label, merge), rerender: () => drawCenter(true) };
      const edited = (kind, id) => Object.keys(app.overrides.vfx || {}).some(k => k === `${kind}.${id}` || k.startsWith(`${kind}.${id}.`));
      const pick = (kind, id) => { sel.kind = kind; sel.id = id; drawAll(); play(); };

      // ---- playing ----
      const play = () => {
        if (!document.body.contains(center) || reduced) return;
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
        const name = await S.prompt(kind === "impact" ? "New hit look" : "New cast", "Name"); if (!name) return;
        const id = slug(name, FG.VFX[kind]);
        FG.VFX[kind][id] = kind === "cast" ? { name, ms: 500, layers: [S.VFX_LAYERS.projectile.make()] } : { name, layers: [S.VFX_LAYERS.ring.make(), S.VFX_LAYERS.sparks.make()] };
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

      // ---- editor ----
      const layerEditor = (p, c) => {
        const wrap = h("div", { class: "editor" });
        const layers = p.layers = p.layers || [];
        layers.forEach((L, i) => {
          const def = S.VFX_LAYERS[L.type];
          const body = def ? h("div", null, S.fields(def.fields, L, c), h("details", { class: "mini-det" }, h("summary", null, "Where"), S.fields(S.LAYER_PLACE.filter(f => !(sel.kind === "impact" && f.key === "at")), L, c)),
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
      drawAll();
      setTimeout(play, 300);
    },
    unmount() { /* timers stop themselves once the module's elements leave the page */ },
  };
})();
