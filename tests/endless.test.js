// Run with: node tests/endless.test.js
const assert = require("assert");
const FG = require("../tools/load-engine")();
const tests = [];
const test = (name, fn) => tests.push([name, fn]);
const char = name => FG.characters.find(c => c.name === name);
const party = (...names) => names.map(char);
const team = () => party("Jello", "Oarebt", "Erlyn");
const play = s => { let g = 0; while (s.phase === "player" && g++ < 3000) { const a = FG.autoChoose(s); FG.act(s, a.key, a.targetId); } return s; };
const kill = (s, enemy) => { enemy.hp = 1; FG.engine.dealDamage(s, s.allies.find(a => a.alive), { power: 100000, damageType: "magic", target: "enemy" }, enemy); };
// play until it's an ally's turn (manual control of enemies)
const toPlayer = s => { while (s.phase === "enemy") FG.stepEnemy(s); };
// finish the current player action cheaply: a basic attack on the first reachable enemy
const basic = s => { FG.act(s, "basic", FG.targetableEnemies(s)[0].id); toPlayer(s); };

test("a normal fight never turns on Endless rules", () => {
  const s = FG.startBattle(team(), FG.encounters.alphaEasy, 3);
  assert.strictEqual(s.endless, undefined);
  assert.ok(s.allies.every(a => a.mods === undefined));
  play(s);
  assert.ok(s.phase === "won" || s.phase === "lost");
  assert.ok(!s.events.some(e => e.type === "reinforce"));
});

test("bosses take the round's extra boss multiplier; minions and normal fights don't", () => {
  const scale = FG.ENDLESS.roundTable[0].scale;
  const titan = FG.createEnemy("voidTitan", 0, 0, scale), imp = FG.createEnemy("emberImp", 0, 0, scale);
  assert.strictEqual(titan.maxHp, Math.round(Math.round(FG.enemies.voidTitan.stats.hp * scale.hp) * scale.boss.hp));
  assert.strictEqual(imp.maxHp, Math.round(FG.enemies.emberImp.stats.hp * scale.hp));
  assert.ok(titan.maxHp < FG.enemies.voidTitan.stats.hp * 0.3, "the Round 1 boss is a lot softer than a normal fight's");
  assert.strictEqual(FG.createEnemy("voidTitan", 0, 0, { hp: 0.5 }).maxHp, Math.round(FG.enemies.voidTitan.stats.hp * 0.5));
});

test("a round: 3 enemies on the field, the queue drops in to fill the spot of the one that fell, bosses last", () => {
  const run = FG.Endless.newRun(team(), 11);
  const plan = run.roundPlan;
  assert.strictEqual(plan.queue.length, FG.ENDLESS.roundTable[0].size + 1, "the round's size, plus its mini-boss");
  assert.ok(FG.enemies[plan.queue[plan.queue.length - 1]].boss, "the boss is last");
  const s = FG.Endless.startRound(run, { autoEnemies: true });
  assert.deepStrictEqual(s.enemies.map(e => e.defId), plan.queue.slice(0, 3));
  const fallen = s.enemies[1];
  kill(s, fallen);
  basic(s);   // the end of an action brings the reinforcement
  assert.notStrictEqual(s.enemies[1], fallen, "a new enemy took spot 1");
  assert.strictEqual(s.enemies[1].defId, plan.queue[3].replace("mini:", ""));
  assert.ok(s.enemies[1].alive && s.enemies[1].intent, "it arrives with a move planned");
  assert.ok(s.events.some(e => e.type === "reinforce" && e.slot === 1));
});

test("beating the boss ends the round, and the minions still standing flee", () => {
  const run = FG.Endless.newRun(team(), 12);
  const s = FG.Endless.startRound(run, { autoEnemies: true });
  let guard = 0;
  while (!s.enemies.some(e => e.boss && e.alive) && guard++ < 20) { kill(s, s.enemies.find(e => e.alive)); if (s.phase === "player") basic(s); }
  const boss = s.enemies.find(e => e.boss && e.alive);
  assert.ok(boss, "the boss came in once the queue ran out");
  const minions = s.enemies.filter(e => e.alive && !e.boss);
  kill(s, boss);
  if (s.phase === "player") basic(s);
  assert.strictEqual(s.phase, "won");
  if (minions.length) assert.ok(s.events.some(e => e.type === "flee"), "minions flee");
});

test("buffs, debuffs, shields, resources, SP and rats carry into the next round", () => {
  const run = FG.Endless.newRun(team(), 21);
  const s = FG.Endless.startRound(run, { autoEnemies: true });
  const [jello, oarebt] = s.allies, foe = s.enemies[0];
  // the state the round ends in
  jello.stack.count = 5;
  oarebt.effects.push({ type: "shield", value: 77, turns: Infinity, buffKey: "shield", name: "Shield", good: true, icon: "shield", sourceId: "ally2" });
  oarebt.effects.push({ type: "statMod", stat: "def", value: -0.15, turns: 2, name: "DEF down", good: false, sourceId: foe.id, tickOn: "source" });
  oarebt.effects.push({ type: "venom", power: 50, turns: 2, name: "Venom", good: false, sourceId: foe.id });
  s.summons.push({ id: "summon9", side: "ally", isSummon: true, name: "Rat", ownerId: jello.id, hostId: oarebt.id, element: "Light",
    stats: { hp: 40, atk: 0, matk: 0, def: 0, mdef: 0 }, hp: 33, maxHp: 40, alive: true, energy: 0, effects: [] });
  s.sp = 4;
  s.actionCount = 37;
  s.result = "won"; s.phase = "won";
  FG.Endless.endRound(run, s);
  JSON.parse(JSON.stringify(run));   // the run still saves as JSON
  FG.Endless.pick(run, run.offer.items[0]);
  const n = FG.Endless.startRound(JSON.parse(JSON.stringify(run)), { autoEnemies: false });   // from a saved copy, like Continue
  const j2 = n.allies[0], o2 = n.allies[1];
  assert.ok(j2.stack.count >= 5, "Jello keeps his Pocket Rats (wave-start gains may add more)");
  const shield = o2.effects.find(e => e.type === "shield");
  assert.ok(shield && shield.value >= 77 && shield.turns === Infinity, "the shield is still there, still unlimited");
  const debuff = o2.effects.find(e => e.name === "DEF down");
  assert.ok(debuff && debuff.turns === 2 && debuff.sourceId === null && debuff.tickOn === undefined, "an enemy's debuff stays, now counting on the holder's turns");
  assert.ok(!o2.effects.some(e => e.type === "venom"), "Venom dies with its stinger");
  assert.ok(n.summons.some(r => r.id === "summon9" && r.hp === 33 && r.alive), "the rat rides on");
  assert.ok(n.summonSeq > 9);
  assert.ok(n.sp >= 4 || n.sp === FG.maxSp(n), "SP carries");
  assert.strictEqual(n.actionCount, 37, "the action counter runs on");
  assert.strictEqual(run.history[0].actions, 37, "the round's own action count is kept in the history");
});

test("HP and energy carry over between rounds, and a fallen ally stays down", () => {
  const run = FG.Endless.newRun(team(), 13);
  const s = FG.Endless.startRound(run, { autoEnemies: true });
  s.allies[0].hp = 123; s.allies[1].energy = 40;
  s.allies[2].alive = false; s.allies[2].hp = 0;
  s.phase = "won"; s.result = "won";
  FG.Endless.endRound(run, s);
  assert.strictEqual(run.status, "picking");
  run.offer = { tier: "silver", items: ["spoils"] };   // an item that changes no HP
  FG.Endless.pick(run, "spoils");
  assert.strictEqual(run.round, 2);
  const next = FG.Endless.startRound(run, { autoEnemies: false });
  assert.strictEqual(next.allies[0].hp, 123);
  assert.ok(next.allies[1].energy >= 40);
  assert.strictEqual(next.allies[2].alive, false, "still down");
  assert.ok(!FG.turnOrder(next, 6).list.some(t => t.id === next.allies[2].id), "and never takes a turn");
});

