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
    name: "Bolt Beetle", weaknesses: ["Light", "Fire"],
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

// ---- Frostbite Hollow (Easy): built for Saffra and Godking ----
// Everything is weak to Fire and Dark, with thick DEF and thin MDEF (magic melts it). Lots of small hits and frost that chips
// the whole party: every hit on Godking gives the attacker [Dread], every HP lost fills Saffra's [Pyre], and a crowd of small
// monsters is what Flare and Ashfall are for. The Matron's Deep Freeze is a big magic hit: Provoke it onto Godking (high MDEF).
FG.enemies.frostMite = {
  name: "Frost Mite", weaknesses: ["Fire", "Dark"],
  stats: { hp: 360, atk: 118, matk: 80, def: 170, mdef: 55, spd: 112 },
  moves: [
    { name: "Nip", damageType: "physical", power: 60, element: "Water", target: "enemy" },
    { name: "Chill Bite", damageType: "physical", power: 50, element: "Water", target: "enemy", effects: [{ type: "statMod", stat: "spd", value: -0.1, duration: 2 }] },
  ],
};
FG.enemies.icicleBat = {
  name: "Icicle Bat", weaknesses: ["Fire", "Dark"],
  stats: { hp: 560, atk: 135, matk: 120, def: 180, mdef: 70, spd: 118 },
  moves: [
    { name: "Icicle Dive", damageType: "physical", power: 75, element: "Water", target: "enemy" },
    { name: "Frost Breath", damageType: "magic", power: 30, element: "Water", target: "allEnemies" },
  ],
};
// Boss: the Rime Matron. Hailstones chip everyone; Deep Freeze (announced, red) is the big hit. Below half HP: Whiteout.
FG.enemies.rimeMatron = {
  name: "Rime Matron", boss: true, weaknesses: ["Fire", "Dark"],
  stats: { hp: 2300, atk: 110, matk: 190, def: 270, mdef: 110, spd: 92 },
  moves: [
    { name: "Hailstones", damageType: "magic", power: 35, element: "Water", target: "allEnemies" },
    { name: "Frost Lance", damageType: "magic", power: 90, element: "Water", target: "enemy" },
    { name: "Hailstones", damageType: "magic", power: 35, element: "Water", target: "allEnemies" },
    { name: "Deep Freeze", damageType: "magic", power: 260, element: "Water", target: "enemy", heavy: true },
  ],
  enrage: { at: 0.5, say: "The Rime Matron calls a whiteout!",
    effects: [{ type: "statMod", stat: "spd", value: 0.15 }],
    moves: [
      { name: "Whiteout", damageType: "magic", power: 45, element: "Water", target: "allEnemies", effects: [{ type: "statMod", stat: "spd", value: -0.1, duration: 2 }] },
      { name: "Frost Lance", damageType: "magic", power: 95, element: "Water", target: "enemy" },
      { name: "Deep Freeze", damageType: "magic", power: 270, element: "Water", target: "enemy", heavy: true },
    ] },
};

