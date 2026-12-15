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
for (const base of ["alphaEasy", "alphaHard", "desert", "frost", "briar", "sakura", "volcano"]) for (const tier of ["", "Hard", "Chaos"]) for (let j = 0; j < 2; j++) {
  const team = TEAMS[k % TEAMS.length], encounter = base + tier, seed = 1000 + 37 * k;
  k++;
  const s = FG.autoFight(team.map(byName), FG.encounters[encounter], seed);
  fights.push({ team, encounter, seed, result: s.result, actionCount: s.actionCount, sp: s.sp, log: s.log, events: s.events, score: FG.battleScore(s, FG.battleStats(s)) });
}
write("battles.json", fights);
console.log(`${fights.length} battles: ${fights.filter(f => f.result === "won").length} won`);

// the lookahead player (the in-game Auto): fewer fights, it is slow
const smart = [];
[["alphaEasy", 0], ["desertHard", 2], ["frostChaos", 5], ["briar", 3], ["alphaHardChaos", 1], ["briarChaos", 4], ["sakuraHard", 6], ["volcanoChaos", 2]].forEach(([encounter, t], i) => {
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

// ---- Ascension runs ----
// Seeded random choices on every screen; each step records what was done and the run after it, so Godot replays the
// same steps and compares. Fights are auto-played (a mini-boss drop: the first perk on offer).
const AS = FG.Ascension;
const ascension = [];
for (let n = 0; n < 5; n++) {
  const rng = FG.makeRng(7000 + n);
  const leader = playable[(n * 3) % playable.length].name;
  const run = AS.newRun(leader, 5000 + 13 * n);
  run.startedAt = "";
  const rec = { leader, seed: run.seed, start: plain(run), steps: [] };
  const step = (act, extra = {}) => rec.steps.push({ act, ...extra, run: plain(run) });
  for (let guard = 0; guard < 400 && run.status !== "won" && run.status !== "lost"; guard++) {
    const st = run.status;
    if (st === "recruit") { const name = rng.next() < 0.1 ? null : rng.pick(run.recruitOffer); AS.recruit(run, name); step(["recruit", name]); }
    else if (st === "world") { const b = rng.pick(AS.forks(run)); AS.chooseBiome(run, b); step(["biome", b]); }
    else if (st === "map") { const id = rng.pick(AS.choices(run)); AS.enter(run, id); step(["enter", id]); }
    else if (st === "fighting") {
      const s = AS.startFight(run);
      let g = 0;
      while (s.phase === "player" && g++ < 3000) {
        if (s.endless.dropsPending > 0) { FG.Endless.openDrop(run); FG.Endless.takeDrop(s, run.offer.items[0]); }
        if (s.phase !== "player") break;
        const a = FG.autoChoose(s);
        run.decisions.push([a.key, a.targetId || null]);
        FG.act(s, a.key, a.targetId);
      }
      AS.endFight(run, s);
      step(["fight"], { result: s.result, log: s.log, events: s.events });
    }
    else if (st === "picking") {
      if (AS.canReroll(run) && rng.next() < 0.3) { AS.reroll(run); step(["reroll"]); }
      const id = run.offer.items.length && rng.next() < 0.92 ? rng.pick(run.offer.items) : null;
      AS.pick(run, id); step(["pick", id]);
    }
    else if (st === "campfire") {
      const ti = run.team.findIndex(x => x !== run.leader);
      if (run.reserve.length && ti >= 0 && rng.next() < 0.4) { const ri = Math.floor(rng.next() * run.reserve.length); AS.swap(run, ti, ri); step(["swap", ti, ri]); }
      const c = rng.next() < 0.6 ? "rest" : "forage"; AS.camp(run, c); step(["camp", c]);
    }
    else if (st === "event") {
      if (run.event.step === "choose") {
        const open = run.event.choices.map((c, i) => i).filter(i => AS.canTake(run, run.event.choices[i]));
        const i = rng.pick(open); AS.choose(run, i); step(["choose", i]);
      } else { AS.eventDone(run); step(["eventDone"]); }
    }
    else if (st === "merchant") {
      const shop = run.shop, M = FG.ASCENSION.merchant;
      const tries = [];
      shop.perks.forEach((p, i) => { if (!p.sold && run.gold >= p.price && rng.next() < 0.5) tries.push(["perk", i]); });
      if (!shop.mended && run.gold >= M.mend.price && rng.next() < 0.3) tries.push(["mend"]);
      const down = AS.roster(run).find(x => !x.st.alive);
      if (down && rng.next() < 0.7) tries.push(["revive", down.name]);
      if (!shop.hired && run.team.length + run.reserve.length < 5 && rng.next() < 0.25) tries.push(["hire"]);
      let bought = false;
      for (const [what, arg] of tries) {
        const price = what === "perk" ? shop.perks[arg].price : AS.shopPrice(run, what);
        if (run.gold < price) continue;
        AS.buy(run, what, arg); step(["buy", what, arg === undefined ? null : arg]); bought = true;
        if (run.status !== "merchant") break;
      }
      if (run.status === "merchant") { AS.leaveShop(run); step(["leave"]); }
    }
    else throw new Error("unknown status " + st);
  }
  ascension.push(rec);
}
write("ascension.json", ascension);
console.log(`${ascension.length} Ascension runs: ${ascension.map(r => `${r.leader} ${r.steps.length} steps ${r.steps.at(-1).run.status} act ${r.steps.at(-1).run.act}`).join(", ")}`);
