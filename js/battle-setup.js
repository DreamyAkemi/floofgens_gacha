// Party and encounter selection screen.
FG.setup = { team: [], encounter: Object.keys(FG.encounters)[0] };

FG.showSetup = () => {
  FG.$("battle-board").hidden = true;
  FG.$("battle-setup").hidden = false;
  renderSetup();
};

const renderSetup = () => {
  const { team, encounter } = FG.setup;
  const root = FG.$("battle-setup");
  root.innerHTML = `
    <div class="setup-wrap">
      <h2>Prepare for battle</h2>
      <p class="muted">Pick 3 characters. They act left to right, so order matters. Click a chosen one to remove it.</p>

      <div class="setup-section">ENCOUNTER</div>
      <div class="encounters">${Object.entries(FG.encounters).map(([id, enc]) => `
        <button class="enc ${id === encounter ? "on" : ""}" data-enc="${id}">
          <strong>${enc.name}</strong><span class="muted">${enc.waves.length} wave${enc.waves.length > 1 ? "s" : ""}</span>
        </button>`).join("")}</div>

      <div class="setup-section">YOUR PARTY</div>
      <div class="party-slots">${[0, 1, 2].map(i => team[i]
        ? `<button class="slot filled" data-remove="${i}">${slotCard(team[i])}</button>`
        : `<div class="slot empty">${i + 1}</div>`).join("")}</div>
      <div class="setup-actions">
        <button class="btn" id="random-team">Random party</button>
        <button class="btn primary" id="start-battle" ${team.length === 3 ? "" : "disabled"}>Start battle</button>
      </div>

      <div class="setup-section">ROSTER</div>
      <div class="roster-mini">${FG.characters.map(c => `
        <button class="chip ${team.includes(c) ? "picked" : ""}" data-pick="${FG.characters.indexOf(c)}" ${team.includes(c) || team.length >= 3 ? "disabled" : ""}>
          <img src="${c.image}" alt="">
          <span class="chip-name">${FG.escapeText(c.name)}</span>
          <span class="chip-meta" style="color:${FG.ELEMENTS[c.element].color}">${FG.elementIcon(c.element)}</span>
          <span class="chip-role">${c.role}</span>
        </button>`).join("")}</div>
    </div>`;

  root.querySelectorAll("[data-enc]").forEach(b => b.onclick = () => { FG.setup.encounter = b.dataset.enc; renderSetup(); });
  root.querySelectorAll("[data-pick]").forEach(b => b.onclick = () => {
    if (team.length < 3) team.push(FG.characters[b.dataset.pick]);
    renderSetup();
  });
  root.querySelectorAll("[data-remove]").forEach(b => b.onclick = () => { team.splice(Number(b.dataset.remove), 1); renderSetup(); });
  FG.$("random-team").onclick = () => {
    FG.setup.team = FG.characters.slice().sort(() => Math.random() - 0.5).slice(0, 3);
    renderSetup();
  };
  FG.$("start-battle").onclick = () => FG.startBoard(team.slice(), FG.encounters[FG.setup.encounter]);
};

const slotCard = c => `
  <div class="slot-art" style="--el:${FG.ELEMENTS[c.element].color}"><img src="${c.image}" alt=""></div>
  <div class="slot-name">${FG.escapeText(c.name)}</div>
  <div class="slot-meta">${c.rarity} · ${c.element} · ${c.role}</div>`;
