// The contextual banner across the middle of the battlefield: an ornamental nameplate built from code (no raster image).
// Three parts: a fixed left end cap (inline SVG), a centre that grows or shrinks with the message, and the same cap mirrored
// on the right. The caps never stretch; the height never changes. Colours come from CSS custom properties per state
// (see .np in battle.css): turn (forest green), target (parchment), enemy (burgundy), ult (purple and gold).
(() => {
  const H = 60;          // banner height (px); the caps are drawn for this height
  const W = 58;          // end cap width
  const TIP = 1;         // x of the pointed tip
  const SHOULDER = 50;   // where the chevron's slope meets the straight top and bottom edges
  const BORDER = 3, BAND = 4, LINE = 1;   // the double border: brown edge, gold band, thin inner line (same in the centre)
  // A soft watercolour mottling (generated noise, tiles seamlessly) over the centre's fill; it fades out toward the caps, which are plain.
  const TEX = "data:image/svg+xml," + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="240" height="${H}"><filter id="g" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".011 .045" numOctaves="3" seed="7" stitchTiles="stitch"/><feColorMatrix values="0 0 0 0 .3 0 0 0 0 .18 0 0 0 0 .07 0 0 0 1.3 -.52"/></filter><rect width="240" height="${H}" filter="url(#g)"/></svg>`);

  // The chevron inset by d (the layers of the double border). Returns an SVG polygon "points" string.
  // `ext`: how far past the cap's edge the layer reaches (it tucks over the centre; upper layers reach further so no seam shows).
  const inset = (d, ext = 0) => {
    const dx = TIP - SHOULDER, dy = H / 2, len = Math.hypot(dx, dy);
    const nx = dy / len, ny = -dx / len;                 // inward normal of the top slope
    const c = nx * SHOULDER + d;                        // inset slope: nx*x + ny*y = c
    const xAt = y => (c - ny * y) / nx;
    const top = d, bot = H - d, mid = H / 2;
    return [[W + ext, top], [xAt(top), top], [xAt(mid), mid], [xAt(top), bot], [W + ext, bot]].map(p => p.map(v => +v.toFixed(2)).join(",")).join(" ");
  };

  // Mirrored botanical sprig, curls and diamonds, in the cap's own coordinates (the right cap is the same, flipped).
  const ornaments = () => {
    const m = H / 2;
    const leaf = (x, y, rot) => `<path d="M0 0 C2.6 -2.2 6.6 -2.2 9 0 C6.6 2.2 2.6 2.2 0 0Z" transform="translate(${x} ${y}) rotate(${rot})"/>`;
    return `
      <g class="np-orn" fill="var(--np-orn)">
        ${leaf(29, m - 1.2, -34)}${leaf(29, m + 1.2, 34)}${leaf(37, m - 1, -26)}${leaf(37, m + 1, 26)}
        <path d="M43 ${m - 14.5} l2.2 2.6 -2.2 2.6 -2.2 -2.6Z"/><path d="M43 ${m + 9.3} l2.2 2.6 -2.2 2.6 -2.2 -2.6Z"/>
      </g>
      <g fill="none" stroke="var(--np-orn)" stroke-width="1.3" stroke-linecap="round">
        <path d="M27 ${m} H46"/>
        <path d="M31 ${m - 9} C36 ${m - 17} 46 ${m - 20} ${W + 1} ${BORDER + BAND + 1.5}"/>
        <path d="M31 ${m + 9} C36 ${m + 17} 46 ${m + 20} ${W + 1} ${H - BORDER - BAND - 1.5}"/>
      </g>
      <path d="M21.5 ${m - 6.5} L27 ${m} L21.5 ${m + 6.5} L16 ${m}Z" fill="var(--np-gem)" stroke="var(--np-border)" stroke-width="1.2" stroke-linejoin="round"/>
      <path d="M21.5 ${m - 3} L24 ${m} L21.5 ${m + 3} L19 ${m}Z" fill="var(--np-gem-hi)"/>`;
  };

  const cap = side => `<svg class="np-cap ${side}" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" aria-hidden="true" preserveAspectRatio="none">
      <polygon points="${inset(0, 3)}" fill="var(--np-border)"/>
      <polygon points="${inset(BORDER, 4)}" fill="var(--np-band)"/>
      <polygon points="${inset(BORDER + BAND, 5)}" fill="var(--np-line)"/>
      <polygon points="${inset(BORDER + BAND + LINE, 6)}" fill="var(--np-bg)"/>
      ${ornaments()}
    </svg>`;

  const MAX_TEXT = 700, MIN_TEXT = 110, PAD = 14, MIN_FONT = 13;

  FG.nameplate = {
    // The banner's markup; the message element keeps the id "banner".
    markup: () => `<div class="np" id="nameplate" data-state="turn" style="--np-h:${H}px;--np-cap:${W}px;--np-b:${BORDER}px;--np-band-w:${BAND}px;--np-line-w:${LINE}px;--np-tex:url('${TEX}')">
        ${cap("l")}<div class="np-mid"><span class="np-text" id="banner"></span></div>${cap("r")}
      </div>`,
    // Show `text`: the centre resizes to fit it (long messages shrink their font first), an empty one fades the banner out.
    set(text) {
      const plate = FG.$("nameplate"), el = FG.$("banner"), mid = plate && plate.querySelector(".np-mid");
      if (!el || !mid) return;
      el.textContent = text || "";
      el.style.fontSize = "";
      plate.classList.toggle("empty", !text);
      if (!text) return;
      let w = el.offsetWidth, size = parseFloat(getComputedStyle(el).fontSize);
      while (w > MAX_TEXT && size > MIN_FONT) { size -= 0.5; el.style.fontSize = `${size}px`; w = el.offsetWidth; }
      mid.style.width = `${Math.max(MIN_TEXT, Math.min(MAX_TEXT, w)) + PAD * 2}px`;
    },
    // "turn" | "target" | "enemy" | "ult"
    state(s) { const plate = FG.$("nameplate"); if (plate) plate.dataset.state = s; },
    refit() { const el = FG.$("banner"); if (el) FG.nameplate.set(el.textContent); },
  };
})();
