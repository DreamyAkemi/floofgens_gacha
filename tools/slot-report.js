// Reads the rows of tools/slot-test.js and compares a support with a second copy of the damage dealer, game by game
// (same tank, fight and seed, both won). Run: node tools/slot-report.js [Oarebt|Mlem]
const FG = require("./load-engine")(), R = require(require("os").tmpdir() + "/floofquest-slot-test.json");
const who = process.argv[2] || "Oarebt", el = n => FG.characters.find(c => c.name === n).element;
const keys = id => (JSON.stringify(FG.encounters[id].waves).match(/"[a-zA-Z]+"/g) || []).map(k => k.slice(1, -1)).filter(k => FG.enemies[k]);
const isWeak = r => keys(r.id).some(k => (FG.enemies[k].weaknesses || []).includes(el(r.d)));
const mean = (xs, k) => xs.reduce((n, r) => n + (r[k] || 0), 0) / Math.max(1, xs.length);
const k = r => [r.id, r.d, r.t, r.s].join(), clone = new Map(R.filter(r => r.x === "CLONE").map(r => [k(r), r]));
const line = (label, f) => {
  const all = R.filter(r => r.x === who && f(r)), both = all.filter(r => r.won && clone.get(k(r)).won), other = both.map(r => clone.get(k(r)));
  const win = xs => Math.round(100 * xs.filter(r => r.won).length / xs.length), show = (n, d = 0) => `${mean(both, n).toFixed(d)} vs ${mean(other, n).toFixed(d)}`;
  console.log(`${label}: win ${win(all)}% vs ${win(all.map(r => clone.get(k(r))))}% (n ${all.length}) | both won ${both.length}: actions ${show("n", 1)}, turns ${show("turns", 1)}, faster in ${Math.round(100 * both.filter((r, i) => r.n < other[i].n).length / both.length)}% | score ${show("score")}, tempo ${show("tempo")}, safety ${show("safety")} | avg SP ${show("sp", 2)}, 0 SP ${show("broke", 2)}, skill share ${show("skills", 2)}, basic share ${show("basics", 2)}, SP spent ${show("spent", 1)}, lowest HP ${show("low", 2)}`);
};
console.log(`${who} vs a second copy of the damage dealer`);
for (const t of ["Hard", "Chaos"]) for (const [l, w] of [["right element", true], ["wrong element", false]]) {
  line(`${t}, ${l}`, r => r.id.endsWith(t) && isWeak(r) === w);
  for (const d of ["Jello", "DRLa", "Saffra"]) line(`   ${d}`, r => r.d === d && r.id.endsWith(t) && isWeak(r) === w);
}
