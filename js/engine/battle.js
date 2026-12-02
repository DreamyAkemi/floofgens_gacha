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

FG.createEnemy = (id, slot) => {
  const def = FG.enemies[id];
  return {
    id: `enemy${slot}`, side: "enemy", name: def.name, slot, defId: id,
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
  };
  spawnWave(state);
  state.active = firstLivingAlly(state);
  planIntents(state);
  return state;
};

const spawnWave = state => {
  state.enemies = state.encounter.waves[state.waveIndex].map((id, i) => FG.createEnemy(id, i));
  log(state, `Wave ${state.waveIndex + 1}: ${state.enemies.map(e => e.name).join(", ")}`);
};

const log = (state, text) => state.log.push(text);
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
    if (key === "ultimate" && unit.energy < B().energyMax) reason = "Energy not full";
    else if ((ability.cost || 0) > state.sp) reason = "Not enough skill points";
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
  else unit.energy = cap(unit.energy + B().energyOnAct, B().energyMax);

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

const useAbility = (state, caster, ability, targets) => {
  log(state, `${caster.name} uses ${ability.name}`);
  for (const target of targets) {
    if (ability.damageType) dealDamage(state, caster, ability, target);
    for (const effect of ability.effects || []) {
      applyEffect(state, caster, effect.to === "self" ? caster : target, effect);
    }
  }
};

const dealDamage = (state, caster, ability, target) => {
  const { amount, weak, element } = FG.calcDamage(caster, ability, target);
  let remaining = amount;
  for (const e of target.effects.filter(e => e.type === "shield")) {
    const soaked = Math.min(e.value, remaining);
    e.value -= soaked;
    remaining -= soaked;
  }
  target.effects = target.effects.filter(e => e.type !== "shield" || e.value > 0);
  target.hp = Math.max(0, target.hp - remaining);
  log(state, `  ${target.name} takes ${remaining} ${element} damage${weak ? " (weakness!)" : ""}`);
  if (target.side === "ally") target.energy = cap(target.energy + B().energyOnHit, B().energyMax);
  if (target.hp === 0) {
    target.alive = false;
    target.effects = [];
    log(state, `  ${target.name} is down`);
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
  } else if (effect.type === "shield") {
    const scale = effect.scale || "def";
    const value = Math.round(effect.power / 100 * FG.currentStat(caster, scale));
    target.effects.push({ type: "shield", value, turns: effect.duration });
    log(state, `  ${target.name} gains a ${value} shield`);
  } else {
    // statMod, damageDealt, damageTaken, taunt
    target.effects.push({ type: effect.type, stat: effect.stat, element: effect.element,
      value: effect.value || 0, turns: effect.duration });
    log(state, `  ${target.name}: ${effect.type}${effect.stat ? " " + effect.stat : ""} ${effect.value || ""}`.trimEnd());
  }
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
    return true;
  }
  if (!living(state.enemies).length) {
    if (state.waveIndex + 1 < state.encounter.waves.length) {
      state.waveIndex += 1;
      spawnWave(state);
      startRound(state);
    } else {
      state.phase = "won"; state.result = "won"; log(state, "Victory");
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
    if (!living(state.allies).length) break;
  }
  if (checkOutcome(state)) return;
  startRound(state);
};

// Use the announced target if it is still standing; a taunt or a fallen target changes it.
const chooseEnemyTargets = (state, enemy, move) => {
  if (move.target === "enemy" && !enemyTaunter(state)) {
    const announced = enemy.intent && enemy.intent.targetIds
      .map(id => state.allies.find(a => a.id === id)).filter(t => t && t.alive);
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
  if (move.target === "allEnemies") return allies;
  const taunter = enemyTaunter(state);
  if (taunter) return [taunter];
  const weights = allies.map(a => a.weakness === move.element ? 1.5 : 1);
  let roll = state.rng.next() * weights.reduce((s, w) => s + w, 0);
  for (let i = 0; i < allies.length; i++) {
    roll -= weights[i];
    if (roll <= 0) return [allies[i]];
  }
  return [allies[allies.length - 1]];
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
