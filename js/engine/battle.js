// Turn-based battle engine. No DOM here, so it runs in the browser and in Node tests.
//
// Flow: startBattle -> repeat { getActions / act } until state.phase is "won" or "lost".
// Turn order: a speed timeline. Every unit has a distance to run (FG.BATTLE.turnDistance); each tick the unit
// with the least time left (distance / SPD) acts next, and everyone else's distance shrinks by the time passed.
// Ties go to allies left to right, then enemies left to right. There are no rounds, only actions
// (state.actionCount). Each enemy always shows its next move ("intent").

const B = () => FG.BATTLE;
const living = list => list.filter(u => u.alive);
const cap = (n, max) => Math.min(n, max);

FG.createAlly = (c, slot) => {
  const stats = FG.getStats(c);
  return {
    id: `ally${slot}`, side: "ally", name: c.name, slot, char: c,
    element: c.element, weakness: c.weakness, role: c.role,
    stats, hp: stats.hp, maxHp: stats.hp, alive: true, energy: 0, effects: [], dist: B().turnDistance,
    kit: FG.getKit(c), moveIndex: 0,
    ...(c.passive && c.passive.charge ? { stack: { id: c.passive.charge, name: FG.CHARGE_TYPES[c.passive.charge].name, icon: FG.CHARGE_TYPES[c.passive.charge].icon, count: Math.min(c.passive.chargeStart || 0, FG.CHARGE_TYPES[c.passive.charge].max), max: FG.CHARGE_TYPES[c.passive.charge].max } } : {}),   // a character's own resource (DRLa's [Tidal Charge]), shown as beads on the card
  };
};

// The skill point cap right now: the base cap plus every living ally's passive `maxSpBonus` (Oarebt).
FG.maxSp = state => B().maxSp + (state.maxSpBonus || 0) + living(state.allies).reduce((n, a) => n + ((passiveOf(a) || {}).maxSpBonus || 0), 0);   // maxSpBonus: Endless items

// What an ability costs in SP for this unit right now: a "skillDiscount" effect (Fired Up) lowers the cost of damaging skills.
FG.abilityCost = (unit, ability) => {
  if (unit.effects && unit.effects.some(e => e.type === "noSpCost")) return 0;   // Oarebt's [Fluffy Companion]
  if (ability.costCycle) return ability.costCycle[((unit.casts || {})[ability.name] || 0) % ability.costCycle.length];   // e.g. [0, 1]: free, then 1 SP, then free again
  const base = ability.cost || 0;
  if (!base || !ability.damageType || !unit.kit || unit.kit.basic === ability || unit.kit.ultimate === ability) return base;
  return Math.max(0, base - FG.effectSum(unit, "skillDiscount"));
};

// Energy needed for this unit's ultimate (set `energyCost` on the ultimate; stronger ults cost more).
FG.ultCost = unit => Math.round((unit.kit.ultimate.energyCost || B().energyDefaultUlt) * (unit.mods && unit.mods.ultCost || 1));   // unit.mods: Endless items (normal fights have none)
// Energy gained by using an ability: basics give a little, skills scale with their SP cost.
//   `energy` on an ability overrides that (used by free skills, which have no SP cost to scale from).
FG.energyGain = (key, ability) =>
  key === "ultimate" ? 0 : ability.energy !== undefined ? ability.energy : key === "basic" ? B().energyBasic : (B().energySkill[ability.cost] || 0);
// Saffra: her ultimate (`pyre: true`) fills only from [Pyre] (gainPyre), never from energy gains of any kind.
const isPyre = unit => Boolean(unit.kit && unit.kit.ultimate && unit.kit.ultimate.pyre);
const gainEnergy = (unit, n) => {
  if (isPyre(unit)) return;
  if (n > 0 && unit.mods && unit.mods.energyGain) n = Math.round(n * (1 + unit.mods.energyGain));   // Gauntlet: Battery Pack
  unit.energy = cap(unit.energy + n, FG.ultCost(unit));
};
const gainPyre = (state, unit, n) => {
  const full = FG.ultCost(unit), was = unit.energy;
  unit.energy = cap(unit.energy + n, full);
  if (was < full && unit.energy >= full) emit(state, { type: "pyreFull", targetId: unit.id });   // (a voice line: [Pyre] reached 100)
};

// Ids are `enemy<slot>` in wave 1 and `enemy<slot>w<wave>` after, so a new wave never reuses an id.
// scale: an encounter's { hp, atk, def, spd } multipliers (atk covers MATK too, def covers MDEF), so a fight can be tuned without changing monsters other fights share
FG.createEnemy = (id, slot, wave = 0, scale = null) => {
  const def = FG.enemies[id];
  const stats = Object.assign({}, def.stats);
  if (scale) {   // { hp, atk (ATK and MATK), def (DEF and MDEF), spd }
    stats.hp = Math.round(stats.hp * (scale.hp || 1));
    for (const k of ["atk", "matk"]) stats[k] = Math.round(stats[k] * (scale.atk || 1));
    for (const k of ["def", "mdef"]) stats[k] = Math.round(stats[k] * (scale.def || 1));
    stats.spd = Math.round(stats.spd * (scale.spd || 1));
    if (scale.boss && def.boss) {   // Endless only: bosses get their own multipliers on top
      const b = scale.boss;
      stats.hp = Math.round(stats.hp * (b.hp || 1));
      for (const k of ["atk", "matk"]) stats[k] = Math.round(stats[k] * (b.atk || 1));
      for (const k of ["def", "mdef"]) stats[k] = Math.round(stats[k] * (b.def || 1));
    }
  }
  return {
    id: wave === 0 ? `enemy${slot}` : `enemy${slot}w${wave}`, side: "enemy", name: def.name, ...(def.title ? { title: def.title } : {}), slot, defId: id,
    weaknesses: def.weaknesses.slice(), role: "Enemy", boss: !!def.boss,
    stats, hp: stats.hp, maxHp: stats.hp,
    alive: true, energy: 0, effects: [], dist: B().turnDistance, moves: def.moves, moveIndex: 0, intent: null,
    ...(def.enrage ? { enrage: def.enrage } : {}),
    ...(def.habit ? { habit: def.habit } : {}),   // targeting habit (see habitPick)
  };
};

// opts.autoEnemies: false when a UI wants to play enemy turns one at a time (see FG.stepEnemy).
FG.startBattle = (characters, encounter, seed = 1, opts = {}) => {
  const state = {
    rng: FG.makeRng(seed),
    allies: characters.map((c, i) => FG.createAlly(c, i)),
    encounter, waveIndex: 0, enemies: [],
    sp: B().startSp, active: 0, actionCount: 0, autoEnemies: opts.autoEnemies !== false,   // actionCount: how many units have acted so far
    time: 0, current: null, activeEnemy: null,                                   // the speed timeline (see nextTurn)
    phase: "player", result: null, log: [],
    summons: [], summonSeq: 0,   // rats and other summoned helpers (see addSummon)
    events: [],   // structured events (damage, heal, ...) the UI replays; see emit()
    track: { low: 1, falls: 0, threats: {}, windows: [], spGained: 0, spWasted: 0 },   // what the score reads (FG.battleScore): lowest party HP share, allies down, telegraphed heavy hits, enemy exposed windows, SP

  };
  for (const a of state.allies) a.squad = state.allies;   // so damage rules can see party-wide effects (Unyielding)
  if (opts.relic) FG.applyRelic(state, opts.relic);
  if (opts.setup) opts.setup(state);   // Endless mode: carried-over HP, items (js/engine/endless.js). Normal fights pass nothing
  for (const a of state.allies) if (a.stack) emit(state, { type: "charge", targetId: a.id, name: a.stack.name, count: a.stack.count, max: a.stack.max, silent: true });   // so the replay starts from the right beads
  spawnWave(state);
  nextTurn(state);
  runAutoEnemies(state);
  return state;
};

const spawnWave = state => {
  const enc = state.encounter, scale = (enc.waveScale && enc.waveScale[state.waveIndex]) || enc.scale;   // waveScale: per-wave scales (a Chaos boost on the orb's wave only)
  state.enemies = enc.waves[state.waveIndex].map((id, i) => FG.createEnemy(id, i, state.waveIndex, scale));
  log(state, `Wave ${state.waveIndex + 1}: ${state.enemies.map(e => e.name).join(", ")}`);
  emit(state, { type: "wave", index: state.waveIndex });
  if (!state.encounter.ambush) holdEnemies(state);
  planIntents(state);
  runHooks(state, "waveStart");
  if (state.encounter.orb) setupOrb(state);
};

// Enemies never open a fight (or a new wave): each one's first turn comes after every living ally's next turn, however fast it is.
// (A fight with `ambush: true` would let them strike first; none does yet.)
const holdEnemies = state => {
  const ahead = Math.max(0, ...living(state.allies).map(eta));
  for (const e of state.enemies) e.dist = Math.max(e.dist, ahead * SPD(e));   // a tie goes to the allies
};

const log = (state, text) => state.log.push(text);
// Events: act, damage, heal, effect, down, wave, end. Damage/heal carry hpAfter so a UI can replay HP changes.
const emit = (state, event) => state.events.push(event);

// ---- abilities available to the active character ----

// unit.basicSwap: a one-time replacement for the basic attack (Gauntlet: Megaphone's Encore after Oarebt's ultimate); the perk clears it once used
FG.abilityList = unit => [
  { key: "basic", ability: unit.basicSwap || unit.kit.basic },
  ...unit.kit.moves.map((m, i) => ({ key: `move${i}`, ability: m })),
  { key: "ultimate", ability: unit.kit.ultimate },
];

FG.getActions = state => {
  if (state.phase !== "player") return [];
  const unit = state.allies[state.active];
  return FG.abilityList(unit).map(({ key, ability }) => {
    let reason = null;
    if (key === "ultimate" && ability.pyre) { if (unit.energy < (ability.minEnergy || FG.ultCost(unit))) reason = "Not enough Pyre"; }
    else if (key === "ultimate" && unit.energy < FG.ultCost(unit)) reason = "Energy not full";
    else if (FG.abilityCost(unit, ability) > state.sp) reason = "Not enough skill points";
    else if (ability.byRats && !FG.summonsOf(state, unit).length) reason = "Needs a rat on the field";
    else if ((ability.effects || []).some(e => e.type === "releaseCharge") && !(unit.stack && unit.stack.count > 0)) reason = `No ${unit.stack ? unit.stack.name : "stacks"} left`;
    else if (ability.perStack && !FG.validTargets(state, unit, ability).length) reason = "No enemy has any " + FG.STACK_TYPES[ability.perStack.id].name.toLowerCase();
    return { key, ability, cost: FG.abilityCost(unit, ability), usable: !reason, reason };
  });
};

// ---- acting ----

// Saffra's Ashfall as it would be cast now: +perEnergy% per [Pyre] she has (all of it is spent), Split below a full bar, Full at a full bar.
// fullPower: the Full hit's power on each enemy (lower than the Split total: it lands on all of them).
FG.pyreAbility = (unit, ability) => { const full = unit.energy >= FG.ultCost(unit);
  return { ...ability, power: full && ability.fullPower ? ability.fullPower : ability.power + (ability.perEnergy || 0) * unit.energy, pyreSpent: unit.energy, aoe: full ? undefined : ability.aoe }; };

FG.act = (state, key, targetId) => {
  if (state.phase !== "player") throw new Error("Not the player phase");
  const unit = state.allies[state.active];
  const entry = FG.getActions(state).find(a => a.key === key);
  if (!entry) throw new Error(`Unknown ability ${key}`);
  if (!entry.usable) throw new Error(entry.reason);

  const targets = resolveTargets(state, unit, entry.ability, targetId);
  if (!targets.length) throw new Error("No valid target");

  state.actingUnit = unit;
  if (!unit.effects.some(e => e.type === "freeAction")) state.actionCount += 1;   // a turn given by Baton Pass ([Fired Up]) does not count as an action
  const cost = state.endless ? FG.Endless.costHook(state, unit, key, entry) : FG.abilityCost(unit, entry.ability);   // Endless items can make a skill free
  const spRaw = state.sp - cost + (entry.ability.spGain || 0);
  if (state.endless && spRaw > FG.maxSp(state)) { const per = FG.Endless.tweak(state, unit, "spOverflow", 0);   // Gauntlet: Overflow (SP past the max becomes energy)
    if (per) { gainEnergy(unit, per * (spRaw - FG.maxSp(state))); FG.Endless.flash(state, "overflow", `+${per * (spRaw - FG.maxSp(state))} energy`); } }
  if (state.track && entry.ability.spGain) { state.track.spGained += entry.ability.spGain; state.track.spWasted += Math.max(0, Math.min(entry.ability.spGain, spRaw - FG.maxSp(state))); }   // SP a basic attack could not bank
  state.sp = cap(spRaw, FG.maxSp(state));
  let ability = entry.ability;
  if (key === "ultimate" && ability.pyre) ability = FG.pyreAbility(unit, ability);   // Ashfall: stronger per [Pyre] spent, Full AoE at 100
  if (key === "ultimate") unit.energy = 0;
  else gainEnergy(unit, FG.energyGain(key, entry.ability));

  if (entry.ability.hpCost) payHp(state, unit, entry.ability.hpCost);
  if (state.endless && key.startsWith("move")) { const pact = FG.Endless.tweak(state, unit, "skillHpCost", 0); if (pact) payHp(state, unit, pact); }   // Gauntlet: Blood Pact   // Godking: his skills cost a share of his current HP
  state.actionHits = [];
  if (state.endless) { const used = state.endless.used || (state.endless.used = {}), k = `${unit.name}:${entry.ability.name}`; used[k] = (used[k] || 0) + 1; }   // Gauntlet: abilities used (Mlem's Ascension counts Littering)
  useAbility(state, unit, ability, targets);
  if (ability.pyreSpent >= FG.ultCost(unit)) { const back = state.endless ? FG.Endless.tweak(state, unit, "pyreRefund", 0) : 0;   // Gauntlet: Undying Ember gives half back after a full-Pyre Ashfall
    if (back) gainPyre(state, unit, Math.round(ability.pyreSpent * back)); }
  const hits = [...new Set(state.actionHits)]; state.actionHits = null;
  if (state.track) for (const w of state.track.windows) if (w.open) { w.acts += 1; if (hits.some(h => (h && h.id) === w.id || h === w.id)) w.hits += 1; }   // an exposed window: did this action go for it?
  runHooks(state, "allyActionEnd", unit, entry.ability, hits);
  if (entry.ability.costCycle) { unit.casts = unit.casts || {}; unit.casts[entry.ability.name] = (unit.casts[entry.ability.name] || 0) + 1; }
  else if (unit.casts) unit.casts = {};   // using anything else starts every cost cycle over
  tickEffects(state, unit);
  unit.dist = B().turnDistance;
  if (unit.keepDist !== undefined) { unit.dist = unit.keepDist; delete unit.keepDist; }   // an extra turn ([Tailwind]): its own next turn comes when it would have anyway
  if (unit.extraTurnPending) { delete unit.extraTurnPending; unit.keepDist = B().turnDistance; unit.dist = 0; }
  state.actingUnit = null;
  unit.onMovedTurn = false;
  if (unit.advancePending) { unit.advancePending = false; advanceBeforeEnemy(state, unit); }   // Baton Pass: her next turn slips in before the next enemy
  afterAction(state);
  runAutoEnemies(state);
};

