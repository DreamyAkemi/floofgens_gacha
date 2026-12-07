// Enemies and encounters (placeholder roster to test the battle system).
// Balance pass (alpha v0.1): tuned with tools/team-report.js against Knotanother + Jello + Mlem.
// Enemies have no element of their own: just a list of weaknesses (1-3), and their
// moves carry the element. Enemies never use or are weak to Cosmic.
// Move targets are relative to the enemy: "enemy" = a player character, "allEnemies" = the whole team.
// Moves repeat in order (a cycle).
// `heavy: true` marks a telegraphed big hit (Eruption, Void Nova): the board shows its intent in red with the share of the
// target's HP it will take, and lights up the target. It should hurt (about half a damage dealer's HP) and always have an
// answer: Cover, a Shield, a DEF / MDEF buff, a heal ready, or killing / hiding from the one about to swing.
FG.enemies = {
  mossling: {
    name: "Mossling", weaknesses: ["Fire", "Wind"],
    stats: { hp: 810, atk: 131, matk: 126, def: 120, mdef: 90, spd: 95 },
    // Meadow Scuffle roles: the debuffer. Cycle: Spore Shot, Vine Lash, Drowsy Spores (can put an ally to sleep).
    // Meadow is the first fight: one area attack in it at most (the Wisp's Whirlwind).
    moves: [
      { name: "Spore Shot", damageType: "magic", power: 70, element: "Earth", target: "enemy" },
      { name: "Vine Lash", damageType: "physical", power: 75, element: "Earth", target: "enemy" },
      { name: "Drowsy Spores", damageType: "magic", power: 60, element: "Earth", target: "enemy",
        effects: [{ type: "buff", id: "asleep", duration: 1, chance: 30 }] },
    ],
  },
  emberImp: {
    name: "Ember Imp", weaknesses: ["Water", "Earth"],
    stats: { hp: 670, atk: 75, matk: 177, def: 70, mdef: 130, spd: 105 },
    moves: [
      { name: "Flame Dart", damageType: "magic", power: 110, element: "Fire", target: "enemy" },
      { name: "Flame Dart", damageType: "magic", power: 110, element: "Fire", target: "enemy" },
      { name: "Cinder Burst", damageType: "magic", power: 70, element: "Fire", target: "allEnemies" },
    ],
  },
  galeWisp: {
    name: "Gale Wisp", weaknesses: ["Thunder", "Earth"],
    stats: { hp: 590, atk: 83, matk: 218, def: 80, mdef: 150, spd: 115 },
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
    stats: { hp: 1230, atk: 118, matk: 80, def: 260, mdef: 80, spd: 80 },
    moves: [
      { name: "Rock Slam", damageType: "physical", power: 120, element: "Earth", target: "enemy" },
      { name: "Rock Slam", damageType: "physical", power: 120, element: "Earth", target: "enemy" },
      { name: "Earthshaker", damageType: "physical", power: 75, element: "Earth", target: "allEnemies" },
    ],
  },
  shadeWraith: {
    name: "Shade Wraith", weaknesses: ["Light", "Thunder"],
    stats: { hp: 780, atk: 64, matk: 185, def: 100, mdef: 180, spd: 110 },
    moves: [
      { name: "Soul Drain", damageType: "magic", power: 105, element: "Dark", target: "enemy" },
      { name: "Soul Drain", damageType: "magic", power: 105, element: "Dark", target: "enemy" },
      { name: "Wail", damageType: "magic", power: 65, element: "Dark", target: "allEnemies" },
    ],
  },
  boltBeetle: {
    name: "Bolt Beetle", weaknesses: ["Earth", "Fire"],
    stats: { hp: 710, atk: 147, matk: 104, def: 170, mdef: 90, spd: 100 },
    // Meadow Scuffle roles: the buffer. Cycle: Shock Ram, Rally Hum (all enemies deal more damage), Static Jolt.
    moves: [
      { name: "Shock Ram", damageType: "physical", power: 70, element: "Thunder", target: "enemy" },
      { name: "Rally Hum", target: "self", effects: [{ type: "damageDealt", value: 0.25, duration: 2, to: "allies" }] },
      { name: "Static Jolt", damageType: "magic", power: 65, element: "Thunder", target: "enemy" },
    ],
  },
  voidTitan: {
    // The Titan fight is built for magic teams: everything here has thick DEF and thin MDEF, and nothing is weak to Water
    // or Light (Mlem's implant is how Light gets a weakness).
    name: "Void Titan", boss: true, weaknesses: ["Earth", "Fire"],
    stats: { hp: 1950, atk: 135, matk: 202, def: 270, mdef: 110, spd: 90 },
    // Five-move cycle with a telegraph: Crushing Blow, Withering Pulse (weakens DEF/MDEF), Crushing Blow,
    // Gather Void (the Titan is exposed but about to hit hard), Void Nova (the big AoE).
    moves: [
      { name: "Crushing Blow", damageType: "physical", power: 85, element: "Dark", target: "enemy" },
      { name: "Withering Pulse", damageType: "magic", power: 35, element: "Dark", target: "allEnemies",
        effects: [{ type: "statMod", stat: "def", value: -0.15, duration: 3 }, { type: "statMod", stat: "mdef", value: -0.15, duration: 3 }] },
      { name: "Crushing Blow", damageType: "physical", power: 85, element: "Dark", target: "enemy" },
      { name: "Gather Void", target: "self", effects: [{ type: "damageDealt", value: 0.65, duration: 1, to: "self" }, { type: "damageTaken", value: 0.3, duration: 1, to: "self" }] },
      { name: "Void Nova", damageType: "magic", power: 100, element: "Dark", target: "allEnemies", heavy: true },
    ],
  },
  voidSpawn: {
    name: "Void Spawn", weaknesses: ["Fire", "Wind"],
    stats: { hp: 370, atk: 60, matk: 90, def: 140, mdef: 60, spd: 100 },
    moves: [
      { name: "Siphon", damageType: "magic", power: 85, element: "Dark", target: "enemy" },
    ],
  },
};

