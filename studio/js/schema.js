// What the Studio knows about the data: field lists for forms. Anything not listed here can still be edited through the
// "Raw JSON" box of its card, so new engine features never lock the editor out.
FG.Studio = FG.Studio || {};
(() => {
  const S = FG.Studio;
  const opts = (...list) => list.flat();
  const elements = () => Object.keys(FG.ELEMENTS);
  const stats = ["atk", "matk", "def", "mdef", "spd"];

  // ---- abilities ----
  S.ABILITY_TARGETS = [
    { value: "enemy", label: "One enemy" }, { value: "allEnemies", label: "All enemies" }, { value: "ally", label: "One ally" },
    { value: "allAllies", label: "All allies" }, { value: "self", label: "Self" }];

  S.vfxNames = () => {
    const known = ["cheese", "can", "swarm", "matrix", "ratCall", "bite", "headbutt", "fortress", "cover", "claws", "glitchCast", "sparkle", "rallyingCheer", "batonPass", "pepTalk",
      ...Object.keys((FG.VFX && FG.VFX.impact) || {}), ...Object.keys((FG.VFX && FG.VFX.cast) || {}), ...Object.keys((FG.VFX && FG.VFX.fx) || {})];
    const used = FG.characters.flatMap(c => [c.basic, c.ultimate, c.passive, ...(c.moves || [])]).filter(a => a && a.vfx).map(a => a.vfx);
    return [...new Set([...known, ...used])].sort();
  };

  // kind: basic | move | ultimate | passive
  S.abilityFields = kind => {
    const damaging = a => !!a.damageType;
    if (kind === "passive") return [
      { key: "name", label: "Name", type: "text" },
      { key: "hook", label: "Hook", type: "select", options: () => Object.keys(FG.PASSIVES || {}), optional: true, help: "The engine handler that makes this passive work (js/engine/passives.js)." },
      { key: "energy", label: "Energy", type: "number", optional: true, help: "Energy the passive gives when it triggers (where the hook uses it)" },
      { key: "maxSpBonus", label: "Max SP bonus", type: "int", optional: true },
      { key: "counterPower", label: "Counter power", type: "number", optional: true, unit: "%" },
      { key: "scale", label: "Scales with", type: "select", options: ["atk", "matk", "def", "mdef"], optional: true },
      { key: "chance", label: "Chance", type: "number", optional: true, unit: "%" },
    ];
    return [
      { key: "name", label: "Name", type: "text" },
      { key: "vfx", label: "Animation", type: "select", options: S.vfxNames, optional: true, blank: "(automatic)" },
      { key: "target", label: "Target", type: "select", options: S.ABILITY_TARGETS, optional: true },
      kind === "move" ? { key: "cost", label: "SP cost", type: "int", min: 0, optional: true } : null,
      kind === "basic" || kind === "ultimate" ? { key: "spGain", label: "SP gained", type: "int", min: 0, optional: true } : null,
      kind === "ultimate" ? { key: "energyCost", label: "Energy cost", type: "int", min: 0, optional: true, help: "Default: FG.BATTLE.energyDefaultUlt" } : null,
      { key: "energy", label: "Energy gained", type: "number", optional: true, help: "Overrides the usual energy gain for using this ability" },
      { key: "damageType", label: "Damage", type: "select", options: [{ value: "physical", label: "Physical (ATK vs DEF)" }, { value: "magic", label: "Magic (MATK vs MDEF)" }], optional: true, blank: "None" },
      { key: "power", label: "Power", type: "number", unit: "%", optional: true, show: damaging },
      { key: "scale", label: "Scales with", type: "select", options: ["atk", "matk", "def", "mdef"], optional: true, blank: "(ATK / MATK)", show: damaging },
      { key: "element", label: "Element", type: "select", options: () => [...elements(), "None"], optional: true, blank: "(caster's own)", show: damaging },
      { key: "aoe", label: "Area shape", type: "select", options: [{ value: "split", label: "Split (power shared)" }, { value: "blast", label: "Blast (neighbours hit less)" }], optional: true, blank: "Full", show: damaging },
    ].filter(Boolean);
  };

  // ---- effects ----
  const dur = { key: "duration", label: "Duration", type: "int", min: 1, unit: "T" };
  const chance = { key: "chance", label: "Chance", type: "number", unit: "%", optional: true, help: "Leave empty to always apply" };
  const to = { key: "to", label: "Applies to", type: "select", options: [{ value: "self", label: "The caster" }, { value: "allies", label: "All allies" }], optional: true, blank: "The ability's target" };
  const buffIds = () => Object.keys(FG.NAMED_BUFFS);
  S.EFFECT_TYPES = {
    statMod: { label: "Stat change", fields: [{ key: "stat", label: "Stat", type: "select", options: stats }, { key: "value", label: "Change", type: "number", pct: true, unit: "%", help: "+20 raises, -20 lowers" }, dur, to, chance], make: () => ({ type: "statMod", stat: "atk", value: 0.2, duration: 3 }) },
    damageDealt: { label: "Damage dealt", fields: [{ key: "value", label: "Change", type: "number", pct: true, unit: "%" }, dur, { key: "element", label: "Only element", type: "select", options: elements, optional: true, blank: "(all)" }, to, chance], make: () => ({ type: "damageDealt", value: 0.2, duration: 3 }) },
    damageTaken: { label: "Damage taken", fields: [{ key: "value", label: "Change", type: "number", pct: true, unit: "%", help: "Negative = takes less" }, dur, { key: "element", label: "Only element", type: "select", options: elements, optional: true, blank: "(all)" }, to, chance], make: () => ({ type: "damageTaken", value: -0.2, duration: 3 }) },
    taunt: { label: "Taunt", fields: [dur, to], make: () => ({ type: "taunt", duration: 2 }) },
    buff: { label: "Named buff / debuff", fields: [{ key: "id", label: "Buff", type: "select", options: buffIds }, dur, to, chance], make: () => ({ type: "buff", id: buffIds()[0], duration: 2 }) },
    heal: { label: "Heal", fields: [{ key: "power", label: "Power", type: "number", unit: "%" }, { key: "scale", label: "Scales with", type: "select", options: ["matk", "atk", "def", "mdef"], optional: true, blank: "MATK" }, to], make: () => ({ type: "heal", power: 50 }) },
    shield: { label: "Shield", fields: [{ key: "power", label: "Power", type: "number", unit: "%" }, { key: "scale", label: "Scales with", type: "select", options: ["def", "atk", "matk", "mdef"], optional: true, blank: "DEF" }, dur, to], make: () => ({ type: "shield", power: 50, duration: 2 }) },
    cover: { label: "Cover (tether)", fields: [dur, { key: "all", label: "Everyone", type: "bool", optional: true }], make: () => ({ type: "cover", duration: 2 }) },
    stacks: { label: "Add stacks", fields: [{ key: "id", label: "Stack", type: "select", options: () => Object.keys(FG.STACK_TYPES) }, { key: "count", label: "Count", type: "int", min: 1 }, chance, { key: "adjacent", label: "Adjacent stacks", type: "int", optional: true }], make: () => ({ type: "stacks", id: Object.keys(FG.STACK_TYPES)[0], count: 1 }) },
    setCharge: { label: "Set own unique effect", fields: [{ key: "id", label: "Unique effect", type: "select", options: () => Object.keys(FG.CHARGE_TYPES) }, { key: "count", label: "Stacks", type: "int", min: 0 }, to], make: () => ({ type: "setCharge", id: Object.keys(FG.CHARGE_TYPES)[0], count: 1, to: "self" }) },
    releaseCharge: { label: "Release own unique stacks", fields: [{ key: "id", label: "Unique effect", type: "select", options: () => Object.keys(FG.CHARGE_TYPES) }, { key: "stack", label: "Becomes stacks of", type: "select", options: () => Object.keys(FG.STACK_TYPES) }], make: () => ({ type: "releaseCharge", id: Object.keys(FG.CHARGE_TYPES)[0], stack: Object.keys(FG.STACK_TYPES)[0] }), help: "Spends all of the caster's stacks: one stack each on the target, the rest on random enemies once it is full" },
    implant: { label: "Implant weakness", fields: [dur], make: () => ({ type: "implant", duration: 3 }) },
    extendDebuffs: { label: "Extend debuffs", fields: [{ key: "turns", label: "Extra turns", type: "int", min: 1, unit: "T" }], make: () => ({ type: "extendDebuffs", turns: 1 }) },
    batonPass: { label: "Baton Pass (turn order)", fields: [{ key: "advanceSelf", label: "Move own next turn too", type: "bool", optional: true }], make: () => ({ type: "batonPass", advanceSelf: true }) },
    summonBoost: { label: "Summon damage", fields: [{ key: "value", label: "Change", type: "number", pct: true, unit: "%" }, dur], make: () => ({ type: "summonBoost", value: 0.2, duration: 3 }) },
  };

  // ---- characters ----
  S.characterFields = () => [
    { key: "name", label: "Name", type: "text", help: "Also the character's id: renaming it keeps the portrait but changes how saves refer to it." },
    { key: "element", label: "Element", type: "select", options: elements },
    { key: "role", label: "Role", type: "select", options: Object.keys(FG.ROLES) },
    { key: "weakness", label: "Weakness", type: "select", options: () => FG.WEAKNESS_ELEMENTS, help: "Takes x1.25 damage from this element" },
    { key: "limited", label: "Limited tag", type: "bool", optional: true },
    { key: "image", label: "Portrait", type: "asset", folder: "portraits", width: "grow" },
    { key: "lore", label: "Lore", type: "long", rows: 3, optional: true },
  ];
  S.STAT_KEYS = [["hp", "HP"], ["atk", "ATK"], ["matk", "MATK"], ["def", "DEF"], ["mdef", "MDEF"], ["spd", "SPD"]];

  // ---- enemies ----
  S.enemyFields = () => [
    { key: "name", label: "Name", type: "text" },
    { key: "weaknesses", label: "Weaknesses", type: "json", rows: 2, help: 'A list of 1 to 3 elements, e.g. ["Fire","Wind"]' },
    { key: "image", label: "Image", type: "text", optional: true },
  ];
  S.enemyMoveFields = () => [
    { key: "name", label: "Name", type: "text" },
    { key: "damageType", label: "Damage", type: "select", options: ["physical", "magic"], optional: true, blank: "None" },
    { key: "power", label: "Power", type: "number", unit: "%", optional: true },
    { key: "element", label: "Element", type: "select", options: () => [...elements(), "None"], optional: true },
    { key: "target", label: "Target", type: "select", options: [{ value: "enemy", label: "One ally (of the player)" }, { value: "allEnemies", label: "The whole player team" }] },
    { key: "aoe", label: "Area shape", type: "select", options: ["split", "blast"], optional: true, blank: "Full" },
  ];
})();

