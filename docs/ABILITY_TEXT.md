# Ability text template

Approved by the creator on 2026-12-15. **Not applied yet:** the kits, the text generators (`FG.describeAbility`,
`FQText.describe_ability`) and the "wording rules" test still follow the older rules in DESIGN.md, "Ability wording".
When the kits are rewritten, this file replaces those rules. Only the wording changes, never the numbers or mechanics.

## Vocabulary

One word per mechanic, one mechanic per word, for players, docs, code comments and both agents. Never use a synonym.
A new mechanic gets its word here **before** it goes into a kit.

### Attack shapes (the keyword that opens a damage line)

| Keyword | Definition (shown when the keyword is opened) |
|---|---|
| **Single** | Hits one enemy. |
| **Blast** | Hits one enemy, and adjacent enemies for 50%. |
| **Full** | Hits every enemy for the full amount. |
| **Split** | Hits every enemy. The damage is shared evenly between them. |
| **Random xN** | Hits N times, each on a random enemy. |

- **Area attack** means Blast, Full or Split. "AoE" and "adjacent AoE" are not used in player text.
- Debuffs land on each enemy hit at full strength, whatever its share of the damage. The exception is written "on the
  main target".
- A different number is not a new shape: a Blast with 70% to adjacent is written "Blast (70%)".
- An ability with two shapes gets one line per version (see Ashfall).
- Enemy attacks use the same keywords, read from their side.
- **New shape?** Answer: who is hit, how much does each take, how many hits? If no keyword fits, add one here first.

### Targets (the keyword that opens a line without damage)

**Self**, **One ally**, **All allies**, **One enemy**, **All enemies**. "Another ally" excludes the character using it.
**Adjacent** is directly beside the target. **Main target** is the one the player picked.

### Actions

| Word | Meaning |
|---|---|
| **Inflict** | Put a debuff or a harmful stack on an enemy. |
| **Grant** | Give a buff or Shield to an ally. |
| **Gain** | The character receives a buff, stack or energy. |
| **Restore** | Give back SP. |
| **Heal** | Give back HP. |
| **Consume** | Use up stacks or a meter. |
| **Detonate** | Consume a damaging effect and deal its damage now. |
| **Extend** | Add turns to an effect. |
| **Cleanse** | Remove debuffs from an ally. |
| **Dispel** | Remove buffs (enemies do this to allies). |
| **Implant** | Add an elemental weakness to an enemy. |

Cleanse and Dispel only remove shared effects, never unique [bracketed] ones.

### Combat terms

| Word | Meaning |
|---|---|
| **Follow-up** | An extra attack after an ally's action. |
| **Counter** | An attack back after being hit. |
| **Riposte** | An attack back after a dodge. |
| **Dodge** | The attack misses: no damage, and it does not count as a hit. |
| **Shield** | Absorbs damage before HP. |
| **Pierce** | Ignores Shields. Not the same as "ignores 20% of DEF". |
| **Lifesteal** | Heals for part of the damage dealt. |
| **Taunt** | Buff on an ally: enemy Single attacks must target them. |
| **Provoke** | Debuff on an enemy: its Single attacks must target whoever inflicted it. Wins over Taunt. |
| **Stack** | A countable effect. Always "2 [Dread]". |
| **Limit N** | Only N can be active at a time; a new one replaces the old. |
| **Triggered** | A named attack set off by a passive, with its own entry (Jackpot). |
| **Meter** | A value that fills up to a maximum ([Pyre], [Tailwind]). |
| **Turn / Wave / Fight** | One character's turn / one group of enemies / the whole battle. |

### Keeping it true

Labels must come from the ability's data, the same data the engine uses to deal the damage, so they cannot disagree.
- One list of shapes in code (keyword, definition), used by characters, enemies and both generators.
- Shapes fixed inside passive code (Jackpot, the [Rats] detonation) move into the data.
- A test fails on an ability with no known shape, a handwritten text that does not match its data, or an unlisted synonym.
- **Required for the short style:** players can open the definition of every keyword from the ability card, desktop and
  phone. Where and how is a UI proposal for the creator.

## Format

Keywords carry the meaning. Never explain a keyword inside an ability; its definition does that.

