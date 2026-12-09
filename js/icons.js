// Small line icons for the round corner buttons (Auto, Fast, Leave, Log, Options, Sound), all in one style:
// a 24x24 grid, rounded 2px strokes in the button's text colour. FG.icon(name) gives the <svg> markup.
(() => {
  // the gear's outline: 8 teeth around a ring, worked out once
  const gear = (() => {
    const pts = [], n = 8, R = 10, r = 7.4, half = Math.PI / n;
    for (let i = 0; i < n; i++) {
      const a = (i * 2 * Math.PI) / n;
      for (const [ang, rad] of [[a - half * 0.95, r], [a - half * 0.45, R], [a + half * 0.45, R], [a + half * 0.95, r]])
        pts.push(`${(12 + rad * Math.cos(ang)).toFixed(2)} ${(12 + rad * Math.sin(ang)).toFixed(2)}`);
    }
    return `<path d="M${pts.join("L")}Z"/><circle cx="12" cy="12" r="3.2"/>`;
  })();
  const PATHS = {
    auto: '<path d="M19.5 12a7.5 7.5 0 1 1-2.2-5.3"/><path d="M19.8 3.8v3.6h-3.6"/><path class="fill" d="M10 8.6l5 3.4-5 3.4z"/>',
    fast: '<path class="fill" d="M3.5 6.5l7.5 5.5-7.5 5.5z"/><path class="fill" d="M12.5 6.5l7.5 5.5-7.5 5.5z"/>',
    leave: '<path d="M3 21h18"/><path d="M13 3.5h5.5V21"/><path class="fill soft" d="M5 21V5l8-1.5V21z"/><circle class="fill" cx="10.4" cy="12.5" r="1"/>',
    log: '<path d="M6 3h12v18H6z"/><path d="M9 8h6M9 12h6M9 16h3.5"/>',
    options: gear,
    sound: '<path class="fill" d="M3.5 9.5h3.5l5-4v13l-5-4H3.5z"/><path d="M15.5 9a4 4 0 0 1 0 6"/><path d="M18 6.5a7.5 7.5 0 0 1 0 11"/>',
    muted: '<path class="fill" d="M3.5 9.5h3.5l5-4v13l-5-4H3.5z"/><path d="M15.5 9.5l5 5M20.5 9.5l-5 5"/>',
  };
  FG.icon = name => `<svg class="ui-icon" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${PATHS[name] || ""}</svg>`;
})();
