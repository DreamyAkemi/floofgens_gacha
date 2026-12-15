# FloofQuest: Design Doc (draft)

Browser-based, free, turn-based RPG built on the FloofQuest character archive.
Inspired by Honkai: Star Rail (weaknesses, shared skill points) and Pokemon Masters (3-ally teams, move variety).
No backend and no accounts: progress lives in the browser (localStorage) with export/import save codes.

## Roadmap
1. Define elements, roles, battle rules (this doc) (done)
2. Restructure code; extend character data (done)
3. Battle engine (pure JS, no UI, seeded RNG), tested headless (first version done, with placeholder kits)
4. Battle simulator that auto-plays many fights, for balance checks (first version done)
5. Board UI (first version done: party select, tabletop board, card look)
6. Character kits (abilities/passive/lore), stats, roster expansion (22 now, 30 planned)
7. Save system (the gacha was scrapped: no pulls, no rarities)

## Elements
Water, Fire, Wind, Thunder, Earth, Light, Dark, Cosmic.
- Cosmic is an ally-only attacking element. Enemies never use it, nobody is weak to it, and no enemy is weak to it.
- Enemies have no element of their own, only a list of weaknesses (1-3 each). Enemy attacks do have an element.
- Hitting an enemy weakness: x1.5 damage.
- A Cosmic attack counts as a weakness hit against enemies weak to Light or to Dark. Only one of the two is needed.
- Allies each have exactly one weakness (fixed per character, stored in the character data). Being hit by it: x1.25 damage.
- An ally's weakness is never Cosmic and never their own element.
- The weakness multiplier is applied once and never stacks above its value.
- No weakness-break / toughness mechanic (maybe later).

## Roles (generic, gameplay-relevant)
| Role | Job |
|---|---|
| Fighter | High single-target damage |
| Mage | AoE damage; less single-target than Fighter |
| Support | Healing and/or niche buffs |
| Tank | Provoke or shields |
| Saboteur | Debuffs that make enemies less dangerous |

Flavour "classes" (e.g. knight, witch) are separate, cosmetic, and do not affect gameplay.

## Stats
HP, ATK, MATK, DEF, MDEF. Fixed per character: no levels, no duplicates. (Equipment may come later.)
Enemies use the same stats, plus a weakness list and a move cycle.

Base stats come from the role (data/stats.js); individual characters can override numbers.
- Fighter: high ATK, low MDEF
- Mage: high MATK, low DEF
- Support: average; some have higher DEF/MDEF/HP, some are squishy (override per character)
- Tank: high HP, DEF and MDEF
- Saboteur: average, a bit squishy

## Damage
- Each ability is Physical (ATK vs DEF) or Magic (MATK vs MDEF).
- The full formula, the buckets (DEF with its shred pool, DMG%, vulnerability, DMG Res, weakness) and the stat bands for
  allies and enemies are in docs/BALANCE.md. Follow it for every new kit and enemy.

## Battle rules
- Team of 3 vs an enemy group, fights of 1-3 waves.
- Turns follow a speed timeline (see "Speed and turn order" below). There are no rounds.
- Shared team resource (skill points): max 5, start at 4.
  - Basic attack: free, +1 point.
  - Moves: cost 1+ points (some give or cost more).
- Each character has:
  - Basic attack
  - 2 moves: any mix of attack/support (2 attack, 2 support, or 1 each)
  - 1 ultimate: needs a full personal energy meter, costs no points. Energy fills from acting and from being hit.
  - 1 passive
- A KO'd ally stays down for the rest of the fight (no revive for now).
- Enemy intent is shown: each enemy displays its next action (target, attack, element).
- Enemy weaknesses are shown up front.
- Tank provoke forces single-target attacks onto the Tank; otherwise enemy targeting is weighted random.
- Enemies follow a short repeating move cycle; bosses can have a big telegraphed attack.
- Status effects for v1: stat buffs/debuffs, shield, damage over time, taunt, stun, cleanse.

## Stages
Every fight (`FG.encounters`) can have its own painted battlefield (`background`, a 1600 × 900 image in `assets/stages/`) and its own song (`music`); both are set in FloofStudio's Encounters tab. Without them the board uses the wooden table and the automatic battle / boss music.

## Open questions
- Per-character stat overrides (templates are in; Support especially needs variety).
- Placeholder kits and enemy numbers in the engine are not balanced; real tuning waits for real kits.
- Passives are not wired into the engine yet.
- Role names are placeholders for now.
- Character kits (abilities/passive) based on personality; keep each character distinct.
- Exact energy gain numbers, DEF scaling constant, and skill costs (tune with the simulator).

## Board UI notes
- Tabletop look: wood table, felt mat in the middle with skill-point coins and the battle log.
- Cards follow the mockup: one frame for everyone, name on top, portrait on an element-tinted background. Element icon (top-left) and role icon (top-right) sit on the frame corners, the HP bar hangs below the frame, allies have an ultimate gauge and enemies a round weakness badge at the bottom of the frame.
- Enemies have placeholder creature art. Give an enemy an `image` field in data/enemies.js to use real art.
- Controls: click an ability (or press 1-4), then click a highlighted target. Esc cancels. "Fast" speeds up the replay. "Auto" plays the
  party's turns with the lookahead bot (`FG.smartChoose`) whenever the board is idle; it stays on between fights, Gauntlet rounds and waves
  until turned off, waits on perk / drop picks and result screens, and choosing a move yourself turns it off.

### Battle art (wooden table, parchment cards)
- Look: wooden table with props in the corners, parchment cards (one card for every character, no change by rarity), green ribbons, parchment labels and buttons.
- Cards: name on the paper at the top, portrait on a gradient of its two dominant colours, HP bar on the portrait's lower edge, round role stamp on the top-left corner (Tank, Fighter, Mage, Support, Saboteur). Enemies show their weaknesses in a small tab hanging below the card.
- Enemies: up to 5 on screen (cards shrink to fit). Allies: always 3.
- Summons: shown as small round icons on the side of their summoner. The slot exists on each ally card; the engine does not support summons yet.
- Action row: the active character's portrait sits in the bottom-left corner of the board, cut off by the board edges; ability cards (with a Basic / Skill / Ultimate tag, type icon and faint element icon) to its right; the description sits on a soft dark pill under them.
- Layout: the board is drawn on a fixed 1600x900 stage (same 16:9 shape as the table picture, so nothing is squashed) and scaled to fit the window. Phones held upright get a "turn your device" note. SP coins sit centred between the party and the abilities.
- Battle log: chat box beside the party, one line per action with a tiny face crop (red icon for enemies).
- Art assets: data/ui-assets.js lists every piece; the CSS falls back to a plain look when one is set to null.

### Approach (melee and ranged)
Before an attack's effect plays, the battle board can carry the attacker's portrait up to the target: an ability's `approach` field ("melee": steps squarely in front of the main target, or the middle of the targets for an area attack; "slam": rams into it, the effect starting on contact; "ranged": stays home). Unset, Physical attacks are melee and everything else ranged. Exceptions so far: DRLa's Wait For It (a spear throw), Soloko's Gold Chain Lariat, Roulette Spin and Jackpot are ranged; Knot's Counter is a slam (his card body-slams the attacker, no flying fist). Passives that attack take it from the passive (or `payday` for Soloko). Editable in FloofStudio's Data tab.