// A burrowed enemy ([Burrowed], the Dune Tyrant's Burrow) is underground until its next turn: nothing of the party can reach it.
FG.isHidden = u => u.effects.some(e => e.type === "burrowed");
const reachable = list => list.filter(u => u.alive && !FG.isHidden(u));
FG.targetableEnemies = state => reachable(state.enemies);
const sideOf = (state, unit) => unit.side === "ally" ? state.allies : state.enemies;
const opposingSide = (state, unit) => unit.side === "ally" ? state.enemies : state.allies;

// Who can be chosen for this ability (the UI highlights these). Abilities that feed on stacks need a target with some.
FG.validTargets = (state, caster, ability) => {
  let pool = ability.target === "enemy" ? reachable(state.enemies) : ability.target === "ally" ? living(state.allies) : [];
  if ((ability.effects || []).some(e => (e.type === "cover" && !e.all) || e.type === "batonPass" || (e.type === "buff" && e.othersOnly))) pool = pool.filter(u => u !== caster);   // you cannot cover, pass the baton or Cut In for yourself
  return ability.perStack ? pool.filter(u => FG.stacksOf(u, ability.perStack.id)) : pool;
};

// Targets are relative to the caster. Single targets need a valid targetId.
const resolveTargets = (state, caster, ability, targetId) => {
  switch (ability.target) {
    case "self": return [caster];
    case "allEnemies": return caster.side === "ally" ? reachable(state.enemies) : living(state.allies);
    case "allAllies": return living(sideOf(state, caster));
    case "ally": return FG.validTargets(state, caster, ability).filter(u => u.id === targetId);
    case "enemy": return FG.validTargets(state, caster, ability).filter(u => u.id === targetId);
    default: throw new Error(`Bad target type ${ability.target}`);
  }
};

// ---- summons ----

FG.summonsOf = (state, owner) => state.summons.filter(s => s.alive && s.ownerId === owner.id);
const passiveOf = unit => (unit.char && unit.char.passive) || null;

// effect: { type:"summon", name, count | fill, max, hp, def, mdef }. Beyond `max` the oldest summon is replaced.
const addSummons = (state, owner, host, effect) => {
  const count = effect.fill ? Math.max(0, effect.max - FG.summonsOf(state, owner).length) : effect.count;
  for (let i = 0; i < count; i++) {
    const mine = FG.summonsOf(state, owner);
    if (mine.length >= effect.max) killSummon(state, mine[0], "replaced");
    const s = {
      id: `summon${state.summonSeq++}`, side: "ally", isSummon: true, name: effect.name || "Rat",
      ownerId: owner.id, hostId: host.id, element: owner.element,
      stats: { hp: effect.hp, atk: 0, matk: 0, def: effect.def || 0, mdef: effect.mdef || 0 },
      hp: effect.hp, maxHp: effect.hp, alive: true, energy: 0, effects: [],
    };
    state.summons.push(s);
    log(state, `  ${s.name} appears on ${host.name}`);
    emit(state, { type: "summon", id: s.id, name: s.name, hostId: host.id, ownerId: owner.id, hp: s.hp, maxHp: s.maxHp });
  }
};

// cause: "enemy" (killed in battle), "replaced" (pushed out by a newer one), "host" (the host was knocked out).
// The owner's passive (ratExplosion) decides what happens when one goes.
const killSummon = (state, s, cause) => {
  if (!s.alive) return;
  s.alive = false;
  log(state, `  ${s.name} is gone`);
  emit(state, { type: "summonDown", id: s.id, hostId: s.hostId, cause });
  const owner = state.allies.find(a => a.id === s.ownerId);
  const px = owner && owner.alive && passiveOf(owner) && passiveOf(owner).ratExplosion;
  if (!px) return;
  const foes = reachable(state.enemies);
  if (foes.length) {
    const foe = foes[Math.floor(state.rng.next() * foes.length)];
    dealDamage(state, owner, { damageType: "magic", power: px.power, target: "enemy" }, foe, { fromId: s.id });
  }
  gainEnergy(owner, px.energy);
  if (cause === "enemy") {
    const host = state.allies.find(a => a.id === s.hostId);
    if (host && host.alive) {
      dealDamage(state, owner, { damageType: "magic", power: px.hostPower, target: "enemy" }, host, { fromId: s.id, nonLethal: true });
    }
  }
};

// Each living summon of `owner` hits `primary` (or whatever is left). strike: { power, target, aoe?, adjacentPower? }
const summonStrikes = (state, owner, strike, primary) => {
  const boost = Math.max(0, 1 + FG.effectSum(owner, "summonBoost"));
  for (const s of FG.summonsOf(state, owner)) {
    const foes = reachable(state.enemies);
    if (!foes.length) break;
    if (!primary || !primary.alive || FG.isHidden(primary)) primary = foes[Math.floor(state.rng.next() * foes.length)];
    const targets = strike.target === "allEnemies" ? foes : [primary];
    emit(state, { type: "summonAct", id: s.id, hostId: s.hostId, targetId: primary.id });
    const ability = { damageType: "magic", power: strike.power, element: strike.element, target: strike.target,
      aoe: strike.aoe, adjacentPower: strike.adjacentPower };
    for (const hit of expandHits(state, owner, ability, targets)) {
      dealDamage(state, owner, ability, hit.unit, { mult: hit.mult * boost, fromId: s.id });
    }
  }
  return primary;
};

// ---- stacks (counters on a unit, see FG.STACK_TYPES) ----

FG.stacksOf = (unit, id) => { const e = unit.effects.find(x => x.type === "stacks" && x.id === id); return e ? e.count : 0; };

// Add stacks (up to the type's max). A new stack debuff takes a debuff slot like any other (oldest pushed out).
// A stack type's cap (a Gauntlet perk can raise it: Cheese Wheel lets [Rats] go to 7).
const volleyMax = (state, caster, ability) => state.endless ? FG.Endless.tweak(state, caster, "volleyMax", ability.volley.max) : ability.volley.max;   // Gauntlet: Showstopper (9 shots)
const stackMax = (state, id) => { const max = FG.STACK_TYPES[id].max; return state.endless ? FG.Endless.tweak(state, null, `stackMax:${id}`, max) : max; };
const addStacks = (state, target, id, n, ownerId) => {
  const def = FG.STACK_TYPES[id], max = stackMax(state, id);
  if (!target.alive || n <= 0) return 0;
  let e = target.effects.find(x => x.type === "stacks" && x.id === id);
  if (!e) {
    if (!makeRoom(state, target, def.good, true)) { noRoom(state, target, def.name, def.good); return 0; }
    e = { type: "stacks", id, count: 0, max, ownerId, turns: Infinity, buffKey: `stacks:${id}`, core: true,
      name: def.name, good: def.good, icon: def.icon, description: def.description.replace("{dmg}", def.damagePerStack) };
    target.effects.push(e);
  }
  e.max = max;
  const added = Math.min(max, e.count + n) - e.count;
  e.count += added;
  e.ownerId = ownerId;
  log(state, `  ${target.name}: ${def.name} x${e.count}`);
  emit(state, { type: "effect", targetId: target.id, label: `${def.name} x${e.count}`, kind: added ? "gain" : "refresh",
    name: `${def.name} x${e.count}`, good: def.good, stackId: id, stackCount: e.count });
  return added;
};

// Remove all stacks of a type from a unit and return how many there were.
const takeStacks = (unit, id) => {
  const n = FG.stacksOf(unit, id);
  unit.effects = unit.effects.filter(x => !(x.type === "stacks" && x.id === id));
  return n;
};

// Enemies standing next to `unit` in the row (living ones; `unit` itself may still count as standing).
// Gauntlet: Ripple Effect's share of a single-target hit that splashes onto the target's neighbours (0 without it). Allies only
// (not summons: the rats' strikes do not ripple), and only real attacks (a Burn or Venom tick is not one).
const rippleOf = (state, caster, ability) => state.endless && caster.side === "ally" && !caster.isSummon && ability.power && ability.damageType
  ? FG.Endless.tweak(state, caster, "ripple", 0) : 0;
// One single-target hit that does not come from picking the ability's targets: a volley shot (Bullet Ballet), a counter, a follow-up
// (DRLa), a Riposte, Pyre Ward. It ripples like any single-target attack (the neighbours are taken before the hit: it may fall).
const singleHit = (state, caster, ability, target, opts = {}) => {
  const ripple = rippleOf(state, caster, ability), hood = ripple && target.side === "enemy" ? neighbours(state, target) : [];
  dealDamage(state, caster, ability, target, opts);
  for (const unit of hood) if (unit.alive) dealDamage(state, caster, ability, unit, { mult: ripple });
};

const neighbours = (state, unit) => {
  const row = living(state.enemies);
  const i = row.indexOf(unit);
  return [row[i - 1], row[i + 1]].filter(u => u && !FG.isHidden(u));   // (a burrowed one is out of reach)
};

// ---- cover (Knot): single-target attacks on a covered ally hit its protector instead ----

// Polar's [Cut In] works the same way, once: `consume` (the enemy's action is happening now) uses it up.
FG.coverRedirect = (state, targets, consume = false) => {
  const out = [];
  for (const t of targets) {
    const e = t.effects && (t.effects.find(x => x.type === "cover") || t.effects.find(x => x.type === "cutIn"));
    const guard = e && state.allies.find(a => a.id === e.sourceId && a.alive);
    const hit = guard && guard !== t ? guard : t;
    if (consume && hit !== t && e.type === "cutIn") {
      t.effects = t.effects.filter(x => x.buffKey !== e.buffKey);
      log(state, `  ${guard.name} cuts in for ${t.name}`);
      emit(state, { type: "effect", targetId: t.id, label: `${e.name} used`, kind: "dispel", name: e.name, good: true });
    }
    if (!out.includes(hit)) out.push(hit);
  }
  return out;
};

// ---- dodging (Polar) ----
// An enemy attack on an ally can miss: no damage, none of its effects, and it is not a hit (no energy, no [Pyre], no [Lucky Seven]).
// The chance is the best of the ally's `dodge` effects (`value` %) and of its passive's `dodgeChance(state, owner, ability, p)`,
// which returns { chance, sure, taken } (Polar's Showoff: `sure` = a dodge for certain, `taken` = damage multiplier if it lands).
// The passive's `dodgeResult(state, owner, attacker, dodged, p)` hears how each roll on its owner went (after the damage when it lands).
// Reactions to a dodge (Polar's Riposte) wait until the enemy's action is over, like counters: the unitDodge hook.
// Returns null (no roll: this unit cannot dodge) or { dodged, taken, done() }.
const dodgeRoll = (state, caster, ability, target) => {
  if (caster.side !== "enemy" || target.side !== "ally" || target.isSummon || !target.alive || isDisabled(target)) return null;   // asleep or frozen: no dodging (and [Waltz] is kept)
  const p = passiveOf(target), own = p && p.hook && FG.PASSIVES[p.hook];
  let chance = Math.max(0, ...target.effects.filter(e => e.type === "dodge").map(e => e.value || 0)), sure = false, taken = 1;
  if (own && own.dodgeChance) { const r = own.dodgeChance(state, target, ability, p); chance = Math.max(chance, r.chance || 0); sure = Boolean(r.sure); taken = r.taken ?? 1; }
  const saver = target.effects.find(e => e.type === "sureDodge");   // [Waltz]: spent only when the attack would otherwise land
  if (chance <= 0 && !sure && !saver) return null;
  let dodged = sure || (chance > 0 && state.rng.next() * 100 < chance);
  if (!dodged && saver) {
    dodged = true;
    target.effects = target.effects.filter(e => e.buffKey !== saver.buffKey);
    emit(state, { type: "effect", targetId: target.id, label: `${saver.name} used`, kind: "dispel", name: saver.name, good: true });
  }
  const done = () => { if (own && own.dodgeResult) own.dodgeResult(state, target, caster, dodged, p); };
  if (dodged) {
    log(state, `  ${target.name} dodges!`);
    emit(state, { type: "dodge", targetId: target.id, attackerId: caster.id });
    done();
    if (state.queuedHits) state.queuedHits.push([target, caster, 0, "unitDodge"]);
    else runHooks(state, "unitDodge", target, caster, 0);
  }
  return { dodged, taken, done };
};

