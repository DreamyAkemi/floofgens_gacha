// Characters screen: browse the roster; click a card for the profile.
FG.charFilters = { q: "", element: "", role: "", sort: "available" };
// Sort orders for the grid; ties always fall back to the name (A-Z)
const SORTS = {
  available: { label: "Available first", key: c => (FG.isPlayable(c) ? 0 : 1) },
  name: { label: "Name (A-Z)", key: () => 0 },
  nameDesc: { label: "Name (Z-A)", key: () => 0, desc: true },
  element: { label: "Element", key: c => Object.keys(FG.ELEMENTS).indexOf(c.element) },
  role: { label: "Role", key: c => Object.keys(FG.ROLES).indexOf(c.role) },
};

const visibleCharacters = () => {
  const f = FG.charFilters;
  const list = FG.characters.filter(c =>
    c.name.toLowerCase().includes(f.q.toLowerCase()) &&
    (!f.element || c.element === f.element) && (!f.role || c.role === f.role));
  const s = SORTS[f.sort] || SORTS.available;
  list.sort((a, b) => (s.key(a) - s.key(b)) || (s.desc ? b.name.localeCompare(a.name) : a.name.localeCompare(b.name)));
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
        <select id="c-element">${opts(FG.ELEMENTS, f.element, "All elements")}</select>
        <select id="c-role">${opts(FG.ROLES, f.role, "All roles")}</select>
        <label class="c-sort">Sort <select id="c-sort">${Object.entries(SORTS).map(([k, s]) => `<option value="${k}" ${k === f.sort ? "selected" : ""}>${s.label}</option>`).join("")}</select></label>
      </div>
      <div class="muted" id="c-count" style="margin-bottom:10px"></div>
      <div class="char-grid" id="c-grid"></div>
    </div>`;
  FG.$("back-chars").onclick = () => FG.show("home");
  FG.$("c-search").oninput = e => { f.q = e.target.value; drawGrid(); };
  FG.$("c-element").onchange = e => { f.element = e.target.value; drawGrid(); };
  FG.$("c-role").onchange = e => { f.role = e.target.value; drawGrid(); };
  FG.$("c-sort").onchange = e => { f.sort = e.target.value; drawGrid(); };
  drawGrid();
};

const drawGrid = () => {
  const list = visibleCharacters();
  FG.$("c-count").textContent = `Showing ${list.length} of ${FG.characters.length} characters`;
  const grid = FG.$("c-grid");
  grid.innerHTML = list.length ? "" : '<div class="empty">No characters match.</div>';
  for (const c of list) {
    const card = document.createElement("button");
    const asc = FG.ascendedOf ? FG.ascendedOf(c) : null;   // an Ascended skin: gold glow and the element's particles
    card.className = "ccard" + (FG.isPlayable(c) ? "" : " locked") + (asc ? (asc === "Chaos" ? " corrupted" : " ascended") : "");
    if (!FG.isPlayable(c)) card.disabled = true;
    card.setAttribute("aria-label", `${c.name}, ${c.element}, ${c.role}`);
    card.innerHTML = `
      <div class="art">${asc ? FG.ascendHalo(asc) : ""}<img src="${c.image}" alt="">${asc ? FG.ascendFx(asc, 8) : ""}</div>
      <span class="frame"></span>
      <span class="role-bg"></span>
      <div class="nm">${FG.escapeText(c.name)}</div>
      <span class="el" style="--el:${FG.ELEMENTS[c.element].color}" title="${c.element}">${FG.elementIcon(c.element)}</span>
      <span class="role" title="${c.role}"><img src="${FG.asset(FG.UI_ASSETS.roleIcons[c.role])}" alt="${c.role}"></span>
      ${FG.isPlayable(c) ? "" : '<span class="soon">COMING SOON</span>'}
      ${c.limited ? '<span class="limited">LIMITED</span>' : ""}`;
    card.onclick = () => FG.openProfile(c);
    grid.append(card);
  }
  grid.querySelectorAll(".nm").forEach(n => FG.fitText(n, 9));
};