## Energy, AoE types and summons

**Energy** (all numbers in `data/battle-config.js`): basic +10; skills +15 / +25 / +35 for an SP cost of 1 / 2 / 3; an ally hit for damage +10; using the ultimate gives none. Each ultimate has its own `energyCost` (stronger ult = bigger bar; default 100).

**AoE types** (engine features any ability can use):
- **AoE** `aoe:"split"` on `allEnemies`: `power` is the total, shared evenly by living enemies.
- **Blast AoE** `aoe:"blast"` on `enemy`: full hit on the target, `adjacentPower` (default 50%) on the enemies beside it in the row.
- **Full AoE**: plain `allEnemies`, everyone takes the full hit (keep it rare / ultimates).

**Summons** (engine support kept for later kits; no current character uses them): fragile units riding on an ally's card, targetable by enemies (weight 0.6), max N per owner, passive `ratExplosion` when one dies.

**Stack debuffs** (`FG.STACK_TYPES` in data/buffs.js): a counter on a unit shown as an icon with "x3". They take a debuff slot, never expire by time, and are capped per type (rats: 5). Effect `{type:"stacks", id, count, chance?, adjacent?}` adds them; `perStack:{id,power}` makes an ability scale with them without consuming; `detonate:"rats"` (+ `reapplyChance`) sets them off.

**Passive hooks** (`FG.PASSIVES` in js/engine/passives.js): a passive names a handler with `hook:"id"`. Hook points: `enemyTurnStart`, `enemyTurnEnd`, `unitDown` (add new ones in `runHooks` callers when a kit needs them). Non-elemental damage: `element:"None"`.

**Jello** (Light Mage, rats as enemy debuffs): passive I love rats: after any enemy's turn it always gets +1 rat; at the start of that enemy's turn its rats detonate as a Blast (30% MATK Light per rat, half on neighbours), Jello gets 8 energy per detonation, and every detonated stack (ultimate included) has a 30% chance to be inflicted again (`reapplyChance` on the passive, applied in the rat `detonate`); an enemy dying with rats passes them to a random neighbour. Unique effect [Pocket Rats] (max 9, starts every wave at 3, +1 per detonation, however many rats went off). Basic Cheese Toss (33% non-elemental, 75% for +1 rat), Call the Pack (1 SP, needs Pocket Rats: releases them all as rats on the target up to 5, the rest on random enemies, leftovers stay stored; effect `releaseCharge`), Gnaw (2 SP: 55% Light per rat, rats stay, then +1 rat), ultimate Infestation (+2 rats to all, detonate everything). Numbers are a first pass: tune with `node tools/simulate.js`.

## Buffs, debuffs, stacks, turn order

- **Buff database:** `data/buffs.js`. Generic buffs (ATK Up, MATK Down, Guard, Vulnerable, Taunt, Shield...) are named automatically from an ability's effects. **Named buffs** (e.g. "A Hero's Shield": +50% DEF & MDEF) are listed in `FG.NAMED_BUFFS` and applied with `{ type:"buff", id, duration }`.
- **Stacking:** same name + same values = never doubled, re-applying only refreshes the duration. Different name or different values stack.
- **Limit:** per side, 5 generic slots (`maxBuffs` / `maxDebuffs`) and 5 unique slots (`coreSlots`), see below.

### Generic and unique buffs / debuffs (the rule)

- **Generic buff / debuff:** anything several allies or enemies can have in their kits: ATK +X%, DEF -X%, Guard, Vulnerable, Taunt, **Provoke**, **Paralyzed**, **Asleep**, **Burn**, poison-like effects. Kit text writes them **without brackets**, only coloured. On the card: the small **round** icons on the outer side of the portrait. They **can be pushed out** (when the 5 generic slots are full, a new one replaces the oldest generic one) and **can be dispelled** (cleanse, Hot Cocoa).
- **Unique buff / debuff:** a named effect written **in [brackets]**, with a **rounded-square** icon: [Marked], [Soaked], [Corrupted], [Braced], [Covered], [Weakness], stacks ([Rats], [Dread]), and the enemies' **[Venom]**. They are **never pushed out or dispelled** (unless a kit says so), and when a unit's 5 unique slots of that side are full, a **new one fails** to apply ("No room for X"). Re-applying one it already has still refreshes it.
- **Unique effects** ([Unyielding], [Communion], [Monsterized], [Tidal Charge]…) are a character's own mechanic: purple, a painted icon, no slot. Separate from both.
- Engine: unique = `core: true` on the effect (named buffs are unique unless `generic: true`); `makeRoom` in `js/engine/battle.js` returns false for a full unique pool; `cleanse` and Hot Cocoa skip `core` effects. The linter (`js/engine/lint.js`) rejects a generic name in brackets.
- **Character stacks:** a unit can carry `unit.stack = { name, count, max }`; its card shows beads in the middle under the portrait (the spot freed by the ultimate gauge, now bottom right). No character uses it yet.
- **Turn order:** bar along the bottom with the action counter (one unit playing = one action), the next turns projected from current speeds. Enemies are lettered A, B, C... left to right. `FG.turnOrder(state)` feeds it, following the battle's own rules (extra turns, Baton Pass). Each entry has a `key` naming one particular turn (unit, normal or free, its number; counters `turnsTaken` / `freeTurns` on the unit), so the bar animates turns instead of redrawing them: turns flow right to left (the one played slides out on the left, new ones come in on the right), a turn moved earlier hops forward with a green flash, one pushed back dips with a red flash (the turns outside the longest run that kept its order), extra turns ([Tailwind], teal ring and ») drop in from above, and a turn lost to a fallen unit poofs.

## Speed and turn order (SPD)

- Every unit has an **SPD** stat (role presets in `data/stats.js`, per-character `stats.spd`, enemy `stats.spd`). There is no fixed "allies then enemies" round any more.
- **Timeline:** every unit runs a distance (`turnDistance`, 10000). The unit with the least time left (distance / SPD) acts next; the clock runs forward and everyone else's distance shrinks by what was covered. Changing SPD mid-fight (buffs, debuffs) takes effect immediately on the remaining distance. Ties: allies left to right, then enemies left to right.
- There are **no rounds**: only actions (one unit playing = one action). A faster unit simply acts more often.
- **Turn manipulation:** `FG.shiftTurn(unit, percent)` moves a unit's next turn closer (+) or further (-) by a % of a full turn (use it for advance / delay effects).
- **Enemy intents:** every enemy always shows its next move; the next one is announced as soon as it has acted.
- The turn bar is a projection of the timeline (`FG.turnOrder`). A fast enemy can open the fight.
- Balance note: the placeholder speeds are a first guess. Re-tune with the simulator once real kits exist.


