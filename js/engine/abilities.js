// Ability format used by the battle engine (the same shape goes in data/characters.js):
//
//   name, description
//   damageType  "physical" (ATK vs DEF) | "magic" (MATK vs MDEF) | omit for no damage
//   power       damage as a % of the caster's attack stat
//   element     omit to use the caster's own element
//   target      relative to the caster: "enemy" | "allEnemies" | "ally" | "allAllies" | "self"
//   cost        skill points spent (moves)
//   costCycle   [0, 1]: the cost cycles through these values, one per use by that unit (overrides cost; `cost` still drives energy gain). Using any other ability resets the cycle
//   spGain      skill points gained (basic attacks, and Knot's ultimate)
//   effects     [{ type, ... }]  (see data/buffs.js for buff stacking rules)  applied to every target of the ability (or to the caster with to:"self")
//     heal         { power, scale }              scale = "matk" (default) | "atk" | "def" | "mdef"
//     shield       { power, scale }              scale defaults to "def"; lasts until broken
//     statMod      { stat, value, duration }     value is additive, e.g. 0.3 = +30%, -0.2 = -20%
//     damageDealt  { value, duration }
//     damageTaken  { value, duration, element? } vulnerability: takes more (optionally only from one element)
//     dmgReduction { value, duration }          DMG Res: takes less, its own multiplier (see FG.damageReduction)
//     taunt        { duration }                  single-target enemy attacks must hit this unit
//     buff         { id, duration }              a NAMED buff from data/buffs.js (can do several things at once)
//
//   aoe         "split" (on allEnemies: power is the TOTAL, shared evenly) | "blast" (on enemy: full hit on the
//               target, adjacentPower — default 50% of power — on the enemies beside it). Omit for a Full AoE.
//   element     "None" = non-elemental (never hits a weakness)
//   perStack    { id, power }  damage = power x the target's stacks of `id`; stacks stay; needs a target with stacks
//   detonate    stack id: after the ability, set off every enemy's stacks of that type (see FG.STACK_TYPES)
//   reapplyChance  % per detonated stack to put it back (with `detonate`)
//   effects.cover   { duration, all? }  the target ally is covered by the caster (see Knot); `to:"allies"` applies an effect to every ally
//   effects.stacks  { id, count, chance?, adjacent? }  add stacks to the target (chance in %, adjacent = to its neighbours)
//   energyCost  (ultimates) energy needed; stronger ultimates cost more. Default FG.BATTLE.energyDefaultUlt.
//   byRats      damage is dealt by each of the caster's summons instead of the caster; needs a summon
//   ratFollow   after the hit, every summon also strikes the same target for this power
//   effects.summon      { name, count | fill, max, hp, def, mdef }  summons helpers on the chosen ally (or caster)
//   effects.summonBoost { value, duration }  summons deal +value damage
//
// Passives: `hook` names a handler in FG.PASSIVES (js/engine/passives.js). `ratExplosion` (summons) is also still wired.