// ---- Briar Pass Ambush (Easy): built for Polar ----
// A gang of quick bandits weak to Wind and Light, low DEF and high MDEF (physical hits land better). They attack a lot:
// every attack is a dodge and a Riposte waiting to happen, and their arrows rain on the whole party (Polar dodges those too).
// The Captain's Deadeye Shot is announced on one ally: Cut In sends it to Polar, Waltz makes it miss.
FG.enemies.briarBandit = {
  name: "Briar Bandit", weaknesses: ["Wind", "Light"],
  stats: { hp: 560, atk: 150, matk: 60, def: 75, mdef: 160, spd: 120 },
  moves: [
    { name: "Shiv", damageType: "physical", power: 70, element: "Earth", target: "enemy" },
    { name: "Shiv", damageType: "physical", power: 70, element: "Earth", target: "enemy" },
    { name: "Dirty Kick", damageType: "physical", power: 55, element: "Earth", target: "enemy", effects: [{ type: "statMod", stat: "def", value: -0.25, duration: 2 }] },
  ],
};
FG.enemies.briarArcher = {
  name: "Briar Archer", weaknesses: ["Wind", "Light"],
  stats: { hp: 480, atk: 160, matk: 60, def: 60, mdef: 150, spd: 112 },
  moves: [
    { name: "Arrow", damageType: "physical", power: 75, element: "Wind", target: "enemy" },
    { name: "Arrow Rain", damageType: "physical", power: 40, element: "Wind", target: "allEnemies" },
  ],
};
// Boss: Captain Thistle. Take Aim (it takes more damage too), then Deadeye Shot. Below half HP: faster, two shots a cycle.
FG.enemies.captainThistle = {
  name: "Captain Thistle", boss: true, weaknesses: ["Wind", "Light"],
  stats: { hp: 2350, atk: 170, matk: 80, def: 140, mdef: 210, spd: 104 },
  moves: [
    { name: "Saber Slash", damageType: "physical", power: 85, element: "Earth", target: "enemy" },
    { name: "Thorn Volley", damageType: "physical", power: 45, element: "Earth", target: "allEnemies" },
    { name: "Take Aim", target: "self", effects: [{ type: "damageDealt", value: 0.4, duration: 1, to: "self" }, { type: "damageTaken", value: 0.25, duration: 1, to: "self" }] },
    { name: "Deadeye Shot", damageType: "physical", power: 250, element: "Earth", target: "enemy", heavy: true },
  ],
  enrage: { at: 0.5, say: "Captain Thistle draws a second pistol!",
    effects: [{ type: "statMod", stat: "spd", value: 0.15 }],
    moves: [
      { name: "Thorn Volley", damageType: "physical", power: 50, element: "Earth", target: "allEnemies" },
      { name: "Deadeye Shot", damageType: "physical", power: 220, element: "Earth", target: "enemy", heavy: true },
      { name: "Saber Slash", damageType: "physical", power: 90, element: "Earth", target: "enemy" },
      { name: "Deadeye Shot", damageType: "physical", power: 220, element: "Earth", target: "enemy", heavy: true },
    ] },
};

