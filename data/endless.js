// Endless mode (docs/ENDLESS.md): rounds of enemies that drop in one after another, a boss at the end of each round,
// and an item to pick between rounds. Everything here is Endless-only: the normal fights never read this file,
// so changing a number here cannot change their balance. The engine side is js/engine/endless.js.
FG.ENDLESS = {
  rounds: 10,       // clearing the last one wins the run
  fieldSize: 3,     // enemies on the field at once
  // One entry per round: how many enemies its queue holds (bosses included, always last), how many bosses,
  // and the enemies' stat multipliers (hp, atk = ATK and MATK, def = DEF and MDEF, spd), like an encounter's `scale`.
  // `boss` multiplies the bosses' stats once more on top (only Endless sets it), so a boss stays a boss without
  // turning into a wall. Tuned against the base enemy stats in data/enemies.js: R1-3 a walk in the park,
  // building up to Hard by R5, then much harder from there.
  roundTable: [
    { size: 4,  bosses: 1, scale: { hp: 0.45, atk: 0.5,  def: 0.6,  spd: 0.92, boss: { hp: 0.5 } } },
    { size: 5,  bosses: 1, scale: { hp: 0.55, atk: 0.6,  def: 0.7,  spd: 0.94, boss: { hp: 0.55 } } },
    { size: 5,  bosses: 1, scale: { hp: 0.65, atk: 0.72, def: 0.8,  spd: 0.96, boss: { hp: 0.6 } } },
    { size: 6,  bosses: 1, scale: { hp: 0.85, atk: 0.95, def: 0.92, spd: 1.0,  boss: { hp: 0.7 } } },
    { size: 7,  bosses: 1, scale: { hp: 1.05, atk: 1.2,  def: 1.02, spd: 1.02, boss: { hp: 0.8 } } },
    { size: 7,  bosses: 1, scale: { hp: 1.3,  atk: 1.45, def: 1.1,  spd: 1.04, boss: { hp: 0.85 } } },
    { size: 8,  bosses: 1, scale: { hp: 1.55, atk: 1.7,  def: 1.16, spd: 1.05, boss: { hp: 0.9 } } },
    { size: 9,  bosses: 2, scale: { hp: 1.8,  atk: 1.9,  def: 1.2,  spd: 1.06, boss: { hp: 0.8 } } },
    { size: 9,  bosses: 2, scale: { hp: 2.05, atk: 2.1,  def: 1.23, spd: 1.07, boss: { hp: 0.85 } } },
    { size: 10, bosses: 2, scale: { hp: 2.35, atk: 2.3,  def: 1.26, spd: 1.08, boss: { hp: 0.9 } } },
  ],
  background: "assets/stages/gauntlet.webp",   // every round is fought in the arena
  // Rounds cycle through the biomes (which enemies show up; the arena stays the same). Each has its pool of common enemies and its bosses (`anyBoss` can show up anywhere).
  // Snowfield joins once its enemies exist (docs/ENDLESS_ENEMIES.md).
  biomes: [
    { id: "meadow", name: "Meadow", enemies: ["mossling", "galeWisp", "boltBeetle", "emberImp"], bosses: [] },
    { id: "cavern", name: "Cavern", enemies: ["stoneGolem", "shadeWraith", "voidSpawn", "voidSpawnTide", "voidSpawnGuard"], bosses: ["voidTitan"] },
    { id: "desert", name: "Desert", enemies: ["dustScorpion", "sandScarab", "mirageCobra"], bosses: ["duneTyrant"] },
  ],
  anyBoss: ["voidTitan", "duneTyrant"],   // a biome with no boss of its own (yet) draws from these

  // Perk picks: the rarity is rolled first, then 3 perks of that rarity are offered. The reroll rolls the rarity again.
  tiers: {
    bronze:    { name: "Bronze",    color: "#c98a4b" },
    silver:    { name: "Silver",    color: "#c9d2dc" },
    gold:      { name: "Gold",      color: "#f2c94c" },
    prismatic: { name: "Prismatic", color: "#d9a7ff" },
  },
  // The rarity odds (%) for the pick after clearing each round: the further you get, the better the odds.
  // No Bronze from the pick after Round 6 on. Prismatic is never rolled: see prismaticAfterRounds below.
  tierChances: [
    { bronze: 57, silver: 31, gold: 12, prismatic: 0 },   // after R1
    { bronze: 52, silver: 33, gold: 15, prismatic: 0 },   // after R2
    { bronze: 46, silver: 36, gold: 18, prismatic: 0 },   // after R3 (unused: always Prismatic)
    { bronze: 38, silver: 38, gold: 24, prismatic: 0 },   // after R4
    { bronze: 32, silver: 40, gold: 28, prismatic: 0 },   // after R5
    { bronze: 0, silver: 50, gold: 50, prismatic: 0 },   // after R6 (unused: always Prismatic)
    { bronze: 0, silver: 43, gold: 57, prismatic: 0 },   // after R7
    { bronze: 0, silver: 35, gold: 65, prismatic: 0 },   // after R8
    { bronze: 0, silver: 27, gold: 73, prismatic: 0 },   // after R9 (unused: always Prismatic)
  ],
  // Mini-bosses: one per round, a common enemy of the round's biome that is a little tougher. Killing it drops an extra
  // perk pick, offered right away: the fight pauses until a perk is taken. If the round ends with it still standing, it flees with its perk.
  miniBoss: { stats: { hp: 1.35, atk: 1.12, def: 1.05 } },
  // Mini-boss drop odds (%) per round: never Prismatic, less Gold than the round's pick, no Bronze from Round 6 on.
  miniTierChances: [
    { bronze: 70, silver: 27, gold: 3,  prismatic: 0 },   // R1
    { bronze: 66, silver: 30, gold: 4,  prismatic: 0 },   // R2
    { bronze: 62, silver: 33, gold: 5,  prismatic: 0 },   // R3
    { bronze: 56, silver: 37, gold: 7,  prismatic: 0 },   // R4
    { bronze: 50, silver: 41, gold: 9,  prismatic: 0 },   // R5
    { bronze: 0,  silver: 86, gold: 14, prismatic: 0 },   // R6
    { bronze: 0,  silver: 83, gold: 17, prismatic: 0 },   // R7
    { bronze: 0,  silver: 80, gold: 20, prismatic: 0 },   // R8
    { bronze: 0,  silver: 77, gold: 23, prismatic: 0 },   // R9
    { bronze: 0,  silver: 75, gold: 25, prismatic: 0 },   // R10 (the run is won after it: nothing left to use it on)
  ],
  // Prismatic perks are never rolled: the pick after clearing each of these rounds is always Prismatic (3 of the
  // party's character perks; once some are taken, Gold fills the offer up to 3).
  prismaticAfterRounds: [3, 6, 9],
  offerSize: 3,
  icons: {   // one badge per rarity (perks have no art of their own)
    bronze: "assets/ui/perk-bronze.webp", silver: "assets/ui/perk-silver.webp", gold: "assets/ui/perk-gold.webp", prismatic: "assets/ui/perk-prismatic.webp",
  },
};

