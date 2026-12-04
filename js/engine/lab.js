// Balance Lab engine: play fights with a bot and measure them. No DOM, so Node tools, tests and FloofStudio share it.
//
//   scenario  { team: [characterName x3], encounter: "<FG.encounters key>" | { boss: { hp, weaknesses, ... } }, smart: bool }
//   FG.labFight(scenario, seed)        -> metrics of one fight
//   FG.labBatch(scenario, from, count) -> metrics of fights from seed `from` (so a UI can run it in slices)
//   FG.labSummary(results)             -> averages (speed numbers are over won fights only)

// A single-boss stand-in fight, for "how fast does this team kill a 3000 HP thing that is weak to X?".
FG.LAB_BOSS = { name: "Fake Boss", hp: 3000, atk: 135, matk: 170, def: 80, mdef: 80, spd: 90, weaknesses: ["Light"] };
FG.labBossEnemy = (b = {}) => {
  const o = Object.assign({}, FG.LAB_BOSS, b);
  return { name: o.name, weaknesses: o.weaknesses.slice(), stats: { hp: o.hp, atk: o.atk, matk: o.matk, def: o.def, mdef: o.mdef, spd: o.spd },
    moves: [
      { name: "Crushing Blow", damageType: "physical", power: 95, element: "Dark", target: "enemy" },
      { name: "Crushing Blow", damageType: "physical", power: 95, element: "Dark", target: "enemy" },
      { name: "Void Pulse", damageType: "magic", power: 45, element: "Dark", target: "allEnemies" },
    ] };
};

// Runs fn with the stand-in boss installed in FG.enemies (and removed again, so editors never see it).
const withBoss = (scenario, fn) => {
  if (typeof scenario.encounter === "string") return fn(FG.encounters[scenario.encounter]);
  const had = FG.enemies.labBoss;
  FG.enemies.labBoss = FG.labBossEnemy(scenario.encounter.boss);
  try { return fn({ name: "Stand-in boss", waves: [["labBoss"]] }); }
  finally { if (had) FG.enemies.labBoss = had; else delete FG.enemies.labBoss; }
};

FG.labFight = (scenario, seed) => withBoss(scenario, enc => {
  const team = scenario.team.map(n => FG.characters.find(c => c.name === n));
  if (team.some(c => !c)) throw new Error(`Unknown character in team: ${scenario.team.join(", ")}`);
  const s = FG.startBattle(team, enc, seed, scenario.relic ? { relic: scenario.relic } : {});
  let guard = 0, allyTurns = 0, freeTurns = 0;
  const used = {};
  while (s.phase === "player" && s.actionCount <= FG.BATTLE.maxActions && guard++ < 5000) {
    const me = s.allies[s.active];
    const a = scenario.smart ? FG.smartChoose(s) : FG.autoChoose(s);
    const free = me.effects.some(e => e.type === "freeAction");
    const name = FG.getActions(s).find(x => x.key === a.key).ability.name;
    used[name] = (used[name] || 0) + 1;
    FG.act(s, a.key, a.targetId);
    if (free) freeTurns++; else allyTurns++;
  }
  // who dealt the damage: a damage event belongs to the unit of the last "act" before it
  const damage = {};
  let actor = null;
  for (const e of s.events) {
    if (e.type === "act") actor = e.casterId;
    else if (e.type === "damage" && actor) {
      const unit = s.allies.find(a => a.id === actor);
      if (unit && !(s.allies.find(a => a.id === e.targetId))) damage[unit.name] = (damage[unit.name] || 0) + e.amount;
    }
  }
  return {
    won: s.result === "won", actions: s.actionCount, time: s.time, allyTurns, freeTurns,
    bossTurns: s.events.filter(e => e.type === "act" && !e.passive && String(e.casterId).startsWith("enemy")).length,
    survivors: s.allies.filter(a => a.alive).length,
    hp: s.allies.reduce((n, a) => n + a.hp, 0) / s.allies.reduce((n, a) => n + a.maxHp, 0),
    used, damage,
  };
});

FG.labBatch = (scenario, from, count) => Array.from({ length: count }, (_, i) => FG.labFight(scenario, from + i));

FG.labSummary = results => {
  const won = results.filter(r => r.won), pool = won.length ? won : results;
  const avg = f => pool.reduce((n, r) => n + f(r), 0) / (pool.length || 1);
  const merge = key => { const t = {}; for (const r of pool) for (const [k, v] of Object.entries(r[key])) t[k] = (t[k] || 0) + v / pool.length; return t; };
  const sorted = pool.map(r => r.actions).sort((a, b) => a - b);
  const mean = sorted.reduce((n, x) => n + x, 0) / (sorted.length || 1);
  const sd = Math.sqrt(sorted.reduce((n, x) => n + (x - mean) ** 2, 0) / Math.max(1, sorted.length - 1));
  return {
    actionsCI: 1.96 * sd / Math.sqrt(sorted.length || 1),   // 95% margin of error of the average: two results closer than this are a tie
    fights: results.length, winRate: won.length / (results.length || 1),
    actions: avg(r => r.actions), bestActions: sorted[0], medianActions: sorted[Math.floor(sorted.length / 2)],
    time: avg(r => r.time), bossTurns: avg(r => r.bossTurns), allyTurns: avg(r => r.allyTurns), freeTurns: avg(r => r.freeTurns),
    survivors: avg(r => r.survivors), hpLeft: avg(r => r.hp), used: merge("used"), damage: merge("damage"),
  };
};

// Convenience for Node tools: run everything in one go.
FG.labRun = (scenario, fights = 100, from = 1) => FG.labSummary(FG.labBatch(scenario, from, fights));