// ---- Sunscorched Dunes (Medium): every desert enemy is weak to Water and Light ----
// Wave 1: two Dust Scorpions. Their sting leaves [Venom]: no damage now, a burst when it runs out (a Shield soaks it), gone if the scorpion falls.
FG.enemies.dustScorpion = {
  name: "Dust Scorpion", weaknesses: ["Water", "Light"],
  stats: { hp: 530, atk: 120, matk: 140, def: 130, mdef: 80, spd: 108 },
  moves: [
    { name: "Pincer", damageType: "physical", power: 80, element: "Earth", target: "enemy" },
    { name: "Venom Sting", damageType: "magic", power: 35, element: "Earth", target: "enemy", effects: [{ type: "venom", power: 120, duration: 2 }] },
  ],
};
// Wave 2, left: the Sand Scarab hardens its boss with a Shield (Carapace). Kill it first or burst through the shield.
FG.enemies.sandScarab = {
  name: "Sand Scarab", weaknesses: ["Water", "Light"],
  stats: { hp: 900, atk: 105, matk: 110, def: 280, mdef: 100, spd: 90 },
  moves: [
    { name: "Horn Charge", damageType: "physical", power: 85, element: "Earth", target: "enemy" },
    { name: "Carapace", target: "self", effects: [{ type: "shield", power: 50, scale: "def", to: "boss" }] },
    { name: "Sand Spray", damageType: "magic", power: 45, element: "Earth", target: "allEnemies" },
  ],
};
// Wave 2, middle (boss): the Dune Tyrant. Burrow (announced a turn ahead) puts it underground until its next turn, when it erupts on the
// ally its intent names. If nobody is left to hide behind it slams instead. Below half HP it is enraged: faster, harder, a new cycle.
FG.enemies.duneTyrant = {
  name: "Dune Tyrant", boss: true, weaknesses: ["Water", "Light"],
  stats: { hp: 2190, atk: 150, matk: 125, def: 200, mdef: 160, spd: 92 },
  moves: [
    { name: "Crushing Bite", damageType: "physical", power: 85, element: "Earth", target: "enemy" },
    { name: "Tail Sweep", damageType: "physical", power: 40, element: "Earth", target: "allEnemies" },
    { name: "Burrow", target: "self", effects: [{ type: "burrow" }], alone: { name: "Sand Slam", damageType: "physical", power: 90, element: "Earth", target: "enemy" } },
    { name: "Eruption", damageType: "physical", power: 320, element: "Earth", target: "enemy", heavy: true },
  ],
  enrage: { at: 0.5, say: "The Dune Tyrant is enraged!",
    effects: [{ type: "statMod", stat: "spd", value: 0.2 }, { type: "damageDealt", value: 0.15 }],
    moves: [
      { name: "Sandstorm", damageType: "magic", power: 50, element: "Earth", target: "allEnemies", effects: [{ type: "statMod", stat: "spd", value: -0.15, duration: 2 }] },
      { name: "Crushing Bite", damageType: "physical", power: 95, element: "Earth", target: "enemy" },
      { name: "Burrow", target: "self", effects: [{ type: "burrow" }], alone: { name: "Sand Slam", damageType: "physical", power: 100, element: "Earth", target: "enemy" } },
      { name: "Eruption", damageType: "physical", power: 350, element: "Earth", target: "enemy", heavy: true },
    ] },
};
// Wave 2, right: the Mirage Cobra. Heat Haze (announced) halves the damage it takes until its next turn: hit something else then.
FG.enemies.mirageCobra = {
  name: "Mirage Cobra", weaknesses: ["Water", "Light"],
  stats: { hp: 790, atk: 90, matk: 190, def: 100, mdef: 170, spd: 112 },
  moves: [
    { name: "Searing Fang", damageType: "magic", power: 95, element: "Fire", target: "enemy" },
    { name: "Heat Haze", target: "self", effects: [{ type: "dmgReduction", value: 0.5, duration: 1, to: "self" }] },
    { name: "Venom Spit", damageType: "magic", power: 45, element: "Fire", target: "enemy", effects: [{ type: "venom", power: 100, duration: 2, element: "Fire" }] },
  ],
};

