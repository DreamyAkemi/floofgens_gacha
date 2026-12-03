// Ability format used by the battle engine (the same shape goes in data/characters.js):
//
//   name, description
//   damageType  "physical" (ATK vs DEF) | "magic" (MATK vs MDEF) | omit for no damage
//   power       damage as a % of the caster's attack stat
//   element     omit to use the caster's own element
//   target      relative to the caster: "enemy" | "allEnemies" | "ally" | "allAllies" | "self"
//   cost        skill points spent (moves)
//   spGain      skill points gained (basic attacks)
//   effects     [{ type, ... }]  (see data/buffs.js for buff stacking rules)  applied to every target of the ability (or to the caster with to:"self")
//     heal         { power, scale }              scale = "matk" (default) | "atk" | "def" | "mdef"
//     shield       { power, scale, duration }    scale defaults to "def"
//     statMod      { stat, value, duration }     value is additive, e.g. 0.3 = +30%, -0.2 = -20%
//     damageDealt  { value, duration }
//     damageTaken  { value, duration, element? } negative = takes less (optionally only from one element)
//     taunt        { duration }                  single-target enemy attacks must hit this unit
//     buff         { id, duration }              a NAMED buff from data/buffs.js (can do several things at once)
//
//   aoe         "split" (on allEnemies: power is the TOTAL, shared evenly) | "blast" (on enemy: full hit on the
//               target, adjacentPower — default 50% of power — on the enemies beside it). Omit for a Full AoE.
//   element     "None" = non-elemental (never hits a weakness)
//   perStack    { id, power }  damage = power x the target's stacks of `id`; stacks stay; needs a target with stacks
//   detonate    stack id: after the ability, set off every enemy's stacks of that type (see FG.STACK_TYPES)
//   reapplyChance  % per detonated stack to put it back (with `detonate`)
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
        effects: [{ type: "taunt", duration: 2 }, { type: "damageTaken", value: -0.3, duration: 2 }] },
      { name: "Crushing Blow", damageType: "physical", power: 150, target: "enemy", cost: 1 },
    ],
    ultimate: { name: "Bulwark", target: "allAllies",
      effects: [{ type: "shield", power: 150, scale: "def", duration: 2 }] },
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

// Plain-English summary of an ability, used when it has no hand-written description.
// side: "enemy" when describing an enemy's move ("enemy" then means one of the player's characters).
FG.describeAbility = (a, side = "ally", element = null) => {
  const names = side === "enemy"
    ? { enemy: "one of your characters", allEnemies: "your whole team", ally: "one enemy", allAllies: "all enemies", self: "itself" }
    : { enemy: "one enemy", allEnemies: "all enemies", ally: "one ally", allAllies: "all allies", self: "self" };
  const who = names[a.target];
  const turns = e => (e.duration === 1 ? "1 turn" : `${e.duration} turns`);
  const pct = v => `${v > 0 ? "+" : ""}${Math.round(v * 100)}%`;
  const parts = [];
  if (a.damageType && (a.power || a.perStack)) {   // standard wording, see "Ability wording" in docs/DESIGN.md
    const shape = a.aoe === "split" ? "Split" : a.aoe === "blast" ? "Blast"
      : a.target === "allEnemies" || a.target === "allAllies" ? "Full" : "Single";
    const stat = a.damageType === "magic" ? "MATK" : "ATK";
    const amount = a.perStack ? `${a.perStack.power}% ${stat} per ${a.perStack.id.replace(/s$/, "")}` : `${a.power}% ${stat}`;
    const el = element || a.element;
    const kind = a.damageType === "magic" ? "Magic" : "Physical";
    parts.push(`Deals (${amount}, ${shape}) ${el ? (el === "None" ? "Neutral" : el) + " " : ""}${kind} damage to ${who}`);
  }
  for (const e of a.effects || []) {
    if (e.type === "heal") parts.push(`Heals ${e.power}% ${(e.scale || "matk").toUpperCase()}`);
    else if (e.type === "shield") parts.push(`Shield of ${e.power}% ${(e.scale || "def").toUpperCase()} for ${turns(e)}`);
    else if (e.type === "statMod") parts.push(`${e.stat.toUpperCase()} ${pct(e.value)} for ${turns(e)}`);
    else if (e.type === "damageDealt") parts.push(`Damage dealt ${pct(e.value)} for ${turns(e)}`);
    else if (e.type === "damageTaken") parts.push(`Damage taken ${pct(e.value)}${e.element ? " from " + e.element : ""} for ${turns(e)}`);
    else if (e.type === "taunt") parts.push(`Taunts for ${turns(e)}`);
    else if (e.type === "stacks") parts.push(`Adds ${e.count} ${FG.STACK_TYPES[e.id].name.toLowerCase()}${e.chance !== undefined ? ` (${e.chance}% chance)` : ""}`
      + (e.adjacent ? `, ${e.adjacent} to each neighbour` : ""));
  }
  let text = parts.length ? parts.join(". ") + "." : "";
  if (!a.damageType && who) text += ` (${who})`;
  return text;
};

// Describe a buff or debuff that is active on a unit (an entry of FG.buffList), for tooltips and profiles.
FG.describeBuff = b => {
  const pct = v => `${v > 0 ? "+" : ""}${Math.round(v * 100)}%`;
  const part = e => ({
    statMod: () => `${pct(e.value)} ${e.stat.toUpperCase()}`,
    damageDealt: () => `${pct(e.value)} damage dealt`,
    damageTaken: () => `${pct(e.value)} damage taken${e.element ? " from " + e.element : ""}`,
    summonBoost: () => `${pct(e.value)} damage from summons`,
    taunt: () => "single-target attacks must hit this unit",
    shield: () => `absorbs ${e.value} more damage`,
    stacks: () => `${e.count} stack(s)`,
  }[e.type]());
  const text = (b.description || b.parts.map(part).join(", ")).replace("{n}", b.count);
  return b.turns === Infinity ? text : `${text} (${b.turns} turn${b.turns > 1 ? "s" : ""} left)`;
};

// How much a heal/shield effect would give right now, for tooltips.
FG.estimateEffect = (caster, e) =>
  Math.round(e.power / 100 * FG.currentStat(caster, e.scale || (e.type === "shield" ? "def" : "matk")));
