// Writes godot/data/*.json: the game's data, as the browser engine sees it once loaded (overrides applied, Hard and
// Chaos fights built), for the Godot port. Functions are left out (their logic lives in the GDScript engine);
// Infinity is written as the string "Infinity" (godot/engine/data.gd turns it back into INF).
//   node tools/godot-data.js
const fs = require("fs");
const path = require("path");
const FG = require("./load-engine")();
const out = path.join(__dirname, "../godot/data");
fs.mkdirSync(out, { recursive: true });
const replacer = (k, v) => (v === Infinity ? "Infinity" : v === -Infinity ? "-Infinity" : v);
const write = (name, data) => fs.writeFileSync(path.join(out, `${name}.json`), JSON.stringify(data, replacer, 1) + "\n");

write("battle", {
  BATTLE: FG.BATTLE, ROLE_STATS: FG.ROLE_STATS, ELEMENTS: FG.ELEMENTS, ELEMENT_NONE: FG.ELEMENT_NONE, DOT_FLASH: FG.DOT_FLASH,
  WEAKNESS_ELEMENTS: FG.WEAKNESS_ELEMENTS, ROLES: FG.ROLES, PLACEHOLDER_KITS: FG.PLACEHOLDER_KITS,
  SCORING: FG.SCORING, SCORE_VERSION: FG.SCORE_VERSION, HABITS: FG.HABITS, ORB_FAMILIES: FG.ORB_FAMILIES,
});
write("buffs", {
  NAMED_BUFFS: FG.NAMED_BUFFS, STACK_TYPES: FG.STACK_TYPES, CHARGE_TYPES: FG.CHARGE_TYPES, PYRE: FG.PYRE,
  IMPLANT: FG.IMPLANT, PROVOKE: FG.PROVOKE, COVER: FG.COVER,
});
write("voice", FG.VOICE_LINES);
write("characters", FG.characters);
write("enemies", { enemies: FG.enemies, encounters: FG.encounters, ENEMY_ART: FG.ENEMY_ART, CHAOS_TIP: FG.CHAOS_TIP,
  ENCOUNTER_GUIDE: FG.ENCOUNTER_GUIDE, ENCOUNTER_GUIDE_NOTE: FG.ENCOUNTER_GUIDE_NOTE });
write("relics", FG.relics);
write("skins", { SKINS: FG.SKINS, ASCENSIONS_ON: FG.ASCENSIONS_ON, ASCENSIONS: FG.ASCENSIONS });
write("alpha", { VERSION: FG.VERSION, ALPHA: FG.ALPHA });
write("endless", { ENDLESS: FG.ENDLESS, ENDLESS_ITEMS: FG.ENDLESS_ITEMS });
write("ascension", { ASCENSION: FG.ASCENSION, ASCENSION_EVENTS: FG.ASCENSION_EVENTS, ASCENSION_SHRINE: FG.ASCENSION_SHRINE });
console.log(`data written to godot/data/ (${fs.readdirSync(out).length} files)`);
