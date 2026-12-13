// Run with: node tests/ascension.test.js
const assert = require("assert");
const FG = require("../tools/load-engine")();
const AS = FG.Ascension, A = FG.ASCENSION;
const tests = [];
const same = (a, b, msg) => assert.strictEqual(JSON.stringify(a), JSON.stringify(b), msg);   // (engine arrays come from another realm)
const test = (name, fn) => tests.push([name, fn]);
const play = s => { let g = 0; while (s.phase === "player" && g++ < 3000) { const a = FG.autoChoose(s); FG.act(s, a.key, a.targetId); } return s; };
const winFight = run => {   // the fight won at once: every enemy (and the queue) gone
  const s = AS.startFight(run);
  s.endless.queue = [];
  for (const e of s.enemies) { e.hp = 1; FG.engine.dealDamage(s, s.allies.find(a => a.alive), { power: 100000, damageType: "magic", target: "enemy" }, e); }
  FG.Endless.checkRound(s);
  assert.strictEqual(s.phase, "won");
  AS.endFight(run, s);
  return s;
};
const started = (leader = "Jello", seed = 5) => { const run = AS.newRun(leader, seed); AS.recruit(run, run.recruitOffer[0]); return run; };

test("every biome, enemy and boss it names exists, and the route uses known biomes", () => {
  for (const [id, b] of Object.entries(A.biomes)) {
    for (const e of b.enemies.concat(b.boss)) assert.ok(FG.enemies[e], `${id}: ${e}`);
    assert.ok(FG.enemies[b.boss].boss, `${id}: ${b.boss} is a boss`);
  }
  for (const act of A.route) for (const b of act) assert.ok(A.biomes[b], b);
});

test("a run starts on a recruit pick of playable characters, then the map", () => {
  const run = AS.newRun("Oarebt", 9);
  assert.strictEqual(run.status, "recruit");
  assert.strictEqual(run.recruitOffer.length, A.recruitOffer);
  assert.ok(!run.recruitOffer.includes("Oarebt"));
  assert.ok(run.recruitOffer.every(n => FG.ALPHA.characters.includes(n)));
  AS.recruit(run, run.recruitOffer[1]);
  same(run.team.length, 2);
  assert.strictEqual(run.status, "map");
  assert.ok(AS.choices(run).length >= 2);
});

test("a party with no damage dealer is always offered one", () => {
  for (let seed = 1; seed < 40; seed++) {
    const run = AS.newRun("Oarebt", seed);
    assert.ok(run.recruitOffer.some(n => ["Fighter", "Mage", "Saboteur"].includes(FG.characters.find(c => c.name === n).role)), `seed ${seed}`);
  }
});

test("the act map: paths go up one floor at a time, never cross, and all end at the boss", () => {
  for (let seed = 1; seed < 30; seed++) {
    const run = AS.newRun("Jello", seed), { nodes } = run.map;
    const byId = Object.fromEntries(nodes.map(n => [n.id, n]));
    for (const n of nodes) {
      if (n.type === "boss") continue;
      assert.ok(n.next.length >= 1, "a dead end");
      for (const id of n.next) assert.strictEqual(byId[id].floor, n.floor + 1);
      if (n.floor === A.floors - 1) same(n.next, ["boss"]);
      for (const m of nodes) if (m !== n && m.floor === n.floor && m.type !== "boss")   // crossing: n goes right of m's target while left of it
        for (const a of n.next) for (const b of m.next) if (a !== "boss" && b !== "boss")
          assert.ok(!(n.lane < m.lane && byId[a].lane > byId[b].lane), `crossing paths (seed ${seed})`);
    }
    for (const n of nodes) if (n.floor > 0 && n.type !== "boss") assert.ok(nodes.some(p => p.next.includes(n.id)), "a node no path reaches");
    assert.ok(nodes.filter(n => n.floor === 0).every(n => n.type === "battle"));
    assert.ok(nodes.filter(n => n.floor === A.floors - 1).every(n => n.type === "campfire"));
    assert.ok(nodes.filter(n => n.floor === A.nodeRules.treasureFloor).every(n => n.type === "treasure"));
    assert.ok(nodes.filter(n => n.type === "elite").every(n => n.floor >= A.nodeRules.eliteFrom));
  }
});

