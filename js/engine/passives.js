// Passive handlers: the logic behind a character's passive. A passive in data/characters.js names one with
// `hook: "<id>"` and carries its numbers; the engine calls the handler's functions at hook points
// (see runHooks in battle.js for the list). Handlers use FG.engine for damage, energy, stacks, events.

// Jello: rats are a stack debuff on enemies (FG.STACK_TYPES.rats).
//   chance     % that an enemy gets a rat after its turn
//   reapplyChance  % per detonated stack to be inflicted again (every detonation, ultimate included)
//   (damage per rat lives in FG.STACK_TYPES.rats.damagePerStack)
//   energy     energy Jello gets per detonation (not per rat)
//   charge / chargeStart  his [Pocket Rats] (FG.CHARGE_TYPES.pocketRats): +1 per detonation (however many rats went off), back to chargeStart every wave
FG.PASSIVES = {
  infestation: {
    waveStart(state, owner, p) {   // [Pocket Rats] are back to their starting count every wave
      // (the Gauntlet carries everything between rounds: there he keeps what he had, if that is more)
      const to = state.endless ? Math.max(p.chargeStart, owner.stack ? owner.stack.count : 0) : p.chargeStart;
      if (owner.stack && owner.stack.count !== to) FG.engine.setCharge(state, owner, to);
    },
    enemyTurnEnd(state, owner, enemy, p) {
      if (FG.isHidden(enemy)) return;   // it just burrowed: out of reach
      if (state.rng.next() * 100 < p.chance) FG.engine.addStacks(state, enemy, "rats", 1, owner.id);
    },
    enemyTurnStart(state, owner, enemy) {
      if (FG.stacksOf(enemy, "rats")) FG.STACK_TYPES.rats.detonate(state, owner, enemy, "Rat Swarm");
    },
    // an enemy that dies carrying rats hands them to a neighbour
    unitDown(state, owner, unit) {
      if (unit.side !== "enemy") return;
      const n = FG.stacksOf(unit, "rats");
      if (!n) return;
      const next = FG.engine.neighbours(state, unit);
      if (!next.length) return;
      FG.engine.addStacks(state, next[Math.floor(state.rng.next() * next.length)], "rats", n, owner.id);
    },
  },
};

// Set off all rats on `enemy`: one Blast (100% on it, half on its neighbours) scaled by the count; returns the count.
FG.STACK_TYPES.rats.detonate = (state, caster, enemy, name = "Rat Swarm") => {
  const p = caster.char.passive;
  const n = FG.engine.takeStacks(enemy, "rats");
  if (!n) return 0;
  FG.engine.emit(state, { type: "stacks", targetId: enemy.id, stackId: "rats", stackCount: 0 });
  const hit = { name, damageType: "magic", element: "Light", power: FG.STACK_TYPES.rats.damagePerStack * n, target: "enemy", aoe: "blast", vfx: "ratExplosion", stacks: n, rats: true };
  FG.engine.emit(state, { type: "act", casterId: caster.id, name: `${name} x${n}`, cost: 0, spGain: 0, passive: true, say: `Rats explode! (x${n})` });
  FG.engine.log(state, `${caster.name}: ${name} x${n}`);
  const hits = FG.engine.expandHits(state, caster, hit, [enemy]);
  FG.engine.emitAoeFx(state, caster, hit, [enemy], hits);
  if (state.endless) state.endless.ratsBlown = (state.endless.ratsBlown || 0) + n;   // Gauntlet: Jello's Ascension counts every rat that goes off
  state.ratBlast = true;   // a boss that falls now fell to rats (FG.Endless kill hook)
  try {
    for (const { unit, mult } of hits) {
      if (unit.alive) FG.engine.dealDamage(state, caster, hit, unit, { mult });
    }
  } finally { state.ratBlast = false; }
  FG.engine.gainEnergy(caster, p.energy);
  if (caster.stack && caster.stack.id === "pocketRats") FG.engine.setCharge(state, caster, caster.stack.count + 1);   // one rat per detonation comes back to Jello's pocket
  // each detonated stack has a chance to be inflicted again (Jello's passive, so every detonation gets it)
  let back = 0;
  for (let i = 0; i < n; i++) if (state.rng.next() * 100 < (p.reapplyChance || 0)) back += 1;
  if (back && enemy.alive) FG.engine.addStacks(state, enemy, "rats", back, caster.id);
  return n;
};

