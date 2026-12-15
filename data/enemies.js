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
    name: "Mossling", weaknesses: ["Fire", "Wind"], habit: "brawler",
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
    name: "Gale Wisp", weaknesses: ["Thunder", "Earth"], habit: "marksman",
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
    name: "Bolt Beetle", weaknesses: ["Light", "Fire"], habit: "brawler", herd: true,
    trait: "Herd: damage dealt to the Beetle also feeds Kragga's grudge.",
    stats: { hp: 710, atk: 147, matk: 104, def: 170, mdef: 90, spd: 100 },
    // Meadow Scuffle roles: the buffer. Cycle: Shock Ram, Rally Hum (all enemies deal more damage), Static Jolt.
    moves: [
      { name: "Shock Ram", damageType: "physical", power: 70, element: "Thunder", target: "enemy" },
      { name: "Rally Hum", target: "self", effects: [{ type: "damageDealt", value: 0.25, duration: 2, to: "allies" }] },
      { name: "Static Jolt", damageType: "magic", power: 65, element: "Thunder", target: "enemy" },
    ],
  },
  // Meadow Scuffle's boss: the grudge bull (docs/BATTLE_DESIGN.md, "Boss identities"). It remembers who hurt it most
  // (Grudge habit) and goes for them; Paw the Ground announces the Stampede, a huge charge on that ally. After charging it is
  // Winded (takes more damage until its next turn): that is the window. A tank who out-damages the others draws the charge.
  // Same art as the Ascension Thunderhorn (art: "thunderhorn"), its own moves.
  thunderhornMeadow: {
    name: "Kragga", title: "the Grudge-Bull", species: "Thunderhorn", boss: true, art: "thunderhorn", weaknesses: ["Light", "Fire"], habit: "grudge",
    stats: { hp: 1100, atk: 140, matk: 115, def: 180, mdef: 100, spd: 92 },
    moves: [
      { name: "Horn Charge", damageType: "physical", power: 90, element: "Thunder", target: "enemy" },
      { name: "Rally Hum", target: "self", effects: [{ type: "damageDealt", value: 0.25, duration: 2, to: "allies" }] },
      { name: "Thunderclap", damageType: "magic", power: 45, element: "Thunder", target: "allEnemies" },
      { name: "Paw the Ground", target: "self", effects: [{ type: "damageDealt", value: 0.3, duration: 1, to: "self" }] },
      { name: "Stampede", damageType: "physical", power: 200, element: "Thunder", target: "enemy", heavy: true, effects: [{ type: "damageTaken", value: 0.3, duration: 1, to: "self" }] },
    ],
  },
  voidTitan: {
    // The Titan fight is built for magic teams: everything here has thick DEF and thin MDEF, and nothing is weak to Water
    // or Light (Mlem's implant is how Light gets a weakness).
    // Marksman: Crushing Blow goes for whoever has dealt the most damage (Cover them, or let a tank out-damage them).
    name: "Nul", title: "the Hollow Colossus", species: "Void Titan", boss: true, weaknesses: ["Earth", "Fire"], habit: "marksman",
    stats: { hp: 1950, atk: 135, matk: 202, def: 270, mdef: 110, spd: 90 },
    // Five-move cycle with a telegraph: Crushing Blow, Withering Pulse (weakens DEF/MDEF), Crushing Blow,
    // Gather Void (the Titan is exposed but about to hit hard), Void Nova (the big AoE).
    moves: [
      { name: "Crushing Blow", damageType: "physical", power: 85, element: "Dark", target: "enemy" },
      { name: "Withering Pulse", damageType: "magic", power: 35, element: "Dark", target: "allEnemies",
        effects: [{ type: "statMod", stat: "def", value: -0.15, duration: 3 }, { type: "statMod", stat: "mdef", value: -0.15, duration: 3 }] },
      { name: "Crushing Blow", damageType: "physical", power: 85, element: "Dark", target: "enemy" },
      { name: "Gather Void", target: "self", effects: [{ type: "damageDealt", value: 0.65, duration: 1, to: "self" }, { type: "damageTaken", value: 0.3, duration: 1, to: "self" }] },
      { name: "Void Nova", damageType: "magic", power: 85, element: "Dark", target: "allEnemies", heavy: true, choir: 0.2 },
    ],
  },
  voidSpawn: {
    // Hexers: they go for whoever carries the most buffs, and Siphon strips one (spread your buffs, or kill them fast)
    name: "Void Spawn", weaknesses: ["Fire", "Wind"], habit: "hexer",
    stats: { hp: 370, atk: 60, matk: 90, def: 140, mdef: 60, spd: 100 },
    moves: [
      { name: "Siphon", damageType: "magic", power: 85, element: "Dark", target: "enemy", effects: [{ type: "dispel", count: 1 }] },
    ],
  },
};

// ---- Sunscorched Dunes (Medium): every desert enemy is weak to Water and Light ----
// Wave 1: two Dust Scorpions. Their sting leaves [Venom]: no damage now, a burst when it runs out (a Shield soaks it), gone if the scorpion falls.
FG.enemies.dustScorpion = {   // Hunter: stings the ally with the lowest share of HP (Shields and heals on the wounded)
  name: "Dust Scorpion", weaknesses: ["Water", "Light"], habit: "hunter",
  stats: { hp: 530, atk: 120, matk: 140, def: 130, mdef: 80, spd: 108 },
  moves: [
    { name: "Pincer", damageType: "physical", power: 80, element: "Earth", target: "enemy" },
    { name: "Venom Sting", damageType: "magic", power: 35, element: "Earth", target: "enemy", effects: [{ type: "venom", power: 120, duration: 2 }] },
  ],
};
// Wave 2, left: the Sand Scarab hardens its boss with a Shield (Carapace). Kill it first or burst through the shield.
FG.enemies.sandScarab = {
  name: "Sand Scarab", weaknesses: ["Water", "Light"], habit: "brawler",
  stats: { hp: 900, atk: 105, matk: 110, def: 280, mdef: 100, spd: 90 },
  moves: [
    { name: "Horn Charge", damageType: "physical", power: 85, element: "Earth", target: "enemy" },
    { name: "Carapace", target: "self", effects: [{ type: "shield", power: 50, scale: "def", to: "boss" }] },
    { name: "Sand Spray", damageType: "magic", power: 45, element: "Earth", target: "allEnemies" },
  ],
};
// Wave 2, middle (boss): the Dune Tyrant. Burrow (announced a turn ahead) puts it underground until its next turn, when it erupts on the
// ally its intent names. If nobody is left to hide behind it slams instead. Below half HP it is enraged: faster, harder, a new cycle.
FG.enemies.duneTyrant = {   // Brawler: its Eruption names whoever hit it last, so a tank that does the hitting draws it
  name: "Sahrak", title: "Tyrant Beneath the Sands", species: "Dune Tyrant", boss: true, weaknesses: ["Water", "Light"], habit: "brawler",
  stats: { hp: 2190, atk: 150, matk: 125, def: 200, mdef: 160, spd: 92 },
  moves: [
    { name: "Crushing Bite", damageType: "physical", power: 85, element: "Earth", target: "enemy" },
    { name: "Tail Sweep", damageType: "physical", power: 40, element: "Earth", target: "allEnemies" },
    { name: "Burrow", target: "self", effects: [{ type: "burrow" }], alone: { name: "Sand Slam", damageType: "physical", power: 90, element: "Earth", target: "enemy" } },
    { name: "Eruption", damageType: "physical", power: 320, element: "Earth", target: "enemy", heavy: true, pierce: true, effects: [{ type: "detonateVenom" }] },
  ],
  enrage: { at: 0.5, say: "Sahrak is enraged!",
    effects: [{ type: "statMod", stat: "spd", value: 0.2 }, { type: "damageDealt", value: 0.15 }],
    moves: [
      { name: "Sandstorm", damageType: "magic", power: 50, element: "Earth", target: "allEnemies", effects: [{ type: "statMod", stat: "spd", value: -0.15, duration: 2 }] },
      { name: "Crushing Bite", damageType: "physical", power: 95, element: "Earth", target: "enemy" },
      { name: "Burrow", target: "self", effects: [{ type: "burrow" }], alone: { name: "Sand Slam", damageType: "physical", power: 100, element: "Earth", target: "enemy" } },
      { name: "Eruption", damageType: "physical", power: 350, element: "Earth", target: "enemy", heavy: true, pierce: true, effects: [{ type: "detonateVenom" }] },
    ] },
};
// Wave 2, right: the Mirage Cobra. Heat Haze (announced) halves the damage it takes until its next turn: hit something else then.
FG.enemies.mirageCobra = {   // Marksman: hunts your best damage dealer
  name: "Mirage Cobra", weaknesses: ["Water", "Light"], habit: "marksman",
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
    { name: "Siphon", damageType: "magic", power: 85, element: "Dark", target: "enemy", effects: [{ type: "dispel", count: 1 }] },
    { name: "Lulling Siphon", damageType: "magic", power: 60, element: "Dark", target: "enemy", effects: [{ type: "buff", id: "asleep", duration: 1, chance: 30 }] },
  ] };