// waves: a list of waves, each a list of enemy ids: 3 at most (never more than 3 enemies on the field at once)
// background: the fight's painted battlefield (assets/stages/); backgroundPortrait: its upright version, for phones held
// upright (the portrait board); without one the landscape picture is cropped. Ready for the next fights: desert.webp (the second Medium fight),
// snowfield.webp (the Hard fight, two bosses at once). Menus keep the parchment/wood background.
// `alpha: true` marks the fights playable in the v0.1 alpha (see data/alpha.js).
FG.encounters = {
  // Alpha test fights (v0.1)
  alphaEasy: { name: "Meadow Scuffle", alpha: true, difficulty: "Easy", par: 28, scale: { hp: 1.4, atk: 1.45 }, background: "assets/stages/meadow-landscape.webp", backgroundPortrait: "assets/stages/meadow-portrait.webp", blurb: "Three monsters in one wave: one that puts you to sleep, one that hits hard and one that rallies the others. A good first fight.", waves: [["mossling", "boltBeetle", "galeWisp"]] },
  alphaHard: { name: "The Void Titan", alpha: true, difficulty: "Easy", par: 52, scale: { hp: 0.85, atk: 1.15 }, background: "assets/stages/canyon-landscape.webp", backgroundPortrait: "assets/stages/canyon-portrait.webp", blurb: "Two waves: a pair of fragile Void Spawn, then the Void Titan with two Void Spawn at its side. Read the Titan's moves before you act.", waves: [["voidSpawn", "voidSpawn"], ["voidSpawnTide", "voidTitan", "voidSpawnGuard"]] },
  desert: { name: "Sunscorched Dunes", alpha: true, difficulty: "Easy", par: 45, scale: { hp: 0.95, atk: 0.95 }, background: "assets/stages/desert-landscape.webp", backgroundPortrait: "assets/stages/desert-portrait.webp", blurb: "Two waves in the sand. Dust Scorpions leave Venom that bursts later (a Shield soaks it, and it fades if the scorpion falls). Then the Dune Tyrant: it burrows out of reach and erupts on whoever it names, its Sand Scarab shields it, and below half HP it gets angry. Everything here is weak to Water and Light.", waves: [["dustScorpion", "dustScorpion"], ["sandScarab", "duneTyrant", "mirageCobra"]] },
  frost: { name: "Frostbite Hollow", alpha: true, difficulty: "Easy", par: 50, scale: { hp: 1, atk: 1 }, background: "assets/stages/snow-landscape.webp", backgroundPortrait: "assets/stages/snow-portrait.webp", blurb: "Two waves in the snow. A pack of Frost Mites, then the Rime Matron with two Icicle Bats: lots of small hits and frost that chips the whole party, and a Deep Freeze that hits very hard. Everything here is weak to Fire and Dark, and magic melts it.", waves: [["frostMite", "frostMite", "frostMite"], ["icicleBat", "rimeMatron", "icicleBat"]] },
  briar: { name: "Briar Pass Ambush", alpha: true, difficulty: "Easy", par: 50, scale: { hp: 1, atk: 0.92 }, background: "assets/stages/forest-landscape.webp", backgroundPortrait: "assets/stages/forest-portrait.webp", blurb: "Bandits jump you on the pass: quick, many, and they never stop attacking. Their arrows rain on everyone, and Captain Thistle takes aim before each Deadeye Shot. Everything here is weak to Wind and Light, and shrugs off magic.", waves: [["briarBandit", "briarArcher", "briarBandit"], ["briarArcher", "captainThistle", "briarBandit"]] },
  meadow:  { name: "Meadow Skirmish", waves: [["mossling", "galeWisp"]] },
  cavern:  { name: "Crystal Cavern",  waves: [["emberImp", "stoneGolem", "boltBeetle"], ["shadeWraith", "mossling", "galeWisp"]] },
  titan:   { name: "Void Titan (old)", waves: [["voidTitan"]] },
  swarm:   { name: "Wild Swarm",      waves: [["mossling", "galeWisp", "emberImp"], ["boltBeetle", "shadeWraith"]] },
};

