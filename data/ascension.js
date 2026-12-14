// Ascension (docs/ASCENSION.md): a journey up the mountain, act by act, on a branching map like a roguelike's.
// Everything here is Ascension-only: the normal fights and the Gauntlet never read this file.
// The engine side is js/engine/ascension.js (it runs its fights as Gauntlet rounds, so the Gauntlet's perks work as they are).

// ---- placeholder bosses for the biomes that have none yet (their real designs come later) ----
FG.enemies.thunderhorn = {
  name: "Kragga", title: "the Grudge-Bull", species: "Thunderhorn", boss: true, weaknesses: ["Light", "Fire"],
  stats: { hp: 1900, atk: 150, matk: 120, def: 190, mdef: 100, spd: 96 },
  // the Meadow's old king beetle: rallies the meadow, charges, and claps thunder over everyone
  moves: [
    { name: "Horn Charge", damageType: "physical", power: 95, element: "Thunder", target: "enemy" },
    { name: "Rally Hum", target: "self", effects: [{ type: "damageDealt", value: 0.3, duration: 2, to: "allies" }] },
    { name: "Thunderclap", damageType: "magic", power: 55, element: "Thunder", target: "allEnemies" },
  ],
  enrage: { at: 0.5, say: "Kragga crackles with fury!",
    effects: [{ type: "statMod", stat: "spd", value: 0.15 }, { type: "damageDealt", value: 0.15 }],
    moves: [
      { name: "Thunderclap", damageType: "magic", power: 60, element: "Thunder", target: "allEnemies" },
      { name: "Horn Charge", damageType: "physical", power: 110, element: "Thunder", target: "enemy" },
      { name: "Stampede", damageType: "physical", power: 200, element: "Thunder", target: "enemy", heavy: true },
    ] },
};
FG.enemies.petalKitsune = {
  name: "Kohana", title: "Mirage of Nine Tails", species: "Petal Kitsune", boss: true, weaknesses: ["Fire", "Dark"],
  stats: { hp: 1750, atk: 110, matk: 175, def: 130, mdef: 170, spd: 112 },
  // the Grove's guardian: a storm of petals that weakens, foxfire, and a veil of blossoms that shields it
  moves: [
    { name: "Petal Storm", damageType: "magic", power: 45, element: "Wind", target: "allEnemies", effects: [{ type: "statMod", stat: "atk", value: -0.15, duration: 2 }, { type: "statMod", stat: "matk", value: -0.15, duration: 2 }] },
    { name: "Foxfire", damageType: "magic", power: 110, element: "Fire", target: "enemy" },
    { name: "Blossom Veil", target: "self", effects: [{ type: "shield", power: 120, scale: "matk" }] },
  ],
  enrage: { at: 0.5, say: "Kohana's tails blaze!",
    effects: [{ type: "statMod", stat: "spd", value: 0.2 }],
    moves: [
      { name: "Foxfire", damageType: "magic", power: 120, element: "Fire", target: "enemy" },
      { name: "Petal Storm", damageType: "magic", power: 50, element: "Wind", target: "allEnemies", effects: [{ type: "statMod", stat: "atk", value: -0.15, duration: 2 }, { type: "statMod", stat: "matk", value: -0.15, duration: 2 }] },
      { name: "Nine-Tail Blaze", damageType: "magic", power: 230, element: "Fire", target: "enemy", heavy: true },
    ] },
};
FG.enemies.magmaWyrm = {
  name: "Cindrax", title: "Heart of the Caldera", species: "Magma Wyrm", boss: true, weaknesses: ["Water", "Earth"],
  stats: { hp: 2100, atk: 170, matk: 160, def: 220, mdef: 140, spd: 92 },
  // the Caldera's wyrm: spits lava that burns, hardens its scales, and erupts
  moves: [
    { name: "Lava Spit", damageType: "magic", power: 80, element: "Fire", target: "enemy", effects: [{ type: "buff", id: "burn", duration: 2 }] },
    { name: "Molten Scales", target: "self", effects: [{ type: "statMod", stat: "def", value: 0.3, duration: 2, to: "self" }] },
    { name: "Tail Lash", damageType: "physical", power: 100, element: "Fire", target: "enemy" },
    { name: "Eruption", damageType: "magic", power: 70, element: "Fire", target: "allEnemies", heavy: true },
  ],
  enrage: { at: 0.5, say: "Cindrax boils over!",
    effects: [{ type: "statMod", stat: "spd", value: 0.15 }, { type: "damageDealt", value: 0.15 }],
    moves: [
      { name: "Eruption", damageType: "magic", power: 75, element: "Fire", target: "allEnemies", heavy: true },
      { name: "Lava Spit", damageType: "magic", power: 90, element: "Fire", target: "enemy", effects: [{ type: "buff", id: "burn", duration: 2 }] },
      { name: "Tail Lash", damageType: "physical", power: 115, element: "Fire", target: "enemy" },
    ] },
};