test("perk picks: one rarity per offer, the round's odds, better later, no Bronze after Round 6", () => {
  for (const round of [1, 4, 7, 8]) {
    const tally = { bronze: 0, silver: 0, gold: 0, prismatic: 0 }, want = FG.Endless.tierChances(round);
    for (let i = 0; i < 2000; i++) {
      const run = FG.Endless.newRun(team(), 1000 + i);
      run.round = round;
      const offer = FG.Endless.rollOffer(run);
      tally[offer.tier] += 1;
      assert.ok(offer.items.every(id => FG.ENDLESS_ITEMS[id].tier === offer.tier || (offer.tier === "prismatic" && FG.ENDLESS_ITEMS[id].tier === "gold")), "one tier");
      assert.ok(offer.items.every(id => FG.Endless.offerable(run, id)));
      assert.strictEqual(new Set(offer.items).size, offer.items.length, "no duplicates");
    }
    for (const k of Object.keys(tally)) assert.ok(Math.abs(tally[k] / 20 - want[k]) < 4, `after R${round}: ${JSON.stringify(tally)}`);
    assert.strictEqual(tally.prismatic, 0, "Prismatic is never rolled");
    if (round >= 6) assert.strictEqual(tally.bronze, 0, "no Bronze after Round 6");
  }
  // every Prismatic perk taken: a Prismatic roll becomes a Gold pick
  const done = FG.Endless.newRun(team(), 77);
  done.items = Object.keys(FG.ENDLESS_ITEMS).filter(id => FG.ENDLESS_ITEMS[id].tier === "prismatic" && done.team.includes(FG.ENDLESS_ITEMS[id].only.character));
  done.round = 5;
  const gold = FG.Endless.rollOffer(done, true);
  assert.strictEqual(gold.tier, "gold");
  assert.ok(gold.items.length === 3 && gold.items.every(id => FG.ENDLESS_ITEMS[id].tier === "gold"));
  const run = FG.Endless.newRun(party("Jello", "Oarebt", "Erlyn"), 5);
  for (let i = 0; i < 50; i++) for (const id of FG.Endless.rollOffer(run).items) {
    const only = FG.ENDLESS_ITEMS[id].only || {};
    assert.ok(!only.character || run.team.includes(only.character), `${id} for someone not in the party`);
    assert.ok(!only.role || ["Mage", "Support"].includes(only.role), `${id} for a role nobody has`);
  }
});

test("the picks after Rounds 3, 6 and 9 are Prismatic (the party's character items), the others never; Prismatic picks cannot be rerolled", () => {
  const after = round => {
    const run = FG.Endless.newRun(team(), 21);
    run.round = round;
    const s = FG.Endless.startRound(run, { autoEnemies: true });
    s.phase = "won"; s.result = "won";
    FG.Endless.endRound(run, s);
    return run;
  };
  for (const r of [1, 2, 4, 5, 7, 8]) assert.notStrictEqual(after(r).offer.tier, "prismatic", `after R${r}`);
  for (const r of [3, 6, 9]) assert.strictEqual(after(r).offer.tier, "prismatic", `after R${r}`);
  const run = after(3);
  assert.strictEqual(JSON.stringify(run.offer.items.slice().sort()), JSON.stringify(["cheeseWheel", "megaphone", "pressedFlower"]));
  const shown = JSON.stringify(run.offer);
  assert.ok(!FG.Endless.canReroll(run), "Prismatic picks cannot be rerolled");
  FG.Endless.reroll(run);
  assert.strictEqual(JSON.stringify(run.offer), shown);
  const plain = after(2), first = plain.offer.items.slice();
  FG.Endless.reroll(plain);
  assert.ok(plain.rerolled && !plain.offer.items.some(id => first.includes(id)));
  const again = JSON.stringify(plain.offer);
  FG.Endless.reroll(plain);
  assert.strictEqual(JSON.stringify(plain.offer), again, "only one reroll per pick");
});

test("a mini-boss drop is picked mid-round: the fight waits, the perk works at once, and a resumed round replays it at the same moment", () => {
  const run = FG.Endless.newRun(team(), 41);
  run.items.push("glassCannon");   // hits hard enough to reach the mini-boss quickly
  const s = FG.Endless.startRound(run, { autoEnemies: false });
  const pending = () => s.endless.dropsPending > 0;
  const enemies = () => { while (s.phase === "enemy" && !pending()) FG.stepEnemy(s); };
  enemies();
  let g = 0;
  while (s.phase === "player" && !pending() && g++ < 300) { const a = FG.autoChoose(s); FG.act(s, a.key, a.targetId); run.decisions.push([a.key, a.targetId || null]); enemies(); }
  assert.ok(pending(), "the mini-boss fell and its drop waits");
  FG.Endless.save(run);
  // closed and reopened while the pick is up: the round stops at the same moment, the same offer waits
  FG.Endless.openDrop(run);
  const offer = JSON.stringify(run.offer);
  const back = FG.Endless.resumeRound(JSON.parse(JSON.stringify(run)), { autoEnemies: false });
  assert.ok(back.endless.dropsPending > 0);
  assert.strictEqual(back.actionCount, s.actionCount);
  FG.Endless.openDrop(run);
  assert.strictEqual(JSON.stringify(run.offer), offer, "opening it again keeps the offer");
  // the reroll keeps it a mid-fight pick (a perk from the rerolled offer can be taken)
  FG.Endless.reroll(run);
  assert.ok(run.offer.mid && run.rerolled, "still a mid-fight pick after the reroll");
  // take a stat perk: it works at once
  run.offer.items[0] = "sharpenedClaws";
  const atk = s.allies[0].stats.atk;
  FG.Endless.takeDrop(s, "sharpenedClaws");
  assert.ok(s.allies[0].stats.atk > atk, "the perk works right away");
  assert.ok(!pending() && run.offer === null && run.items.includes("sharpenedClaws"));
  // play on, then resume from the save: the same fight, the perk taken at the same point
  enemies(); g = 0;
  while (s.phase === "player" && g++ < 20) { const a = FG.autoChoose(s); FG.act(s, a.key, a.targetId); run.decisions.push([a.key, a.targetId || null]); enemies(); }
  const copy = JSON.parse(JSON.stringify(run));
  const r2 = FG.Endless.resumeRound(copy, { autoEnemies: false });
  assert.strictEqual(r2.actionCount, s.actionCount);
  assert.deepStrictEqual(r2.allies.map(a => a.hp), s.allies.map(a => a.hp));
  assert.strictEqual(JSON.stringify(r2.enemies.map(e => e.hp + 0)), JSON.stringify(s.enemies.map(e => e.hp + 0)));
  assert.strictEqual(r2.allies[0].stats.atk, s.allies[0].stats.atk);
  // the round's end: no mini-boss pick left over, just the round's own
  if (s.phase === "won") { FG.Endless.endRound(run, s); assert.strictEqual(JSON.stringify(run.pickQueue), JSON.stringify(["round"])); }
});

test("a Prismatic pick with fewer than 3 character items left is filled with Gold", () => {
  const run = FG.Endless.newRun(team(), 22);
  run.items.push("cheeseWheel", "megaphone");
  const offer = FG.Endless.rollOffer(run, true);
  assert.strictEqual(offer.tier, "prismatic");
  assert.strictEqual(offer.items.map(id => FG.ENDLESS_ITEMS[id].tier).sort().join(), "gold,gold,prismatic");
});

test("stat items raise every ally's stats, and a Max HP item raises current HP with it", () => {
  const run = FG.Endless.newRun(team(), 23);
  const base = FG.Endless.startRound(run, { autoEnemies: false }).allies[0];
  run.roundStart = null;
  run.items.push("sharpenedClaws", "zoomies");
  const s = FG.Endless.startRound(run, { autoEnemies: false });
  assert.strictEqual(s.allies[0].stats.atk, Math.round(base.stats.atk * 1.2));
  assert.strictEqual(s.allies[0].stats.spd, base.stats.spd + 10);
  run.status = "picking"; run.offer = { tier: "bronze", items: ["snackStash"] }; run.allies[0].hp = 100;
  const before = FG.Endless.maxHpOf(run, 0);
  FG.Endless.pick(run, "snackStash");
  assert.strictEqual(run.allies[0].hp, 100 + FG.Endless.maxHpOf(run, 0) - before);
});

test("Comfy Blanket heals the moment it is picked (standing allies only), then again between rounds", () => {
  const run = FG.Endless.newRun(team(), 23);
  run.status = "picking"; run.offer = { tier: "bronze", items: ["comfyBlanket"] };
  run.allies[0].hp = 100; run.allies[1].hp = 0; run.allies[1].alive = false;
  const max = FG.Endless.maxHpOf(run, 0);
  FG.Endless.pick(run, "comfyBlanket");
  assert.strictEqual(run.allies[0].hp, Math.min(max, 100 + Math.round(max * 0.15)));
  assert.strictEqual(run.allies[1].hp, 0, "a fallen ally stays down");
});

test("Pressed Flower: Tailwind fills 1.5x faster, and when it goes off a Hurricane hits every enemy for 30% of the HP healed", () => {
  const gauge = items => { const s = roundWith(["Erlyn", "Oarebt", "Godking"], items), e = ally(s, "Erlyn");
    FG.engine.runHooks(s, "healDone", e, ally(s, "Godking"), 100); return [s, e]; };
  const [, plain] = gauge([]), [s, e] = gauge(["pressedFlower"]);
  assert.ok(Math.abs(e.tailGauge / plain.tailGauge - 1.5) < 1e-9);
  const foes = FG.engine.reachable(s.enemies), hp = foes.map(f => f.hp);
  e.tailHealed = 1000; e.tailGauge = e.stack.max; FG.engine.setCharge(s, e, e.stack.max);
  FG.PASSIVES.tailwind.release(s, e, char("Erlyn").passive);
  foes.forEach((f, i) => assert.strictEqual(hp[i] - f.hp, Math.min(hp[i], 300), "30% of 1000 healed, to every enemy"));
  assert.strictEqual(e.tailHealed, 0);
});

