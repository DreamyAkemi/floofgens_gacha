// Replays a fight exported from the result screen ("Export log") and checks it ends the same way.
//   node tools/replay-log.js <log.json> [--steps]     --steps prints every decision with HP at that moment
// Same seed + same decisions = same fight, as long as the game data has not changed since; after a balance change the
// replay shows how the same choices would play out now (it may then stop early if a choice is no longer possible).
const fs = require("fs");
const FG = require("./load-engine")();
const file = process.argv[2];
if (!file) { console.log("usage: node tools/replay-log.js <log.json> [--steps]"); process.exit(1); }
const L = JSON.parse(fs.readFileSync(file, "utf8"));
const enc = FG.encounters[L.encounter.id];
if (!enc) { console.log(`Unknown fight "${L.encounter.id}"`); process.exit(1); }
const team = L.team.map(n => FG.characters.find(c => c.name === n));
const s = FG.startBattle(team, enc, L.seed, { relic: L.relic || "" });
const hp = list => list.map(u => `${u.name} ${u.hp}/${u.maxHp}`).join(", ");
let stopped = null;
for (const d of L.decisions) {
  if (s.phase !== "player") { stopped = `the fight ended before decision ${d.n}`; break; }
  const actor = s.allies[s.active];
  if (actor.name !== d.actor) { stopped = `decision ${d.n}: ${actor.name} is up, the log has ${d.actor}`; break; }
  if (process.argv.includes("--steps")) console.log(`${String(d.n).padStart(3)}. ${d.actor}: ${d.ability}${d.targetName ? ` -> ${d.targetName}` : ""}  (think ${(d.thinkMs / 1000).toFixed(1)}s)  | ${hp(s.enemies.filter(e => e.alive))}`);
  try { FG.act(s, d.key, d.target || undefined); } catch (e) { stopped = `decision ${d.n} is not possible now: ${e.message}`; break; }
}
console.log(`${L.encounter.name}: ${L.team.join(" + ")}, seed ${L.seed}, game ${L.gameVersion}${L.tweaked ? " (dev tweaks were on)" : ""}`);
console.log(`logged: ${L.result} in ${L.actionCount} actions, ${L.decisions.length} decisions, ${L.realSeconds}s of real time`);
console.log(`replay: ${s.result || s.phase} in ${s.actionCount} actions${stopped ? ` (stopped: ${stopped})` : ""}`);
const same = !stopped && s.result === L.result && s.actionCount === L.actionCount && JSON.stringify(s.allies.map(a => a.hp)) === JSON.stringify(L.final.allies.map(a => a.hp));
console.log(same ? "identical to the log" : "differs from the log (game data changed since, or the log was played with dev tweaks)");
process.exitCode = same ? 0 : 2;
