// The battle board: enemies on top, party at the bottom, a felt mat with skill points between them.
// The engine finishes each action instantly; this file replays its events step by step.
(() => {
  let S = null;                 // engine state
  let team = [], encounter = null, relicId = "";
  let run = null;               // Endless mode: the run this round belongs to (js/engine/endless.js); null in a normal fight
  const climbing = () => Boolean(run && run.mode === "ascension");   // an Ascension fight (js/engine/ascension.js): a Gauntlet round with its own screens
  let shownEnemies = [];        // the enemy row currently on screen (can lag behind S during a wave change)
  let view = { hp: {}, shield: {}, down: {}, stacks: {}, charge: {} };
  let orbView = null;           // Chaos tier: the Chaos Orb as the replay has shown it so far (see drawOrb)
  let cards = {};               // unit id -> card element
  let pendingKey = null;        // ability waiting for a target
  let busy = false;
  let fast = false;
  let auto = false;             // Auto: the AI (FG.smartChoose) plays the party's turns; stays on between fights until turned off

  const root = () => FG.$("battle-board");
  // Fast mode plays everything FAST times as fast (2x) (waits, the canvas and painted effects, the CSS animations), and the
  // replay still waits for each animation to finish before the next step starts, so nothing overlaps.
  const FAST = 2;
  const rate = () => (fast ? FAST : 1);
  const sleep = ms => new Promise(r => setTimeout(r, ms / rate()));
  let rateRaf = 0;
  const speedCss = () => {   // the effects' clocks and every running CSS / Web animation (dashes, hits, numbers, the cut-in...) at that rate
    const r = fast && !FG.$("battle-board").hidden ? FAST : 1;   // (back to normal on the menus)
    if (FG.vfx.ctl) FG.vfx.ctl.speed = r;
    if (FG.fx && FG.fx.ctl) FG.fx.ctl.speed = r;
    for (const a of document.getAnimations()) if (a.playbackRate !== r) a.playbackRate = r;
    rateRaf = fast ? requestAnimationFrame(speedCss) : 0;
  };
  const applySpeed = () => { cancelAnimationFrame(rateRaf); speedCss(); };
  // Voice lines (js/voice.js picks them, its gate keeps ONE bubble on screen at a time; an important line waits for the current one).
  let voice = FG.Voice.tracker(), voiceGate = FG.Voice.gate(), voiceTimer = 0;
  const bubbleMs = v => fast ? Math.min(2000, 900 + v.text.length * 22) : Math.min(3200, 1400 + v.text.length * 35);
  const showLine = v => {
    if (!v || !cards[v.id]) return;
    document.querySelectorAll(".fcard-float .speech").forEach(b => b.remove());   // never two bubbles at once
    FG.speak(cards[v.id], v.text, { ms: bubbleMs(v) });
    clearTimeout(voiceTimer);
    voiceTimer = setTimeout(() => showLine(voiceGate.after(performance.now())), Math.max(0, voiceGate.until() - performance.now()) + 20);   // a waiting line goes next
  };
  const speakAll = list => showLine(voiceGate.offer(list.filter(v => cards[v.id]), performance.now(), bubbleMs));
  const unitsById = () => Object.fromEntries([...S.allies, ...S.summons, ...shownEnemies, ...S.enemies].map(u => [u.id, u]));

  // opts.endless: an Endless run (this board plays its current round); opts.resume: replay the round's saved choices first
  FG.startBoard = (chosenTeam, enc, relic = "", opts = {}) => {
    team = chosenTeam; relicId = relic; run = opts.endless || null;
    FG.applyUiAssets();
    const seed = Math.floor(Math.random() * 1e6);
    if (run) {
      encounter = FG.Endless.encounterFor(run);
      S = opts.resume ? FG.Endless.resumeRound(run, { autoEnemies: false }) : FG.Endless.startRound(run, { autoEnemies: false });
      FG.battleLog.start(S, { seed: run.roundPlan.seed, encounter, team, relic: "" });
    } else {
      encounter = enc;
      S = FG.startBattle(team, enc, seed, { autoEnemies: false, relic: relicId });   // enemy turns are played one at a time (runEnemyTurns)
      FG.battleLog.start(S, { seed, encounter: enc, team, relic: relicId });   // for "Export log" on the result screen
    }
    shownEnemies = run ? S.enemies.slice() : S.enemies;   // Endless: enemies drop into spots one by one, so the board keeps its own row
    pendingKey = null; busy = false;
    FG.vfx.clearTethers(true);
    FG.hideScreens();
    root().hidden = false;
    buildBoard();
    syncView();
    refreshAll();
    waveMusic();
    voice = FG.Voice.tracker(); voiceGate = FG.Voice.gate(); clearTimeout(voiceTimer);
    { const mine = S; setTimeout(() => { if (S === mine && !root().hidden) speakAll(voice.start(unitsById())); }, 700); }   // a line or two as the fight opens
    const pickFirst = run && S.endless.dropsPending > 0 && (S.phase === "player" || S.phase === "enemy");   // reopened mid-pick
    if (S.phase === "enemy" || pickFirst) {   // a fast enemy can open the fight
      busy = true;
      const mine = S;
      (pickFirst ? dropPick() : Promise.resolve())
        .then(() => S === mine && S.phase === "enemy" ? runEnemyTurns(S.events.length, shownEnemies) : null)
        .then(() => { if (S !== mine) return; busy = false; syncView(); refreshAll(); });
    }
  };

  // Gauntlet: the mini-boss drop is picked on the spot. The fight waits; the perk works right away (stats, Max HP...).
  const dropPick = async () => {
    const from = S.events.length;
    const id = await FG.EndlessUI.dropPick(FG.$("result"), S, run);
    if (!id) return new Promise(() => {});   // saved & quit mid-pick: this fight stays paused for good (the run resumes from its save)
    // what the perk did right away (Ambush on an enemy that already dropped in): played after the rest of the step being replayed
    const made = S.events.slice(from).filter(ev => ev.type !== "item");
    if (made.length && replaying) replaying.push(...made);
    else for (const ev of made) if (ev.type === "damage") view.hp[ev.targetId] = ev.hpAfter;
    const it = FG.ENDLESS_ITEMS[id];
    drawPerks();
    flashItem(id);
    chatSay({ system: `Perk taken: ${it.name}` });
    for (const a of S.allies) { view.hp[a.id] = a.hp; if (cards[a.id]) FG.updateCard(cards[a.id], a, view); }   // Max HP perks
    refreshAll();
  };

  const buildBoard = () => {
    root().innerHTML = `
      <div class="battle-btns" id="battle-btns"><button class="rbtn" id="auto-btn" type="button" title="Auto: the party plays by itself">${FG.icon("auto")}</button><button class="rbtn" id="fast-btn" type="button" title="Fast">${FG.icon("fast")}</button><button class="rbtn" id="leave-btn" type="button" title="Leave battle">${FG.icon("leave")}</button></div>
      <div class="stage-box" id="stage-box"><div class="table">
        <div class="table-top">
          <span class="ribbon" id="wave-label"></span>
          <span class="hint">Hover abilities, enemy moves and buffs for details. Right-click a character for their profile</span>
          <span class="perk-bar" id="perk-bar"></span>
          <span class="top-btns" id="top-btns">
            <button class="tbtn opt-proxy" id="p-log" type="button" title="Battle log">${FG.icon("log")}</button>
            <button class="tbtn" id="p-auto" type="button" title="Auto: the party plays by itself">${FG.icon("auto")}</button>
            <button class="tbtn" id="p-fast" type="button" title="Fast">${FG.icon("fast")}</button>
            <button class="tbtn" id="p-leave" type="button" title="Leave battle">${FG.icon("leave")}</button>
            <button class="tbtn opt-proxy" id="p-opt" type="button" title="Options">${FG.icon("options")}</button>
            <button class="tbtn opt-proxy" id="p-mute" type="button" title="Sound"></button>
          </span>
        </div>
        <div class="row enemies" id="enemy-row"></div>
        <div class="mat">${FG.nameplate.markup()}</div>
        <div class="row allies" id="ally-row"></div>
        <div class="action-band">
          <div class="action-panel">
            <div class="actions" id="actions"></div>
          </div>
        </div>
        <div class="chat-wrap" id="chat-wrap"><div class="chat-head">Battle log<button class="chat-close" id="chat-close" type="button" title="Close">✕</button></div><div class="chat" id="chat" title="Battle log"></div></div>
        <div class="bottom-bar">
          <div class="turn-order" id="turn-order" title="Turn order"></div>
          <div class="sp-row" title="Skill points"><span class="mat-label">SP</span><span id="sp-pips"></span></div>
        </div>
        <div class="result" id="result" hidden></div>
      </div></div>`;
    cards = {};
    for (const a of S.allies) {
      const card = FG.makeCard(a);
      card.onclick = () => onCardClick(a.id);
      cards[a.id] = card;
      FG.$("ally-row").append(card);
    }
    buildEnemyRow();
    drawPerks();
    chatSay({ system: climbing() ? `${encounter.name}: ${S.enemies.map(e => e.name).join(", ")}${S.endless.queue.length ? ` (${S.endless.queue.length} more to come)` : ""}` : run ? `Round ${run.round}: ${S.enemies.map(e => e.name).join(", ")} (${S.endless.queue.length} more to come)` : `Wave 1: ${S.enemies.map(e => e.name).join(", ")}` });
    if (S.orb) { const c = S.enemies.find(e => e.id === S.orb.carrierId); if (c) chatSay({ system: `${c.name} carries a Chaos Orb: ${S.orb.name} in ${S.orb.count} actions. ${orbHow(c)}` }); }
    fitStage();
    fitNames();
    const setFast = on => { fast = on; FG.$("fast-btn").classList.toggle("on", fast); FG.$("p-fast").classList.toggle("on", fast); applySpeed(); };
    FG.$("fast-btn").onclick = FG.$("p-fast").onclick = () => setFast(!fast);
    setFast(fast);   // Fast stays on from the last fight: the buttons show it
    FG.$("auto-btn").onclick = FG.$("p-auto").onclick = () => setAuto(!auto);
    setAuto(auto, false);   // so does Auto (the board is drawn right after)
    FG.$("leave-btn").onclick = FG.$("p-leave").onclick = () => climbing() ? FG.show("ascension") : run ? FG.show("endless") : FG.showSetup();   // an Endless round is saved after every action
    if (run) FG.$("leave-btn").title = FG.$("p-leave").title = "Your run is saved: continue it from the Gauntlet menu";
    // the phone board's top bar: the log opens as a panel over the board (newest at the bottom, in view);
    // Options and Sound work the page's own buttons (hidden on this board), with the options panel dropping below
    const logWrap = FG.$("chat-wrap");
    FG.$("p-log").onclick = () => { logWrap.classList.toggle("open"); FG.$("p-log").classList.toggle("on", logWrap.classList.contains("open")); FG.$("chat").scrollTop = 1e9; };
    FG.$("chat-close").onclick = () => { logWrap.classList.remove("open"); FG.$("p-log").classList.remove("on"); };
    FG.$("p-opt").onclick = () => {
      const panel = FG.$("options-panel"), b = FG.$("p-opt").getBoundingClientRect();
      FG.$("options-btn").click();
      if (!panel.hidden) Object.assign(panel.style, { top: `${b.bottom + 8}px`, right: `${Math.max(8, innerWidth - b.right)}px`, bottom: "auto" });
    };
    const muteIcon = () => { const m = FG.$("mute-btn"); FG.$("p-mute").innerHTML = m ? m.innerHTML : FG.icon("sound"); };
    FG.$("p-mute").onclick = () => { FG.$("mute-btn").click(); };
    muteIcon();
    // a fight can have its own painted battlefield (encounter.background, set in FloofStudio's Encounters tab); else the wooden table
    const tb = root().querySelector(".table"), bg = encounter && encounter.background;
    tb.classList.toggle("stage-bg", !!bg);
    if (bg) tb.style.setProperty("--stage-bg", `url("${FG.asset(bg)}")`); else tb.style.removeProperty("--stage-bg");
    const bgp = bg && (encounter.backgroundPortrait || bg);   // phones held upright: the upright painting, if the fight has one
    if (bgp) tb.style.setProperty("--stage-bg-p", `url("${FG.asset(bgp)}")`); else tb.style.removeProperty("--stage-bg-p");
  };

  const buildEnemyRow = () => {
    const row = FG.$("enemy-row");
    row.innerHTML = "";
    row.dataset.n = shownEnemies.length;      // the stylesheet shrinks cards when there are 4-5 enemies
    for (const e of shownEnemies) {
      const slot = document.createElement("div");
      slot.className = "enemy-slot";
      slot.innerHTML = '<div class="intent"></div>';
      const card = FG.makeCard(e);
      card.onclick = () => onCardClick(e.id);
      cards[e.id] = card;
      slot.append(card);
      if (run && !e.alive) slot.classList.add("gone");   // a resumed Endless round: a spot already empty for good
      row.append(slot);
    }
    fitNames();
  };

  // A defeated enemy dissolves, then its slot closes up so the others stand closer together.
  const removeEnemy = (card, unit) => {
    const slot = card.closest(".enemy-slot");
    FG.vfx.vanish(card, (FG.ELEMENTS[unit.element] || FG.ELEMENT_NONE).color);
    slot.classList.add("leaving");
    if (run) return;   // Endless: the spot stays for now, the next enemy may drop into it (closeEmptySpots)
    closeSlot(slot);
  };
  // The spot closes up, so the enemies left stand closer together (and stay centred).
  const closeSlot = slot => {
    if (slot.classList.contains("gone") || slot.dataset.closing) return;
    slot.dataset.closing = "1";
    const close = () => { slot.style.width = `${slot.offsetWidth}px`; void slot.offsetWidth; slot.classList.add("gone"); };
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) { slot.classList.add("gone"); return; }
    setTimeout(close, 650 / rate());
  };
  // Endless: after an action, a spot whose enemy fell and that nobody dropped into is empty for good (the queue ran out): close it.
  const closeEmptySpots = () => {
    if (!run) return;
    for (const e of shownEnemies) {
      const slot = !e.alive && cards[e.id] && cards[e.id].closest(".enemy-slot");
      if (slot) closeSlot(slot);
    }
  };

  // Long names shrink to fit their card and the ribbon instead of wrapping.
  const fitNames = () => {
    document.querySelectorAll("#battle-board .fcard-name").forEach(el => FG.fitText(el, 9));
    FG.nameplate.refit();
  };
  // The board is drawn at a fixed 1600x900 and scaled to the space available (see .table in battle.css).
  const STAGE_W = 1600, STAGE_H = 900;
  // A phone held upright gets the portrait board: 600 wide, as tall as the screen's shape allows (battle.css .table.portrait).
  const PORTRAIT_W = 600, PORTRAIT_H = [980, 1400];
  const isPortrait = () => innerHeight > innerWidth * 1.1;
  const fitStage = () => {
    const box = FG.$("stage-box");
    if (!box || FG.$("battle-board").hidden) return;
    const tb = box.firstElementChild, portrait = isPortrait();
    tb.classList.toggle("portrait", portrait);
    document.body.classList.toggle("portrait-board", portrait);
    const availW = box.parentElement.clientWidth;
    const availH = portrait ? innerHeight : innerHeight - box.getBoundingClientRect().top - 12;   // portrait: the board is the whole screen
    const W = portrait ? PORTRAIT_W : STAGE_W;
    const H = portrait ? Math.round(Math.max(PORTRAIT_H[0], Math.min(PORTRAIT_H[1], W * availH / availW))) : STAGE_H;
    tb.style.width = `${W}px`;
    tb.style.height = `${H}px`;
    const s = Math.max(0.3, Math.min(availW / W, availH / H, portrait ? 3 : 1.5));
    box.style.width = `${W * s}px`;
    box.style.height = `${H * s}px`;
    tb.style.setProperty("--s", s);
    if (portrait && box.getBoundingClientRect().top !== 0) box.scrollIntoView({ block: "start" });
    if (!portrait) { FG.$("chat-wrap").classList.remove("open"); FG.$("p-log").classList.remove("on"); }
    // the corner buttons (Fast, Leave, Options, Sound) are fixed to the page: tell them where the stage's corner is
    const r = box.getBoundingClientRect(), root = document.documentElement.style;
    root.setProperty("--stage-r", `${Math.max(0, innerWidth - r.right)}px`);
    root.setProperty("--stage-b", `${Math.max(0, innerHeight - r.bottom)}px`);
    root.setProperty("--stage-t", `${Math.max(0, r.top)}px`);
    root.setProperty("--stage-s", s);
    if (FG.nameplate.refit) FG.nameplate.refit();
  };
  const refit = () => { fitStage(); if (!FG.$("battle-board").hidden) fitNames(); };
  addEventListener("resize", refit);
  document.addEventListener("fg-mute", () => { const p = FG.$("p-mute"), m = FG.$("mute-btn"); if (p && m) p.innerHTML = m.innerHTML; });   // keep the phone board's Sound icon in step
  addEventListener("orientationchange", refit);
  // The banner across the middle (js/nameplate.js): its message, and its state (green: our turn, parchment: picking a
  // target, burgundy: an enemy acts, purple: an ultimate).
  const setRibbon = state => FG.nameplate.state(state);
  const setBanner = text => FG.nameplate.set(text);

  // ---- Endless perks: top right of the board ----
  // One group per rarity on a single line (Bronze to Prismatic, the best in the corner). The perks of a rarity overlap
  // like a fanned hand of cards, with enough of each showing to hover it; the hovered one lifts to the front.
  const drawPerks = () => {
    const bar = FG.$("perk-bar");
    if (!run) { bar.innerHTML = ""; return; }
    // One badge per rarity with how many you have; hover it for the whole list.
    const tiers = ["bronze", "silver", "gold", "prismatic"].map(tier => [tier, run.items.filter(id => FG.ENDLESS_ITEMS[id].tier === tier)]).filter(t => t[1].length);
    const groups = tiers.map(([tier, ids]) => {
      const T = FG.ENDLESS.tiers[tier], list = ids.map(id => `<b>${FG.escapeText(FG.ENDLESS_ITEMS[id].name)}</b>: ${FG.escapeText(FG.ENDLESS_ITEMS[id].text)}`).join("<br>");
      return `<span class="perk t-${tier}" data-tier="${tier}" data-tip-name="${FG.escapeText(`${T.name} perks × ${ids.length}`)}" data-tip-desc="${FG.escapeText(list)}"><img src="${FG.asset(FG.ENDLESS.icons[tier])}" alt="${T.name}"><b class="perk-n">${ids.length}</b></span>`;
    }).join("");
    bar.innerHTML = groups || `<span class="perk-none">No perks yet</span>`;
  };
  const flashItem = id => {
    const it = FG.ENDLESS_ITEMS[id];
    for (const el of document.querySelectorAll(`#perk-bar [data-tier="${it ? it.tier : ""}"]`)) { el.classList.remove("flash"); void el.offsetWidth; el.classList.add("flash"); }
  };

  // ---- chat-style battle log ----

  // A tiny cut of the character's face (or a red enemy icon) stands in for the name.
  const chatFace = u => u.isSummon
    ? `<span class="chat-face rat" title="${FG.escapeText(u.name)}">🐀</span>`
    : u.side === "ally"
    ? `<span class="chat-face" title="${FG.escapeText(u.name)}" style="background-image:url('${u.char.image}')"><i class="let ally">${u.slot + 1}</i></span>`
    : FG.paintedEnemy(FG.enemies[u.defId])
    ? `<span class="chat-face enemy painted" title="${FG.escapeText(u.name)}" style="background-image:url('${FG.paintedEnemy(FG.enemies[u.defId])}')"><i class="let">${String.fromCharCode(65 + u.slot)}</i></span>`
    : `<span class="chat-face enemy" title="${FG.escapeText(u.name)}"><img src="${FG.asset(FG.UI_ASSETS.enemyIcon)}" alt=""><i class="let">${String.fromCharCode(65 + u.slot)}</i></span>`;
  const chatSay = ({ unit, text, system, sub, cls = "" }) => {
    const box = FG.$("chat");
    const row = document.createElement("div");
    if (system) { row.className = "chat-line system"; row.textContent = system; }
    else if (sub) {   // an indented result line: "↳ [face] : what happened to them"
      row.className = `chat-line sub ${cls}`;
      row.innerHTML = `<span class="chat-hook">↳</span>${chatFace(unit)}<span class="chat-colon">:</span><span class="chat-text">${text}</span>`;
    }
    else { row.className = "chat-line"; row.innerHTML = `${chatFace(unit)}<span class="chat-colon">:</span><span class="chat-text">${text}</span>`; }
    box.append(row);
    while (box.children.length > 80) box.firstChild.remove();
    box.scrollTop = box.scrollHeight;
  };


  const syncView = () => {
    view = { hp: {}, shield: {}, down: {}, rats: {}, stacks: {}, charge: {} };
    orbView = S.orb ? { carrierId: S.orb.carrierId, count: S.orb.count, max: S.orb.max, crack: Math.min(S.orb.crackMax, Math.round(S.orb.crack)), crackMax: S.orb.crackMax, name: S.orb.name } : null;
    for (const r of S.summons.filter(r => r.alive)) view.rats[r.id] = { hostId: r.hostId, name: r.name, hp: r.hp, maxHp: r.maxHp };
    for (const u of [...S.allies, ...shownEnemies]) {
      view.hp[u.id] = u.hp; view.shield[u.id] = FG.shieldTotal(u); view.down[u.id] = !u.alive;
    }
  };

  // ---- the Chaos Orb (Chaos tier): a purple orb on its carrier's card with the actions left before the Cataclysm,
  // ringed by how cracked it is (hits on the carrier's weaknesses). Red when 3 or fewer actions are left. ----
  const drawOrb = () => {
    root().querySelectorAll(".chaos-orb").forEach(el => el.remove());
    const o = orbView, card = o && cards[o.carrierId];
    if (!card) return;
    const el = document.createElement("div");
    el.className = `chaos-orb${o.count <= 3 ? " danger" : ""}`;
    el.style.setProperty("--crack", `${Math.round(100 * o.crack / o.crackMax)}%`);
    el.innerHTML = `<b>${o.count}</b>`;
    card.appendChild(el);
  };

  const orbHow = carrier => {   // one line for the chat: what cracks this fight's orb
    const cfg = encounter.orb, r = (cfg && cfg.crackBy) || { weak: 1 };
    if (r.families) return `${r.families.map(f => FG.ORB_FAMILIES[f].name).join(" and ")} crack it (any hit chips it)`;
    if (r.deny) return "Deny its crew's attacks (dodge, Cover, full Shields) to crack it";
    if (r.weak && Object.keys(r).length === 1) return `Hit its ${FG.weaknessList(carrier).join(" or ")} weakness to crack it`;
    return `Only ${cfg.crackText} it crack it`;
  };
  // The orb breaking: a white flash, purple shards flying out from where it sits, and a big "Shattered!" stamp on the card.
  const shatterBurst = card => {
    const box = document.createElement("div");
    box.className = "orb-shatter";
    box.innerHTML = `<i class="flash"></i>${Array.from({ length: 12 }, (_, i) => {
      const a = (i / 12) * Math.PI * 2 + Math.random() * 0.4, d = 60 + Math.random() * 50;
      return `<i class="shard" style="--dx:${Math.round(Math.cos(a) * d)}px;--dy:${Math.round(Math.sin(a) * d)}px;--r:${Math.round(Math.random() * 540 - 270)}deg;--s:${(0.6 + Math.random() * 0.8).toFixed(2)}"></i>`;
    }).join("")}`;
    card.appendChild(box);
    const stamp = document.createElement("div");
    stamp.className = "shatter-stamp";
    stamp.textContent = "Shattered!";
    card.appendChild(stamp);
    setTimeout(() => { box.remove(); stamp.remove(); }, 1600);
  };

  // ---- summons (rats) sit on the card of the ally they ride ----

  const drawRats = () => {
    for (const a of S.allies) {
      const box = cards[a.id].querySelector(".fcard-summons");
      if (!box) continue;
      box.innerHTML = Object.entries(view.rats).filter(([, r]) => r.hostId === a.id).map(([id, r]) =>
        `<span class="rat" data-id="${id}" title="${FG.escapeText(r.name)} ${r.hp}/${r.maxHp} HP"><b>🐀</b><i style="--hp:${Math.round(100 * r.hp / r.maxHp)}%"></i></span>`).join("");
    }
  };

  // ---- turn order bar ----

  // Turns flow right to left: the turn just played slides out on the left, the rest slide over, new turns come in on the right.
  // Each icon is one particular turn (FG.turnOrder's `key`), so turn manipulation shows as movement: a turn moved earlier
  // (Baton Pass, SPD Up) hops forward over the others with a green flash, one pushed back (SPD Down, a delay) dips back
  // with a red flash, and extra turns ([Tailwind]) drop in from above.
  const toNodes = new Map();   // key -> icon element, in the order last drawn
  const turnIcon = (el, t, cur) => {
    const u = unitsById()[t.id];
    el.className = `to-icon ${t.side === "enemy" ? "enemy" : ""} ${cur ? "cur" : ""} ${t.free ? "free" : ""}`;
    el.title = `${u.name}${t.free ? " (extra turn: free)" : ""}`;
    const face = t.side === "ally" ? u.char.image : FG.paintedEnemy(FG.enemies[u.defId]);   // a painted enemy shows its face too
    el.style.backgroundImage = face ? `url('${face}')` : "";
    el.classList.toggle("painted", t.side === "enemy" && Boolean(face));
    el.innerHTML = t.side === "ally"
      ? `<i class="let ally">${u.slot + 1}</i>${t.free ? `<i class="to-free">»</i>` : ""}`
      : face ? `<i class="let">${t.letter}</i>`
      : `<img src="${FG.asset(FG.UI_ASSETS.enemyIcon)}" alt=""><i class="let">${t.letter}</i>`;
  };
  // Which surviving turns changed place relative to the others: the ones outside the longest run that kept its order.
  const movedKeys = (oldOrder, newOrder) => {
    const rank = new Map(oldOrder.map((k, i) => [k, i]));
    const seq = newOrder.filter(k => rank.has(k)).map(k => rank.get(k));
    const len = [], prev = [];
    seq.forEach((r, i) => { len[i] = 1; prev[i] = -1; for (let j = 0; j < i; j++) if (seq[j] < r && len[j] + 1 > len[i]) { len[i] = len[j] + 1; prev[i] = j; } });
    const keep = new Set(); let i = len.indexOf(Math.max(0, ...len));
    while (i >= 0) { keep.add(seq[i]); i = prev[i]; }
    const moved = new Map(), keys = newOrder.filter(k => rank.has(k));
    keys.forEach((k, at) => { if (!keep.has(rank.get(k))) moved.set(k, at < oldOrder.filter(x => keys.includes(x)).indexOf(k) ? "adv" : "delay"); });
    return moved;
  };
  const drawTurnOrder = () => {
    const bar = FG.$("turn-order");
    const order = FG.turnOrder(S);
    if (!order.list.length) { bar.innerHTML = ""; toNodes.clear(); return; }
    let fresh = false;
    if (!bar.querySelector(".to-track")) {
      bar.innerHTML = `<span class="to-action"><small>ACTION</small><b></b></span><span class="to-track"></span>`;
      toNodes.clear(); fresh = true;
    }
    const num = bar.querySelector(".to-action b");
    if (num.textContent !== String(order.action)) { num.textContent = order.action; if (!fresh && num.animate) num.animate([{ transform: "scale(1.35)", color: "#ffe08a" }, { transform: "none" }], { duration: 350 }); }
    const track = bar.querySelector(".to-track");
    const motion = !fresh && track.animate && !matchMedia("(prefers-reduced-motion: reduce)").matches;
    const ms = 480 / rate();
    const before = new Map();
    if (motion) for (const [k, el] of toNodes) before.set(k, el.getBoundingClientRect());
    const oldOrder = [...toNodes.keys()];
    const units = unitsById();

    const next = new Map();
    order.list.forEach((t, i) => {
      const el = toNodes.get(t.key) || document.createElement("span");
      turnIcon(el, t, i === 0);
      Object.assign(el.dataset, { unit: t.id, kind: t.free ? "f" : "n", no: t.key.split(":").pop().slice(1), wave: t.side === "enemy" ? S.waveIndex : "" });
      next.set(t.key, el);
    });
    const leaving = [...toNodes].filter(([k]) => !next.has(k));
    for (const g of track.querySelectorAll(".to-ghost")) g.remove();
    track.replaceChildren(...next.values());
    toNodes.clear(); for (const [k, el] of next) toNodes.set(k, el);
    if (!motion) return;

    const box = track.getBoundingClientRect();
    const ease = "cubic-bezier(.22,.8,.24,1)";
    const moved = movedKeys(oldOrder, [...next.keys()]);
    [...next].forEach(([k, el], i) => {
      const now = el.getBoundingClientRect(), was = before.get(k);
      if (was) {
        const dx = (was.left + was.width / 2) - (now.left + now.width / 2), sc = was.width / now.width;
        const how = moved.get(k);
        if (!dx && sc === 1 && !how) return;
        const lift = how === "adv" ? -26 : how === "delay" ? 20 : 0;
        el.animate([{ transform: `translate(${dx}px,0) scale(${sc})` }, { transform: `translate(${dx / 2}px,${lift}px) scale(${(sc + 1) / 2 * (how ? 1.15 : 1)})`, offset: 0.5 },
          { transform: "none" }], { duration: how ? ms * 1.5 : ms, easing: how ? "ease-in-out" : ease });
        if (how) { el.classList.add(how === "adv" ? "to-adv" : "to-delay"); setTimeout(() => el.classList.remove("to-adv", "to-delay"), ms * 2.4); }
      } else if (el.classList.contains("free"))   // an extra turn: drops in from above
        el.animate([{ transform: "translateY(-46px) scale(.4)", opacity: 0 }, { transform: "translateY(4px) scale(1.12)", opacity: 1, offset: 0.7 }, { transform: "none" }],
          { duration: ms * 1.4, delay: i * 70, easing: "ease-out", fill: "backwards" });
      else if (i >= next.size - 3)                // a new turn at the end of the line: comes in from the right
        el.animate([{ transform: "translateX(48px)", opacity: 0 }, { transform: "none", opacity: 1 }], { duration: ms, easing: ease });
      else                                        // a turn that appeared in the middle (a big SPD change): pops in
        el.animate([{ transform: "scale(0)", opacity: 0 }, { transform: "none", opacity: 1 }], { duration: ms, easing: "ease-out" });
    });
    // turns that are gone: played (out to the left), lost (a unit fell: poof) or pushed past the end (out to the right)
    for (const [k, el] of leaving) {
      const was = before.get(k); if (!was || !was.width) continue;
      const u = el.dataset.wave !== "" && Number(el.dataset.wave) !== S.waveIndex ? null : units[el.dataset.unit], played = u && u.alive && (el.dataset.kind === "f" ? u.freeTurns || 0 : u.turnsTaken || 0) >= Number(el.dataset.no);
      const ghost = el; ghost.classList.add("to-ghost"); ghost.classList.remove("cur");
      Object.assign(ghost.style, { left: `${was.left - box.left}px`, top: `${was.top - box.top}px`, width: `${was.width}px`, height: `${was.height}px` });
      track.append(ghost);
      const to = !u || !u.alive ? "scale(.2) rotate(-25deg)" : played ? "translateX(-64px) scale(.7)" : "translateX(48px)";
      ghost.animate([{ transform: "none", opacity: 1 }, { transform: to, opacity: 0 }], { duration: ms, easing: "ease-in", fill: "forwards" }).onfinish = () => ghost.remove();
    }
  };

  // ---- drawing ----

  const refreshAll = () => {
    const playing = S.phase === "player";
    FG.$("wave-label").textContent = climbing() ? `${encounter.name} · ${S.endless.queue.length + shownEnemies.filter(e => e.alive).length} left`
      : run
      ? `Round ${run.round} of ${FG.ENDLESS.rounds} · ${S.endless.queue.length + shownEnemies.filter(e => e.alive).length} left`
      : `Wave ${S.waveIndex + 1} of ${encounter.waves.length}${encounter.hardOf ? ` · ${encounter.difficulty}` : ""}`;
    for (const u of [...S.allies, ...shownEnemies]) {
      FG.updateCard(cards[u.id], u, view);
      cards[u.id].classList.toggle("active", playing && u === S.allies[S.active]);
      cards[u.id].classList.remove("targetable");
    }
    drawRats();
    drawOrb();
    drawTurnOrder();
    drawIntents();
    FG.$("sp-pips").innerHTML = Array.from({ length: FG.maxSp(S) }, (_, i) =>
      `<i class="pip ${i < S.sp ? "full" : ""}"></i>`).join("");
    drawActions();
    if (!busy) setBanner(playing ? `${S.allies[S.active].name}'s turn${auto ? " · Auto" : ""}` : "");
    if (!busy) setRibbon(S.phase === "enemy" ? "enemy" : pendingKey ? "target" : "turn");
    if (S.phase === "won" || S.phase === "lost") showResult();
  };

  // Who an enemy's announced move will hit (null = the whole team). A taunt overrides the announced target.
  const intentTargets = e => {
    const { move } = e.intent;
    if (move.target === "allEnemies") return null;
    const taunter = FG.findTaunter(S, e);
    if (taunter) return [taunter];
    return e.intent.targetIds.map(id => S.allies.concat(S.summons).find(a => a.id === id)).filter(t => t && t.alive);   // the original target: a cover is shown on the cards, not by changing the name here
  };

  // A heavy hit (move.heavy): how much of its target's HP it would take now, on whoever really gets hit (the protector, if covered)
  const heavyShare = (e, targets) => {
    const { move } = e.intent;
    const hit = (targets ? FG.coverRedirect(S, targets) : S.allies.filter(a => a.alive));
    return { hit, share: Math.max(0, ...hit.map(t => FG.expectedHit(S, e, move, t).amount / t.maxHp)) };
  };
  const warnedHeavy = new Set();   // heavy intents already announced in the chat (enemy, cycle position, wave)
  const drawIntents = () => {
    for (const a of S.allies) if (cards[a.id]) cards[a.id].classList.remove("heavy-target");
    for (const e of shownEnemies) {
      const box = cards[e.id].parentElement.querySelector(".intent");
      if (!e.alive || !e.intent || !S.enemies.includes(e)  ) { box.innerHTML = ""; continue; }
      const { move } = e.intent;
      const targets = intentTargets(e);
      const who = move.target === "self" ? (move.effects || []).some(x => x.to === "allies") ? "allies" : "itself" : !targets ? "all" : targets.length ? targets.map(t => t.isSummon ? `${t.name} (${S.allies.find(a => a.id === t.hostId).name})` : t.name).join(", ") : "?";
      const danger = move.damageType && targets && FG.coverRedirect(S, targets).some(t => t.weakness === move.element);   // the warning is about whoever really gets hit
      const heavy = move.heavy && move.damageType ? heavyShare(e, targets) : null;
      box.className = `intent ${danger ? "danger" : ""} ${heavy ? "heavy" : ""}`;
      const pct = heavy ? ` <span class="i-heavy">${targets ? "" : "up to "}−${Math.round(heavy.share * 100)}% HP</span>` : "";
      // the target as faces, like the log: each targeted ally's portrait, the enemy itself, or a group of three silhouettes for "all"
      const group = (side, label) => `<span class="chat-face group ${side}" title="${label}"><svg viewBox="0 0 34 24" aria-hidden="true">${[[8, 0.55], [26, 0.55], [17, 1]].map(([x, o]) => `<g opacity="${o}"><circle cx="${x}" cy="9.5" r="4.6"/><path d="M${x - 7.5} 24c0-6 3.3-9 7.5-9s7.5 3 7.5 9z"/></g>`).join("")}</svg></span>`;
      const faces = move.target === "self" ? (who === "allies" ? group("enemy", "Every enemy") : chatFace(e)) : !targets ? group("ally", "Your whole party") : targets.length ? targets.map(chatFace).join("") : "?";
      box.innerHTML = `<span class="i-el">${FG.elementIcon(move.element)}</span><span class="i-txt">${heavy ? "⚠ " : ""}<b>${FG.escapeText(move.name)}</b><span class="i-arrow">→</span><span class="i-faces">${faces}</span>${danger && !heavy ? " ⚠" : ""}${pct}</span>`;
      if (heavy) {
        for (const t of heavy.hit) if (cards[t.id]) cards[t.id].classList.add("heavy-target");
        const key = `${e.id}:${e.moveIndex}:${S.waveIndex}`;
        if (!warnedHeavy.has(key)) { warnedHeavy.add(key);
          chatSay({ unit: e, text: `⚠ Winds up <b>${FG.escapeText(move.name)}</b> on ${FG.escapeText(who === "all" ? "everyone" : who)}: about ${Math.round(heavy.share * 100)}% of ${targets ? "their" : "your"} HP. Cover, shield or brace!` }); }
      }
    }
  };

  // Ability type icon: physical / magic damage, heal, buff or debuff.
  const typeIcon = a => {
    const I = Object.fromEntries(Object.entries(FG.UI_ASSETS.icons).map(([k, v]) => [k, FG.asset(v)]));
    if (a.damageType) return a.damageType === "magic" ? I.magic : I.physical;
    const fx = a.effects || [];
    if (fx.some(e => e.type === "heal")) return I.heal;
    const bad = fx.some(e => (e.type === "statMod" && e.value < 0) || (e.type === "damageDealt" && e.value < 0) ||
      (e.type === "damageTaken" && e.value > 0));
    return bad ? I.debuff : I.buff;
  };
  // Element shown on abilities that have one (damage moves; none for plain buffs).
  const abilityEl = a => a.damageType ? FG.abilityElement(S.allies[S.active], a) : a.element || null;

  const drawActions = () => {
    const box = FG.$("actions");
    if (S.phase !== "player") {   // between your turns: the phone board keeps the last buttons, greyed out, so nothing jumps around
      if (isPortrait() && box.firstChild) { box.classList.add("idle"); box.querySelectorAll(".ability").forEach(b => b.classList.add("disabled")); }
      else box.innerHTML = "";
      return;
    }
    box.classList.remove("idle");
    const unit = S.allies[S.active];
    const actions = FG.getActions(S);
    box.innerHTML = `<div class="ability-row">` +
      actions.map(({ key, ability, usable, cost: spCost }, i) => {
        const cost = key === "ultimate" && ability.pyre ? `${Math.round(unit.energy)} Pyre` : key === "ultimate" ? `${Math.floor(100 * unit.energy / FG.ultCost(unit))}%`
          : ability.spGain ? `+${ability.spGain} SP` : spCost ? `-${spCost} SP` : "Free";
        const off = !(usable && !busy);
        const ael = abilityEl(ability);
        return `<button class="ability ${key}${ability.pyre ? " pyre" : ""} ${ael ? "has-el" : ""} ${key === pendingKey ? "pending" : ""} ${off ? "disabled" : ""}" data-key="${key}" aria-disabled="${off}"${ael ? ` style="--ael:${(FG.ELEMENTS[ael] || FG.ELEMENT_NONE).color}"` : ""}>
          <img class="a-icon" src="${typeIcon(ability)}" alt="">
          <span class="a-text"><span class="a-name">${FG.escapeText(ability.name)}</span><span class="a-cost">${cost}</span></span>
          ${ael ? `<span class="a-el" title="${ael}">${FG.elementIcon(ael)}</span>` : ""}
          <span class="a-tag">${key === "basic" ? "Basic" : key === "ultimate" ? "Ultimate" : "Skill"} · ${i + 1}</span></button>`;
      }).join("") + "</div>";
    box.querySelectorAll(".ability").forEach(b => {
      b.onclick = () => { if (!b.classList.contains("disabled")) onAbility(b.dataset.key); };
    });
  };

  // ---- choosing an action ----

  const onAbility = key => {
    if (busy || S.phase !== "player") return;
    if (auto) setAuto(false);   // picking a move yourself takes over from Auto
    const entry = FG.getActions(S).find(a => a.key === key);
    if (!entry || !entry.usable) return;
    const kind = entry.ability.target;
    if (kind === "enemy" || kind === "ally") {
      const alive = FG.validTargets(S, S.allies[S.active], entry.ability);
      if (alive.length === 1) return perform(key, alive[0].id);      // only one choice
      pendingKey = pendingKey === key ? null : key;
      markTargets(entry);
    } else perform(key);
  };

  const markTargets = entry => {
    for (const id in cards) cards[id].classList.remove("targetable");
    if (pendingKey) {
      for (const u of FG.validTargets(S, S.allies[S.active], entry.ability)) cards[u.id].classList.add("targetable");
      setBanner(`Choose a target for ${entry.ability.name}`);
      setRibbon("target");
    } else { setBanner(`${S.allies[S.active].name}'s turn`); setRibbon("turn"); }
    drawActions();
  };

  // ---- popup helpers (hover info) and right-click on a card for its profile ----

  let hoverEl = null;
  const pop = document.createElement("div");
  pop.id = "info-pop";
  pop.className = "info-pop";
  pop.hidden = true;
  document.body.append(pop);
  const hidePop = () => { pop.hidden = true; hoverEl = null; };
  const showPop = (html, x, y, cls = "") => {
    pop.className = `info-pop ${cls}`;
    pop.innerHTML = html;
    pop.hidden = false;
    pop.style.left = `${Math.max(8, Math.min(x + 14, innerWidth - pop.offsetWidth - 8))}px`;
    pop.style.top = `${Math.max(8, Math.min(y + 14, innerHeight - pop.offsetHeight - 8))}px`;
  };
  document.addEventListener("click", hidePop, true);
  document.addEventListener("scroll", hidePop, true);
  addEventListener("resize", hidePop);

  const dmgLine = (name, d) => `<div class="pop-row"><span>${FG.escapeText(name)}</span><b>${d.amount}${d.weak ? ' <em class="weak">weakness!</em>' : ""}</b></div>`;

  const abilityInfo = (unit, entry) => {
    const a = entry.ability;
    const kind = entry.key === "basic" ? "Basic attack" : entry.key === "ultimate" ? "Ultimate" : "Skill";
    const cost = entry.key === "ultimate" ? "Needs a full gauge. Costs no skill points."
      : a.spGain ? `Gives +${a.spGain} skill point.` : `Costs ${entry.cost} skill point${entry.cost === 1 ? "" : "s"}${a.costCycle ? ` (cycles ${a.costCycle.join(" / ")} SP)` : entry.cost < (a.cost || 0) ? " (reduced)" : ""}.`;
    let rows = "";
    if (a.damageType) {
      const element = FG.abilityElement(unit, a);
      rows += `<div class="pop-meta">${a.damageType === "magic" ? "Magic" : "Physical"} damage · ${FG.elementIcon(element)} ${element}</div>`;
      rows += '<div class="pop-sub">Estimated damage right now</div>' +
        S.enemies.filter(e => e.alive).map(e => dmgLine(e.name, FG.calcDamage(unit, a, e))).join("");
      if (a.target === "allEnemies") rows += '<div class="pop-note">Hits every enemy.</div>';
    }
    for (const e of a.effects || []) {
      if (e.type === "heal") rows += `<div class="pop-row"><span>Heals</span><b>~${FG.estimateEffect(unit, e)} HP</b></div>`;
      if (e.type === "shield") rows += `<div class="pop-row"><span>Shield</span><b>~${FG.estimateEffect(unit, e)} until broken</b></div>`;
    }
    const reason = entry.usable ? "" : `<div class="pop-note bad">Can't use now: ${entry.reason}.</div>`;
    return `<div class="pop-title">${FG.escapeText(a.name)}</div>
      <div class="pop-meta">${kind} · ${cost}</div>
      <div class="desc">${FG.richText(FG.abilityText(a, "ally", unit.element))}</div>${rows}${reason}`;
  };

  const intentInfo = enemy => {
    const { move } = enemy.intent;
    const targets = intentTargets(enemy);
    const list = targets ? targets : S.allies.filter(a => a.alive);
    const rows = move.damageType ? list.map(t => {   // damage is worked out on whoever really takes the hit (the protector, for a single target)
      const real = move.target === "allEnemies" ? t : FG.coverRedirect(S, [t])[0];
      return dmgLine(real === t ? t.name : `${t.name} (covered: ${real.name} takes it)`, FG.expectedHit(S, enemy, move, real));
    }).join("") : "";
    const forced = targets && FG.provoker(S, enemy) ? `<div class="pop-note">Provoked: it must target ${FG.escapeText(FG.provoker(S, enemy).name)}.</div>`
      : targets && FG.findTaunter(S, enemy) ? '<div class="pop-note">A taunt is forcing this target.</div>'
      : enemy.habit && FG.HABITS[enemy.habit] && move.target === "enemy" ? `<div class="pop-note">${FG.HABITS[enemy.habit].name}: ${FG.HABITS[enemy.habit].text}</div>` : "";   // targeting habit (docs/BATTLE_DESIGN.md P6)
    const trait = (FG.enemies[enemy.defId] || {}).trait;
    return `<div class="pop-title">${FG.escapeText(move.name)}</div>
      <div class="pop-meta">${FG.escapeText(enemy.name)} · ${move.damageType ? `${move.damageType === "magic" ? "Magic" : "Physical"} · ${FG.elementIcon(move.element)} ${move.element}` : "Support"}</div>
      <div class="desc">${FG.richText(FG.describeAbility(move, "enemy"))}</div>
      ${move.damageType ? `<div class="pop-sub">Estimated damage to ${targets ? "its target" : "each of you"}</div>${rows}${forced}` : ""}${trait ? `<div class="pop-note">${FG.escapeText(trait)}</div>` : ""}`;
  };

  const orbInfo = () => {   // the Chaos Orb: what its Cataclysm does, when, and how far it is cracked
    const o = orbView, carrier = S.enemies.find(e => e.id === o.carrierId), cfg = encounter.orb;
    const weak = carrier ? FG.weaknessList(carrier) : [];   // natural weaknesses and any implanted one
    const rules = (cfg && cfg.crackBy) || { weak: 1 }, deny = Boolean(rules.deny), name = carrier ? FG.escapeText(carrier.name) : "its carrier";
    const how = rules.families ? FG.orbCrackText(cfg)
      : deny ? `The orb cracks by ${Math.round(rules.deny * 100)}% each time an enemy attack is denied: dodged, taken by a Cover or Cut In, or soaked whole by a Shield.`
      : rules.weak && Object.keys(rules).length === 1 ? `Hit ${name} with ${weak.length ? weak.map(el => `<span class="pop-el">${FG.elementIcon(el)} <b>${el}</b></span>`).join(" or ") : "its weaknesses"} damage. Every point of it cracks the orb; ${o.crackMax} shatters it. Nothing else cracks it.`
      : `Only <b>${FG.escapeText(cfg.crackText || "weakness hits on")} ${name}</b> crack the orb: every point of that damage counts, and ${o.crackMax} shatters it.`;
    const c = cfg && cfg.cataclysm, what = c ? c.moves.map(m => FG.richText(FG.describeAbility(m.target === "lowest" ? { ...m, target: "enemy" } : m, "enemy"))).join(" ") : "";
    const extra = c && c.purge ? "First, every Shield and generic buff on your party is wiped. " : "";
    const after = c && c.sleepUnshielded ? " Anyone without a Shield up when it begins is inflicted with Asleep." : "";
    const lowest = c && c.moves.some(m => m.target === "lowest") ? ` It aims at your ${c.moves.find(m => m.target === "lowest").count || 1} lowest-HP allies, one shot each.` : "";
    return `<div class="pop-title">Chaos Orb: ${FG.escapeText(o.name)}</div>
      <div class="pop-meta">${carrier ? FG.escapeText(carrier.name) : ""} · unleashed in ${o.count} action${o.count === 1 ? "" : "s"} (yours and theirs)</div>
      <div class="desc">${extra}${what}${lowest}${after}</div>
      <div class="pop-sub">How to shatter it</div>
      <div class="desc">${how}</div>
      <div class="pop-row"><span>Cracked</span><b>${deny ? "" : `${o.crack} / ${o.crackMax} `}(${Math.round(100 * o.crack / o.crackMax)}%)</b></div>
      <div class="pop-note">Shatter it and ${carrier ? FG.escapeText(carrier.name) : "its carrier"} is Staggered: it loses its next turn and takes 30% more damage, and the count starts over. If the carrier falls, the orb moves to another enemy.</div>`;
  };

  const openCardProfile = card => {
    hidePop();
    const unit = [...S.allies, ...shownEnemies].find(u => cards[u.id] === card);
    if (unit) unit.side === "ally" ? FG.openProfile(unit.char, unit) : FG.openEnemyInfo(unit);
  };
  let touchAt = 0;   // when a finger last touched the board: the browser's own long-press menu and its fake hover are ignored around it
  const touchy = () => Date.now() - touchAt < 900;
  document.addEventListener("contextmenu", e => {
    const board = FG.$("battle-board");
    if (board.hidden || !board.contains(e.target)) return;
    e.preventDefault();
    if (touchy()) return;   // a finger: the long-press below already handled it
    const card = e.target.closest(".fcard");
    if (card) openCardProfile(card);
  });

  // ---- hover info: abilities, enemy intents and buff/debuff icons (right-click on a card still opens its profile) ----
  const hoverHtml = el => {
    const ability = el.closest(".ability"), intent = el.closest(".intent"), st = el.closest(".st[data-tip-name], .perk[data-tip-name], .ee-chip[data-tip-name]");
    if (st) return `<div class="pop-title${st.classList.contains("unique") ? " bf-unique" : ""}">${st.dataset.tipName}</div><div class="desc">${st.dataset.tipDesc}</div>`;
    if (ability && S && S.phase === "player") { const entry = FG.getActions(S).find(a => a.key === ability.dataset.key); if (entry) return abilityInfo(S.allies[S.active], entry); }
    const orb = el.closest(".chaos-orb");
    if (orb && orbView) return orbInfo();
    if (intent) { const enemy = shownEnemies.find(en => cards[en.id].parentElement.contains(intent)); if (enemy && enemy.alive && enemy.intent && S.enemies.includes(enemy)) return intentInfo(enemy); }
    return "";
  };
  const TIP_SEL = ".ability, .intent, .chaos-orb, .st[data-tip-name], .perk[data-tip-name], .ee-chip[data-tip-name]";
  const popAt = (el, html) => {   // the info box just above the element (below it when there is no room)
    const r = el.getBoundingClientRect();
    showPop(html, r.left, r.top - 8);
    const below = r.top < pop.offsetHeight + 24;
    pop.style.top = `${Math.max(8, Math.min(below ? r.bottom + 6 : r.top - pop.offsetHeight - 6, innerHeight - pop.offsetHeight - 8))}px`;
    pop.style.left = `${Math.max(8, Math.min(r.left + r.width / 2 - pop.offsetWidth / 2, innerWidth - pop.offsetWidth - 8))}px`;
  };
  document.addEventListener("mouseover", e => {
    const board = FG.$("battle-board");
    if (board.hidden || !board.contains(e.target) || touchy()) return;   // a tap fakes a hover: ignore it
    const el = e.target.closest(TIP_SEL);
    if (el === hoverEl) return;
    hoverEl = el;
    if (!el) { hidePop(); return; }
    const html = hoverHtml(el);
    if (!html) { hidePop(); return; }
    popAt(el, html);
  });

  // ---- touch: a long press stands in for hover (info box) and for right-click (a card's profile) ----
  // Press and hold an ability, intent, buff or perk to read it (the box stays up after you let go; the next tap
  // closes it). Hold anywhere else on a card to open its profile. A plain tap still works as a click.
  const HOLD_MS = 420;
  let hold = null, eatClick = false;
  const endHold = () => { if (hold) { clearTimeout(hold.timer); hold = null; } };
  document.addEventListener("pointerdown", e => {
    eatClick = false;   // a long press that never ended in a click must not eat this one
    endHold();
    if (e.pointerType === "mouse") return;
    const board = FG.$("battle-board");
    if (board.hidden || !board.contains(e.target)) return;
    touchAt = Date.now();
    const target = e.target;
    hold = { x: e.clientX, y: e.clientY, timer: setTimeout(() => {
      hold = null;
      touchAt = Date.now();
      const tipEl = target.closest(TIP_SEL), html = tipEl && hoverHtml(tipEl);
      const titled = !html && target.closest("[title]");
      const card = target.closest(".fcard");
      if (html) popAt(tipEl, html);
      else if (card && S) openCardProfile(card);
      else if (titled && titled.title) popAt(titled, `<div class="desc">${FG.escapeText(titled.title).replace(/\n/g, "<br>")}</div>`);
      else return;
      eatClick = true;   // letting go must not also use the ability / pick the target
      if (navigator.vibrate) navigator.vibrate(12);
    }, HOLD_MS) };
  }, true);
  document.addEventListener("pointermove", e => { if (hold && Math.hypot(e.clientX - hold.x, e.clientY - hold.y) > 10) endHold(); }, true);
  document.addEventListener("pointerup", e => { if (e.pointerType !== "mouse") touchAt = Date.now(); endHold(); }, true);   // a mouse is never a finger: on Windows the right-click menu comes after this
  document.addEventListener("pointercancel", endHold, true);
  addEventListener("click", e => {   // runs before the document's own click handlers (the one that closes the box among them)
    if (!eatClick) return;
    eatClick = false;
    e.stopPropagation();
    e.preventDefault();
  }, true);

  // ---- Auto: whenever it is the party's turn and the board is idle (nothing replaying, no pick or result screen open), the AI
  // picks the move after a short beat, and it is played like a click. It waits on perk / drop picks and result screens for you.
  const setAuto = (on, redraw = true) => {
    auto = on;
    for (const id of ["auto-btn", "p-auto"]) { const b = FG.$(id); if (b) b.classList.toggle("on", auto); }
    if (redraw && !busy) refreshAll();   // the turn banner shows "· Auto"
  };
  let autoReady = 0;
  setInterval(() => {
    const idle = auto && S && !busy && S.phase === "player" && !root().hidden && !FG.$("battle-main").hidden && FG.$("result") && FG.$("result").hidden;
    if (!idle) { autoReady = 0; return; }
    if (!autoReady) { autoReady = performance.now(); return; }
    if (performance.now() - autoReady < 450 / rate()) return;   // a short beat, so each turn can be followed
    autoReady = 0;
    let move;
    try { move = FG.smartChoose(S); } catch (err) { console.warn("auto:", err.message); move = FG.autoChoose(S); }
    if (!move || !move.key) return;
    hidePop();
    if (pendingKey) { pendingKey = null; markTargets(null); }
    perform(move.key, move.targetId);
  }, 120);

  const onCardClick = id => {
    if (pendingKey && cards[id].classList.contains("targetable")) perform(pendingKey, id);
  };

  document.addEventListener("keydown", e => {
    if (FG.$("battle-board").hidden || FG.$("battle-main").hidden || busy || !S || S.phase !== "player") return;
    if (e.key === "Escape") hidePop();
    if (e.key === "Escape" && pendingKey) { pendingKey = null; markTargets(null); }
    const n = Number(e.key);
    if (n >= 1 && n <= 4) { const a = FG.getActions(S)[n - 1]; if (a) onAbility(a.key); }
  });

  // ---- running an action and replaying what happened ----

  // Enemies take their turns one by one, the board updating in between.
  const runEnemyTurns = async (cursor, before) => {
    const mine = S;   // a battle left (or restarted) mid-turn stops here instead of stepping the new one
    while (S === mine && S.phase === "enemy") {
      refreshAll();
      await sleep(250);
      if (S !== mine) return;
      FG.stepEnemy(S);
      await replay(S.events.slice(cursor), before);
      cursor = S.events.length;
    }
  };

  const perform = async (key, targetId) => {
    busy = true;
    pendingKey = null;
    let cursor = S.events.length;
    const before = shownEnemies;
    FG.battleLog.record(S, key, targetId, fast);
    try { FG.act(S, key, targetId); }
    catch (err) { busy = false; console.warn(err.message); refreshAll(); return; }
    if (run) { run.decisions.push([key, targetId || null]); (climbing() ? FG.Ascension : FG.Endless).save(run); }   // so the round can be resumed
    drawActions();
    for (const id in cards) cards[id].classList.remove("targetable", "active");
    await replay(S.events.slice(cursor), before);
    cursor = S.events.length;
    await runEnemyTurns(cursor, before);
    busy = false;
    FG.battleLog.afterAction();
    if (!run) { shownEnemies = S.enemies; if (before !== shownEnemies) buildEnemyRow(); }
    syncView();
    refreshAll();
  };

  // One short line for the middle ribbon: what is happening right now (null = leave the ribbon alone).
  const narrate = (ev, units) => {
    const who = id => { const u = units[id]; return u ? (u.side === "enemy" ? `${u.name} ${String.fromCharCode(65 + u.slot)}` : u.name) : "Someone"; };
    if (ev.type === "act") {
      if (ev.say) return ev.say;
      return ev.ult ? `${who(ev.casterId)} unleashes ${ev.name}!` : `${who(ev.casterId)} uses ${ev.name}`;
    }
    if (ev.type === "damage") return ev.weak && ev.amount && units[ev.targetId] ? `Weakness! ${who(ev.targetId)} takes ${ev.amount}` : null;
    if (ev.type === "down") return `${who(ev.targetId)} is defeated!`;
    if (ev.type === "orb" && ev.what === "shatter") return `Orb shattered! ${who(ev.carrierId)} is Staggered`;
    if (ev.type === "orb" && ev.what === "crack") return `The Chaos Orb cracks… ${Math.round(100 * ev.crack / ev.crackMax)}%`;
    if (ev.type === "cataclysm") return `${who(ev.carrierId)} unleashes ${ev.name}!`;
    if (ev.type === "effect" && ev.kind === "gain") {
      if (/ Weakness$/.test(ev.name || "")) return `${who(ev.targetId)} gains ${/^[AEIOU]/.test(ev.name) ? "an" : "a"} ${ev.name.replace(" Weakness", "")} weakness!`;
      if (ev.name === "Covered") return `${who(ev.targetId)} is covered`;
      if (/ x\d+$/.test(ev.label || "")) return `${ev.label} on ${who(ev.targetId)}`;
    }
    return null;
  };

  const waveMusic = () => FG.audio.music(encounter && encounter.music && FG.AUDIO.songs[encounter.music] ? encounter.music : S.enemies.some(e => FG.isBossUnit(e)) ? "boss" : "battle");   // a fight can name its song; else a big enemy gets the boss music
  const shake = () => {   // a very mild screen shake
    const box = FG.$("stage-box");
    if (!box) return;
    box.classList.remove("shake"); void box.offsetWidth; box.classList.add("shake");
  };
  const sfxFor = ev => {
    const a = FG.audio;
    const own = FG.fx && FG.fx.sounds ? FG.fx.sounds(ev.vfx) : { cast: false, hit: false };   // an effect with its own sounds replaces the generic swing / hit
    if (ev.type === "act") {
      if (ev.passive || own.cast) return;
      if (ev.ult) a.play("ult");
      else a.play(ev.dtype === "physical" ? "swingPhys" : ev.dtype === "magic" ? "chargeMagic" : "cast");
    }
    else if (ev.type === "damage") {
      if (ev.vfx === "ratExplosion") return;   // the explosion already played its boom when it went off
      if (!ev.amount) { a.play("shieldHit"); return; }   // a Shield took all of it
      if (!own.hit) {   // generic hit: a core sized by how hard it hit (share of the target's max HP; a weakness hit is one size up), then the element
        const u = [...S.allies, ...S.enemies, ...(S.summons || [])].find(x => x.id === ev.targetId);
        const share = u && u.maxHp ? ev.amount / u.maxHp : 0.1;
        const w = Math.min(2, (share >= 0.16 ? 2 : share >= 0.07 ? 1 : 0) + (ev.weak ? 1 : 0));
        a.play(["impactLight", "impactMed", "impactHeavy"][w]);
        if (ev.element && FG.AUDIO.sfx[`el${ev.element}`]) a.play(`el${ev.element}`);
      }
      if (ev.weak) a.play("weakCrack");
    }
    else if (ev.type === "fx" && ev.style === "ratExplosion") { if (!(FG.fx && FG.fx.sounds("jelloRatBoom").hit)) a.play("squeak"); }   // the painted explosion squeaks on its own
    else if (ev.type === "heal") { if (!(FG.fx && FG.fx.covers && cards[ev.targetId] && FG.fx.covers(cards[ev.targetId]))) a.play("heal"); }   // a painted heal plays its own sound
    else if (ev.type === "effect" && ev.kind === "gain" && !ev.stackId && FG.fx && FG.fx.covers && cards[ev.targetId] && FG.fx.covers(cards[ev.targetId])) return;   // the cast's own sound already covers this buff (Oarebt's moves)
    else if (ev.type === "effect" && ev.kind === "gain") a.play(ev.stackId === "rats" ? (FG.fx && FG.fx.sounds("jelloRatPop").cast ? null : "squeak") : ev.stackId ? "stack" : ev.good ? "buff" : "debuff");
    else if (ev.type === "summon") a.play("summon");
    else if (ev.type === "down") a.play("down");
    else if (ev.type === "wave" && ev.index > 0) a.play("wave");
    else if (ev.type === "end") { a.music(null); a.play(ev.result === "won" ? "victory" : "defeat"); if (ev.result === "won") FG.vfx.confetti(); else FG.vfx.defeat(); }
  };

  // a short shake when a card takes damage (bigger for a weakness hit or a big one)
  const jolt = (card, big) => {
    card.classList.remove("jolt", "jolt-big"); void card.offsetWidth; card.classList.add(big ? "jolt-big" : "jolt");
    setTimeout(() => card.classList.remove("jolt", "jolt-big"), 450);
  };
  // before an action plays. Fast: every effect, painted ones included, must have finished (at most 2 s of effect time), so
  // sped-up actions never pile onto each other. Normal speed keeps its usual pacing (the canvas effects only).
  const settle = () => (fast ? FG.vfx.settle(2000 / FAST, true) : FG.vfx.settle(1400));
  let replaying = null;   // the events being played right now (a mid-round perk pick adds what it did to the end)
  const replay = async (events, before) => {
    replaying = events;
    try { await replayAll(events, before); } finally { if (replaying === events) replaying = null; }
  };
  const replayAll = async (events, before) => {
    const units = unitsById();
    let dashed = null;   // the attacker that has stepped forward
    let ratChain = 0;   // rat explosions in a row (the ultimate sets off one per enemy): each one sounds a little higher
    let actCtx = { caster: null, color: "#fff" };   // the action being played, for effects that need the caster
    for (let ix = 0; ix < events.length; ix++) {
      const ev = events[ix], prev = events[ix - 1];
      if (dashed && (ev.type === "act" || (prev && prev.type === "damage" && ev.type !== "damage" && ev.type !== "fx") || ev.type === "stacks" || (ev.type === "effect" && ev.stackId))) { FG.vfx.undash(dashed); dashed = null; await sleep(260); }   // let them get back to their place before anything else shows
      const unit = units[ev.targetId], card = cards[ev.targetId], caster = cards[ev.casterId];
      const say = narrate(ev, units);
      if (say) setBanner(say);
      speakAll(voice.see(ev, units, events.slice(ix + 1, ix + 60)));
      sfxFor(ev);
      const rat = ev.targetId && view.rats[ev.targetId];
      if (ev.type === "summon") {
        view.rats[ev.id] = { hostId: ev.hostId, name: ev.name, hp: ev.hp, maxHp: ev.maxHp };
        drawRats();
        FG.floatText(cards[ev.hostId], `+${ev.name}`, "good");
        chatSay({ sub: true, cls: "good", unit: units[ev.hostId], text: `Gains a <b>${FG.escapeText(ev.name)}</b> companion` });
        await sleep(300);
      } else if (ev.type === "summonAct") {
        const host = cards[ev.hostId];
        host.classList.add("acting");
        await sleep(220);
        host.classList.remove("acting");
      } else if (ev.type === "summonDown") {
        const r = view.rats[ev.id];
        delete view.rats[ev.id];
        drawRats();
        const why = ev.cause === "enemy" ? "is killed" : ev.cause === "replaced" ? "is pushed out" : "scurries off";
        chatSay({ sub: true, cls: "down", unit: { isSummon: true, name: r ? r.name : "Rat" }, text: `${why}` });
        await sleep(300);
      } else if (ev.type === "damage" && rat) {
        rat.hp = ev.hpAfter;
        drawRats();
        FG.floatText(cards[rat.hostId], `-${ev.amount}`, "dmg");
        chatSay({ sub: true, cls: "dmg", unit: { isSummon: true, name: rat.name }, text: `Loses <b>−${ev.amount}</b> HP` });
        await sleep(350);
      } else if (ev.type === "fx") {
        if (ev.style === "ratExplosion") {   // the rats pile onto the target, the pile goes BOOM, the damage numbers follow at once
          const main = cards[ev.primaryId], n = ev.count || 1, others = ev.ids.filter(id => id !== ev.primaryId).map(id => cards[id]).filter(Boolean);
          ratChain += 1;
          if (FG.fx && FG.fx.has("jelloRatBoom") && main) {   // the painted explosion (data/fx-jello.js): more rats, a bigger blast; a chain climbs in pitch
            const ms = FG.fx.playOn("jelloRatBoom", main, { count: n, scale: 0.8 + 0.08 * Math.min(n, 5), pitch: Math.min(10, (ratChain - 1) * 2) });
            setTimeout(() => { if (others.length) FG.fx.playOn("jelloRatSplash", others); FG.floatText(main, `Rats ×${n}!`, "combo"); }, Math.max(0, ms - 20));
            await sleep(ms);
          } else {
            await sleep(FG.vfx.ratsAppear(main));
            FG.audio.play("boom"); shake();
            ev.ids.forEach(id => cards[id] && FG.vfx.explode(cards[id], id === ev.primaryId ? 1 : 0.6));
          }
        } else {
          const color = (FG.ELEMENTS[ev.element] || FG.ELEMENT_NONE).color;
          const painted = FG.FX_GENERIC && FG.fx && FG.fx.has(FG.FX_GENERIC.magic);   // the painted default hits replace the old card sweeps
          if (!ev.style && !painted) ev.ids.forEach((id, i) => cards[id] && FG.playFx(cards[id], ev.kind, color, {
            delay: ev.kind === "split" ? i * 130 : 0, small: ev.kind === "blast" && id !== ev.primaryId }));
          if (ev.kind === "split") await sleep(350 + ev.ids.length * 100);
          else await sleep(80);
        }
      } else if (ev.type === "act") {
        if (!ev.passive) ratChain = 0;   // a new action: Jello's chain of rat explosions starts over
        if (ix > 0 || fast) await settle();   // the previous action's effects must finish before this one starts (Fast: the last replay's too)
        const enemyActs = ev.casterId.startsWith("enemy");
        setRibbon(enemyActs ? "enemy" : ev.ult ? "ult" : "turn");
        const sp = ev.spGain ? ` (+${ev.spGain} SP)` : ev.cost ? ` (−${ev.cost} SP)` : ev.ult ? " (Ultimate)" : "";
        chatSay({ unit: units[ev.casterId], text: `${ev.passive ? "Passive:" : "Uses"} <b>${FG.escapeText(ev.name)}</b>${sp}` });
        let dashing = false, castMs = 0;
        // who this action is about to touch (for the dash and the cast effect)
        const aheadIds = [];
        for (let j = ix + 1; j < events.length && events[j].type !== "act"; j++) {
          const e = events[j];
          if ((e.type === "damage" || e.type === "heal" || (e.type === "effect" && e.kind === "gain")) && cards[e.targetId] && !aheadIds.includes(e.targetId)) aheadIds.push(e.targetId);
        }
        actCtx = { caster, color: (FG.ELEMENTS[ev.element] || FG.ELEMENT_NONE).color, volley: ev.volley || 0, vfx: ev.vfx, shots: 0 };   // volley: Bullet Ballet's shot count
        if (ev.ult && units[ev.casterId]) { FG.vfx.cutIn(units[ev.casterId], ev.name); await sleep(1150); }
        if ((!ev.passive || ev.counter || ev.cast) && caster) {
          const foes = aheadIds.filter(id => units[id].side !== units[ev.casterId].side);
          // melee and slam attacks carry the portrait up to the target first, then the effect plays there
          const approach = ev.approach || (ev.dtype === "physical" ? "melee" : "ranged");
          if (approach !== "ranged" && foes.length) {
            const ms = FG.vfx.dash(caster, foes.map(id => cards[id]), approach);
            if (ms) { dashing = true; dashed = caster; await sleep(ms + 30); }
          }
          const fxTags = (FG.VFX && FG.VFX.fx && FG.VFX.fx[ev.vfx] && FG.VFX.fx[ev.vfx].tags) || [];
          const onAllies = ["fortress", "batonPass", "pepTalk", "rallyingCheer"].includes(ev.vfx) || fxTags.includes("allies");   // casts aimed at the caster's own side
          castMs = FG.vfx.cast(ev.vfx, { caster, targets: (onAllies ? aheadIds : foes).slice(0, 5).map(id => cards[id]), color: actCtx.color,
            opt: ev.stacks != null ? Object.assign({}, ev.vfxOpt, { count: ev.stacks }) : ev.vfxOpt });   // stacks: an attack that grows with them plays for their count (Soul Rend)
          if (castMs && ev.stacks && ev.vfx === "godkingSoulRend") { const main = cards[foes[0]]; setTimeout(() => main && FG.floatText(main, `Dread ×${ev.stacks}!`, "combo"), castMs); }
          if (castMs && ev.stacks && ev.vfx === "saffraAshfall") { const main = cards[foes[0]]; setTimeout(() => main && FG.floatText(main, `Pyre ×${Math.round(ev.stacks)}!`, "combo"), castMs); }
          if (castMs && ["batonPass", "pepTalk"].includes(ev.vfx) && !FG.fx.sounds(ev.vfx).cast) FG.audio.play("cheer");
          if (castMs && ev.vfx === "rallyingCheer") FG.audio.play("cheerBig");
          if (castMs && ev.vfx === "swarm") FG.audio.play("squeakSwarm");   // squeaks for as long as the rats run
          if (!castMs && !dashing && !ev.ult && ev.dtype) {   // a ranged attack with no effect of its own: a short step toward whoever it hits
            dashing = Boolean(FG.vfx.dash(caster, foes.slice(0, 3).map(id => cards[id]), "step"));
            if (dashing) dashed = caster;
          }
        }
        if (caster) caster.classList.add("acting");
        await sleep(castMs || (dashing ? 320 : ev.ult ? 200 : ev.passive ? 250 : 600));
        if (caster) caster.classList.remove("acting");
      } else if (ev.type === "damage" && card) {
        view.hp[ev.targetId] = ev.hpAfter;
        view.shield[ev.targetId] = ev.shieldAfter;
        FG.updateCard(card, unit, view);
        FG.floatText(card, ev.amount ? `-${ev.amount}` : "Blocked", ev.weak ? "weak" : "dmg");
        chatSay({ sub: true, cls: ev.weak ? "weak" : "dmg", unit, text: ev.amount
          ? `Loses <b>−${ev.amount}</b> HP${ev.weak ? " (weak!)" : ""}` : "Takes no damage (shield)" });
        card.classList.add("hit"); setTimeout(() => card.classList.remove("hit"), 400);
        if (ev.amount) jolt(card, ev.weak || ev.amount >= unit.maxHp * 0.15);   // the card shakes a little when it takes damage
        if (FG.DOT_FLASH[ev.vfx]) FG.vfx.dotFlash(card, FG.DOT_FLASH[ev.vfx]);   // Burn, Venom...: the card flashes the debuff's colour
        const shot = actCtx.volley && ev.vfx === actCtx.vfx && FG.fx && FG.fx.has(`${ev.vfx}Shot`);   // a volley (Bullet Ballet): one quick shot per hit, a finish on the last
        if (shot) {
          actCtx.shots += 1;
          FG.fx.playOn(`${ev.vfx}Shot`, card, { caster: actCtx.caster });
          const last = actCtx.shots >= actCtx.volley;
          if (last && FG.fx.has(`${ev.vfx}Finale`)) setTimeout(() => FG.fx.playOn(`${ev.vfx}Finale`, card, { caster: actCtx.caster, count: actCtx.volley }), 70);
          await sleep(last ? 420 : 170);
        } else {
          if (ev.amount && ev.vfx !== "ratExplosion") FG.vfx.impact(card, { vfx: ev.vfx, dtype: ev.dtype, color: (FG.ELEMENTS[ev.element] || FG.ELEMENT_NONE).color, element: ev.element, caster: actCtx.caster, weak: ev.weak, amount: ev.amount });
          await sleep(420);
        }
      } else if (ev.type === "heal" && card) {
        view.hp[ev.targetId] = ev.hpAfter;
        FG.updateCard(card, unit, view);
        if (ev.amount) {   // a heal on someone already at full HP shows nothing
          FG.floatText(card, `+${ev.amount}`, "heal");
          if (!(FG.fx && FG.fx.covers && FG.fx.covers(card))) FG.vfx.heal(card);   // a painted heal (Erlyn's moves) already shows on this card
          chatSay({ sub: true, cls: "heal", unit, text: `Recovers <b>+${ev.amount}</b> HP` });
          await sleep(350);
        }
      } else if (ev.type === "dodge" && card) {   // an enemy attack missed (Polar's dodge, [Waltz]): no damage, the card side-steps
        FG.floatText(card, "Dodged!", "dodge");
        chatSay({ sub: true, cls: "heal", unit, text: "Dodges the attack!" });
        if (FG.fx && FG.fx.has("polarDodge")) FG.fx.playOn("polarDodge", card);   // the card side-steps (a "step" motion), leaving a mint ghost where it stood
        else { card.classList.remove("dodging"); void card.offsetWidth; card.classList.add("dodging"); setTimeout(() => card.classList.remove("dodging"), 640); FG.audio.play("swingPhys"); }
        await sleep(420);
      } else if (ev.type === "hpCost" && card) {   // an ability paid for with HP (Godking's skills)
        view.hp[ev.targetId] = ev.hpAfter;
        FG.updateCard(card, unit, view);
        FG.floatText(card, `-${ev.amount}`, "dmg");
        chatSay({ sub: true, cls: "dmg", unit, text: `Pays <b>−${ev.amount}</b> HP` });
        await sleep(300);
      } else if (ev.type === "skip" && card) {   // a sleeping unit loses its turn
        const para = ev.reason === "paralyzed", stag = ev.reason === "staggered";
        FG.floatText(card, stag ? "Staggered!" : para ? "Paralyzed!" : "Zzz...", "bad");
        if (para) { FG.vfx.paralyzed(card); FG.vfx.dotFlash(card, FG.DOT_FLASH.paralyzed); }
        chatSay({ sub: true, cls: "down", unit, text: stag ? "Is staggered and loses the turn" : para ? "Is paralyzed and loses the turn" : "Is asleep and loses the turn" });
        if (!unit.effects.some(x => x.type === "sleep")) { card.classList.remove("asleep"); FG.vfx.setSleeping(card, false); }
        await sleep(700);
      } else if (ev.type === "burrow" && card) {   // the Dune Tyrant goes underground (out of reach) or comes back up
        card.classList.toggle("burrowed", ev.hidden);
        if (!ev.hidden) { FG.floatText(card, "Surfaces!", "bad"); chatSay({ sub: true, cls: "bad", unit, text: "Bursts out of the sand" }); }
        FG.audio.play(ev.hidden ? "debuff" : "boom");
        await sleep(ev.hidden ? 450 : 300);
      } else if (ev.type === "enrage" && card) {   // a boss below half HP changes its pattern
        card.classList.add("enraged");
        FG.floatText(card, "Enraged!", "bad"); jolt(card, true); FG.audio.play("boom");
        FG.vfx.banner("Enraged!", `${ev.name}: faster, stronger, new attack pattern`);
        chatSay({ system: ev.say || `${ev.name} is enraged!` });
        await sleep(900);
      } else if (ev.type === "orb") {   // Chaos tier: the orb appears, counts down, cracks, shatters or moves
        orbView = ev.what === "gone" ? null : { carrierId: ev.carrierId, count: ev.count, max: ev.max, crack: ev.crack, crackMax: ev.crackMax, name: ev.name };
        drawOrb();
        const oc = orbView && cards[orbView.carrierId], ou = orbView && units[orbView.carrierId];
        if (ev.what === "appear" && ou) chatSay({ system: `${ou.name} carries a Chaos Orb: ${ev.name} in ${ev.count} actions. ${orbHow(ou)}` });
        if (ev.what === "move" && ou) chatSay({ system: `The Chaos Orb moves to ${ou.name}` });
        if (ev.what === "tick" && ev.count <= 3 && oc) { FG.floatText(oc, `${ev.name} in ${ev.count}!`, "bad"); await sleep(250); }
        if (ev.what === "crack" && oc) {   // a weakness hit chips it: the orb shudders and says how far along the crack is
          const orb = oc.querySelector(".chaos-orb");
          if (orb) orb.classList.add("cracking");
          FG.floatText(oc, `Crack ${Math.round(100 * ev.crack / ev.crackMax)}%`, "unique");
          FG.audio.play("weakCrack");
          await sleep(200);
        }
        if (ev.what === "shatter" && oc) {
          shatterBurst(oc); jolt(oc, true); FG.audio.play("boom"); FG.audio.play("weakCrack");
          FG.vfx.banner("Orb shattered!", `${ou ? ou.name : ""} is Staggered`);
          chatSay({ system: `The Chaos Orb shatters! ${ou ? ou.name : ""} is Staggered` });
          await sleep(800);
        }
      } else if (ev.type === "cataclysm" && cards[ev.carrierId]) {   // Chaos tier: the orb ran out
        jolt(cards[ev.carrierId], true); shake(); FG.audio.play("boom");
        FG.vfx.banner(ev.name, ev.say || "");
        chatSay({ system: `${units[ev.carrierId] ? units[ev.carrierId].name : ""} unleashes ${ev.name}!` });
        await sleep(1000);
      } else if (ev.type === "pause") {
        await sleep(ev.ms);
      } else if (ev.type === "charge" && card) {   // a character's own resource changed (DRLa's [Tidal Charge])
        view.charge[ev.targetId] = ev.count;
        FG.updateCard(card, unit, view);
        if (!ev.silent) { const T = Object.values(FG.CHARGE_TYPES).find(c => c.name === ev.name); FG.floatText(card, `${ev.name} ${ev.count}/${ev.max}`, T && T.unique ? "unique" : "good"); await sleep(250); }
      } else if (ev.type === "stacks" && card) {
        (view.stacks[ev.targetId] = view.stacks[ev.targetId] || {})[ev.stackId] = ev.stackCount;
        FG.updateCard(card, unit, view);
        await sleep(200);
      } else if (ev.type === "effect" && card) {
        if (ev.stackId) { (view.stacks[ev.targetId] = view.stacks[ev.targetId] || {})[ev.stackId] = ev.stackCount; FG.updateCard(card, unit, view); }
        if (ev.shieldAfter !== undefined) { view.shield[ev.targetId] = ev.shieldAfter; FG.updateCard(card, unit, view); }
        FG.floatText(card, ev.label, Object.values(FG.NAMED_BUFFS).some(b => b.aura && b.name === ev.name) ? "unique" : ev.good ? "good" : "bad");
        if (ev.name === "Asleep" && ev.kind === "gain") { card.classList.add("asleep"); FG.vfx.setSleeping(card, true); }
        if (ev.kind === "gain" || (ev.kind === "extend" && ev.good)) FG.vfx.effect(card, ev, actCtx.caster, actCtx.color);
        const nm = `<b>${FG.escapeText(ev.name || ev.label)}</b>`;
        chatSay({ sub: true, cls: ev.good ? "good" : "bad", unit, text: ev.kind === "refresh" ? `${nm} refreshed` : ev.kind === "extend" ? `${nm}`
          : ev.kind === "dispel" ? `Loses ${nm} (pushed out)` : ev.kind === "fail" ? `${nm} fails (no free unique slot)` : ev.kind === "keep" ? `Already has ${nm} (it cannot be refreshed)` : ev.good ? `Gains ${nm}` : `Suffers ${nm}` });
        await sleep(ev.stackId ? 320 : 180);
      } else if (ev.type === "down" && card) {
        view.down[ev.targetId] = true;
        chatSay({ sub: true, cls: "down", unit, text: "Is defeated" });
        if (unit && unit.side === "enemy" && card.closest(".enemy-slot")) removeEnemy(card, unit);
        else FG.updateCard(card, unit, view);
        await sleep(350);
      } else if (ev.type === "reinforce") {   // Endless: the next enemy drops into the spot of the one that fell
        const fresh = S.enemies.find(e => e.id === ev.id);
        const old = shownEnemies[ev.slot], oldSlot = old && cards[old.id] && cards[old.id].closest(".enemy-slot");
        await sleep(380);
        const slot = document.createElement("div");
        slot.className = "enemy-slot dropping";
        slot.innerHTML = '<div class="intent"></div>';
        const fc = FG.makeCard(fresh);
        fc.onclick = () => onCardClick(fresh.id);
        cards[fresh.id] = fc;
        slot.append(fc);
        if (oldSlot) oldSlot.replaceWith(slot); else FG.$("enemy-row").append(slot);
        shownEnemies[ev.slot] = fresh;
        units[fresh.id] = fresh;
        view.hp[fresh.id] = fresh.maxHp; view.shield[fresh.id] = 0; view.down[fresh.id] = false;
        FG.updateCard(fc, fresh, view);
        fitNames();
        chatSay({ system: `${ev.boss ? "Boss! " : ev.mini ? "Mini-boss! " : ""}${ev.name} drops in${ev.mini ? ", carrying a perk" : ""}${ev.left ? ` (${ev.left} more to come)` : ev.boss ? "" : " (the last one before the boss)"}` });
        if (ev.boss) { FG.vfx.banner(ev.name, ev.title || "Boss"); FG.audio.music("boss"); }
        else if (ev.mini) FG.vfx.banner(ev.name, "Mini-boss");
        setTimeout(() => slot.classList.remove("dropping"), 700);
        await sleep(520);
      } else if (ev.type === "flee" && card) {
        FG.vfx.vanish(card, "#c9b48a");
        card.closest(".enemy-slot").classList.add("leaving");
        chatSay({ sub: true, cls: "down", unit, text: "Flees" });
        await sleep(200);
      } else if (ev.type === "revive" && card) {
        view.down[ev.targetId] = false; view.hp[ev.targetId] = ev.hpAfter;
        FG.updateCard(card, unit, view);
        FG.floatText(card, "Back up!", "heal");
        chatSay({ sub: true, cls: "heal", unit, text: `Gets back up with <b>${ev.hpAfter}</b> HP` });
        await sleep(450);
      } else if (ev.type === "drop") {   // the Gauntlet's mini-boss fell: the fight pauses for its perk pick
        if (card) FG.floatText(card, "Perk dropped!", "unique");
        const now = S.phase === "player" || S.phase === "enemy";   // it fell on the round's last action: picked after the round
        chatSay({ system: now ? "The mini-boss dropped a perk!" : "The mini-boss dropped a perk! Pick it once the round is won." });
        await sleep(650);
        if (now && S.endless.dropsPending > 0) await dropPick();
      } else if (ev.type === "item") {
        flashItem(ev.id);
        chatSay({ system: `${ev.name}${ev.say ? `: ${ev.say}` : ""}` });
        await sleep(250);
      } else if (ev.type === "end") {
        FG.vfx.clearTethers(false);
        chatSay({ system: ev.result === "won" ? (run ? `Round ${run.round} cleared!` : "Victory!") : "Defeat" });
      } else if (ev.type === "wave") {
        if (ev.index > 0) {
          setBanner(`Wave ${ev.index + 1}`);
          FG.vfx.banner(`Wave ${ev.index + 1}`, S.enemies.filter(e => FG.isBossUnit(e)).map(e => e.title ? `${e.name}, ${e.title}` : e.name).join(" · "));
          chatSay({ system: `Wave ${ev.index + 1}: ${S.enemies.map(e => e.name).join(", ")}` });
          await sleep(700);
          shownEnemies = S.enemies;
          waveMusic();
          buildEnemyRow();
          for (const u of S.enemies) { view.hp[u.id] = u.hp; view.shield[u.id] = 0; view.down[u.id] = false; FG.updateCard(cards[u.id], u, view); }
          Object.assign(units, unitsById());
          await sleep(500);
        }
      }
    }
    if (dashed) { FG.vfx.undash(dashed); await sleep(260); }
    closeEmptySpots();
    await settle();
  };

  // The score's three parts under the total, each with a bar and what it measures (title tooltip)
  FG.scoreParts = sc => {
    const cfg = FG.SCORING.parts, parts = [
      ["Tempo", sc.tempo, cfg.tempo, "Actions taken against your team's par"],
      ["Safety", sc.safety, cfg.safety, "How low your party's HP fell (allies down count too), against what this team usually keeps"],
      ["Mastery", sc.mastery, cfg.mastery, "Heavy hits survived, exposed enemies focused, SP not wasted, Chaos orbs shattered"]];
    return `<div class="score-parts">${parts.map(([name, v, max, why]) => `<div class="score-part" title="${why}"><span class="sp-name">${name}</span><span class="sp-num">${v.toLocaleString()}<small> / ${max.toLocaleString()}</small></span><span class="sp-bar"><i style="width:${Math.round(100 * v / max)}%"></i></span></div>`).join("")}</div>`;
  };
  const showResult = () => {
    if (climbing()) { FG.AscensionUI.fightOver(FG.$("result"), S, run); return; }   // Ascension: back to the climb
    if (run) { FG.EndlessUI.roundOver(FG.$("result"), S, run); return; }   // Endless: the item pick or the end of the run
    const won = S.result === "won";
    const st = FG.battleStats(S);
    const sc = won ? FG.battleScore(S, st) : null;
    let best = 0, newBest = false;
    if (sc) {
      const key = FG.stageBestKey(encounter);
      try {
        const old = (() => { try { return JSON.parse(localStorage.getItem(`${key} record`) || "null"); } catch (e) { return null; } })();
        best = old && old.v !== FG.SCORE_VERSION ? 0 : Number(localStorage.getItem(key)) || 0;   // a best from an older score formula does not count: the first win under the new one replaces it
        if (sc.total > best) {   // a new best: its score, and the team that set it (shown on the stage screen)
          newBest = best > 0; best = sc.total; localStorage.setItem(key, String(best));
          localStorage.setItem(`${key} record`, JSON.stringify({ v: FG.SCORE_VERSION, score: sc.total, grade: sc.grade, team: S.allies.map(a => a.name), actions: st.actions, at: new Date().toISOString() }));
        }
      } catch (e) { best = 0; }
    }
    const box = FG.$("result");
    box.hidden = false;
    const n = v => v.toLocaleString();
    const enc = S.encounter || encounter || {};
    box.innerHTML = `<div class="result-card ${won ? "won" : "lost"}">
      <div class="result-ribbon"><h2>${won ? "Victory!" : "Defeat"}</h2></div>
      ${enc.name ? `<div class="result-stage">${FG.escapeText(enc.name)}${enc.difficulty ? ` <span class="diff ${enc.difficulty.toLowerCase()}">${enc.difficulty}</span>` : ""}</div>` : ""}
      <p class="result-sub">${won ? `Cleared in ${st.actions} actions with ${st.standing} of ${S.allies.length} standing` : "Your party fell. Try a different lineup or order."}</p>
      ${FG.statTable(st)}
      ${sc ? `<div class="score-box"><div class="score-label">Score</div><div class="score-num" id="score-num">0</div><div class="score-grade g${sc.grade}">${sc.grade}</div>${FG.scoreParts(sc)}${best ? `<div class="score-best">${newBest ? "New best!" : `Best: ${n(best)}`}</div>` : ""}</div>` : ""}
      <div class="setup-actions">
        <button class="btn primary" id="again">Play again</button>
        <button class="btn" id="change">Change party</button>
        <button class="btn" id="export-log" title="Download this fight as a JSON file (every decision, the board at each turn, the result). Send it to the developer to help balance the game.">Export log</button>
      </div></div>`;
    if (sc) {   // the score counts up
      const el = FG.$("score-num"), t0 = performance.now(), dur = fast ? 200 : 1400;
      const step = now => { const k = Math.min(1, (now - t0) / dur); el.textContent = n(Math.round(sc.total * (1 - Math.pow(1 - k, 3)))); if (k < 1) requestAnimationFrame(step); };
      requestAnimationFrame(step);
    }
    FG.$("again").onclick = () => FG.startBoard(team, encounter, relicId);
    FG.$("change").onclick = () => FG.showSetup();
    if (won && enc.chaos && enc.hardOf && FG.checkChaosSkins) {   // a Chaos stage cleared: the Chaos skins it rewards, for the party's characters
      const fresh = FG.checkChaosSkins(enc.hardOf, S.allies.map(a => a.name));
      const next = () => { const f = fresh.shift(); if (f) FG.skinUnlockPop(box, FG.characters.find(c => c.name === f.character), f.skin, next); };
      next();
    }
    FG.$("export-log").onclick = () => FG.battleLog.download(S, { score: sc || null });
  };
  FG.board = { state: () => S, refresh: () => { syncView(); refreshAll(); }, busy: () => busy, perform: (key, targetId) => perform(key, targetId) };   // used by the dev panel and UI checks
})();