test("a reroll never offers any of the perks it replaces", () => {
  for (let seed = 1; seed <= 60; seed++) {
    const run = FG.Endless.newRun(team(), seed);
    run.round = [1, 3, 5, 6][seed % 4]; run.status = "picking"; run.rerolled = false;
    run.offer = FG.Endless.rollOffer ? FG.Endless.rollOffer(run) : run.offer;
    if (!FG.Endless.canReroll(run)) continue;   // a Prismatic pick: no reroll
    const first = run.offer.items.slice();
    FG.Endless.reroll(run);
    assert.ok(!run.offer.items.some(id => first.includes(id)), `seed ${seed}: ${first} -> ${run.offer.items}`);
  }
});

test("items are not buffs: no buff slot, nothing on the cards", () => {
  const run = FG.Endless.newRun(team(), 24);
  run.items.push("luckyPebble", "thickFur", "magesHat", "overcharge");
  const s = FG.Endless.startRound(run, { autoEnemies: false });
  for (const a of s.allies) assert.strictEqual(FG.buffList(a, { auras: true }).length, FG.buffList(FG.startBattle(team(), FG.encounters.alphaEasy, 1, { autoEnemies: false }).allies[a.slot], { auras: true }).length);
  assert.ok(s.allies[1].mods.ultCost < 1 && FG.ultCost(s.allies[1]) < s.allies[1].kit.ultimate.energyCost);
});

test("damage items: Lucky Pebble adds 10%, Mage's Hat only on a Mage's skills", () => {
  const run = FG.Endless.newRun(team(), 25);
  const s0 = FG.Endless.startRound(run, { autoEnemies: false });
  const jello0 = s0.allies[0], foe0 = s0.enemies[0];
  const skill = jello0.kit.moves.find(m => m.damageType) || jello0.kit.basic;
  const plain = FG.calcDamage(jello0, jello0.kit.basic, foe0).amount;
  run.roundStart = null; run.items.push("luckyPebble", "magesHat");
  const s = FG.Endless.startRound(run, { autoEnemies: false }), jello = s.allies[0], foe = s.enemies[0];
  assert.ok(Math.abs(FG.calcDamage(jello, jello.kit.basic, foe).amount - plain * 1.1) <= 1, "+10%");
  assert.ok(Math.abs(FG.Endless.dealtBonus(jello, skill, foe, "Light") - 0.5) < 1e-9, "a Mage's skill: +10% and +40%");
  assert.ok(Math.abs(FG.Endless.dealtBonus(jello, jello.kit.basic, foe, "None") - 0.1) < 1e-9, "a basic attack is not a skill");
});

test("Second Wind gets the first fallen ally back up once per round; Phoenix Feather saves the whole party once per run", () => {
  const run = FG.Endless.newRun(team(), 26);
  run.items.push("secondWind", "phoenixFeather");
  const s = FG.Endless.startRound(run, { autoEnemies: false });
  const foe = s.enemies[0], [a, b, c] = s.allies;
  FG.engine.dealDamage(s, foe, { power: 1e6, damageType: "physical", target: "enemy" }, a);
  assert.ok(a.alive && a.hp === Math.round(a.maxHp * 0.3), "back up with 30%");
  FG.engine.dealDamage(s, foe, { power: 1e6, damageType: "physical", target: "enemy" }, a);
  assert.ok(!a.alive, "only once per round");
  for (const u of [b, c]) FG.engine.dealDamage(s, foe, { power: 1e6, damageType: "physical", target: "enemy" }, u);
  assert.strictEqual(FG.Endless.checkRound(s), false, "the feather burns instead of losing");
  assert.ok(s.allies.every(x => x.alive && x.hp === Math.round(x.maxHp * 0.5)));
  assert.ok(run.phoenixUsed && !run.items.includes("phoenixFeather"));
});

test("a saved run resumes a round exactly where it was (same seed + same choices)", () => {
  const run = FG.Endless.newRun(team(), 27);
  const s = FG.Endless.startRound(run, { autoEnemies: true });
  for (let i = 0; i < 12 && s.phase === "player"; i++) { const a = FG.autoChoose(s); run.decisions.push([a.key, a.targetId]); FG.act(s, a.key, a.targetId); }
  const saved = JSON.parse(JSON.stringify(run));
  const back = FG.Endless.resumeRound(saved);
  const view = st => JSON.stringify({ hp: st.allies.concat(st.enemies).map(u => [u.id, u.hp, u.alive]), sp: st.sp, n: st.actionCount, active: st.active });
  assert.strictEqual(view(back), view(s));
});

test("Endless numbers never change the normal fights", () => {
  const a = FG.startBattle(team(), FG.encounters.desertHard, 9); play(a);
  const old = JSON.stringify(FG.ENDLESS.roundTable);
  FG.ENDLESS.roundTable.forEach(r => { r.scale.atk *= 10; });
  const b = FG.startBattle(team(), FG.encounters.desertHard, 9); play(b);
  FG.ENDLESS.roundTable = JSON.parse(old);
  assert.strictEqual(JSON.stringify(a.log), JSON.stringify(b.log));
});

test("every round has one mini-boss: a bit tougher, never in the opening three, before the bosses, and it drops a perk pick", () => {
  const run = FG.Endless.newRun(team(), 41);
  const q = run.roundPlan.queue, at = q.findIndex(id => id.startsWith("mini:"));
  assert.strictEqual(q.filter(id => id.startsWith("mini:")).length, 1);
  assert.ok(at >= FG.ENDLESS.fieldSize && at < q.length - run.roundPlan.bosses, "after the opening three, before the bosses");
  const s = FG.Endless.startRound(run, { autoEnemies: true });
  let mini = null, guard = 0;
  while (!mini && guard++ < 20) { kill(s, s.enemies.find(e => e.alive)); if (s.phase === "player") basic(s); mini = s.enemies.find(e => e.alive && e.mini); }
  assert.ok(mini, "the mini-boss dropped in");
  const plain = FG.createEnemy(mini.defId, 0, 0, s.encounter.scale);
  assert.ok(mini.maxHp > plain.maxHp && mini.stats.atk > plain.stats.atk, "a bit tougher than the plain one");
  kill(s, mini);
  if (s.phase === "player") basic(s);
  assert.ok(s.events.some(e => e.type === "drop" && e.targetId === mini.id));
  while (s.phase === "player" || s.phase === "enemy") { const e = s.enemies.find(x => x.alive); if (!e) break; kill(s, e); if (s.phase === "player") basic(s); }
  FG.Endless.endRound(run, s);
  assert.strictEqual(run.status, "picking");
  assert.strictEqual(run.offer.source, "mini", "the drop comes first");
  assert.ok(run.offer.tier !== "prismatic");
  FG.Endless.pick(run, run.offer.items[0]);
  assert.strictEqual(run.status, "picking", "then the round's own pick");
  assert.strictEqual(run.offer.source, "round");
  assert.strictEqual(run.round, 1);
  FG.Endless.pick(run, run.offer.items[0]);
  assert.strictEqual(run.round, 2);
  assert.strictEqual(run.items.length, 2);
  // drop odds: never Prismatic, little Gold, no Bronze from Round 6 on
  for (const round of [1, 7]) {
    const tally = { bronze: 0, silver: 0, gold: 0, prismatic: 0 };
    for (let i = 0; i < 1500; i++) { const r = FG.Endless.newRun(team(), 9000 + i); r.round = round; tally[FG.Endless.rollOffer(r, false, "mini").tier] += 1; }
    const want = FG.Endless.tierChances(round, "mini");
    for (const k of Object.keys(tally)) assert.ok(Math.abs(tally[k] / 15 - want[k]) < 4, `R${round} drop: ${JSON.stringify(tally)}`);
    assert.strictEqual(tally.prismatic, 0);
  }
});

test("a perk you have is never offered again (no stacking)", () => {
  const run = FG.Endless.newRun(team(), 61);
  run.items = Object.keys(FG.ENDLESS_ITEMS).filter(id => FG.ENDLESS_ITEMS[id].tier === "bronze").slice(0, 10);
  for (let i = 0; i < 300; i++) for (const id of FG.Endless.rollOffer(run, false, i % 2 ? "mini" : "round").items) assert.ok(!run.items.includes(id), id);
  assert.ok(Object.values(FG.ENDLESS_ITEMS).every(it => !it.stack));
});

test("whole runs play out without errors", () => {
  for (let n = 0; n < 6; n++) {
    const run = FG.Endless.newRun(party("Knotanother", "DRLa", "Mlem"), 300 + n);
    for (let guard = 0; guard < 12; guard++) {
      const s = play(FG.Endless.startRound(run));
      FG.Endless.endRound(run, s);
      if (run.status !== "picking") break;
      while (run.status === "picking") FG.Endless.pick(run, run.offer.items[0]);
    }
    assert.ok(["won", "lost"].includes(run.status));
  }
});

