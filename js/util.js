FG.$ = id => document.getElementById(id);

FG.escapeText = s => String(s).replace(/[&<>"']/g, c => (
  { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]
));

// Shrink an element's font until its text fits on one line (never below minPx).
FG.fitText = (el, minPx = 10) => {
  if (!el || !el.isConnected) return;
  el.style.fontSize = "";
  const cs = getComputedStyle(el);
  const avail = el.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
  let size = parseFloat(cs.fontSize);
  const range = document.createRange();
  range.selectNodeContents(el);
  // the board is scaled with a transform, so measured widths must be converted back to layout pixels
  const k = el.offsetWidth ? el.getBoundingClientRect().width / el.offsetWidth : 1;
  while (size > minPx && range.getBoundingClientRect().width / k > avail) {
    size -= 0.5;
    el.style.fontSize = `${size}px`;
  }
};

FG.elementIcon = element =>
  `<img class="element-icon" src="${(FG.ELEMENTS[element] || FG.ELEMENT_NONE).icon}" alt="${element}">`;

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
