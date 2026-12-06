// Audio module: sound effects (layers of tones and noise) and songs (piano roll, chords, patterns), with live playback.
FG.Studio = FG.Studio || {};
FG.Studio.modules = FG.Studio.modules || {};
(() => {
  const S = FG.Studio, { h } = S;
  const sel = { kind: "sfx", id: "impactMed" };   // survives switching tabs
  const pv = { replay: true, lastLen: 2 };
  const iconBtn = (text, title, fn, extra = "") => h("button", { class: `icon-btn ${extra}`, title, onclick: e => { e.preventDefault(); e.stopPropagation(); fn(); } }, text);
  const swap = (arr, i, j) => { if (j < 0 || j >= arr.length) return false; [arr[i], arr[j]] = [arr[j], arr[i]]; return true; };
  const slug = (name, taken) => { let id = name.replace(/[^A-Za-z0-9]+(.)?/g, (m, c) => (c ? c.toUpperCase() : "")).replace(/^./, c => c.toLowerCase()) || "song"; while (taken[id]) id += "2"; return id; };
  const list = () => (sel.kind === "sfx" ? FG.AUDIO.sfx : sel.kind === "inst" ? FG.AUDIO.instruments : FG.AUDIO.songs);
  const cur = () => list()[sel.id];
  const SONG_USE = { home: "the title screen", battle: "fights", boss: "fights with a big enemy (over 2000 HP)" };
  const A = () => FG.audio;
  const NOTE_OPTIONS = () => { const o = []; for (let m = 24; m <= 71; m++) o.push({ value: m, label: S.noteName(m) }); return o; };

  S.lintAudio = (kind, p) => {
    const out = [];
    if (kind === "inst") {
      if (!p.osc || !p.osc.length) out.push("No oscillators: this instrument is silent.");
    } else if (kind === "sfx") {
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
        if (!S.instruments().some(i => i.id === t.inst)) out.push(`Track “${t.name}”: unknown instrument “${t.inst}”.`);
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
      const sect = kind => (kind === "sfx" ? "sfx" : kind === "inst" ? "instruments" : "songs");
      const edited = (kind, id) => Object.keys(app.overrides.audio || {}).some(k => k.startsWith(`${sect(kind)}.${id}.`) || k === `${sect(kind)}.${id}`);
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
          h("span", { class: "dot-ico" }, kind === "sfx" ? "♪" : kind === "inst" ? "🎹" : "♫"), h("span", { class: "names" }, h("b", null, p.name || id), h("small", null, sub)),
          S.lintAudio(kind, p).length ? h("span", { class: "mark bad", title: "Problems" }, "!") : null, edited(kind, id) ? h("span", { class: "mark edit", title: "Changed from the data files" }, "●") : null);
        listEl.append(h("div", { class: "list-body" },
          h("div", { class: "group" }, `Sound effects (${Object.keys(FG.AUDIO.sfx).length})`),
          ...Object.entries(FG.AUDIO.sfx).map(([id, p]) => row("sfx", id, p, `${(p.layers || []).length} layer${(p.layers || []).length === 1 ? "" : "s"}`)),
          h("div", { class: "group" }, `Songs (${Object.keys(FG.AUDIO.songs).length})`),
          ...Object.entries(FG.AUDIO.songs).map(([id, p]) => row("song", id, p, SONG_USE[id] ? `plays on ${SONG_USE[id]}` : `${p.chords.length} bars · ${p.bpm} bpm`)),
          h("button", { class: "btn small wide", onclick: newSong }, "+ New song"),
          h("div", { class: "group" }, `Instruments (${Object.keys(FG.AUDIO.instruments || {}).length})`),
          ...Object.entries(FG.AUDIO.instruments || {}).map(([id, p]) => row("inst", id, p, `${(p.osc || []).length} oscillator${(p.osc || []).length === 1 ? "" : "s"}`)),
          h("button", { class: "btn small wide", onclick: newInstrument }, "+ New instrument")));
      };
      const newSong = async () => {
        const name = await S.prompt("New song", "Name"); if (!name) return;
        const id = slug(name, FG.AUDIO.songs);
        FG.AUDIO.songs[id] = { name, bpm: 100, barSteps: 16, chords: [[48, 0], [53, 0], [55, 0], [48, 0]], melody: [], melodyVoices: [{ inst: "bell", vol: 0.3 }],
          tracks: [{ name: "Bass", inst: "bass", vol: 0.4, len: 2, hits: [{ k: 0, tone: "root" }, { k: 8, tone: "fifth" }] }, { name: "Kick", inst: "kick", vol: 0.6, hits: [{ k: 0 }, { k: 8 }] }, { name: "Hi-hat", inst: "hat", vol: 0.06, hits: [{ k: 4 }, { k: 12 }] }] };
        app.commit(`New song ${name}`); pick("song", id);
      };
      const newInstrument = async () => {
        const name = await S.prompt("New instrument", "Name"); if (!name) return;
        FG.AUDIO.instruments = FG.AUDIO.instruments || {};
        const id = slug(name, Object.assign({}, FG.AUDIO.instruments, { pluck: 1, flute: 1, bell: 1, strings: 1, brass: 1, bass: 1, kick: 1, snare: 1, hat: 1, crash: 1, shaker: 1, timpani: 1, tom: 1, drums: 1 }));
        FG.AUDIO.instruments[id] = { name, osc: [{ wave: "sawtooth" }, { wave: "square", detune: 7 }], cutoffMul: 8, toMul: 3, attack: 0.01, hold: 0.7 };
        app.commit(`New instrument ${name}`); pick("inst", id);
      };
      const duplicate = async () => {
        const src = cur(); const name = await S.prompt("Duplicate", "Name of the copy", `${src.name} copy`); if (!name) return;
        const bag = sel.kind === "inst" ? FG.AUDIO.instruments : FG.AUDIO.songs;
        const id = slug(name, bag); bag[id] = Object.assign(S.copy(src), { name });
        app.commit(`Duplicate ${src.name}`); pick(sel.kind, id);
      };
      const remove = async () => {
        const p = cur(), used = Object.entries(FG.encounters).filter(([, e]) => e.music === sel.id).map(([, e]) => e.name);
        if (sel.kind === "inst") {
          const users = Object.entries(FG.AUDIO.songs).filter(([, sg]) => (sg.tracks || []).some(t => t.inst === sel.id) || (sg.melodyVoices || []).some(v => v.inst === sel.id)).map(([, sg]) => sg.name);
          if (users.length) return S.toast(`“${p.name}” is used by ${users.join(", ")}. Pick another instrument there first.`, "error", 5000);
          if (!await S.confirm("Delete", `Delete the instrument “${p.name}”?`, "Delete", true)) return;
          delete FG.AUDIO.instruments[sel.id]; app.commit(`Delete ${p.name}`); sel.kind = "sfx"; sel.id = Object.keys(FG.AUDIO.sfx)[0]; drawAll(); return;
        }
        if (SONG_USE[sel.id]) return S.toast(`“${p.name}” is used by the game itself (${SONG_USE[sel.id]}) and cannot be deleted. Edit it instead.`, "error");
        if (!await S.confirm("Delete", `Delete “${p.name}”?${used.length ? ` ${used.join(", ")} use it and will fall back to the automatic music.` : ""} You can undo it until you close the page.`, "Delete", true)) return;
        stop(); delete FG.AUDIO.songs[sel.id]; app.commit(`Delete ${p.name}`); sel.id = Object.keys(FG.AUDIO.songs)[0]; drawAll();
      };

      // ---- sound effect editor ----
      const layerTitle = L => { const d = S.SFX_LAYERS[L.type]; return !d ? L.type : d.title ? d.title(L) : d.label; };
      const sfxMap = p => {
        const spans = (p.layers || []).map(L => { const d = S.SFX_LAYERS[L.type]; return d ? d.span(L) : [0, 0]; });
        const total = Math.max(0.5, ...spans.map(s => s[1]));
        const rows = (p.layers || []).map((L, i) => h("div", { class: "tl-row" }, h("span", { class: "tl-name" }, `${i + 1} ${layerTitle(L)}`),
          h("div", { class: "tl-track" }, h("div", { class: `tl-bar ${L.type}`, style: { left: `${spans[i][0] / total * 100}%`, width: `${Math.max(1, (spans[i][1] - spans[i][0]) / total * 100)}%` },
            title: `${spans[i][0].toFixed(2)} s → ${spans[i][1].toFixed(2)} s${L.vol !== undefined ? ` · loudness ${L.vol}` : ""}` }))));
        return h("div", { class: "timeline" }, h("div", { class: "tl-scale muted" }, "0 s", h("span", { class: "grow" }), `${total.toFixed(2)} s`), rows);
      };
      const sfxEditor = (p, c) => {
        const wrap = h("div", { class: "editor" }), layers = p.layers = p.layers || [];
        wrap.append(S.section("Whole sound", S.fields([
          { key: "vary", label: "Random pitch", type: "number", unit: "semitones", optional: true, min: 0, max: 6, step: 0.1, help: "Every play is nudged up or down a little, so repeated hits never sound identical (0.5 to 1.5)" },
          { key: "duck", label: "Music steps back", type: "number", unit: "s", optional: true, min: 0, max: 3, step: 0.05, help: "For big hits: the music dips for this long, then comes back" }], p, c), { id: "snd|whole", open: !!(p.vary || p.duck) }));
        layers.forEach((L, i) => {
          const def = S.SFX_LAYERS[L.type];
          wrap.append(S.section(`${i + 1}. ${layerTitle(L)}`, def ? (def.fields.length ? S.fields(def.fields, L, c) : h("p", { class: "muted" }, "Made by code in js/audio.js; nothing to set here.")) : h("p", { class: "muted" }, `Unknown layer type "${L.type}". Edit it in the raw JSON below.`),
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

      // ---- song editor: piano roll + lanes (like a small DAW) ----
      const PALETTE = ["#d9a441", "#e0668a", "#6fa8dc", "#8fce8f", "#c490e0", "#e0875a", "#5fc9c0", "#cfcf6a", "#a0a0e0", "#e06060"];
      const ui = S.audioUi = S.audioUi || { lane: "melody", snap: 1, bars: 4 };
      const laneList = p => [{ key: "melody", name: "Melody", color: PALETTE[0] }, ...(p.tracks || []).map((t, i) => ({ key: i, name: t.name || t.inst, color: PALETTE[(i + 1) % PALETTE.length], track: t, index: i }))];
      const laneOf = (p, key) => {
        if (key === "melody") { p.melody = p.melody || []; return { notes: p.melody, drums: false, color: PALETTE[0], inst: (p.melodyVoices[0] || { inst: "bell" }).inst, vol: (p.melodyVoices[0] || { vol: 0.3 }).vol }; }
        const t = (p.tracks || [])[key]; if (!t) return laneOf(p, "melody");
        const color = PALETTE[(key + 1) % PALETTE.length], pattern = (t.hits || []).length > 0 && !(t.notes || []).length;
        if (pattern) return { notes: S.patternToNotes(p, t).notes, drums: S.patternToNotes(p, t).inst === "drums", color, readOnly: true, inst: t.inst, vol: t.vol, track: t };
        t.notes = t.notes || []; return { notes: t.notes, drums: t.inst === "drums", color, inst: t.inst, vol: t.vol, track: t };
      };
      const songEditor = (p, c) => {
        const wrap = h("div", { class: "editor song-ed" });
        if (!ui.lane || (ui.lane !== "melody" && !(p.tracks || [])[ui.lane])) ui.lane = "melody";
        const lane = () => laneOf(p, ui.lane);
        const inst = h("div");
        const total = () => p.chords.length * p.barSteps;
        const hear = m => { A().studioOn(); const l = lane(); A().note(l.inst, m, 0.35, Math.min(0.5, (l.vol || 0.3) * 1.2)); };
        const roll = S.pianoRoll({ lane: lane(), total, barSteps: p.barSteps, chords: () => p.chords, snap: ui.snap, barsShown: ui.bars, hear,
          ghosts: () => laneList(p).filter(l => l.key !== ui.lane).map(l => laneOf(p, l.key)).filter(l => !l.drums).map(l => ({ notes: l.notes, color: l.color })),
          onChange: label => c.changed(`${p.name}: ${label}`), onReadOnly: () => S.toast("This track is a repeating pattern. Use “Convert to notes” in the lane list to edit it note by note.", "info", 4500) });
        rollApi = { playhead: roll.playhead, draw: roll.redraw };
        const reload = () => { roll.setLane(lane()); drawLanes(); };
        const seg = (label, list, key, fn) => h("div", { class: "seg-row" }, h("span", { class: "muted" }, label), h("div", { class: "seg small" }, list.map(([v, t]) => h("button", { class: ui[key] === v ? "on" : "", onclick: () => { ui[key] = v; fn(v); drawBar(); } }, t))));
        const bar = h("div", { class: "roll-bar" });
        const drawBar = () => { S.clear(bar); bar.append(
          seg("Snap", [[1, "1/16"], [2, "1/8"], [4, "1/4"], [8, "1/2"], [16, "Bar"]], "snap", v => roll.setSnap(v)),
          seg("Bars shown", [[1, "1"], [2, "2"], [4, "4"], [8, "8"], [16, "16"]], "bars", v => roll.setBars(v)),
          h("button", { class: "btn small", title: "Hide the side lists to get more room", onclick: () => { main.classList.toggle("focus"); } }, "⤢ More room"),
          h("span", { class: "muted roll-hint" }, "Click: add a note (drag right for longer) · drag a note to move, its end to resize · right-click: delete · Shift+drag: select several · Ctrl+D: duplicate")); };
        drawBar();
        // lane list
        const lanesEl = h("div", { class: "lanes" });
        const drawLanes = () => {
          S.clear(lanesEl);
          for (const l of laneList(p)) {
            const t = l.track, isMel = l.key === "melody", muted = isMel ? !!p.melodyMute : !!t.mute, solo = A().solo === (isMel ? "melody" : l.index);
            const pattern = t && (t.hits || []).length > 0 && !(t.notes || []).length;
            const instSel = h("select", { class: "sel", onchange: e => { if (isMel) { (p.melodyVoices[0] = p.melodyVoices[0] || { vol: 0.3 }).inst = e.target.value; } else t.inst = e.target.value; c.changed(`${p.name}: instrument`); reload(); } },
              S.instruments().filter(i => isMel ? i.pitched : true).map(i => h("option", { value: i.id, selected: i.id === (isMel ? (p.melodyVoices[0] || {}).inst : t.inst) }, i.label)));
            const volNum = h("input", { type: "number", class: "num vol", min: 0, max: 1.5, step: 0.05, value: isMel ? (p.melodyVoices[0] || {}).vol ?? 0.3 : t.vol, oninput: e => { const v = Number(e.target.value); if (!Number.isFinite(v)) return; if (isMel) (p.melodyVoices[0] = p.melodyVoices[0] || { inst: "bell" }).vol = v; else t.vol = v; c.changed(`${p.name}: volume`, true); } });
            lanesEl.append(h("div", { class: `lane ${ui.lane === l.key ? "on" : ""}`, style: { "--lane": l.color } },
              h("div", { class: "lane-top" }, h("button", { class: "lane-name", onclick: () => { ui.lane = l.key; reload(); } }, h("i", { class: "chip", style: { background: l.color } }), isMel ? "Melody" : t.name || t.inst, pattern ? h("small", null, "pattern") : null),
                h("button", { class: `ms ${muted ? "on" : ""}`, title: "Mute", onclick: () => { if (isMel) p.melodyMute = !p.melodyMute; else t.mute = !t.mute; if (!(isMel ? p.melodyMute : t.mute)) { if (isMel) delete p.melodyMute; else delete t.mute; } c.changed(`${p.name}: mute`); drawLanes(); } }, "M"),
                h("button", { class: `ms ${solo ? "on" : ""}`, title: "Solo (hear only this track; not saved)", onclick: () => { A().solo = solo ? null : (isMel ? "melody" : l.index); drawLanes(); } }, "S")),
              h("div", { class: "lane-ctl" }, instSel, volNum),
              pattern ? h("div", { class: "lane-ctl" }, h("button", { class: "btn small", onclick: () => { const r = S.patternToNotes(p, t); t.inst = r.inst; t.notes = r.notes; t.hits = []; ui.lane = l.key; c.changed(`${p.name}: ${t.name} to notes`); drawCenter(true); } }, "Convert to notes")) : null,
              !isMel ? h("div", { class: "lane-ctl" }, h("button", { class: "link", onclick: async () => { const n = await S.prompt("Rename track", "Name", t.name); if (n) { t.name = n; c.changed(`${p.name}: rename track`); drawLanes(); } } }, "rename"),
                h("button", { class: "link", onclick: () => { p.tracks.splice(l.index + 1, 0, S.copy(t)); ui.lane = l.index + 1; c.changed(`${p.name}: duplicate track`); drawCenter(true); } }, "duplicate"),
                h("button", { class: "link", onclick: () => { p.tracks.splice(l.index, 1); ui.lane = "melody"; A().solo = null; c.changed(`${p.name}: delete track`); drawCenter(true); } }, "delete")) : null));
          }
        };
        drawLanes();
        const addTrack = id => { const d = S.instrumentDef(id); p.tracks.push({ name: d.label, inst: id, vol: d.drums ? 0.45 : 0.3, hits: [], notes: [] }); ui.lane = p.tracks.length - 1; c.changed(`${p.name}: add track`); drawCenter(true); };
        const side = h("div", { class: "lane-panel" },
          h("div", { class: "fld-label" }, "Tempo"), h("div", { class: "slider-row" }, h("input", { type: "range", min: 40, max: 220, value: p.bpm, oninput: e => { p.bpm = Number(e.target.value); tn.value = p.bpm; c.changed(`${p.name}: tempo`, true); } }), h("input", { type: "number", class: "num", min: 30, max: 300, value: p.bpm, oninput: e => { const v = Number(e.target.value); if (v >= 30 && v <= 300) { p.bpm = v; c.changed(`${p.name}: tempo`, true); } } })),
          h("div", { class: "fld-label" }, "Length"), h("div", { class: "slider-row" }, h("button", { class: "btn small", disabled: p.chords.length <= 1, onclick: () => { p.chords.pop(); c.changed(`${p.name}: remove bar`); drawCenter(true); } }, "−"), h("b", null, `${p.chords.length} bars`), h("button", { class: "btn small", onclick: () => { p.chords.push(p.chords[p.chords.length - 1].slice()); c.changed(`${p.name}: add bar`); drawCenter(true); } }, "+")),
          lanesEl,
          h("div", { class: "lane-add" }, h("select", { class: "sel", onchange: e => { if (e.target.value) addTrack(e.target.value); } }, h("option", { value: "" }, "+ Track…"), S.instruments().filter(i => !i.drums).map(i => h("option", { value: i.id }, i.label))), h("button", { class: "btn small", onclick: () => addTrack("drums") }, "+ Drums")),
          h("div", { class: "lane-add" }, h("button", { class: "btn small primary", onclick: () => generateSong(p, c) }, "✨ Generate song"), h("button", { class: "btn small", onclick: () => importMidi(p, c) }, "Import MIDI"), h("button", { class: "btn small", onclick: () => exportMidi(p) }, "Export MIDI")));
        const tn = side.querySelector('input[type="number"]');
        wrap.append(h("div", { class: "song-main" }, h("div", { class: "song-roll" }, bar, roll.el), side));
        wrap.append(S.section("Song", S.fields([{ key: "name", label: "Name", type: "text" }], p, c), { id: "sng|song", open: false }));
        wrap.append(S.section("Chords", [h("p", { class: "muted" }, "One chord per bar. Pattern tracks (the old repeating kind) and the melody writer follow them; the number of bars is the length before the song loops."), chordRow(p, c)], { id: "sng|chords", open: false }));
        wrap.append(S.section("Write a melody for me", generator(p, c), { id: "sng|gen", open: false }));
        const pats = (p.tracks || []).map((t, i) => [t, i]).filter(([t]) => (t.hits || []).length);
        if (pats.length) wrap.append(S.section("Repeating patterns (advanced)", [h("p", { class: "muted" }, "Tracks that repeat a small pattern every bar. Convert one to notes (in the lane list) to edit it freely."), ...pats.map(([t, ti]) => trackEditor(p, t, ti, c))], { id: "sng|pats", open: false }));
        wrap.append(S.section("Raw JSON of this song", S.field({ key: "tracks", label: "Tracks", type: "json", rows: 14 }, p, Object.assign({}, c, { rerender: () => {} })), { id: "sng|raw", open: false }));
        return wrap;
      };
      const chordRow = (p, c) => {
        const bars = h("div", { class: "chord-row" });
        p.chords.forEach((ch, i) => bars.append(h("div", { class: "chord-box" }, h("small", null, `Bar ${i + 1}`), h("b", null, S.chordLabel(ch)),
          h("select", { class: "sel", onchange: e => { ch[0] = Number(e.target.value); c.changed(`${p.name}: chord`); drawCenter(true); } }, NOTE_OPTIONS().map(o => h("option", { value: o.value, selected: o.value === ch[0] }, o.label))),
          h("label", { class: "chk-row small" }, h("input", { type: "checkbox", checked: !!ch[1], onchange: e => { ch[1] = e.target.checked ? 1 : 0; c.changed(`${p.name}: chord`); drawCenter(true); } }), " minor"))));
        return bars;
      };
      const applyGenerated = (p, g, c, label) => { p.bpm = g.bpm; p.barSteps = g.barSteps; p.chords = g.chords; p.melody = g.melody; p.melodyVoices = g.melodyVoices; p.tracks = g.tracks; delete p.melodyMute; ui.lane = "melody"; A().solo = null; c.changed(`${p.name}: ${label}`); drawCenter(true); };
      const generateSong = async (p, c) => {
        const o = { style: "surprise", bars: 12, tonic: 4, seed: Math.floor(Math.random() * 9999) + 1 };
        const body = h("div", null, h("p", { class: "muted" }, "Writes a whole new song: chords, melody, bass, pads, arpeggios and drums. It replaces everything in this song (Undo brings it back). Same settings, same song; change the seed for another one."),
          S.fields([{ key: "style", label: "Style", type: "select", options: Object.entries(S.STYLES).map(([k, v]) => ({ value: k, label: v.label })) }, { key: "bars", label: "Bars", type: "int", min: 2, max: 64 },
            { key: "tonic", label: "Key", type: "select", options: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map(i => ({ value: i, label: S.noteName(60 + i).replace(/\d/, "") })) }, { key: "seed", label: "Seed", type: "int", min: 1 }], o, { changed: () => {}, rerender: () => {} }));
        const ok = await new Promise(res => S.modal("Generate a song", body, [{ label: "Cancel", onclick: cl => { cl(); res(false); } }, { label: "Generate", primary: true, onclick: cl => { cl(); res(true); } }]));
        if (!ok) return;
        o.tonic = Number(o.tonic); applyGenerated(p, S.composeSong(o), c, "generate song");
      };
      const importMidi = (p, c) => {
        const f = h("input", { type: "file", accept: ".mid,.midi", style: { display: "none" }, onchange: async e => {
          const file = e.target.files[0]; if (!file) return;
          try {
            const m = S.midiImport(new Uint8Array(await file.arrayBuffer())), bars = Math.max(1, Math.ceil(m.steps / 16));
            if (!m.tracks.length) return S.toast("No notes found in that file.", "error");
            if (!await S.confirm("Import MIDI", `Replace this song with “${file.name}” (${m.tracks.length} track${m.tracks.length === 1 ? "" : "s"}, ${bars} bars, ${m.bpm} bpm)? Undo brings the old one back.`, "Import")) return;
            const med = ns => ns.map(n => n[1]).sort((a, b) => a - b)[Math.floor(ns.length / 2)] || 60;
            p.bpm = m.bpm; p.barSteps = 16; p.chords = Array.from({ length: bars }, () => [48, 0]); p.melody = []; p.melodyVoices = [{ inst: "bell", vol: 0.3 }];
            p.tracks = m.tracks.map(t => ({ name: t.name, inst: t.drums ? "drums" : S.gmInstrument(t.program) || (med(t.notes) < 52 ? "bass" : "pluck"), vol: t.drums ? 0.45 : 0.3, hits: [], notes: t.notes }));
            ui.lane = p.tracks.length ? 0 : "melody"; A().solo = null; c.changed(`${p.name}: import MIDI`); drawCenter(true);
          } catch (err) { S.toast(err.message, "error"); }
        } });
        document.body.append(f); f.click(); setTimeout(() => f.remove(), 60000);
      };
      const exportMidi = p => {
        const blob = new Blob([S.midiExport(p)], { type: "audio/midi" }), a = h("a", { href: URL.createObjectURL(blob), download: `${sel.id}.mid` });
        document.body.append(a); a.click(); a.remove(); S.toast("MIDI file downloaded.", "ok");
      };
      const gen = { mode: "major", seed: 1, density: 0.5, lo: 60, hi: 84 };
      const generator = (p, c) => h("div", null, h("p", { class: "muted" }, "Writes only a new melody over your chords (the rest of the song stays). Same seed, same tune; try other seeds, then fix it by hand in the piano roll."),
        S.fields([{ key: "mode", label: "Scale", type: "select", options: Object.entries(S.SCALES).map(([k, v]) => ({ value: k, label: v.label })) }, { key: "seed", label: "Seed", type: "int", min: 1 },
          { key: "density", label: "Busy-ness", type: "number", min: 0, max: 1, step: 0.05, help: "0 = long calm notes, 1 = lots of short ones" }, { key: "lo", label: "Lowest note", type: "int", min: 36, max: 90, help: "MIDI: 60 = middle C" }, { key: "hi", label: "Highest note", type: "int", min: 40, max: 96 }], gen, Object.assign({}, c, { changed: () => {} })),
        h("div", { class: "row" }, h("button", { class: "btn primary", onclick: () => { p.melody = S.composeMelody({ chords: p.chords, barSteps: p.barSteps, mode: gen.mode, seed: gen.seed, density: gen.density, lo: gen.lo, hi: Math.max(gen.hi, gen.lo + 7) }).map(n => [...n, 1]); ui.lane = "melody"; c.changed(`${p.name}: write melody`); drawCenter(true); } }, "Write melody"),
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
        const fields = [{ key: "name", label: "Name", type: "text" }, { key: "vol", label: "Loudness", type: "number", min: 0, max: 1.5, step: 0.01 }];
        if (def.pitched) fields.push({ key: "len", label: "Note length", type: "number", unit: "steps", optional: true, min: 0.1, step: 0.1 });
        return S.section(`${t.name}`, [S.fields(fields, t, Object.assign({}, c, { rerender: () => drawCenter(true) })), h("div", { class: "fld-label" }, `Pattern (repeats every bar, ${p.barSteps} steps)`), grid,
          h("details", { class: "mini-det" }, h("summary", null, `Hits (${hits.length})`), rows)], { id: `sng|${sel.id}|track${ti}`, open: false });
      };

      // ---- your own instruments ----
      const WAVES = ["sine", "triangle", "square", "sawtooth"];
      const instEditor = (d, c) => {
        const wrap = h("div", { class: "editor" }), oscs = d.osc = d.osc || [];
        const keyboard = h("div", { class: "keys-row" }, [60, 62, 64, 65, 67, 69, 71, 72].map(m => h("button", { class: "key", onclick: () => { A().studioOn(); A().note(sel.id, m, 0.9, 0.4); } }, S.noteName(m))));
        wrap.append(h("p", { class: "muted" }, "A synth sound: one or more oscillators, through a filter that follows the note's pitch, shaped by a fade-in and a hold. Use it in any song track's instrument menu. Try the keys, then change the settings."), keyboard,
          S.section("Sound", S.fields([{ key: "name", label: "Name", type: "text" }, { key: "vol", label: "Loudness", type: "number", min: 0, max: 2, step: 0.05, optional: true, help: "Default 1" },
            { key: "cutoffMul", label: "Brightness", type: "number", min: 1, max: 30, step: 0.5, optional: true, help: "Filter cut-off as a multiple of the note's pitch (default 8): higher = brighter" }, { key: "toMul", label: "Filter closes to", type: "number", min: 1, max: 30, step: 0.5, optional: true, help: "Empty: stays the same. Lower than Brightness = a plucky fade" },
            { key: "attack", label: "Fade-in", type: "number", unit: "s", min: 0, max: 1, step: 0.005, optional: true }, { key: "hold", label: "Sustain", type: "number", min: 0, max: 1, step: 0.05, optional: true, help: "How strongly it holds before fading (0 = pluck, 1 = organ)" },
            { key: "noise", label: "Breath (noise)", type: "number", min: 0, max: 1, step: 0.02, optional: true },
            { key: "echo", label: "Echo", type: "number", min: 0, max: 1, step: 0.05, optional: true, help: "How much of each note is sent to a soft echo that repeats in time with the song" }], d, c), { id: "ins|sound" }),
          S.section("Oscillators", [...oscs.map((o, i) => h("div", { class: "hit-row" }, S.fields([{ key: "wave", label: "Wave", type: "select", options: WAVES }, { key: "detune", label: "Detune", type: "int", unit: "cents", optional: true }, { key: "mult", label: "Pitch multiple", type: "number", step: 0.5, optional: true, help: "2 = an octave higher, 0.5 = lower" }], o, c), iconBtn("✕", "Remove", () => { oscs.splice(i, 1); c.changed(`${d.name}: oscillators`); drawCenter(true); }, "danger"))),
            h("button", { class: "btn small", onclick: () => { oscs.push({ wave: "sawtooth" }); c.changed(`${d.name}: oscillators`); drawCenter(true); } }, "+ Add oscillator")], { id: "ins|osc" }));
        return wrap;
      };

      // ---- middle / right ----
      const drawCenter = keep => {
        const top = keep ? center.scrollTop : 0;
        ctx.refreshers.length = 0; rollApi = null; S.clear(center);
        const p = cur();
        if (!p) return center.append(h("p", { class: "empty-note" }, "Pick a sound or a song on the left."));
        const c = Object.assign({}, ctx, { entity: sel.id, where: p.name });
        const isSong = sel.kind === "song", isInst = sel.kind === "inst";
        if (isInst) {
          center.append(h("header", { class: "ed-head" }, h("div", null, h("h2", null, p.name), h("small", { class: "muted" }, `instrument: ${sel.id}`)), h("span", { class: "grow" }),
            h("button", { class: "btn small", onclick: duplicate }, "Duplicate"), h("button", { class: "btn small danger", onclick: remove }, "Delete")), instEditor(p, c));
          center.scrollTop = top; return;
        }
        center.append(h("header", { class: "ed-head" }, h("div", null, h("h2", null, p.name), h("small", { class: "muted" }, `${isSong ? "song" : "sound"}: ${sel.id}`)), h("span", { class: "grow" }),
          h("button", { class: "btn primary", onclick: play }, isSong ? (playing() ? "■ Stop" : "▶ Play") : "▶ Play"),
          isSong ? [h("button", { class: "btn small", onclick: duplicate }, "Duplicate"), h("button", { class: "btn small danger", onclick: remove }, "Delete")] : null),
          isSong ? h("p", { class: "muted" }, `${SONG_USE[sel.id] ? `The game plays this on ${SONG_USE[sel.id]}. ` : "Give a fight this song with its Music field (Encounters tab). "}While it plays, changes are heard right away, so you can tune it by ear.`)
            : h("div", null, h("p", { class: "muted" }, "A sound is a few layers that start together: tones (notes), noise (hits, hiss, whooshes), runs of notes, instruments from the music (timpani, taiko, brass, harp, gong …), FM bells and bubbles. The game picks the sound by its name, so the list is fixed; change how each one sounds."),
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
          const o = app.overrides.audio || {}, prefix = `${sect(sel.kind)}.${sel.id}`, keys = Object.keys(o).filter(k => k === prefix || k.startsWith(`${prefix}.`));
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
