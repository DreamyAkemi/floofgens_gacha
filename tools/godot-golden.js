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

// ---- Gauntlet (Endless) runs ----
// The auto-player fights; a mini-boss drop is taken at once (the first perk on offer, like the board pausing for it);
// between rounds it may reroll, then takes a perk (as tools/endless-sim.js). "loaded" runs start with perks already
// owned, so every perk's code runs somewhere. One mid-round snapshot per run checks resuming a round.
const plain = run => { const o = JSON.parse(JSON.stringify(run)); delete o.startedAt; return o; };
const playable = FG.characters.filter(c => FG.ALPHA.characters.includes(c.name));
const allPerks = Object.keys(FG.ENDLESS_ITEMS);
const endless = [];
const ENDLESS_RUNS = 6, LOADED = 12;
for (let n = 0; n < ENDLESS_RUNS + LOADED; n++) {
  const loaded = n >= ENDLESS_RUNS, li = n - ENDLESS_RUNS;
  const rng = FG.makeRng(3000 + n);
  const team = loaded ? TEAMS[li % TEAMS.length].map(byName) : rng.shuffle(playable.slice()).slice(0, 3);
  const run = FG.Endless.newRun(team, 9000 + 7 * n);
  run.startedAt = "";
  const perks = loaded ? allPerks.filter((id, i) => i % LOADED === li && FG.Endless.offerable(run, id)) : [];
  run.items.push(...perks);
  const rec = { team: run.team, seed: run.seed, perks, start: plain(run), rounds: [] };
  const maxRounds = loaded ? 3 : 99;
  for (;;) {
    const s = FG.Endless.startRound(run);
    let guard = 0, mid = null;
    while (s.phase === "player" && guard++ < 3000) {
      if (s.endless.dropsPending > 0) { FG.Endless.openDrop(run); FG.Endless.takeDrop(s, run.offer.items[0]); }
      if (s.phase !== "player") break;
      if (!mid && run.round === 1 + (n % 2) && s.actionCount - s.endless.firstAction === 8) mid = { run: plain(run), log: s.log.slice() };
      const a = FG.autoChoose(s);
      run.decisions.push([a.key, a.targetId || null]);
      FG.act(s, a.key, a.targetId);
    }
    const round = { round: run.round, result: s.result, log: s.log, events: s.events };
    if (mid) round.mid = mid;
    FG.Endless.endRound(run, s);
    round.after = plain(run);
    const picks = [];
    while (run.status === "picking") {
      const re = rng.next() < 0.5;
      if (re) FG.Endless.reroll(run);
      const id = rng.pick(run.offer.items);
      FG.Endless.pick(run, id);
      picks.push({ reroll: re, id });
    }
    round.picks = picks;
    round.picked = plain(run);
    rec.rounds.push(round);
    if (run.status !== "fighting" || rec.rounds.length >= maxRounds) break;
  }
  endless.push(rec);
}
write("endless.json", endless);
console.log(`${endless.length} Gauntlet runs, ${endless.reduce((n, r) => n + r.rounds.length, 0)} rounds`);
