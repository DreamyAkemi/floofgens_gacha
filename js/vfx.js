// Visual effects that are not part of the battle rules: floating embers, hit impacts, attack dashes,
// the ultimate cut-in, wave banners, confetti. Everything is plain DOM + CSS (see vfx.css); no images needed.
FG.vfx = (() => {
  const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
  const make = (cls, parent, css = {}, html = "") => {
    const e = document.createElement("div");
    e.className = cls; e.innerHTML = html;
    for (const k in css) e.style.setProperty(k, css[k]);
    (parent || document.body).append(e);
    return e;
  };
  const rand = (a, b) => a + Math.random() * (b - a);
  const later = (el, ms) => setTimeout(() => el.remove(), ms);

  // warm embers drifting up the screen, behind and over everything (very faint)
  const embers = () => {
    if (document.getElementById("embers") || reduced()) return;
    const box = make("embers", null, {});
    box.id = "embers";
    for (let i = 0; i < 26; i++) {
      make("ember", box, { "--x": `${rand(0, 100)}%`, "--s": `${rand(2, 5)}px`, "--t": `${rand(10, 20)}s`, "--d": `${-rand(0, 20)}s`, "--dx": `${rand(-60, 60)}px`, "--o": rand(0.25, 0.7) });
    }
  };

  // sparks, a slash streak (physical) or a ring (magic) on the card that was hit
  const impact = (card, { dtype, color = "#ffd96a", weak = false, amount = 0 }) => {
    const host = card.querySelector(".fcard-float");
    if (!host || reduced()) return;
    card.classList.remove("flash"); void card.offsetWidth; card.classList.add("flash");
    if (dtype === "physical") {
      const s = make("v-slash", host, { "--c": color, "--r": `${rand(-35, -20)}deg` });
      later(s, 450);
    } else {
      const r = make("v-ring", host, { "--c": color });
      later(r, 600);
    }
    const n = weak ? 14 : amount > 200 ? 10 : 7;
    for (let i = 0; i < n; i++) {
      const a = rand(0, Math.PI * 2), d = rand(30, weak ? 90 : 64);
      const sp = make("v-spark", host, { "--c": weak ? "#fff2a8" : color, "--dx": `${Math.cos(a) * d}px`, "--dy": `${Math.sin(a) * d}px`, "--sz": `${rand(3, weak ? 8 : 6)}px` });
      later(sp, 700);
    }
    if (weak) { const w = make("v-weak", host, {}, "WEAK!"); later(w, 900); }
  };

  // the attacker steps toward its targets, and back when the attack is over
  const stageScale = () => parseFloat(document.getElementById("stage-box")?.firstElementChild?.style.getPropertyValue("--s")) || 1;
  const dash = (card, targets) => {
    if (!card || !targets.length || reduced()) return false;
    const r = card.getBoundingClientRect(), s = stageScale();
    const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    let tx = 0, ty = 0;
    for (const t of targets) { const q = t.getBoundingClientRect(); tx += q.left + q.width / 2; ty += q.top + q.height / 2; }
    tx /= targets.length; ty /= targets.length;
    let dx = (tx - cx) * 0.4 / s, dy = (ty - cy) * 0.4 / s;
    const len = Math.hypot(dx, dy), cap = 180;
    if (len > cap) { dx *= cap / len; dy *= cap / len; }
    card.classList.add("dashing");
    card.style.translate = `${dx}px ${dy}px`;
    return true;
  };
  const undash = card => {
    if (!card) return;
    card.style.translate = "";
    setTimeout(() => card.classList.remove("dashing"), 260);
  };

  // a big band with the character's portrait when an ultimate goes off
  const cutIn = (unit, abilityName) => {
    if (reduced()) return;
    const art = unit.char ? unit.char.image : "";
    const c = make("cutin", null, { "--el": (FG.ELEMENTS[unit.element] || FG.ELEMENT_NONE).color }, `
      <div class="cutin-band"></div>
      <img src="${art}" alt="">
      <div class="cutin-text"><small>${FG.escapeText(unit.name)}</small><strong>${FG.escapeText(abilityName)}</strong></div>`);
    later(c, 1300);
  };

  // a title card across the middle: "Wave 2", boss names
  const banner = (text, sub = "") => {
    if (reduced()) return;
    const b = make("wave-banner", null, {}, `<strong>${FG.escapeText(text)}</strong>${sub ? `<small>${FG.escapeText(sub)}</small>` : ""}`);
    later(b, 1700);
  };

  const confetti = () => {
    if (reduced()) return;
    const box = make("confetti", null, {});
    const cols = ["#f5c279", "#e0508a", "#3fae86", "#4a7fd8", "#a64fd0", "#ffd24d"];
    for (let i = 0; i < 70; i++) {
      make("piece", box, { "--x": `${rand(0, 100)}%`, "--c": cols[i % cols.length], "--t": `${rand(2.2, 4.2)}s`, "--d": `${rand(0, 0.9)}s`, "--r": `${rand(300, 900)}deg`, "--dx": `${rand(-80, 80)}px`, "--w": `${rand(6, 11)}px` });
    }
    later(box, 5500);
  };

  const defeat = () => {
    if (reduced()) return;
    const v = make("defeat-fade", null, {});
    later(v, 6000);
  };

  return { embers, impact, dash, undash, cutIn, banner, confetti, defeat };
})();
FG.vfx.embers();
