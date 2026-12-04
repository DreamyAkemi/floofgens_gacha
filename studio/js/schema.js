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
    const known = ["cheese", "can", "swarm", "matrix", "ratCall", "bite", "headbutt", "fortress", "cover", "claws", "glitchCast", "sparkle", "rallyingCheer", "batonPass", "pepTalk"];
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
    implant: { label: "Implant weakness", fields: [dur], make: () => ({ type: "implant", duration: 3 }) },
    extendDebuffs: { label: "Extend debuffs", fields: [{ key: "turns", label: "Extra turns", type: "int", min: 1, unit: "T" }], make: () => ({ type: "extendDebuffs", turns: 1 }) },
    batonPass: { label: "Baton Pass (turn order)", fields: [{ key: "advanceSelf", label: "Move own next turn too", type: "bool", optional: true }], make: () => ({ type: "batonPass", advanceSelf: true }) },
    summonBoost: { label: "Summon damage", fields: [{ key: "value", label: "Change", type: "number", pct: true, unit: "%" }, dur], make: () => ({ type: "summonBoost", value: 0.2, duration: 3 }) },
  };

  // ---- characters ----
  S.characterFields = () => [
    { key: "name", label: "Name", type: "text", help: "Also the character's id: renaming it keeps the portrait but changes how saves refer to it." },
    { key: "rarity", label: "Rarity", type: "select", options: Object.keys(FG.RARITIES) },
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