**Mlem** (Cosmic Saboteur, fragile and fast): Zero-Day (Implant, 2 SP) puts one random weakness on an enemy, picked from the living party's elements (never Cosmic, never one the enemy already has); effect `{type:"implant", duration}` is a single debuff slot, one implant per enemy, a new one replaces the old (refreshes if nothing is left). Implanted weaknesses count in `FG.weaknessList`. Littering (1 SP, `extendDebuffs`) lengthens every debuff on the target by 1T. Matrix Breach (ultimate) is a Blast (150% MATK Cosmic; effects of a Blast land on every enemy it hits) with named debuff Corrupted (-20% DEF/MDEF, 3T). Passive Fueled by Taurine (hook `whiteEnergyDrink`): free implant at wave start (on the boss if there is one and it can take an implant, else a random enemy); hook `debuffApplied` gives him the named buff Monsterized (once per action however many enemies are debuffed, and the turn it is gained on does not use up a turn: `skipTick`) (SPD +20% and Cosmic DMG +30%, 2T, refreshes). [Monsterized] is his **unique effect** (aura buff: no slot, his unique icon, purple) and also carries `sapOnHit`: while it is up, every enemy he damages has a 70% chance to get a random generic ATK, MATK or SPD -10% for 3T (`FG.PASSIVES.whiteEnergyDrink.damageDealt`). Those debuffs count as debuffing, so they keep [Monsterized] refreshed. New hook points: `waveStart`, `debuffApplied`.

## Ability wording

**To be replaced** by the approved template in [ABILITY_TEXT.md](ABILITY_TEXT.md) when the kits are rewritten. Until then the rules below match the live text and its test.

These are rules, not suggestions. `FG.describeAbility` generates text that follows them for placeholder kits, and the test "wording rules" in tests/engine.test.js checks every hand-written kit text.

1. **Damage:** `Deals (X% STAT, Shape) Element Type damage to <who>.` STAT is ATK or MATK (`per [Rats] stack` when it scales with stacks). Shape is `Single`, `Split`, `Blast` or `Full`. Element is the damage element (`Neutral` for non-elemental), Type is `Physical` or `Magic`.
   Example: `Hurls cheese at one enemy, dealing (30% MATK, Single) Neutral Magic damage.`
2. **Blast** already means 100% on the target and 50% on adjacent enemies, so never spell the 50% out: write `to the target and adjacent targets`. A Blast's effects land on every enemy it hits.
3. **Generic buffs and debuffs:** a stat always reads `STAT +20%` or `STAT -20%` (the % after the stat, always signed), with the duration as `for 2T` and no parentheses: `Gains SPD +20% for 2T`, `Grants ATK +20% for 2T and MATK +20% for 2T to all ally targets`, `Inflicts DEF -20% for 2T on one enemy target`.
4. **Unique (named) buffs, debuffs and stacks:** the text uses the name in brackets (generic ones never: `Inflicts Provoke on every enemy for 2T`, `inflicted with Paralyzed for 1T`, and their definition lines read `Provoke : ...` without brackets), `gains [Monsterized]` / `Inflicts [Corrupted] on ...`, and the description ends with a definition line on its own line: `[Monsterized] : SPD +20%, Cosmic DMG +30%, 2T`. The lines are never written by hand: they are generated from the buff data (`FG.buffLine`, `FG.stackLine`, `FG.implantLine`) and appended by `FG.abilityText`, so a buff reads the same everywhere. Passives that name a buff without applying it through `effects` list it in `definitions`.
5. **Durations:** say the duration "increases by 1T" or "is extended by 1T". Never "lasts 1 turn longer".
6. Always give the percentage and the stat it scales from; chances as `N% chance to ...`; stacks as `1 stack of [Rats]`.
7. One short sentence per effect, mechanics first. Passives start with when they trigger.
8. **Colours:** in every description the names of buffs and debuffs are coloured, buffs green and debuffs red (`FG.richText`); elements, numbers and everything else are not. Definition lines sit under a separator line.
9. **Who is hit:** say `enemy target(s)` or `ally target(s)` (singular or plural as fits), or just `target`, `adjacent targets`. Never "characters", "neighbours", "team" and the like.

## Knotanother (Earth Tank, counter cover)
- Stats: HP 1500, ATK 100, MATK 55, DEF 115, MDEF 95, SPD 84. **All his damage scales off DEF** (ability field `scale:"def"`; numbers unchanged). Basic Headbutt 50% DEF; Cover (1 SP); **Brawl & Brace** (1 SP, 130% DEF Earth Physical, Single, then gains [Braced] 2T); **Nobody Gets Hurt!** (90 energy, regenerates 1 SP, no damage: Knot gains [Unyielding] and [Braced] 2T).
- **Cover** (`effect type "cover"`): one covered ally per caster. Every enemy **single-target** attack that would hit the covered ally hits the protector instead (`FG.coverRedirect`). **Area attacks are not stopped.** Cannot target self. Lasts N of the *protector's* own turns (`tickOn:"source"`, not ticked in the applying action). Ends when the protector is defeated.
- **Nobody Gets Hurt!** (ultimate, 90 energy, +1 SP, no damage; also gives Knot [Braced] 2T): named buff `unyielding` on **Knot only** (effects `allyGuard` 50% DMG Res and `doubleCounter`). While it is up every living ally takes 50% less damage (`FG.calcDamage` adds the squad's `allyGuard` to the target's DMG Taken bucket; allies carry a `squad` reference set in `startBattle`) and Knot counters twice per hit. It is a `tickOn:"source"` buff, so 1T lasts until Knot's next turn: use it right before a big hit. It is Knot's **unique effect**: the buff has `aura: true` (no buff slot, never pushed out, left out of `FG.buffList` unless `{ auras: true }`), and his passive's `aura: "unyielding"` shows its icon at the card's bottom centre, lit while the buff is up and grey otherwise.
- **Counter** passive (`FG.PASSIVES.counter`, hooks `unitHit`, `waveStart`): counters every hit he survives (each AoE hit too), Earth Physical `counterPower`% DEF, +`energy` energy per counter; **Braced** (`counterBoost` +50%, DMG Res +30%) scales it. He starts every wave with Braced (2T).
- Enemy AI targeting is uniform random (x1.5 weight for a weak ally); Knot being hit most often is Cover's redirect, not the AI.
- Tests: "Knot: ..." in tests/engine.test.js.

## Soloko (Thunder Tank, mafia boss gambler; shields and payouts)

