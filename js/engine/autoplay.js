// Auto-player and simulator shared by tools/simulate.js and the in-browser dev panel.
// The auto-player is a crude stand-in for a human: it picks the highest-scoring usable ability.

// ---- valuing buffs and debuffs in damage ----
// A buff is worth the extra damage it lets its holder deal: the holder's best hit with the buff minus without it,
// times the turns it lasts (capped at 3). A debuff on an enemy is worth the extra damage the whole party deals to it.
// Computed by really putting the effect on the unit for a moment, so ATK/MATK, DMG dealt/taken, DEF down, ignore-DEF
// and weakness bonuses all count the way the damage formula counts them.
const DAMAGING = u => FG.abilityList(u).slice(0, -1).map(x => x.ability).filter(a => a.damageType && a.power);   // basic + skills (not the ultimate)
const hitOn = (u, foe) => Math.max(0, ...DAMAGING(u).map(a => FG.calcDamage(u, a, foe).amount * (a.target === "allEnemies" ? 1.6 : 1)));
const typicalHit = (u, foes) => Math.max(0, ...foes.map(f => hitOn(u, f)));
const withParts = (unit, effect, fn) => {
  const saved = unit.effects;
  let parts = [];
  try { parts = FG.buffSpec(effect).parts || []; } catch (e) { parts = []; }
  unit.effects = saved.concat(parts.map(p => ({ ...p, turns: 99 })));
  try { return fn(); } finally { unit.effects = saved; }
};
const BUFFISH = new Set(["statMod", "buff", "damageDealt", "damageTaken", "dmgReduction"]);
// Damage an ally deals per action: what they have really done this fight (after 2 actions), else an estimate that
// also counts damage that does not come from their own ability power (Jello's rats blow up with his MATK).
const dpaCache = new WeakMap();
const estDPA = (state, u, foes) => {
  let memo = dpaCache.get(state);
  if (!memo || memo.n !== state.events.length) { memo = { n: state.events.length, rows: state.events.length ? FG.battleStats(state).list : [], v: new Map() }; dpaCache.set(state, memo); }
  if (memo.v.has(u)) return memo.v.get(u);
  const row = memo.rows.find(r => r.id === u.id);
  let v = typicalHit(u, foes);
  if (u.char && u.char.passive && u.char.passive.hook === "infestation" && foes[0])   // ~3 rats go off per Jello action, with blast splash
    v += FG.calcDamage(u, { damageType: "magic", element: "Light", power: FG.STACK_TYPES.rats.damagePerStack * 3 }, foes[0]).amount * (foes.length > 1 ? 1.5 : 1);
  if (row && row.actions >= 2) v = Math.max(row.dealt / row.actions, v * 0.5);
  memo.v.set(u, v);
  return v;
};
// How much more damage `attacker` deals to `foe` with `effect` on `who` (the attacker for a buff, the foe for a debuff), as a ratio.
const probeOf = u => ({ damageType: FG.currentStat(u, "matk") > FG.currentStat(u, "atk") ? "magic" : "physical", power: 100, element: u.element, target: "enemy" });
const gainRatio = (attacker, foe, who, effect) => {
  const probe = probeOf(attacker), base = FG.calcDamage(attacker, probe, foe).amount;
  if (!base) return 0;
  return Math.max(0, withParts(who, effect, () => FG.calcDamage(attacker, probe, foe).amount) / base - 1);
};
const avg = list => list.length ? list.reduce((n, x) => n + x, 0) / list.length : 0;
const buffValue = (state, holder, effect, foes) => {   // holder: ally gaining a buff
  if (!holder.alive || !foes.length) return 0;
  const turns = Math.min(effect.duration || 2, 3);
  return estDPA(state, holder, foes) * avg(foes.map(f => gainRatio(holder, f, holder, effect))) * turns;
};
const debuffValue = (state, foe, effect) => {   // foe: enemy taking a debuff; most of the party's hits would land on it
  if (!foe || !foe.alive) return 0;
  const turns = Math.min(effect.duration || 2, 3), foes = FG.targetableEnemies(state);
  return state.allies.filter(a => a.alive).reduce((n, a) => n + estDPA(state, a, foes) * gainRatio(a, foe, foe, effect), 0) * turns * 0.6;
};
// What the effects of `ability` are worth on each candidate: [{ unit, value }]
const effectWorth = (state, unit, ability, candidates, foes) => candidates.map(c => {
  let value = 0;
  for (const e of ability.effects || []) {
    if (e.to === "self" && c !== unit) continue;
    if (e.type === "batonPass") value += c === unit ? 0 : estDPA(state, c, foes) * 0.9 * (1 + avg(foes.map(f => gainRatio(c, f, c, { type: "buff", id: "firedUp" }))));
    else if (BUFFISH.has(e.type) && c.side === "ally") value += buffValue(state, c, e, foes);
  }
  return { unit: c, value };
});