// Cover redirects single-target hits (never area attacks). One cover per protector (a new one replaces the old).
const applyCover = (state, caster, target, effect) => {
  if (!target.alive || target === caster) return;
  if (!effect.all) for (const a of state.allies) a.effects = a.effects.filter(e => !(e.type === "cover" && e.sourceId === caster.id));
  target.effects = target.effects.filter(e => !(e.type === "cover" && e.sourceId === caster.id));
  if (!makeRoom(state, target, true, true)) { noRoom(state, target, FG.COVER.name, true); return; }
  target.effects.push({ type: "cover", turns: effect.duration, buffKey: `cover:${caster.id}`, core: true, name: FG.COVER.name, good: true, icon: "guard",
    sourceId: caster.id, tickOn: "source", skipTick: true, description: `Single-target attacks hit ${caster.name} instead (not area attacks)` });
  log(state, `  ${target.name}: ${FG.COVER.name} by ${caster.name}`);
  emit(state, { type: "effect", targetId: target.id, label: FG.COVER.name, kind: "gain", name: FG.COVER.name, good: true });
};

// An ability that costs HP (`hpCost`: a share of the CURRENT HP, so it can never defeat its user).
const payHp = (state, unit, share) => {
  const cost = Math.min(unit.hp - 1, Math.floor(unit.hp * share));
  if (cost <= 0) return;
  unit.hp -= cost;
  log(state, `  ${unit.name} pays ${cost} HP`);
  emit(state, { type: "hpCost", targetId: unit.id, amount: cost, hpAfter: unit.hp });
  if (unit.side === "ally" && !unit.isSummon) runHooks(state, "allyHpLost", unit, cost);   // Saffra's [Pyre]
};

// ---- passive hooks ----
// A character's passive can name a handler in FG.PASSIVES (js/engine/passives.js): { id, hookName(state, owner, ...args, passive) }.
// Hooks run for every living ally whose passive has that hook. Hook points so far:
//   enemyTurnStart(enemy)  before an enemy acts (it may die here, then it skips its turn)
//   enemyTurnEnd(enemy)    after an enemy acted and is still alive
//   unitDown(unit)         a unit just reached 0 HP (its effects are still there)
//   unitHit(target, attacker, amount)  an ally was hit by an enemy and is still standing
//   unitDodge(target, attacker)  an ally dodged an enemy attack (after that enemy's action; Polar's Riposte)
//   damageDealt(caster, target, amount)  an ally just dealt `amount` damage to `target` (before it is removed if that was lethal; Godking's lifesteal)
//   allyActionEnd(caster, ability, hits)  an ally's action just finished; `hits` lists the living enemies it damaged (once each). Follow-ups (DRLa) react here
//   waveStart()            a wave of enemies just appeared (wave 1 included)
//   allyHit(target, attacker, amount, hadShield)  an enemy's attack hits an ally; `amount` is what gets past its shield, `hadShield` whether it had one up (Soloko)
//   debuffApplied(caster, target)  a debuff (or implanted weakness) was just put on `target` by `caster`
//   healDone(caster, target, healed)  `caster` just restored `healed` HP to `target` (only what was actually missing; Erlyn's [Tailwind])
//   allyHpLost(unit, amount)  an ally (not a summon) just lost `amount` HP, from a hit, a Burn or Venom, or HP paid for a skill (Saffra's [Pyre])
// Add a new hook point here when a kit first needs one.
// Asleep: a sleeping ally does not react (no counter, Riposte, Pyre Ward, follow-up, Tailwind...): its unitHit, unitDodge and
// allyActionEnd (for others' actions) hooks are skipped. A passive lists in `sleepless` the hooks that are not reactions (Godking's Dread).
const REACTIONS = ["unitHit", "unitDodge", "allyActionEnd"];
const runHooks = (state, name, ...args) => {
  for (const owner of living(state.allies)) {
    const p = passiveOf(owner), handler = p && p.hook && FG.PASSIVES[p.hook];
    if (!handler || !handler[name]) continue;
    if (REACTIONS.includes(name) && isDisabled(owner) && !(name === "allyActionEnd" && args[0] === owner) && !(handler.sleepless || []).includes(name)) continue;
    handler[name](state, owner, ...args, p);
  }
  if (state.endless) FG.Endless.itemHooks(state, name, args);   // Endless items react at the same moments (normal fights: no state.endless)
};

// ---- using abilities ----

// Turn chosen targets into [{ unit, mult }]: AoE rules decide how much of the damage each one takes.
//   aoe "split"  (on allEnemies): `power` is the total, shared evenly between living enemies
//   aoe "blast"  (on enemy): full hit on the target, half of it (blastAdjacent) on the enemies next to it in the row
//   neither: every target takes the full hit
const expandHits = (state, caster, ability, targets) => {
  if (ability.aoe === "split") return targets.map(unit => ({ unit, mult: 1 / targets.length }));
  if (ability.aoe === "blast" && targets.length === 1 && ability.power) {
    const row = living(opposingSide(state, caster)), i = row.indexOf(targets[0]);   // (a burrowed neighbour is skipped, not stepped over)
    const share = (ability.adjacentPower ?? ability.power * B().blastAdjacent) / ability.power;
    return [{ unit: targets[0], mult: 1 },
      ...[row[i - 1], row[i + 1]].filter(u => u && !FG.isHidden(u)).map(unit => ({ unit, mult: share }))];
  }
  const ripple = !ability.aoe && ability.target === "enemy" && targets.length === 1 ? rippleOf(state, caster, ability) : 0;   // Gauntlet: Ripple Effect (single-target hits splash the neighbours)
  if (ripple) return [{ unit: targets[0], mult: 1 }, ...neighbours(state, targets[0]).map(unit => ({ unit, mult: ripple }))];
  return targets.map(unit => ({ unit, mult: 1 }));
};

// Visual effect for area attacks: the UI plays a wave (split), a circle explosion (blast) or a bigger burst (full).
const emitAoeFx = (state, caster, ability, targets, hits) => {
  const kind = ability.aoe === "split" ? "split" : ability.aoe === "blast" ? "blast"
    : (ability.target === "allEnemies" || ability.target === "allAllies") && targets.length > 1 ? "full" : null;
  if (kind) emit(state, { type: "fx", kind, element: FG.abilityElement(caster, ability), primaryId: targets[0].id, style: ability.vfx, ids: [...new Set(hits.map(h => h.unit.id))], ...(ability.stacks ? { count: ability.stacks } : {}) });
};

const useAbility = (state, caster, ability, targets) => {
  if (caster.side === "enemy" && !state.queuedHits) {   // run the action, then the reactions to it
    state.queuedHits = [];
    try { useAbilityNow(state, caster, ability, targets); } finally { const q = state.queuedHits; state.queuedHits = null; for (const [t, c, amount, hook] of q) { if (hook === "wake") wake(state, t); else if (c.alive) runHooks(state, hook || "unitHit", t, c, amount); } }
    return;
  }
  useAbilityNow(state, caster, ability, targets);
};
const useAbilityNow = (state, caster, ability, targets) => {
  log(state, `${caster.name} uses ${ability.name}`);
  emit(state, { type: "act", casterId: caster.id, name: ability.name, cost: FG.abilityCost(caster, ability), spGain: ability.spGain || 0, dtype: ability.damageType, vfx: ability.vfx, element: FG.abilityElement(caster, ability),
    ...(ability.approach ? { approach: ability.approach } : {}), ...(ability.vfxOpt ? { vfxOpt: ability.vfxOpt } : {}), ult: Boolean(caster.kit && caster.kit.ultimate === ability), skill: Boolean(caster.kit && caster.kit.moves && caster.kit.moves.some(m => m.name === ability.name)),
    ...(ability.stackBonus && targets[0] ? { stacks: FG.stacksOf(targets[0], ability.stackBonus.id) } : {}),
    ...(ability.pyreSpent != null ? { stacks: ability.pyreSpent } : {}),   // Ashfall plays for the [Pyre] it spends
    ...(ability.volley ? { volley: Math.min(volleyMax(state, caster, ability), ability.volley.base + ability.volley.per * (caster.stack ? caster.stack.count : 0)) } : {}),   // Bullet Ballet: its shot count
    ...(ability.bonusVs && targets[0] ? { stacks: targets[0].effects.some(e => e.type === ability.bonusVs.effect) ? 1 : 0 } : {}) });   // Flare: count 1 on a Burning target
  const host = targets[0] || caster;
  const fx = ability.effects || [];
  for (const effect of fx.filter(e => e.before && e.to === "self")) applyEffect(state, caster, caster, effect);   // up before the hits (Godking's [Communion])
  for (const effect of fx.filter(e => e.type === "summon")) addSummons(state, caster, host, effect);

  let effectTargets = targets;   // a Blast's effects land on everything it hits, adjacent enemies included
  let last = targets[targets.length - 1];
  const dodged = new Set();   // allies who dodged this attack: its effects miss them too
  if (ability.volley) {   // Polar's Bullet Ballet: `base` shots + `per` per stack of his own resource (up to `max`), each at a random enemy
    const v = ability.volley, n = Math.min(volleyMax(state, caster, ability), v.base + v.per * (caster.stack ? caster.stack.count : 0));
    for (let i = 0; i < n; i++) {
      const foes = reachable(opposingSide(state, caster));
      if (!foes.length) break;
      singleHit(state, caster, ability, foes[Math.floor(state.rng.next() * foes.length)], {});
    }
  } else if (ability.byRats) {
    last = summonStrikes(state, caster, ability, targets[0]);
  } else {
    if (ability.perStack) {   // damage grows with the target's stacks; the stacks stay
      for (const unit of targets) {
        const n = FG.stacksOf(unit, ability.perStack.id);
        if (n && ability.damageType) dealDamage(state, caster, { ...ability, power: ability.perStack.power * n }, unit, {});
      }
    } else {
      const hits = expandHits(state, caster, ability, targets);
      if (ability.aoe === "blast") effectTargets = hits.map(h => h.unit);
      if (ability.damageType && (ability.power || ability.maxHpShare)) emitAoeFx(state, caster, ability, targets, hits);
      const splash = ability.stackBonus && state.endless && caster.side === "ally" ? FG.Endless.tweak(state, caster, "stackHitSplash", 0) : 0;   // Gauntlet: Hollow Throne
      const splashDread = splash && targets[0] ? FG.stacksOf(targets[0], ability.stackBonus.id) : 0;   // the splash is a share of the MAIN hit (its stacks)
      for (const { unit, mult } of hits) {   // an enemy's single-target hit on a covered ally lands on the protector instead (area attacks are not stopped)
        if (!(ability.damageType && (ability.power || ability.maxHpShare))) continue;
        const t = caster.side === "enemy" && ability.target !== "allEnemies" ? FG.coverRedirect(state, [unit])[0] : unit;
        if (t !== unit && state.orb) orbDeny(state, t);   // Chaos Orb (Briar): a Cover or Cut In took the hit
        const roll = dodgeRoll(state, caster, ability, t);   // Polar / [Waltz]: the attack may miss
        if (roll && roll.dodged) { dodged.add(t); if (state.orb) orbDeny(state, t); continue; }
        dealDamage(state, caster, ability, t, { mult: mult * (roll ? roll.taken : 1) });
        if (roll) roll.done();
      }
      if (splash && targets[0]) for (const next of neighbours(state, targets[0]))
        dealDamage(state, caster, { ...ability, power: ability.power + ability.stackBonus.power * splashDread, stackBonus: null }, next, { mult: splash });
    }
    if (ability.ratFollow && reachable(state.enemies).length) {
      summonStrikes(state, caster, { power: ability.ratFollow, target: "enemy" }, targets[0]);
    }
  }
  if (caster.side === "enemy" && ability.target !== "allEnemies") effectTargets = [...new Set(effectTargets.map(u => FG.coverRedirect(state, [u])[0]))];   // single-target debuffs go to the protector too
  if (dodged.size) effectTargets = effectTargets.filter(u => !dodged.has(u));
  for (const target of effectTargets) {
    for (const effect of fx) {
      if (effect.type === "summon" || effect.to === "self" || effect.to === "allies" || effect.to === "boss" || effect.to === "lowestAlly") continue;
      if (effect.to === "target" && target !== targets[0]) continue;   // main target only (not the neighbours of a Blast)
      applyEffect(state, caster, target, effect);
    }
  }
  for (const effect of fx.filter(e => e.to === "self" && e.type !== "summon" && !e.before)) applyEffect(state, caster, caster, effect);
  for (const effect of fx.filter(e => e.to === "allies")) for (const ally of living(sideOf(state, caster))) applyEffect(state, caster, ally, effect);
  for (const effect of fx.filter(e => e.to === "lowestAlly")) {   // the caster's ally with the lowest HP % (Erlyn's Leaf Gust)
    const pick = living(sideOf(state, caster)).sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0];
    if (pick) applyEffect(state, caster, pick, effect);
  }
  for (const effect of fx.filter(e => e.to === "boss")) {   // the Sand Scarab's Carapace: on its side's boss (or itself if there is none left)
    const boss = living(sideOf(state, caster)).find(u => u.boss) || caster;
    applyEffect(state, caster, boss, effect);
  }
  if (ability.detonate) {   // set the stacks off now (the stack type's detonate decides whether some come back)
    emit(state, { type: "pause", ms: 600 });   // lets the screen show the new stacks before they go off
    for (const unit of reachable(opposingSide(state, caster))) {
      if (FG.stacksOf(unit, ability.detonate)) FG.STACK_TYPES[ability.detonate].detonate(state, caster, unit, ability.name);
    }
  }
};

