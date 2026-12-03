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

// Round badge holding the enemy's weakness icons (no text), centred on the bottom of its frame.
FG.weakCircle = elements => `<div class="weak-circle n${elements.length}" title="Weak to ${elements.join(", ")}">${
  elements.map(e => FG.elementIcon(e)).join("")}</div>`;

// unit: a battle unit (ally or enemy). Fixed pieces only; HP/energy/status are filled in by FG.updateCard.
FG.cardHtml = unit => {
  const isAlly = unit.side === "ally";
  const def = isAlly ? null : FG.enemies[unit.defId];
  const art = isAlly ? unit.char.image : (def.image || FG.enemyArt(def, def.stats.hp > 2000));
  const tint = isAlly ? FG.ELEMENTS[unit.element].color : "#c9a15a";
  return `
    <div class="fcard-inner">
      <div class="fcard-art" style="--el:${tint}"><img src="${art}" alt=""></div>
      <div class="fcard-name">${FG.escapeText(unit.name)}</div>
      <div class="fcard-float"></div>
    </div>`;
};

// Pieces outside the clipped inner area. The HP bar sits inside the frame at the bottom (the frame
// image hides its edges); an enemy's weakness list hangs below the frame.
FG.cardExtras = unit => {
  const bars = '<div class="fcard-status"></div><div class="fcard-bars"><div class="hp"><i></i><b class="shield-fill"></b><span></span></div></div>';
  if (unit.side !== "ally") return bars + FG.weakCircle(unit.weaknesses);
  return `<div class="role-badge" title="${unit.role}"><img src="${FG.asset(FG.UI_ASSETS.roleIcons[unit.role])}" alt="${unit.role}"></div>
    <div class="ult-gauge" title="Ultimate: fills as you act and get hit"><div class="ult-core"><img src="assets/icons/ultimate.svg" alt="Ultimate"></div></div>
    ${bars}<div class="fcard-summons"></div>`;
};

FG.makeCard = unit => {
  const card = document.createElement("div");
  card.className = `fcard ${unit.side} rarity-${unit.side === "ally" ? unit.char.rarity : "E"}`;
  card.dataset.id = unit.id;
  if (unit.side === "enemy" && unit.stats.hp > 2000) card.classList.add("boss");
  card.innerHTML = FG.cardHtml(unit) + FG.cardExtras(unit);
  return card;
};

FG.statusLabel = {
  statMod: e => `${e.stat.toUpperCase()} ${e.value > 0 ? "▲" : "▼"}`,
  damageDealt: e => `DMG ${e.value > 0 ? "▲" : "▼"}`,
  damageTaken: e => e.value < 0 ? `Guard${e.element ? " " + e.element : ""}` : "Vulnerable",
  summonBoost: () => "Summons ▲",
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
  card.querySelector(".hp i").style.setProperty("--hp", `${100 * hp / unit.maxHp}%`);
  card.querySelector(".shield-fill").style.width = `${Math.min(100, 100 * shield / unit.maxHp)}%`;
  card.querySelector(".hp span").textContent = shield ? `${hp} / ${unit.maxHp}  +${shield}` : `${hp} / ${unit.maxHp}`;
  card.querySelector(".hp").classList.toggle("shielded", shield > 0);

  const gauge = card.querySelector(".ult-gauge");
  if (gauge) {
    const pct = Math.round(100 * unit.energy / FG.ultCost(unit));
    gauge.style.setProperty("--p", pct);
    gauge.title = `Ultimate ${pct}%`;
    card.classList.toggle("ult-ready", pct >= 100 && !down);
  }

  // Buffs and debuffs show as small icons on the card's right edge: the stat, plus a blue arrow up or a red arrow down.
  // Details (amount, turns left) are in the right-click profile. Several effects on one stat count as one icon.
  const groups = new Map();
  for (const e of down ? [] : unit.effects) {
    const good = FG.statusGood(e);
    const icon = e.type === "statMod" ? e.stat : e.type === "damageDealt" || e.type === "summonBoost" ? "dmg"
      : e.type === "damageTaken" ? (e.value < 0 ? "guard" : "vuln") : e.type;
    const arrow = e.type === "statMod" || e.type === "damageDealt" || e.type === "summonBoost" ? (e.value > 0 ? "up" : "down") : "";
    const key = `${icon}:${arrow}:${good}`;
    if (!groups.has(key)) groups.set(key, { icon, arrow, good, labels: [] });
    groups.get(key).labels.push(`${FG.statusLabel[e.type](e)} (${e.turns} turn${e.turns > 1 ? "s" : ""})`);
  }
  card.querySelector(".fcard-status").innerHTML = [...groups.values()].map(g =>
    `<span class="st ${g.good ? "good" : "bad"}" title="${g.labels.join(", ")}"><img src="${FG.asset(FG.UI_ASSETS.statusIcons[g.icon])}" alt="">${
      g.arrow ? `<i class="ar ${g.arrow}">${g.arrow === "up" ? "▲" : "▼"}</i>` : ""}</span>`).join("");
};

FG.floatText = (card, text, kind) => {
  const span = document.createElement("span");
  span.className = `float ${kind}`;
  span.textContent = text;
  card.querySelector(".fcard-float").append(span);
  setTimeout(() => span.remove(), 1400);
};
