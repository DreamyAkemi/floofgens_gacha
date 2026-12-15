// Screen flow: home -> (casual) stage select -> team select -> board.  Also: characters.
FG.setup = { team: [], encounter: Object.keys(FG.encounters).find(id => FG.encounters[id].alpha) || Object.keys(FG.encounters)[0] };

const SCREEN_IDS = { endless: "screen-endless", ascension: "screen-ascension", home: "screen-home", stages: "screen-stages", team: "battle-setup", characters: "screen-characters", tutorial: "screen-tutorial" };

FG.hideScreens = () => { for (const id of Object.values(SCREEN_IDS)) FG.$(id).hidden = true; };

FG.show = name => {
  FG.hideScreens();
  FG.$("battle-board").hidden = true;
  FG.$(SCREEN_IDS[name]).hidden = false;
  FG.applyUiAssets();
  FG.audio.music("home");
  ({ endless: () => FG.EndlessUI.renderMenu(), ascension: () => FG.AscensionUI.render(), home: renderHome, stages: renderStages, team: FG.renderTeamSelect, characters: FG.renderCharacters, tutorial: FG.renderTutorial })[name]();
  scrollTo(0, 0);
};
FG.showSetup = () => { FG.setup.mode = ""; FG.show("team"); };   // used by the board's "Leave battle" / "Change party"

const renderHome = () => {
  FG.$("screen-home").innerHTML = `
    <h1 class="title"><img class="title-logo" src="${FG.asset("assets/ui/logo.webp")}" alt="FloofQuest"></h1>
    <button class="btn primary mode" id="m-casual">Casual Battle<small>Pick a fight, build a team</small></button>
    <button class="btn mode" id="m-ascension">Ascension<small>${FG.Ascension.load() ? "Continue your climb" : "Climb the mountain (new!)"}</small></button>
    <button class="btn mode" id="m-endless">Gauntlet<small>${FG.Endless.load() ? "Continue your run" : "How far can you go? (new, being balanced)"}</small></button>
    <button class="btn mode" id="m-chars">Characters<small>Kits, stats and stories</small></button>
    <button class="btn mode" id="m-tutorial">Tutorials<small>How to play</small></button>
    <div class="alpha-tag">Alpha v${FG.VERSION}: ${FG.ALPHA.characters.length} characters and ${Object.values(FG.encounters).filter(e => e.alpha && !e.hardOf).length} fights to try, each on Easy, Hard or Chaos</div>
    <div class="home-foot">Community fan concept. All characters belong to their respective creators. Fictional gameplay attributes.</div>`;
  FG.$("m-casual").onclick = () => { FG.setup.mode = ""; FG.show("stages"); };
  FG.$("m-endless").onclick = () => FG.show("endless");
  FG.$("m-ascension").onclick = () => FG.show("ascension");
  FG.$("m-chars").onclick = () => FG.show("characters");
  FG.$("m-tutorial").onclick = () => FG.show("tutorial");
};

