// Entry point.
FG.validateCharacters();
document.querySelector(".close").onclick = () => FG.$("modal").close();
FG.$("modal").onclick = e => { if (e.target === FG.$("modal")) FG.$("modal").close(); };
if (/[?&]fxstage\b/.test(location.search)) FG.fx.stage();   // FloofStudio's VFX preview: a still battle board
else FG.show("home");
