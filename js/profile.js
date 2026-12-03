// Character profile dialog.
FG.abilityBlock = (label, ability) => {
  if (!ability) return "";
  const cost = ability.cost ? ` <span class="cost">${ability.cost} SP</span>`
    : label === "ULTIMATE" ? ` <span class="cost">${ability.energyCost || FG.BATTLE.energyDefaultUlt} Energy</span>` : "";
  return `<div class="kit-ability"><div class="kit-label">${label}</div>
    <strong>${FG.escapeText(ability.name)}</strong>${cost}
    <p class="muted">${FG.escapeText(ability.description || FG.describeAbility(ability))}</p></div>`;
};

// kit (optional): the abilities a battle unit is actually using, placeholders included.
FG.kitHtml = (c, kit = c) => {
  const blocks = [
    FG.abilityBlock("BASIC", kit.basic),
    ...(kit.moves || []).map(m => FG.abilityBlock("MOVE", m)),
    FG.abilityBlock("ULTIMATE", kit.ultimate),
    FG.abilityBlock("PASSIVE", c.passive),
  ].join("");
  return blocks || '<p class="muted">Abilities have not been revealed yet.</p>';
};

// Stats grid. With a battle unit it shows current values (buffs/debuffs applied), and the base value when different.
FG.statsHtml = (base, unit) => {
  const cells = [["HP", "hp"], ["ATK", "atk"], ["MATK", "matk"], ["DEF", "def"], ["MDEF", "mdef"]].map(([label, key]) => {
    if (key === "hp") {
      const shown = unit ? `${unit.hp} / ${unit.maxHp}` : base.hp;
      return `<div><span class="muted">${label}</span> <strong>${shown}</strong></div>`;
    }
    const now = unit ? Math.round(FG.currentStat(unit, key)) : base[key];
    const cls = now > base[key] ? "up" : now < base[key] ? "down" : "";
    const was = now !== base[key] ? ` <small>(${base[key]})</small>` : "";
    return `<div class="${cls}"><span class="muted">${label}</span> <strong>${now}</strong>${was}</div>`;
  });
  return `<div class="stats">${cells.join("")}</div>`;
};

FG.buffsHtml = unit => {
  if (!unit.effects.length) return '<p class="muted">No buffs or debuffs right now.</p>';
  return unit.effects.map(e => `<div class="buff ${FG.statusGood(e) ? "good" : "bad"}">
    <b>${FG.statusLabel[e.type](e)}</b> ${FG.escapeText(FG.describeActiveEffect(e))}</div>`).join("");
};

// c: a character from the roster. unit (optional): that character's live battle unit.
FG.openProfile = (c, unit) => {
  const lore = c.lore || "A member of the FloofGens roster. Lore is yet to be revealed.";
  FG.$("detail").innerHTML = `
    <div class="detail">
      <img src="${c.image}" alt="${FG.escapeText(c.name)}">
      <div>
        <div class="eyebrow">${unit ? "IN BATTLE" : "CHARACTER PROFILE"}</div>
        <h2>${FG.escapeText(c.name)}</h2>
        <div class="rarity-label rarity-${c.rarity}">${c.rarity}</div>
        <p>
          <span class="pill" style="color:${FG.ELEMENTS[c.element].color}">${FG.elementIcon(c.element)} ${c.element}</span>
          <span class="pill" title="${FG.ROLES[c.role]}">${c.role}</span>
          <span class="pill" title="Takes x1.25 damage from this element">Weak to ${FG.elementIcon(c.weakness)} <span style="color:${FG.ELEMENTS[c.weakness].color}">${c.weakness}</span></span>
        </p>
        <p class="muted">${FG.escapeText(lore)}</p>
        <h3>${unit ? "Stats right now" : "Stats"}</h3>
        ${FG.statsHtml(FG.getStats(c), unit)}
        ${unit ? `<h3>Buffs &amp; debuffs</h3>${FG.buffsHtml(unit)}` : ""}
        <h3>Abilities</h3>
        ${FG.kitHtml(c, unit ? unit.kit : c)}
        <div class="notice">Fan-made concept • Gameplay attributes are fictional.</div>
      </div>
    </div>`;
  FG.$("modal").showModal();
};

// Info card for an enemy in battle.
FG.openEnemyInfo = unit => {
  const def = FG.enemies[unit.defId];
  const moves = def.moves.filter((m, i, all) => all.findIndex(x => x.name === m.name) === i).map(m => `
    <div class="kit-ability"><div class="kit-label">${m.damageType ? m.damageType.toUpperCase() : "MOVE"} · ${m.element}</div>
      <strong>${FG.escapeText(m.name)}</strong>
      <p class="muted">${FG.escapeText(FG.describeAbility(m, "enemy"))}</p></div>`).join("");
  FG.$("detail").innerHTML = `
    <div class="detail">
      <img src="${def.image || FG.enemyArt(def, unit.maxHp > 2000)}" alt="${FG.escapeText(unit.name)}">
      <div>
        <div class="eyebrow">ENEMY</div>
        <h2>${FG.escapeText(unit.name)}</h2>
        <p><span class="pill" title="Takes x1.5 damage from these elements">Weak to ${unit.weaknesses.map(e =>
          `${FG.elementIcon(e)} <span style="color:${FG.ELEMENTS[e].color}">${e}</span>`).join(" &nbsp; ")}</span></p>
        <h3>Stats right now</h3>
        ${FG.statsHtml(unit.stats, unit)}
        <h3>Buffs &amp; debuffs</h3>
        ${FG.buffsHtml(unit)}
        <h3>Moves (in order)</h3>
        ${moves}
      </div>
    </div>`;
  FG.$("modal").showModal();
};

FG.openComingSoon = () => {
  FG.$("detail").innerHTML = `<h2>Coming in a future patch!</h2>
    <p class="muted">This section is part of the fictional database. The character archive is playable today.</p>`;
  FG.$("modal").showModal();
};
