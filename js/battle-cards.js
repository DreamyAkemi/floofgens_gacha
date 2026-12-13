// Card markup shared by the battle screens: the tabletop "card" look from the mockup.
// Background follows element.

// Enemy art: its painted portrait (FG.ENEMY_ART, data/enemies.js), else a drawn placeholder blob.
// The enemy's painted portrait, or null (then the placeholder blob).
FG.paintedEnemy = def => { const p = def && (def.image || (FG.ENEMY_ART && FG.ENEMY_ART[def.name])); return p ? FG.asset(p) : null; };
FG.enemyArt = (def, boss) => {
  const painted = FG.paintedEnemy(def);
  if (painted) return painted;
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
  const art = isAlly ? unit.char.image : FG.enemyArt(def, !!def.boss || def.stats.hp > 2000);
  const painted = isAlly || Boolean(FG.paintedEnemy(def));   // painted art fills the frame like a character's; the blob sits smaller
  const tint = isAlly ? FG.ELEMENTS[unit.element].color : "#c9a15a";
  const asc = isAlly && FG.ascendedOf ? FG.ascendedOf(unit.char) : null;   // an Ascended skin: halo behind, particles in front (the gold frame is .fcard.ascended)
  return `
    <div class="fcard-inner">
      <div class="fcard-art ${painted ? "painted" : ""}" style="--el:${tint}">${asc ? FG.ascendHalo(asc) : ""}<img src="${art}" alt="">${asc ? FG.ascendFx(asc, 7) : ""}</div>
      <div class="fcard-name">${FG.escapeText(unit.name)}</div>
    </div>
    <div class="fcard-float"></div>`;   // outside the clipped inner area, so long labels are never cut
};

// Pieces outside the clipped inner area. The HP bar sits inside the frame at the bottom (the frame
// image hides its edges); an enemy's weakness list hangs below the frame.
FG.cardExtras = unit => {
  const bars = '<div class="fcard-status buffs"></div><div class="fcard-status debuffs"></div><div class="fcard-bars"><div class="hp"><i></i><b class="shield-fill"></b><span></span></div></div>';
  if (unit.side !== "ally") {
    return bars + FG.weakCircle(unit.weaknesses) +
      `<div class="id-badge" title="Enemy ${String.fromCharCode(65 + unit.slot)}">${String.fromCharCode(65 + unit.slot)}</div>`;
  }
  return `<div class="role-badge" title="${unit.role}"><img src="${FG.asset(FG.UI_ASSETS.roleIcons[unit.role])}" alt="${unit.role}"></div>
    <div class="ult-gauge" title="Ultimate: fills as you act and get hit"><div class="ult-core"><img src="assets/icons/ultimate.svg" alt="Ultimate"></div></div>
    <div class="fcard-unique"></div><div class="fcard-stacks"></div>
    ${bars}<div class="fcard-summons"></div>`;
};

FG.CARD_GAP = 32;   // the row gap in battle.css (.row gap), used to make room for buff / debuff icons

// A boss: flagged in its data (FG.enemies.<id>.boss), or simply huge. Gauntlet bosses can have little HP in early rounds,
// so the flag decides, not the HP alone.
FG.isBossUnit = u => u.side === "enemy" && (!!u.boss || ((FG.enemies[u.defId] || u).stats.hp > 2000));   // huge before any difficulty scaling (Chaos stats would make anything "huge")

FG.makeCard = unit => {
  const card = document.createElement("div");
  card.className = `fcard ${unit.side}`;
  card.dataset.id = unit.id;
  // three kinds of enemy at a glance: a common one is a plain card; a mini-boss (Gauntlet) has a gold rim and tag;
  // a boss is wider, with a crimson rim and a crown tag
  const boss = FG.isBossUnit(unit);
  if (boss) card.classList.add("boss");
  if (unit.mini) card.classList.add("mini");
  const skinFx = unit.side === "ally" && FG.ascendedOf ? FG.ascendedOf(unit.char) : null;
  if (skinFx) card.classList.add(skinFx === "Chaos" ? "corrupted" : "ascended");   // the gold Elemental Ascension frame, or the corrupted Chaos one   // the gold Elemental Ascension frame   // the Gauntlet's mini-boss: drops a perk
  const tag = boss ? '<i class="rank-tag boss-tag" title="Boss">♛ Boss</i>'
    : unit.mini ? '<i class="rank-tag mini-tag" title="Mini-boss: defeat it to get an extra perk pick after the round">★ Mini-boss</i>' : "";
  card.innerHTML = FG.cardHtml(unit) + FG.cardExtras(unit) + "<i class=\"fglow\"></i>" + tag;
  card.style.setProperty("--glow", unit.side === "ally" ? FG.ELEMENTS[unit.element].color : "#ff8a6a");
  return card;
};

