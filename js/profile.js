// Character profile dialog.
FG.abilityBlock = (label, ability) => {
  if (!ability) return "";
  const cost = ability.cost ? ` <span class="cost">${ability.cost} SP</span>` : "";
  return `<div class="ability"><div class="ability-label">${label}</div>
    <strong>${FG.escapeText(ability.name)}</strong>${cost}
    <p class="muted">${FG.escapeText(ability.description || FG.describeAbility(ability))}</p></div>`;
};

FG.kitHtml = c => {
  const blocks = [
    FG.abilityBlock("BASIC", c.basic),
    ...(c.moves || []).map(m => FG.abilityBlock("MOVE", m)),
    FG.abilityBlock("ULTIMATE", c.ultimate),
    FG.abilityBlock("PASSIVE", c.passive),
  ].join("");
  return blocks || '<p class="muted">Abilities have not been revealed yet.</p>';
};

FG.statsHtml = c => {
  const stats = FG.getStats(c);
  const cells = [["HP", "hp"], ["ATK", "atk"], ["MATK", "matk"], ["DEF", "def"], ["MDEF", "mdef"]]
    .map(([label, key]) => `<div><span class="muted">${label}</span> <strong>${stats[key]}</strong></div>`);
  return `<div class="stats">${cells.join("")}</div>`;
};

FG.openProfile = c => {
  const lore = c.lore || "A member of the FloofGens roster. Lore is yet to be revealed.";
  FG.$("detail").innerHTML = `
    <div class="detail">
      <img src="${c.image}" alt="${FG.escapeText(c.name)}">
      <div>
        <div class="eyebrow">CHARACTER PROFILE</div>
        <h2>${FG.escapeText(c.name)}</h2>
        <div class="rarity-label rarity-${c.rarity}">${c.rarity}</div>
        <p>
          <span class="pill" style="color:${FG.ELEMENTS[c.element].color}">${FG.elementIcon(c.element)} ${c.element}</span>
          <span class="pill" title="${FG.ROLES[c.role]}">${c.role}</span>
          <span class="pill" title="Takes x1.25 damage from this element">Weak to ${FG.elementIcon(c.weakness)} <span style="color:${FG.ELEMENTS[c.weakness].color}">${c.weakness}</span></span>
        </p>
        <p class="muted">${FG.escapeText(lore)}</p>
        <h3>Stats</h3>
        ${FG.statsHtml(c)}
        <h3>Abilities</h3>
        ${FG.kitHtml(c)}
        <div class="notice">Fan-made concept • Gameplay attributes are fictional.</div>
      </div>
    </div>`;
  FG.$("modal").showModal();
};

FG.openComingSoon = () => {
  FG.$("detail").innerHTML = `<h2>Coming in a future patch!</h2>
    <p class="muted">This section is part of the fictional database. The character archive is playable today.</p>`;
  FG.$("modal").showModal();
};