// Stand-in kits so the engine can run before real kits are designed.
// A character only uses these for the parts of its kit that are still null/empty.
FG.PLACEHOLDER_KITS = {
  Fighter: {
    basic: { name: "Strike", damageType: "physical", power: 100, target: "enemy", spGain: 1 },
    moves: [
      { name: "Heavy Strike", damageType: "physical", power: 200, target: "enemy", cost: 1 },
      { name: "Power Surge", target: "self", cost: 1,
        effects: [{ type: "statMod", stat: "atk", value: 0.3, duration: 2 }] },
    ],
    ultimate: { name: "Finisher", damageType: "physical", power: 400, target: "enemy" },
  },
  Mage: {
    basic: { name: "Bolt", damageType: "magic", power: 100, target: "enemy", spGain: 1 },
    moves: [
      { name: "Blast", damageType: "magic", power: 150, aoe: "split", target: "allEnemies", cost: 1 },
      { name: "Focused Burst", damageType: "magic", power: 220, target: "enemy", cost: 1 },
    ],
    ultimate: { name: "Cataclysm", damageType: "magic", power: 200, target: "allEnemies", energyCost: 100 },
  },
  Support: {
    basic: { name: "Zap", damageType: "magic", power: 80, target: "enemy", spGain: 1 },
    moves: [
      { name: "Mend", target: "ally", cost: 1, effects: [{ type: "heal", power: 150 }] },
      { name: "Rally", target: "allAllies", cost: 1,
        effects: [{ type: "statMod", stat: "atk", value: 0.2, duration: 2 },
                  { type: "statMod", stat: "matk", value: 0.2, duration: 2 }] },
    ],
    ultimate: { name: "Revitalize", target: "allAllies", effects: [{ type: "heal", power: 200 }] },
  },
  Tank: {
    basic: { name: "Shield Bash", damageType: "physical", power: 90, target: "enemy", spGain: 1 },
    moves: [
      { name: "Provoke", target: "self", cost: 1,
        effects: [{ type: "taunt", duration: 2 }, { type: "dmgReduction", value: 0.3, duration: 2 }] },
      { name: "Crushing Blow", damageType: "physical", power: 150, target: "enemy", cost: 1 },
    ],
    ultimate: { name: "Bulwark", target: "allAllies",
      effects: [{ type: "shield", power: 150, scale: "def" }] },
  },
  Saboteur: {
    basic: { name: "Jab", damageType: "physical", power: 90, target: "enemy", spGain: 1 },
    moves: [
      { name: "Weaken", damageType: "physical", power: 80, target: "enemy", cost: 1,
        effects: [{ type: "statMod", stat: "atk", value: -0.3, duration: 2 },
                  { type: "statMod", stat: "matk", value: -0.3, duration: 2 }] },
      { name: "Expose", target: "allEnemies", cost: 1,
        effects: [{ type: "damageTaken", value: 0.2, duration: 2 }] },
    ],
    ultimate: { name: "Ruin", damageType: "magic", power: 250, target: "enemy",
      effects: [{ type: "damageTaken", value: 0.3, duration: 2 }] },
  },
};

// The kit the engine uses for a character: real abilities where designed, placeholders elsewhere.
FG.getKit = c => {
  const fallback = FG.PLACEHOLDER_KITS[c.role];
  const moves = (c.moves && c.moves.length) ? c.moves : fallback.moves;
  return {
    basic: c.basic || fallback.basic,
    moves,
    ultimate: c.ultimate || fallback.ultimate,
  };
};

// ---- standard wording (rules in docs/DESIGN.md "Ability wording") ----
// A stat change always reads `STAT +20%` / `STAT -20%` (percent after the stat); durations read `2T`.
const STAT_LABEL = { atk: "ATK", matk: "MATK", def: "DEF", mdef: "MDEF", spd: "SPD" };
const signed = v => `${v > 0 ? "+" : "-"}${Math.round(Math.abs(v) * 100)}%`;
const partText = p => ({
  statMod: () => `${STAT_LABEL[p.stat]} ${signed(p.value)}`,
  damageDealt: () => `${p.element ? p.element + " " : ""}DMG ${signed(p.value)}`,
  damageTaken: () => `${p.element ? p.element + " " : ""}DMG Taken ${signed(p.value)}`,
  taunt: () => "Taunt",
  provoke: () => "Single-target attacks must target the one who provoked",
  lifeshare: () => `The other allies also get ${Math.round(p.value * 100)}% of what Godking's lifesteal heals (split between them), plus anything beyond his Max HP`,
  allyGuard: () => `Allies DMG Res ${signed(p.value)}`,
  dmgReduction: () => `DMG Res ${signed(p.value)}`,
  sleep: () => "Skips its next turn, cannot dodge or react; a hit wakes it up",
  counterBoost: () => `Counter DMG ${signed(p.value)}`,
  weaknessMod: () => `Weakness DMG x${p.value}`,
  ignoreDef: () => `Ignores ${Math.round(p.value * 100)}% of the target's DEF and MDEF`,
  skillDiscount: () => `Damaging skills cost ${p.value} SP less`,
  freeAction: () => "This turn does not count as an action",
  allyRegen: () => `Every ally heals ${Math.round(p.value * 100)}% of the giver's Max HP at the end of each of their turns`,
  regen: () => `Heals ${Math.round(p.value * 100)}% of the giver's Max HP at the end of each of its turns`,
  doubleCounter: () => "Counters twice per hit",
  noSpCost: () => "Abilities cost no SP",
  burn: () => `Takes (${p.power}% MATK) ${p.element || "Fire"} Magic damage from the inflicter at the start of each of its turns`,
  pyreWard: () => `An enemy that hits this ally takes (${p.power}% MATK) ${p.element || "Fire"} Magic damage from the caster and is inflicted with Burn for 2T. HP this ally loses gives double [Pyre]`,
  paralyze: () => `${p.chance}% chance to lose each turn`,
  stun: () => "Loses its next turn",
  freeze: () => "Loses its turns until it thaws (a cleanse or Rime Shatter breaks the ice)",
  reflect: () => `Sends ${Math.round(p.value * 100)}% of single-target damage back at the attacker (never lethal). An area attack breaks it`,
  spotted: () => "Captain Thistle's single-target attacks aim at this ally",
  dodgeBonus: () => `Dodge chance +${p.value}% (up to 70%), each dodge gives 2 [Flourish] instead of 1`,
  dodge: () => `${p.value}% chance to dodge enemy attacks, area attacks included`,
  sureDodge: () => "The next enemy attack that would hit this ally misses, area attacks included (then it ends)",
  cutIn: () => "The next single-target attack aimed at this ally hits Polar instead, who can dodge it (then it ends)",
  venom: () => `When it runs out, bursts for (${p.power}% MATK) ${p.element || "Earth"} Magic damage from the one who stung (a Shield absorbs it; it fades if they are defeated). Cannot be refreshed: a new [Venom] does nothing while one is on`,
  sapOnHit: () => `${p.chance}% chance per enemy damaged to lower its stronger attack stat (${p.stats.map(s => STAT_LABEL[s]).join(" or ")}) by ${Math.round(-p.value * 100)}% for ${p.duration}T`,
}[p.type]());