// Right-hand Void Spawn of wave 2: sturdier (740 HP) than the fragile wave-1 pair.
// Right Void Spawn of wave 2 also sturdier; it hardens its allies' DEF and MDEF.
FG.enemies.voidSpawnGuard = { ...FG.enemies.voidSpawn, habit: undefined, stats: { ...FG.enemies.voidSpawn.stats, hp: 740 },
  moves: [
    { name: "Siphon", damageType: "magic", power: 85, element: "Dark", target: "enemy" },
    { name: "Void Ward", target: "self", effects: [{ type: "statMod", stat: "def", value: 0.2, duration: 2, to: "allies" }, { type: "statMod", stat: "mdef", value: 0.2, duration: 2, to: "allies" }] },
  ] };

// ---- Frostbite Hollow (Easy): built for Saffra and Godking ----
// Everything is weak to Fire and Dark, with thick DEF and thin MDEF (magic melts it). Lots of small hits and frost that chips
// the whole party: every hit on Godking gives the attacker [Dread], every HP lost fills Saffra's [Pyre], and a crowd of small
// monsters is what Flare and Ashfall are for. The Matron's Deep Freeze is a big magic hit: Provoke it onto Godking (high MDEF).
FG.enemies.frostMite = {   // Brawlers: a pack of small hits on whoever hit them last (counters, Ripostes and Shields shine)
  name: "Frost Mite", weaknesses: ["Fire", "Dark"], habit: "brawler",
  stats: { hp: 360, atk: 118, matk: 80, def: 170, mdef: 55, spd: 112 },
  moves: [
    { name: "Nip", damageType: "physical", power: 60, element: "Water", target: "enemy" },
    { name: "Chill Bite", damageType: "physical", power: 50, element: "Water", target: "enemy", effects: [{ type: "buff", id: "chilled", duration: 2 }] },
  ],
};
FG.enemies.icicleBat = {   // Hunters: dive on the most wounded ally
  name: "Icicle Bat", weaknesses: ["Fire", "Dark"], habit: "hunter",
  stats: { hp: 560, atk: 135, matk: 120, def: 180, mdef: 70, spd: 118 },
  moves: [
    { name: "Icicle Dive", damageType: "physical", power: 75, element: "Water", target: "enemy", effects: [{ type: "buff", id: "chilled", duration: 2 }] },
    { name: "Frost Breath", damageType: "magic", power: 30, element: "Water", target: "allEnemies" },
  ],
};
// Boss: the Rime Matron. Hailstones chip everyone; Deep Freeze (announced, red) is the big hit. Below half HP: Whiteout.
FG.enemies.rimeMatron = {   // Hexer: Deep Freeze lands on the ally carrying the most buffs and freezes them unless a Shield holds; Rime Shatter follows
  name: "Ysolde", title: "Who Shatters the Still", species: "Rime Matron", boss: true, weaknesses: ["Fire", "Dark"], habit: "hexer",
  stats: { hp: 2300, atk: 110, matk: 190, def: 270, mdef: 110, spd: 92 },
  moves: [
    { name: "Hailstones", damageType: "magic", power: 35, element: "Water", target: "allEnemies" },
    { name: "Frost Lance", damageType: "magic", power: 90, element: "Water", target: "enemy" },
    { name: "Hailstones", damageType: "magic", power: 35, element: "Water", target: "allEnemies" },
    { name: "Deep Freeze", damageType: "magic", power: 260, element: "Water", target: "enemy", heavy: true, effects: [{ type: "buff", id: "frozen", duration: 2, unlessShielded: true }] },
    { name: "Rime Shatter", damageType: "magic", power: 55, element: "Water", target: "allEnemies", shatter: 1, exploits: { buff: "chilled", value: 0.5 } },
  ],
  enrage: { at: 0.5, say: "Ysolde calls a whiteout!",
    effects: [{ type: "statMod", stat: "spd", value: 0.15 }],
    moves: [
      { name: "Whiteout", damageType: "magic", power: 45, element: "Water", target: "allEnemies", effects: [{ type: "statMod", stat: "spd", value: -0.1, duration: 2 }] },
      { name: "Frost Lance", damageType: "magic", power: 95, element: "Water", target: "enemy" },
      { name: "Deep Freeze", damageType: "magic", power: 270, element: "Water", target: "enemy", heavy: true, effects: [{ type: "buff", id: "frozen", duration: 2, unlessShielded: true }] },
      { name: "Rime Shatter", damageType: "magic", power: 60, element: "Water", target: "allEnemies", shatter: 1, exploits: { buff: "chilled", value: 0.5 } },
    ] },
};

// ---- Briar Pass Ambush (Easy): built for Polar ----
// A gang of quick bandits weak to Wind and Light, low DEF and high MDEF (physical hits land better). They attack a lot:
// every attack is a dodge and a Riposte waiting to happen, and their arrows rain on the whole party (Polar dodges those too).
// The Captain's Deadeye Shot is announced on one ally: Cut In sends it to Polar, Waltz makes it miss.
FG.enemies.briarBandit = {   // Hunters: fast knives on the most wounded ally
  name: "Briar Bandit", weaknesses: ["Wind", "Light"], habit: "hunter",
  stats: { hp: 560, atk: 150, matk: 60, def: 75, mdef: 160, spd: 120 },
  moves: [
    { name: "Shiv", damageType: "physical", power: 70, element: "Earth", target: "enemy" },
    { name: "Shiv", damageType: "physical", power: 70, element: "Earth", target: "enemy" },
    { name: "Dirty Kick", damageType: "physical", power: 55, element: "Earth", target: "enemy", effects: [{ type: "statMod", stat: "def", value: -0.25, duration: 2 }] },
  ],
};
FG.enemies.briarArcher = {   // Marksman: shoots your best damage dealer from the back line
  name: "Briar Archer", weaknesses: ["Wind", "Light"], habit: "marksman",
  stats: { hp: 480, atk: 160, matk: 60, def: 60, mdef: 150, spd: 112 },
  moves: [
    { name: "Spotting Arrow", damageType: "physical", power: 70, element: "Wind", target: "enemy", effects: [{ type: "buff", id: "spotted", duration: 2 }] },
    { name: "Arrow Rain", damageType: "physical", power: 40, element: "Wind", target: "allEnemies" },
  ],
};
// Boss: Captain Thistle. Take Aim (it takes more damage too), then Deadeye Shot. Below half HP: faster, two shots a cycle.
FG.enemies.captainThistle = {   // Marksman: Take Aim, then Deadeye Shot on your best damage dealer (Cover them, Shield them, or burst him while he aims)
  name: "Captain Thistle", title: "the Deadeye of Briar Pass", species: "Briar Captain", boss: true, weaknesses: ["Wind", "Light"], habit: "marksman", seeks: "spotted",
  trait: "Aims at the Spotted ally first, whoever that is.",
  stats: { hp: 2350, atk: 170, matk: 80, def: 140, mdef: 210, spd: 104 },
  moves: [
    { name: "Saber Slash", damageType: "physical", power: 85, element: "Earth", target: "enemy" },
    { name: "Thorn Volley", damageType: "physical", power: 45, element: "Earth", target: "allEnemies" },
    { name: "Take Aim", target: "self", effects: [{ type: "damageDealt", value: 0.4, duration: 1, to: "self" }, { type: "damageTaken", value: 0.25, duration: 1, to: "self" }] },
    { name: "Deadeye Shot", damageType: "physical", power: 250, element: "Earth", target: "enemy", heavy: true, pierce: true, exploits: { buff: "spotted", value: 0.2 } },
  ],
  enrage: { at: 0.5, say: "Captain Thistle draws a second pistol!",
    effects: [{ type: "statMod", stat: "spd", value: 0.15 }],
    moves: [
      { name: "Thorn Volley", damageType: "physical", power: 50, element: "Earth", target: "allEnemies" },
      { name: "Deadeye Shot", damageType: "physical", power: 220, element: "Earth", target: "enemy", heavy: true, pierce: true, exploits: { buff: "spotted", value: 0.2 } },
      { name: "Saber Slash", damageType: "physical", power: 90, element: "Earth", target: "enemy" },
      { name: "Deadeye Shot", damageType: "physical", power: 220, element: "Earth", target: "enemy", heavy: true, pierce: true, exploits: { buff: "spotted", value: 0.2 } },
    ] },
};

