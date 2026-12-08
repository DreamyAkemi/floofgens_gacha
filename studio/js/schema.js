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
    const known = Object.keys((FG.VFX && FG.VFX.fx) || {});   // the VFX library (VFX Studio)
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
      { key: "approach", label: "Approach", type: "select", options: [{ value: "melee", label: "Melee (steps up to the target)" }, { value: "slam", label: "Slam (rams into the target)" }, { value: "ranged", label: "Ranged (stays home)" }], optional: true, blank: "(Physical: melee, else ranged)", help: "How the portrait moves before the effect plays. Used by hooks that attack (counters, follow-ups)" },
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
      { key: "implantedPower", label: "Power vs implanted", type: "number", unit: "%", optional: true, show: damaging, help: "Used instead of Power when the target carries an implanted [Weakness] (Mlem)" },
      { key: "scale", label: "Scales with", type: "select", options: ["atk", "matk", "def", "mdef"], optional: true, blank: "(ATK / MATK)", show: damaging },
      { key: "element", label: "Element", type: "select", options: () => [...elements(), "None"], optional: true, blank: "(caster's own)", show: damaging },
      { key: "aoe", label: "Area shape", type: "select", options: [{ value: "split", label: "Split (power shared)" }, { value: "blast", label: "Blast (neighbours hit less)" }], optional: true, blank: "Full", show: damaging },
      { key: "approach", label: "Approach", type: "select", options: [{ value: "melee", label: "Melee (steps up to the target)" }, { value: "slam", label: "Slam (rams into the target)" }, { value: "ranged", label: "Ranged (stays home)" }], optional: true, blank: "(Physical: melee, else ranged)", help: "How the portrait moves before the effect plays", show: damaging },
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
    damageTaken: { label: "Damage taken", fields: [{ key: "value", label: "Change", type: "number", pct: true, unit: "%", help: "Vulnerability: +20 takes more. For less damage use DMG Res" }, dur, { key: "element", label: "Only element", type: "select", options: elements, optional: true, blank: "(all)" }, to, chance], make: () => ({ type: "damageTaken", value: 0.2, duration: 3 }) },
    dmgReduction: { label: "DMG Res (damage reduction)", fields: [{ key: "value", label: "Reduction", type: "number", pct: true, unit: "%", help: "+20 takes 20% less damage" }, dur, to, chance], make: () => ({ type: "dmgReduction", value: 0.2, duration: 3 }) },
    taunt: { label: "Taunt", fields: [dur, to], make: () => ({ type: "taunt", duration: 2 }) },
    buff: { label: "Named buff / debuff", fields: [{ key: "id", label: "Buff", type: "select", options: buffIds }, dur, to, chance], make: () => ({ type: "buff", id: buffIds()[0], duration: 2 }) },
    heal: { label: "Heal", fields: [{ key: "power", label: "Power", type: "number", unit: "%" }, { key: "scale", label: "Scales with", type: "select", options: ["matk", "atk", "def", "mdef"], optional: true, blank: "MATK" }, to], make: () => ({ type: "heal", power: 50 }) },
    shield: { label: "Shield", fields: [{ key: "power", label: "Power", type: "number", unit: "%" }, { key: "scale", label: "Scales with", type: "select", options: ["def", "atk", "matk", "mdef"], optional: true, blank: "DEF" }, dur, to], make: () => ({ type: "shield", power: 50, duration: 2 }) },
    cover: { label: "Cover (tether)", fields: [dur, { key: "all", label: "Everyone", type: "bool", optional: true }], make: () => ({ type: "cover", duration: 2 }) },
    stacks: { label: "Add stacks", fields: [{ key: "id", label: "Stack", type: "select", options: () => Object.keys(FG.STACK_TYPES) }, { key: "count", label: "Count", type: "int", min: 1 }, chance, { key: "adjacent", label: "Adjacent stacks", type: "int", optional: true }], make: () => ({ type: "stacks", id: Object.keys(FG.STACK_TYPES)[0], count: 1 }) },
    setCharge: { label: "Set own unique effect", fields: [{ key: "id", label: "Unique effect", type: "select", options: () => Object.keys(FG.CHARGE_TYPES) }, { key: "count", label: "Set to (stacks)", type: "int", min: 0 }, { key: "add", label: "Or add (stacks)", type: "int", min: 0 }, to], make: () => ({ type: "setCharge", id: Object.keys(FG.CHARGE_TYPES)[0], count: 1, to: "self" }) },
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
    { key: "approach", label: "Approach", type: "select", options: [{ value: "melee", label: "Melee (steps up to the target)" }, { value: "slam", label: "Slam (rams into the target)" }, { value: "ranged", label: "Ranged (stays home)" }], optional: true, blank: "(Physical: melee, else ranged)", help: "How the portrait moves before the effect plays" },
  ];
})();

// ---- which abilities use a VFX library effect (data/fx-*.js) ----
FG.Studio = FG.Studio || {};
(() => {
  const S = FG.Studio;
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