**Name** `Type` `Cost or gain`
**Shape or target:** damage. Effects. Limit.

- **Tags:** `Basic` / `Skill` / `Ultimate` / `Passive` / `Triggered`, then `+1 SP`, `2 SP` or `100 Energy`.
- **Order:** requirement or HP cost, damage, effects on enemies, on allies, on self, limit.
- **Passives:** one line per trigger, **Trigger:** effect. Triggers are a few words: "Wave start", "Soloko is hit".
- **Effects:** every effect the kit uses, defined once under the kit, with all its conditions.

| Mechanic | Always written as |
|---|---|
| Damage | **Single:** 95% ATK Water Physical damage. |
| More against a state | 130% MATK Fire Magic damage, or 160% against Burn. (the total, not the bonus) |
| Scaling | ..., +35% MATK per [Dread] on the target. |
| Requirement | Requires 1 [Pocket Rats]. / Requires [Rats] on the target. |
| HP cost | Costs 12% of current HP. |
| Debuff | Inflicts DEF -20% (3 turns). |
| Buff on an ally | **One ally:** Grants ATK +35% (4 turns). |
| Buff on self | Gains [Braced] (2 turns). |
| Chance | 75% chance to inflict 1 [Rats]. |
| Stacks | Inflicts 2 [Dread]. / Gains 1 [Flourish]. / Consumes all [Dread]. |
| Heal | **One ally:** Heals 12% of Erlyn's Max HP. |
| Shield | **All allies:** Grants Shield (80% DEF). |
| SP and energy | Restores 3 SP. / Gains 8 energy. |

## General rules

- **Durations** in brackets: (3 turns). "3T" only on small icons.
- **[Square brackets]** only for effects unique to one character. Shared effects (Burn, Taunt, Provoke, Paralyzed) are
  plain coloured words.
- **Names:** the character's name, never he or she. In a kit, "Gains" always means the character using it.
- A meter and the buff it gives need different names. Erlyn (approved): **[Tailwind]** is the meter, **[Updraft]** the
  extra turn it grants. Both are called [Tailwind] in the game until the rewrite.
- **Check that a new name is free** (data/, docs/, Gauntlet perks) before proposing it.
- **Stat changes** are signed, after the stat: ATK +35%, DEF -20%.
- **No flavour in rules.** Flavour may sit in a separate italic line.
- Words not used: gives, spends, cashes in, regenerates (SP), worth.

## Reference kits (approved 2026-12-15)

### DRLa, Water Fighter
- **Lazy Jab** `Basic` `+1 SP` **Single:** 40% ATK Water Physical damage.
- **Eyes on You** `Skill` `1 SP` **Single:** 95% ATK Water Physical damage. Inflicts [Marked] (3 turns). Limit 1.
- **Undertow** `Skill` `2 SP` **Single:** 230% ATK Water Physical damage. Inflicts [Soaked] (3 turns). Gains [Riptide]
  (3 turns).
- **Monsoon Reap** `Ultimate` `100 Energy` **Blast:** 285% ATK Water Physical damage. Inflicts [Marked] (3 turns) on the
  main target. Gains 3 [Tidal Charge].
- **Wait For It** `Passive`
  - **Fight start:** Gains 1 [Tidal Charge].
  - **Wave start:** Inflicts [Marked] (3 turns) on the boss, or on a random enemy if there is none.
  - **Another ally hits the [Marked] enemy:** Consumes 1 [Tidal Charge] to Follow-up. Gains 8 energy. Once per action.
- **Follow-up** `Triggered` **Single:** 140% ATK Water Physical damage.
- Effects: **[Marked]** DEF -30%. **[Soaked]** Water damage taken +20%. **[Riptide]** Damage dealt +25%.
  **[Tidal Charge]** Stack, max 3.

### Jello, Light Mage
- **Cheese Toss** `Basic` `+1 SP` **Single:** 33% MATK Neutral Magic damage. 75% chance to inflict 1 [Rats].
- **Call the Pack** `Skill` `1 SP` **One enemy:** Requires 1 [Pocket Rats]. Consumes all [Pocket Rats] to inflict as many
  [Rats]. Extra [Rats] go to random enemies; [Pocket Rats] with no room left are kept.