test("a battle: fought on the biome's background, won when every enemy is down (no boss), then a perk pick", () => {
  const run = started();
  AS.enter(run, AS.choices(run)[0]);
  assert.strictEqual(run.status, "fighting");
  const s = AS.startFight(run);
  assert.strictEqual(s.encounter.background, "assets/stages/meadow-landscape.webp");
  assert.strictEqual(s.encounter.backgroundPortrait, "assets/stages/meadow-portrait.webp");
  assert.ok(s.enemies.every(e => A.biomes.meadow.enemies.includes(e.defId)));
  assert.ok(!FG.Endless.checkRound(s), "a fight with no boss does not end at once");
  winFight(run);
  assert.strictEqual(run.status, "picking");
  assert.strictEqual(run.offer.items.length, FG.ENDLESS.offerSize);
  AS.pick(run, run.offer.items[0]);
  assert.strictEqual(run.items.length, 1);
  assert.strictEqual(run.status, "map");
});

test("a perk pick can be skipped", () => {
  const run = started();
  AS.enter(run, AS.choices(run)[0]);
  winFight(run);
  AS.pick(run, null);
  assert.strictEqual(run.items.length, 0);
  assert.strictEqual(run.status, "map");
});

test("enemies get harder up the mountain, and a smaller party meets weaker ones", () => {
  assert.ok(AS.levelOf(0, 0) < AS.levelOf(0, 6) && AS.levelOf(0, 6) < AS.levelOf(1, 0));
  assert.ok(AS.scaleAt(AS.levelOf(4, 6)).hp > AS.scaleAt(AS.levelOf(0, 0)).hp * 3);
  const run = AS.newRun("Jello", 3);
  const one = AS.planFight(run, run.map.nodes[0]);
  AS.recruit(run, run.recruitOffer[0]);
  const two = AS.planFight(run, run.map.nodes[0]);
  assert.ok(one.scale.hp < two.scale.hp);
});

test("the boss: on the field from the start, its fall ends the fight (escorts flee), then a Prismatic pick, a recruit and the next act", () => {
  const run = started("Jello", 11);
  run.status = "map"; run.pos = run.map.nodes.find(n => n.floor === A.floors - 1).id;
  AS.enter(run, "boss");
  const s = AS.startFight(run);
  const boss = s.enemies.find(e => e.boss);
  assert.ok(boss && boss.defId === A.biomes.meadow.boss);
  boss.hp = 1; FG.engine.dealDamage(s, s.allies[0], { power: 100000, damageType: "magic", target: "enemy" }, boss);
  assert.ok(FG.Endless.checkRound(s));
  assert.strictEqual(s.phase, "won");
  assert.ok(s.events.some(e => e.type === "flee"));
  AS.endFight(run, s);
  assert.strictEqual(run.status, "picking");
  assert.strictEqual(run.offer.tier, "prismatic");
  assert.ok(run.offer.items.some(id => FG.ENDLESS_ITEMS[id].tier === "prismatic"));
  AS.pick(run, run.offer.items[0]);
  assert.strictEqual(run.status, "recruit");
  AS.recruit(run, run.recruitOffer[0]);
  assert.strictEqual(run.team.length, 3);
  assert.strictEqual(run.status, "world");   // Act 2 is a fork
  same(AS.forks(run), A.route[1]);
  AS.chooseBiome(run, A.route[1][1]);
  assert.strictEqual(run.act, 1);
  assert.strictEqual(run.biome, A.route[1][1]);
  assert.strictEqual(run.status, "map");
  assert.strictEqual(run.pos, null);
});

test("the summit's boss carries a Chaos Orb, and beating it wins the run", () => {
  const run = started("Mlem", 4);
  run.act = A.route.length - 1; run.biome = "peak"; run.status = "map";
  run.pos = run.map.nodes.find(n => n.floor === A.floors - 1).id;
  AS.enter(run, "boss");
  const s = AS.startFight(run);
  assert.ok(s.orb && s.enemies.find(e => e.id === s.orb.carrierId).defId === "rimeMatron");
  const boss = s.enemies.find(e => e.boss);
  boss.hp = 1; FG.engine.dealDamage(s, s.allies[0], { power: 100000, damageType: "magic", target: "enemy" }, boss);
  FG.Endless.checkRound(s);
  AS.endFight(run, s);
  assert.strictEqual(run.status, "won");
});

test("losing a fight loses the run", () => {
  const run = started();
  AS.enter(run, AS.choices(run)[0]);
  const s = AS.startFight(run);
  for (const a of s.allies) { a.hp = 0; a.alive = false; }
  FG.Endless.checkRound(s);
  AS.endFight(run, s);
  assert.strictEqual(run.status, "lost");
});

