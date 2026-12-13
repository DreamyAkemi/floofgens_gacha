// Asset helpers that need no browser: who uses a file, crop and resize maths, the file manifest, and the list of files to commit.
FG.Studio = FG.Studio || {};
(() => {
  const S = FG.Studio;

  // The folders shown in the library, with what the art in them is for.
  S.ASSET_FOLDERS = [
    { id: "portraits", path: "assets/portraits/", title: "Portraits", aspect: 1, size: 680, help: "Character art: square, 680 × 680 WebP." },
    { id: "skins", path: "assets/portraits/skins/", title: "Skins", aspect: 1, size: 680, help: "Alternate portraits (skins): square, 680 × 680 transparent WebP. Give one to a character in the Data tab, “Skins” section." },
    { id: "enemies", path: "assets/enemies/", title: "Enemies", aspect: 1, size: 680, help: "Enemy portraits: square, 680 × 680 transparent WebP, facing left. Listed by enemy name in FG.ENEMY_ART (data/enemies.js)." },
    { id: "ui", path: "assets/ui/", title: "Battle UI", aspect: null, help: "Frames, ribbons, buttons, icons and bars of the battle screen. Each file fills a slot (see UI slots)." },
    { id: "icons", path: "assets/icons/", title: "Element icons", aspect: 1, help: "The element badges (and the ultimate icon)." },
    { id: "fx", path: "assets/fx/", title: "Effect art", aspect: null, help: "Pictures and sprite sheets used by animations (Effects tab). A sheet is frames side by side or in a grid; tell the layer how many." },
    { id: "tutorial", path: "assets/tutorial/", title: "Tutorial", aspect: null, help: "Pictures used by the how-to-play pages." },
    { id: "stages", path: "assets/stages/", title: "Stage backgrounds", aspect: 16 / 9, size: 1600, help: "The battlefield behind the cards, one per fight (Encounters tab, “Battle background”): 1600 × 900 WebP, painted scenes." },
    { id: "unique", path: "assets/unique/", title: "Unique effects", aspect: 1, size: 60, help: "Icons of the characters' unique effects (shown at the bottom of their card): 60 × 60." },
  ];
  // A file belongs to the folder that holds it directly (assets/portraits/skins/x.webp is in Skins, not Portraits).
  S.inFolder = (path, folder) => path.startsWith(folder.path) && !path.slice(folder.path.length).includes("/");
  S.folderOf = path => S.ASSET_FOLDERS.find(f => S.inFolder(path, f));
  S.assetExt = path => (path.match(/\.([a-z0-9]+)$/i) || [, ""])[1].toLowerCase();
  S.slugify = s => s.toLowerCase().replace(/\.[a-z0-9]+$/i, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "image";

  // ---- who uses a file (from the game data; code that names a file directly is flagged separately) ----
  // Returns [{ kind, label }]
  S.assetUsage = path => {
    const out = [];
    for (const c of FG.characters) if (c.image === path) out.push({ kind: "character", label: `${c.name}'s portrait` });
    for (const [id, e] of Object.entries(FG.enemies)) if (e.image === path) out.push({ kind: "enemy", label: `${e.name || id} (enemy image)` });
    for (const [name, list] of Object.entries(FG.SKINS || {})) for (const sk of list || []) if (sk.image === path) out.push({ kind: "skin", label: `${name}'s “${sk.name}” skin` });
    for (const [name, el] of Object.entries(FG.ELEMENTS)) if (el.icon === path) out.push({ kind: "element", label: `${name} element icon` });
    if (FG.ELEMENT_NONE && FG.ELEMENT_NONE.icon === path) out.push({ kind: "element", label: "Neutral (None) element icon" });
    const walk = (o, trail) => {
      for (const [k, v] of Object.entries(o || {})) {
        if (typeof v === "string") { if (v === path) out.push({ kind: "slot", label: `UI slot ${[...trail, k].join(" / ")}`, slot: [...trail, k].join(".") }); }
        else if (v && typeof v === "object") walk(v, [...trail, k]);
      }
    };
    walk(FG.UI_ASSETS, []);
    for (const [kind, group] of Object.entries(FG.VFX || {})) for (const [id, pr] of Object.entries(group)) (pr.layers || []).forEach((L, i) => { if (L.img === path || (L.sprite && L.sprite.src === path)) out.push({ kind: "vfx", label: `${kind === "fx" ? "VFX effect" : "Animation"} ${pr.name || id}, layer ${i + 1}` }); });
    return out;
  };
  // Files the game code names directly (so they must not be deleted from here).
  S.CODE_ASSETS = ["assets/icons/ultimate.svg"];
  S.assetInCode = path => S.CODE_ASSETS.includes(path) || path.startsWith("assets/tutorial/");

  // ---- crop and size ----
  // Largest rectangle of aspect `aspect` (w / h) inside a source of sw x sh, shrunk by `zoom` (>= 1), centred on (cx, cy) (source
  // pixels) but kept inside the picture. Returns { x, y, w, h } in source pixels.
  S.cropRect = (sw, sh, aspect, zoom = 1, cx = sw / 2, cy = sh / 2) => {
    let w = sw, h = sh;
    if (aspect) { if (sw / sh > aspect) w = sh * aspect; else h = sw / aspect; }
    w /= Math.max(1, zoom); h /= Math.max(1, zoom);
    const x = Math.min(Math.max(cx - w / 2, 0), sw - w), y = Math.min(Math.max(cy - h / 2, 0), sh - h);
    return { x, y, w, h };
  };
  // Output size for a crop of the given shape: `width` wide (never bigger than the crop itself unless `allowUpscale`).
  S.outputSize = (crop, width, allowUpscale = false) => {
    const w = Math.max(1, Math.round(allowUpscale ? width : Math.min(width, crop.w)));
    return { w, h: Math.max(1, Math.round(w * crop.h / crop.w)) };
  };

  // ---- the file manifest (studio/asset-manifest.js): [{ path, bytes }] sorted by path ----
  S.sortManifest = list => list.slice().sort((a, b) => (a.path < b.path ? -1 : 1));
  // staged: Map path -> { kind: "put" | "delete", bytes, saved? }; saved entries are already committed
  S.updateManifest = (manifest, staged) => {
    const m = new Map(manifest.map(e => [e.path, e]));
    for (const [path, s] of staged) {
      if (s.kind === "delete") m.delete(path); else m.set(path, { path, bytes: s.bytes });
    }
    return S.sortManifest([...m.values()]);
  };
  S.manifestFile = manifest => `// The image files of the game, for FloofStudio's library (a browser cannot list a folder). Rewritten by Studio's Save and by
// tools/build-asset-manifest.js. Do not hand-edit.
FG.ASSET_MANIFEST = [\n${S.sortManifest(manifest).map(e => ` { "path": ${JSON.stringify(e.path)}, "bytes": ${e.bytes} }`).join(",\n")}\n];\n`;

  // Files to put in a commit for the staged image changes: [{ path, base64 } | { path, delete: true }].
  // `encode(blob)` -> base64 string (async); injected so tests need no browser.
  S.stagedCommitFiles = async (staged, encode) => {
    const files = [];
    for (const [path, s] of staged) {
      if (s.saved) continue;
      files.push(s.kind === "delete" ? { path, delete: true } : { path, base64: await encode(s.blob) });
    }
    return files;
  };
})();
