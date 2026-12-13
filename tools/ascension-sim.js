// Simulated Ascension runs with the auto-player, to check the difficulty curve.
// Usage: node tools/ascension-sim.js [runs=30] [seed=1] [smart=0]
// Each run: a random leader, random recruits, random paths, random perks (it rests at campfires when hurt).
// The auto-player is weaker than a person, so read the numbers as a floor.
const FG = require("./load-engine")();
const runs = Number(process.argv[2] || 30), seed0 = Number(process.argv[3] || 1), smart = process.argv[4] === "1";
const playable = FG.characters.filter(c => FG.ALPHA.characters.includes(c.name)).map(c => c.name);
const ended = {}, fights = {};
let wins = 0, spent = 0, gold = [];
for (let n = 0; n < runs; n++) {
  const rng = FG.makeRng(seed0 * 1000 + n);
  const run = FG.Ascension.newRun(rng.pick(playable), seed0 * 7777 + n);
  let guardRun = 0;
  while (run.status !== "won" && run.status !== "lost" && guardRun++ < 500) {
    if (run.status === "recruit") FG.Ascension.recruit(run, rng.pick(run.recruitOffer));
    else if (run.status === "world") FG.Ascension.chooseBiome(run, rng.pick(FG.Ascension.forks(run)));
    else if (run.status === "map") FG.Ascension.enter(run, rng.pick(FG.Ascension.choices(run)));
    else if (run.status === "picking") FG.Ascension.pick(run, run.offer.items.length ? rng.pick(run.offer.items) : null);
    else if (run.status === "event") {
      if (run.event.step === "choose") { const open = run.event.choices.map((c, i) => i).filter(i => FG.Ascension.canTake(run, run.event.choices[i])); FG.Ascension.choose(run, rng.pick(open)); }
      else FG.Ascension.eventDone(run);
    } else if (run.status === "merchant") {
      const open = run.shop.perks.map((p, i) => i).filter(i => !run.shop.perks[i].sold && run.shop.perks[i].price <= run.gold);
      if (open.length) FG.Ascension.buy(run, "perk", rng.pick(open)); else FG.Ascension.leaveShop(run);
      spent += 1;
    } else if (run.status === "campfire") {
      const hurt = run.allies.some((a, i) => a.hp != null && a.hp < FG.Ascension.maxHp(run, run.team[i]) * 0.7);
      FG.Ascension.camp(run, hurt ? "rest" : "forage");
    } else if (run.status === "fighting") {
      const s = FG.Ascension.startFight(run);
      let g = 0;
      while (s.phase === "player" && g++ < 3000) { const a = smart ? FG.smartChoose(s) : FG.autoChoose(s); FG.act(s, a.key, a.targetId); }
      const k = `${run.act + 1} ${run.roundPlan.kind}`;
      (fights[k] = fights[k] || []).push(s.actionCount - s.endless.firstAction);
      const where = `${run.act + 1} ${run.biome} ${run.roundPlan.kind}`;
      FG.Ascension.endFight(run, s);
      if (run.status === "lost") ended[where] = (ended[where] || 0) + 1;
    }
  }
  if (run.status === "won") wins += 1;
  gold.push(run.gold);
}
const avg = a => Math.round(a.reduce((x, y) => x + y, 0) / a.length), mx = a => Math.max(...a);
console.log(`${runs} runs (${smart ? "smart" : "simple"} auto), ${wins} reached the summit`);
console.log(`Gold left at the end: average ${avg(gold)}`);
console.log("Runs lost at:", JSON.stringify(ended));
console.log("Average actions per fight:", Object.entries(fights).sort().map(([k, a]) => `${k} ${avg(a)} max ${mx(a)} (${a.length})`).join(" · "));