// What an enemy group looks like before you fight it: names, weaknesses and moves.
// One enemy on the fight briefing: portrait, stats (with the fight's scale), weaknesses and every move in order.
const foeEntry = (id, enc, wave = 0) => {
  const def = FG.enemies[id], sc = (enc.waveScale && enc.waveScale[wave]) || enc.scale || {};
  const hp = Math.round(def.stats.hp * (sc.hp || 1)), atk = k => Math.round(def.stats[k] * (sc.atk || 1));
  const dfn = k => Math.round(def.stats[k] * (sc.def || 1)), spd = Math.round(def.stats.spd * (sc.spd || 1));
  const moveRow = m => `<div class="bf-move"><div class="bf-mv-head"><b>${FG.escapeText(m.name)}</b><span>${m.damageType ? m.damageType : "move"}${m.element ? ` · ${m.element}` : ""}${m.target === "allEnemies" ? " · all" : ""}</span></div>
      <div class="bf-mv-desc">${FG.richText(FG.describeAbility(m, "enemy"))}${m.alone ? ` If no other enemy is standing: <b>${FG.escapeText(m.alone.name)}</b> instead.` : ""}</div></div>`;
  const uniq = list => list.filter((m, i, all) => all.findIndex(x => x.name === m.name) === i);
  return `<div class="bf-foe ${def.boss ? "boss" : ""}">
    <div class="bf-foe-side">
      <img class="art" src="${def.image || FG.enemyArt(def, def.boss || hp > 2000)}" alt="">
      ${def.boss ? `<span class="bf-boss">Boss</span>` : ""}
    </div>
    <div class="bf-foe-main">
      <div class="bf-foe-top"><span class="nm">${FG.escapeText(def.title ? `${def.name}, ${def.title}` : def.name)}</span>
        <span class="bf-weak" title="Weak to ${def.weaknesses.join(", ")}">Weak: ${def.weaknesses.map(w => `<i title="${w}">${FG.elementIcon(w)}</i>`).join("")}</span></div>
      <div class="bf-stats"><span>HP <b>${hp}</b></span><span>ATK <b>${atk("atk")}</b></span><span>MATK <b>${atk("matk")}</b></span><span>DEF <b>${dfn("def")}</b></span><span>MDEF <b>${dfn("mdef")}</b></span><span>SPD <b>${spd}</b></span></div>
      ${def.hardNote ? `<div class="bf-hardnote"><b>Hard:</b> ${FG.escapeText(def.hardNote)}</div>` : ""}
      ${def.trait ? `<div class="bf-hardnote"><b>Trait:</b> ${FG.escapeText(def.trait)}</div>` : ""}
      <div class="bf-moves-label">Moves, in order (they loop)</div>
      <div class="bf-moves">${uniq(def.moves).map(moveRow).join("")}</div>
      ${def.enrage ? `<div class="bf-moves-label rage">Below ${Math.round(def.enrage.at * 100)}% HP: enraged (faster, stronger, new cycle)</div>
        <div class="bf-moves">${uniq(def.enrage.moves).map(moveRow).join("")}</div>` : ""}
    </div></div>`;
};

// The best score on a stage at one difficulty (localStorage, set by the board's result screen) and, since v0.5.1, the team that set it.
// A score at all means the stage was cleared at that difficulty.
FG.stageBestKey = e => `fq-best-${e.name}${e.hardOf ? ` (${e.difficulty})` : ""}`;
FG.stageRecord = e => {
  try {
    const key = FG.stageBestKey(e), score = Number(localStorage.getItem(key)) || 0;
    if (!score) return null;
    const rec = JSON.parse(localStorage.getItem(`${key} record`) || "null");
    return rec && rec.score === score ? rec : { score };
  } catch (err) { return null; }
};

