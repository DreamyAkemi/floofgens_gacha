// Visual effects that are not part of the battle rules.
//  - routes battle moments to the painted VFX library (FG.fx, data/fx-*.js, made in FloofStudio's VFX Studio): an ability's own
//    effect ("vfx" in data/characters.js), or the painted default hit / status pop in the attack's element (FG.FX_GENERIC)
//  - a full-screen canvas for the few code-drawn bits left: explosions, gathering rats, the covered bubble
//  - small DOM effects: embers, attack dash, ultimate cut-in, wave banner, confetti
// Everything respects "reduce motion".
FG.vfx = (() => {
  const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
  const rand = (a, b) => a + Math.random() * (b - a);
  const pick = a => a[Math.floor(Math.random() * a.length)];
  const make = (cls, parent, css = {}, html = "") => {
    const e = document.createElement("div");
    e.className = cls; e.innerHTML = html;
    for (const k in css) e.style.setProperty(k, css[k]);
    (parent || document.body).append(e);
    return e;
  };
  const later = (el, ms) => setTimeout(() => el.remove(), ms);

  // ================= the particle canvas =================
  let cv = null, c2 = null, W = 0, H = 0, dpr = 1, raf = 0, lastT = 0;
  const objs = [];
  const setup = () => {
    if (cv) return;
    cv = document.createElement("canvas"); cv.id = "fx-canvas";
    document.body.append(cv); c2 = cv.getContext("2d");
    const fit = () => { dpr = Math.min(2, devicePixelRatio || 1); W = innerWidth; H = innerHeight; cv.width = W * dpr; cv.height = H * dpr; cv.style.width = W + "px"; cv.style.height = H + "px"; };
    fit(); addEventListener("resize", fit);
  };
  // playback controls: FloofStudio's preview (slow motion, pause, frame step) and the battle's Fast mode (speed)
  const ctl = { speed: 1, paused: false, step: 0, clock: 0 };
  let freezeUntil = 0;
  const tick = now => {
    let dt = Math.min(0.05, (now - lastT) / 1000) * ctl.speed; lastT = now;
    if (now < freezeUntil) dt = 0;   // hit-stop: everything holds for a few frames on a big hit
    if (ctl.paused) { if (ctl.step > 0) { ctl.step--; dt = 1 / 60; } else dt = 0; }
    ctl.clock += dt;
    c2.setTransform(dpr, 0, 0, dpr, 0, 0); c2.clearRect(0, 0, W, H);
    for (let i = objs.length - 1; i >= 0; i--) {
      const o = objs[i];
      if (o.delay > 0) { o.delay -= dt; if (o.delay > 0) continue; }
      if (!o.started) { o.started = true; if (o.start) try { o.start(o); } catch (err) { console.warn("vfx:", err.message); } }
      o.age += dt;
      if (o.age >= o.life) { objs.splice(i, 1); if (o.end) o.end(o); continue; }
      c2.save();
      try { if (o.upd) o.upd(o, dt); o.draw(c2, o, o.age / o.life); }
      catch (err) { console.warn("vfx:", err.message, String(o.draw).slice(0, 90)); objs.splice(i, 1); }   // one broken effect must not stop the rest
      c2.restore();
    }
    raf = objs.length ? requestAnimationFrame(tick) : 0;
  };
  const add = o => {
    setup(); o.age = 0; o.delay = o.delay || 0; objs.push(o);
    if (!raf) { lastT = performance.now(); raf = requestAnimationFrame(tick); }
    return o;
  };
  const R = card => { const r = card.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height, cx: r.left + r.width / 2, cy: r.top + r.height / 2 }; };
  const ease = p => 1 - (1 - p) * (1 - p);
  const fade = col => {   // the same colour, fully transparent (a gradient to plain "transparent" turns muddy black)
    let h = col.replace("#", ""); if (h.length === 3) h = h.split("").map(x => x + x).join("");
    return `rgba(${parseInt(h.slice(0, 2), 16)},${parseInt(h.slice(2, 4), 16)},${parseInt(h.slice(4, 6), 16)},0)`;
  };

  // ---- drawing pieces ----
  const particle = (x, y, o) => add({
    x, y, vx: o.vx || 0, vy: o.vy || 0, g: o.g || 0, drag: o.drag ?? 0.9, life: o.life || 0.5, delay: o.delay || 0,
    s0: o.s0 ?? 4, s1: o.s1 ?? 0, color: o.color || "#fff", alpha: o.alpha ?? 1, add: o.add ?? false, shape: o.shape || "circle",
    rot: rand(0, 6.28), spin: o.spin ?? rand(-6, 6), text: o.text, ink: o.ink,
    upd(p, dt) { p.vx *= Math.pow(p.drag, dt * 60); p.vy = p.vy * Math.pow(p.drag, dt * 60) + p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.spin * dt; },
    draw(c, p, t) {
      const s = p.s0 + (p.s1 - p.s0) * t, a = Math.max(0, 1 - t) * p.alpha;
      c.globalAlpha = a; c.globalCompositeOperation = p.add ? "lighter" : "source-over"; c.fillStyle = p.color; c.strokeStyle = p.color;
      if (p.shape === "circle") { c.beginPath(); c.arc(p.x, p.y, Math.max(0.1, s), 0, 6.283); c.fill(); }
      else if (p.shape === "soft") { const g = c.createRadialGradient(p.x, p.y, 0, p.x, p.y, Math.max(1, s)); g.addColorStop(0, p.color); g.addColorStop(1, fade(p.color)); c.fillStyle = g; c.fillRect(p.x - s, p.y - s, s * 2, s * 2); }
      else if (p.shape === "square") { c.translate(p.x, p.y); c.rotate(p.rot); c.fillRect(-s / 2, -s / 2, s, s); }
      else if (p.shape === "streak") { const sp = Math.hypot(p.vx, p.vy) || 1; c.lineWidth = Math.max(1, s * 0.6); c.lineCap = "round"; c.beginPath(); c.moveTo(p.x, p.y); c.lineTo(p.x - p.vx / sp * s * 3, p.y - p.vy / sp * s * 3); c.stroke(); }
      else if (p.shape === "text") { c.font = `800 ${Math.max(8, s)}px "Alegreya SC", Georgia, serif`; c.textAlign = "center"; c.lineJoin = "round"; if (p.shape === "text" && (p.color === "#7fb4ff" || p.color === "#9cc0ea")) { c.strokeStyle = "#18294d"; c.lineWidth = 5; c.strokeText(p.text, p.x, p.y); } c.fillText(p.text, p.x, p.y); }
      else if (p.shape === "tear") {   // a cel-shaded droplet: round head, pointed tail trailing behind, dark outline, white glint
        c.translate(p.x, p.y); c.rotate(Math.atan2(p.vy, p.vx)); c.lineJoin = "round";
        c.beginPath(); c.moveTo(-s * 2.5, 0); c.quadraticCurveTo(-s * 0.7, -s * 1.05, 0, -s); c.arc(0, 0, s, -1.5708, 1.5708); c.quadraticCurveTo(-s * 0.7, s * 1.05, -s * 2.5, 0); c.closePath();
        c.fill(); c.lineWidth = Math.max(1.5, s * 0.28); c.strokeStyle = p.ink || "#0b2547"; c.stroke();
        c.fillStyle = "#ffffff"; c.beginPath(); c.ellipse(s * 0.15, -s * 0.38, s * 0.38, s * 0.2, -0.3, 0, 6.283); c.fill(); }
      else if (p.shape === "plus") { c.lineWidth = Math.max(1.5, s / 3); c.lineCap = "round"; c.beginPath(); c.moveTo(p.x - s, p.y); c.lineTo(p.x + s, p.y); c.moveTo(p.x, p.y - s); c.lineTo(p.x, p.y + s); c.stroke(); }
      else if (p.shape === "chev") { c.lineWidth = Math.max(2, s / 3); c.lineCap = "round"; c.lineJoin = "round"; const d = p.vy < 0 ? 1 : -1; c.beginPath(); c.moveTo(p.x - s, p.y + d * s * 0.5); c.lineTo(p.x, p.y - d * s * 0.5); c.lineTo(p.x + s, p.y + d * s * 0.5); c.stroke(); }
    },
  });
  const burst = (x, y, n, o) => { for (let i = 0; i < n; i++) { const a = o.angle !== undefined ? o.angle + rand(-(o.spread || 6.3) / 2, (o.spread || 6.3) / 2) : rand(0, 6.283), sp = rand(o.speed[0], o.speed[1]);
    const s0 = rand(o.size[0], o.size[1]); particle(x, y, { ...o, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: rand(o.life[0], o.life[1]), s0, s1: o.grow ? s0 * o.grow : o.s1, delay: (o.delay || 0) + rand(0, o.stagger || 0) }); } };
  const ring = (x, y, { r0 = 6, r1 = 120, life = 0.45, w0 = 8, color = "#fff", delay = 0, alpha = 1 } = {}) => add({ x, y, life, delay,
    draw(c, o, t) { const rr = Math.max(0.5, r0 + (r1 - r0) * ease(Math.max(0, Math.min(1, t)))), w = Math.max(0.5, w0 * (1 - t)); c.globalAlpha = (1 - t) * alpha * 0.55; c.strokeStyle = "#3b1f0e"; c.lineWidth = w + 4;
      c.beginPath(); c.arc(x, y, rr, 0, 6.283); c.stroke();
      c.globalAlpha = (1 - t) * alpha; c.strokeStyle = color; c.lineWidth = w; c.shadowColor = color; c.shadowBlur = 14; c.beginPath(); c.arc(x, y, rr, 0, 6.283); c.stroke(); } });
  const flash = (x, y, r, life = 0.25, color = "#fff", delay = 0) => add({ x, y, life, delay,
    draw(c, o, t) { c.globalAlpha = (1 - t) * 0.95; const rr = r * (0.6 + t * 0.6), g = c.createRadialGradient(x, y, 0, x, y, rr);
      g.addColorStop(0, "#fffbe0"); g.addColorStop(0.3, color); g.addColorStop(1, fade(color)); c.fillStyle = g; c.fillRect(x - rr, y - rr, rr * 2, rr * 2); } });
  const bubble = (x, y, r, { color = "#7fd0ff", life = 1, delay = 0, hold = 0.6 } = {}) => add({ x, y, life, delay,
    draw(c, o, t) {
      const a = t < 0.15 ? t / 0.15 : t > hold ? Math.max(0, 1 - (t - hold) / (1 - hold)) : 1, pulse = 1 + Math.sin(o.age * 9) * 0.03, rr = r * pulse * (0.7 + 0.3 * ease(Math.min(1, t * 5)));
      c.globalAlpha = a * 0.9;
      const g = c.createRadialGradient(x, y, rr * 0.45, x, y, rr); g.addColorStop(0, fade(color)); g.addColorStop(0.8, color + "55"); g.addColorStop(1, color);
      c.fillStyle = g; c.beginPath(); c.arc(x, y, rr, 0, 6.283); c.fill();
      c.strokeStyle = "#fff"; c.lineWidth = 2.5; c.globalAlpha = a * 0.8; c.beginPath(); c.arc(x, y, rr, 0, 6.283); c.stroke();
      c.lineWidth = 3; c.globalAlpha = a * 0.7; c.beginPath(); c.arc(x, y, rr * 0.82, -2.6, -1.7); c.stroke(); } });

  // ---- a running rat (Jello's rats gathering before his explosion) ----
  const ratDot = (from, to, { life = 0.6, delay = 0, wob = 40 } = {}) => add({ life, delay, ph: rand(0, 6.28), off: rand(-wob, wob),
    upd(o) { const p = Math.min(1, o.age / o.life), w = Math.sin(p * 12 + o.ph) * 10 + Math.sin(p * Math.PI) * o.off;
      const dx = to.x - from.x, dy = to.y - from.y, len = Math.hypot(dx, dy) || 1, nx = -dy / len, ny = dx / len;
      o.x = from.x + dx * ease(p) + nx * w; o.y = from.y + dy * ease(p) + ny * w; o.ang = Math.atan2(dy, dx); },
    draw(c, o, t) {
      c.globalAlpha = t > 0.85 ? (1 - t) / 0.15 : 1; c.translate(o.x, o.y); c.rotate(o.ang);
      c.fillStyle = "#3a2a22"; c.beginPath(); c.ellipse(0, 0, 8, 4.5, 0, 0, 6.283); c.fill();
      c.beginPath(); c.arc(7, 0, 3.4, 0, 6.283); c.fill(); c.fillStyle = "#f3a8b8"; c.beginPath(); c.arc(5.5, -3.4, 1.8, 0, 6.283); c.fill(); c.beginPath(); c.arc(5.5, 3.4, 1.8, 0, 6.283); c.fill();
      c.strokeStyle = "#f3a8b8"; c.lineWidth = 1.5; c.beginPath(); c.moveTo(-8, 0); c.quadraticCurveTo(-14, Math.sin(o.age * 30) * 5, -19, Math.sin(o.age * 30 + 1) * 4); c.stroke();
      c.fillStyle = "#ff3a3a"; c.beginPath(); c.arc(9.5, -1, 0.9, 0, 6.283); c.fill(); } });

  // ---- composed effects ----
  const explosion = (card, scale = 1) => {   // a real explosion: white core, fireball, shockwave, debris, smoke
    const { cx, cy } = R(card), s = scale;
    burst(cx, cy, 10, { speed: [20, 110], life: [0.9, 1.5], size: [26 * s, 44 * s], shape: "soft", color: "#6b5a4a", alpha: 0.28, g: -60, drag: 0.95, delay: 0.12, grow: 1.8 });
    flash(cx, cy, 190 * s, 0.4, "#ff9a2e");
    ring(cx, cy, { r0: 10, r1: 210 * s, life: 0.55, w0: 14 * s, color: "#ffb22e" });
    ring(cx, cy, { r0: 6, r1: 140 * s, life: 0.4, w0: 8 * s, color: "#ff4a1a", delay: 0.05 });
    burst(cx, cy, 16, { speed: [40, 220 * s], life: [0.45, 0.9], size: [22 * s, 42 * s], shape: "soft", color: "#ff6a10", g: -30, drag: 0.92, alpha: 0.95, grow: 1.7 });
    burst(cx, cy, 10, { speed: [20, 120 * s], life: [0.35, 0.6], size: [16 * s, 30 * s], shape: "soft", color: "#ffd23a", drag: 0.9, alpha: 1, grow: 1.4 });
    burst(cx, cy, 22, { speed: [160, 440 * s], life: [0.55, 1.1], size: [3, 6], shape: "streak", color: pick(["#ffd24d", "#ff8a3a"]), g: 520, drag: 0.97 });
    burst(cx, cy, 12, { speed: [80, 260 * s], life: [0.8, 1.4], size: [2, 4], shape: "circle", color: "#ffcf6a", g: 160, drag: 0.96 });
  };

  // rats gathering on a card (before Jello's explosion)
  const EFFECT = {
    ratGather: card => { const r = R(card), c0 = { x: r.cx, y: r.cy + r.h * 0.1 }; for (let i = 0; i < 9; i++) { const a = rand(0, 6.283), d = rand(70, 110);
      ratDot({ x: c0.x + Math.cos(a) * d, y: c0.y + Math.sin(a) * d * 0.7 }, c0, { life: rand(0.35, 0.5), delay: i * 0.03, wob: 12 }); }
      burst(c0.x, c0.y, 8, { speed: [20, 90], life: [0.35, 0.6], size: [10, 16], shape: "soft", color: "#4a3a30", add: false, alpha: 0.5, delay: 0.3 }); },
  };
  // the painted library effect for a generic moment (FG.FX_GENERIC, drawn by tools/fx-art/common.js), if it is there
  const generic = name => { const id = FG.FX_GENERIC && FG.FX_GENERIC[name]; return id && FG.fx && FG.fx.has(id) ? id : null; };
  // an element's paint for the palette of a generic effect: [main, light, dark]
  const paintOf = el => (FG.FX_PAINT && (FG.FX_PAINT[el] || FG.FX_PAINT.None)) || null;
  // everything else (heal, buff, debuff, brace, cheer, encore, cover, glitch, paralyze): the painted library effect (data/fx-common.js)
  const playEffect = (name, card, color, caster, element) => {
    const id = generic(name);
    if (id) { const pal = element ? paintOf(element) : null; FG.fx.playOn(id, card, Object.assign({ caster }, pal ? { palette: pal } : {})); } };

  // ================= public effects =================
  const impact = (card, { vfx, dtype, weak = false, element, caster }) => {
    if (reduced()) return;
    if (FG.fx && FG.fx.has(vfx)) FG.fx.playHit(vfx, card);   // the cast already played it, unless this hit came without one
    else { const dflt = generic(dtype === "physical" ? "physical" : "magic"); if (dflt) FG.fx.playOn(dflt, card, { palette: paintOf(element || "None"), caster }); }   // the painted default hit, in the attack's element
    const host = card.querySelector(".fcard-float");
    card.classList.remove("flash"); void card.offsetWidth; card.classList.add("flash");
    if (weak) {
      const w = generic("weak");
      if (w) FG.fx.playOn(w, card);
      if (host) { const el = make("v-weak", host, {}, "<span>Weak!</span>"); later(el, 1300); }
    }
  };
  // the box around every card on the same side as `card` (an area attack's whole row), for layers placed `at: "row"`
  const castFor = (name, ctx) => {
    if (reduced() || !ctx.targets.length) return 0;
    return FG.fx && FG.fx.has(name) ? FG.fx.playAction(name, ctx) : 0;   // a VFX library effect (data/fx-*.js): waits until its impact marker
  };
  const effect = (card, ev, casterCard, color) => {
    if (reduced()) return;
    const n = ev.name || "";
    if (!ev.stackId && n !== "Shield" && FG.fx && FG.fx.covers && FG.fx.covers(card)) return;   // (a Shield always shows its own blue shield)   // the cast painted its own buff pop on this card (Oarebt's moves)
    if (ev.stackId === "rats") { if (FG.fx && FG.fx.has("jelloRatPop")) FG.fx.playOn("jelloRatPop", card); }
    else if (n === "Covered") { playEffect("cover", card, color, casterCard); setCovered(card, true, casterCard && casterCard.dataset.uid); }
    else if (n === "Braced" || n === "Unyielding") playEffect("brace", card);
    else if (n === "Shield") playEffect("shield", card);
    else if (n === "Rallying Cheer" || n === "Baton Pass" || n === "Fired Up") playEffect("cheer", card);
    else if (/^Buffs \+/.test(n)) playEffect("encore", card);
    else if (n === "Paralyzed") playEffect("paralyze", card);
    else if (n === "Waltz" && FG.fx && FG.fx.has("polarWaltz")) FG.fx.playOn("polarWaltz", card);   // Polar's [Waltz]: a ribbon of wind loops round the card
    else if (/ Weakness$/.test(n)) playEffect("glitch", card, color, null, n.replace(/ Weakness$/, ""));
    else if (ev.good) playEffect("buff", card);
    else playEffect("debuff", card);
  };
  const heal = card => { if (!reduced()) playEffect("heal", card); };
  const ratsAppear = card => { if (reduced() || !card) return 0; EFFECT.ratGather(card); return 650; };
  // a defeated enemy breaks apart: flash, a puff of smoke, ash and sparkles drifting up
  const vanish = (card, color = "#ffd96a") => {
    if (reduced() || !card) return;
    const id = generic("vanish");
    if (id) { FG.fx.playOn(id, card); return; }
    const r = R(card);
    flash(r.cx, r.cy, Math.max(r.w, r.h) * 0.8, 0.3, "#ffffff");
    ring(r.cx, r.cy, { r0: 10, r1: r.w * 0.9, life: 0.5, w0: 7, color });
    burst(r.cx, r.cy, 12, { speed: [20, 90], life: [0.7, 1.2], size: [24, 40], shape: "soft", color: "#8a7a6a", alpha: 0.5, g: -50, drag: 0.94, grow: 1.6, delay: 0.1 });
    for (let i = 0; i < 26; i++) particle(r.x + rand(0.1, 0.9) * r.w, r.y + rand(0.15, 0.85) * r.h, { vx: rand(-20, 20), vy: -rand(40, 130), drag: 0.98, life: rand(0.7, 1.3), delay: rand(0, 0.45), s0: rand(3, 7), s1: 0, shape: i % 3 ? "square" : "plus", color: i % 3 ? "#3b2a22" : "#fff2a8" });
  };
  // a sleeping card keeps letting little blue Zs drift up
  const sleepers = new Set();
  let zTimer = 0;
  const setSleeping = (card, on) => {
    if (!card) return;
    if (on) sleepers.add(card); else sleepers.delete(card);
    if (sleepers.size && !zTimer && !reduced()) zTimer = setInterval(() => {
      if (!sleepers.size) { clearInterval(zTimer); zTimer = 0; return; }
      for (const c of sleepers) { if (!c.isConnected || !c.classList.contains("asleep")) { sleepers.delete(c); continue; }
        const r = R(c), z = ["Z", "z", "Z"][Math.floor(Math.random() * 3)];
        particle(r.x + r.w * rand(0.6, 0.85), r.y + r.h * 0.22, { vx: rand(8, 26), vy: -rand(28, 46), drag: 0.995, life: rand(1.5, 2.1), s0: rand(12, 16), s1: rand(26, 34), shape: "text", text: z, color: "#9cc0ea", spin: 0 }).persist = true; }   // ambient: the battle never waits for the Zs (settle)
    }, 650);
  };
  const explode = (card, scale) => { if (!reduced()) explosion(card, scale); };

  // a persistent green tether from the protector's card edge to the covered ally
  const tethers = new Map();   // covered card -> its canvas object
  let tethersOn = true;   // off once a battle has ended, so no tether is drawn over the results screen
  const clearTethers = on => { tethersOn = on; for (const o of tethers.values()) o.dead = true; tethers.clear(); };
  const setTether = (card, srcId) => {
    if (srcId && !tethersOn) return;
    const have = tethers.get(card);
    if (!srcId) { if (have) { have.dead = true; tethers.delete(card); } return; }
    if (have) { have.srcId = srcId; return; }
    const o = add({ persist: true, life: Infinity, srcId, dead: false,
      draw(c, o) {
        const src = document.querySelector(`.fcard[data-uid="${o.srcId}"]`);
        if (!src || src.classList.contains("down") || card.classList.contains("down") || !card.isConnected) return;
        const over = document.getElementById("result");   // the board's overlay (a Gauntlet perk pick mid-fight): the rope waits under it
        if (over && !over.hidden) return;
        const a = src.getBoundingClientRect(), b = card.getBoundingClientRect(), right = b.left + b.width / 2 > a.left + a.width / 2;
        const x0 = right ? a.right : a.left, x1 = right ? b.left : b.right, y0 = a.top + a.height * 0.5, y1 = b.top + b.height * 0.5;
        const mx = (x0 + x1) / 2, my = (y0 + y1) / 2 - 34 - Math.abs(x1 - x0) * 0.12, fadeIn = Math.min(1, o.age / 0.35);
        const path = () => { c.beginPath(); c.moveTo(x0, y0); c.quadraticCurveTo(mx, my, x1, y1); };
        c.globalAlpha = fadeIn; c.lineCap = "round";
        // painted like the effects (jade pigment, a dark underside, a pale stroke along the top; no glow)
        const sag = Math.sin(o.age * 2.2) * 3, pathOff = (dy, k = 1) => { c.beginPath(); c.moveTo(x0, y0 + dy); c.quadraticCurveTo(mx, my + dy * k + sag, x1, y1 + dy); };
        c.strokeStyle = "#123f3a"; c.lineWidth = 10; pathOff(1.5); c.stroke();
        c.strokeStyle = "#2a8270"; c.lineWidth = 6.5; pathOff(0); c.stroke();
        c.strokeStyle = "#a3d8c2"; c.lineWidth = 2.2; pathOff(-1.6, 1.1); c.stroke();
        for (const [x, y] of [[x0, y0], [x1, y1]]) { c.fillStyle = "#123f3a"; c.beginPath(); c.arc(x + 1, y + 1.5, 8, 0, 6.283); c.fill(); c.fillStyle = "#2a8270"; c.beginPath(); c.arc(x, y, 6.5, 0, 6.283); c.fill(); c.fillStyle = "#e8f3e8"; c.beginPath(); c.arc(x - 1.5, y - 2, 2.6, 0, 6.283); c.fill(); }
        for (let i = 0; i < 3; i++) {   // light pulses running along the rope
          const p = (o.age * 0.7 + i / 3) % 1, q = 1 - p, x = q * q * x0 + 2 * q * p * mx + p * p * x1, y = q * q * y0 + 2 * q * p * my + p * p * y1;
          c.fillStyle = "#e8f3e8"; c.globalAlpha = fadeIn; c.beginPath(); c.arc(x, y + sag * p * (1 - p) * 4, 2.8, 0, 6.283); c.fill(); }
      } });
    Object.defineProperty(o, "life", { get: () => (o.dead ? 0 : Infinity) });
    tethers.set(card, o);
  };
  const setCovered = (card, on, srcId) => { if (card) setTether(card, on ? srcId : null); };
  // the older blue bubble, kept for shields later: setBubble(card, true)
  const setBubble = (card, on) => {
    if (!card) return;
    const has = card.querySelector(".cover-bubble");
    if (on && !has) card.append(Object.assign(document.createElement("i"), { className: "cover-bubble" }));
    if (!on && has) has.remove();
  };

  // ================= small DOM effects =================
  const embers = () => {
    if (document.getElementById("embers") || reduced()) return;
    const box = make("embers", null, {}); box.id = "embers";
    for (let i = 0; i < 26; i++) make("ember", box, { "--x": `${rand(0, 100)}%`, "--s": `${rand(2, 5)}px`, "--t": `${rand(10, 20)}s`, "--d": `${-rand(0, 20)}s`, "--dx": `${rand(-60, 60)}px`, "--o": rand(0.25, 0.7) });
  };
  const stageScale = () => parseFloat(document.getElementById("stage-box")?.firstElementChild?.style.getPropertyValue("--s")) || 1;
  // the attacker moves up to its targets before the effect plays (an ability's approach: see data/characters.js).
  // "melee": stops just in front of the main target (the middle of the targets for an area attack);
  // "slam": rams into it, accelerating, and overlaps it a little; "step": the old short step toward them.
  // Returns how long the move takes in ms (0: no move).
  const DASH_MS = { melee: 230, slam: 170, step: 140 };
  const dash = (card, targets, mode = "step") => {
    if (!card || !targets.length || reduced()) return 0;
    const r = card.getBoundingClientRect(), s = stageScale();
    const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    let tx = 0, ty = 0, tw = 0, th = 0;
    for (const t of targets) { const q = t.getBoundingClientRect(); tx += q.left + q.width / 2; ty += q.top + q.height / 2; tw += q.width; th += q.height; }
    tx /= targets.length; ty /= targets.length; tw /= targets.length; th /= targets.length;
    let dx = tx - cx, dy = ty - cy;
    if (mode === "step") {
      const len = Math.hypot(dx, dy) || 1, k = Math.min(0.4, 180 * s / len); dx *= k; dy *= k;
    } else {
      // end squarely in front of the target, on the side the attacker came from (the rows face each other)
      const touch = r.height / 2 + th / 2, side = dy >= 0 ? -1 : 1;
      const stop = mode === "slam" ? touch * 0.8 : touch + 10 * s;   // a slam digs in; melee stops a hair short
      dy += side * stop;
    }
    card.style.setProperty("--dash-ms", `${DASH_MS[mode] || DASH_MS.step}ms`);
    card.classList.toggle("slamming", mode === "slam");
    card.classList.add("dashing"); card.style.translate = `${dx / s}px ${dy / s}px`;
    return DASH_MS[mode] || DASH_MS.step;
  };
  const undash = card => { if (!card) return; card.style.translate = ""; setTimeout(() => card.classList.remove("dashing", "slamming"), 260); };
  const cutIn = (unit, abilityName) => {
    if (reduced()) return;
    const art = unit.char ? unit.char.image : "";
    const paint = paintOf(unit.element) || [], vars = { "--el": (FG.ELEMENTS[unit.element] || FG.ELEMENT_NONE).color };   // the band in the element's painted pigments
    if (paint.length) Object.assign(vars, { "--el-main": paint[0], "--el-light": paint[1], "--el-dark": paint[2] });
    const c = make("cutin", null, vars, `
      <div class="cutin-row"><img src="${art}" alt=""><div class="cutin-text"><div class="cutin-band"></div><small>${FG.escapeText(unit.name)}</small><strong>${FG.escapeText(abilityName)}</strong></div></div>`);
    FG.audio && FG.audio.play("cutIn");
    later(c, 1300 / (ctl.speed || 1));   // Fast mode: gone as soon as its (sped-up) animation ends
  };
  const banner = (text, sub = "") => {
    if (reduced()) return;
    later(make("wave-banner", null, {}, `<strong>${FG.escapeText(text)}</strong>${sub ? `<small>${FG.escapeText(sub)}</small>` : ""}`), 1700);
  };
  const confetti = () => {
    if (reduced()) return;
    const box = make("confetti", null, {}), cols = ["#e0b45c", "#b8453a", "#3d8746", "#2f73b5", "#7e4a9a", "#efcf7e", "#f4ecd8"];   // natural pigments, like the painted effects
    for (let i = 0; i < 70; i++) make("piece", box, { "--x": `${rand(0, 100)}%`, "--c": cols[i % cols.length], "--t": `${rand(2.2, 4.2)}s`, "--d": `${rand(0, 0.9)}s`, "--r": `${rand(300, 900)}deg`, "--dx": `${rand(-80, 80)}px`, "--w": `${rand(6, 11)}px` });
    later(box, 5500);
  };
  const defeat = () => { if (!reduced()) later(make("defeat-fade", null, {}), 6000); };

  // resolves once every canvas effect has played out (or after maxMs), so the next action never starts on top of this one
  // resolves once these canvas effects have finished (with painted: the painted ones too, FG.fx), or after maxMs at most
  const settle = (maxMs = 1400, painted = false) => new Promise(res => {
    const t0 = performance.now();
    const chk = () => ((!objs.some(o => !o.persist) && !(painted && FG.fx && FG.fx.busy && FG.fx.busy())) || performance.now() - t0 > maxMs ? res() : setTimeout(chk, 30));
    chk();
  });
  const paralyzed = card => { if (!reduced() && card) playEffect("paralyze", card); };
  // a damage-over-time tick or a lost turn: the whole card flashes the debuff's colour for a moment (FG.DOT_FLASH)
  const dotFlash = (card, color) => {
    if (reduced() || !card || !color) return;
    const el = document.createElement("div");
    el.className = "dot-flash"; el.style.setProperty("--dot", color);
    card.appendChild(el); setTimeout(() => el.remove(), 520);
  };
  return { ctl, settle, embers, impact, cast: castFor, effect, heal, paralyzed, dotFlash, explode, setSleeping, vanish, ratsAppear, setCovered, clearTethers, setBubble, dash, undash, cutIn, banner, confetti, defeat };
})();
if (!FG.IN_STUDIO) FG.vfx.embers();   // FloofStudio shows no ambient embers