FG.partText = partText;   // also used for relic texts

// The definition line of a unique (named) buff or debuff: "[Monsterized] : SPD +20%, Cosmic DMG +20%, 2T"
// GENERIC buffs / debuffs (anyone's: Paralyzed, Asleep, Provoke) are written without brackets, only coloured; UNIQUE ones in [brackets].
FG.genericNames = () => [...Object.values(FG.NAMED_BUFFS).filter(b => b.generic).map(b => b.name), FG.PROVOKE.name];
FG.statusName = (name, generic) => generic ? name : `[${name}]`;
FG.buffLine = (id, duration) => {
  const def = FG.NAMED_BUFFS[id];
  return `${FG.statusName(def.name, def.generic)} : ${def.effects.map(partText).join(", ")}${def.untilUsed ? "" : `, ${duration}T`}`;
};
// The definition line of the implanted weakness (Mlem): one text, used by every ability that names [Weakness]
FG.implantLine = duration => `[${FG.IMPLANT.name}] : ${FG.IMPLANT.line(duration)}`;
FG.provokeLine = duration => `${FG.PROVOKE.name} : ${FG.PROVOKE.line(duration)}`;   // generic: no brackets
FG.coverLine = duration => `[${FG.COVER.name}] : ${FG.COVER.line(duration)}`;
// The definition line of a stack debuff: "[Rats] : Max 5 stacks, ..."
// The definition line of a character's own resource: "[Tidal Charge] : Max 3 stacks. ..."
FG.chargeLine = id => `[${FG.CHARGE_TYPES[id].name}] : ${FG.CHARGE_TYPES[id].line}`;
FG.stackLine = id => `[${FG.STACK_TYPES[id].name}] : ${FG.STACK_TYPES[id].line.replace("{dmg}", FG.STACK_TYPES[id].damagePerStack)}`;

