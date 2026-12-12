// Character profile dialog.
// Dev mode only: text you can click and type in; blur saves it as a dev edit (see FG.devSetText in dev/dev-panel.js).
FG.editable = (tag, text, owner, path, extra = "") => FG.devOn && owner
  ? `<${tag} class="${extra} dv-edit" contenteditable="plaintext-only" spellcheck="false" data-char="${FG.escapeText(owner)}" data-path="${path}">${FG.escapeText(text)}</${tag}>`
  : `<${tag} class="${extra}">${FG.escapeText(text)}</${tag}>`;

// owner/path (dev editing): the character's name and where this ability sits in its data, e.g. "moves.0".
// opts (enemy moves): side "enemy", tag (shown where a cost would be), extra (html after the text).
FG.abilityBlock = (label, ability, element, owner, path, opts = {}) => {
  if (!ability) return "";
  const side = opts.side || "ally";
  const cost = opts.tag || (ability.cost ? `${ability.cost} SP`
    : label === "ULTIMATE" ? `${ability.energyCost || FG.BATTLE.energyDefaultUlt} Energy` : "");
  const dev = FG.devOn && owner;
  // the text, and below it one dropdown per unique buff / debuff the ability names
  const parts = FG.richParts(dev ? (ability.description ? FG.definitionLines(ability).join("\n") : FG.describeAbility(ability, side, element))
    : FG.abilityText(ability, side, element));
  const body = dev
    ? FG.editable("p", ability.description || FG.describeAbility(ability, "ally", element).split("\n")[0], owner, `${path}.description`, "muted")
    : `<div class="muted desc">${parts.body}${opts.extra || ""}</div>`;
  const status = parts.defs.map(d => `<details class="status"><summary>${d.name}<span class="status-more">Status details</span></summary>
    <div class="status-text">${d.text}</div></details>`).join("");
  return `<div class="kit-ability"><div class="kit-head"><div><div class="kit-label">${label}</div>
    ${FG.editable("strong", ability.name, owner, `${path}.name`)}</div>${cost ? `<span class="cost">${cost}</span>` : ""}</div>
    <div class="kit-body">${body}${status}</div></div>`;
};

// kit (optional): the abilities a battle unit is actually using, placeholders included.
FG.kitHtml = (c, kit = c) => {
  const blocks = [
    // only abilities written in data/characters.js can be edited (placeholders have no data to change)
    FG.abilityBlock("BASIC", kit.basic, c.element, c.basic === kit.basic && c.name, "basic"),
    ...(kit.moves || []).map((m, i) => FG.abilityBlock(`SKILL ${i + 1}`, m, c.element, c.moves && c.moves[i] === m && c.name, `moves.${i}`)),
    FG.abilityBlock("ULTIMATE", kit.ultimate, c.element, c.ultimate === kit.ultimate && c.name, "ultimate"),
    FG.abilityBlock("PASSIVE", c.passive, c.element, c.name, "passive"),
  ].join("");
  return blocks || '<p class="muted">Abilities have not been revealed yet.</p>';
};

// Stats grid. With a battle unit it shows current values (buffs/debuffs applied), and the base value when different.
// An element icon on a small dark round badge, readable on parchment.
FG.elementBadge = element => `<span class="el-badge" title="${element}">${FG.elementIcon(element)}</span>`;

