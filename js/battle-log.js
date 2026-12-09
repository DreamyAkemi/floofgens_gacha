// Fight log for balancing: every player decision with the board as it stood, plus the seed, so a fight can be replayed
// exactly (the engine is deterministic: same seed + same choices = same fight). Exported as JSON from the result screen.
// Replay one with: node tools/replay-log.js <file.json>
(() => {
  const unitView = u => ({
    id: u.id, name: u.name, hp: u.hp, maxHp: u.maxHp, alive: u.alive,
    ...(u.side === "ally" ? { energy: Math.round(u.energy), ultCost: FG.ultCost(u), charge: u.stack ? u.stack.count : undefined } : {}),
    ...(u.side === "enemy" ? { hidden: FG.isHidden(u) || undefined, enraged: u.enraged || undefined,
      intent: u.intent ? { move: u.intent.move.name, targets: u.intent.targetIds } : undefined } : {}),
    shield: FG.shieldTotal(u) || undefined,
    effects: FG.buffList(u, { auras: true }).map(b => ({ name: b.name, good: b.good, turns: b.turns === Infinity ? "inf" : b.turns })),
    stacks: u.effects.filter(e => e.type === "stacks" && e.count).map(e => ({ id: e.id, count: e.count })),
  });
  const snapshot = state => ({ sp: state.sp, maxSp: FG.maxSp(state), wave: state.waveIndex + 1, time: Math.round(state.time * 10) / 10,
    allies: state.allies.map(unitView), enemies: state.enemies.map(unitView) });

  let log = null;
  FG.battleLog = {
    start(state, { seed, encounter, team, relic }) {
      const encId = Object.keys(FG.encounters).find(k => FG.encounters[k] === encounter) || encounter.name;
      log = { format: "floofquest-fight-log", formatVersion: 1, gameVersion: FG.VERSION, startedAt: new Date().toISOString(),
        seed, encounter: { id: encId, name: encounter.name, difficulty: encounter.difficulty || null },
        team: team.map(c => c.name), relic: relic || null, dev: Boolean(FG.devOn),
        tweaked: Object.values(FG.OVERRIDES || {}).some(v => v && Object.keys(v).length) || undefined,   // dev-overrides active: numbers differ from the data files
        decisions: [], fastModeUsed: false };
      this.t0 = this.tLast = performance.now();
    },
    record(state, key, targetId, fast) {   // call right BEFORE FG.act: the snapshot is what the player saw when deciding
      if (!log) return;
      const unit = state.allies[state.active], now = performance.now();
      const ability = (FG.getActions(state).find(a => a.key === key) || {}).ability || {};
      const all = state.allies.concat(state.enemies, state.summons || []);
      log.decisions.push({ n: log.decisions.length + 1, actor: unit.name, key, ability: ability.name, target: targetId || null,
        targetName: targetId ? ((all.find(u => u.id === targetId) || {}).name || null) : null,
        options: FG.getActions(state).map(a => ({ key: a.key, name: a.ability.name, usable: a.usable })),
        thinkMs: Math.round(now - this.tLast), board: snapshot(state) });
      if (fast) log.fastModeUsed = true;
      this.tLast = now;
    },
    afterAction() { this.tLast = performance.now(); },   // think time counts from when the player gets control back
    build(state, extra = {}) {
      if (!log) return null;
      return { ...log, endedAt: new Date().toISOString(), realSeconds: Math.round((performance.now() - this.t0) / 1000),
        result: state.result, actionCount: state.actionCount, final: snapshot(state),
        stats: FG.battleStats(state), ...extra,
        events: state.events, log: state.log };
    },
    download(state, extra) {
      const data = this.build(state, extra);
      if (!data) return;
      const stamp = new Date().toISOString().slice(0, 16).replace(/[:T]/g, "-");
      const name = `floofquest-${data.encounter.id}-${data.result}-${stamp}.json`;
      if (window.FloofApp && window.FloofApp.saveFile) { window.FloofApp.saveFile(name, JSON.stringify(data)); return; }   // the Android app: saved to Downloads (it has no browser downloads)
      const blob = new Blob([JSON.stringify(data)], { type: "application/json" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = name;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    },
  };
})();