const renderStages = () => {
  const sel = FG.setup.encounter;
  const enc = FG.encounters[sel];
  const baseId = enc.hardOf || sel, hardId = FG.encounters[`${baseId}Hard`] ? `${baseId}Hard` : null, chaosId = FG.encounters[`${baseId}Chaos`] ? `${baseId}Chaos` : null;
  const tier = enc.chaos ? "Chaos" : enc.hardOf ? "Hard" : "";
  const guide = (FG.ENCOUNTER_GUIDE || {})[baseId];
  const tips = guide ? [...(enc.hardTips || []), ...guide.tips] : [];
  const tick = id => FG.stageRecord(FG.encounters[id]) ? '<i class="tier-tick" title="Cleared">✓</i>' : "";   // cleared at that difficulty
  const recordBox = e => {   // your best on this difficulty: score, grade and the team that set it
    const r = FG.stageRecord(e);
    if (!r) return '<div class="stage-record none">Not cleared yet</div>';
    const faces = (r.team || []).map(n => FG.characters.find(c => c.name === n)).filter(Boolean)
      .map(c => `<img src="${c.image}" alt="${FG.escapeText(c.name)}" title="${FG.escapeText(c.name)}">`).join("");
    return `<div class="stage-record"><span class="sr-label">✓ Cleared · Best</span><b class="sr-score">${r.score.toLocaleString()}</b>${r.grade ? `<span class="score-grade g${r.grade} sr-grade">${r.grade}</span>` : ""}${faces ? `<span class="sr-team">${faces}</span>` : ""}</div>`;
  };
  const diffTag = e => e.difficulty ? `<span class="diff ${e.difficulty.toLowerCase()}">${e.difficulty}</span>` : "";
  FG.$("screen-stages").innerHTML = `
    <div class="screen-head"><h2>Casual Battle</h2><button class="btn" id="back-stages">← Back</button></div>
    <div class="stage-grid">
      <div class="stage-list">${Object.entries(FG.encounters).filter(([id, e]) => FG.isFightOpen(id) && !e.hardOf).map(([id, e]) => `
        <button class="enc ${id === baseId ? "on" : ""}" data-enc="${id}"><strong>${FG.escapeText(e.name)}</strong>
          <span class="muted">${e.waves.length} wave${e.waves.length > 1 ? "s" : ""}${FG.encounters[`${id}Hard`] ? ` · Easy / Hard${FG.encounters[`${id}Chaos`] ? " / Chaos" : ""}` : ""}</span></button>`).join("")}</div>
      <div class="panel brief">
        <div class="bf-head" ${enc.background ? `style="background-image:linear-gradient(90deg,#2a1a0ee6 0%,#2a1a0e99 55%,#2a1a0e22 100%),url('${FG.asset(enc.background)}')"` : ""}>
          <h2>${FG.escapeText(enc.name)} ${diffTag(enc)}</h2>
          ${hardId ? `<div class="tier-row"><div class="tier-switch" role="group" aria-label="Difficulty">
            <button class="tier easy ${tier ? "" : "on"}" data-tier="${baseId}">${tick(baseId)}Easy</button>
            <button class="tier hard ${tier === "Hard" ? "on" : ""}" data-tier="${hardId}">${tick(hardId)}Hard</button>${chaosId ? `
            <button class="tier chaos ${tier === "Chaos" ? "on" : ""}" data-tier="${chaosId}">${tick(chaosId)}Chaos</button>` : ""}</div>${recordBox(enc)}</div>` : recordBox(enc)}
          <div class="bf-sub">${enc.waves.length} wave${enc.waves.length > 1 ? "s" : ""} · ${enc.waves.reduce((n, w) => n + w.length, 0)} enemies</div>
          <p>${FG.escapeText(enc.blurb || "")}</p>
          <button class="btn primary" id="to-team">Choose your team →</button>
        </div>
        ${guide ? `<div class="bf-cols">
          <section class="bf-box"><h3>How to win</h3><ul class="bf-tips">${tips.map(t => `<li${t.startsWith("Hard:") ? ` class="hard-tip"` : t.startsWith("Chaos:") ? ` class="chaos-tip"` : ""}>${FG.escapeText(t)}</li>`).join("")}</ul>
            <p class="bf-weakline">Hitting a weakness icon deals x${FG.BATTLE.weaknessEnemy} damage.</p></section>
          <section class="bf-box"><h3>Recommended team</h3>
            ${guide.team.map(r => { const c = FG.characters.find(x => x.name === r.name); return c ? `<div class="bf-pick"><img src="${c.image}" alt=""><div><b>${FG.escapeText(c.name)}</b> <i class="bf-el" title="${c.element}">${FG.elementIcon(c.element)}</i><div>${FG.escapeText(r.why)}</div></div></div>` : ""; }).join("")}
            <p class="bf-note">${FG.escapeText(FG.ENCOUNTER_GUIDE_NOTE)}</p></section>
        </div>` : ""}
        ${enc.waves.map((w, i) => `<div class="wave-title">Wave ${i + 1}</div><div class="bf-foes">${w.filter((id, k) => w.indexOf(id) === k).map(id => {
          const n = w.filter(x => x === id).length; return (n > 1 ? `<div class="bf-count">×${n}</div>` : "") + foeEntry(id, enc, i); }).join("")}</div>`).join("")}
        <div class="setup-actions"><button class="btn primary" id="to-team-2">Choose your team →</button></div>
      </div>
    </div>`;
  FG.$("back-stages").onclick = () => FG.show("home");
  FG.$("to-team").onclick = FG.$("to-team-2").onclick = () => FG.show("team");
  // picking a stage keeps the chosen tier
  document.querySelectorAll("#screen-stages [data-enc]").forEach(b => b.onclick = () => {
    const id = b.dataset.enc; FG.setup.encounter = tier && FG.encounters[`${id}${tier}`] ? `${id}${tier}` : id; renderStages(); });
  document.querySelectorAll("#screen-stages [data-tier]").forEach(b => b.onclick = () => { FG.setup.encounter = b.dataset.tier; renderStages(); });
};
