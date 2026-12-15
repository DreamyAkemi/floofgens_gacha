// Run with: node tests/engine.test.js
const assert = require("assert");
const FG = require("../tools/load-engine")();

// Most tests assume the classic order (allies left to right, then enemies), so they start with equal speed.
const start = (chars, enc, seed, spd = 100) => {
  const s = FG.startBattle(chars, enc, seed, { autoEnemies: false });
  if (spd) { for (const u of s.allies.concat(s.enemies)) u.stats.spd = spd; FG.resetTimeline(s); }
  s.autoEnemies = true;
  while (s.phase === "enemy") FG.stepEnemy(s);
  return s;
};
const char = name => FG.characters.find(c => c.name === name);
const standIn = () => Object.assign({}, char("DRLa"), { passive: null });   // DRLa as a plain filler teammate (no passive)
const PRISTINE_DRLA = JSON.parse(JSON.stringify(char("DRLa")));   // other tests borrow DRLa as a stand-in and rewrite his moves
const tests = [];
const test = (name, fn) => tests.push([name, fn]);

const enemy = (weaknesses, stats = {}) => {
  const e = FG.createEnemy("mossling", 0);
  e.weaknesses = weaknesses;
  Object.assign(e.stats, stats);
  return e;
};

const strike = { damageType: "physical", power: 100, target: "enemy" };

// run a slot-limit test with a given number of buff / debuff slots (the mechanism, whatever the current config says)
const capped = (n, fn) => { const B = FG.BATTLE, old = [B.maxBuffs, B.maxDebuffs]; B.maxBuffs = B.maxDebuffs = n; try { fn(); } finally { [B.maxBuffs, B.maxDebuffs] = old; } };

test("never more than 3 enemies on the field: every wave of every fight, the Gauntlet and Ascension", () => {
  for (const [id, e] of Object.entries(FG.encounters)) e.waves.forEach((w, i) => assert.ok(w.length <= 3, `${id} wave ${i + 1} has ${w.length}`));
  assert.ok(FG.ENDLESS.fieldSize <= 3);
  for (const [k, f] of Object.entries(FG.ASCENSION.fight)) if (f.enemies) assert.ok(f.enemies[1] <= 3, k);
  assert.ok(1 + FG.ASCENSION.fight.boss.escorts <= 3);
});

test("every character is listed once", () => {
  const names = FG.characters.map(c => c.name);
  assert.deepEqual(names.filter((n, i) => names.indexOf(n) !== i), []);
});

test("damage formula: power x ATK x 100/(100+DEF)", () => {
  const ally = FG.createAlly(char("DRLa"), 0); ally.stats.atk = 120;   // Fighter, pinned ATK
  const foe = enemy([], { def: 100 });
  assert.strictEqual(FG.calcDamage(ally, strike, foe).amount, 60);
});

test("weakness is x1.5 on enemies and x1.25 on allies", () => {
  const ally = FG.createAlly(char("DRLa"), 0); ally.stats.atk = 120;   // Water
  const foe = enemy(["Water"], { def: 100 });
  assert.strictEqual(FG.calcDamage(ally, strike, foe).amount, 90);
  const weakAlly = FG.createAlly(char("Bob"), 0);         // weak to Thunder
  const hit = { damageType: "physical", power: 100, element: "Thunder", target: "enemy" };
  const hitOther = Object.assign({}, hit, { element: "Fire" });
  const e = Object.assign(FG.createEnemy("mossling", 0), { stats: { atk: 100, matk: 100 } });
  weakAlly.stats.def = 100;
  assert.strictEqual(FG.calcDamage(e, hit, weakAlly).amount, Math.round(0.5 * 100 * 1.25));
  assert.strictEqual(FG.calcDamage(e, hitOther, weakAlly).amount, 50);
});

test("Cosmic hits enemies weak to Light or Dark for exactly x1.5 (no stacking)", () => {
  const mlem = FG.createAlly(char("Mlem"), 0);
  const cosmic = { damageType: "physical", power: 100, target: "enemy" };
  const base = FG.calcDamage(mlem, cosmic, enemy(["Fire"], { def: 100 })).amount;
  assert.strictEqual(FG.calcDamage(mlem, cosmic, enemy(["Light"], { def: 100 })).amount, Math.round(base * 1.5));
  assert.strictEqual(FG.calcDamage(mlem, cosmic, enemy(["Dark"], { def: 100 })).amount, Math.round(base * 1.5));
  assert.strictEqual(FG.calcDamage(mlem, cosmic, enemy(["Light", "Dark"], { def: 100 })).amount, Math.round(base * 1.5));
});

test("buffs and debuffs add within a bucket (not multiply)", () => {
  const ally = FG.createAlly(char("DRLa"), 0);
  ally.effects.push({ type: "statMod", stat: "atk", value: 0.3, turns: 2 },
                    { type: "statMod", stat: "atk", value: 0.3, turns: 2 });
  assert.strictEqual(FG.statMultiplier(ally, "atk"), 1.6);          // not 1.69
  ally.effects.push({ type: "statMod", stat: "atk", value: -5, turns: 2 });
  assert.strictEqual(FG.statMultiplier(ally, "atk"), FG.BATTLE.statFloor);
});

test("elemental damage-taken reduction only applies to that element", () => {
  const ally = FG.createAlly(char("Soloko"), 0);
  ally.effects.push({ type: "damageTaken", value: -0.5, element: "Fire", turns: 3 });
  const e = FG.createEnemy("emberImp", 0);
  const fire = { damageType: "magic", power: 100, element: "Fire", target: "enemy" };
  const wind = { damageType: "magic", power: 100, element: "Wind", target: "enemy" };
  const fireDmg = FG.calcDamage(e, fire, ally).amount, windDmg = FG.calcDamage(e, wind, ally).amount;
  assert.ok(Math.abs(fireDmg * 2 - windDmg) <= 1);
});

// a tank with the generated placeholder kit (Provoke etc.), as Soloko had before his real kit
const placeholderTank = () => { const c = { ...char("Soloko"), name: "Tanky", basic: null, moves: [], ultimate: null, passive: null }; delete c.stats; return c; };
const team = () => [standIn(), placeholderTank(), char("Jello")];

test("battle starts with 5 skill points; basic gives +1, moves cost", () => {
  const s = start(team(), FG.encounters.meadow, 1);
  assert.strictEqual(s.sp, 5);
  FG.act(s, "basic", "enemy0");
  assert.strictEqual(s.sp, 6);                                   // capped at max
  FG.act(s, "move0");                                            // Soloko's Provoke: self, cost 1
  assert.strictEqual(s.sp, 5);
});

test("cannot use a move without enough skill points, or an ultimate without energy", () => {
  const s = start(team(), FG.encounters.meadow, 1);
  s.sp = 0;
  assert.throws(() => FG.act(s, "move0", "enemy0"));
  assert.throws(() => FG.act(s, "ultimate", "enemy0"));
});

test("with equal speed: allies act left to right, then enemies; the action counter advances", () => {
  const s = start(team(), FG.encounters.meadow, 1);
  assert.strictEqual(s.active, 0);
  FG.act(s, "basic", "enemy0"); assert.strictEqual(s.active, 1);
  FG.act(s, "basic", "enemy0"); assert.strictEqual(s.active, 2);
  FG.act(s, "basic", "enemy0");
  assert.strictEqual(s.actionCount, 5);
  assert.strictEqual(s.active, 0);
});

test("a taunting ally draws single-target enemy attacks", () => {
  const s = start(team(), FG.encounters.meadow, 3);
  FG.act(s, "basic", "enemy0");                                   // DRLa
  FG.act(s, "move0", "ally1");                                    // Soloko: Provoke
  const before = s.allies.map(a => a.hp);
  for (const e of s.enemies) e.moves = [{ name: "Hit", damageType: "physical", power: 100, element: "Earth", target: "enemy" }];
  FG.act(s, "basic", "enemy0");
  const hit = s.allies.map((a, i) => a.hp < before[i]);
  assert.deepStrictEqual(hit, [false, true, false]);
});

test("KO'd allies stay down and are skipped", () => {
  const s = start(team(), FG.encounters.meadow, 1);
  s.allies[1].hp = 0; s.allies[1].alive = false;
  FG.act(s, "basic", "enemy0");
  assert.strictEqual(s.active, 2);
});

test("battle ends in victory when the last wave dies", () => {
  const s = start(team(), FG.encounters.meadow, 1);
  s.enemies.forEach(e => { e.hp = 1; });
  FG.act(s, "basic", "enemy0");
  FG.act(s, "basic", "enemy1");
  assert.strictEqual(s.result, "won");
});

test("same seed gives the same battle", () => {
  const play = () => {
    const s = start(team(), FG.encounters.cavern, 99);
    for (let i = 0; i < 6 && s.phase === "player"; i++) {
      const t = s.enemies.find(e => e.alive);
      FG.act(s, "basic", t.id);
    }
    return s.log.join("\n");
  };
  assert.strictEqual(play(), play());
});

test("every character weakness is valid (never Cosmic, never own element)", () => {
  for (const c of FG.characters) {
    assert.ok(FG.WEAKNESS_ELEMENTS.includes(c.weakness), c.name);
    assert.notStrictEqual(c.weakness, c.element, c.name);
  }
});

test("energy: basic +10, skills +15/25/35 by SP cost, ultimate cost is per character", () => {
  const jello = FG.createAlly(char("Jello"), 0);
  assert.strictEqual(FG.ultCost(jello), 100);
  assert.strictEqual(FG.energyGain("basic", jello.kit.basic), 10);
  assert.strictEqual(FG.energyGain("move1", { cost: 2 }), 25);
  assert.strictEqual(FG.energyGain("move0", { cost: 3 }), 35);
  assert.strictEqual(FG.energyGain("ultimate", jello.kit.ultimate), 0);
});

const manual = (...args) => { const s = start(...args); s.autoEnemies = false; return s; };
const jelloTeam = () => [char("Jello"), char("Soloko"), standIn()];
const rng = v => ({ next: () => v });   // fixed dice: 0.01 always succeeds a chance roll, 0.99 always fails

test("Blast AoE: 100% on the target, half on each neighbour", () => {
  const s = start(jelloTeam(), FG.encounters.cavern, 1);
  const hit = { name: "T", damageType: "magic", element: "None", power: 100, target: "enemy", aoe: "blast" };
  const row = FG.engine.expandHits(s, s.allies[0], hit, [s.enemies[1]]);
  assert.strictEqual(JSON.stringify(row.map(h => [h.unit.slot, h.mult])), "[[1,1],[0,0.5],[2,0.5]]");
});

test("None element never hits a weakness", () => {
  const s = start(jelloTeam(), FG.encounters.cavern, 1);
  for (const e of s.enemies) assert.ok(!FG.calcDamage(s.allies[0], { damageType: "magic", element: "None", power: 100 }, e).weak);
});

test("Call the Pack: releases every [Pocket Rats] as [Rats], target first up to 5, the rest on random enemies; needs Pocket Rats", () => {
  const s = start(jelloTeam(), FG.encounters.cavern, 1), jello = s.allies[0];
  assert.strictEqual(jello.stack.id, "pocketRats"); assert.strictEqual(jello.stack.count, 3, "starts the wave with 3");
  FG.engine.addStacks(s, s.enemies[1], "rats", 4, "ally0");
  FG.act(s, "move0", "enemy1");
  const r = s.enemies.map(e => FG.stacksOf(e, "rats"));
  assert.strictEqual(r[1], 5, "the target fills up to 5"); assert.strictEqual(r[0] + r[2], 2, "the other 2 go to the other enemies");
  assert.strictEqual(jello.stack.count, 0, "all spent");
  assert.strictEqual(FG.buffList(s.enemies[1]).filter(b => !b.good).length, 1, "rats take one debuff slot");
  s.active = 0; s.phase = "player"; s.sp = 5;
  const a = FG.getActions(s).find(x => x.key === "move0"); assert.ok(!a.usable && /Pocket Rats/.test(a.reason));
});

test("Pocket Rats: +1 per detonation however many [Rats] go off (max 9), the leftovers stay stored, back to 3 every wave", () => {
  const s = manual(jelloTeam(), FG.encounters.cavern, 1), jello = s.allies[0];
  for (const e of s.enemies) e.hp = e.maxHp = 100000;
  jello.stack.count = 2; s.rng = rng(0.99);
  FG.engine.addStacks(s, s.enemies[0], "rats", 4, "ally0");
  FG.STACK_TYPES.rats.detonate(s, jello, s.enemies[0]);
  assert.strictEqual(jello.stack.count, 3, "4 rats went off: still only +1");
  jello.stack.count = 9;
  FG.engine.addStacks(s, s.enemies[0], "rats", 5, "ally0");
  FG.STACK_TYPES.rats.detonate(s, jello, s.enemies[0]);
  assert.strictEqual(jello.stack.count, 9, "capped at 9");
  for (const e of s.enemies) FG.engine.addStacks(s, e, "rats", 4, "ally0");   // room for only 3 more on the whole field
  s.active = 0; s.phase = "player"; s.sp = 5;
  FG.act(s, "move0", "enemy0");
  assert.ok(s.enemies.every(e => FG.stacksOf(e, "rats") === 5)); assert.strictEqual(jello.stack.count, 6, "the 6 with nowhere to go stay stored");
  FG.PASSIVES.infestation.waveStart(s, jello, jello.char.passive);
  assert.strictEqual(jello.stack.count, 3);
});

test("detonation damage, energy and neighbours", () => {
  const s = manual(jelloTeam(), FG.encounters.cavern, 1);
  const [a, b, c] = s.enemies;
  a.hp = a.maxHp = b.hp = b.maxHp = c.hp = c.maxHp = 100000;
  a.stats.mdef = b.stats.mdef = c.stats.mdef = 80;   // the same MDEF, so only the half-damage rule shows
  FG.engine.addStacks(s, b, "rats", 3, "ally0");
  const energy = s.allies[0].energy;
  s.rng = rng(0.99);                                  // no rats come back from the detonation
  const smack = { name: "Smack", damageType: "physical", power: 1, target: "enemy" };
  b.moves = [smack]; b.intent = { move: smack, targetIds: ["ally1"] };
  s.phase = "enemy"; s.activeEnemy = b;
  FG.stepEnemy(s);
  assert.strictEqual(FG.stacksOf(b, "rats"), 1, "all 3 detonated; the passive then adds 1 after its turn");
  const dealt = u => u.maxHp - u.hp;
  assert.ok(dealt(a) > 0 && dealt(c) > 0);
  assert.ok(dealt(b) > dealt(a) && Math.abs(dealt(a) * 2 - dealt(b)) < dealt(b) * 0.15, "neighbours take about half");
  assert.strictEqual(s.allies[0].energy - energy, 8, "one energy gain per detonation, not per rat");
});

test("passive: every enemy gets a rat after its turn", () => {
  for (const [roll, expected] of [[0.01, 1], [0.99, 1]]) {
    const s = manual(jelloTeam(), FG.encounters.cavern, 1);
    s.phase = "enemy"; s.activeEnemy = s.enemies[0];
    s.rng = rng(roll);
    FG.stepEnemy(s);
    assert.strictEqual(FG.stacksOf(s.enemies[0], "rats"), expected, `roll ${roll}`);
  }
});

test("an enemy that dies carrying rats hands them to a neighbour", () => {
  const s = manual(jelloTeam(), FG.encounters.cavern, 1);
  const [a, b] = s.enemies;
  FG.engine.addStacks(s, a, "rats", 4, "ally0");
  s.rng = rng(0);
  a.hp = 1;
  FG.act(s, "basic", "enemy0");
  assert.ok(!a.alive);
  assert.strictEqual(FG.stacksOf(b, "rats"), 4);
});

test("Gnaw: needs rats, damage scales with them, stacks stay", () => {
  const s = manual(jelloTeam(), FG.encounters.cavern, 1);
  assert.strictEqual(FG.getActions(s).find(a => a.key === "move1").usable, false);
  s.sp = 5;
  const [a, b] = s.enemies;
  a.hp = a.maxHp = b.hp = b.maxHp = 100000;
  FG.engine.addStacks(s, a, "rats", 2, "ally0");
  FG.engine.addStacks(s, b, "rats", 4, "ally0");
  assert.throws(() => FG.act(s, "move1", "enemy2"));          // no rats there
  FG.act(s, "move1", "enemy0");
  const one = a.maxHp - a.hp;
  assert.strictEqual(FG.stacksOf(a, "rats"), 3, "stacks stay, and Gnaw adds one");
  a.hp = a.maxHp;
  s.active = 0; s.phase = "player"; s.sp = 5;
  FG.act(s, "move1", "enemy0");
  assert.ok(Math.abs((a.maxHp - a.hp) / one - 1.5) < 0.05, "3 rats hit 1.5x as hard as 2");
});

test("Infestation (ultimate): 2 rats on everyone, everything detonates, 30% per rat comes back (passive)", () => {
  const s = manual(jelloTeam(), FG.encounters.cavern, 1);
  for (const e of s.enemies) e.hp = e.maxHp = 100000;
  s.allies[0].energy = 100;
  s.rng = rng(0.1);                                    // every reapply roll succeeds
  FG.act(s, "ultimate");
  assert.ok(s.enemies.every(e => FG.stacksOf(e, "rats") >= 2), "2 rats came back on each");
  s.active = 0; s.phase = "player"; s.allies[0].energy = 100;
  s.rng = rng(0.9);                                    // none come back
  const before = s.enemies.map(e => e.hp);
  FG.act(s, "ultimate");
  assert.ok(s.enemies.every((e, i) => e.hp < before[i]));
});

const mlemTeam = () => [char("Mlem"), char("Jello"), standIn()];   // party elements: Light, Water (never Cosmic)

test("Mlem: Implant picks a party element the enemy is not weak to; one implant per enemy", () => {
  const s = manual(mlemTeam(), FG.encounters.cavern, 1);
  for (const e of s.enemies) e.effects = e.effects.filter(x => x.type !== "implant");   // ignore the wave-start implant
  s.sp = 5;
  FG.act(s, "move0", "enemy0");                       // Ember Imp is already weak to Water, so only Light is left
  const imp = s.enemies[0].effects.filter(e => e.type === "implant");
  assert.strictEqual(imp.length, 1);
  assert.strictEqual(imp[0].element, "Light");
  assert.strictEqual(FG.buffList(s.enemies[0]).filter(b => !b.good).length, 1);
  assert.ok(FG.isWeaknessHit(s.enemies[0], "Light"));
  s.active = 0; s.phase = "player"; s.sp = 5;
  FG.act(s, "move0", "enemy0");                       // nothing new is possible: the implant is refreshed, not duplicated
  assert.strictEqual(s.enemies[0].effects.filter(e => e.type === "implant").length, 1);
  assert.ok(!FG.partyElements(s).includes("Cosmic"));
});

test("Mlem: implanted weakness gives x1.5 and +15% damage taken from that element, and Cosmic counts an implanted Light", () => {
  const s = manual(mlemTeam(), FG.encounters.cavern, 1);
  const e = s.enemies[2];                             // Bolt Beetle: weak to Light and Fire
  e.effects = [];
  const hit = { damageType: "magic", power: 100, element: "Water", target: "enemy" };
  const before = FG.calcDamage(s.allies[2], hit, e).amount;
  e.effects.push({ type: "implant", element: "Water", turns: 3, buffKey: "implant", name: "Water Weakness", good: false });
  assert.ok(Math.abs(FG.calcDamage(s.allies[2], hit, e).amount / before - 1.5 * 1.15) < 0.02);
  e.effects = [{ type: "implant", element: "Light", turns: 3, buffKey: "implant", name: "Light Weakness", good: false }];
  assert.ok(FG.calcDamage(s.allies[0], { damageType: "magic", power: 100, target: "enemy" }, e).weak);
});

test("Mlem passive: one implant at wave start; debuffing gives +20% SPD that only refreshes", () => {
  const s = manual(mlemTeam(), FG.encounters.cavern, 1);
  assert.strictEqual(s.enemies.filter(e => e.effects.some(x => x.type === "implant")).length, 1);
  const mlem = s.allies[0];
  assert.strictEqual(FG.statMultiplier(mlem, "spd"), 1.2);      // the wave-start implant already counted as a debuff
  s.sp = 5;
  FG.act(s, "move0", "enemy1");
  assert.strictEqual(FG.statMultiplier(mlem, "spd"), 1.2);
  assert.strictEqual(FG.buffList(mlem, { auras: true }).filter(b => b.name === "Monsterized").length, 1); assert.ok(!FG.buffList(mlem).some(b => b.name === "Monsterized"), "a unique effect: no buff slot");
});

test("Can Throw makes Mlem's debuffs on the target last 1 turn longer", () => {
  const s = manual(mlemTeam(), FG.encounters.cavern, 1);
  for (const e of s.enemies) e.effects = [];
  s.sp = 5;
  FG.act(s, "move0", "enemy0");
  const turns = () => s.enemies[0].effects.find(e => e.type === "implant").turns;
  const t = turns();
  s.active = 0; s.phase = "player";
  FG.act(s, "move1", "enemy0");
  assert.strictEqual(turns(), t + 1);
});

