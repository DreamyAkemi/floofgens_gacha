// Entry point.
FG.validateCharacters();
document.querySelector(".close").onclick = () => FG.$("modal").close();
FG.$("modal").onclick = e => { if (e.target === FG.$("modal")) FG.$("modal").close(); };
FG.show("home");