// ---- Perks ----
// (called perks in the game; the code still says items)
// name, tier, text (shown on the pick card and in the perks corner). Every perk can be taken once per run (no stacking).
// Optional shapes (hooks still get n = 1, from when perks could stack):
//   stats       { atk, matk, def, mdef, hp: +% as 0.1; spd: flat }   applied to every ally at the start of each round
//   mods        { dealt, res, weak, healDone, healTaken: +% as 0.1; ultCost: x }   (res: flat cut of damage taken)
//   maxSp       extra SP cap
//   dealt(n, caster, ability, target, element, state)   extra damage dealt (as 0.1) for one hit; called for every ally's hit
//   only        { role } / { element } / { character }: offered only when the party has one
//   hooks       { roundStart, waveStart, hit, kill, allyHit, allyActionEnd, enemyArrives, betweenRounds }(state, n, ...args)
// Items are never buffs: they take no buff slot and show nothing on the cards. Nothing in the game can disable or remove them.
const elementBadge = (el, name) => ({ name, tier: "bronze", only: { element: el },
  text: `${el} allies deal +20% damage.`, dealt: (n, c) => c.element === el ? 0.2 * n : 0 });
const skillOf = (caster, ability) => caster.kit && caster.kit.moves.includes(ability);
const basicOf = (caster, ability) => caster.kit && caster.kit.basic === ability;
// a debuff for Hex Ledger: anything bad on the target, [stacks] and implants included (one each)
const isDebuff = e => e.good === false || e.type === "stacks" || e.type === "implant" || (e.type === "statMod" && e.value < 0);