// opts: mult (share of the damage), nonLethal (leave 1 HP), fromId (the summon that dealt it)
// Support credit for the end-of-fight scoreboard: how much more this hit does because of each OTHER ally's effects
// (their buffs on the attacker, their debuffs and implanted weaknesses on the target), worked out by recalculating
// the hit without that ally's effects. Returns { allyId: extra damage } or null. Never changes the battle.
const supportBoost = (state, caster, ability, target, base, mult) => {
  const self = caster.isSummon ? caster.ownerId : caster.id;
  const allies = new Set(state.allies.map(a => a.id));
  const credit = e => e.sourceId && e.sourceId !== self && allies.has(e.sourceId);
  const srcs = new Set([...caster.effects.filter(e => e.good && credit(e)), ...target.effects.filter(e => !e.good && credit(e))].map(e => e.sourceId));
  if (!srcs.size) return null;
  const out = {};
  for (const id of srcs) {
    const ce = caster.effects, te = target.effects;
    caster.effects = ce.filter(e => !(e.good && e.sourceId === id));
    target.effects = te.filter(e => !(!e.good && e.sourceId === id));
    let without;
    try { without = FG.calcDamage(caster, ability, target).amount; } finally { caster.effects = ce; target.effects = te; }
    const extra = Math.round((base - without) * mult);
    if (extra > 0) out[id] = extra;
  }
  return Object.keys(out).length ? out : null;
};

// Boss signatures that react to the party's hits (docs/BATTLE_DESIGN.md, "Boss identities"):
//   Mirage Veil (the Petal Kitsune, `reflect` part): a single-target hit sends a share back at the attacker (never lethal,
//     no reactions); an area hit breaks the Veil.
//   Quench (the Magma Wyrm, def.quench { elements, stack }): a hit of those elements takes one stack off it, once per action.
const bossSignatures = (state, caster, ability, target, remaining, element, opts) => {
  if (opts.reflected || opts.dot) return;
  const area = ability.target === "allEnemies" || ability.aoe;
  const veil = FG.effectSum(target, "reflect");
  if (veil > 0 && area) {
    const name = (target.effects.find(e => e.type === "reflect") || {}).name || "Mirage Veil";
    target.effects = target.effects.filter(e => e.type !== "reflect");
    log(state, `  ${target.name}'s ${name} breaks`);
    emit(state, { type: "effect", targetId: target.id, label: `${name} breaks`, kind: "dispel", name, good: true });
  } else if (veil > 0 && remaining > 0 && caster.alive && !caster.isSummon) {
    dealDamage(state, target, { name: "Mirage", damageType: "magic", element: "None", target: "enemy" }, caster, { fixed: Math.round(remaining * veil), reflected: true, nonLethal: true });
  }
  const q = (FG.enemies[target.defId] || {}).quench;
  if (q && q.elements.includes(element) && target._quenchedAt !== state.actionCount && FG.stacksOf(target, q.stack) > 0) {
    target._quenchedAt = state.actionCount;
    const e = target.effects.find(x => x.type === "stacks" && x.id === q.stack);
    if (e.count <= 1) takeStacks(target, q.stack); else e.count -= 1;
    log(state, `  ${target.name} is quenched: ${FG.STACK_TYPES[q.stack].name} x${FG.stacksOf(target, q.stack)}`);
    emit(state, { type: "stacks", targetId: target.id, stackId: q.stack, stackCount: FG.stacksOf(target, q.stack), consumed: 1 });
  }
};
// Damage multipliers of enemy signature moves, on top of calcDamage. The board's damage warnings use it too (FG.expectedHit).
//   shatter 1                     Rime Shatter: that much more to a Frozen target
//   exploits { buff, value }      more to a target carrying that named buff (Rime Shatter on the Chilled, Deadeye Shot on the Spotted)
//   feedsOnBuffs 0.25             Nine-Tail Blaze: more per generic buff the target carries
//   choir 0.2                     Void Nova: more per other enemy standing
const signatureMult = (state, caster, ability, target) => {
  let m = 1;
  const x = ability.exploits;
  if (ability.shatter && isFrozen(target)) m *= 1 + ability.shatter;   // Frozen and Chilled do not add up
  else if (x && target.effects.some(e => e.buffKey === x.buff)) m *= 1 + x.value;
  if (ability.feedsOnBuffs && target.side === "ally") m *= 1 + ability.feedsOnBuffs * FG.buffList(target).filter(b => b.good && !b.core && !b.aura).length;
  if (ability.choir) m *= 1 + ability.choir * living(sideOf(state, caster)).filter(u => u !== caster).length;
  return m;
};
FG.expectedHit = (state, caster, ability, target) => {
  const d = FG.calcDamage(caster, ability, target), m = signatureMult(state, caster, ability, target);
  return m === 1 ? d : { ...d, amount: Math.max(1, Math.round(d.amount * m)) };
};
const dealDamage = (state, caster, ability, target, opts = {}) => {
  let { amount, weak, element } = opts.fixed != null ? { amount: opts.fixed, weak: false, element: ability.element || "None" } : FG.calcDamage(caster, ability, target);   // fixed: a set amount (Gauntlet: Thorny Mittens)
  let mult = opts.mult ?? 1;
  if (target.isSummon && caster.side === "enemy" && ability.target === "allEnemies") mult *= B().summonAoeTaken;
  const shatters = ability.shatter && isFrozen(target);   // Rime Shatter: more damage to a Frozen target, and the ice breaks
  mult *= signatureMult(state, caster, ability, target);
  const boost = caster.side === "ally" && target.side === "enemy" ? supportBoost(state, caster, ability, target, amount, mult) : null;
  if (mult !== 1) amount = Math.max(1, Math.round(amount * mult));
  let remaining = amount, shielded = null;
  const hadShield = target.effects.some(e => e.type === "shield" && e.value > 0);   // Soloko's [Lucky Seven]: hits on shielded allies
  for (const e of ability.pierce ? [] : target.effects.filter(e => e.type === "shield")) {   // pierce: goes straight through Shields (Deadeye Shot, the Dune Tyrant's Eruption)
    const soaked = Math.min(e.value, remaining);
    if (soaked > 0 && e.sourceId) (shielded = shielded || {})[e.sourceId] = (shielded[e.sourceId] || 0) + soaked;
    e.value -= soaked;
    remaining -= soaked;
  }
  target.effects = target.effects.filter(e => e.type !== "shield" || e.value > 0);
  if (target.side === "ally" && !target.isSummon && caster.side === "enemy" && !opts.reflected) runHooks(state, "allyHit", target, caster, remaining, hadShield);   // remaining: what got past the shield; hadShield: it had one up when hit (Soloko's [Lucky Seven])
  if (opts.nonLethal) remaining = Math.min(remaining, Math.max(0, target.hp - 1));
  const hpBefore = target.hp;
  target.hp = Math.max(0, target.hp - remaining);
  const soakedTotal = amount - remaining;
  log(state, remaining > 0 || !soakedTotal
    ? `  ${target.name} takes ${remaining} ${element} damage${weak ? " (weakness!)" : ""}${soakedTotal ? ` (shield absorbs ${soakedTotal})` : ""}`
    : `  ${target.name}'s shield absorbs ${soakedTotal} ${element} damage`);
  if (state.endless && caster.side === "ally" && !caster.isSummon) {   // Gauntlet: each ally's biggest hit (DRLa's Ascension)
    const big = state.endless.bigHit || (state.endless.bigHit = {});
    if (remaining > (big[caster.name] || 0)) big[caster.name] = remaining;
  }
  emit(state, { type: "damage", targetId: target.id, amount: remaining, weak, element, dtype: ability.damageType, vfx: ability.vfx, hpAfter: target.hp,
    shieldAfter: FG.shieldTotal(target), fromId: opts.fromId, by: caster.isSummon ? caster.ownerId : caster.id, ...(boost && { boost }), ...(shielded && { shielded }),   // by: who dealt it (a summon counts for its owner)
    ...(ability.stackBonus && { stacks: FG.stacksOf(target, ability.stackBonus.id) }) });
  if (target.side === "ally" && !target.isSummon) gainEnergy(target, B().energyOnHit);
  if (target.side === "ally" && !target.isSummon && hpBefore > target.hp) runHooks(state, "allyHpLost", target, hpBefore - target.hp);   // Saffra's [Pyre]
  if (caster.side === "ally") { runHooks(state, "damageDealt", caster, target, remaining); if (state.actionHits && target.side === "enemy" && !target.isSummon) state.actionHits.push(target); }
  if (state.endless && !target.isSummon) FG.Endless.itemHooks(state, "hit", [caster, target, remaining]);   // Endless items (lifesteal, kills...)
  if (caster.side === "ally" && target.side === "enemy" && !target.isSummon) {   // for enemy targeting habits: who hit it last, who dealt the most
    const by = caster.isSummon ? caster.ownerId : caster.id;
    target.lastHitBy = by;
    const dealt = state.dealtBy || (state.dealtBy = {});
    dealt[by] = (dealt[by] || 0) + remaining;
    const grudge = target.grudge || (target.grudge = {});   // the Grudge habit (Thunderhorn): who has hurt THIS enemy most
    grudge[by] = (grudge[by] || 0) + remaining;
    if ((FG.enemies[target.defId] || {}).herd)   // the Bolt Beetle: what hurts it also angers the grudge-holder (Kragga)
      for (const u of living(state.enemies)) if (u !== target && u.habit === "grudge") (u.grudge || (u.grudge = {}))[by] = (u.grudge[by] || 0) + remaining;
    bossSignatures(state, caster, ability, target, remaining, element, opts);
  }
  if (shatters && target.alive) {
    target.effects = target.effects.filter(e => e.type !== "freeze");
    log(state, `  ${target.name}'s ice shatters`);
    emit(state, { type: "effect", targetId: target.id, label: "Shattered", kind: "dispel", name: "Frozen", good: false });
  }
  if (state.orb && caster.side === "ally" && target.id === state.orb.carrierId) orbDamage(state, ability, amount, weak, element, opts, boost);   // Chaos Orb: the right hits crack it
  if (state.orb && caster.side === "enemy" && target.side === "ally" && amount > 0 && remaining === 0 && !target.isSummon) orbDeny(state, target);   // Chaos Orb (Briar): a hit a Shield soaked whole
  if (target.hp === 0) {
    if (target.isSummon) { killSummon(state, target, "enemy"); return; }
    runHooks(state, "unitDown", target);
    target.alive = false;
    if (target.side === "ally" && state.track) state.track.falls += 1;
    state.sp = Math.min(state.sp, FG.maxSp(state));
    target.effects = [];
    log(state, `  ${target.name} is down`);
    emit(state, { type: "down", targetId: target.id });
    for (const u of state.allies.concat(state.enemies)) if (u.effects.some(e => e.type === "venom" && e.sourceId === target.id)) {   // its [Venom] dies with it
      u.effects = u.effects.filter(e => !(e.type === "venom" && e.sourceId === target.id));
      emit(state, { type: "effect", targetId: u.id, label: "Venom fades", kind: "dispel", name: "Venom", good: false });
    }
    for (const u of state.allies.concat(state.enemies)) {   // named effects marked `fades` end with whoever gave them (Chilled, Spotted, Vanity)
      const gone = u.effects.filter(e => e.sourceId === target.id && (FG.NAMED_BUFFS[e.buffKey] || {}).fades);
      if (!gone.length) continue;
      u.effects = u.effects.filter(e => !gone.includes(e));
      for (const name of new Set(gone.map(e => e.name))) emit(state, { type: "effect", targetId: u.id, label: `${name} fades`, kind: "dispel", name, good: gone.find(e => e.name === name).good });
    }
    const gasp = (FG.enemies[target.defId] || {}).lastGasp;   // the Ember Imp: its fire goes into the boss when it falls
    if (gasp && target.side === "enemy") for (const u of living(state.enemies)) if (u.boss) addStacks(state, u, gasp.stack, gasp.count, target.id);
    if (target.side === "enemy") {
      if (living(state.enemies).length && !reachable(state.enemies).length) for (const u of living(state.enemies)) surface(state, u);   // never leave the party with nothing to hit
      for (const u of living(state.enemies)) if (u.intent && u.intent.move !== moveFor(state, u)) planIntent(state, u);   // an announced Burrow with nobody left to hide behind becomes its `alone` move
    }
    if (target.side === "ally") {
      for (const s of FG.summonsOf(state, target)) killSummon(state, s, "host");
      // a defeated protector's covers end
      for (const a of state.allies) a.effects = a.effects.filter(e => !(e.type === "cover" && e.sourceId === target.id));
      if (state.endless) FG.Endless.allyDown(state, target);   // Endless items can bring them back (Second Wind)
    }
    if (target.side === "enemy" && state.endless) FG.Endless.itemHooks(state, "kill", [caster, target]);
  } else if (target.side === "enemy" && target.enrage && !target.enraged && target.hp <= target.maxHp * target.enrage.at) {
    enrage(state, target);
  } else if (target.side === "ally" && !target.isSummon && caster.side === "enemy" && !opts.reflected) {   // a reflected hit draws no reaction
    if (state.queuedHits) state.queuedHits.push([target, caster, remaining]);   // an enemy action finishes before any reaction (Knot's counter) happens
    else runHooks(state, "unitHit", target, caster, remaining);
  }
  if (target.alive && !opts.dot && isAsleep(target)) {   // a hit wakes it, once the attacker's action is over (so the waking hit draws no counter)
    if (state.queuedHits) state.queuedHits.push([target, caster, 0, "wake"]);
    else wake(state, target);
  }
};
const wake = (state, unit) => {
  const sleep = unit.alive && unit.effects.find(e => e.type === "sleep");
  if (!sleep) return;
  unit.effects = unit.effects.filter(e => e.type !== "sleep");
  log(state, `  ${unit.name} wakes up`);
  emit(state, { type: "effect", targetId: unit.id, label: "Wakes up", kind: "dispel", name: sleep.name || "Asleep", good: false });
};

