// Art assets for the battle screen. Set an entry to null to fall back to the built-in CSS look.
// Paths are relative to index.html. Raw art lives in assets-src/ui/; run
//   python3 tools/process-ui-assets.py
// to clean it up and write the web-ready versions into assets/ui/.
FG.UI_ASSETS = {
  background:    "assets/ui/battle-background.webp",  // parchment board with leaf corners (corners keep their shape, the middle stretches)
  cardFrame:     "assets/ui/card-frame.webp",         // frame drawn over every character/enemy card
  nameRibbon:    "assets/ui/name-ribbon.webp",        // painted strip behind enemy names
  ribbon:        "assets/ui/ribbon.webp",             // plain ribbon: wave label, enemy move labels
  fancyRibbon:   "assets/ui/fancy-ribbon.webp",       // the long ribbon across the middle
  button:        "assets/ui/button.webp",             // Fast / Leave / general buttons
  abilityButton: "assets/ui/skill-button.webp",       // ability buttons
  skillPoint:    "assets/ui/skillpoint.webp",         // a full skill point
  skillPointEmpty: "assets/ui/skillpoint-empty.webp", // an empty skill point (also the ultimate gauge frame)
  vine:          "assets/ui/ornate.webp",             // leaf decoration on the action panel corners

  // Ability button icons (placeholders for now: simple one-colour shapes)
  icons: {
    basic:    "assets/ui/icon-sword.svg",
    attack:   "assets/ui/icon-bolt.svg",
    buff:     "assets/ui/icon-sparkle.svg",
    ultimate: "assets/ui/icon-burst.svg",
    heal:     "assets/ui/icon-heart.svg",
    shield:   "assets/ui/icon-shield.svg",
  },
};

// Turn the settings above into CSS variables (--asset-<name>) and a class (has-<name>) on the
// battle screen, so the stylesheet only uses art that exists.
FG.applyUiAssets = () => {
  const root = document.getElementById("battle-main");
  for (const [key, path] of Object.entries(FG.UI_ASSETS)) {
    if (key === "icons") continue;
    root.classList.toggle(`has-${key}`, Boolean(path));
    if (path) root.style.setProperty(`--asset-${key}`, `url("${path}")`);
    else root.style.removeProperty(`--asset-${key}`);
  }
};
