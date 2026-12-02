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

  // Ability type icons and role icons (placeholders for now: simple one-colour shapes; swap the files to restyle).
  icons: {
    physical: "assets/ui/icon-physical.svg",
    magic:    "assets/ui/icon-magic.svg",
    buff:     "assets/ui/icon-buff.svg",
    debuff:   "assets/ui/icon-debuff.svg",
    heal:     "assets/ui/icon-heal.svg",
  },
  enemyIcon: "assets/ui/icon-enemy.svg",   // stands in for enemies in the chat log
  roleIcons: {
    Fighter:  "assets/ui/role-fighter.svg",
    Mage:     "assets/ui/role-mage.svg",
    Support:  "assets/ui/role-support.svg",
    Tank:     "assets/ui/role-tank.svg",
    Saboteur: "assets/ui/role-saboteur.svg",
  },
};

// Turn the settings above into CSS variables (--asset-<name>) and a class (has-<name>) on the
// battle screen, so the stylesheet only uses art that exists.
FG.applyUiAssets = () => {
  const root = document.getElementById("battle-main");
  for (const [key, path] of Object.entries(FG.UI_ASSETS)) {
    if (key === "icons" || key === "roleIcons" || key === "enemyIcon") continue;
    root.classList.toggle(`has-${key}`, Boolean(path));
    if (path) root.style.setProperty(`--asset-${key}`, `url("${path}")`);
    else root.style.removeProperty(`--asset-${key}`);
  }
};
