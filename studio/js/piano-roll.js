// Piano roll: a MIDI-style note editor on canvases. Used by the Audio module for the melody and for every track.
//   S.pianoRoll({ lane, ghosts, total, barSteps, chords, snap, barsShown, onChange, hear }) -> { el, redraw, playhead, setSnap, setBars, setLane }
// lane: { notes: [[step, midi, length, velocity?]] (edited in place), drums: bool, color, readOnly: bool, onReadOnly() }
// ghosts: () => [{ notes, color }] other tracks shown dimly behind the notes
FG.Studio = FG.Studio || {};
(() => {
  const S = FG.Studio, { h } = S;
  const KEYW = 64, RULER = 22, VELH = 70, LO = 36, HI = 96;

  S.pianoRoll = opts => {
    const st = { snap: opts.snap || 1, bars: opts.barsShown || 4, lane: opts.lane, sel: new Set(), drag: null, box: null, lastLen: 2, head: null };
    const rows = () => (st.lane.drums ? S.DRUM_ROWS.map(r => r[0]) : Array.from({ length: HI - LO + 1 }, (_, i) => HI - i));
    const CH = () => (st.lane.drums ? 24 : 12);
    const total = () => opts.total();
    const scroller = h("div", { class: "pr-scroll", tabindex: 0 });
    const ruler = h("canvas", { class: "pr-ruler" }), keys = h("canvas", { class: "pr-keys" }), notes = h("canvas", { class: "pr-notes" }), vel = h("canvas", { class: "pr-vel" });
    const headLine = h("div", { class: "roll-head" });
    const status = h("div", { class: "roll-sel" });
    let CW = 14;
    const layout = () => {
      const avail = Math.max(320, (scroller.clientWidth || 800) - KEYW - 4);
      CW = Math.max(3, Math.min(60, avail / (st.bars * opts.barSteps)));
      const W = Math.ceil(total() * CW) + 1, H = rows().length * CH();
      for (const [c, w, hh] of [[ruler, W, RULER], [notes, W, H], [vel, W, VELH]]) { c.width = w; c.height = hh; c.style.width = `${w}px`; c.style.height = `${hh}px`; }
      keys.width = KEYW; keys.height = H; keys.style.width = `${KEYW}px`; keys.style.height = `${H}px`;
      headLine.style.height = `${H}px`;
    };
    const isBlack = m => [1, 3, 6, 8, 10].includes(m % 12);
    const draw = () => {
      layout();
      const lane = st.lane, R = rows(), ch = CH(), W = notes.width, H = notes.height, color = lane.color || "#d9a441";
      // ruler
      let g = ruler.getContext("2d"); g.clearRect(0, 0, ruler.width, RULER); g.fillStyle = "#1b1410"; g.fillRect(0, 0, ruler.width, RULER);
      g.font = "bold 11px sans-serif";
      for (let b = 0; b * opts.barSteps < total(); b++) { const x = b * opts.barSteps * CW; g.fillStyle = "#6b5a45"; g.fillRect(x, 0, 1, RULER); g.fillStyle = "#bfae92"; g.fillText(`Bar ${b + 1}`, x + 4, 14); const ch0 = opts.chords && opts.chords()[b]; if (ch0 && CW * opts.barSteps > 70) { g.fillStyle = "#d9a441"; g.fillText(S.chordLabel(ch0), x + 52, 14); } }
      // keys
      g = keys.getContext("2d"); g.clearRect(0, 0, KEYW, H);
      R.forEach((m, i) => { const y = i * ch;
        if (lane.drums) { g.fillStyle = "#241b15"; g.fillRect(0, y, KEYW, ch - 1); g.fillStyle = "#bfae92"; g.font = "11px sans-serif"; g.fillText(S.DRUM_ROWS.find(r => r[0] === m)[1], 4, y + 16); }
        else { g.fillStyle = isBlack(m) ? "#221a15" : "#e8d9b8"; g.fillRect(0, y, KEYW, ch - 1); if (m % 12 === 0) { g.fillStyle = "#3b1f0e"; g.font = "bold 10px sans-serif"; g.fillText(S.noteName(m), KEYW - 26, y + 9); } } });
      // grid
      g = notes.getContext("2d"); g.clearRect(0, 0, W, H);
      R.forEach((m, i) => { const y = i * ch; g.fillStyle = lane.drums ? (i % 2 ? "#1b1410" : "#1f1814") : isBlack(m) ? "#171210" : "#1f1814"; g.fillRect(0, y, W, ch); if (!lane.drums && m % 12 === 0) { g.fillStyle = "#3a2f25"; g.fillRect(0, y + ch - 1, W, 1); } });
      for (let s = 0; s <= total(); s++) { const bar = s % opts.barSteps === 0, beat = s % 4 === 0; if (!bar && !beat && CW < 8) continue; g.fillStyle = bar ? "#6b5a45" : beat ? "#3a2f25" : "#2a2119"; g.fillRect(s * CW, 0, 1, H); }
      if (opts.chords) opts.chords().forEach((c, b) => { if (c[1] === undefined) return; });
      // ghosts
      const rowOf = m => R.indexOf(m);
      if (!lane.drums && opts.ghosts) for (const gh of opts.ghosts()) { g.globalAlpha = 0.28; g.fillStyle = gh.color; for (const [s, m, len] of gh.notes) { const i = rowOf(m); if (i >= 0) g.fillRect(s * CW + 1, i * ch + 2, Math.max(2, len * CW - 2), ch - 4); } g.globalAlpha = 1; }
      // notes
      lane.notes.forEach((n, idx) => { const i = rowOf(n[1]); if (i < 0) return; const x = n[0] * CW, y = i * ch, w = Math.max(3, n[2] * CW - 1), on = st.sel.has(idx), v = n[3] ?? 1;
        g.globalAlpha = lane.readOnly ? 0.5 : 0.55 + 0.45 * Math.min(1, v); g.fillStyle = on ? "#ffe9a8" : color; g.fillRect(x + 1, y + 1, w, ch - 2); g.globalAlpha = 1;
        g.strokeStyle = on ? "#fff" : "#00000088"; g.strokeRect(x + 1.5, y + 1.5, w - 1, ch - 3);
        if (CW * n[2] > 34 && !lane.drums) { g.fillStyle = "#2a1a05"; g.font = "9px sans-serif"; g.fillText(S.noteName(n[1]), x + 4, y + ch - 3); } });
      if (st.box) { g.strokeStyle = "#7dd3ff"; g.fillStyle = "#7dd3ff22"; const b = st.box; g.fillRect(Math.min(b.x0, b.x1), Math.min(b.y0, b.y1), Math.abs(b.x1 - b.x0), Math.abs(b.y1 - b.y0)); g.strokeRect(Math.min(b.x0, b.x1), Math.min(b.y0, b.y1), Math.abs(b.x1 - b.x0), Math.abs(b.y1 - b.y0)); }
      // velocity lane
      g = vel.getContext("2d"); g.clearRect(0, 0, vel.width, VELH); g.fillStyle = "#120d0a"; g.fillRect(0, 0, vel.width, VELH);
      for (let s = 0; s <= total(); s += opts.barSteps) { g.fillStyle = "#3a2f25"; g.fillRect(s * CW, 0, 1, VELH); }
      lane.notes.forEach((n, idx) => { const v = Math.min(1.5, n[3] ?? 1), hh = Math.round((v / 1.5) * (VELH - 8)); g.fillStyle = st.sel.has(idx) ? "#ffe9a8" : color; g.fillRect(n[0] * CW + 1, VELH - 2 - hh, Math.max(3, Math.min(8, CW - 1)), hh); });
      const one = st.sel.size === 1 ? lane.notes[[...st.sel][0]] : null;
      status.textContent = st.sel.size > 1 ? `${st.sel.size} notes selected` : one ? `${lane.drums ? (S.DRUM_ROWS.find(r => r[0] === one[1]) || [0, "?"])[1] : S.noteName(one[1])} · starts at step ${one[0]} · ${Math.round(one[2] * 100) / 100} step${one[2] === 1 ? "" : "s"} long · velocity ${Math.round((one[3] ?? 1) * 100)}%` : `${lane.notes.length} note${lane.notes.length === 1 ? "" : "s"}`;
    };

    // ---- pointer handling ----
    const pos = (e, canvas) => { const r = canvas.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top; return { x, y, step: x / CW, row: Math.floor(y / CH()) }; };
    const midiOfRow = row => rows()[Math.max(0, Math.min(rows().length - 1, row))];
    const find = p => { for (let i = st.lane.notes.length - 1; i >= 0; i--) { const n = st.lane.notes[i], r = rows().indexOf(n[1]); if (r === p.row && p.x >= n[0] * CW && p.x <= (n[0] + n[2]) * CW) return i; } return -1; };
    const snapStep = v => Math.max(0, Math.floor(v / st.snap + 1e-6) * st.snap);
    const commit = label => opts.onChange(label);
    const ro = () => { if (st.lane.readOnly) { opts.onReadOnly && opts.onReadOnly(); return true; } return false; };
    notes.addEventListener("pointerdown", e => {
      if (e.button !== 0) return; scroller.focus();
      const p = pos(e, notes); if (p.row < 0 || p.row >= rows().length || p.step < 0 || p.step >= total()) return;
      const i = find(p), lane = st.lane;
      if (i < 0 && e.shiftKey) { st.box = { x0: p.x, y0: p.y, x1: p.x, y1: p.y }; st.drag = { mode: "box" }; notes.setPointerCapture(e.pointerId); return; }
      if (ro()) return;
      if (i < 0) {
        const n = [Math.floor(snapStep(p.step)), midiOfRow(p.row), Math.max(1, lane.drums ? 1 : st.lastLen), 1];
        if (!lane.drums && opts.defaultVel === false) n.length = 3;
        lane.notes.push(n); const idx = lane.notes.length - 1; st.sel = new Set([idx]); opts.hear(n[1]);
        st.drag = { mode: "new", idx, x0: p.x, orig: n.slice() };
      } else {
        const n = lane.notes[i];
        if (e.shiftKey) { st.sel.has(i) ? st.sel.delete(i) : st.sel.add(i); draw(); return; }
        if (!st.sel.has(i)) st.sel = new Set([i]);
        opts.hear(n[1]);
        st.drag = { mode: !lane.drums && p.x > (n[0] + n[2]) * CW - 6 ? "resize" : "move", p0: p, origs: new Map([...st.sel].map(k => [k, lane.notes[k].slice()])), moved: false };
      }
      notes.setPointerCapture(e.pointerId); draw();
    });
    notes.addEventListener("pointermove", e => {
      const d = st.drag; if (!d) return; const p = pos(e, notes), lane = st.lane;
      if (d.mode === "box") { st.box.x1 = p.x; st.box.y1 = p.y; draw(); return; }
      if (d.mode === "new") { const n = lane.notes[d.idx]; if (!lane.drums) n[2] = Math.max(1, Math.round((p.x - d.x0) / CW / st.snap) * st.snap || 1); draw(); return; }
      const dStep = Math.round((p.step - d.p0.step) / st.snap) * st.snap, dRow = p.row - d.p0.row;
      for (const [k, o] of d.origs) { const n = lane.notes[k]; if (!n) continue;
        if (d.mode === "resize") n[2] = Math.max(1, Math.min(total() - n[0], o[2] + dStep));
        else { n[0] = Math.max(0, Math.min(total() - n[2], Math.round(o[0] + dStep))); const r0 = rows().indexOf(o[1]), m = midiOfRow(r0 + dRow); if (m !== n[1]) { n[1] = m; if (k === [...st.sel][0]) opts.hear(m); } } }
      d.moved = true; draw();
    });
    notes.addEventListener("pointerup", () => {
      const d = st.drag; st.drag = null; if (!d) return;
      if (d.mode === "box") { const b = st.box, x0 = Math.min(b.x0, b.x1), x1 = Math.max(b.x0, b.x1), y0 = Math.min(b.y0, b.y1), y1 = Math.max(b.y0, b.y1); st.box = null;
        st.sel = new Set(st.lane.notes.map((n, i) => [n, i]).filter(([n]) => { const r = rows().indexOf(n[1]) * CH(); return n[0] * CW < x1 && (n[0] + n[2]) * CW > x0 && r < y1 && r + CH() > y0; }).map(([, i]) => i)); draw(); return; }
      if (d.mode === "new") st.lastLen = st.lane.notes[d.idx][2]; else if (d.mode === "resize") { const k = [...st.sel][0]; if (st.lane.notes[k]) st.lastLen = st.lane.notes[k][2]; }
      commit("notes"); draw();
    });
    notes.addEventListener("contextmenu", e => { e.preventDefault(); if (ro()) return; const i = find(pos(e, notes)); if (i >= 0) { st.lane.notes.splice(i, 1); st.sel = new Set(); commit("remove note"); draw(); } });
    // velocity: drag up and down on a note's bar
    vel.addEventListener("pointerdown", e => {
      if (ro()) return; const p = pos(e, vel), lane = st.lane;
      let i = lane.notes.findIndex(n => p.x >= n[0] * CW && p.x <= n[0] * CW + Math.max(8, Math.min(8, CW)));
      if (i < 0) i = lane.notes.reduce((best, n, k) => (Math.abs(n[0] * CW - p.x) < Math.abs((lane.notes[best] || [1e9])[0] * CW - p.x) ? k : best), -1);
      if (i < 0 || Math.abs(lane.notes[i][0] * CW - p.x) > 14) return;
      st.velDrag = { i }; if (!st.sel.has(i)) st.sel = new Set([i]); vel.setPointerCapture(e.pointerId); setVel(p);
    });
    const setVel = p => { const v = Math.max(0.05, Math.min(1.5, (1 - (p.y - 4) / (VELH - 8)) * 1.5)), val = Math.round(v * 100) / 100; for (const k of st.sel) { const n = st.lane.notes[k]; if (n) { n[3] = val; } } draw(); };
    vel.addEventListener("pointermove", e => { if (st.velDrag) setVel(pos(e, vel)); });
    vel.addEventListener("pointerup", () => { if (st.velDrag) { st.velDrag = null; commit("velocity"); } });
    scroller.addEventListener("keydown", e => {
      const lane = st.lane, sel = [...st.sel].filter(i => lane.notes[i]);
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "a") { e.preventDefault(); st.sel = new Set(lane.notes.map((_, i) => i)); draw(); return; }
      if (!sel.length || lane.readOnly) return;
      const mv = (fn, label) => { sel.forEach(i => fn(lane.notes[i])); e.preventDefault(); commit(label); draw(); };
      if (e.key === "Delete" || e.key === "Backspace") { lane.notes.splice(0, lane.notes.length, ...lane.notes.filter((_, i) => !st.sel.has(i))); st.sel = new Set(); e.preventDefault(); commit("remove notes"); draw(); }
      else if (e.key === "ArrowUp" && !lane.drums) mv(n => { n[1] = Math.min(HI, n[1] + (e.shiftKey ? 12 : 1)); opts.hear(n[1]); }, "notes");
      else if (e.key === "ArrowDown" && !lane.drums) mv(n => { n[1] = Math.max(LO, n[1] - (e.shiftKey ? 12 : 1)); opts.hear(n[1]); }, "notes");
      else if (e.key === "ArrowLeft") mv(n => { n[0] = Math.max(0, n[0] - st.snap); }, "notes");
      else if (e.key === "ArrowRight") mv(n => { n[0] = Math.min(total() - n[2], n[0] + st.snap); }, "notes");
      else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "d") {   // duplicate the selection right after itself
        e.preventDefault(); const a = Math.min(...sel.map(i => lane.notes[i][0])), b = Math.max(...sel.map(i => lane.notes[i][0] + lane.notes[i][2])), span = Math.ceil((b - a) / opts.barSteps) * opts.barSteps || opts.barSteps;
        const copies = sel.map(i => lane.notes[i].slice()).map(n => (n[0] += span, n)).filter(n => n[0] + n[2] <= total()); const start = lane.notes.length; lane.notes.push(...copies); st.sel = new Set(copies.map((_, k) => start + k)); commit("duplicate notes"); draw(); }
    });
    // clicking a key plays it
    keys.addEventListener("pointerdown", e => { const p = pos(e, keys); if (p.row >= 0 && p.row < rows().length) opts.hear(midiOfRow(p.row)); });

    const body = h("div", { class: "pr-inner" }, h("div", { class: "pr-top" }, h("div", { class: "pr-corner" }), ruler),
      h("div", { class: "pr-mid" }, h("div", { class: "pr-keycol" }, keys), h("div", { class: "pr-notewrap" }, notes, headLine)),
      h("div", { class: "pr-bot" }, h("div", { class: "pr-corner vel-label" }, "Velocity", h("small", null, "how hard")), vel));
    scroller.append(body);
    const el = h("div", { class: "pianoroll" }, scroller, status);
    const centre = () => { const ns = st.lane.notes.map(n => n[1]); const mid = st.lane.drums || !ns.length ? 66 : (Math.max(...ns) + Math.min(...ns)) / 2; scroller.scrollTop = st.lane.drums ? 0 : Math.max(0, (HI - mid) * CH() - 150); };
    const api = {
      el, redraw: draw, centre,
      setSnap(v) { st.snap = v; }, setBars(n) { st.bars = n; draw(); },
      setLane(lane) { st.lane = lane; st.sel = new Set(); draw(); centre(); },
      playhead(step) { if (step === null) { headLine.style.display = "none"; return; } headLine.style.display = "block"; headLine.style.left = `${step * CW}px`; const x = step * CW + KEYW; if (x < scroller.scrollLeft + KEYW || x > scroller.scrollLeft + scroller.clientWidth - 30) scroller.scrollLeft = Math.max(0, x - KEYW - 40); },
      selected: () => [...st.sel],
    };
    setTimeout(() => { draw(); centre(); }, 0);   // after it is in the page, so it can measure its width
    return api;
  };
})();