test("Sugar Crash is a Blast: the main target and its neighbours all get the one-slot DEF/MDEF debuff", () => {
  const s = manual(mlemTeam(), FG.encounters.cavern, 1);
  for (const e of s.enemies) e.effects = [];
  const def = s.enemies.map(e => FG.currentStat(e, "def"));
  s.allies[0].energy = FG.ultCost(s.allies[0]);
  FG.act(s, "ultimate", "enemy0");                    // enemy A is at the edge: only B is beside it
  assert.ok(Math.abs(FG.currentStat(s.enemies[0], "def") / def[0] - 0.8) < 0.001);
  assert.ok(Math.abs(FG.currentStat(s.enemies[1], "def") / def[1] - 0.8) < 0.001);
  assert.strictEqual(FG.currentStat(s.enemies[2], "def"), def[2]);
  assert.strictEqual(FG.buffList(s.enemies[1]).filter(b => !b.good && b.parts.some(p => p.stat === "def" || p.stat === "mdef")).length, 1, "DEF and MDEF Down share one slot (Monsterized's ATK / MATK sap aside)");
  s.active = 0; s.phase = "player"; s.allies[0].energy = FG.ultCost(s.allies[0]);
  FG.act(s, "ultimate", "enemy1");                    // the middle enemy hits all three
  assert.ok(s.enemies.every((e, i) => FG.currentStat(e, "def") < def[i]));
});

test("wording rules: every kit text uses the standard damage format, bracketed unique buffs and their definition lines", () => {
  const problems = FG.lintCharacters();
  assert.strictEqual(problems.length, 0, problems.map(p => `${p.where}: ${p.message}`).join("\n"));
});

const knotTurn = s => { s.active = 0; s.phase = "player"; return s; };
const knotTeam = () => [char("Knotanother"), char("Mlem"), standIn()];
const smack = { name: "Smack", damageType: "physical", power: 30, target: "enemy" };
const sweep = { name: "Sweep", damageType: "physical", power: 30, target: "allEnemies" };
// make every enemy use `move`, aimed at the given ally ids
const aim = (s, move, ...ids) => s.enemies.forEach((e, i) => { e.moves = [move]; e.intent = { move, targetIds: [ids[i % ids.length]] }; });

test("auto-player: a heavy (telegraphed) hit's target gets Cover first, not just the lowest-HP ally", () => {
  const s = knotTurn(manual(knotTeam(), FG.encounters.cavern, 1));
  s.sp = 5;
  s.allies[2].hp = Math.round(s.allies[2].maxHp * 0.5);        // the stand-in is the lowest...
  aim(s, smack, s.allies[2].id);
  s.enemies[0].intent = { move: { ...smack, name: "Eruption", power: 320, heavy: true }, targetIds: [s.allies[1].id] };   // ...but Mlem is about to eat the big one
  const pick = FG.autoChoose(s);
  const ab = FG.getActions(s).find(a => a.key === pick.key).ability;
  if ((ab.effects || []).some(x => x.type === "cover")) assert.strictEqual(pick.targetId, s.allies[1].id);
  else assert.fail(`expected Cover, got ${ab.name}`);
});
test("Knot: Cover is one at a time, never on himself, and single-target attacks hit Knot instead", () => {
  const s = knotTurn(manual(knotTeam(), FG.encounters.cavern, 1));
  assert.ok(!FG.validTargets(s, s.allies[0], s.allies[0].kit.moves[0]).includes(s.allies[0]));
  s.sp = 5;
  FG.act(s, "move0", "ally1");                                   // cover Mlem
  assert.ok(s.allies[1].effects.some(e => e.type === "cover"));
  s.active = 0; s.phase = "player"; s.sp = 5;
  FG.act(s, "move0", "ally2");                                   // now cover Jello: Mlem is released
  assert.ok(!s.allies[1].effects.some(e => e.type === "cover"));
  assert.ok(s.allies[2].effects.some(e => e.type === "cover"));
  assert.strictEqual(FG.coverRedirect(s, [s.allies[2]])[0], s.allies[0]);
  assert.strictEqual(FG.coverRedirect(s, [s.allies[1]])[0], s.allies[1]);
});

test("Knot: a covered ally's single-target hits land on Knot and are countered; area attacks are not stopped", () => {
  const s = knotTurn(manual(knotTeam(), FG.encounters.cavern, 1));
  s.sp = 5;
  FG.act(s, "move0", "ally2");                                   // cover Jello
  const knot = s.allies[0], jello = s.allies[2];
  s.enemies.forEach(e => { e.hp = e.maxHp = 100000; });
  aim(s, smack, "ally2");
  s.phase = "enemy"; s.activeEnemy = s.enemies[0]; s.rng = rng(0.99);
  const jelloHp = jello.hp, knotHp = knot.hp;
  FG.stepEnemy(s);
  assert.strictEqual(jello.hp, jelloHp, "Jello was covered");
  assert.ok(knot.hp < knotHp, "Knot took it");
  assert.ok(s.enemies[0].maxHp - s.enemies[0].hp > 0, "and countered");
  // an AoE: Cover does nothing, everyone (the covered ally too) takes their own hit and its debuff
  const weaken = { name: "Sweep", damageType: "physical", power: 30, target: "allEnemies", effects: [{ type: "statMod", stat: "def", value: -0.15, duration: 2 }] };
  aim(s, weaken, "ally2");
  s.phase = "enemy"; s.activeEnemy = s.enemies[1];
  const mark = s.events.length, jelloHp2 = jello.hp;
  FG.stepEnemy(s);
  assert.ok(jello.hp < jelloHp2, "the covered ally still takes the AoE");
  assert.strictEqual(s.events.slice(mark).filter(e => e.type === "damage" && e.targetId === knot.id).length, 1, "Knot took only his own hit");
  assert.strictEqual(s.events.slice(mark).filter(e => e.type === "act" && e.name === "Counter").length, 1, "and countered once");
  assert.ok(jello.effects.some(e => e.stat === "def"), "the AoE's debuff lands on the covered ally");
});

test("Knot passive: starts every wave with Braced (2T)", () => {
  const s = manual(knotTeam(), FG.encounters.alphaHard, 1);
  const braced = s.allies[0].effects.find(e => e.buffKey === "braced");
  assert.ok(braced, "braced at battle start");
  assert.strictEqual(braced.turns, 2);
  s.allies[0].effects = [];
  s.enemies.forEach(e => { e.hp = 1; });
  for (let i = 0; i < 6 && s.waveIndex === 0; i++) {
    s.phase = "player"; s.active = 0; s.sp = 5;
    const foe = s.enemies.find(e => e.alive);
    if (foe) FG.act(s, "basic", foe.id);
  }
  assert.strictEqual(s.waveIndex, 1);
  assert.ok(s.allies[0].effects.some(e => e.buffKey === "braced"), "braced again at wave 2");
});

test("Knot: counter hits Earth Physical, gives extra energy, scales with Brace, and not when he dies", () => {
  const s = manual(knotTeam(), FG.encounters.cavern, 1);
  const knot = s.allies[0], foe = s.enemies[0];
  knot.effects = [];                                             // ignore the Braced he starts the wave with
  foe.hp = foe.maxHp = 100000;
  aim(s, smack, "ally0");
  s.rng = rng(0.99);
  const hit = () => { aim(s, smack, "ally0"); s.phase = "enemy"; s.activeEnemy = foe; foe.hp = foe.maxHp; knot.energy = 0; FG.stepEnemy(s); return { dmg: foe.maxHp - foe.hp, energy: knot.energy }; };
  const base = hit();
  assert.ok(base.dmg > 0);
  assert.strictEqual(base.energy, FG.BATTLE.energyOnHit + 5, "10 for being hit + 5 for the counter");
  FG.engine.applyEffect(s, knot, knot, { type: "buff", id: "braced", duration: 2 });
  const braced = hit();
  assert.ok(Math.abs(braced.dmg / base.dmg - 1.5) < 0.06, `Brace raises counters by 50% (${braced.dmg} vs ${base.dmg})`);
  knot.hp = 1; foe.hp = foe.maxHp; aim(s, smack, "ally0");
  s.phase = "enemy"; s.activeEnemy = foe; FG.stepEnemy(s);
  assert.ok(!knot.alive);
  assert.strictEqual(foe.hp, foe.maxHp, "no counter from a defeated Knot");
});

test("a unique-effect buff (Unyielding) never pushes a buff out of a full bar, and is never pushed out (with 5 slots)", () => capped(5, () => {
  const s = knotTurn(manual(knotTeam(), FG.encounters.cavern, 1)), knot = s.allies[0];
  for (const st of ["atk", "matk", "def", "mdef", "spd"]) FG.addBuff(s, knot, { type: "statMod", stat: st, value: 0.1 }, 3);
  FG.addBuff(s, knot, { type: "buff", id: "unyielding" }, 1);
  assert.strictEqual(FG.buffList(knot).filter(b => !b.core).length, 5, "all 5 generic slots still there");
  FG.addBuff(s, knot, { type: "statMod", stat: "atk", value: 0.3 }, 3);   // a 6th buff pushes out the oldest stat buff, not Unyielding
  assert.ok(knot.effects.some(e => e.buffKey === "unyielding"));
}));

test("Knot's Unyielding (ult): a buff on Knot only, every ally takes 50% less damage until Knot's next turn, no damage dealt", () => {
  const s = knotTurn(manual(knotTeam(), FG.encounters.cavern, 1));
  const knot = s.allies[0], mlem = s.allies[1];
  s.enemies.forEach(e => { e.hp = e.maxHp = 100000; });
  knot.energy = FG.ultCost(knot);
  assert.strictEqual(FG.ultCost(knot), 90);
  const foeHp = s.enemies.map(e => e.hp), spBefore = s.sp;
  knot.effects = knot.effects.filter(e => e.buffKey !== "braced");      // (wave-start Braced guards the team too; measure without it)
  const before = FG.calcDamage(s.enemies[0], smack, mlem).amount;
  FG.act(s, "ultimate");
  assert.deepStrictEqual(s.enemies.map(e => e.hp), foeHp, "no damage");
  assert.strictEqual(s.sp, Math.min(FG.BATTLE.maxSp, spBefore + 1), "regenerates 1 skill point");
  const f = knot.effects.find(e => e.buffKey === "unyielding");
  assert.ok(f && f.turns === 1, "Unyielding is on Knot");
  assert.ok(!s.allies.slice(1).some(a => a.effects.some(e => e.buffKey === "unyielding")), "and on nobody else");
  assert.ok(!FG.buffList(knot).some(b => b.key === "unyielding") && FG.buffList(knot, { auras: true }).some(b => b.key === "unyielding"), "a unique effect: no buff slot");
  for (const a of s.allies) {
    const hit = FG.calcDamage(s.enemies[0], smack, a).amount;
    const plain = FG.calcDamage(s.enemies[0], smack, { ...a, squad: [], effects: a.effects.filter(e => e.type !== "allyGuard") }).amount;
    assert.ok(Math.abs(hit / plain - 0.35) < 0.06 || a === knot && hit < plain, `${a.name} takes about a third (${hit} vs ${plain}): Unyielding -50%, and the ult's Braced -15% for everyone`);
  }
  assert.ok(FG.calcDamage(s.enemies[0], smack, mlem).amount < before);
  s.active = 0; s.phase = "player";
  FG.act(s, "basic", "enemy1");                                  // Knot's next turn ends: Unyielding is over
  assert.ok(!knot.effects.some(e => e.buffKey === "unyielding"));
  knot.effects = knot.effects.filter(e => e.buffKey !== "braced");      // (the ult's Braced lasts 2 turns and guards the team 15% on its own)
  assert.strictEqual(FG.calcDamage(s.enemies[0], smack, mlem).amount, before, "damage is back to normal");
});

test("Knot scales off DEF, Brawl & Brace hits for 130% DEF and gives Braced, Unyielding doubles his counters", () => {
  const s = knotTurn(manual(knotTeam(), FG.encounters.cavern, 1));
  const knot = s.allies[0], foe = s.enemies[0];
  knot.effects = []; foe.hp = foe.maxHp = 100000; s.sp = 5; s.current = knot;
  const brawl = knot.kit.moves[1];
  assert.strictEqual(brawl.name, "Brawl & Brace");
  assert.ok(brawl.description.includes("(130% DEF, Single) Earth Physical"));
  const expect = FG.calcDamage(knot, brawl, foe).amount;
  assert.ok(Math.abs(expect - Math.round(1.3 * knot.stats.def * (FG.BATTLE.defScale / (FG.BATTLE.defScale + foe.stats.def)) * FG.weaknessMultiplier(foe, "Earth"))) <= 1, "uses DEF");
  FG.act(s, "move1", "enemy0");
  assert.strictEqual(foe.maxHp - foe.hp, expect);
  assert.strictEqual(knot.effects.find(e => e.buffKey === "braced").turns, 2);
  knot.effects = []; s.rng = rng(0.99);
  const counters = () => { aim(s, smack, "ally0"); s.phase = "enemy"; s.activeEnemy = foe; foe.hp = foe.maxHp; knot.hp = knot.maxHp; const m = s.events.length; FG.stepEnemy(s); return s.events.slice(m).filter(e => e.type === "act" && e.counter).length; };
  const one = counters();
  knot.effects.push({ type: "doubleCounter", buffKey: "unyielding", turns: 1 });
  const two = counters();
  assert.strictEqual(one, 1); assert.strictEqual(two, 2, "twice per hit");
});

test("Knot: cover ends when he is defeated", () => {
  const s = knotTurn(manual(knotTeam(), FG.encounters.cavern, 1));
  s.sp = 5;
  FG.act(s, "move0", "ally1");
  const knot = s.allies[0];
  knot.hp = 1;
  aim(s, smack, "ally1");
  s.phase = "enemy"; s.activeEnemy = s.enemies[0]; s.rng = rng(0.99);
  FG.stepEnemy(s);
  assert.ok(!knot.alive);
  assert.ok(!s.allies[1].effects.some(e => e.type === "cover"));
});

test("wording: counter numbers in Knot's text match his data", () => {
  const p = char("Knotanother").passive;
  assert.ok(p.description.includes(`(${p.counterPower}% DEF, Single)`));
  assert.ok(p.description.includes(`${p.energy} energy`));
});

test("every character's basic attack gives +1 SP", () => {
  for (const c of FG.characters) assert.strictEqual(FG.getKit(c).basic.spGain, 1, c.name);
});

test("Hard tier: every alpha fight has a Hard twin with the same layout, tougher stats and its own enemies", () => {
  for (const id of ["alphaEasy", "alphaHard", "desert", "frost", "briar"]) {
    const easy = FG.encounters[id], hard = FG.encounters[`${id}Hard`];
    assert.ok(hard && hard.hardOf === id && hard.difficulty === "Hard" && easy.difficulty === "Easy", id);
    assert.strictEqual(hard.waves.map(w => w.length).join(), easy.waves.map(w => w.length).join());
    for (const k of ["hp", "atk"]) assert.ok(hard.scale[k] > (easy.scale[k] || 1), `${id} ${k}`);
    for (const [i, w] of hard.waves.entries()) for (const [j, eid] of w.entries()) {
      const e = FG.enemies[eid]; assert.ok(e, eid);
      if (e.hard) assert.ok(e.easyId === easy.waves[i][j] && e.hardNote, eid);
    }
    const s = FG.startBattle([char("DRLa"), char("Jello"), char("Soloko")], hard, 1), base = FG.startBattle([char("DRLa"), char("Jello"), char("Soloko")], easy, 1);
    assert.ok(s.enemies.every((e, i) => e.maxHp > base.enemies[i].maxHp && e.stats.def >= base.enemies[i].stats.def && e.stats.spd >= base.enemies[i].stats.spd), `${id}: stronger`);
  }
  assert.ok(FG.enemies.voidTitanHard.enrage && !FG.enemies.voidTitan.enrage, "the Hard Titan enrages");
  assert.strictEqual(FG.enemies.duneTyrantHard.enrage.at, 0.6);
});

test("Chaos tier: every alpha fight has a Chaos twin: the Hard enemies with much bigger stats, labelled Chaos", () => {
  for (const id of ["alphaEasy", "alphaHard", "desert", "frost", "briar"]) {
    const hard = FG.encounters[`${id}Hard`], chaos = FG.encounters[`${id}Chaos`];
    assert.ok(chaos && chaos.chaos && chaos.hardOf === id && chaos.difficulty === "Chaos", id);
    assert.strictEqual(JSON.stringify(chaos.waves), JSON.stringify(hard.waves), `${id}: same enemies as Hard`);
    for (const k of ["hp", "atk", "spd"]) assert.ok(chaos.scale[k] > (hard.scale[k] || 1), `${id} ${k}`);
    assert.ok(chaos.hardTips[0].startsWith("Chaos:"));
  }
});

// ---- the Chaos Orb ----
test("Chaos Orb: sits on the boss when its wave arrives and counts down one per action, ally or enemy", () => {
  const s = FG.startBattle(["Polar", "DRLa", "Soloko"].map(char), FG.encounters.briarChaos, 5);
  assert.ok(!s.orb, "no boss in wave 1: no orb");
  const enc = { ...FG.encounters.briarChaos, waves: [FG.encounters.briarChaos.waves[1]] };
  const t = FG.startBattle(["Polar", "DRLa", "Soloko"].map(char), enc, 5);
  assert.ok(t.orb && t.enemies.find(e => e.id === t.orb.carrierId).boss, "on the boss");
  assert.strictEqual(t.orb.count, enc.orb.countdown - t.actionCount, "enemies that opened the fight already counted");
  const before = t.orb.count, acts = t.actionCount;
  const a = FG.autoChoose(t); FG.act(t, a.key, a.targetId);   // the ally acts, then the enemies (auto)
  assert.strictEqual(t.orb.count, before - (t.actionCount - acts), "one per action");
});

test("Chaos Orb: at 0 the carrier unleashes its Cataclysm and the count starts over", () => {
  const enc = { ...FG.encounters.briarChaos, waves: [FG.encounters.briarChaos.waves[1]] };
  const t = FG.startBattle(["Polar", "DRLa", "Soloko"].map(char), enc, 5);
  t.orb.count = 1;
  const from = t.events.length, a = FG.autoChoose(t);
  FG.act(t, a.key, a.targetId);
  const evs = t.events.slice(from);
  assert.ok(evs.some(e => e.type === "cataclysm" && e.name === "Execution"), "fired");
  assert.ok(evs.filter(e => e.type === "act" && e.name === "Execution").length >= 1, "its shots");
  assert.ok(t.orb.count <= enc.orb.countdown && t.orb.count > enc.orb.countdown - 8, "starts over");
});

test("Chaos Orb: weakness hits crack it; shattered, the carrier is Staggered (loses its turn, takes more damage)", () => {
  const enc = { ...FG.encounters.desertChaos, waves: [FG.encounters.desertChaos.waves[1]] };
  const t = FG.startBattle(["Polar", "DRLa", "Soloko"].map(char), enc, 5);
  const boss = t.enemies.find(e => e.id === t.orb.carrierId), polar = t.allies[0];
  const hit = el => FG.engine.dealDamage(t, polar, { name: "x", damageType: "physical", element: el, power: 100, target: "enemy" }, boss, {});
  const fb = FG.encounters.desertChaos.orb.crackBy.fallback;
  let hp = boss.hp; hit("Fire"); assert.ok(Math.abs(t.orb.crack - fb * (hp - boss.hp)) < 1e-6, "not a weakness: only chips (fallback share)");
  let was = t.orb.crack; hp = boss.hp; hit("Water"); assert.ok(Math.abs(t.orb.crack - was - (hp - boss.hp)) < 1e-6, "Water is a weakness: cracks in full (Exploits)");
  t.orb.count = 3;
  t.orb.crack = t.orb.crackMax - 1; hit("Water");
  assert.strictEqual(t.orb.crack, 0); assert.strictEqual(t.orb.count, t.orb.max, "count starts over");
  assert.ok(boss.effects.some(e => e.type === "stun"), "Staggered");
  // its next turn is skipped
  for (const u of FG.engine.living(t.allies.concat(t.enemies))) u.dist = 100000;
  boss.dist = 0;
  const from = t.events.length;
  FG.engine.nextTurn(t);
  assert.ok(t.events.slice(from).some(e => e.type === "skip" && e.targetId === boss.id && e.reason === "staggered"), "loses its turn");
  assert.ok(!boss.effects.some(e => e.type === "stun"), "then it is over");
});

