// Compares two supports next to Jello (DPS) and Knotanother (tank) against a stand-in 3000 HP boss, everyone played by the lookahead bot.
//   node tools/compare-support.js [fights=150] [supportA=Oarebt] [supportB=Mlem]
// Runs once against a boss weak to Light and once against a boss that is not (so Mlem's implant matters and Oarebt's weakness buff does not).
// (FloofStudio's Balance Lab does the same for any two teams.)
const FG = require("./load-engine.js")();
const FIGHTS = Number(process.argv[2]) || 150;
const [A, B] = [process.argv[3] || "Oarebt", process.argv[4] || "Mlem"];

const line = (label, r) => {
  console.log(`${label.padEnd(12)} win ${(100 * r.winRate).toFixed(0).padStart(3)}%  actions ${r.actions.toFixed(1).padStart(5)}  time ${r.time.toFixed(0).padStart(4)}  boss turns ${r.bossTurns.toFixed(1).padStart(4)}  ally turns ${r.allyTurns.toFixed(1).padStart(4)} (+${r.freeTurns.toFixed(1)} free)  alive ${r.survivors.toFixed(2)}  HP left ${(100 * r.hpLeft).toFixed(0)}%`);
  console.log("    per fight: " + Object.entries(r.used).sort((x, y) => y[1] - x[1]).map(([k, v]) => `${k} ${v.toFixed(1)}`).join(", "));
};

for (const [title, weaknesses] of [["LIGHT-WEAK boss (3000 HP)", ["Light"]], ["NON-LIGHT boss, weak to Water (3000 HP)", ["Water"]]]) {
  console.log(`\n=== ${title}: Jello + Knotanother + support, ${FIGHTS} fights each, lookahead bot (clear stats over won fights) ===`);
  for (const support of [A, B]) {
    line(support, FG.labRun({ team: ["Jello", support, "Knotanother"], encounter: { boss: { weaknesses } }, smart: true }, FIGHTS));
  }
}