test("a campfire gets the fallen back up, then rest heals (or forage gives a pick)", () => {
  const run = started();
  run.allies[1] = { hp: 0, energy: 0, alive: false, charge: null, effects: [] };
  run.allies[0].hp = 100;
  const fire = run.map.nodes.find(n => n.type === "campfire");
  run.pos = run.map.nodes.find(n => n.next.includes(fire.id)).id;
  AS.enter(run, fire.id);
  assert.strictEqual(run.status, "campfire");
  same(run.campfire.revived, [run.team[1]]);
  assert.ok(run.allies[1].alive);
  assert.strictEqual(run.allies[1].hp, Math.round(AS.maxHp(run, run.team[1]) * A.campfire.revive));
  AS.camp(run, "rest");
  assert.strictEqual(run.allies[0].hp, 100 + Math.round(AS.maxHp(run, run.team[0]) * A.campfire.heal));
  assert.strictEqual(run.status, "map");
  const run2 = started();
  const fire2 = run2.map.nodes.find(n => n.type === "campfire");
  run2.pos = run2.map.nodes.find(n => n.next.includes(fire2.id)).id;
  AS.enter(run2, fire2.id);
  AS.camp(run2, "forage");
  assert.strictEqual(run2.status, "picking");
  assert.strictEqual(run2.offer.items.length, 3);
  AS.pick(run2, run2.offer.items[0]);
  assert.strictEqual(run2.status, "map");
});

test("the reserve swaps in at a campfire; the leader never leaves", () => {
  const run = started();
  AS.recruit(Object.assign(run, { status: "recruit", recruitOffer: run.recruitOffer = ["Polar"] }), "Polar");
  Object.assign(run, { status: "recruit", recruitOffer: ["Saffra"] }); AS.recruit(run, "Saffra");
  assert.strictEqual(run.team.length, 3);
  same(run.reserve.map(r => r.name), ["Saffra"]);
  run.status = "campfire"; run.campfire = { revived: [], done: false };
  assert.throws(() => AS.swap(run, 0, 0), /stays/);
  const out = run.team[1];
  run.allies[1].hp = 77;
  AS.swap(run, 1, 0);
  assert.strictEqual(run.team[1], "Saffra");
  same(run.reserve[0].name, out);
  assert.strictEqual(run.reserve[0].hp, 77);
});

test("a fight resumes from its saved choices to the same moment", () => {
  const run = started("Saffra", 8);
  AS.enter(run, AS.choices(run)[0]);
  const s = AS.startFight(run, { autoEnemies: false });
  while (s.phase === "enemy") FG.stepEnemy(s);
  for (let i = 0; i < 3 && s.phase === "player"; i++) {
    const a = FG.autoChoose(s); FG.act(s, a.key, a.targetId); run.decisions.push([a.key, a.targetId]);
    while (s.phase === "enemy") FG.stepEnemy(s);
  }
  const copy = JSON.parse(JSON.stringify(run));
  const r = AS.resumeFight(copy, { autoEnemies: false });
  same(r.enemies.map(e => e.hp), s.enemies.map(e => e.hp));
  same(r.allies.map(a => a.hp), s.allies.map(a => a.hp));
});

test("whole runs play out to a win or a loss", () => {
  for (let n = 0; n < 4; n++) {
    const rng = FG.makeRng(50 + n);
    const run = AS.newRun(rng.pick(FG.ALPHA.characters), 90 + n);
    let guard = 0;
    while (run.status !== "won" && run.status !== "lost" && guard++ < 400) {
      if (run.status === "recruit") AS.recruit(run, rng.pick(run.recruitOffer));
      else if (run.status === "world") AS.chooseBiome(run, rng.pick(AS.forks(run)));
      else if (run.status === "map") AS.enter(run, rng.pick(AS.choices(run)));
      else if (run.status === "picking") AS.pick(run, rng.pick(run.offer.items));
      else if (run.status === "campfire") AS.camp(run, "rest");
      else if (run.status === "fighting") { const s = play(AS.startFight(run)); AS.endFight(run, s); }
    }
    assert.ok(run.status === "won" || run.status === "lost", run.status);
    assert.ok(JSON.parse(JSON.stringify(run)).format === "floofquest-ascension-run");
  }
});

let failed = 0;
for (const [name, fn] of tests) {
  try { fn(); } catch (e) { failed += 1; console.log(`  FAIL ${name}\n       ${e.message}`); }
}
console.log(failed ? `${failed} failed` : `all ${tests.length} passed`);
process.exitCode = failed ? 1 : 0;
