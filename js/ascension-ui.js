// Ascension mode screens (engine: js/engine/ascension.js, numbers: data/ascension.js).
// Two full-screen scenes, both on the painted art:
//   the WORLD view: the big world map under a camera (zoomed in on the party, dragged / pinched / wheel-zoomed), where the climb
//     starts and ends, acts are entered and the fork between acts is chosen;
//   the ACT view: the act's painted ground seen from above with its nodes and paths, the boss at the top.
// Everything else (recruits, campfires, perk picks, the end) is a painted card over the scene.
// Fights are played on the normal battle board (js/battle-board.js), which calls fightOver() when one ends.
(() => {
  const A = () => FG.ASCENSION, AS = () => FG.Ascension, ITEMS = () => FG.ENDLESS_ITEMS;
  const esc = s => FG.escapeText(String(s));
  const charByName = n => FG.characters.find(c => c.name === n);
  const root = () => FG.$("screen-ascension");
  const BEST_KEY = "floofquest-ascension-best";
  const best = () => { try { return JSON.parse(localStorage.getItem(BEST_KEY) || "null"); } catch (e) { return null; } };
  const MAP_W = 1024, MAP_H = 1536;   // the world map art

  let run = null;          // the run on screen (also a finished one, until the player leaves its end screen)
  let picking = false;     // the leader pick of a new run is open
  let launch = false;      // a fight is to start now (not when the player just left the board: then the menu, with Continue)
  let worldOpen = false;   // on an act, the player opened the world map
  let chosen = null;       // at the fork: the biome tapped, waiting for "Climb here"
  let cam = null;          // the world camera: { s, tx, ty } (screen = map * s + t)
  let card = null;         // a card opened over the scene by a button (perks, abandon...): a function giving its html

  const biome = id => A().biomes[id];
  const save = () => { if (run && run.status !== "won" && run.status !== "lost") AS().save(run); };

  // ---- painted pieces ----

  // the rough, brushy edge every painted shape gets (an SVG displacement filter)
  const DEFS = `<svg class="asc-defs" aria-hidden="true" width="0" height="0"><defs>
    <filter id="asc-rough" x="-8%" y="-8%" width="116%" height="116%"><feTurbulence type="fractalNoise" baseFrequency="0.03" numOctaves="3" seed="7"/><feDisplacementMap in="SourceGraphic" scale="10"/></filter>
    <filter id="asc-rough-s" x="-15%" y="-15%" width="130%" height="130%"><feTurbulence type="fractalNoise" baseFrequency="0.09" numOctaves="2" seed="3"/><feDisplacementMap in="SourceGraphic" scale="4"/></filter>
    <filter id="asc-brush" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency="0.06" numOctaves="2" seed="11"/><feDisplacementMap in="SourceGraphic" scale="5"/></filter>
  </defs></svg>`;

  // node glyphs, drawn like ink on a painted token (24x24)
  const GLYPH = {
    battle: `<path d="M4.5 4.5 14 14M19.5 4.5 10 14"/><path d="M11.3 16.7l5.4-5.4M7.3 11.3l5.4 5.4"/><path d="M15.2 15.2l4.3 4.3M8.8 15.2l-4.3 4.3"/>`,
    elite: `<path class="f" d="M6.5 10.5c0-3.6 2.5-6 5.5-6s5.5 2.4 5.5 6c0 1.9-.9 3-2 3.6V18h-7v-3.9c-1.1-.6-2-1.7-2-3.6z"/><path d="M6.8 8.6 3.5 4.2M17.2 8.6l3.3-4.4"/><circle class="k" cx="9.8" cy="11" r="1.4"/><circle class="k" cx="14.2" cy="11" r="1.4"/><path d="M10.5 18v-2M13.5 18v-2"/>`,
    campfire: `<path class="f" d="M12 3.2c1.2 3 5.2 4.8 5.2 9a5.2 5.2 0 0 1-10.4 0c0-2.1 1-3.3 2.1-4.2 0 2 1 3.1 2.2 3.1-.2-3 .1-5.3.9-7.9z"/><path d="M4.5 20.5 19.5 17M4.5 17l15 3.5"/>`,
    treasure: `<path class="f" d="M4 10.5h16V19H4z"/><path d="M4 10.5c0-3.3 3.6-5.3 8-5.3s8 2 8 5.3"/><path d="M4 13.5h16"/><rect class="k" x="10.6" y="12.2" width="2.8" height="3.2" rx=".6"/>`,
    boss: `<path class="f" d="M4.2 17.5 3 7.2l5 4.2L12 5l4 6.4 5-4.2-1.2 10.3z"/><path d="M4.5 20.3h15"/>`,
    mystery: `<path class="f" d="M12 2.8c4.6 0 8.6 3.6 8.6 8.9s-4 9.5-8.6 9.5-8.6-4.1-8.6-9.5S7.4 2.8 12 2.8z"/><path d="M9.1 9.3c.2-1.8 1.5-2.9 3.1-2.9 1.8 0 3 1.1 3 2.6 0 2.3-3.1 2.5-3.1 4.9"/><circle class="k" cx="12.1" cy="17.2" r="1.2"/>`,
    merchant: `<path class="f" d="M7.5 8.2h9l2.2 10.3c.2 1.1-.6 2-1.7 2H7c-1.1 0-1.9-.9-1.7-2z"/><path d="M9 8.2V6.8a3 3 0 0 1 6 0v1.4"/><circle class="k" cx="12" cy="14.4" r="2.3"/>`,
    shrine: `<path class="f" d="M7.6 20.4V9.6h8.8v10.8"/><path d="M3.5 7.2c3 .8 14 .8 17 0M5.2 9.6h13.6"/><path d="M12 12.6v4.6"/><circle class="k" cx="12" cy="12.4" r="1.1"/><path d="M5.5 20.6h13"/>`,
    gold: `<circle class="f" cx="12" cy="12" r="8.3"/><circle cx="12" cy="12" r="5.6"/><path d="M12 9.2v5.6"/>`,
  };
  const glyph = type => `<svg class="asc-glyph" viewBox="0 0 24 24" aria-hidden="true">${GLYPH[type]}</svg>`;
  const NODE = {
    battle: { name: "Battle", text: "A fight. Win it for a perk pick and some gold." },
    elite: { name: "Elite", text: "A tougher fight with more enemies. Win it for a Gold pick or better, and more gold." },
    campfire: { name: "Campfire", text: "The fallen get back up. Then rest (heal) or forage (a perk pick), and swap in your reserve." },
    treasure: { name: "Treasure", text: "A free perk pick, Silver or better, and some gold." },
    mystery: { name: "Mystery", text: "Something happens on the road. Choose what to do." },
    merchant: { name: "Merchant", text: "Spend gold on perks, mending, reviving, or a new companion." },
    shrine: { name: "Shrine", text: "Make an offering for a wish." },
    boss: { name: "Boss", text: "The act's boss. Beat it to climb on." },
  };

  const btn = (id, label, opts = {}) => `<button class="gbtn ${opts.primary ? "primary" : ""} ${opts.cls || ""}" ${id ? `id="${id}"` : ""} ${opts.attrs || ""} ${opts.disabled ? "disabled" : ""}><span>${label}</span>${opts.small ? `<small>${opts.small}</small>` : ""}</button>`;
  const banner = (text, sub = "") => `<div class="asc-banner"><b>${esc(text)}</b>${sub ? `<small>${esc(sub)}</small>` : ""}</div>`;

  // The party: painted faces with an HP stroke (the leader wears a crown), then the reserve, smaller.
  const partyStrip = () => {
    if (!run) return "";
    const one = (name, st, reserve) => {
      const c = charByName(name), max = AS().maxHp(run, name), now = !st.alive ? 0 : st.hp == null ? max : st.hp;
      return `<span class="asc-member ${st.alive ? "" : "down"} ${reserve ? "reserve" : ""}" title="${esc(`${name}: ${st.alive ? `${now} / ${max} HP` : "Down (a campfire gets them back up)"}`)}">
        <span class="asc-face" style="--el:${FG.ELEMENTS[c.element].color}"><img src="${c.image}" alt="">${name === run.leader ? `<svg class="asc-crown" viewBox="0 0 24 24">${GLYPH.boss}</svg>` : ""}</span>
        <span class="asc-hp"><i style="width:${Math.round(100 * now / max)}%"></i></span>
        <small>${esc(name)}</small></span>`;
    };
    return `<div class="asc-party">${run.team.map((n, i) => one(n, run.allies[i])).join("")}${run.reserve.map(r => one(r.name, r, true)).join("")}</div>`;
  };
  const goldChip = (cls = "") => run ? `<span class="asc-gold ${cls}" title="Gold: spent at merchants, shrines and on the road">${glyph("gold")}<b>${run.gold || 0}</b></span>` : "";
  const perkList = () => run.items.length ? `<div class="ee-chips asc-chips">${run.items.map(id => {
    const it = ITEMS()[id], T = FG.ENDLESS.tiers[it.tier];
    return `<span class="ee-chip t-${it.tier}" data-tip-name="${esc(`${it.name} · ${T.name}`)}" data-tip-desc="${esc(it.text)}" title="${esc(it.text)}"><img src="${FG.asset(FG.Endless.itemIcon(id))}" alt="">${esc(it.name)}</span>`;
  }).join("")}</div>` : `<p class="asc-muted">No perks yet: win fights to earn them.</p>`;

  // ---- the scene ----

  const render = () => {
    if (run && run.status === "fighting" && !launch) run = null;   // left a fight: the menu (Continue resumes it)
    if (run && run.status === "fighting") { launch = false; return startFight(); }
    launch = false;
    const v = viewOf();
    const scene = `<div class="asc-scene view-${v}">${DEFS}
      ${v === "world" ? worldScene() : v === "story" ? storyScene() : actScene()}
      <div class="asc-hud">${hud(v)}</div>
      ${modal(v)}</div>`;
    root().innerHTML = scene;
    if (v === "world") setupWorld(); else if (v === "act") layoutAct(); else onResize = null;
    wire(v);
  };
  const viewOf = () => {
    if (!run || ["recruit", "world", "won", "lost"].includes(run.status)) return "world";
    if (run.status === "map" && (!run.introSeen || worldOpen)) return "world";
    if (run.status === "event" || run.status === "merchant") return "story";
    return "act";
  };

  const hud = v => {
    const back = `<button class="gbtn round" id="asc-back" title="${run ? "Ascension menu (your climb is saved)" : "Home"}"><span>←</span></button>`;
    if (v === "world") {
      const title = !run ? "Ascension" : run.status === "won" ? "The summit" : `Act ${Math.min(run.act + 1, A().route.length)} · ${biome(run.biome).name}`;
      return `<div class="asc-top">${back}${banner(title)}<span></span></div>
        ${run ? `<div class="asc-party-wrap">${partyStrip()}${goldChip()}</div>` : ""}
        <div class="asc-zoom"><button class="gbtn round" id="z-in" title="Zoom in"><span>+</span></button><button class="gbtn round" id="z-out" title="Zoom out"><span>−</span></button></div>`;
    }
    return `<div class="asc-top">${back}${banner(`Act ${run.act + 1} · ${biome(run.biome).name}`, `Floor ${run.pos ? Math.min(A().floors, AS().nodeOf(run, run.pos).floor + 1) : 0} of ${A().floors}`)}
        <button class="gbtn round" id="asc-world" title="World map"><span><svg viewBox="0 0 24 24" class="asc-glyph"><path d="M3.5 6.5l5-2 7 2 5-2v13l-5 2-7-2-5 2z"/><path d="M8.5 4.5v13M15.5 6.5v13"/></svg></span></button></div>
      <div class="asc-party-wrap">${partyStrip()}<span class="asc-row">${goldChip()}<button class="gbtn small" id="asc-perks"><span>Perks · ${run.items.length}</span></button></span></div>`;
  };

  // ---- the world view: the map under a camera ----

  const worldScene = () => `<div class="asc-world-view">
      <div class="asc-world-bg" style="background-image:url('${FG.asset(A().worldMap)}')"></div>
      <img class="asc-world-img" src="${FG.asset(A().worldMap)}" alt="" draggable="false">
      <svg class="asc-trail-svg" aria-hidden="true"></svg>
      <div class="asc-spots"></div>
    </div>`;

  // what the camera looks at: the whole mountain (menu, end), or the party (and the fork's two ways)
  const focus = () => {
    if (!run || run.status === "won" || run.status === "lost") return { spots: null };
    if (run.status === "world") return { spots: [run.biome, ...AS().forks(run)] };
    return { spots: [run.biome] };
  };
  const setupWorld = () => {
    const view = root().querySelector(".asc-world-view");
    const W = () => view.clientWidth, H = () => view.clientHeight;
    const fit = () => Math.min(W() / MAP_W, H() / MAP_H);      // the whole map on screen
    const cover = () => Math.max(W() / MAP_W, H() / MAP_H);    // no empty edges
    const maxS = () => cover() * 3;
    const clamp = c => {
      c.s = Math.max(fit(), Math.min(maxS(), c.s));
      const w = MAP_W * c.s, h = MAP_H * c.s;
      c.tx = w <= W() ? (W() - w) / 2 : Math.min(0, Math.max(W() - w, c.tx));
      c.ty = h <= H() ? (H() - h) / 2 : Math.min(0, Math.max(H() - h, c.ty));
      return c;
    };
    const target = () => {
      const f = focus();
      if (!f.spots) return clamp({ s: fit(), tx: 0, ty: 0 });
      const pts = f.spots.map(id => A().mapSpots[id]).map(([x, y]) => [x / 100 * MAP_W, y / 100 * MAP_H]);
      const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
      const cx = (Math.min(...xs) + Math.max(...xs)) / 2, cy = (Math.min(...ys) + Math.max(...ys)) / 2;
      const spanX = Math.max(...xs) - Math.min(...xs) + 360, spanY = Math.max(...ys) - Math.min(...ys) + 420;   // room around the spots (and the cards)
      // the card docks on the right (wide screens) or at the bottom (phones): the party's spot stays clear of it
      const side = W() >= 1000 && W() > H(), cardH = side ? 0 : Math.min(300, H() * 0.36);
      const vw = side ? W() * 0.58 : W(), vh = H() - cardH - 70;
      const s = Math.min(cover() * 1.5, Math.max(fit(), Math.min(vw / spanX, vh / spanY)));
      return clamp({ s, tx: vw / 2 - cx * s, ty: 70 + vh * 0.55 - cy * s });
    };
    const img = view.querySelector(".asc-world-img"), spots = view.querySelector(".asc-spots"), svg = view.querySelector(".asc-trail-svg");
    const toScreen = ([x, y]) => [cam.tx + x / 100 * MAP_W * cam.s, cam.ty + y / 100 * MAP_H * cam.s];
    const draw = () => {
      img.style.width = `${MAP_W * cam.s}px`;
      img.style.transform = `translate(${cam.tx}px, ${cam.ty}px)`;
      // the spots and the trail stay the same size whatever the zoom: drawn in screen space
      for (const el of spots.children) { const [x, y] = toScreen(A().mapSpots[el.dataset.spot]); el.style.transform = `translate(${x}px, ${y}px)`; }
      svg.setAttribute("viewBox", `0 0 ${W()} ${H()}`);
      const pts = run ? run.path.map(id => toScreen(A().mapSpots[id])) : [];
      const fork = run && run.status === "world" ? AS().forks(run).map(id => [toScreen(A().mapSpots[run.biome]), toScreen(A().mapSpots[id])]) : [];
      svg.innerHTML = (pts.length > 1 ? `<polyline class="under" points="${pts.map(p => p.join(",")).join(" ")}"/><polyline class="walked" points="${pts.map(p => p.join(",")).join(" ")}"/>` : "")
        + fork.map(([a, b]) => `<line class="ahead" x1="${a[0]}" y1="${a[1]}" x2="${b[0]}" y2="${b[1]}"/>`).join("");
    };
    // the spots: every biome, the party's, the open ways
    const forks = run && run.status === "world" ? AS().forks(run) : [];
    spots.innerHTML = Object.keys(A().biomes).map(id => {
      const been = run && run.path.includes(id), here = run && id === run.biome && run.status !== "won", open = forks.includes(id) || (run && here && run.status === "map");
      const leader = here && charByName(run.leader);
      return `<button class="asc-spot ${been ? "been" : ""} ${here ? "here" : ""} ${open ? "open" : ""} ${chosen === id ? "chosen" : ""} ${run && run.status === "won" && id === "peak" ? "summit" : ""}" data-spot="${id}" ${open ? "" : "tabindex=-1"}>
        <i class="pin"></i>${leader ? `<span class="asc-token" style="--el:${FG.ELEMENTS[leader.element].color}"><img src="${leader.image}" alt=""></span>` : ""}
        <b>${esc(biome(id).name)}</b></button>`;
    }).join("");
    // the camera: it starts where it was (if the view was open) and glides to its target
    // (a travel between acts: the camera flies from the last biome to the new one)
    const goal = target();
    // a docked card goes on the side the party's spot leaves free (a spot near the map's edge can't be panned to the middle)
    const dock = root().querySelector(".asc-modal.dock");
    if (dock && run && focus().spots) {
      const [x, y] = A().mapSpots[chosen || run.biome];
      const sx = goal.tx + x / 100 * MAP_W * goal.s, sy = goal.ty + y / 100 * MAP_H * goal.s;
      const side = W() >= 1000 && W() > H();
      dock.classList.toggle("at-left", side && sx > W() * 0.55);
      dock.classList.toggle("at-top", !side && sy > H() * 0.55);
    }
    cam = clamp(cam ? { ...cam } : { ...goal });
    draw();
    const from = { ...cam }, t0 = performance.now(), ms = 900, still = Math.abs(from.s - goal.s) < 1e-3 && Math.abs(from.tx - goal.tx) < 1 && Math.abs(from.ty - goal.ty) < 1;
    let flying = !still;
    const fly = now => {
      if (!flying || !view.isConnected) return;
      const k = Math.min(1, (now - t0) / ms), e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
      cam = { s: from.s + (goal.s - from.s) * e, tx: from.tx + (goal.tx - from.tx) * e, ty: from.ty + (goal.ty - from.ty) * e };
      draw();
      if (k < 1) requestAnimationFrame(fly); else flying = false;
    };
    if (flying) requestAnimationFrame(fly);
    // drag to pan, wheel / pinch to zoom (a drag never counts as a tap on a spot)
    const pointers = new Map();
    let moved = 0, pinch = null;
    const zoomAt = (k, px, py) => { flying = false; const s = cam.s; cam.s = s * k; clamp(cam); const r = cam.s / s; cam.tx = px - (px - cam.tx) * r; cam.ty = py - (py - cam.ty) * r; clamp(cam); draw(); };
    view.onpointerdown = e => { if (e.target.closest(".gbtn")) return; flying = false; pointers.set(e.pointerId, [e.clientX, e.clientY]); moved = 0; if (pointers.size === 2) { const [a, b] = [...pointers.values()]; pinch = Math.hypot(a[0] - b[0], a[1] - b[1]); } };
    view.onpointermove = e => {
      if (!pointers.has(e.pointerId)) return;
      const [ox, oy] = pointers.get(e.pointerId), dx = e.clientX - ox, dy = e.clientY - oy;
      pointers.set(e.pointerId, [e.clientX, e.clientY]);
      moved += Math.abs(dx) + Math.abs(dy);
      if (moved > 6 && !view.classList.contains("dragging")) { view.classList.add("dragging"); try { view.setPointerCapture(e.pointerId); } catch (err) { /* fine */ } }
      if (pointers.size === 2 && pinch) {
        const [a, b] = [...pointers.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]), r = view.getBoundingClientRect();
        zoomAt(d / pinch, (a[0] + b[0]) / 2 - r.left, (a[1] + b[1]) / 2 - r.top); pinch = d; return;
      }
      cam.tx += dx; cam.ty += dy; clamp(cam); draw();
    };
    const up = e => { pointers.delete(e.pointerId); if (pointers.size < 2) pinch = null; if (!pointers.size) setTimeout(() => view.classList.remove("dragging"), 0); };
    view.onpointerup = view.onpointercancel = up;
    view.onwheel = e => { e.preventDefault(); const r = view.getBoundingClientRect(); zoomAt(e.deltaY < 0 ? 1.15 : 1 / 1.15, e.clientX - r.left, e.clientY - r.top); };
    const zoomBtn = k => { const r = view.getBoundingClientRect(); zoomAt(k, r.width / 2, r.height / 2); };
    FG.$("z-in").onclick = () => zoomBtn(1.4);
    FG.$("z-out").onclick = () => zoomBtn(1 / 1.4);
    spots.querySelectorAll(".asc-spot.open").forEach(el => el.onclick = () => {
      if (view.classList.contains("dragging") || moved > 6) return;
      const id = el.dataset.spot;
      if (run.status === "world") { chosen = id; render(); return; }
      enterAct();
    });
    onResize = () => { cam = target(); draw(); };
  };
  let onResize = null;
  window.addEventListener("resize", () => { if (!root().hidden && onResize) onResize(); });

  const enterAct = () => { run.introSeen = true; worldOpen = false; save(); render(); };

  // ---- the act view: nodes on the painted ground ----

  const actScene = () => {
    const b = biome(run.biome), g = b.stage;
    const style = g ? `--ground-p:url('${FG.asset(`assets/stages/${g}-portrait.webp`)}');--ground-l:url('${FG.asset(`assets/stages/${g}-landscape.webp`)}')` : `--ground-p:url('${FG.asset(b.bg)}');--ground-l:url('${FG.asset(b.bg)}')`;
    const open = new Set(AS().choices(run)), seen = new Set(run.visited);
    const node = n => {
      const t = NODE[n.type], cls = `asc-node t-${n.type} ${open.has(n.id) ? "open" : ""} ${seen.has(n.id) ? "seen" : ""} ${run.pos === n.id ? "here" : ""}`;
      const face = n.type === "boss" ? `<span class="asc-boss-art"><img src="${FG.enemyArt(FG.enemies[b.boss], true)}" alt=""></span>` : glyph(n.type);
      return `<button class="${cls}" data-node="${n.id}" ${open.has(n.id) ? "" : "disabled"} title="${esc(`${t.name}: ${t.text}`)}" aria-label="${esc(`${t.name}: ${t.text}`)}">
        <span class="tok"></span>${face}${n.type === "boss" ? `<b class="asc-boss-name">${esc(FG.enemies[b.boss].name)}</b>` : ""}</button>`;
    };
    const leader = charByName(run.leader);
    return `<div class="asc-act-view ${g ? "ground" : "scenery"}" style="${style}">
      <div class="asc-nodes"><svg class="asc-paths" aria-hidden="true"></svg>${run.map.nodes.map(node).join("")}
        <span class="asc-token walker" style="--el:${FG.ELEMENTS[leader.element].color}"><img src="${leader.image}" alt=""></span></div>
      <div class="asc-legend">${Object.entries(NODE).map(([k, t]) => `<span title="${esc(t.text)}">${glyph(k)}${t.name}</span>`).join("")}</div>
    </div>`;
  };

  // nodes are placed in pixels (so the brushy paths keep their shape), again on every resize
  const layoutAct = () => {
    const area = root().querySelector(".asc-nodes");
    if (!area) return;
    const place = () => {
      const w = area.clientWidth, h = area.clientHeight, F = A().floors, L = A().lanes;
      const padX = Math.min(70, w * 0.12), top = Math.min(110, h * 0.13), bottom = Math.min(60, h * 0.07);
      const jit = (id, k) => { let x = 0; for (const ch of `${run.seed}${id}${k}`) x = (x * 31 + ch.charCodeAt(0)) >>> 0; return (x % 1000) / 1000 - 0.5; };
      const at = {};
      for (const n of run.map.nodes) at[n.id] = n.type === "boss" ? [w / 2, top * 0.62]
        : [padX + (n.lane + 0.5) / L * (w - 2 * padX) + jit(n.id, "x") * (w - 2 * padX) / L * 0.45, h - bottom - n.floor / (F - 0.4) * (h - top - bottom - 40) + jit(n.id, "y") * 14];
      area.querySelectorAll(".asc-node").forEach(el => { const [x, y] = at[el.dataset.node]; el.style.transform = `translate(${x}px, ${y}px)`; });
      const seen = new Set(run.visited), open = new Set(AS().choices(run));
      const curve = (a, b, id) => { const mx = (a[0] + b[0]) / 2 + jit(id, "c") * 30, my = (a[1] + b[1]) / 2; return `M${a[0]},${a[1]} Q${mx},${my} ${b[0]},${b[1]}`; };
      const paths = run.map.nodes.flatMap(n => n.next.map(m => ({ d: curve(at[n.id], at[m], n.id + m), taken: seen.has(n.id) && (seen.has(m)), next: run.pos === n.id && open.has(m) })));
      const svg = area.querySelector(".asc-paths");
      svg.setAttribute("viewBox", `0 0 ${w} ${h}`);
      svg.innerHTML = paths.map(p => `<path class="under" d="${p.d}"/>`).join("") + paths.map(p => `<path class="${p.taken ? "taken" : p.next ? "next" : "trail"}" d="${p.d}"/>`).join("");
      const walker = area.querySelector(".walker"), here = run.pos ? at[run.pos] : [0, 0];
      walker.hidden = !run.pos;   // at the start of an act the party waits below the first floor (shown in the corner)
      walker.style.left = `${here[0] - 24}px`; walker.style.top = `${here[1] - (run.pos ? 82 : 54)}px`;   // (its own animation uses transform)
    };
    place();
    onResize = place;
  };

  // ---- the story view: a scene on the biome's scenery (events, shrines, the merchant) ----

  const storyScene = () => {
    const b = biome(run.biome), ev = run.event, shop = run.status === "merchant";
    const who = !shop && ev && ev.speaker ? charByName(ev.speaker) : null;
    const actor = who ? ""   // (someone speaking: their portrait sits on the text box's corner, see eventCard)
      : `<span class="asc-actor sign t-${shop ? "merchant" : ev && ev.kind === "shrine" ? "shrine" : "mystery"}"><svg class="asc-glyph" viewBox="0 0 24 24">${GLYPH[shop ? "merchant" : ev && ev.kind === "shrine" ? "shrine" : "mystery"]}</svg></span>`;
    return `<div class="asc-story-view" style="--scenery:url('${FG.asset(b.bg)}')"><div class="asc-story-veil"></div>${actor}</div>`;
  };

  const choiceBtn = (c, i) => {
    const open = AS().canTake(run, c), need = c.need && c.need.gold ? c.need.gold : 0;
    const why = open ? "" : need && (run.gold || 0) < need ? `Needs ${need} gold` : c.need && c.need.fallen ? "Nobody is down" : "Not now";
    return `<button class="asc-choice" data-choice="${i}" ${open ? "" : "disabled"}><b>${esc(c.label)}</b>${c.hint || why ? `<small>${esc(open ? c.hint : why)}</small>` : ""}</button>`;
  };
  const eventCard = () => {
    const ev = run.event, shrine = ev.kind === "shrine", who = !shrine && ev.speaker && charByName(ev.speaker);
    // the speaker's full portrait, its middle pinned to the box's top-left corner (behind the box)
    const figure = who ? `<img class="asc-figure" src="${who.image}" alt="${esc(who.name)}">` : "";
    const name = ev.speaker && !shrine ? `<span class="asc-speaker">${esc(ev.speaker)}</span>` : "";
    if (ev.step === "result") {
      const next = (ev.steps || [])[0] || "", go = next.startsWith("fight") ? "To battle!" : next.startsWith("pick") ? "See what it is" : next === "recruit" ? "Meet them" : "Onward";
      return `<div class="asc-card story ${who ? "speaking" : ""}">${figure}
        <h2 class="asc-title">${esc(ev.title)}</h2>
        <p class="asc-said">${esc(ev.choices[ev.picked].label)}</p>
        <p>${esc(ev.result || "")}</p>
        <div class="asc-actions">${btn("ev-done", go, { primary: true })}</div></div>`;
    }
    return `<div class="asc-card story ${who ? "speaking" : ""}">${figure}
      ${name}<h2 class="asc-title">${esc(ev.title)}</h2>
      <p>${esc(ev.text)}</p>
      <div class="asc-choices">${ev.choices.map(choiceBtn).join("")}</div></div>`;
  };
  const shopCard = () => {
    const shop = run.shop, M = A().merchant, gold = run.gold || 0;
    const down = AS().roster(run).filter(x => !x.st.alive).map(x => x.name), full = run.team.length + run.reserve.length >= 5;
    const perk = (p, i) => {
      const it = ITEMS()[p.id], T = FG.ENDLESS.tiers[it.tier];
      return `<button class="asc-ware t-${it.tier} ${p.sold ? "sold" : ""}" data-ware="${i}" ${p.sold || gold < p.price ? "disabled" : ""} style="--tier:${T.color}">
        <img src="${FG.asset(FG.Endless.itemIcon(p.id))}" alt=""><b>${esc(it.name)}</b><small class="tier">${T.name}</small><span class="txt">${esc(it.text)}</span>
        <span class="price">${p.sold ? "Sold" : `${glyph("gold")}${p.price}`}</span></button>`;
    };
    const service = (id, label, note, price, ok) => btn(id, `${esc(label)} · ${price}g`, { small: esc(note), disabled: !ok || gold < price });
    return `<div class="asc-card wide story shop">
      <span class="asc-speaker">The Merchant</span><h2 class="asc-title">A Wandering Stall</h2>
      <p>"Climbers! Coin for wonders, wonders for coin." ${goldChip("in-card")}</p>
      <div class="asc-wares">${shop.perks.map(perk).join("")}</div>
      <div class="asc-actions">
        ${service("sh-mend", "Mend", shop.mended ? "Done" : `Everyone heals ${Math.round(M.mend.share * 100)}%`, M.mend.price, !shop.mended)}
        ${down.length ? down.map(n => btn("", `Revive ${esc(n)} · ${M.revive.price}g`, { small: `Back up at ${Math.round(M.revive.share * 100)}% HP`, attrs: `data-revive="${esc(n)}"`, disabled: gold < M.revive.price })).join("") : ""}
        ${service("sh-hire", "Hire", shop.hired ? "Hired" : full ? "Party full" : "Choose from 3", M.hire.price, !shop.hired && !full)}
      </div>
      <div class="asc-actions">${btn("sh-leave", "Leave", { primary: true })}</div></div>`;
  };

  // ---- the cards over the scene ----

  const modal = v => {
    let html = "";
    if (card) html = card();
    else if (!run && picking) html = leaderCard();
    else if (!run) html = menuCard();
    else if (run.status === "recruit") html = recruitCard();
    else if (run.status === "world") html = chosen ? forkCard() : `<div class="asc-card slim"><p>${esc(biome(run.biome).name)} is behind you. The path splits: <b>tap where to climb next</b>.</p></div>`;
    else if (run.status === "map" && v === "world") html = introCard();
    else if (run.status === "campfire") html = campCard();
    else if (run.status === "picking") html = pickCard();
    else if (run.status === "event") html = eventCard();
    else if (run.status === "merchant") html = shopCard();
    else if (run.status === "won" || run.status === "lost") html = endCard();
    if (!html) return "";
    const pos = (!run && !picking && !card) || (run && run.status === "map" && v === "world") || (run && run.status === "world") ? "dock" : v === "story" && !card ? "dock story" : "center";
    return `<div class="asc-modal ${pos}">${html}</div>`;
  };

  const menuCard = () => {
    const saved = AS().load(), b = best();
    return `<div class="asc-card menu">
      <h2 class="asc-title">Ascension</h2>
      <p>Climb the mountain to <b>Frostfang Peak</b>. Pick a leader, choose your path through each land, gather companions and perks, and beat the boss of every act. Reach the summit to unlock an <b>Ascension skin</b> for your leader.</p>
      ${saved ? `<div class="asc-saved">${saved.team.map((n, i) => `<span class="asc-face sm ${saved.allies[i].alive ? "" : "down"}" style="--el:${FG.ELEMENTS[charByName(n).element].color}"><img src="${charByName(n).image}" alt=""></span>`).join("")}
          <span><b>Climb in progress</b><small>Act ${saved.act + 1} · ${esc(biome(saved.biome).name)} · ${saved.items.length} perk${saved.items.length === 1 ? "" : "s"}</small></span></div>` : ""}
      <div class="asc-actions">${saved ? btn("a-continue", "Continue", { primary: true }) + btn("a-abandon", "Abandon") : ""}${btn("a-new", "New climb", { primary: !saved })}</div>
      ${b ? `<p class="asc-muted">Best climb: <b>${b.won ? "the summit" : `Act ${b.act + 1}, ${esc(biome(b.biome).name)}`}</b>, led by ${esc(b.leader)}</p>` : ""}
      <p class="asc-muted small">New mode: placeholder bosses and numbers, still being tuned.</p>
    </div>`;
  };

  const charCard = (c, attrs) => `<button class="asc-char" ${attrs} style="--el:${FG.ELEMENTS[c.element].color}">
      <span class="asc-face lg" style="--el:${FG.ELEMENTS[c.element].color}"><img src="${c.image}" alt=""></span><b>${esc(c.name)}</b><small>${FG.elementIcon(c.element)} ${esc(c.role)}</small></button>`;

  const leaderCard = () => `<div class="asc-card wide">
      <h2 class="asc-title">Choose your leader</h2>
      <p>Your leader climbs the whole way and never leaves the party. A companion joins before the first fight.</p>
      <div class="asc-chars">${FG.characters.filter(FG.isPlayable).map(c => charCard(c, `data-leader="${esc(c.name)}"`)).join("")}</div>
      <div class="asc-actions">${btn("a-cancel", "Back")}</div></div>`;

  const recruitCard = () => {
    const first = run.team.length === 1 && run.act === 0;
    return `<div class="asc-card">
      <h2 class="asc-title">${first ? "A companion" : "A new face"}</h2>
      <p>${first ? `${esc(run.leader)} won't climb alone. Who comes along?` : "Someone on the road wants to climb with you."} ${run.team.length < 3 ? "They join the party." : "They join your reserve: swap them in at a campfire."}</p>
      <div class="asc-chars three">${run.recruitOffer.map(n => charCard(charByName(n), `data-recruit="${esc(n)}"`)).join("")}</div>
      <div class="asc-actions">${btn("asc-skip", first ? "Climb alone" : "No thanks")}</div></div>`;
  };

  const introCard = () => {
    const b = biome(run.biome);
    return `<div class="asc-card slim">
      <h2 class="asc-title">${esc(b.name)}</h2><p class="asc-intro">${esc(b.intro)}</p>
      <div class="asc-actions">${btn("asc-enter", run.introSeen ? `Back to ${esc(b.name)}` : `Enter ${esc(b.name)}`, { primary: true })}</div></div>`;
  };

  const forkCard = () => {
    const b = biome(chosen);
    return `<div class="asc-card slim">
      <h2 class="asc-title">${esc(b.name)}</h2><p class="asc-intro">${esc(b.intro)}</p>
      <div class="asc-actions">${btn("asc-climb", `Climb to ${esc(b.name)}`, { primary: true })}${btn("asc-unchoose", "Look again")}</div></div>`;
  };

  const campCard = () => {
    const cf = run.campfire, healPct = Math.round(A().campfire.heal * 100);
    const swaps = run.reserve.map((r, ri) => `<div class="asc-swap"><span class="asc-face sm" style="--el:${FG.ELEMENTS[charByName(r.name).element].color}"><img src="${charByName(r.name).image}" alt=""></span><b>${esc(r.name)}</b>
      ${run.team.map((n, ti) => n === run.leader ? "" : btn("", `Swap for ${esc(n)}`, { cls: "small", attrs: `data-swap="${ti}:${ri}"` })).join("")}</div>`).join("");
    return `<div class="asc-card">
      <div class="asc-fire" aria-hidden="true"><svg viewBox="0 0 24 24" class="asc-glyph big">${GLYPH.campfire}</svg></div>
      <h2 class="asc-title">Campfire</h2>
      <p>${cf.revived.length ? `<b>${cf.revived.map(esc).join(" and ")}</b> ${cf.revived.length === 1 ? "gets" : "get"} back up by the fire (${Math.round(A().campfire.revive * 100)}% HP).` : "The party sits down by the fire."}</p>
      ${partyStrip()}
      ${swaps ? `<h3 class="asc-sub">Reserve</h3>${swaps}` : ""}
      <div class="asc-actions">${btn("cf-rest", "Rest", { primary: true, small: `Everyone heals ${healPct}%` })}${btn("cf-forage", "Forage", { primary: true, small: "A perk pick (Silver+)" })}</div></div>`;
  };

  const pickCard = () => {
    const o = run.offer, t = FG.ENDLESS.tiers[o.tier];
    const title = { battle: "Victory!", elite: "Elite down!", boss: `${biome(run.biome).name} cleared!`, treasure: "Treasure!", event: "A gift" }[o.source] || "A perk";
    return `<div class="asc-card wide">
      <h2 class="asc-title">${esc(title)}</h2>
      ${run.found ? `<p class="asc-found">${glyph("gold")} +${run.found} gold</p>` : ""}
      <div class="ep-tier" style="--tier:${t.color}">${t.name} pick</div>
      <div class="ep-cards">${o.items.map(id => FG.EndlessUI.itemCard(id, { button: true })).join("")}</div>
      <div class="asc-actions">${btn("ap-reroll", run.rerolled ? "Rerolled" : AS().canReroll(run) ? "Reroll (1)" : "No reroll", { disabled: !AS().canReroll(run) })}${btn("ap-skip", "Skip")}</div></div>`;
  };

  const endCard = () => {
    const won = run.status === "won", leader = charByName(run.leader);
    const skins = (FG.SKINS[run.leader] || []).filter(sk => sk.ascended), fights = run.history.length;
    return `<div class="asc-card">
      <h2 class="asc-title">${won ? "The summit!" : "The climb is over"}</h2>
      <p>${won ? `<b>${esc(run.leader)}</b> stands on Frostfang Peak.` : `The party fell in <b>${esc(biome(run.biome).name)}</b> (Act ${run.act + 1}).`} ${fights} fight${fights === 1 ? "" : "s"} won, ${run.items.length} perk${run.items.length === 1 ? "" : "s"}.</p>
      ${partyStrip()}
      ${won ? (skins.length ? `<h3 class="asc-sub">Choose ${esc(run.leader)}'s Ascension skin</h3>
        <div class="asc-skins">${skins.map(sk => `<button class="asc-skin" data-skin="${esc(sk.id)}"><span class="asc-portrait">${FG.ascendHalo(sk.ascended)}<img src="${FG.asset(sk.image)}" alt="">${FG.ascendFx(sk.ascended, 8)}</span><b>${esc(sk.name)}</b>${FG.isSkinUnlocked(sk) ? "<small>Already yours</small>" : ""}</button>`).join("")}</div>`
        : `<p class="asc-muted">${esc(leader.name)}'s Ascension skin isn't painted yet: it will be waiting for you once it is.</p>`) : ""}
      <div class="asc-actions">${btn("ae-new", "New climb", { primary: true })}${btn("ae-menu", "Menu")}</div></div>`;
  };

  // A yes / no question (the Android WebView ignores window.confirm)
  const ask = (title, text, yes, onYes) => {
    card = () => `<div class="asc-card slim"><h2 class="asc-title">${esc(title)}</h2><p>${esc(text)}</p>
      <div class="asc-actions">${btn("ask-yes", esc(yes), { primary: true })}${btn("ask-no", "Cancel")}</div></div>`;
    render();
    FG.$("ask-yes").onclick = () => { card = null; onYes(); };
    FG.$("ask-no").onclick = () => { card = null; render(); };
  };

  // ---- the buttons ----

  const on = (id, fn) => { const el = FG.$(id); if (el) el.onclick = fn; };
  const all = (sel, fn) => root().querySelectorAll(sel).forEach(el => { el.onclick = () => fn(el); });
  const wire = v => {
    on("asc-back", () => { if (!run && !picking) return FG.show("home"); run = null; picking = false; card = null; chosen = null; worldOpen = false; cam = null; render(); });
    on("asc-world", () => { worldOpen = true; render(); });
    on("asc-perks", () => { card = () => `<div class="asc-card wide"><h2 class="asc-title">Perks</h2>${perkList()}<div class="asc-actions">${btn("card-close", "Close", { primary: true })}</div></div>`; render(); on("card-close", () => { card = null; render(); }); });
    if (card) return;
    // menu
    on("a-new", () => { const go = () => { AS().clear(); picking = true; cam = null; render(); }; if (AS().load()) ask("Start a new climb?", "The climb in progress will be lost.", "New climb", go); else go(); });
    on("a-continue", () => { run = AS().load(); cam = null; if (run.status === "fighting") launch = true; render(); });
    on("a-abandon", () => ask("Abandon this climb?", "It can't be brought back.", "Abandon", () => { AS().clear(); render(); }));
    on("a-cancel", () => { picking = false; render(); });
    all("[data-leader]", el => { run = AS().newRun(el.dataset.leader); picking = false; save(); render(); });
    // recruit
    all("[data-recruit]", el => { AS().recruit(run, el.dataset.recruit); save(); render(); });
    on("asc-skip", () => {
      const go = () => { AS().recruit(run, null); save(); render(); };
      if (run.team.length === 1 && run.act === 0) ask("Climb alone?", "A party of one meets weaker enemies, but it is still a lot harder.", "Climb alone", go); else go();
    });
    // world
    on("asc-enter", enterAct);
    on("asc-climb", () => { AS().chooseBiome(run, chosen); chosen = null; run.introSeen = false; save(); render(); });
    on("asc-unchoose", () => { chosen = null; render(); });
    // act
    all(".asc-node.open", el => { AS().enter(run, el.dataset.node); save(); launch = true; render(); });
    on("cf-rest", () => { AS().camp(run, "rest"); save(); render(); });
    on("cf-forage", () => { AS().camp(run, "forage"); save(); render(); });
    all("[data-swap]", el => { const [t, r] = el.dataset.swap.split(":").map(Number); AS().swap(run, t, r); save(); render(); });
    // events, shrines, the merchant
    all(".asc-choice", el => { AS().choose(run, Number(el.dataset.choice)); save(); render(); });
    on("ev-done", () => { AS().eventDone(run); save(); if (run.status === "fighting") launch = true; render(); });
    all("[data-ware]", el => { AS().buy(run, "perk", Number(el.dataset.ware)); save(); render(); });
    on("sh-mend", () => { AS().buy(run, "mend"); save(); render(); });
    all("[data-revive]", el => { AS().buy(run, "revive", el.dataset.revive); save(); render(); });
    on("sh-hire", () => { AS().buy(run, "hire"); save(); render(); });
    on("sh-leave", () => { AS().leaveShop(run); save(); render(); });
    all("[data-take]", el => { AS().pick(run, el.dataset.take); save(); render(); });
    on("ap-reroll", () => { AS().reroll(run); save(); render(); });
    on("ap-skip", () => ask("Skip this perk?", "You won't get another pick for this one.", "Skip", () => { AS().pick(run, null); save(); render(); }));
    // end
    on("ae-new", () => { run = null; picking = true; cam = null; render(); });
    on("ae-menu", () => { run = null; cam = null; render(); });
    all("[data-skin]", el => {
      const leader = charByName(run.leader), sk = FG.SKINS[run.leader].find(s => s.id === el.dataset.skin);
      FG.unlockAscensionSkin(leader.name, sk.id);
      FG.skinUnlockPop(root(), leader, sk, () => render());
    });
  };

  const startFight = () => FG.startBoard(run.team.map(charByName), null, "", { endless: run, resume: Boolean(run.roundStart) });

  // ---- the board calls this when a fight is over ----
  const fightOver = (box, S, r) => {
    run = r;
    if (!S.ascensionHandled) {
      S.ascensionHandled = true;
      AS().endFight(run, S);
      if (run.status === "won" || run.status === "lost") { AS().clear(); recordBest(); cam = null; }
      else save();
    }
    FG.show("ascension");
  };

  const recordBest = () => {
    const b = best(), score = run.status === "won" ? 99 : run.act;
    if (b && (b.won ? 99 : b.act) >= score) return;
    try { localStorage.setItem(BEST_KEY, JSON.stringify({ won: run.status === "won", act: run.act, biome: run.biome, leader: run.leader, team: run.team, at: new Date().toISOString() })); } catch (e) { /* not saved */ }
  };

  FG.AscensionUI = { render: () => render(), fightOver, current: () => run };
})();
