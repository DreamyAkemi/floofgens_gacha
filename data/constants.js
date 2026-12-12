// Shared game constants. Names here must match the values used in data/characters.js.
window.FG = window.FG || {};

FG.ELEMENTS = {
  Water:   { icon: "assets/icons/water.webp",   color: "#65cffa" },
  Fire:    { icon: "assets/icons/fire.webp",    color: "#ff825d" },
  Wind:    { icon: "assets/icons/wind.webp",    color: "#8de7bf" },
  Thunder: { icon: "assets/icons/thunder.webp", color: "#ffd84d" },
  Earth:   { icon: "assets/icons/earth.webp",   color: "#d6ab72" },
  Light:   { icon: "assets/icons/light.webp",   color: "#ffe092" },
  Dark:    { icon: "assets/icons/dark.webp",    color: "#c2a0f4" },
  Cosmic:  { icon: "assets/icons/cosmic.webp",  color: "#cfa7ff" },
};

// Non-elemental damage: set `element: "None"` on an ability. Nobody is weak to it, so it never gets a weakness bonus.
FG.ELEMENT_NONE = { icon: "assets/icons/none.webp", color: "#a8a8a8" };
// The colour a card flashes when a damage-over-time debuff ticks on it (keyed by the tick's vfx) or a debuff costs it its turn.
// A new DoT: give its tick a vfx id and add its colour here.
FG.DOT_FLASH = { burnTick: "#ff7a1f", venomBurst: "#7fd34e", paralyzed: "#ffd23a" };

// Elements that can be a weakness. Cosmic is an ally-only attacking element:
// enemies never use it and nobody is weak to it.
FG.WEAKNESS_ELEMENTS = Object.keys(FG.ELEMENTS).filter(e => e !== "Cosmic");

FG.ROLES = {
  Fighter:  "High single-target damage",
  Mage:     "Area damage; less single-target than a Fighter",
  Support:  "Healing and/or niche buffs",
  Tank:     "Provoke or shields",
  Saboteur: "Debuffs that make enemies less dangerous",
};

