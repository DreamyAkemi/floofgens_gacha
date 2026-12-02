// Card markup shared by the battle screens: the tabletop "card" look from the mockup.
// Frame colour follows rarity, background follows element.

// Placeholder creature art for enemies (swap in real art later with an `image` field on the enemy).
FG.enemyArt = (def, boss) => {
  const el = def.moves.find(m => m.element);
  const color = el ? FG.ELEMENTS[el.element].color : "#aab";
  const horns = boss ? `<path d="M30 40 18 12l22 18ZM90 40 102 12 80 30Z" fill="#2a2030"/>` : "";
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
    ${horns}
    <path d="M60 22c28 0 46 22 44 50-1 20-14 32-44 32S17 92 16 72c-2-28 16-50 44-50Z" fill="${color}" stroke="#241c2c" stroke-width="5"/>
    <ellipse cx="44" cy="62" rx="9" ry="12" fill="#fff"/><ellipse cx="76" cy="62" rx="9" ry="12" fill="#fff"/>
    <circle cx="46" cy="65" r="5" fill="#241c2c"/><circle cx="74" cy="65" r="5" fill="#241c2c"/>
    <path d="M44 88q16 12 32 0" fill="none" stroke="#241c2c" stroke-width="5" stroke-linecap="round"/></svg>`;
  return "data:image/svg+xml," + encodeURIComponent(svg);
};

FG.weakPill = elements => `<div class="weak-pill" title="Weak to ${elements.join(", ")}">${
  elements.map(e => FG.elementIcon(e)).join("")}</div>`;

// unit: a battle unit (ally or enemy). Fixed pieces only; HP/energy/status are filled in by FG.updateCard.
FG.cardHtml = unit => {
  const isAlly = unit.side === "ally";
  const el = isAlly ? unit.element : null;
  const rarity = isAlly ? unit.char.rarity : "enemy";
  const def = isAlly ? null : FG.enemies[unit.defId];
  const art = isAlly ? unit.char.image : (def.image || FG.enemyArt(def, def.stats.hp > 2000));
  const tint = isAlly ? FG.ELEMENTS[el].color : "#c9a15a";
  return `
    <div class="fcard-inner">
      <div class="fcard-art" style="--el:${tint}"><img src="${art}" alt=""></div>
      <div class="fcard-name">${FG.escapeText(unit.name)}</div>
      ${isAlly ? "" : FG.weakPill(unit.weaknesses)}
      ${isAlly ? `<div class="el-badge" style="color:${tint}" title="${el} · ${unit.role}">${FG.elementIcon(el)}</div>
      <div class="ult-gauge" title="Ultimate: fills as you act and get hit"><div class="ult-core"><img src="assets/icons/ultimate.svg" alt="Ultimate"></div></div>` : ""}
      <div class="fcard-status"></div>
      <div class="fcard-bars">
        <div class="hp"><i></i><b class="shield-fill"></b><span></span></div>
      </div>
      <div class="fcard-float"></div>
    </div>`;
};

FG.makeCard = unit => {
  const card = document.createElement("div");
  card.className = `fcard ${unit.side} rarity-${unit.side === "ally" ? unit.char.rarity : "E"}`;
  card.dataset.id = unit.id;
  if (unit.side === "enemy" && unit.stats.hp > 2000) card.classList.add("boss");
  card.innerHTML = FG.cardHtml(unit);
  // Summons will appear as little round icons on the side of their summoner (not in the engine yet).
  if (unit.side === "ally") card.insertAdjacentHTML("beforeend", '<div class="fcard-summons"></div>');
  return card;
};

FG.statusLabel = {
  statMod: e => `${e.stat.toUpperCase()} ${e.value > 0 ? "▲" : "▼"}`,
  damageDealt: e => `DMG ${e.value > 0 ? "▲" : "▼"}`,
  damageTaken: e => e.value < 0 ? `Guard${e.element ? " " + e.element : ""}` : "Vulnerable",
  taunt: () => "Taunt",
  shield: () => "Shield",
};
FG.statusGood = e => e.type === "taunt" || e.type === "shield" ||
  (e.type === "damageTaken" ? e.value < 0 : e.value > 0);

// Refresh the changing parts of a card. view.hp / view.shield / view.down hold what to show
// right now (the board replays engine events one by one).
FG.updateCard = (card, unit, view) => {
  const hp = view.hp[unit.id] ?? unit.hp;
  const shield = view.shield[unit.id] ?? FG.shieldTotal(unit);
  const down = view.down[unit.id] ?? !unit.alive;
  card.classList.toggle("down", down);
  card.querySelector(".hp i").style.width = `${100 * hp / unit.maxHp}%`;
  card.querySelector(".shield-fill").style.width = `${Math.min(100, 100 * shield / unit.maxHp)}%`;
  card.querySelector(".hp span").textContent = shield ? `${hp} / ${unit.maxHp}  +${shield}` : `${hp} / ${unit.maxHp}`;
  card.querySelector(".hp").classList.toggle("shielded", shield > 0);

  const gauge = card.querySelector(".ult-gauge");
  if (gauge) {
    const pct = Math.round(100 * unit.energy / FG.BATTLE.energyMax);
    gauge.style.setProperty("--p", pct);
    gauge.title = `Ultimate ${pct}%`;
    card.classList.toggle("ult-ready", pct >= 100 && !down);
  }

  // Each chip: what it is, and how many of this unit's turns it has left.
  card.querySelector(".fcard-status").innerHTML = down ? "" : unit.effects.map(e =>
    `<span class="${FG.statusGood(e) ? "good" : "bad"}" title="${FG.statusLabel[e.type](e)}: ${e.turns} turn${e.turns > 1 ? "s" : ""} left">${FG.statusLabel[e.type](e)}<em>${e.turns}</em></span>`).join("");
};

FG.floatText = (card, text, kind) => {
  const span = document.createElement("span");
  span.className = `float ${kind}`;
  span.textContent = text;
  card.querySelector(".fcard-float").append(span);
  setTimeout(() => span.remove(), 1400);
};
