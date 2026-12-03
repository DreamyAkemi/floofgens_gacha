// Dev panel: tweak numbers live, run the balance simulator, and export the edits.
// Open with F2, or load the site with ?dev (?dev=0 turns it off and forgets unsaved edits).
// Edits are kept in this browser (localStorage) until you export them to data/dev-overrides.js.
(() => {
  const ls = (() => { try { return localStorage; } catch (e) { return null; } })();
  const devOn = new URLSearchParams(location.search).get("dev") !== null || (ls && ls.getItem("fg-dev") === "1");
  const clone = o => JSON.parse(JSON.stringify(o));
  const esc = FG.escapeText;

  // Edits made since the page loaded or last export (also saved to localStorage).
  const local = { battle: {}, roleStats: {}, characters: {}, enemies: {} };
  try { Object.assign(local, JSON.parse(ls.getItem("fg-dev-overrides") || "{}")); } catch (e) { /* ignore */ }
  const saveLocal = () => { if (ls) ls.setItem("fg-dev-overrides", JSON.stringify(local)); };

  FG.devOn = devOn;

  const record = (section, key, path, value) => {
    for (const store of [local, FG.OVERRIDES]) {
      if (section === "battle" || section === "roleStats") store[section][path] = value;
      else (store[section][key] = store[section][key] || {})[path] = value;
    }
    saveLocal();
  };
  const countEdits = () => Object.values(FG.OVERRIDES).reduce((n, sec) =>
    n + Object.values(sec).reduce((m, v) => m + (v && typeof v === "object" ? Object.keys(v).length : 1), 0), 0);

  // Every number inside an object, as [{ path, value }].
  const leaves = (obj, prefix = "") => Object.entries(obj || {}).flatMap(([k, v]) => {
    const path = prefix ? `${prefix}.${k}` : k;
    if (typeof v === "number") return [{ path, value: v }];
    if (v && typeof v === "object") return leaves(v, path);
    return [];
  });

  let tab = "balance", charName = null, enemyId = null, simResult = null, panel = null;

  const field = (section, key, path, value, label) =>
    `<label class="dv-f"><span>${esc(label ?? path)}</span><input type="number" step="any" value="${value}"
      data-s="${section}" data-k="${esc(key)}" data-p="${esc(path)}"></label>`;

  const balanceTab = () => `
    <h4>Battle numbers</h4>
    <div class="dv-grid">${leaves(FG.BATTLE).map(l => field("battle", "", l.path, l.value)).join("")}</div>
    <h4>Role stats</h4>
    ${Object.entries(FG.ROLE_STATS).map(([role, st]) => `<div class="dv-sub">${role}</div>
      <div class="dv-grid">${leaves(st).map(l => field("roleStats", "", `${role}.${l.path}`, l.value, l.path)).join("")}</div>`).join("")}`;

  const abilityFields = (c, partPath, ability) => leaves(ability).map(l =>
    field("characters", c.name, `${partPath}.${l.path}`, l.value, l.path)).join("");

  const charactersTab = () => {
    const c = FG.characters.find(x => x.name === charName) || FG.characters[0];
    charName = c.name;
    const kit = FG.getKit(c);
    const part = (label, path, real, ability) => `<div class="dv-sub">${label}: <b>${esc(ability.name)}</b>
      ${real ? "" : `<button class="dv-mini" data-copy="${path}">Edit (copy placeholder)</button>`}</div>
      ${real ? `<div class="dv-grid">${abilityFields(c, path, ability)}</div>` : '<div class="dv-note">placeholder kit</div>'}`;
    return `<select id="dv-char">${FG.characters.map(x => `<option ${x.name === c.name ? "selected" : ""}>${esc(x.name)}</option>`).join("")}</select>
      <span class="dv-note">${c.role}</span>
      <div class="dv-sub">Stats <span class="dv-note">(blank in the file = role preset; editing saves this character's own value)</span></div>
      <div class="dv-grid">${Object.entries(FG.getStats(c)).map(([k, v]) => field("characters", c.name, `stats.${k}`, v, k.toUpperCase())).join("")}</div>
      ${part("Basic", "basic", !!c.basic, kit.basic)}
      ${kit.moves.map((m, i) => part(`Move ${i + 1}`, `moves.${i}`, !!(c.moves && c.moves.length), m)).join("")}
      ${part("Ultimate", "ultimate", !!c.ultimate, kit.ultimate)}
      ${c.passive ? `<div class="dv-sub">Passive: <b>${esc(c.passive.name)}</b></div>
        <div class="dv-grid">${abilityFields(c, "passive", c.passive)}</div>` : ""}
      <div class="dv-note">Descriptions are hand-written: update them in data/characters.js if numbers change. To edit names and descriptions, open a character profile (click a card): the text is editable in dev mode.</div>`;
  };

  const enemiesTab = () => {
    const ids = Object.keys(FG.enemies);
    const id = ids.includes(enemyId) ? enemyId : ids[0];
    enemyId = id;
    const e = FG.enemies[id];
    return `<select id="dv-enemy">${ids.map(x => `<option value="${x}" ${x === id ? "selected" : ""}>${esc(FG.enemies[x].name)}</option>`).join("")}</select>
      <div class="dv-sub">Stats</div><div class="dv-grid">${leaves(e.stats, "stats").map(l => field("enemies", id, l.path, l.value, l.path.replace("stats.", ""))).join("")}</div>
      ${e.moves.map((m, i) => `<div class="dv-sub">${esc(m.name)} (${m.target === "enemy" ? "single" : "all"})</div>
        <div class="dv-grid">${leaves(m, `moves.${i}`).map(l => field("enemies", id, l.path, l.value, l.path.split(".").pop())).join("")}</div>`).join("")}`;
  };

  const simTab = () => {
    const r = simResult;
    const rows = r ? Object.entries(r.byChar).sort((a, b) => b[1].w / b[1].n - a[1].w / a[1].n).map(([n, v]) =>
      `<tr><td>${esc(n)}</td><td>${v.role}</td><td>${(100 * v.w / v.n).toFixed(1)}%</td></tr>`).join("") : "";
    return `<label class="dv-f"><span>Fights per encounter</span><input id="dv-fights" type="number" value="${r ? r.fights : 300}"></label>
      <button class="dv-btn" id="dv-run">Run simulation</button>
      <div class="dv-note">Random teams of 3, crude auto-player. Jello-style summoners may be under-played by it.</div>
      ${r ? `<table class="dv-table"><tr><th>Encounter</th><th>Win</th><th>Actions</th><th>Alive</th></tr>${r.encounters.map(e =>
        `<tr><td>${esc(e.name)}</td><td>${(100 * e.winRate).toFixed(1)}%</td><td>${e.actions.toFixed(1)}</td><td>${e.survivors.toFixed(2)}</td></tr>`).join("")}</table>
        <table class="dv-table"><tr><th>Character</th><th>Role</th><th>Win with</th></tr>${rows}</table>` : ""}`;
  };

  const testTab = () => {
    const live = FG.board && FG.board.state();
    return `<div class="dv-note">${live ? "A battle is running." : "Start a battle first (Battle tab), then use these."}</div>
      <button class="dv-btn" data-cheat="energy">Fill all ultimates</button>
      <button class="dv-btn" data-cheat="sp">SP to max</button>
      <button class="dv-btn" data-cheat="heal">Heal the party</button>
      <button class="dv-btn" data-cheat="killEnemy">Weaken enemies to 1 HP</button>
      <div class="dv-sub">Buffs &amp; debuffs</div>
      <button class="dv-btn" data-cheat="randAllies">Random 5 + 5 on allies</button>
      <button class="dv-btn" data-cheat="randEnemies">Random 5 + 5 on enemies</button>
      <button class="dv-btn" data-cheat="clearFx">Clear all</button>`;
  };

  const cheat = kind => {
    const S = FG.board && FG.board.state();
    if (!S) return;
    if (kind === "energy") S.allies.forEach(a => { a.energy = FG.ultCost(a); });
    if (kind === "sp") S.sp = FG.BATTLE.maxSp;
    if (kind === "heal") S.allies.forEach(a => { if (a.alive) a.hp = a.maxHp; });
    if (kind === "killEnemy") S.enemies.forEach(e => { if (e.alive) e.hp = 1; });
    if (kind === "randAllies" || kind === "randEnemies") {
      for (const u of kind === "randAllies" ? S.allies : S.enemies) if (u.alive) randomBuffs(S, u);
    }
    if (kind === "clearFx") [...S.allies, ...S.enemies].forEach(u => { u.effects = []; });
    FG.board.refresh();
  };

  // Five different buffs and five different debuffs (generic ones with random values, plus the named ones).
  const randomBuffs = (S, unit) => {
    const pick = a => a[Math.floor(Math.random() * a.length)];
    const val = () => Math.round((0.1 + Math.random() * 0.4) * 20) / 20;
    for (const good of [true, false]) {
      const sign = good ? 1 : -1;
      const pool = () => [
        { type: "statMod", stat: pick(["atk", "matk", "def", "mdef"]), value: sign * val() },
        { type: "damageDealt", value: sign * val() },
        { type: "damageTaken", value: -sign * val() },
        ...Object.keys(FG.NAMED_BUFFS).filter(id => (FG.NAMED_BUFFS[id].good !== false) === good).map(id => ({ type: "buff", id })),
      ];
      const seen = new Set();
      for (let tries = 0; seen.size < FG.BATTLE[good ? "maxBuffs" : "maxDebuffs"] && tries < 200; tries++) {
        const e = pick(pool()), spec = FG.buffSpec(e);
        if (seen.has(spec.key)) continue;
        seen.add(spec.key);
        FG.addBuff(S, unit, e, 3);
      }
    }
  };

  // Text edits made in the profile dialog (names and descriptions): saved like any other dev edit.
  const normText = el => el.innerText.split("\n").map(l => l.replace(/[ \t]+/g, " ").trim()).filter(Boolean).join("\n");
  FG.devSetText = (charName, path, text) => {
    const c = FG.characters.find(x => x.name === charName);
    if (!c) return;
    FG.setPath(c, path, text);
    record("characters", c.name, path, text);
    const note = document.querySelector("#dev-panel .dv-head .dv-note");
    if (note) note.textContent = `${countEdits()} edits`;
  };
  document.addEventListener("focusout", e => {
    const t = e.target;
    if (!t.classList || !t.classList.contains("dv-edit")) return;
    const text = normText(t);
    if (text !== (t.dataset.before ?? text)) FG.devSetText(t.dataset.char, t.dataset.path, text);
  });
  document.addEventListener("focusin", e => { if (e.target.classList && e.target.classList.contains("dv-edit")) e.target.dataset.before = normText(e.target); });
  document.addEventListener("keydown", e => {   // Enter finishes editing instead of adding a line break
    if (e.key === "Enter" && e.target.classList && e.target.classList.contains("dv-edit")) { e.preventDefault(); e.target.blur(); }
  });

  const exportFile = () => {
    const text = `FG.OVERRIDES = ${JSON.stringify(FG.OVERRIDES, null, 1)};\n`;
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([HEADER + text], { type: "text/javascript" }));
    a.download = "dev-overrides.js";
    a.click();
  };
  const HEADER = `// Edits made in the in-game dev panel (open the site with ?dev, or press F2). Do not hand-edit:
// use the panel's "Export" button, then replace this file with the download.
//   battle / roleStats / enemies : { "dotted.path": value }        e.g. "energySkill.2": 25
//   characters                   : { "Jello": { "basic.power": 90 } }
`;

  const draw = () => {
    const tabs = [["balance", "Balance"], ["characters", "Characters"], ["enemies", "Enemies"], ["sim", "Simulate"], ["test", "Test"]];
    const body = { balance: balanceTab, characters: charactersTab, enemies: enemiesTab, sim: simTab, test: testTab }[tab]();
    panel.innerHTML = `<div class="dv-head"><b>Dev panel</b><span class="dv-note">${countEdits()} edit${countEdits() === 1 ? "" : "s"}</span>
        <button class="dv-mini" id="dv-close">×</button></div>
      <div class="dv-tabs">${tabs.map(([id, l]) => `<button class="${id === tab ? "on" : ""}" data-tab="${id}">${l}</button>`).join("")}</div>
      <div class="dv-body">${body}</div>
      <div class="dv-foot"><button class="dv-btn primary" id="dv-export">Export edits</button>
        <button class="dv-btn" id="dv-copy">Copy edits</button>
        <button class="dv-btn" id="dv-discard">Discard unsaved</button></div>`;
  };

  const build = () => {
    panel = document.createElement("div");
    panel.id = "dev-panel";
    panel.hidden = true;
    document.body.append(panel);
    panel.addEventListener("click", e => {
      const t = e.target;
      if (t.dataset.tab) { tab = t.dataset.tab; draw(); }
      else if (t.id === "dv-close") panel.hidden = true;
      else if (t.id === "dv-export") exportFile();
      else if (t.id === "dv-copy") {
        navigator.clipboard.writeText(JSON.stringify(FG.OVERRIDES, null, 1)).then(() => { t.textContent = "Copied!"; setTimeout(() => { t.textContent = "Copy edits"; }, 1500); });
      }
      else if (t.id === "dv-discard") {
        if (confirm("Forget edits made in this browser and reload?")) { ls.removeItem("fg-dev-overrides"); location.reload(); }
      } else if (t.id === "dv-run") {
        const fights = Math.max(10, Number(FG.$("dv-fights").value) || 300);
        t.textContent = "Running…";
        setTimeout(() => { simResult = FG.simulate({ fights }); draw(); }, 30);
      } else if (t.dataset.cheat) cheat(t.dataset.cheat);
      else if (t.dataset.copy) {
        const c = FG.characters.find(x => x.name === charName), kit = FG.getKit(c), path = t.dataset.copy;
        const part = path === "basic" ? "basic" : path.startsWith("moves") ? "moves" : "ultimate";
        c[part] = clone(kit[part]);
        record("characters", c.name, part, clone(c[part]));
        draw();
      }
    });
    panel.addEventListener("change", e => {
      const t = e.target;
      if (t.id === "dv-char") { charName = t.value; draw(); }
      else if (t.id === "dv-enemy") { enemyId = t.value; draw(); }
      else if (t.dataset.p !== undefined && t.type === "number") {
        const value = Number(t.value);
        if (!Number.isFinite(value)) return;
        const { s, k, p } = t.dataset;
        const target = FG.overrideTargets()[s];
        FG.setPath(s === "battle" || s === "roleStats" ? target : target[k], p, value);
        record(s, k, p, value);
        syncLive(s, k, p, value);
        panel.querySelector(".dv-head .dv-note").textContent = `${countEdits()} edits`;
        if (FG.board && FG.board.state()) FG.board.refresh();
      }
    });
  };

  // Stat edits also apply to units already in the running battle, so speed changes show up in the turn bar at once.
  const syncLive = (section, key, path, value) => {
    const S = FG.board && FG.board.state();
    if (!S || !path.includes("stats.") && section !== "roleStats") return;
    const stat = path.split(".").pop();
    const units = section === "characters" ? S.allies.filter(a => a.name === key)
      : section === "enemies" ? S.enemies.filter(e => e.defId === key)
      : S.allies.filter(a => a.role === path.split(".")[0] && !(a.char.stats && stat in a.char.stats));
    for (const u of units) {
      u.stats[stat] = value;
      if (stat === "hp") { u.maxHp = value; u.hp = Math.min(u.hp, value); }
    }
  };

  const toggle = () => { FG.devOn = true; if (!panel) build(); panel.hidden = !panel.hidden; if (!panel.hidden) draw(); };
  addEventListener("keydown", e => { if (e.key === "F2") { e.preventDefault(); toggle(); } });
  if (devOn) { build(); panel.hidden = false; draw(); }
})();