FG.ENDLESS_ITEMS = {
  // ---- Bronze: plain power ----
  sharpenedClaws: { name: "Sharpened Claws", tier: "bronze", text: "Every ally: ATK +20%.", stats: { atk: 0.2 } },
  starryNotebook: { name: "Starry Notebook", tier: "bronze", text: "Every ally: MATK +20%.", stats: { matk: 0.2 } },
  thickFur:       { name: "Thick Fur", tier: "bronze", text: "Every ally: DEF and MDEF +30%.", stats: { def: 0.3, mdef: 0.3 } },
  snackStash:     { name: "Snack Stash", tier: "bronze", text: "Every ally: Max HP +10%.", stats: { hp: 0.1 } },
  zoomies:        { name: "Zoomies", tier: "bronze", text: "Every ally: SPD +10.", stats: { spd: 10 } },
  luckyPebble:    { name: "Lucky Pebble", tier: "bronze", text: "Every ally deals +10% damage.", mods: { dealt: 0.1 } },
  // ---- Bronze: skill points, energy ----
  piggyBank:      { name: "Piggy Bank", tier: "bronze", text: "Max SP +1.", maxSp: 1 },
  headStart:      { name: "Head Start", tier: "bronze", text: "Start every round with +2 SP.",
    hooks: { roundStart(state, n) { FG.Endless.addSp(state, 2 * n); } } },
  chargedBell:    { name: "Charged Bell", tier: "bronze", text: "At the start of every round, every ally gains 30% of their ultimate.",
    hooks: { roundStart(state, n) { for (const a of FG.engine.living(state.allies)) FG.engine.gainEnergy(a, Math.round(FG.ultCost(a) * 0.3 * n)); } } },
  staticSocks:    { name: "Static Socks", tier: "bronze", text: "An ally gains +3 energy each time they are hit.",
    hooks: { allyHit(state, n, target) { FG.engine.gainEnergy(target, 3 * n); } } },
  // ---- Bronze: elements ----
  prism:          { name: "Prism", tier: "bronze", text: "Hits on an enemy's weakness deal +15% damage.", dealt: (n, c, a, t, el) => FG.isWeaknessHit(t, el) ? 0.15 * n : 0 },
  emberBadge:   elementBadge("Fire", "Ember Badge"),
  tideBadge:    elementBadge("Water", "Tide Badge"),
  pebbleBadge:  elementBadge("Earth", "Pebble Badge"),
  breezeBadge:  elementBadge("Wind", "Breeze Badge"),
  sparkBadge:   elementBadge("Thunder", "Spark Badge"),
  sunBadge:     elementBadge("Light", "Sun Badge"),
  moonBadge:    elementBadge("Dark", "Moon Badge"),
  starBadge:    elementBadge("Cosmic", "Star Badge"),
  // ---- Bronze: kills and the queue ----
  momentum:       { name: "Momentum", tier: "bronze", text: "Each kill gives the ally who landed it 15 energy.",
    hooks: { kill(state, n, caster) { if (caster && caster.side === "ally" && caster.kit) FG.engine.gainEnergy(caster, 15 * n); } } },
  welcomeMat:     { name: "Welcome Mat", tier: "bronze", text: "Enemies that drop into the field get DEF and MDEF -20% for 2 turns.",
    hooks: { enemyArrives(state, n, enemy) { FG.Endless.debuff(state, enemy, [{ type: "statMod", stat: "def", value: -0.2, duration: 2 }, { type: "statMod", stat: "mdef", value: -0.2, duration: 2 }]); } } },
  // ---- Bronze: healing ----
  comfyBlanket:   { name: "Comfy Blanket", tier: "bronze", text: "Between rounds, every standing ally heals 15% of their Max HP.",
    hooks: { betweenRounds(run, n, ally, maxHp) { ally.hp = Math.min(maxHp, ally.hp + Math.round(maxHp * 0.15 * n)); } } },
  herbalTea:      { name: "Herbal Tea", tier: "bronze", text: "All healing your party does is 15% stronger.", mods: { healDone: 0.15 } },

  // ---- Bronze: more (added after the first batch) ----
  matchbox:       { name: "Matchbox", tier: "bronze", text: "Basic attacks have a 25% chance to inflict Burn for 2T on the enemy they hit.",
    hooks: { allyActionEnd(state, n, caster, ability, hits) {
      const t = (hits || [])[0];
      if (basicOf(caster, ability) && t && t.alive && state.rng.next() < 0.25) FG.engine.applyEffect(state, caster, t, { type: "buff", id: "burn", duration: 2 });
    } } },
  warmUp:         { name: "Warm-Up Stretches", tier: "bronze", text: "Each ally's first action every round deals +40% damage.",
    dealt: (n, c, a, t, el, state) => c.kit && state && !(state.endless.warmed || {})[c.id] ? 0.4 : 0,
    hooks: { allyActionEnd(state, n, caster) { (state.endless.warmed = state.endless.warmed || {})[caster.id] = true; } } },
  pointyStick:    { name: "Pointy Stick", tier: "bronze", text: "+20% damage to enemies above 75% HP.", dealt: (n, c, a, t) => t && t.hp > t.maxHp * 0.75 ? 0.2 : 0 },
  elbowPads:      { name: "Elbow Pads", tier: "bronze", text: "Allies take 15% less damage from area attacks.", mods: { aoeRes: 0.15 } },
  looseChange:    { name: "Loose Change", tier: "bronze", text: "Every 3rd basic attack your party uses gives 1 extra SP.",
    hooks: { allyActionEnd(state, n, caster, ability) {
      if (!basicOf(caster, ability)) return;
      const en = state.endless; en.basics = (en.basics || 0) + 1;
      if (en.basics % 3 === 0) { FG.Endless.addSp(state, 1); FG.Endless.flash(state, "looseChange", "+1 SP"); }
    } } },

  // ---- Silver ----
  fortuneCookie:  { name: "Fortune Cookie", tier: "silver", text: "Each skill has a 20% chance to cost no SP.", freeSkillChance: 20 },
  encore:         { name: "Encore", tier: "silver", text: "After an ally uses their ultimate, the other allies gain 10 energy.",
    hooks: { allyActionEnd(state, n, caster, ability) { if (caster.kit && ability === caster.kit.ultimate) for (const a of FG.engine.living(state.allies)) if (a !== caster) FG.engine.gainEnergy(a, 10 * n); } } },
  spoils:         { name: "Spoils", tier: "silver", text: "Each kill restores 1 SP.",
    hooks: { kill(state) { FG.Endless.addSp(state, 1); } } },
  ambush:         { name: "Ambush", tier: "silver", text: "Enemies that drop into the field lose 10% of their Max HP straight away.",
    hooks: { enemyArrives(state, n, enemy) { FG.Endless.chip(state, enemy, Math.round(enemy.maxHp * 0.1)); } } },
  vampireFang:    { name: "Vampire Fang", tier: "silver", text: "Allies heal 8% of the damage they deal.",
    hooks: { hit(state, n, caster, target, amount) { if (caster.side === "ally" && caster.kit && target.side === "enemy" && amount > 0) FG.engine.healUnit(state, caster, caster, Math.round(amount * 0.08)); } } },
  secondWind:     { name: "Second Wind", tier: "silver", text: "Once per round, the first ally to fall gets back up with 30% HP." },
  bubbleWrap:     { name: "Bubble Wrap", tier: "silver", text: "Every ally starts each round with a Shield of 8% of their Max HP.",
    hooks: { roundStart(state) { for (const a of FG.engine.living(state.allies)) FG.Endless.shield(state, a, Math.round(a.maxHp * 0.08)); } } },
  hotCocoa:       { name: "Hot Cocoa", tier: "silver", text: "At the start of every round, every ally is cleansed of all generic debuffs.",
    hooks: { roundStart(state) { for (const a of FG.engine.living(state.allies)) {
      const bad = a.effects.filter(e => !e.good && !e.aura && !e.core);   // unique debuffs cannot be dispelled
      if (!bad.length) continue;
      a.effects = a.effects.filter(e => e.good || e.aura || e.core);
      FG.engine.emit(state, { type: "effect", targetId: a.id, label: "Cleansed", kind: "dispel", name: "Debuffs", good: false });
    } } } },
  thornyMittens:  { name: "Thorny Mittens", tier: "silver", text: "When an enemy hits an ally, it takes 20% of that damage back.",
    hooks: { unitHit(state, n, target, attacker, amount) {
      if (target.side !== "ally" || target.isSummon || !attacker.alive || attacker.side !== "enemy" || !(amount > 0)) return;
      FG.engine.dealDamage(state, target, { name: "Thorny Mittens", damageType: "physical", target: "enemy" }, attacker, { fixed: Math.max(1, Math.round(amount * 0.2)) });
    } } },
  underdog:       { name: "Underdog", tier: "silver", text: "Allies below 35% HP deal +30% damage.", dealt: (n, c) => c.hp < c.maxHp * 0.35 ? 0.3 : 0 },
  bossHunter:     { name: "Boss Hunter", tier: "silver", text: "Mini-bosses and bosses take +20% damage.", dealt: (n, c, a, t) => t && (t.boss || t.mini) ? 0.2 : 0 },
  stickyNotes:    { name: "Sticky Notes", tier: "silver", text: "Debuffs your party inflicts last 1 turn longer.", tweaks: { debuffDuration: v => v + 1 } },
  batteryPack:    { name: "Battery Pack", tier: "silver", text: "Allies gain 20% more energy from every source.", mods: { energyGain: 0.2 } },
  picnicBasket:   { name: "Picnic Basket", tier: "silver", text: "Each kill heals the ally with the lowest HP for 6% of their Max HP.",
    hooks: { kill(state) {
      const hurt = FG.engine.living(state.allies).filter(a => a.hp < a.maxHp).sort((x, y) => x.hp / x.maxHp - y.hp / y.maxHp)[0];
      if (hurt) FG.engine.healUnit(state, hurt, hurt, Math.round(hurt.maxHp * 0.06));
    } } },
  shieldPolish:   { name: "Shield Polish", tier: "silver", text: "Shields your party gives are 20% stronger.", tweaks: { shieldPower: v => v * 1.2 } },

  // ---- Silver: more ----
  chainReaction:  { name: "Chain Reaction", tier: "silver", text: "When an enemy dies, the enemies next to it lose 10% of their Max HP (this can set off another).",
    hooks: { kill(state, n, caster, dead) {
      const row = state.enemies, i = row.indexOf(dead);
      const next = [row[i - 1], row[i + 1]].filter(u => u && u.alive && !FG.isHidden(u));
      for (const u of next) if (u.alive) FG.engine.dealDamage(state, caster && caster.side === "ally" ? caster : u, { name: "Chain Reaction", damageType: "magic", element: "None", target: "enemy" }, u, { fixed: Math.max(1, Math.round(u.maxHp * 0.1)) });
    } } },
  tagTeam:        { name: "Tag Team", tier: "silver", text: "After an ally uses a skill, the next ally to act deals +20% damage with that action.",
    dealt: (n, c, a, t, el, state) => { const tag = state && state.endless.tag; return tag && tag !== (c.isSummon ? c.ownerId : c.id) ? 0.2 : 0; },
    hooks: { allyActionEnd(state, n, caster, ability) {
      const en = state.endless;
      if (en.tag && en.tag !== caster.id) en.tag = null;   // used up by this action
      if (skillOf(caster, ability)) en.tag = caster.id;
    } } },
  rallyFlag:      { name: "Rally Flag", tier: "silver", text: "When an ally drops below 30% HP, every other ally gains 20 energy (once per ally each round).",
    hooks: { allyHpLost(state, n, unit, amount) {
      const en = state.endless, line = unit.maxHp * 0.3;
      if (!(unit.hp > 0 && unit.hp < line && unit.hp + amount >= line)) return;
      const done = en.rallied = en.rallied || {};
      if (done[unit.id]) return;
      done[unit.id] = true;
      for (const a of FG.engine.living(state.allies)) if (a !== unit) FG.engine.gainEnergy(a, 20);
      FG.Endless.flash(state, "rallyFlag", `${unit.name} rallies the team`);
    } } },
  ironWill:       { name: "Iron Will", tier: "silver", text: "Debuffs on your allies last 1 turn less (never less than 1).", tweaks: { debuffTakenDuration: v => v - 1 } },
  overflow:       { name: "Overflow", tier: "silver", text: "SP an ally would gain above the max becomes 10 energy each for that ally.", tweaks: { spOverflow: () => 10 } },

  // ---- Gold ----
  goldenAcorn:    { name: "Golden Acorn", tier: "gold", text: "Every 3rd skill each round costs no SP.", everyThirdFree: true },
  overcharge:     { name: "Overcharge", tier: "gold", text: "Ultimates cost 20% less energy.", mods: { ultCost: 0.8 } },
  harmonyCharm:   { name: "Harmony Charm", tier: "gold", text: "+8% damage for each different element in your party.",
    dealt: (n, c) => 0.08 * new Set((c.squad || [c]).map(a => a.element)).size },
  monoPact:       { name: "Mono Pact", tier: "gold", text: "If your whole party shares one element: +35% damage. Otherwise nothing.",
    dealt: (n, c) => new Set((c.squad || [c]).map(a => a.element)).size === 1 ? 0.35 : 0 },
  bountyBoard:    { name: "Bounty Board", tier: "gold", text: "+3% damage for each kill this round.", dealt: (n, c, a, t, el, state) => 0.03 * ((state && state.endless.kills) || 0) },
  phoenixFeather: { name: "Phoenix Feather", tier: "gold", text: "Once per run, when your party falls, everyone gets back up with 50% HP. Then it burns away." },
  curtainCall:    { name: "Curtain Call", tier: "gold", text: "After an ally uses their ultimate, they take a free extra turn straight away. Their buffs and debuffs do not run down during it.",
    hooks: { allyActionEnd(state, n, caster, ability) {
      if (!caster.kit || ability !== caster.kit.ultimate || !caster.alive || state.actingUnit !== caster) return;   // only their own turn's ultimate
      caster.extraTurnPending = true; caster.nextUp = true;
      FG.engine.applyEffect(state, null, caster, { type: "buff", id: "curtainCall", duration: 1, skipTick: true });
      FG.engine.log(state, `  ${caster.name} takes a free turn (Curtain Call)`);
    } } },
  // ---- Gold: more ----
  rippleEffect:   { name: "Ripple Effect", tier: "gold", text: "Single-target attacks also hit the enemies next to the target for 15% of the damage.", tweaks: { ripple: () => 0.15 } },
  hexLedger:      { name: "Hex Ledger", tier: "gold", text: "+12% damage for each debuff on the target, up to +60% ([stacks] and implants count, one each).",
    dealt: (n, c, a, t) => t ? Math.min(0.6, 0.12 * t.effects.filter(isDebuff).length) : 0 },
  guillotine:     { name: "Guillotine", tier: "gold", text: "A hit that leaves an enemy (not a mini-boss or boss) below 10% HP finishes it off.",
    hooks: { hit(state, n, caster, target) {
      if (!caster || caster.side !== "ally" || target.side !== "enemy" || !target.alive || target.boss || target.mini || target.hp <= 0 || target.hp >= target.maxHp * 0.1) return;
      FG.Endless.flash(state, "guillotine", `${target.name} is finished off`);
      FG.Endless.chip(state, target, target.hp, true);   // the hit that called this sees 0 HP and handles the defeat
    } } },
  timeSkip:       { name: "Time Skip", tier: "gold", text: "Once per round, after an ally uses their ultimate, every enemy's next turn is pushed back by 30% of a turn.",
    hooks: { allyActionEnd(state, n, caster, ability) {
      const en = state.endless;
      if (en.timeSkipped || !caster.kit || ability !== caster.kit.ultimate) return;
      en.timeSkipped = true;
      for (const e of FG.engine.living(state.enemies)) FG.shiftTurn(e, -30);
      FG.Endless.flash(state, "timeSkip", "Enemies pushed back");
    } } },
  bloodPact:      { name: "Blood Pact", tier: "gold", cursed: true, text: "Skills cost 1 SP less, but each one costs its user 8% of their current HP.", tweaks: { skillHpCost: () => 0.08 } },

  // role items: offered only if the party has that role
  fightersBelt:   { name: "Fighter's Belt", tier: "gold", only: { role: "Fighter" }, text: "Fighters' basic attacks deal +150% damage.",
    dealt: (n, c, a) => c.role === "Fighter" && c.kit && a === c.kit.basic ? 1.5 : 0 },
  magesHat:       { name: "Mage's Hat", tier: "gold", only: { role: "Mage" }, text: "Mages' skills deal +40% damage.",
    dealt: (n, c, a) => c.role === "Mage" && skillOf(c, a) ? 0.4 : 0 },
  saboteursKit:   { name: "Saboteur's Kit", tier: "gold", only: { role: "Saboteur" }, text: "Saboteurs deal +60% damage to enemies with a debuff.",
    dealt: (n, c, a, t) => c.role === "Saboteur" && t.effects.some(e => e.good === false || (e.type === "statMod" && e.value < 0)) ? 0.6 : 0 },
  supportsWhistle: { name: "Support's Whistle", tier: "gold", only: { role: "Support" }, text: "When a Support uses a skill, the other allies gain 10 energy.",
    hooks: { allyActionEnd(state, n, caster, ability) { if (caster.role === "Support" && skillOf(caster, ability)) for (const a of FG.engine.living(state.allies)) if (a !== caster) FG.engine.gainEnergy(a, 10); } } },
  tanksBanner:    { name: "Tank's Banner", tier: "gold", only: { role: "Tank" }, text: "Tanks take 20% less damage.", tankRes: 0.2 },
  // cursed: a big upside with a catch
  glassCannon:    { name: "Glass Cannon", tier: "gold", cursed: true, text: "Every ally deals +50% damage, but has 30% less Max HP.", mods: { dealt: 0.5 }, stats: { hp: -0.3 } },
  sugarRush:      { name: "Sugar Rush", tier: "gold", cursed: true, text: "Every ally: SPD +25, but healing they receive is 30% weaker.", stats: { spd: 25 }, mods: { healTaken: -0.3 } },

  // ---- Prismatic: one per character, only offered if they are in the party ----
  cheeseWheel:    { name: "Cheese Wheel", tier: "prismatic", only: { character: "Jello" }, text: "Jello starts every round with 6 Pocket Rats, and his rat explosions deal +30% damage. [Rats] can now stack to 7.",
    tweaks: { "stackMax:rats": () => 7 },
    hooks: { waveStart(state) { const j = state.allies.find(a => a.name === "Jello" && a.alive); if (j && j.stack) FG.engine.setCharge(state, j, Math.min(j.stack.max, Math.max(6, j.stack.count))); } },
    dealt: (n, c, a) => c.name === "Jello" && a.vfx === "ratExplosion" ? 0.3 : 0 },
  megaphone:      { name: "Megaphone", tier: "prismatic", only: { character: "Oarebt" },
    text: "Oarebt has +20% Max HP, and her Baton Pass also gives the ally 25 energy. After her ultimate, her next basic attack becomes Encore: (300% MATK, Full) Light Magic damage to every enemy (once; it does not stack).",
    stats: { hp: 0.2 },
    hooks: { allyActionEnd(state, n, caster, ability) {
      if (caster.name !== "Oarebt") return;
      if (caster.basicSwap && ability === caster.basicSwap) { caster.basicSwap = null; return; }   // Encore used: Sparkle Squeak is back
      if (ability === caster.kit.ultimate && !caster.basicSwap) caster.basicSwap = { name: "Encore", vfx: "oarebtEncore", damageType: "magic", element: "Light", power: 300, target: "allEnemies", spGain: 1,
        description: "Megaphone (Gauntlet): once after Rallying Cheer, Oarebt's basic attack squeaks a dazzling encore at every enemy, dealing (300% MATK, Full) Light Magic damage." };
      if (!(ability.effects || []).some(e => e.type === "batonPass")) return;
      const to = state.allies.find(a => a.alive && a !== caster && a.nextUp);
      if (to) FG.engine.gainEnergy(to, 25);
    } } },
  luckyDice:      { name: "Lucky Dice", tier: "prismatic", only: { character: "Soloko" }, text: "Soloko's own actions give 2 Lucky Seven instead of 1. Jackpot deals 500% DEF instead of 300%. An enemy that hits him has a 50% chance (instead of 35%) to be Paralyzed.",
    tweaks: { jackpotPower: (v, u) => u.name === "Soloko" ? 500 : v, paralyzeChance: (v, u) => u.name === "Soloko" ? 50 : v },
    hooks: { allyActionEnd(state, n, caster, ability) { if (caster.name === "Soloko" && caster.stack && !ability.payday && caster.stack.count < caster.stack.max) FG.engine.setCharge(state, caster, caster.stack.count + 1); } } },
  pressedFlower:  { name: "Pressed Flower", tier: "prismatic", only: { character: "Erlyn" }, text: "Erlyn's healing is 50% stronger, [Tailwind] fills 50% faster, and Wildflower Meadow lasts 1 turn longer. Hurricane: each time [Tailwind] goes off, a storm hits every enemy for 30% of the HP Erlyn healed to fill it (Wind; DEF and MDEF don't reduce it).",
    tweaks: { tailwindRate: (v, u) => u.name === "Erlyn" ? v * 1.5 : v, hurricane: (v, u) => u.name === "Erlyn" ? 0.3 : v },
    healBonus: { character: "Erlyn", value: 0.5 },
    hooks: { allyActionEnd(state, n, caster, ability) {
      if (caster.name !== "Erlyn" || ability.name !== "Wildflower Meadow") return;
      const m = caster.effects.find(e => e.buffKey === "wildflowerMeadow" || e.name === "Wildflower Meadow");
      if (m && m.turns !== Infinity) m.turns += 1;
    } } },
  tidePearl:      { name: "Tide Pearl", tier: "prismatic", only: { character: "DRLa" }, text: "DRLa can hold 5 [Tidal Charge] instead of 3, and each enemy kill gives him 1 back. His follow-up attacks deal 200% ATK instead of 140%.",
    tweaks: { "chargeMax:tidalCharge": () => 5, followUpPower: (v, u) => u.name === "DRLa" ? 200 : v },
    hooks: { kill(state) { const d = state.allies.find(a => a.name === "DRLa" && a.alive && a.stack && a.stack.id === "tidalCharge"); if (d && d.stack.count < d.stack.max) FG.engine.setCharge(state, d, d.stack.count + 1); } } },
  spikedCollar:   { name: "Spiked Collar", tier: "prismatic", only: { character: "Knotanother" }, text: "Knotanother's counters deal double damage, and he counters any enemy that hits an ally, not just himself. An attack that hits several allies gets a counter for each.",
    tweaks: { counterPower: (v, u) => u.name === "Knotanother" ? v * 2 : v, counterAnyAlly: (v, u) => u.name === "Knotanother" ? true : v } },
  hollowThrone:   { name: "Hollow Throne", tier: "prismatic", only: { character: "Godking" }, text: "[Dread] can stack to 9. Soul Rend only consumes half of the target's [Dread] (rounded up) and also hits the adjacent enemies for 25% of its damage. While Godking has [Communion], overhealing from his lifesteal becomes a Shield instead, up to 10% of that ally's Max HP.",
    tweaks: { "stackMax:dread": () => 9, consumeShare: (v, u) => u.name === "Godking" ? 0.5 : v, stackHitSplash: (v, u) => u.name === "Godking" ? 0.25 : v,
      communionShield: (v, u) => u.name === "Godking" ? 0.1 : v } },
  malwareZip:     { name: "Malware.zip", tier: "prismatic", only: { character: "Mlem" }, text: "Mlem can implant 2 [Weakness] on a target, and his ultimate implants one on every enemy it hits. His implants last 2T longer and add +25% more weakness damage. Mlem also gets +30% Max HP and +40% Cosmic DMG.",
    stats: { hp: 0.3 },   // Mlem only (see only.character)
    tweaks: { implantMax: (v, u) => u.name === "Mlem" ? 2 : v, implantDuration: (v, u) => u.name === "Mlem" ? v + 2 : v, implantTaken: (v, u) => u.name === "Mlem" ? v + 0.25 : v },
    dealt: (n, c, a, t, el) => c.name === "Mlem" && el === "Cosmic" ? 0.4 : 0,
    hooks: { allyActionEnd(state, n, caster, ability, hits) {
      if (caster.name !== "Mlem" || !caster.kit || ability !== caster.kit.ultimate) return;
      const d = ((caster.char.passive || {}).definitions || []).find(x => x.implant), turns = d ? d.implant : 3;
      for (const u of new Set(hits || [])) if (u.alive && u.side === "enemy") FG.engine.implantWeakness(state, caster, u, turns);
    } } },
  undyingEmber:   { name: "Undying Ember", tier: "prismatic", only: { character: "Saffra" }, text: "When Saffra uses Ashfall with 100 [Pyre], she gets 50 [Pyre] back. Ashfall no longer uses up Burns: they still erupt, then stay on with their duration back to full.",
    tweaks: { pyreRefund: (v, u) => u.name === "Saffra" ? 0.5 : v, burnRefresh: (v, u) => u.name === "Saffra" ? 2 : v } },
  showstopper:    { name: "Showstopper", tier: "prismatic", only: { character: "Polar" }, text: "Polar can hold 6 [Flourish] instead of 5, and his dodge chance can reach 80% instead of 70%. Bullet Ballet fires up to 9 shots instead of 8, and his Riposte fires twice.",
    tweaks: { "chargeMax:flourish": () => 6, maxDodge: (v, u) => u.name === "Polar" ? 80 : v, volleyMax: (v, u) => u.name === "Polar" ? 9 : v, riposteShots: (v, u) => u.name === "Polar" ? 2 : v } },
};
