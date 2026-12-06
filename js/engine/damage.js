// Damage rules. Pure functions: nothing here changes battle state.
//
// damage = power% x ATK_or_MATK x (defScale / (defScale + DEF_or_MDEF)) x weakness
// Buffs and debuffs add up inside a bucket (stat, damage dealt, damage taken);
// the buckets multiply with each other. Weakness is one separate multiplier.

FG.effectSum = (unit, type, match = () => true) =>
  unit.effects.filter(e => e.type === type && match(e)).reduce((sum, e) => sum + e.value, 0);

// Total shield points a unit is carrying (shown as a blue bar over HP).
FG.shieldTotal = unit => unit.effects.filter(e => e.type === "shield").reduce((n, e) => n + e.value, 0);

FG.statMultiplier = (unit, stat) =>
  Math.max(FG.BATTLE.statFloor, 1 + FG.effectSum(unit, "statMod", e => e.stat === stat));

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
  const down = -FG.effectSum(target, "statMod", e => e.stat === stat && e.value < 0);
  const shred = Math.min(FG.BATTLE.shredCap, Math.max(0, down + (caster ? FG.effectSum(caster, "ignoreDef") : 0)));
  return target.stats[stat] * (1 + up) * (1 - shred);
};
// Resistance: its own bucket, after DEF. "resist" effects on the target, each for one element, one damage type
// (physical / magic) or everything; capped at BATTLE.resistCap. A Fire resist kit is the answer to a Fire spammer.
FG.resistance = (target, element, dtype) =>
  Math.min(FG.BATTLE.resistCap, FG.effectSum(target, "resist", e => (!e.element || e.element === element) && (!e.dtype || e.dtype === dtype)));

// Expected damage of an attack ability, before shields.
FG.calcDamage = (caster, ability, target) => {
  const magic = ability.damageType === "magic";
  const attack = FG.currentStat(caster, ability.scale || (magic ? "matk" : "atk"));   // `scale` lets a kit scale off another stat (Knot: DEF)
  const defence = FG.effectiveDefence(caster, target, magic ? "mdef" : "def");
  const element = FG.abilityElement(caster, ability);

  const dealt = Math.max(FG.BATTLE.dealtFloor, 1 + FG.effectSum(caster, "damageDealt", e => !e.element || e.element === element));
  // party-wide guards (Knot's Unyielding) sit on the protector but help every living ally
  const squadGuard = (target.squad || []).filter(a => a.alive).reduce((n, a) => n + FG.effectSum(a, "allyGuard"), 0);
  const taken = Math.max(FG.BATTLE.takenFloor,
    1 + squadGuard + FG.effectSum(target, "damageTaken", e => !e.element || e.element === element)
      + (target.effects.some(e => e.type === "implant" && e.element === element) ? FG.IMPLANT.takenBonus : 0));   // Mlem's implant: the element also hurts more
  const weak = FG.isWeaknessHit(target, element);
  const resist = FG.resistance(target, element, ability.damageType);

  // `implantedPower`: a different power against a target carrying an implanted weakness (Mlem's Scratch.exe)
  const power = ability.implantedPower !== undefined && target.effects.some(e => e.type === "implant") ? ability.implantedPower : ability.power;
  const base = (power / 100) * attack * (FG.BATTLE.defScale / (FG.BATTLE.defScale + defence));
  const amount = Math.max(1, Math.round(base * dealt * taken * (1 - resist) * FG.weaknessMultiplier(target, element, caster)));
  return { amount, weak, element };
};