test("the run adds up each ally's stats over every round, for the run-end screen", () => {
  const run = FG.Endless.newRun(party("Knotanother", "DRLa", "Mlem"), 77);
  let dealt = 0, healed = 0, rounds = 0;
  for (let guard = 0; guard < 12; guard++) {
    const s = play(FG.Endless.startRound(run));
    const st = FG.battleStats(s);
    dealt += st.totalDealt; healed += st.list.reduce((t, r) => t + r.healed, 0); rounds += 1;
    FG.Endless.endRound(run, s);
    if (run.status !== "picking") break;
    while (run.status === "picking") FG.Endless.pick(run, run.offer.items[0]);
  }
  assert.ok(rounds >= 2, "played more than one round");
  assert.strictEqual(run.stats.totalDealt, dealt);
  assert.strictEqual(run.stats.allies.reduce((t, r) => t + r.healed, 0), healed);
  assert.strictEqual(run.stats.allies.length, 3);
  assert.ok(run.history.every(h => typeof h.dealt === "number"));
});

// a round with these perks, enemies under manual control
const roundWith = (names, items, seed = 41) => {
  const run = FG.Endless.newRun(party(...names), seed);
  run.items = items.slice();
  return FG.Endless.startRound(run, { autoEnemies: false });
};
const ally = (s, name) => s.allies.find(a => a.name === name);

test("Cheese Wheel: [Rats] stack to 7 in the Gauntlet (5 without it, and in normal fights)", () => {
  const s = roundWith(["Jello", "Oarebt", "Erlyn"], ["cheeseWheel"]), foe = s.enemies[0];
  FG.engine.addStacks(s, foe, "rats", 9, ally(s, "Jello").id);
  assert.strictEqual(FG.stacksOf(foe, "rats"), 7);
  const s2 = roundWith(["Jello", "Oarebt", "Erlyn"], []);
  FG.engine.addStacks(s2, s2.enemies[0], "rats", 9, ally(s2, "Jello").id);
  assert.strictEqual(FG.stacksOf(s2.enemies[0], "rats"), 5);
  const n = FG.startBattle(team(), FG.encounters.alphaEasy, 3);
  FG.engine.addStacks(n, n.enemies[0], "rats", 9, n.allies[0].id);
  assert.strictEqual(FG.stacksOf(n.enemies[0], "rats"), 5);
});

test("Lucky Dice: Jackpot hits for 500% DEF", () => {
  const s = roundWith(["Soloko", "Oarebt", "Erlyn"], ["luckyDice"]), so = ally(s, "Soloko");
  assert.strictEqual(FG.Endless.tweak(s, so, "jackpotPower", 300), 500);
  FG.engine.setCharge(s, so, 7);
  const from = s.events.length;
  FG.engine.runHooks(s, "enemyTurnEnd", s.enemies[0]);
  const jackpot = s.events.slice(from).filter(e => e.type === "damage" && e.targetId.startsWith("enemy"));
  assert.ok(jackpot.length > 0, "Jackpot went off");
  assert.strictEqual(so.stack.count, 0);
});

test("Lucky Dice: an enemy that hits Soloko is Paralyzed 50% of the time (35% without it)", () => {
  const rate = items => {
    const s = roundWith(["Soloko", "Oarebt", "Erlyn"], items), so = ally(s, "Soloko"), foe = s.enemies[0];
    let n = 0;
    for (let i = 0; i < 2000; i++) {
      foe.effects = foe.effects.filter(e => e.type !== "paralyze" && e.name !== "Paralyzed");
      FG.engine.runHooks(s, "unitHit", so, foe, 10);
      if (foe.effects.some(e => e.name === "Paralyzed")) n++;
    }
    return n / 2000;
  };
  const withIt = rate(["luckyDice"]), without = rate([]);
  assert.ok(Math.abs(withIt - 0.5) < 0.05, `with Lucky Dice: ${withIt}`);
  assert.ok(Math.abs(without - 0.35) < 0.05, `without: ${without}`);
});

test("Megaphone: Oarebt +20% Max HP; after her ultimate her next basic is Encore (300% MATK Light to every enemy), once, not stacking", () => {
  const s = roundWith(["Oarebt", "DRLa", "Erlyn"], ["megaphone"]), o = ally(s, "Oarebt");
  assert.strictEqual(o.maxHp, Math.round(FG.getStats(FG.characters.find(c => c.name === "Oarebt")).hp * 1.2));
  assert.strictEqual(ally(roundWith(["Oarebt", "DRLa", "Erlyn"], ["megaphone"]), "DRLa").maxHp, ally(roundWith(["Oarebt", "DRLa", "Erlyn"], []), "DRLa").maxHp, "only Oarebt's HP");
  const turn = () => { toPlayer(s); s.phase = "player"; s.active = s.allies.indexOf(o); };
  turn(); o.energy = FG.ultCost(o);
  FG.act(s, "ultimate");
  const encore = o.basicSwap;
  assert.ok(encore && encore.name === "Encore" && encore.power === 300 && encore.target === "allEnemies" && encore.element === "Light");
  turn(); o.energy = FG.ultCost(o);
  FG.act(s, "ultimate");
  assert.strictEqual(o.basicSwap, encore, "a second ultimate does not stack it");
  turn();
  assert.strictEqual(FG.getActions(s).find(a => a.key === "basic").ability.name, "Encore");
  const from = s.events.length, alive = FG.engine.living(s.enemies).length;
  FG.act(s, "basic", FG.targetableEnemies(s)[0].id);
  const hit = new Set(s.events.slice(from).filter(e => e.type === "damage" && e.targetId.startsWith("enemy")).map(e => e.targetId));
  assert.strictEqual(hit.size, alive, "every enemy is hit");
  assert.strictEqual(o.basicSwap, null);
  turn();
  assert.strictEqual(FG.getActions(s).find(a => a.key === "basic").ability.name, "Sparkle Squeak");
  const n = roundWith(["Oarebt", "DRLa", "Erlyn"], []), o2 = ally(n, "Oarebt");
  toPlayer(n); n.active = n.allies.indexOf(o2); o2.energy = FG.ultCost(o2); FG.act(n, "ultimate");
  assert.ok(!o2.basicSwap, "no Encore without Megaphone");
});

test("Tide Pearl: DRLa holds 5 Tidal Charge, gets 1 back per kill, and follows up at 200% ATK", () => {
  const s = roundWith(["DRLa", "Oarebt", "Erlyn"], ["tidePearl"]), d = ally(s, "DRLa");
  assert.strictEqual(d.stack.max, 5);
  const before = d.stack.count;
  kill(s, s.enemies[0]);
  assert.strictEqual(d.stack.count, Math.min(5, before + 1));
  assert.strictEqual(FG.Endless.tweak(s, d, "followUpPower", 140), 200);
  assert.strictEqual(ally(roundWith(["DRLa", "Oarebt", "Erlyn"], []), "DRLa").stack.max, 3);
});

test("Spiked Collar: Knotanother counters hits on any ally, once per ally hit, at double damage", () => {
  const s = roundWith(["Knotanother", "Oarebt", "Erlyn"], ["spikedCollar"]), knot = ally(s, "Knotanother"), foe = s.enemies[0];
  const counters = () => s.events.filter(e => e.type === "act" && e.counter).length;
  const hit = t => FG.engine.dealDamage(s, foe, { name: "Bite", power: 1, damageType: "physical", target: "ally" }, t, {});
  foe.hp = foe.maxHp = 1e9;
  const c0 = counters();
  hit(ally(s, "Oarebt")); hit(ally(s, "Erlyn"));
  assert.ok(counters() - c0 >= 2, "a counter for each ally hit");
  assert.strictEqual(FG.Endless.tweak(s, knot, "counterPower", 60), 120);
  const s2 = roundWith(["Knotanother", "Oarebt", "Erlyn"], []), foe2 = s2.enemies[0];
  foe2.hp = foe2.maxHp = 1e9;
  const c2 = s2.events.filter(e => e.type === "act" && e.counter).length;
  FG.engine.dealDamage(s2, foe2, { name: "Bite", power: 1, damageType: "physical", target: "ally" }, ally(s2, "Oarebt"), {});
  assert.strictEqual(s2.events.filter(e => e.type === "act" && e.counter).length, c2, "without it, only his own hits");
});

const godkingTurn = s => { const g = ally(s, "Godking"); s.active = s.allies.indexOf(g); s.current = g; s.phase = "player"; s.sp = 5; return g; };

