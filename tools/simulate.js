// Balance simulator: auto-plays many battles with random teams and prints win rates.
//   node tools/simulate.js [fightsPerEncounter=2000] [encounterId]
const FG = require("./load-engine")();

const fights = Number(process.argv[2]) || 2000;
const only = process.argv[3];

// A simple stand-in for a human: picks the highest-scoring usable ability.
function chooseAction(state) {
  const unit = state.allies[state.active];
  const enemies = state.enemies.filter(e => e.alive);
  const allies = state.allies.filter(a => a.alive);
  const lowest = list => list.slice().sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0];
  let best = null;

  for (const { key, ability, usable } of FG.getActions(state)) {
    if (!usable) continue;
    let score = 0, targetId;
    const rats = FG.summonsOf(state, unit).length;
    if (ability.byRats) {
      const top = enemies[0];
      score = FG.calcDamage(unit, ability, top).amount * rats * (ability.target === "allEnemies" ? enemies.length : 1.5);
      targetId = top.id;
    } else if (ability.damageType) {
      const hits = ability.target === "allEnemies"
        ? enemies.map(e => ({ e, d: FG.calcDamage(unit, ability, e).amount }))
        : enemies.map(e => ({ e, d: FG.calcDamage(unit, ability, e).amount }));
      if (ability.target === "allEnemies") score = hits.reduce((s, h) => s + h.d, 0);
      else {
        const top = hits.sort((a, b) => b.d - a.d)[0];
        score = top.d; targetId = top.e.id;
      }
    }
    if (ability.ratFollow) score += FG.calcDamage(unit, { damageType: "magic", power: ability.ratFollow }, enemies[0]).amount * rats;
    for (const e of ability.effects || []) {
      if (e.type === "summon") score += (e.fill ? 3 - rats : Math.min(e.count, 3 - rats)) * 70 + 20;
      else if (e.type === "summonBoost") score += 100;
      else if (e.type === "heal") {
        const t = lowest(allies);
        const missing = allies.reduce((s, a) => s + a.maxHp - a.hp, 0);
        score += Math.min(e.power / 100 * unit.stats.matk * (ability.target === "allAllies" ? allies.length : 1), missing) * 0.9;
        targetId = t.id;
      } else if (e.type === "shield") score += 90;
      else if (e.type === "taunt") score += 120;
      else if (e.type === "statMod") score += e.value > 0 ? 70 : 90;
      else score += 80;
    }
    if (ability.cost && state.sp - ability.cost < 1) score *= 0.7;       // conserve points
    if (key === "ultimate") score *= 1.5;
    if (!best || score > best.score) best = { key, targetId: targetId || (ability.target === "ally" ? lowest(allies).id : undefined), score };
  }
  return best;
}

function fight(chars, encounter, seed) {
  const state = FG.startBattle(chars, encounter, seed);
  let guard = 0;
  while (state.phase === "player" && state.round <= FG.BATTLE.maxRounds && guard++ < 5000) {
    const a = chooseAction(state);
    FG.act(state, a.key, a.targetId);
  }
  return state;
}

const rng = FG.makeRng(12345);
const byChar = {};
console.log(`Simulating ${fights} fights per encounter with random teams of 3\n`);
for (const [id, enc] of Object.entries(FG.encounters)) {
  if (only && only !== id) continue;
  let wins = 0, rounds = 0, survivors = 0;
  for (let i = 0; i < fights; i++) {
    const team = rng.shuffle(FG.characters.slice()).slice(0, 3);
    const s = fight(team, enc, i + 1);
    const won = s.result === "won";
    wins += won; rounds += s.round; survivors += s.allies.filter(a => a.alive).length;
    for (const c of team) {
      const r = byChar[c.name] || (byChar[c.name] = { n: 0, w: 0, role: c.role });
      r.n++; r.w += won;
    }
  }
  console.log(`${enc.name.padEnd(18)} win ${(100 * wins / fights).toFixed(1)}%   avg rounds ${(rounds / fights).toFixed(1)}   avg survivors ${(survivors / fights).toFixed(2)}/3`);
}
console.log("\nWin rate when on the team (all encounters combined):");
for (const [name, r] of Object.entries(byChar).sort((a, b) => b[1].w / b[1].n - a[1].w / a[1].n)) {
  console.log(`  ${name.padEnd(12)} ${r.role.padEnd(9)} ${(100 * r.w / r.n).toFixed(1)}%`);
}
