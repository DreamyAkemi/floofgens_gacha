// End-of-battle statistics, worked out from the finished battle's event list (no DOM, so tests can use it).
FG.battleStats = state => {
  const rows = {};
  for (const a of state.allies) rows[a.id] = { id: a.id, name: a.name, char: a.char, dealt: 0, taken: 0, healed: 0, actions: 0, ultimates: 0, kills: 0, weakHits: 0, biggest: 0, boosted: 0, shielded: 0 };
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
      for (const [id, n] of Object.entries(ev.boost || {})) if (rows[id]) rows[id].boosted += n;     // extra damage others did thanks to this ally
      for (const [id, n] of Object.entries(ev.shielded || {})) if (rows[id]) rows[id].shielded += n; // damage this ally's shields soaked
      if (!allyIds.has(ev.targetId) && ev.targetId && ev.targetId.startsWith("enemy")) enemyDamage += ev.amount;
    } else if (ev.type === "down") {
      if (caster && ev.targetId && ev.targetId.startsWith("enemy")) rows[caster].kills += 1;
    } else if (ev.type === "heal") {
      const healer = ev.sourceId && allyIds.has(ev.sourceId) ? ev.sourceId : caster;   // the healer, not whoever happened to be acting (Wildflower Meadow heals on everyone's turn)
      if (healer && allyIds.has(ev.targetId)) rows[healer].healed += ev.amount;
    }
  }
  for (const a of state.allies) rows[a.id].ultimates = state.events.filter(e => e.type === "act" && e.casterId === a.id && e.ult).length;
  const list = state.allies.map(a => rows[a.id]);
  return { list, totalDealt: enemyDamage, totalTaken: list.reduce((s, r) => s + r.taken, 0), actions: state.actionCount,
    standing: state.allies.filter(a => a.alive).length, hpLeft: state.allies.reduce((s, a) => s + a.hp, 0), hpMax: state.allies.reduce((s, a) => s + a.maxHp, 0) };
};

// The final score (victories only). Three parts, never shown to the player in detail:
//   speed     up to 6000: the fewer actions (everyone's, enemies included) compared with the fight's "par", the better
//   survival  up to 3000: how much of the party's health is left
//   damage    up to 2000: damage dealt compared with damage taken
// `par` is set per encounter in data/enemies.js; otherwise it is the enemies' total health / 120.
FG.battleScore = (state, st) => {
  const enc = state.encounter || {};
  const hp = (enc.waves || []).reduce((n, w) => n + w.reduce((m, id) => m + ((FG.enemies[id] && FG.enemies[id].stats.hp) || 0), 0), 0);
  const par = enc.par || Math.max(8, Math.round(hp / 120));
  const speed = Math.round(4000 * Math.min(1.5, par / Math.max(1, st.actions)));
  const survival = Math.round(3000 * (st.hpMax ? st.hpLeft / st.hpMax : 0));
  const damage = Math.round(2000 * st.totalDealt / Math.max(1, st.totalDealt + st.totalTaken));
  const total = speed + survival + damage;
  const grade = total >= 8500 ? "S" : total >= 6000 ? "A" : total >= 4500 ? "B" : total >= 3000 ? "C" : "D";
  return { total, speed, survival, damage, grade, par };
};
