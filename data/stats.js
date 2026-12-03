// Base stats come from the character's role. Fixed: no levels, no duplicates.
// To tune one character, add a "stats" object to them in data/characters.js
// (e.g. "stats": { "hp": 1100, "def": 80 }); it overrides just those numbers.
FG.ROLE_STATS = {
  //          HP    ATK  MATK  DEF  MDEF  SPD
  Fighter:  { hp:  900, atk: 120, matk:  60, def:  70, mdef:  40, spd: 105 },  // high ATK, low MDEF
  Mage:     { hp:  800, atk:  60, matk: 125, def:  40, mdef:  70, spd: 95 },  // high MATK, low DEF
  Support:  { hp:  950, atk:  70, matk:  90, def:  60, mdef:  60, spd: 100 },  // average; override per character
  Tank:     { hp: 1400, atk:  80, matk:  60, def: 110, mdef: 100, spd: 85 },  // high HP, DEF and MDEF
  Saboteur: { hp:  850, atk:  90, matk:  90, def:  55, mdef:  55, spd: 110 },  // average, a bit squishy
};

FG.getStats = c => Object.assign({}, FG.ROLE_STATS[c.role], c.stats || {});
