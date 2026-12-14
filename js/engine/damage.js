// Damage rules. Pure functions: nothing here changes battle state.
//
// damage = power% x ATK_or_MATK x (defScale / (defScale + DEF_or_MDEF)) x weakness
// Buffs and debuffs add up inside a bucket (stat, damage dealt, damage taken);
// the buckets multiply with each other. Weakness is one separate multiplier.

FG.effectSum = (unit, type, match = () => true) =>
  unit.effects.filter(e => e.type === type && match(e)).reduce((sum, e) => sum + e.value, 0);

// Total shield points a unit is carrying (shown as a blue bar over HP).
FG.shieldTotal = unit => unit.effects.filter(e => e.type === "shield").reduce((n, e) => n + e.value, 0);

// Stat changes from stacks the unit carries (FG.STACK_TYPES' statMods: Dread's MATK and MDEF Down), once per stack type, not per stack.
FG.stackStatMod = (unit, stat) => unit.effects.reduce((sum, e) => {
  const mods = e.type === "stacks" && e.count > 0 && FG.STACK_TYPES[e.id] && FG.STACK_TYPES[e.id].statMods;
  return sum + (mods && mods[stat] || 0);
}, 0);

FG.statMultiplier = (unit, stat) =>
  Math.max(FG.BATTLE.statFloor, 1 + FG.effectSum(unit, "statMod", e => e.stat === stat) + FG.stackStatMod(unit, stat));

FG.currentStat = (unit, stat) => unit.stats[stat] * FG.statMultiplier(unit, stat);

FG.abilityElement = (caster, ability) => ability.element || caster.element;

// Does this element hit the target's weakness?
// Cosmic counts as a hit on enemies weak to Light OR Dark (one is enough; no stacking).
// Implanted weaknesses (effects of type "implant", e.g. Mlem's) count like natural ones.
FG.weaknessList = target => (target.side === "enemy" ? target.weaknesses : [target.weakness])
  .concat(target.effects.filter(e => e.type === "implant").map(e => e.element));

FG.isWeaknessHit = (target, element) => {
  const list = FG.weaknessList(target);
  return list.includes(element) || (element === "Cosmic" && (list.includes("Light") || list.includes("Dark")));
};

// `caster` is optional: a "weaknessMod" effect on it (Rallying Cheer) raises what its hits do to an enemy's weakness.
FG.weaknessMultiplier = (target, element, caster) =>
  !FG.isWeaknessHit(target, element) ? 1
    : target.side === "enemy" ? Math.max(FG.BATTLE.weaknessEnemy, ...(caster ? caster.effects : []).filter(e => e.type === "weaknessMod").map(e => e.value))
    : FG.BATTLE.weaknessAlly;

// The DEF (or MDEF) an attack has to get through. Shred is one additive pool: every DEF Down on the target plus every
// "ignoreDef" on the attacker ([Fired Up], [Tailwind]), capped at BATTLE.shredCap. DEF Up buffs multiply the base on their own.
// Since enemy DEF is high (see docs/BALANCE.md), shred is the strongest damage multiplier, and stacking it pays more and more.
FG.effectiveDefence = (caster, target, stat) => {
  const up = FG.effectSum(target, "statMod", e => e.stat === stat && e.value > 0);
  const down = -FG.effectSum(target, "statMod", e => e.stat === stat && e.value < 0) - Math.min(0, FG.stackStatMod(target, stat));
  const shred = Math.min(FG.BATTLE.shredCap, Math.max(0, down + (caster ? FG.effectSum(caster, "ignoreDef") : 0)));
  return target.stats[stat] * (1 + up) * (1 - shred);
};
// DMG Res (damage reduction): its own bucket, after DEF. Every "dmgReduction" on the target plus every party-wide
// "allyGuard" on a living teammate (Knot's [Braced] and Unyielding) add up; capped at BATTLE.reductionCap.
// It is the mirror of DMG Up: a flat multiplier, separate from DEF / MDEF Up (those change a stat).
FG.damageReduction = target => {
  const squad = (target.squad || []).filter(a => a.alive).reduce((n, a) => n + FG.effectSum(a, "allyGuard"), 0);
  return Math.min(FG.BATTLE.reductionCap, Math.max(0, FG.effectSum(target, "dmgReduction") + squad));
};

