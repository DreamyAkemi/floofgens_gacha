// Buffs and debuffs.
//
// GENERIC buffs come straight from an ability's effects and are named automatically:
//   { type:"statMod", stat:"atk", value:0.3, duration:2 }   -> "ATK Up"   (value < 0 -> "ATK Down")
//   { type:"damageDealt", value:0.2, ... }                  -> "Damage Up" / "Damage Down"
//   { type:"damageTaken", value:-0.3, element? }            -> "Guard" / "Vulnerable"
//   { type:"taunt" }                                        -> "Taunt"
//   { type:"shield", power, scale }                         -> "Shield" (lasts until broken)
//
// NAMED buffs live below. One named buff can do several things at once and is unique by its name.
// An ability applies one with { type:"buff", id:"heroShield", duration:3 }.
//   name         shown on the card and in profiles
//   good         true = buff, false = debuff
//   icon         key of FG.UI_ASSETS.statusIcons (optional; defaults to the generic buff / debuff icon)
//   description  optional; generated from `effects` when missing
//   effects      parts, same shapes as generic effects without duration: statMod, damageDealt, damageTaken, taunt
//
// GENERIC vs UNIQUE (the rule, also in docs/DESIGN.md "Generic and unique buffs / debuffs"):
//   * GENERIC buffs / debuffs: anything several allies or enemies can have in their kits: the plain +X% / -X% effects
//     (statMod, damageDealt, Guard, Vulnerable…), Taunt, Provoke, and named buffs marked generic: true (Paralyzed, Asleep).
//     Kit text writes them WITHOUT brackets, only coloured ("Inflicts Provoke…", "ATK +20% for 2T"). On the card: small round
//     icons on the outer side. They CAN be pushed out (a new one replaces the oldest generic one when full) and dispelled (cleanse).
//   * UNIQUE buffs / debuffs: every other named buff here (Marked, Soaked, Corrupted, Braced…), every STACK type (Rats, Dread),
//     Mlem's implanted Weakness, Knot's Cover and the enemies' Venom. Kit text writes them in [brackets]. On the card: rounded
//     squares on the card's edge. They are NEVER pushed out or dispelled (unless a kit says so), and when the unique slots are
//     full a new one FAILS to apply. In the engine they carry `core: true`.
//   * A character's UNIQUE EFFECT ([Unyielding], [Communion], [Monsterized]… aura: true, or a unique CHARGE type) is its own
//     thing: purple, its own painted icon, takes no slot.
// Stacking rules (see applyBuff in js/engine/battle.js):
//   * the same buff (same name and same values) is never doubled: applying it again only refreshes its duration
//   * buffs with a different name or different values stack
//   * a unit carries at most FG.BATTLE.maxBuffs generic buffs and FG.BATTLE.maxDebuffs generic debuffs, plus FG.BATTLE.coreSlots
//     unique buffs and as many unique debuffs (separate pools: a generic one never touches a unique one)
// STACK debuffs (e.g. Jello's rats): a counter on a unit, shown as an icon with "x3". They are unique debuffs (a unique slot,
// never pushed out), never expire by time, and are managed by the owner's passive (see js/engine/passives.js).
//   name, icon, max (highest count), description (shown in tooltips; {n} is the current count)
FG.STACK_TYPES = {
  // Godking's: put on enemies that hit him (and by his attacks); each stack raises his lifesteal on that enemy. Soul Rend spends them.
  //   statMods  stat changes the unit has while it carries any of these stacks (however many), counted like debuffs of that stat
  dread: { name: "Dread", icon: "dread", max: 7, good: false, statMods: { matk: -0.3, mdef: -0.1 },
    line: "Max 7 stacks. While it has any, MATK -30% and MDEF -10%. Each stack raises Godking's lifesteal on this enemy by 8%. Never runs out by time",
    description: "{n} {stacks}. MATK -30% and MDEF -10%. Each stack raises Godking's lifesteal on this enemy by 8%." },
  // The Magma Wyrm's (Cinderfall Caldera): the caldera heats up each cycle.  dealtPerStack: damage dealt + that share per stack
  heat: { name: "Heat", icon: "dmg", max: 5, good: true, dealtPerStack: 0.15,
    line: "Max 5 stacks. Each stack raises the holder's damage by 15%. Never runs out by time",
    description: "{n} {stacks}. Each stack raises damage dealt by 15%." },
  //   damagePerStack  % MATK of Light Magic damage per stack when they detonate (Blast); the one place this number lives
  rats: { name: "Rats", icon: "rat", max: 5, good: false, damagePerStack: 30,
    line: "Max 5 stacks, detonates at the start of the target's turn, dealing ({dmg}% MATK per stack, Blast) Light Magic damage to the target and adjacent targets",
    description: "{n} {stacks}. Detonates at the start of the target's turn, dealing ({dmg}% MATK per stack, Blast) Light Magic damage to the target and adjacent targets." },
};

