// Entry point.
FG.validateCharacters();
document.querySelector(".close").onclick = () => FG.$("modal").close();
FG.$("modal").onclick = e => { if (e.target === FG.$("modal")) FG.$("modal").close(); };
if (/[?&]fxstage\b/.test(location.search)) FG.fx.stage();   // FloofStudio's VFX preview: a still battle board
else FG.show("home");

// The phone's Back button (the Android app calls this; true = handled, false = leave the app in the background).
// Closes what is open first; in a fight it never leaves the battle (use the ✕ button for that).
FG.backButton = () => {
  const esc = () => document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
  const pop = FG.$("info-pop"), opts = FG.$("options-panel");
  if (pop && !pop.hidden) { pop.hidden = true; return true; }
  const tut = FG.$("screen-tutorial");
  if (tut && !tut.hidden && tut.classList.contains("tut-open")) { FG.$("tut-close").click(); return true; }
  const log = FG.$("chat-wrap");
  if (log && log.classList.contains("open")) { FG.$("chat-close").click(); return true; }
  if (FG.$("modal").open) { FG.$("modal").close(); return true; }
  if (opts && !opts.hidden) { esc(); return true; }
  if (!FG.$("battle-board").hidden) { esc(); return true; }
  if (FG.$("screen-home").hidden) { FG.show("home"); return true; }
  return false;
};
