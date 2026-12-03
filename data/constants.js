// Shared game constants. Names here must match the values used in data/characters.js.
window.FG = window.FG || {};

FG.ELEMENTS = {
  Water:   { icon: "assets/icons/water.svg",   color: "#65cffa" },
  Fire:    { icon: "assets/icons/fire.svg",    color: "#ff825d" },
  Wind:    { icon: "assets/icons/wind.svg",    color: "#8de7bf" },
  Thunder: { icon: "assets/icons/thunder.svg", color: "#ffd84d" },
  Earth:   { icon: "assets/icons/earth.svg",   color: "#d6ab72" },
  Light:   { icon: "assets/icons/light.svg",   color: "#ffe092" },
  Dark:    { icon: "assets/icons/dark.svg",    color: "#c2a0f4" },
  Cosmic:  { icon: "assets/icons/cosmic.svg",  color: "#cfa7ff" },
};

// Non-elemental damage: set `element: "None"` on an ability. Nobody is weak to it, so it never gets a weakness bonus.
FG.ELEMENT_NONE = { icon: "assets/icons/none.svg", color: "#d8d0c0" };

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

// rank is only used for sorting. Rarity = how rare to pull, not how strong.
FG.RARITIES = {
  SSR: { rank: 3 },
  SR:  { rank: 2 },
  R:   { rank: 1 },
};