// A boss with `enrage: { at, moves, effects, say }` (data/enemies.js) changes at that share of its HP: new move cycle (from its start),
// its `effects` on itself for the rest of the fight, a banner on screen. Its announced move is re-planned from the new cycle.
const enrage = (state, enemy) => {
  const E = enemy.enrage;
  enemy.enraged = true; enemy.moves = E.moves; enemy.moveIndex = 0;
  log(state, `${enemy.name} is enraged!`);
  emit(state, { type: "enrage", targetId: enemy.id, name: enemy.name, say: E.say || `${enemy.name} is enraged!` });
  for (const effect of E.effects || []) applyEffect(state, enemy, enemy, { ...effect, duration: Infinity });
  planIntent(state, enemy);
};
const surface = (state, u) => {
  if (!FG.isHidden(u)) return;
  u.effects = u.effects.filter(e => e.type !== "burrowed");
  log(state, `  ${u.name} surfaces`);
  emit(state, { type: "burrow", targetId: u.id, hidden: false });
};

// ---- buffs and debuffs (rules in data/buffs.js) ----

const STAT_NAME = { atk: "ATK", matk: "MATK", def: "DEF", mdef: "MDEF", spd: "SPD" };

// Describe one effect from an ability as a buff: { key, name, good, icon, description?, parts }.
// The key says what counts as "the same buff": same name and same values never stack.
FG.buffSpec = effect => {
  if (effect.type === "buff") {
    const def = FG.NAMED_BUFFS[effect.id];
    if (!def) throw new Error(`Unknown named buff ${effect.id}`);
    return { key: effect.id, name: def.name, good: def.good !== false, icon: def.icon, description: def.description, tickOn: def.tickOn, skipTick: effect.skipTick, unique: def.unique, untilUsed: def.untilUsed, aura: def.aura, core: !def.generic,
      parts: def.effects.map(p => ({ ...p })) };
  }
  const v = effect.value || 0, el = effect.element ? ` ${effect.element}` : "";
  let name, good, icon;
  if (effect.type === "statMod") { name = `${STAT_NAME[effect.stat]} ${v > 0 ? "Up" : "Down"}`; good = v > 0; icon = effect.stat; }
  else if (effect.type === "damageDealt") { name = `Damage ${v > 0 ? "Up" : "Down"}`; good = v > 0; icon = "dmg"; }
  else if (effect.type === "dmgReduction") { name = "Guard"; good = true; icon = "guard"; }
  else if (effect.type === "damageTaken") { name = v < 0 ? `Guard${el}` : `Vulnerable${el}`; good = v < 0; icon = v < 0 ? "guard" : "vuln"; }
  else if (effect.type === "summonBoost") { name = "Summon Damage Up"; good = true; icon = "dmg"; }
  else if (effect.type === "taunt") { name = "Taunt"; good = true; icon = "taunt"; }
  else if (effect.type === "provoke") { name = FG.PROVOKE.name; good = false; icon = "provoke"; }
  else throw new Error(`Bad effect type ${effect.type}`);
  return { key: effect.type === "taunt" || effect.type === "provoke" ? effect.type : `${name}:${v}`, name, good, icon,
    parts: [{ type: effect.type, stat: effect.stat, element: effect.element, value: v }] };
};

// A unit's active buffs and debuffs as a list, oldest first: [{ key, name, good, icon, turns, parts }].
// A character's unique effect that is a buff (aura: Knot's [Unyielding]) takes no slot and is left out unless `auras` is set.
// A Shield is a state of its own (shown on the HP bar): never in this list, so it takes no buff slot and is never pushed out.
FG.buffList = (unit, { auras = false } = {}) => {
  const out = new Map();
  for (const e of unit.effects) {
    if (e.type === "shield" || (e.aura && !auras)) continue;
    if (!out.has(e.buffKey)) out.set(e.buffKey, { key: e.buffKey, name: e.name, good: e.good, icon: e.icon,
      description: e.description, turns: e.turns, parts: [], ...(e.core ? { core: true } : {}) });
    if (e.type === "stacks") out.get(e.buffKey).count = e.count;
    out.get(e.buffKey).parts.push(e);
  }
  return [...out.values()];
};

// Make room for one more buff (or debuff). Returns false when there is none (the new one then fails).
// UNIQUE effects ([bracketed] in kit text: a character's named buff, Rats, Dread, an implanted Weakness, Cover, Venom; `core: true`
// in the engine, see data/buffs.js) and GENERIC ones (ATK +20%, Provoke, Paralyzed, Asleep...) have separate slots on each side:
// coreSlots unique ones, maxBuffs / maxDebuffs generic ones.
//   * generic: when full, the oldest generic one of that side is pushed out to make room
//   * unique: never pushed out; when full, the new one fails to apply
const makeRoom = (state, target, good, core = false) => {
  const same = FG.buffList(target).filter(b => b.good === good && !!b.core === core);
  if (same.length < (core ? B().coreSlots : good ? B().maxBuffs : B().maxDebuffs)) return true;
  if (core) return false;
  const oldest = same[0];
  target.effects = target.effects.filter(e => e.buffKey !== oldest.key);
  log(state, `  ${target.name} loses ${oldest.name}`);
  emit(state, { type: "effect", targetId: target.id, label: `${oldest.name} dispelled`, kind: "dispel", name: oldest.name, good, shieldAfter: FG.shieldTotal(target) });
  return true;
};
// A unique effect that found no free unique slot: it fails (shown as "No room for X").
const noRoom = (state, target, name, good) => {
  log(state, `  ${target.name}: no room for ${name}`);
  emit(state, { type: "effect", targetId: target.id, label: `No room for ${name}`, kind: "fail", name, good });
};

// A buff a unit gives itself during its own action does not lose a turn at the end of that action: it starts counting on its NEXT turn.
const ownAction = (state, caster, target) => Boolean(caster) && caster === target && state.current === caster;

const applyBuff = (state, target, spec, duration, caster) => {
  if (spec.untilUsed) duration = Infinity;   // [Waltz]: no turn count, it stays until it is used
  if (spec.unique && caster) {   // a "unique" buff (DRLa's [Marked]) lives on one unit per caster: putting it elsewhere takes it off the old one
    for (const u of [...state.allies, ...state.enemies]) if (u !== target && u.effects.some(e => e.buffKey === spec.key && e.sourceId === caster.id)) {
      u.effects = u.effects.filter(e => !(e.buffKey === spec.key && e.sourceId === caster.id));
      emit(state, { type: "effect", targetId: u.id, label: `${spec.name} moves`, kind: "dispel", name: spec.name, good: spec.good, shieldAfter: FG.shieldTotal(u) });
    }
  }
  const existing = target.effects.filter(e => e.buffKey === spec.key);
  const skip = spec.skipTick || ownAction(state, caster, target);
  if (existing.length && spec.noRefresh) {   // [Venom]: a new one does nothing while one is on (it would only push its burst back)
    log(state, `  ${target.name}: already has ${spec.name}`);
    emit(state, { type: "effect", targetId: target.id, label: `${spec.name} already on`, kind: "keep", name: spec.name, good: spec.good });
    return;
  }
  if (existing.length) {
    for (const e of existing) { e.turns = Math.max(e.turns, duration); if (skip) e.skipTick = true; if (caster) e.sourceId = caster.id; }
    log(state, `  ${target.name}: ${spec.name} refreshed`);
    emit(state, { type: "effect", targetId: target.id, label: `${spec.name} refreshed`, kind: "refresh", name: spec.name, good: spec.good });
    if (!spec.good && caster) runHooks(state, "debuffApplied", caster, target);
    return;
  }
  if (!spec.aura && !makeRoom(state, target, spec.good, !!spec.core)) { noRoom(state, target, spec.name, spec.good); return; }
  for (const part of spec.parts) {
    target.effects.push({ ...part, turns: duration, buffKey: spec.key, name: spec.name, good: spec.good, ...(spec.aura ? { aura: true } : {}),
      icon: spec.icon, description: spec.description, sourceId: caster && caster.id, ...(spec.core ? { core: true } : {}),
      ...(spec.tickOn === "source" || skip ? { skipTick: true } : {}), ...(spec.tickOn === "source" ? { tickOn: "source" } : {}) });
  }
  log(state, `  ${target.name}: ${spec.name}`);
  emit(state, { type: "effect", targetId: target.id, label: spec.name, kind: "gain", name: spec.name, good: spec.good });
  if (!spec.good && caster) runHooks(state, "debuffApplied", caster, target);
};

// Elements the living party can hit with (own elements and elements named in kits), never Cosmic or Neutral.
FG.partyElements = state => {
  const out = new Set();
  for (const a of living(state.allies)) {
    out.add(a.element);
    for (const { ability } of FG.abilityList(a)) if (ability.element) out.add(ability.element);
  }
  return [...out].filter(e => FG.WEAKNESS_ELEMENTS.includes(e));
};

// Implant a random weakness on `target` for `duration` of its turns. One implant per unit (two with Malware.zip in the Gauntlet):
// a new one replaces the oldest once the target is full.
// Picks from the party's elements that the target is not already weak to (and is not a current implant);
// if nothing is left the oldest implant is refreshed instead. Returns true if something happened.
const implantWeakness = (state, caster, target, duration) => {
  if (!target.alive) return false;
  const tw = (key, v) => state.endless ? FG.Endless.tweak(state, caster, key, v) : v;   // Malware.zip (Gauntlet): 2 implants, +2T, hurt more
  duration = tw("implantDuration", duration);
  const max = tw("implantMax", 1), bonus = tw("implantTaken", FG.IMPLANT.takenBonus);
  const cur = target.effects.filter(e => e.type === "implant");
  const fresh = FG.partyElements(state).filter(el => !FG.weaknessList(target).includes(el));   // natural weaknesses and current implants are out
  if (!fresh.length) {
    if (!cur.length) return false;
    const old = cur.reduce((a, b) => (b.turns < a.turns ? b : a));
    old.turns = Math.max(old.turns, duration);
    emit(state, { type: "effect", targetId: target.id, label: `${old.name} refreshed`, kind: "refresh", name: old.name, good: false });
    runHooks(state, "debuffApplied", caster, target);
    return true;
  }
  const element = fresh[Math.floor(state.rng.next() * fresh.length)];
  if (cur.length >= max) { const old = cur[0]; target.effects = target.effects.filter(e => e !== old); }   // Mlem's own rule: a new implant replaces his oldest
  else if (!makeRoom(state, target, false, true)) { noRoom(state, target, FG.IMPLANT.name, false); return false; }
  const name = `${element} Weakness`;
  target.effects.push({ type: "implant", element, turns: duration, buffKey: max > 1 ? `implant:${element}` : "implant", core: true, name, good: false, icon: `el:${element}`,
    bonus, description: `Weak to ${element}: takes x${B().weaknessEnemy} damage from it and ${Math.round(bonus * 100)}% more`, sourceId: caster.id });
  log(state, `  ${target.name}: ${name}`);
  emit(state, { type: "effect", targetId: target.id, label: name, kind: "gain", name, good: false });
  runHooks(state, "debuffApplied", caster, target);
  return true;
};

// For tools (the dev panel): put one buff / debuff effect on a unit, with the normal stacking rules.
FG.addBuff = (state, target, effect, duration = 3) => applyBuff(state, target, FG.buffSpec(effect), duration);

// A character's own resource (unit.stack): set it and let the UI show the beads change.
const setCharge = (state, unit, count) => {
  if (!unit.stack) return;
  unit.stack.count = Math.max(0, Math.min(unit.stack.max, count));
  emit(state, { type: "charge", targetId: unit.id, name: unit.stack.name, count: unit.stack.count, max: unit.stack.max });
};

// Spend all of the caster's own stacks as `stackId` stacks: on `target` up to the stack type's max, then one by one on random
// enemies that still have room. What has nowhere to go stays stored.
const releaseCharge = (state, caster, target, stackId) => {
  if (!caster.stack || caster.stack.count <= 0) return;
  const max = stackMax(state, stackId);
  let left = caster.stack.count;
  left -= addStacks(state, target, stackId, left, caster.id);
  const extra = new Map();
  while (left > 0) {
    const room = reachable(opposingSide(state, caster)).filter(u => FG.stacksOf(u, stackId) + (extra.get(u) || 0) < max);
    if (!room.length) break;
    const u = room[Math.floor(state.rng.next() * room.length)];
    extra.set(u, (extra.get(u) || 0) + 1); left -= 1;
  }
  for (const [u, n] of extra) addStacks(state, u, stackId, n, caster.id);
  setCharge(state, caster, left);
};

// Healing: `scale` is a stat, or "maxhp" (the healer's own max HP, Erlyn). Only what is actually restored counts (healDone hook).
const healStat = (caster, scale) => scale === "maxhp" ? caster.maxHp : FG.currentStat(caster, scale || "matk");
const healUnit = (state, caster, target, amount) => {
  if (!target.alive) return 0;
  if (state.endless) amount = FG.Endless.healMod(caster, target, amount);   // Endless items: healing bonuses / penalties
  const healed = Math.max(0, Math.min(amount, target.maxHp - target.hp));
  target.hp += healed;
  log(state, healed ? `  ${target.name} heals ${healed}` : `  ${target.name} is already at full HP`);
  emit(state, { type: "heal", targetId: target.id, amount: healed, hpAfter: target.hp, sourceId: caster.id });
  if (healed > 0) runHooks(state, "healDone", caster, target, healed);
  return healed;
};