test("Hollow Throne: [Dread] stacks to 9; Soul Rend eats half (rounded up) and splashes 25% on adjacent enemies (not without it)", () => {
  for (const withIt of [true, false]) {
    const s = roundWith(["Godking", "Oarebt", "Erlyn"], withIt ? ["hollowThrone"] : []), g = godkingTurn(s);
    const foes = FG.engine.living(s.enemies), mid = foes.find(f => FG.engine.neighbours(s, f).length);
    assert.ok(mid, "a target with a neighbour");
    for (const f of foes) { f.hp = f.maxHp = 100000; f.effects = []; }
    FG.engine.addStacks(s, mid, "dread", 12, g.id);
    assert.strictEqual(FG.stacksOf(mid, "dread"), withIt ? 9 : 7);
    const side = FG.engine.neighbours(s, mid)[0], sideHp = side.hp, midHp = mid.hp;
    FG.act(s, "move1", mid.id);
    assert.strictEqual(FG.stacksOf(mid, "dread"), withIt ? 4 : 0, "9 -> 5 eaten, 4 left (or all eaten)");
    const main = midHp - mid.hp, splash = sideHp - side.hp;
    if (withIt) assert.ok(splash > 0 && Math.abs(splash / main - 0.25) < 0.08, `splash ${splash} vs main ${main}`);
    else assert.strictEqual(splash, 0);
  }
});

test("Hollow Throne: while [Communion] is up, overheal becomes a Shield, never past 10% of Max HP", () => {
  const s = roundWith(["Godking", "Oarebt", "Erlyn"], ["hollowThrone"]), g = godkingTurn(s);
  for (const a of s.allies) { a.hp = a.maxHp; a.effects = a.effects.filter(e => e.type !== "shield"); }
  FG.engine.applyEffect(s, g, g, { type: "buff", id: "communion", duration: 2 });
  FG.PASSIVES.hollowCrown.drain(s, g, 5000);   // a huge heal on a full team
  for (const a of s.allies) assert.strictEqual(FG.shieldTotal(a), Math.floor(a.maxHp * 0.1), `${a.name}: capped at 10%`);
  FG.PASSIVES.hollowCrown.drain(s, g, 5000);
  for (const a of s.allies) assert.strictEqual(FG.shieldTotal(a), Math.floor(a.maxHp * 0.1), `${a.name}: never more`);
  // without Communion: no shield
  const s2 = roundWith(["Godking", "Oarebt", "Erlyn"], ["hollowThrone"]), g2 = godkingTurn(s2);
  for (const a of s2.allies) { a.hp = a.maxHp; a.effects = a.effects.filter(e => e.type !== "shield" && e.type !== "lifeshare"); }
  FG.PASSIVES.hollowCrown.drain(s2, g2, 5000);
  assert.ok(s2.allies.every(a => FG.shieldTotal(a) === 0));
});

test("Malware.zip: Mlem's ultimate implants a Weakness on every enemy it hits", () => {
  const s = roundWith(["Mlem", "Oarebt", "Erlyn"], ["malwareZip"]), mlem = ally(s, "Mlem");
  const foes = FG.engine.living(s.enemies);
  foes.forEach(u => { u.effects = u.effects.filter(e => e.type !== "implant"); });
  FG.engine.runHooks(s, "allyActionEnd", mlem, mlem.kit.ultimate, foes);
  assert.ok(foes.every(u => u.effects.some(e => e.type === "implant")));
});

test("Malware.zip: 2 implants per enemy, +2T, +25% weakness damage, Mlem +30% HP and +40% Cosmic DMG", () => {
  const s = roundWith(["Mlem", "Oarebt", "Erlyn"], ["malwareZip"]), n = roundWith(["Mlem", "Oarebt", "Erlyn"], []);
  const mlem = ally(s, "Mlem"), plain = ally(n, "Mlem");
  assert.strictEqual(mlem.maxHp, Math.round(plain.maxHp * 1.3), "Mlem +30% Max HP");
  assert.strictEqual(ally(s, "Oarebt").maxHp, ally(n, "Oarebt").maxHp, "the others' HP is untouched");
  const foe = s.enemies[0], foe2 = n.enemies[0];
  for (const u of [foe, foe2]) u.effects = u.effects.filter(e => e.type !== "implant");
  FG.engine.implantWeakness(s, mlem, foe, 3); FG.engine.implantWeakness(s, mlem, foe, 3); FG.engine.implantWeakness(s, mlem, foe, 3);
  const imps = foe.effects.filter(e => e.type === "implant");
  assert.strictEqual(imps.length, 2, "two implants at once (a third replaces the oldest)");
  assert.notStrictEqual(imps[0].element, imps[1].element);
  assert.ok(imps.every(e => e.turns === 5), "3T + 2T");
  assert.strictEqual(FG.buffList(foe).filter(b => b.key.startsWith("implant")).length, 2, "both show on the card");
  FG.engine.implantWeakness(n, plain, foe2, 3); FG.engine.implantWeakness(n, plain, foe2, 3);
  assert.strictEqual(foe2.effects.filter(e => e.type === "implant").length, 1, "without it: still one");
  assert.strictEqual(foe2.effects.find(e => e.type === "implant").turns, 3);
  // the damage: same enemy, same implanted element, with and without the perk
  const el = imps[0].element, hit = { name: "t", damageType: "magic", power: 100, target: "enemy", element: el };
  foe2.effects = foe2.effects.filter(e => e.type !== "implant");
  foe2.effects.push({ ...foe2.effects.find(e => e.type === "implant") || {}, type: "implant", element: el, turns: 3, buffKey: "implant", core: true, name: "w", good: false });
  foe.effects = foe.effects.filter(e => e.type !== "implant" || e.element === el);
  const other = ally(s, "Oarebt"), other2 = ally(n, "Oarebt");
  const dmg = (c, t) => FG.calcDamage(c, hit, t);
  const r = x => (typeof x === "object" ? x.amount || x.damage || x.value : x);
  const ratio = r(dmg(other, foe)) / r(dmg(other2, foe2)), want = (1 + 0.4) / (1 + 0.15);
  assert.ok(Math.abs(ratio - want) < 0.03, `weakness damage +25% (ratio ${ratio.toFixed(3)} vs ${want.toFixed(3)})`);
  const cosmic = { name: "c", damageType: "magic", power: 100, target: "enemy", element: "Cosmic" };
  foe.effects = []; foe2.effects = []; mlem.effects = []; plain.effects = []; foe.stats = foe2.stats;
  const cr = r(FG.calcDamage(mlem, cosmic, foe)) / r(FG.calcDamage(plain, cosmic, foe2));
  assert.ok(Math.abs(cr - 1.4) < 0.03, `Mlem Cosmic DMG +40% (ratio ${cr.toFixed(3)})`);
});

test("new Silvers: Hot Cocoa, Thorny Mittens, Underdog, Boss Hunter, Sticky Notes, Battery Pack, Picnic Basket, Shield Polish", () => {
  const run = FG.Endless.newRun(team(), 52);
  run.allies[0].effects = [{ type: "statMod", stat: "atk", value: -0.2, turns: 2, buffKey: "atkDown", name: "ATK Down", good: false },
    { type: "buff", turns: 2, buffKey: "corrupted", core: true, name: "Corrupted", good: false }];
  run.items = ["hotCocoa"];
  let s = FG.Endless.startRound(run, { autoEnemies: false });
  assert.ok(!s.allies[0].effects.some(e => !e.good && !e.aura && !e.core), "Hot Cocoa cleansed the carried generic debuff");
  assert.ok(s.allies[0].effects.some(e => e.buffKey === "corrupted"), "a unique debuff is not dispelled");

  s = roundWith(["Jello", "Oarebt", "Erlyn"], ["thornyMittens"]);
  const foe = s.enemies[0], hp0 = foe.hp;
  FG.engine.runHooks(s, "unitHit", s.allies[1], foe, 500);
  assert.strictEqual(hp0 - foe.hp, 100, "20% of 500 back");

  s = roundWith(["Jello", "Oarebt", "Erlyn"], ["underdog", "bossHunter"]);
  const j = s.allies[0], e0 = s.enemies[0];
  assert.strictEqual(FG.Endless.dealtBonus(j, j.kit.basic, e0, "Light"), 0);
  j.hp = Math.floor(j.maxHp * 0.3); e0.mini = true;
  assert.ok(Math.abs(FG.Endless.dealtBonus(j, j.kit.basic, e0, "Light") - 0.5) < 1e-9, "Underdog +30%, Boss Hunter +20%");

  s = roundWith(["Jello", "Oarebt", "Erlyn"], ["stickyNotes", "batteryPack"]);
  FG.engine.applyEffect(s, s.allies[0], s.enemies[0], { type: "statMod", stat: "def", value: -0.1, duration: 2 });
  assert.strictEqual(s.enemies[0].effects.find(e => e.type === "statMod").turns, 3);
  const a = s.allies[1]; a.energy = 0; FG.engine.gainEnergy(a, 10);
  assert.strictEqual(a.energy, 12);

  s = roundWith(["Jello", "Oarebt", "Erlyn"], ["picnicBasket"]);
  const low = s.allies[2]; low.hp = 50;
  kill(s, s.enemies[0]);
  assert.ok(low.hp > 50, "the lowest ally healed");

  const shieldOf = items => { const r = roundWith(["Soloko", "Oarebt", "Erlyn"], items), so = r.allies[0], t = r.allies[1];
    t.effects = t.effects.filter(e => e.type !== "shield"); FG.engine.applyEffect(r, so, t, { type: "shield", power: 100, scale: "def" }); return t.effects.find(e => e.type === "shield").value; };
  assert.ok(Math.abs(shieldOf(["shieldPolish"]) - shieldOf([]) * 1.2) <= 1);
});