// Mlem: implants weaknesses and gets faster (and hits harder with Cosmic) the more he debuffs.
//   definitions      { implant: turns } for the free wave-start implant, { buff: "monsterized", duration } for the speed buff
FG.PASSIVES.whiteEnergyDrink = {
  waveStart(state, owner, p) {
    const foes = FG.engine.living(state.enemies), duration = p.definitions.find(d => d.implant).implant;
    const boss = foes.find(u => u.boss);
    if (boss && FG.engine.implantWeakness(state, owner, boss, duration)) return;   // the boss first, if it can take one
    const rest = foes.filter(u => u !== boss);
    if (rest.length) FG.engine.implantWeakness(state, owner, rest[Math.floor(state.rng.next() * rest.length)], duration);
  },
  // [Monsterized]'s sapOnHit: every enemy he damages may get a generic debuff on its stronger attack stat (ATK or MATK, as it
  // stands now; a tie picks ATK). `stats` lists the candidates.
  damageDealt(state, owner, caster, target) {
    if (caster !== owner || target.side !== "enemy" || !target.alive || target.hp <= 0) return;
    const sap = owner.effects.find(e => e.type === "sapOnHit");
    if (!sap || state.rng.next() * 100 >= sap.chance) return;
    const stat = sap.stats.reduce((best, s) => FG.currentStat(target, s) > FG.currentStat(target, best) ? s : best);
    FG.engine.applyEffect(state, owner, target, { type: "statMod", stat, value: sap.value, duration: sap.duration });
  },
  debuffApplied(state, owner, caster, target, p) {
    if (caster !== owner || owner._monsterizedAt === state.actionCount) return;   // once per action, however many enemies were debuffed
    owner._monsterizedAt = state.actionCount;
    FG.engine.applyEffect(state, owner, owner, { type: "buff", id: "monsterized", duration: p.definitions.find(d => d.buff === "monsterized").duration, skipTick: true });   // the turn it is gained on does not count (at wave start that is his first turn, so it covers his first three)
  },
};

// Oarebt: raises the skill point cap by `maxSpBonus` while she is alive (see FG.maxSp), and charges her ultimate whenever an
// ally carrying one of her buffs deals damage.
//   energy  gained once per ally action
//   companion  her unique effect: after any action she takes she gains [Fluffy Companion] for 1T, unless it was already up (no loop)
FG.PASSIVES.cheerleader = {
  allyActionEnd(state, owner, caster, ability, hits, p) {
    if (caster !== owner || owner.effects.some(e => e.buffKey === p.companion)) return;
    FG.engine.applyEffect(state, owner, owner, { type: "buff", id: p.companion, duration: 1 });
  },
  damageDealt(state, owner, caster, target, amount, p) {
    if (!caster.effects.some(e => e.good && e.sourceId === owner.id)) return;
    const key = `${state.actionCount}:${caster.id}`;
    if (owner._cheerKey === key) return;
    owner._cheerKey = key;
    FG.engine.gainEnergy(owner, p.energy);
  },
};

