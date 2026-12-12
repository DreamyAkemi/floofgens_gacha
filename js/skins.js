// Portrait skins at runtime: the skin each character wears (remembered in this browser) and the profile's picker.
// The list itself is data/skins.js (FG.SKINS). Loaded after js/engine/overrides.js, so skins added in FloofStudio count.
// Not loaded by the Studio: it would swap portraits (c.image) that the Studio has to keep as they are in the data.
// Ascended skins (`unlock` set) stay locked until their Gauntlet trial is done (FG.ASCENSIONS, checked by FG.checkAscensions).
(() => {
  const KEY = "floofquest-skins", ASC_KEY = "floofquest-ascensions";
  const load = k => { try { return JSON.parse(localStorage.getItem(k)) || {}; } catch (e) { return {}; } };
  const store = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* private mode: just not remembered */ } };
  const saved = load(KEY), unlocked = load(ASC_KEY);
  FG.skinsOf = c => [{ id: "default", name: "Default", image: c.baseImage || c.image }].concat(FG.SKINS[c.name] || []);
  FG.skinLocked = sk => Boolean(sk && sk.unlock && !unlocked[sk.unlock]);
  FG.skinOf = c => saved[c.name] || "default";
  FG.currentSkin = c => FG.skinsOf(c).find(s => s.id === FG.skinOf(c)) || FG.skinsOf(c)[0];
  // the element of the Ascended skin this character wears, or null: the portrait gets the gold frame and particles
  FG.ascendedOf = c => { const sk = c && FG.currentSkin(c); return sk && sk.ascended && !FG.skinLocked(sk) ? sk.ascended : null; };
  FG.setSkin = (c, id) => {
    let skin = FG.skinsOf(c).find(s => s.id === id) || FG.skinsOf(c)[0];
    if (FG.skinLocked(skin)) skin = FG.skinsOf(c)[0];
    if (!c.baseImage) c.baseImage = c.image;
    c.image = skin.image;
    if (skin.id === "default") delete saved[c.name]; else saved[c.name] = skin.id;
    store(KEY, saved);
  };
  // A finished Gauntlet run: unlock every trial it meets. Returns the newly unlocked ones (for the run's end screen).
  FG.checkAscensions = run => {
    const fresh = [];
    for (const [id, t] of Object.entries(FG.ASCENSIONS || {})) {
      if (unlocked[id] || !t.met(run)) continue;
      unlocked[id] = new Date().toISOString();
      fresh.push(id);
    }
    if (fresh.length) store(ASC_KEY, unlocked);
    return fresh;
  };
  FG.ascensionSkin = id => { const t = FG.ASCENSIONS[id]; return t && (FG.SKINS[t.character] || []).find(s => s.unlock === id); };

  // Particles on an Ascended portrait: `n` little elements with their own place, size and timing (so they never loop together).
  // Deterministic, so a re-render does not make them jump. Pure CSS animation (style.css .asc-*).
  FG.ascendFx = (element, n = 10) => {
    let seed = 7;
    const r = () => (seed = (seed * 9301 + 49297) % 233280) / 233280;
    const bits = Array.from({ length: n }, (_, i) => {
      const star = i % 4 === 3;
      const x = (4 + r() * 92).toFixed(1), y = (10 + r() * 80).toFixed(1), s = (star ? 16 + r() * 10 : 7 + r() * 5).toFixed(1);
      const dur = (star ? 3.5 + r() * 3 : 5 + r() * 4).toFixed(2), delay = (-r() * 9).toFixed(2), drift = ((r() - 0.5) * 24).toFixed(1);
      return `<i class="${star ? "asc-star" : "asc-mote"}" style="--x:${x}%;--y:${y}%;--s:${s}px;--d:${dur}s;--t:${delay}s;--dx:${drift}px"></i>`;
    }).join("");
    return `<span class="asc-fx asc-${element.toLowerCase()}" aria-hidden="true">${bits}</span>`;
  };
  // the soft glow that breathes behind the portrait (goes before the <img>)
  FG.ascendHalo = element => `<span class="asc-halo asc-${element.toLowerCase()}" aria-hidden="true"></span>`;

  for (const c of FG.characters) {
    c.baseImage = c.image;
    if (!saved[c.name]) continue;
    FG.setSkin(c, saved[c.name]);
    if (typeof Image !== "undefined") { const probe = new Image(); probe.onerror = () => { c.image = c.baseImage; }; probe.src = c.image; }   // art missing: show the default
  }
})();