// Same monster with a different weakness, so Mlem's implant has something to do in the boss fight (left Void Spawn).
// Left Void Spawn of wave 2: can put an ally to sleep.
FG.enemies.voidSpawnTide = { ...FG.enemies.voidSpawn, weaknesses: ["Fire", "Thunder"], stats: { ...FG.enemies.voidSpawn.stats, hp: 740 },
  moves: [
    { name: "Siphon", damageType: "magic", power: 85, element: "Dark", target: "enemy" },
    { name: "Lulling Siphon", damageType: "magic", power: 60, element: "Dark", target: "enemy", effects: [{ type: "buff", id: "asleep", duration: 1, chance: 30 }] },
  ] };
// Right-hand Void Spawn of wave 2: sturdier (740 HP) than the fragile wave-1 pair.
// Right Void Spawn of wave 2 also sturdier; it hardens its allies' DEF and MDEF.
FG.enemies.voidSpawnGuard = { ...FG.enemies.voidSpawn, stats: { ...FG.enemies.voidSpawn.stats, hp: 740 },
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
  alphaEasy: { name: "Meadow Scuffle", alpha: true, difficulty: "Easy", par: 28, scale: { hp: 1.4, atk: 1.45 }, background: "assets/stages/forest.webp", blurb: "Three monsters in one wave: one that puts you to sleep, one that hits hard and one that rallies the others. A good first fight.", waves: [["mossling", "galeWisp", "boltBeetle"]] },
  alphaHard: { name: "The Void Titan", alpha: true, difficulty: "Easy", par: 52, scale: { hp: 0.85, atk: 1.15 }, background: "assets/stages/cavern.webp", blurb: "Two waves: a pair of fragile Void Spawn, then the Void Titan with two Void Spawn at its side. Read the Titan's moves before you act.", waves: [["voidSpawn", "voidSpawn"], ["voidSpawnTide", "voidTitan", "voidSpawnGuard"]] },
  desert: { name: "Sunscorched Dunes", alpha: true, difficulty: "Easy", par: 45, scale: { hp: 0.95, atk: 0.95 }, background: "assets/stages/desert.webp", blurb: "Two waves in the sand. Dust Scorpions leave Venom that bursts later (a Shield soaks it, and it fades if the scorpion falls). Then the Dune Tyrant: it burrows out of reach and erupts on whoever it names, its Sand Scarab shields it, and below half HP it gets angry. Everything here is weak to Water and Light.", waves: [["dustScorpion", "dustScorpion"], ["sandScarab", "duneTyrant", "mirageCobra"]] },
  meadow:  { name: "Meadow Skirmish", waves: [["mossling", "galeWisp"]] },
  cavern:  { name: "Crystal Cavern",  waves: [["emberImp", "stoneGolem", "boltBeetle"], ["shadeWraith", "mossling", "galeWisp"]] },
  titan:   { name: "Void Titan (old)", waves: [["voidTitan"]] },
  swarm:   { name: "Wild Swarm",      waves: [["mossling", "galeWisp", "emberImp", "boltBeetle", "shadeWraith"]] },
};

