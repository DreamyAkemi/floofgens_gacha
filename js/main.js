// Entry point: wires up the page.
FG.validateCharacters();
FG.populateFilterOptions();

const rarityButtons = document.querySelectorAll("[data-r]");
rarityButtons.forEach(b => b.onclick = () => {
  FG.filters.rarity = b.dataset.r;
  rarityButtons.forEach(x => x.classList.toggle("on", x === b));
  FG.renderRoster();
FG.applyUiAssets();

// Switch between the character archive and the battle screen.
const showView = battle => {
  FG.$("archive-main").hidden = battle;
  FG.$("battle-main").hidden = !battle;
  FG.$("nav-characters").classList.toggle("active", !battle);
  FG.$("nav-battle").classList.toggle("active", battle);
  if (battle && FG.$("battle-board").hidden) FG.showSetup();
};
FG.$("nav-characters").onclick = () => showView(false);
FG.$("nav-battle").onclick = () => showView(true);
});

for (const id of ["search", "element", "role", "sort"]) {
  FG.$(id).addEventListener(id === "search" ? "input" : "change", FG.renderRoster);
}

FG.$("reset").onclick = () => {
  FG.$("search").value = "";
  FG.$("element").value = "";
  FG.$("role").value = "";
  FG.$("sort").value = "name";
  document.querySelector('[data-r=""]').click();
};

document.querySelector(".close").onclick = () => FG.$("modal").close();
FG.$("modal").onclick = e => { if (e.target === FG.$("modal")) FG.$("modal").close(); };
document.querySelectorAll("[data-demo]").forEach(b => b.onclick = FG.openComingSoon);

FG.renderRoster();

// Switch between the character archive and the battle screen.
const showView = battle => {
  FG.$("archive-main").hidden = battle;
  FG.$("battle-main").hidden = !battle;
  FG.$("nav-characters").classList.toggle("active", !battle);
  FG.$("nav-battle").classList.toggle("active", battle);
  if (battle && FG.$("battle-board").hidden) FG.showSetup();
};
FG.$("nav-characters").onclick = () => showView(false);
FG.$("nav-battle").onclick = () => showView(true);
