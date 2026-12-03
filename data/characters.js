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
    "basic": {
      "name": "Cheese Toss",
      "description": "Hurls cheese for 80% Light magic damage to one enemy, then every rat on the field piles on the same target for 40% each.",
      "damageType": "magic", "power": 80, "target": "enemy", "spGain": 1, "ratFollow": 40
    },
    "moves": [
      {
        "name": "Call the Pack",
        "description": "Choose an ally: 2 rats climb onto them (max 3 rats on the field; the oldest is replaced).",
        "target": "ally", "cost": 1,
        "effects": [{ "type": "summon", "name": "Rat", "count": 2, "max": 3, "hp": 90, "def": 20, "mdef": 20 }]
      },
      {
        "name": "Stampede",
        "description": "Every rat charges the target: 50% Light magic damage each, and 25% to the enemies beside it. Needs a rat.",
        "damageType": "magic", "power": 50, "adjacentPower": 25, "aoe": "spread", "byRats": true,
        "target": "enemy", "cost": 2
      }
    ],
    "ultimate": {
      "name": "Plague of Rats",
      "description": "Fills the field with rats (3), then each rat hits EVERY enemy for 60% Light magic damage. Rats deal +50% damage for the next 2 turns.",
      "damageType": "magic", "power": 60, "byRats": true, "target": "allEnemies", "energyCost": 120,
      "effects": [
        { "type": "summon", "name": "Rat", "fill": true, "max": 3, "hp": 90, "def": 20, "mdef": 20 },
        { "type": "summonBoost", "to": "self", "value": 0.5, "duration": 3 }
      ]
    },
    "passive": {
      "name": "Expendables",
      "description": "When a rat dies it explodes: 30% Light magic damage to a random enemy, and Jello gains 12 energy. If an enemy killed it, the blast also hits the ally it was riding for 15% (never lethal).",
      "ratExplosion": { "power": 30, "energy": 12, "hostPower": 15 }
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
