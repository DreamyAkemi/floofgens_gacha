// Turn-based battle engine. No DOM here, so it runs in the browser and in Node tests.
//
// Flow: startBattle -> repeat { getActions / act } until state.phase is "won" or "lost".
// Round order: your living characters act left to right, then enemies act left to right.
// Each enemy shows its next move ("intent") at the start of the round.

const B = () => FG.BATTLE;
const living = list => list.filter(u => u.alive);
const cap = (n, max) => Math.min(n, max);

FG.createAlly = (c, slot) => {
  const stats = FG.getStats(c);
  return {
    id: `ally${slot}`, side: "ally", name: c.name, slot, char: c,
    element: c.element, weakness: c.weakness, role: c.role,
    stats, hp: stats.hp, maxHp: stats.hp, alive: true, energy: 0, effects: [],
    kit: FG.getKit(c), moveIndex: 0,
  };
};

// Energy needed for this unit's ultimate (set `energyCost` on the ultimate; stronger ults cost more).
FG.ultCost = unit => unit.kit.ultimate.energyCost || B().energyDefaultUlt;
// Energy gained by using an ability: basics give a little, skills scale with their SP cost.
FG.energyGain = (key, ability) =>
  key === "ultimate" ? 0 : key === "basic" ? B().energyBasic : (B().energySkill[ability.cost] || 0);
const gainEnergy = (unit, n) => { unit.energy = cap(unit.energy + n, FG.ultCost(unit)); };

// Ids are `enemy<slot>` in wave 1 and `enemy<slot>w<wave>` after, so a new wave never reuses an id.
FG.createEnemy = (id, slot, wave = 0) => {
  const def = FG.enemies[id];
  return {
    id: wave === 0 ? `enemy${slot}` : `enemy${slot}w${wave}`, side: "enemy", name: def.name, slot, defId: id,
    weaknesses: def.weaknesses.slice(), role: "Enemy",
    stats: Object.assign({}, def.stats), hp: def.stats.hp, maxHp: def.stats.hp,
    alive: true, energy: 0, effects: [], moves: def.moves, moveIndex: 0, intent: null,
  };
};

FG.startBattle = (characters, encounter, seed = 1) => {
  const state = {
    rng: FG.makeRng(seed),
    allies: characters.map((c, i) => FG.createAlly(c, i)),
    encounter, waveIndex: 0, enemies: [],
    sp: B().startSp, round: 1, active: 0,
    phase: "player", result: null, log: [],
    summons: [], summonSeq: 0,   // rats and other summoned helpers (see addSummon)
    events: [],   // structured events (damage, heal, ...) the UI replays; see emit()
  };
  spawnWave(state);
  state.active = firstLivingAlly(state);
  planIntents(state);
  return state;
};

const spawnWave = state => {
  state.enemies = state.encounter.waves[state.waveIndex].map((id, i) => FG.createEnemy(id, i, state.waveIndex));
  log(state, `Wave ${state.waveIndex + 1}: ${state.enemies.map(e => e.name).join(", ")}`);
  emit(state, { type: "wave", index: state.waveIndex });
};

const log = (state, text) => state.log.push(text);
// Events: act, damage, heal, effect, down, wave, end. Damage/heal carry hpAfter so a UI can replay HP changes.
const emit = (state, event) => state.events.push(event);
const firstLivingAlly = state => state.allies.findIndex(a => a.alive);

// ---- abilities available to the active character ----

FG.abilityList = unit => [
  { key: "basic", ability: unit.kit.basic },
  ...unit.kit.moves.map((m, i) => ({ key: `move${i}`, ability: m })),
  { key: "ultimate", ability: unit.kit.ultimate },
];

FG.getActions = state => {
  if (state.phase !== "player") return [];
  const unit = state.allies[state.active];
  return FG.abilityList(unit).map(({ key, ability }) => {
    let reason = null;
    if (key === "ultimate" && unit.energy < FG.ultCost(unit)) reason = "Energy not full";
    else if ((ability.cost || 0) > state.sp) reason = "Not enough skill points";
    else if (ability.byRats && !FG.summonsOf(state, unit).length) reason = "Needs a rat on the field";
    return { key, ability, usable: !reason, reason };
  });
};

// ---- acting ----

FG.act = (state, key, targetId) => {
  if (state.phase !== "player") throw new Error("Not the player phase");
  const unit = state.allies[state.active];
  const entry = FG.getActions(state).find(a => a.key === key);
  if (!entry) throw new Error(`Unknown ability ${key}`);
  if (!entry.usable) throw new Error(entry.reason);

  const targets = resolveTargets(state, unit, entry.ability, targetId);
  if (!targets.length) throw new Error("No valid target");

  state.sp = cap(state.sp - (entry.ability.cost || 0) + (entry.ability.spGain || 0), B().maxSp);
  if (key === "ultimate") unit.energy = 0;
  else gainEnergy(unit, FG.energyGain(key, entry.ability));

  useAbility(state, unit, entry.ability, targets);
  tickEffects(unit);
  afterAction(state);
};