// Soloko: [Lucky Seven] (his own resource, FG.CHARGE_TYPES.luckySeven) fills up and pays out.
//   +1 for each ally an enemy attack hits while it has a Shield up (an area attack on 3 shielded allies: +3; whether the hit breaks
//   through or not does not matter; an unshielded ally gives nothing), +1 per action he takes, +`waveGain` at each wave start.
//   At 7 (checked when his action or an enemy's turn ends): all stacks go, "Jackpot" hits every enemy (`payday`: Split, % of DEF)
//   and every ally gets the `shield` again. When an enemy hits him and he is still standing, `paralyzeChance`% to give it Paralyzed 1T.
const soloko = {
  gain(state, owner, n) { if (owner.stack && n) FG.engine.setCharge(state, owner, Math.min(owner.stack.max, owner.stack.count + n)); },
  payout(state, owner, p) {
    if (!owner.stack || owner.stack.count < owner.stack.max || !owner.alive) return;
    FG.engine.setCharge(state, owner, 0);
    const foes = FG.engine.reachable(state.enemies);   // (a burrowed enemy is out of reach)
    const power = state.endless ? FG.Endless.tweak(state, owner, "jackpotPower", p.payday.power) : p.payday.power;   // Lucky Dice (Gauntlet)
    const hit = { name: p.payday.name, damageType: "physical", element: "Thunder", power, scale: "def", target: "allEnemies", aoe: "split", vfx: p.payday.vfx, payday: true };
    FG.engine.emit(state, { type: "act", casterId: owner.id, name: hit.name, cost: 0, spGain: 0, passive: true, cast: true, vfx: hit.vfx, element: "Thunder", dtype: "physical", approach: p.payday.approach, say: "*snap* Jackpot!" });
    FG.engine.log(state, `${owner.name}: ${hit.name}`);
    FG.engine.allyReaction(state, owner, hit, () => {
      if (foes.length) {
        const hits = FG.engine.expandHits(state, owner, hit, foes);
        FG.engine.emitAoeFx(state, owner, hit, foes, hits);
        for (const { unit, mult } of hits) if (unit.alive) FG.engine.dealDamage(state, owner, hit, unit, { mult });
      }
      for (const ally of FG.engine.living(state.allies)) FG.engine.applyEffect(state, owner, ally, p.shield);
    });
  },
};
FG.PASSIVES.houseAlwaysWins = {
  waveStart(state, owner, p) { soloko.gain(state, owner, p.waveGain || 0); },
  allyHit(state, owner, target, attacker, amount, hadShield, p) { if (hadShield || !p.onlyShielded) soloko.gain(state, owner, 1); },
  unitHit(state, owner, target, attacker, amount, p) {
    const chance = state.endless ? FG.Endless.tweak(state, owner, "paralyzeChance", p.paralyzeChance) : p.paralyzeChance;   // Lucky Dice (Gauntlet)
    if (target !== owner || !attacker.alive || state.rng.next() * 100 >= chance) return;
    FG.engine.applyEffect(state, owner, attacker, { type: "buff", id: "paralyzed", duration: 1, skipTick: true });   // the turn it is given on does not count: it is up for the attacker's next turn
  },
  allyActionEnd(state, owner, caster, ability, hits, p) {
    if (caster !== owner || ability.payday) return;
    soloko.gain(state, owner, 1);
    soloko.payout(state, owner, p);
  },
  enemyTurnEnd(state, owner, enemy, p) { soloko.payout(state, owner, p); },
};

// Knotanother: counters every attack that hits him (and does not defeat him).
//   counterPower  % of `scale` (default ATK; Knot: DEF) as Earth Physical damage per counter (Counter DMG buffs raise it)
//   energy        energy gained per counter, on top of the usual energy for being hit
FG.PASSIVES.counter = {
  waveStart(state, owner, p) {   // starts every wave braced
    const d = (p.definitions || []).find(x => x.buff === "braced");
    if (d) FG.engine.applyEffect(state, owner, owner, { type: "buff", id: "braced", duration: d.duration });
  },
  unitHit(state, owner, target, attacker, amount, p) {
    const tw = (key, v) => state.endless ? FG.Endless.tweak(state, owner, key, v) : v;   // Spiked Collar (Gauntlet): any ally's hit, double damage
    if (!attacker.alive || (target !== owner && !(target.side === "ally" && attacker.side === "enemy" && tw("counterAnyAlly", false)))) return;
    if (owner.effects.some(e => e.type === "sleep" || e.type === "freeze")) return;   // a sleeping or frozen Knot cannot counter
    const power = Math.round(tw("counterPower", p.counterPower) * Math.max(0, 1 + FG.effectSum(owner, "counterBoost")));
    const times = owner.effects.some(e => e.type === "doubleCounter") ? 2 : 1;   // [Unyielding]: twice per hit
    for (let i = 0; i < times && attacker.alive; i++) {
      FG.engine.emit(state, { type: "act", casterId: owner.id, name: "Counter", cost: 0, spGain: 0, passive: true, counter: true, vfx: p.vfx || "counter", element: "Earth", dtype: "physical", approach: p.approach, say: `${owner.name} counters!` });
      FG.engine.log(state, `${owner.name}: Counter`);
      const counter = { name: "Counter", damageType: "physical", element: "Earth", power, scale: p.scale, target: "enemy", vfx: p.vfx || "counter", reaction: true };
      FG.engine.allyReaction(state, owner, counter, () => FG.engine.singleHit(state, owner, counter, attacker, {}));   // a counter is an ally action: DRLa can follow it up
      FG.engine.gainEnergy(owner, p.energy);
    }
  },
};