// A simple stand-in for a human: picks the highest-scoring usable ability.
FG.autoChoose = function (state) {
  const unit = state.allies[state.active];
  const enemies = FG.targetableEnemies(state);
  const allies = state.allies.filter(a => a.alive);
  // Allies named by a heavy (telegraphed) single-target hit: protect them first. Taunt and cover already redirect it.
  const taunter = FG.findTaunter(state);
  const heavyIds = new Set(taunter ? [] : state.enemies.filter(e => e.alive && e.intent && e.intent.move.heavy && e.intent.move.target !== "allEnemies")
    .flatMap(e => e.intent.targetIds).filter(id => allies.some(a => a.id === id && !a.effects.some(x => x.type === "cover"))));
  const lowest = list => { const h = list.filter(a => heavyIds.has(a.id)); return (h.length ? h : list).slice().sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0]; };
  let best = null;

  for (const { key, ability: listed, usable, cost } of FG.getActions(state)) {
    if (!usable) continue;
    const ability = key === "ultimate" && listed.pyre ? FG.pyreAbility(unit, listed) : listed;   // Ashfall: as strong (and as wide) as her [Pyre] makes it now
    if (ability.target === "ally" && !FG.validTargets(state, unit, ability).length) continue;   // e.g. Cover with nobody else alive
    let score = 0, targetId;
    const rats = FG.summonsOf(state, unit).length;
    if (ability.byRats) {
      const top = enemies[0];
      score = FG.calcDamage(unit, ability, top).amount * rats * (ability.target === "allEnemies" ? enemies.length : 1.5);
      targetId = top.id;
    } else if (ability.perStack) {
      const hits = FG.validTargets(state, unit, ability).map(e => ({ e, d: FG.calcDamage(unit, { ...ability, power: ability.perStack.power * FG.stacksOf(e, ability.perStack.id) }, e).amount }));
      const top = hits.sort((a, b) => b.d - a.d)[0];
      score = top.d; targetId = top.e.id;
    } else if (ability.damageType) {
      const hits = ability.target === "allEnemies"
        ? enemies.map(e => ({ e, d: FG.calcDamage(unit, ability, e).amount }))
        : enemies.map(e => ({ e, d: FG.calcDamage(unit, ability, e).amount }));
      if (ability.volley) score = hits.reduce((s, h) => s + h.d, 0) / hits.length * Math.min(ability.volley.max, ability.volley.base + ability.volley.per * (unit.stack ? unit.stack.count : 0));   // Bullet Ballet: shots at random enemies
      else if (ability.target === "allEnemies") score = hits.reduce((s, h) => s + h.d, 0) / (ability.aoe === "split" ? hits.length : 1);   // a Split shares the damage
      else {
        const top = hits.sort((a, b) => b.d - a.d)[0];
        score = top.d; targetId = top.e.id;
      }
    }
    if (ability.ratFollow) score += FG.calcDamage(unit, { damageType: "magic", power: ability.ratFollow }, enemies[0]).amount * rats;
    if (ability.detonate) {   // worth roughly the blast damage of every rat that will be on the field
      const per = FG.calcDamage(unit, { damageType: "magic", power: FG.STACK_TYPES.rats.damagePerStack }, enemies[0]).amount;
      const extra = ability.target === "allEnemies" ? (ability.effects || []).reduce((n, e) => n + (e.type === "stacks" ? e.count : 0), 0) : 0;
      score += enemies.reduce((sum, e) => sum + (FG.stacksOf(e, ability.detonate) + extra) * per * 1.5, 0);
    }
    for (const e of ability.effects || []) {
      if (e.type === "implant") score += 200 * Math.min(2, enemies.length) / 2 + 60;
      else if (e.type === "extendDebuffs") score += 40;
      else if (e.type === "releaseCharge") {   // every stored rat becomes a stack (as far as there is room)
        const per = FG.calcDamage(unit, { damageType: "magic", power: FG.STACK_TYPES[e.stack].damagePerStack }, enemies[0]).amount;
        const room = enemies.reduce((n, x) => n + FG.STACK_TYPES[e.stack].max - FG.stacksOf(x, e.stack), 0);
        score += Math.min(unit.stack ? unit.stack.count : 0, room) * per * 0.8;
      }
      else if (e.type === "stacks" && e.id === "dread") score += e.count * (ability.target === "allEnemies" ? enemies.length : 1) * 35;   // more lifesteal and a bigger Soul Rend later
      else if (e.type === "stacks") {   // rats are worth the damage they will do later, discounted by the chance
        const per = FG.calcDamage(unit, { damageType: "magic", power: FG.STACK_TYPES.rats.damagePerStack }, enemies[0]).amount;
        score += (e.count + (e.adjacent || 0) * 2) * (e.chance === undefined ? 1 : e.chance / 100) * per * 0.8;
      } else if (e.type === "summon") score += (e.fill ? 3 - rats : Math.min(e.count, 3 - rats)) * 70 + 20;
      else if (e.type === "summonBoost") score += 100;
      else if (e.type === "heal") {   // worth the HP it would really restore (more when someone is in danger)
        const amount = e.power / 100 * (e.scale === "maxhp" ? unit.maxHp : FG.currentStat(unit, e.scale || "matk"));
        const gap = a => a.maxHp - a.hp, danger = a => (a.hp / a.maxHp < 0.4 ? 1.6 : 1);
        if (ability.target === "allAllies") score += allies.reduce((n, a) => n + Math.min(amount, gap(a)) * danger(a), 0) * 0.9;
        else {
          const t = lowest(allies);
          score += Math.min(amount, gap(t)) * danger(t) * 0.9;
          if (e.to !== "lowestAlly") targetId = t.id;
        }
      } else if (e.type === "cleanse") {   // a generic debuff on someone (unique ones such as [Venom] cannot be cleansed)
        const hurt = allies.map(a => ({ a, n: a.effects.filter(x => !x.good && !x.aura && !x.core && x.type !== "shield").length }))
          .sort((x, y) => y.n - x.n)[0];
        if (hurt && hurt.n) { score += 50; if (ability.target === "ally") targetId = hurt.a.id; }
      } else if (e.type === "energy") {
        score += allies.filter(a => a !== unit && a.kit && a.kit.ultimate && a.energy < FG.ultCost(a)).length * 30;
      } else if (e.type === "buff" && FG.NAMED_BUFFS[e.id] && FG.NAMED_BUFFS[e.id].effects.some(x => x.type === "regen" || x.type === "allyRegen")) {   // healing over time: what it would restore
        const per = FG.NAMED_BUFFS[e.id].effects.find(x => x.type === "regen" || x.type === "allyRegen").value * unit.maxHp;
        score += allies.reduce((n, a) => n + Math.min(per * (e.duration || 3), a.maxHp - a.hp + per), 0) * 0.6;
      } else if (e.type === "shield") {   // worth the extra absorb it adds (nothing for allies already shielded as much)
        const v = FG.estimateEffect(unit, e), who = ability.target === "allAllies" ? allies : [lowest(allies)];
        score += who.reduce((n, a) => n + Math.max(0, v - FG.shieldTotal(a)) * (heavyIds.has(a.id) ? 1.4 : 1), 0) * 0.7 + 20;
      }
      else if (e.type === "taunt") score += 120;
      else if (e.type === "setCharge" && e.id === "flourish") score += unit.stack && unit.stack.count < unit.stack.max ? 30 * Math.min(e.add, unit.stack.max - unit.stack.count) : 0;   // Polar: more dodge chance
      else if (e.type === "buff" && e.id === "spotlight") score += unit.effects.some(x => x.buffKey === "spotlight") ? 0 : 70;
      else if (e.type === "buff" && e.id === "waltz") score += allies.length * 45;
      else if (e.type === "buff" && e.id === "cutIn") {   // Polar steps in front of the ally an enemy is about to hit hardest
        const threat = a => enemies.reduce((n, f) => n + (f.intent && f.intent.move.target === "enemy" && f.intent.targetIds.includes(a.id) ? (f.intent.move.power || 50) * (f.intent.move.heavy ? 2.5 : 1) : 0), 0);
        const pick = FG.validTargets(state, unit, ability).filter(a => !a.effects.some(x => x.type === "cutIn")).map(a => ({ a, t: threat(a) * (a.hp / a.maxHp < 0.5 ? 1.5 : 1) })).sort((x, y) => y.t - x.t)[0];
        if (pick && pick.t > 0) { targetId = pick.a.id; score += 40 + pick.t * 0.8; } else score += 5;
      }
      else if (e.type === "provoke") {   // one enemy: the one about to hit someone else hardest with a single-target move (heavy first)
        const aimedElsewhere = f => f.intent && f.intent.move.target === "enemy" && f.intent.targetIds.some(id => id !== unit.id) && !f.effects.some(x => x.type === "provoke");
        const threat = f => (f.intent.move.power || 0) * (f.intent.move.heavy ? 2 : 1);
        const pick = enemies.filter(aimedElsewhere).sort((x, y) => threat(y) - threat(x))[0];
        if (pick) { if (!targetId) targetId = pick.id; score += (allies.length > 1 ? 90 : 10) + (pick.intent.move.heavy ? 140 : 0); }
        else score += 10;
        if (unit.hp / unit.maxHp < 0.35) score -= 150;   // not when he could not take the hits
      }
      else if (e.type === "consumeStacks") score += 0;   // (its worth is in the hit's bigger damage)
      else if (e.type === "cover") score += (e.all ? 150 : 110) * (allies.length > 1 ? 1 : 0.2) + ([...heavyIds].some(id => id !== unit.id) ? 120 : 0);
      else if (BUFFISH.has(e.type) || e.type === "batonPass") {
        if (e.to === "self") score += buffValue(state, unit, e, enemies);
        else if (ability.target === "allAllies") score += allies.reduce((n, a) => n + buffValue(state, a, e, enemies), 0);
        else if (ability.target === "self") score += buffValue(state, unit, e, enemies);
        else if (ability.target === "allEnemies") score += enemies.reduce((n, f) => n + debuffValue(state, f, e), 0);
        else if (ability.target === "enemy") {   // a debuff: on the damage target if there is one, else on the enemy it helps most
          if (!targetId) targetId = enemies.map(f => ({ f, v: debuffValue(state, f, e) })).sort((a, b) => b.v - a.v)[0].f.id;
          score += debuffValue(state, enemies.find(f => f.id === targetId) || enemies[0], e) * (ability.aoe === "blast" ? 1.6 : 1);
        }
        // ally-targeted buffs are scored below, per candidate ally
      }
      else score += 80;
    }
    if (ability.target === "ally" && (ability.effects || []).some(e => (BUFFISH.has(e.type) && e.id !== "cutIn") || e.type === "batonPass")) {   // pick the ally it helps most (usually the damage dealer)
      const best = effectWorth(state, unit, ability, FG.validTargets(state, unit, ability), enemies).sort((a, b) => b.value - a.value)[0];
      if (best) { score += best.value; targetId = best.unit.id; }
    }
    if (ability.hpCost) score -= ability.hpCost * unit.hp * (unit.hp / unit.maxHp < 0.4 ? 1.2 : 0.3);   // paying HP: cheap when healthy, costly when low
    const ls = unit.char && unit.char.passive && unit.char.passive.lifesteal;
    if (ls && ability.damageType && unit.hp < unit.maxHp) score += score * (ls + 0.04) * 0.6;   // lifesteal (Godking): the damage also heals
    if (cost && state.sp - cost < 1) score *= 0.7;       // conserve points
    if (key === "ultimate") score *= 1.5;
    if (key === "ultimate" && ability.pyre && ability.aoe === "split" && enemies.length > 1) score *= 0.45;   // Ashfall: worth waiting for a full bar (Full AoE) when there is more than one enemy
    if (!targetId && ability.target === "enemy") {   // no damage to compare: the middle enemy has the most neighbours
      let pool = FG.validTargets(state, unit, ability);
      if ((ability.effects || []).some(e => e.type === "implant")) pool = pool.filter(e => !e.effects.some(x => x.type === "implant")).concat(pool);
      targetId = (pool.length > 3 ? pool[0] : pool[Math.floor(pool.length / 2)]).id;
    }
    if (!best || score > best.score) best = { key, targetId: targetId || (ability.target === "ally" ? lowest(FG.validTargets(state, unit, ability).filter(a => !a.effects.some(x => x.type === "cover")).concat(FG.validTargets(state, unit, ability))).id : undefined), score };
  }
  return best;
};

