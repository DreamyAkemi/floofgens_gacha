// Enemies and encounters (placeholder roster to test the battle system).
// Balance pass (alpha v0.1): tuned with tools/team-report.js against Knotanother + Jello + Mlem.
// Enemies have no element of their own: just a list of weaknesses (1-3), and their
// moves carry the element. Enemies never use or are weak to Cosmic.
// Move targets are relative to the enemy: "enemy" = a player character, "allEnemies" = the whole team.
// Moves repeat in order (a cycle).
FG.enemies = {
  mossling: {
    name: "Mossling", weaknesses: ["Fire", "Wind"],
    stats: { hp: 1100, atk: 131, matk: 126, def: 55, mdef: 45, spd: 95 },
    // Meadow Scuffle roles: the debuffer. Cycle: Spore Puff (light AoE), Vine Lash, Drowsy Spores (can put an ally to sleep).
    moves: [
      { name: "Spore Puff", damageType: "magic", power: 40, element: "Earth", target: "allEnemies" },
      { name: "Vine Lash", damageType: "physical", power: 75, element: "Earth", target: "enemy" },
      { name: "Drowsy Spores", damageType: "magic", power: 60, element: "Earth", target: "enemy",
        effects: [{ type: "buff", id: "asleep", duration: 1, chance: 30 }] },
    ],
  },
  emberImp: {
    name: "Ember Imp", weaknesses: ["Water", "Earth"],
    stats: { hp: 900, atk: 75, matk: 177, def: 40, mdef: 55, spd: 105 },
    moves: [
      { name: "Flame Dart", damageType: "magic", power: 110, element: "Fire", target: "enemy" },
      { name: "Flame Dart", damageType: "magic", power: 110, element: "Fire", target: "enemy" },
      { name: "Cinder Burst", damageType: "magic", power: 70, element: "Fire", target: "allEnemies" },
    ],
  },
  galeWisp: {
    name: "Gale Wisp", weaknesses: ["Thunder", "Earth"],
    stats: { hp: 840, atk: 83, matk: 218, def: 35, mdef: 65, spd: 115 },
    // Meadow Scuffle roles: the glass cannon (hits hardest). Cycle: Cutting Gust, Whirlwind (light AoE), Tattering Gale (lowers DEF).
    moves: [
      { name: "Cutting Gust", damageType: "magic", power: 85, element: "Wind", target: "enemy" },
      { name: "Whirlwind", damageType: "magic", power: 40, element: "Wind", target: "allEnemies" },
      { name: "Tattering Gale", damageType: "magic", power: 65, element: "Wind", target: "enemy",
        effects: [{ type: "statMod", stat: "def", value: -0.2, duration: 2 }] },
    ],
  },
  stoneGolem: {
    name: "Stone Golem", weaknesses: ["Wind", "Water"],
    stats: { hp: 1800, atk: 118, matk: 80, def: 110, mdef: 40, spd: 80 },
    moves: [
      { name: "Rock Slam", damageType: "physical", power: 120, element: "Earth", target: "enemy" },
      { name: "Rock Slam", damageType: "physical", power: 120, element: "Earth", target: "enemy" },
      { name: "Earthshaker", damageType: "physical", power: 75, element: "Earth", target: "allEnemies" },
    ],
  },
  shadeWraith: {
    name: "Shade Wraith", weaknesses: ["Light", "Thunder"],
    stats: { hp: 1000, atk: 64, matk: 185, def: 90, mdef: 70, spd: 110 },
    moves: [
      { name: "Soul Drain", damageType: "magic", power: 105, element: "Dark", target: "enemy" },
      { name: "Soul Drain", damageType: "magic", power: 105, element: "Dark", target: "enemy" },
      { name: "Wail", damageType: "magic", power: 65, element: "Dark", target: "allEnemies" },
    ],
  },
  boltBeetle: {
    name: "Bolt Beetle", weaknesses: ["Earth", "Fire"],
    stats: { hp: 1000, atk: 147, matk: 104, def: 70, mdef: 50, spd: 100 },
    // Meadow Scuffle roles: the buffer. Cycle: Shock Ram, Rally Hum (all enemies deal more damage), Static Field (light AoE).
    moves: [
      { name: "Shock Ram", damageType: "physical", power: 70, element: "Thunder", target: "enemy" },
      { name: "Rally Hum", target: "self", effects: [{ type: "damageDealt", value: 0.25, duration: 2, to: "allies" }] },
      { name: "Static Field", damageType: "magic", power: 35, element: "Thunder", target: "allEnemies" },
    ],
  },
  voidTitan: {
    name: "Void Titan", boss: true, weaknesses: ["Water", "Earth"],
    stats: { hp: 3000, atk: 135, matk: 202, def: 80, mdef: 80, spd: 90 },
    // Five-move cycle with a telegraph: Crushing Blow, Withering Pulse (weakens DEF/MDEF), Crushing Blow,
    // Gather Void (the Titan is exposed but about to hit hard), Void Nova (the big AoE).
    moves: [
      { name: "Crushing Blow", damageType: "physical", power: 95, element: "Dark", target: "enemy" },
      { name: "Withering Pulse", damageType: "magic", power: 40, element: "Dark", target: "allEnemies",
        effects: [{ type: "statMod", stat: "def", value: -0.15, duration: 3 }, { type: "statMod", stat: "mdef", value: -0.15, duration: 3 }] },
      { name: "Crushing Blow", damageType: "physical", power: 95, element: "Dark", target: "enemy" },
      { name: "Gather Void", target: "self", effects: [{ type: "damageDealt", value: 0.65, duration: 1, to: "self" }, { type: "damageTaken", value: 0.3, duration: 1, to: "self" }] },
      { name: "Void Nova", damageType: "magic", power: 85, element: "Dark", target: "allEnemies" },
    ],
  },
  voidSpawn: {
    name: "Void Spawn", weaknesses: ["Light", "Fire"],
    stats: { hp: 500, atk: 60, matk: 90, def: 40, mdef: 40, spd: 100 },
    moves: [
      { name: "Siphon", damageType: "magic", power: 85, element: "Dark", target: "enemy" },
    ],
  },
};

