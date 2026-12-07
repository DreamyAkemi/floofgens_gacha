// Portrait skins: picked on a character's profile (Characters screen), remembered in this browser, and used everywhere
// that character's portrait shows (roster, team select, battle cards, cut-ins). Pure cosmetics: no gameplay effect.
// Add one: drop a 680x680 transparent webp in assets/portraits/skins/ and list it here.
FG.SKINS = {
  DRLa:  [{ id: "christmas", name: "Candy Cane", image: "assets/portraits/skins/drla-christmas.webp" }],
  Jello: [{ id: "christmas", name: "Reindeer Games", image: "assets/portraits/skins/jello-christmas.webp" }],
  Oarebt: [{ id: "lunar", name: "Lunar Festival", image: "assets/portraits/skins/oarebt-lunar.webp" }],
  Erlyn: [{ id: "lunar", name: "Lunar Festival", image: "assets/portraits/skins/erlyn-lunar.webp" }],
};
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
