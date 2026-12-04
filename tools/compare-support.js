// Compares two supports next to Jello (DPS) and Knotanother (tank) against a fake 3000 HP boss, everyone played by the lookahead bot.
//   node tools/compare-support.js [fights=150] [supportA=Oarebt] [supportB=Mlem]
// Runs once against a boss weak to Light and once against a boss that is not (so Mlem's implant matters and Oarebt's weakness buff does not).
const FG = require('./load-engine.js')();
const char = n => FG.characters.find(c => c.name === n);
const FIGHTS = Number(process.argv[2]) || 150;
const [A, B] = [process.argv[3] || 'Oarebt', process.argv[4] || 'Mlem'];

const makeBoss = weak => {
  FG.enemies.fakeBoss = {
    name: 'Fake Boss', weaknesses: weak,
    stats: { hp: 3000, atk: 135, matk: 170, def: 80, mdef: 80, spd: 90 },
    moves: [
      { name: 'Crushing Blow', damageType: 'physical', power: 95, element: 'Dark', target: 'enemy' },
      { name: 'Crushing Blow', damageType: 'physical', power: 95, element: 'Dark', target: 'enemy' },
      { name: 'Void Pulse', damageType: 'magic', power: 45, element: 'Dark', target: 'allEnemies' },
    ],
  };
  return { name: 'Fake Boss fight', waves: [['fakeBoss']] };
};

const play = (support, enc, seed, smart) => {
  const team = [char('Jello'), char(support), char('Knotanother')];
  const s = FG.startBattle(team, enc, seed);
  let guard = 0, allyTurns = 0, freeTurns = 0, bp = 0, pep = 0, ults = 0;
  const used = {};
  while (s.phase === 'player' && s.actionCount <= 400 && guard++ < 2000) {
    const me = s.allies[s.active];
    const a = smart ? FG.smartChoose(s) : FG.autoChoose(s);
    const free = me.effects.some(e => e.type === 'freeAction');
    const name = FG.getActions(s).find(x => x.key === a.key).ability.name;
    used[name] = (used[name] || 0) + 1;
    FG.act(s, a.key, a.targetId);
    if (free) freeTurns++; else allyTurns++;
  }
  const bossTurns = s.events.filter(e => e.type === 'act' && !e.passive && e.casterId.startsWith('enemy')).length;
  const hp = s.allies.reduce((n, a) => n + a.hp, 0) / s.allies.reduce((n, a) => n + a.maxHp, 0);
  return { won: s.result === 'won', actions: s.actionCount, time: s.time, allyTurns, freeTurns, bossTurns, survivors: s.allies.filter(a => a.alive).length, hp, used };
};

const avg = (xs, f) => xs.reduce((n, x) => n + f(x), 0) / xs.length;
const run = (label, support, enc, smart) => {
  const rs = Array.from({ length: FIGHTS }, (_, i) => play(support, enc, i + 1, smart));
  const w = rs.filter(r => r.won), a = w.length ? w : rs;
  console.log(`${label.padEnd(26)} win ${(100 * w.length / FIGHTS).toFixed(0).padStart(3)}%  actions ${avg(a, r => r.actions).toFixed(1).padStart(5)}  time ${avg(a, r => r.time).toFixed(0).padStart(4)}  boss turns ${avg(a, r => r.bossTurns).toFixed(1).padStart(4)}  ally turns ${avg(a, r => r.allyTurns).toFixed(1).padStart(4)} (+${avg(a, r => r.freeTurns).toFixed(1)} free)  alive ${avg(a, r => r.survivors).toFixed(2)}  HP left ${(100 * avg(a, r => r.hp)).toFixed(0)}%`);
  const tot = {}; for (const r of a) for (const [k, v] of Object.entries(r.used)) tot[k] = (tot[k] || 0) + v / a.length;
  console.log('    per fight: ' + Object.entries(tot).sort((x, y) => y[1] - x[1]).map(([k, v]) => `${k} ${v.toFixed(1)}`).join(', '));
};

for (const [title, weak] of [['LIGHT-WEAK boss (3000 HP)', ['Light']], ['NON-LIGHT boss, weak to Water (3000 HP)', ['Water']]]) {
  console.log(`\n=== ${title}: Jello + Knotanother + support, ${FIGHTS} fights each, lookahead bot (clear stats over won fights) ===`);
  const enc = makeBoss(weak);
  run(A, A, enc, true);
  run(B, B, enc, true);
}