test("Chaos Orb: each fight's orb cracks its own way (DoT and Rats; reactions; Fire / Dark with Burn double; denied attacks)", () => {
  const wave2 = id => ({ ...FG.encounters[id], waves: [FG.encounters[id].waves[FG.encounters[id].waves.length - 1]] });
  const hitOn = (t, by, carrier, extra = {}, opts = {}) => FG.engine.dealDamage(t, by, { name: "x", damageType: "magic", element: "Light", power: 100, target: "enemy", ...extra }, carrier, opts);
  // Meadow (families: afflictions + teamwork): a plain hit only chips (15%); Burn ticks, Rat explosions and boosted hits crack in full
  let t = FG.startBattle(["Jello", "Saffra", "Erlyn"].map(char), wave2("alphaEasyChaos"), 3);
  let c = t.enemies.find(e => e.id === t.orb.carrierId), hp;
  assert.ok(c.boss, "the orb rides the Thunderhorn");
  hp = c.hp; hitOn(t, t.allies[0], c, { element: "Wind" });
  assert.ok(Math.abs(t.orb.crack - FG.encounters.alphaEasyChaos.orb.crackBy.fallback * (hp - c.hp)) < 1e-6, "Meadow: a plain hit only chips (fallback share)");
  t.orb.crack = 0; c.hp = c.maxHp;
  let was = t.orb.crack; hp = c.hp; hitOn(t, t.allies[1], c, { element: "Fire" }, { dot: true });
  assert.ok(Math.abs(t.orb.crack - was - (hp - c.hp)) < 1e-6, "a Burn tick cracks in full");
  t.orb.crack = 0; c.hp = c.maxHp;
  was = t.orb.crack; hp = c.hp; hitOn(t, t.allies[0], c, { rats: true }); assert.ok(Math.abs(t.orb.crack - was - (hp - c.hp)) < 1e-6, "Rats crack in full");
  FG.engine.applyEffect(t, t.allies[2], t.allies[0], { type: "damageDealt", value: 0.2, duration: 2 });
  t.orb.crack = 0; c.hp = c.maxHp;
  was = t.orb.crack; hp = c.hp; hitOn(t, t.allies[0], c, { element: "Wind" }); assert.ok(Math.abs(t.orb.crack - was - (hp - c.hp)) < 1e-6, "a hit boosted by another ally's buff cracks in full (Teamwork)");
  // Titan (exploits + teamwork): Light only chips; Fire, its weakness, cracks in full
  t = FG.startBattle(["Knotanother", "DRLa", "Polar"].map(char), wave2("alphaHardChaos"), 3);
  c = t.enemies.find(e => e.id === t.orb.carrierId);
  hp = c.hp; hitOn(t, t.allies[0], c, { element: "Light" }); const chip = t.orb.crack;
  assert.ok(Math.abs(chip - FG.encounters.alphaHardChaos.orb.crackBy.fallback * (hp - c.hp)) < 1e-6, "Titan: a plain hit only chips");
  hp = c.hp; hitOn(t, t.allies[0], c, { element: "Fire" }); assert.ok(Math.abs(t.orb.crack - chip - (hp - c.hp)) < 1e-6, "a weakness hit cracks in full");
  // Frost (afflictions + reactions): a Burn tick and a counter crack in full, a plain Fire hit only chips
  t = FG.startBattle(["Saffra", "Godking", "Oarebt"].map(char), wave2("frostChaos"), 3);
  c = t.enemies.find(e => e.id === t.orb.carrierId);
  const ffb = FG.encounters.frostChaos.orb.crackBy.fallback;
  hp = c.hp; hitOn(t, t.allies[0], c, { element: "Fire" }); assert.ok(Math.abs(t.orb.crack - ffb * (hp - c.hp)) < 1e-6, "Frost: a plain Fire hit only chips");
  t.orb.crack = 0; hp = c.hp; hitOn(t, t.allies[0], c, { element: "Fire" }, { dot: true }); assert.ok(Math.abs(t.orb.crack - (hp - c.hp)) < 1e-6, "a Burn tick cracks in full");
  t.orb.crack = 0; hp = c.hp; hitOn(t, t.allies[1], c, { reaction: true }); assert.ok(Math.abs(t.orb.crack - (hp - c.hp)) < 1e-6, "a reaction cracks in full");
  // Briar: dodges, Covers and fully shielded hits; each is a share of the bar
  t = FG.startBattle(["Polar", "Soloko", "Knotanother"].map(char), wave2("briarChaos"), 3);
  const enemy = t.enemies.find(e => !e.boss);
  const [polar, soloko] = t.allies;
  FG.engine.applyEffect(t, soloko, soloko, { type: "shield", power: 100000, scale: "def" });
  soloko.effects.find(e => e.type === "shield").value = 100000;
  FG.engine.dealDamage(t, enemy, { name: "y", damageType: "physical", element: "Earth", power: 100, target: "enemy" }, soloko, {});
  assert.ok(Math.abs(t.orb.crack - FG.encounters.briarChaos.orb.crackBy.deny * t.orb.crackMax) < 1, "a fully shielded hit cracks");
  FG.engine.dealDamage(t, enemy, { name: "y", damageType: "physical", element: "Earth", power: 100, target: "enemy" }, polar, {});
  assert.ok(Math.abs(t.orb.crack - FG.encounters.briarChaos.orb.crackBy.deny * t.orb.crackMax) < 1, "a hit that lands does not");
});

test("Chaos Orb: Event Horizon wipes Shields and generic buffs (named ones stay); Absolute Zero freezes the unshielded", () => {
  const titan = { ...FG.encounters.alphaHardChaos, waves: [FG.encounters.alphaHardChaos.waves[1]] };
  const t = FG.startBattle(["Soloko", "Jello", "Erlyn"].map(char), titan, 2);
  const [so, je] = t.allies;
  FG.engine.applyEffect(t, so, je, { type: "shield", power: 50, scale: "def" });
  FG.engine.applyEffect(t, so, je, { type: "statMod", stat: "def", value: 0.2, duration: 3 });
  assert.ok(je.effects.some(e => e.type === "shield") && je.effects.some(e => e.type === "statMod"));
  t.orb.count = 1; const a = FG.autoChoose(t); FG.act(t, a.key, a.targetId);
  assert.ok(!je.alive || (!je.effects.some(e => e.type === "shield" && e.value > 0 && e.sourceId === so.id && e.turns > 90) && !je.effects.some(e => e.type === "statMod" && e.value === 0.2)), "wiped");

  const frost = { ...FG.encounters.frostChaos, waves: [FG.encounters.frostChaos.waves[1]] };
  const f = FG.startBattle(["Soloko", "Godking", "Erlyn"].map(char), frost, 2);
  const [s2, g2, e2] = f.allies;
  f.allies.forEach(u => { u.hp = u.maxHp = 100000; });
  FG.engine.applyEffect(f, s2, g2, { type: "shield", power: 100000, fixed: 100000, scale: "def" });
  g2.effects.find(e => e.type === "shield").value = 100000;
  f.orb.count = 1; const b = FG.autoChoose(f); FG.act(f, b.key, b.targetId);
  const asleep = u => u.effects.some(e => e.type === "freeze") || f.events.some(ev => ev.type === "effect" && ev.name === "Frozen" && ev.targetId === u.id && ev.kind === "gain");
  assert.ok(f.events.some(ev => ev.type === "cataclysm" && ev.name === "Absolute Zero"));
  assert.ok(!asleep(g2), "shielded: not frozen");
  assert.ok(asleep(e2), "no shield: frozen");
});

test("Chaos Orb: Quicksand takes its share of each ally's Max HP whatever their DEF, and its Venom replaces a smaller one", () => {
  const dunes = { ...FG.encounters.desertChaos, waves: [FG.encounters.desertChaos.waves[1]] };
  const qs = FG.encounters.desertChaos.orb.cataclysm.moves[0], share = qs.maxHpShare, big = qs.effects[0].power;
  const t = FG.startBattle(["Soloko", "DRLa", "Oarebt"].map(char), dunes, 2);
  const tyrant = t.enemies.find(e => e.boss);
  FG.engine.applyEffect(t, tyrant, t.allies[0], { type: "venom", power: 10, duration: 5 });
  const from = t.events.length;
  t.orb.count = 1; const a = FG.autoChoose(t); FG.act(t, a.key, a.targetId);
  const cat = t.events.findIndex((ev, i) => i >= from && ev.type === "cataclysm");
  assert.ok(cat >= 0, "it fired");
  for (const u of t.allies) {
    const hit = t.events.slice(cat).find(ev => ev.type === "damage" && ev.targetId === u.id);
    assert.ok(hit, `${u.name} is hit`);
    assert.ok(Math.abs(hit.amount + (hit.shielded ? Object.values(hit.shielded).reduce((n, x) => n + x, 0) : 0) - Math.round(share * u.maxHp)) <= 1 || hit.amount === Math.round(share * u.maxHp), `${u.name}: share of Max HP`);
  }
  const v = t.allies[0].effects.filter(e => e.type === "venom");
  assert.ok(!t.allies[0].alive || (v.length === 1 && v[0].power === big), "the big Venom replaced the small one");
});

test("alpha: the playable characters and both fights exist and are laid out as designed", () => {
  for (const n of FG.ALPHA.characters) assert.ok(char(n), n);
  const alpha = Object.entries(FG.encounters).filter(([, e]) => e.alpha && !e.hardOf).map(([id]) => id);
  assert.strictEqual(alpha.join(), "alphaEasy,alphaHard,desert,frost,briar,sakura,volcano");
  for (const id of alpha) assert.ok(FG.encounters[id].waves.at(-1).some(e => FG.enemies[e].boss), `${id}: one boss each`);
  const easy = FG.encounters.alphaEasy, hard = FG.encounters.alphaHard, desert = FG.encounters.desert;
  assert.strictEqual(easy.waves.map(w => w.length).join(), "3,2");
  assert.ok(FG.enemies[easy.waves[1][1]].boss, "the Thunderhorn closes the Meadow");
  assert.strictEqual(hard.waves.length, 2);
  assert.strictEqual(hard.waves[0].length, 2);
  assert.strictEqual(hard.waves[1].indexOf("voidTitan"), 1, "boss in the middle");
  assert.strictEqual(hard.waves[1].length, 3);
  assert.strictEqual(desert.waves.map(w => w.length).join(), "2,3");
  assert.strictEqual(desert.waves[1].indexOf("duneTyrant"), 1, "boss in the middle");
  for (const w of desert.waves) for (const id of w) assert.strictEqual(FG.enemies[id].weaknesses.join(), "Water,Light", id);
  for (const e of [easy, hard, desert]) for (const w of e.waves) for (const id of w) assert.ok(FG.enemies[id], id);
});

test("Void Titan: Gather Void exposes it and boosts its next hit; Void Nova is the big AoE; Pulse weakens", () => {
  assert.ok(FG.enemies.voidTitan.moves.map(m => m.name).join() === "Crushing Blow,Withering Pulse,Crushing Blow,Gather Void,Void Nova");
  const gather = FG.enemies.voidTitan.moves[3], nova = FG.enemies.voidTitan.moves[4], pulse = FG.enemies.voidTitan.moves[1];
  assert.ok(gather.effects.some(e => e.type === "damageDealt" && e.value > 0) && gather.effects.some(e => e.type === "damageTaken" && e.value > 0));
  assert.strictEqual(nova.target, "allEnemies");
  assert.ok(nova.power > pulse.power * 2);
  assert.ok(pulse.effects.some(e => e.stat === "def" && e.value < 0));
});

// ---- Sunscorched Dunes ----
const desertBattle = (wave = 0) => {
  const s = manual([standIn(), standIn(), standIn()], FG.encounters.desert, 1);
  if (wave) {   // jump to wave 2 by hand
    s.enemies = FG.encounters.desert.waves[1].map((id, i) => FG.createEnemy(id, i, 1));
    FG.resetTimeline(s); FG.planIntents(s);
  }
  return s;
};
const enemyAct = (s, foe, move, target) => {   // make `foe` use `move` on `target` now
  foe.moves = [move]; foe.moveIndex = 0;
  foe.intent = { move, targetIds: target ? [target.id] : [] };
  s.phase = "enemy"; s.activeEnemy = foe; FG.stepEnemy(s);
};
const sting = () => FG.enemies.dustScorpion.moves.find(m => m.name === "Venom Sting");

test("[Venom] cannot be refreshed: a second sting while it is on leaves its countdown alone", () => {
  const s = desertBattle(), a = s.allies[0], sc = s.enemies[0];
  enemyAct(s, sc, sting(), a);
  const v = a.effects.find(e => e.type === "venom"); v.turns = 1;
  const ev0 = s.events.length;
  enemyAct(s, sc, sting(), a);
  assert.strictEqual(a.effects.filter(e => e.type === "venom").length, 1);
  assert.strictEqual(a.effects.find(e => e.type === "venom").turns, 1, "still about to burst");
  assert.ok(s.events.slice(ev0).some(e => e.type === "effect" && e.kind === "keep" && e.name === "Venom"));
});

test("[Venom]: no hit when stung; it bursts from the stinger when it runs out, a Shield soaks it, and it fades if the stinger falls", () => {
  let s = desertBattle(); const a = s.allies[0], sc = s.enemies[0];
  enemyAct(s, sc, sting(), a);
  const v = a.effects.find(e => e.type === "venom");
  assert.ok(v && !v.good && v.sourceId === sc.id, "venom is a debuff from the scorpion");
  let hp = a.hp;
  v.turns = 1; v.skipTick = false;   // runs out at the end of this ally's next turn
  s.phase = "player"; s.active = 0; s.sp = 5;
  FG.act(s, "basic", sc.id);   // the ally's own turn ends: the venom runs out
  assert.ok(a.hp < hp, "it burst");
  assert.ok(!a.effects.some(e => e.type === "venom"));
  // a Shield soaks the burst
  s = desertBattle(); const b = s.allies[0], sc2 = s.enemies[0];
  enemyAct(s, sc2, sting(), b);
  Object.assign(b.effects.find(e => e.type === "venom"), { turns: 1, skipTick: false });
  b.effects.push({ type: "shield", value: 99999, turns: 5, buffKey: "shield", name: "Shield", good: true });
  hp = b.hp; s.phase = "player"; s.active = 0; s.sp = 5;
  FG.act(s, "basic", sc2.id);
  assert.strictEqual(b.hp, hp, "the shield took it");
  // the stinger falls: the venom is gone
  s = desertBattle(); const c = s.allies[0], sc3 = s.enemies[0];
  enemyAct(s, sc3, sting(), c);
  FG.engine.dealDamage(s, c, { name: "x", damageType: "physical", power: 100, target: "enemy" }, sc3, { mult: 1000 });
  assert.ok(!sc3.alive);
  assert.ok(!c.effects.some(e => e.type === "venom"), "venom faded");
});

test("Dune Tyrant: Burrow hides it until its next turn (no targeting, no area hits), then it erupts on the named ally", () => {
  const s = desertBattle(1); const tyrant = s.enemies[1], a = s.allies[0];
  assert.ok(tyrant.boss && tyrant.name === "Sahrak" && tyrant.title);
  const burrow = FG.enemies.duneTyrant.moves.find(m => m.name === "Burrow"), eruption = FG.enemies.duneTyrant.moves.find(m => m.name === "Eruption");
  tyrant.moves = [burrow, eruption]; tyrant.moveIndex = 0;
  tyrant.intent = { move: burrow, targetIds: [tyrant.id] };
  s.phase = "enemy"; s.activeEnemy = tyrant; FG.stepEnemy(s);
  assert.ok(FG.isHidden(tyrant));
  assert.strictEqual(tyrant.intent.move.name, "Eruption", "the next move is announced");
  assert.ok(!FG.targetableEnemies(s).includes(tyrant));
  const hp = tyrant.hp;
  a.kit.basic = { name: "Wave", damageType: "physical", power: 100, target: "allEnemies" };   // an area attack misses it
  s.phase = "player"; s.active = 0; s.current = a;
  const others = s.enemies.filter(u => u !== tyrant).map(u => u.hp);
  FG.act(s, "basic");
  assert.ok(s.enemies.filter(u => u !== tyrant).every((u, i) => u.hp < others[i]), "the others were hit");
  assert.strictEqual(tyrant.hp, hp, "not the burrowed one");
  const named = s.allies.find(x => x.id === tyrant.intent.targetIds[0]); const before = named.hp;
  s.phase = "enemy"; s.activeEnemy = tyrant; FG.stepEnemy(s);
  assert.ok(!FG.isHidden(tyrant), "it surfaced to act");
  assert.ok(named.hp < before, "Eruption hit the named ally");
  assert.strictEqual(tyrant.hp, hp, "nothing reached it while underground");
});

test("Dune Tyrant: alone, it slams instead of burrowing; if only hidden enemies are left they surface", () => {
  const s = desertBattle(1); const [scarab, tyrant, cobra] = s.enemies;
  scarab.alive = false; scarab.hp = 0; cobra.alive = false; cobra.hp = 0;
  tyrant.moveIndex = FG.enemies.duneTyrant.moves.findIndex(m => m.name === "Burrow");
  FG.planIntents(s);
  assert.strictEqual(tyrant.intent.move.name, "Sand Slam");
  // hidden with one friend left: the friend falls, the Tyrant comes up
  const s2 = desertBattle(1); const [sc2, ty2, co2] = s2.enemies;
  co2.alive = false; co2.hp = 0;
  FG.engine.applyEffect(s2, ty2, ty2, { type: "burrow" });
  assert.ok(FG.isHidden(ty2));
  FG.engine.dealDamage(s2, s2.allies[0], { name: "x", damageType: "physical", power: 100, target: "enemy" }, sc2, { mult: 1000 });
  assert.ok(!sc2.alive && !FG.isHidden(ty2), "nothing left to hide behind: it surfaced");
});

test("Dune Tyrant: below half HP it is enraged once (new cycle, faster, harder)", () => {
  const s = desertBattle(1); const tyrant = s.enemies[1];
  const spd = FG.currentStat(tyrant, "spd");
  tyrant.hp = Math.ceil(tyrant.maxHp * 0.5) + 5;
  FG.engine.dealDamage(s, s.allies[0], { name: "x", damageType: "physical", power: 100, target: "enemy" }, tyrant, {});
  assert.ok(tyrant.enraged);
  assert.strictEqual(tyrant.moves[0].name, "Sandstorm");
  assert.ok(FG.currentStat(tyrant, "spd") > spd);
  assert.ok(s.events.some(e => e.type === "enrage"));
  const n = s.events.filter(e => e.type === "enrage").length;
  FG.engine.dealDamage(s, s.allies[0], { name: "x", damageType: "physical", power: 10, target: "enemy" }, tyrant, {});
  assert.strictEqual(s.events.filter(e => e.type === "enrage").length, n, "only once");
});

test("Sand Scarab: Carapace shields the boss (itself when the boss is gone); Mirage Cobra's Heat Haze halves damage to itself", () => {
  const s = desertBattle(1); const [scarab, tyrant, cobra] = s.enemies;
  const carapace = FG.enemies.sandScarab.moves.find(m => m.name === "Carapace");
  enemyAct(s, scarab, carapace);
  assert.ok(FG.shieldTotal(tyrant) > 0 && !FG.shieldTotal(scarab));
  tyrant.alive = false; tyrant.hp = 0;
  enemyAct(s, scarab, carapace);
  assert.ok(FG.shieldTotal(scarab) > 0);
  const haze = FG.enemies.mirageCobra.moves.find(m => m.name === "Heat Haze");
  const hit = { damageType: "physical", power: 100, target: "enemy" };
  const plain = FG.calcDamage(s.allies[0], hit, cobra).amount;
  enemyAct(s, cobra, haze);
  assert.ok(Math.abs(FG.calcDamage(s.allies[0], hit, cobra).amount - plain / 2) <= 1);
});

test("an announced target is not frozen to the protector: when the cover ends, the enemy hits who it picked", () => {
  const s = manual(knotTeam(), FG.encounters.cavern, 1);
  const knot = s.allies[0], mlem = s.allies[1], foe = s.enemies[0];
  foe.moves = [smack]; foe.moveIndex = 0;
  foe.hp = foe.maxHp = 100000;
  s.rng = rng(0.5);
  FG.planIntents(s);
  foe.intent = { move: smack, targetIds: [mlem.id] };            // it picked Mlem
  knotTurn(s); s.sp = 5;
  FG.act(s, "move0", "ally1");                                   // Knot covers Mlem: the hit would go to Knot...
  assert.strictEqual(FG.coverRedirect(s, [mlem])[0], knot);
  assert.deepStrictEqual(Array.from(foe.intent.targetIds), [mlem.id], "the intent still names Mlem");
  mlem.effects = mlem.effects.filter(e => e.type !== "cover");   // ...but the cover ends first
  const knotHp = knot.hp, mlemHp = mlem.hp;
  s.phase = "enemy"; s.activeEnemy = foe;
  FG.stepEnemy(s);
  assert.ok(mlem.hp < mlemHp && knot.hp === knotHp, "Mlem takes it");
});

const rally = (value, extra = {}) => ({ name: "T", target: "ally", effects: [Object.assign({ type: "statMod", stat: "atk", value, duration: 2 }, extra)] });
const castOn = (s, caster, target, ability) => {
  s.allies[caster].kit.moves[0] = ability; s.sp = 5; s.active = caster; s.phase = "player";
  FG.act(s, "move0", target);
};

test("buffs: same name and value never stack (refresh), different values do", () => {
  const s = start(team(), FG.encounters.meadow, 1);
  const t = s.allies[1];
  castOn(s, 0, t.id, rally(0.3));
  castOn(s, 0, t.id, rally(0.3));
  assert.strictEqual(FG.buffList(t).length, 1);
  assert.strictEqual(FG.statMultiplier(t, "atk"), 1.3);
  castOn(s, 0, t.id, rally(0.2));
  assert.strictEqual(FG.buffList(t).length, 2);
  assert.ok(Math.abs(FG.statMultiplier(t, "atk") - 1.5) < 1e-9);
});

test("named buffs do several things at once and are unique by name", () => {
  const s = start(team(), FG.encounters.meadow, 1);
  const t = s.allies[1];
  const hero = { name: "H", target: "ally", effects: [{ type: "buff", id: "heroShield", duration: 3 }] };
  castOn(s, 0, t.id, hero);
  castOn(s, 0, t.id, hero);
  assert.strictEqual(FG.buffList(t).length, 1);
  assert.strictEqual(FG.statMultiplier(t, "def"), 1.5);
  assert.strictEqual(FG.statMultiplier(t, "mdef"), 1.5);
});

