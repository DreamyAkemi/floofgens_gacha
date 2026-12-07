// FloofStudio application shell: start-up, history, autosave, save dialog, top / status bars, module switching.
FG.Studio = FG.Studio || {};
(() => {
  const S = FG.Studio, { h } = S;
  const ls = (() => { try { return localStorage; } catch (e) { return null; } })();
  const WORK_KEY = "fg-studio-working", GH_KEY = "fg-studio-gh";
  const normalise = o => Object.assign({ battle: {}, roleStats: {}, uiAssets: {}, ui: {}, vfx: {}, audio: {}, characters: {}, enemies: {}, encounters: {}, relics: {} }, S.copy(o));

  const app = S.app = {
    module: "data", listeners: {},
    // scope "module": dropped when the user switches module (each module registers its own on mount)
    on(ev, fn, scope = "shell") { (this.listeners[ev] = this.listeners[ev] || []).push({ fn, scope }); },
    dropModuleListeners() { for (const k of Object.keys(this.listeners)) this.listeners[k] = this.listeners[k].filter(l => l.scope !== "module"); },
    emit(ev, ...a) { (this.listeners[ev] || []).slice().forEach(l => l.fn(...a)); },
  };

  // ---- start-up: plain data files -> pristine copy -> committed overrides -> unsaved work from this browser ----
  app.start = () => {
    app.pristine = S.snapshot();
    app.savedOverrides = normalise(FG.OVERRIDES || {});
    let work = null;
    try { work = ls && JSON.parse(ls.getItem(WORK_KEY) || "null"); } catch (e) { /* ignore */ }
    FG.applyOverrides(S.copy(work || app.savedOverrides));
    app.restoredWork = !!work && !S.deepEqual(normalise(work), app.savedOverrides);
    app.history = new S.History(S.snapshot());
    app.overrides = S.diff(app.pristine, S.snapshot());
    // images staged in an earlier visit come back a moment later (IndexedDB is asynchronous)
    S.assets.load().then(n => { if (n) { app.syncUi(); app.emit("assets"); app.emit("change"); S.toast(`Restored ${n} unsaved image${n === 1 ? "" : "s"} from this browser.`, "info", 5000); } });
  };

  // assets/ui files are cached by a version number; it goes up by one while an unsaved change in that folder is waiting
  app.syncUi = () => S.assets.syncVersion(app.savedOverrides.ui && app.savedOverrides.ui.version !== undefined ? app.savedOverrides.ui.version : app.pristine.ui.version);

  app.unsaved = () => !S.deepEqual(app.overrides, app.savedOverrides) || S.assets.pendingCount() > 0;

  // After any edit (called by the editors): record it for undo, recompute what would be saved, autosave in this browser.
  app.commit = (label, merge = false) => {
    app.syncUi();
    const snap = S.snapshot();
    try { app.overrides = S.diff(app.pristine, snap); } catch (e) { S.toast(e.message, "error"); return; }
    app.history.push(snap, label, merge);
    if (ls) { try { ls.setItem(WORK_KEY, JSON.stringify(app.overrides)); } catch (e) { /* storage full: ignore */ } }
    app.emit("change");
  };
  app.undo = () => { const s = app.history.undo(); if (s) app.travel(s); };
  app.redo = () => { const s = app.history.redo(); if (s) app.travel(s); };
  app.travel = snap => {
    S.restore(snap);
    app.overrides = S.diff(app.pristine, snap);
    if (ls) ls.setItem(WORK_KEY, JSON.stringify(app.overrides));
    app.emit("restore");
    app.emit("change");
  };
  // Replace everything with an overrides object (e.g. loaded from the branch) as one undoable step.
  app.load = overrides => {
    S.restore(app.pristine);
    FG.applyOverrides(S.copy(overrides));
    app.commit("Load saved edits");
    app.emit("restore");
  };

  // ---- GitHub settings ----
  const ghDefaults = { owner: "DreamyAkemi", repo: "FloofQuest", branch: "studio-edits", base: "main", token: "" };
  // the repository was called floofgens_gacha before it was renamed: saved settings that still say so move to the new name
  app.ghSettings = () => { try { const v = Object.assign({}, ghDefaults, JSON.parse(ls.getItem(GH_KEY) || "{}")); if (v.repo === "floofgens_gacha") v.repo = ghDefaults.repo; return v; } catch (e) { return Object.assign({}, ghDefaults); } };
  const saveGhSettings = v => { if (ls) ls.setItem(GH_KEY, JSON.stringify(v)); };

  const download = (name, text) => {
    const a = h("a", { href: URL.createObjectURL(new Blob([text], { type: "text/javascript" })), download: name });
    document.body.append(a); a.click(); a.remove();
  };

  // ---- save dialog ----
  app.openSave = () => {
    const gh = app.ghSettings();
    const o = app.overrides, n = S.countEdits(o);
    const input = (key, label, type = "text", ph = "") => h("label", { class: "stack" }, h("span", null, label),
      h("input", { type, class: "text", value: gh[key], placeholder: ph, oninput: e => { gh[key] = e.target.value.trim(); } }));
    const message = h("input", { class: "text", value: `Studio edits: ${n} change${n === 1 ? "" : "s"}` });
    const status = h("div", { class: "save-status" });
    const summary = h("ul", { class: "summary" },
      Object.entries({ "Game numbers": Object.keys(o.battle).length + Object.keys(o.roleStats).length,
        "Character edits": Object.values(o.characters).reduce((a, v) => a + Object.keys(v).length, 0),
        "Enemy, fight and relic edits": S.MAPS.reduce((n, m) => n + Object.values(o[m] || {}).reduce((a, v) => a + Object.keys(v).length, 0), 0),
        "New characters, enemies, fights, relics": ((o.added || {}).characters || []).length + S.MAPS.reduce((n, m) => n + Object.keys((o.added || {})[m] || {}).length, 0),
        "Removed": ((o.removed || {}).characters || []).length + S.MAPS.reduce((n, m) => n + ((o.removed || {})[m] || []).length, 0),
        "Images (new, replaced, deleted)": S.assets.pendingCount() })
        .filter(([, v]) => v).map(([k, v]) => h("li", null, `${k}: ${v}`)));
    const file = "data/dev-overrides.js";
    const body = h("div", { class: "save" },
      n || S.assets.pendingCount() ? summary : h("p", null, "Nothing has changed since the last save."),
      h("label", { class: "stack" }, h("span", null, "Commit message"), message),
      h("details", { class: "gh", open: !gh.token },
        h("summary", null, "GitHub connection"),
        h("p", { class: "muted" }, "Studio saves by committing to a branch of the repository, so nothing goes live until you merge it. It needs a fine-grained token with “Contents: read and write” on this repository. The token stays in this browser only."),
        h("div", { class: "fields" }, input("owner", "Owner"), input("repo", "Repository"), input("branch", "Branch to save to"), input("base", "Branch it starts from")),
        input("token", "Token", "password", "github_pat_…")),
      status);
    const say = (text, kind = "") => { status.className = `save-status ${kind}`; S.clear(status); status.append(...(Array.isArray(text) ? text : [text])); };
    S.modal("Save", body, [
      { label: "Download file", onclick: () => { download("dev-overrides.js", S.overridesFile(o)); if (S.assets.pendingCount()) S.toast("Images are not in that file: they need Save to GitHub (or download them one by one from the Assets tab).", "info", 7000); } },
      { label: "Save to GitHub", primary: true, onclick: async () => {
        saveGhSettings(gh);
        if (!gh.token) return say("Paste a token first (GitHub connection).", "error");
        say("Saving…");
        try {
          const api = S.github(gh);
          const files = [{ path: file, text: S.overridesFile(o) }];
          const pending = S.assets.pending();
          if (pending.length) {
            files.push(...await S.stagedCommitFiles(new Map(pending), S.assets.encodeBase64));
            files.push({ path: "studio/asset-manifest.js", text: S.manifestFile(S.updateManifest(S.assets.manifest, new Map(pending))) });
          }
          const res = await api.commit(files, message.value || "Studio edits");
          app.savedOverrides = normalise(o);
          S.assets.markSaved();
          app.emit("change");
          say([h("b", null, "Saved. "), h("a", { href: res.commitUrl, target: "_blank", rel: "noopener" }, "View the commit"), " · ",
            h("a", { href: api.pullRequestUrl(), target: "_blank", rel: "noopener" }, "Open a pull request to publish it")], "ok");
        } catch (e) { say(e.message, "error"); }
      } },
    ]);
  };

  // ---- bars ----
  const modules = () => [
    { id: "data", title: "Data", icon: "▤", tip: "Characters, enemies, game numbers" },
    { id: "lab", title: "Balance Lab", icon: "⚖", tip: "Simulate fights to compare changes", soon: !S.modules.lab },
    { id: "assets", title: "Assets", icon: "▣", tip: "Portraits, icons and UI art", soon: !S.modules.assets },
    { id: "encounters", title: "Encounters", icon: "⚔", tip: "Waves, enemies and relics", soon: !S.modules.encounters },
    { id: "fx", title: "VFX Studio", icon: "✷", tip: "Compose combat effects: sprite sheets, layers, timeline, live battle preview", soon: !S.modules.fx },
    { id: "audio", title: "Audio", icon: "♪", tip: "Sounds and music", soon: !S.modules.audio },
  ];

  app.build = () => {
    const root = document.getElementById("studio");
    S.clear(root);
    const tabs = h("nav", { class: "tabs" });
    const main = h("main", { class: "main" });
    const status = h("footer", { class: "status" });
    root.append(h("header", { class: "top" }, h("div", { class: "brand" }, h("b", null, "FloofStudio"), h("small", null, `v${FG.VERSION || ""}`)), tabs,
      h("div", { class: "grow" }), h("a", { class: "btn", href: "../?dev&studio", target: "_blank", rel: "noopener", title: "Opens the game with your current edits (not saved anywhere else)" }, "Play with these edits ↗")), main, status);

    const drawTabs = () => {
      S.clear(tabs);
      modules().forEach(m => tabs.append(h("button", { class: `tab ${m.id === app.module ? "on" : ""} ${m.soon ? "soon" : ""}`, title: m.soon ? `${m.tip} (coming soon)` : m.tip, disabled: m.soon,
        onclick: () => { app.module = m.id; drawTabs(); mount(); } }, h("span", { class: "ico" }, m.icon), m.title)));
    };
    const mount = () => { const prev = S.modules[app.mountedModule]; if (prev && prev.unmount) prev.unmount(); app.mountedModule = app.module; app.dropModuleListeners(); S.clear(main); main.className = "main"; const mod = S.modules[app.module]; if (mod) mod.mount(main, app); };
    app.remount = mount;

    const undoBtn = h("button", { class: "btn small", onclick: app.undo, title: "Undo (Ctrl+Z)" }, "↶ Undo");
    const redoBtn = h("button", { class: "btn small", onclick: app.redo, title: "Redo (Ctrl+Y)" }, "↷ Redo");
    const state = h("span", { class: "state" }), last = h("span", { class: "muted" });
    const saveBtn = h("button", { class: "btn primary", onclick: app.openSave, title: "Save (Ctrl+S)" }, "Save…");
    status.append(undoBtn, redoBtn, state, last, h("span", { class: "grow" }), saveBtn);
    const drawStatus = () => {
      const n = S.countEdits(app.overrides), imgs = S.assets.pendingCount();
      const words = `${n} change${n === 1 ? "" : "s"}${imgs ? ` + ${imgs} image${imgs === 1 ? "" : "s"}` : ""}`;
      state.className = `state ${app.unsaved() ? "dirty" : "clean"}`;
      state.textContent = app.unsaved() ? `● ${words} not saved` : n ? `✓ ${n} change${n === 1 ? "" : "s"} saved` : "No changes";
      last.textContent = app.history.canUndo ? `Last: ${app.history.label}` : "";
      undoBtn.disabled = !app.history.canUndo; redoBtn.disabled = !app.history.canRedo;
    };
    app.on("change", drawStatus);
    drawTabs(); mount(); drawStatus();
    if (app.restoredWork) S.toast("Restored your unsaved edits from this browser.", "info", 5000);

    addEventListener("keydown", e => {
      const k = e.key.toLowerCase();
      if (!(e.ctrlKey || e.metaKey)) return;
      if (k === "z" && !e.shiftKey) { e.preventDefault(); app.undo(); }
      else if (k === "y" || (k === "z" && e.shiftKey)) { e.preventDefault(); app.redo(); }
      else if (k === "s") { e.preventDefault(); app.openSave(); }
    });
    addEventListener("beforeunload", e => { if (app.unsaved()) { e.preventDefault(); e.returnValue = ""; } });
  };

  S.modules = S.modules || {};
  addEventListener("DOMContentLoaded", () => { app.start(); app.build(); });
})();