const sideOf = (state, unit) => unit.side === "ally" ? state.allies : state.enemies;
const opposingSide = (state, unit) => unit.side === "ally" ? state.enemies : state.allies;

// Targets are relative to the caster. Single targets need a valid targetId.
const resolveTargets = (state, caster, ability, targetId) => {
  switch (ability.target) {
    case "self": return [caster];
    case "allEnemies": return living(opposingSide(state, caster));
    case "allAllies": return living(sideOf(state, caster));
    case "ally": return living(sideOf(state, caster)).filter(u => u.id === targetId);
    case "enemy": return living(opposingSide(state, caster)).filter(u => u.id === targetId);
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
  const foes = living(state.enemies);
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
    const foes = living(state.enemies);
    if (!foes.length) break;
    if (!primary || !primary.alive) primary = foes[Math.floor(state.rng.next() * foes.length)];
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

// ---- using abilities ----

// Turn chosen targets into [{ unit, mult }]: AoE rules decide how much of the damage each one takes.
//   aoe "split"  (on allEnemies): `power` is the total, shared evenly between living enemies
//   aoe "spread" (on enemy): full hit on the target, a smaller hit on the enemies next to it in the row
//   neither: every target takes the full hit
const expandHits = (state, caster, ability, targets) => {
  if (ability.aoe === "split") return targets.map(unit => ({ unit, mult: 1 / targets.length }));
  if (ability.aoe === "spread" && targets.length === 1 && ability.power) {
    const row = living(opposingSide(state, caster));
    const i = row.indexOf(targets[0]);
    const share = (ability.adjacentPower ?? ability.power * B().spreadAdjacent) / ability.power;
    return [{ unit: targets[0], mult: 1 },
      ...[row[i - 1], row[i + 1]].filter(Boolean).map(unit => ({ unit, mult: share }))];
  }
  return targets.map(unit => ({ unit, mult: 1 }));
};

const useAbility = (state, caster, ability, targets) => {
  log(state, `${caster.name} uses ${ability.name}`);
  emit(state, { type: "act", casterId: caster.id, name: ability.name });
  const host = targets[0] || caster;
  const fx = ability.effects || [];
  for (const effect of fx.filter(e => e.type === "summon")) addSummons(state, caster, host, effect);

  let last = targets[targets.length - 1];
  if (ability.byRats) {
    last = summonStrikes(state, caster, ability, targets[0]);
  } else {
    for (const { unit, mult } of expandHits(state, caster, ability, targets)) {
      if (ability.damageType) dealDamage(state, caster, ability, unit, { mult });
    }
    if (ability.ratFollow && living(state.enemies).length) {
      summonStrikes(state, caster, { power: ability.ratFollow, target: "enemy" }, targets[0]);
    }
  }
  for (const target of targets) {
    for (const effect of fx) {
      if (effect.type === "summon" || effect.to === "self") continue;
      applyEffect(state, caster, target, effect);
    }
  }
  for (const effect of fx.filter(e => e.to === "self" && e.type !== "summon")) applyEffect(state, caster, caster, effect);
};

// opts: mult (share of the damage), nonLethal (leave 1 HP), fromId (the summon that dealt it)
const dealDamage = (state, caster, ability, target, opts = {}) => {
  let { amount, weak, element } = FG.calcDamage(caster, ability, target);
  let mult = opts.mult ?? 1;
  if (target.isSummon && caster.side === "enemy" && ability.target === "allEnemies") mult *= B().summonAoeTaken;
  if (mult !== 1) amount = Math.max(1, Math.round(amount * mult));
  let remaining = amount;
  for (const e of target.effects.filter(e => e.type === "shield")) {
    const soaked = Math.min(e.value, remaining);
    e.value -= soaked;
    remaining -= soaked;
  }
  target.effects = target.effects.filter(e => e.type !== "shield" || e.value > 0);
  if (opts.nonLethal) remaining = Math.min(remaining, Math.max(0, target.hp - 1));
  target.hp = Math.max(0, target.hp - remaining);
  log(state, `  ${target.name} takes ${remaining} ${element} damage${weak ? " (weakness!)" : ""}`);
  emit(state, { type: "damage", targetId: target.id, amount: remaining, weak, element, hpAfter: target.hp,
    shieldAfter: FG.shieldTotal(target), fromId: opts.fromId });
  if (target.side === "ally" && !target.isSummon) gainEnergy(target, B().energyOnHit);
  if (target.hp === 0) {
    if (target.isSummon) { killSummon(state, target, "enemy"); return; }
    target.alive = false;
    target.effects = [];
    log(state, `  ${target.name} is down`);
    emit(state, { type: "down", targetId: target.id });
    if (target.side === "ally") for (const s of FG.summonsOf(state, target)) killSummon(state, s, "host");
  }
};

const applyEffect = (state, caster, target, effect) => {
  if (!target.alive) return;
  if (effect.type === "heal") {
    const scale = effect.scale || "matk";
    const amount = Math.round(effect.power / 100 * FG.currentStat(caster, scale));
    const healed = Math.min(amount, target.maxHp - target.hp);
    target.hp += healed;
    log(state, `  ${target.name} heals ${healed}`);
    emit(state, { type: "heal", targetId: target.id, amount: healed, hpAfter: target.hp });
  } else if (effect.type === "shield") {
    const scale = effect.scale || "def";
    const value = Math.round(effect.power / 100 * FG.currentStat(caster, scale));
    target.effects.push({ type: "shield", value, turns: effect.duration });
    log(state, `  ${target.name} gains a ${value} shield`);
    emit(state, { type: "effect", targetId: target.id, label: "Shield", good: true, shieldAfter: FG.shieldTotal(target) });
  } else {
    // statMod, damageDealt, damageTaken, taunt
    target.effects.push({ type: effect.type, stat: effect.stat, element: effect.element,
      value: effect.value || 0, turns: effect.duration });
    const { label } = effectLabel(effect);
    log(state, `  ${target.name}: ${label}`);
    emit(state, { type: "effect", targetId: target.id, ...effectLabel(effect) });
  }
};

const effectLabel = e => {
  const up = e.value > 0;
  if (e.type === "taunt") return { label: "Taunt", good: true };
  if (e.type === "summonBoost") return { label: "Rats ▲", good: true };
  if (e.type === "statMod") return { label: `${e.stat.toUpperCase()} ${up ? "▲" : "▼"}`, good: up };
  if (e.type === "damageDealt") return { label: `DMG ${up ? "▲" : "▼"}`, good: up };
  return up ? { label: "Vulnerable", good: false } : { label: "Guard", good: true };   // damageTaken
};

// Effects last for a number of the owner's own turns.
const tickEffects = unit => {
  for (const e of unit.effects) e.turns -= 1;
  unit.effects = unit.effects.filter(e => e.turns > 0);
};

// ---- turn flow ----

const afterAction = state => {
  if (checkOutcome(state)) return;
  const next = state.allies.findIndex((a, i) => i > state.active && a.alive);
  if (next !== -1) { state.active = next; return; }
  runEnemyPhase(state);
};

// Returns true if the battle (or the wave) just ended.
const checkOutcome = state => {
  if (!living(state.allies).length) {
    state.phase = "lost"; state.result = "lost"; log(state, "Defeat");
    emit(state, { type: "end", result: "lost" });
    return true;
  }
  if (!living(state.enemies).length) {
    if (state.waveIndex + 1 < state.encounter.waves.length) {
      state.waveIndex += 1;
      spawnWave(state);
      startRound(state);
    } else {
      state.phase = "won"; state.result = "won"; log(state, "Victory");
      emit(state, { type: "end", result: "won" });
    }
    return true;
  }
  return false;
};

const startRound = state => {
  state.round += 1;
  state.active = firstLivingAlly(state);
  planIntents(state);
};

const runEnemyPhase = state => {
  for (const enemy of state.enemies) {
    if (!enemy.alive) continue;
    const move = enemy.moves[enemy.moveIndex % enemy.moves.length];
    enemy.moveIndex += 1;
    const targets = chooseEnemyTargets(state, enemy, move);
    useAbility(state, enemy, move, targets);
    tickEffects(enemy);
    if (!living(state.allies).length || !living(state.enemies).length) break;
  }
  if (checkOutcome(state)) return;
  startRound(state);
};

// Use the announced target if it is still standing; a taunt or a fallen target changes it.
const chooseEnemyTargets = (state, enemy, move) => {
  if (move.target === "enemy" && !enemyTaunter(state)) {
    const announced = enemy.intent && enemy.intent.targetIds
      .map(id => state.allies.concat(state.summons).find(a => a.id === id)).filter(t => t && t.alive);
    if (announced && announced.length) return announced;
  }
  return pickEnemyTargets(state, enemy, move);
};

const enemyTaunter = state => living(state.allies).find(a => a.effects.some(e => e.type === "taunt"));

// Enemy AI: a taunting ally must be hit by single-target moves; otherwise weighted random,
// slightly preferring allies weak to the move's element.
const pickEnemyTargets = (state, enemy, move) => {
  const allies = living(state.allies);
  if (!allies.length) return [];
  const pool = allies.concat(living(state.summons));
  if (move.target === "allEnemies") return pool;
  const taunter = enemyTaunter(state);
  if (taunter) return [taunter];
  const weights = pool.map(a => a.isSummon ? B().summonTargetWeight : a.weakness === move.element ? 1.5 : 1);
  let roll = state.rng.next() * weights.reduce((s, w) => s + w, 0);
  for (let i = 0; i < pool.length; i++) {
    roll -= weights[i];
    if (roll <= 0) return [pool[i]];
  }
  return [pool[pool.length - 1]];
};

// Decide (and show) what every living enemy will do this round.
const planIntents = state => {
  for (const enemy of living(state.enemies)) {
    const move = enemy.moves[enemy.moveIndex % enemy.moves.length];
    const targets = pickEnemyTargets(state, enemy, move);
    enemy.intent = { move, targetIds: targets.map(t => t.id) };
  }
};
FG.planIntents = planIntents;
FG.findTaunter = state => enemyTaunter(state);   // for the UI: who is forcing single-target attacks
