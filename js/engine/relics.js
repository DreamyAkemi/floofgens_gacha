// Relics (see data/relics.js): equipped before a fight, they give the whole party something for the entire fight.
FG.relicList = () => Object.entries(FG.relics || {}).filter(([, r]) => r.enabled).map(([id, r]) => ({ id, ...r }));

// "Whole party: Damage dealt +10%. Starts with +1 skill point."
FG.describeRelic = r => {
  const parts = (r.effects || []).map(e => (e.type === "buff" ? `[${FG.NAMED_BUFFS[e.id].name}]` : FG.partText(e)));
  const out = [];
  if (parts.length) out.push(`Whole party: ${parts.join(", ")}.`);
  if (r.startSp) out.push(`Starts the fight with ${r.startSp > 0 ? "+" : ""}${r.startSp} skill point${Math.abs(r.startSp) === 1 ? "" : "s"}.`);
  if (r.startEnergy) out.push(`Every ally starts with ${r.startEnergy}% of their ultimate charged.`);
  return out.join(" ") || "No effect yet.";
};
FG.relicText = r => r.description || FG.describeRelic(r);

// Called once when a fight starts (before the first wave).
FG.applyRelic = (state, relicId) => {
  const r = relicId && FG.relics && FG.relics[relicId];
  if (!r) return;
  for (const ally of state.allies) {
    for (const e of r.effects || []) FG.engine.applyEffect(state, ally, ally, { ...e, duration: Infinity });
    if (r.startEnergy) ally.energy = Math.min(FG.ultCost(ally), ally.energy + Math.round(FG.ultCost(ally) * r.startEnergy / 100));
  }
  if (r.startSp) state.sp = Math.max(0, Math.min(FG.maxSp(state), state.sp + r.startSp));
  log2(state, `Relic: ${r.name}`);
};
const log2 = (state, text) => state.log.push(text);
