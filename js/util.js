FG.$ = id => document.getElementById(id);

FG.escapeText = s => String(s).replace(/[&<>"']/g, c => (
  { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]
));

FG.elementIcon = element =>
  `<img class="element-icon" src="${FG.ELEMENTS[element].icon}" alt="${element}">`;

// Catch typos in character data early instead of crashing on a missing icon.
FG.validateCharacters = () => {
  for (const c of FG.characters) {
    if (!FG.ELEMENTS[c.element]) console.warn(`${c.name}: unknown element "${c.element}"`);
    if (!FG.WEAKNESS_ELEMENTS.includes(c.weakness)) console.warn(`${c.name}: invalid weakness "${c.weakness}"`);
    if (c.weakness === c.element) console.warn(`${c.name}: weakness equals own element`);
    if (!FG.ROLES[c.role]) console.warn(`${c.name}: unknown role "${c.role}"`);
    if (!FG.RARITIES[c.rarity]) console.warn(`${c.name}: unknown rarity "${c.rarity}"`);
  }
};
