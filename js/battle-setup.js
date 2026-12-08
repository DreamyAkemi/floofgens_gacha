// Team select: pick 3 characters (order matters), then start the fight chosen on the stage screen.
FG.renderTeamSelect = () => {
  const { team, encounter } = FG.setup;
  const endless = FG.setup.mode === "endless";   // picking the party for a new Endless run
  const enc = FG.encounters[encounter];
  const root = FG.$("battle-setup");
  const relics = endless ? [] : FG.relicList();
  if (FG.setup.relic && !relics.some(r => r.id === FG.setup.relic)) FG.setup.relic = "";
  root.innerHTML = `
    <div class="screen-head"><h2>Choose your team</h2><button class="btn" id="back-team">← Back</button></div>
    <div class="panel setup-wrap">
      <p class="muted" style="margin:0">${endless ? "<strong>Gauntlet run.</strong> This party plays the whole run" : `Fighting: <strong>${FG.escapeText(enc.name)}</strong>`}. Pick 1 to 3 characters. They act left to right, so order matters. Click a chosen one to remove it.</p>

      <div class="setup-section">YOUR PARTY</div>
      <div class="party-slots">${[0, 1, 2].map(i => team[i]
        ? `<button class="slot filled" data-remove="${i}">${slotCard(team[i])}</button>`
        : `<div class="slot empty">${i + 1}</div>`).join("")}</div>
      ${relics.length ? `<div class="setup-section">RELIC <small class="muted">(one per fight)</small></div>
      <div class="relic-row">
        <button class="relic ${FG.setup.relic ? "" : "picked"}" data-relic="">
          <strong>No relic</strong><span>Fight with the party as it is.</span></button>
        ${relics.map(r => `<button class="relic ${FG.setup.relic === r.id ? "picked" : ""}" data-relic="${r.id}">
          <strong>${FG.escapeText(r.name)}</strong><span>${FG.escapeText(FG.relicText(r))}</span></button>`).join("")}
      </div>` : ""}
      <div class="setup-actions">
        <button class="btn" id="random-team">Random party</button>
        <button class="btn primary" id="start-battle" ${team.length ? "" : "disabled"} title="1 to 3 characters">${endless ? "Start run" : "Start battle"}</button>
      </div>

      <div class="setup-section">ROSTER</div>
      <div class="roster-mini">${FG.characters.slice().sort((a, b) => FG.isPlayable(b) - FG.isPlayable(a)).map(c => `
        <button class="chip ${team.includes(c) ? "picked" : ""} ${FG.isPlayable(c) ? "" : "locked"}" data-pick="${FG.characters.indexOf(c)}" ${team.includes(c) || team.length >= 3 || !FG.isPlayable(c) ? "disabled" : ""} ${FG.isPlayable(c) ? "" : 'title="Coming soon"'}>
          <img src="${c.image}" alt="">
          <span class="chip-name">${FG.escapeText(c.name)}</span>
          <span class="chip-meta" style="color:${FG.ELEMENTS[c.element].color}">${FG.elementIcon(c.element)}</span>
          <span class="chip-role">${c.role}</span>
        </button>`).join("")}</div>
    </div>`;

  FG.$("back-team").onclick = () => FG.show(endless ? "endless" : "stages");
  root.querySelectorAll("[data-pick]").forEach(b => b.onclick = () => {
    if (team.length < 3) team.push(FG.characters[b.dataset.pick]);
    FG.renderTeamSelect();
  });
  root.querySelectorAll("[data-remove]").forEach(b => b.onclick = () => { team.splice(Number(b.dataset.remove), 1); FG.renderTeamSelect(); });
  FG.$("random-team").onclick = () => {
    FG.setup.team = FG.characters.filter(FG.isPlayable).sort(() => Math.random() - 0.5).slice(0, 3);
    FG.renderTeamSelect();
  };
  root.querySelectorAll("[data-relic]").forEach(b => b.onclick = () => { FG.setup.relic = b.dataset.relic; FG.renderTeamSelect(); });
  FG.$("start-battle").onclick = () => endless ? FG.EndlessUI.startNew(team.slice()) : FG.startBoard(team.slice(), FG.encounters[FG.setup.encounter], FG.setup.relic || "");
};

const slotCard = c => `
  <div class="slot-art" style="--el:${FG.ELEMENTS[c.element].color}"><img src="${c.image}" alt=""></div>
  <div class="slot-name">${FG.escapeText(c.name)}</div>
  <div class="slot-meta">${c.element} · ${c.role}</div>`;
