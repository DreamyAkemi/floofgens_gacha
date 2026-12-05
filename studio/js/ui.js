// Small UI toolkit for FloofStudio: element builder and form widgets. No framework, no build step.
FG.Studio = FG.Studio || {};
(() => {
  const S = FG.Studio;

  // h("div", { class: "x", onclick: fn, dataset: {a: 1} }, "text", childNode, [more, children], null)
  const h = (tag, props, ...kids) => {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(props || {})) {
      if (v === undefined || v === null || v === false) continue;
      if (k === "class") el.className = v;
      else if (k === "dataset") Object.assign(el.dataset, v);
      else if (k === "style" && typeof v === "object") Object.assign(el.style, v);
      else if (k.startsWith("on") && typeof v === "function") el.addEventListener(k.slice(2), v);
      else if (k === "html") el.innerHTML = v;
      else if (k in el && k !== "list") el[k] = v;
      else el.setAttribute(k, v === true ? "" : v);
    }
    const add = k => {
      if (Array.isArray(k)) k.forEach(add);
      else if (k !== null && k !== undefined && k !== false) el.append(k.nodeType ? k : document.createTextNode(String(k)));
    };
    kids.forEach(add);
    return el;
  };
  S.h = h;
  S.clear = el => { while (el.firstChild) el.removeChild(el.firstChild); return el; };

  // ---- toasts and dialogs ----
  S.toast = (text, kind = "info", ms = 3500) => {
    let box = document.getElementById("toasts");
    if (!box) { box = h("div", { id: "toasts" }); document.body.append(box); }
    const t = h("div", { class: `toast ${kind}` }, text);
    box.append(t);
    setTimeout(() => t.remove(), ms);
  };
  // modal(title, bodyNode, [{ label, primary, onclick }]) -> { close }
  S.modal = (title, body, buttons = []) => {
    const back = h("div", { class: "modal-back" });
    const close = () => back.remove();
    const box = h("div", { class: "modal", role: "dialog" },
      h("div", { class: "modal-head" }, h("b", null, title), h("button", { class: "icon-btn", title: "Close", onclick: close }, "✕")),
      h("div", { class: "modal-body" }, body),
      buttons.length ? h("div", { class: "modal-foot" }, buttons.map(b => h("button", { class: `btn ${b.primary ? "primary" : ""} ${b.danger ? "danger" : ""}`, onclick: () => { if (b.onclick) b.onclick(close); else close(); } }, b.label))) : null);
    back.append(box);
    back.addEventListener("mousedown", e => { if (e.target === back) close(); });
    document.body.append(back);
    return { close, box };
  };
  S.confirm = (title, text, yes = "Yes", danger = false) => new Promise(resolve => {
    const m = S.modal(title, h("p", null, text), [{ label: "Cancel", onclick: c => { c(); resolve(false); } }, { label: yes, primary: !danger, danger, onclick: c => { c(); resolve(true); } }]);
    m.box.querySelector("button.btn.primary, button.btn.danger")?.focus();
  });
  S.prompt = (title, label, value = "") => new Promise(resolve => {
    const input = h("input", { type: "text", value, class: "text" });
    const done = (c, v) => { c(); resolve(v); };
    const m = S.modal(title, h("label", { class: "stack" }, h("span", null, label), input), [
      { label: "Cancel", onclick: c => done(c, null) }, { label: "OK", primary: true, onclick: c => done(c, input.value.trim() || null) }]);
    input.addEventListener("keydown", e => { if (e.key === "Enter") done(m.close, input.value.trim() || null); });
    input.focus(); input.select();
  });

  // ---- form widgets ----
  // A field edits obj[spec.key]. After every edit `ctx.changed(label, merge)` is called (so history, previews and the status bar update);
  // structure changes (rows added / removed) call `ctx.rerender()`.
  //   spec: { key, label, type: text|long|number|int|select|bool|json, options: [value | {value,label}], pct, min, max, step, help,
  //           optional, placeholder, unit, width }
  const roundTo = (v, d) => Math.round(v * 10 ** d) / 10 ** d;
  S.field = (spec, obj, ctx) => {
    const label = spec.label ?? spec.key;
    const note = `${ctx.where ? ctx.where + ": " : ""}${label}`;
    const set = v => {
      if (v === undefined) delete obj[spec.key]; else obj[spec.key] = v;
      ctx.changed(note, true);
    };
    let input;
    const cur = obj[spec.key];
    if (spec.type === "number" || spec.type === "int") {
      const shown = cur === undefined || cur === null ? "" : spec.pct ? roundTo(cur * 100, 2) : cur;
      input = h("input", { type: "number", class: "num", value: shown, step: spec.step ?? (spec.type === "int" ? 1 : "any"), min: spec.min, max: spec.max, placeholder: spec.placeholder,
        oninput: e => {
          const raw = e.target.value;
          if (raw === "") return set(spec.optional ? undefined : 0);
          const n = Number(raw);
          if (!Number.isFinite(n)) return;
          set(spec.pct ? roundTo(n / 100, 4) : spec.type === "int" ? Math.round(n) : n);
        } });
    } else if (spec.type === "select") {
      const raw = typeof spec.options === "function" ? spec.options() : spec.options;
      const opts = raw.map(o => (typeof o === "object" ? o : { value: o, label: String(o) }));
      input = h("select", { class: "sel", onchange: e => set(e.target.value === "" ? undefined : e.target.value) },
        spec.optional ? h("option", { value: "" }, spec.blank ?? "(default)") : null,
        opts.map(o => h("option", { value: o.value, selected: String(cur ?? "") === String(o.value) }, o.label)));
      if (cur !== undefined && !opts.some(o => String(o.value) === String(cur))) input.append(h("option", { value: cur, selected: true }, `${cur} (unknown)`));
    } else if (spec.type === "asset") {   // a path to an image: text box + thumbnail + "Choose…" (the picker of the Assets module)
      const text = h("input", { type: "text", class: "text", value: cur ?? "", oninput: e => { set(e.target.value === "" && spec.optional ? undefined : e.target.value); thumb.src = S.assets.url(e.target.value); } });
      const thumb = h("img", { class: "asset-thumb", src: S.assets.url(cur), alt: "", onerror: e => { e.target.style.visibility = "hidden"; }, onload: e => { e.target.style.visibility = "visible"; } });
      input = h("div", { class: "asset-field" }, thumb, text, h("button", { class: "btn small", onclick: async e => {
        e.preventDefault();
        const p = await S.pickAsset({ folder: spec.folder, current: text.value });
        if (p) { text.value = p; thumb.src = S.assets.url(p); set(p); ctx.rerender(); }
      } }, "Choose…"));
    } else if (spec.type === "pair") {   // "from … to": the game picks a random value in between (a pair with both equal is a fixed number)
      const p = Array.isArray(cur) ? cur : cur === undefined ? ["", ""] : [cur, cur];
      const a = h("input", { type: "number", class: "num", step: spec.step ?? "any", value: p[0], placeholder: "from" }), b = h("input", { type: "number", class: "num", step: spec.step ?? "any", value: p[1], placeholder: "to" });
      const upd = () => {
        if (a.value === "" && b.value === "") return set(spec.optional ? undefined : [0, 0]);
        const x = Number(a.value === "" ? b.value : a.value), y = Number(b.value === "" ? a.value : b.value);
        if (Number.isFinite(x) && Number.isFinite(y)) set([x, y]);
      };
      a.addEventListener("input", upd); b.addEventListener("input", upd);
      input = h("div", { class: "pair-field" }, a, h("span", null, "to"), b);
    } else if (spec.type === "color") {   // "#rrggbb", "$color" (the colour of the attack's element), or a list of colours (one picked at random)
      const norm = c => (/^#[0-9a-f]{6}$/i.test(c) ? c : /^#[0-9a-f]{3}$/i.test(c) ? `#${c.slice(1).split("").map(x => x + x).join("")}` : "#ffffff");
      const isEl = typeof cur === "string" && cur.startsWith("$color");
      const text = h("input", { type: "text", class: "text hex", value: Array.isArray(cur) ? cur.join(", ") : cur ?? "", placeholder: "#rrggbb",
        oninput: e => { const v = e.target.value.trim(); if (v === "") return set(spec.optional ? undefined : "#ffffff"); const list = v.split(",").map(x => x.trim()).filter(Boolean); if (list.length > 1) set(list); else { set(v); if (/^#[0-9a-f]{6}$/i.test(v)) sw.value = v; } } });
      const sw = h("input", { type: "color", class: "swatch", value: norm(Array.isArray(cur) ? cur[0] : cur), oninput: e => { text.value = e.target.value; set(e.target.value); } });
      const el = spec.element === false ? null : h("label", { class: "chk-row small" }, h("input", { type: "checkbox", checked: isEl, onchange: e => { set(e.target.checked ? "$color" : norm(text.value)); ctx.rerender && ctx.rerender(); } }), " element colour");
      input = h("div", { class: "color-field" }, isEl ? h("span", { class: "muted" }, "the attack's element colour") : [sw, text], el);
    } else if (spec.type === "numlist") {   // a list of numbers typed as "72, 76, 79"
      input = h("input", { type: "text", class: "text", value: Array.isArray(cur) ? cur.join(", ") : "", placeholder: spec.placeholder,
        oninput: e => { const list = e.target.value.split(/[,\s]+/).filter(Boolean).map(Number); if (list.every(Number.isFinite)) { e.target.classList.remove("bad"); set(list); } else e.target.classList.add("bad"); } });
    } else if (spec.type === "bool") {
      input = h("input", { type: "checkbox", class: "chk", checked: !!cur, onchange: e => set(e.target.checked ? true : (spec.optional ? undefined : false)) });
    } else if (spec.type === "long") {
      input = h("textarea", { class: "text long", rows: spec.rows ?? 4, value: cur ?? "", placeholder: spec.placeholder, oninput: e => set(e.target.value === "" && spec.optional ? undefined : e.target.value) });
    } else if (spec.type === "json") {
      input = h("textarea", { class: "text long mono", rows: spec.rows ?? 6, value: JSON.stringify(cur ?? null, null, 1),
        oninput: e => { try { const v = JSON.parse(e.target.value); e.target.classList.remove("bad"); set(v === null && spec.optional ? undefined : v); } catch (err) { e.target.classList.add("bad"); } } });
    } else {
      input = h("input", { type: "text", class: "text", value: cur ?? "", placeholder: spec.placeholder, oninput: e => set(e.target.value === "" && spec.optional ? undefined : e.target.value) });
    }
    return h("label", { class: `fld ${spec.type === "long" || spec.type === "json" ? "wide" : ""} ${spec.width || ""}`, title: spec.help || "" },
      h("span", { class: "fld-label" }, label, spec.unit ? h("em", null, ` ${spec.unit}`) : null), input,
      spec.help ? h("small", { class: "fld-help" }, spec.help) : null);
  };

  // A row of fields from specs, skipping those whose `show(obj)` is false.
  S.fields = (specs, obj, ctx) => h("div", { class: "fields" }, specs.filter(s => !s.show || s.show(obj)).map(s => S.field(s, obj, ctx)));

  // Collapsible section with a header (and optional header actions).
  S.openState = {};   // section id -> open?, so a redraw keeps sections as the user left them
  S.section = (title, body, { open = true, actions = null, badge = null, id = null } = {}) => {
    if (id && S.openState[id] !== undefined) open = S.openState[id];
    const det = h("details", { class: "sect", open });
    if (id) det.addEventListener("toggle", () => { S.openState[id] = det.open; });
    det.append(h("summary", null, h("span", { class: "sect-title" }, title), badge, h("span", { class: "sect-actions", onclick: e => e.preventDefault() }, actions)), h("div", { class: "sect-body" }, body));
    return det;
  };

  S.copy = o => JSON.parse(JSON.stringify(o));
  S.titleCase = s => s.replace(/([A-Z])/g, " $1").replace(/^./, c => c.toUpperCase());
})();
