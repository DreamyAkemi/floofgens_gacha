// Renders the character card grid.
FG.renderRoster = () => {
  const list = FG.getVisibleCharacters();
  const grid = FG.$("grid");
  FG.$("count").textContent = `Showing ${list.length} of ${FG.characters.length} characters`;
  grid.innerHTML = "";

  if (!list.length) {
    grid.innerHTML = '<div class="empty">No characters match.</div>';
    return;
  }

  for (const c of list) {
    const name = FG.escapeText(c.name);
    const card = document.createElement("button");
    card.className = "card";
    card.dataset.rarity = c.rarity;
    card.setAttribute("aria-label", `${c.name}, ${c.rarity}, ${c.element}, ${c.role}`);
    card.innerHTML = `
      <img class="portrait" src="${c.image}" alt="">
      <span class="element" style="color:${FG.ELEMENTS[c.element].color}" title="${c.element}">${FG.elementIcon(c.element)}</span>
      ${c.limited ? '<span class="tag">LIMITED</span>' : ""}
      <div class="info">
        <div class="name">${name}</div>
        <div class="rarity-label rarity-${c.rarity}">${c.rarity}</div>
        <div class="role">${c.role}</div>
      </div>`;
    card.onclick = () => FG.openProfile(c);
    grid.append(card);
  }
};