const applyEffect = (state, caster, target, effect) => {
  if (!target.alive) return;
  if (state.endless && effect.duration && caster && caster.side === "ally" && target.side === "enemy")   // Gauntlet: Sticky Notes (debuffs last longer)
    effect = { ...effect, duration: FG.Endless.tweak(state, caster, "debuffDuration", effect.duration) };
  if (state.endless && effect.duration && caster && caster.side === "enemy" && target.side === "ally" && effect.duration !== Infinity)   // Gauntlet: Iron Will (shorter debuffs on allies)
    effect = { ...effect, duration: Math.max(1, FG.Endless.tweak(state, target, "debuffTakenDuration", effect.duration)) };
  if (effect.othersOnly && target === caster) return;
  if (effect.unlessShielded && target.effects.some(e => e.type === "shield" && e.value > 0)) return;   // a Shield that held stops it (Deep Freeze's sleep)
  if (effect.chance !== undefined && effect.type !== "stacks" && state.rng.next() * 100 >= effect.chance) return;   // (stacks roll their own chance)
  if (effect.type === "cover") {
    applyCover(state, caster, target, effect);
  } else if (effect.type === "venom") {   // a delayed hit: when it runs out (duration, the holder's turns) it bursts for `power`% of the stinger's MATK
    if (effect.replace) target.effects = target.effects.filter(e => e.type !== "venom");   // a Cataclysm's Venom takes the place of a smaller one
    applyBuff(state, target, { key: "venom", name: "Venom", good: false, core: true, noRefresh: true, icon: "venom", description: FG.partText({ type: "venom", power: effect.power, element: effect.element }),
      parts: [{ type: "venom", power: effect.power, element: effect.element || "Earth" }] }, effect.duration, caster);
  } else if (effect.type === "burrow") {   // underground until its next turn (it surfaces when that turn starts): not targetable, not hit by area attacks
    target.effects.push({ type: "burrowed", turns: Infinity, buffKey: "burrowed", name: "Burrowed", good: true, icon: "burrow", description: "Underground: cannot be targeted or hit until its next turn" });
    log(state, `  ${target.name} burrows underground`);
    emit(state, { type: "effect", targetId: target.id, label: "Burrowed", kind: "gain", name: "Burrowed", good: true });
    emit(state, { type: "burrow", targetId: target.id, hidden: true });
  } else if (effect.type === "batonPass") {   // the target acts right after the caster, under [Fired Up]; the caster's own next turn slips in before the next enemy
    if (target === caster) return;
    target.dist = 0;
    target.nextUp = true;
    log(state, `  ${target.name} will act next`);
    emit(state, { type: "effect", targetId: target.id, label: "Acts next!", kind: "gain", name: "Baton Pass", good: true });
    applyBuff(state, target, FG.buffSpec({ type: "buff", id: "firedUp" }), 1, caster);
    if (effect.advanceSelf && !caster.onMovedTurn) caster.advancePending = true;
  } else if (effect.type === "releaseCharge") {   // Jello's Call the Pack: every stack of his own resource becomes a stack of `stack` on the target; past its max, the rest go to random enemies
    releaseCharge(state, caster, target, effect.stack);
  } else if (effect.type === "setCharge") {   // the caster's own resource: `count` sets it, `add` adds to it (DRLa's ultimate: +3 [Tidal Charge], up to the max)
    if (target.stack) setCharge(state, target, effect.add != null ? target.stack.count + effect.add : effect.count);
  } else if (effect.type === "implant") {
    implantWeakness(state, caster, target, effect.duration);
  } else if (effect.type === "extendDebuffs") {   // every debuff on this target lasts longer
    const mine = target.effects.filter(e => !e.good && e.turns !== Infinity);
    for (const e of mine) e.turns += effect.turns;
    if (mine.length) {
      log(state, `  ${target.name}: debuffs +${effect.turns}T`);
      emit(state, { type: "effect", targetId: target.id, label: `Debuffs +${effect.turns}T`, kind: "extend", name: `Debuffs +${effect.turns}T`, good: false });
    }
  } else if (effect.type === "detonateVenom") {   // Sahrak's Eruption: the [Venom] on its target bursts right away
    const venoms = target.effects.filter(e => e.type === "venom");
    target.effects = target.effects.filter(e => e.type !== "venom");
    for (const v of venoms) venomBurst(state, target, v);
  } else if (effect.type === "detonateBurn") {   // Saffra's Ashfall: every Burn on the target deals all its remaining ticks at once, then is gone
    const burns = target.effects.filter(e => e.type === "burn");
    if (!burns.length) return;
    const keep = state.endless && caster ? FG.Endless.tweak(state, caster, "burnRefresh", 0) : 0;   // Gauntlet: Undying Ember: the Burn stays, its duration back to full
    const ticks = burns.map(b => Math.max(1, b.turns));
    if (keep) for (const b of burns) b.turns = Math.max(b.turns, keep);
    else target.effects = target.effects.filter(e => e.type !== "burn");
    emit(state, { type: "effect", targetId: target.id, label: keep ? "Burn erupts and rekindles!" : "Burn erupts!", kind: "burst", name: "Burn", good: false });
    burns.forEach((b, k) => { for (let i = 0; i < ticks[k]; i++) burnHit(state, target, b, "Burn erupts"); });
  } else if (effect.type === "consumeStacks") {   // spend the stacks of a type on the target (Godking's Soul Rend: after its hit)
    const share = state.endless && caster ? FG.Endless.tweak(state, caster, "consumeShare", 1) : 1;   // Gauntlet: Hollow Throne eats only half
    const have = FG.stacksOf(target, effect.id), n = Math.ceil(have * share);
    if (n >= have) takeStacks(target, effect.id);
    else if (n > 0) target.effects.find(x => x.type === "stacks" && x.id === effect.id).count -= n;
    if (n) { log(state, `  ${target.name}: ${FG.STACK_TYPES[effect.id].name} x${n} consumed`);
      emit(state, { type: "stacks", targetId: target.id, stackId: effect.id, stackCount: have - n, consumed: n }); }
  } else if (effect.type === "stacks") {
    if (effect.chance !== undefined && state.rng.next() * 100 >= effect.chance) return;
    addStacks(state, target, effect.id, effect.count, caster.id);
    for (const next of neighbours(state, target)) addStacks(state, next, effect.id, effect.adjacent || 0, caster.id);
  } else if (effect.type === "heal") {
    healUnit(state, caster, target, Math.round(effect.power / 100 * healStat(caster, effect.scale)));
  } else if (effect.type === "cleanse") {   // removes the newest GENERIC debuffs, `count` of them (unique ones cannot be dispelled)
    for (let i = 0; i < (effect.count || 1); i++) {
      const bad = target.effects.filter(e => !e.good && !e.aura && !e.core && e.type !== "shield");
      if (!bad.length) break;
      const key = bad[bad.length - 1].buffKey, name = bad[bad.length - 1].name;
      target.effects = target.effects.filter(e => !(e.buffKey === key && !e.good));
      log(state, `  ${target.name}: ${name} cleansed`);
      emit(state, { type: "effect", targetId: target.id, label: `${name} cleansed`, kind: "dispel", name, good: false });
    }
  } else if (effect.type === "dispel") {   // an enemy strips the newest GENERIC buffs, `count` of them (named [buffs] and Shields stay; Void Spawn's Siphon)
    for (let i = 0; i < (effect.count || 1); i++) {
      const good = target.effects.filter(e => e.good && !e.aura && !e.core && e.type !== "shield");
      if (!good.length) break;
      const key = good[good.length - 1].buffKey, name = good[good.length - 1].name;
      target.effects = target.effects.filter(e => !(e.buffKey === key && e.good));
      log(state, `  ${target.name}: ${name} stripped`);
      emit(state, { type: "effect", targetId: target.id, label: `${name} stripped`, kind: "dispel", name, good: true });
    }
  } else if (effect.type === "energy") {   // energy toward the target's ultimate (Erlyn's Healing Wind; othersOnly: not the caster)
    if (!target.kit || !target.kit.ultimate) return;
    gainEnergy(target, effect.value);
    emit(state, { type: "effect", targetId: target.id, label: `+${effect.value} Energy`, kind: "gain", name: "Energy", good: true });
  } else if (effect.type === "shield") {
    const scale = effect.scale || "def";
    let value = Math.round(effect.power / 100 * FG.currentStat(caster, scale));
    if (state.endless && caster.side === "ally") value = Math.round(value * FG.Endless.tweak(state, caster, "shieldPower", 1));   // Gauntlet: Shield Polish
    const have = target.effects.find(e => e.type === "shield");
    if (have) { if (value > have.value) { have.value = value; have.sourceId = caster.id; } }   // one Shield at a time; the bigger one (and its giver) stays
    else {   // no makeRoom: a Shield is not a buff and takes no slot; it lasts until it is broken (no turn limit)
      target.effects.push({ type: "shield", value, turns: Infinity, buffKey: "shield", name: "Shield", good: true, icon: "shield", sourceId: caster.id });
    }
    log(state, `  ${target.name} gains a ${value} shield`);
    emit(state, { type: "effect", targetId: target.id, label: "Shield", kind: "gain", name: "Shield", good: true, shieldAfter: FG.shieldTotal(target) });
  } else {
    applyBuff(state, target, FG.buffSpec(effect), effect.duration, caster);
    if (effect.type === "provoke" && target.side === "enemy" && target.intent && target.intent.move.target === "enemy") planIntent(state, target);   // its announced target becomes the provoker
  }
};

// Effects last for a number of the owner's own turns.
// Effects a unit put on others with tickOn:"source" (Knot's cover) count the SOURCE's turns instead, and do not
// lose a turn in the action that applied them (so "1T" lasts until the source's next turn).
const tickEffects = (state, unit) => {
  // A Curtain Call free turn (Gauntlet perk) freezes time for its owner: nothing they hold or gave out loses a turn, so the
  // ultimate's own buffs (Knot's [Unyielding]) are still up afterwards. Only the free turn's marker runs out.
  const curtain = unit.effects.find(e => e.buffKey === "curtainCall" && !e.skipTick);
  if (curtain) {
    for (const e of unit.effects) e.skipTick = false;   // what was gained in the free turn ticks from the next real turn, as usual
    unit.effects = unit.effects.filter(e => e !== curtain);
    for (const other of state.allies.concat(state.enemies)) for (const e of other.effects) if (e.tickOn === "source" && e.sourceId === unit.id) e.skipTick = false;
    return;
  }
  for (const e of unit.effects.filter(x => x.type === "regen")) {   // healing over time ([Wildflower Meadow]): a % of the giver's max HP, each of the holder's turns
    const src = state.allies.concat(state.enemies).find(u => u.id === e.sourceId) || unit;
    healUnit(state, src, unit, Math.round(e.value * src.maxHp));
  }
  for (const giver of (unit.squad || []).filter(a => a.alive)) {   // party-wide healing over time on a teammate ([Wildflower Meadow] on Erlyn): each ally's own turns
    const v = FG.effectSum(giver, "allyRegen");
    if (v > 0) healUnit(state, giver, unit, Math.round(v * giver.maxHp));
  }
  for (const e of unit.effects) if (e.tickOn !== "source") { if (e.skipTick) e.skipTick = false; else e.turns -= 1; }   // skipTick: gained during this very action
  const bursts = unit.effects.filter(e => e.type === "venom" && e.turns <= 0);
  unit.effects = unit.effects.filter(e => e.turns > 0);
  for (const v of bursts) venomBurst(state, unit, v);
  for (const other of state.allies.concat(state.enemies)) {
    for (const e of other.effects) {
      if (e.tickOn !== "source" || e.sourceId !== unit.id) continue;
      if (e.skipTick) e.skipTick = false; else e.turns -= 1;
    }
    other.effects = other.effects.filter(e => e.turns > 0);
  }
};

// Burn (generic): at the start of the holder's turn, (power% of the inflicter's MATK) Fire Magic damage. Nothing if the inflicter is defeated.
const burnHit = (state, unit, b, label = "Burn") => {
  const src = state.allies.concat(state.enemies).find(u => u.id === b.sourceId);
  if (!unit.alive || !src || !src.alive) return;
  log(state, `${unit.name}: ${label}`);
  dealDamage(state, src, { name: "Burn", damageType: "magic", element: b.element || "Fire", power: b.power, target: "enemy", vfx: "burnTick" }, unit, { dot: true });
};
const burnTick = (state, unit) => { for (const b of unit.effects.filter(e => e.type === "burn")) burnHit(state, unit, b); };

// [Venom] runs out: one hit from whoever stung (it is gone if they were defeated). A Shield soaks it like any attack.
const venomBurst = (state, unit, v) => {
  const src = state.enemies.concat(state.allies).find(u => u.id === v.sourceId);
  if (!unit.alive || !src || !src.alive) return;
  log(state, `${unit.name}: Venom bursts`);
  emit(state, { type: "effect", targetId: unit.id, label: "Venom bursts!", kind: "burst", name: "Venom", good: false });
  dealDamage(state, src, { name: "Venom", damageType: "magic", element: v.element || "Earth", power: v.power, target: "enemy", vfx: "venomBurst" }, unit, { dot: true });
};

// ---- turn flow ----

// ---- the speed timeline ----

const SPD = u => Math.max(1, FG.currentStat(u, "spd"));
const timeline = state => living(state.allies).concat(living(state.enemies));   // tie order: allies, then enemies
const eta = u => u.dist / SPD(u);