// DRLa: follow-up attacks. Whenever an ally's action damages the enemy he has [Marked] and he has [Tidal Charge], he spends one
// and attacks that enemy. Once per ally action (an area attack counts once); never from his own actions or from a follow-up;
// no follow-up when that action defeated the Marked enemy. The charge only refills with his ultimate (+3 per ultimate, setCharge `add`).
//   power   % ATK of the follow-up (Water Physical, Single)
//   energy  energy DRLa gets per follow-up
//   vfx     the follow-up's effect (default: the classic "followUp" preset)
FG.PASSIVES.waitForIt = {
  waveStart(state, owner, p) {   // every wave opens with a Marked enemy: the boss if there is one, else a random enemy
    const foes = FG.engine.living(state.enemies);
    const target = foes.find(u => u.boss) || foes[Math.floor(state.rng.next() * foes.length)];
    if (target) FG.engine.applyEffect(state, owner, target, { type: "buff", id: "marked", duration: p.definitions.find(d => d.buff === "marked").duration });
  },
  allyActionEnd(state, owner, caster, ability, hits, p) {
    if (caster === owner || !owner.stack || owner.stack.count <= 0) return;
    const marked = hits.find(u => u.alive && u.effects.some(e => e.buffKey === "marked" && e.sourceId === owner.id));
    if (!marked) return;
    FG.engine.setCharge(state, owner, owner.stack.count - 1);
    FG.engine.emit(state, { type: "act", casterId: owner.id, name: "Wait For It", cost: 0, spGain: 0, passive: true, cast: true, vfx: p.vfx || "followUp", element: "Water", dtype: "physical", approach: p.approach, say: "Wait for it..." });
    FG.engine.log(state, `${owner.name}: Wait For It (follow-up on ${marked.name})`);
    const power = state.endless ? FG.Endless.tweak(state, owner, "followUpPower", p.power) : p.power;   // Tide Pearl (Gauntlet)
    FG.engine.singleHit(state, owner, { name: "Wait For It", damageType: "physical", element: "Water", power, target: "enemy", vfx: p.vfx || "followUp", reaction: true }, marked, {});
    FG.engine.gainEnergy(owner, p.energy);
  },
};