// ---- animation layers (data/vfx-data.js) ----
FG.Studio = FG.Studio || {};
(() => {
  const S = FG.Studio;
  const colorOpt = { key: "color", label: "Colour", type: "color" };
  const delay = { key: "delay", label: "Starts after", type: "number", unit: "s", min: 0, optional: true, step: 0.01 };
  const SHAPES = ["circle", "soft", "square", "streak", "plus", "chev", "text", "tear"];
  const num = (key, label, extra = {}) => Object.assign({ key, label, type: "number", step: "any" }, extra);
  // type -> { label, fields, make(), span(layer) -> [start, end] seconds (for the timeline) }
  const CLASSIC = {
    ring: { label: "Ring", make: () => ({ type: "ring", r0: 10, r1: 100, life: 0.45, w0: 8, color: "$color" }),
      fields: [num("r0", "Starts at radius", { unit: "px" }), num("r1", "Grows to radius", { unit: "px" }), num("life", "Lasts", { unit: "s", min: 0.05 }), num("w0", "Thickness", { unit: "px" }), colorOpt, delay, num("alpha", "Opacity", { optional: true, min: 0, max: 1 })],
      span: L => [L.delay || 0, (L.delay || 0) + (L.life ?? 0.45)] },
    flash: { label: "Flash", make: () => ({ type: "flash", r: 100, life: 0.25, color: "#ffb22e" }),
      fields: [num("r", "Size", { unit: "px" }), num("life", "Lasts", { unit: "s", min: 0.05 }), colorOpt, delay], span: L => [L.delay || 0, (L.delay || 0) + (L.life ?? 0.25)] },
    slash: { label: "Slash", make: () => ({ type: "slash", angle: [-0.9, -0.4], len: 160, w: 9, color: "$color" }),
      fields: [{ key: "angle", label: "Angle", type: "pair", help: "Radians: 0 points right, -1.57 up. Two different numbers = random in between." }, num("len", "Length", { unit: "px" }), num("w", "Thickness", { unit: "px" }), colorOpt, num("life", "Lasts", { unit: "s", optional: true, min: 0.05 }), delay],
      span: L => [L.delay || 0, (L.delay || 0) + (L.life ?? 0.3)] },
    fang: { label: "Jaws (bite)", make: () => ({ type: "fang", up: true, size: 60, color: "#fff4e6" }),
      fields: [{ key: "up", label: "Closes from above", type: "bool", help: "Off: closes from below" }, num("size", "Size", { unit: "px" }), colorOpt, num("life", "Lasts", { unit: "s", optional: true, min: 0.05 }), delay], span: L => [L.delay || 0, (L.delay || 0) + (L.life ?? 0.4)] },
    burst: { label: "Particle burst", make: () => ({ type: "burst", n: 10, speed: [60, 200], life: [0.4, 0.8], size: [4, 8], shape: "circle", color: "$color" }),
      fields: [num("n", "How many", { min: 1 }), { key: "speed", label: "Speed", type: "pair", unit: "px/s" }, { key: "life", label: "Lifetime", type: "pair", unit: "s" }, { key: "size", label: "Size", type: "pair", unit: "px" },
        { key: "shape", label: "Shape", type: "select", options: SHAPES }, colorOpt, num("g", "Gravity", { optional: true, help: "Positive falls, negative floats up" }), num("drag", "Slow-down", { optional: true, min: 0, max: 1, help: "1 = never slows, 0.9 = slows quickly" }),
        num("alpha", "Opacity", { optional: true, min: 0, max: 1 }), { key: "add", label: "Glowing (adds light)", type: "bool", optional: true }, num("grow", "Grows by", { optional: true, help: "e.g. 1.7 = ends 1.7 times bigger" }),
        { key: "angle", label: "Aim", type: "pair", optional: true, help: "Radians. Empty = in every direction" }, num("spread", "Spread", { optional: true, help: "Width of the cone when aimed (radians)" }),
        delay, num("stagger", "Spread out over", { unit: "s", optional: true, min: 0 }), { key: "text", label: "Character", type: "text", optional: true, show: L => L.shape === "text" }],
      span: L => [L.delay || 0, (L.delay || 0) + (L.stagger || 0) + ((L.life || [0.5, 0.5])[1])] },
    sparks: { label: "Sparks", make: () => ({ type: "sparks", n: 10, color: "$color" }),
      fields: [num("n", "How many", { min: 1 }), { key: "speed", label: "Speed", type: "pair", optional: true, unit: "px/s", help: "Empty: 80 to 240" }, colorOpt], span: () => [0, 0.55] },
    cheerLines: { label: "Radiating lines", make: () => ({ type: "cheerLines", n: 12, r0: 30, r1: 120, life: 0.5, w: 5 }),
      fields: [num("n", "How many", { min: 1 }), num("r0", "Inner radius", { unit: "px" }), num("r1", "Outer radius", { unit: "px" }), num("life", "Lasts", { unit: "s", min: 0.05 }), num("w", "Thickness", { unit: "px" }), { key: "color", label: "Colour", type: "color", optional: true, element: false }, delay],
      span: L => [L.delay || 0, (L.delay || 0) + (L.life ?? 0.5)] },
    stars: { label: "Stars", make: () => ({ type: "stars", n: 6, speed: [60, 190], size: [12, 20] }),
      fields: [num("n", "How many", { min: 1 }), { key: "speed", label: "Speed", type: "pair", optional: true }, { key: "life", label: "Lifetime", type: "pair", optional: true, unit: "s" }, { key: "size", label: "Size", type: "pair", optional: true, unit: "px" }, num("g", "Gravity", { optional: true }),
        delay, num("stagger", "Spread out over", { unit: "s", optional: true, min: 0 }), num("angle", "Aim", { optional: true, help: "Radians" }), num("spread", "Spread", { optional: true })],
      span: L => [L.delay || 0, (L.delay || 0) + (L.n ?? 6) * (L.stagger ?? 0.1) + ((L.life || [0.6, 1.1])[1])] },
    sparkles: { label: "Sparkles", make: () => ({ type: "sparkles", n: 8 }),
      fields: [num("n", "How many", { min: 1 }), { key: "speed", label: "Speed", type: "pair", optional: true }, delay], span: L => [L.delay || 0, (L.delay || 0) + (L.n ?? 6) * 0.12 + 0.8] },
    cheer: { label: "Cheer (combo)", make: () => ({ type: "cheer", big: 1 }),
      fields: [num("big", "Size", { help: "1 = normal, 0.8 = small" }), delay], span: L => [L.delay || 0, (L.delay || 0) + 0.85] },
    rise: { label: "Rising marks", make: () => ({ type: "rise", n: 8, shape: "chev", color: "#8de7ff" }),
      fields: [num("n", "How many", { min: 1 }), { key: "shape", label: "Shape", type: "select", options: ["plus", "chev", "circle", "square"] }, colorOpt], span: () => [0, 1.65] },
    projectile: { label: "Thrown object", make: () => ({ type: "projectile", shape: "orb", color: "$color", life: 0.4, arc: 80 }),
      fields: [{ key: "shape", label: "Object", type: "select", options: ["orb", "cheese", "can", "baton"] }, colorOpt, num("life", "Flight time", { unit: "s", min: 0.05 }), num("arc", "Arc height", { unit: "px" }), delay],
      span: L => [L.delay || 0, (L.delay || 0) + (L.life ?? 0.4)] },
    glitch: { label: "Glitch", make: () => ({ type: "glitch", color: "$color" }), fields: [colorOpt], span: () => [0, 0.6] },
  };
  const fx = { key: "img", label: "Picture", type: "asset", folder: "fx", help: "A picture or a sprite sheet (frames side by side / in a grid) from the Assets tab, “Effect art”" };
  const trackHelp = "Curves over time: drag the dots in the keyframe boxes below";
  S.EASES = [["linear", "Straight"], ["in", "Slow start"], ["out", "Slow end"], ["inOut", "Slow both"], ["back", "Overshoot"], ["bounce", "Bounce"], ["step", "Jump"]];
  // which properties can be keyframed, with the value range their curve boxes show
  S.VFX_TRACKS = {
    x: { label: "Move right", unit: "px", def: 0, range: [-150, 150] }, y: { label: "Move down", unit: "px", def: 0, range: [-150, 150] },
    scale: { label: "Scale", unit: "×", def: 1, range: [0, 2] }, alpha: { label: "Opacity", unit: "", def: 1, range: [0, 1] }, rot: { label: "Rotation", unit: "°", def: 0, range: [-360, 360] },
    p: { label: "Travel caster → target", unit: "0 to 1", def: 0, range: [0, 1], needsBoth: true },
  };
  const lifeF = (d) => num("life", "Lasts", { unit: "s", min: 0.05, help: d });
  const SHAPE2 = ["circle", "ring", "rect", "line", "star", "diamond", "heart", "soft", "text"];
  const actorSpan = L => [L.delay || 0, (L.delay || 0) + (L.life ?? 0.6)];
  const KEYS = (x = 0.6, ys) => ({ alpha: [[0, 0], [0.06, 1, "out"], [x - 0.15, 1], [x, 0, "in"]], scale: [[0, 0.6], [x, 1.2, "out"]], ...(ys || {}) });
  Object.assign(S.VFX_LAYERS = {}, {
    sprite: { label: "★ Picture / frame animation", tracks: true, make: () => ({ type: "sprite", img: "", frames: 1, cols: 1, fps: 12, anim: "loop", size: 96, life: 0.6, add: false, keys: KEYS(0.6) }),
      fields: [fx, num("size", "Width on screen", { unit: "px", min: 4 }), lifeF(),
        num("frames", "Frames in the sheet", { min: 1, help: "1 = a single picture" }), num("cols", "Frames per row", { min: 1, help: "A sheet laid out in one row: same as the frame count" }), num("fps", "Frames per second", { min: 1 }),
        { key: "anim", label: "Plays", type: "select", options: [{ value: "loop", label: "Over and over" }, { value: "once", label: "Once, then holds the last frame" }, { value: "fit", label: "Once, spread over its lifetime" }] },
        { key: "add", label: "Glowing (adds light)", type: "bool", optional: true }, { key: "flip", label: "Mirrored", type: "bool", optional: true },
        num("rot0", "Starting angle", { unit: "°", optional: true }), num("alpha", "Overall opacity", { optional: true, min: 0, max: 1, step: 0.05 }), delay],
      span: actorSpan },
    shape: { label: "★ Drawn shape / text", tracks: true, make: () => ({ type: "shape", shape: "star", size: 40, life: 0.6, color: "$color", keys: KEYS(0.6) }),
      fields: [{ key: "shape", label: "Shape", type: "select", options: SHAPE2 }, num("size", "Size", { unit: "px", min: 2 }), lifeF(), colorOpt, { key: "color2", label: "Fades to colour", type: "color", optional: true },
        { key: "text", label: "Text or emoji", type: "text", optional: true, show: L => L.shape === "text" }, { key: "outline", label: "Text outline", type: "color", optional: true, show: L => L.shape === "text" },
        num("lineW", "Line thickness", { unit: "px", optional: true, min: 1 }), num("glow", "Glow", { unit: "px", optional: true, min: 0 }), { key: "add", label: "Glowing (adds light)", type: "bool", optional: true },
        num("rot0", "Starting angle", { unit: "°", optional: true }), num("alpha", "Overall opacity", { optional: true, min: 0, max: 1, step: 0.05 }), delay],
      span: actorSpan },
    emitter: { label: "★ Particle emitter", make: () => ({ type: "emitter", n: 24, over: 0.2, shape: "soft", color: "$color", color2: "#ffffff", size0: [14, 22], size1: 0, alpha0: 1, alpha1: 0, speed: [60, 200], life: [0.4, 0.8], dir: [0, 360], gravity: 0, drag: 0.94, add: true }),
      fields: [num("n", "How many", { min: 1 }), num("over", "Spread out over", { unit: "s", optional: true, min: 0, help: "0 = all at once" }), { key: "shape", label: "Shape", type: "select", options: [...SHAPE2.filter(x => x !== "line"), "streak", "image"] },
        { key: "img", label: "Picture (for “image”)", type: "asset", folder: "fx", optional: true, show: L => L.shape === "image" }, colorOpt, { key: "color2", label: "Ends as colour", type: "color", optional: true },
        { key: "size0", label: "Size at the start", type: "pair", unit: "px" }, { key: "size1", label: "Size at the end", type: "pair", unit: "px" }, num("alpha0", "Opacity at the start", { min: 0, max: 1, step: 0.05 }), num("alpha1", "Opacity at the end", { min: 0, max: 1, step: 0.05 }),
        { key: "speed", label: "Speed", type: "pair", unit: "px/s" }, { key: "life", label: "Lifetime", type: "pair", unit: "s" }, { key: "dir", label: "Direction", type: "pair", unit: "°", help: "0 = right, 90 = down, -90 = up; two different numbers = any direction in between (0 to 360 = all around)" },
        num("radius", "Starts spread over radius", { unit: "px", optional: true, min: 0 }), num("gravity", "Gravity", { optional: true, help: "Positive falls, negative floats up" }), num("drag", "Slows down", { optional: true, min: 0.5, max: 1, step: 0.01, help: "1 = never, 0.9 = quickly" }),
        num("spin", "Spin", { unit: "°/s", optional: true }), { key: "add", label: "Glowing (adds light)", type: "bool", optional: true }, delay],
      span: L => [L.delay || 0, (L.delay || 0) + (L.over || 0) + ((Array.isArray(L.life) ? L.life[1] : L.life) || 0.8)] },
    blade: { label: "★ Water blade (thin sharp cuts)", make: () => ({ type: "blade", r: 105, a0: -160, a1: -20, thick: 14, claws: 1, life: 0.28, color: "$color" }),
      fields: [{ key: "kind", label: "Shape", type: "select", options: [{ value: "arc", label: "Arc (a swing)" }, { value: "line", label: "Line (a thrown needle or a straight cut)" }], optional: true, blank: "Arc" },
        num("r", "Arc radius", { unit: "px", optional: true, show: L => L.kind !== "line" }), num("a0", "Starts at angle", { unit: "°", optional: true, show: L => L.kind !== "line" }), num("a1", "Sweeps to angle", { unit: "°", optional: true, show: L => L.kind !== "line" }),
        num("squash", "Squash (height)", { optional: true, min: 0.2, max: 1.5, step: 0.05, show: L => L.kind !== "line" }), num("tilt", "Tilt", { unit: "°", optional: true, show: L => L.kind !== "line" }),
        { key: "aim", label: "Fly from the caster to the target", type: "bool", optional: true, show: L => L.kind === "line" }, num("dir", "Direction", { unit: "°", optional: true, show: L => L.kind === "line" && !L.aim }), num("len", "Length", { unit: "px", optional: true, show: L => L.kind === "line" && !L.aim }),
        num("thick", "Thickest point", { unit: "px", help: "Keep it small for sharp, claw-like cuts" }), num("claws", "Parallel claw strokes", { min: 1, max: 5, optional: true }), num("gap", "Gap between strokes", { unit: "px", optional: true }), num("drops", "Flung droplets", { optional: true, min: 0 }),
        colorOpt, { key: "color2", label: "Lit side colour", type: "color", optional: true }, num("grow", "Grow phase", { optional: true, min: 0.1, max: 1, step: 0.05, help: "Share of its life spent drawing out" }), lifeF(), delay],
      span: L => [L.delay || 0, (L.delay || 0) + (L.life ?? 0.3)] },
    wave: { label: "★ Water wave (illustrated crescent with tongues)", make: () => ({ type: "wave", r: 120, a0: 160, a1: 20, thick: 30, tongues: 6, under: 2, drops: 6, life: 0.4, color: "$color" }),
      fields: [{ key: "kind", label: "Shape", type: "select", options: [{ value: "arc", label: "Arc (a sweeping crescent)" }, { value: "line", label: "Line (a thrust or a thrown spear)" }], optional: true, blank: "Arc" },
        num("r", "Arc radius", { unit: "px", optional: true, show: L => L.kind !== "line" }), num("a0", "Starts at angle", { unit: "°", optional: true, show: L => L.kind !== "line", help: "0 = right, 90 = down. 160 to 20 sweeps a smile left to right" }), num("a1", "Sweeps to angle", { unit: "°", optional: true, show: L => L.kind !== "line", help: "More than 360° apart makes a whirl" }),
        { key: "aim", label: "Fly from the caster to the target", type: "bool", optional: true, show: L => L.kind === "line" }, num("dir", "Direction", { unit: "°", optional: true, show: L => L.kind === "line" && !L.aim }), num("len", "Length", { unit: "px", optional: true, show: L => L.kind === "line" && !L.aim }),
        num("back", "Share behind the target", { optional: true, min: 0, max: 1, step: 0.05, show: L => L.kind === "line" && !L.aim }), num("bend", "Bend", { unit: "px", optional: true, show: L => L.kind === "line" }),
        num("squash", "Squash (height)", { optional: true, min: 0.2, max: 1.5, step: 0.05 }), num("tilt", "Tilt", { unit: "°", optional: true }), { key: "flip", label: "Crest on the other side", type: "bool", optional: true },
        num("thick", "Thickest point", { unit: "px" }), num("peak", "Where it is thickest", { optional: true, min: 0.3, max: 0.95, step: 0.05, help: "0.7 = near the head" }), num("thin", "Thins as it goes", { optional: true, min: 0, max: 1, step: 0.05 }),
        num("tongues", "Crest tongues", { optional: true, min: 0, help: "Flame-like licks trailing off the pale side" }), num("under", "Belly tongues", { optional: true, min: 0 }), num("tlen", "Tongue length", { optional: true, min: 0.2, step: 0.1, help: "× the thickness" }), num("tw", "Tongue width", { optional: true, min: 0.3, step: 0.1 }),
        num("drops", "Flung droplets", { optional: true, min: 0 }), num("dropSize", "Droplet size", { optional: true, min: 0.3, step: 0.1 }),
        colorOpt, { key: "color2", label: "Crest colour", type: "color", optional: true }, { key: "color3", label: "Belly colour", type: "color", optional: true, element: false },
        num("grow", "Sweep phase", { optional: true, min: 0.1, max: 1, step: 0.05, help: "Share of its life the head spends travelling" }), num("hold", "Tail waits", { optional: true, min: 0, max: 0.9, step: 0.05 }), lifeF(), delay],
      span: L => [L.delay || 0, (L.delay || 0) + (L.life ?? 0.4) + 0.25] },
    eyeMark: { label: "★ Eye mark (lock-on sigil)", make: () => ({ type: "eyeMark", size: 170, life: 1, color: "$color" }), fields: [num("size", "Size", { unit: "px" }), colorOpt, lifeF(), delay], span: L => [L.delay || 0, (L.delay || 0) + (L.life ?? 1)] },
    liquid: { label: "★ Liquid: gooey water", make: () => ({ type: "liquid", mode: "splash", n: 24, size: [6, 14], life: 0.7, color: "$color" }),
      fields: [{ key: "mode", label: "Kind", type: "select", options: [{ value: "splash", label: "Splash (fountain)" }, { value: "wave", label: "Wave (sweeping crest)" }, { value: "burst", label: "Burst (splat with arms)" }, { value: "jet", label: "Jet (stream)" }] },
        num("n", "Amount of water", { min: 4, help: "More blobs = a bigger, thicker body" }), { key: "size", label: "Blob size", type: "pair", unit: "px", optional: true }, colorOpt, { key: "color2", label: "Lit side colour", type: "color", optional: true }, { key: "color3", label: "Shadow side colour", type: "color", optional: true, element: false },
        num("r", "Radius", { unit: "px", optional: true, help: "Splash: width of the base. Wave: radius of the arc." }), num("thick", "Wave thickness", { unit: "px", optional: true, show: L => L.mode === "wave" }),
        num("a0", "Wave starts at angle", { unit: "°", optional: true, show: L => L.mode === "wave" }), num("a1", "Wave sweeps to angle", { unit: "°", optional: true, show: L => L.mode === "wave" }), num("sweep", "Wave sweep time", { unit: "s", optional: true, show: L => L.mode === "wave" }),
        num("arms", "Arms", { optional: true, show: L => L.mode === "burst" }), { key: "speed", label: "Speed", type: "pair", unit: "px/s", optional: true }, num("spread", "Spread", { unit: "°", optional: true }), num("dir", "Direction", { unit: "°", optional: true, help: "-90 = up" }),
        num("g", "Gravity", { optional: true }), num("squash", "Squash (height)", { optional: true, min: 0.2, max: 1.5, step: 0.05 }), num("shade", "Shading width", { optional: true, min: 2, help: "Thickness of the light and shadow bands" }), num("box", "Drawing area", { unit: "px", optional: true, help: "Half-size of the square the water is drawn in; raise it for huge effects" }), lifeF(), delay],
      span: L => [L.delay || 0, (L.delay || 0) + (L.life ?? 0.7)] },
    swoosh: { label: "★ Cel: sweeping crescent", make: () => ({ type: "swoosh", r: 100, thick: 30, a0: -150, a1: -30, color: "$color", life: 0.28 }),
      fields: [num("r", "Arc radius", { unit: "px" }), num("thick", "Thickest point", { unit: "px" }), num("a0", "Starts at angle", { unit: "°", help: "0 = right, 90 = down, -90 = up. The arc is drawn around the layer's position (use Shift to move the centre)." }), num("a1", "Sweeps to angle", { unit: "°", help: "More than 360° apart makes a spin" }),
        colorOpt, { key: "color2", label: "Light side colour", type: "color", optional: true }, { key: "ink", label: "Outline colour", type: "color", optional: true, element: false },
        num("squash", "Squash (height)", { optional: true, min: 0.2, max: 1.5, step: 0.05, help: "0.7 = a flatter, perspective ellipse" }), num("tilt", "Tilt", { unit: "°", optional: true }), lifeF(), delay],
      span: L => [L.delay || 0, (L.delay || 0) + (L.life ?? 0.28)] },
    crown: { label: "★ Cel: splash crown", make: () => ({ type: "crown", n: 7, h: 70, w: 22, r: 34, color: "$color", life: 0.55 }),
      fields: [num("n", "Spikes", { min: 3 }), num("h", "Height", { unit: "px" }), num("w", "Spike width", { unit: "px" }), num("r", "Ring radius", { unit: "px" }), num("spread", "Fan width", { unit: "°", optional: true }), colorOpt, { key: "color2", label: "Light side colour", type: "color", optional: true }, lifeF(), delay],
      span: L => [L.delay || 0, (L.delay || 0) + (L.life ?? 0.55)] },
    ripple: { label: "★ Cel: ground ripple", make: () => ({ type: "ripple", r0: 10, r1: 110, w: 12, color: "$color", life: 0.5 }),
      fields: [num("r0", "Starts at radius", { unit: "px" }), num("r1", "Grows to radius", { unit: "px" }), num("w", "Thickness", { unit: "px" }), num("squash", "Squash (height)", { optional: true, min: 0.1, max: 1, step: 0.05 }), colorOpt, lifeF(), delay],
      span: L => [L.delay || 0, (L.delay || 0) + (L.life ?? 0.5)] },
    speedlines: { label: "★ Cel: speed lines", make: () => ({ type: "speedlines", n: 12, r0: 30, r1: 150, w: 7, life: 0.28, color: "#ffffff" }),
      fields: [num("n", "How many", { min: 2 }), num("r0", "Inner radius", { unit: "px" }), num("r1", "Outer radius", { unit: "px" }), num("w", "Thickness", { unit: "px" }), { key: "dir", label: "Stream direction", type: "number", unit: "°", optional: true, help: "Empty = radiating outward. Set an angle for parallel lines streaming that way." }, colorOpt, lifeF(), delay],
      span: L => [L.delay || 0, (L.delay || 0) + (L.life ?? 0.28)] },
    hitstop: { label: "★ Hit-stop (freeze frames)", make: () => ({ type: "hitstop", ms: 70 }), fields: [num("ms", "Freezes for", { unit: "ms", min: 10 }), delay], span: L => [L.delay || 0, (L.delay || 0) + (L.ms || 70) / 1000] },
    punch: { label: "★ Zoom punch", make: () => ({ type: "punch", amp: 0.03, life: 0.22 }), fields: [num("amp", "Zoom amount", { step: 0.005, help: "0.03 = 3% bigger at the peak" }), lifeF(), delay], span: actorSpan },
    shake: { label: "★ Screen shake", make: () => ({ type: "shake", amp: 8, life: 0.3 }), fields: [num("amp", "Strength", { unit: "px", min: 0 }), lifeF(), delay], span: actorSpan },
    tint: { label: "★ Screen flash / tint", make: () => ({ type: "tint", color: "#ffffff", alpha: 0.35, life: 0.4 }), fields: [colorOpt, num("alpha", "Strongest at", { min: 0, max: 1, step: 0.05 }), lifeF("Fades in and out"), delay], span: actorSpan },
    sound: { label: "★ Play a sound", make: () => ({ type: "sound", name: "hitPhys" }), fields: [{ key: "name", label: "Sound", type: "select", options: () => Object.keys(FG.AUDIO.sfx) }, delay], span: L => [L.delay || 0, (L.delay || 0) + 0.15] },
  });
  Object.assign(S.VFX_LAYERS, CLASSIC);
  S.LAYER_PLACE = [
    { key: "at", label: "Placed on", type: "select", options: [{ value: "target", label: "The target" }, { value: "caster", label: "The caster" }, { value: "row", label: "The middle of the whole enemy row (area attacks)" }], optional: true, blank: "The target" },
    { key: "ox", label: "Shift right", type: "number", unit: "px", optional: true, step: "any" }, { key: "oy", label: "Shift down", type: "number", unit: "px", optional: true, step: "any" },
    { key: "once", label: "Once per area attack", type: "bool", optional: true, help: "Area attacks hit several enemies and play the hit look on each; tick this for a wide effect that should only play once" },
    { key: "oyf", label: "Shift down", type: "number", unit: "× card height", optional: true, step: "any", help: "0.2 = a fifth of the card's height lower" },
  ];
  // Which abilities use an animation name
  S.vfxUsers = name => FG.characters.flatMap(c => [["Basic", c.basic], ["Ultimate", c.ultimate], ...(c.moves || []).map(m => ["Move", m]), ["Passive", c.passive]].filter(([, a]) => a && a.vfx === name).map(([k, a]) => `${c.name}: ${a.name}`));
})();