// ---- the smart player ----
// Copy of a battle (units, effects, timeline, random numbers) for "what if" play. Static data (kits, moves, encounters) is shared.
FG.cloneState = state => {
  const seen = new Map(), shared = new Set(["char", "kit", "moves", "encounter"]);
  const copy = (v, key) => {
    if (v === null || typeof v !== "object" || shared.has(key)) return v;
    if (seen.has(v)) return seen.get(v);
    if (Array.isArray(v)) { const o = []; seen.set(v, o); v.forEach((x, i) => { o[i] = copy(x); }); return o; }
    const o = {}; seen.set(v, o);
    for (const k of Object.keys(v)) o[k] = copy(v[k], k);
    return o;
  };
  const { rng, events, log, ...rest } = state;
  const out = copy(rest);
  out.rng = FG.makeRng(rng.state()); out.events = []; out.log = [];
  out.autoEnemies = true;   // a lookahead copy plays the enemies' turns itself (the battle board steps them one by one)
  return out;
};

// Every (ability, target) the active ally could pick now.
FG.legalMoves = state => {
  const unit = state.allies[state.active], out = [];
  for (const { key, ability, usable } of FG.getActions(state)) {
    if (!usable) continue;
    if (ability.target === "enemy" || ability.target === "ally") for (const t of FG.validTargets(state, unit, ability)) out.push({ key, targetId: t.id });
    else out.push({ key, targetId: undefined });
  }
  return out;
};