test("Curtain Call: an ultimate gives that ally a free extra turn right away", () => {
  const s = roundWith(["Jello", "Oarebt", "Erlyn"], ["curtainCall"]);
  toPlayer(s);
  const u = s.allies.find(a => a.id === s.current.id) || s.allies.find(a => s.current && a === s.current);
  const who = u || s.allies[0];
  who.energy = FG.ultCost(who);
  const actions = s.actionCount;
  const t = FG.targetableEnemies(s)[0];
  FG.act(s, "ultimate", t && t.id);
  toPlayer(s);
  assert.strictEqual(s.phase === "player" ? (s.current.id || s.current) : null, who.id, "the same ally acts again");
  assert.ok(who.effects.some(e => e.buffKey === "curtainCall"));
  assert.strictEqual(s.actionCount, actions + 1, "the free turn has not counted yet");
});

test("Curtain Call: the free turn freezes durations, so Knot's Unyielding is still up after it", () => {
  const s = roundWith(["Knotanother", "Oarebt", "Erlyn"], ["curtainCall"]), k = ally(s, "Knotanother");
  const untilKnot = () => { for (let i = 0; i < 40; i++) { toPlayer(s); if (s.phase === "player" && s.allies[s.active] === k) return; const o = s.allies[s.active]; FG.act(s, "basic", FG.targetableEnemies(s)[0].id); } assert.fail("Knot never got a turn"); };
  untilKnot();
  k.energy = FG.ultCost(k);
  FG.act(s, "ultimate", null);
  toPlayer(s);
  assert.strictEqual(s.allies[s.active], k, "the free turn");
  const braced = () => (k.effects.find(e => e.buffKey === "braced") || {}).turns;
  const before = braced();
  FG.act(s, "basic", FG.targetableEnemies(s)[0].id);
  assert.ok(k.effects.some(e => e.buffKey === "unyielding"), "Unyielding outlives the free turn");
  assert.strictEqual(braced(), before, "Braced did not lose a turn either");
  assert.ok(!k.effects.some(e => e.buffKey === "curtainCall"), "the free turn's marker is gone");
  untilKnot();
  FG.act(s, "basic", FG.targetableEnemies(s)[0].id);
  assert.ok(!k.effects.some(e => e.buffKey === "unyielding"), "it ends after his next real turn, as usual");
});

test("DRLa's ultimate adds 3 Tidal Charge (up to the max), so with Tide Pearl it never lowers him", () => {
  const s = roundWith(["DRLa", "Oarebt", "Erlyn"], ["tidePearl"]), d = ally(s, "DRLa");
  const fx = d.kit.ultimate.effects.find(e => e.type === "setCharge");
  FG.engine.setCharge(s, d, 1); FG.engine.applyEffect(s, d, d, fx); assert.strictEqual(d.stack.count, 4);
  FG.engine.applyEffect(s, d, d, fx); assert.strictEqual(d.stack.count, 5);
  const n = roundWith(["DRLa", "Oarebt", "Erlyn"], []), d2 = ally(n, "DRLa");
  FG.engine.setCharge(n, d2, 2); FG.engine.applyEffect(n, d2, d2, fx); assert.strictEqual(d2.stack.count, 3);
});

test("Undying Ember: a full-Pyre Ashfall gives 50 Pyre back and leaves the Burns on (refreshed); not below 100, not without it", () => {
  const cast = (items, pyre) => {
    const s = roundWith(["Saffra", "Godking", "Oarebt"], items), sa = ally(s, "Saffra");
    const foes = FG.engine.living(s.enemies);
    for (const e of foes) { e.hp = e.maxHp = 1e6; FG.engine.applyEffect(s, sa, e, { type: "buff", id: "burn", duration: 1 }); }
    sa.energy = pyre; s.active = s.allies.indexOf(sa); s.current = sa; s.phase = "player";
    FG.act(s, "ultimate");
    return { sa, foes };
  };
  const on = cast(["undyingEmber"], 100);
  assert.ok(on.sa.energy >= 50, `Pyre back: ${on.sa.energy}`);
  for (const e of on.foes) { const b = e.effects.find(x => x.type === "burn"); assert.ok(b && b.turns >= 2, "the Burn stays, back to full"); assert.ok(e.hp < 1e6); }
  const off = cast([], 100);
  assert.ok(off.sa.energy < 50 && off.foes.every(e => !e.effects.some(x => x.type === "burn")), "without it: no refund, Burns used up");
  const low = cast(["undyingEmber"], 80);
  assert.ok(low.sa.energy < 40, "no refund below 100 Pyre");
  assert.ok(low.foes.every(e => e.effects.some(x => x.type === "burn")), "Burns still stay with the perk");
});

test("Showstopper: Polar holds 6 [Flourish] and every Riposte fires twice", () => {
  const riposte = items => {
    const s = roundWith(["Polar", "DRLa", "Erlyn"], items), po = ally(s, "Polar"), e = FG.engine.living(s.enemies)[0];
    e.hp = e.maxHp = 1e6; po.hitStreak = 9;   // pity: the next attack is dodged for sure
    const move = { name: "Swipe", damageType: "physical", element: "None", power: 100, target: "enemy" };
    e.moves = [move]; e.moveIndex = 0; e.intent = { move, targetIds: [po.id] };
    s.phase = "enemy"; s.activeEnemy = e; s.current = e;
    const from = s.events.length; FG.stepEnemy(s);
    return { po, shots: s.events.slice(from).filter(ev => ev.type === "damage" && ev.vfx === "polarRiposte").length };
  };
  const on = riposte(["showstopper"]), off = riposte([]);
  assert.strictEqual(on.po.stack.max, 6);
  assert.strictEqual(off.po.stack.max, 5);
  assert.strictEqual(on.shots, 2, "two Riposte shots");
  assert.strictEqual(off.shots, 1, "one without it");
});
test("Showstopper: the 6th [Flourish] adds dodge (80% cap with [Spotlight]), Bullet Ballet fires up to 9 shots", () => {
  const chance = (items, n, spot) => {
    const s = roundWith(["Polar", "DRLa", "Erlyn"], items), po = ally(s, "Polar");
    po.stack.count = n;
    if (spot) FG.engine.applyEffect(s, po, po, { type: "buff", id: "spotlight", duration: 2 });
    return FG.PASSIVES.showoff.dodgeChance(s, po, {}, po.char.passive).chance;
  };
  assert.strictEqual(chance(["showstopper"], 5, false), 60);
  assert.strictEqual(chance(["showstopper"], 6, false), 70, "the 6th stack: +10%");
  assert.strictEqual(chance(["showstopper"], 6, true), 80, "with Spotlight: 80%");
  assert.strictEqual(chance([], 5, true), 70, "without it: 70% cap");
  const area = (items, n) => { const s = roundWith(["Polar", "DRLa", "Erlyn"], items), po = ally(s, "Polar"); po.stack.count = n;
    return FG.PASSIVES.showoff.dodgeChance(s, po, { target: "allEnemies" }, po.char.passive).taken; };
  assert.strictEqual(area(["showstopper"], 5), 1, "area cut needs all 6");
  assert.strictEqual(area(["showstopper"], 6), 0.75);
  const ballet = items => {
    const s = roundWith(["Polar", "DRLa", "Erlyn"], items), po = ally(s, "Polar");
    for (const e of FG.engine.living(s.enemies)) e.hp = e.maxHp = 1e6;
    po.stack.count = po.stack.max; po.energy = FG.ultCost(po); s.active = s.allies.indexOf(po); s.current = po; s.phase = "player";
    const from = s.events.length; FG.act(s, "ultimate");
    return s.events.slice(from).find(ev => ev.type === "act").volley;
  };
  assert.strictEqual(ballet(["showstopper"]), 9);
  assert.strictEqual(ballet([]), 8);
});

