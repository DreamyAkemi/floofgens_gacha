// Applies FG.OVERRIDES (data/dev-overrides.js, plus this browser's unsaved dev/Studio edits) on top of the data files.
//
// Format (all parts optional):
//   battle / roleStats / uiAssets / ui / vfx / audio / skins    { "dotted.path": value }
//   characters / enemies / encounters / relics    { "<name or id>": { "dotted.path": value } }
//   added                   { characters: [ fullCharacter ], enemies|encounters|relics: { id: fullEntry } }   whole entries that do not exist in the data files
//   removed                 { characters: [ name ], enemies|encounters|relics: [ id ] }                        entries taken out of the game
// A path value of { "$unset": true } deletes that key. Arrays are always replaced whole.
FG.setPath = (obj, path, value) => {
  const keys = path.split(".");
  const last = keys.pop();
  for (const k of keys) obj = obj[k] = obj[k] || {};   // create missing levels (e.g. a character's first "stats")
  obj[last] = value;
};
FG.unsetPath = (obj, path) => {
  const keys = path.split(".");
  const last = keys.pop();
  for (const k of keys) { obj = obj && obj[k]; if (obj === undefined || obj === null) return; }
  if (Array.isArray(obj)) obj.splice(Number(last), 1); else delete obj[last];
};
FG.getPath = (obj, path) => path.split(".").reduce((o, k) => (o === undefined || o === null ? undefined : o[k]), obj);

FG.overrideTargets = () => ({
  battle: FG.BATTLE,
  roleStats: FG.ROLE_STATS,
  uiAssets: FG.UI_ASSETS,   // which file fills each art slot of the battle screen
  ui: FG.UI_META,           // { version }: cache-busting number for assets/ui
  vfx: FG.VFX,              // the VFX library (FG.VFX.fx, data/fx-*.js)
  audio: FG.AUDIO,          // sound effects and songs (data/audio-data.js)
  skins: FG.SKINS,          // portrait skins per character (data/skins.js)
  enemies: FG.enemies,
  encounters: FG.encounters,
  relics: FG.relics,
  characters: Object.fromEntries(FG.characters.map(c => [c.name, c])),
});

const copy = o => JSON.parse(JSON.stringify(o));
const FLAT = ["battle", "roleStats", "uiAssets", "ui", "vfx", "audio", "skins"];
const MAPS = ["enemies", "encounters", "relics"];   // sections that are { id: entry } objects (characters are a list, keyed by name)   // sections that are one { "dotted.path": value } map
const isUnset = v => v && typeof v === "object" && !Array.isArray(v) && v.$unset === true;

FG.applyOverrides = overrides => {
  // whole entries first, so path edits can also reach an added character
  const add = overrides.added || {}, rem = overrides.removed || {};
  for (const c of add.characters || []) if (!FG.characters.some(x => x.name === c.name)) FG.characters.push(copy(c));
  for (const name of rem.characters || []) { const i = FG.characters.findIndex(c => c.name === name); if (i >= 0) FG.characters.splice(i, 1); }
  for (const map of MAPS) {
    for (const [id, e] of Object.entries(add[map] || {})) if (!FG[map][id]) FG[map][id] = copy(e);
    for (const id of rem[map] || []) delete FG[map][id];
  }

  const targets = FG.overrideTargets();
  for (const [section, entries] of Object.entries(overrides)) {
    if (section === "added" || section === "removed" || !targets[section]) continue;
    for (const [key, val] of Object.entries(entries)) {
      if (FLAT.includes(section)) {
        // flat: key is a path inside the section object
        try { isUnset(val) ? FG.unsetPath(targets[section], key) : FG.setPath(targets[section], key, val); } catch (e) { console.warn("override skipped", section, key); }
      } else if (targets[section][key]) {
        for (const [path, v] of Object.entries(val)) {
          try { isUnset(v) ? FG.unsetPath(targets[section][key], path) : FG.setPath(targets[section][key], path, v); } catch (e) { console.warn("override skipped", key, path); }
        }
      }
    }
  }
};

// Merge `extra` into `base` (both in the format above); `extra` wins. Used to stack browser-local edits on the committed file.
FG.mergeOverrides = (base, extra) => {
  for (const [section, entries] of Object.entries(extra || {})) {
    if (FLAT.includes(section)) base[section] = Object.assign(base[section] || {}, entries);
    else if (section === "added") {
      const a = base.added = base.added || {};
      if (entries.characters) a.characters = [...(a.characters || []).filter(c => !entries.characters.some(x => x.name === c.name)), ...entries.characters];
      for (const map of MAPS) if (entries[map]) a[map] = Object.assign(a[map] || {}, entries[map]);
    } else if (section === "removed") {
      const r = base.removed = base.removed || {};
      for (const k of ["characters", ...MAPS]) if (entries[k]) r[k] = [...new Set([...(r[k] || []), ...entries[k]])];
    } else {
      base[section] = base[section] || {};
      for (const [key, val] of Object.entries(entries)) base[section][key] = Object.assign(base[section][key] || {}, val);
    }
  }
  return base;
};

(() => {
  if (FG.NO_OVERRIDES) return;   // the Studio loads the plain data files and applies the overrides itself
  // Unsaved dev edits live in localStorage and only apply when dev mode is on.
  let local = null;
  try {
    const ls = typeof localStorage !== "undefined" ? localStorage : null;
    if (ls && typeof location !== "undefined") {
      const q = new URLSearchParams(location.search).get("dev");
      if (q === "0") { ls.removeItem("fg-dev"); ls.removeItem("fg-dev-overrides"); }
      else if (q !== null) ls.setItem("fg-dev", "1");
      if (ls.getItem("fg-dev") === "1" && ls.getItem("fg-dev-overrides")) local = JSON.parse(ls.getItem("fg-dev-overrides"));
      // ?studio: play with the edits FloofStudio has in this browser instead of the committed file (they already contain it)
      if (new URLSearchParams(location.search).get("studio") !== null && ls.getItem("fg-studio-working")) {
        FG.OVERRIDES = JSON.parse(ls.getItem("fg-studio-working"));
        FG.applyOverrides(FG.OVERRIDES);
        local = null;
        return;
      }
    }
  } catch (e) { /* no storage: ignore */ }
  FG.applyOverrides(FG.OVERRIDES);
  if (local) {
    FG.applyOverrides(local);
    FG.mergeOverrides(FG.OVERRIDES, local);   // so the panel exports committed + unsaved edits together
  }
})();
