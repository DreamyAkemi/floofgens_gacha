// The contextual banner across the middle of the battlefield: an ornamental nameplate built from code (no raster image).
// One SVG, redrawn for its width: the pointed ends and their ornaments are fixed (they never stretch), only the straight middle
// gets longer or shorter with the message. Each layer of the double border is one continuous shape, so there is no joint
// anywhere. Colours come from CSS custom properties per state (see .np in battle.css): turn (forest green), target
// (parchment), enemy (burgundy), ult (purple and gold).
(() => {
  const H = 46;          // banner height (px)
  const W = 44;          // the end ornaments' width (the part that never stretches)
  const TIP = 1;         // x of the point
  const SHOULDER = 18;   // where the slope meets the straight top and bottom edges (a blunt point: about 110 degrees)
  const BORDER = 2, BAND = 3, LINE = 1;   // the double border: brown edge, gold band, thin inner line
  // A soft watercolour mottling (generated noise, tiles seamlessly) over the fill, fading out toward the ends.
  const TEX = "data:image/svg+xml," + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="240" height="${H}"><filter id="g" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".011 .045" numOctaves="3" seed="7" stitchTiles="stitch"/><feColorMatrix values="0 0 0 0 .3 0 0 0 0 .18 0 0 0 0 .07 0 0 0 1.3 -.52"/></filter><rect width="240" height="${H}" filter="url(#g)"/></svg>`);

  // x of the top slope, inset by d, at height y (the bottom slope mirrors it).
  const slopeX = (d, y) => {
    const dx = TIP - SHOULDER, dy = H / 2, len = Math.hypot(dx, dy);
    const nx = dy / len, ny = -dx / len;                 // inward normal of the top slope
    return (nx * SHOULDER + d - ny * y) / nx;
  };
  // The whole plate's outline inset by d, for a total width T, as an SVG "points" string.
  const hexagon = (d, T) => {
    const top = d, bot = H - d, m = H / 2, a = slopeX(d, top), p = slopeX(d, m);
    return [[a, top], [T - a, top], [T - p, m], [T - a, bot], [a, bot], [p, m]].map(q => q.map(v => +v.toFixed(2)).join(",")).join(" ");
  };

  // Mirrored botanical sprig, curls and diamonds, for the left end (the right end is the same, flipped).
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

  const LAYERS = [[0, "var(--np-border)"], [BORDER, "var(--np-band)"], [BORDER + BAND, "var(--np-line)"], [BORDER + BAND + LINE, "var(--np-bg)"]];
  const IN = BORDER + BAND + LINE;
  const svg = () => `<svg class="np-svg" height="${H}" aria-hidden="true">
      <defs>
        <pattern id="np-grain" patternUnits="userSpaceOnUse" width="240" height="${H}"><image href="${TEX}" width="240" height="${H}"/></pattern>
        <linearGradient id="np-fade" gradientUnits="userSpaceOnUse" x1="0" x2="1"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop class="a" offset=".2" stop-color="#fff"/><stop class="b" offset=".8" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
        <mask id="np-mask" maskUnits="userSpaceOnUse"><rect class="np-mask-r" x="0" y="0" height="${H}" fill="url(#np-fade)"/></mask>
      </defs>
      ${LAYERS.map(([d, fill]) => `<polygon class="np-l" data-d="${d}" fill="${fill}"/>`).join("")}
      <polygon class="np-l np-grain" data-d="${IN}" fill="url(#np-grain)" mask="url(#np-mask)"/>
      <g class="np-orn-l">${ornaments()}</g>
      <g class="np-orn-r">${ornaments()}</g>
    </svg>`;

  // Draw the plate at total width T.
  const draw = (plate, T) => {
    T = Math.max(T, W * 2);   // never narrower than its two ends (a board still laying out can measure 0)
    const s = plate.querySelector(".np-svg");
    s.setAttribute("width", T.toFixed(2)); s.setAttribute("viewBox", `0 0 ${T.toFixed(2)} ${H}`);
    s.querySelectorAll(".np-l").forEach(p => p.setAttribute("points", hexagon(+p.dataset.d, T)));
    s.querySelector(".np-orn-r").setAttribute("transform", `translate(${T.toFixed(2)} 0) scale(-1 1)`);
    s.querySelector(".np-mask-r").setAttribute("width", T.toFixed(2));
    const g = s.querySelector("#np-fade"); g.setAttribute("x2", T.toFixed(2));
    g.querySelector(".a").setAttribute("offset", Math.min(.5, (W + 30) / T).toFixed(3)); g.querySelector(".b").setAttribute("offset", Math.max(.5, 1 - (W + 30) / T).toFixed(3));
    plate.style.width = `${T.toFixed(2)}px`;
    plate._w = T;
  };
  // Grow or shrink to T over a moment (ease out).
  const animate = (plate, T) => {
    cancelAnimationFrame(plate._raf);
    const from = plate._w || T, t0 = performance.now(), DUR = 280;
    if (Math.abs(from - T) < 0.5 || matchMedia("(prefers-reduced-motion: reduce)").matches) { draw(plate, T); return; }
    const step = now => { const k = Math.min(1, (now - t0) / DUR), e = 1 - Math.pow(1 - k, 3); draw(plate, from + (T - from) * e); if (k < 1) plate._raf = requestAnimationFrame(step); };
    plate._raf = requestAnimationFrame(step);
  };

  const MAX_TEXT = 700, MIN_TEXT = 110, PAD = 14, MIN_FONT = 13, END = W - 6;   // END: how much of each end sits beside the text

  FG.nameplate = {
    // The banner's markup; the message element keeps the id "banner".
    markup: () => `<div class="np" id="nameplate" data-state="turn" style="--np-h:${H}px">${svg()}<span class="np-text" id="banner"></span></div>`,
    // Show `text`: the centre resizes to fit it (long messages shrink their font first), an empty one fades the banner out.
    set(text) {
      const plate = FG.$("nameplate"), el = FG.$("banner");
      if (!el || !plate) return;
      el.textContent = text || "";
      el.style.fontSize = "";
      plate.classList.toggle("empty", !text);
      if (!text) return;
      // the text's room: 700px, or less on a narrow (portrait) board
      const room = plate.parentElement ? Math.min(MAX_TEXT, plate.parentElement.offsetWidth - PAD * 2 - END * 2) : MAX_TEXT;
      let w = el.offsetWidth, size = parseFloat(getComputedStyle(el).fontSize);
      while (w > room && size > MIN_FONT) { size -= 0.5; el.style.fontSize = `${size}px`; w = el.offsetWidth; }
      animate(plate, Math.max(MIN_TEXT, Math.min(room, w)) + PAD * 2 + END * 2);
    },
    // "turn" | "target" | "enemy" | "ult"
    state(s) { const plate = FG.$("nameplate"); if (plate) plate.dataset.state = s; },
    refit() { const el = FG.$("banner"); if (el) FG.nameplate.set(el.textContent); },
  };
})();