test("Jello's Ascension: rats detonated count per round into run.feats, a boss felled by rats is recorded, and the trial needs all three", () => {
  const s = roundWith(["Jello", "Oarebt", "Erlyn"], []), j = ally(s, "Jello"), [a, b] = FG.engine.living(s.enemies);
  a.hp = a.maxHp = 1e6;
  FG.engine.addStacks(s, a, "rats", 4, j.id);
  FG.STACK_TYPES.rats.detonate(s, j, a);
  assert.strictEqual(s.endless.ratsBlown, 4);
  b.boss = true; b.hp = 1; FG.engine.addStacks(s, b, "rats", 1, j.id);
  FG.STACK_TYPES.rats.detonate(s, j, b);
  assert.ok(!b.alive && s.endless.lastBossByRats === true, "the boss fell to rats");
  const other = FG.engine.living(s.enemies).find(e => e !== a);
  if (other) { other.boss = true; kill(s, other); assert.strictEqual(s.endless.lastBossByRats, false, "a boss felled by anything else resets it"); }
  const run = s.endless.run; FG.Endless.endRound(run, s);
  assert.ok(run.feats.rats >= 5, `counted into the run: ${run.feats.rats}`);
  const T = FG.ASCENSIONS.jello, won = { status: "won", team: ["Jello", "DRLa", "Erlyn"] };
  assert.ok(T.met({ ...won, feats: { rats: 1000, lastBossByRats: true } }));
  assert.ok(!T.met({ ...won, feats: { rats: 999, lastBossByRats: true } }), "1,000 rats");
  assert.ok(!T.met({ ...won, feats: { rats: 2000, lastBossByRats: false } }), "the last boss by rats");
  assert.ok(!T.met({ ...won, status: "lost", feats: { rats: 2000, lastBossByRats: true } }), "the run must be won");
  assert.ok(!T.met({ ...won, team: ["DRLa", "Erlyn", "Soloko"], feats: { rats: 2000, lastBossByRats: true } }), "Jello in the party");
});

test("DRLa's and Mlem's Ascensions: biggest hit per ally and abilities used are counted into run.feats", () => {
  const s = roundWith(["DRLa", "Mlem", "Erlyn"], []), d = ally(s, "DRLa"), foes = tough(s);
  FG.engine.dealDamage(s, d, { name: "Test", damageType: "physical", element: "Water", power: 100, target: "enemy" }, foes[0], { fixed: 1234 });
  assert.strictEqual(s.endless.bigHit.DRLa, 1234);
  const m = turnOf(s, "Mlem"), lit = FG.abilityList(m).find(x => x.ability.name === "Littering");
  FG.act(s, lit.key, foes[0].id);
  assert.strictEqual(s.endless.used["Mlem:Littering"], 1);
  const run = s.endless.run; FG.Endless.endRound(run, s);
  assert.strictEqual(run.feats.bigHit.DRLa, 1234);
  assert.strictEqual(run.feats.used["Mlem:Littering"], 1);
  const D = FG.ASCENSIONS.drla, M = FG.ASCENSIONS.mlem, won = team => ({ status: "won", team });
  assert.ok(D.met({ ...won(["DRLa", "Mlem", "Erlyn"]), feats: { bigHit: { DRLa: 1000 } } }));
  assert.ok(!D.met({ ...won(["DRLa", "Mlem", "Erlyn"]), feats: { bigHit: { DRLa: 999, Mlem: 5000 } } }), "DRLa's own hit");
  assert.ok(M.met({ ...won(["DRLa", "Mlem", "Erlyn"]), feats: { used: { "Mlem:Littering": 10 } } }));
  assert.ok(!M.met({ ...won(["DRLa", "Mlem", "Erlyn"]), feats: { used: { "Mlem:Littering": 9 } } }));
  assert.ok(!M.met({ status: "lost", team: ["Mlem"], feats: { used: { "Mlem:Littering": 50 } } }), "the run must be won");
});

// ---- the second batch of perks ----
const turnOf = (s, name) => { const u = ally(s, name); s.active = s.allies.indexOf(u); s.current = u; s.phase = "player"; s.sp = 5; return u; };
const tough = s => { for (const e of FG.engine.living(s.enemies)) { e.hp = e.maxHp = 1e6; } return FG.engine.living(s.enemies); };

test("Matchbox: basic attacks sometimes Burn (about 25%); Warm-Up: +40% on each ally's first action of the round only", () => {
  let burned = 0;
  for (let seed = 1; seed <= 80; seed++) { const s = roundWith(["Jello", "Oarebt", "Erlyn"], ["matchbox"], seed), foes = tough(s); turnOf(s, "Jello"); FG.act(s, "basic", foes[0].id);
    if (foes[0].effects.some(e => e.type === "burn")) burned++; }
  assert.ok(burned > 8 && burned < 35, `burned ${burned}/80`);
  const s = roundWith(["Jello", "Oarebt", "Erlyn"], ["warmUp"]), foes = tough(s), j = turnOf(s, "Jello");
  assert.ok(Math.abs(FG.Endless.dealtBonus(j, j.kit.basic, foes[0], "Light") - 0.4) < 1e-9);
  FG.act(s, "basic", foes[0].id);
  assert.strictEqual(FG.Endless.dealtBonus(j, j.kit.basic, foes[0], "Light"), 0, "used up");
});

test("Pointy Stick: +20% above 75% HP; Elbow Pads: 15% less from area attacks only", () => {
  const s = roundWith(["Jello", "Oarebt", "Erlyn"], ["pointyStick", "elbowPads"]), foes = tough(s), j = ally(s, "Jello");
  assert.ok(Math.abs(FG.Endless.dealtBonus(j, j.kit.basic, foes[0], "Light") - 0.2) < 1e-9);
  foes[0].hp = foes[0].maxHp * 0.5; assert.strictEqual(FG.Endless.dealtBonus(j, j.kit.basic, foes[0], "Light"), 0);
  const e = foes[0], hit = { damageType: "magic", power: 100, element: "None" };
  const single = FG.calcDamage(e, { ...hit, target: "enemy" }, j).amount, area = FG.calcDamage(e, { ...hit, target: "allEnemies" }, j).amount;
  assert.ok(Math.abs(area / single - 0.85) < 0.02, `${area} vs ${single}`);
});

test("Loose Change: every 3rd basic gives 1 extra SP", () => {
  const s = roundWith(["Jello", "Oarebt", "Erlyn"], ["looseChange"]), foes = tough(s);
  const spAfter = () => { const u = turnOf(s, "Jello"); s.sp = 1; FG.act(s, "basic", foes[0].id); return s.sp; };
  assert.deepStrictEqual([spAfter(), spAfter(), spAfter()], [2, 2, 3]);
});

test("Chain Reaction: a kill takes 10% Max HP off its neighbours", () => {
  const s = roundWith(["Jello", "Oarebt", "Erlyn"], ["chainReaction"]), foes = FG.engine.living(s.enemies);
  const mid = foes.find(f => FG.engine.neighbours(s, f).length); assert.ok(mid);
  const next = FG.engine.neighbours(s, mid), before = next.map(u => u.hp);
  FG.engine.dealDamage(s, ally(s, "Jello"), { name: "T", damageType: "magic", element: "None", target: "enemy" }, mid, { fixed: mid.hp });
  next.forEach((u, i) => assert.strictEqual(before[i] - u.hp, Math.min(before[i], Math.round(u.maxHp * 0.1))));
});

test("Tag Team: after a skill, the NEXT ally's action gets +20% (not the skill user, and only once)", () => {
  const s = roundWith(["Jello", "Oarebt", "Erlyn"], ["tagTeam"]), foes = tough(s), j = ally(s, "Jello"), o = ally(s, "Oarebt");
  turnOf(s, "Oarebt"); FG.act(s, "move1", j.id);   // Pep Talk (a skill)
  assert.ok(Math.abs(FG.Endless.dealtBonus(j, j.kit.basic, foes[0], "Light") - 0.2) < 1e-9);
  assert.strictEqual(FG.Endless.dealtBonus(o, o.kit.basic, foes[0], "Light"), 0, "not the one who used the skill");
  turnOf(s, "Jello"); FG.act(s, "basic", foes[0].id);
  assert.strictEqual(FG.Endless.dealtBonus(j, j.kit.basic, foes[0], "Light"), 0, "used up");
});

test("Rally Flag: dropping below 30% gives the others 20 energy, once per ally each round", () => {
  const s = roundWith(["Jello", "Oarebt", "Erlyn"], ["rallyFlag"]), j = ally(s, "Jello"), o = ally(s, "Oarebt");
  const hurt = n => FG.engine.dealDamage(s, s.enemies[0], { name: "T", damageType: "magic", element: "None", target: "enemy" }, j, { fixed: n });
  o.energy = 0; j.hp = Math.round(j.maxHp * 0.35); hurt(Math.round(j.maxHp * 0.1));
  assert.ok(o.energy >= 20, `Oarebt ${o.energy}`);
  o.energy = 0; j.hp = Math.round(j.maxHp * 0.35); hurt(Math.round(j.maxHp * 0.1));
  assert.ok(o.energy < 20, "only once for Jello this round");
});

