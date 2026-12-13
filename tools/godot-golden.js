// Writes godot/tests/golden/*.json: records from the browser engine that the Godot port must reproduce exactly.
//   node tools/godot-golden.js
const fs = require("fs");
const path = require("path");
const FG = require("./load-engine")();
const out = path.join(__dirname, "../godot/tests/golden");
fs.mkdirSync(out, { recursive: true });
const write = (name, data) => fs.writeFileSync(path.join(out, name), JSON.stringify(data));

// the random numbers
const seeds = [0, 1, 7, 42, 123456, 4294967295, 2654435769].map(seed => {
  const r = FG.makeRng(seed);
  const values = Array.from({ length: 200 }, () => r.next());
  return { seed, values, state: r.state() };
});
const r = FG.makeRng(42);
const shuffle42 = r.shuffle([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
write("rng.json", { seeds, shuffle42, pickAfter: r.pick([10, 20, 30, 40, 50]) });
console.log("golden records written to godot/tests/golden/");

// seeded auto-played battles: every log line and every event, for teams that cover every real kit, on every tier
const TEAMS = [["DRLa", "Jello", "Erlyn"], ["Knotanother", "Mlem", "Oarebt"], ["Godking", "Saffra", "Polar"], ["Soloko", "DRLa", "Mlem"],
  ["Jello", "Oarebt", "Saffra"], ["Polar", "Erlyn", "Knotanother"], ["Bob", "Godking", "Soloko"]];
const byName = n => FG.characters.find(c => c.name === n);
const fights = [];
let k = 0;
for (const base of ["alphaEasy", "alphaHard", "desert", "frost", "briar"]) for (const tier of ["", "Hard", "Chaos"]) for (let j = 0; j < 2; j++) {
  const team = TEAMS[k % TEAMS.length], encounter = base + tier, seed = 1000 + 37 * k;
  k++;
  const s = FG.autoFight(team.map(byName), FG.encounters[encounter], seed);
  fights.push({ team, encounter, seed, result: s.result, actionCount: s.actionCount, sp: s.sp, log: s.log, events: s.events });
}
write("battles.json", fights);
console.log(`${fights.length} battles: ${fights.filter(f => f.result === "won").length} won`);

// the lookahead player (the in-game Auto): fewer fights, it is slow
const smart = [];
[["alphaEasy", 0], ["desertHard", 2], ["frostChaos", 5], ["briar", 3], ["alphaHardChaos", 1], ["briarChaos", 4]].forEach(([encounter, t], i) => {
  const team = TEAMS[t], seed = 500 + 11 * i;
  const s = FG.autoFight(team.map(byName), FG.encounters[encounter], seed, { smart: true });
  smart.push({ team, encounter, seed, smart: true, result: s.result, actionCount: s.actionCount, sp: s.sp, log: s.log, events: s.events });
});
write("smart-battles.json", smart);
console.log(`${smart.length} smart battles: ${smart.filter(f => f.result === "won").length} won`);

// ability, buff and relic texts
const texts = [];
for (const c of FG.characters) for (const { key, ability } of FG.abilityList({ kit: FG.getKit(c) })) {
  texts.push({ kind: "ally", char: c.name, key, text: FG.abilityText(ability, "ally", c.element) });
  texts.push({ kind: "describe", char: c.name, key, text: FG.describeAbility(ability, "ally", c.element) });
}
for (const [id, e] of Object.entries(FG.enemies)) (e.moves || []).concat(e.enrage ? e.enrage.moves : []).forEach((m, i) => {
  texts.push({ kind: "enemy", enemy: id, i, text: FG.describeAbility(m, "enemy") });
  if (m.alone) texts.push({ kind: "enemy", enemy: id, i, alone: true, text: FG.describeAbility(m.alone, "enemy") });
});
for (const [id, enc] of Object.entries(FG.encounters)) if (enc.orb) enc.orb.cataclysm.moves.forEach((m, i) =>
  texts.push({ kind: "cataclysm", encounter: id, i, text: FG.describeAbility(m.target === "lowest" ? { ...m, target: "enemy" } : m, "enemy") }));
for (const id of Object.keys(FG.NAMED_BUFFS)) { try { texts.push({ kind: "buff", id, text: FG.buffLine(id, 2) }); } catch (e) { /* (a buff with no wording for one of its parts: never shown as a line) */ } }
for (const [id, r] of Object.entries(FG.relics)) texts.push({ kind: "relic", id, text: FG.describeRelic(r) });
write("texts.json", texts);
console.log(`${texts.length} texts`);
