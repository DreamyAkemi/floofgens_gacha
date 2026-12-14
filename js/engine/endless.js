// Endless mode engine (docs/ENDLESS.md, numbers and items in data/endless.js). No DOM, so tests and the simulator use it too.
//
// A RUN is plain data (saved as JSON): the team, the round, the items owned, every ally's HP and energy, the seed.
// A ROUND is one battle from js/engine/battle.js with three extras, all switched on by `state.endless`:
//   - a queue: when an enemy falls, the next one drops into its spot (after the action that felled it);
//   - the bosses come last, and once every boss is down the round is won (the minions still standing flee);
//   - items: they work like passives (hooks), never as buffs.
// Normal fights have no `state.endless`, so none of this touches them.
(() => {
  const E = () => FG.ENDLESS;
  const ITEMS = () => FG.ENDLESS_ITEMS;
  const living = list => list.filter(u => u.alive);
  const charByName = name => FG.characters.find(c => c.name === name);
  const rngOf = run => { const r = FG.makeRng(run.rngState); return { r, save: () => { run.rngState = r.state(); } }; };

  // ---- the run ----

  const newRun = (team, seed = Math.floor(Math.random() * 1e9)) => {
    const run = {
      format: "floofquest-endless-run", version: 1, seed, rngState: seed >>> 0,
      team: team.map(c => c.name), round: 1, status: "fighting",   // fighting | picking | won | lost
      items: [],                                  // item ids in pick order (a stackable item can appear more than once)
      allies: team.map(() => ({ hp: null, energy: 0, alive: true, charge: null, effects: [] })),   // hp null = full; charge: a character's own resource
      sp: null, summons: [], actions: 0,   // actions: the action counter, which runs on across the rounds                      // the party's SP and the rats still riding allies (null = the normal start)
      offer: null, rerolled: false, phoenixUsed: false,
      decisions: [],                              // this round's choices so far [key, targetId], to resume a round mid-fight
      history: [],                                // one line per cleared round
      startedAt: new Date().toISOString(),
    };
    run.roundPlan = planRound(run);
    return run;
  };

  // What a round starts from (a Phoenix Feather burning mid-round must not change a replay of that round).
  const snapshot = run => JSON.parse(JSON.stringify({ items: run.items, allies: run.allies, sp: run.sp, summons: run.summons, actions: run.actions, phoenixUsed: run.phoenixUsed, feats: run.feats || { rats: 0 } }));

  // Everything on an ally carries into the next round, like a new wave of a normal fight: buffs, debuffs, shields,
  // energy, their own resource, SP, rats. Saved as JSON, so "lasts until removed" (Infinity) gets a marker.
  // What an enemy put on an ally stays too, except [Venom] (it dies with its stinger, and the stinger is gone);
  // effects counted on their giver's turns count on the holder's own turns once the giver is an enemy that left.
  const INF = "∞";
  const packEffects = (effects, allyIds) => JSON.parse(JSON.stringify(effects
    .filter(e => e.type !== "venom")
    .map(e => {
      const out = { ...e, skipTick: false };
      if (e.sourceId && !allyIds.has(e.sourceId)) { out.sourceId = null; if (out.tickOn === "source") delete out.tickOn; }
      return out;
    }), (k, v) => v === Infinity ? INF : v));
  const unpackEffects = list => JSON.parse(JSON.stringify(list || []), (k, v) => v === INF ? Infinity : v);
  const counts = run => run.items.reduce((m, id) => (m[id] = (m[id] || 0) + 1, m), {});
  const biomeOf = round => E().biomes[(round - 1) % E().biomes.length];

  // Which enemies this round brings, in order (bosses last). Drawn once per round from the run's seed, then saved.
  const planRound = run => {
    const row = E().roundTable[Math.min(run.round, E().roundTable.length) - 1];
    const biome = biomeOf(run.round);
    const { r, save } = rngOf(run);
    const minions = Array.from({ length: row.size - row.bosses }, () => r.pick(biome.enemies));
    // one mini-boss per round, on top of the round's size: a slightly stronger common enemy that drops a perk pick.
    // It never opens the round (it drops in later), and always comes before the bosses.
    const miniAt = E().fieldSize + Math.floor(r.next() * (Math.max(0, minions.length - E().fieldSize) + 1));
    minions.splice(miniAt, 0, MINI + r.pick(biome.enemies));
    const bossPool = biome.bosses.length ? biome.bosses : E().anyBoss;
    const bosses = [];
    for (let i = 0; i < row.bosses; i++) {
      const left = (i === 0 ? bossPool : E().anyBoss).filter(b => !bosses.includes(b));   // a second boss comes from the whole pool, never the same one twice
      bosses.push(r.pick(left.length ? left : E().anyBoss));
    }
    save();
    return { biome: biome.id, queue: minions.concat(bosses), bosses: row.bosses, scale: row.scale, seed: Math.floor(r.next() * 1e9) };
  };

  // A queue entry "mini:<id>" is that enemy as the round's mini-boss: a little tougher (FG.ENDLESS.miniBoss), and it drops a perk.
  const MINI = "mini:";
  const spawn = (id, slot, scale) => {
    if (!id.startsWith(MINI)) return FG.createEnemy(id, slot, 0, scale);
    const e = FG.createEnemy(id.slice(MINI.length), slot, 0, scale), m = E().miniBoss.stats;
    e.stats.hp = Math.round(e.stats.hp * (m.hp || 1));
    for (const k of ["atk", "matk"]) e.stats[k] = Math.round(e.stats[k] * (m.atk || 1));
    for (const k of ["def", "mdef"]) e.stats[k] = Math.round(e.stats[k] * (m.def || 1));
    e.hp = e.maxHp = e.stats.hp;
    e.mini = true;
    return e;
  };

  const encounterFor = run => {
    const plan = run.roundPlan;
    if (plan.encounter) return plan.encounter;   // Ascension: the fight comes planned (js/engine/ascension.js)
    const biome = E().biomes.find(b => b.id === plan.biome);
    const first = plan.queue.slice(0, E().fieldSize);
    return { name: `Round ${run.round} · ${biome.name}`, endless: true, difficulty: null, background: E().background,
      scale: plan.scale, waves: [first], par: Math.round(plan.queue.length * 9) };
  };

  // Every ally's numbers for this run: base stats x items. Used at round start and between rounds (Max HP).
  const allyStats = (run, base, name) => {
    const c = counts(run), stats = Object.assign({}, base), mult = { atk: 0, matk: 0, def: 0, mdef: 0, hp: 0 };
    let spd = 0;
    for (const [id, n] of Object.entries(c)) {
      const it = ITEMS()[id]; if (!it || !it.stats) continue;
      if (it.only && it.only.character && name && it.only.character !== name) continue;   // a character's own perk (Malware.zip: Mlem's HP)
      for (const k of Object.keys(mult)) mult[k] += (it.stats[k] || 0) * n;
      spd += (it.stats.spd || 0) * n;
    }
    for (const k of Object.keys(mult)) stats[k] = Math.max(1, Math.round(base[k] * (1 + mult[k])));
    stats.spd = base.spd + spd;
    return stats;
  };
  const maxHpOf = (run, i) => allyStats(run, FG.getStats(charByName(run.team[i])), run.team[i]).hp;

  // ---- a round ----

  // Start (or restart) the current round as a battle. opts.autoEnemies as in FG.startBattle.
  const startRound = (run, opts = {}) => {
    if (run.roundStart) Object.assign(run, JSON.parse(JSON.stringify(run.roundStart)));   // a restarted or resumed round starts from how it began
    else run.roundStart = snapshot(run);
    const team = run.team.map(charByName);
    const plan = run.roundPlan, enc = encounterFor(run);
    const c = counts(run);
    const setup = state => {
      state.endless = { run, queue: plan.queue.slice(plan.field || E().fieldSize), bossesTotal: plan.bosses, bossesIn: plan.bossesIn || 0, kills: 0, arrivals: 0,
        skillsUsed: 0, secondWindUsed: false, counts: c };
      state.maxSpBonus = Object.entries(c).reduce((n, [id, k]) => n + ((ITEMS()[id] || {}).maxSp || 0) * k, 0);
      state.allies.forEach((a, i) => {
        a.endlessBase = Object.assign({}, a.stats);   // the stats before perks (a perk taken mid-round recomputes from these)
        if (a.stack) a.endlessStackMax = a.stack.max;
        a.stats = allyStats(run, a.stats, a.name);
        a.maxHp = a.stats.hp;
        const carry = run.allies[i];
        a.alive = carry.alive;
        a.hp = !carry.alive ? 0 : carry.hp == null ? a.maxHp : Math.min(a.maxHp, carry.hp);
        a.energy = Math.min(FG.ultCost(a), carry.energy || 0);
        a.mods = modsFor(state, a, c);
        a.energy = Math.min(FG.ultCost(a), carry.energy || 0);   // (again, now that items can lower the ultimate's cost)
        if (!a.alive) return;
        a.effects = unpackEffects(carry.effects);
        if (a.stack) a.stack.max = tweak(state, a, `chargeMax:${a.stack.id}`, a.stack.max);   // Tide Pearl: DRLa holds 5
        if (a.stack && carry.charge != null) a.stack.count = Math.min(a.stack.max, carry.charge);
        if (carry.tailGauge != null) a.tailGauge = carry.tailGauge;   // Erlyn's [Tailwind] keeps its part-filled gauge
      });
      for (const r of run.summons || []) {   // rats ride on into the next round, if their host is still up
        const host = state.allies.find(a => a.id === r.hostId && a.alive), owner = state.allies.find(a => a.id === r.ownerId && a.alive);
        if (host && owner) state.summons.push({ ...JSON.parse(JSON.stringify(r)), effects: unpackEffects(r.effects) });
      }
      state.summonSeq = state.summons.reduce((n, r) => Math.max(n, Number(r.id.replace("summon", "")) + 1), 0);
      state.sp = Math.min(FG.maxSp(state), run.sp == null ? state.sp : run.sp);
      state.actionCount = run.actions || 0;
      state.endless.firstAction = state.actionCount;
    };
    const state = FG.startBattle(team, enc, plan.seed, { autoEnemies: opts.autoEnemies, setup });
    return state;
  };

  // The `mods` an ally carries for the round (read by the damage formula and healing).
  const modsFor = (state, ally, c) => {
    const m = { dealt: 0, res: 0, aoeRes: 0, weak: 0, healDone: 0, healTaken: 0, energyGain: 0, ultCost: 1, fns: [] };
    for (const [id, n] of Object.entries(c)) {
      const it = ITEMS()[id]; if (!it) continue;
      const mods = it.mods || {};
      m.dealt += (mods.dealt || 0) * n; m.res += (mods.res || 0) * n; m.weak += (mods.weak || 0) * n;
      m.aoeRes += (mods.aoeRes || 0) * n; m.healDone += (mods.healDone || 0) * n; m.healTaken += (mods.healTaken || 0) * n; m.energyGain += (mods.energyGain || 0) * n;
      if (mods.ultCost) m.ultCost *= Math.pow(mods.ultCost, n);
      if (it.tankRes && ally.role === "Tank") m.res += it.tankRes;
      if (it.healBonus && ally.name === it.healBonus.character) m.healDone += it.healBonus.value;
      if (it.dealt) m.fns.push((caster, ability, target, element) => it.dealt(n, caster, ability, target, element, state));
    }
    return m;
  };

  // ---- hooks called from js/engine/battle.js (only when state.endless is set) ----

  const itemHooks = (state, name, args) => {
    const c = state.endless.counts;
    if (name === "waveStart" && !state.endless.started) {   // the round's first moment: items that act at round start
      state.endless.started = true;
      for (const [id, n] of Object.entries(c)) { const h = (ITEMS()[id] || {}).hooks; if (h && h.roundStart) h.roundStart(state, n); }
    }
    if (name === "kill") {
      state.endless.kills += 1;
      const dead = args[1];
      if (dead && dead.boss) state.endless.lastBossByRats = Boolean(state.ratBlast);   // Jello's Ascension: the last boss must fall to a rat explosion
      if (dead && dead.mini && !dead.dropped) {   // a mini-boss drops a perk pick, offered right away (the board pauses for it)
        dead.dropped = true;
        state.endless.drops = (state.endless.drops || 0) + 1;
        state.endless.dropsPending = (state.endless.dropsPending || 0) + 1;
        FG.engine.log(state, `  ${dead.name} drops a perk!`);
        FG.engine.emit(state, { type: "drop", targetId: dead.id });
      }
    }
    for (const [id, n] of Object.entries(c)) {
      const h = (ITEMS()[id] || {}).hooks;
      if (h && h[name]) { h[name](state, n, ...args); }
    }
  };

  const dealtBonus = (caster, ability, target, element) => caster.mods.dealt + caster.mods.fns.reduce((s, f) => s + (f(caster, ability, target, element) || 0), 0);

  // A perk's `tweaks` change a number (or a rule) of a kit, in the Gauntlet only: tweak(state, unit, "jackpotPower", 105) -> 250 with Lucky Dice.
  // Keys used: stackMax:<stack id>, chargeMax:<charge id>, jackpotPower, paralyzeChance, followUpPower, counterPower, counterAnyAlly, consumeShare, stackHitSplash, communionShield, pyreRefund, burnRefresh, riposteShots, maxDodge, volleyMax,
  // debuffTakenDuration (Iron Will), spOverflow (Overflow), skillHpCost (Blood Pact), ripple (Ripple Effect).
  const tweak = (state, unit, key, value) => {
    if (!state || !state.endless) return value;
    for (const [id, n] of Object.entries(state.endless.counts)) { const t = ((ITEMS()[id] || {}).tweaks || {})[key]; if (t) value = t(value, unit || {}, n, state); }
    return value;
  };

  const healMod = (caster, target, amount) => {
    const k = 1 + ((caster && caster.mods && caster.mods.healDone) || 0) + ((target.mods && target.mods.healTaken) || 0);
    return Math.max(0, Math.round(amount * k));
  };

  // What a skill costs with items: Golden Acorn (every 3rd skill of the round is free), Fortune Cookie (a chance to be free).
  const costHook = (state, unit, key, entry) => {
    const cost = FG.abilityCost(unit, entry.ability);
    if (!key.startsWith("move")) return cost;
    const en = state.endless, c = en.counts;
    en.skillsUsed += 1;
    if (cost > 0 && c.goldenAcorn && en.skillsUsed % 3 === 0) { itemFlash(state, "goldenAcorn", "Free skill!"); return 0; }
    if (cost > 0 && c.fortuneCookie && state.rng.next() * 100 < ITEMS().fortuneCookie.freeSkillChance) { itemFlash(state, "fortuneCookie", "Free skill!"); return 0; }
    if (c.bloodPact) return Math.max(0, cost - 1);   // Blood Pact: 1 SP less (and HP: see FG.act)
    return cost;
  };

  const itemFlash = (state, id, say) => {
    FG.engine.log(state, `  Item: ${ITEMS()[id].name}${say ? ` (${say})` : ""}`);
    FG.engine.emit(state, { type: "item", id, name: ITEMS()[id].name, say: say || "" });
  };

  // An ally just fell. Second Wind (once per round) gets them back up.
  const allyDown = (state, ally) => {
    const en = state.endless;
    if (!en.counts.secondWind || en.secondWindUsed) return;
    en.secondWindUsed = true;
    revive(state, ally, 0.3);
    itemFlash(state, "secondWind", `${ally.name} gets back up`);
  };
  const revive = (state, ally, share) => {
    ally.alive = true;
    ally.hp = Math.max(1, Math.round(ally.maxHp * share));
    ally.dist = FG.BATTLE.turnDistance;
    FG.engine.log(state, `  ${ally.name} gets back up with ${ally.hp} HP`);
    FG.engine.emit(state, { type: "revive", targetId: ally.id, hpAfter: ally.hp });
  };

  // After every action: the party's fate, reinforcements, and the end of the round. Returns true when the round is over.
  const checkRound = state => {
    const en = state.endless, run = en.run;
    if (!living(state.allies).length) {
      if (en.counts.phoenixFeather && !run.phoenixUsed) {   // once per run, then it burns away
        run.phoenixUsed = true;
        itemFlash(state, "phoenixFeather", "Everyone gets back up!");
        for (const a of state.allies) revive(state, a, 0.5);
        run.items = run.items.filter(id => id !== "phoenixFeather");
        en.counts = counts(run);
        return false;
      }
      state.phase = "lost"; state.result = "lost"; FG.engine.log(state, "Defeat");
      FG.engine.emit(state, { type: "end", result: "lost" });
      return true;
    }
    // reinforcements: every empty spot takes the next enemy in the queue
    state.enemies.forEach((e, slot) => {
      if (e.alive || !en.queue.length) return;
      const id = en.queue.shift();
      en.arrivals += 1;
      const fresh = spawn(id, slot, state.encounter.scale);
      fresh.id = `enemy${slot}r${en.arrivals}`;
      state.enemies[slot] = fresh;
      if (fresh.boss) en.bossesIn += 1;
      FG.engine.log(state, `${fresh.name} drops in`);
      FG.engine.emit(state, { type: "reinforce", slot, id: fresh.id, name: fresh.name, ...(fresh.title ? { title: fresh.title } : {}), boss: fresh.boss, mini: !!fresh.mini, left: en.queue.length });
      FG.engine.planIntent(state, fresh);
      itemHooks(state, "enemyArrives", [fresh]);
      if (en.dropsPending > 0) (en.lateArrivals = en.lateArrivals || []).push(fresh.id);   // it came in while a drop waits: a perk picked from it still greets it (Ambush)
    });
    const bossesDown = en.bossesTotal > 0 && en.bossesIn >= en.bossesTotal && !en.queue.length && !state.enemies.some(e => e.alive && e.boss);
    if (bossesDown || !living(state.enemies).length) {
      const fleeing = living(state.enemies);
      for (const e of fleeing) { e.alive = false; FG.engine.emit(state, { type: "flee", targetId: e.id }); }
      if (fleeing.length) FG.engine.log(state, `${fleeing.map(e => e.name).join(", ")} flee${fleeing.length === 1 ? "s" : ""}`);
      state.phase = "won"; state.result = "won"; FG.engine.log(state, `Round ${run.round} cleared`);
      FG.engine.emit(state, { type: "end", result: "won" });
      return true;
    }
    return false;
  };

  // SP from a perk (Head Start, Spoils, Loose Change): up to the max.
  const addSp = (state, n) => { state.sp = Math.min(FG.maxSp(state), state.sp + n); };

  // Items that act on an enemy (Welcome Mat, Ambush).
  const debuff = (state, enemy, effects) => { for (const e of effects) FG.engine.applyEffect(state, null, enemy, e); };
  const chip = (state, enemy, amount, lethal = false) => {   // lethal: may take it to 0 (Guillotine: only from inside a hit, which then handles the defeat)
    enemy.hp = Math.max(lethal ? 0 : 1, enemy.hp - amount);
    FG.engine.log(state, `  ${enemy.name} loses ${amount} HP`);
    FG.engine.emit(state, { type: "damage", targetId: enemy.id, amount, weak: false, element: "None", hpAfter: enemy.hp, shieldAfter: FG.shieldTotal(enemy), item: true });
  };
  const shield = (state, ally, value) => {
    const have = ally.effects.find(e => e.type === "shield");
    if (have) have.value = Math.max(have.value, value);
    else ally.effects.push({ type: "shield", value, turns: Infinity, buffKey: "shield", name: "Shield", good: true, icon: "shield", sourceId: null });
    FG.engine.emit(state, { type: "effect", targetId: ally.id, label: "Shield", kind: "gain", name: "Shield", good: true, shieldAfter: FG.shieldTotal(ally) });
  };

  // ---- between rounds ----

  // Adds this round's per-ally numbers (FG.battleStats) to the run's totals, for the run-end screen.
  const SUM_KEYS = ["dealt", "taken", "healed", "actions", "ultimates", "kills", "weakHits", "boosted", "shielded"];
  const addStats = (run, state) => {
    if (!FG.battleStats || !state.events) return;
    const st = FG.battleStats(state);
    const t = run.stats || (run.stats = { allies: run.team.map(() => ({ biggest: 0, ...Object.fromEntries(SUM_KEYS.map(k => [k, 0])) })), totalDealt: 0, totalTaken: 0 });
    st.list.forEach((r, i) => { const a = t.allies[i]; if (!a) return; SUM_KEYS.forEach(k => { a[k] += r[k] || 0; }); a.biggest = Math.max(a.biggest, r.biggest || 0); });
    t.totalDealt += st.totalDealt; t.totalTaken += st.totalTaken;
    run.lastRoundStats = { dealt: st.totalDealt, taken: st.totalTaken };
  };

  // Call once the round's battle is over: saves HP and energy into the run, then either ends the run or opens the item pick.
  const endRound = (run, state) => {
    run.decisions = [];
    run.roundStart = null;
    const allyIds = new Set(state.allies.map(a => a.id).concat(state.summons.map(r => r.id)));
    state.allies.forEach((a, i) => { run.allies[i] = { hp: a.alive ? a.hp : 0, energy: a.alive ? a.energy : 0, alive: a.alive,
      charge: a.alive && a.stack ? a.stack.count : null, ...(a.alive && a.tailGauge != null ? { tailGauge: a.tailGauge } : {}), effects: a.alive ? packEffects(a.effects, allyIds) : [] }; });
    run.sp = state.sp;
    run.actions = state.actionCount;
    run.summons = state.summons.filter(r => r.alive).map(r => {
      const { squad, ...plain } = r;
      return { ...JSON.parse(JSON.stringify(plain)), effects: packEffects(r.effects || [], allyIds) };
    });
    addStats(run, state);
    // feats for the Ascended skins (data/skins.js FG.ASCENSIONS), counted per round so a restarted round never counts twice
    run.feats = run.feats || { rats: 0 };
    run.feats.rats += state.endless.ratsBlown || 0;
    run.feats.bigHit = run.feats.bigHit || {};
    for (const [name, v] of Object.entries(state.endless.bigHit || {})) run.feats.bigHit[name] = Math.max(run.feats.bigHit[name] || 0, v);
    run.feats.used = run.feats.used || {};
    for (const [k, v] of Object.entries(state.endless.used || {})) run.feats.used[k] = (run.feats.used[k] || 0) + v;
    if (state.result === "won" && run.round >= E().rounds) run.feats.lastBossByRats = Boolean(state.endless.lastBossByRats);
    if (state.result !== "won") { run.status = "lost"; return run; }
    if (state.result === "won" && run.round >= E().rounds) run.miniDrops = (run.miniDrops || 0) + (state.endless.drops || 0);   // the last round's mini-boss counts too
    if (run.mode !== "ascension") run.history.push({ round: run.round, biome: run.roundPlan.biome, actions: state.actionCount - (state.endless.firstAction || 0), standing: living(state.allies).length,
      dealt: run.lastRoundStats ? run.lastRoundStats.dealt : 0, taken: run.lastRoundStats ? run.lastRoundStats.taken : 0 });
    const c = counts(run);
    run.allies.forEach((a, i) => {
      if (!a.alive) return;
      const max = maxHpOf(run, i);
      for (const [id, n] of Object.entries(c)) { const h = (ITEMS()[id] || {}).hooks; if (h && h.betweenRounds) h.betweenRounds(run, n, a, max); }
    });
    if (run.mode === "ascension") return FG.Ascension.afterFight(run, state);   // Ascension: its own rewards, then back to the map (js/engine/ascension.js)
    if (run.round >= E().rounds) { run.status = "won"; return run; }
    run.status = "picking";
    // a mini-boss drop not taken yet (it fell on the action that won the round) comes first, then the round's own pick
    run.pickQueue = [...Array(state.endless.dropsPending || 0).fill("mini"), "round"];
    run.miniDrops = (run.miniDrops || 0) + (state.endless.drops || 0);
    run.rerolled = false;
    run.offer = rollOffer(run, false, run.pickQueue[0]);
    return run;
  };

  // Can this item be offered right now?
  const offerable = (run, id) => {
    const it = ITEMS()[id];
    if (run.items.includes(id)) return false;   // every perk can be taken once (no stacking)
    if (it.only) {
      const names = run.team.concat((run.reserve || []).map(x => x.name));   // Ascension: the reserve counts too
      if (it.only.character && !names.includes(it.only.character)) return false;
      const team = names.map(charByName);
      if (it.only.role && !team.some(c => c.role === it.only.role)) return false;
      if (it.only.element && !team.some(c => c.element === it.only.element)) return false;
    }
    return true;
  };

  // The pick after clearing `round` rolls its rarity from that round's line of FG.ENDLESS.tierChances (later rounds: better).
  // A mini-boss drop rolls from FG.ENDLESS.miniTierChances instead (never Prismatic, less Gold).
  const tierChances = (round, source = "round") => { const t = source === "mini" ? E().miniTierChances : E().tierChances; return t[Math.min(round, t.length) - 1]; };
  const rollTier = (r, round, source) => {
    const chances = Object.entries(tierChances(round, source)).filter(([, c]) => c > 0);
    let roll = r.next() * chances.reduce((n, [, c]) => n + c, 0);
    for (const [id, c] of chances) { roll -= c; if (roll < 0) return id; }
    return chances[chances.length - 1][0];
  };

  // 3 items of one tier. Prismatic offers are the party's character items; if fewer than 3 are left, Gold fills the rest.
  // source: "round" (the pick for clearing the round; after Rounds 3, 6 and 9 always Prismatic) or "mini" (a mini-boss drop).
  // exclude: perks that may not come up (a reroll never shows the perks it replaces)
  const rollOffer = (run, prismatic = false, source = "round", exclude = []) => {
    const { r, save } = rngOf(run);
    if (source === "round" && E().prismaticAfterRounds.includes(run.round)) prismatic = true;
    let tier = prismatic ? "prismatic" : rollTier(r, run.round, source);
    const pool = t => r.shuffle(Object.keys(ITEMS()).filter(id => ITEMS()[id].tier === t && offerable(run, id) && !exclude.includes(id)));
    // a rarity whose perks are (nearly) all taken: the pick moves to the nearest one with 3 left, trying better first
    const fallback = { bronze: ["bronze", "silver", "gold"], silver: ["silver", "gold", "bronze"], gold: ["gold", "silver", "bronze"] }[tier];
    if (fallback) tier = fallback.find(t => pool(t).length >= E().offerSize) || tier;
    let ids = pool(tier).slice(0, E().offerSize);
    if (tier === "prismatic" && ids.length < E().offerSize) {
      ids = ids.concat(pool("gold").slice(0, E().offerSize - ids.length));
      if (!ids.some(id => ITEMS()[id].tier === "prismatic")) tier = "gold";
    }
    save();
    return { tier, items: ids, guaranteed: prismatic, source };
  };

  // Prismatic picks cannot be rerolled (they show the party's own Prismatic perks: there is nothing new to roll)
  const canReroll = run => Boolean(run.offer) && !run.rerolled && run.offer.tier !== "prismatic";
  const reroll = run => {
    if (!canReroll(run)) return run;
    run.rerolled = true;
    const mid = run.offer.mid;   // a mini-boss drop picked mid-fight stays one after its reroll
    run.offer = rollOffer(run, run.offer.guaranteed, run.offer.source || "round", run.offer.items);
    if (mid) run.offer.mid = true;
    return run;
  };

  // Take one offered item and move on to the next round.
  const pick = (run, id) => {
    if (run.status !== "picking" || !run.offer.items.includes(id)) throw new Error("That item is not on offer");
    const before = run.allies.map((a, i) => maxHpOf(run, i));
    run.items.push(id);
    const between = (ITEMS()[id] || {}).hooks && ITEMS()[id].hooks.betweenRounds;   // Comfy Blanket: works on the round about to start too
    run.allies.forEach((a, i) => {   // Max HP changes (Snack Stash, Glass Cannon): the HP changes with it, a dead ally stays down
      if (!a.alive) return;
      const after = maxHpOf(run, i), hp = a.hp == null ? before[i] : a.hp;
      a.hp = Math.max(1, Math.min(after, hp + Math.max(0, after - before[i])));
      if (between) between(run, 1, a, after);
    });
    const queue = run.pickQueue || ["round"];
    if (queue.length > 1) {   // another pick waits (a mini-boss drop came first): same screen, a fresh offer and reroll
      queue.shift();
      run.pickQueue = queue;
      run.rerolled = false;
      run.offer = rollOffer(run, false, queue[0]);
      return run;
    }
    run.pickQueue = null;
    run.offer = null;
    run.round += 1;
    run.status = "fighting";
    run.roundPlan = planRound(run);
    return run;
  };

  // ---- a mini-boss drop, taken mid-round ----
  // The board pauses on the drop: openDrop rolls the offer (saved, so a reload shows the same one), takeDrop applies the
  // perk at once and records it with the round's decisions, so a resumed round replays it at the same moment.
  const openDrop = run => {
    if (run.offer && run.offer.mid) return run;
    run.rerolled = false;
    run.offer = Object.assign(rollOffer(run, false, "mini"), { mid: true });
    return run;
  };
  // The perk works from now on: stats (and Max HP, the HP going up with it), mods, SP cap and kit tweaks.
  // Its round-start effects wait for the next round.
  const applyDrop = (state, id) => {
    const en = state.endless, run = en.run;
    run.items.push(id);
    en.counts = counts(run);
    en.dropsPending = Math.max(0, (en.dropsPending || 0) - 1);
    const arrives = ((ITEMS()[id] || {}).hooks || {}).enemyArrives;   // Ambush picked from a drop: the enemies that dropped in while the pick waited get it too
    if (arrives) for (const eid of en.lateArrivals || []) { const e = state.enemies.find(x => x.id === eid && x.alive); if (e) arrives(state, 1, e); }
    if (!en.dropsPending) en.lateArrivals = [];
    state.maxSpBonus = Object.entries(en.counts).reduce((n, [k, m]) => n + ((ITEMS()[k] || {}).maxSp || 0) * m, 0);
    state.allies.forEach(a => {
      if (!a.endlessBase) return;
      const oldMax = a.maxHp;
      a.stats = allyStats(run, a.endlessBase, a.name);
      a.maxHp = a.stats.hp;
      if (a.alive) a.hp = Math.max(1, Math.min(a.maxHp, a.hp + Math.max(0, a.maxHp - oldMax)));
      a.mods = modsFor(state, a, en.counts);
      if (a.stack && a.endlessStackMax != null) a.stack.max = tweak(state, a, `chargeMax:${a.stack.id}`, a.endlessStackMax);
    });
    itemFlash(state, id, "");
  };
  const takeDrop = (state, id) => {
    const run = state.endless.run;
    if (!run.offer || !run.offer.mid || !run.offer.items.includes(id)) throw new Error("That perk is not on offer");
    applyDrop(state, id);
    run.decisions.push(["perk", id]);
    run.offer = null;
    run.rerolled = false;
    return state;
  };

  // Resume a saved round: start it again and replay the choices made so far (the engine is deterministic).
  // A perk taken from a drop is replayed right after the step (action or enemy turn) on which the mini-boss fell.
  const resumeRound = (run, opts = {}) => {
    const state = startRound(run, { autoEnemies: false });
    const d = run.decisions;
    let i = 0;
    const perks = () => { while (state.endless.dropsPending > 0 && d[i] && d[i][0] === "perk") applyDrop(state, d[i++][1]); };
    const waiting = () => state.endless.dropsPending > 0;   // a drop still to pick: stop where the board paused
    const enemies = () => { while (state.phase === "enemy" && !waiting()) { FG.stepEnemy(state); perks(); } };
    enemies();   // a fast enemy can open the round
    while (i < d.length && state.phase === "player" && !waiting()) {
      const [key, target] = d[i];
      if (key === "perk") { i++; continue; }
      try { FG.act(state, key, target); } catch (e) { break; }
      i++;
      perks();
      enemies();
    }
    state.autoEnemies = opts.autoEnemies !== false;
    return state;
  };

  const SAVE_KEY = "floofquest-endless-run";
  const save = run => { try { localStorage.setItem(SAVE_KEY, JSON.stringify(run)); } catch (e) { /* storage full or blocked: the run just isn't saved */ } };
  const load = () => { try { const run = JSON.parse(localStorage.getItem(SAVE_KEY) || "null"); return run && run.format === "floofquest-endless-run" && (run.status === "fighting" || run.status === "picking") ? run : null; } catch (e) { return null; } };
  const clear = () => { try { localStorage.removeItem(SAVE_KEY); } catch (e) { /* nothing to clear */ } };

  const itemIcon = id => E().icons[ITEMS()[id].tier];

  FG.Endless = { tweak, newRun, startRound, resumeRound, endRound, reroll, canReroll, pick, openDrop, takeDrop, rollOffer, offerable, counts, maxHpOf, encounterFor, biomeOf, tierChances,
    itemHooks, dealtBonus, healMod, costHook, allyDown, checkRound, debuff, chip, shield, addSp, flash: itemFlash, itemIcon, save, load, clear };
})();
