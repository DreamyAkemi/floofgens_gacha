// Filter / sort state for the roster, and the function that applies it.
FG.filters = { rarity: "" };

FG.populateFilterOptions = () => {
  for (const [id, values] of [["element", FG.ELEMENTS], ["role", FG.ROLES]]) {
    for (const v of Object.keys(values)) FG.$(id).add(new Option(v, v));
  }
};

FG.getVisibleCharacters = () => {
  const q = FG.$("search").value.toLowerCase();
  const element = FG.$("element").value;
  const role = FG.$("role").value;
  const { rarity } = FG.filters;

  const list = FG.characters.filter(c =>
    c.name.toLowerCase().includes(q) &&
    (!rarity || c.rarity === rarity) &&
    (!element || c.element === element) &&
    (!role || c.role === role));

  if (FG.$("sort").value === "rarity") {
    list.sort((a, b) =>
      FG.RARITIES[b.rarity].rank - FG.RARITIES[a.rarity].rank || a.name.localeCompare(b.name));
  }
  return list;
};