test("Iron Will: debuffs on allies last 1 turn less (at least 1); Overflow: SP past the max becomes 10 energy", () => {
  const s = roundWith(["Jello", "Oarebt", "Erlyn"], ["ironWill", "overflow"]), j = ally(s, "Jello");
  FG.engine.applyEffect(s, s.enemies[0], j, { type: "statMod", stat: "atk", value: -0.2, duration: 3 });
  FG.engine.applyEffect(s, s.enemies[0], j, { type: "statMod", stat: "def", value: -0.2, duration: 1 });
  const turns = st => j.effects.find(e => e.type === "statMod" && e.stat === st).turns;
  assert.strictEqual(turns("atk"), 2); assert.strictEqual(turns("def"), 1);
  const u = turnOf(s, "Jello"); s.sp = FG.maxSp(s); u.energy = 0;
  FG.act(s, "basic", FG.engine.living(s.enemies)[0].id);
  assert.ok(u.energy >= 10, `energy ${u.energy}`);
});

test("Ripple Effect: a single-target hit splashes 15% on the neighbours; Hex Ledger: +12% per debuff, up to +60%", () => {
  const s = roundWith(["Jello", "Oarebt", "Erlyn"], ["rippleEffect", "hexLedger"]), foes = tough(s);
  const mid = foes.find(f => FG.engine.neighbours(s, f).length), next = FG.engine.neighbours(s, mid);
  const j = turnOf(s, "Jello"); FG.act(s, "basic", mid.id);
  const main = 1e6 - mid.hp, side = 1e6 - next[0].hp;
  assert.ok(side > 0 && Math.abs(side / main - 0.15) < 0.03, `${side} vs ${main}`);
  const e = foes[0]; e.effects = [];
  assert.strictEqual(FG.Endless.dealtBonus(j, j.kit.basic, e, "Light"), 0);
  for (let i = 0; i < 7; i++) e.effects.push({ type: "statMod", stat: "def", value: -0.1, good: false, turns: 2 });
  assert.ok(Math.abs(FG.Endless.dealtBonus(j, j.kit.basic, e, "Light") - 0.6) < 1e-9, "capped at +60%");
});

test("Ripple Effect also splashes the single hits that are not the main pick: Bullet Ballet's shots, a Riposte (not Burn ticks)", () => {
  const s = roundWith(["Polar", "Oarebt", "Erlyn"], ["rippleEffect"]), foes = tough(s), po = ally(s, "Polar");
  const mid = foes.find(f => FG.engine.neighbours(s, f).length === 2), next = FG.engine.neighbours(s, mid);
  for (const f of foes) { f.stats = { ...mid.stats }; f.weakness = null; f.effects = []; }   // the same defence everywhere: the splash is exactly 15%
  const shot = { name: "Shot", damageType: "physical", element: "None", power: 2000, target: "enemy" };
  FG.engine.singleHit(s, po, shot, mid, {});
  const main = 1e6 - mid.hp;
  for (const u of next) assert.ok(Math.abs((1e6 - u.hp) / main - 0.15) < 0.03, `${1e6 - u.hp} vs ${main}`);
  // the volley: every shot lands on one enemy and splashes its neighbours, so all three are hurt by more than the shots aimed at them
  for (const e of foes) e.hp = 1e6;
  turnOf(s, "Polar"); po.energy = FG.ultCost(po); const from = s.events.length;
  FG.act(s, "ultimate", foes[0].id);
  const hits = s.events.slice(from).filter(ev => ev.type === "damage" && ev.by === po.id);
  assert.ok(hits.length > FG.characters.find(c => c.name === "Polar").ultimate.volley.base, `${hits.length} damage events: the shots plus their ripples`);
  // a Riposte ripples too
  for (const e of foes) e.hp = 1e6;
  po.stack.count = 0; po.hitStreak = 5;   // a sure dodge
  const e = mid; e.intent = { move: { name: "Swipe", damageType: "physical", element: "None", power: 50, target: "enemy" }, targetIds: [po.id] };
  s.phase = "enemy"; s.activeEnemy = e; s.current = e; FG.stepEnemy(s);
  if (s.events.some(ev => ev.type === "dodge" && ev.targetId === po.id)) assert.ok(next.some(u => u.hp < 1e6), "the Riposte splashed a neighbour");
  // a Burn tick is not an attack: it does not ripple
  for (const x of foes) x.hp = 1e6;
  FG.engine.singleHit(s, po, { name: "Burn", damageType: "magic", element: "Fire", power: 0, target: "enemy" }, mid, { fixed: 100 });
  for (const u of next) assert.strictEqual(u.hp, 1e6);
});

test("Ambush picked from a mini-boss drop: the enemy that dropped in while the pick waited loses 10% too", () => {
  const run = FG.Endless.newRun(team(), 41);
  run.items.push("glassCannon");
  const q = run.roundPlan.queue, mi = q.findIndex(id => id.startsWith("mini:"));
  q.splice(mi + 1, 0, "emberImp", "emberImp", "emberImp");   // more enemies waiting after the mini-boss: one takes its spot
  const s = FG.Endless.startRound(run, { autoEnemies: false });
  const pending = () => s.endless.dropsPending > 0;
  const enemies = () => { while (s.phase === "enemy" && !pending()) FG.stepEnemy(s); };
  enemies();
  let g = 0;
  while (s.phase === "player" && !pending() && g++ < 300) { const a = FG.autoChoose(s); FG.act(s, a.key, a.targetId); run.decisions.push([a.key, a.targetId || null]); enemies(); }
  assert.ok(pending());
  const late = (s.endless.lateArrivals || []).map(id => s.enemies.find(e => e.id === id)).filter(Boolean);
  assert.ok(late.length, "an enemy took the mini-boss's spot before the pick");
  const hp = late.map(e => e.hp);
  FG.Endless.openDrop(run); run.offer.items[0] = "ambush";
  FG.Endless.takeDrop(s, "ambush");
  late.forEach((e, i) => assert.strictEqual(hp[i] - e.hp, Math.round(e.maxHp * 0.1)));
  assert.strictEqual(s.endless.lateArrivals.length, 0);
  // a resumed round replays the pick at the same moment: same HP
  const r2 = FG.Endless.resumeRound(JSON.parse(JSON.stringify(run)), { autoEnemies: false });
  assert.deepStrictEqual(late.map(e => r2.enemies.find(x => x.id === e.id).hp), late.map(e => e.hp));
});

test("Guillotine: below 10% HP a normal enemy is finished off (once, cleanly); never a boss", () => {
  const s = roundWith(["Jello", "Oarebt", "Erlyn"], ["guillotine"]), foes = FG.engine.living(s.enemies), e = foes[0], j = ally(s, "Jello");
  e.boss = false; e.mini = false; e.hp = Math.round(e.maxHp * 0.12);
  const downs = () => s.events.filter(x => x.type === "down" && x.targetId === e.id).length;
  FG.engine.dealDamage(s, j, { name: "T", damageType: "magic", element: "None", target: "enemy" }, e, { fixed: Math.round(e.maxHp * 0.04) });
  assert.ok(!e.alive && e.hp === 0 && downs() === 1, `alive ${e.alive}, downs ${downs()}`);
  const b = foes[1]; b.boss = true; b.hp = Math.round(b.maxHp * 0.12);
  FG.engine.dealDamage(s, j, { name: "T", damageType: "magic", element: "None", target: "enemy" }, b, { fixed: Math.round(b.maxHp * 0.04) });
  assert.ok(b.alive, "bosses are spared");
});

test("Time Skip: the first ultimate of a round pushes every enemy's turn back; Blood Pact: skills 1 SP less, 8% current HP", () => {
  const s = roundWith(["Jello", "Oarebt", "Erlyn"], ["timeSkip", "bloodPact"]), foes = tough(s);
  for (const e of foes) e.dist = FG.BATTLE.turnDistance * 0.5;
  const j = ally(s, "Jello");
  FG.Endless.itemHooks(s, "allyActionEnd", [j, j.kit.ultimate, []]);
  for (const e of foes) assert.ok(Math.abs(e.dist - FG.BATTLE.turnDistance * 0.8) < 1e-6, `dist ${e.dist}`);
  FG.Endless.itemHooks(s, "allyActionEnd", [j, j.kit.ultimate, []]);
  for (const e of foes) assert.ok(Math.abs(e.dist - FG.BATTLE.turnDistance * 0.8) < 1e-6, "once per round");
  const o = turnOf(s, "Oarebt"), hp = o.hp, cost = FG.abilityCost(o, o.kit.moves[1]);
  s.sp = 5; FG.act(s, "move1", j.id);
  assert.strictEqual(s.sp, 5 - Math.max(0, cost - 1), "1 SP less");
  assert.strictEqual(hp - o.hp, Math.floor(hp * 0.08), "8% of current HP");
});

let failed = 0;
for (const [name, fn] of tests) {
  try { fn(); } catch (e) { failed += 1; console.log(`  FAIL ${name}\n       ${e.message}`); }
}
console.log(failed ? `${failed} failed` : `all ${tests.length} passed`);
process.exitCode = failed ? 1 : 0;
