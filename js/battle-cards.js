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
  const tint = isAlly ? FG.ELEMENTS[el].color : "#8a7a9a";
  return `
    <div class="fcard-inner">
      <div class="fcard-art" style="--el:${tint}"><img src="${art}" alt=""></div>
      <div class="fcard-name">${FG.escapeText(unit.name)}</div>
      ${FG.weakPill(isAlly ? [unit.weakness] : unit.weaknesses)}
      ${isAlly ? `<div class="fcard-emblem" style="color:${tint}" title="${el} · ${unit.role}">${FG.elementIcon(el)}</div>` : ""}
      <div class="fcard-status"></div>
      <div class="fcard-bars">
        <div class="hp"><i></i><span></span></div>
        ${isAlly ? '<div class="energy"><i></i></div>' : ""}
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
  return card;
};

const STATUS_LABEL = {
  statMod: e => `${e.stat.toUpperCase()} ${e.value > 0 ? "▲" : "▼"}`,
  damageDealt: e => `DMG ${e.value > 0 ? "▲" : "▼"}`,
  damageTaken: e => e.value < 0 ? `Guard${e.element ? " " + e.element : ""}` : "Vulnerable",
  taunt: () => "Taunt",
  shield: e => `Shield ${e.value}`,
};
const statusGood = e => e.type === "taunt" || e.type === "shield" ||
  (e.type === "damageTaken" ? e.value < 0 : e.value > 0);

// Refresh the changing parts of a card. `hp` / `down` are what to show (the UI replays events).
FG.updateCard = (card, unit, view) => {
  const hp = view.hp[unit.id] ?? unit.hp;
  const down = view.down[unit.id] ?? !unit.alive;
  card.classList.toggle("down", down);
  card.querySelector(".hp i").style.width = `${100 * hp / unit.maxHp}%`;
  card.querySelector(".hp span").textContent = `${hp} / ${unit.maxHp}`;
  const energy = card.querySelector(".energy i");
  if (energy) {
    energy.style.width = `${100 * unit.energy / FG.BATTLE.energyMax}%`;
    card.classList.toggle("ult-ready", unit.energy >= FG.BATTLE.energyMax && !down);
  }
  card.querySelector(".fcard-status").innerHTML = down ? "" : unit.effects.map(e =>
    `<span class="${statusGood(e) ? "good" : "bad"}" title="${e.turns} turn(s) left">${STATUS_LABEL[e.type](e)}</span>`).join("");
};

FG.floatText = (card, text, kind) => {
  const span = document.createElement("span");
  span.className = `float ${kind}`;
  span.textContent = text;
  card.querySelector(".fcard-float").append(span);
  setTimeout(() => span.remove(), 1400);
};
