// Applies FG.OVERRIDES (data/dev-overrides.js, plus this browser's unsaved dev edits) on top of the data files.
FG.setPath = (obj, path, value) => {
  const keys = path.split(".");
  const last = keys.pop();
  for (const k of keys) obj = obj[k] = obj[k] || {};   // create missing levels (e.g. a character's first "stats")
  obj[last] = value;
};
FG.overrideTargets = () => ({
  battle: FG.BATTLE,
  roleStats: FG.ROLE_STATS,
  enemies: FG.enemies,
  characters: Object.fromEntries(FG.characters.map(c => [c.name, c])),
});
FG.applyOverrides = overrides => {
  const targets = FG.overrideTargets();
  for (const [section, entries] of Object.entries(overrides)) {
    for (const [key, val] of Object.entries(entries)) {
      if (section === "battle" || section === "roleStats") {
        // flat: key is a path inside the section object
        try { FG.setPath(targets[section], key, val); } catch (e) { console.warn("override skipped", section, key); }
      } else {
        for (const [path, v] of Object.entries(val)) {
          try { FG.setPath(targets[section][key], path, v); } catch (e) { console.warn("override skipped", key, path); }
        }
      }
    }
  }
};

(() => {
  // Unsaved dev edits live in localStorage and only apply when dev mode is on.
  let local = null;
  try {
    const ls = typeof localStorage !== "undefined" ? localStorage : null;
    if (ls && typeof location !== "undefined") {
      const q = new URLSearchParams(location.search).get("dev");
      if (q === "0") { ls.removeItem("fg-dev"); ls.removeItem("fg-dev-overrides"); }
      else if (q !== null) ls.setItem("fg-dev", "1");
      if (ls.getItem("fg-dev") === "1" && ls.getItem("fg-dev-overrides")) local = JSON.parse(ls.getItem("fg-dev-overrides"));
    }
  } catch (e) { /* no storage: ignore */ }
  FG.applyOverrides(FG.OVERRIDES);
  if (local) {
    FG.applyOverrides(local);
    // merge so the panel exports committed + unsaved edits together
    for (const [section, entries] of Object.entries(local)) {
      for (const [key, val] of Object.entries(entries)) {
        if (section === "battle" || section === "roleStats") FG.OVERRIDES[section][key] = val;
        else FG.OVERRIDES[section][key] = Object.assign(FG.OVERRIDES[section][key] || {}, val);
      }
    }
  }
})();
