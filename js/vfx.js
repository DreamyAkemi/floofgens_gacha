// Visual effects that are not part of the battle rules.
//  - a full-screen canvas for particles: explosions, slashes, projectiles, shields, matrix rain, rat swarms...
//  - small DOM effects: embers, attack dash, ultimate cut-in, wave banner, confetti, covered bubble
// Each ability can name its look with "vfx" in data/characters.js; without one, damage gets a slash (physical)
// or a burst (magic) in the attack's element colour. See the PRESETS tables below.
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
  const tick = now => {
    const dt = Math.min(0.05, (now - lastT) / 1000); lastT = now;
    c2.setTransform(dpr, 0, 0, dpr, 0, 0); c2.clearRect(0, 0, W, H);
    for (let i = objs.length - 1; i >= 0; i--) {
      const o = objs[i];
      if (o.delay > 0) { o.delay -= dt; continue; }
      o.age += dt;
      if (o.age >= o.life) { objs.splice(i, 1); continue; }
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
    rot: rand(0, 6.28), spin: o.spin ?? rand(-6, 6), text: o.text,
    upd(p, dt) { p.vx *= Math.pow(p.drag, dt * 60); p.vy = p.vy * Math.pow(p.drag, dt * 60) + p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.spin * dt; },
    draw(c, p, t) {
      const s = p.s0 + (p.s1 - p.s0) * t, a = Math.max(0, 1 - t) * p.alpha;
      c.globalAlpha = a; c.globalCompositeOperation = p.add ? "lighter" : "source-over"; c.fillStyle = p.color; c.strokeStyle = p.color;
      if (p.shape === "circle") { c.beginPath(); c.arc(p.x, p.y, Math.max(0.1, s), 0, 6.283); c.fill(); }
      else if (p.shape === "soft") { const g = c.createRadialGradient(p.x, p.y, 0, p.x, p.y, Math.max(1, s)); g.addColorStop(0, p.color); g.addColorStop(1, fade(p.color)); c.fillStyle = g; c.fillRect(p.x - s, p.y - s, s * 2, s * 2); }
      else if (p.shape === "square") { c.translate(p.x, p.y); c.rotate(p.rot); c.fillRect(-s / 2, -s / 2, s, s); }
      else if (p.shape === "streak") { const sp = Math.hypot(p.vx, p.vy) || 1; c.lineWidth = Math.max(1, s * 0.6); c.lineCap = "round"; c.beginPath(); c.moveTo(p.x, p.y); c.lineTo(p.x - p.vx / sp * s * 3, p.y - p.vy / sp * s * 3); c.stroke(); }
      else if (p.shape === "text") { c.font = `bold ${Math.max(8, s)}px monospace`; c.textAlign = "center"; c.lineJoin = "round"; if (p.shape === "text" && p.color === "#7fb4ff") { c.strokeStyle = "#10285a"; c.lineWidth = 4; c.strokeText(p.text, p.x, p.y); } c.fillText(p.text, p.x, p.y); }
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
    upd(o, dt) { o.rot += dt * 14;
      const p = Math.min(1, o.age / o.life); o.px = from.x + (to.x - from.x) * p; o.py = from.y + (to.y - from.y) * p - Math.sin(p * Math.PI) * arc;
      if (Math.random() < 0.9) particle(o.px, o.py, { vx: rand(-20, 20), vy: rand(-20, 20), life: 0.3, s0: 5, s1: 0, color, shape: "soft", alpha: 0.8 }); },
    draw(c, o) {
      c.translate(o.px, o.py); c.rotate(o.rot);
      if (shape === "cheese") {   // a yellow wedge with holes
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

  // ---- impact presets: what a hit looks like on the target ----
  const IMPACT = {
    slash:   (r, col) => { slash(r.cx, r.cy, { angle: rand(-0.9, -0.4), len: 170, w: 10, color: col }); sparksAt(r.cx, r.cy, col, 8); },
    claws:   (r, col) => { [-22, 0, 22].forEach((o, i) => slash(r.cx + o * 0.8, r.cy + o * 0.5, { angle: -0.9, len: 160, w: 7, color: col, delay: i * 0.055, life: 0.28 })); sparksAt(r.cx, r.cy, col, 8); },
    bite:    (r, col) => { fang(r.cx, r.cy - 6, { up: true, size: 66, color: "#fff4e6" }); fang(r.cx, r.cy + 6, { up: false, size: 66, color: "#fff4e6" });
                           burst(r.cx, r.cy, 6, { speed: [40, 130], life: [0.3, 0.6], size: [3, 5], color: "#ff6a6a", g: 200 }); ring(r.cx, r.cy, { r0: 8, r1: 70, life: 0.3, w0: 6, color: "#e0402a", delay: 0.12 }); },
    headbutt:(r, col) => { flash(r.cx, r.cy, 120, 0.28, "#ffb22e"); ring(r.cx, r.cy, { r0: 10, r1: 140, life: 0.4, w0: 13, color: "#ff9a1a" });
                           burst(r.cx, r.cy, 8, { speed: [60, 190], life: [0.5, 0.9], size: [6, 10], shape: "square", color: "#c79a5a", g: 500, add: false, drag: 0.95 });
                           burst(r.cx, r.cy, 5, { speed: [20, 70], life: [0.5, 0.9], size: [18, 30], shape: "soft", color: "#8a6a44", add: false, alpha: 0.5, g: -20 });
                           burst(r.cx, r.cy, 4, { speed: [40, 120], life: [0.5, 0.9], size: [9, 13], shape: "plus", color: "#fff2a8" }); },
    cheese:  (r, col) => { burst(r.cx, r.cy, 14, { speed: [50, 200], life: [0.4, 0.8], size: [6, 13], shape: "soft", color: "#ffd24d", g: 340, drag: 0.93 });
                           burst(r.cx, r.cy, 8, { speed: [60, 200], life: [0.4, 0.8], size: [3, 6], color: "#fff0a0", g: 340 }); ring(r.cx, r.cy, { r0: 8, r1: 80, life: 0.35, w0: 8, color: "#ffc21a" }); },
    can:     (r, col) => { flash(r.cx, r.cy, 80, 0.18, col); sparksAt(r.cx, r.cy, "#dfe6ee", 12, [100, 300]); ring(r.cx, r.cy, { r0: 6, r1: 90, life: 0.3, w0: 7, color: col });
                           burst(r.cx, r.cy, 5, { speed: [60, 160], life: [0.5, 0.8], size: [7, 10], shape: "square", color: "#b8bec6", g: 500, add: false }); },
    matrix:  (r, col) => { IMPACT.glitch(r, "#12c26a"); flash(r.cx, r.cy, 130, 0.3, "#3dff9d"); ring(r.cx, r.cy, { r0: 10, r1: 150, life: 0.5, w0: 11, color: "#12c26a" }); },
    glitch:  (r, col) => { for (let i = 0; i < 16; i++) particle(r.x + rand(0, r.w), r.y + rand(0, r.h), { life: rand(0.2, 0.45), s0: rand(6, 20), s1: 0, shape: "square", spin: 0, color: pick([col, "#ff4de0", "#4dfcff", "#ffffff"]), delay: rand(0, 0.15), drag: 1 });
                           for (let i = 0; i < 4; i++) add({ life: 0.25, delay: i * 0.06, draw(c, o, t) { c.globalAlpha = 1 - t; c.fillStyle = col; c.fillRect(r.x - 8, r.y + rand(0, r.h), r.w + 16, rand(2, 6)); } }); },
    fortress:(r, col) => { flash(r.cx, r.cy, 150, 0.32, "#ffb22e"); ring(r.cx, r.cy, { r0: 10, r1: 180, life: 0.5, w0: 15, color: "#d6892a" });
                           burst(r.cx, r.cy, 12, { speed: [90, 300], life: [0.6, 1], size: [7, 13], shape: "square", color: "#b88a52", g: 560, add: false, drag: 0.95 });
                           burst(r.cx, r.cy, 6, { speed: [20, 90], life: [0.7, 1.1], size: [24, 40], shape: "soft", color: "#7a5a3a", add: false, alpha: 0.5, g: -30 }); },
    sparkle: (r, col) => { flash(r.cx, r.cy, 100, 0.25, "#ffb22e"); cheerLines(r.cx, r.cy, { n: 10, r0: 20, r1: 90, life: 0.4, w: 4 }); stars(r.cx, r.cy, 6, { speed: [60, 190], size: [12, 20] }); sparkles(r.cx, r.cy, 8, { speed: [60, 200] });
                           ring(r.cx, r.cy, { r0: 8, r1: 90, life: 0.4, w0: 7, color: "#ffd96a" }); },
    counter: (r, col) => { slash(r.cx, r.cy, { angle: -2.4, len: 140, w: 8, color: "#ffd9a0" }); sparksAt(r.cx, r.cy, "#ffd9a0", 6); },
    zap:     (r, col) => { flash(r.cx, r.cy, 100, 0.22, col); ring(r.cx, r.cy, { r0: 8, r1: 110, life: 0.4, w0: 8, color: col }); sparksAt(r.cx, r.cy, col, 12, [80, 260]); burst(r.cx, r.cy, 5, { speed: [30, 110], life: [0.4, 0.8], size: [8, 12], shape: "plus", color: "#fff" }); },
  };

  // ---- cast presets: what the casting looks like before damage lands; each returns how long it takes (ms) ----
  const CAST = {
    cheese: ({ caster, targets }) => { const a = R(caster), b = R(targets[0]); projectile({ x: a.cx, y: a.cy }, { x: b.cx, y: b.cy }, { shape: "cheese", color: "#ffd24d", life: 0.42, arc: 90 }); return 440; },
    can:    ({ caster, targets, color }) => { const a = R(caster), b = R(targets[0]); projectile({ x: a.cx, y: a.cy }, { x: b.cx, y: b.cy }, { shape: "can", color, life: 0.42, arc: 110 }); return 440; },
    swarm:  ({ caster, targets }) => {   // a stream of rats runs from Jello to every enemy
      const a = R(caster); targets.forEach(t => { const b = R(t); for (let i = 0; i < 14; i++) ratDot({ x: a.cx, y: a.cy }, { x: b.cx, y: b.cy }, { life: rand(0.5, 0.75), delay: i * 0.03 }); }); return 780; },
    matrix: ({ targets }) => {   // green code rains down over the targets
      const cols = "01アイウエオカキクケコ<>{}#$%"; targets.forEach(t => { const r = R(t);
        add({ life: 0.7, draw(c, o, p) { c.globalAlpha = (p < 0.15 ? p / 0.15 : p > 0.7 ? (1 - p) / 0.3 : 1) * 0.72; c.fillStyle = "#031a0e"; c.fillRect(r.x, r.y, r.w, r.h);
          c.globalAlpha = 0.25 * (1 - p); c.fillStyle = "#12c26a"; for (let y = r.y; y < r.y + r.h; y += 4) c.fillRect(r.x, y, r.w, 1); } });
        for (let i = 0; i < 46; i++) { const x = r.x + rand(0, r.w), d = rand(0, 0.45); particle(x, r.y - 20, { vy: rand(300, 480), drag: 1, life: 0.55, s0: rand(12, 18), s1: 10, shape: "text", text: cols[Math.floor(Math.random() * cols.length)], color: i % 6 ? "#38ff8e" : "#e8fff2", delay: d, spin: 0 }); } }); return 640; },
    // Oarebt: the baton spins over to the ally with a trail of stars, then a little cheer goes off on them
    batonPass: ({ caster, targets }) => { const a = R(caster), b = R(targets[0]);
      stars(a.cx, a.cy, 4, { speed: [40, 120], size: [12, 18] });
      projectile({ x: a.cx, y: a.cy }, { x: b.cx, y: b.cy }, { shape: "baton", color: "#ffc83a", life: 0.5, arc: 110 });
      cheerAt(b, 0.9, 0.5); return 700; },
    pepTalk: ({ caster, targets }) => { const a = R(caster), b = R(targets[0]);   // pom-pom cheer: lines and stars around the ally, a little hop of sparkles from Oarebt
      sparkles(a.cx, a.cy - a.h * 0.2, 7); stars(a.cx, a.cy - a.h * 0.2, 4, { speed: [40, 130], size: [11, 16] });
      cheerAt(b, 1, 0.12); cheerLines(b.cx, b.cy, { n: 18, r0: 60, r1: 150, life: 0.55, delay: 0.3, color: "#fff2a8", w: 3 }); return 650; },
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
  const rise = (r, color, shape, n = 8) => { for (let i = 0; i < n; i++) particle(r.x + rand(0.15, 0.85) * r.w, r.y + r.h * rand(0.55, 0.95), { vy: shape === "chev" && color === "#ff7a7a" ? rand(60, 110) : -rand(70, 140), vx: rand(-10, 10), drag: 0.97, life: rand(0.8, 1.3), s0: rand(7, 11), s1: 6, shape, color, delay: rand(0, 0.35), spin: 0 }); };
  const EFFECT = {
    heal:   card => { const r = R(card); rise(r, "#7dffb0", "plus", 9); ring(r.cx, r.cy + r.h * 0.2, { r0: 10, r1: 80, life: 0.6, w0: 5, color: "#7dffb0" }); },
    buff:   card => rise(R(card), "#8de7ff", "chev", 7),
    debuff: card => rise(R(card), "#ff7a7a", "chev", 7),
    rat:    card => { const r = R(card); burst(r.cx, r.cy + r.h * 0.1, 7, { speed: [50, 150], life: [0.35, 0.6], size: [10, 16], shape: "soft", color: "#4a3a30", add: false, alpha: 0.6, g: 120 });
                      for (let i = 0; i < 3; i++) ratDot({ x: r.cx, y: r.cy + r.h * 0.1 }, { x: r.cx + rand(-70, 70), y: r.cy + rand(-30, 60) }, { life: 0.45, delay: i * 0.05, wob: 20 }); },
    ratGather: card => { const r = R(card), c0 = { x: r.cx, y: r.cy + r.h * 0.1 }; for (let i = 0; i < 9; i++) { const a = rand(0, 6.283), d = rand(70, 110);
      ratDot({ x: c0.x + Math.cos(a) * d, y: c0.y + Math.sin(a) * d * 0.7 }, c0, { life: rand(0.35, 0.5), delay: i * 0.03, wob: 12 }); }
      burst(c0.x, c0.y, 8, { speed: [20, 90], life: [0.35, 0.6], size: [10, 16], shape: "soft", color: "#4a3a30", add: false, alpha: 0.5, delay: 0.3 }); },
    brace:  card => { const r = R(card); ring(r.cx, r.cy, { r0: 20, r1: 120, life: 0.6, w0: 10, color: "#ffd96a" }); rise(r, "#ffd96a", "chev", 8); flash(r.cx, r.cy, 120, 0.35, "#ffd07a"); },
    glitch: (card, color) => { IMPACT.glitch(R(card), color || "#ff4de0"); },
    cheer:  card => cheerAt(R(card), 0.8),
    encore: card => { const r = R(card); stars(r.cx, r.cy, 4, { speed: [30, 100], size: [10, 15] }); sparkles(r.cx, r.cy, 5); },
    cover:  (card, color, caster) => {   // the tether itself is persistent (setTether); this is the snap when it forms
      const t = R(card); ring(t.cx, t.cy, { r0: 10, r1: 90, life: 0.5, w0: 6, color: "#3fd66a" }); sparksAt(t.cx, t.cy, "#9dffb4", 10, [60, 200]);
      if (caster && caster !== card) { const a = R(caster); sparksAt(a.cx, a.cy, "#9dffb4", 8, [60, 160]); } },
  };

  // ================= public effects =================
  const impact = (card, { vfx, dtype, color = "#ffd96a", weak = false, amount = 0 }) => {
    if (reduced()) return;
    const r = R(card), fn = IMPACT[vfx] || (dtype === "physical" ? IMPACT.slash : IMPACT.zap);
    fn(r, color);
    const host = card.querySelector(".fcard-float");
    card.classList.remove("flash"); void card.offsetWidth; card.classList.add("flash");
    if (weak) {
      burst(r.cx, r.cy, 14, { speed: [100, 280], life: [0.4, 0.8], size: [8, 14], shape: "plus", color: "#fff2a8", g: 0 });
      ring(r.cx, r.cy, { r0: 8, r1: 120, life: 0.45, w0: 6, color: "#fff2a8" });
      if (host) { const w = make("v-weak", host, {}, "WEAK!"); later(w, 1200); }
    }
  };
  const castFor = (name, ctx) => (!reduced() && CAST[name] && ctx.targets.length) ? CAST[name](ctx) : 0;
  const effect = (card, ev, casterCard, color) => {
    if (reduced()) return;
    const n = ev.name || "";
    if (ev.stackId === "rats") EFFECT.rat(card);
    else if (n === "Covered") { EFFECT.cover(card, color, casterCard); setCovered(card, true, casterCard && casterCard.dataset.uid); }
    else if (n === "Braced" || n === "Unyielding") EFFECT.brace(card);
    else if (n === "Rallying Cheer" || n === "Baton Pass" || n === "Fired Up") EFFECT.cheer(card);
    else if (/^Buffs \+/.test(n)) EFFECT.encore(card);
    else if (/ Weakness$/.test(n)) EFFECT.glitch(card, color);
    else if (ev.good) EFFECT.buff(card);
    else EFFECT.debuff(card);
  };
  const heal = card => { if (!reduced()) EFFECT.heal(card); };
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
  return { settle, embers, impact, cast: castFor, effect, heal, explode, setSleeping, vanish, ratsAppear, setCovered, clearTethers, setBubble, dash, undash, cutIn, banner, confetti, defeat };
})();
FG.vfx.embers();