- **Gnaw** `Skill` `2 SP` **Single:** Requires [Rats] on the target. 55% MATK Light Magic damage per [Rats] on the target.
  Inflicts 1 [Rats].
- **Infestation** `Ultimate` `100 Energy` **All enemies:** Inflicts 2 [Rats], then Detonates all [Rats].
- **I love rats** `Passive`
  - **Wave start:** Sets [Pocket Rats] to 3.
  - **Enemy turn ends:** Inflicts 1 [Rats] on that enemy.
  - **[Rats] Detonate:** Gains 1 [Pocket Rats] and 8 energy. Each stack has a 30% chance to be inflicted again.
  - **Enemy with [Rats] is defeated:** Its [Rats] move to a random adjacent enemy.
- Effects: **[Rats]** Stack, max 5. Detonates at the start of the target's turn. **Blast:** 30% MATK Light Magic damage per
  stack. **[Pocket Rats]** Stack, max 9.

### Saffra, Fire Mage
- **Cinder Flick** `Basic` `+1 SP` **Single:** 75% MATK Fire Magic damage. Inflicts Burn (2 turns).
- **Pyre Ward** `Skill` `1 SP` **One ally:** Grants [Pyre Ward] (3 turns). Limit 1.
- **Flare** `Skill` `2 SP` **Blast:** 130% MATK Fire Magic damage, or 160% against Burn.
- **Ashfall** `Ultimate` `50+ Pyre` Consumes all [Pyre].
  - **50 to 99 [Pyre], Split:** 150% MATK Fire Magic damage, +4% per [Pyre] consumed.
  - **100 [Pyre], Full:** 250% MATK Fire Magic damage.
  - Then Detonates Burn on each enemy hit.
- **Kindling** `Passive`
  - **Wave start:** Gains 30 [Pyre].
  - **Ally loses HP:** Gains 6 [Pyre] per 10% Max HP lost. Max 15 per action.
  - **Ally drops below 30% HP:** Gains 10 [Pyre].
- Effects: **[Pyre]** Meter, max 100. Replaces Energy for Ashfall. **[Pyre Ward]** When hit, Counters with 40% MATK Fire
  Magic damage and Burn (2 turns). HP lost gives double [Pyre]. **Burn** 40% MATK Fire Magic damage at the start of each
  turn.

### Soloko, Thunder Tank
- **Batter Up** `Basic` `+1 SP` **Single:** 26% DEF Thunder Physical damage.
- **Gold Chain Lariat** `Skill` `1 SP` **Single:** 60% DEF Thunder Physical damage. Gains DEF +30% (3 turns).
- **Chip In** `Skill` `2 SP` **All allies:** Grants Shield (80% DEF).
- **Roulette Spin** `Ultimate` `60 Energy` **Single:** 195% DEF Thunder Physical damage. Inflicts ATK -20% (3 turns).
- **The House Always Wins** `Passive`
  - **Wave start:** Gains 3 [Lucky Seven].
  - **Soloko acts:** Gains 1 [Lucky Seven].
  - **Shielded ally is hit:** Gains 1 [Lucky Seven].
  - **Soloko is hit:** 35% chance to inflict Paralyzed (1 turn) on the attacker.
  - **7 [Lucky Seven]:** Consumes all and triggers Jackpot.
- **Jackpot** `Triggered` **Split:** 300% DEF Thunder Physical damage. **All allies:** Grants Shield (45% DEF).
- Effects: **[Lucky Seven]** Stack, max 7. **Paralyzed** SPD -10%. 40% chance to lose each turn. **Shield** Absorbs damage
  before HP. Lasts until broken.

## Applying it

1. Build the shape list and its test first ("Keeping it true"). Then generate ability text from the ability data wherever possible, so the numbers cannot drift. Handwrite only passives
   and unusual rules.
2. Update both generators, the kits in `data/characters.js` and the definitions in `data/buffs.js`.
3. Replace the "wording rules" test with one that rejects wording outside this template.
4. Regenerate Godot's data and golden records, then check the text on the ability cards and profiles, desktop and phone.
