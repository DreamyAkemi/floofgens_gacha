// Loads the same browser scripts into Node (shared FG global) for tests and the simulator.
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const FILES = [
  "data/constants.js", "data/characters.js", "data/battle-config.js", "data/buffs.js", "data/stats.js", "data/enemies.js", "data/alpha.js", "data/ui-assets.js", "data/relics.js", "data/vfx-data.js", "data/fx-library.js", "data/fx-drla.js", "data/fx-common.js", "data/fx-jello.js", "data/fx-oarebt.js", "data/fx-erlyn.js", "data/fx-knot.js", "data/fx-mlem.js", "data/fx-soloko.js", "data/fx-godking.js", "data/fx-saffra.js", "data/fx-polar.js", "js/fx-core.js", "data/audio-data.js", "data/voice-lines.js", "js/voice.js",
  "js/engine/rng.js", "js/engine/damage.js", "js/engine/abilities.js", "js/engine/lint.js", "js/engine/relics.js", "data/skins.js", "data/dev-overrides.js", "js/engine/overrides.js",
  "js/engine/battle.js", "js/engine/passives.js", "js/engine/autoplay.js", "js/engine/lab.js", "js/engine/stats.js", "data/endless.js", "js/engine/endless.js", "data/ascension.js", "data/ascension-events.js", "js/engine/ascension.js", "studio/js/core.js", "studio/js/github.js", "studio/js/assets-core.js", "studio/js/schema.js", "studio/js/music-core.js",
];

module.exports = ({ overrides = true } = {}) => {
  const ctx = { console };
  if (!overrides) ctx.FG = { NO_OVERRIDES: true };   // plain data files: the Studio / its tests apply overrides themselves
  ctx.window = ctx;
  vm.createContext(ctx);
  for (const f of FILES) {
    const file = path.join(__dirname, "..", f);
    vm.runInContext(fs.readFileSync(file, "utf8"), ctx, { filename: file });
  }
  return ctx.FG;
};