test("at most 5 buffs and 5 debuffs: the oldest is dispelled first (with 5 slots)", () => capped(5, () => {
  const s = start(team(), FG.encounters.meadow, 1);
  const t = s.allies[1];
  for (let i = 1; i <= 6; i++) castOn(s, 0, t.id, rally(i / 100));
  const names = FG.buffList(t).map(b => b.key);
  assert.strictEqual(names.length, 5);
  assert.ok(!names.includes("ATK Up:0.01"));
  castOn(s, 0, t.id, rally(-0.1));                       // a debuff does not count against the buff limit
  assert.strictEqual(FG.buffList(t).filter(b => b.good).length, 5);
  assert.strictEqual(FG.buffList(t).filter(b => !b.good).length, 1);
}));

test("core and generic debuffs have separate pools: generic ones never push out core ones, and each pool keeps its newest", () => {
  const s = start(team(), FG.encounters.meadow, 1);
  const e = s.enemies[0];
  e.effects = [];
  FG.addBuff(s, e, { type: "buff", id: "marked" }, 3);
  e.effects.push({ type: "stacks", id: "rats", count: 2, max: 5, turns: Infinity, buffKey: "stacks:rats", core: true, name: "Rats", good: false });
  e.effects.push({ type: "implant", element: "Fire", turns: 3, buffKey: "implant", core: true, name: "Fire Weakness", good: false });
  for (let i = 1; i <= FG.BATTLE.maxDebuffs + 2; i++) FG.addBuff(s, e, { type: "statMod", stat: "atk", value: -i / 100 }, 3);
  let list = FG.buffList(e).filter(b => !b.good);
  assert.strictEqual(list.filter(b => !b.core).length, FG.BATTLE.maxDebuffs);
  for (const k of ["marked", "stacks:rats", "implant"]) assert.ok(list.some(b => b.key === k), k);
  assert.ok(!list.some(b => b.key === "ATK Down:-0.01"), "the oldest generic one went");
  for (const id of ["soaked", "corrupted", "paralyzed"]) FG.addBuff(s, e, { type: "buff", id }, 3);   // 2 more core: 5 core, full
  FG.addBuff(s, e, { type: "buff", id: "marked" }, 3);   // refresh, no push
  list = FG.buffList(e).filter(b => !b.good);
  assert.strictEqual(list.filter(b => b.core).length, FG.BATTLE.coreSlots);
  e.effects = e.effects.filter(x => x.buffKey !== "corrupted");
  FG.engine && FG.addBuff(s, e, { type: "buff", id: "corrupted" }, 3);
  assert.strictEqual(FG.buffList(e).filter(b => !b.good && b.core).length, FG.BATTLE.coreSlots);
});

test("unique buffs / debuffs are never pushed out: when the unique slots are full a new one fails; generic ones are pushed", () => {
  const s = start(team(), FG.encounters.meadow, 1), e = s.enemies[0];
  e.effects = [];
  for (let i = 0; i < FG.BATTLE.coreSlots; i++) e.effects.push({ type: "x", turns: 3, buffKey: `u${i}`, core: true, name: `U${i}`, good: false });
  s.events = [];
  FG.addBuff(s, e, { type: "buff", id: "marked" }, 3);
  assert.ok(!e.effects.some(x => x.buffKey === "marked"), "no free unique slot: [Marked] fails");
  assert.strictEqual(e.effects.filter(x => x.core).length, FG.BATTLE.coreSlots, "nothing was pushed out");
  assert.ok(s.events.some(v => v.type === "effect" && v.kind === "fail" && v.name === "Marked"), "a fail event");
  FG.addBuff(s, e, { type: "buff", id: "paralyzed" }, 2);
  assert.ok(e.effects.some(x => x.buffKey === "paralyzed"), "a generic one has its own room");
  e.effects = e.effects.filter(x => x.buffKey !== "u0");
  FG.addBuff(s, e, { type: "buff", id: "marked" }, 3);
  assert.ok(e.effects.some(x => x.buffKey === "marked"), "with a free slot it lands");
});

test("cleanse removes generic debuffs only; unique ones such as [Venom] stay", () => {
  const s = manual([char("Erlyn"), char("DRLa"), char("Knotanother")], FG.encounters.desert, 1);
  const [erlyn, drla] = s.allies, scorpion = s.enemies[0];
  s.current = scorpion;
  drla.effects = [];
  FG.addBuff(s, drla, { type: "statMod", stat: "atk", value: -0.2 }, 3);
  drla.effects.push({ type: "venom", power: 150, turns: 2, buffKey: "venom", core: true, name: "Venom", good: false, sourceId: scorpion.id });
  s.current = erlyn; s.active = 0; s.phase = "player"; s.sp = 5;
  FG.act(s, "move0", drla.id);
  assert.ok(drla.effects.some(e => e.type === "venom"), "Venom is unique: not cleansed");
  assert.ok(!drla.effects.some(e => e.type === "statMod" && !e.good), "the generic ATK -20% was cleansed");
});

test("Venom is a unique debuff; Provoke, Paralyzed and Asleep are generic and written without brackets", () => {
  const s = desertBattle(), a = s.allies[0];
  enemyAct(s, s.enemies[0], sting(), a);
  const v = a.effects.find(e => e.type === "venom");
  assert.ok(v && v.core, "Venom takes a unique slot");
  assert.strictEqual(JSON.stringify(FG.genericNames().sort()), JSON.stringify(["Asleep", "Burn", "Chilled", "Frozen", "Mirage Veil", "Paralyzed", "Provoke", "Spotted", "Staggered", "Vanity"]));
  assert.ok(FG.provokeLine(2).startsWith("Provoke : "));
  assert.ok(FG.buffLine("paralyzed", 1).startsWith("Paralyzed : "));
  assert.ok(FG.lintAbility({ name: "x", description: "Inflicts [Provoke] on every enemy for 2T.", effects: [{ type: "provoke", duration: 2 }] }).some(m => m.includes("without brackets")));
  assert.ok(!FG.abilityText(char("Godking").moves[0]).includes("[Provoke]"), "no brackets");
});


test("core or generic: named character effects are core, Asleep / Paralyzed and plain +X% / -X% effects are generic", () => {
  for (const id of ["marked", "soaked", "corrupted", "riptide", "braced", "wildflowerMeadow", "rallyingCheer"]) assert.ok(FG.buffSpec({ type: "buff", id }).core, id);
  for (const id of ["asleep", "paralyzed"]) assert.ok(!FG.buffSpec({ type: "buff", id }).core, id);
  assert.ok(!FG.buffSpec({ type: "statMod", stat: "atk", value: -0.1 }).core);
  assert.strictEqual(FG.BATTLE.maxBuffs, 5); assert.strictEqual(FG.BATTLE.maxDebuffs, 5); assert.strictEqual(FG.BATTLE.coreSlots, 5);
});

test("turn order counts actions and projects the next turns", () => {
  const s = start(team(), FG.encounters.meadow, 1);
  let o = FG.turnOrder(s, 8);
  assert.strictEqual(o.action, 1);
  assert.strictEqual(o.list.length, 8);
  assert.strictEqual(o.list[0].id, "ally0");
  FG.act(s, "basic", "enemy0");
  o = FG.turnOrder(s, 8);
  assert.strictEqual(o.action, 2);
  assert.strictEqual(o.list[0].id, "ally1");
  const enemies = o.list.filter(t => t.side === "enemy");
  assert.ok(enemies.length && enemies[0].letter === "A");
});

test("speed timeline: a faster unit acts first and more often", () => {
  const s = FG.startBattle(team(), FG.encounters.meadow, 1, { autoEnemies: false });
  const fastest = s.allies.slice().sort((a, b) => b.stats.spd - a.stats.spd)[0];   // enemies never open a fight: the fastest ally does
  assert.strictEqual(FG.turnOrder(s, 12).list[0].id, fastest.id);
  const a = s.allies[0]; a.stats.spd = 300; FG.resetTimeline(s);
  const list = FG.turnOrder(s, 10).list.map(t => t.id);
  assert.strictEqual(list[0], a.id);
  assert.ok(list.filter(id => id === a.id).length >= 3);
});

test("enemies never open a fight or a wave: every ally acts before the first enemy turn, however fast they are", () => {
  for (const id of ["alphaEasy", "briarChaos", "desert"]) {
    const s = FG.startBattle([char("Soloko"), char("Knotanother"), char("Godking")], FG.encounters[id], 3, { autoEnemies: false });   // three slow allies
    assert.ok(s.enemies.some(e => e.stats.spd > 100));
    const first = FG.turnOrder(s, 12).list.map(t => t.id);
    const firstEnemy = first.findIndex(id => id.startsWith("enemy"));
    assert.ok(s.allies.every(a => first.indexOf(a.id) < firstEnemy), `${id}: ${first.join(",")}`);
  }
  const s = FG.startBattle([char("Soloko"), char("Knotanother"), char("Godking")], FG.encounters.desert, 3);
  for (const e of s.enemies) { e.hp = 1; }
  let g = 0; while (s.waveIndex === 0 && s.phase === "player" && g++ < 50) { const a = FG.autoChoose(s); FG.act(s, a.key, a.targetId); }
  for (let k = 0; k < 4 && s.phase === "player"; k++) { const a = FG.autoChoose(s); FG.act(s, a.key, a.targetId); }   // play into wave 2
  const w = s.events.findIndex(e => e.type === "wave" && e.index === 1);
  const after = s.events.slice(w).filter(e => e.type === "act" && !e.passive);
  const firstEnemyAct = after.findIndex(e => e.casterId.startsWith("enemy"));
  const actedBefore = new Set(after.slice(0, firstEnemyAct < 0 ? after.length : firstEnemyAct).map(e => e.casterId));
  assert.ok(s.allies.filter(a => a.alive).every(a => actedBefore.has(a.id)), "wave 2: the allies act first too");
});

test("turn manipulation: shiftTurn moves a unit earlier or later; speed buffs count", () => {
  const s = start(team(), FG.encounters.meadow, 1);
  const last = s.enemies[s.enemies.length - 1];
  last.stats.spd = 60; FG.resetTimeline(s);
  const pos = () => FG.turnOrder(s, 12).list.map(t => t.id).indexOf(last.id);
  const base = pos();
  FG.shiftTurn(last, -100);                               // delayed: a full turn further away
  const delayed = pos();
  assert.ok(delayed > base);
  FG.shiftTurn(last, 60);                                 // advanced again
  assert.ok(pos() < delayed);
  const e = s.allies[2];
  castOn(s, 0, e.id, { name: "Haste", target: "ally", effects: [{ type: "statMod", stat: "spd", value: 0.5, duration: 3 }] });
  assert.strictEqual(FG.statMultiplier(e, "spd"), 1.5);
});

test("battle stats add up: party damage dealt equals what the enemies lost", () => {
  const s = start([char("Jello"), char("Knotanother"), char("Mlem")], FG.encounters.alphaEasy, 7);
  let guard = 0;
  while (!s.result && guard++ < 400) { if (s.phase === "player") { const c = FG.autoChoose(s); FG.act(s, c.key, c.targetId); } else FG.stepEnemy(s); }
  const st = FG.battleStats(s);
  assert.strictEqual(st.list.length, 3);
  assert.strictEqual(st.list.reduce((n, r) => n + r.dealt, 0), st.totalDealt);
  assert.ok(st.totalDealt > 0 && st.actions === s.actionCount);
});

test("score: faster, safer and sharper is better, it is bounded, and each team is judged against its own par", () => {
  const s = start([char("Jello"), char("Knotanother"), char("Mlem")], FG.encounters.alphaEasy, 7);
  const st = FG.battleStats(s);
  s.track.low = 0.5;   // near what an unmeasured fight expects (defaultLow), so safety is not already full
  const score = (patch = {}, stPatch = {}) => { const keep = { ...s.track }; Object.assign(s.track, patch); const r = FG.battleScore(s, { ...st, actions: 30, ...stPatch }); s.track = keep; return r; };
  const a = score();
  assert.ok(a.total > score({}, { actions: 90 }).total, "slower scores less");
  assert.ok(a.total > score({ low: 0.1 }).total, "a close call scores less");
  assert.ok(a.total > score({ falls: 1 }).total, "an ally down scores less");
  assert.ok(a.total > score({ threats: { x: "hit", y: "hit" } }).total, "heavy hits that landed hard score less");
  assert.ok(a.total > score({ spGained: 10, spWasted: 5 }).total, "wasted SP scores less");
  assert.ok(score({}, { actions: 1 }).total <= 10000);
  assert.strictEqual(a.tier, "Easy"); assert.strictEqual(FG.fightTier(FG.encounters.alphaEasyHard), "Hard"); assert.strictEqual(FG.fightTier(FG.encounters.alphaEasyChaos), "Chaos");
  // pace: a team whose members are slower gets a longer par
  const slow = FG.SCORING.pace, keepPace = { ...slow };
  slow.Jello = slow.Knotanother = slow.Mlem = 1.5; const longer = FG.battleScore(s, { ...st, actions: 30 }).par;
  Object.keys(slow).forEach(k => delete slow[k]); Object.assign(slow, keepPace);
  assert.ok(longer > FG.battleScore(s, { ...st, actions: 30 }).par);
});

test("Pierce: Deadeye Shot and the Dune Tyrant's Eruption go straight through Shields; other hits are soaked", () => {
  const t = start(["Soloko", "DRLa", "Erlyn"].map(char), { ...FG.encounters.briar, waves: [FG.encounters.briar.waves[1]] }, 2);
  const cap = t.enemies.find(e => e.boss), ally = t.allies[1];
  const shot = cap.moves.find(m => m.name === "Deadeye Shot");
  assert.ok(shot.pierce && FG.describeAbility(shot, "enemy").includes("Pierces Shields"));
  for (const id of ["desert", "desertHard"]) assert.ok(FG.enemies[FG.encounters[id].waves[1].find(e => FG.enemies[e].boss)].moves.find(m => m.name === "Eruption").pierce, `${id}: Eruption pierces`);
  const shieldUp = () => { ally.effects = ally.effects.filter(e => e.type !== "shield"); ally.effects.push({ type: "shield", value: 5000, turns: Infinity, buffKey: "shield", name: "Shield", good: true, sourceId: t.allies[0].id }); ally.hp = ally.maxHp; };
  shieldUp(); FG.engine.dealDamage(t, cap, shot, ally, {});
  assert.ok(ally.hp < ally.maxHp && FG.shieldTotal(ally) === 5000, "the Shield is untouched and the hit lands");
  shieldUp(); FG.engine.dealDamage(t, cap, { ...shot, pierce: false }, ally, {});
  assert.ok(ally.hp === ally.maxHp && FG.shieldTotal(ally) < 5000, "without Pierce the Shield soaks it");
});

test("Thunderhorn: Grudge goes for whoever has dealt it the most; the Stampede leaves it Winded", () => {
  const t = start(["Knotanother", "DRLa", "Erlyn"].map(char), { ...FG.encounters.alphaEasy, waves: [FG.encounters.alphaEasy.waves[1]] }, 2);
  const bull = t.enemies.find(e => e.boss), [knot, drla] = t.allies;
  assert.strictEqual(bull.habit, "grudge");
  const hit = (u, n) => FG.engine.dealDamage(t, u, { name: "x", damageType: "physical", element: "Water", power: n, target: "enemy" }, bull, {});
  bull.grudge = {}; hit(drla, 100); hit(knot, 20);
  bull.moveIndex = bull.moves.findIndex(m => m.name === "Horn Charge"); FG.planIntents(t);
  assert.strictEqual(bull.intent.targetIds.join(), drla.id, "DRLa hurt it most");
  hit(knot, 400); FG.planIntents(t);
  assert.strictEqual(bull.intent.targetIds.join(), knot.id, "the tank took the grudge over");
  const stampede = bull.moves.find(m => m.name === "Stampede");
  assert.ok(stampede.heavy && stampede.target === "enemy" && stampede.effects.some(e => e.type === "damageTaken" && e.value > 0 && e.to === "self"), "a heavy charge on one ally, then Winded");
});

test("Rime Matron: Deep Freeze freezes the unshielded (no turns, a hit does not thaw); Rime Shatter doubles on the Frozen and breaks the ice", () => {
  const t = start(["Saffra", "Godking", "Erlyn"].map(char), { ...FG.encounters.frost, waves: [FG.encounters.frost.waves[1]] }, 2);
  const matron = t.enemies.find(e => e.boss), [saffra, godking] = t.allies;
  const freeze = matron.moves.find(m => m.name === "Deep Freeze"), shatter = matron.moves.find(m => m.name === "Rime Shatter");
  for (const e of freeze.effects) FG.engine.applyEffect(t, matron, saffra, e);
  assert.ok(FG.isFrozen(saffra), "frozen");
  godking.effects.push({ type: "shield", value: 50, turns: Infinity, buffKey: "shield", name: "Shield", good: true, sourceId: godking.id });
  for (const e of freeze.effects) FG.engine.applyEffect(t, matron, godking, e);
  assert.ok(!FG.isFrozen(godking), "a Shield holds: not frozen");
  FG.engine.dealDamage(t, matron, { name: "x", damageType: "magic", element: "Water", power: 10, target: "enemy" }, saffra, {});
  assert.ok(FG.isFrozen(saffra), "an ordinary hit does not thaw it");
  saffra.hp = saffra.maxHp; const plain = FG.calcDamage(matron, shatter, saffra).amount;
  FG.engine.dealDamage(t, matron, shatter, saffra, {});
  assert.ok(Math.abs(saffra.maxHp - saffra.hp - 2 * plain) <= 2, "double damage on the Frozen");
  assert.ok(!FG.isFrozen(saffra), "and the ice breaks");
  assert.ok(FG.describeAbility(shatter, "enemy").includes("Frozen"));
  // frozen units lose their turns
  for (const e of freeze.effects) FG.engine.applyEffect(t, matron, saffra, e);
  for (const u of FG.engine.living(t.allies.concat(t.enemies))) u.dist = 100000;
  saffra.dist = 0; const from = t.events.length; FG.engine.nextTurn(t);
  assert.ok(t.events.slice(from).some(e => e.type === "skip" && e.targetId === saffra.id && e.reason === "frozen"), "skips the turn");
});

test("Petal Kitsune: Mirage Veil reflects single-target hits (never lethal), an area hit breaks it; Nine-Tail Blaze feeds on buffs", () => {
  const t = start(["DRLa", "Saffra", "Erlyn"].map(char), { ...FG.encounters.sakura, waves: [FG.encounters.sakura.waves[1]] }, 2);
  const fox = t.enemies.find(e => e.boss), [drla, saffra] = t.allies;
  FG.engine.applyEffect(t, fox, fox, { type: "buff", id: "mirageVeil", duration: 2 });
  const hp = drla.hp, foxHp = fox.hp;
  FG.engine.dealDamage(t, drla, { name: "x", damageType: "physical", element: "Water", power: 100, target: "enemy" }, fox, {});
  assert.ok(Math.abs((hp - drla.hp) - Math.round((foxHp - fox.hp) * 0.5)) <= 1, "half comes back");
  drla.hp = 1; FG.engine.dealDamage(t, drla, { name: "x", damageType: "physical", element: "Water", power: 100, target: "enemy" }, fox, {});
  assert.ok(drla.alive && drla.hp === 1, "never lethal");
  FG.engine.dealDamage(t, saffra, { name: "Flare", damageType: "magic", element: "Fire", power: 50, target: "allEnemies" }, fox, {});
  assert.ok(!fox.effects.some(e => e.type === "reflect"), "an area hit breaks the Veil");
  const blaze = fox.moves.find(m => m.name === "Nine-Tail Blaze"), ally = t.allies[2];
  ally.hp = ally.maxHp; ally.effects = []; const before = ally.hp;
  FG.engine.dealDamage(t, fox, blaze, ally, {}); const bare = before - ally.hp;
  ally.hp = ally.maxHp;
  for (const stat of ["atk", "def"]) FG.engine.applyEffect(t, t.allies[0], ally, { type: "statMod", stat, value: 0.1, duration: 3 });
  const buffed = FG.calcDamage(fox, blaze, ally).amount;   // the def buff lowers the base; the feed must outweigh it
  FG.engine.dealDamage(t, fox, blaze, ally, {});
  assert.ok(Math.abs((ally.maxHp - ally.hp) - Math.round(buffed * (1 + 2 * blaze.feedsOnBuffs))) <= 2, "two buffs: +50%");
});

test("Magma Wyrm: Water and Earth hits quench one Heat stack, once per action", () => {
  const t = start(["DRLa", "Knotanother", "Erlyn"].map(char), { ...FG.encounters.volcano, waves: [FG.encounters.volcano.waves[1]] }, 2);
  const wyrm = t.enemies.find(e => e.boss), drla = t.allies[0];
  FG.engine.applyEffect(t, wyrm, wyrm, { type: "stacks", id: "heat", count: 3 });
  const hit = el => FG.engine.dealDamage(t, drla, { name: "x", damageType: "physical", element: el, power: 10, target: "enemy" }, wyrm, {});
  hit("Fire"); assert.strictEqual(FG.stacksOf(wyrm, "heat"), 3, "Fire does not quench");
  hit("Water"); assert.strictEqual(FG.stacksOf(wyrm, "heat"), 2, "Water quenches one");
  hit("Earth"); assert.strictEqual(FG.stacksOf(wyrm, "heat"), 2, "once per action");
  t.actionCount += 1; hit("Earth"); assert.strictEqual(FG.stacksOf(wyrm, "heat"), 1, "next action, again");
});

