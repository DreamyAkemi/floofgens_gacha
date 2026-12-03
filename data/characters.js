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
    "basic": null,
    "moves": [],
    "ultimate": null,
    "passive": null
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
    "rarity": "SR",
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
    "limited": true,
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
      "description": "Hurls cheese at one enemy, dealing (30% MATK, Single) Neutral Magic damage. 50% chance to inflict 1 stack of [Rats] on the target.\n[Rats] : Max 5 stacks, detonates at the start of the target's turn",
      "damageType": "magic", "element": "None", "power": 30, "target": "enemy", "spGain": 1,
      "effects": [{ "type": "stacks", "id": "rats", "count": 1, "chance": 50 }]
    },
    "moves": [
      {
        "name": "Call the Pack",
        "description": "Inflicts 2 stacks of [Rats] on one enemy.\n[Rats] : Max 5 stacks, detonates at the start of the target's turn",
        "target": "enemy", "cost": 1,
        "effects": [{ "type": "stacks", "id": "rats", "count": 2 }]
      },
      {
        "name": "Gnaw",
        "description": "Deals (50% MATK per [Rats] stack, Single) Neutral Magic damage to one enemy, then inflicts 1 stack of [Rats] on it. The stacks are not consumed. Can only target an enemy with [Rats].\n[Rats] : Max 5 stacks, detonates at the start of the target's turn",
        "damageType": "magic", "element": "None", "target": "enemy", "cost": 2, "perStack": { "id": "rats", "power": 50 },
        "effects": [{ "type": "stacks", "id": "rats", "count": 1 }]
      }
    ],
    "ultimate": {
      "name": "Infestation",
      "description": "Inflicts 2 stacks of [Rats] on every enemy, then detonates all [Rats] stacks on the field, dealing (30% MATK per [Rats] stack, Blast) Light Magic damage to each affected enemy and adjacent targets. Each detonated stack has a 20% chance to be inflicted again.\n[Rats] : Max 5 stacks, detonates at the start of the target's turn",
      "target": "allEnemies", "energyCost": 100, "detonate": "rats", "reapplyChance": 20,
      "effects": [{ "type": "stacks", "id": "rats", "count": 2 }]
    },
    "passive": {
      "name": "I love rats",
      "description": "After any enemy's turn, 65% chance to inflict 1 stack of [Rats] on it. At the start of the turn of an enemy with [Rats], all stacks detonate, dealing (30% MATK per [Rats] stack, Blast) Light Magic damage to it and adjacent targets. Jello gains 8 energy per detonation. If an enemy with [Rats] is defeated, its stacks pass to a random adjacent enemy.\n[Rats] : Max 5 stacks, detonates at the start of the target's turn",
      "hook": "infestation", "chance": 65, "damagePerStack": 30, "energy": 8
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
    "basic": null,
    "moves": [],
    "ultimate": null,
    "passive": null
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
      "name": "Quick Claw",
      "description": "Claws one enemy, dealing (20% ATK, Single) Cosmic Physical damage.",
      "damageType": "physical", "power": 20, "target": "enemy", "spGain": 1
    },
    "moves": [
      {
        "name": "Implant",
        "description": "Implants a random [Weakness] on one enemy, chosen from the elements your party can use (never Cosmic, never one the enemy already has). An enemy can only carry one implant: a new one replaces the old.\n[Weakness] : DMG Taken +50% from the chosen element, 3T",
        "target": "enemy", "cost": 2,
        "effects": [{ "type": "implant", "duration": 3 }]
      },
      {
        "name": "Can Throw",
        "description": "Hurls an empty can at one enemy, dealing (40% MATK, Single) Cosmic Magic damage. Increases the duration of all debuffs Mlem applied on the target by 1T.",
        "damageType": "magic", "power": 40, "target": "enemy", "cost": 1,
        "effects": [{ "type": "extendDebuffs", "turns": 1 }]
      }
    ],
    "ultimate": {
      "name": "Sugar Crash",
      "description": "Deals (110% MATK, Blast) Cosmic Magic damage to the target and adjacent targets. Inflicts [Cosmic Rend] on every enemy hit.\n[Cosmic Rend] : DEF -20%, MDEF -20%, 3T",
      "damageType": "magic", "power": 110, "aoe": "blast", "target": "enemy", "energyCost": 110,
      "effects": [{ "type": "buff", "id": "cosmicRend", "duration": 3 }]
    },
    "passive": {
      "name": "White Energy Drink",
      "description": "At the start of each wave, implants a random [Weakness] on a random enemy (same rules as Implant). Whenever Mlem debuffs an enemy, he gains [White Energy] (refreshes, does not stack).\n[White Energy] : SPD +20%, 2T\n[Weakness] : DMG Taken +50% from the implanted element, 3T",
      "hook": "whiteEnergyDrink", "implantDuration": 3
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
    "rarity": "SR",
    "element": "Light",
    "role": "Support",
    "weakness": "Dark",
    "limited": true,
    "lore": "",
    "basic": null,
    "moves": [],
    "ultimate": null,
    "passive": null
  },
  {
    "name": "Polar",
    "image": "assets/portraits/polar.webp",
    "rarity": "SR",
    "element": "Light",
    "role": "Fighter",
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
    "rarity": "SR",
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
  }
];
