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
      "description": "Hurls cheese at one enemy, dealing (30% MATK, Single) Neutral Magic damage. 50% chance to leave 1 rat on the target.",
      "damageType": "magic", "element": "None", "power": 30, "target": "enemy", "spGain": 1,
      "effects": [{ "type": "stacks", "id": "rats", "count": 1, "chance": 50 }]
    },
    "moves": [
      {
        "name": "Pied Piper",
        "description": "Calls rats onto one enemy: leaves 2 rats on the target.",
        "target": "enemy", "cost": 1,
        "effects": [{ "type": "stacks", "id": "rats", "count": 2 }]
      },
      {
        "name": "Gnaw",
        "description": "The rats on one enemy chew, dealing (50% MATK per rat, Single) Neutral Magic damage, then 1 more rat joins them. The rats are not consumed. Can only target an enemy that has rats.",
        "damageType": "magic", "element": "None", "target": "enemy", "cost": 2, "perStack": { "id": "rats", "power": 50 },
        "effects": [{ "type": "stacks", "id": "rats", "count": 1 }]
      }
    ],
    "ultimate": {
      "name": "Plague of Rats",
      "description": "Leaves 2 rats on every enemy, then detonates all rats on the field, dealing (30% MATK per rat, Blast) Light Magic damage for each enemy's rats. Each detonated rat has a 20% chance to come back as 1 rat on its enemy.",
      "target": "allEnemies", "energyCost": 100, "detonate": "rats", "reapplyChance": 20,
      "effects": [{ "type": "stacks", "id": "rats", "count": 2 }]
    },
    "passive": {
      "name": "Infestation",
      "description": "After any enemy's turn, 65% chance to leave 1 rat on it (max 5 rats). At the start of its turn, an enemy with rats detonates them first, taking (30% MATK per rat, Blast) Light Magic damage. Jello gains 8 energy per detonation. If an enemy dies with rats, they pass to an adjacent enemy.",
      "hook": "infestation", "chance": 65, "perStack": 30, "energy": 8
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
    "basic": null,
    "moves": [],
    "ultimate": null,
    "passive": null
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