// Same monster with a different weakness, so Mlem's implant has something to do in the boss fight (left Void Spawn).
// Left Void Spawn of wave 2: can put an ally to sleep.
FG.enemies.voidSpawnTide = { ...FG.enemies.voidSpawn, weaknesses: ["Water", "Fire"], stats: { ...FG.enemies.voidSpawn.stats, hp: 1000 },
  moves: [
    { name: "Siphon", damageType: "magic", power: 85, element: "Dark", target: "enemy" },
    { name: "Lulling Siphon", damageType: "magic", power: 60, element: "Dark", target: "enemy", effects: [{ type: "buff", id: "asleep", duration: 1, chance: 30 }] },
  ] };
// Right-hand Void Spawn of wave 2: sturdier (1000 HP) than the fragile wave-1 pair.
// Right Void Spawn of wave 2 also sturdier; it hardens its allies' DEF and MDEF.
FG.enemies.voidSpawnGuard = { ...FG.enemies.voidSpawn, stats: { ...FG.enemies.voidSpawn.stats, hp: 1000 },
  moves: [
    { name: "Siphon", damageType: "magic", power: 85, element: "Dark", target: "enemy" },
    { name: "Void Ward", target: "self", effects: [{ type: "statMod", stat: "def", value: 0.2, duration: 2, to: "allies" }, { type: "statMod", stat: "mdef", value: 0.2, duration: 2, to: "allies" }] },
  ] };

// waves: a list of waves, each a list of enemy ids
// background: the fight's painted battlefield (assets/stages/). Ready for the next fights: desert.webp (the second Medium fight),
// snowfield.webp (the Hard fight, two bosses at once). Menus keep the parchment/wood background.
// `alpha: true` marks the fights playable in the v0.1 alpha (see data/alpha.js).
FG.encounters = {
  // Alpha test fights (v0.1)
  alphaEasy: { name: "Meadow Scuffle", alpha: true, difficulty: "Easy", par: 28, background: "assets/stages/forest.webp", blurb: "Three monsters in one wave: one that puts you to sleep, one that hits hard and one that rallies the others. A good first fight.", waves: [["mossling", "galeWisp", "boltBeetle"]] },
  alphaHard: { name: "The Void Titan", alpha: true, difficulty: "Medium", par: 60, background: "assets/stages/cavern.webp", blurb: "Two waves: a pair of fragile Void Spawn, then the Void Titan with two Void Spawn at its side. Read the Titan's moves before you act.", waves: [["voidSpawn", "voidSpawn"], ["voidSpawnTide", "voidTitan", "voidSpawnGuard"]] },
  meadow:  { name: "Meadow Skirmish", waves: [["mossling", "galeWisp"]] },
  cavern:  { name: "Crystal Cavern",  waves: [["emberImp", "stoneGolem", "boltBeetle"], ["shadeWraith", "mossling", "galeWisp"]] },
  titan:   { name: "Void Titan (old)", waves: [["voidTitan"]] },
  swarm:   { name: "Wild Swarm",      waves: [["mossling", "galeWisp", "emberImp", "boltBeetle", "shadeWraith"]] },
};
