// Relics: one item the player equips on the team-select screen; it helps the whole party for the entire fight.
//   name, description   shown on the team-select screen (leave description empty to use the generated text)
//   enabled             false = hidden from the game (the Relic picker only appears once one relic is enabled)
//   effects             what every ally gets for the whole fight. Supported: statMod, damageDealt, damageTaken, buff (a named buff).
//                       Durations are ignored (they last the fight). Each effect uses one of a unit's buff slots (max 5).
//   startSp             extra skill points at the start of the fight
//   startEnergy         every ally starts with this % of their ultimate charged
// Edit them in FloofStudio (Encounters tab).
FG.relics = {
  luckyCharm: {
    name: "Lucky Charm", enabled: false,
    description: "Example relic (turned off): the party starts the fight with 1 extra skill point.",
    startSp: 1, effects: [],
  },
  whetstone: {
    name: "Whetstone", enabled: false,
    description: "",
    effects: [{ type: "damageDealt", value: 0.1 }],
  },
};
