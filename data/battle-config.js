// Tunable battle numbers. Change them here, then re-run `node tools/simulate.js` to see the effect.
FG.BATTLE = {
  maxSp: 5,
  startSp: 4,

  energyMax: 100,
  energyOnAct: 20,      // gained by an ally that uses a basic or move
  energyOnHit: 10,      // gained by an ally that takes damage

  weaknessEnemy: 1.5,   // allies hitting an enemy weakness
  weaknessAlly: 1.25,   // enemies hitting an ally weakness

  // Buff/debuff buckets are additive (1 + sum of effects); these keep a pile of
  // debuffs from reducing a bucket to zero.
  statFloor: 0.2,
  dealtFloor: 0.2,
  takenFloor: 0.1,

  defScale: 100,        // damage multiplier = defScale / (defScale + DEF)
  maxRounds: 40,        // simulator gives up after this many rounds
};
