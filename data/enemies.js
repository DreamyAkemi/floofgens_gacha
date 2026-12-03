// Enemies and encounters (placeholder roster to test the battle system).
// Balance pass (alpha v0.1): tuned with tools/team-report.js against Knotanother + Jello + Mlem.
// Enemies have no element of their own: just a list of weaknesses (1-3), and their
// moves carry the element. Enemies never use or are weak to Cosmic.
// Move targets are relative to the enemy: "enemy" = a player character, "allEnemies" = the whole team.
// Moves repeat in order (a cycle).
FG.enemies = {
  mossling: {
    name: "Mossling", weaknesses: ["Fire", "Wind"],
    stats: { hp: 1100, atk: 101, matk: 97, def: 55, mdef: 45, spd: 95 },
    moves: [
      { name: "Vine Lash", damageType: "physical", power: 100, element: "Earth", target: "enemy" },
      { name: "Spore Puff", damageType: "magic", power: 70, element: "Earth", target: "allEnemies" },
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
    stats: { hp: 840, atk: 64, matk: 168, def: 35, mdef: 65, spd: 115 },
    moves: [
      { name: "Cutting Gust", damageType: "magic", power: 100, element: "Wind", target: "enemy" },
      { name: "Whirlwind", damageType: "magic", power: 65, element: "Wind", target: "allEnemies" },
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
    stats: { hp: 1000, atk: 113, matk: 80, def: 70, mdef: 50, spd: 100 },
    moves: [
      { name: "Shock Ram", damageType: "physical", power: 110, element: "Thunder", target: "enemy" },
      { name: "Static Field", damageType: "magic", power: 65, element: "Thunder", target: "allEnemies" },
    ],
  },
  voidTitan: {
    name: "Void Titan", weaknesses: ["Light", "Dark", "Thunder"],
    stats: { hp: 3000, atk: 135, matk: 202, def: 80, mdef: 80, spd: 90 },
    // Telegraphed pattern: Titan Smash, Gather Void (charges: +60% damage), Void Nova (AoE), Titan Smash.
    moves: [
      { name: "Titan Smash", damageType: "physical", power: 120, element: "Dark", target: "enemy" },
      { name: "Gather Void", target: "self", effects: [{ type: "damageDealt", value: 0.6, duration: 2, to: "self" }] },
      { name: "Void Nova", damageType: "magic", power: 90, element: "Dark", target: "allEnemies" },
      { name: "Titan Smash", damageType: "physical", power: 120, element: "Dark", target: "enemy" },
    ],
  },
  voidSpawn: {
    name: "Void Spawn", weaknesses: ["Light", "Fire"],
    stats: { hp: 500, atk: 60, matk: 90, def: 40, mdef: 40, spd: 100 },
    moves: [
      { name: "Siphon", damageType: "magic", power: 100, element: "Dark", target: "enemy" },
    ],
  },
};

// waves: a list of waves, each a list of enemy ids
FG.encounters = {
  meadow:  { name: "Meadow Skirmish", waves: [["mossling", "galeWisp"]] },
  cavern:  { name: "Crystal Cavern",  waves: [["emberImp", "stoneGolem", "boltBeetle"], ["shadeWraith", "mossling", "galeWisp"]] },
  titan:   { name: "Void Titan",      waves: [["voidTitan"]] },
  // Alpha test fights (v0.1): a plain two-wave fight and a boss with a telegraphed big attack.
  alphaFight: { name: "Mossy Hollow", waves: [["mossling", "galeWisp"], ["boltBeetle", "mossling", "emberImp"]] },
  alphaBoss:  { name: "Void Titan", waves: [["voidSpawn", "voidTitan", "voidSpawn"]] },
  swarm:   { name: "Wild Swarm",      waves: [["mossling", "galeWisp", "emberImp", "boltBeetle", "shadeWraith"]] },
};