// Run the clock up to the next unit to act and make it the current one.
const isAsleep = u => u.effects.some(e => e.type === "sleep");
const isFrozen = u => u.effects.some(e => e.type === "freeze");   // [Frozen] (the Rime Matron): loses its turns like sleep, but a hit does not wake it
const isDisabled = u => isAsleep(u) || isFrozen(u);
FG.isFrozen = isFrozen;
const nextTurn = state => {
  for (;;) {
    let actor = null, best = Infinity;
    const passed = timeline(state).find(u => u.nextUp);   // Baton Pass: this unit goes first, whatever else is due
    if (passed) { passed.nextUp = false; actor = passed; best = eta(passed); }
    else for (const u of timeline(state)) if (eta(u) < best - 1e-9) { actor = u; best = eta(u); }
    for (const u of timeline(state)) if (u !== actor) u.dist = Math.max(0, u.dist - best * SPD(u));
    actor.dist = 0;
    if (actor.keepDist !== undefined) actor.freeTurns = (actor.freeTurns || 0) + 1;   // turn counters: the turn order bar keys
    else actor.turnsTaken = (actor.turnsTaken || 0) + 1;                                 // each turn icon by them (FG.turnOrder)
    actor.onMovedTurn = Boolean(actor.movedPending);   // a turn that Baton Pass moved cannot be moved again (no endless chain)
    actor.movedPending = false;
    state.time += best;
    if (!state.started) { state.started = true; state.time = 0; }   // the first turn happens at time 0
    const stunned = actor.effects.some(e => e.type === "stun");   // [Staggered] (a shattered Chaos Orb): loses the turn, no roll
    const para = !stunned && !isDisabled(actor) && actor.effects.find(e => e.type === "paralyze");
    if (stunned || isDisabled(actor) || (para && state.rng.next() * 100 < para.chance)) {   // a sleeping or frozen unit loses its turn; a paralyzed one may (Paralyzed)
      const reason = stunned ? "staggered" : isFrozen(actor) ? "frozen" : para ? "paralyzed" : "sleep";
      log(state, `${actor.name} is ${reason === "sleep" ? "asleep" : reason}`);
      emit(state, { type: "skip", targetId: actor.id, reason });
      actor.onMovedTurn = false;
      tickEffects(state, actor);
      actor.dist = B().turnDistance;
      continue;
    }
    state.current = actor;
    if (actor.side === "ally") { state.phase = "player"; state.active = state.allies.indexOf(actor); }
    else { state.phase = "enemy"; state.activeEnemy = actor; }
    return;
  }
};

// Put `unit`'s next turn right before the soonest enemy turn (after any ally that is due now). Fails when an enemy is due right now.
const advanceBeforeEnemy = (state, unit) => {
  const foes = living(state.enemies);
  if (!foes.length) return;
  const soonest = Math.min(...foes.map(eta));
  if (soonest < 2e-6) return;
  unit.dist = Math.max(0, (soonest - 1e-6) * SPD(unit));
  unit.movedPending = true;
};

// Restart the timeline from scratch (everyone at full distance). Used by tests after editing speeds.
FG.resetTimeline = state => {
  for (const u of state.allies.concat(state.enemies)) u.dist = B().turnDistance;
  state.time = 0;
  state.started = false;
  nextTurn(state);
};

// Turn manipulation: move a unit toward (+) or away from (-) its next turn by a % of a full turn.
FG.shiftTurn = (unit, percent) => {
  unit.dist = Math.min(B().turnDistance, Math.max(0, unit.dist - B().turnDistance * percent / 100));
};

// An ally acting outside their turn (Knot's counter): its hits are tracked like an action's, then the allies react to it (DRLa's follow-up).
// Every living ally takes an extra turn, one after another, before anyone else (Erlyn's [Tailwind]). The turns are free
// (they do not count as actions) and nobody loses their place on the timeline.
const teamTurn = (state, buffId) => {
  for (const u of living(state.allies)) {
    const acting = state.actingUnit === u;   // the one acting right now: its extra turn comes right after this one
    if (acting) u.extraTurnPending = true; else { u.keepDist = u.dist; u.dist = 0; }
    u.nextUp = true;
    applyBuff(state, u, FG.buffSpec({ type: "buff", id: buffId, skipTick: acting }), 1, null);
  }
};

const allyReaction = (state, unit, ability, fn) => {
  if (state.actionHits) { fn(); return; }   // already inside an action: its hits count toward that one
  state.actionHits = [];
  try { fn(); } finally { const hits = [...new Set(state.actionHits)]; state.actionHits = null; runHooks(state, "allyActionEnd", unit, ability, hits); }
};
// Score tracking (FG.battleScore): the lowest the party's total HP share has been, after any action.
const trackParty = state => {
  if (!state.track) return;
  const max = state.allies.reduce((n, a) => n + a.maxHp, 0);
  if (max) state.track.low = Math.min(state.track.low, state.allies.reduce((n, a) => n + (a.alive ? a.hp : 0), 0) / max);
};
// A telegraphed heavy hit, keyed by enemy and cycle position: "open" once announced, then "ok" if it put nobody down or
// under 25% HP when it landed, "hit" if it did. One its carrier never got to use (killed, Staggered past the end) stays answered.
const threatKey = enemy => `${enemy.id}:${enemy.enraged ? 1 : 0}:${enemy.moveIndex}`;
const afterAction = state => {
  trackParty(state);
  orbTick(state);
  if (checkOutcome(state)) return;
  refreshHabits(state);
  nextTurn(state);
};

// ---- the Chaos Orb (Chaos tier: encounter.orb, from FG.CHAOS_FIGHTS in data/enemies.js) ----
// It sits on its carrier (the boss, or `carrier`) with a countdown: every action, ally or enemy, takes 1 off (Baton Pass turns
// do not count, like the action counter). At 0 the carrier unleashes its Cataclysm and the count starts over: the party has
// to be ready for it. Hits on the carrier's weaknesses crack the orb; at `crack` share of the carrier's Max HP it shatters:
// the carrier is Staggered (loses its next turn, takes more damage) and the count starts over. If the carrier falls the orb
// moves to another enemy (the boss first), count kept, cracks lost. Events: { type: "orb", what, carrierId, count, max, crack,
// crackMax, name } (what: appear, tick, crack, shatter, reset, move, gone) and { type: "cataclysm", carrierId, name, say }.
const orbCarrier = state => state.orb && state.enemies.find(e => e.id === state.orb.carrierId && e.alive);
const orbEvent = (state, what) => { const o = state.orb;
  emit(state, o ? { type: "orb", what, carrierId: o.carrierId, count: o.count, max: o.max, crack: Math.min(o.crackMax, Math.round(o.crack)), crackMax: o.crackMax, name: o.name } : { type: "orb", what: "gone" }); };
const setupOrb = state => {
  const cfg = state.encounter.orb, foes = living(state.enemies);
  const carrier = foes.find(e => cfg.carrier ? e.defId === cfg.carrier || FG.enemies[e.defId].easyId === cfg.carrier : e.boss);
  if (!carrier) { if (state.orb) { state.orb = null; orbEvent(state, "gone"); } return; }
  state.orb = { carrierId: carrier.id, count: cfg.countdown, max: cfg.countdown, crack: 0, crackMax: Math.round(carrier.maxHp * cfg.crack), name: cfg.cataclysm.name, lastAction: state.actionCount };
  log(state, `${carrier.name} carries a Chaos Orb: ${cfg.cataclysm.name} in ${cfg.countdown} actions`);
  orbEvent(state, "appear");
};
const moveOrb = state => {
  const foes = living(state.enemies), next = foes.find(e => e.boss) || foes[0];
  if (!next) { state.orb = null; orbEvent(state, "gone"); return; }
  Object.assign(state.orb, { carrierId: next.id, crack: 0, crackMax: Math.round(next.maxHp * state.encounter.orb.crack) });
  log(state, `The Chaos Orb moves to ${next.name}`);
  orbEvent(state, "move");
};
// What cracks it is the fight's `crackBy` (default: hits on the carrier's weaknesses).
// Families (docs/BATTLE_DESIGN.md, section 4), each open to several characters: crackBy.families lists the fight's two:
//   reactions   counters, follow-ups, Ripostes, Pyre Ward flares
//   afflictions Burn and Venom ticks, Rat explosions, hits that feed on stacks (Soul Rend's Dread)
//   exploits    hits on a weakness, natural or implanted
//   teamwork    hits boosted by another ally's buff on the attacker or debuff on the carrier
//   defiance    enemy attacks on an ally that a dodge, Cover / Cut In or a Shield took whole (`deny` share of the bar each)
// `fallback` (default 0.25 with families): every other hit cracks at that share, so no team is ever locked out.
// Older single rules still work: weak, elements + elementMult, dot, rats, reaction (multipliers on the damage), deny.
FG.ORB_FAMILIES = {
  reactions: { name: "Reactions", text: "counters, follow-ups, Ripostes and Pyre Ward flares" },
  afflictions: { name: "Afflictions", text: "Burn and Venom ticks, Rat explosions and hits that feed on stacks" },
  exploits: { name: "Exploits", text: "hits on a weakness, natural or implanted" },
  teamwork: { name: "Teamwork", text: "hits boosted by another ally's buff or debuff" },
  defiance: { name: "Defiance", text: "enemy attacks dodged, Covered or soaked whole by a Shield" },
};
// One sentence for the UI: what cracks this orb (families, or the older crackText).
FG.orbCrackText = cfg => {
  const r = (cfg && cfg.crackBy) || { weak: 1 };
  if (!r.families) return null;
  const parts = r.families.map(f => `<b>${FG.ORB_FAMILIES[f].name}</b> (${FG.ORB_FAMILIES[f].text})`);
  return `${parts.join(" and ")} crack it fully; every other hit cracks it at ${Math.round((r.fallback ?? 0.25) * 100)}%.`;
};
const orbRules = state => {
  const r = state.encounter.orb.crackBy || { weak: 1 };
  if (!r.families) return r;
  const f = new Set(r.families), out = { fallback: r.fallback ?? 0.25 };
  if (f.has("reactions")) out.reaction = 1;
  if (f.has("afflictions")) { out.dot = 1; out.rats = 1; out.stacks = 1; }
  if (f.has("exploits")) out.weak = 1;
  if (f.has("teamwork")) out.teamwork = 1;
  if (f.has("defiance")) out.deny = r.deny ?? 0.06;
  return out;
};
const orbDamage = (state, ability, amount, weak, element, opts, boost) => {
  const r = orbRules(state);
  let n = 0;
  if (r.weak && weak) n = Math.max(n, r.weak);
  if (r.elements && r.elements.includes(element)) n = Math.max(n, r.elementMult || 1);
  if (r.dot && opts.dot) n = Math.max(n, r.dot);
  if (r.rats && (ability.rats || ability.perStack)) n = Math.max(n, r.rats);
  if (r.stacks && ability.stackBonus) n = Math.max(n, r.stacks);
  if (r.reaction && ability.reaction) n = Math.max(n, r.reaction);
  if (r.teamwork && boost) n = Math.max(n, r.teamwork);
  const kind = n ? "family" : "fallback";
  if (!n && r.fallback) n = r.fallback;
  if (n > 0) {
    const credit = state.orbCredit || (state.orbCredit = {});   // for the balance tools: crack from the fight's families vs the fallback
    credit[kind] = (credit[kind] || 0) + amount * n;
    crackOrb(state, amount * n);
  }
};
const orbDeny = (state, ally) => {
  const r = orbRules(state);
  if (r.deny && ally.side === "ally" && orbCarrier(state)) crackOrb(state, state.orb.crackMax * r.deny);
};
const crackOrb = (state, points) => {
  const o = state.orb, target = orbCarrier(state);
  if (!target) return;
  o.crack += points;
  if (o.crack < o.crackMax) { orbEvent(state, "crack"); return; }
  log(state, `  The Chaos Orb shatters! ${target.name} is staggered`);
  o.crack = 0; o.count = o.max; o.lastAction = state.actionCount;
  orbEvent(state, "shatter");
  applyEffect(state, target, target, { type: "buff", id: "staggered", duration: 1, skipTick: state.current === target });   // hit during its own action: still loses the next turn
};
const orbTick = state => {
  const o = state.orb;
  if (!o) return;
  if (!orbCarrier(state)) { moveOrb(state); if (!state.orb) return; }
  if (state.actionCount === o.lastAction || !living(state.allies).length) return;
  o.count = Math.max(0, o.count - (state.actionCount - o.lastAction));
  o.lastAction = state.actionCount;
  if (o.count > 0) { orbEvent(state, "tick"); return; }
  cataclysm(state, orbCarrier(state));
  if (!state.orb) return;
  if (!orbCarrier(state)) moveOrb(state);
  if (!state.orb) return;
  o.count = o.max; o.lastAction = state.actionCount;
  orbEvent(state, "reset");
};
// The Cataclysm: `moves` (enemy moves) played by the carrier one after the other, outside its turn. Extras:
//   purge            before the moves, every ally loses its Shields and its generic buffs (named [buffs] stay)
//   sleepUnshielded  after the moves, every ally who had no Shield up when it began is inflicted with Asleep
//   a move with target "lowest" (and `count`) aims at that many allies with the lowest HP %, one shot each (Cover / Cut In apply)
const cataclysm = (state, carrier) => {
  const c = state.encounter.orb.cataclysm;
  log(state, `${carrier.name} unleashes ${c.name}!`);
  emit(state, { type: "cataclysm", carrierId: carrier.id, name: c.name, say: c.say });
  if (c.purge) for (const a of living(state.allies)) {
    const gone = a.effects.filter(e => e.type === "shield" || (e.good && !e.core));
    if (!gone.length) continue;
    a.effects = a.effects.filter(e => !gone.includes(e));
    for (const name of [...new Set(gone.map(e => e.type === "shield" ? "Shield" : e.name))]) emit(state, { type: "effect", targetId: a.id, label: `${name} wiped`, kind: "dispel", name, good: true, ...(name === "Shield" ? { shieldAfter: 0 } : {}) });
  }
  const bare = c.sleepUnshielded ? living(state.allies).filter(a => !a.effects.some(e => e.type === "shield" && e.value > 0)) : [];
  for (const move of c.moves) {
    if (!carrier.alive || !living(state.allies).length) break;
    if (move.target === "lowest") {
      const picks = living(state.allies).slice().sort((x, y) => x.hp / x.maxHp - y.hp / y.maxHp).slice(0, move.count || 1);
      for (const t of picks) if (t.alive && carrier.alive) useAbility(state, carrier, { ...move, target: "enemy" }, FG.coverRedirect(state, [t], true));
      continue;
    }
    useAbility(state, carrier, move, pickEnemyTargets(state, carrier, move, true, true));
  }
  for (const a of bare) if (a.alive) applyEffect(state, carrier, a, { type: "buff", id: "frozen", duration: 1 });   // Absolute Zero: the unshielded freeze
};

