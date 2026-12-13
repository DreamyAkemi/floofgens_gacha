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

const onto = (run, type) => { const id = AS.choices(run)[0]; AS.nodeOf(run, id).type = type; AS.enter(run, id); return run; };   // the next node made into this kind
const eventById = (run, id) => {   // the open event swapped for this one (its choices as written)
  const e = FG.ASCENSION_EVENTS.find(x => x.id === id);
  run.event = { kind: "event", id, title: e.title, ally: run.team[1], text: e.text, choices: JSON.parse(JSON.stringify(e.choices)), step: "choose" };
  return e;
};

test("every event and shrine offering is well formed", () => {
  const kinds = ["text", "gold", "heal", "hurt", "revive", "perk", "curse", "fight", "recruit", "chance"];
  const check = (o, where) => {
    for (const k of Object.keys(o)) assert.ok(kinds.includes(k), `${where}: ${k}`);
    if (o.perk) assert.ok(["bronze", "silver", "gold", "prismatic"].includes(o.perk), where);
    if (o.fight) assert.ok(["battle", "elite"].includes(o.fight), where);
    if (o.chance) { check(o.chance.win, where); check(o.chance.lose, where); }
  };
  for (const e of FG.ASCENSION_EVENTS) {
    for (const b of e.biomes || []) assert.ok(A.biomes[b], `${e.id}: ${b}`);
    assert.ok(e.choices.length >= 2, e.id);
    assert.ok(e.choices.some(c => !c.need), `${e.id}: always a free choice`);
    for (const c of e.choices) check(c.outcome, e.id);
  }
  for (const o of FG.ASCENSION_SHRINE) check(o.outcome, o.name);
  for (const b of Object.keys(A.biomes)) assert.ok(FG.ASCENSION_EVENTS.filter(e => !e.biomes || e.biomes.includes(b)).length >= 4, b);
});

test("fights and treasure pay gold; later acts pay more", () => {
  const run = started();
  assert.strictEqual(run.gold, 0);
  AS.enter(run, AS.choices(run)[0]);
  winFight(run);
  assert.ok(run.gold >= A.gold.battle[0] && run.gold <= A.gold.battle[1], String(run.gold));
  AS.pick(run, null);
  const before = run.gold;
  onto(run, "treasure");
  assert.ok(run.gold - before >= A.gold.treasure[0]);
  assert.strictEqual(run.status, "picking");
});

test("the map: merchants and shrines never in the first two floors, and never twice in a row", () => {
  for (let seed = 1; seed < 40; seed++) {
    const { nodes } = AS.newRun("Jello", seed).map;
    for (const n of nodes) {
      if (A.nodeRules.notFirstTwo.includes(n.type)) assert.ok(n.floor >= 2, `${n.type} on floor ${n.floor}`);
      if (A.nodeRules.noRepeat.includes(n.type)) for (const id of n.next) assert.notStrictEqual(nodes.find(m => m.id === id).type, n.type, `${n.type} twice (seed ${seed})`);
    }
    assert.ok(!nodes.some(n => n.type === "mystery" && n.floor === 0));
  }
});

test("a mystery event: a story with choices; gold choices lock when short; then the map", () => {
  const run = onto(started(), "mystery");
  assert.strictEqual(run.status, "event");
  assert.ok(run.event.text && !/\{(leader|ally|biome)\}/.test(run.event.text), run.event.text);
  eventById(run, "wishingWell");
  assert.ok(!AS.canTake(run, run.event.choices[0]), "30 gold needed");
  assert.throws(() => AS.choose(run, 0));
  AS.choose(run, 1);
  assert.strictEqual(run.gold, 20);
  assert.strictEqual(run.event.step, "result");
  AS.eventDone(run);
  assert.strictEqual(run.status, "map");
  assert.strictEqual(run.event, null);
});