FG.statsHtml = (base, unit) => {
  const cells = [["HP", "hp"], ["ATK", "atk"], ["MATK", "matk"], ["DEF", "def"], ["MDEF", "mdef"], ["SPD", "spd"]].map(([label, key]) => {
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
  const list = FG.buffList(unit, { auras: true });
  if (!list.length) return '<p class="muted">No buffs or debuffs right now.</p>';
  return list.reverse().map(b => `<div class="buff ${b.good ? "good" : "bad"}">
    <b class="${b.parts.some(p => p.aura) ? "bf-unique" : b.good ? "bf-good" : "bf-bad"}">${FG.escapeText(b.name)}</b> ${FG.escapeText(FG.describeBuff(b))}</div>`).join("");
};

// c: a character from the roster. unit (optional): that character's live battle unit.
// One skin button on the profile. A locked Ascended skin is a black silhouette with a "?", named "???"; hovering it shows the trial.
const skinButton = (c, sk) => {
  const locked = FG.skinLocked(sk), trial = locked && FG.ASCENSIONS[sk.unlock];
  const lock = trial ? `Ascended skin (locked). ${trial.text.replace(/\[|\]/g, "")}` : "";
  return `<button class="skin ${FG.skinOf(c) === sk.id ? "on" : ""}${locked ? " locked" : ""}${sk.ascended ? " asc" : ""}" data-skin="${sk.id}"${locked ? ` aria-disabled="true" data-lock="${FG.escapeText(lock)}" aria-label="${FG.escapeText(lock)}"` : ` title="${FG.escapeText(sk.name)}"`}><img src="${FG.asset(sk.image)}" alt="" onerror="this.closest('.skin').hidden=true">${locked ? '<b class="skin-q">?</b>' : ""}<span>${locked ? "???" : FG.escapeText(sk.name)}</span></button>`;
};

FG.openProfile = (c, unit) => {
  const roleIcon = `<img class="role-ico" src="${FG.asset(FG.UI_ASSETS.roleIcons[c.role])}" alt="">`;
  const asc = FG.ascendedOf ? FG.ascendedOf(c) : null;   // an Ascended skin: gold frame and the element's particles
  FG.$("detail").innerHTML = `
    <div class="detail">
      <div class="detail-art">${asc ? `<div class="asc-portrait">${FG.ascendHalo(asc)}<img src="${c.image}" alt="${FG.escapeText(c.name)}">${FG.ascendFx(asc, 14)}<span class="asc-frame"></span></div>` : `<img src="${c.image}" alt="${FG.escapeText(c.name)}">`}${!unit && FG.skinsOf && FG.skinsOf(c).length > 1 ? `
        <div class="skin-pick"><div class="skin-label">Skins</div><div class="skin-row">${FG.skinsOf(c).map(sk => skinButton(c, sk)).join("")}</div></div>` : ""}</div>
      <div>
        <div class="eyebrow">${unit ? "IN BATTLE" : "CHARACTER PROFILE"}</div>
        <h2>${FG.escapeText(c.name)}</h2>
        <p>
          <span class="pill">${FG.elementBadge(c.element)} ${c.element}</span>
          <span class="pill" title="${FG.ROLES[c.role]}">${roleIcon} ${c.role}</span>
          <span class="pill" title="Takes x1.25 damage from this element">Weak to ${FG.elementBadge(c.weakness)} ${c.weakness}</span>
        </p>
        ${FG.devOn ? FG.editable("p", c.lore || "", c.name, "lore", "muted lore") : c.lore ? `<p class="muted">${FG.escapeText(c.lore)}</p>` : ""}
        <h3>${unit ? "Stats right now" : "Stats"}</h3>
        ${FG.statsHtml(FG.getStats(c), unit)}
        ${unit ? `<h3>Buffs &amp; debuffs</h3>${FG.buffsHtml(unit)}` : ""}
      </div>
    </div>
    <h3 class="wide">Abilities</h3>
    <div class="kit-grid">${FG.kitHtml(c, unit ? unit.kit : c)}</div>
    <div class="notice">Fan-made concept • Gameplay attributes are fictional.</div>`;
  FG.$("detail").querySelectorAll("[data-skin]").forEach(b => b.onclick = () => {   // pick a portrait: the profile and the roster behind it update
    if (b.classList.contains("locked")) return;   // a locked Ascended skin only shows its trial
    FG.setSkin(c, b.dataset.skin);
    FG.openProfile(c);
    if (!FG.$("screen-characters").hidden && FG.renderCharacters) FG.renderCharacters();
  });
  if (!FG.$("modal").open) FG.$("modal").showModal();
};

// Info card for an enemy in battle.
FG.openEnemyInfo = unit => {
  const def = FG.enemies[unit.defId];
  // laid out like a character's abilities: one card per move, its type in the corner, status dropdowns below
  const tag = m => m.damageType ? `${m.damageType === "magic" ? "Magic" : "Physical"}${m.element ? ` · ${m.element}` : ""}` : "Support";
  const moveHtml = list => `<div class="kit-grid">${list.filter((m, i, all) => all.findIndex(x => x.name === m.name) === i).map((m, i) =>
    FG.abilityBlock(`MOVE ${i + 1}`, m, null, null, null, { side: "enemy", tag: tag(m),
      extra: m.alone ? `<br>If no other enemy is standing: <b>${FG.escapeText(m.alone.name)}</b> instead. ${FG.richText(FG.describeAbility(m.alone, "enemy"))}` : "" })).join("")}</div>`;
  const moves = moveHtml(unit.moves || def.moves);
  const rage = def.enrage && !unit.enraged ? `<h3 class="wide">Below ${Math.round(def.enrage.at * 100)}% HP: enraged</h3>
    <p class="muted">${FG.escapeText(def.enrage.note || "It gets faster and stronger, and switches to these moves:")}</p>${moveHtml(def.enrage.moves)}` : "";
  const asc = FG.ascendedOf ? FG.ascendedOf(c) : null;   // an Ascended skin: gold frame and the element's particles
  FG.$("detail").innerHTML = `
    <div class="detail">
      <img src="${def.image || FG.enemyArt(def, !!def.boss || unit.maxHp > 2000)}" alt="${FG.escapeText(unit.name)}">
      <div>
        <div class="eyebrow">ENEMY</div>
        <h2>${FG.escapeText(unit.name)}</h2>
        <p><span class="pill" title="Takes x1.5 damage from these elements">Weak to ${unit.weaknesses.map(e =>
          `${FG.elementBadge(e)} ${e}`).join(" &nbsp; ")}</span></p>
        <h3>Stats right now</h3>
        ${FG.statsHtml(unit.stats, unit)}
        <h3>Buffs &amp; debuffs</h3>
        ${FG.buffsHtml(unit)}
      </div>
    </div>
    <h3 class="wide">${unit.enraged ? "Moves (enraged, in order)" : "Moves (in order)"}</h3>
    ${moves}
    ${rage}`;
  FG.$("modal").showModal();
};
