// Balance simulator: auto-plays many battles with random teams and prints win rates.
//   node tools/simulate.js [fightsPerEncounter=2000] [encounterId]
const FG = require("./load-engine")();

const fights = Number(process.argv[2]) || 2000;
const only = process.argv[3] && !process.argv[3].startsWith("--") ? process.argv[3] : undefined;
const smart = process.argv.includes("--smart");   // lookahead player: much slower, plays rotations (buffs, turn tricks) properly
console.log(`Simulating ${fights} fights per encounter with random teams of 3${smart ? " (lookahead player)" : ""}\n`);
const res = FG.simulate({ fights, only, smart });
for (const e of res.encounters) {
  console.log(`${e.name.padEnd(18)} win ${(100 * e.winRate).toFixed(1)}%   avg actions ${e.actions.toFixed(1)}   avg survivors ${e.survivors.toFixed(2)}/3`);
}
console.log("\nWin rate when on the team (all encounters combined):");
for (const [name, r] of Object.entries(res.byChar).sort((a, b) => b[1].w / b[1].n - a[1].w / a[1].n)) {
  console.log(`  ${name.padEnd(12)} ${r.role.padEnd(9)} ${(100 * r.w / r.n).toFixed(1)}%`);
}