// UNIQUE EFFECTS: every character's own effect, an aura counted apart from the 5 buff and 5 debuff slots. It shows as its icon at the
// bottom centre of the card (with beads under it when it has stacks), and its name is purple in the texts. DRLa's [Tidal Charge].
//   max   most stacks (beads; display "number": the count on the icon's corner; "fraction": "X/max" under the icon);   line   the definition line shown under every ability that names it;   icon   the 60x60 picture
FG.CHARGE_TYPES = {
  tidalCharge: { name: "Tidal Charge", good: true, unique: true, max: 3, icon: "assets/unique/tidal-charge.webp",
    line: "Max 3 stacks. Each follow-up spends 1 stack. Only DRLa's ultimate refills it" },
  // display "number": no beads, the count is written on the icon's bottom-left corner (for big maxes)
  pocketRats: { name: "Pocket Rats", good: true, unique: true, max: 9, display: "number", icon: "assets/unique/pocket-rats.webp",
    line: "Max 9 stacks. Gains 1 stack each time [Rats] detonate (however many stacks go off). Set to 3 at the start of each wave" },
  // litWhenFull: the icon stays grey until the gauge is full, and is lit while its effect (activeBuff on the team) plays out
  tailwind: { name: "Tailwind", good: true, unique: true, max: 100, display: "fraction", icon: "assets/unique/tailwind.webp", litWhenFull: true, activeBuff: "tailwindTurn",
    line: "Max 100. Erlyn gains Tailwind from the HP his healing actually restores (healing a full-HP ally gives none). At 100, every ally takes an extra turn right away, before the enemies act: these turns do not count as actions, and their hits ignore 20% of the target's DEF / MDEF." },
  luckySeven: { name: "Lucky Seven", good: true, unique: true, max: 7, display: "fraction", icon: "assets/unique/lucky-seven.webp",
    line: "Max 7 stacks. Gains 3 stacks at the start of each wave, 1 stack whenever an ally is hit by an attack, and 1 stack per action Soloko takes. At 7 stacks, all stacks are spent on Jackpot" },
  flourish: { name: "Flourish", good: true, unique: true, max: 5, icon: "assets/unique/flourish.webp",
    line: "Max 5 stacks. Each stack raises Polar's dodge chance by 10% (10% base). Gains 1 stack per dodge, Trick Shot and Center Stage; loses 2 stacks whenever he is hit. At 5 stacks, area attacks that hit him deal 25% less damage" },
};

// Saffra's [Pyre]: her ultimate's bar (unit.energy), shown as her unique icon: grey below 50 (Ashfall can't be used), half lit from 50, fully lit at 100.
FG.PYRE = { name: "Pyre", icon: "assets/unique/pyre.webp",
  line: "Max 100. Fills as allies lose HP (double on the ally with [Pyre Ward]), at the start of each wave and when an ally drops below 30% HP. Ashfall needs 50 and spends all of it; at 100 it hits every enemy in full" };

// The implanted weakness (Mlem's Zero-Day / passive): one debuff, text defined once.
FG.IMPLANT = { name: "Weakness", good: false, takenBonus: 0.15,   // extra damage taken from the implanted element, on top of the usual weakness multiplier
  line: duration => `Implants an elemental weakness and increases DMG taken from that element by ${Math.round(FG.IMPLANT.takenBonus * 100)}%, ${duration}T` };

