// Assets module: library of the game's images, replace / add / delete with the image editor, UI slots, and the picker used by other forms.
FG.Studio = FG.Studio || {};
FG.Studio.modules = FG.Studio.modules || {};
(() => {
  const S = FG.Studio, { h } = S, A = S.assets;
  const view = { folder: "portraits", selected: null, filter: "" };   // survives switching tabs
  const kb = n => (n >= 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);
  const base = path => path.split("/").pop();
  const IMAGE_RE = /\.(webp|png|jpe?g|gif|svg)$/i;

  const SLOT_HELP = {
    background: "Parchment board with leaf corners behind the whole battle", menuCardFrame: "Frame of the cards in the Characters menu", cardFrame: "Parchment card every character and enemy sits on",
    nameRibbon: "Green banner under the active character's portrait", ribbon: "Brown torn ribbon (not used yet)", fancyRibbon: "The long green ribbon across the middle",
    button: "Parchment label: wave label, enemy move labels, Fast / Leave and general buttons", abilityButton: "Ability buttons", skillPoint: "A full skill point",
    skillPointEmpty: "An empty skill point (also the ultimate gauge frame)", hpBar: "Health bar fill (tiles sideways; enemies get it tinted red)", vine: "Leaf decoration on the action panel corners",
    enemyIcon: "Stands in for enemies in the chat log", icons: "Ability type icons", statusIcons: "Small badges on a card while a buff / debuff is active", rarityTags: "Brush-stroke tags on the character menu cards", roleIcons: "Role icons",
  };
  const slots = () => {   // flatten FG.UI_ASSETS -> [{ slot: "icons.heal", value }]
    const out = [];
    const walk = (o, trail) => { for (const [k, v] of Object.entries(o)) { if (v && typeof v === "object") walk(v, [...trail, k]); else out.push({ slot: [...trail, k].join("."), value: v }); } };
    walk(FG.UI_ASSETS, []);
    return out;
  };

  // ---- flows ----
  const askFile = accept => new Promise(resolve => {
    const input = h("input", { type: "file", accept: accept || "image/*", style: { display: "none" } });
    input.addEventListener("change", () => { resolve(input.files[0] || null); input.remove(); });
    input.addEventListener("cancel", () => { resolve(null); input.remove(); });
    document.body.append(input); input.click();
  });

  // Replace the picture of an existing file. `file` may come from a drop.
  S.replaceAsset = async (path, file) => {
    file = file || await askFile(S.assetExt(path) === "svg" ? ".svg,image/svg+xml" : "image/*");
    if (!file) return false;
    const dims = await A.dimensions(path);
    const aspect = dims && dims.w ? dims.w / dims.h : null;
    const res = await S.imageEditor({ file, aspect, width: dims ? dims.w : 1000, ext: S.assetExt(path), title: `Replace ${base(path)}` });
    if (!res) return false;
    A.put(path, res.blob, { w: res.w, h: res.h });
    S.toast(`${base(path)} is staged. Press Save to publish it.`, "info");
    return true;
  };

  // Add a new image to a folder; resolves to its path (or null).
  S.addAsset = async (folderId, file) => {
    const folder = S.ASSET_FOLDERS.find(f => f.id === folderId) || S.ASSET_FOLDERS[0];
    file = file || await askFile();
    if (!file) return null;
    const isSvg = /svg/i.test(file.type) || /\.svg$/i.test(file.name);
    const name = await S.prompt("New image", `File name in ${folder.path}`, S.slugify(file.name));
    if (!name) return null;
    const ext = isSvg ? "svg" : "webp", path = `${folder.path}${S.slugify(name)}.${ext}`;
    if (A.list().some(e => e.path === path && A.state(path) !== "deleted")) { S.toast(`${path} already exists: use Replace on it instead.`, "error"); return null; }
    const res = await S.imageEditor({ file, aspect: folder.aspect, width: folder.size || 1000, ext, title: `Add ${base(path)}` });
    if (!res) return null;
    A.put(path, res.blob, { w: res.w, h: res.h, isNew: true });
    S.toast(`${base(path)} is staged. Press Save to publish it.`, "info");
    return path;
  };

  // ---- tiles ----
  const tile = (e, { on, onclick, small }) => {
    const st = A.state(e.path), used = S.assetUsage(e.path).length > 0 || S.assetInCode(e.path);
    return h("button", { class: `tile ${on ? "on" : ""} ${small ? "small" : ""} ${st || ""}`, title: e.path, onclick },
      h("div", { class: "thumb checker" }, st === "deleted" ? h("span", { class: "gone" }, "deleted") : h("img", { src: A.url(e.path), alt: "", loading: "lazy" })),
      h("span", { class: "tname" }, base(e.path)),
      h("span", { class: "tbadges" }, st ? h("i", { class: `badge ${st}` }, st) : null, !used && !st ? h("i", { class: "badge unused", title: "No character, enemy, element or UI slot uses this file" }, "unused") : null));
  };

  // ---- picker (used by other forms) ----
  // S.pickAsset({ folder: "portraits" | null, current, title }) -> Promise<path | null>
  S.pickAsset = ({ folder = null, current = "", title = "Choose an image" }) => new Promise(resolve => {
    const wanted = folder ? S.ASSET_FOLDERS.filter(f => f.id === folder) : S.ASSET_FOLDERS;
    const grid = h("div", { class: "grid picker-grid" });
    const q = h("input", { type: "search", class: "text", placeholder: "Search…" });
    let modal;
    const pick = p => { modal.close(); resolve(p); };
    const draw = () => {
      S.clear(grid);
      for (const e of A.list().filter(x => IMAGE_RE.test(x.path) && wanted.some(f => x.path.startsWith(f.path)) && A.state(x.path) !== "deleted" && x.path.toLowerCase().includes(q.value.toLowerCase())))
        grid.append(tile(e, { on: e.path === current, small: true, onclick: () => pick(e.path) }));
    };
    q.addEventListener("input", draw);
    const up = h("button", { class: "btn small", onclick: async () => { const p = await S.addAsset(wanted[0].id); if (p) pick(p); } }, "Upload a new image…");
    modal = S.modal(title, h("div", { class: "picker" }, h("div", { class: "row" }, q, up), grid), [{ label: "Cancel", onclick: c => { c(); resolve(null); } }]);
    modal.box.classList.add("wide");
    draw();
  });

  // ---- the module ----
  S.modules.assets = {
    mount(main, app) {
      main.classList.add("three");
      const list = h("aside", { class: "list" }), center = h("section", { class: "center" }), side = h("aside", { class: "inspector" });
      main.append(list, center, side);
      const folders = () => [...S.ASSET_FOLDERS.map(f => ({ id: f.id, title: f.title, count: A.list().filter(e => e.path.startsWith(f.path) && A.state(e.path) !== "deleted").length })),
        { id: "slots", title: "UI slots", count: slots().length }, { id: "pending", title: "Pending changes", count: A.pendingCount() }];

      const drawList = () => {
        S.clear(list);
        list.append(h("div", { class: "group" }, "Library"), ...folders().map(f => h("button", { class: `row-item ${view.folder === f.id ? "on" : ""}`, onclick: () => { view.folder = f.id; view.selected = null; drawAll(); } },
          h("span", { class: "dot-ico" }, f.id === "slots" ? "◧" : f.id === "pending" ? "●" : "▣"), h("span", { class: "names" }, h("b", null, f.title), h("small", null, f.id === "pending" ? (f.count ? "not saved yet" : "nothing waiting") : `${f.count} ${f.id === "slots" ? "slots" : "files"}`)),
          f.id === "pending" && f.count ? h("span", { class: "mark edit" }, f.count) : null)),
          h("div", { class: "list-note" }, "Drop a picture onto a file to replace it, or onto the grid to add a new one."));
      };

      const header = (title, extra) => h("header", { class: "ed-head" }, h("h2", null, title), h("span", { class: "grow" }), extra);
      const drawCenter = () => {
        S.clear(center);
        if (view.folder === "slots") return drawSlots();
        if (view.folder === "pending") return drawPending();
        const folder = S.ASSET_FOLDERS.find(f => f.id === view.folder);
        const q = h("input", { type: "search", class: "text narrow", placeholder: "Search…", value: view.filter, oninput: e => { view.filter = e.target.value; drawGrid(); } });
        center.append(header(folder.title, [q, h("button", { class: "btn small primary", onclick: async () => { const p = await S.addAsset(folder.id); if (p) { view.selected = p; drawAll(); } } }, "+ Add image")]), h("p", { class: "muted" }, folder.help));
        const grid = h("div", { class: "grid" });
        center.append(grid);
        const drawGrid = () => {
          S.clear(grid);
          for (const e of A.list().filter(x => x.path.startsWith(folder.path) && IMAGE_RE.test(x.path) && x.path.toLowerCase().includes(view.filter.toLowerCase())))
            grid.append(tile(e, { on: view.selected === e.path, onclick: () => { view.selected = e.path; drawGrid(); drawSide(); } }));
        };
        drawGrid();
        // drops: onto a tile = replace that file; elsewhere on the grid = add a new one
        center.ondragover = e => { e.preventDefault(); };
        center.ondrop = async e => {
          e.preventDefault();
          const file = e.dataTransfer.files[0]; if (!file) return;
          const t = e.target.closest(".tile");
          if (t) { const ok = await S.replaceAsset(t.title, file); if (ok) { view.selected = t.title; drawAll(); } }
          else { const p = await S.addAsset(folder.id, file); if (p) { view.selected = p; drawAll(); } }
        };
      };

      const drawSlots = () => {
        center.append(header("UI slots"), h("p", { class: "muted" }, "Each slot is a place in the battle screen that shows one picture. Change which file fills it, or clear it to fall back to the plain look."));
        center.append(h("div", { class: "slots" }, slots().map(({ slot, value }) => {
          const top = slot.split(".")[0], pristineVal = FG.getPath(app.pristine.uiAssets, slot);
          return h("div", { class: "slot" },
            h("div", { class: "thumb checker small" }, value ? h("img", { src: A.url(value), alt: "" }) : h("span", { class: "muted" }, "none")),
            h("div", { class: "slot-info" }, h("b", null, slot), h("small", null, (slot.includes(".") ? `${SLOT_HELP[top] || ""}` : SLOT_HELP[slot]) || ""), h("code", null, value || "(empty: plain look)")),
            h("div", { class: "slot-actions" },
              h("button", { class: "btn small", onclick: async () => { const p = await S.pickAsset({ folder: "ui", current: value, title: `Image for ${slot}` }); if (p) { FG.setPath(FG.UI_ASSETS, slot, p); app.commit(`UI slot ${slot}`); drawAll(); } } }, "Change…"),
              value ? h("button", { class: "btn small", onclick: () => { FG.setPath(FG.UI_ASSETS, slot, null); app.commit(`Clear UI slot ${slot}`); drawAll(); } }, "Clear") : null,
              value !== pristineVal ? h("button", { class: "link", onclick: () => { FG.setPath(FG.UI_ASSETS, slot, pristineVal); app.commit(`Revert UI slot ${slot}`); drawAll(); } }, "revert") : null));
        })));
      };

      const drawPending = () => {
        const items = A.pending();
        center.append(header("Pending changes", items.length ? h("button", { class: "btn small danger", onclick: async () => { if (await S.confirm("Discard images", "Throw away every unsaved image change?", "Discard", true)) { A.revertAll(); drawAll(); } } }, "Discard all") : null));
        if (!items.length) return center.append(h("p", { class: "muted" }, "No image changes waiting. Replaced, added and deleted images show up here until you press Save."));
        center.append(h("div", { class: "grid" }, items.map(([path, s]) => h("div", { class: "pending" }, tile({ path, bytes: s.bytes }, { onclick: () => { view.folder = (S.folderOf(path) || S.ASSET_FOLDERS[0]).id; view.selected = path; drawAll(); } }),
          h("button", { class: "link", onclick: () => { A.revert(path); drawAll(); } }, "revert")))));
      };

      const drawSide = () => {
        S.clear(side);
        if (!view.selected || ["slots", "pending"].includes(view.folder)) return side.append(h("p", { class: "muted pad" }, view.folder === "slots" ? "Slots use the files of the Battle UI folder." : "Pick a picture to see where it is used."));
        const path = view.selected, st = A.state(path), usage = S.assetUsage(path), inCode = S.assetInCode(path);
        const dim = h("span", null, "…"), preview = h("img", { class: "big-preview", src: A.url(path), alt: "" });
        A.dimensions(path).then(d => { dim.textContent = d ? `${d.w} × ${d.h}` : "vector / unknown"; });
        const entry = A.list().find(e => e.path === path);
        const canDelete = st === "new" || (!usage.length && !inCode);
        side.append(h("div", { class: "checker preview-box" }, preview),
          h("h3", null, base(path)),
          h("dl", { class: "meta" }, h("dt", null, "Path"), h("dd", null, h("code", null, path)), h("dt", null, "Size"), h("dd", null, dim, entry ? ` · ${kb(entry.bytes)}` : ""),
            st ? [h("dt", null, "Status"), h("dd", null, st === "new" ? "New (not saved yet)" : st === "changed" ? "Replaced (not saved yet)" : "Will be deleted")] : null),
          h("h3", null, "Used by"),
          usage.length ? h("ul", { class: "used" }, usage.map(u => h("li", null, u.label))) : h("p", { class: "muted" }, inCode ? "Named directly in the game's code." : "Nothing in the game data."),
          ...(st === "deleted" ? [h("button", { class: "btn wide", onclick: () => { A.revert(path); drawAll(); } }, "Undo delete")] : [
            h("button", { class: "btn primary wide", onclick: async () => { if (await S.replaceAsset(path)) drawAll(); } }, "Replace…"),
            st ? h("button", { class: "btn wide", onclick: () => { A.revert(path); if (st === "new") view.selected = null; drawAll(); } }, st === "new" ? "Discard this new image" : "Revert to the saved image") : null,
            h("a", { class: "btn wide", href: A.url(path), download: base(path) }, "Download"),
            h("button", { class: "btn wide danger", disabled: !canDelete, title: canDelete ? "" : (inCode ? "The game's code uses this file directly" : "Something still uses this file: change that first"), onclick: async () => { if (await S.confirm("Delete image", `Delete ${base(path)}? It is removed from the repository when you save.`, "Delete", true)) { A.remove(path); view.selected = null; drawAll(); } } }, "Delete")]));
        side.ondragover = e => e.preventDefault();
        side.ondrop = async e => { e.preventDefault(); const f = e.dataTransfer.files[0]; if (f && await S.replaceAsset(path, f)) drawAll(); };
      };

      const drawAll = () => { drawList(); drawCenter(); drawSide(); };
      app.on("assets", () => { if (document.body.contains(center)) drawAll(); }, "module");
      app.on("restore", () => { if (document.body.contains(center) && view.folder === "slots") drawCenter(); }, "module");
      drawAll();
    },
  };
})();