// How good is a battle position for the party, compared with the start of a lookahead: damage dealt counts, damage taken
// and deaths count against, a little for energy (ultimates) and SP, and a win is worth a lot.
const worth = (before, after) => {
  const hp = list => list.reduce((n, u) => n + u.hp, 0);
  // only the enemies that were there at the start: in the Gauntlet a kill brings a fresh enemy in, and its HP is no loss
  // damage counts more on the enemies that hurt most for their HP (focus fire: a fragile hard hitter goes first), and a kill
  // ends its threat for good. One that is no longer on the field (its wave was cleared, a fresh enemy took its spot) fell too
  let dealt = 0;
  for (const id of before.ids) {
    const e = after.enemies.find(x => x.id === id), alive = Boolean(e && e.alive), w = before.danger.get(id) || 1;
    dealt += (before.hp.get(id) - (alive ? e.hp : 0)) * w + (alive ? 0 : 120 * w);
  }
  const taken = before.allyHp - hp(after.allies);
  const deaths = after.allies.filter(a => !a.alive).length - before.deaths;
  const energy = after.allies.reduce((n, a) => n + a.energy / FG.ultCost(a), 0) - before.energy;
  // allies left low are one hit from falling: a threat-aware player counts that risk, not just the deaths inside the lookahead
  const low = list => list.filter(a => a.alive && a.hp < a.maxHp * 0.25).length;
  const atRisk = low(after.allies) - before.low;
  return dealt + (lingering(after) - before.linger) - 0.7 * taken - 350 * deaths - 120 * atRisk + 25 * energy + 12 * (after.sp - before.sp) + (after.result === "won" ? 2500 : 0) - (after.result === "lost" ? 2500 : 0);
};
// What the party's own buffs and debuffs still in place are worth: the damage they add per round of ally actions and the
// damage they prevent per round of enemy actions, for the turns they have left (at most 3). Without it the short lookahead
// counted a 4-turn Pep Talk or Mlem's 3-turn debuffs only for the turn or two it saw, so supports looked weaker than they are.
const LINGER = new Set(["statMod", "damageDealt", "damageTaken", "weaknessMod", "dmgReduction"]);
const lingering = s => {
  const allyIds = new Set(s.allies.map(a => a.id));
  const ours = e => LINGER.has(e.type) && e.sourceId && allyIds.has(e.sourceId) && Number.isFinite(e.turns) && e.turns > 0;
  const allies = s.allies.filter(a => a.alive && !a.isSummon), foes = s.enemies.filter(e => e.alive && !e.isSummon);
  if (!allies.length || !foes.length) return 0;
  const units = allies.concat(foes), turns = [];
  for (const u of units) for (const e of u.effects) if (ours(e)) turns.push(e.turns);
  if (!turns.length) return 0;
  const measure = () => { let out = 0, inn = 0;
    for (const a of allies) for (const f of foes) { out += FG.calcDamage(a, probeOf(a), f).amount; inn += FG.calcDamage(f, probeOf(f), a).amount; }
    return { out, inn }; };
  const now = measure(), saved = units.map(u => u.effects);
  let raw;
  try { units.forEach(u => { u.effects = u.effects.filter(e => !ours(e)); }); raw = measure(); } finally { units.forEach((u, i) => { u.effects = saved[i]; }); }
  const left = Math.min(3, turns.reduce((n, x) => n + x, 0) / turns.length);
  return left * ((now.out - raw.out) / foes.length + 0.7 * (raw.inn - now.inn) / allies.length);
};
FG.lingering = lingering;
FG.lookaheadWorth = (before, after) => worth(snapshot(before), after);   // for tests and tools
// How dangerous each enemy is for its HP (its stronger attack stat x speed / HP left), as a weight around 1 (0.6 to 1.8).
const dangerWeights = s => {
  const foes = s.enemies.filter(e => e.alive && !e.isSummon);
  const raw = foes.map(e => Math.max(FG.currentStat(e, "atk"), FG.currentStat(e, "matk")) * FG.currentStat(e, "spd") * (1 + FG.effectSum(e, "damageDealt")) / Math.max(1, e.hp));
  const mean = raw.reduce((n, x) => n + x, 0) / Math.max(1, raw.length);
  return new Map(foes.map((e, i) => [e.id, Math.max(0.6, Math.min(1.8, 0.5 + 0.5 * raw[i] / mean))]));
};
const snapshot = s => ({ enemyHp: s.enemies.reduce((n, e) => n + (e.alive ? e.hp : 0), 0), ids: new Set(s.enemies.filter(e => e.alive).map(e => e.id)),
  hp: new Map(s.enemies.map(e => [e.id, e.alive ? e.hp : 0])), danger: dangerWeights(s), allyHp: s.allies.reduce((n, a) => n + a.hp, 0),
  deaths: s.allies.filter(a => !a.alive).length, low: s.allies.filter(a => a.alive && a.hp < a.maxHp * 0.25).length, energy: s.allies.reduce((n, a) => n + a.energy / FG.ultCost(a), 0), sp: s.sp, waveIndex: s.waveIndex, linger: lingering(s) });