// Provoke: a GENERIC debuff (no brackets in kit text) anyone can give (Godking's Black Mantle first). The provoked unit's single-target attacks must
// target whoever provoked it, while they are standing. Area attacks are not affected. Text defined once.
FG.PROVOKE = { name: "Provoke", good: false, line: duration => `Single-target attacks must target the one who provoked (area attacks are not affected), ${duration}T` };

// Knot's cover: a unique buff on an ally (one Cover at a time), text defined once.
FG.COVER = { name: "Covered", good: true, line: duration => `Single-target attacks aimed at this ally hit the covering ally instead (area attacks are not stopped), ${duration}T` };

FG.NAMED_BUFFS = {
  // DRLa's Eyes on You: a debuff on ONE enemy per caster (marking another enemy moves it). His passive follows ally hits on it.
  marked: {
    name: "Marked", good: false, icon: "mark", unique: true,
    description: "DEF -30%. DRLa follows up when an ally damages this enemy",
    effects: [{ type: "statMod", stat: "def", value: -0.3 }],
  },
  // DRLa's Monsoon Reap (move 2): the target takes more Water damage from everyone
  soaked: {
    name: "Soaked", good: false, icon: "vuln",
    effects: [{ type: "damageTaken", value: 0.2, element: "Water" }],
  },
  // DRLa's self buff
  riptide: {
    name: "Riptide", good: true, icon: "dmg",
    effects: [{ type: "damageDealt", value: 0.25 }],
  },
  braced: {
    name: "Braced", good: true, icon: "guard",
    description: "Takes 30% less damage, counters 50% harder, and every ally takes 15% less damage",
    effects: [{ type: "dmgReduction", value: 0.3 }, { type: "counterBoost", value: 0.5 }, { type: "allyGuard", value: 0.15 }],
  },
  // Paralyzed: a generic debuff, not tied to any character: any ability or passive (ally or enemy) can give it with { type: "buff", id: "paralyzed" }.
  // At the start of each of the holder's turns, `chance`% to lose that turn (see nextTurn in js/engine/battle.js).
  paralyzed: {
    name: "Paralyzed", good: false, icon: "paralyze", generic: true,
    description: "SPD -10% and a 40% chance to lose each turn",
    effects: [{ type: "statMod", stat: "spd", value: -0.1 }, { type: "paralyze", chance: 40 }],
  },
  // The Rime Matron's Deep Freeze (unless a Shield holds). Like sleep it costs the holder its turns, but a hit does not end it:
  // Rime Shatter (`shatter` on a move) deals extra damage to a Frozen target and breaks the ice. A cleanse thaws it.
  frozen: {
    name: "Frozen", good: false, icon: "sleep", generic: true,
    description: "Loses its turns until it thaws. Rime Shatter deals double damage to it and breaks the ice",
    effects: [{ type: "freeze" }],
  },
  // The Petal Kitsune's Mirage Veil: single-target hits on her send half their damage back at the attacker (it cannot
  // drop them below 1 HP); an area hit breaks the Veil.
  mirageVeil: {
    name: "Mirage Veil", good: true, icon: "guard", generic: true,
    description: "Sends 50% of single-target damage back at the attacker (never lethal). An area attack breaks it",
    effects: [{ type: "reflect", value: 0.5 }],
  },
  // `fades: true`: the effect ends when whoever gave it falls (killing the giver is always an answer).
  chilled: {   // Icicle Bats and Frost Mites: sets up Ysolde's Rime Shatter (`exploits` on the move)
    name: "Chilled", good: false, icon: "spd", generic: true, fades: true,
    description: "SPD -10%, and Rime Shatter deals 50% more to this ally. Ends if whoever chilled them falls",
    effects: [{ type: "statMod", stat: "spd", value: -0.1 }],
  },
  spotted: {   // Briar Archers: Captain Thistle aims at the Spotted ally (`seeks` on his definition)
    name: "Spotted", good: false, icon: "mark", generic: true, fades: true,
    description: "Captain Thistle aims at this ally, and Deadeye Shot deals 20% more to them. Ends if the Archer falls",
    effects: [{ type: "spotted" }],
  },
  vanity: {   // Shade Wraiths: a real buff on your party that feeds Kohana's Nine-Tail Blaze
    name: "Vanity", good: true, icon: "dmg", generic: true, fades: true,
    description: "DMG +10%, but it counts as a buff for Nine-Tail Blaze. Ends if the Wraith falls",
    effects: [{ type: "damageDealt", value: 0.1 }],
  },
  // Asleep: skips its next turn; cannot dodge or react (counters, Riposte, follow-ups...); any hit (not Burn or Venom) wakes it
  asleep: {
    name: "Asleep", good: false, icon: "sleep", generic: true,
    effects: [{ type: "sleep" }],
  },
  // Staggered: what a shattered Chaos Orb leaves on its carrier (Chaos tier, see the Chaos Orb in js/engine/battle.js):
  // it loses its next turn and takes more damage until then.
  staggered: {
    name: "Staggered", good: false, icon: "paralyze", generic: true,
    description: "Loses its next turn and takes 30% more damage",
    effects: [{ type: "stun" }, { type: "damageTaken", value: 0.3 }],
  },
  // Burn: a generic debuff anyone can give with { type: "buff", id: "burn" } (Saffra first). At the start of each of the holder's turns
  // it takes (power% of the inflicter's MATK) Fire Magic damage (see burnTick in js/engine/battle.js); nothing if the inflicter is defeated.
  burn: {
    name: "Burn", good: false, icon: "burn", generic: true,
    effects: [{ type: "burn", power: 40, element: "Fire" }],
  },
  // Saffra's Pyre Ward: on ONE ally per caster (casting it on another ally moves it). See FG.PASSIVES.kindling
  pyreWard: {
    name: "Pyre Ward", good: true, icon: "guard", unique: true,
    description: "An enemy that hits this ally takes (40% MATK) Fire Magic damage from Saffra and is inflicted with Burn for 2T. HP this ally loses gives Saffra double [Pyre]",
    effects: [{ type: "pyreWard", power: 40, element: "Fire" }],
  },
  // Polar's. [Spotlight]: more dodge chance and double [Flourish] from dodges (see FG.PASSIVES.showoff).
  spotlight: {
    name: "Spotlight", good: true, icon: "dodge",
    description: "Dodge chance +20% (up to 70%). Each dodge gives 2 [Flourish] instead of 1",
    effects: [{ type: "dodgeBonus", value: 20 }],
  },
  // Polar's ultimate, on every ally: the next enemy attack that would hit them misses, area attacks included. It has no turn count:
  // it stays until it is used (untilUsed). Polar's own dodge roll comes first, so Waltz is only spent when it saves him (dodgeRoll in js/engine/battle.js)
  waltz: {
    name: "Waltz", good: true, icon: "dodge", untilUsed: true,
    description: "The next enemy attack that would hit this ally misses, area attacks included. Lasts until it is used",
    effects: [{ type: "sureDodge" }],
  },
  // Polar's Cut In: on ONE other ally per caster. The next single-target attack aimed at it hits Polar instead (then it is gone)
  cutIn: {
    name: "Cut In", good: true, icon: "guard", unique: true,
    description: "The next single-target attack aimed at this ally hits Polar instead, who can dodge it",
    effects: [{ type: "cutIn" }],
  },
  corrupted: {
    name: "Corrupted", good: false, icon: "corrupt",   // a glitched shield (Mlem is a hacker)
    effects: [
      { type: "statMod", stat: "def", value: -0.2 },
      { type: "statMod", stat: "mdef", value: -0.2 },
    ],
  },
  // Mlem's UNIQUE EFFECT (aura: no buff slot, shown as his unique icon). sapOnHit: per enemy he damages, `chance`% to inflict
  // the higher of `stats` (its stronger attack stat) at `value` for `duration` turns (a generic debuff), see
  // FG.PASSIVES.whiteEnergyDrink.damageDealt
  monsterized: {
    name: "Monsterized", good: true, icon: "spd", aura: true, uniqueIcon: "assets/unique/monsterized.webp",
    effects: [{ type: "statMod", stat: "spd", value: 0.2 }, { type: "damageDealt", element: "Cosmic", value: 0.3 },
      { type: "sapOnHit", chance: 70, stats: ["atk", "matk"], value: -0.1, duration: 3 }],
  },
  // Knot's ultimate: a buff on Knot only. While it is up every ally takes 50% less damage and Knot counters twice per hit.
  // It lasts until Knot's next turn (it counts the SOURCE's turns, like Cover), so the timing matters.
  // It is Knot's UNIQUE EFFECT (aura: true): it takes no buff slot, shows as his unique icon (purple name) instead of a badge.
  unyielding: {
    name: "Unyielding", good: true, icon: "guard", tickOn: "source", aura: true, uniqueIcon: "assets/unique/unyielding.webp",
    description: "All allies take 50% less damage and Knotanother counters twice per hit, until Knotanother's next turn",
    effects: [{ type: "allyGuard", value: 0.5 }, { type: "doubleCounter" }],
  },
  // Godking's ultimate and UNIQUE EFFECT: part of his lifesteal healing (and all of what would overflow his Max HP) is split
  // between the other allies. Value: the share that goes to them.
  communion: {
    name: "Communion", good: true, icon: "regen", aura: true, uniqueIcon: "assets/unique/communion.webp",
    effects: [{ type: "lifeshare", value: 1 }],
  },
  // Oarebt's UNIQUE EFFECT (aura: no buff slot, shown as her unique icon): her passive gives it after any action she takes, unless it
  // was already up, so it is up every other action. While it is up her abilities cost no SP.
  fluffyCompanion: {
    name: "Fluffy Companion", good: true, icon: "spd", aura: true, uniqueIcon: "assets/unique/fluffy-companion.webp",
    description: "Oarebt's abilities cost no SP. Cannot be gained again while it is active",
    effects: [{ type: "noSpCost" }],
  },
  // Oarebt's ultimate: on every ally; counts the holder's own turns. Weakness hits on enemies do x1.7 instead of x1.5.
  rallyingCheer: {
    name: "Rallying Cheer", good: true, icon: "cheer",   // Oarebt's pom-pom
    effects: [{ type: "statMod", stat: "spd", value: 0.1 }, { type: "weaknessMod", value: 1.7 }],
  },
  // Baton Pass: on the ally who was passed the baton, for their next turn only.
  // Erlyn's Wildflower Meadow: ONE buff on Erlyn (it counts his turns) that covers the whole party while it is up:
  // every ally takes a bit less damage and heals a little at the end of each of their own turns (a % of Erlyn's max HP)
  wildflowerMeadow: {
    name: "Wildflower Meadow", good: true, icon: "regen",
    description: "While it is up, every ally takes 15% less damage and heals 3% of Erlyn's Max HP at the end of each of their turns",
    effects: [{ type: "allyGuard", value: 0.15 }, { type: "allyRegen", value: 0.03 }],
  },
  // Erlyn's [Tailwind] going off: this turn is an extra one (free: it does not count as an action).
  // Part of Erlyn's special effect, not a buff: `aura` keeps it off the cards (and out of the buff slots); his Tailwind icon lights up instead.
  tailwindTurn: {
    name: "Tailwind", good: true, icon: "spd", aura: true,
    description: "An extra turn from Erlyn's [Tailwind]: it does not count as an action, and its hits ignore 20% of the target's DEF / MDEF",
    effects: [{ type: "freeAction" }, { type: "ignoreDef", value: 0.2 }],
  },
  // Gauntlet: the Curtain Call perk's free turn after an ultimate (it does not count as an action).
  curtainCall: {
    name: "Curtain Call", good: true, icon: "spd",
    description: "A free extra turn after an ultimate (Curtain Call perk): it does not count as an action",
    effects: [{ type: "freeAction" }],
  },
  firedUp: {
    name: "Fired Up", good: true, icon: "dmg",
    effects: [{ type: "ignoreDef", value: 0.15 }, { type: "skillDiscount", value: 1 }, { type: "freeAction" }],
  },
  heroShield: {
    name: "A Hero's Shield", good: true, icon: "guard",
    effects: [
      { type: "statMod", stat: "def", value: 0.5 },
      { type: "statMod", stat: "mdef", value: 0.5 },
    ],
  },
};
