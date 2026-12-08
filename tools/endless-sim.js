// Simulated Endless runs with the auto-player, to check the round curve.
// Usage: node tools/endless-sim.js [runs=40] [seed=1]
// Each run: a random party of playable characters, the auto-player fights, and it takes a random item from each offer.
// Prints how far runs get, and how long rounds last. The auto-player is weaker than a person, so read the numbers as a floor.
const FG = require("./load-engine")();
const runs = Number(process.argv[2] || 40), seed0 = Number(process.argv[3] || 1);
const playable = FG.characters.filter(c => FG.ALPHA.characters.includes(c.name));
const reached = {}, roundActions = {}, deathsBy = {};
let wins = 0;
for (let n = 0; n < runs; n++) {
  const rng = FG.makeRng(seed0 * 1000 + n);
  const team = rng.shuffle(playable.slice()).slice(0, 3);
  const run = FG.Endless.newRun(team, seed0 * 7777 + n);
  for (;;) {
    const s = FG.Endless.startRound(run);
    let guard = 0;
    while (s.phase === "player" && guard++ < 3000) { const a = FG.autoChoose(s); FG.act(s, a.key, a.targetId); }
    (roundActions[run.round] = roundActions[run.round] || []).push(s.actionCount - s.endless.firstAction);
    FG.Endless.endRound(run, s);
    if (run.status === "lost" || s.phase !== "won") { reached[run.round] = (reached[run.round] || 0) + 1; break; }
    if (run.status === "won") { wins += 1; reached.won = (reached.won || 0) + 1; break; }
    while (run.status === "picking") { if (rng.next() < 0.5) FG.Endless.reroll(run); FG.Endless.pick(run, rng.pick(run.offer.items)); }
  }
}
const avg = a => Math.round(a.reduce((x, y) => x + y, 0) / a.length);
console.log(`${runs} runs, ${wins} won all ${FG.ENDLESS.rounds} rounds`);
console.log("Runs that ended in each round:", JSON.stringify(reached));
console.log("Average actions per round:", Object.entries(roundActions).map(([r, a]) => `R${r} ${avg(a)} (${a.length})`).join(" · "));
