// Character roster. Edit stats, lore and kits here.
//
// Fields:
//   name, image, element, role  -> must match data/constants.js
//   weakness             the one element this character takes x1.25 damage from (never Cosmic, never their own)
//   limited  (optional)  true shows a LIMITED tag
//   lore                 short description shown at the top of the profile
//   basic, ultimate, passive   an ability object, or null if not designed yet
//   moves                array of ability objects (planned: 2 per character)
//
// Ability object: { "name": "", "description": "", "cost": 0 }
//   cost = skill points spent (moves only). Basic attacks gain +1 point, ultimates cost none.
//   approach (optional) how the portrait moves before the effect plays:
//     "melee"  steps up to the main target (the middle of the targets for Blast/AoE), then the effect plays
//     "slam"   rams into the main target (a hard collision; the effect starts on contact)
//     "ranged" stays home and attacks from a distance
//     Unset: Physical damage is "melee", anything else "ranged".
FG.characters = [
  {
    "name": "Bob",
    "image": "assets/portraits/bob.webp",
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
    "element": "Water",
    "role": "Fighter",
    "weakness": "Thunder",
    "lore": "",
    "stats": { "hp": 900, "atk": 125, "matk": 45, "def": 65, "mdef": 45, "spd": 104 },
    "basic": {
      "name": "Lazy Jab",
      "vfx": "drlaJab",
      "description": "Jabs one enemy with the butt of the halberd, dealing (40% ATK, Single) Water Physical damage.",
      "damageType": "physical",
      "power": 40,
      "target": "enemy",
      "spGain": 1
    },
    "moves": [
      {
        "name": "Eyes on You",
        "vfx": "drlaMark",
        "description": "Stabs one enemy, dealing (95% ATK, Single) Water Physical damage. Inflicts [Marked] on the target. Only one enemy can be [Marked] at a time: marking another one moves it.",
        "damageType": "physical",
        "power": 95,
        "target": "enemy",
        "cost": 1,
        "effects": [{ "type": "buff", "id": "marked", "duration": 3 }]
      },
      {
        "name": "Undertow",
        "vfx": "drlaUndertow",
        "description": "Hooks one enemy with the halberd, dealing (230% ATK, Single) Water Physical damage. Inflicts [Soaked] on the target and gains [Riptide].",
        "damageType": "physical",
        "power": 230,
        "target": "enemy",
        "cost": 2,
        "effects": [{ "type": "buff", "id": "soaked", "duration": 3 }, { "type": "buff", "id": "riptide", "duration": 3, "to": "self" }]
      }
    ],
    "ultimate": {
      "name": "Monsoon Reap",
      "vfx": "drlaMonsoon",
      "description": "Sweeps the halberd around, dealing (285% ATK, Blast) Water Physical damage to the target and adjacent targets. Inflicts [Marked] on the main target. Gains 3 [Tidal Charge] stacks.",
      "damageType": "physical",
      "power": 285,
      "aoe": "blast",
      "target": "enemy",
      "energyCost": 100,
      "effects": [{ "type": "buff", "id": "marked", "duration": 3, "to": "target" }, { "type": "setCharge", "id": "tidalCharge", "add": 3, "to": "self" }]
    },
    "passive": {
      "name": "Wait For It",
      "description": "Each wave starts with [Marked] on a random enemy, or on the boss if there is one. Whenever an ally damages the [Marked] enemy, DRLa spends 1 [Tidal Charge] to follow up with (140% ATK, Single) Water Physical damage on it and gains 8 energy. Triggers once per ally action. DRLa starts each fight with 1 stack.",
      "hook": "waitForIt",
      "vfx": "drlaNeedle",
      "approach": "ranged",
      "power": 140,
      "energy": 8,
      "charge": "tidalCharge",
      "chargeStart": 1,
      "definitions": [{ "buff": "marked", "duration": 3 }, { "charge": "tidalCharge" }]
    }
  },
  {
    "name": "Erlyn",
    "image": "assets/portraits/erlyn.webp",
    "element": "Wind",
    "role": "Support",
    "weakness": "Water",
    "lore": "",
    "stats": { "hp": 1300, "atk": 50, "matk": 90, "def": 70, "mdef": 85, "spd": 100 },
    "basic": {
      "name": "Leaf Gust",
      "description": "Sends a gust of leaves at one enemy, dealing (25% MATK, Single) Wind Magic damage. Heals the ally with the lowest HP for (4% of Erlyn's Max HP).",
      "damageType": "magic",
      "power": 25,
      "target": "enemy",
      "spGain": 1,
      "vfx": "erlynLeafGust",
      "effects": [{ "type": "heal", "power": 4, "scale": "maxhp", "to": "lowestAlly" }]
    },
    "moves": [
      {
        "name": "Gentle Breeze",
        "description": "Heals one ally for (12% of Erlyn's Max HP) and removes 1 generic debuff from them.",
        "target": "ally",
        "cost": 1,
        "vfx": "erlynGentleBreeze",
        "effects": [{ "type": "heal", "power": 12, "scale": "maxhp" }, { "type": "cleanse", "count": 1 }]
      },
      {
        "name": "Wildflower Meadow",
        "description": "A windy flower meadow blooms across the field: Erlyn gains [Wildflower Meadow] for 3T, and it covers the whole party.",
        "target": "allAllies",
        "cost": 2,
        "vfx": "erlynMeadow",
        "effects": [{ "type": "buff", "id": "wildflowerMeadow", "duration": 3, "to": "self" }]
      }
    ],
    "ultimate": {
      "name": "Healing Wind",
      "description": "A great healing wind sweeps over the team: heals every ally for (11% of Erlyn's Max HP), and every other ally gains 30 energy.",
      "target": "allAllies",
      "energyCost": 110,
      "vfx": "erlynHealingWind",
      "effects": [{ "type": "heal", "power": 11, "scale": "maxhp" }, { "type": "energy", "value": 30, "othersOnly": true }]
    },
    "passive": {
      "name": "Wind at Your Back",
      "description": "The HP Erlyn's healing restores fills [Tailwind]. At 100, a fresh wind carries the whole team forward.",
      "hook": "tailwind",
      "charge": "tailwind",
      "chargeStart": 0,
      "perTeamHp": 250,
      "vfx": "erlynTailwind",
      "definitions": [{ "charge": "tailwind" }]
    }
  },
  {
    "name": "Flynn",
    "image": "assets/portraits/flynn.webp",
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
    "element": "Dark",
    "role": "Tank",
    "weakness": "Fire",
    "lore": "",
    "stats": { "hp": 1550, "atk": 50, "matk": 100, "def": 70, "mdef": 140, "spd": 90 },
    "basic": {
      "name": "Grave Touch",
      "vfx": "godkingGraveTouch",
      "description": "Reaches a phantom claw through one enemy, dealing (60% MATK, Single) Dark Magic damage and inflicting 2 [Dread].",
      "damageType": "magic",
      "power": 60,
      "target": "enemy",
      "spGain": 1,
      "effects": [{ "type": "stacks", "id": "dread", "count": 2 }]
    },
    "moves": [
      {
        "name": "Black Mantle",
        "vfx": "godkingMantle",
        "description": "Costs 8% of Godking's current HP. Inflicts Provoke for 3T and 1 [Dread] on one enemy, and Godking gains MDEF +40% for 2T.",
        "target": "enemy",
        "cost": 1,
        "hpCost": 0.08,
        "effects": [{ "type": "provoke", "duration": 3 }, { "type": "stacks", "id": "dread", "count": 1 }, { "type": "statMod", "stat": "mdef", "value": 0.4, "duration": 2, "to": "self" }]
      },
      {
        "name": "Soul Rend",
        "vfx": "godkingSoulRend",
        "description": "Costs 12% of Godking's current HP. Tears the soul out of one enemy, dealing (130% MATK, Single) Dark Magic damage, plus (35% MATK, Single) more for each [Dread] on it, then consumes all of its [Dread]. The lifesteal counts the [Dread] before it is consumed.",
        "damageType": "magic",
        "power": 130,
        "stackBonus": { "id": "dread", "power": 35 },
        "target": "enemy",
        "cost": 2,
        "hpCost": 0.12,
        "effects": [{ "type": "consumeStacks", "id": "dread" }]
      }
    ],
    "ultimate": {
      "name": "Feast of Sorrows",
      "vfx": "godkingFeast",
      "description": "Godking gains [Communion] for 2T, then deals (150% MATK, Full) Dark Magic damage to every enemy and inflicts 2 [Dread] on each.",
      "damageType": "magic",
      "power": 150,
      "target": "allEnemies",
      "energyCost": 100,
      "effects": [{ "type": "buff", "id": "communion", "duration": 2, "to": "self", "before": true }, { "type": "stacks", "id": "dread", "count": 2 }]
    },
    "passive": {
      "name": "Hunger of the Hollow Crown",
      "description": "Whenever an enemy hits Godking, it gains 1 [Dread]. Godking's damage heals him for 20% of the damage dealt, +8% per [Dread] on the target. He deals more damage the lower his HP: up to +60% at 25% HP or below.",
      "hook": "hollowCrown",
      "aura": "communion",
      "lifesteal": 0.20,
      "perDread": 0.08,
      "dreadOnHit": 1,
      "lowHp": { "max": 0.6, "at": 0.25 },
      "definitions": [{ "stack": "dread" }]
    }
  },
  {
    "name": "Saffra",
    "image": "assets/portraits/saffra.webp",
    "element": "Fire",
    "role": "Mage",
    "weakness": "Water",
    "lore": "",
    "stats": { "hp": 820, "atk": 50, "matk": 135, "def": 45, "mdef": 60, "spd": 102 },
    "basic": {
      "name": "Cinder Flick",
      "vfx": "saffraFlick",
      "description": "Flicks a cinder at one enemy, dealing (75% MATK, Single) Fire Magic damage and inflicting Burn for 2T.",
      "damageType": "magic",
      "power": 75,
      "target": "enemy",
      "spGain": 1,
      "effects": [{ "type": "buff", "id": "burn", "duration": 2 }]
    },
    "moves": [
      {
        "name": "Pyre Ward",
        "vfx": "saffraWard",
        "description": "Grants [Pyre Ward] to one ally for 3T: an enemy that hits it takes (40% MATK) Fire Magic damage back and is inflicted with Burn for 2T. Only one ally can have it: casting it again moves it.",
        "target": "ally",
        "cost": 1,
        "effects": [{ "type": "buff", "id": "pyreWard", "duration": 3 }],
        "definitions": [{ "buff": "burn", "duration": 2 }]
      },
      {
        "name": "Flare",
        "vfx": "saffraFlare",
        "description": "Deals (130% MATK, Blast) Fire Magic damage to the target and adjacent targets, plus (30% MATK) more to each target inflicted with Burn.",
        "damageType": "magic",
        "power": 130,
        "aoe": "blast",
        "bonusVs": { "effect": "burn", "power": 30 },
        "target": "enemy",
        "cost": 2,
        "definitions": [{ "buff": "burn", "duration": 2 }]
      }
    ],
    "ultimate": {
      "name": "Ashfall",
      "vfx": "saffraAshfall",
      "description": "Needs at least 50 [Pyre] and spends all of it. Deals (150% MATK, Split) Fire Magic damage to all enemy targets, plus 4% MATK per [Pyre] spent. At 100 [Pyre] it deals (250% MATK, Full) instead: every enemy takes all of it. Then every Burn on the enemies hit erupts: it deals all of its remaining damage at once and is removed. Saffra's ultimate fills only from [Pyre], never from energy.",
      "damageType": "magic",
      "power": 150,
      "fullPower": 250,
      "target": "allEnemies",
      "aoe": "split",
      "energyCost": 100,
      "pyre": true,
      "minEnergy": 50,
      "perEnergy": 4,
      "effects": [{ "type": "detonateBurn" }],
      "definitions": [{ "buff": "burn", "duration": 2 }]
    },
    "passive": {
      "name": "Kindling",
      "description": "[Pyre] (max 100) fills as allies lose HP: 6 [Pyre] per 10% of an ally's Max HP lost (hits, Burn, Venom and HP paid for skills all count; damage a Shield absorbs does not), double on the ally with [Pyre Ward], at most 15 per action. Saffra gains 30 [Pyre] at the start of each wave and 10 whenever an ally drops below 30% HP.",
      "hook": "kindling",
      "perMaxHp": 60,
      "perAction": 15,
      "waveStart": 30,
      "lowAt": 0.3,
      "lowBonus": 10,
      "burnDuration": 2,
      "definitions": [{ "buff": "pyreWard", "duration": 3 }, { "buff": "burn", "duration": 2 }]
    }
  },
  {
    "name": "Hellhound",
    "image": "assets/portraits/hellhound.webp",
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
    "element": "Light",
    "role": "Mage",
    "weakness": "Wind",
    "lore": "",
    "stats": { "hp": 780, "atk": 55, "matk": 130, "def": 40, "mdef": 65, "spd": 102 },
    "basic": {
      "name": "Cheese Toss",
      "vfx": "jelloCheese",
      "description": "Hurls cheese at one enemy, dealing (33% MATK, Single) Neutral Magic damage. 75% chance to inflict 1 stack of [Rats] on the target.",
      "damageType": "magic",
      "element": "None",
      "power": 33,
      "target": "enemy",
      "spGain": 1,
      "effects": [{ "type": "stacks", "id": "rats", "count": 1, "chance": 75 }]
    },
    "moves": [
      {
        "name": "Call the Pack",
        "vfx": "jelloRatCall",
        "description": "Releases all of Jello's [Pocket Rats] on one enemy: each one inflicts 1 stack of [Rats]. Once the target has 5 stacks, the rest go to random enemies. Pocket Rats with nowhere to go stay stored. Needs at least 1 [Pocket Rats] stack.",
        "target": "enemy",
        "cost": 1,
        "effects": [{ "type": "releaseCharge", "id": "pocketRats", "stack": "rats" }]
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
      "description": "Inflicts 2 stacks of [Rats] on every enemy, then detonates all [Rats] stacks on the field, dealing (30% MATK per [Rats] stack, Blast) Light Magic damage to each affected enemy and adjacent targets.",
      "target": "allEnemies",
      "energyCost": 100,
      "detonate": "rats",
      "effects": [{ "type": "stacks", "id": "rats", "count": 2 }]
    },
    "passive": {
      "name": "I love rats",
      "description": "After an enemy's turn, inflicts 1 stack of [Rats] on the enemy. At the start of an enemy's turn with [Rats], all stacks detonate, dealing (30% MATK per [Rats] stack, Blast) Light Magic damage to it and adjacent targets. Each detonated stack has a 30% chance to be inflicted again. Jello gains 8 energy per detonation. If an enemy with [Rats] is defeated, its stacks pass to a random adjacent enemy target. Each time [Rats] detonate, Jello gains 1 [Pocket Rats] stack (however many stacks went off). Jello starts each wave with 3 [Pocket Rats].",
      "hook": "infestation",
      "charge": "pocketRats",
      "chargeStart": 3,
      "definitions": [{ "stack": "rats" }, { "charge": "pocketRats" }],
      "chance": 100,
      "reapplyChance": 30,
      "energy": 8
    }
  },
  {
    "name": "Knotanother",
    "image": "assets/portraits/knotanother.webp",
    "element": "Earth",
    "role": "Tank",
    "weakness": "Wind",
    "lore": "",
    "stats": { "hp": 1500, "atk": 100, "matk": 55, "def": 115, "mdef": 95, "spd": 84 },
    "basic": {
      "name": "Headbutt",
      "vfx": "knotHeadbutt",
      "description": "Headbutts one enemy, dealing (50% DEF, Single) Earth Physical damage.",
      "damageType": "physical",
      "scale": "def",
      "power": 50,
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
        "description": "Deals (130% DEF, Single) Earth Physical damage to one enemy target. Gains [Braced].",
        "damageType": "physical",
        "scale": "def",
        "power": 130,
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
      "description": "Whenever Knotanother is hit by an attack and survives, he counters, dealing (60% DEF, Single) Earth Physical damage to the enemy target that hit him. Knotanother gains 5 energy per counter. At the start of each wave, Knotanother gains [Braced].",
      "hook": "counter",
      "aura": "unyielding",
      "vfx": "knotCounter",
      "approach": "slam",
      "scale": "def",
      "counterPower": 60,
      "energy": 5,
      "definitions": [{ "buff": "braced", "duration": 2 }]
    }
  },
  {
    "name": "Mello",
    "image": "assets/portraits/mello.webp",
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
    "element": "Cosmic",
    "role": "Saboteur",
    "weakness": "Earth",
    "lore": "",
    "stats": { "hp": 720, "atk": 80, "matk": 105, "def": 35, "mdef": 45, "spd": 112 },
    "basic": {
      "name": "Scratch.exe",
      "vfx": "mlemScratch",
      "description": "Claws one enemy, dealing (20% ATK, Single) Cosmic Physical damage, or (60% ATK, Single) if the target carries an implanted [Weakness].",
      "damageType": "physical",
      "power": 20,
      "implantedPower": 60,
      "target": "enemy",
      "spGain": 1
    },
    "moves": [
      {
        "name": "Zero-Day",
        "vfx": "mlemZeroDay",
        "description": "Implants a random [Weakness] on one enemy, chosen from the elements your party can use (never Cosmic, never one the enemy already has). An enemy can only carry one implant: a new one replaces the old.",
        "target": "enemy",
        "cost": 2,
        "effects": [{ "type": "implant", "duration": 3 }]
      },
      {
        "name": "Littering",
        "vfx": "mlemLittering",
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
      "vfx": "mlemMatrix",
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
      "description": "At the start of each wave, implants a random [Weakness] on the boss if there is one (and it can take one), otherwise on a random enemy. Whenever Mlem debuffs an enemy, he gains [Monsterized]. While [Monsterized] is active, every enemy Mlem damages has a 70% chance to be inflicted with ATK -10%, MATK -10% or SPD -10% for 3T, at random.",
      "hook": "whiteEnergyDrink",
      "aura": "monsterized",
      "definitions": [{ "implant": 3 }, { "buff": "monsterized", "duration": 2 }]
    }
  },
  {
    "name": "Naain",
    "image": "assets/portraits/naain.webp",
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
        "description": "Moves the next turn of one other ally to right after Oarebt's and grants them [Fired Up]. Oarebt's next turn is moved to right before the next enemy turn (a moved turn cannot be moved again).",
        "target": "ally",
        "cost": 1,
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
      "description": "While Oarebt is alive, the maximum SP is increased by 1. Whenever an ally with a buff applied by Oarebt deals damage, Oarebt gains 5 energy. Whenever Oarebt takes an action, she gains [Fluffy Companion] for 1T, unless it was already active. While [Fluffy Companion] is active, Oarebt's abilities cost no SP.",
      "hook": "cheerleader",
      "aura": "fluffyCompanion",
      "companion": "fluffyCompanion",
      "definitions": [{ "buff": "fluffyCompanion", "duration": 1 }],
      "maxSpBonus": 1,
      "energy": 5
    }
  },
  {
    "name": "Polar",
    "image": "assets/portraits/polar.webp",
    "element": "Wind",
    "role": "Tank",
    "weakness": "Thunder",
    "lore": "",
    "stats": { "hp": 1250, "atk": 105, "matk": 40, "def": 80, "mdef": 80, "spd": 112 },
    "basic": {
      "name": "Trick Shot",
      "vfx": "polarTrickShot",
      "approach": "ranged",
      "description": "Deals (60% ATK, Single) Wind Physical damage to one enemy target. Gains 1 [Flourish].",
      "damageType": "physical",
      "power": 60,
      "target": "enemy",
      "spGain": 1,
      "effects": [{ "type": "setCharge", "id": "flourish", "add": 1, "to": "self" }]
    },
    "moves": [
      {
        "name": "Center Stage",
        "vfx": "polarCenterStage",
        "description": "Polar gains Taunt for 2T, [Spotlight] for 2T and 1 [Flourish].",
        "target": "self",
        "cost": 1,
        "effects": [
          { "type": "taunt", "duration": 2, "to": "self" },
          { "type": "buff", "id": "spotlight", "duration": 2, "to": "self" },
          { "type": "setCharge", "id": "flourish", "add": 1, "to": "self" }
        ]
      },
      {
        "name": "Cut In",
        "vfx": "polarCutIn",
        "description": "Gives [Cut In] to one other ally for 2T, or until it is used. Only one ally can have it at a time.",
        "target": "ally",
        "cost": 1,
        "effects": [{ "type": "buff", "id": "cutIn", "duration": 2, "othersOnly": true }]
      }
    ],
    "ultimate": {
      "name": "Bullet Ballet",
      "vfx": "polarBallet",
      "approach": "ranged",
      "description": "Fires 3 shots, plus 1 per [Flourish] (8 at most), each dealing (45% ATK, Single) Wind Physical damage to a random enemy target. [Flourish] is not spent. Then Polar gains 2 [Flourish], and every ally gains [Waltz]: the next enemy attack that would hit them misses.",
      "damageType": "physical",
      "power": 45,
      "target": "allEnemies",
      "volley": { "base": 3, "per": 1, "max": 8 },
      "energyCost": 120,
      "effects": [
        { "type": "setCharge", "id": "flourish", "add": 2, "to": "self" },
        { "type": "buff", "id": "waltz", "to": "allies" }
      ]
    },
    "passive": {
      "name": "Showoff",
      "description": "Polar has a 10% chance to dodge enemy attacks, plus 10% per [Flourish] (70% at most); area attacks at half that chance, and telegraphed heavy hits cannot be dodged. A dodged attack deals no damage and is not a hit. Each dodge gives 1 [Flourish] and 10 energy, and Polar ripostes, dealing (50% ATK, Single) Wind Physical damage to the attacker. Each hit he takes costs 2 [Flourish]. After 2 hits in a row, he dodges the next attack for sure.",
      "hook": "showoff",
      "charge": "flourish",
      "chargeStart": 0,
      "baseDodge": 10,
      "perFlourish": 10,
      "maxDodge": 70,
      "pity": 2,
      "hitLoss": 2,
      "aoeTaken": 0.75,
      "aoeDodge": 0.5,
      "heavyDodge": 0,
      "energy": 10,
      "riposte": { "name": "Riposte", "power": 50, "vfx": "polarRiposte" },
      "definitions": [{ "charge": "flourish" }]
    }
  },
  {
    "name": "Power",
    "image": "assets/portraits/power.webp",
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
    "name": "Soloko",
    "image": "assets/portraits/soloko.webp",
    "element": "Thunder",
    "role": "Tank",
    "weakness": "Earth",
    "lore": "",
    "stats": { "hp": 1650, "atk": 70, "matk": 40, "def": 135, "mdef": 120, "spd": 82 },
    "basic": {
      "name": "Batter Up",
      "vfx": "solokoBat",
      "description": "Swings a baseball bat at one enemy, dealing (26% DEF, Single) Thunder Physical damage.",
      "damageType": "physical",
      "scale": "def",
      "power": 26,
      "element": "Thunder",
      "target": "enemy",
      "spGain": 1
    },
    "moves": [
      {
        "name": "Gold Chain Lariat",
        "vfx": "solokoLariat",
        "approach": "ranged",
        "description": "Clotheslines one enemy, dealing (60% DEF, Single) Thunder Physical damage. Soloko gains DEF +30% for 3T.",
        "damageType": "physical",
        "scale": "def",
        "power": 60,
        "element": "Thunder",
        "target": "enemy",
        "cost": 1,
        "effects": [{ "type": "statMod", "stat": "def", "value": 0.3, "duration": 3, "to": "self" }]
      },
      {
        "name": "Chip In",
        "vfx": "solokoChips",
        "description": "Tosses casino chips to every ally, granting each ally target a Shield worth (80% DEF) that lasts until it breaks.",
        "target": "allAllies",
        "cost": 2,
        "effects": [{ "type": "shield", "power": 80, "scale": "def" }]
      }
    ],
    "ultimate": {
      "name": "Roulette Spin",
      "vfx": "solokoRoulette",
      "approach": "ranged",
      "description": "Spins the roulette on one enemy, dealing (195% DEF, Single) Thunder Physical damage. Inflicts ATK -20% for 3T on the target.",
      "damageType": "physical",
      "scale": "def",
      "power": 195,
      "element": "Thunder",
      "target": "enemy",
      "energyCost": 60,
      "effects": [{ "type": "statMod", "stat": "atk", "value": -0.2, "duration": 3 }]
    },
    "passive": {
      "name": "The House Always Wins",
      "description": "Soloko gains 3 [Lucky Seven] stacks at the start of each wave, 1 stack for each ally hit by an enemy attack while it has a Shield up (an attack on 3 shielded allies gives 3), and 1 stack whenever Soloko takes an action. At 7 stacks he cashes them all in for Jackpot: he snaps his fingers and gold coins rain down, dealing (300% DEF, Split) Thunder Physical damage to all enemy targets and granting each ally target a Shield worth (45% DEF) that lasts until it breaks. Whenever an enemy hits Soloko, it has a 35% chance to be inflicted with Paralyzed for 1T.",
      "hook": "houseAlwaysWins",
      "charge": "luckySeven",
      "chargeStart": 0,
      "waveGain": 3,
      "onlyShielded": true,
      "paralyzeChance": 35,
      "payday": { "name": "Jackpot", "power": 300, "vfx": "solokoJackpot", "approach": "ranged" },
      "shield": { "type": "shield", "power": 45, "scale": "def" },
      "definitions": [{ "charge": "luckySeven" }, { "buff": "paralyzed", "duration": 1 }]
    }
  },
  {
    "name": "Sparkz",
    "image": "assets/portraits/sparkz.webp",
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
