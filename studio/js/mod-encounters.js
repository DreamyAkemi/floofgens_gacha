// Encounters module: fights (waves of enemies) and relics (what the player can equip before a fight).
FG.Studio = FG.Studio || {};
FG.Studio.modules = FG.Studio.modules || {};
(() => {
  const S = FG.Studio, { h } = S;
  const sel = { kind: "encounter", id: null };   // survives switching tabs
  const MAX_ENEMIES = 5;
  const iconBtn = (text, title, fn, extra = "") => h("button", { class: `icon-btn ${extra}`, title, onclick: e => { e.preventDefault(); e.stopPropagation(); fn(); } }, text);
  const swap = (arr, i, j) => { if (j < 0 || j >= arr.length) return false; [arr[i], arr[j]] = [arr[j], arr[i]]; return true; };
  const map = kind => (kind === "encounter" ? FG.encounters : FG.relics);
  const exists = () => sel.id && map(sel.kind)[sel.id];
  const slug = (name, taken) => { let id = name.replace(/[^A-Za-z0-9]+(.)?/g, (m, c) => (c ? c.toUpperCase() : "")).replace(/^./, c => c.toLowerCase()) || "item"; while (taken[id]) id += "2"; return id; };

  // Problems that would break the fight.
  S.lintEncounter = enc => {
    const out = [];
    if (!enc.waves || !enc.waves.length) out.push("A fight needs at least one wave.");
    (enc.waves || []).forEach((w, i) => {
      if (!w.length) out.push(`Wave ${i + 1} has no enemies.`);
      if (w.length > MAX_ENEMIES) out.push(`Wave ${i + 1} has more than ${MAX_ENEMIES} enemies (the board has room for ${MAX_ENEMIES}).`);
      w.forEach(id => { if (!FG.enemies[id]) out.push(`Wave ${i + 1}: unknown enemy "${id}".`); });
    });
    return out;
  };

  S.modules.encounters = {
    mount(main, app) {
      main.classList.add("three");
      const list = h("aside", { class: "list" }), center = h("section", { class: "center" }), side = h("aside", { class: "inspector" });
      main.append(list, center, side);
      if (!exists()) { sel.kind = "encounter"; sel.id = Object.keys(FG.encounters)[0]; }
      const ctx = { refreshers: [], changed: (label, merge) => app.commit(label, merge), rerender: () => drawCenter(true) };

      const edited = (kind, id) => { const m = kind === "encounter" ? "encounters" : "relics"; return !!(app.overrides[m][id] || ((app.overrides.added || {})[m] || {})[id]); };
      const pick = (kind, id) => { sel.kind = kind; sel.id = id; drawAll(); };

      // ---- list ----
      const drawList = () => {
        S.clear(list);
        const row = (kind, id, title, sub, bad) => h("button", { class: `row-item ${sel.kind === kind && sel.id === id ? "on" : ""}`, onclick: () => pick(kind, id) },
          h("span", { class: "dot-ico" }, kind === "encounter" ? "⚔" : "◈"), h("span", { class: "names" }, h("b", null, title), h("small", null, sub)),
          bad ? h("span", { class: "mark bad", title: "Problems" }, "!") : null, edited(kind, id) ? h("span", { class: "mark edit", title: "Changed from the data files" }, "●") : null);
        list.append(h("div", { class: "list-body" },
          h("div", { class: "group" }, `Fights (${Object.keys(FG.encounters).length})`),
          ...Object.entries(FG.encounters).map(([id, e]) => row("encounter", id, e.name, `${(e.waves || []).length} wave${(e.waves || []).length === 1 ? "" : "s"}${e.alpha ? " · in the alpha" : ""}`, S.lintEncounter(e).length)),
          h("button", { class: "btn small wide", onclick: newEncounter }, "+ New fight"),
          h("div", { class: "group" }, `Relics (${Object.keys(FG.relics).length})`),
          ...Object.entries(FG.relics).map(([id, r]) => row("relic", id, r.name, r.enabled ? "turned on" : "turned off", 0)),
          h("button", { class: "btn small wide", onclick: newRelic }, "+ New relic")));
      };
      const newEncounter = async () => {
        const name = await S.prompt("New fight", "Name"); if (!name) return;
        const id = slug(name, FG.encounters);
        FG.encounters[id] = { name, difficulty: "Easy", blurb: "", waves: [[Object.keys(FG.enemies)[0]]] };
        app.commit(`New fight ${name}`); pick("encounter", id);
      };
      const newRelic = async () => {
        const name = await S.prompt("New relic", "Name"); if (!name) return;
        const id = slug(name, FG.relics);
        FG.relics[id] = { name, enabled: false, description: "", effects: [] };
        app.commit(`New relic ${name}`); pick("relic", id);
      };
      const duplicate = async () => {
        const src = map(sel.kind)[sel.id];
        const name = await S.prompt("Duplicate", "Name of the copy", `${src.name} copy`); if (!name) return;
        const id = slug(name, map(sel.kind));
        map(sel.kind)[id] = Object.assign(S.copy(src), { name, alpha: undefined, enabled: sel.kind === "relic" ? false : undefined });
        app.commit(`Duplicate ${src.name}`); pick(sel.kind, id);
      };
      const remove = async () => {
        const e = map(sel.kind)[sel.id];
        if (!await S.confirm("Delete", `Delete ${e.name}? You can undo it until you close the page.`, "Delete", true)) return;
        delete map(sel.kind)[sel.id]; app.commit(`Delete ${e.name}`);
        sel.id = Object.keys(map(sel.kind))[0] || null; if (!sel.id) { sel.kind = "encounter"; sel.id = Object.keys(FG.encounters)[0]; }
        drawAll();
      };

      // ---- fight editor ----
      const enemyOptions = () => Object.entries(FG.enemies).map(([id, e]) => ({ value: id, label: e.name }));
      const waveSummary = wave => {
        const en = wave.map(id => FG.enemies[id]).filter(Boolean);
        const hp = en.reduce((n, e) => n + e.stats.hp, 0), weak = [...new Set(en.flatMap(e => e.weaknesses))];
        return `${wave.length} enemies · ${hp.toLocaleString()} HP in total · weak to ${weak.join(", ") || "nothing"}`;
      };
      const encounterEditor = (enc, id) => {
        const root = h("div", { class: "editor" });
        const c = Object.assign({}, ctx, { entity: id, where: enc.name });
        root.append(S.section("Profile", S.fields([
          { key: "name", label: "Name", type: "text" },
          { key: "difficulty", label: "Difficulty tag", type: "select", options: ["Easy", "Medium", "Hard"], optional: true, blank: "(none)" },
          { key: "par", label: "Par (actions)", type: "int", min: 1, optional: true, help: "A run this many actions long earns the full speed score. Empty: total enemy HP / 120." },
          { key: "background", label: "Battle background", type: "asset", folder: "stages", optional: true, help: "The painted scene behind the cards in this fight (1600 × 900). Empty: the default wooden table." },
          { key: "backgroundPortrait", label: "Battle background (upright)", type: "asset", folder: "stages", optional: true, help: "The same scene painted upright, for phones held upright (941 × 1672). Empty: the landscape one, cropped." },
          { key: "music", label: "Music", type: "select", options: () => Object.entries(FG.AUDIO.songs).map(([k, s]) => ({ value: k, label: s.name || k })), optional: true, blank: "(automatic: boss music for big enemies)" },
          { key: "alpha", label: "Shown in the alpha stage list", type: "bool", optional: true },
          { key: "blurb", label: "Blurb (stage screen)", type: "long", rows: 3, optional: true }], enc, c), { id: `${id}|profile` }));
        const waves = enc.waves = enc.waves || [];
        waves.forEach((wave, wi) => {
          const body = h("div", { class: "wave" });
          wave.forEach((eid, ei) => {
            const holder = { get v() { return wave[ei]; }, set v(x) { wave[ei] = x; } };
            body.append(h("div", { class: "wave-row" },
              S.field({ key: "v", label: `Enemy ${ei + 1}`, type: "select", options: enemyOptions }, holder, Object.assign({}, c, { where: `${enc.name} / Wave ${wi + 1}`, changed: (l, m) => { ctx.changed(l, m); body.querySelector(".muted.sum").textContent = waveSummary(wave); } })),
              h("div", { class: "wave-btns" }, iconBtn("←", "Move left", () => { if (swap(wave, ei, ei - 1)) { ctx.changed(`${enc.name}: reorder wave ${wi + 1}`); drawCenter(true); } }),
                iconBtn("→", "Move right", () => { if (swap(wave, ei, ei + 1)) { ctx.changed(`${enc.name}: reorder wave ${wi + 1}`); drawCenter(true); } }),
                iconBtn("✕", "Remove this enemy", () => { wave.splice(ei, 1); ctx.changed(`${enc.name}: remove enemy`); drawCenter(true); }, "danger"))));
          });
          body.append(h("div", { class: "row" }, wave.length < MAX_ENEMIES ? h("button", { class: "btn small", onclick: () => { wave.push(wave[wave.length - 1] || Object.keys(FG.enemies)[0]); ctx.changed(`${enc.name}: add enemy`); drawCenter(true); } }, "+ Add enemy") : h("span", { class: "muted" }, `A wave holds up to ${MAX_ENEMIES} enemies.`)),
            h("div", { class: "muted sum" }, waveSummary(wave)));
          root.append(S.section(`Wave ${wi + 1}`, body, { id: `${id}|wave${wi}`, actions: [
            iconBtn("↑", "Earlier", () => { if (swap(waves, wi, wi - 1)) { ctx.changed(`${enc.name}: reorder waves`); drawCenter(true); } }),
            iconBtn("↓", "Later", () => { if (swap(waves, wi, wi + 1)) { ctx.changed(`${enc.name}: reorder waves`); drawCenter(true); } }),
            iconBtn("⧉", "Duplicate this wave", () => { waves.splice(wi + 1, 0, wave.slice()); ctx.changed(`${enc.name}: duplicate wave`); drawCenter(true); }),
            iconBtn("✕", "Delete this wave", () => { waves.splice(wi, 1); ctx.changed(`${enc.name}: delete wave`); drawCenter(true); }, "danger")] }));
        });
        root.append(h("button", { class: "btn", onclick: () => { waves.push([Object.keys(FG.enemies)[0]]); ctx.changed(`${enc.name}: add wave`); drawCenter(true); } }, "+ Add wave"));
        return root;
      };

      // ---- relic editor ----
      const relicEditor = (r, id) => {
        const root = h("div", { class: "editor" });
        const c = Object.assign({}, ctx, { entity: id, where: r.name });
        const preview = h("div", { class: "preview parch" });
        const refresh = () => { preview.textContent = FG.relicText(r); };
        ctx.refreshers.push(refresh);
        root.append(S.section("Relic", [S.fields([
          { key: "name", label: "Name", type: "text" },
          { key: "enabled", label: "Turned on (offered to the player)", type: "bool" },
          { key: "startSp", label: "Extra starting SP", type: "int", optional: true },
          { key: "startEnergy", label: "Starting ultimate charge", type: "number", unit: "%", optional: true, help: "Every ally starts with this much of their ultimate charged" },
          { key: "description", label: "Description", type: "long", rows: 3, optional: true, help: "Leave empty to use the generated text." }], r, c),
          h("div", { class: "row" }, h("button", { class: "btn small", onclick: () => { r.description = FG.describeRelic(Object.assign({}, r, { description: "" })); ctx.changed(`${r.name}: generate description`); drawCenter(true); } }, "Generate description"), h("span", { class: "muted" }, "As the player sees it:")), preview], { id: `${id}|relic` }));
        root.append(S.section("Effects on the whole party", [h("p", { class: "muted" }, "These last the whole fight (durations are ignored). Each one uses one of a unit's buff slots (a unit can carry 5)."),
          S.effectsEditor(r.effects || [], Object.assign({}, c, { where: `${r.name} / effects` }), r, { types: ["statMod", "damageDealt", "damageTaken", "dmgReduction", "buff"], hide: ["duration", "to", "chance"] })], { id: `${id}|effects` }));
        refresh();
        return root;
      };

      // ---- middle / right ----
      const drawCenter = keep => {
        const top = keep ? center.scrollTop : 0;
        ctx.refreshers.length = 0;
        S.clear(center);
        if (!exists()) return center.append(h("p", { class: "empty-note" }, "Pick a fight or a relic on the left."));
        const e = map(sel.kind)[sel.id];
        center.append(h("header", { class: "ed-head" }, h("div", null, h("h2", null, e.name), h("small", { class: "muted" }, sel.kind === "encounter" ? `fight id: ${sel.id}` : `relic id: ${sel.id}`)), h("span", { class: "grow" }),
          sel.kind === "encounter" ? h("button", { class: "btn small", title: "Opens the Balance Lab with this fight selected", onclick: () => { S.lab.scenario = sel.id; app.module = "lab"; app.build(); } }, "Test in Balance Lab") : null,
          h("button", { class: "btn small", onclick: duplicate }, "Duplicate"), h("button", { class: "btn small danger", onclick: remove }, "Delete")),
          sel.kind === "encounter" ? encounterEditor(e, sel.id) : relicEditor(e, sel.id));
        center.scrollTop = top;
      };
      const drawSide = () => {
        S.clear(side);
        side.append(h("h3", null, "Changes here"));
        if (exists()) {
          const m = sel.kind === "encounter" ? "encounters" : "relics", o = app.overrides, p = app.pristine[m][sel.id];
          if (((o.added || {})[m] || {})[sel.id]) side.append(h("p", { class: "muted" }, "New: not in the data files yet. Saving adds it to the game."));
          else if (o[m][sel.id]) side.append(h("ul", { class: "changes" }, Object.entries(o[m][sel.id]).map(([path, v]) => h("li", null, h("code", null, path),
            h("div", { class: "delta" }, h("s", null, JSON.stringify(FG.getPath(p, path)) ?? "(none)"), " → ", h("b", null, v && v.$unset ? "(removed)" : JSON.stringify(v))),
            h("button", { class: "link", onclick: () => { const pv = FG.getPath(p, path); const live = map(sel.kind)[sel.id]; pv === undefined ? FG.unsetPath(live, path) : FG.setPath(live, path, S.copy(pv)); app.commit(`Revert ${path}`); drawAll(); } }, "revert")))));
          else side.append(h("p", { class: "muted" }, "Nothing changed here."));
          if (sel.kind === "encounter") {
            const probs = S.lintEncounter(map(sel.kind)[sel.id]);
            side.append(h("h3", null, "Problems"), probs.length ? h("ul", { class: "problems" }, probs.map(x => h("li", null, x))) : h("p", { class: "ok-note" }, "✓ This fight can be played."));
          }
        }
      };
      const drawAll = () => { drawList(); drawCenter(false); drawSide(); };
      app.on("change", () => { if (!document.body.contains(center)) return; ctx.refreshers.forEach(f => f()); drawSide(); drawList(); }, "module");
      app.on("restore", () => { if (!document.body.contains(center)) return; if (!exists()) { sel.kind = "encounter"; sel.id = Object.keys(FG.encounters)[0]; } drawList(); drawCenter(true); }, "module");
      drawAll();
    },
  };
})();
