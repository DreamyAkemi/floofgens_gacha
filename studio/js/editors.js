// Editors for characters, abilities, effects and enemies (the Data module's centre panel).
FG.Studio = FG.Studio || {};
(() => {
  const S = FG.Studio, { h } = S;
  const sub = (ctx, where) => Object.assign({}, ctx, { where: ctx.where ? `${ctx.where} / ${where}` : where });
  const swap = (arr, i, j) => { if (j < 0 || j >= arr.length) return false; [arr[i], arr[j]] = [arr[j], arr[i]]; return true; };
  const iconBtn = (text, title, fn, extra = "") => h("button", { class: `icon-btn ${extra}`, title, onclick: e => { e.preventDefault(); e.stopPropagation(); fn(); } }, text);

  // ---- a list of effects ----
  S.effectsEditor = (list, ctx, owner, opts = {}) => {   // opts: { types: [allowed effect types], hide: [field keys not to show] }
    const allowed = Object.entries(S.EFFECT_TYPES).filter(([k]) => !opts.types || opts.types.includes(k));   // owner: the ability; its `effects` key only exists while the list is not empty
    const sync = () => { if (owner) { if (list.length) owner.effects = list; else delete owner.effects; } };
    const box = h("div", { class: "effects" });
    list.forEach((e, i) => {
      const def = S.EFFECT_TYPES[e.type];
      const typeSel = h("select", { class: "sel type", onchange: ev => { list[i] = S.EFFECT_TYPES[ev.target.value].make(); sync(); ctx.changed(`${ctx.where}: effect type`); ctx.rerender(); } },
        allowed.map(([k, v]) => h("option", { value: k, selected: k === e.type }, v.label)),
        def && allowed.some(([k]) => k === e.type) ? null : h("option", { value: "", selected: true }, `${e.type} (raw)`));
      const holder = { get raw() { return list[i]; }, set raw(v) { list[i] = v; } };
      box.append(h("div", { class: "effect" },
        h("div", { class: "effect-head" }, typeSel, h("span", { class: "grow" }),
          iconBtn("↑", "Move up", () => { if (swap(list, i, i - 1)) { sync(); ctx.changed(`${ctx.where}: reorder effects`); ctx.rerender(); } }),
          iconBtn("↓", "Move down", () => { if (swap(list, i, i + 1)) { sync(); ctx.changed(`${ctx.where}: reorder effects`); ctx.rerender(); } }),
          iconBtn("✕", "Remove effect", () => { list.splice(i, 1); sync(); ctx.changed(`${ctx.where}: remove effect`); ctx.rerender(); }, "danger")),
        def ? S.fields(def.fields.filter(f => !(opts.hide || []).includes(f.key)), e, sub(ctx, def.label)) : S.field({ key: "raw", type: "json", label: "Effect (JSON)" }, holder, ctx)));
    });
    box.append(h("select", { class: "sel add", onchange: ev => { if (!ev.target.value) return; list.push(S.EFFECT_TYPES[ev.target.value].make()); sync(); ctx.changed(`${ctx.where}: add effect`); ctx.rerender(); } },
      h("option", { value: "" }, "+ Add effect…"), allowed.map(([k, v]) => h("option", { value: k }, v.label))));
    return box;
  };

  // "definitions": things an ability names without applying them (passives): { buff, duration } | { implant } | { stack }
  const definitionsEditor = (list, ctx, owner) => {
    const sync = () => { if (list.length) owner.definitions = list; else delete owner.definitions; };
    const box = h("div", { class: "effects" });
    list.forEach((d, i) => {
      const kind = d.buff !== undefined ? "buff" : d.implant !== undefined ? "implant" : "stack";
      const kindSel = h("select", { class: "sel type", onchange: ev => {
        list[i] = ev.target.value === "buff" ? { buff: Object.keys(FG.NAMED_BUFFS)[0], duration: 2 } : ev.target.value === "implant" ? { implant: 3 } : { stack: Object.keys(FG.STACK_TYPES)[0] };
        sync(); ctx.changed(`${ctx.where}: definition`); ctx.rerender(); } },
        [["buff", "Named buff"], ["implant", "Implanted weakness"], ["stack", "Stack"]].map(([v, l]) => h("option", { value: v, selected: v === kind }, l)));
      const fields = kind === "buff" ? [{ key: "buff", label: "Buff", type: "select", options: () => Object.keys(FG.NAMED_BUFFS) }, { key: "duration", label: "Duration", type: "int", unit: "T" }]
        : kind === "implant" ? [{ key: "implant", label: "Duration", type: "int", unit: "T" }]
        : [{ key: "stack", label: "Stack", type: "select", options: () => Object.keys(FG.STACK_TYPES) }];
      box.append(h("div", { class: "effect" }, h("div", { class: "effect-head" }, kindSel, h("span", { class: "grow" }),
        iconBtn("✕", "Remove", () => { list.splice(i, 1); sync(); ctx.changed(`${ctx.where}: remove definition`); ctx.rerender(); }, "danger")),
        S.fields(fields, d, sub(ctx, "definition"))));
    });
    box.append(h("button", { class: "btn small", onclick: () => { list.push({ buff: Object.keys(FG.NAMED_BUFFS)[0], duration: 2 }); sync(); ctx.changed(`${ctx.where}: add definition`); ctx.rerender(); } }, "+ Add definition"));
    return box;
  };

  // ---- one ability (basic / move / ultimate / passive / enemy move) ----
  // opts: { kind: basic|move|ultimate|passive|enemyMove, element (the caster's), side: "ally"|"enemy" }
  S.abilityEditor = (a, ctx, opts) => {
    const { kind, element = null, side = "ally" } = opts;
    const body = h("div", { class: "ability" });
    const specs = kind === "enemyMove" ? S.enemyMoveFields() : S.abilityFields(kind);
    body.append(S.fields(specs, a, ctx));
    // a VFX Studio effect can be changed for this ability alone (FG.fxCore.withOverrides): stored as a.vfxOpt
    const optBox = h("div", { class: "vfx-opt" });
    let optFor;
    const drawOpt = () => {
      const isLib = !!(a.vfx && FG.VFX && FG.VFX.fx && FG.VFX.fx[a.vfx]), key = isLib ? `${a.vfx}|${JSON.stringify(a.vfxOpt || {})}` : null;
      if (optFor === key) return; optFor = key; S.clear(optBox); if (!isLib) return;
      const o = Object.assign({}, a.vfxOpt);
      const oc = Object.assign({}, ctx, { where: `${ctx.where || a.name}: animation`, changed: (l, m) => {
        const clean = {}; for (const [k, v] of Object.entries(o)) if (v !== undefined && v !== "" && !(Array.isArray(v) && !v.length)) clean[k] = v;
        if (Object.keys(clean).length) a.vfxOpt = clean; else delete a.vfxOpt;
        optFor = `${a.vfx}|${JSON.stringify(a.vfxOpt || {})}`; ctx.changed(l, m); } });
      optBox.append(h("div", { class: "fld-label" }, `Animation options for this ability (effect “${a.vfx}” stays as it is)`), S.fields([
        { key: "scale", label: "Size", type: "number", step: 0.05, optional: true, placeholder: "1" }, { key: "speed", label: "Speed", type: "number", step: 0.05, optional: true, placeholder: "1", help: "2 = twice as fast" },
        { key: "intensity", label: "Intensity", type: "number", step: 0.1, min: 0, optional: true, placeholder: "1", help: "More / fewer particles, stronger / weaker shake, opacity" },
        { key: "flipX", label: "Mirror left-right", type: "bool", optional: true }, { key: "flipY", label: "Mirror up-down", type: "bool", optional: true },
        { key: "at", label: "Anchored to", type: "select", options: () => Object.entries(FG.fxCore.ANCHORS).map(([value, label]) => ({ value, label })), optional: true, blank: "(as made)" },
        { key: "palette", label: "Palette", type: "color", element: false, optional: true, help: "Main, light, dark (separated by commas): recolours particles and flashes" }], o, oc));
    };
    drawOpt(); if (ctx.refreshers) ctx.refreshers.push(drawOpt);
    body.append(optBox);

    // description + generated preview
    const preview = h("div", { class: "preview parch" }), problems = h("ul", { class: "problems" });
    const generated = () => FG.describeAbility(Object.assign({}, a, { description: undefined }), side, element).split("\n").filter(l => !/^\[[^\]]+\] :/.test(l)).join("\n");
    const refresh = () => {
      try { preview.innerHTML = FG.richText(FG.abilityText(a, side, element)); } catch (e) { preview.textContent = `Cannot describe this ability: ${e.message}`; }
      S.clear(problems);
      if (kind !== "enemyMove") {
        let list = [];
        try { list = FG.lintAbility(a); } catch (e) { list = [e.message]; }
        list.forEach(m => problems.append(h("li", null, m)));
      }
      problems.hidden = !problems.children.length;
    };
    ctx.refreshers.push(refresh);
    body.append(S.field({ key: "description", label: "Description", type: "long", rows: 4, optional: true,
      help: "Buff names go in [Brackets]; the definition lines below are generated. Leave empty to use the generated text." }, a, ctx));
    body.append(h("div", { class: "row" },
      h("button", { class: "btn small", title: "Replace the description with the standard wording built from this ability's numbers and effects",
        onclick: () => { a.description = generated(); ctx.changed(`${ctx.where}: generate description`); ctx.rerender(); } }, "Generate description"),
      h("span", { class: "muted" }, "Live preview, as the player sees it:")));
    body.append(preview, problems);

    if (kind !== "passive" || (a.effects && a.effects.length)) body.append(h("h5", { class: "mini" }, "Effects"), S.effectsEditor(a.effects || [], sub(ctx, "effects"), a));
    if (kind === "passive" || (a.definitions && a.definitions.length)) body.append(h("h5", { class: "mini" }, "Definitions (buffs this text names)"), definitionsEditor(a.definitions || [], sub(ctx, "definitions"), a));
    // advanced: raw JSON of the whole ability, for fields the form does not know yet
    const raw = h("textarea", { class: "text long mono", rows: 8, value: JSON.stringify(a, null, 1),
      onchange: e => {
        try {
          const v = JSON.parse(e.target.value);
          for (const k of Object.keys(a)) delete a[k];
          Object.assign(a, v);
          ctx.changed(`${ctx.where}: raw JSON`); ctx.rerender();
        } catch (err) { e.target.classList.add("bad"); S.toast(`That JSON is not valid: ${err.message}`, "error"); }
      } });
    body.append(S.section("Advanced: raw JSON", [h("p", { class: "muted" }, "Every field of this ability, for things the form does not cover yet (perStack, detonate, summons…). Applied when you click away."), raw],
      { open: false, id: `${ctx.entity}|${ctx.where}|raw` }));
    refresh();
    return body;
  };

  // ---- characters ----
  const blank = {
    basic: () => ({ name: "New Basic", damageType: "physical", power: 25, target: "enemy", spGain: 1 }),
    move: () => ({ name: "New Skill", cost: 1, target: "enemy", damageType: "physical", power: 60 }),
    passive: () => ({ name: "New Passive", description: "" }),
  };

  // Portrait skins (FG.SKINS, data/skins.js): alternate art the player picks on the character's profile. Cosmetic only.
  const skinsSection = (c, ctx) => {
    const list = FG.SKINS[c.name] || [];
    const save = label => { if (list.length) FG.SKINS[c.name] = list; else delete FG.SKINS[c.name]; ctx.changed(`${c.name}: ${label}`); ctx.rerender(); };
    const pic = path => h("div", { class: "thumb checker small" }, path ? h("img", { src: S.assets.url(path), alt: "" }) : h("span", { class: "muted" }, "none"));
    const rows = list.map((sk, i) => h("div", { class: "slot" }, pic(sk.image),
      h("div", { class: "slot-info" },
        h("input", { class: "text", value: sk.name, title: "The name players see under the skin", oninput: e => { sk.name = e.target.value || sk.id; ctx.changed(`${c.name}: skin name`, true); } }),
        h("code", null, sk.image || "(no picture yet)")),
      h("div", { class: "slot-actions" },
        h("button", { class: "btn small", onclick: async () => { const p = await S.pickAsset({ folder: "skins", current: sk.image, title: `Picture for ${c.name}'s “${sk.name}” skin` }); if (p) { sk.image = p; save("skin picture"); } } }, "Change picture…"),
        iconBtn("✕", "Remove this skin", async () => { if (await S.confirm("Remove skin", `Remove the “${sk.name}” skin from ${c.name}? (The picture stays in the Skins folder.)`, "Remove", true)) { list.splice(i, 1); save("remove skin"); } }, "danger"))));
    const add = async () => {
      const name = await S.prompt("New skin", `Name of ${c.name}'s new skin (players see it on the profile)`, "");
      if (!name) return;
      let id = S.slugify(name), n = 2;
      while (id === "default" || list.some(s => s.id === id)) id = `${S.slugify(name)}-${n++}`;
      const image = await S.pickAsset({ folder: "skins", title: `Picture for ${c.name}'s “${name}” skin (or upload one)` });
      if (!image) return S.toast("No picture chosen: the skin was not added.", "info");
      list.push({ id, name, image });
      save(`add skin ${name}`);
    };
    return S.section("Skins", [h("p", { class: "muted" }, "Alternate portraits the player picks on the character's profile (cosmetic only). Pictures live in the Skins image folder: square, 680 × 680, transparent WebP."),
      rows.length ? h("div", { class: "slots" }, rows) : h("p", { class: "muted" }, "No skins yet."),
      h("button", { class: "btn", onclick: add }, "+ Add skin")], { id: `${c.name}|skins` });
  };

  S.characterEditor = (c, ctx0) => {
    const root = h("div", { class: "editor" });
    const ctx = Object.assign({}, ctx0, { entity: c.name, where: c.name });
    const kit = FG.getKit(c);

    // skins are keyed by the character's name (data/skins.js): a rename carries them along
    let skinName = c.name;
    const profileCtx = Object.assign(sub(ctx, "profile"), { changed: (label, merge) => {
      if (c.name !== skinName && c.name && !FG.SKINS[c.name] && FG.SKINS[skinName]) { FG.SKINS[c.name] = FG.SKINS[skinName]; delete FG.SKINS[skinName]; }
      skinName = c.name;
      ctx.changed(label, merge);
    } });
    root.append(S.section("Profile", S.fields(S.characterFields(), c, profileCtx), { id: `${c.name}|profile` }));

    // stats (blank = the role's preset)
    const eff = FG.getStats(c), role = FG.ROLE_STATS[c.role] || {};
    const statBox = h("div", { class: "fields stats" }, S.STAT_KEYS.map(([k, label]) => {
      const own = c.stats && k in c.stats;
      const input = h("input", { type: "number", class: `num ${own ? "own" : ""}`, value: eff[k] ?? "", min: 1,
        oninput: e => { const n = Number(e.target.value); if (!Number.isFinite(n) || e.target.value === "") return; (c.stats = c.stats || {})[k] = n; input.classList.add("own"); ctx.changed(`${c.name}: ${label}`, true); } });
      return h("label", { class: "fld" }, h("span", { class: "fld-label" }, label, h("em", null, ` role ${role[k] ?? "-"}`)), input,
        h("button", { class: "link", title: "Use the role's number again", onclick: e => { e.preventDefault(); if (c.stats) { delete c.stats[k]; if (!Object.keys(c.stats).length) delete c.stats; } ctx.changed(`${c.name}: ${label} back to role`); ctx.rerender(); } }, "reset"));
    }));
    root.append(skinsSection(c, ctx));
    root.append(S.section("Stats", [h("p", { class: "muted" }, `Highlighted numbers are this character's own; the others come from the ${c.role} role preset (Game numbers → Role stats).`), statBox], { id: `${c.name}|stats` }));

    const create = key => () => {
      if (key === "moves") c.moves = c.moves && c.moves.length ? c.moves : S.copy(kit.moves);
      else c[key] = S.copy(kit[key]);
      ctx.changed(`${c.name}: create ${key}`); ctx.rerender();
    };
    const standIn = (title, onCreate) => S.section(title, h("div", { class: "empty" }, h("p", null, "Not designed yet: the game uses a stand-in for the role."), h("button", { class: "btn", onclick: onCreate }, "Create from the stand-in")), { id: `${c.name}|${title}` });
    const part = (kind, title, ability, actions) => S.section(title, S.abilityEditor(ability, sub(ctx, title), { kind, element: c.element }),
      { id: `${c.name}|${title}`, actions, badge: h("span", { class: "sect-name" }, ability.name) });

    root.append(c.basic ? part("basic", "Basic attack", c.basic) : standIn("Basic attack", create("basic")));
    const moves = c.moves || [];
    if (!moves.length) root.append(standIn("Skills", create("moves")));
    moves.forEach((m, i) => root.append(part("move", `Skill ${i + 1}`, m, [
      iconBtn("↑", "Move up", () => { if (swap(moves, i, i - 1)) { ctx.changed(`${c.name}: reorder skills`); ctx.rerender(); } }),
      iconBtn("↓", "Move down", () => { if (swap(moves, i, i + 1)) { ctx.changed(`${c.name}: reorder skills`); ctx.rerender(); } }),
      iconBtn("✕", "Delete this skill", async () => { if (await S.confirm("Delete skill", `Delete "${m.name}"?`, "Delete", true)) { moves.splice(i, 1); ctx.changed(`${c.name}: delete skill`); ctx.rerender(); } }, "danger")])));
    if (moves.length) root.append(h("button", { class: "btn", onclick: () => { c.moves.push(blank.move()); ctx.changed(`${c.name}: add skill`); ctx.rerender(); } }, "+ Add skill"));
    root.append(c.ultimate ? part("ultimate", "Ultimate", c.ultimate) : standIn("Ultimate", create("ultimate")));
    root.append(c.passive
      ? part("passive", "Passive", c.passive, [iconBtn("✕", "Remove the passive", async () => { if (await S.confirm("Remove passive", `Remove "${c.passive.name}"?`, "Remove", true)) { c.passive = null; ctx.changed(`${c.name}: remove passive`); ctx.rerender(); } }, "danger")])
      : S.section("Passive", h("div", { class: "empty" }, h("p", null, "No passive."), h("button", { class: "btn", onclick: () => { c.passive = blank.passive(); ctx.changed(`${c.name}: add passive`); ctx.rerender(); } }, "+ Add passive")), { id: `${c.name}|Passive` }));
    return root;
  };

  // ---- enemies ----
  S.enemyEditor = (e, id, ctx0) => {
    const root = h("div", { class: "editor" });
    const ctx = Object.assign({}, ctx0, { entity: id, where: e.name });
    root.append(S.section("Profile", S.fields(S.enemyFields(), e, sub(ctx, "profile")), { id: `${id}|profile` }));
    e.stats = e.stats || {};
    root.append(S.section("Stats", h("div", { class: "fields stats" }, S.STAT_KEYS.map(([k, label]) => S.field({ key: k, label, type: "int", min: 1 }, e.stats, sub(ctx, label)))), { id: `${id}|stats` }));
    const moves = e.moves = e.moves || [];
    moves.forEach((m, i) => root.append(S.section(`Move ${i + 1}`, S.abilityEditor(m, sub(ctx, `Move ${i + 1}`), { kind: "enemyMove", side: "enemy" }), {
      id: `${id}|Move ${i + 1}`, badge: h("span", { class: "sect-name" }, m.name),
      actions: [iconBtn("↑", "Earlier in the cycle", () => { if (swap(moves, i, i - 1)) { ctx.changed(`${e.name}: reorder moves`); ctx.rerender(); } }),
        iconBtn("↓", "Later in the cycle", () => { if (swap(moves, i, i + 1)) { ctx.changed(`${e.name}: reorder moves`); ctx.rerender(); } }),
        iconBtn("⧉", "Duplicate", () => { moves.splice(i + 1, 0, S.copy(m)); ctx.changed(`${e.name}: duplicate move`); ctx.rerender(); }),
        iconBtn("✕", "Delete this move", async () => { if (await S.confirm("Delete move", `Delete "${m.name}"?`, "Delete", true)) { moves.splice(i, 1); ctx.changed(`${e.name}: delete move`); ctx.rerender(); } }, "danger")] })));
    root.append(h("p", { class: "muted" }, "Moves repeat in this order (a cycle)."),
      h("button", { class: "btn", onclick: () => { moves.push({ name: "New Move", damageType: "physical", power: 60, element: "None", target: "enemy" }); ctx.changed(`${e.name}: add move`); ctx.rerender(); } }, "+ Add move"));
    return root;
  };

  // ---- game numbers ----
  S.leaves = (obj, prefix = "") => Object.entries(obj || {}).flatMap(([k, v]) => {
    const path = prefix ? `${prefix}.${k}` : k;
    if (typeof v === "number") return [{ path, value: v }];
    if (v && typeof v === "object" && !Array.isArray(v)) return S.leaves(v, path);
    return [];
  });
  S.BATTLE_HELP = {
    turnDistance: "Distance every unit runs before it acts; time to act = distance / SPD", maxSp: "Skill point cap (+1 while Oarebt is alive)", startSp: "SP at the start of a battle",
    energyDefaultUlt: "Ultimate cost when an ultimate has no energyCost", energyBasic: "Energy from a basic attack", energyOnHit: "Energy an ally gets when hit",
    weaknessEnemy: "Damage multiplier when allies hit an enemy weakness", weaknessAlly: "Damage multiplier when enemies hit an ally weakness",
    defScale: "Damage x defScale / (defScale + DEF)", maxBuffs: "Generic buffs one unit can carry", maxDebuffs: "Generic debuffs one unit can carry", coreSlots: "Core buffs (and core debuffs) one unit can carry",
    statFloor: "A pile of stat debuffs cannot go below this multiplier", dealtFloor: "Floor for the damage-dealt bucket", takenFloor: "Floor for the damage-taken bucket",
    blastAdjacent: "Blast: neighbours take this share of the main hit", maxActions: "The simulator gives up after this many actions",
  };

  S.battleEditor = ctx0 => {
    const ctx = Object.assign({}, ctx0, { entity: "battle", where: "Battle" });
    const filter = h("input", { type: "search", class: "text", placeholder: "Filter numbers…" });
    const grid = h("div", { class: "fields" });
    const draw = () => {
      S.clear(grid);
      for (const l of S.leaves(FG.BATTLE)) {
        if (filter.value && !l.path.toLowerCase().includes(filter.value.toLowerCase())) continue;
        const target = { v: l.value };
        const proxy = new Proxy(target, { set(t, k, v) { t[k] = v; FG.setPath(FG.BATTLE, l.path, v); return true; }, deleteProperty() { return true; } });
        grid.append(S.field({ key: "v", label: l.path, type: "number", help: S.BATTLE_HELP[l.path] || S.BATTLE_HELP[l.path.split(".").pop()] }, proxy, ctx));
      }
    };
    filter.addEventListener("input", draw);
    draw();
    return h("div", { class: "editor" }, S.section("Battle numbers", [h("p", { class: "muted" }, "Rules of the whole game: they change every fight."), filter, grid], { id: "battle|all" }));
  };

  S.roleStatsEditor = ctx0 => {
    const ctx = Object.assign({}, ctx0, { entity: "roleStats", where: "Role stats" });
    const table = h("table", { class: "grid-table" }, h("tr", null, h("th", null, "Role"), S.STAT_KEYS.map(([, l]) => h("th", null, l))),
      Object.entries(FG.ROLE_STATS).map(([role, st]) => h("tr", null, h("th", null, role), S.STAT_KEYS.map(([k, l]) =>
        h("td", null, h("input", { type: "number", class: "num", value: st[k], min: 1,
          oninput: e => { const n = Number(e.target.value); if (!Number.isFinite(n) || e.target.value === "") return; st[k] = n; ctx.changed(`Role stats: ${role} ${l}`, true); } }))))));
    return h("div", { class: "editor" }, S.section("Role stats", [h("p", { class: "muted" }, "The base numbers every character of a role starts from (characters can override them in their own Stats)."), table], { id: "roleStats|all" }));
  };
})();