// waves: a list of waves, each a list of enemy ids: 3 at most (never more than 3 enemies on the field at once)
// background: the fight's painted battlefield (assets/stages/); backgroundPortrait: its upright version, for phones held
// upright (the portrait board); without one the landscape picture is cropped. Ready for the next fights: desert.webp (the second Medium fight),
// snowfield.webp (the Hard fight, two bosses at once). Menus keep the parchment/wood background.
// `alpha: true` marks the fights playable in the v0.1 alpha (see data/alpha.js).
FG.encounters = {
  // Alpha test fights (v0.1)
  alphaEasy: { name: "Meadow Scuffle", alpha: true, difficulty: "Easy", par: 55, scale: { hp: 0.9, atk: 1.6 }, background: "assets/stages/meadow-landscape.webp", backgroundPortrait: "assets/stages/meadow-portrait.webp", blurb: "Read the board. The Mossling and the Bolt Beetle turn on whoever hit them last; the Gale Wisp hunts your best damage dealer. Then Kragga, the Thunderhorn, a bull with a grudge: it charges whoever has hurt it most. Paw the Ground means a Stampede on that ally next, and after it the bull is Winded: strike then. A tank who out-damages the rest draws the charge.", waves: [["mossling", "boltBeetle", "galeWisp"], ["boltBeetle", "thunderhornMeadow"]] },
  alphaHard: { name: "The Void Titan", alpha: true, difficulty: "Easy", par: 70, scale: { hp: 0.85, atk: 1.55 }, background: "assets/stages/canyon-landscape.webp", backgroundPortrait: "assets/stages/canyon-portrait.webp", blurb: "Weather the siege, strike the window. The Void Spawn go for whoever carries the most buffs and Siphon strips one: spread your buffs. Nul, the Void Titan: its Crushing Blow hunts your best damage dealer; Gather Void leaves it exposed for a turn before Void Nova hits everyone. Everything here shrugs off physical hits and melts to magic.", waves: [["voidSpawn", "voidSpawn"], ["voidSpawnTide", "voidTitan", "voidSpawnGuard"]] },
  desert: { name: "Sunscorched Dunes", alpha: true, difficulty: "Easy", par: 60, scale: { hp: 0.7, atk: 1.15 }, background: "assets/stages/desert-landscape.webp", backgroundPortrait: "assets/stages/desert-portrait.webp", blurb: "Tempo and delayed damage. Dust Scorpions sting your most wounded ally with Venom that bursts later (a Shield soaks it, and it fades if the scorpion falls). Then Sahrak, the Dune Tyrant: it burrows out of reach and erupts on whoever hit it last, its Sand Scarab shields it, and the Mirage Cobra hunts your best damage dealer. Everything here is weak to Water and Light.", waves: [["dustScorpion", "dustScorpion"], ["sandScarab", "duneTyrant", "mirageCobra"]] },
  frost: { name: "Frostbite Hollow", alpha: true, difficulty: "Easy", par: 65, scale: { hp: 0.75, atk: 1.15 }, background: "assets/stages/snow-landscape.webp", backgroundPortrait: "assets/stages/snow-portrait.webp", blurb: "Many small hits, one great freeze. A pack of Frost Mites turns on whoever hits them (counters and Ripostes feast here). Then Ysolde, the Rime Matron, with two Icicle Bats that dive on your most wounded. Her Deep Freeze hits whoever carries the most buffs and freezes them unless a Shield holds; Rime Shatter, right after, deals double damage to the Frozen and breaks the ice. Shield first, cleanse in between, or protect the frozen. Everything here is weak to Fire and Dark, and magic melts Ysolde.", waves: [["frostMite", "frostMite", "frostMite"], ["icicleBat", "rimeMatron", "icicleBat"]] },
  briar: { name: "Briar Pass Ambush", alpha: true, difficulty: "Easy", par: 65, scale: { hp: 0.75, atk: 1.0 }, background: "assets/stages/forest-landscape.webp", backgroundPortrait: "assets/stages/forest-portrait.webp", blurb: "The duel. Bandits jump you on the pass: fast knives on your most wounded, archers on your best damage dealer. Captain Thistle takes aim at your top damage dealer, then fires a Deadeye Shot; while he aims he takes more damage. Everything here is weak to Wind and Light, and shrugs off magic.", waves: [["briarBandit", "briarArcher", "briarBandit"], ["briarArcher", "captainThistle", "briarBandit"]] },
  sakura: { name: "Sakura Grove", alpha: true, difficulty: "Easy", par: 65, scale: { hp: 0.75, atk: 1.05 }, background: "assets/stages/sakura-landscape.webp", backgroundPortrait: "assets/stages/sakura-portrait.webp", blurb: "The trickster's grove. Shade Wraiths drain whoever carries the most buffs and strip one. Kohana, the Petal Kitsune, weakens the whole party, bewitches your best-buffed ally, and hides behind a Mirage Veil that sends single-target hits back at you until an area attack breaks it. Her Nine-Tail Blaze feeds on vanity: every buff an ally carries makes it hit them harder. The Wraiths are weak to Light and Thunder, Kohana to Fire and Dark.", waves: [["shadeWraithGrove", "galeWisp", "shadeWraithGrove"], ["shadeWraithGrove", "petalKitsuneGrove"]] },
  volcano: { name: "Cinderfall Caldera", alpha: true, difficulty: "Easy", par: 65, scale: { hp: 0.75, atk: 1.45 }, background: "assets/stages/volcano-landscape.webp", backgroundPortrait: "assets/stages/volcano-portrait.webp", blurb: "A race against the heat. Ember Imps hunt your best damage dealer while a Stone Golem walls them off. Then Cindrax, the Magma Wyrm: every cycle it stokes the caldera, and its Heat raises its damage for good before it Erupts over everyone. Water and Earth hit its weakness and quench it: each such hit takes a Heat stack back off. Win fast, or cool it down.", waves: [["emberImpCaldera", "stoneGolemCaldera", "emberImpCaldera"], ["emberImpCaldera", "magmaWyrmCaldera"]] },
  meadow:  { name: "Meadow Skirmish", waves: [["mossling", "galeWisp"]] },
  cavern:  { name: "Crystal Cavern",  waves: [["emberImp", "stoneGolem", "boltBeetle"], ["shadeWraith", "mossling", "galeWisp"]] },
  titan:   { name: "Void Titan (old)", waves: [["voidTitan"]] },
  swarm:   { name: "Wild Swarm",      waves: [["mossling", "galeWisp", "emberImp"], ["boltBeetle", "shadeWraith"]] },
};

// ---- Sakura Grove: "the debuff war" (docs/BATTLE_DESIGN.md) ----
// Everything here weakens you, strips your buffs and hides behind blossoms. Cleanse, spread your buffs, keep re-applying them,
// and break the Mirage Veil. The Shade Wraiths are weak to Light and Thunder, the Kitsune to Fire and Dark.
FG.enemies.shadeWraithGrove = {   // Hexer: Soul Drain on whoever carries the most buffs, and it strips one
  name: "Shade Wraith", art: "shadeWraith", weaknesses: ["Light", "Thunder"], habit: "hexer",
  trait: "Its Vanity buff ends when it falls.",
  stats: { hp: 780, atk: 64, matk: 175, def: 100, mdef: 170, spd: 108 },
  moves: [
    { name: "Soul Drain", damageType: "magic", power: 95, element: "Dark", target: "enemy", effects: [{ type: "dispel", count: 1 }] },
    { name: "Wail", damageType: "magic", power: 50, element: "Dark", target: "allEnemies", effects: [{ type: "statMod", stat: "spd", value: -0.1, duration: 2 }] },
    { name: "Flattering Whisper", target: "allEnemies", effects: [{ type: "buff", id: "vanity", duration: 3 }] },
  ],
};
// The grove's guardian, a trickster (docs/BATTLE_DESIGN.md, "Boss identities"). Petal Storm weakens the party, Bewitch strips
// buffs from the most buffed, Mirage Veil sends single-target hits back at the attacker until an area hit breaks it, and
// Nine-Tail Blaze feeds on vanity: it hits harder for every buff each ally carries. Same art as Ascension's Kitsune.
FG.enemies.petalKitsuneGrove = {
  name: "Kohana", title: "Mirage of Nine Tails", species: "Petal Kitsune", boss: true, art: "petalKitsune", weaknesses: ["Fire", "Dark"], habit: "hexer",
  stats: { hp: 1800, atk: 110, matk: 175, def: 130, mdef: 170, spd: 108 },
  moves: [
    { name: "Petal Storm", damageType: "magic", power: 45, element: "Wind", target: "allEnemies", effects: [{ type: "statMod", stat: "atk", value: -0.15, duration: 2 }, { type: "statMod", stat: "matk", value: -0.15, duration: 2 }] },
    { name: "Mirage Veil", target: "self", effects: [{ type: "buff", id: "mirageVeil", duration: 2, to: "self" }] },
    { name: "Bewitch", damageType: "magic", power: 70, element: "Fire", target: "enemy", effects: [{ type: "dispel", count: 2 }] },
    { name: "Foxfire", damageType: "magic", power: 80, element: "Fire", target: "enemy" },
    { name: "Nine-Tail Blaze", damageType: "magic", power: 90, element: "Fire", target: "allEnemies", heavy: true, feedsOnBuffs: 0.25 },
  ],
};