// ---- Hard tier ----
// Every alpha fight has a Hard twin, `<id>Hard` (`hardOf: <id>`), picked with the Easy / Hard switch on the fight briefing.
// Hard = the Easy fight's waves with each enemy swapped for its `<enemy>Hard` version (`enemies`: changes on top of the Easy
// enemy, with a `hardNote` shown on the briefing), a stronger `scale` (hp, atk = ATK and MATK, def = DEF and MDEF, spd) and
// its own par, blurb and extra tips. Built by FG.buildHardFights() below; scores, logs and replays treat it as its own fight.
FG.HARD_FIGHTS = {
  alphaEasy: {
    scale: { hp: 2.2, atk: 2.2, def: 1.15, spd: 1.05 }, par: 55,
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
    scale: { hp: 1.33, atk: 2.38, def: 1.15, spd: 1.05 }, par: 90,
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
    scale: { hp: 1.22, atk: 1.83, def: 1.1, spd: 1.05 }, par: 82,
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
FG.HARD_FIGHTS.frost = {
  scale: { hp: 1.36, atk: 1.94, def: 1.1, spd: 1.05 }, par: 84,
  blurb: "The hollow freezes over: Mites that bite deeper, Bats whose breath slows, and a Matron who calls the whiteout earlier and freezes harder.",
  tips: ["Hard: the Matron enrages at 60% HP, and her Deep Freeze also lowers MDEF. Provoke it onto Godking or Shield whoever it names.", "Hard: Frost Breath slows the whole party. Kill the Bats before they stack it."],
  enemies: {
    frostMite: { hardNote: "Chill Bite slows more.", moves: [
      { name: "Nip", damageType: "physical", power: 65, element: "Water", target: "enemy" },
      { name: "Chill Bite", damageType: "physical", power: 55, element: "Water", target: "enemy", effects: [{ type: "statMod", stat: "spd", value: -0.15, duration: 2 }] },
    ] },
    icicleBat: { hardNote: "Frost Breath slows everyone.", moves: [
      { name: "Icicle Dive", damageType: "physical", power: 80, element: "Water", target: "enemy" },
      { name: "Frost Breath", damageType: "magic", power: 35, element: "Water", target: "allEnemies", effects: [{ type: "statMod", stat: "spd", value: -0.1, duration: 2 }] },
    ] },
    rimeMatron: { hardNote: "Enrages at 60% HP; Deep Freeze also lowers MDEF.",
      enrage: { at: 0.6, say: "The Rime Matron calls a whiteout!",
        effects: [{ type: "statMod", stat: "spd", value: 0.15 }, { type: "damageDealt", value: 0.1 }],
        moves: [
          { name: "Whiteout", damageType: "magic", power: 50, element: "Water", target: "allEnemies", effects: [{ type: "statMod", stat: "spd", value: -0.15, duration: 2 }] },
          { name: "Frost Lance", damageType: "magic", power: 100, element: "Water", target: "enemy" },
          { name: "Deep Freeze", damageType: "magic", power: 280, element: "Water", target: "enemy", heavy: true, effects: [{ type: "statMod", stat: "mdef", value: -0.2, duration: 2 }] },
        ] } },
  },
};
FG.HARD_FIGHTS.briar = {
  scale: { hp: 1.21, atk: 1.61, def: 1.1, spd: 1.05 }, par: 80,
  blurb: "The whole gang turns out: Bandits that kick harder, Archers whose arrows slow, and a Captain who aims longer and draws his second pistol sooner.",
  tips: ["Hard: Take Aim is +60% now. Cut In or Cover whoever Deadeye Shot names, or save Bullet Ballet's Waltz for it.", "Hard: Arrow Rain slows the whole party. The Archers are fragile: take them out early."],
  enemies: {
    briarBandit: { hardNote: "Dirty Kick hits harder.", moves: [
      { name: "Shiv", damageType: "physical", power: 75, element: "Earth", target: "enemy" },
      { name: "Shiv", damageType: "physical", power: 75, element: "Earth", target: "enemy" },
      { name: "Dirty Kick", damageType: "physical", power: 65, element: "Earth", target: "enemy", effects: [{ type: "statMod", stat: "def", value: -0.25, duration: 2 }] },
    ] },
    briarArcher: { hardNote: "Arrow Rain slows everyone.", moves: [
      { name: "Arrow", damageType: "physical", power: 80, element: "Wind", target: "enemy" },
      { name: "Arrow Rain", damageType: "physical", power: 45, element: "Wind", target: "allEnemies", effects: [{ type: "statMod", stat: "spd", value: -0.1, duration: 2 }] },
    ] },
    captainThistle: { hardNote: "Take Aim is stronger; enrages at 60% HP.", moves: [
      { name: "Saber Slash", damageType: "physical", power: 90, element: "Earth", target: "enemy" },
      { name: "Thorn Volley", damageType: "physical", power: 50, element: "Earth", target: "allEnemies" },
      { name: "Take Aim", target: "self", effects: [{ type: "damageDealt", value: 0.6, duration: 1, to: "self" }, { type: "damageTaken", value: 0.25, duration: 1, to: "self" }] },
      { name: "Deadeye Shot", damageType: "physical", power: 250, element: "Earth", target: "enemy", heavy: true },
    ],
      enrage: { at: 0.6, say: "Captain Thistle draws a second pistol!",
        effects: [{ type: "statMod", stat: "spd", value: 0.2 }],
        moves: [
          { name: "Thorn Volley", damageType: "physical", power: 55, element: "Earth", target: "allEnemies" },
          { name: "Deadeye Shot", damageType: "physical", power: 230, element: "Earth", target: "enemy", heavy: true },
          { name: "Saber Slash", damageType: "physical", power: 95, element: "Earth", target: "enemy" },
          { name: "Deadeye Shot", damageType: "physical", power: 230, element: "Earth", target: "enemy", heavy: true },
        ] } },
  },
};
// ---- Chaos tier ----
// `<id>Chaos` (`hardOf: <id>`, `chaos: true`): the Hard fight (same enemies and moves) with stronger stats (`mult` multiplies
// the Hard scale) and a Chaos Orb on the boss (`orb`, see the Chaos Orb in js/engine/battle.js): a countdown of actions to its
// Cataclysm, which wipes a party that has not prepared for it (Shields, buffs, heals held back, Cover, dodges), and a crack bar
// filled by hits on the carrier's weaknesses (shatter it to Stagger the carrier).
//   orb: { carrier (enemy id; default: the boss), countdown (actions), crack (share of the carrier's Max HP), crackBy (what cracks it,
//          see orbDamage in battle.js; default { weak: 1 }), crackText ("... on <carrier>", for the tooltip), cataclysm }
//   cataclysm: { name, say, moves (enemy moves, played in order), purge, sleepUnshielded }: see `cataclysm` in battle.js
// Tuned so the in-game Auto (FG.smartChoose) rarely wins on Chaos (Easy: Auto wins every time; Hard: about 60% of teams).
FG.CHAOS_FIGHTS = {
  alphaEasy: { tip: "Chaos: the orb rides the Bolt Beetle and only Burn, Venom and Rat explosions on it crack it (Saffra, Jello). Stampede Hum takes half of everyone's Max HP and doubles every enemy's damage for 2 turns: shatter it first, or have Shields and DMG Res up. If the Beetle falls, the orb jumps to another monster.", mult: { hp: 1.3, atk: 1.3, spd: 1.1 }, par: 66,
    orb: { carrier: "boltBeetle", countdown: 14, crack: 0.12, crackBy: { dot: 1, rats: 1 }, crackText: "Burn, Venom and Rat explosions on",
      cataclysm: { name: "Stampede Hum", say: "The meadow stampedes!",
        moves: [{ name: "Stampede", damageType: "physical", maxHpShare: 0.5, element: "Earth", target: "allEnemies", heavy: true },
          { name: "Stampede Hum", target: "self", effects: [{ type: "damageDealt", value: 1, duration: 2, to: "allies" }] }] } } },
  alphaHard: { tip: "Chaos: only counters, follow-ups, Ripostes and Pyre Ward flares crack the Titan's orb (Knotanother, DRLa, Polar, Saffra). Event Horizon wipes every Shield and generic buff your party has, then takes 85% of everyone's Max HP: be at full HP, keep DMG Res up, and heal right after.", mult: { hp: 1.2, atk: 1.2, spd: 1.1 }, par: 108,
    orb: { countdown: 16, crack: 0.09, crackBy: { reaction: 1 }, crackText: "counters, follow-ups, Ripostes and Pyre Ward flares on",
      cataclysm: { name: "Event Horizon", say: "The Void swallows the light!", purge: true,
        moves: [{ name: "Event Horizon", damageType: "magic", maxHpShare: 0.85, element: "Dark", target: "allEnemies", heavy: true }] } } },
  desert: { tip: "Chaos: hits on the Tyrant's Water and Light weaknesses crack its orb (DRLa, Jello, Oarebt). Quicksand takes 80% of everyone's Max HP and leaves a huge Venom that bursts 2 turns later: a wipe unless you shatter the orb first. If it lands, Shield or heal before the burst, or kill the Tyrant (its Venom fades with it).", mult: { hp: 1.2, atk: 1.2, spd: 1.1 }, par: 98,
    orb: { countdown: 16, crack: 0.2, crackBy: { weak: 1 }, crackText: "Water and Light hits on",
      cataclysm: { name: "Quicksand", say: "The dunes swallow everything!",
        moves: [{ name: "Quicksand", damageType: "physical", maxHpShare: 0.8, element: "Earth", target: "allEnemies", heavy: true, effects: [{ type: "venom", power: 380, duration: 2, replace: true }] }] } } },
  frost: { tip: "Chaos: Fire and Dark hits crack the Matron's orb, and Burn ticks crack it twice as hard (Saffra, Godking). Absolute Zero takes 70% of everyone's Max HP, and anyone without a Shield up falls asleep: shatter it, or Shield the party before it lands.", mult: { hp: 1.45, atk: 1.5, spd: 1.1 }, par: 96,
    orb: { countdown: 16, crack: 0.15, crackBy: { elements: ["Fire", "Dark"], dot: 2 }, crackText: "Fire and Dark hits (Burn counts double) on",
      cataclysm: { name: "Absolute Zero", say: "Everything freezes!", sleepUnshielded: true,
        moves: [{ name: "Absolute Zero", damageType: "magic", maxHpShare: 0.7, element: "Water", target: "allEnemies", heavy: true }] } } },
  briar: { tip: "Chaos: the Captain's orb cracks a little each time his crew is denied: an attack dodged, taken by a Cover or Cut In, or soaked whole by a Shield (Polar, Soloko, Knotanother). Execution fires two shots of 130% Max HP at your two lowest-HP allies: shatter it, or have Cut In, Cover, Waltz or big Shields ready.", mult: { hp: 1.5, atk: 1.43, spd: 1.1 }, par: 96,
    orb: { countdown: 16, crack: 1, crackBy: { deny: 0.06 }, crackText: "attacks dodged, Covered or fully Shielded against your party, from",
      cataclysm: { name: "Execution", say: "Captain Thistle: \"Line them up!\"",
        moves: [{ name: "Execution", damageType: "physical", maxHpShare: 1.3, element: "Earth", target: "lowest", count: 2, heavy: true }] } } },
};
FG.CHAOS_TIP = "Chaos: stronger enemies, and a Chaos Orb on the boss. Every action counts it down; at 0 the boss unleashes its Cataclysm, which all but wipes your party. Each orb cracks only one way (see below), so bring the right characters: shatter it and the carrier is Staggered (loses its turn, takes 30% more damage) and the count starts over.";
FG.buildHardFights = () => {
  for (const [id, h] of Object.entries(FG.HARD_FIGHTS)) {
    const base = FG.encounters[id];
    if (!base) continue;
    for (const [eid, change] of Object.entries(h.enemies || {})) FG.enemies[`${eid}Hard`] = { ...FG.enemies[eid], ...change, hard: true, easyId: eid };
    const swap = eid => (h.enemies || {})[eid] ? `${eid}Hard` : eid;
    FG.encounters[`${id}Hard`] = { ...base, hardOf: id, difficulty: "Hard", par: h.par || base.par, scale: h.scale, blurb: h.blurb || base.blurb,
      hardTips: h.tips || [], waves: base.waves.map(w => w.map(swap)) };
    const c = FG.CHAOS_FIGHTS[id];
    if (!c) continue;
    const hard = FG.encounters[`${id}Hard`], scale = { ...hard.scale };
    for (const [k, m] of Object.entries(c.mult)) scale[k] = Math.round((scale[k] || 1) * m * 100) / 100;
    FG.encounters[`${id}Chaos`] = { ...hard, chaos: true, difficulty: "Chaos", par: c.par, scale, orb: c.orb, hardTips: [FG.CHAOS_TIP, ...(c.tip ? [c.tip] : []), ...hard.hardTips] };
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
      "Mossling's Drowsy Spores can put an ally to sleep: they lose a turn and cannot dodge or counter. Any hit (not Burn or Venom) wakes them up.",
      "The Bolt Beetle leads them from the middle and is weak to Light and Fire: Jello's Rats blast it and both its neighbours, Saffra burns it. Knotanother's Earth hits the Gale Wisp's weakness.",
    ],
    team: [
      { name: "Jello", why: "Rats on the Bolt Beetle in the middle: every explosion hits its Light weakness and splashes both neighbours." },
      { name: "Mlem", why: "Zero-Day implants a Light weakness on the Mossling or the Wisp, so Jello's Rats hit all three weaknesses; Matrix Breach cracks their DEF and MDEF." },
      { name: "Knotanother", why: "Earth hits the Gale Wisp's weakness; his counters punish their hits, and Cover keeps Jello or Mlem alive." },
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
  frost: {
    tips: [
      "Lots of small hits and frost on the whole party: every HP your team loses fills Saffra's [Pyre], and every enemy that hits Godking gains [Dread].",
      "Four Frost Mites in a row: Flare hits three of them at once, and Ashfall at full [Pyre] hits every one with its whole damage.",
      "The Rime Matron's Deep Freeze is the big hit (red intent). It is magic: Provoke her onto Godking (high MDEF), or Shield whoever it names.",
      "Below half HP she calls a whiteout: a bigger frost on everyone and Deep Freeze every third move.",
      "Everything here is weak to Fire and Dark, with thick DEF and thin MDEF: magic melts it, physical hits bounce off.",
    ],
    team: [
      { name: "Godking", why: "Every Mite and Bat that hits him gains [Dread]; he drinks it back with Soul Rend, and Provoke pulls Deep Freeze onto his MDEF." },
      { name: "Saffra", why: "The chip damage fills [Pyre] fast, and her Fire hits every weakness here. Flare and Ashfall clear the Mites." },
      { name: "Oarebt", why: "Pep Talk and Baton Pass on Saffra: more Flares before the frost wears the team down. (Soloko works too, for a safer run.)" },
    ],
  },
  briar: {
    tips: [
      "The bandits are fast and attack all the time: every attack on Polar is a chance to dodge, build [Flourish] and Riposte.",
      "Arrow Rain and Thorn Volley hit everyone, and Polar can dodge those too. Bullet Ballet's [Waltz] makes the next attack on each ally miss.",
      "Captain Thistle takes aim, then fires Deadeye Shot at the ally its intent names (red). Cut In sends it to Polar, Cover or a Shield work too. While he aims he takes more damage: hit him then.",
      "Dirty Kick lowers DEF by 25%: tanks who rely on DEF feel it.",
      "Everything here is weak to Wind and Light, with low DEF and high MDEF: physical hits land much better than magic.",
    ],
    team: [
      { name: "Polar", why: "This fight is made for him: endless attacks to dodge and Riposte, arrows he can dodge too, and a Deadeye Shot to Cut In for." },
      { name: "DRLa", why: "The physical damage the bandits' low DEF wants." },
      { name: "Soloko", why: "Shields for whoever the arrows catch. (Jello or Erlyn work too.)" },
    ],
  },
};
FG.ENCOUNTER_GUIDE_NOTE = "Recommended teams are the ones that reach S most often on Hard, with good play. Bring sustain: a tank (Knotanother, Soloko) or a healer (Erlyn). Oarebt and Mlem make others hit harder rather than hitting hard themselves: pair them with DRLa or Jello. A team with no damage dealer to boost struggles.";

// Painted enemy portraits (assets/enemies/, 680x680, facing left), by enemy name: every variant (Hard, Tide...) shares one.
// An enemy with no portrait here keeps the drawn placeholder (FG.enemyArt). A def's own `image` still wins.
FG.ENEMY_ART = {
  "Mossling": "assets/enemies/mossling.webp",
  "Ember Imp": "assets/enemies/emberImp.webp",
  "Gale Wisp": "assets/enemies/galeWisp.webp",
  "Bolt Beetle": "assets/enemies/boltBeetle.webp",
};
