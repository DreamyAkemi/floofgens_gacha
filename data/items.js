// Items you can equip for a fight (not in the game yet, and the board has no bar for them; Endless perks are separate, see data/endless.js).
//
// Planned shape of an item:
//   FG.ITEMS.<id> = { name, description, icon: "assets/items/<file>.webp", uses: 1, ...effect }
// FG.INVENTORY_SLOTS is how many can be equipped, FG.loadout lists the equipped item ids (null = empty slot).
FG.ITEMS = {};
FG.INVENTORY_SLOTS = 6;
FG.loadout = Array(FG.INVENTORY_SLOTS).fill(null);
