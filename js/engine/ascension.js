// Ascension mode engine (numbers in data/ascension.js). No DOM, so tests and the simulator use it too.
//
// A RUN climbs the mountain act by act. Each act is a map of nodes on `floors` rows (bottom to top) joined by paths, then a boss.
// The party moves one node up at a time, along a path: a fight, a campfire, a treasure... The run is plain data (saved as JSON).
// Fights are Gauntlet rounds (js/engine/endless.js) with a fixed plan, so the Gauntlet's perks, carry-over and resume all work as they are:
// the run object is a Gauntlet run with `mode: "ascension"` and the extra fields below.
//   leader       the character the run started with: always in the party, and the one whose skin the summit unlocks
//   team/allies  the party (1-3) and each one's HP, energy, effects (as in the Gauntlet); reserve: the others ({ name, ...state })
//   act, biome   where the party is (act 0-4, a biome id of FG.ASCENSION.biomes); path: the biomes so far
//   map          this act's nodes: { nodes: [{ id, floor, lane, type, next: [ids] }], boss: id }; pos: the node the party is on
//   status       recruit | world | map | fighting | picking | campfire | event | merchant | won | lost
//   gold         spent at merchants, shrines and events; event: the story scene (or shrine) open; shop: the merchant's stock
//   after        what comes once the current screen is done (["recruit", "world"] after a boss...)
(() => {
  const A = () => FG.ASCENSION;
  const ITEMS = () => FG.ENDLESS_ITEMS;
  const rngOf = run => { const r = FG.makeRng(run.rngState); return { r, save: () => { run.rngState = r.state(); } }; };
  const freshAlly = () => ({ hp: null, energy: 0, alive: true, charge: null, effects: [] });
  const int = (r, a, b) => a + Math.floor(r.next() * (b - a + 1));   // a whole number from a to b

  // ---- the run ----

  const newRun = (leader, seed = Math.floor(Math.random() * 1e9)) => {
    const run = {
      format: "floofquest-ascension-run", mode: "ascension", version: 1, seed, rngState: seed >>> 0,
      leader, team: [leader], allies: [freshAlly()], reserve: [],
      act: 0, biome: A().route[0][0], path: [A().route[0][0]], map: null, pos: null, visited: [], gold: A().gold.start,
      status: "recruit", after: ["map"], recruitOffer: null,
      round: 1, items: [], sp: null, summons: [], actions: 0, offer: null, rerolled: false, phoenixUsed: false,
      decisions: [], history: [], roundPlan: null, startedAt: new Date().toISOString(),
    };
    run.map = makeMap(run);
    run.recruitOffer = rollRecruits(run);
    return run;
  };

  // Who could join: the playable characters not already with the party. A party with no one who deals damage
  // (Supports and Tanks only) always gets a Fighter, Mage or Saboteur among the offers, so no party is stuck.
  const playable = () => FG.characters.filter(c => !FG.ALPHA || FG.ALPHA.characters.includes(c.name));
  const DEALS = ["Fighter", "Mage", "Saboteur"];
  const rollRecruits = run => {
    const { r, save } = rngOf(run);
    const have = new Set(run.team.concat(run.reserve.map(x => x.name)));
    const pool = r.shuffle(playable().filter(c => !have.has(c.name)));
    let out = pool.slice(0, A().recruitOffer);
    const party = run.team.map(n => FG.characters.find(c => c.name === n));
    if (!party.some(c => DEALS.includes(c.role)) && !out.some(c => DEALS.includes(c.role))) {
      const dealer = pool.find(c => DEALS.includes(c.role));
      if (dealer) out = out.slice(0, -1).concat(dealer);
    }
    save();
    return out.map(c => c.name);
  };

  // Take a recruit (or none: name null). A party of fewer than 3 takes them in; a full one puts them in the reserve.
  const recruit = (run, name) => {
    if (run.status !== "recruit") throw new Error("No one to recruit right now");
    if (name != null) {
      if (!run.recruitOffer.includes(name)) throw new Error("That character is not on offer");
      if (run.team.length < 3) { run.team.push(name); run.allies.push(freshAlly()); }
      else run.reserve.push({ name, ...freshAlly() });
      run.summons = [];   // rats ride on ally ids, which a new party layout would mix up
    }
    run.recruitOffer = null;
    return advance(run);
  };

  // What comes next once a screen is done.
  const advance = run => {
    const step = (run.after || []).shift();
    if (step !== "pick") run.offer = null;   // a pick step comes with its offer already rolled
    run.rerolled = false;
    if (!step || step === "map") { run.status = "map"; return run; }
    if (step === "recruit") {
      if (run.team.length + run.reserve.length >= 5) return advance(run);   // a full roster: no more recruits
      run.recruitOffer = rollRecruits(run);
      run.status = run.recruitOffer.length ? "recruit" : "map";
      if (!run.recruitOffer.length) return advance(run);
      return run;
    }
    if (step === "world") return nextAct(run);
    if (step === "pick") { run.status = "picking"; return run; }
    if (step.startsWith("pick:")) { run.offer = rollOffer(run, "event", step.slice(5)); run.status = "picking"; return run; }   // a perk of that rarity
    if (step.startsWith("fight:")) {   // a fight from an event, on the node the party stands on (then whatever was left to do)
      const n = nodeOf(run, run.pos);
      run.roundPlan = planFight(run, { ...n, type: step.slice(6) });
      run.roundPlan.after = run.after.length ? run.after.slice() : null;
      run.after = [];
      run.decisions = []; run.roundStart = null;
      run.status = "fighting";
      return run;
    }
    run.status = step;
    return run;
  };

  // ---- the act map (like a roguelike's: paths from the bottom up that never cross, nodes where they meet) ----

  const makeMap = run => {
    const { r, save } = rngOf(run);
    const F = A().floors, W = A().lanes, rules = A().nodeRules;
    const cells = {};   // "floor:lane" -> { floor, lane, next:Set }
    const cell = (f, l) => cells[`${f}:${l}`] || (cells[`${f}:${l}`] = { floor: f, lane: l, next: new Set() });
    const edge = (f, a, b) => cells[`${f}:${a}`] && cells[`${f}:${a}`].next.has(b);
    for (let p = 0; p < A().paths; p++) {
      let lane = p < 2 ? (p === 0 ? 0 : W - 1) : int(r, 0, W - 1);   // the first two paths start at the edges, so the map is wide
      cell(0, lane);
      for (let f = 0; f < F - 1; f++) {
        // a step up: same lane or a neighbour, never crossing a path already drawn
        const moves = r.shuffle([lane - 1, lane, lane + 1].filter(l => l >= 0 && l < W &&
          !(l === lane + 1 && edge(f, lane + 1, lane)) && !(l === lane - 1 && edge(f, lane - 1, lane))));
        const to = moves[0];
        cell(f, lane).next.add(to);
        cell(f + 1, to);
        lane = to;
      }
    }
    const list = Object.values(cells).sort((a, b) => a.floor - b.floor || a.lane - b.lane);
    const nodes = list.map((c, i) => ({ id: `n${i}`, floor: c.floor, lane: c.lane, type: "battle", next: [] }));
    const idOf = (f, l) => nodes.find(n => n.floor === f && n.lane === l).id;
    list.forEach((c, i) => { nodes[i].next = [...c.next].sort().map(l => idOf(c.floor + 1, l)); });
    const boss = { id: "boss", floor: F, lane: (W - 1) / 2, type: "boss", next: [] };
    for (const n of nodes) if (n.floor === F - 1) n.next = [boss.id];
    // node types: the fixed floors first, then a weighted roll that avoids two elites or two campfires in a row
    const parents = n => nodes.filter(p => p.next.includes(n.id));
    const roll = () => { const w = Object.entries(rules.weights); let x = r.next() * w.reduce((s, [, v]) => s + v, 0); for (const [t, v] of w) { x -= v; if (x < 0) return t; } return "battle"; };
    for (const n of nodes) {
      if (n.floor === 0) { n.type = rules.firstFloor; continue; }
      if (n.floor === F - 1) { n.type = rules.lastFloor; continue; }
      if (n.floor === rules.treasureFloor) { n.type = "treasure"; continue; }
      for (let tries = 0; tries < 12; tries++) {
        const t = roll();
        if (t === "elite" && n.floor < rules.eliteFrom) continue;
        if ((rules.notFirstTwo || []).includes(t) && n.floor < 2) continue;
        if (t === "campfire" && n.floor >= F - 2) continue;   // the boss always has a campfire right before it
        if ((rules.noRepeat || []).includes(t) && parents(n).some(p => p.type === t)) continue;
        if (t === "treasure") continue;   // treasure only on its own floor (for now)
        n.type = t; break;
      }
    }
    save();
    return { nodes: nodes.concat(boss), boss: boss.id };
  };

  const nodeOf = (run, id) => run.map.nodes.find(n => n.id === id);
  // The nodes the party can move to now.
  const choices = run => {
    if (run.status !== "map") return [];
    if (run.pos == null) return run.map.nodes.filter(n => n.floor === 0).map(n => n.id);
    return nodeOf(run, run.pos).next.slice();
  };

  // Move to a node and open what is there.
  const enter = (run, id) => {
    if (!choices(run).includes(id)) throw new Error("That node is not reachable");
    const n = nodeOf(run, id);
    run.pos = id; run.visited.push(id);
    if (n.type === "battle" || n.type === "elite" || n.type === "boss") {
      run.roundPlan = planFight(run, n);
      run.status = "fighting";
      run.decisions = []; run.roundStart = null;
      return run;
    }
    if (n.type === "campfire") {
      run.campfire = { revived: reviveFallen(run), done: false };
      run.status = "campfire";
      return run;
    }
    if (n.type === "treasure") {
      run.offer = rollOffer(run, "treasure");
      run.found = addGold(run, A().gold.treasure);
      run.after = ["map"];
      run.status = "picking";
      return run;
    }
    if (n.type === "mystery" || n.type === "shrine") { run.event = n.type === "shrine" ? rollShrine(run) : rollEvent(run); run.after = []; run.status = "event"; return run; }
    if (n.type === "merchant") { run.shop = rollShop(run); run.after = []; run.status = "merchant"; return run; }
    return advance(run);
  };

  // ---- fights ----

  // The difficulty of a node: a level from 1 (the first fight) to about 10 (the summit's boss).
  const levelOf = (act, floor) => 1 + act * A().levelPerAct + floor * A().levelPerFloor;
  // The Gauntlet's round-table scale at a level (between two rows: in between; past the last: keeps climbing at the last step).
  const scaleAt = level => {
    const t = FG.ENDLESS.roundTable, keys = ["hp", "atk", "def", "spd"];
    const i = Math.max(0, Math.min(t.length - 2, Math.floor(level) - 1)), k = level - 1 - i;
    const a = t[i].scale, b = t[i + 1].scale, out = {};
    for (const key of keys) out[key] = +(a[key] + (b[key] - a[key]) * k).toFixed(3);
    out.boss = { hp: +(a.boss.hp + (b.boss.hp - a.boss.hp) * Math.min(1, k)).toFixed(3) };
    return out;
  };

  const planFight = (run, n) => {
    const { r, save } = rngOf(run);
    const biome = A().biomes[run.biome], cfg = A().fight[n.type];
    const scale = scaleAt(levelOf(run.act, n.type === "boss" ? A().floors : n.floor));
    const size = A().partySize[Math.min(3, run.team.length)] || 1;
    scale.hp *= size; scale.atk *= size;
    for (const [k, v] of Object.entries(biome.mult || {})) scale[k] = (scale[k] || 1) * v;
    for (const [k, v] of Object.entries(cfg.stats || {})) if (k !== "hp" || n.type !== "boss") scale[k] = (scale[k] || 1) * v;
    if (n.type === "boss") scale.boss.hp *= (cfg.stats || {}).hp || 1;
    for (const k of ["hp", "atk", "def", "spd"]) scale[k] = +scale[k].toFixed(3);
    let first, queue = [], bossesTotal = 0, bossesIn = 0;
    if (n.type === "boss") {
      first = [r.pick(biome.enemies), biome.boss, r.pick(biome.enemies)];
      bossesTotal = bossesIn = 1;
    } else {
      first = Array.from({ length: int(r, cfg.enemies[0], cfg.enemies[1]) }, () => r.pick(biome.enemies));
      queue = Array.from({ length: int(r, cfg.queueExtra[0], cfg.queueExtra[1]) }, () => r.pick(biome.enemies));
    }
    const finalBoss = n.type === "boss" && run.act === A().route.length - 1;
    const encounter = {
      name: `${biome.name} · ${n.type === "boss" ? FG.enemies[biome.boss].name : n.type === "elite" ? "Elite" : `Floor ${n.floor + 1}`}`,
      endless: true, ascension: true, difficulty: null, scale, waves: [first],
      background: biome.stage ? `assets/stages/${biome.stage}-landscape.webp` : biome.bg, ...(biome.stage ? { backgroundPortrait: `assets/stages/${biome.stage}-portrait.webp` } : {}),
      par: Math.round((first.length + queue.length) * (n.type === "boss" ? 14 : 9)),
      ...(finalBoss ? { orb: A().finalOrb } : {}),
    };
    const seed = Math.floor(r.next() * 1e9);
    save();
    // fieldSize: what the Gauntlet takes from the queue for the opening wave (here the whole first wave, already in `waves`)
    return { biome: run.biome, node: n.id, kind: n.type, encounter, queue: first.concat(queue), field: first.length, bosses: bossesTotal, bossesIn, scale, seed };
  };

  // Called by FG.Endless.endRound once a fight is won (the carry-over is done by then).
  const afterFight = (run, state) => {
    const plan = run.roundPlan;
    const g = A().gold[plan.kind] || A().gold.battle;
    run.found = addGold(run, [g[0] + run.act * A().gold.perAct, g[1] + run.act * A().gold.perAct]);
    run.history.push({ act: run.act, biome: run.biome, node: plan.node, kind: plan.kind, actions: state.actionCount - (state.endless.firstAction || 0),
      standing: state.allies.filter(a => a.alive).length });
    run.round += 1;
    run.roundPlan = null;
    if (plan.kind === "boss") {
      if (run.act >= A().route.length - 1) { run.status = "won"; run.finishedAt = new Date().toISOString(); return run; }
      healAll(run, A().afterBossHeal);
      run.offer = rollOffer(run, "boss");
      run.after = A().recruitAfterActs.includes(run.act) ? ["recruit", "world"] : ["world"];
      run.status = "picking";
      return run;
    }
    run.offer = rollOffer(run, plan.kind);
    run.after = plan.after || ["map"];
    run.status = "picking";
    return run;
  };

  // ---- the next act ----

  const forks = run => (A().route[run.act + 1] || []).slice();
  const nextAct = run => {
    const next = forks(run);
    if (!next.length) { run.status = "won"; return run; }
    if (next.length === 1) return goTo(run, next[0]);
    run.status = "world";
    return run;
  };
  const chooseBiome = (run, biome) => {
    if (run.status !== "world" || !forks(run).includes(biome)) throw new Error("That way is not open");
    return goTo(run, biome);
  };
  const goTo = (run, biome) => {
    run.act += 1; run.biome = biome; run.path.push(biome);
    run.pos = null; run.visited = [];
    run.map = makeMap(run);
    run.status = "map";
    return run;
  };

  // ---- perks ----

  // source: battle | elite | boss | treasure | event | shop; tier: a fixed rarity (events, shrines), else rolled by source
  const rollOffer = (run, source, fixed = null) => {
    const { r, save } = rngOf(run);
    const rows = A().tierChances[source === "boss" ? "elite" : source] || A().tierChances.battle;
    let tier = fixed || "prismatic";
    if (source !== "boss" && !fixed) {
      const chances = Object.entries(rows[Math.min(run.act, rows.length - 1)]).filter(([, c]) => c > 0);
      let x = r.next() * chances.reduce((s, [, c]) => s + c, 0);
      tier = chances[chances.length - 1][0];
      for (const [t, c] of chances) { x -= c; if (x < 0) { tier = t; break; } }
    }
    const pool = t => r.shuffle(Object.keys(ITEMS()).filter(id => ITEMS()[id].tier === t && FG.Endless.offerable(run, id)));
    const order = { bronze: ["bronze", "silver", "gold"], silver: ["silver", "gold", "bronze"], gold: ["gold", "silver", "bronze"], prismatic: ["prismatic", "gold", "silver"] }[tier];
    if (tier !== "prismatic" || !pool("prismatic").length)   // a Prismatic pick shows the party's Prismatic perks left, Gold fills the rest
      tier = order.find(t => pool(t).length >= FG.ENDLESS.offerSize) || order.find(t => pool(t).length) || tier;
    let ids = pool(tier).slice(0, FG.ENDLESS.offerSize);
    if (ids.length < FG.ENDLESS.offerSize) ids = ids.concat(pool("gold").filter(id => !ids.includes(id)).slice(0, FG.ENDLESS.offerSize - ids.length));
    save();
    return { tier, items: ids, source };
  };
  const canReroll = run => run.status === "picking" && Boolean(run.offer) && !run.rerolled && run.offer.tier !== "prismatic";
  const reroll = run => {
    if (!canReroll(run)) return run;
    const before = run.offer.items;
    let offer = rollOffer(run, run.offer.source);
    for (let i = 0; i < 4 && offer.items.every(id => before.includes(id)); i++) offer = rollOffer(run, run.offer.source);
    run.offer = offer; run.rerolled = true;
    return run;
  };

  // Take a perk (or skip it: id null).
  // Take a perk now: Max HP perks raise HP with them (and a between-rounds perk kicks in once).
  const gainItem = (run, id) => {
    const before = run.allies.map((a, i) => FG.Endless.maxHpOf(run, i));
    run.items.push(id);
    const between = (ITEMS()[id].hooks || {}).betweenRounds;
    run.allies.forEach((a, i) => {
      if (!a.alive) return;
      const after = FG.Endless.maxHpOf(run, i), hp = a.hp == null ? before[i] : a.hp;
      a.hp = Math.max(1, Math.min(after, hp + Math.max(0, after - before[i])));
      if (between) between(run, 1, a, after);
    });
  };
  const pick = (run, id) => {
    if (run.status !== "picking") throw new Error("Nothing to pick right now");
    if (id != null) {
      if (!run.offer.items.includes(id)) throw new Error("That perk is not on offer");
      gainItem(run, id);
    }
    run.found = 0;   // (the gold that came with the pick, shown on it)
    return advance(run);
  };

  // ---- rests ----

  const maxHp = (run, name) => {   // Max HP of anyone in the roster (a reserve member too)
    const i = run.team.indexOf(name);
    if (i >= 0) return FG.Endless.maxHpOf(run, i);
    return FG.Endless.maxHpOf({ ...run, team: [name] }, 0);
  };
  const roster = run => run.team.map((name, i) => ({ name, st: run.allies[i] })).concat(run.reserve.map(st => ({ name: st.name, st })));
  const heal = (st, max, share) => { if (!st.alive) return; const hp = st.hp == null ? max : st.hp; st.hp = Math.min(max, hp + Math.round(max * share)); if (st.hp >= max) st.hp = null; };
  const healAll = (run, share) => { for (const { name, st } of roster(run)) heal(st, maxHp(run, name), share); };
  // A campfire gets the fallen back up (with a share of their Max HP): returns their names.
  const reviveFallen = run => {
    const up = [];
    for (const { name, st } of roster(run)) {
      if (st.alive) continue;
      Object.assign(st, freshAlly(), { hp: Math.round(maxHp(run, name) * A().campfire.revive) });
      up.push(name);
    }
    return up;
  };
  // At a campfire: rest (heal everyone) or forage (a perk pick instead). Swapping with the reserve is free before either.
  const camp = (run, choice) => {
    if (run.status !== "campfire") throw new Error("Not at a campfire");
    run.campfire.done = true;
    if (choice === "rest") { healAll(run, A().campfire.heal); return advance(run); }
    if (choice === "forage") { run.offer = rollOffer(run, "treasure"); run.after = ["pick", "map"]; return advance(run); }
    throw new Error("Rest or forage");
  };
  const swap = (run, teamIndex, reserveIndex) => {
    if (run.status !== "campfire") throw new Error("Swap at a campfire");
    const name = run.team[teamIndex], out = run.reserve[reserveIndex];
    if (!name || !out) throw new Error("No one to swap");
    if (name === run.leader) throw new Error(`${run.leader} leads the party and stays in it`);
    const { name: inName, ...inState } = out;
    run.reserve[reserveIndex] = { name, ...run.allies[teamIndex] };
    run.team[teamIndex] = inName;
    run.allies[teamIndex] = inState;
    run.summons = [];
    return run;
  };

  // ---- gold ----

  const addGold = (run, [lo, hi]) => { const { r, save } = rngOf(run); const n = int(r, lo, hi); save(); run.gold = (run.gold || 0) + n; return n; };

  // ---- outcomes (events, shrines) ----

  const fill = (run, text) => String(text || "").replace(/\{leader\}/g, run.leader).replace(/\{ally\}/g, (run.event && run.event.ally) || run.leader)
    .replace(/\{biome\}/g, A().biomes[run.biome].name);
  const cursedLeft = run => Object.keys(ITEMS()).filter(id => ITEMS()[id].cursed && FG.Endless.offerable(run, id));
  // Can the party take this choice? (gold, someone down, a curse left to take)
  const canTake = (run, c) => {
    const need = c.need || {};
    if (need.gold && (run.gold || 0) < need.gold) return false;
    if (need.fallen && !roster(run).some(x => !x.st.alive)) return false;
    const o = c.outcome || {};
    if (o.curse && !cursedLeft(run).length) return false;
    if (o.recruit && run.team.length + run.reserve.length >= 5) return false;
    return true;
  };
  // Apply an outcome now; returns { text, steps } (steps: what comes next: "pick:<tier>", "fight:<kind>", "recruit")
  const applyOutcome = (run, o, steps = [], texts = []) => {
    if (o.text) texts.push(fill(run, o.text));
    if (o.gold) run.gold = Math.max(0, (run.gold || 0) + o.gold);
    if (o.hurt) for (const { name, st } of roster(run)) if (st.alive) { const max = maxHp(run, name), hp = st.hp == null ? max : st.hp; st.hp = Math.max(1, hp - Math.round(max * o.hurt)); }
    if (o.revive) for (const { name, st } of roster(run)) if (!st.alive) Object.assign(st, freshAlly(), { hp: o.revive >= 1 ? null : Math.round(maxHp(run, name) * o.revive) });
    if (o.heal) healAll(run, o.heal);
    if (o.curse) { const { r, save } = rngOf(run); const left = cursedLeft(run); if (left.length) { const id = r.pick(left); gainItem(run, id); texts.push(`Cursed perk: ${ITEMS()[id].name}. ${ITEMS()[id].text}`); } save(); }
    if (o.recruit) steps.push("recruit");
    if (o.fight) steps.push(`fight:${o.fight}`);
    if (o.perk) steps.push(`pick:${o.perk}`);
    if (o.chance) { const { r, save } = rngOf(run); const win = r.next() < o.chance.p; save(); applyOutcome(run, win ? o.chance.win : o.chance.lose, steps, texts); }
    return { text: texts.join(" "), steps };
  };

  // ---- story events and shrines ----

  const rollEvent = run => {
    const { r, save } = rngOf(run);
    const seen = new Set(run.seenEvents || []);
    let pool = FG.ASCENSION_EVENTS.filter(e => (!e.biomes || e.biomes.includes(run.biome)) && !seen.has(e.id));
    if (!pool.length) pool = FG.ASCENSION_EVENTS.filter(e => !e.biomes || e.biomes.includes(run.biome));
    const e = r.pick(pool);
    const others = run.team.filter(n => n !== run.leader);
    const ally = e.speaker === "ally" && others.length ? r.pick(others) : run.leader;
    save();
    (run.seenEvents = run.seenEvents || []).push(e.id);
    const ev = { kind: "event", id: e.id, title: e.title, ally, speaker: ally, choices: JSON.parse(JSON.stringify(e.choices)), step: "choose", result: null };
    ev.text = fill({ ...run, event: ev }, e.text);
    for (const c of ev.choices) c.label = fill({ ...run, event: ev }, c.label);
    return ev;
  };
  const rollShrine = run => {
    const { r, save } = rngOf(run);
    const offers = r.shuffle(FG.ASCENSION_SHRINE.slice()).filter(o => canTake(run, o) || (o.need && o.need.gold)).slice(0, A().shrineOffers);
    save();
    return { kind: "shrine", id: "shrine", title: "A Mountain Shrine", ally: run.leader, speaker: null, step: "choose", result: null,
      text: "Moss-covered stones ring a small altar. Something old listens here. It will grant one wish, for an offering.",
      choices: offers.map(o => ({ label: o.name, hint: o.hint, need: o.need, outcome: o.outcome })).concat({ label: "Leave quietly", outcome: { text: "The party bows and moves on." } }) };
  };
  const choose = (run, i) => {
    const ev = run.event;
    if (run.status !== "event" || !ev || ev.step !== "choose") throw new Error("No choice to make right now");
    const c = ev.choices[i];
    if (!c || !canTake(run, c)) throw new Error("That choice is not open");
    const { text, steps } = applyOutcome(run, c.outcome || {});
    ev.step = "result"; ev.picked = i; ev.result = text; ev.steps = steps;
    return run;
  };
  // After the result: what the choice set off (a pick, a fight, a recruit), then the map.
  const eventDone = run => {
    const ev = run.event;
    if (run.status !== "event" || !ev || ev.step !== "result") throw new Error("Nothing to move on from");
    run.after = (ev.steps || []).concat("map");
    run.event = null;
    return advance(run);
  };

  // ---- the merchant ----

  const rollShop = run => {
    const { r, save } = rngOf(run);
    const M = A().merchant, taken = new Set();
    const roll = chances => { const e = Object.entries(chances); let x = r.next() * e.reduce((a, [, c]) => a + c, 0); for (const [t, c] of e) { x -= c; if (x < 0) return t; } return e[e.length - 1][0]; };
    const perks = M.slots.map(chances => {
      let tier = roll(chances);
      let pool = Object.keys(ITEMS()).filter(id => ITEMS()[id].tier === tier && !ITEMS()[id].cursed && FG.Endless.offerable(run, id) && !taken.has(id));
      if (!pool.length) { tier = "silver"; pool = Object.keys(ITEMS()).filter(id => ITEMS()[id].tier === tier && FG.Endless.offerable(run, id) && !taken.has(id)); }
      if (!pool.length) return null;
      const id = r.pick(pool); taken.add(id);
      return { id, price: M.prices[ITEMS()[id].tier], sold: false };
    }).filter(Boolean);
    save();
    return { perks, mended: false, hired: false };
  };
  const shopPrice = (run, what) => {
    const M = A().merchant;
    if (what === "mend") return M.mend.price;
    if (what === "revive") return M.revive.price;
    if (what === "hire") return M.hire.price;
    return null;
  };
  // Buy: ["perk", index] | ["mend"] | ["revive", name] | ["hire"]
  const buy = (run, what, arg) => {
    if (run.status !== "merchant") throw new Error("No merchant here");
    const shop = run.shop, M = A().merchant;
    const pay = n => { if ((run.gold || 0) < n) throw new Error("Not enough gold"); run.gold -= n; };
    if (what === "perk") {
      const p = shop.perks[arg];
      if (!p || p.sold) throw new Error("Not for sale");
      pay(p.price); p.sold = true;
      gainItem(run, p.id);
      return run;
    }
    if (what === "mend") { if (shop.mended) throw new Error("Already mended"); pay(M.mend.price); shop.mended = true; healAll(run, M.mend.share); return run; }
    if (what === "revive") {
      const x = roster(run).find(o => o.name === arg && !o.st.alive);
      if (!x) throw new Error("No one to revive");
      pay(M.revive.price);
      Object.assign(x.st, freshAlly(), { hp: Math.round(maxHp(run, arg) * M.revive.share) });
      return run;
    }
    if (what === "hire") {
      if (shop.hired || run.team.length + run.reserve.length >= 5) throw new Error("No one to hire");
      pay(M.hire.price); shop.hired = true;
      run.after = ["merchant"];
      run.recruitOffer = rollRecruits(run);
      run.status = "recruit";
      return run;
    }
    throw new Error("Not for sale");
  };
  const leaveShop = run => { if (run.status !== "merchant") throw new Error("No merchant here"); run.shop = null; run.after = []; return advance(run); };

  // ---- fights (the Gauntlet's) and saving ----

  const startFight = (run, opts) => FG.Endless.startRound(run, opts);
  const resumeFight = (run, opts) => FG.Endless.resumeRound(run, opts);
  const endFight = (run, state) => FG.Endless.endRound(run, state);

  const SAVE_KEY = "floofquest-ascension-run";
  const save = run => { try { localStorage.setItem(SAVE_KEY, JSON.stringify(run)); } catch (e) { /* not saved */ } };
  const load = () => { try { const run = JSON.parse(localStorage.getItem(SAVE_KEY) || "null"); return run && run.format === "floofquest-ascension-run" && run.status !== "won" && run.status !== "lost" ? run : null; } catch (e) { return null; } };
  const clear = () => { try { localStorage.removeItem(SAVE_KEY); } catch (e) { /* nothing */ } };

  FG.Ascension = { newRun, recruit, advance, makeMap, choices, enter, nodeOf, levelOf, scaleAt, planFight, afterFight, forks, chooseBiome,
    rollOffer, canReroll, reroll, pick, camp, swap, maxHp, roster, canTake, choose, eventDone, buy, leaveShop, shopPrice, startFight, resumeFight, endFight, save, load, clear };
})();
