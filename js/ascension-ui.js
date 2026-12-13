// Ascension mode screens (engine: js/engine/ascension.js, numbers: data/ascension.js): the menu, the leader pick, recruits,
// the world map (the fork between acts), the act map of nodes, campfires, perk picks and the end of a run.
// Fights are played on the normal battle board (js/battle-board.js), which calls fightOver() when one ends.
(() => {
  const A = () => FG.ASCENSION, AS = () => FG.Ascension, ITEMS = () => FG.ENDLESS_ITEMS;
  const esc = s => FG.escapeText(String(s));
  const charByName = n => FG.characters.find(c => c.name === n);
  const root = () => FG.$("screen-ascension");
  const BEST_KEY = "floofquest-ascension-best";
  const best = () => { try { return JSON.parse(localStorage.getItem(BEST_KEY) || "null"); } catch (e) { return null; } };
  let run = null;        // the run on screen (also a finished one, until the player leaves its end screen)
  let picking = false;   // the leader pick of a new run is open
  let launch = false;    // a fight is to start now (not when the player just left the board: then the menu, with Continue)
  const NODE = {
    battle: { icon: "⚔️", name: "Battle", text: "A fight. Win it for a perk pick." },
    elite: { icon: "💀", name: "Elite", text: "A tougher fight, with more enemies. Win it for a Gold pick (or better)." },
    campfire: { icon: "🔥", name: "Campfire", text: "Fallen allies get back up. Then rest (heal) or forage (a perk pick), and swap in your reserve." },
    treasure: { icon: "💎", name: "Treasure", text: "A free perk pick, Silver or better." },
    boss: { icon: "👑", name: "Boss", text: "The act's boss. Beat it to move on up the mountain." },
  };

  const biome = id => A().biomes[id];
  const save = () => { if (run && run.status !== "won" && run.status !== "lost") AS().save(run); };

  // A yes / no question in the page (the Android WebView ignores window.confirm)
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
    root().append(box);
  };

  // ---- pieces ----

  // The party: faces with an HP bar (the leader has a crown), then the reserve, smaller.
  const partyStrip = () => {
    const one = (name, st, opts = {}) => {
      const c = charByName(name), max = AS().maxHp(run, name), now = !st.alive ? 0 : st.hp == null ? max : st.hp;
      return `<span class="asc-member ${st.alive ? "" : "down"} ${opts.reserve ? "reserve" : ""}" title="${esc(`${name}: ${st.alive ? `${now} / ${max} HP` : "Down (a campfire gets them back up)"}`)}">
        <span class="es-face" style="background-image:url('${c.image}')">${name === run.leader ? `<i class="asc-crown" title="Leader">👑</i>` : ""}</span>
        <span class="asc-hp"><i style="width:${Math.round(100 * now / max)}%"></i></span>
        <small>${esc(name)}</small></span>`;
    };
    return `<div class="asc-party">${run.team.map((n, i) => one(n, run.allies[i])).join("")}
      ${run.reserve.length ? `<span class="asc-res-label">Reserve</span>${run.reserve.map(r => one(r.name, r, { reserve: true })).join("")}` : ""}</div>`;
  };
  const perkChips = () => {
    if (!run.items.length) return "";
    return `<details class="asc-perks"><summary>Perks (${run.items.length})</summary><div class="ee-chips">${run.items.map(id => {
      const it = ITEMS()[id], T = FG.ENDLESS.tiers[it.tier];
      return `<span class="ee-chip t-${it.tier}" data-tip-name="${esc(`${it.name} · ${T.name}`)}" data-tip-desc="${esc(it.text)}" title="${esc(it.text)}"><img src="${FG.asset(FG.Endless.itemIcon(id))}" alt="">${esc(it.name)}</span>`;
    }).join("")}</div></details>`;
  };
  const head = (title, back = true) => `<div class="screen-head"><h2>${esc(title)}</h2>${back ? `<button class="btn" id="asc-back">← Menu</button>` : ""}</div>`;
  const wireBack = () => { const b = FG.$("asc-back"); if (b) b.onclick = () => { run = null; picking = false; render(); }; };
  const bg = () => { const b = run && biome(run.biome); root().style.setProperty("--asc-bg", b ? `url('${FG.asset(b.bg)}')` : "none"); root().classList.toggle("asc-has-bg", Boolean(b)); };

  // ---- the screens ----

  const render = () => {
    root().innerHTML = "";
    if (!run && picking) return renderLeaderPick();
    if (!run) return renderMenu();
    bg();
    if (run.status === "fighting" && !launch) { run = null; return renderMenu(); }
    launch = false;
    ({ recruit: renderRecruit, world: renderWorld, map: renderMap, campfire: renderCampfire, picking: renderPick, fighting: startFight, won: renderEnd, lost: renderEnd })[run.status]();
  };

  const renderMenu = () => {
    root().classList.remove("asc-has-bg");
    const saved = AS().load(), b = best();
    root().innerHTML = `${head("Ascension", false).replace("</div>", `<button class="btn" id="asc-home">← Back</button></div>`)}
      <div class="panel endless-menu asc-menu">
        <img class="asc-menu-map" src="${FG.asset(A().worldMap)}" alt="">
        <div class="asc-menu-text">
        <p class="endless-pitch">Climb the mountain to <b>Frostfang Peak</b>, act by act. Pick a <b>leader</b>, then a path up each act's map: fights, elites, campfires and treasure, and a <b>boss</b> at the top. Companions join along the way, perks make the party stronger, HP carries over, and the fallen get back up at campfires.
        Reach the summit to unlock an <b>Ascension skin</b> for your leader.</p>
        ${saved ? `<div class="endless-saved">
            <div class="es-faces">${saved.team.map((n, i) => `<span class="es-face ${saved.allies[i].alive ? "" : "down"}" style="background-image:url('${charByName(n).image}')" title="${esc(n)}"></span>`).join("")}</div>
            <div class="es-info"><b>Climb in progress</b><span>Act ${saved.act + 1} of ${A().route.length} · ${esc(biome(saved.biome).name)} · ${saved.items.length} perk${saved.items.length === 1 ? "" : "s"}</span></div>
            <button class="btn primary" id="a-continue">Continue</button>
            <button class="btn" id="a-abandon">Abandon</button>
          </div>` : ""}
        <div class="setup-actions"><button class="btn ${saved ? "" : "primary"}" id="a-new">New climb</button></div>
        ${b ? `<p class="endless-best">Best climb: <b>${b.won ? "reached the summit" : `Act ${b.act + 1}, ${esc(biome(b.biome).name)}`}</b> led by ${esc(b.leader)}</p>` : ""}
        <p class="muted endless-note">Ascension is brand new: placeholder bosses, numbers and events will change. Mystery events, merchants, shrines and story scenes are on the way.</p>
        </div>
      </div>`;
    FG.$("asc-home").onclick = () => FG.show("home");
    FG.$("a-new").onclick = () => {
      const go = () => { AS().clear(); picking = true; render(); };
      if (saved) ask("Start a new climb?", "The climb in progress will be lost.", "New climb", go); else go();
    };
    if (saved) {
      FG.$("a-continue").onclick = () => { run = saved; launch = true; render(); };
      FG.$("a-abandon").onclick = () => ask("Abandon this climb?", "It can't be brought back.", "Abandon", () => { AS().clear(); renderMenu(); });
    }
  };

  const charCard = (c, attrs) => `<button class="asc-char" ${attrs} style="--el:${FG.ELEMENTS[c.element].color}">
      <img src="${c.image}" alt=""><b>${esc(c.name)}</b><span>${FG.elementIcon(c.element)} ${esc(c.element)} · ${esc(c.role)}</span></button>`;

  const renderLeaderPick = () => {
    root().classList.remove("asc-has-bg");
    const list = FG.characters.filter(FG.isPlayable);
    root().innerHTML = `${head("Choose your leader")}
      <div class="panel asc-panel">
        <p class="muted asc-lead">Your leader climbs the whole way and never leaves the party. Reach the summit to unlock their <b>Ascension skin</b>. Before the first fight, a companion joins.</p>
        <div class="asc-chars">${list.map(c => charCard(c, `data-leader="${esc(c.name)}"`)).join("")}</div>
      </div>`;
    wireBack();
    root().querySelectorAll("[data-leader]").forEach(b => b.onclick = () => { run = AS().newRun(b.dataset.leader); picking = false; save(); render(); });
  };

  const renderRecruit = () => {
    const first = run.team.length === 1 && run.act === 0;
    const into = run.team.length < 3 ? "joins the party" : "joins your reserve (swap them in at a campfire)";
    root().innerHTML = `${head(first ? "A companion" : "A new face")}
      <div class="panel asc-panel">
        ${partyStrip()}
        <p class="asc-lead">${first ? `${esc(run.leader)} won't climb alone. Who comes along?` : "Someone on the road wants to climb with you."} The one you pick ${into}.</p>
        <div class="asc-chars three">${run.recruitOffer.map(n => charCard(charByName(n), `data-recruit="${esc(n)}"`)).join("")}</div>
        <div class="setup-actions"><button class="btn" id="asc-skip">${first ? "Climb alone" : "No thanks"}</button></div>
      </div>`;
    wireBack();
    root().querySelectorAll("[data-recruit]").forEach(b => b.onclick = () => { AS().recruit(run, b.dataset.recruit); save(); render(); });
    FG.$("asc-skip").onclick = () => {
      const go = () => { AS().recruit(run, null); save(); render(); };
      if (first) ask("Climb alone?", "A party of one meets weaker enemies, but it is still a lot harder.", "Climb alone", go); else go();
    };
  };

  // The world map: where the party has been, and (between acts) the fork to choose.
  const worldMap = (forks = []) => {
    const spot = id => A().mapSpots[id];
    const trail = run.path.map(spot);
    const line = trail.map(([x, y]) => `${x},${y}`).join(" ");
    return `<div class="asc-world">
      <img src="${FG.asset(A().worldMap)}" alt="">
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><polyline points="${line}" /></svg>
      ${Object.keys(A().biomes).map(id => { const [x, y] = spot(id), been = run.path.includes(id), here = id === run.biome, open = forks.includes(id);
        return `<${open ? "button" : "span"} class="asc-spot ${been ? "been" : ""} ${here ? "here" : ""} ${open ? "open" : ""}" ${open ? `data-go="${id}"` : ""} style="left:${x}%;top:${y}%">
          <i></i><b>${esc(biome(id).name)}</b></${open ? "button" : "span"}>`; }).join("")}
    </div>`;
  };

  const renderWorld = () => {
    const forks = AS().forks(run);
    root().innerHTML = `${head(`Act ${run.act + 2}: choose the way`)}
      <div class="panel asc-panel asc-world-panel">
        ${partyStrip()}
        <p class="asc-lead">${esc(biome(run.biome).name)} is behind you. The path splits: pick where to climb next.</p>
        ${worldMap(forks)}
        <div class="asc-fork">${forks.map(id => `<button class="btn primary" data-go="${id}">${esc(biome(id).name)}<small>${esc(biome(id).intro)}</small></button>`).join("")}</div>
      </div>`;
    wireBack();
    root().querySelectorAll("[data-go]").forEach(b => b.onclick = () => { AS().chooseBiome(run, b.dataset.go); run.introSeen = false; save(); render(); });
  };

  // The act map: floors from the bottom up, lines between the nodes, the boss on top.
  const renderMap = () => {
    const { nodes } = run.map, F = A().floors, W = A().lanes;
    const open = new Set(AS().choices(run)), seen = new Set(run.visited);
    const jitter = id => { let h = 0; for (const ch of run.seed + id) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return ((h % 100) / 100 - 0.5); };
    const pos = n => n.type === "boss" ? [50, 6] : [((n.lane + 0.5) / W) * 100 + jitter(n.id) * 9, 94 - (n.floor / F) * 80 + jitter(n.id + "y") * 3];
    const at = Object.fromEntries(nodes.map(n => [n.id, pos(n)]));
    const edges = nodes.flatMap(n => n.next.map(m => {
      const taken = seen.has(n.id) && (seen.has(m) || run.pos === m), next = run.pos === n.id && open.has(m);
      return `<line x1="${at[n.id][0]}" y1="${at[n.id][1]}" x2="${at[m][0]}" y2="${at[m][1]}" class="${taken ? "taken" : ""} ${next || (run.pos == null && false) ? "next" : ""}" />`;
    })).join("");
    const node = n => {
      const t = NODE[n.type], [x, y] = at[n.id], here = run.pos === n.id;
      const cls = `asc-node t-${n.type} ${open.has(n.id) ? "open" : ""} ${seen.has(n.id) ? "seen" : ""} ${here ? "here" : ""}`;
      const tip = `${t.name}: ${t.text}`;
      return `<button class="${cls}" ${open.has(n.id) ? `data-node="${n.id}"` : "disabled"} style="left:${x}%;top:${y}%" title="${esc(tip)}" aria-label="${esc(tip)}">
        <span>${n.type === "boss" ? `<img src="${FG.enemyArt(FG.enemies[biome(run.biome).boss], true)}" alt="">` : t.icon}</span></button>`;
    };
    const b = biome(run.biome);
    root().innerHTML = `${head(`Act ${run.act + 1} · ${b.name}`)}
      <div class="asc-map-wrap">
        <div class="asc-side">
          ${partyStrip()}
          ${perkChips()}
          ${!run.introSeen ? `<p class="asc-intro">${esc(b.intro)}</p>` : ""}
          <div class="asc-legend">${Object.entries(NODE).map(([k, t]) => `<span title="${esc(t.text)}"><i class="t-${k}">${t.icon}</i>${t.name}</span>`).join("")}</div>
          <p class="asc-hint">${open.size ? "Pick a glowing node to move there." : ""}</p>
          <button class="btn" id="asc-worldbtn">World map</button>
        </div>
        <div class="asc-map" style="--rows:${F + 1}">
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">${edges}</svg>
          ${nodes.map(node).join("")}
        </div>
      </div>`;
    wireBack();
    root().querySelectorAll("[data-node]").forEach(btn => btn.onclick = () => { run.introSeen = true; AS().enter(run, btn.dataset.node); save(); launch = true; render(); });
    FG.$("asc-worldbtn").onclick = () => showWorldPop();
    const here = root().querySelector(".asc-node.open") || root().querySelector(".asc-node.here");   // phones: the map scrolls, start at the party
    if (here && here.scrollIntoView) here.scrollIntoView({ block: "center" });
  };
  const showWorldPop = () => {
    const box = document.createElement("div");
    box.className = "result endless-overlay asc-world-pop";
    box.innerHTML = `<div class="result-card won"><div class="result-ribbon"><h2>The mountain</h2></div>${worldMap()}<div class="setup-actions"><button class="btn primary" data-a="close">Back to the map</button></div></div>`;
    box.onclick = e => { if (e.target === box || e.target.closest("[data-a]")) box.remove(); };
    root().append(box);
  };

  const renderCampfire = () => {
    const cf = run.campfire, healPct = Math.round(A().campfire.heal * 100);
    const swaps = run.reserve.map((r, ri) => `<div class="asc-swap"><span class="es-face" style="background-image:url('${charByName(r.name).image}')"></span><b>${esc(r.name)}</b>
      ${run.team.map((n, ti) => n === run.leader ? "" : `<button class="btn" data-swap="${ti}:${ri}">Swap for ${esc(n)}</button>`).join("")}</div>`).join("");
    root().innerHTML = `${head("Campfire")}
      <div class="panel asc-panel asc-camp">
        <div class="asc-fire" aria-hidden="true">🔥</div>
        ${cf.revived.length ? `<p class="asc-lead"><b>${cf.revived.map(esc).join(" and ")}</b> ${cf.revived.length === 1 ? "gets" : "get"} back up by the fire (${Math.round(A().campfire.revive * 100)}% HP).</p>` : `<p class="asc-lead">The party sits down by the fire.</p>`}
        ${partyStrip()}
        ${swaps ? `<h3 class="ee-head">Reserve</h3><div class="asc-swaps">${swaps}</div>` : ""}
        <div class="asc-camp-choice">
          <button class="btn primary" id="cf-rest">Rest<small>Everyone heals ${healPct}% of their Max HP</small></button>
          <button class="btn primary" id="cf-forage">Forage<small>A perk pick (Silver or better)</small></button>
        </div>
      </div>`;
    wireBack();
    FG.$("cf-rest").onclick = () => { AS().camp(run, "rest"); save(); render(); };
    FG.$("cf-forage").onclick = () => { AS().camp(run, "forage"); save(); render(); };
    root().querySelectorAll("[data-swap]").forEach(b => b.onclick = () => { const [t, r] = b.dataset.swap.split(":").map(Number); AS().swap(run, t, r); save(); render(); });
  };

  const renderPick = () => {
    const o = run.offer, t = FG.ENDLESS.tiers[o.tier];
    const title = { battle: "Victory!", elite: "Elite down!", boss: `${biome(run.biome).name} cleared!`, treasure: "Treasure!" }[o.source] || "A perk";
    root().innerHTML = `${head(title)}
      <div class="panel asc-panel">
        ${partyStrip()}
        <div class="ep-tier" style="--tier:${t.color}">${t.name} pick</div>
        <div class="ep-cards">${o.items.map(id => FG.EndlessUI.itemCard(id, { button: true })).join("")}</div>
        <div class="setup-actions">
          <button class="btn" id="ap-reroll" ${AS().canReroll(run) ? "" : "disabled"}>${run.rerolled ? "Rerolled" : AS().canReroll(run) ? "Reroll (1)" : "No reroll on Prismatic"}</button>
          <button class="btn" id="ap-skip">Skip</button>
        </div>
        ${perkChips()}
      </div>`;
    wireBack();
    root().querySelectorAll("[data-take]").forEach(b => b.onclick = () => { AS().pick(run, b.dataset.take); save(); render(); });
    FG.$("ap-reroll").onclick = () => { AS().reroll(run); save(); render(); };
    FG.$("ap-skip").onclick = () => ask("Skip this perk?", "You won't get another pick for this one.", "Skip", () => { AS().pick(run, null); save(); render(); });
  };

  const startFight = () => {
    const resume = Boolean(run.roundStart);
    FG.startBoard(run.team.map(charByName), null, "", { endless: run, resume });
  };

  // ---- the board calls this when a fight is over ----
  const fightOver = (box, S, r) => {
    run = r;
    if (!S.ascensionHandled) {
      S.ascensionHandled = true;
      AS().endFight(run, S);
      if (run.status === "won" || run.status === "lost") { AS().clear(); recordBest(); }
      else save();
    }
    FG.show("ascension");
  };

  const recordBest = () => {
    const b = best(), score = run.status === "won" ? 99 : run.act;
    if (b && (b.won ? 99 : b.act) >= score) return;
    try { localStorage.setItem(BEST_KEY, JSON.stringify({ won: run.status === "won", act: run.act, biome: run.biome, leader: run.leader, team: run.team, at: new Date().toISOString() })); } catch (e) { /* not saved */ }
  };

  // The end of a climb: the summit (and the leader's skin), or where the party fell.
  const renderEnd = () => {
    const won = run.status === "won", leader = charByName(run.leader);
    const skins = (FG.SKINS[run.leader] || []).filter(sk => sk.ascended);
    const fights = run.history.length;
    root().innerHTML = `${head(won ? "The summit!" : "The climb is over")}
      <div class="panel asc-panel asc-end ${won ? "won" : ""}">
        ${worldMap()}
        <p class="asc-lead">${won ? `<b>${esc(run.leader)}</b> stands on Frostfang Peak.` : `The party fell in <b>${esc(biome(run.biome).name)}</b> (Act ${run.act + 1}).`} ${fights} fight${fights === 1 ? "" : "s"} won, ${run.items.length} perk${run.items.length === 1 ? "" : "s"}.</p>
        ${partyStrip()}
        ${won ? (skins.length ? `<h3 class="ee-head">Choose ${esc(run.leader)}'s Ascension skin</h3>
          <div class="asc-skins">${skins.map(sk => `<button class="asc-skin" data-skin="${esc(sk.id)}"><span class="asc-portrait">${FG.ascendHalo(sk.ascended)}<img src="${FG.asset(sk.image)}" alt="">${FG.ascendFx(sk.ascended, 8)}</span><b>${esc(sk.name)}</b>${FG.isSkinUnlocked && FG.isSkinUnlocked(sk) ? "<small>Already yours</small>" : ""}</button>`).join("")}</div>`
          : `<p class="muted">${esc(leader.name)}'s Ascension skin isn't painted yet: it will be waiting for you once it is.</p>`) : ""}
        ${perkChips()}
        <div class="setup-actions"><button class="btn primary" id="ae-new">New climb</button><button class="btn" id="ae-menu">Ascension menu</button></div>
      </div>`;
    FG.$("ae-new").onclick = () => { run = null; picking = true; render(); };
    FG.$("ae-menu").onclick = () => { run = null; render(); };
    root().querySelectorAll("[data-skin]").forEach(b => b.onclick = () => {
      const sk = skins.find(s => s.id === b.dataset.skin);
      FG.unlockAscensionSkin(leader.name, sk.id);
      FG.skinUnlockPop(root(), leader, sk, () => render());
    });
  };

  FG.AscensionUI = { render: () => { render(); }, fightOver, current: () => run };
})();
