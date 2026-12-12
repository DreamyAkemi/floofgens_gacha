// v0.2 alpha: only these characters and fights can be played; everything else is shown greyed out.
// Open the site with ?dev (see js/dev-panel.js) to unlock everything for testing.
FG.VERSION = "0.5.0";   // shown on the title screen
FG.ALPHA = {
  characters: ["Knotanother", "Jello", "Mlem", "Oarebt", "DRLa", "Soloko", "Erlyn", "Godking", "Saffra", "Polar"],
};
FG.isPlayable = c => FG.devOn || FG.ALPHA.characters.includes(c.name);
FG.isFightOpen = id => FG.devOn || Boolean(FG.encounters[id].alpha);
