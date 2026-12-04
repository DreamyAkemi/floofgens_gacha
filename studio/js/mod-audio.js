// Audio module: sound effects (layers of tones and noise) and songs (piano roll, chords, patterns), with live playback.
FG.Studio = FG.Studio || {};
FG.Studio.modules = FG.Studio.modules || {};
(() => {
  const S = FG.Studio, { h } = S;
  const sel = { kind: "sfx", id: "hitPhys" };   // survives switching tabs
  const pv = { replay: true, lastLen: 2 };
  const iconBtn = (text, title, fn, extra = "") => h("button", { class: `icon-btn ${extra}`, title, onclick: e => { e.preventDefault(); e.stopPropagation(); fn(); } }, text);
  const swap = (arr, i, j) => { if (j < 0 || j >= arr.length) return false; [arr[i], arr[j]] = [arr[j], arr[i]]; return true; };
  const slug = (name, taken) => { let id = name.replace(/[^A-Za-z0-9]+(.)?/g, (m, c) => (c ? c.toUpperCase() : "")).replace(/^./, c => c.toLowerCase()) || "song"; while (taken[id]) id += "2"; return id; };
  const list = () => (sel.kind === "sfx" ? FG.AUDIO.sfx : FG.AUDIO.songs);
  const cur = () => list()[sel.id];
  const SONG_USE = { home: "the title screen", battle: "fights", boss: "fights with a big enemy (over 2000 HP)" };
  const A = () => FG.audio;
  const NOTE_OPTIONS = () => { const o = []; for (let m = 24; m <= 71; m++) o.push({ value: m, label: S.noteName(m) }); return o; };

  S.lintAudio = (kind, p) => {
    const out = [];
    if (kind === "sfx") {
      if (!p.layers || !p.layers.length) out.push("No layers: this sound is silent.");
      (p.layers || []).forEach((L, i) => {
        if (!S.SFX_LAYERS[L.type]) out.push(`Layer ${i + 1}: unknown type "${L.type}" (it is skipped).`);
        if (L.type === "tone" && L.f === undefined && L.note === undefined) out.push(`Layer ${i + 1}: a tone needs a pitch (Hz or note).`);
        if (L.type === "play" && !FG.AUDIO.sfx[L.name]) out.push(`Layer ${i + 1}: plays “${L.name}”, which does not exist.`);
        if (L.vol > 1.2) out.push(`Layer ${i + 1}: very loud (${L.vol}). The limiter will squash it.`);
      });
    } else {
      const total = (p.chords || []).length * (p.barSteps || 16);
      if (!p.chords || !p.chords.length) out.push("No chords: the song cannot play.");
      if (!(p.bpm > 0)) out.push("The tempo must be above zero.");
      (p.melody || []).forEach(([st, m, len], i) => { if (st + len > total) out.push(`Melody note ${i + 1} (${S.noteName(m)}) runs past the end of the song.`); });
      (p.tracks || []).forEach(t => {
        if (!S.INSTRUMENTS.some(i => i.id === t.inst)) out.push(`Track “${t.name}”: unknown instrument “${t.inst}”.`);
        (t.hits || []).forEach(x => { if (x.k >= (p.barSteps || 16) || x.k < 0) out.push(`Track “${t.name}”: a hit at step ${x.k} is outside the bar.`); });
      });
    }
    return out.slice(0, 12);
  };

  S.modules.audio = {
    mount(main, app) {
      main.classList.add("three");
      const listEl = h("aside", { class: "list" }), center = h("section", { class: "center" }), side = h("aside", { class: "inspector" });
      main.append(listEl, center, side);
      if (!cur()) { sel.kind = "sfx"; sel.id = Object.keys(FG.AUDIO.sfx)[0]; }
      let timer = null, raf = 0, rollApi = null;
      const ctx = { refreshers: [], changed: (label, merge) => app.commit(label, merge), rerender: () => drawCenter(true) };
      const edited = (kind, id) => Object.keys(app.overrides.audio || {}).some(k => k.startsWith(`${kind === "sfx" ? "sfx" : "songs"}.${id}.`) || k === `${kind === "sfx" ? "sfx" : "songs"}.${id}`);
      const playing = () => { const p = A().position(); return !!p && p.song === sel.id && sel.kind === "song"; };
      const stop = () => { if (A()) A().stopMusic(); cancelAnimationFrame(raf); raf = 0; };
      const pick = (kind, id) => { stop(); sel.kind = kind; sel.id = id; drawAll(); if (kind === "sfx") play(); };

      // ---- playing ----
      const play = () => {
        if (!document.body.contains(center)) return;
        A().studioOn();
        if (sel.kind === "sfx") { A().play(sel.id); return; }
        if (playing()) { stop(); drawCenter(true); return; }
        A().music(sel.id); animate(); drawCenter(true);
      };
      const replay = () => { if (!pv.replay || sel.kind !== "sfx") return; clearTimeout(timer); timer = setTimeout(() => { A().studioOn(); A().play(sel.id); }, 300); };
      const animate = () => {
        cancelAnimationFrame(raf);
        const tick = () => {
          if (!document.body.contains(center)) return stop();
          const p = A().position();
          if (p && rollApi) rollApi.playhead(((p.step - (p.nextTime - p.now) / p.stepSec) % p.total + p.total) % p.total);
          else if (!p) { rollApi && rollApi.playhead(null); return; }
          raf = requestAnimationFrame(tick);
        };
        raf = requestAnimationFrame(tick);
      };

      // ---- list ----
      const drawList = () => {
        S.clear(listEl);
        const row = (kind, id, p, sub) => h("button", { class: `row-item ${sel.kind === kind && sel.id === id ? "on" : ""}`, onclick: () => pick(kind, id) },
          h("span", { class: "dot-ico" }, kind === "sfx" ? "♪" : "♫"), h("span", { class: "names" }, h("b", null, p.name || id), h("small", null, sub)),
          S.lintAudio(kind, p).length ? h("span", { class: "mark bad", title: "Problems" }, "!") : null, edited(kind, id) ? h("span", { class: "mark edit", title: "Changed from the data files" }, "●") : null);
        listEl.append(h("div", { class: "list-body" },
          h("div", { class: "group" }, `Sound effects (${Object.keys(FG.AUDIO.sfx).length})`),
          ...Object.entries(FG.AUDIO.sfx).map(([id, p]) => row("sfx", id, p, `${(p.layers || []).length} layer${(p.layers || []).length === 1 ? "" : "s"}`)),
          h("div", { class: "group" }, `Songs (${Object.keys(FG.AUDIO.songs).length})`),
          ...Object.entries(FG.AUDIO.songs).map(([id, p]) => row("song", id, p, SONG_USE[id] ? `plays on ${SONG_USE[id]}` : `${p.chords.length} bars · ${p.bpm} bpm`)),
          h("button", { class: "btn small wide", onclick: newSong }, "+ New song")));
      };
      const newSong = async () => {
        const name = await S.prompt("New song", "Name"); if (!name) return;
        const id = slug(name, FG.AUDIO.songs);
        FG.AUDIO.songs[id] = { name, bpm: 100, barSteps: 16, chords: [[48, 0], [53, 0], [55, 0], [48, 0]], melody: [], melodyVoices: [{ inst: "bell", vol: 0.3 }],
          tracks: [{ name: "Bass", inst: "bass", vol: 0.4, len: 2, hits: [{ k: 0, tone: "root" }, { k: 8, tone: "fifth" }] }, { name: "Kick", inst: "kick", vol: 0.6, hits: [{ k: 0 }, { k: 8 }] }, { name: "Hi-hat", inst: "hat", vol: 0.06, hits: [{ k: 4 }, { k: 12 }] }] };
        app.commit(`New song ${name}`); pick("song", id);
      };
      const duplicate = async () => {
        const src = cur(); const name = await S.prompt("Duplicate", "Name of the copy", `${src.name} copy`); if (!name) return;
        const id = slug(name, FG.AUDIO.songs); FG.AUDIO.songs[id] = Object.assign(S.copy(src), { name });
        app.commit(`Duplicate ${src.name}`); pick("song", id);
      };
      const remove = async () => {
        const p = cur(), used = Object.entries(FG.encounters).filter(([, e]) => e.music === sel.id).map(([, e]) => e.name);
        if (SONG_USE[sel.id]) return S.toast(`“${p.name}” is used by the game itself (${SONG_USE[sel.id]}) and cannot be deleted. Edit it instead.`, "error");
        if (!await S.confirm("Delete", `Delete “${p.name}”?${used.length ? ` ${used.join(", ")} use it and will fall back to the automatic music.` : ""} You can undo it until you close the page.`, "Delete", true)) return;
        stop(); delete FG.AUDIO.songs[sel.id]; app.commit(`Delete ${p.name}`); sel.id = Object.keys(FG.AUDIO.songs)[0]; drawAll();
      };

      // ---- sound effect editor ----
      const sfxMap = p => {
        const spans = (p.layers || []).map(L => { const d = S.SFX_LAYERS[L.type]; return d ? d.span(L) : [0, 0]; });
        const total = Math.max(0.5, ...spans.map(s => s[1]));
        const rows = (p.layers || []).map((L, i) => h("div", { class: "tl-row" }, h("span", { class: "tl-name" }, `${i + 1} ${(S.SFX_LAYERS[L.type] || {}).label || L.type}`),
          h("div", { class: "tl-track" }, h("div", { class: `tl-bar ${L.type}`, style: { left: `${spans[i][0] / total * 100}%`, width: `${Math.max(1, (spans[i][1] - spans[i][0]) / total * 100)}%` },
            title: `${spans[i][0].toFixed(2)} s → ${spans[i][1].toFixed(2)} s${L.vol !== undefined ? ` · loudness ${L.vol}` : ""}` }))));
        return h("div", { class: "timeline" }, h("div", { class: "tl-scale muted" }, "0 s", h("span", { class: "grow" }), `${total.toFixed(2)} s`), rows);
      };
      const sfxEditor = (p, c) => {
        const wrap = h("div", { class: "editor" }), layers = p.layers = p.layers || [];
        layers.forEach((L, i) => {
          const def = S.SFX_LAYERS[L.type];
          wrap.append(S.section(`${i + 1}. ${def ? def.label : L.type}`, def ? (def.fields.length ? S.fields(def.fields, L, c) : h("p", { class: "muted" }, "Made by code in js/audio.js; nothing to set here.")) : h("p", { class: "muted" }, `Unknown layer type "${L.type}". Edit it in the raw JSON below.`),
            { id: `snd|${sel.id}|${i}|${L.type}`, open: layers.length <= 4, actions: [
              iconBtn("↑", "Earlier", () => { if (swap(layers, i, i - 1)) { c.changed(`${p.name}: reorder layers`); drawCenter(true); } }),
              iconBtn("↓", "Later", () => { if (swap(layers, i, i + 1)) { c.changed(`${p.name}: reorder layers`); drawCenter(true); } }),
              iconBtn("⧉", "Duplicate this layer", () => { layers.splice(i + 1, 0, S.copy(L)); c.changed(`${p.name}: duplicate layer`); drawCenter(true); }),
              iconBtn("✕", "Delete this layer", () => { layers.splice(i, 1); c.changed(`${p.name}: delete layer`); drawCenter(true); }, "danger")] }));
        });
        wrap.append(h("select", { class: "sel", onchange: e => { if (!e.target.value) return; layers.push(S.SFX_LAYERS[e.target.value].make()); c.changed(`${p.name}: add layer`); drawCenter(true); } },
          h("option", { value: "" }, "+ Add layer…"), Object.entries(S.SFX_LAYERS).map(([k, d]) => h("option", { value: k }, d.label))));
        wrap.append(S.section("Raw JSON of this sound", S.field({ key: "layers", label: "Layers", type: "json", rows: 14 }, p, Object.assign({}, c, { rerender: () => {} })), { id: "snd|raw", open: false }));
        return wrap;
      };

      // ---- piano roll ----
      const roll = (song, c) => {
        const CW = 16, CH = 11, LO = 48, HI = 96, total = () => song.chords.length * song.barSteps;
        const canvas = h("canvas", { width: total() * CW + 1, height: (HI - LO + 1) * CH }), head = h("div", { class: "roll-head" });
        const info = h("div", { class: "muted roll-info" }, "Click empty space to add a note, drag a note to move it, drag its right edge to resize it, right-click (or Delete) to remove it. Arrow keys nudge the selected note.");
        const wrap = h("div", { class: "roll-wrap", tabindex: 0 }, canvas, head);
        let selNote = -1, drag = null;
        const black = m => [1, 3, 6, 8, 10].includes(m % 12);
        const draw = () => {
          const g = canvas.getContext("2d"), W = canvas.width, H = canvas.height; g.clearRect(0, 0, W, H);
          for (let m = LO; m <= HI; m++) { const y = (HI - m) * CH; g.fillStyle = black(m) ? "#171210" : "#1f1814"; g.fillRect(0, y, W, CH); if (m % 12 === 0) { g.fillStyle = "#3a2f25"; g.fillRect(0, y + CH - 1, W, 1); g.fillStyle = "#7d6b55"; g.font = "9px sans-serif"; g.fillText(S.noteName(m), 2, y + CH - 2); } }
          for (let s = 0; s <= total(); s++) { g.fillStyle = s % song.barSteps === 0 ? "#6b5a45" : s % 4 === 0 ? "#3a2f25" : "#2a2119"; g.fillRect(s * CW, 0, 1, H); }
          song.chords.forEach((ch, b) => { g.fillStyle = "#d9a441"; g.font = "bold 11px sans-serif"; g.fillText(S.chordLabel(ch), b * song.barSteps * CW + 4, 11); });
          (song.melody || []).forEach(([s, m, len], i) => { const x = s * CW, y = (HI - m) * CH; g.fillStyle = i === selNote ? "#ffe08a" : "#d9a441"; g.fillRect(x + 1, y + 1, Math.max(3, len * CW - 2), CH - 2); g.strokeStyle = i === selNote ? "#fff" : "#7a5410"; g.strokeRect(x + 1.5, y + 1.5, Math.max(3, len * CW - 2) - 1, CH - 3); });
          info.dataset.sel = selNote >= 0 && song.melody[selNote] ? `Selected: ${S.noteName(song.melody[selNote][1])}, step ${song.melody[selNote][0]}, ${song.melody[selNote][2]} step${song.melody[selNote][2] === 1 ? "" : "s"}` : "";
          selLabel.textContent = info.dataset.sel;
        };
        const selLabel = h("div", { class: "roll-sel" });
        const at = e => { const r = canvas.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top; return { x, y, step: Math.floor(x / CW), midi: HI - Math.floor(y / CH) }; };
        const find = p => (song.melody || []).findIndex(([s, m, len]) => m === p.midi && p.x >= s * CW && p.x <= (s + len) * CW);
        const hear = m => { A().studioOn(); A().note((song.melodyVoices[0] || { inst: "bell" }).inst, m, 0.4, 0.3); };
        canvas.addEventListener("pointerdown", e => {
          if (e.button !== 0) return;
          wrap.focus(); const p = at(e); if (p.step < 0 || p.step >= total() || p.midi < LO || p.midi > HI) return;
          let i = find(p);
          if (i < 0) {
            song.melody = song.melody || [];
            const n = [p.step, p.midi, Math.min(pv.lastLen, total() - p.step)];
            i = song.melody.findIndex(x => x[0] > n[0]); if (i < 0) i = song.melody.length; song.melody.splice(i, 0, n); hear(p.midi);
          } else hear(song.melody[i][1]);
          selNote = i; const n = song.melody[i];
          drag = { mode: p.x > (n[0] + n[2]) * CW - 6 ? "resize" : "move", step: p.step, midi: p.midi, orig: n.slice(), idx: i, moved: false };
          canvas.setPointerCapture(e.pointerId); draw();
        });
        canvas.addEventListener("pointermove", e => {
          if (!drag) return; const p = at(e), n = song.melody[drag.idx]; if (!n) return;
          if (drag.mode === "resize") n[2] = Math.max(1, Math.min(total() - n[0], drag.orig[2] + p.step - drag.step));
          else { n[0] = Math.max(0, Math.min(total() - n[2], drag.orig[0] + p.step - drag.step)); const m = Math.max(LO, Math.min(HI, drag.orig[1] + p.midi - drag.midi)); if (m !== n[1]) { n[1] = m; hear(m); } }
          drag.moved = true; draw();
        });
        canvas.addEventListener("pointerup", () => { if (!drag) return; const n = song.melody[drag.idx]; if (n) pv.lastLen = n[2]; drag = null; c.changed(`${song.name}: melody`); draw(); });
        canvas.addEventListener("contextmenu", e => { e.preventDefault(); const i = find(at(e)); if (i >= 0) { song.melody.splice(i, 1); selNote = -1; c.changed(`${song.name}: remove note`); draw(); } });
        wrap.addEventListener("keydown", e => {
          const n = song.melody[selNote]; if (!n) return;
          if (e.key === "Delete" || e.key === "Backspace") { song.melody.splice(selNote, 1); selNote = -1; }
          else if (e.key === "ArrowUp") n[1] = Math.min(HI, n[1] + (e.shiftKey ? 12 : 1));
          else if (e.key === "ArrowDown") n[1] = Math.max(LO, n[1] - (e.shiftKey ? 12 : 1));
          else if (e.key === "ArrowLeft") n[0] = Math.max(0, n[0] - 1);
          else if (e.key === "ArrowRight") n[0] = Math.min(total() - n[2], n[0] + 1);
          else return;
          e.preventDefault(); if (n && song.melody[selNote]) hear(n[1]); c.changed(`${song.name}: melody`); draw();
        });
        draw();
        // scroll so the notes are in view
        setTimeout(() => { const ms = (song.melody || []).map(n => n[1]); const mid = ms.length ? (Math.max(...ms) + Math.min(...ms)) / 2 : 72; wrap.scrollTop = Math.max(0, (HI - mid) * CH - 120); }, 0);
        rollApi = { playhead: step => { if (step === null) { head.style.display = "none"; return; } head.style.display = "block"; head.style.left = `${step * CW}px`; const x = step * CW; if (x < wrap.scrollLeft || x > wrap.scrollLeft + wrap.clientWidth - 40) wrap.scrollLeft = Math.max(0, x - 60); }, draw };
        return h("div", null, wrap, selLabel, info);
      };

      // ---- song editor ----
      const songEditor = (p, c) => {
        const wrap = h("div", { class: "editor" });
        wrap.append(S.section("Song", S.fields([{ key: "name", label: "Name", type: "text" }, { key: "bpm", label: "Tempo", type: "int", unit: "beats per minute", min: 30, max: 300 }], p, c), { id: "sng|song" }));
        // chords
        const bars = h("div", { class: "chord-row" });
        const drawBars = () => {
          S.clear(bars);
          p.chords.forEach((ch, i) => bars.append(h("div", { class: "chord-box" }, h("small", null, `Bar ${i + 1}`), h("b", null, S.chordLabel(ch)),
            h("select", { class: "sel", onchange: e => { ch[0] = Number(e.target.value); c.changed(`${p.name}: chord`); drawCenter(true); } }, NOTE_OPTIONS().map(o => h("option", { value: o.value, selected: o.value === ch[0] }, o.label))),
            h("label", { class: "chk-row small" }, h("input", { type: "checkbox", checked: !!ch[1], onchange: e => { ch[1] = e.target.checked ? 1 : 0; c.changed(`${p.name}: chord`); drawCenter(true); } }), " minor"))));
          bars.append(h("div", { class: "chord-btns" }, h("button", { class: "btn small", onclick: () => { p.chords.push(p.chords[p.chords.length - 1].slice()); c.changed(`${p.name}: add bar`); drawCenter(true); } }, "+ Bar"),
            h("button", { class: "btn small", disabled: p.chords.length <= 1, onclick: () => { p.chords.pop(); c.changed(`${p.name}: remove bar`); drawCenter(true); } }, "− Bar")));
        };
        drawBars();
        wrap.append(S.section("Chords", [h("p", { class: "muted" }, "One chord per bar (the root note, major or minor). The bass, pads and arpeggios follow them; the number of bars is the length of the song before it loops."), bars], { id: "sng|chords" }));
        wrap.append(S.section("Melody (piano roll)", roll(p, c), { id: "sng|roll" }));
        // melody voices
        const voices = p.melodyVoices = p.melodyVoices || [];
        const vbox = h("div", null, voices.map((v, i) => h("div", { class: "hit-row" }, S.fields([{ key: "inst", label: "Instrument", type: "select", options: S.INSTRUMENTS.filter(x => x.pitched).map(x => ({ value: x.id, label: x.label })) },
          { key: "vol", label: "Loudness", type: "number", min: 0, max: 1.5, step: 0.01 }, { key: "off", label: "Shift", type: "int", unit: "semitones", optional: true }], v, c), iconBtn("✕", "Remove", () => { voices.splice(i, 1); c.changed(`${p.name}: voices`); drawCenter(true); }, "danger"))),
          h("button", { class: "btn small", onclick: () => { voices.push({ inst: "bell", vol: 0.3 }); c.changed(`${p.name}: voices`); drawCenter(true); } }, "+ Add voice"));
        wrap.append(S.section("Who plays the melody", vbox, { id: "sng|voices", open: false }));
        wrap.append(S.section("Write a melody for me", generator(p, c), { id: "sng|gen", open: false }));
        // tracks
        (p.tracks = p.tracks || []).forEach((t, ti) => wrap.append(trackEditor(p, t, ti, c)));
        wrap.append(h("select", { class: "sel", onchange: e => { if (!e.target.value) return; const d = S.instrumentDef(e.target.value); p.tracks.push({ name: d.label, inst: d.id, vol: d.pitched ? 0.3 : 0.4, ...(d.pitched ? { len: 2 } : {}), hits: [] }); c.changed(`${p.name}: add track`); drawCenter(true); } },
          h("option", { value: "" }, "+ Add track…"), S.INSTRUMENTS.map(i => h("option", { value: i.id }, i.label))));
        wrap.append(S.section("Raw JSON of this song", S.field({ key: "tracks", label: "Tracks", type: "json", rows: 14 }, p, Object.assign({}, c, { rerender: () => {} })), { id: "sng|raw", open: false }));
        return wrap;
      };
      const gen = { mode: "major", seed: 1, density: 0.5, lo: 60, hi: 84 };
      const generator = (p, c) => h("div", null, h("p", { class: "muted" }, "Writes a new melody over your chords: chord notes on the strong beats, the rest walks through the scale, and it ends on the home chord. It replaces the current melody (Undo brings it back). The same seed always gives the same tune; try other seeds until one sounds nice, then fix it by hand in the piano roll."),
        S.fields([{ key: "mode", label: "Scale", type: "select", options: Object.entries(S.SCALES).map(([k, v]) => ({ value: k, label: v.label })) }, { key: "seed", label: "Seed", type: "int", min: 1 },
          { key: "density", label: "Busy-ness", type: "number", min: 0, max: 1, step: 0.05, help: "0 = long calm notes, 1 = lots of short ones" }, { key: "lo", label: "Lowest note", type: "int", min: 36, max: 90, help: "MIDI: 60 = middle C" }, { key: "hi", label: "Highest note", type: "int", min: 40, max: 96 }], gen, Object.assign({}, c, { changed: () => {} })),
        h("div", { class: "row" }, h("button", { class: "btn primary", onclick: () => { p.melody = S.composeMelody({ chords: p.chords, barSteps: p.barSteps, mode: gen.mode, seed: gen.seed, density: gen.density, lo: gen.lo, hi: Math.max(gen.hi, gen.lo + 7) }); c.changed(`${p.name}: write melody`); drawCenter(true); } }, "Write melody"),
          h("button", { class: "btn small", onclick: () => { gen.seed = Math.floor(Math.random() * 99999) + 1; drawCenter(true); } }, "🎲 New seed"), h("span", { class: "muted" }, `seed ${gen.seed}`)));
      const trackEditor = (p, t, ti, c) => {
        const def = S.instrumentDef(t.inst), hits = t.hits = t.hits || [];
        const grid = h("div", { class: "step-grid" }, Array.from({ length: p.barSteps }, (_, k) => h("button", { class: `step ${hits.some(x => x.k === k) ? "on" : ""} ${k % 4 === 0 ? "beat" : ""}`, title: `step ${k}`, onclick: () => {
          if (hits.some(x => x.k === k)) t.hits = hits.filter(x => x.k !== k); else hits.push(def.pitched || def.tuned ? { k, tone: "root", off: 12 } : { k });
          c.changed(`${p.name}: ${t.name} pattern`); drawCenter(true); } }, k + 1)));
        const rows = h("div", null, hits.map((x, hi) => {
          const bars = new Proxy({}, { get: (o, k) => (x.bars || {})[k], set: (o, k, v) => { x.bars = x.bars || { every: 2, at: [0] }; x.bars[k] = v; return true; }, deleteProperty: (o, k) => { if (k === "every") delete x.bars; else if (x.bars) x.bars.at = []; return true; } });
          const specs = [{ key: "k", label: "Step", type: "int", min: 0, max: p.barSteps - 1 }];
          if (def.pitched || def.tuned) specs.push({ key: "tone", label: "Chord note", type: "select", options: def.tuned ? ["root", "third", "fifth"] : ["root", "third", "fifth", "chord"] }, { key: "off", label: "Shift", type: "int", unit: "semitones", optional: true });
          if (def.pitched) specs.push({ key: "len", label: "Length", type: "number", unit: "steps", optional: true, min: 0.1, step: 0.1 });
          specs.push({ key: "vol", label: "Loudness", type: "number", optional: true, min: 0, max: 1.5, step: 0.01 });
          if (t.inst === "hat") specs.push({ key: "open", label: "Open", type: "bool", optional: true });
          return h("div", { class: "hit-row" }, S.fields(specs, x, c), S.fields([{ key: "every", label: "Only every … bars", type: "int", optional: true, min: 2, help: "empty = every bar" }, { key: "at", label: "…in bar numbers", type: "numlist", help: "0 = first bar", show: () => !!x.bars }], bars, Object.assign({}, c, { rerender: () => drawCenter(true) })),
            iconBtn("✕", "Remove this hit", () => { hits.splice(hi, 1); c.changed(`${p.name}: ${t.name} hit`); drawCenter(true); }, "danger"));
        }), h("button", { class: "btn small", onclick: () => { hits.push(def.pitched || def.tuned ? { k: 0, tone: "root", off: 12 } : { k: 0 }); c.changed(`${p.name}: ${t.name} hit`); drawCenter(true); } }, "+ Add hit"));
        const fields = [{ key: "name", label: "Name", type: "text" }, { key: "inst", label: "Instrument", type: "select", options: S.INSTRUMENTS.map(i => ({ value: i.id, label: i.label })) }, { key: "vol", label: "Loudness", type: "number", min: 0, max: 1.5, step: 0.01 }];
        if (def.pitched) fields.push({ key: "len", label: "Note length", type: "number", unit: "steps", optional: true, min: 0.1, step: 0.1, help: "Used by hits without their own length" });
        return S.section(`${t.name}`, [S.fields(fields, t, Object.assign({}, c, { rerender: () => drawCenter(true) })), h("div", { class: "fld-label" }, `Pattern (repeats every bar, ${p.barSteps} steps)`), grid,
          h("details", { class: "mini-det" }, h("summary", null, `Hits (${hits.length})`), rows)], { id: `sng|${sel.id}|track${ti}`, open: false, actions: [
          iconBtn("↑", "Move up", () => { if (swap(p.tracks, ti, ti - 1)) { c.changed(`${p.name}: reorder tracks`); drawCenter(true); } }), iconBtn("↓", "Move down", () => { if (swap(p.tracks, ti, ti + 1)) { c.changed(`${p.name}: reorder tracks`); drawCenter(true); } }),
          iconBtn("⧉", "Duplicate track", () => { p.tracks.splice(ti + 1, 0, S.copy(t)); c.changed(`${p.name}: duplicate track`); drawCenter(true); }), iconBtn("✕", "Delete track", () => { p.tracks.splice(ti, 1); c.changed(`${p.name}: delete track`); drawCenter(true); }, "danger")] });
      };

      // ---- middle / right ----
      const drawCenter = keep => {
        const top = keep ? center.scrollTop : 0;
        ctx.refreshers.length = 0; rollApi = null; S.clear(center);
        const p = cur();
        if (!p) return center.append(h("p", { class: "empty-note" }, "Pick a sound or a song on the left."));
        const c = Object.assign({}, ctx, { entity: sel.id, where: p.name });
        const isSong = sel.kind === "song";
        center.append(h("header", { class: "ed-head" }, h("div", null, h("h2", null, p.name), h("small", { class: "muted" }, `${isSong ? "song" : "sound"}: ${sel.id}`)), h("span", { class: "grow" }),
          h("button", { class: "btn primary", onclick: play }, isSong ? (playing() ? "■ Stop" : "▶ Play") : "▶ Play"),
          isSong ? [h("button", { class: "btn small", onclick: duplicate }, "Duplicate"), h("button", { class: "btn small danger", onclick: remove }, "Delete")] : null),
          isSong ? h("p", { class: "muted" }, `${SONG_USE[sel.id] ? `The game plays this on ${SONG_USE[sel.id]}. ` : "Give a fight this song with its Music field (Encounters tab). "}While it plays, changes are heard right away, so you can tune it by ear.`)
            : h("div", null, h("p", { class: "muted" }, "A sound is a few layers that start together: tones (notes), noise (hits and hiss) and runs of notes. The game picks the sound by its name, so the list is fixed; change how each one sounds."),
              h("label", { class: "chk-row" }, h("input", { type: "checkbox", checked: pv.replay, onchange: e => { pv.replay = e.target.checked; } }), " Play again when I change something"),
              S.section("Sound map", h("div", { class: "tl-holder" }, sfxMap(p)), { id: "snd|map" })),
          isSong ? songEditor(p, c) : sfxEditor(p, c));
        if (isSong && playing()) animate();
        ctx.refreshers.push(() => { const hold = center.querySelector(".tl-holder"); if (hold && cur() && sel.kind === "sfx") { S.clear(hold); hold.append(sfxMap(cur())); } });
        center.scrollTop = top;
      };
      const drawSide = () => {
        S.clear(side);
        side.append(h("h3", null, "Changes here"));
        const p = cur();
        if (p) {
          const o = app.overrides.audio || {}, prefix = `${sel.kind === "sfx" ? "sfx" : "songs"}.${sel.id}`, keys = Object.keys(o).filter(k => k === prefix || k.startsWith(`${prefix}.`));
          if (o[prefix] && !FG.getPath(app.pristine.audio, prefix)) side.append(h("p", { class: "muted" }, "New: not in the data files yet. Saving adds it to the game."));
          else if (!keys.length) side.append(h("p", { class: "muted" }, "Nothing changed here."));
          else side.append(h("ul", { class: "changes" }, keys.slice(0, 30).map(k => { const before = FG.getPath(app.pristine.audio, k);
            return h("li", null, h("code", null, k.slice(prefix.length + 1) || "(whole item)"), h("div", { class: "delta" }, h("s", null, before === undefined ? "(none)" : JSON.stringify(before).slice(0, 50)), " → ", h("b", null, o[k] && o[k].$unset ? "(removed)" : JSON.stringify(o[k]).slice(0, 50))),
              before === undefined ? null : h("button", { class: "link", onclick: () => { FG.setPath(FG.AUDIO, k, S.copy(before)); app.commit(`Revert ${k}`); drawAll(); } }, "revert")); }),
            keys.length > 30 ? h("li", { class: "muted" }, `…and ${keys.length - 30} more`) : null));
          const probs = S.lintAudio(sel.kind, p);
          side.append(h("h3", null, "Problems"), probs.length ? h("ul", { class: "problems" }, probs.map(x => h("li", null, x))) : h("p", { class: "ok-note" }, "✓ Nothing wrong."));
          if (sel.kind === "song") { const used = Object.values(FG.encounters).filter(e => e.music === sel.id).map(e => e.name); side.append(h("h3", null, "Used by"), used.length || SONG_USE[sel.id] ? h("ul", { class: "plain" }, SONG_USE[sel.id] ? h("li", null, SONG_USE[sel.id]) : null, used.map(u => h("li", null, `Fight: ${u}`))) : h("p", { class: "muted" }, "No fight uses this song yet.")); }
        }
      };
      const drawAll = () => { drawList(); drawCenter(false); drawSide(); };
      app.on("change", () => { if (!document.body.contains(center)) return; ctx.refreshers.forEach(f => f()); drawSide(); drawList(); replay(); }, "module");
      app.on("restore", () => { if (!document.body.contains(center)) return; if (!cur()) { sel.kind = "sfx"; sel.id = Object.keys(FG.AUDIO.sfx)[0]; } drawList(); drawCenter(true); }, "module");
      mounted = { stop };
      drawAll();
    },
    unmount() { if (mounted) mounted.stop(); mounted = null; },
  };
  let mounted = null;
})();
