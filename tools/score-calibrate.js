// Measures the score's reference values with the lookahead bot (FG.smartChoose) and, with --write, stores them in
// data/battle-config.js between the <score-calibration> markers (docs/BATTLE_DESIGN.md, "Scoring").
//   node tools/score-calibrate.js [--teams N] [--write] [--reuse]   (--reuse: refit from the last run's bot games, kept in the OS temp folder)
// For every alpha fight on Easy, Hard and Chaos it plays every Nth team of three (default 1: all 120), one seed each,
// in parallel worker processes. From the wins it fits:
//   fights[id].par  typical actions to win;              pace[name]  how much slower (>1) or faster a character's teams are
//   fights[id].low  typical lowest party HP share kept;  guard[name] how much more HP a character's teams keep
//   grades[tier]    S / A / B / C totals, so the bot earns S in about half its Easy wins, a quarter on Hard, 1 in 12 on Chaos.
// It then prints how often the bot and the naive bot (FG.autoChoose) reach each grade.
const path = require("path"), fs = require("fs"), { fork } = require("child_process"), os = require("os");
const FG = require("./load-engine")();
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const chars = FG.ALPHA.characters.map(n => FG.characters.find(c => c.name === n));
const teams = [];
for (let i = 0; i < chars.length; i++) for (let j = i + 1; j < chars.length; j++) for (let k = j + 1; k < chars.length; k++) teams.push([chars[i], chars[j], chars[k]]);
const play = (id, team, bot, seed) => {
  const s = FG.startBattle(team, FG.encounters[id], seed);
  let guard = 0;
  while (s.phase === "player" && guard++ < 4000) { const a = bot === "smart" ? FG.smartChoose(s) : FG.autoChoose(s); FG.act(s, a.key, a.targetId); }
  return s;
};
const runOf = (id, team, s) => ({ id, team: team.map(c => c.name), won: s.result === "won", actions: s.actionCount, ...FG.scoreInputs(s), state: s });

if (process.argv[2] === "--worker") {   // one fight, one bot: send back every run
  const [, , , id, bot, every] = process.argv;
  const out = [];
  teams.forEach((team, t) => { if (t % Number(every)) return; const s = play(id, team, bot, t + 1); const r = runOf(id, team, s); delete r.state; out.push(r); });
  process.send(out);
  return;
}

const every = Number(arg("--teams", 1));
const fightIds = Object.entries(FG.encounters).filter(([, e]) => e.alpha && !e.hardOf).map(([id]) => id);
const ids = fightIds.flatMap(id => [id, `${id}Hard`, `${id}Chaos`]).filter(id => FG.encounters[id]);
const jobs = ids.flatMap(id => [[id, "smart"], [id, "naive"]]);
const runAll = () => new Promise(done => {
  const results = { smart: [], naive: [] }; let next = 0, live = 0;
  const start = () => {
    while (live < Math.max(1, os.cpus().length - 2) && next < jobs.length) {
      const [id, bot] = jobs[next++]; live++;
      const w = fork(__filename, ["--worker", id, bot, String(every)]);
      w.on("message", rows => { results[bot].push(...rows); });
      w.on("exit", () => { live--; process.stderr.write("."); if (next < jobs.length) start(); else if (!live) done(results); });
    }
  };
  start();
});

const quantile = (xs, q) => { const a = [...xs].sort((x, y) => x - y); return a.length ? a[Math.min(a.length - 1, Math.max(0, Math.floor(q * a.length)))] : 0; };
const mean = xs => xs.length ? xs.reduce((n, x) => n + x, 0) / xs.length : 0;
const r2 = x => Math.round(x * 100) / 100, r3 = x => Math.round(x * 1000) / 1000;

