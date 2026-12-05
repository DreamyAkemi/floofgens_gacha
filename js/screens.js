// Screen flow: home -> (casual) stage select -> team select -> board.  Also: characters.
FG.setup = { team: [], encounter: Object.keys(FG.encounters).find(id => FG.encounters[id].alpha) || Object.keys(FG.encounters)[0] };

const SCREEN_IDS = { home: "screen-home", stages: "screen-stages", team: "battle-setup", characters: "screen-characters", tutorial: "screen-tutorial" };

FG.hideScreens = () => { for (const id of Object.values(SCREEN_IDS)) FG.$(id).hidden = true; };

FG.show = name => {
  FG.hideScreens();
  FG.$("battle-board").hidden = true;
  FG.$(SCREEN_IDS[name]).hidden = false;
  FG.applyUiAssets();
  FG.audio.music("home");
  ({ home: renderHome, stages: renderStages, team: FG.renderTeamSelect, characters: FG.renderCharacters, tutorial: FG.renderTutorial })[name]();
  scrollTo(0, 0);
};
FG.showSetup = () => FG.show("team");   // used by the board's "Leave battle" / "Change party"

const renderHome = () => {
  FG.$("screen-home").innerHTML = `
    <h1 class="title">FloofQuest</h1>
    <button class="btn primary mode" id="m-casual">Casual Battle<small>Pick a fight, build a team</small></button>
    <button class="btn mode" disabled>Endless Battle<small>Coming soon</small></button>
    <button class="btn mode" id="m-chars">Characters<small>Kits, stats and stories</small></button>
    <button class="btn mode" id="m-tutorial">Tutorials<small>How to play</small></button>
    <div class="alpha-tag">Alpha v${FG.VERSION}: 3 characters and 2 fights to try</div>
    <div class="home-foot">Community fan concept. All characters belong to their respective creators. Fictional gameplay attributes.</div>`;
  FG.$("m-casual").onclick = () => FG.show("stages");
  FG.$("m-chars").onclick = () => FG.show("characters");
  FG.$("m-tutorial").onclick = () => FG.show("tutorial");
};

// What an enemy group looks like before you fight it: names, weaknesses and moves.
const foeCard = id => {
  const def = FG.enemies[id];
  const moves = def.moves.filter((m, i, all) => all.findIndex(x => x.name === m.name) === i).map(m => m.name).join(" · ");
  return `<div class="foe">
    <img class="art" src="${def.image || FG.enemyArt(def, def.stats.hp > 2000)}" alt="">
    <div class="nm">${FG.escapeText(def.name)}</div>
    <div class="hp-line">${def.stats.hp} HP</div>
    <div class="weak" title="Weak to ${def.weaknesses.join(", ")}">${def.weaknesses.map(w => `<span title="${w}">${FG.elementIcon(w)}</span>`).join("")}</div>
    <div class="mv">${FG.escapeText(moves)}</div></div>`;
};

const renderStages = () => {
  const sel = FG.setup.encounter;
  const enc = FG.encounters[sel];
  const diffTag = e => e.difficulty ? `<span class="diff ${e.difficulty.toLowerCase()}">${e.difficulty}</span>` : "";
  FG.$("screen-stages").innerHTML = `
    <div class="screen-head"><h2>Casual Battle</h2><button class="btn" id="back-stages">← Back</button></div>
    <div class="stage-grid">
      <div class="stage-list">${Object.entries(FG.encounters).map(([id, e]) => `
        <button class="enc ${id === sel ? "on" : ""} ${FG.isFightOpen(id) ? "" : "locked"}" data-enc="${id}" ${FG.isFightOpen(id) ? "" : "disabled"}><strong>${FG.escapeText(e.name)}</strong>${diffTag(e)}
          <span class="muted">${FG.isFightOpen(id) ? `${e.waves.length} wave${e.waves.length > 1 ? "s" : ""}` : "Coming soon"}</span></button>`).join("")}</div>
      <div class="panel">
        <h2 style="margin:0 0 2px;font:small-caps 800 26px var(--display)">${FG.escapeText(enc.name)} ${diffTag(enc)}</h2>
        ${enc.background ? `<img class="stage-thumb" src="${FG.asset(enc.background)}" alt="">` : ""}
        <p class="muted" style="margin:0 0 6px">${FG.escapeText(enc.blurb || "")} Know your enemy: hit their weakness icons for x${FG.BATTLE.weaknessEnemy} damage.</p>
        ${enc.waves.map((w, i) => `<div class="wave-title">Wave ${i + 1}</div><div class="foes">${w.map(foeCard).join("")}</div>`).join("")}
        <div class="setup-actions"><button class="btn primary" id="to-team">Choose your team →</button></div>
      </div>
    </div>`;
  FG.$("back-stages").onclick = () => FG.show("home");
  FG.$("to-team").onclick = () => FG.show("team");
  document.querySelectorAll("#screen-stages [data-enc]").forEach(b => b.onclick = () => { FG.setup.encounter = b.dataset.enc; renderStages(); });
};