// ---- Hard tier ----
// Every alpha fight has a Hard twin, `<id>Hard` (`hardOf: <id>`), picked with the Easy / Hard switch on the fight briefing.
// Hard = the Easy fight's waves with each enemy swapped for its `<enemy>Hard` version (`enemies`: changes on top of the Easy
// enemy, with a `hardNote` shown on the briefing), a stronger `scale` (hp, atk = ATK and MATK, def = DEF and MDEF, spd) and
// its own par, blurb and extra tips. Built by FG.buildHardFights() below; scores, logs and replays treat it as its own fight.
FG.HARD_FIGHTS = {
  alphaEasy: {
    scale: { hp: 1.6, atk: 1.6, def: 1.15, spd: 1.05 }, par: 42,
    blurb: "The meadow fights back: tougher monsters, spores that slow you, a Beetle whose Static Jolt can paralyze, and a Wisp that shreds DEF.",
    tips: ["Hard: Rally Hum is +40% now and lasts 3 turns. The Beetle has to go first.", "Hard: Tattering Gale lowers DEF by 20%. Cover or Shield whoever it targets."],
    enemies: {
      mossling: { hardNote: "Spore Shot slows; Drowsy Spores puts to sleep half the time.", moves: [
        { name: "Spore Shot", damageType: "magic", power: 80, element: "Earth", target: "enemy", effects: [{ type: "statMod", stat: "spd", value: -0.15, duration: 2 }] },
        { name: "Vine Lash", damageType: "physical", power: 85, element: "Earth", target: "enemy" },
        { name: "Drowsy Spores", damageType: "magic", power: 60, element: "Earth", target: "enemy", effects: [{ type: "buff", id: "asleep", duration: 1, chance: 50 }] },
      ] },
      galeWisp: { hardNote: "Tattering Gale hits harder and lowers DEF.", moves: [
        { name: "Cutting Gust", damageType: "magic", power: 95, element: "Wind", target: "enemy" },
        { name: "Whirlwind", damageType: "magic", power: 45, element: "Wind", target: "allEnemies" },
        { name: "Tattering Gale", damageType: "magic", power: 75, element: "Wind", target: "enemy", effects: [{ type: "statMod", stat: "def", value: -0.2, duration: 2 }] },
      ] },
      boltBeetle: { hardNote: "Rally Hum is stronger and longer; Static Jolt can paralyze.", moves: [
        { name: "Shock Ram", damageType: "physical", power: 80, element: "Thunder", target: "enemy" },
        { name: "Rally Hum", target: "self", effects: [{ type: "damageDealt", value: 0.4, duration: 3, to: "allies" }] },
        { name: "Static Jolt", damageType: "magic", power: 70, element: "Thunder", target: "enemy", effects: [{ type: "buff", id: "paralyzed", duration: 1, chance: 35 }] },
      ] },
    },
  },
  alphaHard: {
    scale: { hp: 0.95, atk: 1.7, def: 1.15, spd: 1.05 }, par: 66,
    blurb: "The Titan wakes up properly: Siphons that weaken, a Ward that shields the Titan, and below 40% HP it enrages and fires Void Nova twice a cycle.",
    tips: ["Hard: below 40% HP the Titan enrages. Void Nova comes twice per cycle: keep a Brace, Unyielding or Shield ready for each.", "Hard: Void Ward also shields the Titan. Kill the right Void Spawn early."],
    enemies: {
      voidSpawn: { hardNote: "Siphon also lowers ATK and MATK.", moves: [
        { name: "Siphon", damageType: "magic", power: 85, element: "Dark", target: "enemy", effects: [{ type: "statMod", stat: "atk", value: -0.1, duration: 2 }, { type: "statMod", stat: "matk", value: -0.1, duration: 2 }] },
      ] },
      voidSpawnTide: { hardNote: "Lulling Siphon puts to sleep more often.", moves: [
        { name: "Siphon", damageType: "magic", power: 85, element: "Dark", target: "enemy", effects: [{ type: "statMod", stat: "atk", value: -0.1, duration: 2 }, { type: "statMod", stat: "matk", value: -0.1, duration: 2 }] },
        { name: "Lulling Siphon", damageType: "magic", power: 60, element: "Dark", target: "enemy", effects: [{ type: "buff", id: "asleep", duration: 1, chance: 50 }] },
      ] },
      voidSpawnGuard: { hardNote: "Void Ward also shields the Titan.", moves: [
        { name: "Siphon", damageType: "magic", power: 85, element: "Dark", target: "enemy" },
        { name: "Void Ward", target: "self", effects: [{ type: "statMod", stat: "def", value: 0.2, duration: 2, to: "allies" }, { type: "statMod", stat: "mdef", value: 0.2, duration: 2, to: "allies" }, { type: "shield", power: 75, scale: "def", to: "boss" }] },
      ] },
      voidTitan: { hardNote: "Enrages below 40% HP: faster, stronger, Void Nova twice a cycle.",
        enrage: { at: 0.4, say: "The Void Titan is enraged!",
          effects: [{ type: "statMod", stat: "spd", value: 0.15 }, { type: "damageDealt", value: 0.15 }],
          moves: [
            { name: "Gather Void", target: "self", effects: [{ type: "damageDealt", value: 0.5, duration: 1, to: "self" }, { type: "damageTaken", value: 0.3, duration: 1, to: "self" }] },
            { name: "Void Nova", damageType: "magic", power: 95, element: "Dark", target: "allEnemies", heavy: true },
            { name: "Crushing Blow", damageType: "physical", power: 95, element: "Dark", target: "enemy" },
            { name: "Void Nova", damageType: "magic", power: 85, element: "Dark", target: "allEnemies", heavy: true },
          ] } },
    },
  },
  desert: {
    scale: { hp: 1.0, atk: 1.5, def: 1.1, spd: 1.05 }, par: 68,
    blurb: "The dunes at full heat: nastier Venom, a Scarab whose shield is thicker, a Cobra that bites harder out of its haze, and a Tyrant that enrages earlier.",
    tips: ["Hard: the Tyrant enrages at 60% HP, and its enraged Tail Sweep leaves Venom on everyone.", "Hard: Heat Haze also makes the Cobra hit 30% harder on its next move."],
    enemies: {
      dustScorpion: { hardNote: "Venom bursts harder.", moves: [
        { name: "Pincer", damageType: "physical", power: 90, element: "Earth", target: "enemy" },
        { name: "Venom Sting", damageType: "magic", power: 35, element: "Earth", target: "enemy", effects: [{ type: "venom", power: 150, duration: 2 }] },
      ] },
      sandScarab: { hardNote: "Carapace is thicker; Sand Spray slows.", moves: [
        { name: "Horn Charge", damageType: "physical", power: 90, element: "Earth", target: "enemy" },
        { name: "Carapace", target: "self", effects: [{ type: "shield", power: 65, scale: "def", to: "boss" }] },
        { name: "Sand Spray", damageType: "magic", power: 50, element: "Earth", target: "allEnemies", effects: [{ type: "statMod", stat: "spd", value: -0.15, duration: 2 }] },
      ] },
      mirageCobra: { hardNote: "Heat Haze also powers up its next move; its Venom bursts harder.", moves: [
        { name: "Searing Fang", damageType: "magic", power: 100, element: "Fire", target: "enemy" },
        { name: "Heat Haze", target: "self", effects: [{ type: "dmgReduction", value: 0.5, duration: 1, to: "self" }, { type: "damageDealt", value: 0.3, duration: 1, to: "self" }] },
        { name: "Venom Spit", damageType: "magic", power: 50, element: "Fire", target: "enemy", effects: [{ type: "venom", power: 150, duration: 2, element: "Fire" }] },
      ] },
      duneTyrant: { hardNote: "Enrages at 60% HP; its enraged Tail Sweep leaves Venom on everyone.",
        enrage: { at: 0.6, say: "The Dune Tyrant is enraged!",
          effects: [{ type: "statMod", stat: "spd", value: 0.2 }, { type: "damageDealt", value: 0.15 }],
          moves: [
            { name: "Sandstorm", damageType: "magic", power: 50, element: "Earth", target: "allEnemies", effects: [{ type: "statMod", stat: "spd", value: -0.15, duration: 2 }] },
            { name: "Crushing Bite", damageType: "physical", power: 100, element: "Earth", target: "enemy" },
            { name: "Venom Sweep", damageType: "physical", power: 40, element: "Earth", target: "allEnemies", effects: [{ type: "venom", power: 90, duration: 2 }] },
            { name: "Burrow", target: "self", effects: [{ type: "burrow" }], alone: { name: "Sand Slam", damageType: "physical", power: 105, element: "Earth", target: "enemy" } },
            { name: "Eruption", damageType: "physical", power: 380, element: "Earth", target: "enemy", heavy: true },
          ] } },
    },
  },
};
FG.buildHardFights = () => {
  for (const [id, h] of Object.entries(FG.HARD_FIGHTS)) {
    const base = FG.encounters[id];
    if (!base) continue;
    for (const [eid, change] of Object.entries(h.enemies || {})) FG.enemies[`${eid}Hard`] = { ...FG.enemies[eid], ...change, hard: true, easyId: eid };
    const swap = eid => (h.enemies || {})[eid] ? `${eid}Hard` : eid;
    FG.encounters[`${id}Hard`] = { ...base, hardOf: id, difficulty: "Hard", par: h.par || base.par, scale: h.scale, blurb: h.blurb || base.blurb,
      hardTips: h.tips || [], waves: base.waves.map(w => w.map(swap)) };
  }
};
FG.buildHardFights();

