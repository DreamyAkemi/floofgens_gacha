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
  shredCap: 0.6,        // DEF Down + DEF ignore add up in one pool, at most 60% of DEF (past that, returns accelerate; docs/BATTLE_DESIGN.md)
  reductionCap: 0.9,    // DMG Res effects add up; a unit never takes less than 10% of a hit this way
  maxActions: 400,      // simulator gives up after this many actions
};

// Scoring (FG.battleScore in js/engine/stats.js; docs/BATTLE_DESIGN.md, "Scoring"). `fights`, `pace`, `guard` and
// `grades` are measured with the lookahead bot: run `node tools/score-calibrate.js` after changing fights or kits.
//   fights[id]: par (the bot's typical actions to win with an average team) and low (the lowest party HP share it keeps,
//               less 10 points per ally down)
//   pace[name]: teams with this character take this much longer (a team's par uses the mean of its three members)
//   guard[name]: teams with this character keep this much more HP at their lowest (mean of the three members)
//   grades[tier]: the totals for S, A, B and C
FG.SCORING = {
  parts: { tempo: 3500, safety: 3500, mastery: 3000 },
  tempoFloor: 0.5, tempoFull: 1.4,    // tempo is 0 at half par's pace, full at 40% faster than par (par itself: 56%)
  safetyAt: 0.55, safetySpan: 0.6,    // keeping what the team usually keeps at its lowest is 55% of safety; 27 points more is full, 33 less is 0
  fallCost: 0.1,                      // each ally down counts as 10 points less HP kept
  defaultLow: 0.45,                   // fights not measured (Ascension, tutorials)
};
// <score-calibration> written by tools/score-calibrate.js --write
FG.SCORING.fights = {alphaEasy: {par: 62, low: 0.72}, alphaEasyHard: {par: 78, low: 0.56}, alphaEasyChaos: {par: 76, low: 0.37}, alphaHard: {par: 65, low: 0.73}, alphaHardHard: {par: 85, low: 0.5}, alphaHardChaos: {par: 76, low: 0.45}, desert: {par: 66, low: 0.78}, desertHard: {par: 89, low: 0.51}, desertChaos: {par: 73, low: 0.46}, frost: {par: 61, low: 0.79}, frostHard: {par: 82, low: 0.6}, frostChaos: {par: 70, low: 0.42}, briar: {par: 65, low: 0.76}, briarHard: {par: 84, low: 0.61}, briarChaos: {par: 80, low: 0.62}, sakura: {par: 60, low: 0.75}, sakuraHard: {par: 73, low: 0.57}, sakuraChaos: {par: 79, low: 0.42}, volcano: {par: 67, low: 0.72}, volcanoHard: {par: 87, low: 0.53}, volcanoChaos: {par: 77, low: 0.41}};
FG.SCORING.pace = {Knotanother: 1.12, Jello: 0.64, Mlem: 0.82, Oarebt: 1.26, DRLa: 0.61, Soloko: 0.94, Erlyn: 1.59, Godking: 1.18, Saffra: 0.57, Polar: 1.59};
FG.SCORING.guard = {Knotanother: 0.038, Jello: -0.123, Mlem: -0.19, Oarebt: -0.12, DRLa: -0.057, Soloko: 0.203, Erlyn: 0.207, Godking: 0.002, Saffra: -0.123, Polar: 0.028};
FG.SCORING.grades = {Easy: [6900, 5450, 4300, 3050], Hard: [7850, 6550, 5150, 3500], Chaos: [9000, 7700, 5550, 3750]};
// </score-calibration>

