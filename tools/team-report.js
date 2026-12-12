// Team report: auto-plays a fixed team and prints damage, survivability, SP and energy numbers per character.
//   node tools/team-report.js [fights=1000] [Name1,Name2,Name3] [encounterId]
const FG = require("./load-engine")();
const fights = Number(process.argv[2]) || 1000;
const names = (process.argv[3] || "Knotanother,Jello,Mlem").split(",");
const only = process.argv[4];
const team = names.map(n => FG.characters.find(c => c.name === n));
if (team.some(c => !c)) throw new Error("Unknown character in " + names);

for (const [id, enc] of Object.entries(FG.encounters)) {
  if (only && only !== id) continue;
  const per = names.map(() => ({ dmg: 0, taken: 0, turns: 0, ults: 0, firstUlt: [], energy: 0, uses: {}, downs: 0, healthLeft: 0 }));
  let wins = 0, actions = 0, spSpent = 0, spGained = 0, spCapped = 0, spEmpty = 0, n = 0;
  for (let i = 0; i < fights; i++) {
    const s = FG.startBattle(team, enc, i + 1);
    let guard = 0, seen = 0, turn = 0;
    const firstUlt = names.map(() => null);
    while (s.phase === "player" && s.actionCount <= FG.BATTLE.maxActions && guard++ < 5000) {
      const a = FG.autoChoose(s);
      const u = s.allies[s.active], idx = s.allies.indexOf(u);
      const ability = FG.abilityList(u).find(x => x.key === a.key).ability;
      const before = s.allies.map(x => x.energy), spBefore = s.sp;
      const cost = FG.abilityCost(u, ability);   // what it really costs now (Fluffy Companion, Fired Up)
      if (cost > s.sp) throw new Error("sp");
      if (spBefore === 0) spEmpty++;
      FG.act(s, a.key, a.targetId);
      turn++;
      per[idx].turns++; per[idx].uses[ability.name] = (per[idx].uses[ability.name] || 0) + 1;
      spSpent += cost; spGained += ability.spGain || 0;
      if (a.key === "ultimate") { per[idx].ults++; if (firstUlt[idx] === null) firstUlt[idx] = turn; }
      s.allies.forEach((x, k) => {
        const cost = (a.key === "ultimate" && k === idx) ? FG.ultCost(x) : 0;
        per[k].energy += Math.max(0, x.energy + cost - before[k]);
      });
      // attribute damage from the new events
      let caster = null;
      for (; seen < s.events.length; seen++) {
        const e = s.events[seen];
        if (e.type === "act") caster = e.casterId;
        else if (e.type === "damage") {
          const t = s.allies.findIndex(x => x.id === e.targetId);
          if (t >= 0) per[t].taken += e.amount;
          else { const c = s.allies.findIndex(x => x.id === (e.by || caster)); if (c >= 0) per[c].dmg += e.amount; }   // Burn, rats bursting on enemy turns: whoever dealt it
        }
      }
    }
    n++; wins += s.result === "won"; actions += turn;
    s.allies.forEach((x, k) => { if (!x.alive) per[k].downs++; per[k].healthLeft += x.alive ? x.hp / x.maxHp : 0; if (firstUlt[k] !== null) per[k].firstUlt.push(firstUlt[k]); });
  }
  const f = (v, d = 0) => (v / n).toFixed(d);
  console.log(`\n=== ${enc.name}: win ${(100 * wins / n).toFixed(1)}%, ${f(actions, 1)} team actions per fight, SP spent ${f(spSpent, 1)} / gained ${f(spGained, 1)} from basics, turns starting at 0 SP ${f(spEmpty, 1)} ===`);
  names.forEach((nm, k) => {
    const p = per[k], total = p.turns || 1;
    const uses = Object.entries(p.uses).map(([a, c]) => `${a} ${(100 * c / total).toFixed(0)}%`).join(", ");
    const ultTurns = p.ults ? (p.turns / p.ults).toFixed(1) : "never";
    console.log(`${nm.padEnd(12)} dmg ${f(p.dmg).padStart(6)} (${(p.dmg / total).toFixed(0)}/turn)  taken ${f(p.taken).padStart(6)}  down ${(100 * p.downs / n).toFixed(0)}%  turns ${f(p.turns, 1)}  energy/turn ${(p.energy / total).toFixed(1)}  ults ${f(p.ults, 2)} (1 per ${ultTurns} own turns, first at team action ${p.firstUlt.length ? (p.firstUlt.reduce((a, b) => a + b, 0) / p.firstUlt.length).toFixed(1) : "-"})`);
    console.log(`             usage: ${uses}`);
  });
}