// Every unique buff / debuff / stack an ability names, as its definition lines (for descriptions and tests).
//   `definitions` lists things an ability names without having them in `effects` (passives):
//   { buff, duration } | { implant: duration } | { stack: id }
FG.definitionLines = ability => {
  const out = [];
  for (const e of ability.effects || []) {
    if (e.type === "buff") out.push(FG.buffLine(e.id, e.duration));
    else if (e.type === "stacks") out.push(FG.stackLine(e.id));
    else if (e.type === "implant") out.push(FG.implantLine(e.duration));
    else if (e.type === "cover") out.push(FG.coverLine(e.duration));
    else if (e.type === "provoke") out.push(FG.provokeLine(e.duration));
    else if (e.type === "consumeStacks") out.push(FG.stackLine(e.id));
    else if (e.type === "setCharge") out.push(FG.chargeLine(e.id));
    else if (e.type === "releaseCharge") out.push(FG.chargeLine(e.id), FG.stackLine(e.stack));
  }
  for (const d of ability.definitions || []) {
    if (d.buff) out.push(FG.buffLine(d.buff, d.duration));
    else if (d.implant) out.push(FG.implantLine(d.implant));
    else if (d.stack) out.push(FG.stackLine(d.stack));
    else if (d.charge) out.push(FG.chargeLine(d.charge));
    else if (d.provoke) out.push(FG.provokeLine(d.provoke));
  }
  if (ability.perStack) out.push(FG.stackLine(ability.perStack.id));
  if (ability.stackBonus) out.push(FG.stackLine(ability.stackBonus.id));
  if (ability.detonate) out.push(FG.stackLine(ability.detonate));
  return [...new Set(out)];
};

// The full text shown for an ability: its hand-written description followed by the generated definition lines of every
// unique buff, debuff and stack it names (so each one reads the same everywhere). Without a description it is generated.
FG.abilityText = (a, side = "ally", element = null) =>
  a.description ? [a.description, ...FG.definitionLines(a)].join("\n") : FG.describeAbility(a, side, element);