// Lookahead player: for each legal move, copy the battle, play the move, let the simple player (autoChoose) carry on for
// a stretch of battle time (free turns cost no time, so they are rewarded), and keep the move with the best outcome.
//   horizon  battle time to look ahead (one enemy of speed 100 acts every 100)
//   samples  random futures per move (enemy targets and chances differ between them)
// Threat-aware: the lookahead stretches until every telegraphed heavy hit (a red intent) and a Chaos Orb's Cataclysm due soon
// have landed, so a move that prepares for them (Shield, Cover, a DEF buff, a heal held back) is scored by what it prevents.
const threatReach = state => {
  let time = 0, actions = 0;
  for (const e of state.enemies) {
    if (!e.alive || !e.intent || !e.intent.move.heavy) continue;
    time = Math.max(time, e.dist / Math.max(1, FG.currentStat(e, "spd")) + 15);
  }
  if (state.orb && state.orb.count <= 6) actions = state.orb.count + 1;
  return { time: Math.min(time, 600), actions };
};
FG.smartChoose = (state, { horizon = 230, samples = 2 } = {}) => {
  const moves = FG.legalMoves(state);
  if (moves.length <= 1) return moves[0] ? { key: moves[0].key, targetId: moves[0].targetId } : FG.autoChoose(state);
  const before = snapshot(state);
  const reach = threatReach(state);
  horizon = Math.max(horizon, reach.time);
  let best = null;
  for (const m of moves) {
    let total = 0;
    for (let k = 0; k < samples; k++) {
      const sim = FG.cloneState(state);
      sim.rng = FG.makeRng(state.rng.state() + 7919 * (k + 1));
      const t0 = sim.time, a0 = sim.actionCount;
      FG.act(sim, m.key, m.targetId);
      let guard = 0;
      while (sim.phase === "player" && (sim.time - t0 < horizon || sim.actionCount - a0 < reach.actions) && guard++ < 20) {
        const a = FG.autoChoose(sim);
        FG.act(sim, a.key, a.targetId);
      }
      total += worth({ ...before, enemyHp: before.enemyHp }, sim);
    }
    let score = total / samples;
    // a full bar held is energy wasted, and the short lookahead fires a held ultimate a turn later anyway (so both look alike):
    // a ready ultimate goes first unless something else is clearly better (Saffra's Pyre ultimate, usable before it is full: only when full)
    const unit = state.allies[state.active];
    if (m.key === "ultimate" && unit.energy >= FG.ultCost(unit)) score += Math.abs(score) * 0.15 + 60;
    if (!best || score > best.score) best = { key: m.key, targetId: m.targetId, score };
  }
  return best;
};

