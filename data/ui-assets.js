// Art assets for the battle screen. Leave an entry null to use the built-in CSS look.
// Paths are relative to index.html. To use your own art, drop the file into assets/ui/ and put its path here.
FG.UI_ASSETS = {
  background: null,    // parchment texture that fills the board
  cornerLeaves: null,  // transparent overlay (same size as the board) with the leaf decorations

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

// Turn the settings above into CSS variables the stylesheet can use.
FG.applyUiAssets = () => {
  const root = document.getElementById("battle-main");
  for (const key of ["background", "cornerLeaves"]) {
    if (FG.UI_ASSETS[key]) root.style.setProperty(`--asset-${key}`, `url("${FG.UI_ASSETS[key]}")`);
    else root.style.removeProperty(`--asset-${key}`);
  }
};