// Briefing on the fight screen: tips (how to win) and a recommended team (names from FG.characters, with why).
// The picks come from simulating every 3-character team on each fight (a tank, Knotanother or Soloko, is close to required;
// supports need a damage dealer to boost).
FG.ENCOUNTER_GUIDE = {
  alphaEasy: {
    tips: [
      "Bolt Beetle's Rally Hum powers up the other two: take it down first.",
      "Mossling's Drowsy Spores can put an ally to sleep (they lose a turn). Hitting a sleeper does not wake them, so just push damage.",
      "Gale Wisp and Bolt Beetle are both weak to Earth: Knotanother hits both weaknesses.",
    ],
    team: [
      { name: "DRLa", why: "Your damage: Undertow and Monsoon Reap take a monster down per turn or two." },
      { name: "Oarebt", why: "Pep Talk and Baton Pass on DRLa: more turns for him means fewer turns for them." },
      { name: "Knotanother", why: "Earth hits two weaknesses; Cover keeps Oarebt alive." },
    ],
  },
  alphaHard: {
    tips: [
      "Read the Titan's intent. Gather Void means it takes +30% damage until its next turn: spend your burst and ultimates then.",
      "Void Nova comes right after Gather Void and hits everyone hard. Its intent turns red and shows how much HP it will take: Brace or Shield before it lands.",
      "The left Void Spawn can put allies to sleep, and the right one hardens the others' DEF and MDEF. Clear them early if the Titan is not exposed.",
      "Everything here has thick DEF and thin MDEF: magic hits much harder than physical. The Titan is weak to Earth and Fire, the Void Spawn to Fire (and Wind or Thunder). Nothing is weak to Light or Water, unless Mlem implants it.",
    ],
    team: [
      { name: "Jello", why: "Light magic goes straight through the Void's thin MDEF. Save his burst for when the Titan Gathers Void." },
      { name: "Mlem", why: "His implant gives the Titan a Light weakness for Jello, and his Cosmic hits count against it too." },
      { name: "Erlyn", why: "Wildflower Meadow and Gentle Breeze carry the team through Void Nova. (Knot or Soloko work too.)" },
    ],
  },
  desert: {
    tips: [
      "Venom does nothing at first and bursts 2 turns later. Kill the scorpion that stung you and the Venom fades; a Shield soaks the burst.",
      "When the Dune Tyrant burrows, you cannot touch it. Hit the others, and protect whoever its Eruption names: it is the biggest hit of the fight. The red intent shows how much of their HP it will take, and their card glows red. Cover, Shield or heal them first.",
      "Mirage Cobra's Heat Haze halves the damage it takes until its next turn. Hit something else then.",
      "Sand Scarab keeps shielding the Tyrant. Kill it first, or burst through the shield.",
      "Below half HP the Tyrant gets enraged: faster and harder hitting, with a Sandstorm that hits everyone. Keep your ultimates for that phase.",
      "Everything here is weak to Water and Light, and hits mostly with Earth (Mlem is weak to Earth).",
    ],
    team: [
      { name: "DRLa", why: "Water hits every enemy's weakness." },
      { name: "Oarebt", why: "Pep Talk and Baton Pass on DRLa: kill the scorpions before their Venom bursts." },
      { name: "Soloko", why: "His Shields soak the Venom bursts and take the sting out of the Eruption. (Knotanother works too: Cover takes the Eruption.)" },
    ],
  },
};
FG.ENCOUNTER_GUIDE_NOTE = "Recommended teams are the ones that reach S most often on Hard, with good play. Bring sustain: a tank (Knotanother, Soloko) or a healer (Erlyn). Oarebt and Mlem make others hit harder rather than hitting hard themselves: pair them with DRLa or Jello. A team with no damage dealer to boost struggles.";
