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
      "description": "Hurls cheese for 90% Neutral magic damage to one enemy. 50% chance to leave a rat on it.",
      "damageType": "magic", "element": "None", "power": 90, "target": "enemy", "spGain": 1,
      "effects": [{ "type": "stacks", "id": "rats", "count": 1, "chance": 50 }]
    },
    "moves": [
      {
        "name": "Pied Piper",
        "description": "Calls rats onto one enemy: 2 rats on it and 1 on each enemy beside it.",
        "target": "enemy", "cost": 1,
        "effects": [{ "type": "stacks", "id": "rats", "count": 2, "adjacent": 1 }]
      },
      {
        "name": "Gnaw",
        "description": "The rats on one enemy chew for 55% Neutral magic damage each. They stay put and keep stacking.",
        "damageType": "magic", "element": "None", "target": "enemy", "cost": 2, "perStack": { "id": "rats", "power": 55 }
      }
    ],
    "ultimate": {
      "name": "Plague of Rats",
      "description": "2 rats land on every enemy, then every rat on the field detonates as a Light Blast. Each detonated rat has a 20% chance to come back.",
      "target": "allEnemies", "energyCost": 100, "detonate": "rats", "reapplyChance": 20,
      "effects": [{ "type": "stacks", "id": "rats", "count": 2 }]
    },
    "passive": {
      "name": "Infestation",
      "description": "65% chance after any enemy's turn to leave a rat on it (max 5). When an enemy with rats takes its turn, they detonate first: 40% Light magic damage per rat as a Blast (half to its neighbours). Each detonation gives Jello 8 energy. An enemy that dies with rats passes them to a neighbour.",
      "hook": "infestation", "chance": 65, "perStack": 40, "energy": 8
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
