// Portrait skins at runtime: the skin each character wears (remembered in this browser) and the profile's picker.
// The list itself is data/skins.js (FG.SKINS). Loaded after js/engine/overrides.js, so skins added in FloofStudio count.
// Not loaded by the Studio: it would swap portraits (c.image) that the Studio has to keep as they are in the data.
// Ascended skins (`unlock` set) stay locked until their Gauntlet trial is done (FG.ASCENSIONS, checked by FG.checkAscensions).
(() => {
  const KEY = "floofquest-skins", ASC_KEY = "floofquest-ascensions", CHAOS_KEY = "floofquest-chaos-skins";
  const load = k => { try { return JSON.parse(localStorage.getItem(k)) || {}; } catch (e) { return {}; } };
  const store = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* private mode: just not remembered */ } };
  const saved = load(KEY), unlocked = load(ASC_KEY), chaosWon = load(CHAOS_KEY);   // chaosWon: "<stage>:<character>" -> when
  // Ascended skins: shown while switched on (data/skins.js), or once won at the top of an Ascension climb
  FG.skinsOf = c => [{ id: "default", name: "Default", image: c.baseImage || c.image }].concat((FG.SKINS[c.name] || []).filter(sk => FG.ASCENSIONS_ON || !sk.ascended || (sk.unlock && unlocked[sk.unlock])));
  FG.skinLocked = sk => Boolean(sk && ((sk.unlock && !unlocked[sk.unlock]) || (sk.chaos && !chaosWon[`${sk.chaos}:${sk.owner}`])));
  // the line a locked skin shows on hover
  FG.skinLockText = sk => {
    if (sk.chaos) { const e = FG.encounters[sk.chaos]; return `[Locked] Clear ${e ? e.name : sk.chaos} on Chaos with ${sk.owner} in your party.`; }
    const t = sk.unlock && FG.ASCENSIONS[sk.unlock];
    return t ? `[Locked] ${t.text.replace(/\[|\]/g, "")}` : "";
  };
  // A Chaos stage won: the Chaos skin of every character in the party that this stage rewards. Returns [{ character, skin }] newly unlocked.
  FG.checkChaosSkins = (stageId, names) => {
    const fresh = [];
    for (const name of names) for (const sk of FG.SKINS[name] || []) {
      if (sk.chaos !== stageId || chaosWon[`${stageId}:${name}`]) continue;
      chaosWon[`${stageId}:${name}`] = new Date().toISOString();
      fresh.push({ character: name, skin: sk });
    }
    if (fresh.length) store(CHAOS_KEY, chaosWon);
    return fresh;
  };
  // Ascension: the summit unlocks one Ascension skin of the leader's (js/ascension-ui.js)
  FG.isSkinUnlocked = sk => Boolean(sk && sk.unlock && unlocked[sk.unlock]);
  FG.unlockAscensionSkin = (name, skinId) => {
    const sk = (FG.SKINS[name] || []).find(s => s.id === skinId);
    if (!sk || !sk.unlock) return false;
    unlocked[sk.unlock] = unlocked[sk.unlock] || new Date().toISOString();
    store(ASC_KEY, unlocked);
    return true;
  };
  FG.skinOf = c => saved[c.name] || "default";
  FG.currentSkin = c => FG.skinsOf(c).find(s => s.id === FG.skinOf(c)) || FG.skinsOf(c)[0];
  // the element of the Ascended skin this character wears ("Chaos" for a Chaos skin), or null: the portrait gets its frame and particles
  FG.ascendedOf = c => { const sk = c && FG.currentSkin(c); return sk && (sk.ascended || sk.chaos) && !FG.skinLocked(sk) ? (sk.chaos ? "Chaos" : sk.ascended) : null; };
  FG.setSkin = (c, id) => {
    let skin = FG.skinsOf(c).find(s => s.id === id) || FG.skinsOf(c)[0];
    if (FG.skinLocked(skin)) skin = FG.skinsOf(c)[0];
    if (!c.baseImage) c.baseImage = c.image;
    c.image = skin.image;
    if (skin.id === "default") delete saved[c.name]; else saved[c.name] = skin.id;
    store(KEY, saved);
  };
  // A finished Gauntlet run: unlock every trial it meets. Returns the newly unlocked ones (for the run's end screen).
  FG.checkAscensions = run => {
    const fresh = [];
    if (!FG.ASCENSIONS_ON) return fresh;   // switched off for now: nothing unlocks
    for (const [id, t] of Object.entries(FG.ASCENSIONS || {})) {
      if (unlocked[id] || !t.met(run)) continue;
      unlocked[id] = new Date().toISOString();
      fresh.push(id);
    }
    if (fresh.length) store(ASC_KEY, unlocked);
    return fresh;
  };
  FG.ascensionSkin = id => { const t = FG.ASCENSIONS[id]; return t && (FG.SKINS[t.character] || []).find(s => s.unlock === id); };

  // Particles on an Ascended portrait: `n` little elements with their own place, size and timing (so they never loop together).
  // Deterministic, so a re-render does not make them jump. Pure CSS animation (style.css .asc-*).
  // Each element has its mix of particle kinds: [class, share, size range in px, duration range in s].
  const KINDS = {
    Light:  [["asc-mote", 0.75, [7, 12], [5, 9]], ["asc-star", 0.25, [16, 26], [3.5, 6.5]]],
    Water:  [["asc-bubble", 0.7, [7, 14], [5, 8]], ["asc-star", 0.3, [12, 18], [3.5, 6]]],
    Cosmic: [["asc-dust", 0.55, [5, 9], [3, 6]], ["asc-star", 0.3, [14, 22], [4, 7]], ["asc-comet", 0.15, [40, 60], [6, 9]]],
    Chaos:  [["asc-wisp", 0.55, [16, 30], [5, 8]], ["asc-swirl", 0.25, [22, 36], [6, 10]], ["asc-ember", 0.2, [4, 7], [3, 6]]],   // the same for every character
  };
  FG.ascendFx = (element, n = 10) => {
    let seed = 7;
    const r = () => (seed = (seed * 9301 + 49297) % 233280) / 233280;
    const kinds = KINDS[element] || KINDS.Light;
    const bits = Array.from({ length: n }, (_, i) => {
      let at = (i + 0.5) / n, k = kinds[0];   // spread the kinds evenly through the list
      for (const kind of kinds) { if (at <= kind[1]) { k = kind; break; } at -= kind[1]; }
      const [cls, , [s0, s1], [d0, d1]] = k;
      const x = (4 + r() * 92).toFixed(1), y = (10 + r() * 80).toFixed(1), sz = (s0 + r() * (s1 - s0)).toFixed(1);
      const dur = (d0 + r() * (d1 - d0)).toFixed(2), delay = (-r() * 9).toFixed(2), drift = ((r() - 0.5) * 24).toFixed(1);
      return `<i class="${cls}" style="--x:${x}%;--y:${y}%;--s:${sz}px;--d:${dur}s;--t:${delay}s;--dx:${drift}px"></i>`;
    }).join("");
    return `<span class="asc-fx asc-${element.toLowerCase()}" aria-hidden="true">${bits}</span>`;
  };
  // A new skin: a popup over `box` with its portrait (and its particles), "Wear it now" / "Later". then(): when it closes.
  FG.skinUnlockPop = (box, c, sk, then = () => {}) => {
    const fx = sk.chaos ? "Chaos" : sk.ascended, esc = FG.escapeText;
    const pop = document.createElement("div");
    pop.className = `asc-pop${sk.chaos ? " chaos" : ""}`;
    pop.innerHTML = `<div class="asc-pop-card" role="dialog" aria-label="New skin unlocked">
      <div class="asc-pop-rays" aria-hidden="true"></div>
      <div class="asc-pop-eyebrow">${sk.chaos ? "Chaos skin unlocked!" : "Skin unlocked!"}</div>
      <div class="asc-portrait asc-pop-art">${fx ? FG.ascendHalo(fx) : ""}<img src="${FG.asset(sk.image)}" alt="">${fx ? FG.ascendFx(fx, 14) : ""}</div>
      <h2>${esc(sk.name)}</h2>
      <p>${esc(sk.owner || (c && c.name) || "")}'s new skin</p>
      <div class="setup-actions"><button class="btn primary" data-act="wear">Wear it now</button><button class="btn" data-act="later">Later</button></div>
    </div>`;
    box.appendChild(pop);
    const close = () => { pop.remove(); then(); };
    pop.querySelector("[data-act=wear]").onclick = () => { if (c) FG.setSkin(c, sk.id); close(); };
    pop.querySelector("[data-act=later]").onclick = close;
  };
  // the soft glow that breathes behind the portrait (goes before the <img>)
  FG.ascendHalo = element => `<span class="asc-halo asc-${element.toLowerCase()}" aria-hidden="true"></span>`;

  for (const [name, list] of Object.entries(FG.SKINS)) for (const sk of list) sk.owner = name;   // a skin knows whose it is (Chaos unlocks)
  for (const c of FG.characters) {
    c.baseImage = c.image;
    if (!saved[c.name]) continue;
    FG.setSkin(c, saved[c.name]);
    if (typeof Image !== "undefined") { const probe = new Image(); probe.onerror = () => { c.image = c.baseImage; }; probe.src = c.image; }   // art missing: show the default
  }
})();