// Expected damage of an attack ability, before shields.
// Damage that grows as its owner's HP falls (Godking's passive `lowHp: { max, at }`): 0 at full HP, `max` at `at` share of HP or below.
FG.lowHpBonus = unit => {
  const l = unit.char && unit.char.passive && unit.char.passive.lowHp;
  if (!l || !unit.maxHp) return 0;
  return l.max * Math.min(1, Math.max(0, (1 - unit.hp / unit.maxHp) / (1 - l.at)));
};

FG.calcDamage = (caster, ability, target) => {
  const magic = ability.damageType === "magic";
  const attack = FG.currentStat(caster, ability.scale || (magic ? "matk" : "atk"));   // `scale` lets a kit scale off another stat (Knot: DEF)
  const defence = FG.effectiveDefence(caster, target, magic ? "mdef" : "def");
  const element = FG.abilityElement(caster, ability);

  const stackDealt = caster.effects.reduce((n, e) => n + (e.type === "stacks" && FG.STACK_TYPES[e.id] && FG.STACK_TYPES[e.id].dealtPerStack ? FG.STACK_TYPES[e.id].dealtPerStack * e.count : 0), 0);   // [Heat]
  const dealt = Math.max(FG.BATTLE.dealtFloor, 1 + FG.effectSum(caster, "damageDealt", e => !e.element || e.element === element) + FG.lowHpBonus(caster) + stackDealt
    + (caster.mods ? FG.Endless.dealtBonus(caster, ability, target, element) : 0));   // caster.mods: Endless items only
  const taken = Math.max(FG.BATTLE.takenFloor,   // vulnerability (DMG Taken Up); damage reduction is its own bucket below
    1 + FG.effectSum(target, "damageTaken", e => !e.element || e.element === element)
      + target.effects.filter(e => e.type === "implant" && e.element === element).reduce((n, e) => n + (e.bonus != null ? e.bonus : FG.IMPLANT.takenBonus), 0));   // Mlem's implant: the element also hurts more
  const weak = FG.isWeaknessHit(target, element);
  const reduction = FG.damageReduction(target);

  // `implantedPower`: a different power against a target carrying an implanted weakness (Mlem's Scratch.exe)
  let power = ability.implantedPower !== undefined && target.effects.some(e => e.type === "implant") ? ability.implantedPower : ability.power;
  if (ability.stackBonus) power += ability.stackBonus.power * FG.stacksOf(target, ability.stackBonus.id);   // Godking's Soul Rend: more per [Dread] on the target
  if (ability.bonusVs && target.effects.some(e => e.type === ability.bonusVs.effect)) power += ability.bonusVs.power;   // Saffra's Flare: more against Burning targets
  const base = (power / 100) * attack * (FG.BATTLE.defScale / (FG.BATTLE.defScale + defence));
  const weakMult = FG.weaknessMultiplier(target, element, caster) + (weak && caster.mods ? caster.mods.weak || 0 : 0);
  const area = ability.aoe || ability.target === "allEnemies";
  const itemRes = target.mods ? 1 - Math.min(0.9, (target.mods.res || 0) + (area ? target.mods.aoeRes || 0 : 0)) : 1;   // Endless items: a flat cut of damage taken (Elbow Pads: more against area attacks)
  if (ability.maxHpShare) return { amount: Math.max(1, Math.round(ability.maxHpShare * target.maxHp * (1 - reduction) * itemRes)), weak: false, element };   // a Chaos Cataclysm: a share of the target's Max HP; only DMG Res cuts it (and Shields soak it)
  const amount = Math.max(1, Math.round(base * dealt * taken * (1 - reduction) * itemRes * weakMult));
  return { amount, weak, element };
};
