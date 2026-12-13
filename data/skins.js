// Portrait skins: picked on a character's profile (Characters screen), remembered in this browser, and used everywhere
// that character's portrait shows (roster, team select, battle cards, cut-ins). Pure cosmetics: no gameplay effect.
// Add one in FloofStudio: Data tab, pick the character, "Skins" section (it uploads a 680x680 transparent webp to
// assets/portraits/skins/). Or by hand: drop the webp there and list it here. The code that applies them is js/skins.js.
FG.SKINS = {
  DRLa:  [{ id: "christmas", name: "Candy Cane", image: "assets/portraits/skins/drla-christmas.webp" },
    { id: "ascended", name: "Elemental Ascension", image: "assets/portraits/skins/drla-ascended.webp", ascended: "Water", unlock: "drla" }],
  Jello: [{ id: "christmas", name: "Reindeer Games", image: "assets/portraits/skins/jello-christmas.webp" },
    { id: "ascended", name: "Elemental Ascension", image: "assets/portraits/skins/jello-ascended.webp", ascended: "Light", unlock: "jello" },
    { id: "chaos", name: "Corrupted", image: "assets/portraits/skins/jello-chaos.webp", chaos: "alphaEasy" }],
  Oarebt: [{ id: "lunar", name: "Lunar Festival", image: "assets/portraits/skins/oarebt-lunar.webp" }],
  Erlyn: [{ id: "lunar", name: "Lunar Festival", image: "assets/portraits/skins/erlyn-lunar.webp" }],
  Mlem: [{ id: "pyjama", name: "Pyjama Party", image: "assets/portraits/skins/mlem-pyjama.webp" },
    { id: "ascended", name: "Elemental Ascension", image: "assets/portraits/skins/mlem-ascended.webp", ascended: "Cosmic", unlock: "mlem" }],
  Soloko: [{ id: "summer", name: "Summer Vibes", image: "assets/portraits/skins/soloko-summer.webp" }],
  Knotanother: [{ id: "summer", name: "Summer Vibes", image: "assets/portraits/skins/knotanother-summer.webp" }],
  Polar: [{ id: "summer", name: "Summer Vibes", image: "assets/portraits/skins/polar-summer.webp" }],
  Godking: [{ id: "foodservice", name: "Food Service", image: "assets/portraits/skins/godking-foodservice.webp" }],
  Saffra: [{ id: "foodservice", name: "Food Service", image: "assets/portraits/skins/saffra-foodservice.webp" }],
};

// "Chaos" skins (`chaos: <stage id>`): the corrupted frame and dark wisps (style.css .asc-chaos, .fcard.corrupted), locked until
// that stage is cleared on Chaos with the character in the party (FG.checkChaosSkins in js/skins.js, called on a Chaos win).
// Each Chaos stage favours a few characters (data/enemies.js FG.CHAOS_FIGHTS): their Chaos skin is the stage's reward.

// Elemental Ascension skins are switched off for now: while false they are not offered anywhere (pickers, Gauntlet unlocks),
// and anyone wearing one is back on the default portrait. The trials below stay, ready to switch back on.
FG.ASCENSIONS_ON = false;

// "Elemental Ascension" skins: a gold frame and the element's particles on the portrait (style.css .asc-*), locked until
// the character's Gauntlet trial is done. Each trial: win the Gauntlet with that character in the party, plus a feat
// that shows their kit off. `met(run)` reads a finished run (run.feats is counted by js/engine/endless.js);
// `progress(run)` is the line shown on the trial. Unlocks are remembered in this browser (js/skins.js).
FG.ASCENSIONS = {
  jello: {
    character: "Jello",
    text: "Win the Gauntlet with Jello in your party, detonate 1,000 [Rats] stacks during that run, and finish the Round 10 boss with a rat explosion.",
    met: run => run.status === "won" && run.team.includes("Jello") && (run.feats || {}).rats >= 1000 && Boolean((run.feats || {}).lastBossByRats),
    progress: run => `Rats detonated: ${((run.feats || {}).rats || 0).toLocaleString()} / 1,000`,
  },
  drla: {
    character: "DRLa",
    text: "Win the Gauntlet with DRLa in your party, and during that run, have DRLa deal 1,000 or more damage in a single hit.",
    met: run => run.status === "won" && run.team.includes("DRLa") && ((run.feats || {}).bigHit || {}).DRLa >= 1000,
    progress: run => `Biggest hit: ${(((run.feats || {}).bigHit || {}).DRLa || 0).toLocaleString()} / 1,000`,
  },
  mlem: {
    character: "Mlem",
    text: "Win the Gauntlet with Mlem in your party, and use Littering 10 times during that run.",
    met: run => run.status === "won" && run.team.includes("Mlem") && (((run.feats || {}).used || {})["Mlem:Littering"] || 0) >= 10,
    progress: run => `Cans littered: ${(((run.feats || {}).used || {})["Mlem:Littering"] || 0)} / 10`,
  },
};
