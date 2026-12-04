// Balance Lab: play fights with a bot and compare teams, or compare your edits with the last saved data.
FG.Studio = FG.Studio || {};
FG.Studio.modules = FG.Studio.modules || {};
(() => {
  const S = FG.Studio, { h } = S;

  // settings and results live here so they survive switching tabs
  const lab = S.lab = {
    scenario: "boss",           // "boss" | an encounter key
    boss: { hp: 3000, weaknesses: ["Light"], atk: 135, matk: 170, def: 80, mdef: 80, spd: 90 },
    relic: "", smart: true, fights: 40, mode: "teams",   // "teams" | "edits"
    teamA: ["Jello", "Oarebt", "Knotanother"], teamB: ["Jello", "Mlem", "Knotanother"],
    runs: [], running: false, cancel: false,
  };

  // Run fights in small slices so the page stays alive. `snap` (optional) is the game data to play with: it is swapped in for
  // each slice and put back afterwards, so the editors always see the current data.
  const runSide = async (scenario, fights, snap, progress) => {
    const results = [];
    const slice = scenario.smart ? 2 : 20;
    for (let i = 0; i < fights && !lab.cancel; i += slice) {
      const n = Math.min(slice, fights - i);
      const cur = snap ? S.snapshot() : null;
      if (snap) S.restore(snap);
      try { results.push(...FG.labBatch(scenario, 1 + i, n)); } finally { if (snap) S.restore(cur); }
      progress(Math.min(fights, i + n));
      await new Promise(r => setTimeout(r, 0));
    }
    return results;
  };

  // The game data as of the last save (data files + the saved overrides), for "my edits vs saved".
  const savedSnapshot = app => {
    const cur = S.snapshot();
    S.restore(app.pristine);
    FG.applyOverrides(S.copy(app.savedOverrides));
    const snap = S.snapshot();
    S.restore(cur);
    return snap;
  };

  const fmt = (v, d = 1) => (Number.isFinite(v) ? v.toFixed(d) : "-");
  const pct = v => `${Math.round(100 * v)}%`;

  S.modules.lab = {
    mount(main, app) {
      main.classList.add("lab");
      const side = h("aside", { class: "list lab-config" }), out = h("section", { class: "center" });
      main.append(side, out);
      const names = FG.characters.map(c => c.name);
      const charSel = (team, i) => h("select", { class: "sel", onchange: e => { team[i] = e.target.value; } }, names.map(n => h("option", { value: n, selected: n === team[i] }, n)));
      const numField = (obj, key, label, min = 1) => h("label", { class: "fld" }, h("span", { class: "fld-label" }, label),
        h("input", { type: "number", class: "num", value: obj[key], min, oninput: e => { const n = Number(e.target.value); if (Number.isFinite(n) && n >= min) obj[key] = n; } }));

      const bar = h("div", { class: "progress", hidden: true }, h("div", { class: "bar" }), h("span"));
      const runBtn = h("button", { class: "btn primary wide", onclick: () => start() }, "Run simulation");
      const cancelBtn = h("button", { class: "btn wide", hidden: true, onclick: () => { lab.cancel = true; } }, "Stop");

      const drawConfig = () => {
        S.clear(side);
        const enc = h("select", { class: "sel", onchange: e => { lab.scenario = e.target.value; drawConfig(); } },
          h("option", { value: "boss", selected: lab.scenario === "boss" }, "Stand-in boss (one big enemy)"),
          Object.entries(FG.encounters).map(([k, e]) => h("option", { value: k, selected: lab.scenario === k }, e.name)));
        const relicSel = h("select", { class: "sel", onchange: e => { lab.relic = e.target.value; } },
          h("option", { value: "" }, "No relic"),
          Object.entries(FG.relics || {}).map(([k, r]) => h("option", { value: k, selected: lab.relic === k }, r.name + (r.enabled ? "" : " (turned off)"))));
        const weak = h("div", { class: "chips" }, FG.WEAKNESS_ELEMENTS.map(el => h("label", { class: "chip" },
          h("input", { type: "checkbox", checked: lab.boss.weaknesses.includes(el), onchange: e => { lab.boss.weaknesses = FG.WEAKNESS_ELEMENTS.filter(x => (x === el ? e.target.checked : lab.boss.weaknesses.includes(x))); } }), el)));
        const teamBox = (title, team) => h("div", { class: "teambox" }, h("h4", null, title), [0, 1, 2].map(i => charSel(team, i)));
        side.append(h("div", { class: "lab-body" },
          h("h3", null, "What to test"),
          h("div", { class: "seg" }, ["teams", "edits"].map(m => h("button", { class: lab.mode === m ? "on" : "", onclick: () => { lab.mode = m; drawConfig(); } },
            m === "teams" ? "Team vs team" : "My edits vs saved"))),
          lab.mode === "edits" ? h("p", { class: "muted" }, "Plays Team A twice with the same random fights: once with the data as of your last save, once with what you have now. Shows whether your edits made them faster or slower.") : null,
          h("h3", null, "Fight"), enc, h("div", { class: "fld-label" }, "Relic"), relicSel,
          lab.scenario === "boss" ? [h("div", { class: "fields tight" }, numField(lab.boss, "hp", "Boss HP"), numField(lab.boss, "spd", "Boss SPD")),
            h("div", { class: "fld-label" }, "Boss is weak to"), weak,
            h("details", { class: "mini-det" }, h("summary", null, "More boss numbers"), h("div", { class: "fields tight" }, ["atk", "matk", "def", "mdef"].map(k => numField(lab.boss, k, k.toUpperCase()))))] : null,
          h("h3", null, "Teams"), teamBox(lab.mode === "teams" ? "Team A" : "Team", lab.teamA), lab.mode === "teams" ? teamBox("Team B", lab.teamB) : null,
          h("h3", null, "Player"),
          h("div", { class: "seg" }, [[true, "Smart (plans ahead)"], [false, "Simple (fast)"]].map(([v, l]) => h("button", { class: lab.smart === v ? "on" : "", onclick: () => { lab.smart = v; lab.fights = v ? 40 : 300; drawConfig(); } }, l))),
          h("p", { class: "muted" }, lab.smart ? "Tries every move in a copy of the battle and keeps the best one, so buffs and turn tricks are used properly. About 0.2 s per fight." : "A quick rule-of-thumb player. Good for crowds of random teams, but it does not understand rotations."),
          h("label", { class: "fld" }, h("span", { class: "fld-label" }, "Fights per side"), h("input", { type: "number", class: "num", value: lab.fights, min: 4, max: 5000, oninput: e => { lab.fights = Math.max(4, Math.min(5000, Number(e.target.value) || 40)); } })),
          runBtn, cancelBtn, bar));
      };

      const scenarioFor = team => ({ team, encounter: lab.scenario === "boss" ? { boss: S.copy(lab.boss) } : lab.scenario, smart: lab.smart, relic: lab.relic && FG.relics[lab.relic] ? lab.relic : "" });
      const describe = () => lab.scenario === "boss" ? `${lab.boss.hp} HP boss, weak to ${lab.boss.weaknesses.join("/") || "nothing"}` : FG.encounters[lab.scenario].name;

      const start = async () => {
        if (lab.running) return;
        if (lab.scenario === "boss" && !lab.boss.weaknesses.length) S.toast("The boss has no weakness; that is allowed, just so you know.", "info");
        lab.running = true; lab.cancel = false;
        runBtn.hidden = true; cancelBtn.hidden = false; bar.hidden = false;
        const sides = lab.mode === "teams"
          ? [{ label: `A: ${lab.teamA.join(" + ")}`, team: lab.teamA, snap: null }, { label: `B: ${lab.teamB.join(" + ")}`, team: lab.teamB, snap: null }]
          : [{ label: `Saved data: ${lab.teamA.join(" + ")}`, team: lab.teamA, snap: savedSnapshot(app) }, { label: `My edits: ${lab.teamA.join(" + ")}`, team: lab.teamA, snap: null }];
        const run = { id: lab.runs.length + 1, when: new Date(), what: describe(), smart: lab.smart, fights: lab.fights, sides: [] };
        try {
          for (let i = 0; i < sides.length && !lab.cancel; i++) {
            const sd = sides[i];
            const results = await runSide(scenarioFor(sd.team), lab.fights, sd.snap, n => {
              const done = (i * lab.fights + n) / (sides.length * lab.fights);
              bar.firstChild.style.width = `${Math.round(100 * done)}%`; bar.lastChild.textContent = `${sd.label}: ${n}/${lab.fights}`;
            });
            if (results.length) run.sides.push({ label: sd.label, summary: FG.labSummary(results), fights: results.length });
          }
        } catch (e) { S.toast(`Simulation failed: ${e.message}`, "error", 7000); }
        lab.running = false; runBtn.hidden = false; cancelBtn.hidden = true; bar.hidden = true;
        if (run.sides.length) { lab.runs.unshift(run); lab.runs.length = Math.min(lab.runs.length, 8); }
        drawResults();
      };

      const metric = (title, value, sub, cls = "") => h("div", { class: `metric ${cls}` }, h("small", null, title), h("b", null, value), sub ? h("em", null, sub) : null);
      const verdict = run => {
        if (run.sides.length < 2) return null;
        const [a, b] = run.sides.map(s => s.summary), d = a.actions - b.actions, noise = a.actionsCI + b.actionsCI;
        const first = run.sides[0].label.split(":")[0], second = run.sides[1].label.split(":")[0];
        const text = Math.abs(d) <= noise ? `Too close to call: ${fmt(Math.abs(d))} actions apart, within the noise (±${fmt(noise)}). Run more fights for a sharper answer.`
          : `${d < 0 ? first : second} is faster by ${fmt(Math.abs(d))} actions (${fmt(100 * Math.abs(d) / Math.max(a.actions, b.actions), 0)}%), beyond the noise (±${fmt(noise)}).`;
        return h("div", { class: `verdict ${Math.abs(d) <= noise ? "tie" : "win"}` }, text);
      };
      const sideCard = (s, other, i) => {
        const r = s.summary, faster = other && r.actions < other.summary.actions - (r.actionsCI + other.summary.actionsCI);
        const total = Object.values(r.damage).reduce((n, x) => n + x, 0) || 1;
        return h("div", { class: `side-card ${faster ? "best" : ""}` },
          h("h4", null, s.label),
          h("div", { class: "metrics" },
            metric("Actions to win", fmt(r.actions), `±${fmt(r.actionsCI)} · best ${r.bestActions ?? "-"}`, "big"),
            metric("Win rate", pct(r.winRate), `${s.fights} fights`), metric("Boss turns", fmt(r.bossTurns), "fewer = safer"), metric("Time", fmt(r.time, 0), "battle clock"),
            metric("Party HP left", pct(r.hpLeft), `${fmt(r.survivors, 2)} alive`), metric("Free turns", fmt(r.freeTurns), "not counted as actions")),
          h("h5", { class: "mini" }, "Damage share"),
          h("div", { class: "dmg" }, Object.entries(r.damage).sort((a, b) => b[1] - a[1]).map(([n, v]) => h("div", { class: "dmg-row" }, h("span", null, n), h("div", { class: "dmg-bar" }, h("i", { style: { width: `${Math.round(100 * v / total)}%` } })), h("b", null, pct(v / total))))),
          h("details", { class: "mini-det" }, h("summary", null, "Abilities used per fight"),
            h("div", { class: "usage" }, Object.entries(r.used).sort((a, b) => b[1] - a[1]).map(([k, v]) => h("span", null, `${k} `, h("b", null, fmt(v)))))));
      };
      const drawResults = () => {
        S.clear(out);
        out.append(h("header", { class: "ed-head" }, h("h2", null, "Balance Lab"), h("span", { class: "grow" }),
          lab.runs.length ? h("button", { class: "btn small", onclick: () => { lab.runs = []; drawResults(); } }, "Clear results") : null));
        if (!lab.runs.length) return out.append(h("div", { class: "lab-empty" }, h("p", null, "Pick a fight and two teams, then press Run."),
          h("p", { class: "muted" }, "Lower “actions to win” is faster. Results use your current edits from the Data tab, so change a number, come back and run again."),
          h("p", { class: "muted" }, "The margin of error (±) says how much the average could move if you ran it again: two results closer than that are a tie.")));
        lab.runs.forEach(run => out.append(h("section", { class: "run" },
          h("div", { class: "run-head" }, h("b", null, `Run ${run.id}`), h("span", { class: "muted" }, ` ${run.what} · ${run.smart ? "smart" : "simple"} player · ${run.when.toLocaleTimeString()}`)),
          verdict(run), h("div", { class: "side-cards" }, run.sides.map((s, i) => sideCard(s, run.sides[1 - i], i))))));
      };

      drawConfig(); drawResults();
    },
  };
})();