// ---- Cinderfall Caldera: "the race against the heat" ----
// Glass-cannon Ember Imps hunt your best damage dealer, a Stone Golem walls them; the Magma Wyrm hardens its scales and the
// caldera heats up every cycle (its damage keeps rising): win fast. Everything is weak to Water and Earth.
FG.enemies.emberImpCaldera = {   // Marksman, fragile: kill it first or Cover your damage dealer
  name: "Ember Imp", art: "emberImp", weaknesses: ["Water", "Earth"], habit: "marksman", lastGasp: { stack: "heat", count: 1 },
  trait: "Last Ember: when it falls, Cindrax gains 1 stack of Heat.",
  stats: { hp: 560, atk: 75, matk: 170, def: 70, mdef: 130, spd: 110 },
  moves: [
    { name: "Flame Dart", damageType: "magic", power: 100, element: "Fire", target: "enemy" },
    { name: "Cinder Burst", damageType: "magic", power: 55, element: "Fire", target: "allEnemies" },
  ],
};
FG.enemies.stoneGolemCaldera = {   // Brawler, armored: thick DEF, thin MDEF; magic or shred to break it
  name: "Stone Golem", art: "stoneGolem", weaknesses: ["Water", "Earth"], habit: "brawler",
  stats: { hp: 1100, atk: 120, matk: 80, def: 260, mdef: 80, spd: 80 },
  moves: [
    { name: "Rock Slam", damageType: "physical", power: 110, element: "Earth", target: "enemy" },
    { name: "Bulwark", target: "self", effects: [{ type: "statMod", stat: "def", value: 0.3, duration: 2, to: "allies" }] },
    { name: "Earthshaker", damageType: "physical", power: 60, element: "Earth", target: "allEnemies" },
  ],
};
// Brawler; Stoke the Caldera raises its damage for good (a [Heat] stack each cycle): the fight is a race. Quench: a Water or
// Earth hit takes a stack back off (once per action), so its weaknesses cool it down as well as hurt it.
FG.enemies.magmaWyrmCaldera = {
  name: "Cindrax", title: "Heart of the Caldera", species: "Magma Wyrm", boss: true, art: "magmaWyrm", weaknesses: ["Water", "Earth"], habit: "brawler",
  quench: { elements: ["Water", "Earth"], stack: "heat" },
  trait: "Quench: each Water or Earth hit takes 1 stack of Heat off it, once per action.",
  stats: { hp: 2000, atk: 160, matk: 160, def: 220, mdef: 140, spd: 90 },
  moves: [
    { name: "Lava Spit", damageType: "magic", power: 85, element: "Fire", target: "enemy" },
    { name: "Molten Scales", target: "self", effects: [{ type: "statMod", stat: "def", value: 0.3, duration: 2, to: "self" }, { type: "statMod", stat: "mdef", value: 0.3, duration: 2, to: "self" }] },
    { name: "Tail Lash", damageType: "physical", power: 95, element: "Earth", target: "enemy" },
    { name: "Stoke the Caldera", target: "self", effects: [{ type: "stacks", id: "heat", count: 1 }] },
    { name: "Eruption", damageType: "magic", power: 100, element: "Fire", target: "allEnemies", heavy: true },
  ],
};

