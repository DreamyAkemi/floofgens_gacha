// Character roster. Edit stats, lore and kits here.
//
// Fields:
//   name, image, rarity (SSR|SR|R), element, role  -> must match data/constants.js
//   weakness             the one element this character takes x1.25 damage from (never Cosmic, never their own)
//   limited  (optional)  true shows a LIMITED tag
//   lore                 short description shown at the top of the profile
//   basic, ultimate, passive   an ability object, or null if not designed yet
//   moves                array of ability objects (planned: 2 per character)
//
// Ability object: { "name": "", "description": "", "cost": 0 }
//   cost = skill points spent (moves only). Basic attacks gain +1 point, ultimates cost none.
FG.characters = [
  {
    "name": "Bob",
    "image": "assets/portraits/bob.webp",
    "rarity": "SR",
    "element": "Earth",
    "role": "Support",
    "weakness": "Thunder",
    "lore": "",
    "basic": null,
    "moves": [],
    "ultimate": null,
    "passive": null
  },
  {
    "name": "Chilly",
    "image": "assets/portraits/chilly.webp",
    "rarity": "SR",
    "element": "Fire",
    "role": "Saboteur",
    "weakness": "Earth",
    "lore": "",
    "basic": null,
    "moves": [],
    "ultimate": null,
    "passive": null
  },
  {
    "name": "DRLa",
    "image": "assets/portraits/drla.webp",
    "rarity": "SSR",
    "element": "Water",
    "role": "Fighter",
    "weakness": "Thunder",
    "lore": "",
    "stats": { "hp": 900, "atk": 125, "matk": 45, "def": 65, "mdef": 45, "spd": 104 },
    "basic": {
      "name": "Lazy Jab",
      "vfx": "drlaJab",
      "description": "Jabs one enemy with the butt of the halberd, dealing (33% ATK, Single) Water Physical damage.",
      "damageType": "physical",
      "power": 33,
      "target": "enemy",
      "spGain": 1
    },
    "moves": [
      {
        "name": "Eyes on You",
        "vfx": "drlaMark",
        "description": "Stabs one enemy, dealing (44% ATK, Single) Water Physical damage. Inflicts [Marked] on the target. Only one enemy can be [Marked] at a time: marking another one moves it.",
        "damageType": "physical",
        "power": 44,
        "target": "enemy",
        "cost": 1,
        "effects": [{ "type": "buff", "id": "marked", "duration": 3 }]
      },
      {
        "name": "Undertow",
        "vfx": "drlaUndertow",
        "description": "Hooks one enemy with the halberd, dealing (88% ATK, Single) Water Physical damage. Inflicts [Soaked] on the target and gains [Riptide].",
        "damageType": "physical",
        "power": 88,
        "target": "enemy",
        "cost": 2,
        "effects": [{ "type": "buff", "id": "soaked", "duration": 3 }, { "type": "buff", "id": "riptide", "duration": 3, "to": "self" }]
      }
    ],
    "ultimate": {
      "name": "Monsoon Reap",
      "vfx": "drlaMonsoon",
      "description": "Sweeps the halberd around, dealing (154% ATK, Blast) Water Physical damage to the target and adjacent targets. Inflicts [Marked] on the main target. Sets [Tidal Charge] to 3 stacks.",
      "damageType": "physical",
      "power": 154,
      "aoe": "blast",
      "target": "enemy",
      "energyCost": 100,
      "effects": [{ "type": "buff", "id": "marked", "duration": 3, "to": "target" }, { "type": "setCharge", "id": "tidalCharge", "count": 3, "to": "self" }]
    },
    "passive": {
      "name": "Wait For It",
      "description": "Each wave starts with [Marked] on a random enemy, or on the boss if there is one. Whenever an ally damages the [Marked] enemy, DRLa spends 1 [Tidal Charge] to follow up with (66% ATK, Single) Water Physical damage on it and gains 8 energy. Triggers once per ally action. DRLa starts each fight with 1 stack.",
      "hook": "waitForIt",
      "vfx": "drlaNeedle",
      "power": 66,
      "energy": 8,
      "charge": "tidalCharge",
      "chargeStart": 1,
      "definitions": [{ "buff": "marked", "duration": 3 }, { "charge": "tidalCharge" }]
    }
  },
  {
    "name": "Erlyn",
    "image": "assets/portraits/erlyn.webp",
    "rarity": "SR",
    "element": "Wind",
    "role": "Support",
    "weakness": "Water",
    "lore": "",
    "basic": null,
    "moves": [],
    "ultimate": null,
    "passive": null
  },
  {
    "name": "Flynn",
    "image": "assets/portraits/flynn.webp",
    "rarity": "SSR",
    "element": "Wind",
    "role": "Fighter",
    "weakness": "Dark",
    "lore": "",
    "basic": null,
    "moves": [],
    "ultimate": null,
    "passive": null
  },
  {
    "name": "Godking",
    "image": "assets/portraits/godking.webp",
    "rarity": "SR",
    "element": "Dark",
    "role": "Mage",
    "weakness": "Fire",
    "lore": "",
    "basic": null,
    "moves": [],
    "ultimate": null,
    "passive": null
  },
  {
    "name": "Hellhound",
    "image": "assets/portraits/hellhound.webp",
    "rarity": "SR",
    "element": "Dark",
    "role": "Saboteur",
    "weakness": "Fire",
    "lore": "",
    "basic": null,
    "moves": [],
    "ultimate": null,
    "passive": null
  },
  {
    "name": "Jello",
    "image": "assets/portraits/jello.webp",
    "rarity": "SSR",
    "element": "Light",
    "role": "Mage",
    "weakness": "Wind",
    "lore": "",
    "stats": { "hp": 780, "atk": 55, "matk": 130, "def": 40, "mdef": 65, "spd": 102 },
    "basic": {
      "name": "Cheese Toss",
      "vfx": "jelloCheese",
      "description": "Hurls cheese at one enemy, dealing (33% MATK, Single) Neutral Magic damage. 50% chance to inflict 1 stack of [Rats] on the target.",
      "damageType": "magic",
      "element": "None",
      "power": 33,
      "target": "enemy",
      "spGain": 1,
      "effects": [{ "type": "stacks", "id": "rats", "count": 1, "chance": 50 }]
    },
    "moves": [
      {
        "name": "Call the Pack",
        "vfx": "jelloRatCall",
        "description": "Inflicts 2 stacks of [Rats] on one enemy.",
        "target": "enemy",
        "cost": 1,
        "effects": [{ "type": "stacks", "id": "rats", "count": 2 }]
      },
      {
        "name": "Gnaw",
        "vfx": "jelloGnaw",
        "description": "Deals (55% MATK per [Rats] stack, Single) Light Magic damage to one enemy, then inflicts 1 stack of [Rats] on it. The stacks are not consumed. Can only target an enemy with [Rats].",
        "damageType": "magic",
        "target": "enemy",
        "cost": 2,
        "perStack": { "id": "rats", "power": 55 },
        "effects": [{ "type": "stacks", "id": "rats", "count": 1 }]
      }
    ],
    "ultimate": {
      "name": "Infestation",
      "vfx": "jelloInfestation",
      "description": "Inflicts 2 stacks of [Rats] on every enemy, then detonates all [Rats] stacks on the field, dealing (33% MATK per [Rats] stack, Blast) Light Magic damage to each affected enemy and adjacent targets.",
      "target": "allEnemies",
      "energyCost": 100,
      "detonate": "rats",
      "effects": [{ "type": "stacks", "id": "rats", "count": 2 }]
    },
    "passive": {
      "name": "I love rats",
      "description": "After an enemy's turn, inflicts 1 stack of [Rats] on the enemy. At the start of an enemy's turn with [Rats], all stacks detonate, dealing (33% MATK per [Rats] stack, Blast) Light Magic damage to it and adjacent targets. Each detonated stack has a 30% chance to be inflicted again. Jello gains 8 energy per detonation. If an enemy with [Rats] is defeated, its stacks pass to a random adjacent enemy target.",
      "hook": "infestation",
      "definitions": [{ "stack": "rats" }],
      "chance": 100,
      "reapplyChance": 30,
      "energy": 8
    }
  },
  {
    "name": "Knotanother",
    "image": "assets/portraits/knotanother.webp",
    "rarity": "SSR",
    "element": "Earth",
    "role": "Tank",
    "weakness": "Wind",
    "lore": "",
    "stats": { "hp": 1500, "atk": 100, "matk": 55, "def": 115, "mdef": 95, "spd": 84 },
    "basic": {
      "name": "Headbutt",
      "vfx": "knotHeadbutt",
      "description": "Headbutts one enemy, dealing (25% DEF, Single) Earth Physical damage.",
      "damageType": "physical",
      "scale": "def",
      "power": 25,
      "target": "enemy",
      "spGain": 1
    },
    "moves": [
      {
        "name": "Cover",
        "vfx": "knotCover",
        "description": "Covers one ally, granting [Covered]. Only one ally can be covered at a time: covering another ally replaces the previous one. Cover does not stop area attacks.",
        "target": "ally",
        "cost": 1,
        "effects": [{ "type": "cover", "duration": 3 }]
      },
      {
        "name": "Brawl & Brace",
        "vfx": "knotBrawl",
        "description": "Deals (60% DEF, Single) Earth Physical damage to one enemy target. Gains [Braced].",
        "damageType": "physical",
        "scale": "def",
        "power": 60,
        "element": "Earth",
        "target": "enemy",
        "cost": 1,
        "effects": [{ "type": "buff", "id": "braced", "duration": 2, "to": "self" }]
      }
    ],
    "ultimate": {
      "name": "Nobody Gets Hurt!",
      "vfx": "knotFortress",
      "description": "Knotanother gains [Unyielding] and [Braced]. Regenerates 1 skill point.",
      "target": "self",
      "energyCost": 90,
      "spGain": 1,
      "effects": [
        { "type": "buff", "id": "unyielding", "duration": 1 },
        { "type": "buff", "id": "braced", "duration": 2 }
      ]
    },
    "passive": {
      "name": "Counter",
      "description": "Whenever Knotanother is hit by an attack and survives, he counters, dealing (40% DEF, Single) Earth Physical damage to the enemy target that hit him. Knotanother gains 5 energy per counter. At the start of each wave, Knotanother gains [Braced].",
      "hook": "counter",
      "vfx": "knotCounter",
      "scale": "def",
      "counterPower": 40,
      "energy": 5,
      "definitions": [{ "buff": "braced", "duration": 2 }]
    }
  },
  {
    "name": "Mello",
    "image": "assets/portraits/mello.webp",
    "rarity": "SR",
    "element": "Water",
    "role": "Mage",
    "weakness": "Light",
    "lore": "",
    "basic": null,
    "moves": [],
    "ultimate": null,
    "passive": null
  },
  {
    "name": "Mlem",
    "image": "assets/portraits/mlem.webp",
    "rarity": "SSR",
    "element": "Cosmic",
    "role": "Saboteur",
    "weakness": "Earth",
    "lore": "",
    "stats": { "hp": 720, "atk": 80, "matk": 105, "def": 35, "mdef": 45, "spd": 112 },
    "basic": {
      "name": "Scratch.exe",
      "vfx": "claws",
      "description": "Claws one enemy, dealing (20% ATK, Single) Cosmic Physical damage.",
      "damageType": "physical",
      "power": 20,
      "target": "enemy",
      "spGain": 1
    },
    "moves": [
      {
        "name": "Zero-Day",
        "vfx": "glitchCast",
        "description": "Implants a random [Weakness] on one enemy, chosen from the elements your party can use (never Cosmic, never one the enemy already has). An enemy can only carry one implant: a new one replaces the old.",
        "target": "enemy",
        "cost": 2,
        "effects": [{ "type": "implant", "duration": 3 }]
      },
      {
        "name": "Littering",
        "vfx": "can",
        "description": "Hurls an empty can at one enemy, dealing (40% MATK, Single) Cosmic Magic damage. Increases the duration of all debuffs on the target by 1T.",
        "damageType": "magic",
        "power": 40,
        "target": "enemy",
        "cost": 1,
        "effects": [{ "type": "extendDebuffs", "turns": 1 }]
      }
    ],
    "ultimate": {
      "name": "Matrix Breach",
      "vfx": "matrix",
      "description": "Deals (150% MATK, Blast) Cosmic Magic damage to the target and adjacent targets. Inflicts [Corrupted] on every enemy hit.",
      "damageType": "magic",
      "power": 150,
      "aoe": "blast",
      "target": "enemy",
      "energyCost": 60,
      "effects": [{ "type": "buff", "id": "corrupted", "duration": 3 }]
    },
    "passive": {
      "name": "Fueled by Taurine",
      "description": "At the start of each wave, implants a random [Weakness] on the boss if there is one (and it can take one), otherwise on a random enemy. Whenever Mlem debuffs an enemy, he gains [Overclocked].",
      "hook": "whiteEnergyDrink",
      "definitions": [{ "implant": 3 }, { "buff": "overclocked", "duration": 2 }]
    }
  },
  {
    "name": "Naain",
    "image": "assets/portraits/naain.webp",
    "rarity": "SR",
    "element": "Earth",
    "role": "Support",
    "weakness": "Fire",
    "lore": "",
    "basic": null,
    "moves": [],
    "ultimate": null,
    "passive": null
  },
  {
    "name": "Netchicken",
    "image": "assets/portraits/netchicken.webp",
    "rarity": "SR",
    "element": "Fire",
    "role": "Support",
    "weakness": "Wind",
    "lore": "",
    "basic": null,
    "moves": [],
    "ultimate": null,
    "passive": null
  },
  {
    "name": "Oarebt",
    "image": "assets/portraits/oarebt.webp",
    "rarity": "SSR",
    "element": "Light",
    "role": "Support",
    "weakness": "Dark",
    "lore": "",
    "stats": { "hp": 650, "atk": 45, "matk": 45, "def": 65, "mdef": 65, "spd": 101 },
    "basic": {
      "name": "Sparkle Squeak",
      "vfx": "oarebtSparkle",
      "description": "Squeaks a burst of sparkles at one enemy, dealing (25% MATK, Single) Light Magic damage.",
      "damageType": "magic",
      "power": 25,
      "target": "enemy",
      "spGain": 1
    },
    "moves": [
      {
        "name": "Baton Pass",
        "vfx": "oarebtBatonPass",
        "description": "Moves the next turn of one other ally to right after Oarebt's and grants them [Fired Up]. Oarebt's next turn is moved to right before the next enemy turn (a moved turn cannot be moved again). Costs 0 SP, but 1 SP if used again on her very next turn (using any other ability first makes it free again).",
        "target": "ally",
        "cost": 1,
        "costCycle": [0, 1],
        "effects": [{ "type": "batonPass", "advanceSelf": true }],
        "definitions": [{ "buff": "firedUp", "duration": 1 }]
      },
      {
        "name": "Pep Talk",
        "vfx": "oarebtPepTalk",
        "description": "Grants ATK +35% for 4T and MATK +35% for 4T to one ally target.",
        "target": "ally",
        "cost": 1,
        "effects": [
          { "type": "statMod", "stat": "atk", "value": 0.35, "duration": 4 },
          { "type": "statMod", "stat": "matk", "value": 0.35, "duration": 4 }
        ]
      }
    ],
    "ultimate": {
      "name": "Rallying Cheer",
      "vfx": "oarebtRallyingCheer",
      "description": "Grants [Rallying Cheer] to all ally targets. Regenerates 3 skill points.",
      "target": "allAllies",
      "energyCost": 80,
      "spGain": 3,
      "effects": [{ "type": "buff", "id": "rallyingCheer", "duration": 2 }]
    },
    "passive": {
      "name": "Cheerleader",
      "description": "While Oarebt is alive, the maximum SP is increased by 1. Whenever an ally with a buff applied by Oarebt deals damage, Oarebt gains 5 energy.",
      "hook": "cheerleader",
      "maxSpBonus": 1,
      "energy": 5
    }
  },
  {
    "name": "Polar",
    "image": "assets/portraits/polar.webp",
    "rarity": "SR",
    "element": "Light",
    "role": "Tank",
    "weakness": "Thunder",
    "lore": "",
    "basic": null,
    "moves": [],
    "ultimate": null,
    "passive": null
  },
  {
    "name": "Power",
    "image": "assets/portraits/power.webp",
    "rarity": "SR",
    "element": "Fire",
    "role": "Mage",
    "weakness": "Light",
    "lore": "",
    "basic": null,
    "moves": [],
    "ultimate": null,
    "passive": null
  },
  {
    "name": "Roman",
    "image": "assets/portraits/roman.webp",
    "rarity": "SR",
    "element": "Wind",
    "role": "Saboteur",
    "weakness": "Water",
    "lore": "",
    "basic": null,
    "moves": [],
    "ultimate": null,
    "passive": null
  },
  {
    "name": "Saffra",
    "image": "assets/portraits/saffra.webp",
    "rarity": "SR",
    "element": "Fire",
    "role": "Mage",
    "weakness": "Dark",
    "lore": "",
    "basic": null,
    "moves": [],
    "ultimate": null,
    "passive": null
  },
  {
    "name": "Soloko",
    "image": "assets/portraits/soloko.webp",
    "rarity": "SSR",
    "element": "Thunder",
    "role": "Tank",
    "weakness": "Earth",
    "lore": "",
    "basic": null,
    "moves": [],
    "ultimate": null,
    "passive": null
  },
  {
    "name": "Sparkz",
    "image": "assets/portraits/sparkz.webp",
    "rarity": "SSR",
    "element": "Thunder",
    "role": "Fighter",
    "weakness": "Light",
    "lore": "",
    "basic": null,
    "moves": [],
    "ultimate": null,
    "passive": null
  },
  {
    "name": "Xeph",
    "image": "assets/portraits/xeph.webp",
    "rarity": "SR",
    "element": "Earth",
    "role": "Saboteur",
    "weakness": "Water",
    "lore": "",
    "basic": null,
    "moves": [],
    "ultimate": null,
    "passive": null
  },
  {
    "name": "Zeal",
    "image": "assets/portraits/zeal.webp",
    "rarity": "SR",
    "element": "Water",
    "role": "Mage",
    "weakness": "Earth",
    "lore": "",
    "basic": null,
    "moves": [],
    "ultimate": null,
    "passive": null
  },
  {
    "name": "Astronomix",
    "image": "assets/portraits/astronomix.webp",
    "rarity": "SR",
    "element": "Dark",
    "role": "Saboteur",
    "weakness": "Fire",
    "lore": "",
    "basic": null,
    "moves": [],
    "ultimate": null,
    "passive": null
  },
  {
    "name": "Loco",
    "image": "assets/portraits/loco.webp",
    "rarity": "SR",
    "element": "Earth",
    "role": "Support",
    "weakness": "Wind",
    "lore": "",
    "basic": null,
    "moves": [],
    "ultimate": null,
    "passive": null
  },
  {
    "name": "Kasakir",
    "image": "assets/portraits/kasakir.webp",
    "rarity": "SR",
    "element": "Light",
    "role": "Tank",
    "weakness": "Fire",
    "lore": "",
    "basic": null,
    "moves": [],
    "ultimate": null,
    "passive": null
  },
  {
    "name": "Snowiecat",
    "image": "assets/portraits/snowiecat.webp",
    "rarity": "SR",
    "element": "Water",
    "role": "Fighter",
    "weakness": "Fire",
    "lore": "",
    "basic": null,
    "moves": [],
    "ultimate": null,
    "passive": null
  },
  {
    "name": "TastyWyrm",
    "image": "assets/portraits/tastywyrm.webp",
    "rarity": "SSR",
    "element": "Dark",
    "role": "Mage",
    "weakness": "Light",
    "lore": "",
    "basic": null,
    "moves": [],
    "ultimate": null,
    "passive": null
  },
  {
    "name": "Kaleth",
    "image": "assets/portraits/kaleth.webp",
    "rarity": "SSR",
    "element": "Water",
    "role": "Tank",
    "weakness": "Dark",
    "lore": "",
    "basic": null,
    "moves": [],
    "ultimate": null,
    "passive": null
  },
  {
    "name": "Alex",
    "image": "assets/portraits/alex.webp",
    "rarity": "SR",
    "element": "Dark",
    "role": "Fighter",
    "weakness": "Wind",
    "lore": "",
    "basic": null,
    "moves": [],
    "ultimate": null,
    "passive": null
  }
];
