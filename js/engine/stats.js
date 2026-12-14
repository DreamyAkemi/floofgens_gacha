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

// The final score (victories only), out of 10,000, in three parts that do not favour a role or a playstyle
// (docs/BATTLE_DESIGN.md, "Scoring"). Each team is judged against what that team can do, as measured with the lookahead
// bot (tools/score-calibrate.js writes FG.SCORING in data/battle-config.js):
//   tempo    up to 3500: actions taken against the team's par (the fight's par times its members' mean pace)
//   safety   up to 3500: the lowest the party's HP fell, less 10 points per ally down, against what this team usually keeps
//   mastery  up to 3000: reading the fight: telegraphed heavy hits survived, exposed windows focused, SP not wasted,
//                        and on Chaos the orb shattered rather than suffered
FG.SCORE_VERSION = 2;   // saved bests from another version are replaced by the next win (js/battle-board.js)
FG.fightTier = enc => enc.chaos ? "Chaos" : enc.hardOf ? "Hard" : "Easy";
FG.scoreInputs = state => {
  const tr = state.track || { low: 0, falls: 0, threats: {}, windows: [], spGained: 0, spWasted: 0 };
  const threats = Object.values(tr.threats), dead = id => { const u = state.enemies.find(e => e.id === id); return !u || !u.alive; };
  const max = state.allies.reduce((n, a) => n + a.maxHp, 0);
  return {
    low: tr.low, falls: tr.falls, end: max ? state.allies.reduce((n, a) => n + (a.alive ? a.hp : 0), 0) / max : 0,
    threats: threats.length, threatsOk: threats.filter(t => t !== "hit").length,
    windows: tr.windows.filter(w => w.acts || (w.open && dead(w.id))).length,   // a window the party had no turn in does not count
    windowsUsed: tr.windows.filter(w => w.open ? dead(w.id) || (w.acts && w.hits * 2 >= w.acts) : w.used).length,
    spGained: tr.spGained, spWasted: tr.spWasted,
    shatters: state.events.filter(e => e.type === "orb" && e.what === "shatter").length,
    cataclysms: state.events.filter(e => e.type === "cataclysm").length,
  };
};
const clamp01 = x => Math.max(0, Math.min(1, x));
FG.battleScore = (state, st) => {
  const enc = state.encounter || {}, cfg = FG.SCORING, tier = FG.fightTier(enc);
  const id = Object.keys(FG.encounters).find(k => FG.encounters[k] === enc);
  const hp = (enc.waves || []).reduce((n, w) => n + w.reduce((m, e) => m + ((FG.enemies[e] && FG.enemies[e].stats.hp) || 0), 0), 0);
  const fight = (id && cfg.fights[id]) || { par: enc.par || Math.max(8, Math.round(hp / 120)), low: cfg.defaultLow };
  const names = state.allies.map(a => a.name);
  const n = Math.max(1, names.length);   // the team: the mean of its members' pace (geometric) and guard
  const par = Math.round(fight.par * Math.exp(names.reduce((t, x) => t + Math.log(cfg.pace[x] || 1), 0) / n));
  const keep = Math.max(0.05, Math.min(0.9, fight.low + names.reduce((t, x) => t + (cfg.guard[x] || 0), 0) / n));   // what this team usually keeps at its lowest
  const m = FG.scoreInputs(state);
  const ratio = par / Math.max(1, st.actions);
  const tempo = Math.round(cfg.parts.tempo * clamp01((ratio - cfg.tempoFloor) / (cfg.tempoFull - cfg.tempoFloor)));
  const safety = Math.round(cfg.parts.safety * clamp01(cfg.safetyAt + (m.low - cfg.fallCost * m.falls - keep) / cfg.safetySpan));
  const parts = [];
  if (m.threats) parts.push(m.threatsOk / m.threats);
  if (m.windows) parts.push(m.windowsUsed / m.windows);
  if (m.spGained >= 3) parts.push(clamp01(1 - 2 * m.spWasted / m.spGained));
  if (m.shatters + m.cataclysms) parts.push(m.shatters / (m.shatters + m.cataclysms));
  const mastery = Math.round(cfg.parts.mastery * (parts.length ? parts.reduce((n, x) => n + x, 0) / parts.length : 1));
  const total = tempo + safety + mastery;
  const g = cfg.grades[tier];
  const grade = total >= g[0] ? "S" : total >= g[1] ? "A" : total >= g[2] ? "B" : total >= g[3] ? "C" : "D";
  return { total, tempo, safety, mastery, grade, par, keep, tier, inputs: m };
};
