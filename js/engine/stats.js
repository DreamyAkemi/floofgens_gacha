// End-of-battle statistics, worked out from the finished battle's event list (no DOM, so tests can use it).
FG.battleStats = state => {
  const rows = {};
  for (const a of state.allies) rows[a.id] = { id: a.id, name: a.name, char: a.char, dealt: 0, taken: 0, healed: 0, actions: 0, ultimates: 0, kills: 0, weakHits: 0, biggest: 0 };
  const allyIds = new Set(state.allies.map(a => a.id));
  const owners = {};   // summon id -> the ally who owns it (rat bites carry fromId)
  let caster = null, enemyDamage = 0;
  for (const ev of state.events) {
    if (ev.type === "act") {
      caster = allyIds.has(ev.casterId) ? ev.casterId : null;
      if (caster && !ev.passive) { rows[caster].actions += 1; }
    } else if (ev.type === "summon") {
      owners[ev.id] = ev.ownerId;
    } else if (ev.type === "damage") {
      const who = ev.fromId && owners[ev.fromId] ? owners[ev.fromId] : caster;
      if (allyIds.has(ev.targetId)) rows[ev.targetId].taken += ev.amount;
      else if (who && rows[who] && ev.targetId && ev.targetId.startsWith("enemy")) {
        const r = rows[who]; r.dealt += ev.amount; r.biggest = Math.max(r.biggest, ev.amount); if (ev.weak) r.weakHits += 1;
      }
      if (!allyIds.has(ev.targetId) && ev.targetId && ev.targetId.startsWith("enemy")) enemyDamage += ev.amount;
    } else if (ev.type === "down") {
      if (caster && ev.targetId && ev.targetId.startsWith("enemy")) rows[caster].kills += 1;
    } else if (ev.type === "heal") {
      if (caster && allyIds.has(ev.targetId)) rows[caster].healed += ev.amount;
    }
  }
  for (const a of state.allies) rows[a.id].ultimates = state.events.filter(e => e.type === "act" && e.casterId === a.id && e.ult).length;
  const list = state.allies.map(a => rows[a.id]);
  return { list, totalDealt: enemyDamage, totalTaken: list.reduce((s, r) => s + r.taken, 0), actions: state.actionCount,
    standing: state.allies.filter(a => a.alive).length, hpLeft: state.allies.reduce((s, a) => s + a.hp, 0), hpMax: state.allies.reduce((s, a) => s + a.maxHp, 0) };
};
