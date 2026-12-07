// FloofStudio core: the document model behind the editor. No DOM, so it also runs in Node (tests).
//
// The Studio edits the live game data (FG.characters, FG.enemies, FG.BATTLE, FG.ROLE_STATS) in place, so every preview and the
// real engine see edits at once. Around that it keeps:
//   - a pristine copy of the data files (before any overrides), taken at start-up
//   - a history of snapshots (undo / redo)
//   - a diff of "now" against the pristine copy, written as an overrides object (see js/engine/overrides.js), which is what gets saved
FG.Studio = FG.Studio || {};
(() => {
  const S = FG.Studio;
  const copy = o => JSON.parse(JSON.stringify(o));
  const isObj = v => v !== null && typeof v === "object" && !Array.isArray(v);

  S.deepEqual = (a, b) => {
    if (a === b) return true;
    if (typeof a !== typeof b || a === null || b === null || typeof a !== "object") return false;
    if (Array.isArray(a) !== Array.isArray(b)) return false;
    const ka = Object.keys(a), kb = Object.keys(b);
    return ka.length === kb.length && ka.every(k => Object.prototype.hasOwnProperty.call(b, k) && S.deepEqual(a[k], b[k]));
  };

  // ---- snapshots of the game data ----
  S.SECTIONS = ["characters", "enemies", "encounters", "relics", "battle", "roleStats", "uiAssets", "ui", "vfx", "audio", "skins"];
  S.MAPS = ["enemies", "encounters", "relics"];   // { id: entry } sections
  S.FLAT = ["battle", "roleStats", "uiAssets", "ui", "vfx", "audio", "skins"];
  FG.SKINS = FG.SKINS || {};   // data/skins.js (portrait skins per character)
  S.snapshot = () => copy({ characters: FG.characters, enemies: FG.enemies, encounters: FG.encounters, relics: FG.relics, battle: FG.BATTLE, roleStats: FG.ROLE_STATS, uiAssets: FG.UI_ASSETS, ui: FG.UI_META, vfx: FG.VFX, audio: FG.AUDIO, skins: FG.SKINS });

  const replaceObject = (target, source) => {   // keep the same object (other scripts hold it), swap its contents
    for (const k of Object.keys(target)) delete target[k];
    Object.assign(target, copy(source));
  };
  S.restore = snap => {
    FG.characters.splice(0, FG.characters.length, ...copy(snap.characters));
    replaceObject(FG.enemies, snap.enemies);
    replaceObject(FG.encounters, snap.encounters);
    replaceObject(FG.relics, snap.relics);
    replaceObject(FG.BATTLE, snap.battle);
    replaceObject(FG.ROLE_STATS, snap.roleStats);
    replaceObject(FG.UI_ASSETS, snap.uiAssets);
    replaceObject(FG.UI_META, snap.ui);
    replaceObject(FG.VFX, snap.vfx);
    replaceObject(FG.AUDIO, snap.audio);
    replaceObject(FG.SKINS, snap.skins || {});
  };

  // ---- diff: pristine data -> overrides ----
  const UNSET = () => ({ $unset: true });
  // Objects and same-length arrays are compared key by key / index by index (small, merge-friendly diffs: "moves.1.power");
  // an array whose length changed is replaced whole.
  const container = v => v !== null && typeof v === "object";
  const diffObject = (base, now, prefix, out) => {
    for (const k of Object.keys(now)) {
      const path = prefix ? `${prefix}.${k}` : k;
      if (k.includes(".")) throw new Error(`Studio cannot save the key "${path}": keys cannot contain a dot`);
      if (!(k in base)) out[path] = copy(now[k]);
      else if (container(base[k]) && container(now[k]) && Array.isArray(base[k]) === Array.isArray(now[k])
        && (!Array.isArray(base[k]) || base[k].length === now[k].length)) diffObject(base[k], now[k], path, out);
      else if (!S.deepEqual(base[k], now[k])) out[path] = copy(now[k]);
    }
    for (const k of Object.keys(base)) if (!(k in now)) out[prefix ? `${prefix}.${k}` : k] = UNSET();
    return out;
  };

  // pristine / now: snapshots (see S.snapshot). Returns the overrides that turn pristine into now.
  S.diff = (pristine, now) => {
    const out = { characters: {}, enemies: {}, encounters: {}, relics: {} };
    for (const sec of S.FLAT) out[sec] = diffObject(pristine[sec], now[sec], "", {});
    const added = {}, removed = {};
    const pc = new Map(pristine.characters.map(c => [c.name, c])), nc = new Map(now.characters.map(c => [c.name, c]));
    for (const [name, c] of nc) {
      if (!pc.has(name)) (added.characters = added.characters || []).push(copy(c));
      else { const d = diffObject(pc.get(name), c, "", {}); if (Object.keys(d).length) out.characters[name] = d; }
    }
    for (const name of pc.keys()) if (!nc.has(name)) (removed.characters = removed.characters || []).push(name);
    for (const map of S.MAPS) {
      for (const [id, e] of Object.entries(now[map])) {
        if (!(id in pristine[map])) (added[map] = added[map] || {})[id] = copy(e);
        else { const d = diffObject(pristine[map][id], e, "", {}); if (Object.keys(d).length) out[map][id] = d; }
      }
      for (const id of Object.keys(pristine[map])) if (!(id in now[map])) (removed[map] = removed[map] || []).push(id);
    }
    if (Object.keys(added).length) out.added = added;
    if (Object.keys(removed).length) out.removed = removed;
    return out;
  };

  // Number of changed values, for the status bar.
  S.countEdits = overrides => {
    let n = 0;
    for (const sec of S.FLAT) n += Object.keys(overrides[sec] || {}).length;
    for (const sec of ["characters", ...S.MAPS]) for (const v of Object.values(overrides[sec] || {})) n += Object.keys(v).length;
    const a = overrides.added || {}, r = overrides.removed || {};
    n += (a.characters || []).length + (r.characters || []).length;
    for (const map of S.MAPS) n += Object.keys(a[map] || {}).length + (r[map] || []).length;
    return n;
  };

  // ---- history ----
  S.History = class {
    constructor(initial, limit = 300) { this.limit = limit; this.items = [{ label: "Start", snap: initial }]; this.at = 0; }
    get canUndo() { return this.at > 0; }
    get canRedo() { return this.at < this.items.length - 1; }
    get label() { return this.items[this.at].label; }
    // Record the state after an edit. Same label twice in a row (typing in one field) replaces the last entry instead of adding one.
    push(snap, label, merge = false) {
      if (S.deepEqual(this.items[this.at].snap, snap)) return false;
      this.items.length = this.at + 1;
      if (merge && this.at > 0 && this.items[this.at].label === label) this.items[this.at] = { label, snap };
      else { this.items.push({ label, snap }); this.at++; }
      if (this.items.length > this.limit) { this.items.shift(); this.at--; }
      return true;
    }
    undo() { if (!this.canUndo) return null; return this.items[--this.at].snap; }
    redo() { if (!this.canRedo) return null; return this.items[++this.at].snap; }
  };

  // data/characters.js is a comment header followed by `FG.characters = [ ...JSON... ];`. Given its current text and the roster to
  // write, returns the new text (header kept). With an unchanged roster the text comes back identical.
  const CHAR_MARKER = "FG.characters = ";
  S.charactersFileText = (existing, characters) => {
    const i = existing.indexOf(CHAR_MARKER);
    if (i < 0) throw new Error("data/characters.js does not contain `FG.characters = `");
    return `${existing.slice(0, i + CHAR_MARKER.length)}${S.formatJson(characters)};\n`;
  };

  // JSON in a compact, stable layout: anything that fits in `width` columns stays on one line, the rest is spread out.
  // (Formatting the result again gives the same text, so repeated saves never produce noise in git.)
  S.formatJson = (v, indent = 0, width = 100) => {
    const inline = x => Array.isArray(x) ? (x.length ? `[${x.map(inline).join(", ")}]` : "[]")
      : x && typeof x === "object" ? (Object.keys(x).length ? `{ ${Object.entries(x).map(([k, val]) => `${JSON.stringify(k)}: ${inline(val)}`).join(", ")} }` : "{}")
      : JSON.stringify(x);
    const flat = inline(v);
    if (v === null || typeof v !== "object" || flat.length + indent <= width) return flat;
    const pad = " ".repeat(indent);
    if (Array.isArray(v)) return `[\n${v.map(x => `${pad}  ${S.formatJson(x, indent + 2, width)}`).join(",\n")}\n${pad}]`;
    return `{\n${Object.entries(v).map(([k, val]) => `${pad}  ${JSON.stringify(k)}: ${S.formatJson(val, indent + 2, width)}`).join(",\n")}\n${pad}}`;
  };

  // Overrides that remain after the characters were folded into the data file (everything else still lives in the overrides).
  S.afterFold = overrides => {
    const out = copy(overrides);
    out.characters = {};
    if (out.added) { delete out.added.characters; if (!Object.keys(out.added).length) delete out.added; }
    if (out.removed) { delete out.removed.characters; if (!Object.keys(out.removed).length) delete out.removed; }
    return out;
  };

  // The text written to data/dev-overrides.js.
  S.OVERRIDES_HEADER = `// Edits made in FloofStudio (/studio/) or the in-game dev panel (?dev). Do not hand-edit: save from Studio instead.
// tools/fold-overrides.js merges these edits into the data files and resets this file.
//   battle / roleStats / skins…  : { "dotted.path": value }        e.g. "energySkill.2": 25
//   characters                   : { "Jello": { "basic.power": 90 } }
//   added / removed              : whole characters or enemies added to / taken out of the game
//   { "$unset": true }           : deletes that key
`;
  S.overridesFile = overrides => `${S.OVERRIDES_HEADER}FG.OVERRIDES = ${JSON.stringify(overrides, null, 1)};\n`;
})();
