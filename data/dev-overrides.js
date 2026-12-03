// Edits made in the in-game dev panel (open the site with ?dev, or press F2). Do not hand-edit:
// use the panel's "Export" button, then replace this file with the download.
//   battle / roleStats / enemies : { "dotted.path": value }        e.g. "energySkill.2": 25
//   characters                   : { "Jello": { "basic.power": 90 } }
FG.OVERRIDES = {
 "battle": {},
 "roleStats": {},
 "characters": {
  "Mlem": {
   "ultimate.name": "Matrix Breach",
   "basic.name": "Scratch.exe",
   "moves.0.name": "Zero-Day",
   "moves.1.name": "Littering",
   "passive.description": "At the start of each wave, implants a random [Weakness] on a random enemy (same rules as Implant). Whenever Mlem debuffs an enemy, he gains [Overclocked].\n[Overclocked] : SPD +20%, Cosmic DMG +20% 2T\n[Weakness] : Implants an elemental weakness, 3T",
   "passive.name": "Fueled by Taurine",
   "ultimate.description": "Deals (110% MATK, Blast) Cosmic Magic damage to the target and adjacent targets. Inflicts [Corrupted] on every enemy hit.\n[Corrupted] : DEF -20%, MDEF -20%, 3T"
  }
 },
 "enemies": {}
};