// Refresh the changing parts of a card. view.hp / view.shield / view.down hold what to show
// right now (the board replays engine events one by one).
FG.updateCard = (card, unit, view) => {
  const hp = view.hp[unit.id] ?? unit.hp;
  const shield = view.shield[unit.id] ?? FG.shieldTotal(unit);
  const down = view.down[unit.id] ?? !unit.alive;
  card.classList.toggle("down", down);
  card.querySelector(".hp i").style.setProperty("--hp", `${100 * hp / unit.maxHp}%`);
  const sf = card.querySelector(".shield-fill"), shPct = `${Math.min(100, 100 * shield / unit.maxHp)}%`;
  sf.style.width = shPct; sf.style.setProperty("--sh", shPct);   // painted bars use --sh (the shield takes the bar's own shape)
  card.querySelector(".hp span").textContent = shield ? `${hp} / ${unit.maxHp}  +${shield}` : `${hp} / ${unit.maxHp}`;
  card.querySelector(".hp").classList.toggle("shielded", shield > 0);
  const sh = unit.effects.find(e => e.type === "shield");   // a Shield is not a buff icon: hover the bar to read it
  card.querySelector(".hp").title = shield > 0 ? `Shield: absorbs ${shield} more damage${sh && sh.turns !== Infinity ? ` (${sh.turns}T left)` : ""}` : "";

  if (FG.vfx) { card.dataset.uid = unit.id; const asleep = !down && unit.effects.some(e => e.type === "sleep"); card.classList.toggle("asleep", asleep); FG.vfx.setSleeping(card, asleep); const cv = !down && unit.effects.find(e => e.type === "cover"); FG.vfx.setCovered(card, !!cv, cv && cv.sourceId); }
  const gauge = card.querySelector(".ult-gauge");
  if (gauge && unit.kit && unit.kit.ultimate && unit.kit.ultimate.pyre && !gauge.classList.contains("pyre")) {   // Saffra: a red flame gauge (her ultimate fills from [Pyre])
    gauge.classList.add("pyre"); gauge.querySelector("img").src = FG.asset("assets/icons/ultimate-pyre.svg");
  }
  if (gauge) {
    const pct = Math.round(100 * unit.energy / FG.ultCost(unit));
    gauge.style.setProperty("--p", pct);
    gauge.title = gauge.classList.contains("pyre") ? `Pyre ${Math.round(unit.energy)}/${FG.ultCost(unit)}` : `Ultimate ${pct}%`;
    card.classList.toggle("ult-ready", pct >= 100 && !down);
  }

  // Buffs and debuffs show as small icons on the card's right edge, newest on top (the oldest, which is
  // the first to be pushed out, sits at the bottom). Details are in the right-click profile.
  const badge = b => {
    const icon = b.icon && b.icon.startsWith("el:") ? (FG.ELEMENTS[b.icon.slice(3)] || FG.ELEMENT_NONE).icon
      : b.icon && FG.UI_ASSETS.statusIcons[b.icon] ? FG.UI_ASSETS.statusIcons[b.icon]
      : b.good ? FG.UI_ASSETS.icons.buff : FG.UI_ASSETS.icons.debuff;
    const stat = b.parts.length === 1 && ["statMod", "damageDealt", "summonBoost"].includes(b.parts[0].type);
    const arrow = stat ? (b.parts[0].value > 0 ? "up" : "down") : "";
    return `<span class="st ${b.good ? "good" : "bad"}${b.core ? " core" : ""}" data-tip-name="${FG.escapeText(b.name)}" data-tip-desc="${FG.escapeText(FG.describeBuff(b))}"><img src="${FG.asset(icon)}" alt="">${
      arrow ? `<i class="ar ${arrow}">${arrow === "up" ? "▲" : "▼"}</i>` : ""}${
      b.count ? `<i class="cnt">x${b.count}</i>` : ""}</span>`;
  };
  // stack counts the replay has reached so far (view.stacks) win over the unit's final state
  let list = FG.buffList(unit);
  for (const [id, count] of Object.entries((view.stacks && view.stacks[unit.id]) || {})) {
    const key = `stacks:${id}`, def = FG.STACK_TYPES[id], at = list.findIndex(b => b.key === key);
    const shown = { key, core: true, name: def.name, good: def.good, icon: def.icon, turns: Infinity, count, parts: [{ type: "stacks", count }],
      description: def.description.replace("{dmg}", def.damagePerStack) };
    if (at >= 0) list = list.filter((b, i) => i !== at || count > 0).map(b => b.key === key ? { ...b, count } : b);
    else if (count > 0) list = [...list, shown];
  }
  // buffs sit on the card's left edge, debuffs on the right edge. Core effects (a character's named ones) stand in front in a
  // column of bigger icons; generic ones (+X% / -X%, Asleep…) fan out behind them, overlapping, and lift on hover.
  list.reverse();
  const side = good => {
    const l = list.filter(b => b.good === good), core = l.filter(b => b.core), gen = l.filter(b => !b.core);
    return (core.length ? `<div class="st-core">${core.map(badge).join("")}</div>` : "") + (gen.length ? `<div class="st-gen${core.length ? "" : " alone"}">${gen.map(badge).join("")}</div>` : "");
  };
  card.querySelector(".fcard-status.buffs").innerHTML = down ? "" : side(true);
  card.querySelector(".fcard-status.debuffs").innerHTML = down ? "" : side(false);
  // Make room: how far each side's icons stick out past the card's edge (core column 13px, generic beside it +20px,
  // generic alone 13px). Past half the row gap, the card takes that much extra margin so neighbours slide apart.
  const reach = good => {
    if (down) return 0;
    const l = list.filter(b => b.good === good), core = l.some(b => b.core), gen = l.some(b => !b.core);
    return core && gen ? 33 : core || gen ? 13 : 0;
  };
  const room = r => `${Math.max(0, r + 4 - FG.CARD_GAP / 2)}px`;
  card.style.marginLeft = room(reach(true));
  card.style.marginRight = room(reach(false));

  // Character stacks (for kits with a stack mechanic): unit.stack = { name, count, max } shows as beads.
  const stacks = card.querySelector(".fcard-stacks");
  if (stacks) {
    const s = down ? null : unit.stack;
    const count = s ? (view.charge && view.charge[unit.id] !== undefined ? view.charge[unit.id] : s.count) : 0;   // the replay shows the count as of the event being played
    const T = s && FG.CHARGE_TYPES[s.id], asNumber = T && T.display === "number", asFraction = T && T.display === "fraction";   // a big max is a number, not beads
    stacks.innerHTML = s && !asNumber && !asFraction ? Array.from({ length: s.max }, (_, i) => `<i class="${i < count ? "on" : ""}"></i>`).join("") : "";
    stacks.title = s ? `${s.name}: ${count}/${s.max}` : "";
    // the unique effect's icon sits above the beads (hover: what it does)
    const uq = card.querySelector(".fcard-unique");
    // lit when it has stacks; a litWhenFull one (Erlyn's [Tailwind]) only when full, or while its effect is playing out on the team
    const lit = T && T.litWhenFull ? count >= s.max || (unit.squad || [unit]).some(a => a.alive && a.effects.some(e => e.buffKey === T.activeBuff)) : count > 0;
    if (uq) uq.innerHTML = s && s.icon ? `<span class="st unique${lit ? "" : " off"}" data-tip-name="${FG.escapeText(s.name)} · ${count}/${s.max}" data-tip-desc="${FG.escapeText(`${T ? T.line : ""}.`)}"><img src="${FG.asset(s.icon)}" alt="${FG.escapeText(s.name)}">${asNumber ? `<b class="uq-n">${count}</b>` : asFraction ? `<b class="uq-f">${count}/${s.max}</b>` : ""}</span>` : "";
    card.classList.toggle("has-unique", !!(s && s.icon));
    // Saffra's [Pyre] (her ultimate's bar): grey below 50, half lit from 50 (Ashfall usable), fully lit at 100
    const pyre = !s && unit.kit && unit.kit.ultimate && unit.kit.ultimate.pyre;
    if (uq && pyre) {
      const n = down ? 0 : Math.round(unit.energy), max = FG.ultCost(unit), lvl = n >= max ? "" : n >= (unit.kit.ultimate.minEnergy || max) ? " half" : " off";
      uq.innerHTML = `<span class="st unique pyre${lvl}" data-tip-name="${FG.PYRE.name} · ${n}/${max}" data-tip-desc="${FG.escapeText(`${FG.PYRE.line}.`)}"><img src="${FG.asset(FG.PYRE.icon)}" alt="${FG.PYRE.name}"><b class="uq-f">${n}/${max}</b></span>`;
      card.classList.add("has-unique");
    }
    // a unique effect that is a buff (Knot's [Unyielding], passive `aura`): lit while the buff is up, grey otherwise
    const A = !s && unit.char && unit.char.passive && unit.char.passive.aura && FG.NAMED_BUFFS[unit.char.passive.aura];
    if (uq && A) {
      const on = !down && unit.effects.find(e => e.buffKey === unit.char.passive.aura);
      uq.innerHTML = `<span class="st unique${on ? "" : " off"}" data-tip-name="${FG.escapeText(A.name)} · ${on ? `${on.turns}T` : "inactive"}" data-tip-desc="${FG.escapeText(`${A.description || A.effects.map(FG.partText).join(", ")}.`)}"><img src="${FG.asset(A.uniqueIcon)}" alt="${FG.escapeText(A.name)}"></span>`;
      card.classList.add("has-unique");
    }
  }
};