// Standard text for an ability, used when it has no hand-written description.
// side: "enemy" when describing an enemy's move. It reads from the enemy's own point of view (its "enemy" targets
// are your characters), so only "self" changes, to "itself".
FG.describeAbility = (a, side = "ally", element = null) => {
  const names = side === "enemy"
    ? { enemy: "one enemy target", allEnemies: "all enemy targets", ally: "one ally target", allAllies: "all ally targets", self: "itself" }
    : { enemy: "one enemy target", allEnemies: "all enemy targets", ally: "one ally target", allAllies: "all ally targets", self: "self" };
  const who = a.aoe === "blast" ? "the target and adjacent targets" : names[a.target];
  const parts = [];
  if (a.damageType && a.maxHpShare) parts.push(`Deals damage equal to ${Math.round(a.maxHpShare * 100)}% of each target's Max HP to ${who} (ignores DEF and weaknesses; DMG Res and Shields still help)`);
  else if (a.damageType && (a.power || a.perStack)) {
    const shape = a.aoe === "split" ? "Split" : a.aoe === "blast" ? "Blast"
      : a.target === "allEnemies" || a.target === "allAllies" ? "Full" : "Single";
    const stat = a.scale ? a.scale.toUpperCase() : a.damageType === "magic" ? "MATK" : "ATK";
    const amount = a.perStack ? `${a.perStack.power}% ${stat} per [${FG.STACK_TYPES[a.perStack.id].name}] stack` : `${a.power}% ${stat}`;
    const el = element || a.element;
    const kind = a.damageType === "magic" ? "Magic" : "Physical";
    parts.push(`Deals (${amount}, ${shape}) ${el ? (el === "None" ? "Neutral" : el) + " " : ""}${kind} damage to ${who}${a.pierce ? ". Pierces Shields" : ""}${a.shatter ? `. Deals ${Math.round(a.shatter * 100)}% more to Frozen targets and breaks the ice` : ""}${a.feedsOnBuffs ? `. ${Math.round(a.feedsOnBuffs * 100)}% more per buff each target carries` : ""}${a.exploits ? `. Deals ${Math.round(a.exploits.value * 100)}% more to ${FG.NAMED_BUFFS[a.exploits.buff].name} targets` : ""}${a.choir ? `. Deals ${Math.round(a.choir * 100)}% more for each other enemy standing` : ""}`);
  }
  // buffs on allies / self read "Gains" or "Grants ... to", debuffs read "Inflicts ... on"
  const apply = (e, text, good) => {
    const out = apply0(e, text, good);
    const res = e.chance !== undefined && e.type !== "stacks" ? out.replace(/^Inflicts/, `${e.chance}% chance to inflict`) : out;
    return e.unlessShielded ? `${res} unless a Shield holds` : res;
  };
  const apply0 = (e, text, good) => {
    if (e.to === "allies") return `Grants ${text} to all ally targets`;
    if (e.to === "boss") return `Grants ${text} to its boss (or itself)`;
    const toSelf = e.to === "self" || a.target === "self";
    if (toSelf) return `Gains ${text}`;
    if (good) return `Grants ${text} to ${who}`;
    return `Inflicts ${text} on ${who}`;
  };
  const generic = new Map();   // generic buffs / debuffs given to the same targets read as one sentence: "Grants ATK +20% for 3T and MATK +20% for 3T to ..."
  for (const e of a.effects || []) {
    if (e.type === "heal") parts.push(`Heals ${e.to === "lowestAlly" ? "the ally with the lowest HP" : who} for (${e.power}% ${e.scale === "maxhp" ? "Max HP" : (e.scale || "matk").toUpperCase()})`);
    else if (e.type === "dispel") parts.push(`Strips ${e.count || 1} generic buff${(e.count || 1) > 1 ? "s" : ""} from ${who}`);
    else if (e.type === "cleanse") parts.push(`Removes ${e.count || 1} generic debuff${(e.count || 1) > 1 ? "s" : ""} from ${who}`);
    else if (e.type === "energy") parts.push(`${e.othersOnly ? "Every other ally" : who} gains ${e.value} energy`);
    else if (e.type === "shield") parts.push(apply(e, `(Shield ${e.power}% ${(e.scale || "def").toUpperCase()})`, true));
    else if (["statMod", "damageDealt", "damageTaken", "dmgReduction", "taunt"].includes(e.type)) {
      const good = FG.buffSpec(e).good, key = `${e.to || ""}|${good}|${e.chance}`, one = `${partText(e)} for ${e.duration}T`;
      if (generic.has(key)) { const g = generic.get(key); g.texts.push(one); parts[g.at] = apply(g.first, g.texts.join(" and "), good); }
      else { generic.set(key, { first: e, texts: [one], at: parts.length }); parts.push(apply(e, one, good)); }
    } else if (e.type === "buff") { const d = FG.NAMED_BUFFS[e.id]; parts.push(apply(e, d.generic ? `${d.name} for ${e.duration}T` : `[${d.name}]`, d.good !== false)); }
    else if (e.type === "provoke") parts.push(apply(e, `${FG.PROVOKE.name} for ${e.duration}T`, false));
    else if (e.type === "cover") parts.push(apply(e, `[${FG.COVER.name}]`, true));
    else if (e.type === "venom") parts.push(apply(e, `[Venom] for ${e.duration}T`, false) + ` ([Venom] : ${partText(e)})` + (e.replace ? " It replaces any [Venom] already there." : ""));
    else if (e.type === "detonateVenom") parts.push("Any [Venom] on the target bursts at once");
    else if (e.type === "burrow") parts.push("Burrows underground: it cannot be targeted or hit until its next turn");
    else if (e.type === "setCharge") parts.push(e.add != null ? `Gains ${e.add} [${FG.CHARGE_TYPES[e.id].name}] stacks` : `Sets [${FG.CHARGE_TYPES[e.id].name}] to ${e.count} stacks`);
    else if (e.type === "stacks") {
      const n = `${e.count} stack${e.count > 1 ? "s" : ""} of [${FG.STACK_TYPES[e.id].name}]`;
      parts.push(`${e.chance !== undefined ? `${e.chance}% chance to inflict` : "Inflicts"} ${n} on ${who}`
        + (e.adjacent ? ` and ${e.adjacent} on each adjacent enemy target` : ""));
    }
  }
  let text = parts.length ? parts.join(". ") + "." : "";
  if (!a.damageType && who && !parts.length) text += ` (${who})`;
  const lines = FG.definitionLines(a);
  return lines.length ? `${text}\n${lines.join("\n")}` : text;
};

// Describe a buff or debuff that is active on a unit (an entry of FG.buffList), for tooltips and profiles.
FG.describeBuff = b => {
  const part = e => e.type === "stacks" ? `${e.count} stack${e.count > 1 ? "s" : ""}` : e.type === "shield" ? `absorbs ${e.value} more damage`
    : e.type === "implant" ? `Weak to ${e.element}` : e.type === "summonBoost" ? `DMG from summons ${signed(e.value)}` : partText(e);
  const text = (b.description || b.parts.map(part).join(", ")).replace("{n}", b.count).replace("{stacks}", b.count === 1 ? "stack" : "stacks");
  return b.turns === Infinity ? text : `${text} (${b.turns}T left)`;
};

