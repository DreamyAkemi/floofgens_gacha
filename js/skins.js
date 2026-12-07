// Portrait skins at runtime: the skin each character wears (remembered in this browser) and the profile's picker.
// The list itself is data/skins.js (FG.SKINS). Loaded after js/engine/overrides.js, so skins added in FloofStudio count.
// Not loaded by the Studio: it would swap portraits (c.image) that the Studio has to keep as they are in the data.
(() => {
  const KEY = "floofquest-skins";
  const saved = (() => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } })();
  FG.skinsOf = c => [{ id: "default", name: "Default", image: c.baseImage || c.image }].concat(FG.SKINS[c.name] || []);
  FG.skinOf = c => saved[c.name] || "default";
  FG.setSkin = (c, id) => {
    const skin = FG.skinsOf(c).find(s => s.id === id) || FG.skinsOf(c)[0];
    if (!c.baseImage) c.baseImage = c.image;
    c.image = skin.image;
    if (skin.id === "default") delete saved[c.name]; else saved[c.name] = skin.id;
    try { localStorage.setItem(KEY, JSON.stringify(saved)); } catch (e) { /* private mode: just not remembered */ }
  };
  for (const c of FG.characters) {
    c.baseImage = c.image;
    if (!saved[c.name]) continue;
    FG.setSkin(c, saved[c.name]);
    if (typeof Image !== "undefined") { const probe = new Image(); probe.onerror = () => { c.image = c.baseImage; }; probe.src = c.image; }   // art missing: show the default
  }
})();