- Stats: HP 1650, ATK 70, MATK 40, DEF 135, MDEF 120, SPD 82: bulkier than Knot, hits softer. **All his damage scales off DEF** with low multipliers.
- **Batter Up** (basic, +1 SP): 26% DEF Thunder Physical, Single.
- **Gold Chain Lariat** (1 SP): 60% DEF, Single; Soloko gains DEF +30% for 3T.
- **Chip In** (2 SP): a Shield of 80% DEF on every ally; it lasts until it breaks.
- **Roulette Spin** (ultimate, 100 energy): 195% DEF, Single; ATK -20% for 3T on the target.
- **The House Always Wins** (passive, `FG.PASSIVES.houseAlwaysWins`): unique effect **[Lucky Seven]** (`FG.CHARGE_TYPES.luckySeven`, max 7, shown as "X/7" under its icon: `display: "fraction"`). +3 at each wave start (`waveGain`), +1 for each ally an enemy attack hits while it has a Shield up (hook `allyHit`, its `hadShield` argument, read in `dealDamage` before the shield soaks; an area attack counts each shielded ally; an unshielded ally gives nothing; `onlyShielded`), +1 per action he takes. Ultimate Roulette Spin costs 60 energy. At 7 (checked when his action or an enemy's turn ends) all stacks go on **Jackpot** (a finger snap, gold coins rain on every enemy): 300% DEF Split (500% with the Lucky Dice prismatic) on all enemies, then a smaller Shield (45% DEF) on every ally (an `allyReaction`, so DRLa can follow it up). When an enemy hits him and he survives, 35% to give it **Paralyzed** 1T.
- **Paralyzed** (named debuff `paralyzed`, generic: anyone can use it): SPD -10% and part `paralyze` (40%): at the start of each of the holder's turns, that chance to lose the turn (`nextTurn`, event `skip` with reason "paralyzed").
- **Burn** (named debuff `burn`, generic: anyone can use it; Saffra first): part `burn` (30): at the start of each of the holder's turns, (30% of the inflicter's MATK) Fire Magic damage (`burnTick` in `FG.stepEnemy`, enemies only for now; nothing if the inflicter is defeated). Event `damage` with vfx `burn`.
- **Saffra** (Fire Mage, weak to Water): her ultimate Ashfall fills only from **[Pyre]** (her energy; `ultimate.pyre: true` makes `gainEnergy` ignore her, `gainPyre` fills it). Usable at `minEnergy` 50, spends all, +`perEnergy` 4 power per Pyre spent (`FG.act`), then `detonateBurn` deals every Burn's remaining ticks at once. Passive **Kindling** (`FG.PASSIVES.kindling`, hook `allyHpLost` fired by `dealDamage` and `payHp`): 50 Pyre per 100% Max HP an ally loses, double on the ally with **[Pyre Ward]**, at most 15 per action (`state.actionCount`), +20 at wave start, +10 when an ally drops below 30%. [Pyre Ward] (`unique`: one ally per caster) hits back any enemy that hits the warded ally (`unitHit`, 40% MATK Fire) and gives it Burn 2T. Flare uses `bonusVs: { effect, power }` (calcDamage) for +30 power on Burning targets.

## Oarebt (Light Support, turn manipulation and damage buffer; reward character)