// ---- Hard tier ----
// Every alpha fight has a Hard twin, `<id>Hard` (`hardOf: <id>`), picked with the Easy / Hard switch on the fight briefing.
// Hard = the Easy fight's waves with each enemy swapped for its `<enemy>Hard` version (`enemies`: changes on top of the Easy
// enemy, with a `hardNote` shown on the briefing), a stronger `scale` (hp, atk = ATK and MATK, def = DEF and MDEF, spd) and
// its own par, blurb and extra tips. Built by FG.buildHardFights() below; scores, logs and replays treat it as its own fight.
FG.HARD_FIGHTS = {
  alphaEasy: {
    scale: { hp: 1.05, atk: 1.9, def: 1.1, spd: 1.05 }, par: 80,
    blurb: "The meadow fights back: spores that put whoever hits the Mossling to sleep, a Beetle whose Static Jolt can paralyze, a Wisp that shreds your best damage dealer's DEF, and Kragga, who enrages and Stampedes twice a cycle.",
    tips: ["Hard: Rally Hum is +40% now and lasts 3 turns. Each Beetle has to go early.", "Hard: Tattering Gale lowers DEF by 20% on whoever has dealt the most damage. Cover or Shield them.",
      "Hard: below half HP Kragga enrages: Paw the Ground and Stampede twice per cycle. Let your tank hold its grudge, or Cover whoever it holds it against, and strike while it is Winded."],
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
      thunderhornMeadow: { hardNote: "Thunderclap can paralyze; below half HP it enrages and Stampedes twice a cycle.",
        moves: [
          { name: "Horn Charge", damageType: "physical", power: 95, element: "Thunder", target: "enemy" },
          { name: "Rally Hum", target: "self", effects: [{ type: "damageDealt", value: 0.3, duration: 2, to: "allies" }] },
          { name: "Thunderclap", damageType: "magic", power: 50, element: "Thunder", target: "allEnemies", effects: [{ type: "buff", id: "paralyzed", duration: 1, chance: 20 }] },
          { name: "Paw the Ground", target: "self", effects: [{ type: "damageDealt", value: 0.3, duration: 1, to: "self" }] },
          { name: "Stampede", damageType: "physical", power: 230, element: "Thunder", target: "enemy", heavy: true, effects: [{ type: "damageTaken", value: 0.3, duration: 1, to: "self" }] },
        ],
        enrage: { at: 0.5, say: "Kragga crackles with fury!", effects: [{ type: "statMod", stat: "spd", value: 0.15 }],
          moves: [
            { name: "Paw the Ground", target: "self", effects: [{ type: "damageDealt", value: 0.3, duration: 1, to: "self" }] },
            { name: "Stampede", damageType: "physical", power: 230, element: "Thunder", target: "enemy", heavy: true, effects: [{ type: "damageTaken", value: 0.3, duration: 1, to: "self" }] },
            { name: "Horn Charge", damageType: "physical", power: 110, element: "Thunder", target: "enemy" },
            { name: "Paw the Ground", target: "self", effects: [{ type: "damageDealt", value: 0.3, duration: 1, to: "self" }] },
            { name: "Stampede", damageType: "physical", power: 230, element: "Thunder", target: "enemy", heavy: true, effects: [{ type: "damageTaken", value: 0.3, duration: 1, to: "self" }] },
            { name: "Thunderclap", damageType: "magic", power: 55, element: "Thunder", target: "allEnemies" },
          ] } },
      boltBeetle: { hardNote: "Rally Hum is stronger and longer; Static Jolt can paralyze.", moves: [
        { name: "Shock Ram", damageType: "physical", power: 80, element: "Thunder", target: "enemy" },
        { name: "Rally Hum", target: "self", effects: [{ type: "damageDealt", value: 0.4, duration: 3, to: "allies" }] },
        { name: "Static Jolt", damageType: "magic", power: 70, element: "Thunder", target: "enemy", effects: [{ type: "buff", id: "paralyzed", duration: 1, chance: 35 }] },
      ] },
    },
  },
  alphaHard: {
    scale: { hp: 1.0, atk: 2.2, def: 1.1, spd: 1.05 }, par: 100,
    blurb: "Nul wakes up properly: Siphons that weaken, a Ward that shields Nul, and below 40% HP it enrages and fires Void Nova twice a cycle.",
    tips: ["Hard: below 40% HP Nul enrages. Void Nova comes twice per cycle: keep a Brace, Unyielding or Shield ready for each.", "Hard: Void Ward also shields Nul. Kill the right Void Spawn early."],
    enemies: {
      voidSpawn: { hardNote: "Siphon also lowers ATK and MATK.", moves: [
        { name: "Siphon", damageType: "magic", power: 85, element: "Dark", target: "enemy", effects: [{ type: "dispel", count: 1 }, { type: "statMod", stat: "atk", value: -0.1, duration: 2 }, { type: "statMod", stat: "matk", value: -0.1, duration: 2 }] },
      ] },
      voidSpawnTide: { hardNote: "Lulling Siphon puts to sleep more often.", moves: [
        { name: "Siphon", damageType: "magic", power: 85, element: "Dark", target: "enemy", effects: [{ type: "dispel", count: 1 }, { type: "statMod", stat: "atk", value: -0.1, duration: 2 }, { type: "statMod", stat: "matk", value: -0.1, duration: 2 }] },
        { name: "Lulling Siphon", damageType: "magic", power: 60, element: "Dark", target: "enemy", effects: [{ type: "buff", id: "asleep", duration: 1, chance: 50 }] },
      ] },
      voidSpawnGuard: { hardNote: "Void Ward also shields Nul.", moves: [
        { name: "Siphon", damageType: "magic", power: 85, element: "Dark", target: "enemy" },
        { name: "Void Ward", target: "self", effects: [{ type: "statMod", stat: "def", value: 0.2, duration: 2, to: "allies" }, { type: "statMod", stat: "mdef", value: 0.2, duration: 2, to: "allies" }, { type: "shield", power: 75, scale: "def", to: "boss" }] },
      ] },
      voidTitan: { hardNote: "Enrages below 40% HP: faster, stronger, Void Nova twice a cycle.",
        enrage: { at: 0.4, say: "Nul is enraged!",
          effects: [{ type: "statMod", stat: "spd", value: 0.15 }, { type: "damageDealt", value: 0.15 }],
          moves: [
            { name: "Gather Void", target: "self", effects: [{ type: "damageDealt", value: 0.5, duration: 1, to: "self" }, { type: "damageTaken", value: 0.3, duration: 1, to: "self" }] },
            { name: "Void Nova", damageType: "magic", power: 80, element: "Dark", target: "allEnemies", heavy: true, choir: 0.2 },
            { name: "Crushing Blow", damageType: "physical", power: 95, element: "Dark", target: "enemy" },
            { name: "Void Nova", damageType: "magic", power: 72, element: "Dark", target: "allEnemies", heavy: true, choir: 0.2 },
          ] } },
    },
  },
  desert: {
    scale: { hp: 0.9, atk: 1.65, def: 1.1, spd: 1.05 }, par: 100,
    blurb: "The dunes at full heat: nastier Venom, a Scarab whose shield is thicker, a Cobra that bites harder out of its haze, and a Tyrant that enrages earlier.",
    tips: ["Hard: Sahrak enrages at 60% HP, and its enraged Tail Sweep leaves Venom on everyone.", "Hard: Heat Haze also makes the Cobra hit 30% harder on its next move."],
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
        enrage: { at: 0.6, say: "Sahrak is enraged!",
          effects: [{ type: "statMod", stat: "spd", value: 0.2 }, { type: "damageDealt", value: 0.15 }],
          moves: [
            { name: "Sandstorm", damageType: "magic", power: 50, element: "Earth", target: "allEnemies", effects: [{ type: "statMod", stat: "spd", value: -0.15, duration: 2 }] },
            { name: "Crushing Bite", damageType: "physical", power: 100, element: "Earth", target: "enemy" },
            { name: "Venom Sweep", damageType: "physical", power: 40, element: "Earth", target: "allEnemies", effects: [{ type: "venom", power: 90, duration: 2 }] },
            { name: "Burrow", target: "self", effects: [{ type: "burrow" }], alone: { name: "Sand Slam", damageType: "physical", power: 105, element: "Earth", target: "enemy" } },
            { name: "Eruption", damageType: "physical", power: 380, element: "Earth", target: "enemy", heavy: true, pierce: true, effects: [{ type: "detonateVenom" }] },
          ] } },
    },
  },
};
FG.HARD_FIGHTS.frost = {
  scale: { hp: 0.95, atk: 1.75, def: 1.1, spd: 1.05 }, par: 100,
  blurb: "The hollow freezes over: Mites that bite deeper, Bats whose breath slows, and a Matron who calls the whiteout earlier and freezes harder.",
  tips: ["Hard: Ysolde enrages at 60% HP, and her Deep Freeze also lowers MDEF. Provoke it onto Godking or Shield whoever it names.", "Hard: Frost Breath slows the whole party. Kill the Bats before they stack it."],
  enemies: {
    frostMite: { hardNote: "Chill Bite hits harder and chills for longer.", moves: [
      { name: "Nip", damageType: "physical", power: 65, element: "Water", target: "enemy" },
      { name: "Chill Bite", damageType: "physical", power: 60, element: "Water", target: "enemy", effects: [{ type: "buff", id: "chilled", duration: 3 }] },
    ] },
    icicleBat: { hardNote: "Frost Breath slows everyone.", moves: [
      { name: "Icicle Dive", damageType: "physical", power: 80, element: "Water", target: "enemy", effects: [{ type: "buff", id: "chilled", duration: 2 }] },
      { name: "Frost Breath", damageType: "magic", power: 35, element: "Water", target: "allEnemies", effects: [{ type: "statMod", stat: "spd", value: -0.1, duration: 2 }] },
    ] },
    rimeMatron: { hardNote: "Enrages at 60% HP; Deep Freeze also lowers MDEF.",
      enrage: { at: 0.6, say: "Ysolde calls a whiteout!",
        effects: [{ type: "statMod", stat: "spd", value: 0.15 }, { type: "damageDealt", value: 0.1 }],
        moves: [
          { name: "Whiteout", damageType: "magic", power: 50, element: "Water", target: "allEnemies", effects: [{ type: "statMod", stat: "spd", value: -0.15, duration: 2 }] },
          { name: "Frost Lance", damageType: "magic", power: 100, element: "Water", target: "enemy" },
          { name: "Deep Freeze", damageType: "magic", power: 280, element: "Water", target: "enemy", heavy: true, effects: [{ type: "buff", id: "frozen", duration: 2, unlessShielded: true }, { type: "statMod", stat: "mdef", value: -0.2, duration: 2 }] },
          { name: "Rime Shatter", damageType: "magic", power: 65, element: "Water", target: "allEnemies", shatter: 1, exploits: { buff: "chilled", value: 0.5 } },
        ] } },
  },
};
FG.HARD_FIGHTS.briar = {
  scale: { hp: 0.9, atk: 1.25, def: 1.1, spd: 1.05 }, par: 100,
  blurb: "The whole gang turns out: Bandits that kick harder, Archers whose arrows slow, and a Captain who aims longer and draws his second pistol sooner.",
  tips: ["Hard: Take Aim is +60% now. Cut In or Cover whoever Deadeye Shot names, or save Bullet Ballet's Waltz for it.", "Hard: Arrow Rain slows the whole party. The Archers are fragile: take them out early."],
  enemies: {
    briarBandit: { hardNote: "Dirty Kick hits harder.", moves: [
      { name: "Shiv", damageType: "physical", power: 75, element: "Earth", target: "enemy" },
      { name: "Shiv", damageType: "physical", power: 75, element: "Earth", target: "enemy" },
      { name: "Dirty Kick", damageType: "physical", power: 65, element: "Earth", target: "enemy", effects: [{ type: "statMod", stat: "def", value: -0.25, duration: 2 }] },
    ] },
    briarArcher: { hardNote: "Arrow Rain slows everyone.", moves: [
      { name: "Spotting Arrow", damageType: "physical", power: 75, element: "Wind", target: "enemy", effects: [{ type: "buff", id: "spotted", duration: 2 }] },
      { name: "Arrow Rain", damageType: "physical", power: 45, element: "Wind", target: "allEnemies", effects: [{ type: "statMod", stat: "spd", value: -0.1, duration: 2 }] },
    ] },
    captainThistle: { hardNote: "Take Aim is stronger; enrages at 60% HP.", moves: [
      { name: "Saber Slash", damageType: "physical", power: 90, element: "Earth", target: "enemy" },
      { name: "Thorn Volley", damageType: "physical", power: 50, element: "Earth", target: "allEnemies" },
      { name: "Take Aim", target: "self", effects: [{ type: "damageDealt", value: 0.6, duration: 1, to: "self" }, { type: "damageTaken", value: 0.25, duration: 1, to: "self" }] },
      { name: "Deadeye Shot", damageType: "physical", power: 250, element: "Earth", target: "enemy", heavy: true, pierce: true, exploits: { buff: "spotted", value: 0.2 } },
    ],
      enrage: { at: 0.6, say: "Captain Thistle draws a second pistol!",
        effects: [{ type: "statMod", stat: "spd", value: 0.2 }],
        moves: [
          { name: "Thorn Volley", damageType: "physical", power: 55, element: "Earth", target: "allEnemies" },
          { name: "Deadeye Shot", damageType: "physical", power: 230, element: "Earth", target: "enemy", heavy: true, pierce: true, exploits: { buff: "spotted", value: 0.2 } },
          { name: "Saber Slash", damageType: "physical", power: 95, element: "Earth", target: "enemy" },
          { name: "Deadeye Shot", damageType: "physical", power: 230, element: "Earth", target: "enemy", heavy: true, pierce: true, exploits: { buff: "spotted", value: 0.2 } },
        ] } },
  },
};
// ---- Chaos tier ----
// `<id>Chaos` (`hardOf: <id>`, `chaos: true`): the Hard fight (same enemies and moves) with stronger stats (`mult` multiplies
// the Hard scale) and a Chaos Orb on the boss (`orb`, see the Chaos Orb in js/engine/battle.js): a countdown of actions to its
// Cataclysm, which wipes a party that has not prepared for it (Shields, buffs, heals held back, Cover, dodges), and a crack bar
// filled by hits on the carrier's weaknesses (shatter it to Stagger the carrier).
//   multLastWave: true = `mult` only on the last wave (where the boss and its orb are); earlier waves play as on Hard
//   orb: { carrier (enemy id; default: the boss), countdown (actions), crack (share of the carrier's Max HP), crackBy (what cracks it,
//          see orbDamage in battle.js; default { weak: 1 }), crackText ("... on <carrier>", for the tooltip), cataclysm }
//   cataclysm: { name, say, moves (enemy moves, played in order), purge, sleepUnshielded }: see `cataclysm` in battle.js
// Tuned so the in-game Auto (FG.smartChoose) rarely wins on Chaos (Easy: Auto wins every time; Hard: about 60% of teams).
FG.CHAOS_FIGHTS = {
  alphaEasy: { tip: "Chaos: the orb rides Kragga in the second wave. Afflictions (Burn, Venom, Rat explosions, Dread spent) and Teamwork (hits boosted by another ally's buff or debuff) crack it fully; every other hit chips it. Thundering Herd takes 60% of everyone's Max HP and doubles every enemy's damage for 2 turns: shatter it first, or have Shields and DMG Res up.", mult: { hp: 1.4, atk: 1.25, spd: 1.05 }, multLastWave: true, par: 90,
    orb: { countdown: 16, crack: 0.15, crackBy: { families: ["afflictions", "teamwork"], fallback: 0.15 },
      cataclysm: { name: "Thundering Herd", say: "The whole meadow stampedes!",
        moves: [{ name: "Thundering Herd", damageType: "physical", maxHpShare: 0.6, element: "Thunder", target: "allEnemies", heavy: true },
          { name: "War Hum", target: "self", effects: [{ type: "damageDealt", value: 1, duration: 2, to: "allies" }] }] } } },
  alphaHard: { tip: "Chaos: Nul's orb cracks fully from Exploits (hits on a weakness, natural or implanted) and Teamwork (hits boosted by another ally's buff or debuff); other hits only chip it. Event Horizon wipes every Shield and generic buff your party has, then takes 75% of everyone's Max HP: be at full HP, keep DMG Res up, and heal right after.", mult: { hp: 1.1, atk: 1.05, spd: 1.05 }, multLastWave: true, par: 100,
    orb: { countdown: 20, crack: 0.15, crackBy: { families: ["exploits", "teamwork"], fallback: 0.15 },
      cataclysm: { name: "Event Horizon", say: "The Void swallows the light!", purge: true,
        moves: [{ name: "Event Horizon", damageType: "magic", maxHpShare: 0.75, element: "Dark", target: "allEnemies", heavy: true }] } } },
  desert: { tip: "Chaos: Sahrak's orb cracks fully from Exploits (hits on a weakness: everything here is weak to Water and Light, and an implant adds one) and Defiance (enemy attacks dodged, Covered or soaked whole by a Shield); other hits only chip it. Quicksand takes 70% of everyone's Max HP and leaves a huge Venom that bursts 2 turns later: a wipe unless you shatter the orb first. If it lands, Shield or heal before the burst, or kill Sahrak (its Venom fades with it).", mult: { hp: 1.05, atk: 1.15, spd: 1.05 }, multLastWave: true, par: 100,
    orb: { countdown: 20, crack: 0.14, crackBy: { families: ["exploits", "defiance"], fallback: 0.15, deny: 0.1 },
      cataclysm: { name: "Quicksand", say: "The dunes swallow everything!",
        moves: [{ name: "Quicksand", damageType: "physical", maxHpShare: 0.7, element: "Earth", target: "allEnemies", heavy: true, effects: [{ type: "venom", power: 300, duration: 2, replace: true }] }] } } },
  frost: { tip: "Chaos: Ysolde's orb cracks fully from Afflictions (Burn, Venom, Rat explosions, Dread spent) and Reactions (counters, follow-ups, Ripostes, Pyre Ward flares); other hits only chip it. Absolute Zero takes 70% of everyone's Max HP, and anyone without a Shield up is Frozen: shatter it, or Shield the party before it lands.", mult: { hp: 1.1, atk: 1.1, spd: 1.05 }, multLastWave: true, par: 100,
    orb: { countdown: 20, crack: 0.15, crackBy: { families: ["afflictions", "reactions"], fallback: 0.15 },
      cataclysm: { name: "Absolute Zero", say: "Everything freezes!", sleepUnshielded: true,
        moves: [{ name: "Absolute Zero", damageType: "magic", maxHpShare: 0.7, element: "Water", target: "allEnemies", heavy: true }] } } },
  briar: { tip: "Chaos: the Captain's orb cracks fully from Defiance (an attack dodged, taken by a Cover or Cut In, or soaked whole by a Shield: a share of the bar each) and Reactions (counters, follow-ups, Ripostes, Pyre Ward flares); other hits only chip it. Execution fires two shots of 130% Max HP at your two lowest-HP allies: shatter it, or have Cut In, Cover, Waltz or big Shields ready.", mult: { hp: 1.05, atk: 1.05, spd: 1.05 }, multLastWave: true, par: 100,
    orb: { countdown: 20, crack: 0.15, crackBy: { families: ["defiance", "reactions"], fallback: 0.15, deny: 0.08 },
      cataclysm: { name: "Execution", say: "Captain Thistle: \"Line them up!\"",
        moves: [{ name: "Execution", damageType: "physical", maxHpShare: 1.3, element: "Earth", target: "lowest", count: 2, heavy: true }] } } },
};
FG.CHAOS_TIP = "Chaos: stronger enemies, and a Chaos Orb on the boss. Every action counts it down; at 0 the boss unleashes its Cataclysm, which all but wipes your party. Each orb cracks fully from two kinds of hits (see below) and only a little from the rest, so bring characters who land them: shatter it and the carrier is Staggered (loses its turn, takes 30% more damage) and the count starts over.";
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
    // multLastWave: the stronger stats only on the last wave (the orb's), earlier waves as on Hard
    const waveScale = c.multLastWave ? hard.waves.map((w, i) => (i === hard.waves.length - 1 ? scale : hard.scale)) : undefined;
    FG.encounters[`${id}Chaos`] = { ...hard, chaos: true, difficulty: "Chaos", par: c.par, scale, ...(waveScale && { waveScale }), orb: c.orb, hardTips: [FG.CHAOS_TIP, ...(c.tip ? [c.tip] : []), ...hard.hardTips] };
  }
};
FG.HARD_FIGHTS.sakura = {
  scale: { hp: 0.85, atk: 1.6, def: 1.1, spd: 1.05 }, par: 100,
  blurb: "The grove turns on you: Wails that slow, Bewitch that strips more, and below half HP Kohana blazes twice a cycle.",
  tips: ["Hard: below half HP Kohana enrages: Nine-Tail Blaze twice a cycle, behind a fresh Mirage Veil. Spread buffs thin, Shield instead (a Shield is not a buff), and break the Veil with an area attack.",
    "Hard: Bewitch strips three buffs. Spread your buffs over the party instead of stacking them on your carry."],
  enemies: {
    shadeWraithGrove: { hardNote: "Wail slows harder and lowers MDEF.", moves: [
      { name: "Soul Drain", damageType: "magic", power: 100, element: "Dark", target: "enemy", effects: [{ type: "dispel", count: 1 }] },
      { name: "Wail", damageType: "magic", power: 55, element: "Dark", target: "allEnemies", effects: [{ type: "statMod", stat: "spd", value: -0.15, duration: 2 }, { type: "statMod", stat: "mdef", value: -0.15, duration: 2 }] },
      { name: "Flattering Whisper", target: "allEnemies", effects: [{ type: "buff", id: "vanity", duration: 3 }] },
    ] },
    petalKitsuneGrove: { hardNote: "Bewitch strips three buffs, the Blaze feeds harder; enrages below half HP and blazes twice a cycle.",
      moves: [
        { name: "Petal Storm", damageType: "magic", power: 50, element: "Wind", target: "allEnemies", effects: [{ type: "statMod", stat: "atk", value: -0.2, duration: 2 }, { type: "statMod", stat: "matk", value: -0.2, duration: 2 }] },
        { name: "Mirage Veil", target: "self", effects: [{ type: "buff", id: "mirageVeil", duration: 2, to: "self" }] },
        { name: "Bewitch", damageType: "magic", power: 75, element: "Fire", target: "enemy", effects: [{ type: "dispel", count: 3 }] },
        { name: "Foxfire", damageType: "magic", power: 90, element: "Fire", target: "enemy" },
        { name: "Nine-Tail Blaze", damageType: "magic", power: 120, element: "Fire", target: "allEnemies", heavy: true, feedsOnBuffs: 0.3 },
      ],
      enrage: { at: 0.5, say: "Kohana's tails blaze!", effects: [{ type: "statMod", stat: "spd", value: 0.15 }],
        moves: [
          { name: "Mirage Veil", target: "self", effects: [{ type: "buff", id: "mirageVeil", duration: 2, to: "self" }] },
          { name: "Nine-Tail Blaze", damageType: "magic", power: 120, element: "Fire", target: "allEnemies", heavy: true, feedsOnBuffs: 0.3 },
          { name: "Bewitch", damageType: "magic", power: 75, element: "Fire", target: "enemy", effects: [{ type: "dispel", count: 3 }] },
          { name: "Petal Storm", damageType: "magic", power: 55, element: "Wind", target: "allEnemies", effects: [{ type: "statMod", stat: "atk", value: -0.2, duration: 2 }, { type: "statMod", stat: "matk", value: -0.2, duration: 2 }] },
          { name: "Nine-Tail Blaze", damageType: "magic", power: 120, element: "Fire", target: "allEnemies", heavy: true, feedsOnBuffs: 0.3 },
        ] } },
  },
};
FG.HARD_FIGHTS.volcano = {
  scale: { hp: 0.95, atk: 1.75, def: 1.1, spd: 1.05 }, par: 100,
  blurb: "The caldera boils: Imps that burst harder, a Golem that hardens the whole line, and below half HP Cindrax stokes and erupts twice a cycle.",
  tips: ["Hard: below half HP Cindrax enrages: Stoke and Eruption twice a cycle, and its Heat keeps rising. Bring burst, or the race is lost.",
    "Hard: Bulwark raises every enemy's DEF. Magic, shred (Marked, Fired Up) or Water and Earth weaknesses cut through."],
  enemies: {
    magmaWyrmCaldera: { hardNote: "Enrages below half HP: stokes and erupts twice a cycle.",
      moves: [
        { name: "Lava Spit", damageType: "magic", power: 90, element: "Fire", target: "enemy" },
        { name: "Molten Scales", target: "self", effects: [{ type: "statMod", stat: "def", value: 0.4, duration: 2, to: "self" }, { type: "statMod", stat: "mdef", value: 0.4, duration: 2, to: "self" }] },
        { name: "Tail Lash", damageType: "physical", power: 100, element: "Earth", target: "enemy" },
        { name: "Stoke the Caldera", target: "self", effects: [{ type: "stacks", id: "heat", count: 1 }] },
        { name: "Eruption", damageType: "magic", power: 150, element: "Fire", target: "allEnemies", heavy: true },
      ],
      enrage: { at: 0.5, say: "The caldera roars!", effects: [{ type: "statMod", stat: "spd", value: 0.15 }],
        moves: [
          { name: "Stoke the Caldera", target: "self", effects: [{ type: "stacks", id: "heat", count: 1 }] },
          { name: "Eruption", damageType: "magic", power: 150, element: "Fire", target: "allEnemies", heavy: true },
          { name: "Tail Lash", damageType: "physical", power: 110, element: "Earth", target: "enemy" },
          { name: "Stoke the Caldera", target: "self", effects: [{ type: "stacks", id: "heat", count: 1 }] },
          { name: "Eruption", damageType: "magic", power: 150, element: "Fire", target: "allEnemies", heavy: true },
          { name: "Lava Spit", damageType: "magic", power: 95, element: "Fire", target: "enemy" },
        ] } },
    emberImpCaldera: { hardNote: "Cinder Burst hits harder.", moves: [
      { name: "Flame Dart", damageType: "magic", power: 105, element: "Fire", target: "enemy" },
      { name: "Cinder Burst", damageType: "magic", power: 65, element: "Fire", target: "allEnemies" },
    ] },
  },
};
FG.CHAOS_FIGHTS.sakura = { tip: "Chaos: Kohana's orb cracks fully from Afflictions (Burn, Venom, Rat explosions, Dread spent) and Defiance (enemy attacks dodged, Covered or soaked whole by a Shield); other hits only chip it. Thousand Petals wipes every Shield and generic buff, takes 60% of everyone's Max HP and cuts ATK and MATK by 30%: shatter it, or be at full HP and cleanse right after.", mult: { hp: 1.15, atk: 1.35, spd: 1.05 }, multLastWave: true, par: 100,
  orb: { countdown: 17, crack: 0.15, crackBy: { families: ["afflictions", "defiance"], fallback: 0.15, deny: 0.08 },
    cataclysm: { name: "Thousand Petals", say: "The whole grove blooms at once!", purge: true,
      moves: [{ name: "Thousand Petals", damageType: "magic", maxHpShare: 0.6, element: "Wind", target: "allEnemies", heavy: true, effects: [{ type: "statMod", stat: "atk", value: -0.3, duration: 2 }, { type: "statMod", stat: "matk", value: -0.3, duration: 2 }] }] } } };
