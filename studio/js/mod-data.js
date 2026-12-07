// Data module: list of characters / enemies / game numbers on the left, editor in the middle, changes and problems on the right.
FG.Studio = FG.Studio || {};
FG.Studio.modules = FG.Studio.modules || {};
(() => {
  const S = FG.Studio, { h } = S;
  const sel = { kind: "character", id: null, filter: "" };   // survives switching modules

  const img = src => S.assets.url(src);
  // skin edits of one character: the paths of the flat skins section that start with its name
  const skinEdits = (o, name) => Object.fromEntries(Object.entries(o.skins || {}).filter(([k]) => k === name || k.startsWith(name + ".")));
  const edited = (app, kind, id) => {
    const o = app.overrides, a = o.added || {};
    if (kind === "character") return !!(o.characters[id] || (a.characters || []).some(c => c.name === id) || Object.keys(skinEdits(o, id)).length);
    if (kind === "enemy") return !!(o.enemies[id] || (a.enemies || {})[id]);
    if (kind === "battle") return Object.keys(o.battle).length > 0;
    return Object.keys(o.roleStats).length > 0;
  };

  S.modules.data = {
    mount(main, app) {
      const list = h("aside", { class: "list" }), center = h("section", { class: "center" }), side = h("aside", { class: "inspector" });
      main.append(list, center, side);
      main.classList.add("three");
      if (!sel.id || !exists(sel)) { sel.kind = "character"; sel.id = FG.characters[0] && FG.characters[0].name; }

      const ctx = {
        refreshers: [],
        changed: (label, merge) => app.commit(label, merge),
        rerender: () => drawCenter(true),
      };

      // ---- left: list ----
      const search = h("input", { type: "search", class: "text", placeholder: "Search…", value: sel.filter, oninput: e => { sel.filter = e.target.value; drawList(); } });
      const listBody = h("div", { class: "list-body" });
      const pick = (kind, id) => { sel.kind = kind; sel.id = id; drawList(); drawCenter(false); drawSide(); };
      const row = (kind, id, title, subtitle, art, problems) => h("button", { class: `row-item ${sel.kind === kind && sel.id === id ? "on" : ""}`, onclick: () => pick(kind, id) },
        art !== undefined ? h("img", { src: img(art), alt: "", loading: "lazy", onerror: e => { e.target.style.visibility = "hidden"; } }) : h("span", { class: "dot-ico" }, "◆"),
        h("span", { class: "names" }, h("b", null, title), h("small", null, subtitle)),
        problems ? h("span", { class: "mark bad", title: `${problems} problem${problems > 1 ? "s" : ""}` }, "!") : null,
        edited(app, kind, id) ? h("span", { class: "mark edit", title: "Changed from the data files" }, "●") : null);
      const drawList = () => {
        S.clear(listBody);
        const q = sel.filter.toLowerCase();
        const lint = FG.lintCharacters();
        const bad = name => lint.filter(p => p.where.startsWith(name + " / ")).length;
        const chars = FG.characters.filter(c => !q || `${c.name} ${c.role} ${c.element}`.toLowerCase().includes(q));
        const enemies = Object.entries(FG.enemies).filter(([id, e]) => !q || `${id} ${e.name}`.toLowerCase().includes(q));
        listBody.append(h("div", { class: "group" }, `Characters (${chars.length})`),
          ...chars.map(c => row("character", c.name, c.name, `${c.role} · ${c.element}`, c.image, bad(c.name))),
          h("button", { class: "btn small wide", onclick: newCharacter }, "+ New character"),
          h("div", { class: "group" }, `Enemies (${enemies.length})`),
          ...enemies.map(([id, e]) => row("enemy", id, e.name, id, undefined, 0)),
          h("button", { class: "btn small wide", onclick: newEnemy }, "+ New enemy"),
          h("div", { class: "group" }, "Game numbers"),
          row("battle", "battle", "Battle numbers", "damage, SP, energy, caps", undefined, 0),
          row("roleStats", "roleStats", "Role stats", "base stats per role", undefined, 0));
      };
      S.clear(list).append(search, listBody);

      const uniqueName = base => { let n = base, i = 2; while (FG.characters.some(c => c.name === n)) n = `${base} ${i++}`; return n; };
      const newCharacter = async () => {
        const name = await S.prompt("New character", "Name");
        if (!name) return;
        if (FG.characters.some(c => c.name.toLowerCase() === name.toLowerCase())) return S.toast(`There is already a character called ${name}.`, "error");
        FG.characters.push({ name, image: "", element: "Light", role: "Fighter", weakness: "Dark", lore: "", basic: null, moves: [], ultimate: null, passive: null });
        app.commit(`New character ${name}`); pick("character", name);
      };
      const newEnemy = async () => {
        const name = await S.prompt("New enemy", "Name");
        if (!name) return;
        let id = name.replace(/[^A-Za-z0-9]+(.)?/g, (m, c) => (c ? c.toUpperCase() : "")).replace(/^./, c => c.toLowerCase()) || "enemy";
        while (FG.enemies[id]) id += "2";
        FG.enemies[id] = { name, weaknesses: ["Fire"], stats: { hp: 1000, atk: 100, matk: 100, def: 50, mdef: 50, spd: 95 }, moves: [{ name: "Attack", damageType: "physical", power: 60, element: "None", target: "enemy" }] };
        app.commit(`New enemy ${name}`); pick("enemy", id);
      };
      const duplicate = async () => {
        const c = FG.characters.find(x => x.name === sel.id); if (!c) return;
        const name = await S.prompt("Duplicate", "Name of the copy", uniqueName(`${c.name} copy`));
        if (!name || FG.characters.some(x => x.name === name)) return name && S.toast(`There is already a character called ${name}.`, "error");
        FG.characters.splice(FG.characters.indexOf(c) + 1, 0, Object.assign(S.copy(c), { name, limited: undefined }));
        app.commit(`Duplicate ${c.name}`); pick("character", name);
      };
      const remove = async () => {
        const label = sel.kind === "character" ? sel.id : (FG.enemies[sel.id] || {}).name;
        if (!await S.confirm("Delete", `Delete ${label}? You can undo it until you close the page.`, "Delete", true)) return;
        if (sel.kind === "character") FG.characters.splice(FG.characters.findIndex(c => c.name === sel.id), 1); else delete FG.enemies[sel.id];
        app.commit(`Delete ${label}`);
        sel.id = null; sel.kind = "character"; sel.id = FG.characters[0] && FG.characters[0].name; drawList(); drawCenter(false); drawSide();
      };

      // ---- middle: editor ----
      let lastEditor = null;
      const drawCenter = keepScroll => {
        const top = keepScroll ? center.scrollTop : 0;
        ctx.refreshers.length = 0;
        S.clear(center);
        if (sel.kind === "character") {
          const c = FG.characters.find(x => x.name === sel.id);
          if (!c) return center.append(h("p", { class: "empty-note" }, "Pick something on the left."));
          center.append(h("header", { class: "ed-head" }, h("img", { class: "portrait", src: img(c.image), alt: "", onerror: e => { e.target.style.visibility = "hidden"; } }),
            h("div", null, h("h2", null, c.name), h("small", { class: "muted" }, `${c.role} · ${c.element}`)), h("span", { class: "grow" }),
            h("button", { class: "btn small", onclick: duplicate }, "Duplicate"), h("button", { class: "btn small danger", onclick: remove }, "Delete")),
            S.characterEditor(c, ctx));
        } else if (sel.kind === "enemy") {
          const e = FG.enemies[sel.id];
          if (!e) return;
          center.append(h("header", { class: "ed-head" }, h("div", null, h("h2", null, e.name), h("small", { class: "muted" }, `enemy id: ${sel.id}`)), h("span", { class: "grow" }),
            h("button", { class: "btn small danger", onclick: remove }, "Delete")), S.enemyEditor(e, sel.id, ctx));
        } else center.append(h("header", { class: "ed-head" }, h("h2", null, sel.kind === "battle" ? "Battle numbers" : "Role stats")), sel.kind === "battle" ? S.battleEditor(ctx) : S.roleStatsEditor(ctx));
        center.scrollTop = top;
        lastEditor = sel.id;
      };

      // ---- right: what changed + problems ----
      const drawSide = () => {
        S.clear(side);
        const o = app.overrides, p = app.pristine;
        const rows = [];   // [label, from, to, revert]
        const show = v => (v === undefined ? "(none)" : typeof v === "object" ? (v && v.$unset ? "(removed)" : JSON.stringify(v)) : String(v));
        const group = (title, entries, source, revertTo) => {
          if (!entries || !Object.keys(entries).length) return;
          side.append(h("h4", null, title), h("ul", { class: "changes" }, Object.entries(entries).map(([path, v]) => h("li", null,
            h("code", null, path), h("div", { class: "delta" }, h("s", null, show(FG.getPath(source, path))), " → ", h("b", null, show(v))),
            h("button", { class: "link", onclick: () => { revertTo(path); app.commit(`Revert ${path}`); drawCenter(true); drawSide(); drawList(); } }, "revert")))));
        };
        side.append(h("h3", null, "Changes here"));
        const addedHere = sel.kind === "character" ? (o.added || {}).characters && o.added.characters.some(c => c.name === sel.id) : sel.kind === "enemy" ? (o.added || {}).enemies && o.added.enemies[sel.id] : false;
        if (addedHere) side.append(h("p", { class: "muted" }, "New: this is not in the data files yet. Saving adds it to the game."));
        else if (sel.kind === "character") group("Compared with the data files", o.characters[sel.id], p.characters.find(c => c.name === sel.id) || {}, path => {
          const live = FG.characters.find(c => c.name === sel.id), pv = FG.getPath(p.characters.find(c => c.name === sel.id), path);
          pv === undefined ? FG.unsetPath(live, path) : FG.setPath(live, path, S.copy(pv)); });
        else if (sel.kind === "enemy") group("Compared with the data files", o.enemies[sel.id], p.enemies[sel.id] || {}, path => {
          const pv = FG.getPath(p.enemies[sel.id], path); pv === undefined ? FG.unsetPath(FG.enemies[sel.id], path) : FG.setPath(FG.enemies[sel.id], path, S.copy(pv)); });
        else if (sel.kind === "battle") group("Compared with the data files", o.battle, p.battle, path => { const pv = FG.getPath(p.battle, path); pv === undefined ? FG.unsetPath(FG.BATTLE, path) : FG.setPath(FG.BATTLE, path, S.copy(pv)); });
        else group("Compared with the data files", o.roleStats, p.roleStats, path => { const pv = FG.getPath(p.roleStats, path); pv === undefined ? FG.unsetPath(FG.ROLE_STATS, path) : FG.setPath(FG.ROLE_STATS, path, S.copy(pv)); });
        if (sel.kind === "character") group("Skins", skinEdits(o, sel.id), p.skins || {}, path => {
          const pv = FG.getPath(p.skins || {}, path); pv === undefined ? FG.unsetPath(FG.SKINS, path) : FG.setPath(FG.SKINS, path, S.copy(pv)); });
        if (!side.querySelector(".changes") && !addedHere) side.append(h("p", { class: "muted" }, "Nothing changed here."));
        if (sel.kind === "character") {
          const probs = FG.lintCharacters().filter(x => x.where.startsWith(sel.id + " / "));
          side.append(h("h3", null, "Problems"), probs.length ? h("ul", { class: "problems" }, probs.map(x => h("li", null, h("b", null, x.where.split(" / ")[1]), ": ", x.message))) : h("p", { class: "ok-note" }, "✓ Wording rules are all satisfied."));
        }
      };

      // live updates while typing (no redraw of the editor, so focus stays)
      const onChange = () => { ctx.refreshers.forEach(f => f()); drawSide(); drawList(); };
      const onRestore = () => { if (!exists(sel)) { sel.kind = "character"; sel.id = FG.characters[0] && FG.characters[0].name; } drawList(); drawCenter(true); };
      app.on("change", onChange, "module"); app.on("restore", onRestore, "module");
      drawList(); drawCenter(false); drawSide();
    },
  };

  function exists(s) {
    if (s.kind === "character") return FG.characters.some(c => c.name === s.id);
    if (s.kind === "enemy") return !!FG.enemies[s.id];
    return s.kind === "battle" || s.kind === "roleStats";
  }
})();