// ---- sound layers and instruments (data/audio-data.js) ----
(() => {
  const S = FG.Studio;
  const wave = { key: "wave", label: "Wave", type: "select", options: ["sine", "triangle", "square", "sawtooth"], optional: true, blank: "(square)" };
  const at = { key: "at", label: "Starts after", type: "number", unit: "s", min: 0, optional: true, step: 0.01 };
  const n = (key, label, extra = {}) => Object.assign({ key, label, type: "number", step: "any" }, extra);
  S.SFX_LAYERS = {
    tone: { label: "Tone", make: () => ({ type: "tone", f: 440, len: 0.15, vol: 0.3, wave: "triangle" }),
      fields: [n("f", "Pitch", { unit: "Hz", optional: true, help: "e.g. 440 = A. Use this or the note below." }), n("note", "or note", { unit: "MIDI", optional: true, help: "60 = middle C" }), n("to", "Slides to", { unit: "Hz", optional: true }),
        n("len", "Lasts", { unit: "s", min: 0.01 }), n("vol", "Loudness", { min: 0, max: 1.5 }), wave, n("attack", "Fade-in", { unit: "s", optional: true, min: 0 }), at],
      span: L => [L.at || 0, (L.at || 0) + (L.len || 0.1)] },
    noise: { label: "Noise (hits, hiss, blasts)", make: () => ({ type: "noise", len: 0.1, vol: 0.3, freq: 2000, q: 0.8, filter: "bandpass" }),
      fields: [n("len", "Lasts", { unit: "s", min: 0.01 }), n("vol", "Loudness", { min: 0, max: 1.5 }), n("freq", "Filter pitch", { unit: "Hz", optional: true, help: "Low = rumble, high = hiss" }), n("q", "Sharpness", { optional: true, min: 0.1 }),
        { key: "filter", label: "Filter", type: "select", options: ["bandpass", "highpass", "lowpass"], optional: true, blank: "(bandpass)" }, n("sweep", "Filter slides to", { unit: "Hz", optional: true }),
        n("attack", "Swells in over", { unit: "s", optional: true, min: 0, help: "A whoosh or a rising rumble instead of a hit" }), n("lfo", "Wobble speed", { unit: "Hz", optional: true, min: 0, help: "The filter wobbles: gurgles (8 to 20), rumbles (3 to 6)" }),
        n("lfoDepth", "Wobble depth", { unit: "Hz", optional: true, min: 0, show: L => !!L.lfo }), at],
      span: L => [L.at || 0, (L.at || 0) + (L.len || 0.1)] },
    note: { label: "Instrument (timpani, brass, strings, harp …)", title: L => `${(S.instrumentDef(L.inst || "bell").label || L.inst).replace(/ \(.*\)$/, "")}${[].concat(L.notes ?? L.note ?? []).length > 1 ? (L.gap ? " (run)" : " (chord)") : ""}`, make: () => ({ type: "note", inst: "timpani", notes: [43], len: 0.5, vol: 0.4 }),
      fields: [{ key: "inst", label: "Instrument", type: "select", options: () => S.instruments().map(i => ({ value: i.id, label: i.label })) },
        { key: "notes", label: "Notes (MIDI)", type: "numlist", help: "Several = a chord (or a strum / glissando with a gap). 60 = middle C; low notes hit harder" },
        n("gap", "Gap between notes", { unit: "s", optional: true, min: 0, help: "Empty: all together (a chord)" }), n("len", "Each lasts", { unit: "s", optional: true, min: 0.01 }), n("vol", "Loudness", { min: 0, max: 1.5 }), at],
      span: L => { const k = [].concat(L.notes ?? L.note ?? 60).length, ring = ["gong", "crash", "harp", "glock", "bell"].includes(L.inst) ? 1.2 : ["timpani", "taiko", "tom"].includes(L.inst) ? 0.6 : 0; return [L.at || 0, (L.at || 0) + (k - 1) * (L.gap || 0) + Math.max(ring, L.len || 0.4)]; } },
    fm: { label: "FM bell (chimes, magic, metal)", make: () => ({ type: "fm", note: 84, ratio: 3.5, index: 4, len: 0.6, vol: 0.25 }),
      fields: [n("f", "Pitch", { unit: "Hz", optional: true }), n("note", "or note", { unit: "MIDI", optional: true }), n("ratio", "Metal colour", { optional: true, min: 0.1, help: "2 = warm, 3.5 / 1.41 = bell, 7.1 = clangy" }),
        n("index", "Brightness", { optional: true, min: 0, help: "How metallic it starts (0 = a pure sine)" }), n("bright", "Brightness fades over", { optional: true, min: 0.01, max: 1, help: "Part of the length (default 0.35)" }),
        n("to", "Slides to", { unit: "Hz", optional: true }), n("len", "Lasts", { unit: "s", min: 0.01 }), n("vol", "Loudness", { min: 0, max: 1.5 }), n("attack", "Fade-in", { unit: "s", optional: true, min: 0 }), at],
      span: L => [L.at || 0, (L.at || 0) + (L.len || 0.4)] },
    bubbles: { label: "Bubbles (water bloops)", make: () => ({ type: "bubbles", n: 6, spread: 0.3, lo: 500, hi: 1400, vol: 0.2 }),
      fields: [n("n", "How many", { min: 1, max: 40 }), n("spread", "Spread over", { unit: "s", min: 0 }), n("lo", "Lowest", { unit: "Hz" }), n("hi", "Highest", { unit: "Hz" }),
        n("rise", "Each rises", { optional: true, min: 0.5, help: "Pitch jump of one bloop (default 1.9×)" }), n("len", "Each lasts", { unit: "s", optional: true, min: 0.01 }), n("vol", "Loudness", { min: 0, max: 1.5 }),
        n("fade", "Later ones quieter", { optional: true, min: 0, max: 1 }), at],
      span: L => [L.at || 0, (L.at || 0) + (L.spread ?? 0.3) + (L.len || 0.07)] },
    run: { label: "Run of notes", make: () => ({ type: "run", notes: [72, 76, 79, 84], gap: 0.07, len: 0.2, vol: 0.3, wave: "triangle" }),
      fields: [{ key: "notes", label: "Notes (MIDI)", type: "numlist", help: "60 = middle C; 72 = the C above" }, n("gap", "Gap between notes", { unit: "s", min: 0.01 }), n("len", "Each lasts", { unit: "s", optional: true, min: 0.01 }), n("vol", "Loudness", { min: 0, max: 1.5 }), wave, at],
      span: L => [L.at || 0, (L.at || 0) + Math.max(0, (L.notes || []).length - 1) * (L.gap || 0.1) + (L.len || 0.16)] },
    play: { label: "Play another sound", make: () => ({ type: "play", name: "click" }),
      fields: [{ key: "name", label: "Sound", type: "select", options: () => Object.keys(FG.AUDIO.sfx) }, Object.assign({}, at, { help: "Empty: right away" })], span: L => [L.at || 0, (L.at || 0) + 0.15] },
    squeak: { label: "Rat squeak", make: () => ({ type: "squeak", n: 2, f: 1500, up: 1.67, vol: 0.3 }),
      fields: [n("n", "Chirps", { optional: true, min: 1, max: 12, help: "Default 2" }), n("f", "Starts at", { unit: "Hz", optional: true, help: "Default 1500" }),
        n("up", "Each chirp slides", { optional: true, min: 0.2, help: "End ÷ start pitch: 1.67 rises (default), below 1 falls (a scared “eek”)" }), n("step", "Next chirp pitch", { optional: true, min: 0.3, help: "× per chirp (default 1.2: climbing)" }),
        n("gap", "Gap between chirps", { unit: "s", optional: true, min: 0.01 }), n("len", "Each lasts", { unit: "s", optional: true, min: 0.02 }), n("wob", "Trill speed", { unit: "Hz", optional: true, min: 0 }), n("vol", "Loudness", { optional: true, min: 0, max: 1.5 }), at],
      span: L => [L.at || 0, (L.at || 0) + ((L.n ?? 2) - 1) * (L.gap ?? 0.1) + (L.len ?? 0.09)] },
    squeakSwarm: { label: "Rat swarm (many squeaks)", make: () => ({ type: "squeakSwarm", n: 26, spread: 1.9, vol: 0.2 }),
      fields: [n("n", "How many", { optional: true, min: 1, max: 80 }), n("spread", "Spread over", { unit: "s", optional: true, min: 0.05 }), n("lo", "Lowest", { unit: "Hz", optional: true }), n("hi", "Highest", { unit: "Hz", optional: true }),
        n("up", "Each slides", { optional: true, min: 0.2, help: "End ÷ start pitch (default 1.5 to 2.1)" }), n("vol", "Loudness", { optional: true, min: 0, max: 1.5 }), n("fade", "Later ones quieter", { optional: true, min: 0, max: 1 }), at],
      span: L => [L.at || 0, (L.at || 0) + (L.spread ?? 1.9) + 0.1] },
    thump: { label: "Thump (the punch of an impact)", make: () => ({ type: "thump", f: 160, to: 45, drop: 0.045, len: 0.25, vol: 0.8, drive: 0.4 }),
      fields: [n("f", "Starts at", { unit: "Hz", optional: true, help: "Default 150. Higher = snappier, lower = heavier" }), n("to", "Drops to", { unit: "Hz", optional: true, help: "Default 45: the low ring after the punch" }),
        n("drop", "Drop takes", { unit: "s", optional: true, min: 0.005, help: "Default 0.045: shorter = tighter punch" }), n("len", "Lasts", { unit: "s", optional: true, min: 0.02 }), n("vol", "Loudness", { optional: true, min: 0, max: 1.5 }), at],
      span: L => [L.at || 0, (L.at || 0) + (L.len ?? 0.25)] },
    crackle: { label: "Crackle (fire, debris, sparks)", make: () => ({ type: "crackle", n: 8, spread: 0.25, freq: 3000, vol: 0.25 }),
      fields: [n("n", "How many", { optional: true, min: 1, max: 60 }), n("spread", "Spread over", { unit: "s", optional: true, min: 0 }), n("freq", "Pitch", { unit: "Hz", optional: true, help: "Low = pebbles, high = sparks" }),
        n("q", "Sharpness", { optional: true, min: 0.1 }), { key: "filter", label: "Filter", type: "select", options: ["bandpass", "highpass", "lowpass"], optional: true, blank: "(bandpass)" },
        n("len", "Each lasts", { unit: "s", optional: true, min: 0.003 }), n("vol", "Loudness", { optional: true, min: 0, max: 1.5 }), n("fade", "Later ones quieter", { optional: true, min: 0, max: 1 }), at],
      span: L => [L.at || 0, (L.at || 0) + (L.spread ?? 0.2) + 0.02] },
  };
  // every synth layer can be driven (saturated): grit and punch
  for (const k of ["tone", "noise", "fm", "bubbles", "run", "thump", "crackle"]) if (S.SFX_LAYERS[k]) {
    const f = S.SFX_LAYERS[k].fields, i = f.indexOf(at);
    f.splice(i < 0 ? f.length : i, 0, n("drive", "Drive (grit)", { optional: true, min: 0, max: 1, help: "Saturation: 0.3 warm, 0.6 crunchy, 1 fuzzy. Gives hits their punch" }));
  }
  S.INSTRUMENTS = [
    { id: "piano", label: "Piano", pitched: true },
    { id: "banjo", label: "Banjo", pitched: true }, { id: "guitar", label: "Acoustic guitar", pitched: true }, { id: "mandolin", label: "Mandolin", pitched: true }, { id: "harp", label: "Harp", pitched: true },
    { id: "harpsichord", label: "Harpsichord", pitched: true }, { id: "kalimba", label: "Kalimba (thumb piano)", pitched: true }, { id: "organ", label: "Organ (church, tavern)", pitched: true },
    { id: "fiddle", label: "Fiddle (violin)", pitched: true }, { id: "accordion", label: "Accordion", pitched: true }, { id: "harmonica", label: "Harmonica", pitched: true },
    { id: "whistle", label: "Tin whistle", pitched: true }, { id: "recorder", label: "Recorder", pitched: true }, { id: "ocarina", label: "Ocarina", pitched: true }, { id: "panflute", label: "Pan flute", pitched: true },
    { id: "clarinet", label: "Clarinet", pitched: true }, { id: "oboe", label: "Oboe (shawm)", pitched: true }, { id: "bagpipes", label: "Bagpipes", pitched: true },
    { id: "taiko", label: "Taiko (huge drum)", pitched: true }, { id: "gong", label: "Gong", pitched: true }, { id: "glock", label: "Glockenspiel (celesta)", pitched: true },
    { id: "choir", label: "Choir (aah)", pitched: true }, { id: "orchhit", label: "Orchestra hit", pitched: true },
    { id: "horn", label: "French horn", pitched: true }, { id: "trumpet", label: "Trumpet", pitched: true }, { id: "tuba", label: "Tuba", pitched: true },
     { id: "softpiano", label: "Soft piano (gentle, with echo)", pitched: true },
    { id: "pluck", label: "Pluck (harp, lute)", pitched: true }, { id: "flute", label: "Flute", pitched: true }, { id: "bell", label: "Bell (music box)", pitched: true }, { id: "strings", label: "Strings (pad)", pitched: true },
    { id: "brass", label: "Brass (lead)", pitched: true }, { id: "bass", label: "Bass", pitched: true },
    { id: "kick", label: "Kick drum" }, { id: "snare", label: "Snare" }, { id: "hat", label: "Hi-hat" }, { id: "crash", label: "Crash cymbal" }, { id: "shaker", label: "Shaker" }, { id: "tambourine", label: "Tambourine" }, { id: "clap", label: "Hand clap" }, { id: "cowbell", label: "Cowbell" },
    { id: "timpani", label: "Timpani", tuned: true }, { id: "tom", label: "Tom", tuned: true }];
  // every instrument a track can use: the built-in ones, the drum kit (note per drum), and the ones made in the Audio tab
  S.instruments = () => [...S.INSTRUMENTS, { id: "drums", label: "Drum kit (a drum per row)", drums: true },
    ...Object.entries((FG.AUDIO && FG.AUDIO.instruments) || {}).map(([id, d]) => ({ id, label: `${d.name || id} (yours)`, pitched: true, custom: true }))];
  S.instrumentDef = id => S.instruments().find(i => i.id === id) || { id, label: id };
})();