const cache = path.join(os.tmpdir(), "floofquest-score-runs.json");
(process.argv.includes("--reuse") && fs.existsSync(cache) ? Promise.resolve(JSON.parse(fs.readFileSync(cache, "utf8"))) : runAll().then(r => { fs.writeFileSync(cache, JSON.stringify(r)); return r; })).then(({ smart, naive }) => {
  const wins = smart.filter(r => r.won), names = chars.map(c => c.name);
  // Each fight: par = the typical (geometric mean) actions of its wins, low = the mean HP share kept at the lowest
  // (less 10 points per ally down). Each character: how much slower and how much safer than the fight's typical their
  // teams were, averaged over every win they were in. A team's par and low use the mean over its three members, weighted
  // by TEAM_WEIGHT (2: measured to give every character and every team type a similar chance at S; see the table it prints).
  const TEAM_WEIGHT = 2, kept = r => r.low - FG.SCORING.fallCost * r.falls;
  const par = {}, low = {};
  for (const id of ids) { const rs = wins.filter(r => r.id === id); if (!rs.length) continue;
    par[id] = Math.exp(mean(rs.map(r => Math.log(r.actions)))); low[id] = mean(rs.map(kept)); }
  const SC = FG.SCORING;
  SC.pace = Object.fromEntries(names.map(n => { const rs = wins.filter(r => r.team.includes(n)); return [n, r2(Math.exp(TEAM_WEIGHT * mean(rs.map(r => Math.log(r.actions / par[r.id])))))]; }));
  SC.guard = Object.fromEntries(names.map(n => { const rs = wins.filter(r => r.team.includes(n)); return [n, r3(TEAM_WEIGHT * mean(rs.map(r => kept(r) - low[r.id])))]; }));
  SC.fights = Object.fromEntries(ids.filter(id => par[id] != null).map(id => [id, { par: Math.round(par[id]), low: r2(low[id]) }]));
  // grades from the bot's totals (scored with the values just fitted)
  const total = r => {   // rebuild the score from the stored inputs without replaying
    const fake = { encounter: FG.encounters[r.id], allies: r.team.map(n => ({ name: n, maxHp: 1, hp: 0, alive: true })), enemies: [], events: [], track: null };
    const st = { actions: r.actions };
    const saved = FG.scoreInputs; FG.scoreInputs = () => r;
    const out = FG.battleScore(fake, st); FG.scoreInputs = saved; return out;
  };
  const target = { Easy: [0.5, 0.85, 0.97, 0.995], Hard: [0.25, 0.6, 0.85, 0.97], Chaos: [0.08, 0.35, 0.7, 0.9] };
  const grades = {};
  for (const tier of ["Easy", "Hard", "Chaos"]) {
    const ts = wins.filter(r => FG.fightTier(FG.encounters[r.id]) === tier).map(r => total(r).total);
    grades[tier] = target[tier].map(q => Math.round(quantile(ts, 1 - q) / 50) * 50);
  }
  SC.grades = grades;
  const report = (label, rows) => { for (const tier of ["Easy", "Hard", "Chaos"]) {
    const w = rows.filter(r => r.won && FG.fightTier(FG.encounters[r.id]) === tier).map(total), n = rows.filter(r => FG.fightTier(FG.encounters[r.id]) === tier).length;
    const c = k => Math.round(100 * w.filter(s => s.grade === k).length / Math.max(1, w.length));
    console.log(`${label.padEnd(10)} ${tier.padEnd(5)} wins ${w.length}/${n}  S ${c("S")}%  A ${c("A")}%  B ${c("B")}%  C ${c("C")}%  D ${c("D")}%  | tempo ${Math.round(mean(w.map(s => s.tempo)))} safety ${Math.round(mean(w.map(s => s.safety)))} mastery ${Math.round(mean(w.map(s => s.mastery)))}`);
  } };
  console.log("\nGrades (share of wins):"); report("lookahead", smart); report("naive", naive);
  console.log("\nBy team type, lookahead, Hard and Chaos wins: average total");
  const roles = r => r.team.map(n => FG.characters.find(c => c.name === n).role);
  const roleOf = n => FG.characters.find(c => c.name === n).role;
  console.log("S share of Hard and Chaos wins, by character: " + names.map(n => { const w = wins.filter(r => FG.fightTier(FG.encounters[r.id]) !== "Easy" && r.team.includes(n)).map(total); return `${n} ${Math.round(100 * w.filter(s => s.grade === "S").length / Math.max(1, w.length))}%`; }).join(", "));
  for (const [label, f] of [["2+ tanks", r => roles(r).filter(x => x === "Tank").length >= 2], ["no tank", r => !roles(r).includes("Tank")], ["2+ damage", r => roles(r).filter(x => x === "Fighter" || x === "Mage").length >= 2], ["healer", r => r.team.includes("Erlyn")]]) {
    const w = wins.filter(r => FG.fightTier(FG.encounters[r.id]) !== "Easy" && f(r)).map(total);
    console.log(`  ${label.padEnd(10)} ${String(w.length).padStart(4)} wins  total ${Math.round(mean(w.map(s => s.total)))} (tempo ${Math.round(mean(w.map(s => s.tempo)))}, safety ${Math.round(mean(w.map(s => s.safety)))}, mastery ${Math.round(mean(w.map(s => s.mastery)))})  S ${Math.round(100 * w.filter(s => s.grade === "S").length / Math.max(1, w.length))}%`);
  }
  console.log("\npace", JSON.stringify(SC.pace), "\nguard", JSON.stringify(SC.guard), "\nfights", JSON.stringify(SC.fights), "\ngrades", JSON.stringify(SC.grades));
  if (process.argv.includes("--write")) {
    const file = path.join(__dirname, "..", "data", "battle-config.js"), src = fs.readFileSync(file, "utf8");
    const a = src.indexOf("// <score-calibration>"), b = src.indexOf("// </score-calibration>");
    if (a < 0 || b < 0) throw new Error("score-calibration markers not found in data/battle-config.js");
    const line = (k, v) => `FG.SCORING.${k} = ${JSON.stringify(v).replace(/"([A-Za-z]\w*)":/g, "$1: ").replace(/,/g, ", ")};\n`;
    const block = "// <score-calibration> written by tools/score-calibrate.js --write\n" + line("fights", SC.fights) + line("pace", SC.pace) + line("guard", SC.guard) + line("grades", SC.grades);
    fs.writeFileSync(file, src.slice(0, a) + block + src.slice(b));
    console.log("\nwritten to data/battle-config.js");
  }
});