// Erlyn: [Tailwind] (0 to 100) fills from the HP his healing actually restores, as a share of the party's total max HP
// (`perTeamHp`: points for healing 100% of it). At 100, after the action in progress, every living ally takes an extra turn
// before anyone else ([Tailwind] buff: free, not counted as an action, nobody loses their place). Once per wave: a full
// gauge waits for the next wave and goes off when it starts.
//   perTeamHp  Tailwind gained for healing the whole party's max HP once
// Gauntlet (Pressed Flower): `tailwindRate` multiplies the gain; `hurricane` > 0 makes each release also hit every enemy for that
// share of the HP Erlyn healed since the last one (Full, Wind; a set amount, DEF and MDEF do not reduce it).
const tw = (state, owner, key, v) => state.endless ? FG.Endless.tweak(state, owner, key, v) : v;
FG.PASSIVES.tailwind = {
  healDone(state, owner, caster, target, healed, p) {
    if (caster !== owner || !owner.stack) return;
    const teamHp = state.allies.reduce((n, a) => n + a.maxHp, 0);
    owner.tailHealed = (owner.tailHealed || 0) + healed;
    owner.tailGauge = Math.min(owner.stack.max, (owner.tailGauge ?? owner.stack.count) + healed / teamHp * p.perTeamHp * tw(state, owner, "tailwindRate", 1));
    if (Math.floor(owner.tailGauge) !== owner.stack.count) FG.engine.setCharge(state, owner, Math.floor(owner.tailGauge));
  },
  allyActionEnd(state, owner, caster, ability, hits, p) { FG.PASSIVES.tailwind.release(state, owner, p); },
  waveStart(state, owner, p) { FG.PASSIVES.tailwind.release(state, owner, p); },
  release(state, owner, p) {
    if (!owner.alive || !owner.stack || owner.stack.count < owner.stack.max) return;
    owner.tailGauge = 0;
    FG.engine.setCharge(state, owner, 0);
    FG.engine.emit(state, { type: "act", casterId: owner.id, name: "Tailwind", cost: 0, spGain: 0, passive: true, cast: true, vfx: p.vfx, approach: "ranged", say: "Tailwind! Everyone, go!" });
    FG.engine.log(state, `${owner.name}: Tailwind (the whole team acts)`);
    const share = tw(state, owner, "hurricane", 0), healed = owner.tailHealed || 0;
    owner.tailHealed = 0;
    if (share > 0 && healed > 0) FG.PASSIVES.tailwind.hurricane(state, owner, Math.max(1, Math.round(healed * share)));
    FG.engine.teamTurn(state, "tailwindTurn");
  },
  hurricane(state, owner, amount) {
    const foes = FG.engine.reachable(state.enemies);
    if (!foes.length) return;
    const hit = { name: "Hurricane", damageType: "magic", element: "Wind", power: 0, target: "allEnemies" };   // no painted effect yet: the default Wind hit
    FG.engine.emit(state, { type: "act", casterId: owner.id, name: hit.name, cost: 0, spGain: 0, passive: true, cast: true, element: "Wind", dtype: "magic", approach: "ranged", say: "Hurricane!" });
    FG.engine.log(state, `${owner.name}: Hurricane (${amount} to every enemy)`);
    FG.engine.allyReaction(state, owner, hit, () => {
      FG.engine.emitAoeFx(state, owner, hit, foes, foes.map(unit => ({ unit, mult: 1 })));
      for (const e of foes) if (e.alive) FG.engine.dealDamage(state, owner, hit, e, { fixed: amount });
    });
  },
};