FG.CHAOS_FIGHTS.volcano = { tip: "Chaos: Cindrax's orb cracks fully from Exploits (hits on a weakness: Water and Earth here, or an implant) and Reactions (counters, follow-ups, Ripostes, Pyre Ward flares); other hits only chip it. Caldera Burst takes 70% of everyone's Max HP and gives Cindrax 2 Heat: shatter it, or have Shields and DMG Res up.", mult: { hp: 1.1, atk: 1.2, spd: 1.05 }, multLastWave: true, par: 100,
  orb: { countdown: 20, crack: 0.15, crackBy: { families: ["exploits", "reactions"], fallback: 0.15 },
    cataclysm: { name: "Caldera Burst", say: "The caldera bursts!",
      moves: [{ name: "Caldera Burst", damageType: "magic", maxHpShare: 0.7, element: "Fire", target: "allEnemies", heavy: true },
        { name: "Stoke the Caldera", target: "self", effects: [{ type: "stacks", id: "heat", count: 2 }] }] } } };
FG.buildHardFights();

// Briefing on the fight screen: tips (how to win) and a recommended team (names from FG.characters, with why).
// The picks come from simulating every 3-character team on each fight (a tank, Knotanother or Soloko, is close to required;
// supports need a damage dealer to boost).
FG.ENCOUNTER_GUIDE = {
  alphaEasy: {
    tips: [
      "Watch who each monster aims at: the Mossling and the Bolt Beetle turn on whoever hit them last (a tank who hits them draws them), and the Gale Wisp hunts whoever has dealt the most damage. Kill the Wisp early, or Cover your damage dealer.",
      "Bolt Beetle's Rally Hum powers up the others: take it down early. Mossling's Drowsy Spores can put its attacker to sleep; any hit (not Burn or Venom) wakes them up.",
      "Kragga holds a grudge: it charges whoever has dealt it the most damage. Paw the Ground means a Stampede on that ally next (red). Let a tank deal the most damage to it, or Cover, Shield or brace whoever it names.",
      "Damage dealt to the Bolt Beetle beside it counts toward Kragga's grudge too: let your tank break the Beetle and the Stampede goes to them.",
      "After the Stampede it is Winded: it takes 30% more damage until its next turn. That is your burst window.",
    ],
    team: [
      { name: "Jello", why: "Rats in the middle hit every monster, and their Light hits the Beetles' and Kragga's weakness." },
      { name: "Knotanother", why: "The Brawlers come to whoever hits them: his counters punish them, and Cover keeps the Wisp off your damage dealer." },
      { name: "Erlyn", why: "Heals and DMG Res carry the party through two waves and the Stampede." },
    ],
  },
  alphaHard: {
    tips: [
      "Read Nul's intent. Gather Void means it takes +30% damage until its next turn: spend your burst and ultimates then.",
      "Void Nova comes right after Gather Void and hits everyone hard. Its intent turns red and shows how much HP it will take: Brace or Shield before it lands.",
      "Every Void Spawn still standing makes Void Nova hit 20% harder: thin them out before Nul Gathers Void.",
      "The left Void Spawn can put allies to sleep, and the right one hardens the others' DEF and MDEF. Clear them early if Nul is not exposed.",
      "Everything here has thick DEF and thin MDEF: magic hits much harder than physical. Nul is weak to Earth and Fire, the Void Spawn to Fire (and Wind or Thunder). Nothing is weak to Light or Water, unless Mlem implants it.",
    ],
    team: [
      { name: "Jello", why: "Light magic goes straight through the Void's thin MDEF. Save his burst for when Nul Gathers Void." },
      { name: "Mlem", why: "His implant gives Nul a Light weakness for Jello, and his Cosmic hits count against it too." },
      { name: "Erlyn", why: "Wildflower Meadow and Gentle Breeze carry the team through Void Nova. (Knot or Soloko work too.)" },
    ],
  },
  desert: {
    tips: [
      "Venom does nothing at first and bursts 2 turns later. Kill the scorpion that stung you and the Venom fades; a Shield soaks the burst.",
      "When Sahrak burrows, you cannot touch it. Hit the others, and protect whoever its Eruption names: it is the biggest hit of the fight, and it pierces Shields. The red intent shows how much of their HP it will take, and their card glows red. Cover them, raise their DMG Res or DEF, or heal them first.",
      "Mirage Cobra's Heat Haze halves the damage it takes until its next turn. Hit something else then.",
      "Eruption sets off any Venom on its target at once. Sahrak erupts on whoever hit it last, so keep the poisoned ally off it, or kill the Cobra and its Venom fades.",
      "Sand Scarab keeps shielding Sahrak. Kill it first, or burst through the shield.",
      "Below half HP Sahrak gets enraged: faster and harder hitting, with a Sandstorm that hits everyone. Keep your ultimates for that phase.",
      "Everything here is weak to Water and Light, and hits mostly with Earth (Mlem is weak to Earth).",
    ],
    team: [
      { name: "DRLa", why: "Water hits every enemy's weakness." },
      { name: "Oarebt", why: "Pep Talk and Baton Pass on DRLa: kill the scorpions before their Venom bursts." },
      { name: "Soloko", why: "His Shields soak the Venom bursts. (The Eruption pierces Shields: Knotanother's Cover takes it.)" },
    ],
  },
  frost: {
    tips: [
      "Lots of small hits and frost on the whole party: every HP your team loses fills Saffra's [Pyre], and every enemy that hits Godking gains [Dread].",
      "Three Frost Mites in a row: Flare in the middle hits them all, and so does Ashfall at full [Pyre].",
      "Ysolde's Deep Freeze is the big hit (red intent), and it Freezes its target unless a Shield holds: Frozen allies lose their turns. It is magic: Provoke her onto Godking (high MDEF), or Shield whoever it names.",
      "Rime Shatter comes right after: it hits everyone and deals double damage to the Frozen, breaking the ice. Cleanse the Frozen ally first (Erlyn's Gentle Breeze), or heal them up.",
      "The Bats and the Mites leave allies Chilled: Rime Shatter deals 50% more to them. Cleanse it, or bring down whoever chilled them and it ends.",
      "Below half HP she calls a whiteout: a bigger frost on everyone, and Deep Freeze then Rime Shatter every cycle.",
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
      "The Bandits stab your most wounded ally and the Archers shoot your best damage dealer: keep HP even, and Cover or Shield your carry. Every attack on Polar is a chance to dodge, build [Flourish] and Riposte.",
      "Arrow Rain and Thorn Volley hit everyone (Polar dodges those at half his chance). Bullet Ballet's [Waltz] makes the next attack on each ally miss.",
      "Captain Thistle takes aim at your best damage dealer, then fires Deadeye Shot (red). Nobody can dodge it, not even Polar, and it pierces Shields: Cover, [Waltz] or DMG Res answer it. While he aims he takes more damage: hit him then.",
      "The Archer's Spotting Arrow marks an ally, and the Captain aims there instead, 20% harder. Cover the arrow and your tank is the one Spotted; dodge it, cleanse it, or take the Archer down.",
      "Dirty Kick lowers DEF by 25%: tanks who rely on DEF feel it.",
      "Everything here is weak to Wind and Light, with low DEF and high MDEF: physical hits land much better than magic.",
    ],
    team: [
      { name: "Polar", why: "Endless small attacks to dodge and Riposte, and Waltz for the Deadeye Shot." },
      { name: "DRLa", why: "The physical damage the bandits' low DEF wants." },
      { name: "Knotanother", why: "Cover takes the Deadeye Shot, which pierces Shields, and every hit on him is a counter." },
    ],
  },
  sakura: {
    tips: [
      "The Shade Wraiths and Kohana go after whoever carries the most buffs, and strip them. Spread buffs over the party, and re-apply them after a Bewitch.",
      "Petal Storm lowers everyone's ATK and MATK: a cleanse (Erlyn's Gentle Breeze) gives your damage back.",
      "Nine-Tail Blaze feeds on vanity: it deals 25% more to an ally for every buff they carry. Spread buffs out, and lean on Shields, which are not buffs.",
      "Flattering Whisper is a gift with a price: DMG +10% for your whole party, and one more buff to feed the Blaze. Enjoy it, then bring the Wraith down before the Blaze and it fades.",
      "Mirage Veil sends half of every single-target hit back at the attacker (it cannot knock them out). An area attack breaks it: Flare, Ashfall, Rats or Jackpot, then strike. Burn and Venom pass through it.",
    ],
    team: [
      { name: "Erlyn", why: "Cleanses Petal Storm and heals through Nine-Tail Blaze." },
      { name: "Soloko", why: "Thunder hits the Wraiths' weakness, and Shields are not buffs a Bewitch can strip." },
      { name: "Saffra", why: "Fire on Kohana's weakness; Flare breaks the Mirage Veil and Burn ignores it." },
    ],
  },
  volcano: {
    tips: [
      "The caldera heats up: every Stoke gives Cindrax a stack of [Heat] (+15% damage each, for good). The longer the fight, the harder it hits: bring damage.",
      "Quench it: every Water or Earth hit takes one [Heat] stack back off (once per action). Hitting its weakness both hurts it and cools it down.",
      "When the Ember Imp beside Cindrax falls, Cindrax gains a stack of [Heat]. Kill it when you have a Water or Earth hit ready to take the stack back off.",
      "Ember Imps hunt your best damage dealer and die fast: in the first wave kill them first, or Cover your carry. The Stone Golem's Bulwark hardens everyone's DEF: magic and shred go through.",
      "Everything here is weak to Water and Earth: DRLa and Knotanother hit every weakness.",
    ],
    team: [
      { name: "DRLa", why: "Water burst on every weakness, and Marked shreds the Golem and Cindrax." },
      { name: "Knotanother", why: "Earth on every weakness; the Brawlers come to him and his counters feed on it." },
      { name: "Oarebt", why: "Baton Pass gives DRLa or Knotanother extra turns: more quenching hits before the Heat builds." },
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