// The regular enemies set up their boss (docs/BATTLE_DESIGN.md, "The bosses' company")
const bossWave = (id, team) => { const t = start(team.map(char), { ...FG.encounters[id], waves: [FG.encounters[id].waves[1]] }, 2); for (const a of t.allies) { a.effects = []; a.hp = a.maxHp; } return t; };
const mv = (u, name) => u.moves.find(m => m.name === name);
const water = (power, el = "Water") => ({ name: "x", damageType: "physical", element: el, power, target: "enemy" });
const give = (t, from, to, move) => { for (const e of move.effects) FG.engine.applyEffect(t, from, to, e); };
const fell = (t, by, foe) => { foe.hp = 1; foe.effects = []; FG.engine.dealDamage(t, by, water(300), foe, {}); assert.ok(!foe.alive); };

test("every enemy move and named buff has a written description (the fight briefing shows them all)", () => {
  for (const [id, def] of Object.entries(FG.enemies)) for (const m of [...def.moves, ...(def.enrage ? def.enrage.moves : [])]) {
    const text = FG.describeAbility(m, "enemy");
    assert.ok(text && !/undefined|NaN/.test(text), `${id}: ${m.name}: ${text}`);
  }
  for (const id of Object.keys(FG.NAMED_BUFFS)) assert.ok(!/undefined|NaN/.test(FG.buffLine(id, 2)), id);
});

test("Bolt Beetle: damage to it feeds Kragga's grudge", () => {
  const t = bossWave("alphaEasy", ["Knotanother", "DRLa", "Erlyn"]);
  const bull = t.enemies.find(e => e.boss), beetle = t.enemies.find(e => !e.boss), [knot, drla] = t.allies;
  bull.grudge = {}; beetle.hp = beetle.maxHp;
  FG.engine.dealDamage(t, drla, water(20), bull, {}); FG.engine.dealDamage(t, knot, water(200), beetle, {});
  assert.ok(bull.grudge[knot.id] > bull.grudge[drla.id]);
  bull.moveIndex = bull.moves.findIndex(m => m.name === "Stampede"); FG.planIntents(t);
  assert.strictEqual(bull.intent.targetIds.join(), knot.id, "the Stampede goes to whoever broke the Beetle");
});

test("Void Nova: 20% more per Void Spawn standing, and the board's warning says so", () => {
  const t = bossWave("alphaHard", ["Knotanother", "DRLa", "Erlyn"]);
  const nul = t.enemies.find(e => e.boss), ally = t.allies[2], nova = mv(nul, "Void Nova"), base = FG.calcDamage(nul, nova, ally).amount;
  assert.strictEqual(FG.expectedHit(t, nul, nova, ally).amount, Math.round(base * 1.4));
  t.enemies.filter(e => !e.boss).forEach(e => { e.alive = false; });
  assert.strictEqual(FG.expectedHit(t, nul, nova, ally).amount, base);
});

test("Eruption: the Venom on its target bursts at once", () => {
  const t = bossWave("desert", ["Knotanother", "DRLa", "Erlyn"]);
  const cobra = t.enemies.find(e => e.defId === "mirageCobra"), sahrak = t.enemies.find(e => e.boss), knot = t.allies[0];
  give(t, cobra, knot, mv(cobra, "Venom Spit")); assert.ok(knot.effects.some(e => e.type === "venom"));
  const hp = knot.hp; give(t, sahrak, knot, mv(sahrak, "Eruption"));
  assert.ok(knot.hp < hp && !knot.effects.some(e => e.type === "venom"), "burst and gone");
});

test("Chilled: Rime Shatter deals 50% more (not on top of Frozen); it ends when the Bat falls", () => {
  const t = bossWave("frost", ["Saffra", "DRLa", "Erlyn"]);
  const bat = t.enemies.find(e => !e.boss), ysolde = t.enemies.find(e => e.boss), [saffra, drla] = t.allies, shatter = mv(ysolde, "Rime Shatter");
  const base = FG.calcDamage(ysolde, shatter, saffra).amount;
  give(t, bat, saffra, mv(bat, "Icicle Dive"));
  assert.strictEqual(FG.expectedHit(t, ysolde, shatter, saffra).amount, Math.round(base * 1.5));
  give(t, ysolde, saffra, mv(ysolde, "Deep Freeze"));
  assert.strictEqual(FG.expectedHit(t, ysolde, shatter, saffra).amount, base * 2);
  fell(t, drla, bat);
  assert.ok(!saffra.effects.some(e => e.buffKey === "chilled") && FG.isFrozen(saffra), "the chill goes with the Bat, Ysolde's ice stays");
});

test("Spotted: Captain Thistle aims at the Spotted ally, 20% harder; it ends when the Archer falls", () => {
  const t = bossWave("briar", ["Knotanother", "DRLa", "Erlyn"]);
  const archer = t.enemies.find(e => e.defId === "briarArcher"), cap = t.enemies.find(e => e.boss), [knot, drla] = t.allies;
  t.dealtBy = { [drla.id]: 5000 }; cap.moveIndex = cap.moves.findIndex(m => m.name === "Deadeye Shot"); FG.planIntents(t);
  assert.strictEqual(cap.intent.targetIds.join(), drla.id, "his own pick: the best damage dealer");
  give(t, archer, knot, mv(archer, "Spotting Arrow")); FG.planIntents(t);
  assert.strictEqual(cap.intent.targetIds.join(), knot.id);
  const shot = mv(cap, "Deadeye Shot");
  assert.strictEqual(FG.expectedHit(t, cap, shot, knot).amount, Math.round(FG.calcDamage(cap, shot, knot).amount * 1.2));
  fell(t, drla, archer); FG.planIntents(t);
  assert.strictEqual(cap.intent.targetIds.join(), drla.id);
});

test("Vanity: a real damage buff that feeds Nine-Tail Blaze; it ends when the Wraith falls", () => {
  const t = bossWave("sakura", ["DRLa", "Saffra", "Erlyn"]);
  const wraith = t.enemies.find(e => !e.boss), fox = t.enemies.find(e => e.boss), drla = t.allies[0], blaze = mv(fox, "Nine-Tail Blaze");
  const out = FG.calcDamage(drla, water(100), fox).amount, taken = FG.expectedHit(t, fox, blaze, drla).amount;
  give(t, wraith, drla, mv(wraith, "Flattering Whisper"));
  assert.ok(FG.calcDamage(drla, water(100), fox).amount > out, "hits harder");
  assert.ok(Math.abs(FG.expectedHit(t, fox, blaze, drla).amount - taken * 1.25) <= 1, "and takes more from the Blaze");
  fell(t, drla, wraith);
  assert.ok(!drla.effects.some(e => e.buffKey === "vanity"));
});

test("Ember Imp: its fall gives Cindrax a Heat stack", () => {
  const t = bossWave("volcano", ["DRLa", "Knotanother", "Erlyn"]);
  const imp = t.enemies.find(e => !e.boss), wyrm = t.enemies.find(e => e.boss), before = FG.stacksOf(wyrm, "heat");
  fell(t, t.allies[0], imp);
  assert.strictEqual(FG.stacksOf(wyrm, "heat"), before + 1);
});

test("lookahead bot: clearing a wave is worth more than leaving its last enemy at 1 HP", () => {
  const s = FG.startBattle(["DRLa", "Jello", "Erlyn"].map(n => FG.characters.find(c => c.name === n)), FG.encounters.alphaEasy, 5);
  s.enemies.slice(1).forEach(e => { e.alive = false; e.hp = 0; });
  s.enemies[0].hp = 10;
  const cleared = FG.cloneState(s), left = FG.cloneState(s);
  left.enemies[0].hp = 1;
  FG.act(cleared, "basic", s.enemies[0].id);
  assert.equal(cleared.waveIndex, 1);
  cleared.allies.forEach((a, i) => { a.hp = left.allies[i].hp; a.energy = left.allies[i].energy; a.effects = []; });   // only the enemies differ
  cleared.sp = left.sp;
  left.allies.forEach(a => { a.effects = []; });
  assert.ok(FG.lookaheadWorth(s, cleared) > FG.lookaheadWorth(s, left) + 100);
});

test("lookahead bot: the party's lasting buffs and debuffs are worth something past its horizon", () => {
  const s = start(["Oarebt", "DRLa", "Knotanother"].map(char), FG.encounters.alphaHardHard, 3);
  const was = FG.lingering(s);
  FG.engine.applyEffect(s, s.allies[0], s.allies[1], { type: "statMod", stat: "atk", value: 0.35, duration: 4 });
  const buffed = FG.lingering(s);
  assert.ok(buffed > was, "an ATK buff on the damage dealer adds value");
  for (const stat of ["atk", "matk"]) FG.engine.applyEffect(s, s.allies[0], s.enemies[0], { type: "statMod", stat, value: -0.3, duration: 3 });
  assert.ok(FG.lingering(s) > buffed, "an ATK debuff on an enemy adds value (damage prevented)");
  const ids = new Set(s.allies.map(x => x.id));
  for (const u of s.allies.concat(s.enemies)) u.effects = u.effects.filter(e => !ids.has(e.sourceId));
  assert.strictEqual(FG.lingering(s), 0, "nothing of the party's in place: no value");
  const foe = s.enemies[0]; FG.engine.applyEffect(s, foe, foe, { type: "statMod", stat: "atk", value: 0.5, duration: 3 });
  FG.engine.applyEffect(s, foe, s.allies[2], { type: "statMod", stat: "def", value: -0.3, duration: 3 });
  assert.strictEqual(FG.lingering(s), 0, "enemy-applied effects are not the party's");
});

test("score tracking: lowest party HP, allies down, telegraphed heavy hits, exposed windows, wasted SP", () => {
  const s = start(["Knotanother", "DRLa", "Erlyn"].map(char), FG.encounters.alphaEasyHard, 4);
  let guard = 0;
  while (!s.result && guard++ < 800) { if (s.phase === "player") { const c = FG.autoChoose(s); FG.act(s, c.key, c.targetId); } else FG.stepEnemy(s); }
  const m = FG.scoreInputs(s);
  assert.ok(m.low > 0 && m.low < 1, "the party was hurt at some point");
  assert.ok(m.threats > 0, "Stampede and Thunderclap are telegraphed heavy hits");
  assert.ok(m.windows > 0, "Lower Horns opens a window");
  assert.ok(m.threatsOk <= m.threats && m.windowsUsed <= m.windows && m.spWasted <= m.spGained);
  assert.strictEqual(m.falls, s.events.filter(e => e.type === "down" && s.allies.some(a => a.id === e.targetId)).length);
  // SP: a basic attack at the cap banks nothing
  const t = start(["Knotanother", "DRLa", "Erlyn"].map(char), FG.encounters.alphaEasy, 1);
  t.sp = FG.maxSp(t); const was = t.track.spWasted;
  FG.act(t, "basic", FG.targetableEnemies(t)[0].id);
  assert.ok(t.track.spWasted > was, "SP past the cap is wasted");
});

test("Mlem: ult 150% MATK, Monsterized is Cosmic DMG +30%, Littering extends every debuff on the target", () => {
  const mlem = char("Mlem");
  assert.strictEqual(mlem.ultimate.power, 150);
  assert.ok(mlem.ultimate.description.includes("(150% MATK, Blast)"));
  assert.strictEqual(FG.NAMED_BUFFS.monsterized.effects.find(e => e.type === "damageDealt").value, 0.3);
  const s = start([char("Mlem"), char("Knotanother"), char("Jello")], FG.encounters.alphaEasy, 3);
  const foe = s.enemies[0];
  foe.effects.push({ type: "statMod", stat: "def", value: -0.2, turns: 2, buffKey: "x", name: "DEF Down", good: false, sourceId: "someoneElse" });
  FG.engine.applyEffect(s, s.allies[0], foe, { type: "extendDebuffs", turns: 1 });
  assert.strictEqual(foe.effects.find(e => e.buffKey === "x").turns, 3, "a debuff Mlem did not apply is extended too");
  assert.ok(mlem.moves.find(m => m.name === "Littering").description.includes("all debuffs on the target"));
});

test("Knot's counter waits until an enemy's whole action has finished", () => {
  const s = knotTurn(manual(knotTeam(), FG.encounters.cavern, 1));
  s.enemies.forEach(e => { e.hp = e.maxHp = 100000; });
  aim(s, sweep, "ally0");
  s.phase = "enemy"; s.activeEnemy = s.enemies[0]; s.rng = rng(0.99);
  const mark = s.events.length;
  FG.stepEnemy(s);
  const ev = s.events.slice(mark);
  const counter = ev.findIndex(e => e.type === "act" && e.name === "Counter");
  const lastHit = ev.map((e, i) => e.type === "damage" && s.allies.some(a => a.id === e.targetId) ? i : -1).reduce((a, b) => Math.max(a, b), -1);
  assert.ok(counter > lastHit, `counter (${counter}) comes after every hit of the sweep (${lastHit})`);
});

test("Mlem: Monsterized is gained once per action (not per enemy) and still has its full 2T afterwards", () => {
  const s = start([char("Mlem"), char("Knotanother"), char("Jello")], FG.encounters.alphaEasy, 3);
  const mlem = s.allies[0];
  s.active = 0; s.phase = "player"; s.current = mlem;
  mlem.energy = FG.ultCost(mlem);
  const mark = s.events.length;
  FG.act(s, "ultimate", "enemy1");                               // Matrix Breach corrupts all three
  const gained = s.events.slice(mark).filter(e => e.type === "effect" && e.name === "Monsterized");
  assert.strictEqual(gained.length, 1, "one Monsterized event for the whole action");
  assert.strictEqual(mlem.effects.find(e => e.buffKey === "monsterized").turns, 2, "2T right after gaining it");
});

test("Mlem: while [Monsterized] is up, each enemy he damages may lose 10% of its stronger attack stat for 3T", () => {
  const s = manual([char("Mlem"), char("DRLa"), char("Oarebt")], FG.encounters.cavern, 1), mlem = s.allies[0];
  s.enemies.forEach(e => { e.hp = e.maxHp = 100000; e.effects = []; });
  mlem.effects = mlem.effects.filter(e => e.buffKey !== "monsterized");
  s.rng = rng(0.01);
  FG.engine.dealDamage(s, mlem, { damageType: "physical", power: 10, target: "enemy" }, s.enemies[0]);
  assert.ok(!s.enemies[0].effects.some(e => e.type === "statMod"), "nothing without Monsterized");
  FG.engine.applyEffect(s, mlem, mlem, { type: "buff", id: "monsterized", duration: 2 });
  FG.engine.dealDamage(s, mlem, { damageType: "physical", power: 10, target: "enemy" }, s.enemies[1]);
  const d = s.enemies[1].effects.find(e => e.type === "statMod");
  const stronger = FG.currentStat(s.enemies[1], "matk") > FG.currentStat(s.enemies[1], "atk") ? "matk" : "atk";
  assert.ok(d && d.stat === stronger && d.value === -0.1 && d.turns === 3, "its stronger attack stat -10% for 3T");
  const mage = s.enemies[3] || s.enemies[0]; mage.effects = []; mage.stats = { ...mage.stats, atk: 10, matk: 500 }; mage.base = mage.base && { ...mage.base, atk: 10, matk: 500 };
  if (FG.currentStat(mage, "matk") > FG.currentStat(mage, "atk")) { s.rng = rng(0.01); FG.engine.dealDamage(s, mlem, { damageType: "physical", power: 10, target: "enemy" }, mage);
    assert.ok(mage.effects.some(e => e.type === "statMod" && e.stat === "matk"), "a caster loses MATK"); }
  s.rng = rng(0.99);   // the 70% roll fails
  FG.engine.dealDamage(s, mlem, { damageType: "physical", power: 10, target: "enemy" }, s.enemies[2]);
  assert.ok(!s.enemies[2].effects.some(e => e.type === "statMod"));
});

test("Mlem: Monsterized gained at wave start survives his first turn", () => {
  const s = start([char("Mlem"), char("Knotanother"), char("Jello")], FG.encounters.alphaEasy, 3);
  const mlem = s.allies[0];
  assert.strictEqual(mlem.effects.find(e => e.buffKey === "monsterized").turns, 2, "gained at the start");
  s.active = 0; s.phase = "player"; s.current = mlem;
  FG.act(s, "basic", "enemy0");                                  // his first turn
  assert.strictEqual(mlem.effects.find(e => e.buffKey === "monsterized").turns, 2, "his first turn did not use it up");
});

test("Self buffs keep their full duration after the action that applied them (Knot's Brawl & Brace stays 2T)", () => {
  const s = start([char("Knotanother"), char("Mlem"), char("Jello")], FG.encounters.alphaEasy, 3);
  const knot = s.allies[0];
  knot.effects = [];
  s.active = 0; s.phase = "player"; s.current = knot; s.sp = 5;
  FG.act(s, "move1", "enemy0");
  const braced = () => knot.effects.find(e => e.buffKey === "braced");
  assert.strictEqual(braced().turns, 2, "2T right after using it");
});

test("turn order preview counts buffs down: an expiring SPD buff already shifts later turns", () => {
  const s = start([char("Mlem"), char("Knotanother"), char("Jello")], FG.encounters.alphaEasy, 3);
  const mlem = s.allies[0];
  mlem.effects = [{ type: "statMod", stat: "spd", value: 5, turns: 1, buffKey: "x", name: "x", good: true }];   // huge SPD, expires after his turn
  FG.resetTimeline(s);
  assert.strictEqual(s.current, mlem);
  const real = [];
  const shown = FG.turnOrder(s, 14).list.filter(t => t.side === "ally").map(t => t.id);
  // play the real thing: each actor just uses its basic attack; compare the first 8 actors with the preview
  s.autoEnemies = true;
  for (let i = 0; i < 6 && s.phase === "player"; i++) {
    real.push(s.current.id);
    FG.act(s, "basic", "enemy0");
  }
  assert.strictEqual(JSON.stringify(shown.slice(0, real.length)), JSON.stringify(real), "preview matches what actually happened");
});

test("Knot does not counter while he is asleep", () => {
  const s = manual(knotTeam(), FG.encounters.cavern, 1);
  const knot = s.allies[0], foe = s.enemies[0];
  knot.effects = []; foe.hp = foe.maxHp = 100000; s.rng = rng(0.99);
  const hit = () => { aim(s, smack, "ally0"); s.phase = "enemy"; s.activeEnemy = foe; foe.hp = foe.maxHp; knot.hp = knot.maxHp; const m = s.events.length; FG.stepEnemy(s); return s.events.slice(m).filter(e => e.type === "act" && e.counter).length; };
  assert.strictEqual(hit(), 1, "awake: counters");
  knot.effects.push({ type: "sleep", turns: 1, buffKey: "asleep", name: "Asleep", good: false });
  assert.strictEqual(hit(), 0, "asleep: no counter");
});

test("Asleep: a hit wakes the sleeper after the attack (no counter from that hit); Burn does not wake it", () => {
  const s = manual(knotTeam(), FG.encounters.cavern, 1);
  const knot = s.allies[0], foe = s.enemies[0];
  knot.effects = []; foe.hp = foe.maxHp = 100000; s.rng = rng(0.99);
  const hit = () => { aim(s, smack, "ally0"); s.phase = "enemy"; s.activeEnemy = foe; foe.hp = foe.maxHp; knot.hp = knot.maxHp; const m = s.events.length; FG.stepEnemy(s); return s.events.slice(m); };
  FG.engine.applyEffect(s, foe, knot, { type: "buff", id: "asleep", duration: 2 });
  let ev = hit();
  assert.strictEqual(ev.filter(e => e.type === "act" && e.counter).length, 0, "the waking hit draws no counter");
  assert.ok(!knot.effects.some(e => e.type === "sleep"), "woke up");
  assert.ok(ev.some(e => e.type === "effect" && e.label === "Wakes up" && e.targetId === knot.id));
  ev = hit();
  assert.strictEqual(ev.filter(e => e.type === "act" && e.counter).length, 1, "awake again: counters");
  FG.engine.applyEffect(s, foe, knot, { type: "buff", id: "asleep", duration: 2 });
  knot.hp = knot.maxHp;
  FG.engine.dealDamage(s, foe, { name: "Burn", damageType: "magic", element: "Fire", power: 10, target: "enemy" }, knot, { dot: true });
  assert.ok(knot.effects.some(e => e.type === "sleep"), "Burn does not wake");
});

test("Asleep: Polar cannot dodge (no Riposte, [Waltz] kept), then wakes up", () => {
  const { s, po, e } = polarSetup(5);
  FG.engine.applyEffect(s, po, po, { type: "buff", id: "waltz" });
  FG.engine.applyEffect(s, e, po, { type: "buff", id: "asleep", duration: 2 });
  s.rng = rng(0.01);
  const hp = po.hp, ehp = e.hp, from = s.events.length;
  enemyAttack(s, e, po);
  assert.ok(po.hp < hp, "hit while asleep");
  assert.strictEqual(e.hp, ehp, "no Riposte");
  assert.ok(!s.events.slice(from).some(ev => ev.type === "dodge"));
  assert.ok(po.effects.some(x => x.buffKey === "waltz"), "Waltz not used");
  assert.ok(!po.effects.some(x => x.type === "sleep"), "woke up");
});