FG.ASCENSION = {
  // `bg`: the biome's scenery (side view). `stage`: its battlefield seen from above (assets/stages/<stage>-landscape.webp and
// -portrait.webp): the act map's ground and the background of its fights. A biome without one uses its scenery for both.
// ---- the mountain: one biome per act, bottom to top. Acts 2 and 4 are a fork: the party picks a side on the world map. ----
  biomes: {
    meadow:  { name: "Sunlit Meadow",      bg: "assets/ascension/bg-meadow.webp", stage: "meadow",  enemies: ["mossling", "galeWisp", "boltBeetle", "emberImp"], boss: "thunderhorn",
      intro: "The path starts in the long grass. Somewhere above the clouds is the Peak." },
    forest:  { name: "Elderwood",          bg: "assets/ascension/bg-forest.webp", stage: "forest",  enemies: ["briarBandit", "briarArcher", "mossling", "shadeWraith"], boss: "captainThistle",
      intro: "Old trees, older paths. Bandits know these woods better than you do." },
    canyon:  { name: "Emberleaf Canyon",   bg: "assets/ascension/bg-canyon.webp", stage: "canyon",  enemies: ["stoneGolem", "galeWisp", "voidSpawn", "voidSpawnGuard"], boss: "voidTitan",
      intro: "Red leaves and red stone. Something deep in the canyon is breathing." },
    sakura:  { name: "Sakura Grove",       bg: "assets/ascension/bg-sakura.webp", stage: "sakura",  enemies: ["shadeWraith", "voidSpawnTide", "galeWisp", "mossling"], boss: "petalKitsune", mult: { hp: 0.92 },
      intro: "Both paths meet under the blossoms. It is quiet here. Too quiet." },
    desert:  { name: "Sunscorched Dunes",  bg: "assets/ascension/bg-desert.webp", stage: "desert",  enemies: ["dustScorpion", "sandScarab", "mirageCobra"], boss: "duneTyrant",
      intro: "Ruins half-buried in the sand, and something burrowing under it." },
    volcano: { name: "Cinderfall Caldera", bg: "assets/ascension/bg-volcano.webp", stage: "volcano", enemies: ["emberImp", "stoneGolem", "mirageCobra"], boss: "magmaWyrm",
      intro: "The ground is warm and getting warmer." },
    peak:    { name: "Frostfang Peak",     bg: "assets/ascension/bg-peak.webp", stage: "snow",    enemies: ["frostMite", "icicleBat", "frostMite", "icicleBat"], boss: "rimeMatron", mult: { hp: 1.4, atk: 1.25 },   // small enemies: they need the push
      intro: "Above the clouds, the wind bites. Ysolde waits at the summit." },
  },
  // each act: the biomes it can be (two = a fork, chosen on the world map)
  route: [["meadow"], ["forest", "canyon"], ["sakura"], ["volcano", "desert"], ["peak"]],
  worldMap: "assets/ascension/world-map.webp",
  // where each biome sits on the world map art (% of its width / height), for the party's marker
  mapSpots: { meadow: [45, 84], forest: [17, 58], canyon: [80, 58], sakura: [54, 48], volcano: [24, 27], desert: [82, 33], peak: [55, 9] },

  // ---- an act's map: `floors` rows of nodes (bottom to top), up to `lanes` wide, then the boss ----
  floors: 7,
  lanes: 4,
  paths: 5,   // how many paths are drawn from the bottom up (where they meet, they share a node)
  // node types: battle, elite, campfire, treasure, mystery (a story event), merchant, shrine, boss
  nodeRules: {
    firstFloor: "battle",      // the act always opens with a fight
    lastFloor: "campfire",     // and rests before the boss
    treasureFloor: 3,          // the middle floor (0-based) is all treasure
    eliteFrom: 2,              // no elite on the first two floors
    weights: { battle: 42, elite: 12, campfire: 11, mystery: 20, merchant: 9, shrine: 6 },
    notFirstTwo: ["merchant", "shrine"],   // not on the first two floors (nothing to spend yet)
    noRepeat: ["elite", "campfire", "merchant", "shrine"],   // never twice in a row on a path
  },

  // ---- difficulty: a level from 1 (the first fight) to about 10 (the summit), read off the Gauntlet's round table
  // (FG.ENDLESS.roundTable, which already ramps from a stroll to very hard). Fights with fewer allies are a little softer.
  levelPerAct: 2.3,
  levelPerFloor: 0.28,
  // a biome's `mult` (hp / atk / def / spd) evens out how strong its enemies are to begin with
  partySize: { 1: 0.6, 2: 0.78, 3: 1 },   // enemy HP and ATK multiplier by how many allies you have
  fight: {
    battle: { enemies: [3, 3], queueExtra: [0, 1] },   // on the field, and how many more drop in
    elite:  { enemies: [3, 3], queueExtra: [1, 2], stats: { hp: 1.35, atk: 1.15, def: 1.05 } },
    boss:   { escorts: 2, stats: { hp: 1.25 } },
  },
  // the final boss has a Chaos Orb (see the Chaos tier), softened, and any party can crack it (the run's party is random)
  finalOrb: { countdown: 18, crack: 0.15, crackBy: { weak: 1, dot: 1, reaction: 1 }, crackText: "weakness hits, Burn and Venom ticks, counters and follow-ups on",
    cataclysm: { name: "Absolute Zero", say: "The summit freezes over!", sleepUnshielded: true,
      moves: [{ name: "Absolute Zero", damageType: "magic", maxHpShare: 0.55, element: "Water", target: "allEnemies", heavy: true }] } },

  // ---- rewards and rests ----
  // gold for a won fight (a range, plus perAct for each act already climbed); a treasure chest holds some too
  gold: { battle: [11, 17], elite: [28, 36], boss: [60, 70], perAct: 3, treasure: [18, 26], start: 0 },
  // the merchant: 3 perks for sale (the rarity of each slot rolled from these odds), and services
  merchant: {
    slots: [{ bronze: 60, silver: 40 }, { silver: 65, gold: 35 }, { gold: 80, prismatic: 20 }],
    prices: { bronze: 45, silver: 70, gold: 110, prismatic: 170 },
    mend: { share: 0.3, price: 35 },     // every standing ally heals this share of Max HP (once per visit)
    revive: { share: 0.5, price: 50 },   // one fallen ally back up with this share (per ally)
    hire: { price: 80 },                 // a recruit offer (once per visit, while the roster has room)
  },
  shrineOffers: 3,   // how many offerings a shrine shows (from FG.ASCENSION_SHRINE, data/ascension-events.js)
  // the rarity of a pick, by node (like FG.ENDLESS.tierChances, but by where you are rather than the round)
  tierChances: {
    battle:   [{ bronze: 75, silver: 22, gold: 3 }, { bronze: 55, silver: 35, gold: 10 }, { bronze: 40, silver: 40, gold: 20 }, { bronze: 30, silver: 40, gold: 30 }, { bronze: 20, silver: 40, gold: 40 }],
    elite:    [{ gold: 85, prismatic: 15 }],
    treasure: [{ silver: 60, gold: 35, prismatic: 5 }],
  },
  campfire: { heal: 0.35, revive: 0.5 },
  afterBossHeal: 0.25,   // leaving an act: every standing ally heals this share of Max HP
  recruitOffer: 3,       // companions offered at the start and after Act 1
  recruitAfterActs: [0], // after which acts (0-based) a recruit scene comes (the start is always one)
};
