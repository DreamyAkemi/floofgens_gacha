// Tunable battle numbers. Change them here, then re-run `node tools/simulate.js` to see the effect.
FG.BATTLE = {
  turnDistance: 10000,   // distance every unit runs before it acts; time to act = distance / SPD

  maxSp: 5,
  startSp: 3,
  spOnTurnStart: 1,             // every ally turn begins with this many skill points (on top of basic attack +1)

  energyDefaultUlt: 100,        // ultimate cost when an ultimate has no energyCost of its own
  energyBasic: 10,              // gained by using a basic attack
  energySkill: { 1: 15, 2: 25, 3: 35 },   // gained by using a skill, by its SP cost
  energyOnHit: 10,              // gained by an ally that takes damage

  summonTargetWeight: 0.6,   // how likely enemies are to pick a summon (a character counts as 1)
  summonAoeTaken: 0.5,       // summons take this share of damage from enemy AoE moves
  blastAdjacent: 0.5,        // Blast AoE: adjacent enemies take this share of the main hit (unless the ability says)

  maxBuffs: 5,               // a unit can carry this many buffs and this many debuffs at once;
  maxDebuffs: 5,             // a new one pushes out the oldest of its kind (see data/buffs.js)

  weaknessEnemy: 1.5,   // allies hitting an enemy weakness
  weaknessAlly: 1.25,   // enemies hitting an ally weakness

  // Buff/debuff buckets are additive (1 + sum of effects); these keep a pile of
  // debuffs from reducing a bucket to zero.
  statFloor: 0.2,
  dealtFloor: 0.2,
  takenFloor: 0.1,

  defScale: 100,        // damage multiplier = defScale / (defScale + DEF)
  maxActions: 400,      // simulator gives up after this many actions
};