// Returns true if the battle just ended. A cleared wave that is not the last brings in the next one.
const checkOutcome = state => {
  if (state.endless) return FG.Endless.checkRound(state);   // Endless rounds have their own rules (js/engine/endless.js): reinforcements, the boss ends the round
  if (!living(state.allies).length) {
    state.phase = "lost"; state.result = "lost"; log(state, "Defeat");
    emit(state, { type: "end", result: "lost" });
    return true;
  }
  if (!living(state.enemies).length) {
    if (state.waveIndex + 1 < state.encounter.waves.length) {
      state.waveIndex += 1;
      spawnWave(state);
      return false;
    }
    state.phase = "won"; state.result = "won"; log(state, "Victory");
    emit(state, { type: "end", result: "won" });
    return true;
  }
  return false;
};

// Enemy turns: with state.autoEnemies (the default, used by tests and the simulator) they play by themselves;
// otherwise the caller repeats FG.stepEnemy(state) while state.phase === "enemy" (so a UI can show each turn).
const runAutoEnemies = state => { while (state.autoEnemies && state.phase === "enemy") FG.stepEnemy(state); };

FG.stepEnemy = state => {
  if (state.phase !== "enemy") throw new Error("Not the enemy phase");
  const enemy = state.activeEnemy;
  surface(state, enemy);   // a burrowed enemy comes up to act (its Eruption), before anything at turn start can reach it
  runHooks(state, "enemyTurnStart", enemy);
  burnTick(state, enemy);   // Burn: fire damage at the start of the holder's turn
  if (!enemy.alive) { afterAction(state); return; }   // knocked out before it could act
  const move = moveFor(state, enemy);
  const tr = state.track, key = threatKey(enemy);
  if (tr) for (const w of tr.windows) if (w.id === enemy.id && w.open) { w.open = false; w.used = w.acts > 0 && w.hits * 2 >= w.acts; }   // its exposed window closes: did most of the party's actions go for it?
  const before = tr && move.heavy ? state.allies.map(a => a.alive && a.hp >= 0.25 * a.maxHp) : null;
  enemy.moveIndex += 1;
  const targets = chooseEnemyTargets(state, enemy, move);
  state.actionCount += 1;
  useAbility(state, enemy, move, targets);
  if (before && move.damageType) tr.threats[key] = state.allies.some((a, i) => before[i] && (!a.alive || a.hp < 0.25 * a.maxHp)) ? "hit" : "ok";
  if (tr && enemy.alive && (move.effects || []).some(e => e.type === "damageTaken" && e.value > 0 && (e.to === "self" || move.target === "self")))
    tr.windows.push({ id: enemy.id, open: true, acts: 0, hits: 0 });   // Lower Horns, Gathering Tails, Stoke...: a window to burst it
  tickEffects(state, enemy);
  enemy.dist = B().turnDistance;
  planIntent(state, enemy);
  if (enemy.alive) runHooks(state, "enemyTurnEnd", enemy);
  afterAction(state);
};

// Use the announced target if it is still standing; a taunt or a fallen target changes it.
const chooseEnemyTargets = (state, enemy, move) => {
  if (move.target === "enemy" && !enemyTaunter(state, enemy)) {
    const announced = enemy.intent && enemy.intent.targetIds
      .map(id => state.allies.concat(state.summons).find(a => a.id === id)).filter(t => t && t.alive);
    if (announced && announced.length) return FG.coverRedirect(state, announced, true);
  }
  return pickEnemyTargets(state, enemy, move, true, true);
};

// Who single-target moves must hit: the ally who provoked this enemy (if still standing), else a taunting ally.
const provoker = (state, enemy) => {
  const p = enemy && enemy.effects.find(e => e.type === "provoke");
  const src = p && living(state.allies).find(a => a.id === p.sourceId);
  return src || null;
};
const enemyTaunter = (state, enemy) => provoker(state, enemy) || living(state.allies).find(a => a.effects.some(e => e.type === "taunt"));

// Enemy AI: a taunting ally must be hit by single-target moves; otherwise weighted random,
// slightly preferring allies weak to the move's element.
// `redirect` false = the enemy's own pick, before Cover (intents store this, so a cover that ends or begins later is respected)
const pickEnemyTargets = (state, enemy, move, redirect = true, consume = false) => {
  const allies = living(state.allies);
  if (!allies.length) return [];
  const pool = allies.concat(living(state.summons));
  if (move.target === "self") return [enemy];
  if (move.target === "allEnemies") return pool;
  const taunter = enemyTaunter(state, enemy);
  if (taunter) return [taunter];
  const habitual = habitPick(state, enemy);
  if (habitual) return redirect ? FG.coverRedirect(state, [habitual], consume) : [habitual];
  const weights = pool.map(a => a.isSummon ? B().summonTargetWeight : a.weakness === move.element ? 1.5 : 1);
  let roll = state.rng.next() * weights.reduce((s, w) => s + w, 0);
  for (let i = 0; i < pool.length; i++) {
    roll -= weights[i];
    if (roll <= 0) return redirect ? FG.coverRedirect(state, [pool[i]], consume) : [pool[i]];
  }
  return redirect ? FG.coverRedirect(state, [pool[pool.length - 1]], consume) : [pool[pool.length - 1]];
};

// Targeting habits (docs/BATTLE_DESIGN.md, P6): an enemy with `habit` aims its single-target moves by a rule the player can read
// on its card, instead of at random. Provoke and taunts still win, and Cover still redirects.
//   brawler   the ally who hit it last
//   hunter    the ally with the lowest share of HP
//   marksman  the ally who has dealt the most damage this fight
//   hexer     the ally carrying the most buffs (Shields count as one)
// Before the rule has anyone to point at (nobody has hit it, nobody is buffed), it picks at random as usual. Ties keep the
// target it already announced, else the first in party order. The habit is re-read after every action (refreshHabits), so the
// intent always shows who it will hit now.
FG.HABITS = {
  brawler: { name: "Brawler", text: "Attacks whoever hit it last." },
  hunter: { name: "Hunter", text: "Attacks the ally with the lowest share of HP." },
  grudge: { name: "Grudge", text: "Attacks the ally who has dealt it the most damage." },
  marksman: { name: "Marksman", text: "Attacks the ally who has dealt the most damage." },
  hexer: { name: "Hexer", text: "Attacks the ally carrying the most buffs." },
};
const habitPick = (state, enemy) => {
  const allies = living(state.allies);
  if (!enemy.habit || !allies.length) return null;
  const spotted = (FG.enemies[enemy.defId] || {}).seeks && allies.find(a => a.effects.some(e => e.buffKey === FG.enemies[enemy.defId].seeks));   // Captain Thistle aims at the ally his Archer Spotted
  if (spotted) return spotted;
  let score;
  if (enemy.habit === "brawler") return allies.find(a => a.id === enemy.lastHitBy) || null;
  if (enemy.habit === "hunter") score = a => -a.hp / a.maxHp;
  else if (enemy.habit === "marksman") score = a => (state.dealtBy || {})[a.id] || 0;
  else if (enemy.habit === "grudge") score = a => (enemy.grudge || {})[a.id] || 0;
  else if (enemy.habit === "hexer") score = a => FG.buffList(a).filter(b => b.good).length + (a.effects.some(e => e.type === "shield" && e.value > 0) ? 1 : 0);
  else return null;
  const scores = allies.map(score), top = Math.max(...scores);
  if (enemy.habit !== "hunter" && top <= 0) return null;
  const tied = allies.filter((a, i) => scores[i] === top);
  const announced = enemy.intent && enemy.intent.targetIds.length === 1 && tied.find(a => a.id === enemy.intent.targetIds[0]);
  return announced || tied[0];
};
const refreshHabits = state => {
  for (const e of living(state.enemies)) {
    if (!e.habit || !e.intent || e.intent.move.target !== "enemy" || enemyTaunter(state, e)) continue;
    const t = habitPick(state, e);
    if (t && !(e.intent.targetIds.length === 1 && e.intent.targetIds[0] === t.id)) e.intent = { ...e.intent, targetIds: [t.id] };
  }
};

// The enemy's next move in its cycle. A move with `alone` (Burrow) is swapped for that move when no other enemy is standing,
// so the party is never left with nothing to hit.
const moveFor = (state, enemy) => {
  const move = enemy.moves[enemy.moveIndex % enemy.moves.length];
  return move.alone && living(state.enemies).length < 2 ? move.alone : move;
};
// Decide (and show) what every living enemy will do next.
const planIntent = (state, enemy) => {
  const move = moveFor(state, enemy);
  const targets = pickEnemyTargets(state, enemy, move, false);
  enemy.intent = { move, targetIds: targets.map(t => t.id) };
  if (state.track && move.heavy && move.damageType && !state.track.threats[threatKey(enemy)]) state.track.threats[threatKey(enemy)] = "open";
};
const planIntents = state => { for (const enemy of living(state.enemies)) planIntent(state, enemy); };
FG.planIntents = planIntents;
FG.findTaunter = (state, enemy) => enemyTaunter(state, enemy);
FG.provoker = provoker;   // for the UI: who is forcing single-target attacks

// Turn order for display: the unit acting now, then the next turns projected from current speeds
// (no side effects). The projection also counts buffs and debuffs down the way the battle will (end of each
// simulated action), so a SPD buff that is about to run out already shifts the later turns.
// Extra turns ([Tailwind]) follow the battle's rules too: after one, the unit goes back to where it was (keepDist), so its
// own turn still comes; `free: true` marks an extra turn.
FG.turnOrder = (state, count = 10) => {
  if (state.phase !== "player" && state.phase !== "enemy") return { action: state.actionCount + 1, list: [] };
  const units = timeline(state);
  const sim = new Map(units.map(u => [u, { dist: u.dist, fx: u.effects.map(e => ({ ...e })), spd: 1, keepDist: u.keepDist, pending: !!u.extraTurnPending, nextUp: !!u.nextUp, n: u.turnsTaken || 0, f: u.freeTurns || 0 }]));
  // `key` names one particular turn (unit, normal or free, its number), so the bar can animate turns that move, appear or go
  const entry = (u, counted = true) => {
    const v = sim.get(u), free = v.keepDist !== undefined;
    if (counted) { if (free) v.f += 1; else v.n += 1; }
    const who = u.side === "enemy" ? `${u.id}@${state.waveIndex}` : u.id;
    return { id: u.id, side: u.side, letter: u.side === "enemy" ? String.fromCharCode(65 + u.slot) : "", free, key: `${who}:${free ? "f" + v.f : "n" + v.n}` };
  };
  const acted = u => {   // where the unit goes after its turn (same as the end of an action in the battle)
    const v = sim.get(u);
    v.dist = v.keepDist !== undefined ? v.keepDist : B().turnDistance; v.keepDist = undefined;
    if (v.pending) { v.pending = false; v.keepDist = B().turnDistance; v.dist = 0; }
  };
  const speed = u => Math.max(1, FG.currentStat({ stats: u.stats, effects: sim.get(u).fx }, "spd"));
  const refresh = () => { for (const u of sim.keys()) sim.get(u).spd = speed(u); };
  // an action ends: same counting rules as tickEffects
  const tick = actor => {
    for (const e of sim.get(actor).fx) if (e.tickOn !== "source") { if (e.skipTick) e.skipTick = false; else e.turns -= 1; }
    for (const [, v] of sim) {
      for (const e of v.fx) if (e.tickOn === "source" && e.sourceId === actor.id) { if (e.skipTick) e.skipTick = false; else e.turns -= 1; }
    }
    for (const [, v] of sim) v.fx = v.fx.filter(e => e.turns > 0);
    refresh();
  };
  refresh();
  const list = [entry(state.current, false)];   // the turn being played now: already counted
  acted(state.current);
  tick(state.current);
  while (list.length < count && sim.size) {
    let actor = null, best = Infinity;
    const passed = [...sim.keys()].find(u => sim.get(u).nextUp);   // Baton Pass / Tailwind: goes first, like nextTurn
    if (passed) { sim.get(passed).nextUp = false; actor = passed; best = sim.get(passed).dist / sim.get(passed).spd; }
    else for (const [u, v] of sim) if (v.dist / v.spd < best - 1e-9) { actor = u; best = v.dist / v.spd; }
    for (const [u, v] of sim) if (u !== actor) v.dist = Math.max(0, v.dist - best * v.spd);
    list.push(entry(actor));
    acted(actor);
    tick(actor);
  }
  return { action: state.actionCount + 1, list };
};

// Internals for FG.PASSIVES handlers (js/engine/passives.js).
FG.engine = { createEnemy: FG.createEnemy, planIntent, runHooks, spawnWaveHooks: state => runHooks(state, "waveStart"), nextTurn, reachable, teamTurn, healUnit, allyReaction, setCharge, applyEffect, implantWeakness, emitAoeFx, dealDamage, singleHit, expandHits, emit, log, gainEnergy, gainPyre, living, addStacks, takeStacks, neighbours };
