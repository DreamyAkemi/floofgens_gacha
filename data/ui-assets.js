// Art assets for the battle screen. Set an entry to null to fall back to the built-in CSS look.
// Paths are relative to index.html. Raw art lives in assets-src/ui/; run
//   python3 tools/process-ui-assets.py
// to clean it up and write the web-ready versions into assets/ui/.
// (FloofStudio bumps this itself when it replaces an image in assets/ui.) Bump it whenever an image in assets/ui is replaced, so browsers do not keep showing the old file.
FG.UI_META = { version: 3 };
FG.asset = path => path && `${path}?v=${FG.UI_META.version}`;

FG.UI_ASSETS = {
  background:    "assets/ui/battle-background.webp",  // parchment board with leaf corners (corners keep their shape, the middle stretches)
  menuCardFrame: "assets/ui/menu-card-frame.webp",    // frame of the character cards in the Characters menu (circle slot at the bottom holds the role icon)
  cardFrame:     "assets/ui/card-frame.webp",         // parchment card every character/enemy sits on
  nameRibbon:    "assets/ui/name-ribbon.webp",        // green banner under the active character's portrait
  ribbon:        "assets/ui/ribbon.webp",             // brown torn ribbon (not used yet)
  fancyRibbon:   "assets/ui/fancy-ribbon.webp",       // not used any more: the middle banner is drawn in code (js/nameplate.js)
  button:        "assets/ui/button.webp",             // parchment label: wave label, enemy move labels, Fast / Leave and general buttons
  abilityButton: "assets/ui/skill-button.webp",       // ability buttons
  skillPoint:    "assets/ui/skillpoint.webp",         // a full skill point
  skillPointEmpty: "assets/ui/skillpoint-empty.webp", // an empty skill point (also the ultimate gauge frame)
  hpBar:         "assets/ui/hp-bar.webp",             // health bar fill (tiles sideways; enemies get it tinted red)
  vine:          "assets/ui/ornate.webp",             // leaf decoration on the action panel corners

  // Ability type icons and role icons (placeholders for now: simple one-colour shapes; swap the files to restyle).
  icons: {
    physical: "assets/ui/icon-physical.webp",
    magic:    "assets/ui/icon-magic.webp",
    buff:     "assets/ui/icon-buff.webp",
    debuff:   "assets/ui/icon-debuff.webp",
    heal:     "assets/ui/icon-heal.webp",
  },
  // small badges shown on the edge of a card while a buff/debuff is active
  statusIcons: {
    atk: "assets/ui/status-atk.svg", matk: "assets/ui/status-matk.svg", def: "assets/ui/status-def.svg", mdef: "assets/ui/status-mdef.svg",
    dmg: "assets/ui/status-dmg.svg", taunt: "assets/ui/status-taunt.svg", shield: "assets/ui/status-shield.svg",
    venom: "assets/ui/status-venom.svg", burrow: "assets/ui/status-burrow.svg", corrupt: "assets/ui/status-corrupt.svg",
    guard: "assets/ui/status-guard.svg", vuln: "assets/ui/status-vuln.svg", rat: "assets/ui/status-rat.svg", sleep: "assets/ui/status-sleep.svg",
    spd: "assets/ui/status-spd.svg", regen: "assets/ui/status-regen.svg", paralyze: "assets/ui/status-paralyze.svg", mark: "assets/ui/status-mark.svg",
    provoke: "assets/ui/status-provoke.svg", dread: "assets/ui/status-dread.svg", burn: "assets/ui/status-burn.svg",
    dodge: "assets/ui/status-dodge.svg", cheer: "assets/ui/status-cheer.svg",
  },
  enemyIcon: "assets/ui/icon-enemy.svg",   // stands in for enemies in the chat log
  roleIcons: {
    Fighter:  "assets/ui/role-fighter.webp",
    Mage:     "assets/ui/role-mage.webp",
    Support:  "assets/ui/role-support.webp",
    Tank:     "assets/ui/role-tank.webp",
    Saboteur: "assets/ui/role-saboteur.webp",
  },
};

// Turn the settings above into CSS variables (--asset-<name>) and a class (has-<name>) on the
// battle screen, so the stylesheet only uses art that exists.
FG.applyUiAssets = () => {
  const root = document.getElementById("battle-main");
  for (const [key, path] of Object.entries(FG.UI_ASSETS)) {
    if (key === "icons" || key === "roleIcons" || key === "enemyIcon" || key === "statusIcons") continue;
    root.classList.toggle(`has-${key}`, Boolean(path));
    if (path) root.style.setProperty(`--asset-${key}`, `url("${FG.asset(path)}")`);
    else root.style.removeProperty(`--asset-${key}`);
  }
};