test("Asleep: DRLa makes no follow-up while asleep", () => {
  const s = start([char("DRLa"), char("Mlem"), char("Jello")], FG.encounters.alphaEasy, 3);
  const drla = s.allies[0], mlem = s.allies[1];
  s.enemies.forEach(x => { x.hp = x.maxHp = 100000; });
  const foe = FG.targetableEnemies(s)[0];
  drla.effects = [];
  FG.engine.applyEffect(s, drla, foe, { type: "buff", id: "marked", duration: 3 });
  drla.stack.count = 3;
  FG.engine.applyEffect(s, foe, drla, { type: "buff", id: "asleep", duration: 2 });
  const follow = () => s.events.filter(ev => ev.type === "act" && ev.name === "Wait For It").length;
  const n = follow();
  FG.engine.allyReaction(s, mlem, { name: "x" }, () => FG.engine.dealDamage(s, mlem, { name: "x", damageType: "physical", element: "None", power: 100, target: "enemy" }, foe, {}));
  assert.strictEqual(follow(), n, "asleep: no follow-up");
  drla.effects = drla.effects.filter(x => x.type !== "sleep");
  FG.engine.allyReaction(s, mlem, { name: "x" }, () => FG.engine.dealDamage(s, mlem, { name: "x", damageType: "physical", element: "None", power: 100, target: "enemy" }, foe, {}));
  assert.strictEqual(follow(), n + 1, "awake: follows up");
});

const oarebtTeam = () => [char("Oarebt"), char("Knotanother"), char("Mlem")];
const oarebtTurn = () => {
  const s = start(oarebtTeam(), FG.encounters.alphaEasy, 3);
  s.enemies.forEach(e => { e.hp = e.maxHp = 100000; });
  s.allies.forEach(a => { a.effects = []; });
  s.allies.forEach(u => { u.stats.spd = 100; u.dist = FG.BATTLE.turnDistance; }); s.allies[0].dist = 0; s.enemies.forEach(u => { u.stats.spd = 100; u.dist = FG.BATTLE.turnDistance; });   // Oarebt is up; everyone else has a full distance to run
  s.phase = "player"; s.active = 0; s.current = s.allies[0]; s.sp = 3;
  return s;
};

test("Oarebt: kit numbers (costs, Pep Talk 35% for 4T, ultimate +3 SP at 80 energy) match the data and the text", () => {
  const o = FG.getKit(char("Oarebt"));
  assert.strictEqual(o.basic.spGain, 1);
  assert.ok(o.basic.description.includes("(25% MATK, Single) Light Magic"));
  assert.strictEqual(o.moves[0].cost, 1); assert.ok(!o.moves[0].spGain);
  assert.strictEqual(o.moves[1].cost, 1);
  assert.ok(o.moves[1].description.includes("ATK +35% for 4T and MATK +35% for 4T"));
  assert.strictEqual(o.ultimate.energyCost, 80); assert.strictEqual(o.ultimate.spGain, 3);
  assert.ok(o.ultimate.description.includes("Regenerates 3 skill points"));
  const pas = char("Oarebt").passive;
  assert.ok(pas.description.includes(`increased by ${pas.maxSpBonus}`) && pas.description.includes(`gains ${pas.energy} energy`));
});

test("Oarebt: Pep Talk gives ATK and MATK +35% for 4T on the target ally and costs 1 SP", () => {
  const s = oarebtTurn(), knot = s.allies[1], sp = s.sp;
  FG.act(s, "move1", "ally1");
  assert.strictEqual(s.sp, sp - 1);
  const mods = knot.effects.filter(e => e.type === "statMod");
  assert.deepStrictEqual(mods.map(e => e.stat).sort(), ["atk", "matk"]);
  assert.ok(mods.every(e => e.value === 0.35 && e.turns === 4));
});

test("skill points: the cap is 6, and 7 while Oarebt is alive (it drops back when she falls)", () => {
  const s = start([char("Knotanother"), char("Mlem"), char("Jello")], FG.encounters.alphaEasy, 3);
  assert.strictEqual(FG.maxSp(s), 6);
  const t = oarebtTurn();
  assert.strictEqual(FG.maxSp(t), 7);
  t.sp = 7;
  FG.act(t, "basic", "enemy0");
  assert.strictEqual(t.sp, 7, "basic cannot go over 7");
  t.allies[0].hp = 1; t.allies[0].alive = true;
  t.phase = "enemy"; t.activeEnemy = t.enemies[0];
  t.enemies[0].moves = [{ name: "Smack", damageType: "physical", power: 500, target: "enemy" }]; t.enemies[0].moveIndex = 0;
  t.enemies[0].intent = { move: t.enemies[0].moves[0], targetIds: ["ally0"] };
  FG.stepEnemy(t);
  assert.ok(!t.allies[0].alive);
  assert.ok(t.sp <= 6 && FG.maxSp(t) === 6, "the pool is cut to the new cap");
});

test("Oarebt: Baton Pass passes the baton under [Fired Up], and her next turn slips in before the enemies", () => {
  const s = oarebtTurn(), oarebt = s.allies[0], mlem = s.allies[2], foe = s.enemies[0];
  assert.throws(() => FG.act(s, "move0", "ally0"), "cannot target herself");
  const sp = s.sp, count = s.actionCount;
  FG.act(s, "move0", "ally2");
  assert.strictEqual(s.sp, sp - 1, "costs 1 SP");
  assert.strictEqual(s.actionCount, count + 1, "Baton Pass itself is an action");
  assert.strictEqual(s.current, mlem, "Mlem acts next");
  const fired = mlem.effects.filter(e => e.buffKey === "firedUp");
  assert.deepStrictEqual(fired.map(e => e.type).sort(), ["freeAction", "ignoreDef", "skillDiscount"]);
  assert.ok(fired.every(e => e.turns === 1));
  // 15% of DEF / MDEF is ignored
  const plain = FG.calcDamage({ ...mlem, effects: [] }, { damageType: "magic", power: 100, target: "enemy" }, foe).amount;
  const boosted = FG.calcDamage(mlem, { damageType: "magic", power: 100, target: "enemy" }, foe).amount;
  assert.ok(boosted > plain, `ignores DEF (${boosted} vs ${plain})`);
  // the next damaging skill costs 1 SP less (Littering: 1 SP -> free); a basic is unchanged
  const acts = FG.getActions(s);
  assert.strictEqual(acts.find(a => a.key === "move1").cost, 0, "Littering is free");
  assert.strictEqual(acts.find(a => a.key === "move0").cost, 2, "Zero-Day does no damage, so no discount");
  const sp2 = s.sp;
  FG.act(s, "move1", "enemy0");
  assert.strictEqual(s.sp, sp2, "no SP spent");
  assert.strictEqual(s.actionCount, count + 1, "the passed turn does not count as an action");
  assert.ok(!mlem.effects.some(e => e.buffKey === "firedUp"), "[Fired Up] lasts that one turn");
  assert.strictEqual(s.current, oarebt, "Oarebt acts again before any enemy");
  assert.strictEqual(s.phase, "player");
});

test("Oarebt: a moved turn cannot be moved again, and nothing is moved when an enemy is due right now", () => {
  const s = oarebtTurn(), oarebt = s.allies[0];
  s.sp = 6;
  FG.act(s, "move0", "ally2");
  const fastDist = oarebt.dist;
  assert.ok(fastDist < FG.BATTLE.turnDistance, "her turn was moved up");
  FG.act(s, "basic", "enemy0");                      // Mlem's passed turn
  assert.strictEqual(s.current, oarebt);
  FG.act(s, "move0", "ally1");                       // Baton Pass on her moved turn: Knot goes, she does not jump the queue again
  assert.strictEqual(s.current, s.allies[1]);
  assert.strictEqual(oarebt.dist, FG.BATTLE.turnDistance, "no second jump");
  // an enemy that is due right now: nothing to slip in front of
  const t = oarebtTurn();
  t.enemies[0].dist = 0;
  FG.act(t, "move0", "ally2");
  assert.strictEqual(t.allies[0].dist, FG.BATTLE.turnDistance, "the move failed");
  assert.strictEqual(t.current, t.allies[2], "the passed ally still acts next");
});

test("Oarebt: Rallying Cheer gives every ally SPD +10% and Weakness DMG x1.7 for 2T on their own turns, and recovers 3 SP", () => {
  const s = oarebtTurn(), foe = s.enemies[0];
  s.allies[0].energy = FG.ultCost(s.allies[0]);
  foe.weaknesses = ["Cosmic"];
  const weakBefore = FG.calcDamage(s.allies[2], { damageType: "magic", power: 100, element: "Cosmic", target: "enemy" }, foe).amount;
  s.sp = 2;
  FG.act(s, "ultimate");
  assert.strictEqual(s.sp, 5, "recovers 3 SP");
  for (const a of s.allies) {
    const cheer = a.effects.filter(e => e.buffKey === "rallyingCheer");
    assert.strictEqual(cheer.length, 2, `${a.name} has both parts`);
    assert.ok(cheer.every(e => e.turns === 2), `${a.name}: 2T`);
  }
  assert.ok(Math.abs(FG.currentStat(s.allies[2], "spd") / s.allies[2].stats.spd - 1.1) < 1e-9);
  const weakAfter = FG.calcDamage(s.allies[2], { damageType: "magic", power: 100, element: "Cosmic", target: "enemy" }, foe).amount;
  assert.ok(Math.abs(weakAfter / weakBefore - 1.7 / 1.5) < 0.02, `weakness x1.7 instead of x1.5 (${weakAfter} vs ${weakBefore})`);
});

test("Oarebt: Cheerleader gives her 5 energy when an ally carrying her buff deals damage (once per action), and not otherwise", () => {
  const s = oarebtTurn(), oarebt = s.allies[0];
  s.autoEnemies = false;
  s.allies[1].dist = 0;                              // Knot is due right after her
  FG.act(s, "move1", "ally1");                       // Pep Talk on Knot
  assert.strictEqual(s.current, s.allies[1]);
  const e0 = oarebt.energy;
  s.allies[2].dist = 0;                              // Mlem is due after Knot
  FG.act(s, "basic", "enemy0");                      // Knot (buffed) attacks
  assert.strictEqual(oarebt.energy, e0 + 5, "+5 energy");
  assert.strictEqual(s.current, s.allies[2]);
  const e1 = oarebt.energy;
  FG.act(s, "basic", "enemy0");                      // Mlem has none of her buffs
  assert.strictEqual(oarebt.energy, e1, "no energy");
});

const drlaTurn = () => {
  const s = start([PRISTINE_DRLA, char("Knotanother"), char("Mlem")], FG.encounters.alphaEasy, 3);
  s.enemies.forEach(e => { e.hp = e.maxHp = 100000; e.stats.def = 80; });
  s.allies.forEach(a => { a.effects = []; });
  s.allies.forEach(u => { u.stats.spd = 100; u.dist = FG.BATTLE.turnDistance; }); s.allies[0].dist = 0; s.enemies.forEach(u => { u.stats.spd = 100; u.dist = FG.BATTLE.turnDistance; });
  s.phase = "player"; s.active = 0; s.current = s.allies[0]; s.sp = 4; s.autoEnemies = false;
  return s;
};

test("DRLa: starts with 1 Tidal Charge, the ultimate sets it to 3", () => {
  const s = drlaTurn(), d = s.allies[0];
  assert.strictEqual(d.stack.count, 1);
  d.energy = 100;
  FG.act(s, "ultimate", "enemy0");
  assert.strictEqual(d.stack.count, 3);
});

test("DRLa: Eyes on You marks one enemy (DEF -30%) and re-marking moves the mark", () => {
  const s = drlaTurn(), d = s.allies[0];
  const marked = e => e.effects.some(x => x.buffKey === "marked");
  FG.act(s, "move0", "enemy0");
  assert.ok(marked(s.enemies[0]));
  d.dist = 0;
  FG.act(s, "move0", "enemy1");
  assert.ok(marked(s.enemies[1]) && !marked(s.enemies[0]), "mark moved");
});

test("DRLa: Wait For It follows up once per ally action on the Marked enemy, costs 1 stack, +8 energy, never from his own actions", () => {
  const s = drlaTurn(), d = s.allies[0];
  d.stack.count = 3;
  FG.act(s, "move0", "enemy0");                      // his own hit: no follow-up
  assert.strictEqual(d.stack.count, 3);
  s.active = 1; s.current = s.allies[1];              // hand the turn to Knot
  const e0 = d.energy, hp0 = s.enemies[0].hp;
  FG.act(s, "basic", "enemy0");                      // the next ally hits the marked enemy
  assert.strictEqual(d.stack.count, 2);
  assert.strictEqual(d.energy, e0 + 8);
  assert.ok(s.enemies[0].hp < hp0);
  const c = d.stack.count;
  FG.act(s, "basic", "enemy1");                      // someone else's target: nothing
  assert.strictEqual(d.stack.count, c);
});

test("DRLa: Knot's counter is an ally action, so DRLa follows it up when the countered enemy is Marked", () => {
  const s = drlaTurn(), d = s.allies[0], knot = s.allies[1];
  d.stack.count = 3;
  FG.act(s, "move0", "enemy0");                      // mark enemy0
  knot.effects = []; aim(s, smack, "ally1");
  s.phase = "enemy"; s.activeEnemy = s.enemies[0]; s.rng = rng(0.99);
  const mark = s.events.length;
  FG.stepEnemy(s);
  const acts = s.events.slice(mark).filter(e => e.type === "act").map(e => e.name);
  assert.ok(acts.includes("Counter"), "Knot countered");
  assert.ok(acts.indexOf("Wait For It") > acts.indexOf("Counter"), "DRLa followed the counter up");
  assert.strictEqual(d.stack.count, 2);
  // the counter on an enemy that is not Marked: nothing
  s.phase = "enemy"; s.activeEnemy = s.enemies[1]; aim(s, smack, "ally1");
  FG.stepEnemy(s);
  assert.strictEqual(d.stack.count, 2);
});

test("DRLa: no follow-up without stacks, and none when the action kills the Marked enemy", () => {
  let s = drlaTurn(), d = s.allies[0];
  d.stack.count = 0;
  FG.act(s, "move0", "enemy0");
  s.active = 1; s.current = s.allies[1];
  FG.act(s, "basic", "enemy0");
  assert.strictEqual(d.stack.count, 0);
  s = drlaTurn(); d = s.allies[0]; d.stack.count = 3;
  FG.act(s, "move0", "enemy0");
  s.enemies[0].hp = 1; s.active = 1; s.current = s.allies[1];
  FG.act(s, "basic", "enemy0");
  assert.strictEqual(d.stack.count, 3, "target died first");
});

test("DRLa: each wave starts with Marked on a random enemy, or on the boss when there is one", () => {
  const marked = e => e.effects.some(x => x.buffKey === "marked");
  let s = FG.startBattle([PRISTINE_DRLA, char("Knotanother"), char("Mlem")], FG.encounters.alphaEasy, 5, { autoEnemies: false });
  assert.strictEqual(s.enemies.filter(marked).length, 1);
  s = FG.startBattle([PRISTINE_DRLA, char("Knotanother"), char("Mlem")], { name: "t", waves: [["voidSpawn", "voidTitan", "voidSpawn"]] }, 7, { autoEnemies: false });
  assert.ok(marked(s.enemies.find(e => e.boss)) && s.enemies.filter(marked).length === 1);
});

test("Mlem passive: the wave-start implant goes on the boss when there is one", () => {
  const s = FG.startBattle([char("Mlem"), char("Jello"), standIn()], { name: "t", waves: [["voidSpawn", "voidTitan", "voidSpawn"]] }, 9, { autoEnemies: false });
  const hasImplant = e => e.effects.some(x => x.type === "implant");
  assert.ok(hasImplant(s.enemies.find(e => e.boss)) && s.enemies.filter(hasImplant).length === 1);
});

test("DRLa: the ultimate marks only the main target, not the neighbours", () => {
  const s = drlaTurn(), d = s.allies[0];
  d.energy = 100;
  FG.act(s, "ultimate", "enemy1");
  const marked = s.enemies.map(e => e.effects.some(x => x.buffKey === "marked"));
  assert.strictEqual(JSON.stringify(marked), "[false,true,false]");
});

test("Oarebt's [Fluffy Companion]: gained after any action unless already up, makes her next action free, no loop, no buff slot", () => {
  const s = oarebtTurn(), o = s.allies[0], baton = o.kit.moves[0], pep = o.kit.moves[1];
  const again = () => { o.dist = 0; s.active = 0; s.current = o; s.phase = "player"; s.sp = 4; };
  const has = () => o.effects.some(e => e.buffKey === "fluffyCompanion");
  assert.ok(!has()); assert.strictEqual(FG.abilityCost(o, pep), 1);
  s.sp = 4; FG.act(s, "move1", "ally1");                                  // Pep Talk: pays 1, then gains Fluffy Companion
  assert.strictEqual(s.sp, 3); assert.ok(has(), "gained after the action");
  assert.ok(!FG.buffList(o).some(b => b.key === "fluffyCompanion"), "takes no buff slot");
  again();
  assert.strictEqual(FG.abilityCost(o, baton), 0); assert.strictEqual(FG.abilityCost(o, pep), 0);
  FG.act(s, "move1", "ally1");                                           // free, and it was up: not gained again
  assert.strictEqual(s.sp, 4, "free"); assert.ok(!has(), "used up, not regained");
  again();
  FG.act(s, "basic", "enemy0");                                          // any action gives it, a basic included
  assert.ok(has());
});