// How much a heal/shield effect would give right now, for tooltips.
FG.estimateEffect = (caster, e) =>
  Math.round(e.power / 100 * FG.currentStat(caster, e.scale || (e.type === "shield" ? "def" : "matk")));

// Description text as HTML: names of buffs and debuffs are coloured (buffs green, debuffs red, nothing else),
// and the definition lines ("[Name] : ...") go below a separator line.
// Description split into coloured HTML: { body, defs: [{ name (HTML, coloured), text (HTML) }] }.
FG.richParts = text => {
  const esc = FG.escapeText;
  const good = {};
  for (const b of Object.values(FG.NAMED_BUFFS)) good[b.name] = b.good !== false;
  for (const s of Object.values(FG.STACK_TYPES)) good[s.name] = s.good;
  for (const c of Object.values(FG.CHARGE_TYPES || {})) good[c.name] = c.good;
  good[FG.IMPLANT.name] = FG.IMPLANT.good;
  good[FG.COVER.name] = FG.COVER.good;
  good[FG.PROVOKE.name] = FG.PROVOKE.good;
  good.Venom = false;
  const genericNames = FG.genericNames(), genericGood = Object.fromEntries(genericNames.map(n => [n, good[n]]));
  const unique = new Set([...Object.values(FG.CHARGE_TYPES || {}).filter(c => c.unique), ...Object.values(FG.NAMED_BUFFS).filter(b => b.aura)].map(c => c.name));   // a character's unique effect: purple
  const nameSpan = n => `<span class="${unique.has(n) ? "bf-unique" : good[n] ? "bf-good" : "bf-bad"}">[${n}]</span>`;
  const name = s => s.replace(/\[([^\]]+)\]/g, (m, n) => good[n] === undefined ? m : nameSpan(n));
  // generic ones (no brackets): the bare word is coloured
  const genSpan = n => `<span class="${genericGood[n] ? "bf-good" : "bf-bad"}">${n}</span>`;
  const genRe = genericNames.length ? new RegExp(`(?<![\\[\\w])(${genericNames.join("|")})(?![\\]\\w])`, "g") : null;
  const genericName = s => genRe ? s.replace(genRe, n => genSpan(n)) : s;
  // generic buffs read "SPD +20% for 2T": coloured by whether the change helps (damage TAKEN going down helps)
  const els = Object.keys(FG.ELEMENTS).join("|");
  const genericRe = new RegExp(`((?:(?:${els}) )?(?:ATK|MATK|DEF|MDEF|SPD|DMG Taken|DMG) ([+-])\\d+%)( for \\d+T)`, "g");
  const generic = s => s.replace(genericRe, (m, whole, sign, dur) => {   // only the change is coloured, not "for 3T"
    const up = sign === "+";
    return `<span class="${(whole.includes("DMG Taken") ? !up : up) ? "bf-good" : "bf-bad"}">${whole}</span>${dur}`;
  });
  const lines = String(text).split("\n");
  const isGenDef = l => genericNames.some(n => l.startsWith(`${n} : `));
  const isDef = l => /^\[[^\]]+\] :/.test(l) || isGenDef(l);
  return {
    body: lines.filter(l => !isDef(l)).map(l => genericName(generic(name(esc(l))))).join("<br>"),
    defs: lines.filter(isDef).map(l => {
      if (isGenDef(l)) { const n = genericNames.find(n => l.startsWith(`${n} : `)); return { name: genSpan(n), text: esc(l.slice(n.length + 3)) }; }
      const [, n, rest] = l.match(/^\[([^\]]+)\] : (.*)$/);
      return { name: good[n] === undefined ? esc(`[${n}]`) : nameSpan(n), text: esc(rest) };
    }),
  };
};
FG.richText = text => {
  const { body, defs } = FG.richParts(text);
  return body + (defs.length ? `<div class="defs">${defs.map(d => `<div>${d.name} : ${d.text}</div>`).join("")}</div>` : "");
};
