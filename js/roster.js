// Characters screen: browse the roster; click a card for the profile.
FG.charFilters = { rarity: "", q: "", element: "", role: "", sort: "name" };

const visibleCharacters = () => {
  const f = FG.charFilters;
  const list = FG.characters.filter(c =>
    c.name.toLowerCase().includes(f.q.toLowerCase()) &&
    (!f.rarity || c.rarity === f.rarity) && (!f.element || c.element === f.element) && (!f.role || c.role === f.role));
  if (f.sort === "rarity") list.sort((a, b) => FG.RARITIES[b.rarity].rank - FG.RARITIES[a.rarity].rank || a.name.localeCompare(b.name));
  else list.sort((a, b) => a.name.localeCompare(b.name));
  return list;
};

FG.renderCharacters = () => {
  const f = FG.charFilters;
  const opts = (values, cur, all) => `<option value="">${all}</option>` +
    Object.keys(values).map(v => `<option ${v === cur ? "selected" : ""}>${v}</option>`).join("");
  FG.$("screen-characters").innerHTML = `
    <div class="screen-head"><h2>Characters</h2><button class="btn" id="back-chars">← Back</button></div>
    <div class="panel">
      <div class="char-filters">
        <input id="c-search" type="search" placeholder="Search characters…" value="${FG.escapeText(f.q)}">
        ${["", "SSR", "SR", "R"].map(r => `<button class="btn small rar ${f.rarity === r ? "on" : ""}" data-r="${r}">${r || "All"}</button>`).join("")}
        <select id="c-element">${opts(FG.ELEMENTS, f.element, "All elements")}</select>
        <select id="c-role">${opts(FG.ROLES, f.role, "All roles")}</select>
        <select id="c-sort"><option value="name">A–Z</option><option value="rarity" ${f.sort === "rarity" ? "selected" : ""}>Rarity</option></select>
      </div>
      <div class="muted" id="c-count" style="margin-bottom:10px"></div>
      <div class="char-grid" id="c-grid"></div>
    </div>`;
  FG.$("back-chars").onclick = () => FG.show("home");
  FG.$("c-search").oninput = e => { f.q = e.target.value; drawGrid(); };
  FG.$("c-element").onchange = e => { f.element = e.target.value; drawGrid(); };
  FG.$("c-role").onchange = e => { f.role = e.target.value; drawGrid(); };
  FG.$("c-sort").onchange = e => { f.sort = e.target.value; drawGrid(); };
  document.querySelectorAll("#screen-characters [data-r]").forEach(b => b.onclick = () => {
    f.rarity = b.dataset.r;
    document.querySelectorAll("#screen-characters [data-r]").forEach(x => x.classList.toggle("on", x === b));
    drawGrid();
  });
  drawGrid();
};

const drawGrid = () => {
  const list = visibleCharacters();
  FG.$("c-count").textContent = `Showing ${list.length} of ${FG.characters.length} characters`;
  const grid = FG.$("c-grid");
  grid.innerHTML = list.length ? "" : '<div class="empty">No characters match.</div>';
  for (const c of list) {
    const card = document.createElement("button");
    card.className = "ccard" + (FG.isPlayable(c) ? "" : " locked");
    if (!FG.isPlayable(c)) card.disabled = true;
    card.dataset.rarity = c.rarity;
    card.setAttribute("aria-label", `${c.name}, ${c.rarity}, ${c.element}, ${c.role}`);
    card.innerHTML = `
      <div class="art"><img src="${c.image}" alt=""></div>
      <span class="frame"></span>
      <span class="role-bg"></span>
      <div class="nm">${FG.escapeText(c.name)}</div>
      <img class="rar" src="${FG.asset(FG.UI_ASSETS.rarityTags[c.rarity])}" alt="${c.rarity}">
      <span class="el" style="--el:${FG.ELEMENTS[c.element].color}" title="${c.element}">${FG.elementIcon(c.element)}</span>
      <span class="role" title="${c.role}"><img src="${FG.asset(FG.UI_ASSETS.roleIcons[c.role])}" alt="${c.role}"></span>
      ${FG.isPlayable(c) ? "" : '<span class="soon">COMING SOON</span>'}
      ${c.limited ? '<span class="limited">LIMITED</span>' : ""}`;
    card.onclick = () => FG.openProfile(c);
    grid.append(card);
  }
  grid.querySelectorAll(".nm").forEach(n => FG.fitText(n, 9));
};