FG.autoFight = function (chars, encounter, seed, { smart = false } = {}) {
  const state = FG.startBattle(chars, encounter, seed);
  let guard = 0;
  while (state.phase === "player" && state.actionCount <= FG.BATTLE.maxActions && guard++ < 5000) {
    const a = smart ? FG.smartChoose(state) : FG.autoChoose(state);
    FG.act(state, a.key, a.targetId);
  }
  return state;
};

// Plays `fights` random-team battles per encounter. Returns win rates per encounter and per character.
FG.simulate = ({ fights = 500, only = null, seed = 12345, filterTeam = null, smart = false } = {}) => {
  const rng = FG.makeRng(seed);
  const byChar = {}, encounters = [];
  for (const [id, enc] of Object.entries(FG.encounters)) {
    if (only && only !== id) continue;
    let wins = 0, actions = 0, survivors = 0;
    for (let i = 0; i < fights; i++) {
      const team = rng.shuffle(FG.characters.slice()).slice(0, 3);
      const s = FG.autoFight(team, enc, i + 1, { smart });
      const won = s.result === "won";
      wins += won; actions += s.actionCount; survivors += s.allies.filter(a => a.alive).length;
      for (const c of team) {
        const r = byChar[c.name] || (byChar[c.name] = { n: 0, w: 0, role: c.role });
        r.n++; r.w += won;
      }
    }
    encounters.push({ id, name: enc.name, winRate: wins / fights, actions: actions / fights, survivors: survivors / fights });
  }
  return { fights, encounters, byChar };
};
