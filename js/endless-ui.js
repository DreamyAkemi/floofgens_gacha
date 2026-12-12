// Endless mode screens: the Endless menu (new run / continue), the perk pick between rounds, the end of a run.
// The rounds themselves are played on the normal battle board (js/battle-board.js), which calls back here.
(() => {
  const E = () => FG.ENDLESS, ITEMS = () => FG.ENDLESS_ITEMS;
  const esc = s => FG.escapeText(String(s));
  const BEST_KEY = "floofquest-endless-best";
  const best = () => { try { return JSON.parse(localStorage.getItem(BEST_KEY) || "null"); } catch (e) { return null; } };
  const charByName = n => FG.characters.find(c => c.name === n);
  const tierOf = id => E().tiers[ITEMS()[id].tier];

  // An item as a small card (the pick screen and the end-of-run list).
  const itemCard = (id, opts = {}) => {
    const it = ITEMS()[id], t = tierOf(id);
    return `<${opts.button ? "button" : "div"} class="ei-card t-${it.tier}${it.cursed ? " cursed" : ""}" ${opts.button ? `data-take="${id}"` : ""} style="--tier:${t.color}">
      <span class="ei-tier">${t.name}${it.cursed ? " · Cursed" : ""}</span>
      <img class="ei-icon" src="${FG.asset(FG.Endless.itemIcon(id))}" alt="">
      <b class="ei-name">${esc(it.name)}</b>
      <span class="ei-text">${esc(it.text)}</span>
      ${it.only && it.only.character ? `<span class="ei-for">${esc(it.only.character)}'s perk</span>` : ""}
    </${opts.button ? "button" : "div"}>`;
  };

  // A yes / no question drawn in the page: the Android app's WebView ignores window.confirm() (it always answers "no").
  const ask = (title, text, yes, onYes) => {
    const box = document.createElement("div");
    box.className = "result endless-overlay";
    box.innerHTML = `<div class="result-card lost endless-ask">
      <div class="result-ribbon"><h2>${esc(title)}</h2></div>
      <p class="result-sub">${esc(text)}</p>
      <div class="setup-actions"><button class="btn primary" data-a="yes">${esc(yes)}</button><button class="btn" data-a="no">Cancel</button></div></div>`;
    box.onclick = e => {
      const a = e.target.closest("[data-a]");
      if (!a && e.target !== box) return;
      box.remove();
      if (a && a.dataset.a === "yes") onYes();
    };
    FG.$("screen-endless").append(box);
  };

  // ---- the Endless menu ----
  const renderMenu = () => {
    const saved = FG.Endless.load(), b = best();
    const root = FG.$("screen-endless");
    root.innerHTML = `
      <div class="screen-head"><h2>Gauntlet</h2><button class="btn" id="back-endless">← Back</button></div>
      <div class="panel endless-menu">
        <p class="endless-pitch">Enemies keep coming: when one falls, the next drops in. Each round ends with a <b>boss</b>.
        Between rounds, pick <b>1 of 3 perks</b> (one reroll); after Rounds 3, 6 and 9 it's a <b>Prismatic</b> pick. Each round has a <b>mini-boss</b> that drops a perk the moment it falls. HP carries over, and a fallen ally stays down. Clear <b>Round ${E().rounds}</b> to win.</p>
        ${saved ? `<div class="endless-saved">
            <div class="es-faces">${saved.team.map((n, i) => { const c = charByName(n); return `<span class="es-face ${saved.allies[i].alive ? "" : "down"}" style="background-image:url('${c.image}')" title="${esc(n)}"></span>`; }).join("")}</div>
            <div class="es-info"><b>Run in progress</b><span>Round ${saved.round} of ${E().rounds} · ${saved.items.length} perk${saved.items.length === 1 ? "" : "s"}${saved.status === "picking" ? " · picking a perk" : ""}</span></div>
            <button class="btn primary" id="e-continue">Continue run</button>
            <button class="btn" id="e-abandon">Abandon</button>
          </div>` : ""}
        <div class="setup-actions"><button class="btn ${saved ? "" : "primary"}" id="e-new">New run</button></div>
        ${b ? `<p class="endless-best">Best run: <b>${b.won ? `won all ${E().rounds} rounds` : `Round ${b.round}`}</b> with ${b.team.map(esc).join(", ")}</p>` : ""}
        <p class="muted endless-note">The Gauntlet is new and still being balanced: the perk list, enemies and numbers will change. Every round can be exported as a fight log from the result screen.</p>
      </div>`;
    FG.$("back-endless").onclick = () => FG.show("home");
    FG.$("e-new").onclick = () => {
      const go = () => { FG.Endless.clear(); FG.setup.mode = "endless"; FG.setup.team = []; FG.show("team"); };
      if (saved) ask("Start a new run?", "The run in progress will be lost.", "New run", go); else go();
    };
    if (saved) {
      FG.$("e-continue").onclick = () => continueRun(saved);
      FG.$("e-abandon").onclick = () => ask("Abandon this run?", "It can't be brought back.", "Abandon", () => { FG.Endless.clear(); renderMenu(); });
    }
  };

  const teamOf = run => run.team.map(charByName);
  const continueRun = run => {
    if (run.status === "picking") {   // between rounds: the pick, over the Endless menu
      const box = document.createElement("div");
      box.className = "result endless-overlay";
      FG.$("screen-endless").append(box);
      showPick(box, run);
      return;
    }
    FG.startBoard(teamOf(run), null, "", { endless: run, resume: true });
  };
  const startNew = team => {
    const run = FG.Endless.newRun(team);
    FG.Endless.save(run);
    FG.setup.mode = "";
    FG.startBoard(team, null, "", { endless: run });
  };

  // ---- the end of a round (called by the board once the round's battle is over) ----
  // box: the board's result overlay; S: the finished round; done(): leave the board
  const roundOver = (box, S, run) => {
    if (!S.endlessHandled) {
      S.endlessHandled = true;
      FG.Endless.endRound(run, S);
      if (run.status === "picking") FG.Endless.save(run);
      else { FG.Endless.clear(); recordBest(run); run.ascended = FG.checkAscensions ? FG.checkAscensions(run) : []; }   // a trial done: its Ascended skin unlocks
    }
    if (run.status === "picking") return showPick(box, run);
    showRunEnd(box, S, run);
  };

  const recordBest = run => {
    const reached = run.status === "won" ? E().rounds : run.round, b = best();
    if (b && (b.won || b.round >= reached) && !(run.status === "won" && !b.won)) return;
    try { localStorage.setItem(BEST_KEY, JSON.stringify({ round: reached, won: run.status === "won", team: run.team, items: run.items.length, at: new Date().toISOString() })); } catch (e) { /* not saved */ }
  };

  // The pick screen between rounds: the round's own pick (after a mini-boss drop that fell on the round's last action).
  const showPick = (box, run) => {
    box.hidden = false;
    const o = run.offer, t = E().tiers[o.tier], mini = o.source === "mini", more = (run.pickQueue || []).length - 1;
    const title = mini ? "Mini-boss drop!" : `Round ${run.round} cleared!`;
    const hp = run.allies.map((a, i) => { const c = charByName(run.team[i]), max = FG.Endless.maxHpOf(run, i), now = a.hp == null ? max : a.hp;
      return `<span class="ep-ally ${a.alive ? "" : "down"}"><span class="es-face" style="background-image:url('${c.image}')"></span>${a.alive ? `${now} / ${max} HP` : "Down"}</span>`; }).join("");
    box.innerHTML = `<div class="result-card won endless-pick">
      <div class="result-ribbon"><h2>${esc(title)}</h2></div>
      <div class="ep-sub">Pick a perk for the rest of the run. ${more > 0 ? `Then: <b>${more} more pick${more === 1 ? "" : "s"}</b>.` : `Next: <b>Round ${run.round + 1}</b> of ${E().rounds}.`}</div>
      <div class="ep-party">${hp}</div>
      <div class="ep-tier" style="--tier:${t.color}">${t.name} ${mini ? "drop" : "pick"}${o.guaranteed ? ` (guaranteed after Round ${run.round})` : ""}</div>
      <div class="ep-cards">${o.items.map(id => itemCard(id, { button: true })).join("")}</div>
      <div class="setup-actions">
        <button class="btn" id="ep-reroll" ${FG.Endless.canReroll(run) ? "" : "disabled"} title="Rolls the tier again too; never the same perks">${run.rerolled ? "Rerolled" : FG.Endless.canReroll(run) ? "Reroll (1)" : "No reroll on Prismatic"}</button>
        <button class="btn" id="ep-leave" title="Your run is saved: continue it from the Gauntlet menu">Save &amp; quit</button>
      </div></div>`;
    box.querySelectorAll("[data-take]").forEach(b => b.onclick = () => {
      FG.Endless.pick(run, b.dataset.take);
      FG.Endless.save(run);
      if (run.status === "picking") return showPick(box, run);   // the next pick waits
      FG.startBoard(teamOf(run), null, "", { endless: run });
    });
    FG.$("ep-reroll").onclick = () => { FG.Endless.reroll(run); FG.Endless.save(run); showPick(box, run); };
    FG.$("ep-leave").onclick = () => FG.show("endless");
  };

  // A mini-boss drop, picked mid-round over the paused board. Resolves with the perk taken (null if the player left).
  const dropPick = (box, S, run) => new Promise(resolve => {
    FG.Endless.openDrop(run);
    FG.Endless.save(run);
    const draw = () => {
      box.hidden = false;
      const o = run.offer, t = E().tiers[o.tier];
      box.innerHTML = `<div class="result-card won endless-pick ep-mid">
        <div class="result-ribbon"><h2>Mini-boss drop!</h2></div>
        <div class="ep-sub">The fight is paused. Pick a perk: it works <b>right away</b>.</div>
        <div class="ep-tier" style="--tier:${t.color}">${t.name} drop</div>
        <div class="ep-cards">${o.items.map(id => itemCard(id, { button: true })).join("")}</div>
        <div class="setup-actions">
          <button class="btn" id="ep-reroll" ${FG.Endless.canReroll(run) ? "" : "disabled"} title="Rolls the tier again too; never the same perks">${run.rerolled ? "Rerolled" : FG.Endless.canReroll(run) ? "Reroll (1)" : "No reroll on Prismatic"}</button>
          <button class="btn" id="ep-leave" title="Your run is saved: continue it from the Gauntlet menu">Save &amp; quit</button>
        </div></div>`;
      box.querySelectorAll("[data-take]").forEach(b => b.onclick = () => {
        const id = b.dataset.take;
        FG.Endless.takeDrop(S, id);
        FG.Endless.save(run);
        box.hidden = true; box.innerHTML = "";
        resolve(id);
      });
      FG.$("ep-reroll").onclick = () => { FG.Endless.reroll(run); FG.Endless.save(run); draw(); };
      FG.$("ep-leave").onclick = () => { box.hidden = true; resolve(null); FG.show("endless"); };
    };
    draw();
  });

  const showRunEnd = (box, S, run) => {
    box.hidden = false;
    const won = run.status === "won";
    // the summary numbers, the whole run per ally (same table as a normal fight), one tile per round, then the perks as chips by rarity
    const cleared = won ? E().rounds : run.round - 1;
    const n = v => Math.round(v).toLocaleString();
    const R = run.stats || { allies: [], totalDealt: 0, totalTaken: 0 };
    const st = { list: run.team.map((name, i) => { const c = charByName(name);
      const a = run.allies[i], max = FG.Endless.maxHpOf(run, i), now = a.hp == null ? max : a.hp;
      return { id: `ally${i}`, name: c.name, char: c, note: a.alive ? `${now} / ${max} HP` : "Down", down: !a.alive, dealt: 0, taken: 0, healed: 0, actions: 0, ultimates: 0, kills: 0, weakHits: 0, biggest: 0, boosted: 0, shielded: 0, ...(R.allies[i] || {}) }; }),
      totalDealt: R.totalDealt, totalTaken: R.totalTaken, actions: run.actions || 0 };
    const sum = k => st.list.reduce((t, r) => t + (r[k] || 0), 0);
    const stats = [["Rounds cleared", `${cleared} / ${E().rounds}`], ["Actions", n(run.actions || 0)], ["Damage dealt", n(R.totalDealt)], ["Healing", n(sum("healed"))],
      ["Shields soaked", n(sum("shielded"))], ["Enemies defeated", n(sum("kills"))], ["Mini-bosses", run.miniDrops || 0], ["Perks", run.items.length]]
      .map(([k, v]) => `<span class="ee-stat"><small>${k}</small><b>${v}</b></span>`).join("");
    // one small tile per round: how long it took and the damage both ways
    const rounds = run.history.map(h => { const b = E().biomes.find(x => x.id === h.biome);
      return `<span class="ee-round" title="${esc(b ? b.name : "")}"><b>R${h.round}</b><small>${h.actions} actions</small><small class="d">${n(h.dealt || 0)} dealt</small><small class="t">${n(h.taken || 0)} taken</small></span>`; }).join("")
      + (won ? "" : `<span class="ee-round lost"><b>R${run.round}</b><small>Fell here</small></span>`);
    const perks = Object.entries(E().tiers).map(([tier, T]) => {
      const ids = run.items.filter(id => ITEMS()[id].tier === tier);
      return ids.length ? `<div class="ee-row"><span class="ee-tier" style="--tier:${T.color}">${T.name}</span><span class="ee-chips">${ids.map(id => {
        const it = ITEMS()[id];
        return `<span class="ee-chip t-${tier}" data-tip-name="${esc(`${it.name} · ${T.name}`)}" data-tip-desc="${esc(it.text)}"><img src="${FG.asset(FG.Endless.itemIcon(id))}" alt="">${esc(it.name)}</span>`;
      }).join("")}</span></div>` : "";
    }).join("");
    box.innerHTML = `<div class="result-card ${won ? "won" : "lost"} endless-end">
      <div class="result-ribbon"><h2>${won ? "Gauntlet cleared!" : "Run over"}</h2></div>
      <p class="result-sub">${won ? `All ${E().rounds} rounds beaten!` : `Your party fell in <b>Round ${run.round}</b>.`}</p>
      <div class="ee-stats">${stats}</div>
      <h3 class="ee-head">Whole run, per ally</h3>
      ${FG.statTable(st, { cls: "ee-table" })}
      <div class="ee-cols">
        <div><h3 class="ee-head">Rounds</h3><div class="ee-rounds">${rounds || `<span class="muted">No round cleared.</span>`}</div></div>
        <div><h3 class="ee-head">Perks</h3><div class="ee-perks">${perks || `<span class="muted">No perks taken.</span>`}</div></div>
      </div>
      <div class="setup-actions">
        <button class="btn primary" id="ee-new">New run</button>
        <button class="btn" id="ee-menu">Gauntlet menu</button>
        <button class="btn" id="export-log" title="Download this round as a fight log">Export log</button>
      </div></div>`;
    FG.$("ee-new").onclick = () => { FG.setup.mode = "endless"; FG.setup.team = teamOf(run); FG.show("team"); };
    FG.$("ee-menu").onclick = () => FG.show("endless");
    FG.$("export-log").onclick = () => FG.battleLog.download(S, { endless: { round: run.round, items: run.items, status: run.status } });
    showAscensions(box, (run.ascended || []).slice());
  };

  // A trial done in this run: a popup over the scoreboard with the new skin (its portrait with its particles), one per skin.
  const showAscensions = (box, ids) => {
    const id = ids.shift(), sk = id && FG.ascensionSkin(id), t = id && FG.ASCENSIONS[id];
    if (!sk) return;
    const c = charByName(t.character);
    const pop = document.createElement("div");
    pop.className = "asc-pop";
    pop.innerHTML = `<div class="asc-pop-card" role="dialog" aria-label="New skin unlocked">
      <div class="asc-pop-rays" aria-hidden="true"></div>
      <div class="asc-pop-eyebrow">Skin unlocked!</div>
      <div class="asc-portrait asc-pop-art">${FG.ascendHalo(sk.ascended)}<img src="${FG.asset(sk.image)}" alt="">${FG.ascendFx(sk.ascended, 14)}</div>
      <h2>${esc(sk.name)}</h2>
      <p>${esc(t.character)}'s new skin</p>
      <div class="setup-actions"><button class="btn primary" data-act="wear">Wear it now</button><button class="btn" data-act="later">Later</button></div>
    </div>`;
    box.appendChild(pop);
    const close = () => { pop.remove(); showAscensions(box, ids); };
    pop.querySelector("[data-act=wear]").onclick = () => { if (c) FG.setSkin(c, sk.id); close(); };
    pop.querySelector("[data-act=later]").onclick = close;
  };

  FG.EndlessUI = { renderMenu, startNew, roundOver, showPick, dropPick, itemCard };
})();