// Godking: every enemy that hits him gains [Dread]; his damage heals him (lifesteal), more per [Dread] on the target; while
// [Communion] (his ultimate) is up, the other allies also share `lifeshare` of that healing (a copy, split between them), plus whatever overflowed his Max HP.
// His damage rising as his HP falls is the passive's `lowHp` (FG.lowHpBonus); his skills' HP costs are `hpCost` on each ability.
//   lifesteal  share of the damage he deals that heals him;   perDread  added per [Dread] on the target
//   dreadOnHit  [Dread] stacks an enemy gains each time it hits him
FG.PASSIVES.hollowCrown = {
  sleepless: ["unitHit"],   // [Dread] on whoever hits him is not a reaction: it still happens while he sleeps
  unitHit(state, owner, target, attacker, amount, p) {
    if (target === owner && attacker.alive && attacker.side === "enemy") FG.engine.addStacks(state, attacker, "dread", p.dreadOnHit, owner.id);
  },
  damageDealt(state, owner, caster, target, amount, p) {
    if (caster !== owner || target.side !== "enemy" || amount <= 0) return;
    const rate = p.lifesteal + p.perDread * FG.stacksOf(target, "dread");
    FG.PASSIVES.hollowCrown.drain(state, owner, Math.round(amount * rate));
  },
  drain(state, owner, heal) {
    if (heal <= 0 || !owner.alive) return;
    const share = FG.effectSum(owner, "lifeshare");
    const others = FG.engine.living(state.allies).filter(a => a !== owner);
    // Gauntlet, Hollow Throne: while [Communion] is up, overhealing becomes a Shield, up to `cap` of that ally's Max HP in all
    const cap = share && state.endless ? FG.Endless.tweak(state, owner, "communionShield", 0) : 0;
    const give = (unit, amount) => {   // heal; what is left over (overheal) becomes a shield if allowed; returns the overheal not used
      const over = Math.max(0, amount - (unit.maxHp - unit.hp));
      FG.engine.healUnit(state, owner, unit, amount);
      return over > 0 && cap ? over - FG.PASSIVES.hollowCrown.shieldUp(state, owner, unit, over, cap) : over;
    };
    if (!share || !others.length) { FG.engine.healUnit(state, owner, owner, heal); return; }
    const overflow = give(owner, heal);   // his overheal: his own shield first (Hollow Throne), the rest passes on
    const each = Math.floor((Math.round(heal * share) + overflow) / others.length);   // a copy of `share` of it, plus what overflowed him, split between them
    if (each > 0) for (const a of others) give(a, each);
  },
  // Grow `unit`'s Shield by up to `amount`, never past `cap` × its Max HP in all (a bigger Shield it already has is left alone). Returns what was used.
  shieldUp(state, owner, unit, amount, cap) {
    if (!unit.alive) return 0;
    const room = Math.max(0, Math.floor(unit.maxHp * cap) - FG.shieldTotal(unit)), add = Math.min(room, Math.round(amount));
    if (add <= 0) return 0;
    const have = unit.effects.find(e => e.type === "shield");
    if (have) have.value += add;
    else unit.effects.push({ type: "shield", value: add, turns: Infinity, buffKey: "shield", name: "Shield", good: true, icon: "shield", sourceId: owner.id });
    FG.engine.log(state, `  ${unit.name}: overheal becomes a ${add} shield`);
    FG.engine.emit(state, { type: "effect", targetId: unit.id, label: "Shield", kind: "gain", name: "Shield", good: true, shieldAfter: FG.shieldTotal(unit) });
    return add;
  },
};

// Saffra: [Pyre] is her ultimate's gauge (her energy; ordinary energy gains never touch it, see gainEnergy in js/engine/battle.js).
//   perMaxHp  Pyre per 100% of an ally's Max HP lost (50: losing 10% gives 5); double on the ally with her [Pyre Ward]
//   perAction  most Pyre that HP loss can give during one action (so Godking's HP costs cannot fill it alone)
//   waveStart  Pyre at the start of each wave;   lowAt / lowBonus  Pyre when an ally drops below that share of its Max HP
// [Pyre Ward]: an enemy that hits the warded ally (and leaves it standing) takes the ward's hit and is inflicted with Burn.
FG.PASSIVES.kindling = {
  waveStart(state, owner, p) { FG.engine.gainPyre(state, owner, p.waveStart); },
  allyHpLost(state, owner, unit, amount, p) {
    const warded = unit.effects.some(e => e.type === "pyreWard" && e.sourceId === owner.id);
    if (owner.pyreAction !== state.actionCount) { owner.pyreAction = state.actionCount; owner.pyreThisAction = 0; }
    const n = Math.min(Math.round(amount / unit.maxHp * p.perMaxHp * (warded ? 2 : 1)), p.perAction - owner.pyreThisAction);
    if (n > 0) { owner.pyreThisAction += n; FG.engine.gainPyre(state, owner, n); }
    const line = unit.maxHp * p.lowAt;
    if (unit.hp > 0 && unit.hp < line && unit.hp + amount >= line) FG.engine.gainPyre(state, owner, p.lowBonus);   // just dropped below the line
  },
  unitHit(state, owner, target, attacker, amount, p) {
    const ward = target.effects.find(e => e.type === "pyreWard" && e.sourceId === owner.id);
    if (!ward || !attacker.alive) return;
    FG.engine.emit(state, { type: "act", casterId: owner.id, name: "Pyre Ward", cost: 0, spGain: 0, passive: true, counter: true, vfx: "saffraWardHit", approach: "ranged", element: "Fire", dtype: "magic", say: `${owner.name}'s ward flares!` });
    FG.engine.log(state, `${owner.name}: Pyre Ward`);
    const hit = { name: "Pyre Ward", damageType: "magic", element: ward.element || "Fire", power: ward.power, target: "enemy", vfx: "saffraWardHit", reaction: true };
    FG.engine.allyReaction(state, owner, hit, () => {
      FG.engine.singleHit(state, owner, hit, attacker, {});
      if (attacker.alive) FG.engine.applyEffect(state, owner, attacker, { type: "buff", id: "burn", duration: p.burnDuration, skipTick: true });   // given during the enemy's action: it still burns at the start of its next two turns
    });
  },
};

