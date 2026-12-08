// The contextual banner across the middle of the battlefield: an ornamental nameplate built from code (no raster image).
// Three parts: a fixed left end cap (inline SVG), a centre that grows or shrinks with the message, and the same cap mirrored
// on the right. The caps never stretch; the height never changes. Colours come from CSS custom properties per state
// (see .np in battle.css): turn (forest green), target (parchment), enemy (burgundy), ult (purple and gold).
(() => {
  const H = 46;          // banner height (px); the caps are drawn for this height
  const W = 44;          // end cap width
  const TIP = 1;         // x of the point
  const SHOULDER = 18;   // where the slope meets the straight top and bottom edges (a blunt point: about 110 degrees)
  const BORDER = 2, BAND = 3, LINE = 1;   // the double border: brown edge, gold band, thin inner line (same in the centre)
  // A soft watercolour mottling (generated noise, tiles seamlessly) over the centre's fill; it fades out toward the caps, which are plain.
  const TEX = "data:image/svg+xml," + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="240" height="${H}"><filter id="g" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".011 .045" numOctaves="3" seed="7" stitchTiles="stitch"/><feColorMatrix values="0 0 0 0 .3 0 0 0 0 .18 0 0 0 0 .07 0 0 0 1.3 -.52"/></filter><rect width="240" height="${H}" filter="url(#g)"/></svg>`);

  // x of the top slope, inset by d, at height y (the bottom slope mirrors it).
  const slopeX = (d, y) => {
    const dx = TIP - SHOULDER, dy = H / 2, len = Math.hypot(dx, dy);
    const nx = dy / len, ny = -dx / len;                 // inward normal of the top slope
    return (nx * SHOULDER + d - ny * y) / nx;
  };
  // The chevron inset by d (the layers of the double border), as an SVG "points" string. `ext`: how far past the cap's edge
  // the layer reaches (it tucks over the centre; upper layers reach further so no seam shows).
  const inset = (d, ext = 0) => {
    const top = d, bot = H - d, mid = H / 2;
    return [[W + ext, top], [slopeX(d, top), top], [slopeX(d, mid), mid], [slopeX(d, top), bot], [W + ext, bot]].map(p => p.map(v => +v.toFixed(2)).join(",")).join(" ");
  };

  // Mirrored botanical sprig, curls and diamonds, in the cap's own coordinates (the right cap is the same, flipped).
  const ornaments = () => {
    const m = H / 2, IN = BORDER + BAND + LINE;            // IN: where the fill starts
    const apex = slopeX(IN, m);                             // the inner point
    const gx = apex + 4.6, gr = 4.6;                        // the gem sits right in the point, just touching the inner line
    const leaf = (x, y, rot) => `<path d="M0 0 C2 -1.7 5 -1.7 7 0 C5 1.7 2 1.7 0 0Z" transform="translate(${x} ${y}) rotate(${rot})"/>`;
    const curlY = IN + 4.5, cx0 = slopeX(IN, m - 6.5) + 2.5;   // the corner curls: from the slope's middle, round into a line under the top edge
    const curl = flip => { const y = v => flip ? H - v : v;
      return `<path d="M${cx0} ${y(m - 6.5)} C${cx0 + 1.5} ${y(curlY + 1.5)} ${cx0 + 5} ${y(curlY)} ${cx0 + 10} ${y(curlY)} H${W - 8}"/>`; };
    const dot = (x, y, r) => `<path d="M${x} ${y - r} l${r} ${r} ${-r} ${r} ${-r} ${-r}Z"/>`;
    return `
      <g fill="none" stroke="var(--np-orn)" stroke-width="1.1" stroke-linecap="round">
        <path d="M${gx + gr} ${m} H${gx + gr + 16}"/>${curl(false)}${curl(true)}
      </g>
      <g fill="var(--np-orn)">
        ${leaf(gx + gr + 3, m - 0.8, -36)}${leaf(gx + gr + 3, m + 0.8, 36)}${leaf(gx + gr + 9, m - 0.6, -28)}${leaf(gx + gr + 9, m + 0.6, 28)}
        ${dot(W - 5, curlY, 1.8)}${dot(W - 5, H - curlY, 1.8)}
      </g>
      <path d="M${gx} ${m - gr - 1} L${gx + gr} ${m} L${gx} ${m + gr + 1} L${gx - gr} ${m}Z" fill="var(--np-gem)" stroke="var(--np-border)" stroke-width="1" stroke-linejoin="round"/>
      <path d="M${gx} ${m - 2.2} L${gx + 1.8} ${m} L${gx} ${m + 2.2} L${gx - 1.8} ${m}Z" fill="var(--np-gem-hi)"/>`;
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