test("an event's perk, fight and recruit come next, then the map", () => {
  let run = onto(started(), "mystery");
  eventById(run, "petalRain");
  AS.choose(run, 1);
  AS.eventDone(run);
  assert.strictEqual(run.status, "picking");
  assert.ok(run.offer.items.every(id => FG.ENDLESS_ITEMS[id].tier === "silver"));
  AS.pick(run, run.offer.items[0]);
  assert.strictEqual(run.status, "map");

  run = onto(started(), "mystery");
  eventById(run, "sparringPartner");
  AS.choose(run, 0);
  AS.eventDone(run);
  assert.strictEqual(run.status, "fighting");
  winFight(run);
  assert.strictEqual(run.status, "picking");   // the fight's own pick...
  AS.pick(run, null);
  assert.strictEqual(run.status, "picking");   // ...then the Silver perk
  assert.ok(run.offer.items.every(id => FG.ENDLESS_ITEMS[id].tier === "silver"));
  AS.pick(run, null);
  assert.strictEqual(run.status, "map");

  run = onto(started(), "mystery");
  run.gold = 100;
  eventById(run, "woundedTraveler");
  AS.choose(run, 0);
  assert.strictEqual(run.gold, 75);
  AS.eventDone(run);
  assert.strictEqual(run.status, "recruit");
  AS.recruit(run, run.recruitOffer[0]);
  assert.strictEqual(run.team.length, 3);
  assert.strictEqual(run.status, "map");
});

test("a curse takes a Cursed perk at once; hurt never kills", () => {
  const run = onto(started(), "mystery");
  run.allies[0].hp = 5;
  eventById(run, "idol");
  AS.choose(run, 0);
  assert.ok(run.items.some(id => FG.ENDLESS_ITEMS[id].cursed));
  assert.strictEqual(run.gold, 60);
  AS.eventDone(run);
  onto(run, "mystery");
  run.event.choices = [{ label: "Fall", outcome: { hurt: 0.9 } }];
  AS.choose(run, 0);
  assert.ok(run.allies.every(a => a.hp >= 1 && a.alive));
});

test("a shrine: a few offerings and a way out; Prayer for the Fallen only when someone is down", () => {
  const run = onto(started(), "shrine");
  assert.strictEqual(run.status, "event");
  assert.strictEqual(run.event.kind, "shrine");
  assert.strictEqual(run.event.choices.length, A.shrineOffers + 1);
  assert.ok(!run.event.choices.some(c => c.label === "Prayer for the Fallen"), "nobody is down");
  const fallen = FG.ASCENSION_SHRINE.find(o => o.need && o.need.fallen);
  run.allies[1].alive = false; run.allies[1].hp = 0;
  run.event.choices[0] = { label: fallen.name, need: fallen.need, outcome: fallen.outcome };
  AS.choose(run, 0);
  assert.ok(run.allies[1].alive);
  assert.strictEqual(run.allies[1].hp, null, "back at full HP");
  AS.eventDone(run);
  assert.strictEqual(run.status, "map");
});

test("the merchant: perks for gold, mending, reviving and hiring; then on", () => {
  const run = onto(started(), "merchant");
  assert.strictEqual(run.status, "merchant");
  const { perks } = run.shop;
  assert.strictEqual(perks.length, A.merchant.slots.length);
  assert.ok(perks.every(p => p.price === A.merchant.prices[FG.ENDLESS_ITEMS[p.id].tier] && !FG.ENDLESS_ITEMS[p.id].cursed));
  assert.throws(() => AS.buy(run, "perk", 0), /gold/);
  run.gold = 1000;
  AS.buy(run, "perk", 0);
  assert.ok(run.items.includes(perks[0].id));
  assert.strictEqual(run.gold, 1000 - perks[0].price);
  assert.throws(() => AS.buy(run, "perk", 0));
  run.allies[0].hp = 1;
  AS.buy(run, "mend");
  assert.ok(run.allies[0].hp > 1);
  assert.throws(() => AS.buy(run, "mend"));
  run.allies[1].alive = false; run.allies[1].hp = 0;
  AS.buy(run, "revive", run.team[1]);
  assert.ok(run.allies[1].alive);
  AS.buy(run, "hire");
  assert.strictEqual(run.status, "recruit");
  AS.recruit(run, run.recruitOffer[0]);
  assert.strictEqual(run.status, "merchant", "back to the shop after hiring");
  assert.throws(() => AS.buy(run, "hire"));
  AS.leaveShop(run);
  assert.strictEqual(run.status, "map");
  assert.strictEqual(run.shop, null);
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
      else if (run.status === "event") { if (run.event.step === "choose") AS.choose(run, run.event.choices.findIndex(c => AS.canTake(run, c))); else AS.eventDone(run); }
      else if (run.status === "merchant") AS.leaveShop(run);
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
