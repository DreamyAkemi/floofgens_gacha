// Tunable battle numbers. Change them here, then re-run `node tools/simulate.js` to see the effect.
FG.BATTLE = {
  turnDistance: 10000,   // distance every unit runs before it acts; time to act = distance / SPD

  maxSp: 6,   // Oarebt's passive raises it by 1 while she is alive (FG.maxSp)
  startSp: 5,

  energyDefaultUlt: 100,        // ultimate cost when an ultimate has no energyCost of its own
  energyBasic: 10,              // gained by using a basic attack
  energySkill: { 1: 15, 2: 25, 3: 35 },   // gained by using a skill, by its SP cost
  energyOnHit: 10,              // gained by an ally that takes damage

  summonTargetWeight: 0.6,   // how likely enemies are to pick a summon (a character counts as 1)
  summonAoeTaken: 0.5,       // summons take this share of damage from enemy AoE moves
  blastAdjacent: 0.5,        // Blast AoE: adjacent enemies take this share of the main hit (unless the ability says)

  maxBuffs: 5,               // GENERIC slots: a unit can carry this many generic buffs and this many generic debuffs;
  maxDebuffs: 5,             // a new one pushes out the oldest generic one of its kind (see data/buffs.js)
  coreSlots: 5,              // UNIQUE slots, apart from those: 5 unique buffs and 5 unique debuffs; never pushed out: when full, a new one fails

  weaknessEnemy: 1.5,   // allies hitting an enemy weakness
  weaknessAlly: 1.25,   // enemies hitting an ally weakness

  // Buff/debuff buckets are additive (1 + sum of effects); these keep a pile of
  // debuffs from reducing a bucket to zero.
  statFloor: 0.2,
  dealtFloor: 0.2,
  takenFloor: 0.1,

  defScale: 100,        // damage multiplier = defScale / (defScale + DEF)
  shredCap: 1,          // DEF Down + DEF ignore add up in one pool; at 1 they can strip all of it (docs/BALANCE.md)
  reductionCap: 0.9,    // DMG Res effects add up; a unit never takes less than 10% of a hit this way
  maxActions: 400,      // simulator gives up after this many actions
};