// Attack visuals on a card: kind "split" (wave), "blast" (circle explosion), "full" (big burst); colour = element.
FG.playFx = (card, kind, color, { delay = 0, small = false } = {}) => {
  const fx = document.createElement("span");
  fx.className = `fx fx-${kind}${small ? " small" : ""}`;
  fx.style.setProperty("--fx", color);
  fx.style.animationDelay = `${delay}ms`;
  card.querySelector(".fcard-inner").append(fx);
  setTimeout(() => fx.remove(), 1200 + delay);
};

// Floating text on a card, painted like the effects: the words on a brush swash in the kind's pigment.
// kind: dmg | weak | heal | good | bad. Numbers and labels have their own lanes; a new one moves past the ones still showing.
FG.floatText = (card, text, kind) => {
  const host = card && card.querySelector(".fcard-float"); if (!host) return;
  const label = kind === "good" || kind === "bad" || kind === "unique", lane = label ? ".float.good,.float.bad,.float.unique" : ".float.dmg,.float.weak,.float.heal";
  const n = host.querySelectorAll(lane).length;
  const span = document.createElement("span");
  span.className = `float ${kind}${text === "Blocked" ? " blocked" : ""}`;
  span.style.setProperty("--n", String(Math.min(n, 4)));
  span.style.setProperty("--tilt", `${(Math.random() * 6 - 3).toFixed(1)}deg`);
  span.innerHTML = `<b>${FG.escapeText(text)}</b>`;
  host.append(span);
  setTimeout(() => span.remove(), 2300);
};

// A voice line: a speech bubble pops out of the card (above an ally's card, below an enemy's, so it stays on the board),
// holds for a moment and fades. One per card: a new line replaces the one still showing. opts.ms: how long it stays (Fast mode: shorter).
FG.speak = (card, text, opts = {}) => {
  const host = card && card.querySelector(".fcard-float"); if (!host) return;
  host.querySelectorAll(".speech").forEach(b => b.remove());
  const below = card.classList.contains("enemy") || opts.below;
  const ms = opts.ms || Math.min(3200, 1400 + text.length * 35);
  const b = document.createElement("div");
  b.className = `speech${below ? " below" : ""}`;
  b.style.setProperty("--life", `${ms}ms`);
  b.style.setProperty("--tilt", `${(Math.random() * 4 - 2).toFixed(1)}deg`);
  b.innerHTML = `<span>${FG.escapeText(text)}</span>`;
  host.append(b);
  setTimeout(() => b.remove(), ms + 50);
};
