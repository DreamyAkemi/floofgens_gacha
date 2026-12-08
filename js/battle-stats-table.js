// The per-ally stats table of the result screens (a normal fight, or a whole Gauntlet run). `st` is shaped like FG.battleStats' result.
FG.statTable = (st, opts = {}) => {
  const n = v => v.toLocaleString();
  const short = v => v >= 10000 ? `${Math.round(v / 1000)}k` : v >= 1000 ? `${(v / 1000).toFixed(1)}k` : String(v);
  const support = r => r.boosted + r.shielded + r.healed;
  const topDealt = Math.max(1, ...st.list.map(r => r.dealt)), topSup = Math.max(1, ...st.list.map(support));
  // one ribbon each for the best damage, support and tank (ties and zeroes get none)
  const award = (key, label, cls) => {
    const best = Math.max(...st.list.map(key));
    const who = st.list.filter(r => key(r) === best);
    return best > 0 && who.length === 1 ? { id: who[0].id, label, cls } : null;
  };
  const awards = [award(r => r.dealt, "Top damage", "dmg"), award(support, "Best support", "sup"), award(r => r.taken, "Front line", "tank")].filter(Boolean);
  const pct = (v, t) => `${(100 * v / t).toFixed(1)}%`;
  const rows = st.list.map(r => {
    const sup = support(r);
    const parts = [[r.boosted, "boost", "Extra damage the others did thanks to this ally's buffs and debuffs"], [r.shielded, "shield", "Damage soaked by this ally's shields"], [r.healed, "heal", "Healing done"]].filter(x => x[0] > 0);
    return `<div class="stat-row">
      <span class="stat-face" style="background-image:url('${r.char.image}')"></span>
      <span class="stat-who"><span class="stat-name">${FG.escapeText(r.name)}${r.note ? ` <small class="stat-note${r.down ? " down" : ""}">${FG.escapeText(r.note)}</small>` : ""}</span>${awards.filter(x => x.id === r.id).map(x => `<span class="award ${x.cls}">${x.label}</span>`).join("")}</span>
      <span class="stat-cell"><span class="stat-bar dmg" title="Damage dealt"><i style="width:${pct(r.dealt, topDealt)}"></i><b>${n(r.dealt)}</b></span></span>
      <span class="stat-cell"><span class="stat-bar sup" title="${parts.map(x => `${x[1]}: ${n(x[0])} (${x[2]})`).join("\n") || "No support this fight"}">${parts.map(x => `<i class="${x[1]}" style="width:${pct(x[0], topSup)}"></i>`).join("")}<b>${sup ? n(sup) : "–"}</b></span>
        ${parts.length ? `<small class="stat-parts">${parts.map(x => `<em class="${x[1]}">${short(x[0])} ${x[1]}</em>`).join(" · ")}</small>` : ""}</span>
      <span class="stat-n" title="Damage taken">${n(r.taken)}</span>
      <span class="stat-n" title="Actions taken">${r.actions}</span>
      <span class="stat-n" title="Enemies finished off">${r.kills}</span>
      <span class="stat-n" title="Biggest single hit">${n(r.biggest)}</span></div>`;
  }).join("");
  return `<div class="stat-table${opts.cls ? " " + opts.cls : ""}">
    <div class="stat-row head"><span></span><span></span><span>Damage dealt</span><span title="Boosts given to others, damage your shields soaked, and healing">Support</span><span class="stat-n">Taken</span><span class="stat-n">Actions</span><span class="stat-n">KOs</span><span class="stat-n">Best hit</span></div>
    ${rows}
    <div class="stat-row total"><span></span><span class="stat-name">Party</span><span>${n(st.totalDealt)}</span><span>${n(st.list.reduce((t, r) => t + support(r), 0))}</span><span class="stat-n">${n(st.totalTaken)}</span><span class="stat-n">${st.actions}</span><span class="stat-n">${n(st.list.reduce((t, r) => t + r.kills, 0))}</span><span class="stat-n"></span></div>
  </div>`;
};

