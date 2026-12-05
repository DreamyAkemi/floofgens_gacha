// Visual effects that are not part of the battle rules.
//  - a full-screen canvas for particles: explosions, slashes, projectiles, shields, matrix rain, rat swarms...
//  - small DOM effects: embers, attack dash, ultimate cut-in, wave banner, confetti, covered bubble
// Each ability can name its look with "vfx" in data/characters.js; without one, damage gets a slash (physical)
// or a burst (magic) in the attack's element colour. Most looks are data (data/vfx-data.js, edited in FloofStudio); a few are code (CAST / EFFECT below).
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
  // playback controls used by FloofStudio's preview (slow motion, pause, frame step); the game never touches them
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
      else if (p.shape === "text") { c.font = `bold ${Math.max(8, s)}px monospace`; c.textAlign = "center"; c.lineJoin = "round"; if (p.shape === "text" && p.color === "#7fb4ff") { c.strokeStyle = "#10285a"; c.lineWidth = 4; c.strokeText(p.text, p.x, p.y); } c.fillText(p.text, p.x, p.y); }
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
  const slash = (x, y, { angle = -0.6, len = 150, w = 9, color = "#fff", life = 0.3, delay = 0 } = {}) => add({ x, y, life, delay,
    draw(c, o, t) {
      const head = ease(Math.min(1, t * 2.4)), tail = Math.max(0, (t - 0.25) / 0.75), dx = Math.cos(angle), dy = Math.sin(angle);
      const ax = x - dx * len / 2 + dx * len * tail, ay = y - dy * len / 2 + dy * len * tail, bx = x - dx * len / 2 + dx * len * head, by = y - dy * len / 2 + dy * len * head;
      c.globalAlpha = 1 - t * 0.6; c.lineCap = "round";
      c.strokeStyle = "#2a1408"; c.globalAlpha = (1 - t * 0.6) * 0.6; c.lineWidth = w * (1 - t * 0.5) + 5; c.beginPath(); c.moveTo(ax, ay); c.lineTo(bx, by); c.stroke(); c.globalAlpha = 1 - t * 0.6;
      c.shadowColor = color; c.shadowBlur = 16; c.strokeStyle = color; c.lineWidth = w * (1 - t * 0.5); c.beginPath(); c.moveTo(ax, ay); c.lineTo(bx, by); c.stroke();
      c.strokeStyle = "#fff"; c.lineWidth = w * 0.4 * (1 - t * 0.5); c.beginPath(); c.moveTo(ax, ay); c.lineTo(bx, by); c.stroke(); } });
  const fang = (x, y, { up = true, size = 60, color = "#fff", life = 0.4, delay = 0 } = {}) => add({ x, y, life, delay,   // a jaw that snaps shut
    draw(c, o, t) {
      const close = ease(Math.min(1, t * 2.5)), dir = up ? -1 : 1, by = y + dir * ((1 - close) * size * 0.9 + size * 0.12), n = 5, step = size * 1.8 / n;
      c.globalAlpha = 1 - Math.max(0, t - 0.5) * 2; c.fillStyle = color; c.shadowColor = color; c.shadowBlur = 12;
      c.beginPath(); c.moveTo(x - size * 0.9, by);
      for (let i = 0; i < n; i++) { const x0 = x - size * 0.9 + i * step; c.lineTo(x0 + step * 0.5, by - dir * size * 0.42); c.lineTo(x0 + step, by); }
      c.quadraticCurveTo(x, by + dir * size * 0.7, x - size * 0.9, by); c.closePath(); c.fill(); c.shadowBlur = 0; c.strokeStyle = "#3b1f0e"; c.lineWidth = 3; c.stroke(); } });
  const bubble = (x, y, r, { color = "#7fd0ff", life = 1, delay = 0, hold = 0.6 } = {}) => add({ x, y, life, delay,
    draw(c, o, t) {
      const a = t < 0.15 ? t / 0.15 : t > hold ? Math.max(0, 1 - (t - hold) / (1 - hold)) : 1, pulse = 1 + Math.sin(o.age * 9) * 0.03, rr = r * pulse * (0.7 + 0.3 * ease(Math.min(1, t * 5)));
      c.globalAlpha = a * 0.9;
      const g = c.createRadialGradient(x, y, rr * 0.45, x, y, rr); g.addColorStop(0, fade(color)); g.addColorStop(0.8, color + "55"); g.addColorStop(1, color);
      c.fillStyle = g; c.beginPath(); c.arc(x, y, rr, 0, 6.283); c.fill();
      c.strokeStyle = "#fff"; c.lineWidth = 2.5; c.globalAlpha = a * 0.8; c.beginPath(); c.arc(x, y, rr, 0, 6.283); c.stroke();
      c.lineWidth = 3; c.globalAlpha = a * 0.7; c.beginPath(); c.arc(x, y, rr * 0.82, -2.6, -1.7); c.stroke(); } });
  const dome = (x, y, rx, ry, { color = "#7fd0ff", life = 1, delay = 0 } = {}) => add({ x, y, life, delay,   // one big shield arc over a group
    draw(c, o, t) {
      const a = t < 0.2 ? t / 0.2 : t > 0.6 ? Math.max(0, 1 - (t - 0.6) / 0.4) : 1, k = 0.6 + 0.4 * ease(Math.min(1, t * 4));
      c.globalAlpha = a * 0.55; c.save(); c.translate(x, y); c.scale(1, ry / rx);
      const g = c.createRadialGradient(0, 0, rx * 0.5 * k, 0, 0, rx * k); g.addColorStop(0, fade(color)); g.addColorStop(0.85, color + "44"); g.addColorStop(1, color);
      c.fillStyle = g; c.beginPath(); c.arc(0, 0, rx * k, Math.PI, 0); c.closePath(); c.fill();
      c.globalAlpha = a; c.strokeStyle = "#fff"; c.lineWidth = 4; c.beginPath(); c.arc(0, 0, rx * k, Math.PI, 0); c.stroke(); c.restore(); } });
  const beam = (a, b, { color = "#ffd96a", life = 0.55, w = 8, delay = 0 } = {}) => add({ life, delay,
    draw(c, o, t) {
      const grow = ease(Math.min(1, t * 3)), x = a.x + (b.x - a.x) * grow, y = a.y + (b.y - a.y) * grow;
      c.globalAlpha = 1 - Math.max(0, t - 0.3) / 0.7; c.lineCap = "round";
      c.shadowColor = color; c.shadowBlur = 18; c.strokeStyle = color; c.lineWidth = w; c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(x, y); c.stroke();
      c.strokeStyle = "#fff"; c.lineWidth = w * 0.35; c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(x, y); c.stroke(); } });

  // ---- shapes that fly (cast presets) ----
  const projectile = (from, to, { shape = "orb", color = "#fff", life = 0.4, arc = 70, delay = 0 } = {}) => add({ life, delay, rot: 0,
    upd(o, dt) {
      const p = Math.min(1, o.age / o.life), ox = o.px, oy = o.py; o.px = from.x + (to.x - from.x) * p; o.py = from.y + (to.y - from.y) * p - Math.sin(p * Math.PI) * arc;
      if (shape === "lance") {   // DRLa's water lance: points the way it flies and leaves a spray of droplets and thin streaks behind
        if (ox !== undefined && (o.px !== ox || o.py !== oy)) o.rot = Math.atan2(o.py - oy, o.px - ox);
        particle(o.px, o.py, { vx: rand(-40, 40), vy: rand(-40, 40), life: 0.35, s0: rand(4, 8), s1: 0, color, shape: "soft", alpha: 0.7, add: true });
        if (Math.random() < 0.8) particle(o.px, o.py, { vx: rand(-60, 60), vy: rand(-30, 90), g: 400, life: rand(0.25, 0.45), s0: rand(2, 4), s1: 0, color: "#eaffff", shape: "circle", alpha: 0.9 });
        return; }
      o.rot += dt * 14;
      if (Math.random() < 0.9) particle(o.px, o.py, { vx: rand(-20, 20), vy: rand(-20, 20), life: 0.3, s0: 5, s1: 0, color, shape: "soft", alpha: 0.8 }); },
    draw(c, o) {
      c.translate(o.px, o.py); c.rotate(o.rot);
      if (shape === "lance") {   // a tapered blade of water: wide glowing body, white core, sharp tip pointing along the flight
        c.globalCompositeOperation = "lighter"; c.shadowColor = color; c.shadowBlur = 22;
        const grad = c.createLinearGradient(-70, 0, 26, 0); grad.addColorStop(0, "rgba(255,255,255,0)"); grad.addColorStop(0.6, color); grad.addColorStop(1, "#ffffff");
        c.fillStyle = grad; c.beginPath(); c.moveTo(26, 0); c.quadraticCurveTo(0, -11, -70, -3); c.lineTo(-70, 3); c.quadraticCurveTo(0, 11, 26, 0); c.fill();
        c.shadowBlur = 0; c.fillStyle = "#ffffff"; c.beginPath(); c.moveTo(24, 0); c.lineTo(-36, -2); c.lineTo(-36, 2); c.closePath(); c.fill(); }
      else if (shape === "cheese") {   // a yellow wedge with holes
        c.fillStyle = "#ffd24d"; c.strokeStyle = "#b67a12"; c.lineWidth = 2.5; c.beginPath(); c.moveTo(-16, 10); c.lineTo(16, 10); c.lineTo(16, -4); c.lineTo(-16, 10); c.closePath(); c.moveTo(-16, 10); c.lineTo(-16, 2); c.lineTo(16, -4); c.fill(); c.stroke();
        c.fillStyle = "#e0a52a"; for (const [x, y, r] of [[4, 6, 2.5], [-6, 7, 1.8], [10, 2, 1.6]]) { c.beginPath(); c.arc(x, y, r, 0, 6.283); c.fill(); } }
      else if (shape === "can") {   // an empty can
        c.fillStyle = "#b8bec6"; c.strokeStyle = "#5b6470"; c.lineWidth = 2.5; c.fillRect(-9, -14, 18, 28); c.strokeRect(-9, -14, 18, 28);
        c.fillStyle = "#e84b4b"; c.fillRect(-9, -4, 18, 8); c.fillStyle = "#ffffff99"; c.fillRect(-6, -12, 3, 24); }
      else if (shape === "baton") {   // a little striped baton with star-tipped ends
        c.shadowColor = "#ffb22e"; c.shadowBlur = 14; c.fillStyle = "#ff8a3a"; c.strokeStyle = "#7a3a0a"; c.lineWidth = 2.5; c.beginPath(); c.roundRect ? c.roundRect(-22, -4.5, 44, 9, 4.5) : c.rect(-22, -4.5, 44, 9); c.fill(); c.stroke();
        c.shadowBlur = 0; c.fillStyle = "#fff2a8"; c.fillRect(-8, -4, 5, 8); c.fillRect(4, -4, 5, 8);
        c.fillStyle = "#ffd96a"; for (const x of [-24, 24]) { c.beginPath(); c.arc(x, 0, 6.5, 0, 6.283); c.fill(); c.stroke(); } }
      else { c.shadowColor = color; c.shadowBlur = 20; c.fillStyle = color; c.beginPath(); c.arc(0, 0, 11, 0, 6.283); c.fill(); c.fillStyle = "#fff"; c.beginPath(); c.arc(0, 0, 5, 0, 6.283); c.fill(); }
    } });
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
  const sparksAt = (x, y, color, n = 10, spd = [80, 240]) => burst(x, y, n, { speed: spd, life: [0.25, 0.55], size: [3, 6], shape: "streak", color, g: 300, drag: 0.93 });

  // ---- Oarebt's cheering: manga-style radiating lines, stars and sparkles in orange and yellow ----
  const CHEER = ["#ffb22e", "#ffd96a", "#ff8a3a", "#fff2a8"];
  const cheerLines = (x, y, { n = 14, r0 = 28, r1 = 120, life = 0.5, w = 5, delay = 0, color = "#ffc83a" } = {}) => add({ life, delay,
    draw(c, o, t) {
      const k = ease(Math.min(1, t * 1.6)), d0 = r0 + (r1 - r0) * k * 0.5, d1 = r0 + (r1 - r0) * k;
      c.globalAlpha = 1 - t; c.lineCap = "round"; c.lineWidth = Math.max(1, w * (1 - t * 0.6)); c.strokeStyle = color; c.shadowColor = "#ff9a1a"; c.shadowBlur = 8;
      for (let i = 0; i < n; i++) { const a = (i / n) * 6.283 + 0.2; c.beginPath(); c.moveTo(x + Math.cos(a) * d0, y + Math.sin(a) * d0); c.lineTo(x + Math.cos(a) * d1, y + Math.sin(a) * d1); c.stroke(); } } });
  const stars = (x, y, n, { speed = [60, 200], life = [0.6, 1.1], size = [14, 24], g = 90, delay = 0, stagger = 0.1, angle, spread } = {}) => {
    for (let i = 0; i < n; i++) burst(x, y, 1, { speed, life, size, g, drag: 0.94, shape: "text", text: i % 3 ? "★" : "✦", color: pick(CHEER), delay, stagger, spin: rand(-3, 3), angle, spread }); };
  const sparkles = (x, y, n, { speed = [40, 150], delay = 0 } = {}) => burst(x, y, n, { speed, life: [0.4, 0.8], size: [6, 11], shape: "plus", color: "#fff6c0", g: 40, drag: 0.93, delay, stagger: 0.12 });
  const cheerAt = (r, big = 1, delay = 0) => { cheerLines(r.cx, r.cy, { r0: 36 * big, r1: 135 * big, delay }); stars(r.cx, r.cy - r.h * 0.15, Math.round(8 * big), { delay }); sparkles(r.cx, r.cy, Math.round(8 * big), { delay });
    ring(r.cx, r.cy, { r0: 12, r1: 110 * big, life: 0.5, w0: 9, color: "#ffc83a", delay }); flash(r.cx, r.cy, 110 * big, 0.3, "#ffb22e", delay); };

  // a burst of coloured pixel blocks and scan lines over the card (impact "glitch" / "matrix", effect "glitch")
  const glitchAt = (r, col) => { for (let i = 0; i < 16; i++) particle(r.x + rand(0, r.w), r.y + rand(0, r.h), { life: rand(0.2, 0.45), s0: rand(6, 20), s1: 0, shape: "square", spin: 0, color: pick([col, "#ff4de0", "#4dfcff", "#ffffff"]), delay: rand(0, 0.15), drag: 1 });
    for (let i = 0; i < 4; i++) add({ life: 0.25, delay: i * 0.06, draw(c, o, t) { c.globalAlpha = 1 - t; c.fillStyle = col; c.fillRect(r.x - 8, r.y + rand(0, r.h), r.w + 16, rand(2, 6)); } }); };
  const rise = (r, color, shape, n = 8) => { for (let i = 0; i < n; i++) particle(r.x + rand(0.15, 0.85) * r.w, r.y + r.h * rand(0.55, 0.95), { vy: shape === "chev" && color === "#ff7a7a" ? rand(60, 110) : -rand(70, 140), vx: rand(-10, 10), drag: 0.97, life: rand(0.8, 1.3), s0: rand(7, 11), s1: 6, shape, color, delay: rand(0, 0.35), spin: 0 }); };

  // ---- data presets (data/vfx-data.js): a list of layers, each placed on the caster or the target card ----
  const colorOf = (v, ctx) => { if (Array.isArray(v)) v = pick(v); if (typeof v === "string" && v.startsWith("$color")) return ctx.color || v.split("|")[1] || "#ffffff"; return v; };
  const numOf = v => (Array.isArray(v) ? rand(v[0], v[1]) : v);
  // ---- keyframes, sprites, shapes, emitters, screen effects (the "make your own" layers) ----
  // keys: [[seconds, value, easing?], ...]; the easing of a key shapes the way INTO it. Between keys the value is blended.
  const EASES = { linear: t => t, in: t => t * t, out: t => 1 - (1 - t) * (1 - t), inOut: t => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2),
    back: t => 1 + 2.7 * Math.pow(t - 1, 3) + 1.7 * Math.pow(t - 1, 2), bounce: t => { const n = 7.5625, d = 2.75; if (t < 1 / d) return n * t * t; if (t < 2 / d) return n * (t -= 1.5 / d) * t + 0.75; if (t < 2.5 / d) return n * (t -= 2.25 / d) * t + 0.9375; return n * (t -= 2.625 / d) * t + 0.984375; }, step: t => (t < 1 ? 0 : 1) };
  const sample = (keys, t, def) => {
    if (!keys || !keys.length) return def;
    if (t <= keys[0][0]) return keys[0][1];
    for (let i = 1; i < keys.length; i++) if (t <= keys[i][0]) { const a = keys[i - 1], b = keys[i], span = b[0] - a[0] || 1e-6, e = EASES[b[2]] || EASES.linear; return a[1] + (b[1] - a[1]) * e((t - a[0]) / span); }
    return keys[keys.length - 1][1];
  };
  const hex3 = col => { let h = String(col).replace("#", ""); if (h.length === 3) h = h.split("").map(x => x + x).join(""); return [parseInt(h.slice(0, 2), 16) || 0, parseInt(h.slice(2, 4), 16) || 0, parseInt(h.slice(4, 6), 16) || 0]; };
  const mix = (c1, c2, t) => { const a = hex3(c1), b = hex3(c2); return `rgb(${Math.round(a[0] + (b[0] - a[0]) * t)},${Math.round(a[1] + (b[1] - a[1]) * t)},${Math.round(a[2] + (b[2] - a[2]) * t)})`; };
  const imgs = {};
  const imgUrl = path => (FG.vfxImageUrl ? FG.vfxImageUrl(path) : path);
  const loadImg = path => {
    const url = imgUrl(path); let r = imgs[url];
    if (!r) { r = imgs[url] = { img: new Image(), ready: false }; r.img.onload = () => { r.ready = true; }; r.img.src = url; }
    return r;
  };
  const star = (c, r, n = 5) => { c.beginPath(); for (let i = 0; i < n * 2; i++) { const a = -Math.PI / 2 + i * Math.PI / n, rr = i % 2 ? r * 0.45 : r; c.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); } c.closePath(); };
  const drawShape = (c, shape, size, color, L, t) => {
    c.fillStyle = color; c.strokeStyle = color; const r = size / 2;
    if (L.ink && (shape === "ring" || shape === "line")) {   // a dark outline under the line: the cel look
      c.save(); c.strokeStyle = L.ink; c.lineCap = "round"; c.lineWidth = (L.lineW ?? (shape === "ring" ? size * 0.1 : 6)) + 6; c.beginPath();
      if (shape === "ring") c.arc(0, 0, r, 0, 6.283); else { c.moveTo(-r, 0); c.lineTo(r, 0); }
      c.stroke(); c.restore(); }
    if (shape === "ring") { c.lineWidth = Math.max(1, L.lineW ?? size * 0.1); c.beginPath(); c.arc(0, 0, r, 0, 6.283); c.stroke(); }
    else if (shape === "rect") { c.fillRect(-r, -r * (L.aspect ?? 1), size, size * (L.aspect ?? 1)); }
    else if (shape === "line") { c.lineWidth = Math.max(1, L.lineW ?? 6); c.lineCap = "round"; c.beginPath(); c.moveTo(-r, 0); c.lineTo(r, 0); c.stroke(); }
    else if (shape === "star") { star(c, r); c.fill(); }
    else if (shape === "diamond") { c.beginPath(); c.moveTo(0, -r); c.lineTo(r * 0.7, 0); c.lineTo(0, r); c.lineTo(-r * 0.7, 0); c.closePath(); c.fill(); }
    else if (shape === "heart") { c.beginPath(); c.moveTo(0, r * 0.9); c.bezierCurveTo(-r * 1.4, -r * 0.2, -r * 0.5, -r * 1.2, 0, -r * 0.4); c.bezierCurveTo(r * 0.5, -r * 1.2, r * 1.4, -r * 0.2, 0, r * 0.9); c.fill(); }
    else if (shape === "soft") { const g = c.createRadialGradient(0, 0, 0, 0, 0, r); g.addColorStop(0, color); g.addColorStop(1, fade(color.startsWith("#") ? color : "#ffffff")); c.fillStyle = g; c.fillRect(-r, -r, size, size); }
    else if (shape === "text") { c.font = `bold ${Math.max(8, size)}px sans-serif`; c.textAlign = "center"; c.textBaseline = "middle"; if (L.outline) { c.lineWidth = Math.max(2, size / 8); c.strokeStyle = L.outline; c.lineJoin = "round"; c.strokeText(L.text || "!", 0, 0); } c.fillText(L.text || "!", 0, 0); }
    else { c.beginPath(); c.arc(0, 0, r, 0, 6.283); c.fill(); }
  };
  // one thing on screen with keyframed position / scale / rotation / opacity: a sprite (frame animation) or a drawn shape
  const actor = (L, p, ctx, kind) => {
    const life = Math.max(0.05, L.life ?? 0.6), K = L.keys || {}, col = colorOf(L.color, ctx) || "#ffffff", col2 = L.color2 && colorOf(L.color2, ctx), a0 = ctx.caster, b0 = ctx.target;
    const img = kind === "sprite" ? loadImg(L.img) : null, frames = Math.max(1, L.frames || 1), cols = Math.max(1, L.cols || frames), rows = Math.ceil(frames / cols);
    const size = numOf(L.size ?? 64), rot0 = numOf(L.rot0 ?? 0) * Math.PI / 180, hold = L.hold ?? 0;
    add({ life, delay: L.delay || 0,
      draw(c, o, t) {
        const age = o.age;
        let x = p.x + sample(K.x, age, 0), y = p.y + sample(K.y, age, 0);
        if (K.p && a0 && b0) { const q = sample(K.p, age, 0); x += a0.cx + (b0.cx - a0.cx) * q - p.x; y += a0.cy + (b0.cy - a0.cy) * q - p.y; if (L.arc) y -= Math.sin(Math.max(0, Math.min(1, q)) * Math.PI) * L.arc; }
        const sc = sample(K.scale, age, 1), al = Math.max(0, Math.min(1, sample(K.alpha, age, 1) * (L.alpha ?? 1))), rot = rot0 + sample(K.rot, age, 0) * Math.PI / 180;
        if (al <= 0.001 || sc === 0) return;
        c.translate(x, y); c.rotate(rot); c.scale(sc * (L.flip ? -1 : 1), sc); c.globalAlpha = al; c.globalCompositeOperation = L.add ? "lighter" : "source-over";
        if (L.glow) { c.shadowColor = col; c.shadowBlur = L.glow; }
        if (kind === "sprite") {
          if (!img.ready) return;
          const fw = img.img.width / cols, fh = img.img.height / rows, w = size, hh = size * fh / fw;
          const f = L.anim === "fit" ? Math.min(frames - 1, Math.floor(t * frames)) : L.anim === "once" ? Math.min(frames - 1, Math.floor(age * (L.fps || 12))) : Math.floor(age * (L.fps || 12)) % frames;
          c.drawImage(img.img, (f % cols) * fw, Math.floor(f / cols) * fh, fw, fh, -w / 2, -hh / 2, w, hh);
        } else drawShape(c, L.shape || "circle", size, col2 ? mix(col, col2, Math.min(1, age / life)) : col, L, t);
      } });
  };
  // particles with a start and an end value for size, opacity and colour (not just "shrink and fade")
  const emitter = (L, p, ctx) => {
    const n = Math.max(1, Math.round(L.n ?? 12)), over = L.over || 0, col = colorOf(L.color, ctx) || "#ffffff", col2 = L.color2 ? colorOf(L.color2, ctx) : null;
    for (let i = 0; i < n; i++) {
      const dir = (numOf(L.dir ?? [0, 360])) * Math.PI / 180, sp = numOf(L.speed ?? [60, 160]), life = Math.max(0.05, numOf(L.life ?? [0.4, 0.8]));
      const sr = numOf(L.radius ?? 0), sa = rand(0, 6.283), shape = L.shape || "circle", s0 = numOf(L.size0 ?? 8), s1 = numOf(L.size1 ?? 0), al0 = L.alpha0 ?? 1, al1 = L.alpha1 ?? 0;
      const spread = (L.spread ?? 0) * Math.PI / 180, ang = L.spread === undefined ? dir : (L.dir0 ?? -90) * Math.PI / 180 + rand(-spread / 2, spread / 2);
      const o = { x: p.x + Math.cos(sa) * sr, y: p.y + Math.sin(sa) * sr, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp, life, delay: (L.delay || 0) + (over ? (i / n) * over : 0), rot: L.rot !== undefined ? numOf(L.rot) * Math.PI / 180 : rand(0, 6.28), spin: numOf(L.spin ?? 0) };   // rot (degrees) fixes the angle, e.g. 90 for falling rain streaks
      const grav = L.gravity || 0, drag = L.drag ?? 0.96, img = shape === "image" ? loadImg(L.img) : null;
      add({ ...o, upd(q, dt) { q.vx *= Math.pow(drag, dt * 60); q.vy = q.vy * Math.pow(drag, dt * 60) + grav * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.rot += q.spin * dt * Math.PI / 180; },
        draw(c, q, t) {
          const size = s0 + (s1 - s0) * t, al = Math.max(0, al0 + (al1 - al0) * t); if (al <= 0.001 || size <= 0.1) return;
          c.globalAlpha = Math.min(1, al); c.globalCompositeOperation = L.add ? "lighter" : "source-over"; c.translate(q.x, q.y); c.rotate(q.rot);
          if (img) { if (img.ready) c.drawImage(img.img, -size / 2, -size / 2, size, size); } else drawShape(c, shape === "streak" ? "line" : shape, size, col2 ? mix(col, col2, t) : col, L, t);
        } });
    }
  };
  // ---- cel-shaded pieces: flat colour in two tones, a dark ink outline, no glow, shapes that squash and stretch ----
  const INK = "#0b2547";
  const toneOf = (L, ctx) => { const col = colorOf(L.color, ctx) || "#59c6ff"; return { col, hi: (L.color2 && colorOf(L.color2, ctx)) || mix(col, "#ffffff", 0.55), ink: L.ink || INK }; };
  // a tapered crescent that sweeps along an arc, like the trail of a swung blade; thin at both tips, thick in the middle
  const swoosh = (L, p, ctx) => {
    const T = toneOf(L, ctx), r = numOf(L.r ?? 100), th = numOf(L.thick ?? 30), a0 = numOf(L.a0 ?? -150) * Math.PI / 180, a1 = numOf(L.a1 ?? -30) * Math.PI / 180;
    const sy = L.squash ?? 1, tilt = (L.tilt || 0) * Math.PI / 180, life = L.life ?? 0.28, N = 30;
    add({ life, delay: L.delay || 0, draw(c, o, t) {
      const head = EASES.out(Math.min(1, t / 0.55)), tail = EASES.in(Math.max(0, (t - 0.18) / 0.82));
      if (head - tail < 0.02) return;
      const edge = (k0, k1, a) => { const pts = []; for (let i = 0; i <= N; i++) { const v = i / N, u = tail + (head - tail) * v, ang = a0 + (a1 - a0) * u, w = Math.sin(Math.PI * Math.pow(v, 0.8)) * th / 2;
        pts.push([Math.cos(ang) * (r + w * k0), Math.sin(ang) * (r + w * k0), Math.cos(ang) * (r + w * k1), Math.sin(ang) * (r + w * k1)]); } return pts; };
      c.translate(p.x, p.y); c.rotate(tilt); c.scale(1, sy); c.lineJoin = "round"; c.globalAlpha = t > 0.7 ? Math.max(0, (1 - t) / 0.3) : 1;
      const trace = (pts, ia, ib) => { c.beginPath(); pts.forEach((q, i) => (i ? c.lineTo(q[ia], q[ia + 1]) : c.moveTo(q[ia], q[ia + 1]))); for (let i = pts.length - 1; i >= 0; i--) c.lineTo(pts[i][ib], pts[i][ib + 1]); c.closePath(); };
      const body = edge(1, -1);
      trace(body, 0, 2); c.strokeStyle = T.ink; c.lineWidth = 7; c.stroke(); c.fillStyle = T.col; c.fill();
      const band = edge(0.85, 0.1); trace(band, 0, 2); c.fillStyle = T.hi; c.fill();   // the lit side of the crescent
      const core = edge(0.55, 0.3); trace(core, 0, 2); c.fillStyle = "#ffffff"; c.fill();
    } });
  };
  // a cel-shaded splash crown: pointed water spikes shoot up around a flat ring and fall back
  const crown = (L, p, ctx) => {
    const T = toneOf(L, ctx), n = Math.max(3, Math.round(L.n ?? 7)), R0 = numOf(L.r ?? 34), H = numOf(L.h ?? 70), W = numOf(L.w ?? 22), spread = (L.spread ?? 160) * Math.PI / 180, life = L.life ?? 0.55;
    const seeds = Array.from({ length: n }, () => 0.75 + Math.random() * 0.5);
    add({ life, delay: L.delay || 0, draw(c, o, t) {
      c.translate(p.x, p.y); c.lineJoin = "round";
      const grow = EASES.back(Math.min(1, t / 0.32)), fall = t > 0.5 ? Math.max(0, 1 - Math.pow((t - 0.5) / 0.5, 1.5)) : 1;
      for (let i = 0; i < n; i++) {
        const f = (i + 0.5) / n, ang = -Math.PI / 2 + (f - 0.5) * spread, dx = Math.cos(ang), dy = Math.sin(ang), h = H * seeds[i] * (0.55 + 0.45 * Math.sin(Math.PI * f)) * grow * fall, w = W * (0.7 + 0.3 * seeds[i]) * (0.4 + 0.6 * fall);
        if (h < 2) continue;
        const bx = dx * R0, by = dy * R0 * 0.55, tx = bx + dx * h, ty = by + dy * h, nx = -dy, ny = dx;
        c.beginPath(); c.moveTo(bx - nx * w / 2, by - ny * w / 2); c.quadraticCurveTo(bx - nx * w * 0.5 + dx * h * 0.55, by - ny * w * 0.5 + dy * h * 0.55, tx, ty);
        c.quadraticCurveTo(bx + nx * w * 0.5 + dx * h * 0.55, by + ny * w * 0.5 + dy * h * 0.55, bx + nx * w / 2, by + ny * w / 2); c.closePath();
        c.strokeStyle = T.ink; c.lineWidth = 5; c.stroke(); c.fillStyle = T.col; c.fill();
        c.beginPath(); c.moveTo(bx - nx * w / 2, by - ny * w / 2); c.quadraticCurveTo(bx - nx * w * 0.5 + dx * h * 0.55, by - ny * w * 0.5 + dy * h * 0.55, tx, ty); c.quadraticCurveTo(bx - nx * w * 0.05 + dx * h * 0.5, by - ny * w * 0.05 + dy * h * 0.5, bx, by); c.closePath();
        c.fillStyle = T.hi; c.fill();
        c.beginPath(); c.arc(tx + dx * w * 0.22, ty + dy * w * 0.22, w * 0.3, 0, 6.283); c.fillStyle = T.col; c.fill(); c.strokeStyle = T.ink; c.lineWidth = 3.5; c.stroke();   // a rounded droplet tip: water, not ice
        c.beginPath(); c.arc(tx + dx * w * 0.18 - nx * w * 0.08, ty + dy * w * 0.18 - ny * w * 0.08, w * 0.1, 0, 6.283); c.fillStyle = "#ffffff"; c.fill();
      }
    } });
  };
  // a flat ellipse ripple on the ground: ink outline, coloured band, pale inner line
  const ripple = (L, p, ctx) => {
    const T = toneOf(L, ctx), r0 = numOf(L.r0 ?? 10), r1 = numOf(L.r1 ?? 110), th = numOf(L.w ?? 12), sy = L.squash ?? 0.42, life = L.life ?? 0.5;
    add({ life, delay: L.delay || 0, draw(c, o, t) {
      const rr = r0 + (r1 - r0) * EASES.out(t), w = Math.max(1, th * (1 - t * 0.7));
      c.translate(p.x, p.y); c.scale(1, sy); c.globalAlpha = t > 0.6 ? (1 - t) / 0.4 : 1;
      c.beginPath(); c.arc(0, 0, rr, 0, 6.283); c.strokeStyle = T.ink; c.lineWidth = w + 7; c.stroke(); c.strokeStyle = T.col; c.lineWidth = w; c.stroke(); c.strokeStyle = T.hi; c.lineWidth = Math.max(1, w * 0.3); c.stroke();
    } });
  };
  // manga speed lines: thin wedges flying outward from a point, or streaming along a direction
  const speedlines = (L, p, ctx) => {
    const col = colorOf(L.color, ctx) || "#ffffff", n = Math.max(2, Math.round(L.n ?? 12)), life = L.life ?? 0.28, directional = L.dir !== undefined;
    const lines = Array.from({ length: n }, (_, i) => ({ a: (i / n) * 6.283 + rand(-0.15, 0.15), off: rand(-1, 1), k: rand(0.7, 1.2), d: rand(0, 0.08) }));
    add({ life, delay: L.delay || 0, draw(c, o, t) {
      c.translate(p.x, p.y); c.fillStyle = col; c.strokeStyle = L.ink || INK; c.lineWidth = L.ink ? 3 : 0; c.lineJoin = "round";
      for (const q of lines) {
        const tt = Math.max(0, t - q.d), r0 = L.r0 ?? 30, r1 = L.r1 ?? 150, w = (L.w ?? 7) * q.k, h = EASES.out(Math.min(1, tt / 0.5)), tl = EASES.in(Math.max(0, (tt - 0.15) / 0.85));
        let ax, ay, bx, by, nx, ny;
        if (directional) { const d = L.dir * Math.PI / 180, dx = Math.cos(d), dy = Math.sin(d), len = L.len ?? 190, sp = L.span ?? 130; nx = -dy; ny = dx; const ox = nx * q.off * sp, oy = ny * q.off * sp;
          ax = ox - dx * len / 2 + dx * len * tl * q.k; ay = oy - dy * len / 2 + dy * len * tl * q.k; bx = ox - dx * len / 2 + dx * len * h * q.k; by = oy - dy * len / 2 + dy * len * h * q.k; }
        else { const dx = Math.cos(q.a), dy = Math.sin(q.a); nx = -dy; ny = dx; ax = dx * (r0 + (r1 - r0) * tl * 0.9); ay = dy * (r0 + (r1 - r0) * tl * 0.9); bx = dx * (r0 + (r1 - r0) * h * q.k); by = dy * (r0 + (r1 - r0) * h * q.k); }
        c.globalAlpha = Math.max(0, 1 - t * 0.5);
        c.beginPath(); c.moveTo(ax, ay); c.lineTo(bx + nx * w / 2, by + ny * w / 2); c.lineTo(bx - nx * w / 2, by - ny * w / 2); c.closePath(); if (L.ink) c.stroke(); c.fill();
      }
    } });
  };
  // ---- liquid: gooey metaball water. Many soft blobs are added up, cut at one level (so they merge and pinch off like real liquid), and shaded flat in
  // three tones by which side faces the light: no outlines, organic edges, a hand-animated cartoon-water look. Drawn on a small off-screen canvas each frame. ----
  let blobSprite = null;
  const getBlobSprite = () => { if (blobSprite) return blobSprite; const b = document.createElement("canvas"); b.width = b.height = 64; const g = b.getContext("2d"), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return (blobSprite = b); };
  const rgbOf = (col, to, k = 0) => { const a = hex3(col), b = to ? hex3(to) : a; return [0, 1, 2].map(i => Math.round(a[i] + (b[i] - a[i]) * k)); };
  const liquid = (L, p, ctx) => {
    const col = colorOf(L.color, ctx) || "#3fa9ff", C0 = rgbOf(col), CH = rgbOf(L.color2 ? colorOf(L.color2, ctx) : col, "#ffffff", L.color2 ? 0 : 0.6), CS = rgbOf(col, L.color3 || "#0a2466", 0.5);
    const BOX = L.box ?? 230, SC = 0.62, size = Math.ceil(BOX * 2 * SC), life = L.life ?? 0.7, mode = L.mode || "splash", sq = L.squash ?? 1, THR = 0.5, KS = Math.max(2, Math.round((L.shade ?? 7) * SC * 2));
    const fc = document.createElement("canvas"), oc = document.createElement("canvas"); fc.width = fc.height = oc.width = oc.height = size;
    const fx = fc.getContext("2d", { willReadFrequently: true }), ox = oc.getContext("2d"), out = ox.createImageData(size, size), sprite = getBlobSprite();
    const blobs = [], R = (a, b) => rand(a, b), sz = L.size || [6, 14], D = Math.PI / 180;
    const mk = (x, y, vx, vy, r0, o = {}) => blobs.push({ x, y: y * sq, vx, vy: vy * sq, r0, r1: o.r1 ?? r0 * 0.15, life: o.life ?? R(0.35, 0.65), delay: o.delay || 0, g: o.g ?? (L.g ?? 700), drag: o.drag ?? 0.94, hist: [], age: 0, trail: o.trail ?? (L.trail ?? 4) });
    const build = () => {
      const n = Math.round(L.n ?? 24);
      if (mode === "splash") {   // a fountain: blobs thrown up and out from a base, big and low in the middle, thin and fast at the edges, shedding droplets
        const r = L.r ?? 30, over = L.over ?? 0.1, spread = (L.spread ?? 110) * D, dir = (L.dir ?? -90) * D;
        for (let i = 0; i < n; i++) { const f = i / Math.max(1, n - 1), a = dir + (R(0, 1) - 0.5) * spread, edge = Math.abs(a - dir) / (spread / 2 || 1), sp = R(...(L.speed || [220, 460])) * (1 - edge * 0.25);
          mk(R(-r, r), R(-6, 6), Math.cos(a) * sp, Math.sin(a) * sp, R(sz[0], sz[1]) * (1.1 - edge * 0.45), { delay: over * f, life: R(0.4, 0.75) }); }
      } else if (mode === "wave") {   // a sweeping crest: blobs laid along an arc one after another, thick in the middle, ragged on the outside, flinging droplets off the tip
        const r = L.r ?? 100, a0 = (L.a0 ?? -150) * D, a1 = (L.a1 ?? -30) * D, th = L.thick ?? 30, sweep = L.sweep ?? life * 0.35;
        for (let i = 0; i < n; i++) { const u = i / Math.max(1, n - 1), a = a0 + (a1 - a0) * u, taper = Math.pow(Math.sin(Math.PI * Math.min(1, u * 0.92 + 0.04)), 0.75), nx = Math.cos(a), ny = Math.sin(a), tx = -ny * Math.sign(a1 - a0), ty = nx * Math.sign(a1 - a0), o = R(-0.5, 0.5) * th * 0.7;
          mk((r + o) * nx, (r + o) * ny, tx * R(30, 120) + nx * R(-10, 50), ty * R(30, 120) + ny * R(-10, 50), Math.max(3, th / 2 * taper * R(0.7, 1.1)), { delay: u * sweep, life: R(0.28, 0.5), g: 120, drag: 0.9 });
          if (i % 3 === 0 && taper > 0.4) mk(r * nx, r * ny, tx * R(220, 420) + nx * R(40, 160), ty * R(220, 420) + ny * R(40, 160), R(2.5, 5.5), { delay: u * sweep, life: R(0.3, 0.55), g: 500, drag: 0.96, trail: 6 }); }
      } else if (mode === "burst") {   // a splat: streaky arms flying out in all directions, big blobs near the middle, thin droplets at the ends
        const arms = Math.max(3, Math.round(L.arms ?? 6)), per = Math.max(2, Math.round(n / arms)), a00 = R(0, 6.28);
        for (let k = 0; k < arms; k++) { const a = a00 + (k / arms) * 6.283 + R(-0.2, 0.2);
          for (let j = 0; j < per; j++) { const f = j / (per - 1 || 1), sp = (L.speed ? R(...L.speed) : R(120, 260)) * (0.35 + f * 1.1);
            mk(Math.cos(a) * 8, Math.sin(a) * 8, Math.cos(a) * sp, Math.sin(a) * sp, Math.max(2.5, R(sz[0], sz[1]) * (1 - f * 0.75)), { life: R(0.3, 0.5) + f * 0.12, delay: f * 0.04, drag: 0.9, g: L.g ?? 200, trail: 5 }); } }
      } else if (mode === "jet") {   // a stream shooting along a direction
        const dir = (L.dir ?? -45) * D, spread = (L.spread ?? 14) * D, over = L.over ?? 0.18;
        for (let i = 0; i < n; i++) { const f = i / Math.max(1, n - 1), a = dir + (R(0, 1) - 0.5) * spread, sp = R(...(L.speed || [500, 900]));
          mk(0, 0, Math.cos(a) * sp, Math.sin(a) * sp, R(sz[0], sz[1]) * (1 - f * 0.4), { delay: over * f, life: R(0.25, 0.45), g: L.g ?? 300, drag: 0.97, trail: 7 }); }
      }
    };
    add({ life, delay: L.delay || 0, start() { build(); },
      upd(o, dt) { for (const b of blobs) { if (o.age < b.delay) continue; b.age += dt; const k = Math.pow(b.drag, dt * 60); b.vx *= k; b.vy = b.vy * k + b.g * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.hist.push(b.x, b.y); if (b.hist.length > b.trail * 2) b.hist.splice(0, 2); } },
      draw(c, o, t) {
        fx.setTransform(1, 0, 0, 1, 0, 0); fx.clearRect(0, 0, size, size); fx.globalCompositeOperation = "lighter"; const h = size / 2;
        for (const b of blobs) { if (o.age < b.delay || b.age >= b.life) continue; const tb = Math.pow(b.age / b.life, 0.8), r = (b.r0 + (b.r1 - b.r0) * tb) * SC * 2;
          fx.drawImage(sprite, h + b.x * SC - r, h + b.y * SC - r, r * 2, r * 2);
          for (let q = 0; q < b.hist.length - 2; q += 2) { const f = 1 - q / b.hist.length, rr = r * (0.35 + 0.55 * f); fx.drawImage(sprite, h + b.hist[q] * SC - rr, h + b.hist[q + 1] * SC - rr, rr * 2, rr * 2); } }
        const src = fx.getImageData(0, 0, size, size).data, dst = out.data, at = (x, y) => (x < 0 || y < 0 || x >= size || y >= size ? 0 : src[(y * size + x) * 4 + 3] / 255);
        for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
          const f = src[(y * size + x) * 4 + 3] / 255, i = (y * size + x) * 4;
          if (f < THR - 0.03) { dst[i + 3] = 0; continue; }
          const lit = at(x - KS, y - KS) < THR, shade = at(x + KS, y + KS) < THR, C = lit ? CH : shade ? CS : C0;
          dst[i] = C[0]; dst[i + 1] = C[1]; dst[i + 2] = C[2]; dst[i + 3] = Math.max(0, Math.min(1, (f - (THR - 0.03)) / 0.06)) * 255;
        }
        ox.putImageData(out, 0, 0);
        c.globalAlpha = t > 0.8 ? Math.max(0, (1 - t) / 0.2) : 1; c.imageSmoothingEnabled = true; c.drawImage(oc, p.x - BOX, p.y - BOX, BOX * 2, BOX * 2);
      } });
  };
  const hitstopLayer = L => add({ life: 0.01, delay: L.delay || 0, draw() {}, start() { freezeUntil = performance.now() + (L.ms ?? 70); } });
  const punchLayer = L => {   // the whole board pops toward the camera for a moment (uses the independent `scale` property, so it stacks with a shake)
    const el = document.getElementById("battle-main") || document.querySelector(".vfx-stage"); if (!el) return;
    const life = Math.max(0.05, L.life ?? 0.22), amp = L.amp ?? 0.03;
    add({ life, delay: L.delay || 0, draw(c, o, t) { el.style.scale = String(1 + amp * Math.sin(Math.PI * Math.pow(t, 0.6))); }, end() { el.style.scale = ""; } });
  };
  const shakeLayer = (L, ctx) => {
    const el = document.getElementById("battle-main") || document.querySelector(".vfx-stage"); if (!el) return;
    const life = Math.max(0.05, L.life ?? 0.3), amp = numOf(L.amp ?? 8);
    add({ life, delay: L.delay || 0, draw(c, o, t) { const k = (1 - t) * amp; el.style.transform = `translate(${rand(-k, k).toFixed(1)}px,${rand(-k, k).toFixed(1)}px)`; if (t > 0.97) el.style.transform = ""; }, end() { el.style.transform = ""; } });
  };
  const tintLayer = (L, ctx) => {
    const col = colorOf(L.color, ctx) || "#ffffff", life = Math.max(0.05, L.life ?? 0.4), peak = L.alpha ?? 0.35;
    add({ life, delay: L.delay || 0, draw(c, o, t) { c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = peak * Math.sin(Math.PI * t) ** 0.7; c.fillStyle = col; c.fillRect(0, 0, cv.width, cv.height); } });
  };
  const soundLayer = (L) => { if (!L.name) return; add({ life: 0.01, delay: L.delay || 0, draw() {}, start() { if (FG.audio && FG.audio.play) FG.audio.play(L.name); } }); };

  const LAYERS = {
    ring: (L, p, r, ctx) => ring(p.x, p.y, { r0: L.r0, r1: L.r1, life: L.life, w0: L.w0, color: colorOf(L.color, ctx), delay: L.delay, alpha: L.alpha }),
    flash: (L, p, r, ctx) => flash(p.x, p.y, L.r ?? 100, L.life, colorOf(L.color, ctx), L.delay),
    slash: (L, p, r, ctx) => slash(p.x, p.y, { angle: numOf(L.angle), len: L.len, w: L.w, color: colorOf(L.color, ctx), life: L.life, delay: L.delay }),
    fang: (L, p, r, ctx) => fang(p.x, p.y, { up: L.up, size: L.size, color: colorOf(L.color, ctx), life: L.life, delay: L.delay }),
    burst: (L, p, r, ctx) => { const { type, at, ox, oy, oyf, skipIfSelf, n, ...o } = L; o.color = colorOf(o.color, ctx); if (o.angle !== undefined) o.angle = numOf(o.angle); burst(p.x, p.y, n ?? 8, o); },
    sparks: (L, p, r, ctx) => sparksAt(p.x, p.y, colorOf(L.color, ctx), L.n, L.speed),
    cheerLines: (L, p, r, ctx) => cheerLines(p.x, p.y, { n: L.n, r0: L.r0, r1: L.r1, life: L.life, w: L.w, delay: L.delay, color: L.color && colorOf(L.color, ctx) }),
    stars: (L, p) => stars(p.x, p.y, L.n ?? 6, { speed: L.speed, life: L.life, size: L.size, g: L.g, delay: L.delay, stagger: L.stagger, angle: L.angle, spread: L.spread }),
    sparkles: (L, p) => sparkles(p.x, p.y, L.n ?? 6, { speed: L.speed, delay: L.delay }),
    cheer: (L, p, r) => cheerAt(r, L.big ?? 1, L.delay || 0),
    rise: (L, p, r, ctx) => rise(r, colorOf(L.color, ctx), L.shape || "plus", L.n),
    glitch: (L, p, r, ctx) => glitchAt(r, colorOf(L.color, ctx) || "#ff4de0"),
    sprite: (L, p, r, ctx) => actor(L, p, ctx, "sprite"),
    shape: (L, p, r, ctx) => actor(L, p, ctx, "shape"),
    emitter: (L, p, r, ctx) => emitter(L, p, ctx),
    shake: (L, p, r, ctx) => shakeLayer(L, ctx),
    liquid: (L, p, r, ctx) => liquid(L, p, ctx),
    swoosh: (L, p, r, ctx) => swoosh(L, p, ctx),
    crown: (L, p, r, ctx) => crown(L, p, ctx),
    ripple: (L, p, r, ctx) => ripple(L, p, ctx),
    speedlines: (L, p, r, ctx) => speedlines(L, p, ctx),
    hitstop: L => hitstopLayer(L),
    punch: L => punchLayer(L),
    tint: (L, p, r, ctx) => tintLayer(L, ctx),
    sound: (L) => soundLayer(L),
    projectile: (L, p, r, ctx) => { if (!ctx.caster || !ctx.target) return; projectile({ x: ctx.caster.cx, y: ctx.caster.cy }, { x: ctx.target.cx, y: ctx.target.cy }, { shape: L.shape, color: colorOf(L.color, ctx), life: L.life, arc: L.arc, delay: L.delay }); },
  };
  FG.VFX_LAYER_TYPES = Object.keys(LAYERS);
  // ctx: { caster: rect | null, target: rect, color, casterCard, targetCard }
  const onceAt = new WeakMap();
  const playLayers = (layers, ctx) => {
    for (const L of layers || []) {
      const r = L.at === "caster" ? ctx.caster : ctx.target, draw = LAYERS[L.type];
      if (!r || !draw) continue;
      if (L.skipIfSelf && ctx.casterCard === ctx.targetCard) continue;
      if (L.once) { const now = performance.now(); if (onceAt.get(L) && now - onceAt.get(L) < (L.once === true ? 700 : L.once * 1000)) continue; onceAt.set(L, now); }   // `once`: plays for the first target of an area attack only
      const p = { x: r.cx + (L.ox || 0), y: r.cy + (L.oy || 0) + (L.oyf || 0) * r.h };
      draw(L, p, r, ctx);
    }
  };
  const preset = (kind, name) => FG.VFX && FG.VFX[kind] && FG.VFX[kind][name];

  // ---- cast presets: what the casting looks like before damage lands; each returns how long it takes (ms) ----
  const CAST = {
    swarm:  ({ caster, targets }) => {   // a stream of rats runs from Jello to every enemy
      const a = R(caster); targets.forEach(t => { const b = R(t); for (let i = 0; i < 14; i++) ratDot({ x: a.cx, y: a.cy }, { x: b.cx, y: b.cy }, { life: rand(0.5, 0.75), delay: i * 0.03 }); }); return 780; },
    matrix: ({ targets }) => {   // green code rains down over the targets
      const cols = "01アイウエオカキクケコ<>{}#$%"; targets.forEach(t => { const r = R(t);
        add({ life: 0.7, draw(c, o, p) { c.globalAlpha = (p < 0.15 ? p / 0.15 : p > 0.7 ? (1 - p) / 0.3 : 1) * 0.72; c.fillStyle = "#031a0e"; c.fillRect(r.x, r.y, r.w, r.h);
          c.globalAlpha = 0.25 * (1 - p); c.fillStyle = "#12c26a"; for (let y = r.y; y < r.y + r.h; y += 4) c.fillRect(r.x, y, r.w, 1); } });
        for (let i = 0; i < 46; i++) { const x = r.x + rand(0, r.w), d = rand(0, 0.45); particle(x, r.y - 20, { vy: rand(300, 480), drag: 1, life: 0.55, s0: rand(12, 18), s1: 10, shape: "text", text: cols[Math.floor(Math.random() * cols.length)], color: i % 6 ? "#38ff8e" : "#e8fff2", delay: d, spin: 0 }); } }); return 640; },
    rallyingCheer: ({ caster, targets }) => {   // a big cheer over the whole team: lines and stars from every ally, stars raining down
      const a = R(caster), cards = (targets.length ? targets : [caster]).map(R);
      stars(a.cx, a.y, 8, { speed: [80, 220], size: [18, 28], angle: -1.57, spread: 2.2 });
      cards.forEach((r, i) => cheerAt(r, 1.15, 0.15 + i * 0.12));
      const x0 = Math.min(...cards.map(r => r.x)), x1 = Math.max(...cards.map(r => r.x + r.w)), y0 = Math.min(...cards.map(r => r.y));
      for (let i = 0; i < 26; i++) particle(rand(x0 - 30, x1 + 30), y0 - 50, { vy: rand(120, 260), vx: rand(-20, 20), drag: 0.99, g: 40, life: rand(0.8, 1.3), s0: rand(14, 24), s1: 8, shape: "text", text: i % 3 ? "★" : "✦", color: pick(CHEER), delay: rand(0, 0.5), spin: rand(-3, 3) });
      ring((x0 + x1) / 2, a.cy, { r0: 20, r1: Math.max(260, (x1 - x0) * 0.7), life: 0.7, w0: 14, color: "#ffc83a", delay: 0.1 }); return 1000; },
    fortress: ({ caster }) => {   // a shield dome over the whole ally row, a ground shockwave from Knotanother
      const a = R(caster), cards = [...document.querySelectorAll(".fcard.ally")].map(R);
      const x0 = Math.min(...cards.map(r => r.x)), x1 = Math.max(...cards.map(r => r.x + r.w)), y0 = Math.min(...cards.map(r => r.y)), y1 = Math.max(...cards.map(r => r.y + r.h));
      dome((x0 + x1) / 2, y1 - 20, (x1 - x0) / 2 + 40, (y1 - y0) * 0.8, { color: "#ffd96a", life: 1.2 });
      ring(a.cx, a.y + a.h, { r0: 10, r1: 320, life: 0.6, w0: 12, color: "#ffe9a8" }); burst(a.cx, a.y + a.h - 10, 14, { speed: [60, 220], life: [0.5, 0.9], size: [14, 26], shape: "soft", color: "#a8845a", add: false, alpha: 0.5, angle: -1.57, spread: 2.4 });
      return 500; },
  };

  // ---- effect presets: what gaining a status looks like on the card ----
  const EFFECT = {
    rat:    card => { const r = R(card); burst(r.cx, r.cy + r.h * 0.1, 7, { speed: [50, 150], life: [0.35, 0.6], size: [10, 16], shape: "soft", color: "#4a3a30", add: false, alpha: 0.6, g: 120 });
                      for (let i = 0; i < 3; i++) ratDot({ x: r.cx, y: r.cy + r.h * 0.1 }, { x: r.cx + rand(-70, 70), y: r.cy + rand(-30, 60) }, { life: 0.45, delay: i * 0.05, wob: 20 }); },
    ratGather: card => { const r = R(card), c0 = { x: r.cx, y: r.cy + r.h * 0.1 }; for (let i = 0; i < 9; i++) { const a = rand(0, 6.283), d = rand(70, 110);
      ratDot({ x: c0.x + Math.cos(a) * d, y: c0.y + Math.sin(a) * d * 0.7 }, c0, { life: rand(0.35, 0.5), delay: i * 0.03, wob: 12 }); }
      burst(c0.x, c0.y, 8, { speed: [20, 90], life: [0.35, 0.6], size: [10, 16], shape: "soft", color: "#4a3a30", add: false, alpha: 0.5, delay: 0.3 }); },
  };
  // everything else (heal, buff, debuff, brace, cheer, encore, cover, glitch) is a data preset in data/vfx-data.js
  const playEffect = (name, card, color, caster) => { const pr = preset("effect", name); if (pr) playLayers(pr.layers, { target: R(card), caster: caster ? R(caster) : null, color, casterCard: caster, targetCard: card }); };

  // ================= public effects =================
  const impact = (card, { vfx, dtype, color = "#ffd96a", weak = false, amount = 0 }) => {
    if (reduced()) return;
    const r = R(card), pr = preset("impact", vfx) || preset("impact", dtype === "physical" ? "slash" : "zap");
    if (pr) playLayers(pr.layers, { target: r, color, targetCard: card });
    const host = card.querySelector(".fcard-float");
    card.classList.remove("flash"); void card.offsetWidth; card.classList.add("flash");
    if (weak) {
      burst(r.cx, r.cy, 14, { speed: [100, 280], life: [0.4, 0.8], size: [8, 14], shape: "plus", color: "#fff2a8", g: 0 });
      ring(r.cx, r.cy, { r0: 8, r1: 120, life: 0.45, w0: 6, color: "#fff2a8" });
      if (host) { const w = make("v-weak", host, {}, "WEAK!"); later(w, 1200); }
    }
  };
  const castFor = (name, ctx) => {
    if (reduced() || !ctx.targets.length) return 0;
    const pr = preset("cast", name);
    if (pr) { playLayers(pr.layers, { caster: R(ctx.caster), target: R(ctx.targets[0]), color: ctx.color, casterCard: ctx.caster, targetCard: ctx.targets[0] }); return pr.ms || 0; }
    return CAST[name] ? CAST[name](ctx) : 0;
  };
  const effect = (card, ev, casterCard, color) => {
    if (reduced()) return;
    const n = ev.name || "";
    if (ev.stackId === "rats") EFFECT.rat(card);
    else if (n === "Covered") { playEffect("cover", card, color, casterCard); setCovered(card, true, casterCard && casterCard.dataset.uid); }
    else if (n === "Braced" || n === "Unyielding") playEffect("brace", card);
    else if (n === "Rallying Cheer" || n === "Baton Pass" || n === "Fired Up") playEffect("cheer", card);
    else if (/^Buffs \+/.test(n)) playEffect("encore", card);
    else if (/ Weakness$/.test(n)) playEffect("glitch", card, color);
    else if (ev.good) playEffect("buff", card);
    else playEffect("debuff", card);
  };
  const heal = card => { if (!reduced()) playEffect("heal", card); };
  const ratsAppear = card => { if (reduced() || !card) return 0; EFFECT.ratGather(card); return 650; };
  // a defeated enemy breaks apart: flash, a puff of smoke, ash and sparkles drifting up
  const vanish = (card, color = "#ffd96a") => {
    if (reduced() || !card) return;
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
        particle(r.x + r.w * rand(0.6, 0.85), r.y + r.h * 0.22, { vx: rand(8, 26), vy: -rand(28, 46), drag: 0.995, life: rand(1.5, 2.1), s0: rand(12, 16), s1: rand(26, 34), shape: "text", text: z, color: "#7fb4ff", spin: 0 }); }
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
        const a = src.getBoundingClientRect(), b = card.getBoundingClientRect(), right = b.left + b.width / 2 > a.left + a.width / 2;
        const x0 = right ? a.right : a.left, x1 = right ? b.left : b.right, y0 = a.top + a.height * 0.5, y1 = b.top + b.height * 0.5;
        const mx = (x0 + x1) / 2, my = (y0 + y1) / 2 - 34 - Math.abs(x1 - x0) * 0.12, fadeIn = Math.min(1, o.age / 0.35);
        const path = () => { c.beginPath(); c.moveTo(x0, y0); c.quadraticCurveTo(mx, my, x1, y1); };
        c.globalAlpha = fadeIn; c.lineCap = "round";
        c.strokeStyle = "#0f3a1c"; c.lineWidth = 11; path(); c.stroke();
        c.shadowColor = "#3fd66a"; c.shadowBlur = 14 + Math.sin(o.age * 4) * 4; c.strokeStyle = "#3fd66a"; c.lineWidth = 7; path(); c.stroke();
        c.shadowBlur = 0; c.strokeStyle = "#c9ffd8"; c.lineWidth = 2.5; path(); c.stroke();
        for (const [x, y] of [[x0, y0], [x1, y1]]) { c.fillStyle = "#3fd66a"; c.strokeStyle = "#0f3a1c"; c.lineWidth = 3; c.beginPath(); c.arc(x, y, 7, 0, 6.283); c.fill(); c.stroke(); c.fillStyle = "#e6ffec"; c.beginPath(); c.arc(x, y, 3, 0, 6.283); c.fill(); }
        for (let i = 0; i < 3; i++) {   // light pulses running along the rope
          const p = (o.age * 0.7 + i / 3) % 1, q = 1 - p, x = q * q * x0 + 2 * q * p * mx + p * p * x1, y = q * q * y0 + 2 * q * p * my + p * p * y1;
          c.fillStyle = "#fff"; c.globalAlpha = fadeIn * 0.9; c.beginPath(); c.arc(x, y, 3.2, 0, 6.283); c.fill(); }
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
  const dash = (card, targets) => {   // the attacker steps toward its targets
    if (!card || !targets.length || reduced()) return false;
    const r = card.getBoundingClientRect(), s = stageScale();
    const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    let tx = 0, ty = 0;
    for (const t of targets) { const q = t.getBoundingClientRect(); tx += q.left + q.width / 2; ty += q.top + q.height / 2; }
    tx /= targets.length; ty /= targets.length;
    let dx = (tx - cx) * 0.4 / s, dy = (ty - cy) * 0.4 / s;
    const len = Math.hypot(dx, dy), cap = 180;
    if (len > cap) { dx *= cap / len; dy *= cap / len; }
    card.classList.add("dashing"); card.style.translate = `${dx}px ${dy}px`;
    return true;
  };
  const undash = card => { if (!card) return; card.style.translate = ""; setTimeout(() => card.classList.remove("dashing"), 260); };
  const cutIn = (unit, abilityName) => {
    if (reduced()) return;
    const art = unit.char ? unit.char.image : "";
    const c = make("cutin", null, { "--el": (FG.ELEMENTS[unit.element] || FG.ELEMENT_NONE).color }, `
      <div class="cutin-band"></div><img src="${art}" alt="">
      <div class="cutin-text"><small>${FG.escapeText(unit.name)}</small><strong>${FG.escapeText(abilityName)}</strong></div>`);
    later(c, 1300);
  };
  const banner = (text, sub = "") => {
    if (reduced()) return;
    later(make("wave-banner", null, {}, `<strong>${FG.escapeText(text)}</strong>${sub ? `<small>${FG.escapeText(sub)}</small>` : ""}`), 1700);
  };
  const confetti = () => {
    if (reduced()) return;
    const box = make("confetti", null, {}), cols = ["#f5c279", "#e0508a", "#3fae86", "#4a7fd8", "#a64fd0", "#ffd24d"];
    for (let i = 0; i < 70; i++) make("piece", box, { "--x": `${rand(0, 100)}%`, "--c": cols[i % cols.length], "--t": `${rand(2.2, 4.2)}s`, "--d": `${rand(0, 0.9)}s`, "--r": `${rand(300, 900)}deg`, "--dx": `${rand(-80, 80)}px`, "--w": `${rand(6, 11)}px` });
    later(box, 5500);
  };
  const defeat = () => { if (!reduced()) later(make("defeat-fade", null, {}), 6000); };

  // resolves once every canvas effect has played out (or after maxMs), so the next action never starts on top of this one
  const settle = (maxMs = 1400) => new Promise(res => { const t0 = performance.now(); const chk = () => (!objs.some(o => !o.persist) || performance.now() - t0 > maxMs ? res() : setTimeout(chk, 40)); chk(); });
  // Plays one data preset on its own (FloofStudio's preview). o: { caster, target, color } are cards. Returns the cast's duration in ms.
  const play = (kind, name, { caster, target, color } = {}) => {
    const pr = preset(kind, name);
    if (reduced() || !pr || !target) return 0;
    playLayers(pr.layers, { caster: caster ? R(caster) : null, target: R(target), color, casterCard: caster, targetCard: target });
    return pr.ms || 0;
  };
  return { ctl, sample, play, settle, embers, impact, cast: castFor, effect, heal, explode, setSleeping, vanish, ratsAppear, setCovered, clearTethers, setBubble, dash, undash, cutIn, banner, confetti, defeat };
})();
if (!FG.IN_STUDIO) FG.vfx.embers();   // FloofStudio shows no ambient embers