test("wording: generic buffs read 'STAT +20% for 3T' without parentheses, several to the same targets in one sentence, and are coloured", () => {
  const ab = { target: "ally", effects: [{ type: "statMod", stat: "atk", value: 0.2, duration: 3 }, { type: "statMod", stat: "matk", value: 0.2, duration: 3 }] };
  assert.strictEqual(FG.describeAbility(ab), "Grants ATK +20% for 3T and MATK +20% for 3T to one ally target.");
  const foe = { target: "enemy", effects: [{ type: "statMod", stat: "def", value: -0.2, duration: 2 }, { type: "damageTaken", value: 0.1, duration: 2 }] };
  assert.strictEqual(FG.describeAbility(foe, "enemy"), "Inflicts DEF -20% for 2T and DMG Taken +10% for 2T on one enemy target.");
  FG.escapeText = FG.escapeText || (x => String(x));   // (util.js is browser-only)
  const html = FG.richParts(FG.describeAbility(ab)).body;
  assert.ok(html.includes('<span class="bf-good">ATK +20%</span> for 3T') && html.includes('<span class="bf-good">MATK +20%</span> for 3T'));
  assert.ok(FG.richParts("Inflicts DEF -20% for 2T on x.").body.includes('<span class="bf-bad">DEF -20%</span> for 2T'));
  assert.ok(FG.richParts("Grants DMG Taken -10% for 2T to x.").body.includes('<span class="bf-good">DMG Taken -10%</span> for 2T'));
  assert.ok(!/\(/.test(char("Oarebt").moves[1].description), "no parentheses in Pep Talk");
});

test("lookahead player: a copied battle is independent and replays the same way; the smart player picks a legal move", () => {
  const s = start([char("Jello"), char("Oarebt"), char("Knotanother")], FG.encounters.alphaEasy, 5);
  const copy = FG.cloneState(s);
  const hp = s.enemies.map(e => e.hp), sp = s.sp;
  const m = FG.legalMoves(copy)[0];
  FG.act(copy, m.key, m.targetId);
  assert.deepStrictEqual(s.enemies.map(e => e.hp), hp, "the original is untouched");
  assert.strictEqual(s.sp, sp);
  assert.ok(copy.actionCount > s.actionCount);
  const again = FG.cloneState(s);
  FG.act(again, m.key, m.targetId);
  assert.deepStrictEqual(again.enemies.map(e => e.hp), copy.enemies.map(e => e.hp), "same random numbers, same result");
  const pick = FG.smartChoose(s);
  assert.ok(FG.legalMoves(s).some(x => x.key === pick.key && x.targetId === pick.targetId));
});

test("lab: the stand-in boss never stays in FG.enemies; a fight reports metrics and the summary has a margin of error", () => {
  const before = Object.keys(FG.enemies).join();
  const scenario = { team: ["Jello", "Oarebt", "Knotanother"], encounter: { boss: { hp: 800, weaknesses: ["Light"] } } };
  const r = FG.labFight(scenario, 3);
  assert.strictEqual(Object.keys(FG.enemies).join(), before);
  assert.ok(r.actions > 0 && r.time > 0 && r.used["Baton Pass"] !== undefined || r.actions > 0);
  assert.ok(Object.keys(r.damage).length > 0, "damage is credited to the allies who dealt it");
  const sum = FG.labRun(scenario, 6);
  assert.ok(sum.fights === 6 && sum.winRate >= 0 && sum.actions > 0 && sum.actionsCI >= 0);
  assert.throws(() => FG.labFight({ team: ["Nobody"], encounter: "alphaEasy" }, 1), /Unknown character/);
});

test("relics: only enabled ones are offered; effects last the whole fight, start SP and energy apply, texts are generated", () => {
  assert.strictEqual(FG.relicList().length, 0, "the example relics are turned off");
  FG.relics.testRelic = { name: "Test", enabled: true, startSp: 1, startEnergy: 50, effects: [{ type: "damageDealt", value: 0.1 }, { type: "statMod", stat: "spd", value: 0.05 }] };
  try {
    assert.ok(FG.relicList().some(r => r.id === "testRelic"));
    const without = start([char("Jello"), char("Mlem"), char("Knotanother")], FG.encounters.alphaEasy, 4);
    const s = FG.startBattle([char("Jello"), char("Mlem"), char("Knotanother")], FG.encounters.alphaEasy, 4, { relic: "testRelic" });
    assert.strictEqual(s.sp, without.sp + 1);
    for (const a of s.allies) {
      assert.ok(a.effects.some(e => e.type === "damageDealt" && e.turns === Infinity));
      assert.ok(a.energy > 0 && a.energy <= FG.ultCost(a));
    }
    FG.act(s, "basic", s.enemies[0].id);
    assert.ok(s.allies.every(a => a.effects.some(e => e.type === "damageDealt")), "still there after a turn");
    assert.strictEqual(FG.describeRelic(FG.relics.testRelic), "Whole party: DMG +10%, SPD +5%. Starts the fight with +1 skill point. Every ally starts with 50% of their ultimate charged.");
    assert.strictEqual(FG.relicText({ description: "Hand written", effects: [] }), "Hand written");
    FG.startBattle([char("Jello"), char("Mlem"), char("Knotanother")], FG.encounters.alphaEasy, 4, { relic: "doesNotExist" });   // unknown id: ignored
  } finally { delete FG.relics.testRelic; }
});

test("a Shield has no turn limit: it lasts until damage breaks it", () => {
  const s = manual([standIn(), standIn(), standIn()], FG.encounters.cavern, 1), a = s.allies[0];
  FG.engine.applyEffect(s, a, a, { type: "shield", power: 100, scale: "def" });
  const v = FG.shieldTotal(a);
  for (let i = 0; i < 6; i++) { s.phase = "player"; s.active = 0; s.current = a; s.sp = 5; FG.act(s, "basic", FG.targetableEnemies(s)[0].id); }
  assert.strictEqual(FG.shieldTotal(a) > 0 || v === 0, true, "still there after many turns (unless hit)");
  assert.ok(a.effects.find(e => e.type === "shield").turns === Infinity);
});

test("scoreboard support credit: shields soaked go to their giver, buffs and debuffs credit the extra damage to their source", () => {
  const s = manual([char("Soloko"), char("DRLa"), char("Oarebt")], FG.encounters.cavern, 1), [so, dr, oa] = s.allies, foe = s.enemies[0];
  foe.hp = foe.maxHp = 100000; dr.hp = dr.maxHp = 1000000;
  FG.engine.applyEffect(s, so, dr, { type: "shield", power: 80, scale: "def" });
  const sh = FG.shieldTotal(dr);
  FG.engine.dealDamage(s, foe, { power: 100, damageType: "physical", element: foe.element }, dr, { mult: 1000 });
  const base = FG.calcDamage(dr, { power: 100, damageType: "physical", element: dr.element }, foe).amount;
  FG.engine.applyEffect(s, oa, dr, { type: "statMod", stat: "atk", value: 0.5, duration: 3 });
  const boosted = FG.calcDamage(dr, { power: 100, damageType: "physical", element: dr.element }, foe).amount;
  FG.engine.dealDamage(s, dr, { power: 100, damageType: "physical", element: dr.element }, foe);
  const st = FG.battleStats(s), row = id => st.list.find(r => r.id === id);
  assert.strictEqual(row(so.id).shielded, sh, "Soloko's shield soaked its whole value");
  assert.ok(boosted > base && row(oa.id).boosted === boosted - base, `Oarebt credited ${row(oa.id).boosted}, expected ${boosted - base}`);
  assert.strictEqual(row(dr.id).boosted, 0, "nobody is credited for their own buffs");
});

const solokoGame = () => { const s = manual([char("Soloko"), char("Jello"), char("Mlem")], FG.encounters.cavern, 1); s.enemies.forEach(e => { e.hp = e.maxHp = 100000; }); s.allies[0].stack.count = 0; s.active = 0; s.current = s.allies[0]; s.phase = "player"; return s; };
const enemyUses = (s, enemy, move, targetIds) => { enemy.moves = [move]; enemy.moveIndex = 0; enemy.intent = { move, targetIds }; s.phase = "enemy"; s.activeEnemy = enemy; FG.stepEnemy(s); };

test("Soloko: stats, DEF scaling, Chip In shields every ally from his DEF, Lariat gives DEF +30%", () => {
  const s = solokoGame(), so = s.allies[0], knot = FG.createAlly(char("Knotanother"), 1);
  for (const k of ["def", "mdef", "hp"]) assert.ok(so.stats[k] > knot.stats[k], `${k} above Knot`);
  assert.ok(so.stats.atk < knot.stats.atk);
  s.sp = 5; FG.act(s, "move1");
  const sh = Math.round(0.8 * FG.currentStat(so, "def"));
  assert.ok(s.allies.every(a => FG.shieldTotal(a) === sh), "every ally gets the same shield");
  assert.strictEqual(so.stack.count, 1, "+1 Lucky Seven per action");
});

test("Soloko's [Lucky Seven]: +3 each wave, +1 per SHIELDED ally an attack hits, +1 per action; at 7 Jackpot hits all and re-shields", () => {
  const fresh = manual([char("Soloko"), char("Jello"), char("Mlem")], FG.encounters.cavern, 1);
  assert.strictEqual(fresh.allies[0].stack.count, 3, "+3 at the start of the wave");
  assert.strictEqual(char("Soloko").ultimate.energyCost, 60);
  const s = solokoGame(), so = s.allies[0];
  s.rng = { next: () => 0.99 };                                         // no paralysis
  enemyUses(s, s.enemies[0], sweep, []);                                // hits 3 allies with no shields: nothing
  assert.strictEqual(so.stack.count, 0, "unshielded hits give nothing");
  s.phase = "player"; s.active = 0; s.current = so; s.sp = 5; FG.act(s, "move1");   // shields up: +1
  assert.strictEqual(so.stack.count, 1);
  for (const a of s.allies) a.effects.find(e => e.type === "shield").value = 1e6;
  enemyUses(s, s.enemies[0], sweep, []);                                // hits 3 shielded allies: +3
  assert.strictEqual(so.stack.count, 4, "+1 per shielded ally hit");
  const hp = s.enemies.map(e => e.hp);
  so.stack.count = 6;
  s.allies[1].effects.find(e => e.type === "shield").value = 1e6;
  enemyUses(s, s.enemies[1], smack, [s.allies[1].id]);                  // the shield soaks it all: still a stack, the 7th, paid out when that enemy's turn ends
  assert.strictEqual(so.stack.count, 0, "all spent");
  assert.ok(s.enemies.every((e, i) => e.hp < hp[i]), "Jackpot hit every enemy");
  assert.ok(s.allies.every(a => FG.shieldTotal(a) > 0), "and shielded every ally");
});

test("a Shield is its own state: no buff slot, never pushed out by a new buff, not in the buff list", () => {
  const s = solokoGame(), so = s.allies[0], jello = s.allies[1];
  s.sp = 5; FG.act(s, "move1");                                         // Chip In: every ally shielded
  assert.ok(FG.shieldTotal(jello) > 0 && !FG.buffList(jello).some(b => b.key === "shield"));
  for (let i = 0; i < FG.BATTLE.maxBuffs + 1; i++) FG.engine.applyEffect(s, so, jello, { type: "statMod", stat: ["atk", "def", "spd", "matk", "mdef", "atk"][i], value: 0.05 * (i + 1), duration: 3 });
  assert.ok(FG.shieldTotal(jello) > 0, "still shielded with every buff slot full");
  assert.strictEqual(FG.buffList(jello).length, FG.BATTLE.maxBuffs);
});

test("Soloko: an enemy that hits him may get Paralyzed 1T (SPD -10%, 40% to lose the turn)", () => {
  const s = solokoGame(), so = s.allies[0], foe = s.enemies[0];
  s.rng = { next: () => 0.01 };
  enemyUses(s, foe, smack, [so.id]);
  const p = foe.effects.filter(e => e.buffKey === "paralyzed");
  assert.ok(p.length && p.every(e => e.turns === 1), "Paralyzed for its next turn");
  assert.ok(FG.currentStat(foe, "spd") < foe.stats.spd);
  // its next turn: the 40% roll succeeds (0.01), so the turn is lost and Paralyzed ends
  for (const u of [...s.allies, ...s.enemies]) u.dist = 10000;
  foe.dist = 0; s.phase = "player"; s.active = 0; s.current = so;
  const mark = s.events.length;
  FG.act(s, "basic", s.enemies[1].id);                                  // Soloko acts, then the paralyzed foe is due
  assert.ok(s.events.slice(mark).some(e => e.type === "skip" && e.targetId === foe.id && e.reason === "paralyzed"), "lost its turn");
  assert.ok(!foe.effects.some(e => e.buffKey === "paralyzed"), "1T: gone after that turn");
});

test("Paralyzed is generic: an enemy move can give it to an ally, who may then lose a turn", () => {
  const s = manual([char("Mlem"), char("Jello"), char("DRLa")], FG.encounters.cavern, 1), mlem = s.allies[0], foe = s.enemies[0];
  const zap = { name: "Zap", damageType: "magic", power: 10, target: "enemy", effects: [{ type: "buff", id: "paralyzed", duration: 2 }] };
  s.rng = { next: () => 0.01 };
  enemyUses(s, foe, zap, [mlem.id]);
  assert.ok(mlem.effects.some(e => e.buffKey === "paralyzed"));
  for (const u of [...s.allies, ...s.enemies]) u.dist = 10000;
  mlem.dist = 0; s.phase = "enemy"; s.activeEnemy = foe; foe.moves = [{ name: "Wait", target: "self", effects: [] }]; foe.moveIndex = 0; foe.intent = null;
  const mark = s.events.length;
  FG.stepEnemy(s);
  assert.ok(s.events.slice(mark).some(e => e.type === "skip" && e.targetId === mlem.id && e.reason === "paralyzed"), "Mlem lost his turn");
});

test("Mlem's Scratch.exe hits 3x harder (60% ATK) on a target carrying an implanted weakness", () => {
  const s = manual([char("Mlem"), char("DRLa"), char("Knotanother")], FG.encounters.cavern, 1);
  const mlem = s.allies[0], foe = s.enemies[0], scratch = mlem.kit.basic;
  assert.strictEqual(scratch.name, "Scratch.exe");
  foe.effects = [];
  const plain = FG.calcDamage(mlem, scratch, foe).amount;
  foe.effects.push({ type: "implant", element: "Fire", turns: 2, buffKey: "implant", name: "Fire Weakness", good: false });   // an implant of another element still counts
  const boosted = FG.calcDamage(mlem, scratch, foe).amount;
  assert.ok(Math.abs(boosted - plain * 3) <= 2, `${plain} -> ${boosted}`);
  assert.ok(scratch.description.includes("(60% ATK, Single)"));
});

test("Erlyn: heals scale off his Max HP, Gentle Breeze cleanses a generic debuff, the Meadow regenerates, Healing Wind gives others energy", () => {
  const s = manual([char("Erlyn"), char("DRLa"), char("Knotanother")], FG.encounters.cavern, 1);
  const [erlyn, drla, knot] = s.allies;
  s.current = erlyn; s.active = 0; s.phase = "player"; s.sp = 5;
  drla.hp = 100; FG.addBuff(s, drla, { type: "statMod", stat: "def", value: -0.2 }, 3);
  FG.act(s, "move0", drla.id);
  assert.strictEqual(drla.hp, 100 + Math.round(0.12 * erlyn.maxHp), "12% of Erlyn's max HP");
  assert.ok(!drla.effects.some(e => e.type === "statMod" && !e.good), "DEF -20% cleansed");
  // the meadow: ONE buff on Erlyn (his turns); while it is up every ally takes 15% less damage and heals 3% of his max HP each of their turns
  const resBefore = FG.damageReduction(knot);
  s.current = erlyn; s.active = 0; s.phase = "player"; s.sp = 5;
  FG.act(s, "move1");
  assert.ok(erlyn.effects.some(e => e.key === "wildflowerMeadow" || e.name === "Wildflower Meadow"), "Erlyn holds it");
  assert.ok(!knot.effects.some(e => e.name === "Wildflower Meadow") && !drla.effects.some(e => e.name === "Wildflower Meadow"), "the others hold nothing");
  assert.ok(Math.abs(FG.damageReduction(knot) - resBefore - 0.15) < 1e-9, "DMG Res +15% for the party");
  const hpRun = (u, fn) => { u.hp = 500; fn(); return u.hp; };
  const healed = hpRun(knot, () => { s.current = knot; s.active = 2; s.phase = "player"; s.enemies.forEach(e => e.intent = null); s.autoEnemies = false; FG.act(s, "basic", s.enemies[0].id); });
  assert.ok(healed >= 500 + Math.round(0.03 * erlyn.maxHp), `Knot healed at the end of his own turn (${healed})`);
  const st = FG.battleStats(s), row = id => st.list.find(r => r.id === id);
  assert.strictEqual(row(knot.id).healed, 0, "the scoreboard credits the Meadow's heal on Knot's turn to Erlyn, not Knot");
  assert.ok(row(erlyn.id).healed > 0);
  assert.strictEqual(FG.partText({ type: "allyRegen", value: 0.03 }), "Every ally heals 3% of the giver's Max HP at the end of each of their turns");
  // Healing Wind: +30 energy to the others, not to Erlyn
  drla.energy = 0; erlyn.energy = FG.ultCost(erlyn);
  s.current = erlyn; s.active = 0; s.phase = "player";
  FG.act(s, "ultimate", erlyn.id);
  assert.strictEqual(drla.energy, 30); assert.strictEqual(erlyn.energy, 0);
});

test("turn order bar: every turn keeps its key while it waits, so the bar can slide it instead of redrawing it", () => {
  const s = manual([char("Erlyn"), char("Jello"), char("Knotanother")], FG.encounters.desert, 1);
  s.autoEnemies = true; while (s.phase === "enemy") FG.stepEnemy(s);
  const before = FG.turnOrder(s, 10).list.map(t => t.key);
  assert.strictEqual(new Set(before).size, before.length, "no two turns share a key");
  FG.act(s, "basic", s.enemies[0].id); while (s.phase === "enemy") FG.stepEnemy(s);
  const after = FG.turnOrder(s, 10).list.map(t => t.key);
  assert.ok(!after.includes(before[0]), "the turn just played is gone");
  const kept = before.slice(1).filter(k => after.includes(k));
  assert.ok(kept.length >= 5, "the waiting turns are still there under the same keys");
  assert.strictEqual(kept.join(), after.filter(k => kept.includes(k)).join(), "and in the same order");
});
test("turn order bar: after [Tailwind] it shows the free turns, then the turns the team still has before the enemies", () => {
  const s = manual([char("Erlyn"), char("Jello"), char("Knotanother")], FG.encounters.desert, 1);
  for (const u of s.allies) u.stats.spd = 130; for (const e of s.enemies) e.stats.spd = 90; FG.resetTimeline(s);
  s.autoEnemies = true; while (s.phase === "enemy") FG.stepEnemy(s);
  const erlyn = s.allies[0]; erlyn.tailGauge = 100; FG.engine.setCharge(s, erlyn, 100);
  FG.act(s, "basic", s.enemies[0].id);                      // the action fills nothing, but the gauge is full: Tailwind goes off
  const shown = FG.turnOrder(s, 8).list.map(t => t.id + (t.free ? "*" : ""));
  const real = [], c = FG.cloneState(s); c.autoEnemies = false;
  while (real.length < 8) { real.push(c.current.id + (c.current.keepDist !== undefined ? "*" : "")); if (c.phase === "player") FG.act(c, "basic", c.enemies.find(x => x.alive).id); else FG.stepEnemy(c); }
  assert.strictEqual(JSON.stringify(shown), JSON.stringify(real));
  assert.strictEqual(shown.slice(0, 5).join(" "), "ally0* ally1* ally2* ally1 ally2", "3 free turns, then Jello and Knot's own turns, still before the enemies");
});
test("Erlyn's [Tailwind]: fills from real healing, then every ally takes a free extra turn before the enemies; every time it fills", () => {
  const s = manual([char("Erlyn"), char("DRLa"), char("Knotanother")], FG.encounters.cavern, 1);
  const [erlyn, drla] = s.allies;
  s.current = erlyn; s.active = 0; s.phase = "player"; s.sp = 5;
  drla.hp = drla.maxHp; erlyn.stack.count = 99; erlyn.tailGauge = 99;
  FG.act(s, "move0", drla.id);   // DRLa is at full HP: no healing, no Tailwind
  assert.strictEqual(erlyn.stack.count, 99);
  // now a real heal fills it
  for (const a of s.allies) a.dist = FG.BATTLE.turnDistance;
  s.current = erlyn; s.active = 0; s.phase = "player"; drla.hp = 100;
  const before = s.actionCount;
  FG.act(s, "move0", drla.id);
  assert.strictEqual(erlyn.stack.count, 0, "spent");
  assert.strictEqual(s.actionCount, before + 1, "only Erlyn's own heal counted");
  const order = [];
  for (let i = 0; i < 3; i++) {
    assert.strictEqual(s.phase, "player", "an ally acts, not an enemy");
    const u = s.allies[s.active]; order.push(u.name);
    assert.ok(u.effects.some(e => e.type === "freeAction"), `${u.name}'s turn is free`);
    FG.act(s, "basic", s.enemies.find(e => e.alive).id);
  }
  assert.deepStrictEqual(order.sort(), ["DRLa", "Erlyn", "Knotanother"]);
  assert.strictEqual(s.actionCount, before + 1, "the three Tailwind turns do not count");
  // no limit per wave: a second full gauge goes off again
  erlyn.stack.count = 100; erlyn.tailGauge = 100;
  const n = s.events.filter(e => e.type === "act" && e.name === "Tailwind").length;
  FG.PASSIVES.tailwind.release(s, erlyn, erlyn.char.passive);
  assert.strictEqual(s.events.filter(e => e.type === "act" && e.name === "Tailwind").length, n + 1, "goes off again in the same wave");
});

test("DEF shred is one additive pool (DEF Down + ignore), DEF Up multiplies on its own; DMG Res is its own bucket", () => {
  const s = manual(jelloTeam(), FG.encounters.cavern, 1);
  const caster = s.allies[0], foe = s.enemies[0];
  foe.stats.def = 200; foe.effects = [];
  assert.strictEqual(FG.effectiveDefence(caster, foe, "def"), 200);
  foe.effects.push({ type: "statMod", stat: "def", value: -0.3 });
  caster.effects.push({ type: "ignoreDef", value: 0.2 });
  assert.strictEqual(FG.effectiveDefence(caster, foe, "def"), 100, "30% + 20% = half of it gone (not 0.7 x 0.8)");
  foe.effects.push({ type: "statMod", stat: "def", value: 0.5 });
  assert.strictEqual(FG.effectiveDefence(caster, foe, "def"), 150, "DEF Up scales the base: 200 x 1.5 x 0.5");
  foe.effects.push({ type: "statMod", stat: "def", value: -2 });
  assert.strictEqual(FG.effectiveDefence(caster, foe, "def"), Math.round(300 * (1 - FG.BATTLE.shredCap)), "shred stops at the cap (60%): 300 x 0.4");
  caster.effects = []; foe.effects = [{ type: "dmgReduction", value: 0.3 }, { type: "damageTaken", value: 0.2 }];
  assert.ok(Math.abs(FG.damageReduction(foe) - 0.3) < 1e-9);
  const hit = { name: "Hit", damageType: "magic", element: "Fire", power: 100, target: "enemy" };
  const full = (() => { const keep = foe.effects; foe.effects = []; const n = FG.calcDamage(caster, hit, foe).amount; foe.effects = keep; return n; })();
  assert.ok(Math.abs(FG.calcDamage(caster, hit, foe).amount - full * 1.2 * 0.7) <= 1, "DMG Res multiplies with vulnerability (x1.2 x0.7), it does not cancel it");
  foe.effects = [{ type: "dmgReduction", value: 0.6 }, { type: "dmgReduction", value: 0.6 }];
  assert.strictEqual(FG.damageReduction(foe), FG.BATTLE.reductionCap, "DMG Res stops at the cap");
  assert.strictEqual(FG.partText({ type: "dmgReduction", value: 0.15 }), "DMG Res +15%");
});

// ---- Godking ----
const gk = () => start([char("Godking"), standIn(), standIn()], FG.encounters.alphaEasy, 7);
const toGodking = s => { for (let i = 0; i < 60 && !(s.phase === "player" && s.allies[s.active].name === "Godking"); i++) {
  if (s.phase === "player") FG.act(s, "basic", FG.targetableEnemies(s)[0].id); else FG.stepEnemy(s); } return s.allies.find(a => a.name === "Godking"); };

test("Godking: Grave Touch inflicts Dread and heals him for 10% +6% per Dread of the damage", () => {
  const s = gk(), g = toGodking(s), foe = FG.targetableEnemies(s)[0];
  g.hp = 500; FG.engine.addStacks(s, foe, "dread", 2, g.id);
  const hp0 = g.hp, ev0 = s.events.length;
  FG.act(s, "basic", foe.id);
  const dmg = s.events.slice(ev0).find(e => e.type === "damage" && e.targetId === foe.id).amount;
  assert.strictEqual(g.hp - hp0, Math.round(dmg * (0.20 + 0.08 * 2)), "lifesteal counts the Dread there when it hits");
  assert.strictEqual(FG.stacksOf(foe, "dread"), 4, "Grave Touch adds 2");
});

test("Dread: while an enemy has any, its MATK is -30% and its MDEF -10% (once, not per stack); Black Mantle adds 1", () => {
  const s = gk(), g = toGodking(s), foe = FG.targetableEnemies(s)[0];
  const matk0 = FG.currentStat(foe, "matk"), mdef0 = FG.effectiveDefence(g, foe, "mdef");
  FG.engine.addStacks(s, foe, "dread", 1, g.id);
  assert.ok(Math.abs(FG.currentStat(foe, "matk") - matk0 * 0.7) < 1e-6);
  assert.ok(Math.abs(FG.effectiveDefence(g, foe, "mdef") - mdef0 * 0.9) < 1e-6);
  FG.engine.addStacks(s, foe, "dread", 5, g.id);
  assert.ok(Math.abs(FG.currentStat(foe, "matk") - matk0 * 0.7) < 1e-6, "more stacks do not lower it further");
  FG.engine.consumeStacks ? FG.engine.consumeStacks(s, foe, "dread") : foe.effects.splice(foe.effects.findIndex(e => e.id === "dread"), 1);
  assert.ok(Math.abs(FG.currentStat(foe, "matk") - matk0) < 1e-6, "gone with the stacks");
  const other = FG.targetableEnemies(s)[1] || foe; s.sp = 5;
  FG.act(s, "move0", other.id);
  assert.strictEqual(FG.stacksOf(other, "dread"), 1);
});

test("Godking: an enemy that hits him gains Dread", () => {
  const s = gk(), g = toGodking(s), foe = FG.targetableEnemies(s)[0];
  FG.engine.runHooks(s, "unitHit", g, foe, 50);
  assert.strictEqual(FG.stacksOf(foe, "dread"), 1);
});

test("Godking: skills cost a share of current HP (never lethal), and lower HP means more damage", () => {
  const s = gk(), g = toGodking(s), foe = FG.targetableEnemies(s)[0];
  s.sp = 5; g.hp = 1000;
  FG.act(s, "move0", foe.id);
  assert.strictEqual(g.hp, 920, "Black Mantle: 8% of current HP");
  toGodking(s); s.sp = 5;
  g.hp = 1; FG.act(s, "move0", foe.id); assert.strictEqual(g.hp, 1, "a cost never takes his last HP");
  const hit = { name: "t", damageType: "magic", power: 100, target: "enemy" };
  g.hp = g.maxHp; const full = FG.calcDamage(g, hit, foe).amount;
  g.hp = Math.round(g.maxHp * 0.25); const low = FG.calcDamage(g, hit, foe).amount;
  assert.ok(Math.abs(low / full - 1.6) < 0.03, `+60% at 25% HP (got ${(low / full).toFixed(2)})`);
});

test("Provoke: Black Mantle provokes ONE enemy for 3T; its single-target moves must target the provoker; its intent follows", () => {
  const s = gk(), g = toGodking(s); s.sp = 5;
  const [foe, ...others] = FG.targetableEnemies(s);
  FG.act(s, "move0", foe.id);
  const p = foe.effects.find(x => x.type === "provoke" && x.sourceId === g.id);
  assert.ok(p && p.turns === 3, "the target is provoked for 3T");
  for (const e of others) assert.ok(!e.effects.some(x => x.type === "provoke"), "only one enemy");
  if (foe.intent.move.target === "enemy") assert.strictEqual(JSON.stringify(foe.intent.targetIds), JSON.stringify([g.id]));
  assert.ok(FG.buffList(foe).some(b => b.name === "Provoke" && !b.good && b.icon === "provoke"));
});

test("Soul Rend: +35% MATK per Dread, then consumes it; lifesteal counts the Dread first", () => {
  const s = gk(), g = toGodking(s), foe = FG.targetableEnemies(s)[0];
  s.sp = 5; g.hp = 600; FG.engine.addStacks(s, foe, "dread", 5, g.id);
  const rend = g.kit.moves[1], plain = { ...rend, stackBonus: null };
  const ratio = FG.calcDamage(g, rend, foe).amount / FG.calcDamage(g, plain, foe).amount;
  assert.ok(Math.abs(ratio - 305 / 130) < 0.03, `305% vs 130% (got ${ratio.toFixed(2)})`);
  const ev0 = s.events.length;
  FG.act(s, "move1", foe.id);
  assert.strictEqual(FG.stacksOf(foe, "dread"), 0);
  const evs = s.events.slice(ev0), dmg = evs.find(e => e.type === "damage" && e.targetId === foe.id);
  assert.strictEqual(dmg.stacks, 5, "the hit knows how many stacks it tore out (for its effect)");
  const heal = evs.find(e => e.type === "heal" && e.targetId === g.id);
  assert.strictEqual(heal.amount, Math.round(dmg.amount * (0.20 + 0.08 * 5)));
});

test("Feast of Sorrows: Communion is up for its own hits and splits part of the lifesteal between the others", () => {
  const s = gk(), g = toGodking(s);
  g.energy = FG.ultCost(g); g.hp = g.maxHp;
  const others = s.allies.filter(a => a !== g); for (const a of others) a.hp = 100;
  const ev0 = s.events.length;
  FG.act(s, "ultimate");
  assert.ok(g.effects.some(e => e.buffKey === "communion"));
  const heals = s.events.slice(ev0).filter(e => e.type === "heal");
  assert.ok(others.every(a => heals.some(h => h.targetId === a.id && h.amount > 0)), "the others were healed");
  const toOthers = heals.filter(h => h.targetId !== g.id).reduce((n, h) => n + h.amount, 0);
  const dealt = s.events.slice(ev0).filter(e => e.type === "damage" && e.targetId.startsWith("enemy")).reduce((n, e) => n + e.amount, 0);
  assert.ok(toOthers <= Math.round(dealt * 0.6 * 0.8) + others.length, "split: together the others get 80% of his lifesteal, not 80% each");
  for (const e of FG.engine.living(s.enemies)) assert.ok(FG.stacksOf(e, "dread") >= 2);
});

// ---- Saffra ----
const saffraTeam = () => [char("Saffra"), char("Godking"), standIn()];
const toSaffra = s => { for (let i = 0; i < 60 && !(s.phase === "player" && s.allies[s.active].name === "Saffra"); i++) {
  if (s.phase === "player") FG.act(s, "basic", FG.targetableEnemies(s)[0].id); else FG.stepEnemy(s); } return s.allies.find(a => a.name === "Saffra"); };

test("Saffra: her ultimate fills only from Pyre (20 at wave start), not from energy, and needs 50 Pyre", () => {
  const s = manual(saffraTeam(), FG.encounters.alphaEasy, 7);
  const sa = s.allies.find(a => a.name === "Saffra");
  assert.ok(sa.energy >= 20, "wave start Pyre");
  const before = sa.energy;
  FG.engine.gainEnergy(sa, 50);
  assert.strictEqual(sa.energy, before, "energy gains do nothing");
  sa.energy = 40; s.active = s.allies.indexOf(sa); s.phase = "player";
  assert.strictEqual(FG.getActions(s).find(a => a.key === "ultimate").reason, "Not enough Pyre");
  sa.energy = 50;
  assert.ok(FG.getActions(s).find(a => a.key === "ultimate").usable);
});

test("Saffra: allies' HP loss gives Pyre (6 per 10% Max HP), double on the warded ally, at most 15 per action, +10 below 30%", () => {
  const s = manual(saffraTeam(), FG.encounters.alphaEasy, 7);
  const sa = s.allies.find(a => a.name === "Saffra"), g = s.allies.find(a => a.name === "Godking"), o = s.allies[2];
  const hurt = (u, share) => { s.actionCount += 1; FG.engine.dealDamage(s, s.enemies[0], { name: "T", damageType: "magic", element: "None", power: 1, target: "enemy" }, u, { fixed: Math.round(u.maxHp * share) }); };
  sa.energy = 0; hurt(o, 0.1); assert.strictEqual(sa.energy, 6);
  FG.engine.applyEffect(s, sa, g, { type: "buff", id: "pyreWard", duration: 3 });
  sa.energy = 0; hurt(g, 0.05); assert.strictEqual(sa.energy, 6, "double on the ward");
  sa.energy = 0; hurt(g, 0.5); assert.strictEqual(sa.energy, 15, "capped per action");
  sa.energy = 0; o.hp = Math.round(o.maxHp * 0.35); hurt(o, 0.1); assert.ok(sa.energy > 6, "+10 for dropping below 30%");
  sa.energy = 0; s.actionCount += 1; g.hp = g.maxHp; s.active = s.allies.indexOf(g); s.phase = "player"; s.sp = 5;
  FG.act(s, "move1", FG.targetableEnemies(s)[0].id);   // Soul Rend: HP paid counts (doubled on the ward)
  assert.ok(sa.energy > 0, "HP costs count");
});

test("Burn is generic and deals the inflicter's MATK in Fire at the start of the enemy's turn; Flare hits Burning targets harder", () => {
  const s = manual(saffraTeam(), FG.encounters.alphaEasy, 7);
  const sa = s.allies.find(a => a.name === "Saffra"), e = s.enemies[0];
  const flare = char("Saffra").moves[1];
  const cold = FG.calcDamage(sa, flare, e).amount;   // the same target before and after it burns
  FG.engine.applyEffect(s, sa, e, { type: "buff", id: "burn", duration: 2 });
  const burn = e.effects.find(x => x.type === "burn");
  assert.ok(burn && !burn.core, "generic");
  const hot = FG.calcDamage(sa, flare, e).amount;
  assert.ok(Math.abs(hot / cold - (flare.power + flare.bonusVs.power) / flare.power) < 0.05, "more power against Burn");
  const hp = e.hp; s.phase = "enemy"; s.activeEnemy = e; s.current = e;
  FG.stepEnemy(s);
  assert.ok(e.hp < hp, "burned at turn start");
});

test("Pyre Ward: an enemy hitting the warded ally takes Fire damage and is inflicted with Burn; Ashfall spends all Pyre and erupts Burns", () => {
  const s = manual(saffraTeam(), FG.encounters.alphaEasy, 7);
  const sa = s.allies.find(a => a.name === "Saffra"), g = s.allies.find(a => a.name === "Godking"), e = s.enemies[0];
  FG.engine.applyEffect(s, sa, g, { type: "buff", id: "pyreWard", duration: 3 });
  const hp = e.hp;
  FG.engine.dealDamage(s, e, { name: "T", damageType: "physical", element: "None", power: 1, target: "enemy" }, g, { fixed: 10 });
  assert.ok(e.hp < hp && e.effects.some(x => x.type === "burn"), "ward hit back and burned");
  FG.engine.applyEffect(s, sa, s.allies[2], { type: "buff", id: "pyreWard", duration: 3 });
  assert.ok(!g.effects.some(x => x.type === "pyreWard"), "one ward at a time");
  sa.energy = 100; s.active = s.allies.indexOf(sa); s.current = sa; s.phase = "player";
  e.hp = e.maxHp = 1e6;
  FG.act(s, "ultimate", e.id);
  assert.strictEqual(sa.energy, 0);
  assert.ok(!e.effects.some(x => x.type === "burn"), "Burn erupted");
  const one = FG.calcDamage(sa, char("Saffra").ultimate, e).amount;
  assert.ok(1e6 - e.hp > one * 1.5, "250% at 100 Pyre (Full)");
});

test("Ashfall: Split between every enemy below 100 Pyre, Full on every enemy at 100 (its own, lower power); Burns erupt on all of them", () => {
  const cast = pyre => {
    const s = manual(saffraTeam(), FG.encounters.alphaEasy, 7);
    const sa = s.allies.find(a => a.name === "Saffra"), foes = FG.engine.living(s.enemies);
    for (const e of foes) { e.hp = e.maxHp = 1e6; FG.engine.applyEffect(s, sa, e, { type: "buff", id: "burn", duration: 2 }); }
    sa.energy = pyre; s.active = s.allies.indexOf(sa); s.current = sa; s.phase = "player";
    FG.act(s, "ultimate");
    return { sa, foes, lost: foes.map(e => 1e6 - e.hp) };
  };
  const half = cast(99), full = cast(100);
  assert.ok(half.foes.length > 1, "a fight with several enemies");
  for (const r of [half, full]) assert.ok(r.foes.every(e => !e.effects.some(x => x.type === "burn")), "every Burn erupted");
  for (const r of [half, full]) assert.ok(r.lost.every(n => n > 0), "every enemy is hit");
  const burnOnly = cast(100).lost[0] - FG.calcDamage(full.sa, FG.pyreAbility(full.sa, char("Saffra").ultimate), full.foes[0]).amount;
  const hit = r => r.lost[0] - burnOnly;
  assert.ok(hit(full) > hit(half) * 1.2, `Full at 100 (${hit(full)}) beats the Split share at 99 (${hit(half)})`);
  assert.ok(hit(full) < hit(half) * half.foes.length, "but each enemy takes less than the whole Split total");
});

// ---- Polar ----
const polarTeam = () => [char("Polar"), standIn(), Object.assign({}, char("Erlyn"), { passive: null })];
const polarSetup = (flourish = 0) => {
  const s = manual(polarTeam(), FG.encounters.alphaEasy, 7);
  const po = s.allies.find(a => a.name === "Polar");
  po.stack.count = flourish;
  return { s, po, e: s.enemies[0] };
};
// make enemy `e` attack now with `move` aimed at `target` (single-target) or everyone (allEnemies)
const enemyAttack = (s, e, target, extra = {}) => {
  const move = { name: "Swipe", damageType: "physical", element: "None", power: 100, target: target ? "enemy" : "allEnemies", ...extra };
  e.moves = [move]; e.moveIndex = 0; e.intent = { move, targetIds: target ? [target.id] : [] };
  s.phase = "enemy"; s.activeEnemy = e; s.current = e;
  FG.stepEnemy(s);
};

test("Polar: dodge chance is 10% + 10% per [Flourish]; a dodge is no damage, +1 [Flourish], +10 energy and a Riposte", () => {
  let { s, po, e } = polarSetup(0);
  s.rng = rng(0.15);   // above 10%: hit
  let hp = po.hp; enemyAttack(s, e, po);
  assert.ok(po.hp < hp, "0 Flourish: 15 is not under 10");
  ({ s, po, e } = polarSetup(1));
  s.rng = rng(0.15); po.energy = 0;
  hp = po.hp; const ehp = e.hp, from = s.events.length;
  enemyAttack(s, e, po);
  assert.strictEqual(po.hp, hp, "dodged: no damage");
  assert.ok(s.events.slice(from).some(ev => ev.type === "dodge" && ev.targetId === po.id), "dodge event");
  assert.strictEqual(po.stack.count, 2, "+1 Flourish");
  assert.strictEqual(po.energy, 10, "10 energy and none for being hit");
  assert.ok(e.hp < ehp, "Riposte hit the attacker");
});

test("Polar: each hit costs 2 [Flourish]; after 2 hits in a row the next attack is dodged for sure", () => {
  const { s, po, e } = polarSetup(4);
  s.rng = rng(0.99);
  enemyAttack(s, e, po); assert.strictEqual(po.stack.count, 2);
  po.hp = po.maxHp; enemyAttack(s, e, po); assert.strictEqual(po.stack.count, 0);
  po.hp = po.maxHp; const hp = po.hp;
  enemyAttack(s, e, po);
  assert.strictEqual(po.hp, hp, "third attack dodged by the pity rule");
  assert.strictEqual(po.hitStreak, 0);
});

test("Polar: dodges area attacks at half chance, never heavy hits; at 5 [Flourish] the area hits that land deal 25% less; [Spotlight] adds 20% (70% max) and doubles the gain", () => {
  const ref = polarSetup(0), full = polarSetup(5);
  ref.s.rng = rng(0.99); full.s.rng = rng(0.99);
  const a = ref.po.hp, b = full.po.hp;
  enemyAttack(ref.s, ref.e, null); enemyAttack(full.s, full.e, null);
  const lostRef = a - ref.po.hp, lostFull = b - full.po.hp;
  assert.ok(Math.abs(lostFull / lostRef - 0.75) < 0.02, `${lostFull} vs ${lostRef}`);
  const { s, po, e } = polarSetup(1);
  FG.engine.applyEffect(s, po, po, { type: "buff", id: "spotlight", duration: 2 });
  assert.strictEqual(FG.PASSIVES.showoff.dodgeChance(s, po, {}, po.char.passive).chance, 40);
  po.stack.count = 5;
  assert.strictEqual(FG.PASSIVES.showoff.dodgeChance(s, po, {}, po.char.passive).chance, 70, "capped");
  assert.strictEqual(FG.PASSIVES.showoff.dodgeChance(s, po, { target: "allEnemies" }, po.char.passive).chance, 35, "area attacks: half the chance");
  po.hitStreak = 5;
  const heavy = FG.PASSIVES.showoff.dodgeChance(s, po, { target: "enemy", heavy: true }, po.char.passive);
  assert.ok(heavy.chance === 0 && !heavy.sure, "a telegraphed heavy hit cannot be dodged, not even by the pity rule");
  po.hitStreak = 0;
  po.stack.count = 1; s.rng = rng(0.15);
  enemyAttack(s, e, null);   // area attack: 15 < 40 / 2, dodged
  assert.strictEqual(po.stack.count, 3, "Spotlight: +2 per dodge");
});

test("Polar: Center Stage taunts and gives [Spotlight] and 1 [Flourish]; Trick Shot gives 1 [Flourish]", () => {
  const { s, po } = polarSetup(0);
  s.active = s.allies.indexOf(po); s.phase = "player"; s.sp = 3;
  FG.act(s, "move0", po.id);
  assert.ok(po.effects.some(x => x.type === "taunt") && po.effects.some(x => x.buffKey === "spotlight"));
  assert.strictEqual(po.stack.count, 1);
  s.active = s.allies.indexOf(po); s.phase = "player";
  FG.act(s, "basic", FG.targetableEnemies(s)[0].id);
  assert.strictEqual(po.stack.count, 2);
});

test("Polar: [Cut In] sends the next single-target attack on that ally to Polar (who can dodge it), then ends", () => {
  const { s, po, e } = polarSetup(0);
  const friend = s.allies[1];
  FG.engine.applyEffect(s, po, friend, { type: "buff", id: "cutIn", duration: 2 });
  s.rng = rng(0.99);
  const fh = friend.hp, ph = po.hp;
  enemyAttack(s, e, friend);
  assert.strictEqual(friend.hp, fh, "friend untouched");
  assert.ok(po.hp < ph, "Polar took it");
  assert.ok(!friend.effects.some(x => x.type === "cutIn"), "used up");
  enemyAttack(s, s.enemies[1] || e, friend);
  assert.ok(friend.hp < fh, "the next one lands on the friend");
});

test("Polar: Bullet Ballet fires 3 + [Flourish] shots (8 max) without spending it, then +2 [Flourish] and [Waltz] on every ally", () => {
  const shots = n => {
    const { s, po } = polarSetup(n);
    s.active = s.allies.indexOf(po); s.phase = "player"; po.energy = FG.ultCost(po);
    const from = s.events.length;
    FG.act(s, "ultimate", FG.targetableEnemies(s)[0].id);
    return { s, po, n: s.events.slice(from).filter(ev => ev.type === "damage" && ev.by === po.id).length };
  };
  assert.strictEqual(shots(0).n, 3);
  assert.strictEqual(shots(2).n, 5);
  const r = shots(5);
  assert.strictEqual(r.n, 8);
  assert.strictEqual(r.po.stack.count, 5, "capped at 5 after +2");
  assert.ok(r.s.allies.filter(a => a.alive).every(a => a.effects.some(x => x.buffKey === "waltz")));
  assert.strictEqual(shots(1).po.stack.count, 3, "+2 after the shots");
});

test("Bullet Ballet costs 120 energy", () => {
  const { po } = polarSetup(0);
  assert.strictEqual(FG.ultCost(po), 120);
});

test("[Waltz]: the next attack that would hit misses, then it is gone; it has no turn count (no Riposte: only Polar ripostes)", () => {
  const { s, po, e } = polarSetup(0);
  const friend = s.allies[1];
  FG.engine.applyEffect(s, po, friend, { type: "buff", id: "waltz" });
  const w = friend.effects.find(x => x.buffKey === "waltz");
  assert.strictEqual(w.turns, Infinity, "lasts until used");
  s.rng = rng(0.99);
  const fh = friend.hp, ehp = e.hp;
  enemyAttack(s, e, null);
  assert.strictEqual(friend.hp, fh, "dodged the area attack for sure");
  assert.ok(po.hp < po.maxHp, "Polar without Waltz at 0 Flourish was hit");
  assert.strictEqual(e.hp, ehp, "no riposte");
  assert.ok(!friend.effects.some(x => x.buffKey === "waltz"), "used up");
  enemyAttack(s, e, null);
  assert.ok(friend.hp < fh, "the next one lands");
});

test("[Waltz] on Polar: his own dodge roll comes first, Waltz is only spent when it would have hit", () => {
  const { s, po, e } = polarSetup(5);
  FG.engine.applyEffect(s, po, po, { type: "buff", id: "waltz" });
  s.rng = rng(0.01);   // his own roll succeeds
  const ph = po.hp;
  enemyAttack(s, e, po);
  assert.strictEqual(po.hp, ph);
  assert.ok(po.effects.some(x => x.buffKey === "waltz"), "Waltz kept: he dodged on his own");
  s.rng = rng(0.99);   // his own roll fails: Waltz saves him
  enemyAttack(s, e, po);
  assert.strictEqual(po.hp, ph);
  assert.ok(!po.effects.some(x => x.buffKey === "waltz"), "Waltz spent");
});

let failed = 0;
for (const [name, fn] of tests) {
  try { fn(); console.log("  ok  ", name); }
  catch (e) { failed++; console.log("  FAIL", name, "\n      ", e.message, process.env.TRACE ? e.stack : ""); }
}
console.log(failed ? `\n${failed} failed` : `\nall ${tests.length} passed`);
process.exit(failed ? 1 : 0);