- Stats: HP 650, ATK 45, MATK 45 (the lowest of the roster), DEF 65, MDEF 65, SPD 101 (just behind Jello at 102 and above the enemies at 100, so she acts after the damage dealers). No sustain: she buffs and moves turns.
- **Sparkle Squeak** (basic, +1 SP): 25% MATK Light Magic, Single.
- **Baton Pass** (1 SP): effect `batonPass`. Another ally (never herself) acts right after her (`nextUp`, distance 0) with the named buff **[Fired Up]** for 1T: ignores 15% of the target's DEF and MDEF (`ignoreDef`), their damaging skills cost 1 SP less (`skillDiscount`, see `FG.abilityCost`), and the turn does not count as an action (`freeAction`, checked in `FG.act`). With `advanceSelf`, her own next turn is also moved to right before the soonest enemy turn (`advanceBeforeEnemy`). A moved turn cannot be moved again (`onMovedTurn`), so there is no endless chain, and nothing moves when an enemy is due right now.
- **Pep Talk** (1 SP): one ally gets ATK +35% and MATK +35%, 4T. Two ordinary `statMod` buffs.
- **Rallying Cheer** (ultimate, 80 energy, regenerates 3 SP): named buff `rallyingCheer` on every ally, 2T on their own turns: SPD +10% and Weakness DMG x1.7 (`weaknessMod`: `FG.weaknessMultiplier` takes the larger of the base x1.5 and the caster's `weaknessMod`).
- **Cheerleader** (passive, hook `damageDealt`): while she is alive the SP cap is +1 (`maxSpBonus`, read by `FG.maxSp`; the pool is cut back if she falls), and whenever an ally carrying one of her buffs deals damage she gains 5 energy (once per ally action; works through `sourceId` on effects). **Unique effect [Fluffy Companion]** (aura buff, no slot, icon `assets/unique/fluffy-companion.webp`): after any action she takes (hook `allyActionEnd`) she gains it for 1T unless it was already up, so it is on every other action; while it is up her abilities cost 0 SP (part `noSpCost`, checked first in `FG.abilityCost`). It replaced Baton Pass's old 0 / 1 SP `costCycle`.
- Visuals: orange / yellow cheer lines, stars and sparkles (`cheerLines`, `stars`, `sparkles` in js/vfx.js); a spinning baton for Baton Pass; squeaks and a happy arpeggio (`cheer`, `cheerBig`).
- Unlocked in `FG.ALPHA.characters` (data/alpha.js) for testing; remove her from that list to make her a reward again.

## DRLa (Water Fighter, follow-up attacks)
Stats HP 900, ATK 125, MATK 45, DEF 65, MDEF 45, SPD 104. Halberd fighter whose niche is **follow-up attacks (FuA)**.
- Numbers raised 2026-12 so he is the single-target killer: on a lone boss he does about 2.3x his old damage, 3 to 5 times what Knot does (Jello leads against groups).
- **Lazy Jab** (basic): (40% ATK, Single) Water Physical, +1 SP.
- **Eyes on You** (1 SP): (95% ATK, Single), inflicts [Marked] (DEF -30%, 3T). Unique: one Marked enemy per caster, re-marking moves it. Marked only lowers DEF, so it helps physical damage (about +15% for the team), not mages.
- **Undertow** (2 SP): (230% ATK, Single), inflicts [Soaked] (Water DMG Taken +20%, 3T) and gives DRLa [Riptide] (DMG +25%, 3T).
- **Monsoon Reap** (ultimate, 100 energy): (285% ATK, Blast), inflicts [Marked] on the main target (effect `to: "target"`) and gives +3 [Tidal Charge] stacks (up to the max).
- **Wait For It** (passive, hook `waitForIt`): each wave starts with [Marked] on a random enemy, or on the boss (`boss: true` in enemy data) if there is one. When an ally's action damages the Marked enemy and DRLa has a Tidal Charge, he spends 1 and follows up with (140% ATK, Single) Water Physical, +8 energy. Once per ally action (AoE counts once); never from his own actions or follow-ups; no FuA if the action killed the Marked enemy. Only the ultimate refills stacks; he starts each fight with 1.
- Engine: hook `allyActionEnd(caster, ability, hits)` runs after each ally action (`state.actionHits` collects enemies damaged during it, so counters and enemy-turn damage never trigger FuA). Resource shown as beads on the card's bottom edge (`unit.stack`, `charge` replay event). New effect `setCharge`, named-buff flag `unique`, `FG.CHARGE_TYPES`.
- Animations: a halberd fighter, so water here is not magic: sharp, clean strokes, not blobs or glowing orbs. The look follows an illustrated reference (Granblue / fighting-game style): flat three-tone cel shading as separate shapes (pale crest, mid body, deep belly), no outlines, no gradients or glow. Main layer `wave` (js/vfx.js): a crescent that is thin at the tail, fullest near the head and ends in a point, with flame-like tongues licking back off the crest (`tongues`) and a few darker ones under the belly (`under`). It evolves rather than scaling: tongues sprout and stretch as the head passes, the body thins like a brush running dry, and the tail eats it from behind, snapping each tongue off into a teardrop. It works as an arc (`r`, `a0`, `a1`, more than 360° apart = a whirl), a straight thrust (`kind: "line"`, `dir`, `len`, `back`) or a spear thrown from the caster (`aim: true`). Each attack has its own shape: Lazy Jab = a quick thrust with an exit splash; Eyes on You = a wave flick, then the `eyeMark` sigil (spinning arcs, ticks, corner brackets, an eye that opens); Undertow = a whirlpool at the target's feet and a crest that rises through it; follow-up = a water spear thrown from DRLa (`cast` preset `followUp`) that bursts on the target, no slash; Monsoon Reap = a water whirl around DRLa, then one wide crescent across the whole enemy row (`at: "row"`, `once: true`), a dark impact frame (`tint` in navy), splashes on every target. Particle flair is droplets (`liquid` splash/burst/jet) and white diamond glints; no soft mist, ripple rings or additive glow. Older layers stay available: `blade` (thin claw slivers), `liquid` (metaball water), the outlined cel layers (`swoosh`, `crown`, `ripple`, `speedlines`), and hand-drawn sheets through the picture layer (`tools/slice-sheet.py`, `assets/fx/monsoon-sweep.webp` is an unused ChatGPT sheet). Tool for checking looks: pause `FG.vfx.ctl` and step frames to render a filmstrip.
- Sim (alpha teams): about 95-110 damage per own turn, in line with the roster. Known quirk: he idles on stacks after 3 FuAs until the next ultimate.

## Skins
Alternate portraits, cosmetic only, picked on a character's profile and remembered per browser (`js/skins.js`). The list is `data/skins.js` (`FG.SKINS`, keyed by character name); pictures are 680 × 680 transparent WebP in `assets/portraits/skins/`. FloofStudio edits them: Data tab, a character, "Skins" section (+ Add skin uploads or picks a picture from the Assets "Skins" folder; rename or remove there). Studio saves skin edits as the flat `skins` section of `data/dev-overrides.js`, and renaming a character in the Studio carries its skins along.

## VFX library and VFX Studio

Combat effects are moving to a library of composed, data-driven effects (`FG.VFX.fx`, file `data/fx-library.js`) edited in FloofStudio's **VFX Studio** tab. The older code-drawn presets (`data/vfx-data.js`, tab "Classic effects") were retired once every move and status had a painted effect.

- **Format** (`js/fx-core.js`, version `FG.FX_VERSION`): an effect is `{ v, name, tags, markers, layers }`. Each layer has its own `start` / `dur`, an `anchor` (`target`, `each` target, `caster`, `between` caster and target, battlefield `center`, whole `field`), offsets in board pixels (a card is about 111 wide), a `transform` (scale, stretch, rotation, opacity, mirrors) and keyframe tracks (`keys`: `[t, value, ease]`, eases linear / step / in / out / inOut). Layer types: `sprite` (sheet with cols, rows, frame count, custom frame order, fps or "fit to length", loop, hold last frame, pivot), `shape` (flat vector shapes, base / shadow / highlight / tapered brush stroke, drawn as poses that tween or snap, "on twos" for a frame-by-frame look), `particles` (seeded droplets, brush streaks, shards, wobbling blobs or pictures, in 1 to 3 flat tones with a flat highlight; bursts or streams; direction, spread, speed, gravity, drag, life, size curve), `flash` (impact star that bursts then breaks apart from the inside, shockwave ring that thins and breaks into arcs, stepped flat tint of a card or the field) and `motion` (camera shake, target recoil, caster lunge). A layer can sit in front of or behind the cards. Full reference for authors: `docs/VFX_FORMAT.md`.
- **Markers**: `impact` (when the hit lands), `number` (when the battle shows the damage; default: the impact), `sound` (plays a game sound; an effect's own sounds replace the battle's generic swing and hit), `hitstop` (freezes the effect for a few ms on a heavy hit), `end`. The battle reads only that time: effects never change combat results.
- **Player** (`js/fx-player.js`): draws an effect as a pure function of time, so the editor can scrub and step exactly and the game shows the same thing. An ability uses a library effect by putting its id in `vfx`; `FG.vfx.cast` plays it and returns the damage time, and the per-target hit calls do not replay it. When an enemy casts, up and down are mirrored (allies sit below enemies).
- **Reuse**: an ability's `vfxOpt` (Data tab: "Animation options for this ability") gives it its own variant of a shared effect: `{ scale, speed, intensity, flipX, flipY, at, palette: [main, light, dark] }` (`FG.fxCore.withOverrides`). Combat motion moves cards with `left` / `top` (the board's own animations use `transform` and `translate`), and anchors ignore it so effects stay put while a card recoils.
- **Editor**: library (search, new, duplicate, delete, import / export `.fx.json`), the real battle board running inside the editor (`index.html?fxstage`) with the game's own player, driven only by `postMessage` (so it works from the site, a local server or a `file://` copy; staged pictures are sent as Blobs), transport (play / pause, restart, loop, frame step, 0.1× to 1×, keys Space / ← / → / Home), a timeline (scrub, drag and resize layers, drag markers, double-click to add, right-click to remove, sprite frame ticks, keyframe rows under the selected layer: drag, double-click to add, right-click to remove), layers (order, visibility, duplicate, delete) and an inspector. Undo, redo, autosave and Save go through Studio's usual history and `data/dev-overrides.js` (`vfx` section, keys `fx.<id>`); new pictures are staged and committed with it.
- **Sprite sheet import**: one sheet, or several frame images packed into a grid; optional chroma-key removal (magenta found automatically) with tolerance, soft edge and de-spill; grid preview and a playing preview; saved as WebP in `assets/fx/`.
- **Plan**: phase 1 (done): format, player, editor, sheet import, timeline, live preview, first effect `waterSweep` (the six-frame sheet). Phase 2 (done): keyframe editing, particles, flashes, combat motion, behind-the-cards depth, damage-number marker, per-ability options; showcase `tidalSweep`. Phase 3 (done): shape layers with poses and the Draw pad (onion skin, add / remove / corner points, pose rows on the timeline), shape presets and effect templates, "As used by" preview of an ability's options, copy / paste layers, import of an effect with its pictures; showcase `waterSlash` (drawn frame by frame by `tools/fx-art/water-slash.js`). DRLa's kit is redrawn this way (`data/fx-drla.js`, drawn by `tools/fx-art/drla.js` with the water kit `tools/fx-art/water-kit.js`: crests with pale fingers and a dark spiky underside, break-up into slivers and drops): Lazy Jab `drlaJab`, Eyes on You `drlaMark` (stab, water reticle, an eye opens), Undertow `drlaUndertow` (whirlpool, then a geyser), Monsoon Reap `drlaMonsoon` (wind-up around DRLa, darkened sky and rain, one great wave across the whole group) and the Wait For It follow-up `drlaNeedle` (a passive's `vfx` field picks its effect). Art direction (chosen, rules for every character in docs/VFX_STYLE.md): painterly cel-shaded VFX, like moving gouache storybook illustrations, to match the hand-drawn cards and the painted battlefields planned. An optional per-layer brush (`shape.brush`, docs/VFX_FORMAT.md section 14) paints drawn shapes (brush-shaped edges, form-following streaks in pigment-shifted tones, dry-brush mask gaps); natural pigments but strong values and silhouettes so effects stay more saturated and readable than the backgrounds. DRLa's kit is painted this way, and has its own sounds in the same spirit (retro RPG: instruments, FM bells, bubbles; never recordings; one key per character; rules in docs/VFX_STYLE.md "Sound"). The sound engine gained instrument notes, FM bells, bubbles, swelling / wobbling noise, per-sound random pitch and music ducking, and new instruments for songs too (taiko, gong, glockenspiel, choir, orchestra hit). The generic effects (status pops, healing, defeat, the default enemy hits), the floating text, the cut-in, the wave banner and the confetti are painted in the same style (docs/VFX_STYLE.md "Generic effects"; `data/fx-common.js` drawn by `tools/fx-art/common.js`). Jello's kit is painted too (`data/fx-jello.js`, drawn by `tools/fx-art/jello.js`; docs/VFX_STYLE.md "Jello"): a lobbed cheese wedge, a rat face that chomps twice, rats that run from Jello to the enemy, a stampede for the ultimate, a rat that joins on every [Rats] stack, and the rat explosion played for the number of rats (more rats, bigger blast; a chain climbs in pitch; a "Rats ×n!" stamp). For it the format gained travelling layers (`anchor.from`, the `travel` track, `lob`) and counts (`minCount` / `maxCount`), and the rat squeaks became editable sound layers. Next: the other characters (art and sound); later perhaps SVG outline import and dragging layers in the preview.
- **Art direction**: hand-drawn cel effects, 2 to 3 flat tones with separate highlight and shadow shapes, asymmetric silhouettes that change through the whole life of the effect until they break up and vanish; frame-by-frame sheets are first-class.

## Alpha balance
- Rule: every basic attack gives +1 SP (enforced by a test). Mlem's ultimate costs 60; Jello's passive always adds a rat (100%).
- SP: the cap is 6 (7 while Oarebt is alive); battle starts at 5; Basic attacks (+1), Knot's ultimate (+1) and Oarebt's ultimate (+3) give SP. There is no SP at turn start (tried and removed: the party sat at 5 SP all the time).
- **Alpha gating** (`data/alpha.js`): only the characters in `FG.ALPHA.characters` can be picked, and only fights marked `alpha: true` can be started; everything else shows greyed out ("Coming soon"). Open the site with `?dev` to unlock everything.
- **Win-rate targets** (simple auto bot `FG.autoChoose`, random teams of 3 from the 6 alpha characters, 600 fights): Easy ~90%, Medium ~75%, Hard at least 60%. The lookahead bot (`FG.smartChoose`) wins 95-100% of every fight, so planning is rewarded.
- **How the bots value buffs and debuffs** (`js/engine/autoplay.js`): by the damage they add. The bot puts the effect on the unit for a moment and measures how much more the damage formula gives (ATK/MATK, DMG, DEF down, ignore DEF, weakness bonus), times the damage that ally really deals per action this fight (an estimate that counts Jello's rats until there is history), times the turns it lasts. Ally buffs and Baton Pass go to whoever gains most (usually DRLa on one target, Jello on groups). Before this, buffs had a flat score and went to the lowest-HP ally, which made Oarebt and Mlem look useless.
- **Support check** (damage race: 3 light-hitting training dummies or 1, same battle time, lookahead bot): DRLa + Oarebt + Knot out-damages DRLa + Jello + Knot by ~59% on one target and ~23% on three; DRLa + Jello + Oarebt is the top damage team (+66% over DRLa + Jello + Soloko). Mlem adds ~12-15% over Soloko in that slot with DRLa, ~31% with Jello (his implant hits one random party element, Corrupted is ultimate-only; much of his value is defensive: the ATK/MATK/SPD saps). Losing teams are the ones with no damage dealer to boost (Knot + Mlem + Oarebt, Soloko + Mlem + Oarebt).
- Fights are tuned with the encounter's `scale: { hp, atk }` (ATK also scales MATK), so monsters other fights share keep their base stats.
- **Meadow Scuffle** (`alphaEasy`, forest): one wave, Mossling + Gale Wisp + Bolt Beetle, `scale` 1.4 HP / 1.45 ATK. Simple bot ~91%.
- **The Void Titan** (`alphaHard`): wave 1 = two Void Spawn (500 HP, fragile); wave 2 = Void Spawn (1000 HP), **Void Titan** (3000 HP, middle, weak to Earth + Fire since v0.3.5; left wave-2 Void Spawn Fire + Thunder; right one 1000 HP, Fire + Wind; all thick DEF, thin MDEF: see "The Void Titan is a magic fight"), Void Spawn. Titan cycle (5 moves): Crushing Blow (single), Withering Pulse (small Full AoE, DEF and MDEF -15% for 3T), Crushing Blow, **Gather Void** (telegraph: it deals +65% damage but takes +30% for 1T), **Void Nova** (big Full AoE). Cover cannot stop the AoEs, so Braced / Unyielding timing and burst during Gather Void matter. `scale` 1.25 HP / 1.15 ATK; simple bot ~76% (cavern). The team has no healing, so chip damage is permanent. Void Nova is ~44% of all damage the party takes here.
- **Sunscorched Dunes** (`desert`, Medium, desert): every enemy is weak to Water and Light, and most hits are Earth (so Mlem, weak to Earth, has a harder time). `scale` 0.95 / 0.95; simple bot ~77%.
  - Wave 1: two **Dust Scorpions** (Pincer / Venom Sting). **[Venom]** does nothing when applied; when it runs out (2 of the holder's turns) it bursts for 120% of the stinger's MATK. A Shield soaks the burst, and it fades if the stinger is defeated first (sims: ~60% burst, ~38% fade).
  - Wave 2: **Sand Scarab** (Horn Charge / **Carapace**: a Shield of 300% DEF on its boss, or itself if the boss is gone; `to: "boss"`) · **Dune Tyrant** (boss, 3400 HP) · **Mirage Cobra** (Searing Fang / **Heat Haze**: DMG taken -50% on itself until its next turn / Venom Spit).
  - Dune Tyrant cycle: Crushing Bite, Tail Sweep, **Burrow** (announced: underground until its next turn, so it cannot be targeted, is skipped by area and blast hits, rats and passives; it surfaces at the start of its turn), **Eruption** (190% on the ally its intent named; the biggest damage source of the fight). With no other enemy standing, Burrow becomes Sand Slam (`alone`), and if only hidden enemies are left they surface at once.
  - **Enrage** (`enrage: { at, moves, effects, say }`): the first time it drops to 50% HP it gets SPD +20% and DMG +15% for the rest of the fight and switches to a new cycle (Sandstorm: Full AoE + SPD -15% 2T, Crushing Bite, Burrow, Eruption 210%). The board shows an "Enraged!" banner and a red glow; the enemy info card lists the enraged moves in advance.
  - Sim tools (scratch): win rates per fight, and a mechanics report (venom applied/burst/faded, burrows, enrage reached, damage taken by source).
- **Tutorials** (`js/tutorial.js`): title-screen button; topics are listed in `FG.TUTORIALS`, text pulls numbers from `FG.BATTLE`. Screenshots live in `assets/tutorial/` (crops of the real board).
- Measure with `node tools/team-report.js [fights] [Name1,Name2,Name3] [encounterId]` (auto-play bot: see each fight above; humans should do at least as well).

**Self buffs:** a buff a unit gives itself during its own action does not lose a turn at the end of that action; it starts counting down on that unit's next turn (buffs given to other allies already tick on their own next turn).

### Tank damage pass (v0.3.2)
Target damage split for a team: damage dealer ~70%, tank 20-30%, support low to none. Logs and sims had the dealer at ~90% (Knot ~9%, Soloko ~15%). Knot: Headbutt 25 -> 50% DEF, Brawl & Brace 60 -> 130%, Counter 40 -> 60% (kept lower: it fires often on Hard, twice under [Unyielding]). Soloko about +30%: Batter Up 20 -> 26%, Gold Chain Lariat 45 -> 60%, Roulette Spin 150 -> 195%, Jackpot 80 -> 105%. Both still scale off DEF (Knot's DEF 115 is above his ATK 100). Sim over all six fights, dealer + tank + Oarebt: Knot 24-27% of the damage, Soloko 19-26%.

### S rank on Hard and recommended teams (v0.3.2)
All 20 teams simulated on each Hard fight (smart bot, 80-150 runs per team). With the old pars no team ever reached S on Meadow Hard (par 32) or Desert Hard (par 50), while the Titan (par 66) gave its best teams S in 16-23% of runs. New pars: Meadow Hard 42, Desert Hard 68 (Titan stays 66). Now the best team gets S in about 14-20% of good runs, weaker teams in 0-5%: S takes the right team and a tight rotation. Recommended teams (the guide's box, shared by Easy and Hard) are those best teams: Meadow and Desert DRLa + Oarebt + Knotanother, Titan DRLa + Oarebt + Soloko (Jello + Oarebt + DRLa reaches S slightly more on the Titan but loses 1 fight in 5). Note: DRLa + Oarebt is the core of every top team.

### Stat bands and shred (v0.3.5 step 1)
Rules in docs/BALANCE.md. DEF Down and DEF ignore now share one additive shred pool (they used to multiply); DEF Up multiplies the base on its own; a new "resist" bucket (per element, per damage type or all; cap 80%) sits after DEF. Enemy DEF / MDEF moved to tier bands (minion ~90-130, elite ~150-170, boss ~200, armored 280 on one side), each enemy with a clear physical / magic split; enemy HP was cut by the average damage ratio so teams without shred clear at about the same speed (Void Titan 3000 -> 1950 HP at 210 / 150, Dune Tyrant 3400 -> 2190 at 200 / 160; Carapace 300 / 400% -> 90 / 120% DEF). Hard HP scale: Titan 1.5 -> 1.42, Desert 1.25 -> 1.2. Smart-bot sims (30-40 runs, 7 teams, all 6 fights) match the old grades and action counts within noise; the no-sustain team on Titan Hard loses a bit more (23% -> 45%). Shred matters more: on Titan Hard, DRLa + Oarebt + Knot without Marked's shred now wins 22 / 30 (it was 29 / 30); with it, 30 / 30 either way, in ~68 actions instead of ~90.

### Threat pass (v0.3.5 step 2)
From the user's Desert Hard logs with Erlyn: "a snoozefest", enemies were no threat. Erlyn healed 70-92% of all damage taken (Meadow alone ~585 HP per 2 SP), and the team ended at 82-89% HP. New sim metric: the team's LOWEST total HP during a fight. Targets (smart bot, Hard): a tank team with no healing wins ~90%+ dipping to 35-45%; a healer team dips to ~50-60% and heals ~80% of what it takes; no sustain wins well under half. Changes: Erlyn Gentle Breeze 16 -> 12%, Wildflower Meadow regen 5 -> 3%, Healing Wind 14 -> 11%, Leaf Gust 5 -> 4% Max HP; Titan Hard ATK scale 1.4 -> 1.5, Desert Hard 1.1 -> 1.35. Tailwind lost its once-per-wave limit (a refilled gauge sat full and looked bugged). Results: healer teams on Titan / Desert Hard dip to 52-67% (was 63-78%), tank teams win 87-100% at 35-45%, no sustain 27-43%. Open: Meadow Hard (area burst) is a tank fight; Jello + Oarebt + Erlyn wins only ~13% there.

### Telegraphed heavy hits (v0.3.5 step 3)
The user approved trying telegraphed big hits so tanks and healers have something to answer, rather than the whole fight being even chip damage.
- A move with `heavy: true` (Void Nova, Eruption) shows its intent in red and pulsing, with the share of HP it will take now (`FG.calcDamage` on whoever really gets hit: the protector if covered; "up to" for an AoE). The targeted cards glow red, and the chat warns once per wind-up.
- Powers: Titan Normal Crushing Blow 85 (x2), Withering Pulse 35, Void Nova 100; Titan Hard enraged Void Nova 95 / 85, Crushing Blow 95. Tyrant Eruption 320 / enraged 350 / Hard 380; its other hits got smaller (Bite 85-100, Tail Sweep 40). Void Ward 110 (it scales off the Guard's DEF, now 90).
- The auto-player protects whoever a heavy single-target hit names first: Cover, single heals and single shields go to them (`heavyIds` in `FG.autoChoose`).
- Meadow is the first fight, so it has only one AoE (Whirlwind); Spore Shot and Static Jolt hit one target. Meadow Hard atk 1.6.
- Sims (smart bot, Hard, win / lowest team HP): Desert: Knot team 100% / 45%, Erlyn + DRLa + Oarebt 93% / 59%, no sustain 0-53%. Titan: Knot 100% / 36%, Erlyn teams 100% / 35-68%, no sustain 0-87%. Meadow: Knot 100% / 53%, Erlyn + DRLa + Oarebt 93% / 46%; Jello + Oarebt + Erlyn is still weak there (20%: too slow, about 130 actions).

### DMG Res replaces per-element RES (v0.3.5 step 4; first called DMG RED)
The user found per-element resistance too niche and annoying. It is gone; instead **DMG Res** (`dmgReduction`, "DMG Res +15%")
is a plain damage reduction, the mirror of DMG Up, in its own multiplier after DEF (`FG.damageReduction`, cap 90%: the old
damage-taken floor, so Knot's numbers did not change). DMG Taken is now only for vulnerability. Knot's [Braced] (30% self,
15% allies) and Unyielding (50% allies), Heat Haze and the Tank preset's Provoke moved onto it. Erlyn's [Wildflower Meadow]
now also gives DMG Res +15%. Sims (Hard, win / lowest team HP): Erlyn + DRLa + Oarebt 100% everywhere, lowest 51-61%
(was 93-100%, 46-59%); Jello + Oarebt + Erlyn on Meadow 20% -> 47%; tank teams unchanged.

### Pace and Meadow pass (v0.3.5 step 5)
From the user's Desert Hard run (Jello + Oarebt + Erlyn): 55 actions and the Tyrant not yet at half; the Carapace shield felt absurd on both tiers. Target: Hard fights take at most about 70-80 actions.
- Measured (smart bot): Desert Hard took 72-111 actions (healer teams the slowest), Titan Hard 67-115; Meadow Hard was already 34-61. Jello is not the problem (240 damage per turn against DRLa's 261); a healer team has one damage dealer, and Jello was down more often.
- Desert Hard scale hp 1.2 -> 1.0, atk 1.35 -> 1.5; Carapace 90 -> 50 (Normal), 120 -> 65 (Hard): a recast refills it to full. Titan Hard hp 1.42 -> 1.1, atk 1.5 -> 1.8 (shorter fights favour no-sustain teams, so the hits got harder); Titan Normal hp 1.25 -> 1.0 (it ran up to 78 actions, and Hard must stay tougher), par 60 -> 52.
- Results (Hard, actions / lowest team HP): Desert: Erlyn teams 67-70 / 59-71%, Knot teams 53-60 / 31-50%, no sustain 58% wins. Titan: DRLa + Oarebt + Erlyn 63 / 61%, Knot 55-68, no sustain 17-67% wins; Jello + Oarebt + Erlyn is still about 88 there (DRLa hits the Titan's Water weakness, Jello does not).
- Erlyn's [Wildflower Meadow] is now ONE buff on Erlyn (it counts his turns, so a fast dealer no longer burns it down) that covers the party: `allyGuard` 15% DMG Res and `allyRegen` 3% of his Max HP at the end of each ally's own turn (js/engine/battle.js tickEffects).

### The Void Titan is a magic fight (v0.3.5 step 6)
The user felt Jello and Mlem were outshone by DRLa and Oarebt, and the Desert already favours DRLa (Water weakness everywhere). So the Titan fight now favours magic and Mlem:
- Every enemy there has thick DEF and thin MDEF: Void Spawn 140 / 60 (was 90 / 90), the Titan 270 / 110 (was 210 / 150). Guard's Void Ward shield on Hard 110 -> 75 (it scales off the higher DEF).
- No Water or Light weakness anywhere: Titan Earth + Fire, Void Spawn Fire + Wind, the Tide spawn Fire + Thunder. Light gets a weakness only through Mlem's implant (with Jello + Oarebt both Light, it is always Light), and his Cosmic hits count against it.
- Scales: Normal hp 1.0 -> 0.85, Hard hp 1.1 -> 0.95, atk 1.8 -> 1.7.
- Sims (actions / lowest team HP): Normal: Jello teams 33-55, DRLa + Oarebt + Erlyn 76. Hard: Jello + Mlem/Oarebt + Erlyn 67-70 / 56-58% (all A or better), Jello + Mlem + Knot 55, DRLa + Oarebt + Erlyn 86 (A 50%), DRLa + Oarebt + Knot 73 / 18%, no sustain 33-58% wins. The guide now recommends Jello, Mlem and Erlyn.

### Core debuffs keep their slot (v0.3.5 step 7)
A character's signature debuff is `core`: [Rats] (every stack type), Mlem's implanted Weakness and DRLa's [Marked]. It takes one of the 5 debuff slots but is never the one pushed out: a new debuff pushes out the oldest generic one instead, and if all 5 are core nothing is pushed (the unit goes over the limit). Found in a Hard Titan log (Jello / Erlyn / Mlem, won in 54 actions, A): the Titan's own Vulnerable from Gather Void pushed the implant off. A named buff opts in with `core: true` (data/buffs.js).

### 10 slots, core in front (v0.3.5 step 8, a trial)
Buff and debuff slots 5 -> 10 each. Core is now the default for every named effect in data/buffs.js (Soaked, Corrupted, Riptide, Braced, Meadow, Rallying Cheer…), plus stacks, the implant and Cover; generic = the plain +X% / -X% effects and the status effects anyone can give (`generic: true`: Asleep, Paralyzed). On the card each side shows core effects in front (bigger, gold ring) and the generic ones fanned out behind them, overlapping, each hoverable (it lifts on hover). Sims (smart bot, 20 fights, Titan Hard and Desert Hard, 5 teams): no measurable change from 5 slots.

### 5 core + 5 generic slots, new card layout (v0.3.5 step 9)
The 10-slot trial was too crowded. Each side now has two pools: 5 core slots (`coreSlots`) and 5 generic ones (`maxBuffs` / `maxDebuffs`); a new effect only pushes out the oldest of its own pool. Card layout: the role icon moved to the bottom-left corner (same size as the ultimate gauge), so the status columns start at the top. Core effects are rounded squares with a gold border, stacked and centred on the card's edge; generic ones are round, on the outer side, each level with the gap between two core icons (alone, they stack against the edge). Enemy buffs start lower so the letter badge stays clear.

## Fight logs (balancing from real play)
- The result screen has **Export log**: a JSON file (`js/battle-log.js`) with the seed, the team, every player decision (who acted, the ability and target, which options were usable, think time, and the whole board at that moment: HP, energy, SP, buffs with turns left, stacks, enemy intents, burrowed/enraged), the final board, the result screen stats and score, and the full event stream and battle log.
- The engine is deterministic, so `node tools/replay-log.js <file> [--steps]` replays the fight exactly and checks it ends the same way. After a balance change the same replay shows how those choices would play out now.
- The scoreboard names the stage and its difficulty and gives each ally a **Support** bar next to Damage dealt: *boost* (the extra damage the others did because of this ally's buffs on them and debuffs/implanted weaknesses on the target, worked out per hit by recalculating it without that ally's effects; never your own buffs), *shield* (damage soaked by shields this ally gave; a Shield remembers its giver) and *heal*. Ribbons go to the single best in damage, support and damage taken. Both numbers are on each damage event (`boost`, `shielded`) and in the exported log's stats.
- Balance pass from real logs (v0.3.1): Soloko teams won 100% of both Medium fights once shields stopped expiring (hits a shield soaked still filled Lucky Seven, so Jackpot re-shielded about 7 times a fight). Fix: only hits that get through count, Jackpot's shield 60% -> 35% DEF (later 45%); Chip In stays 80%. Simple bot now: Easy 91.5%, Titan 75%, Desert 77%; Soloko teams ~85%. Desert par 60 -> 45 (players cleared it in 36-46 actions, so S came too easily).
- **Easy / Hard tiers** (v0.3.1): every alpha fight is its Easy tier; `FG.HARD_FIGHTS` (data/enemies.js) builds a Hard twin `<id>Hard` with a stronger `scale` (hp, atk, and now def and spd), each enemy swapped for an `<enemy>Hard` version with changed moves and a `hardNote` shown on the briefing, its own par, blurb and "Hard:" tips. The stage list shows each stage once; an Easy / Hard switch sits on the briefing. Hard keeps its own best score, its own log id, and shows "· Hard" by the wave counter.
  - Hard mechanics: Meadow (Spore Shot slows, Drowsy 50%, Tattering Gale lowers DEF, Rally Hum +40% for 3T, Static Jolt can paralyze; only one AoE, Whirlwind, since it is the first fight); Titan (Siphon saps ATK/MATK, Void Ward shields the Titan, the Titan enrages at 40% with Void Nova twice a cycle); Desert (harder Venom, thicker Carapace, Sand Spray slows, Heat Haze also +30% damage, the Tyrant enrages at 60% with a Venom Sweep).
  - Tuning target, the lookahead bot (it clears about as fast as real players): Hard should be dangerous unless you bring a tank. Hard win rates (no tank / Knot / Soloko): Meadow 32 / 78 / 78, Titan 48 / 61 / 72, Desert 32 / 76 / 81, lowest party HP 4-45%. Easy stays tuned on the simple bot (~75-90%).
- Knot's [Braced] also gives every ally -15% damage taken while it is up (wave start, Brawl & Brace, ultimate). Soloko's Jackpot shield is 45% DEF (Lucky Seven still ignores hits a Shield fully soaks: passive flag `onlyHurt`).
- Locked fights are hidden from Casual Battle (still in the data for tests; `?dev` shows them).