// Polar: [Flourish] (his own resource, FG.CHARGE_TYPES.flourish) is his dodge chance. Dodging is handled by dodgeRoll in js/engine/battle.js.
//   baseDodge / perFlourish / maxDodge  dodge chance: base + per stack (+ [Spotlight]'s dodgeBonus), never above maxDodge
//   pity          after this many hits in a row, the next attack on him is dodged for sure
//   hitLoss       [Flourish] lost per hit;   aoeTaken  damage multiplier for area attacks that land while [Flourish] is full
//   aoeDodge / heavyDodge  multipliers on the chance against area attacks / telegraphed heavy hits (heavyDodge 0: no dodge, no pity)
//   energy        energy per dodge;   riposte  { name, power, vfx }: % ATK Physical of his element (Wind) at the attacker after each of HIS dodges
FG.PASSIVES.showoff = {
  dodgeChance(state, owner, ability, p) {
    const n = owner.stack ? owner.stack.count : 0;
    const cap = state && state.endless ? FG.Endless.tweak(state, owner, "maxDodge", p.maxDodge) : p.maxDodge;   // Gauntlet: Showstopper raises it to 80%
    const area = Boolean(ability.aoe) || ability.target === "allEnemies";
    let chance = Math.min(cap, p.baseDodge + p.perFlourish * n + FG.effectSum(owner, "dodgeBonus"));
    if (area && p.aoeDodge != null) chance *= p.aoeDodge;            // area attacks are harder to slip
    if (ability.heavy && p.heavyDodge != null) chance *= p.heavyDodge; // telegraphed heavy hits too
    const undodgeable = ability.heavy && p.heavyDodge === 0;   // a telegraphed heavy hit lands whatever his streak
    return { chance, sure: !undodgeable && (owner.hitStreak || 0) >= p.pity, taken: area && owner.stack && n >= owner.stack.max ? p.aoeTaken : 1 };
  },
  dodgeResult(state, owner, attacker, dodged, p) {
    if (!owner.stack) return;
    if (dodged) {
      owner.hitStreak = 0;
      const gain = owner.effects.some(e => e.type === "dodgeBonus") ? 2 : 1;   // [Spotlight]: 2 per dodge
      FG.engine.setCharge(state, owner, owner.stack.count + gain);
      FG.engine.gainEnergy(owner, p.energy);
    } else {
      owner.hitStreak = (owner.hitStreak || 0) + 1;
      FG.engine.setCharge(state, owner, owner.stack.count - p.hitLoss);
    }
  },
  unitDodge(state, owner, target, attacker, amount, p) {
    if (target !== owner || !attacker.alive || !owner.alive) return;   // only Polar ripostes ([Waltz] dodges by others do not)
    const r = p.riposte;
    FG.engine.emit(state, { type: "act", casterId: owner.id, name: r.name, cost: 0, spGain: 0, passive: true, counter: true, vfx: r.vfx, element: owner.char.element, dtype: "physical", approach: "ranged", say: `${owner.name}: ${r.name}!` });
    FG.engine.log(state, `${owner.name}: ${r.name}`);
    const hit = { name: r.name, damageType: "physical", element: owner.char.element, power: r.power, target: "enemy", vfx: r.vfx, reaction: true };
    const shots = state.endless ? FG.Endless.tweak(state, owner, "riposteShots", 1) : 1;   // Gauntlet: Showstopper fires twice
    FG.engine.allyReaction(state, owner, hit, () => { for (let i = 0; i < shots && attacker.alive; i++) FG.engine.singleHit(state, owner, hit, attacker, {}); });
  },
};
