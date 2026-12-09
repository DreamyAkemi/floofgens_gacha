# The Gauntlet (Endless mode): design brainstorm

Status: **first playable build** (see "What's built so far" at the end). Points marked **(decide)** still need a call.

**Decided:** in the game the mode is called **the Gauntlet**. The code and files still say "endless" (`FG.Endless`, `data/endless.js`).

## The loop

```
Pick 3 characters ──► Round 1 ──► choose 1 of 3 items (1 reroll) ──► Round 2 ──► ... ──► Round 10 = victory (or until wiped)
```

### A round
- The field holds **3 enemies** at a time, like a normal wave.
- Each round has a **queue of 5 to 10 enemies**. The last one is always the **boss**.
- When an enemy dies, the next one in the queue **drops into its empty spot** right away (with a little landing animation).
  The board shows how many are left in the queue, and the boss's portrait waiting at the end.
- **Beating the boss ends the round.** Any minions still standing flee. This rewards a player who rushes the boss once it's out.
- Queue length grows with the round: R1 has 5 enemies, R10 has 10.

### Between rounds
- **Item pick:** 3 items are offered and the player keeps 1. They can **reroll once** per pick, which replaces all 3 with 3 different perks (never one it replaced). Prismatic picks cannot be rerolled.
- **Health: decided, HP carries over** from round to round, with no free healing in between (only items heal between rounds).
- **Fallen allies: decided, they stay down** for the rest of the run, unless an item revives them.
- **Decided: everything on an ally carries over**, like the next wave of a normal fight: energy, buffs, debuffs, Shields,
  a character's own resource (Pocket Rats, Lucky Seven, Tidal Charge, Tailwind's gauge), the party's SP, and rats still riding
  an ally. Two exceptions: **Venom** goes (it dies with its stinger, and the stinger has left), and a debuff an enemy put on
  you counts down on your own turns from then on. Effects a character gets "at the start of every wave" still come at the
  start of each round on top (Knot is Braced again); Jello's Pocket Rats keep the carried count if it beats his starting 3.
  The **action counter** runs on across the rounds too.
- Buffs and debuffs clear.

### Difficulty curve
The `scale` multipliers the encounters already use (HP, ATK, DEF, SPD), set per round:

| Round | Feels like | HP | ATK | DEF | Boss HP (on top) |
|---|---|---|---|---|---|
| 1–3 | a walk in the park | 0.45 → 0.65 | 0.5 → 0.72 | 0.6 → 0.8 | ×0.5 → ×0.6 |
| 4 | warming up | 0.85 | 0.95 | 0.92 | ×0.7 |
| 5 | Hard | 1.05 | 1.2 | 1.02 | ×0.8 |
| 6–7 | harder | 1.3 → 1.55 | 1.45 → 1.7 | 1.1 → 1.16 | ×0.85 → ×0.9 |
| 8–10 (2 bosses) | very very hard | 1.8 → 2.35 | 1.9 → 2.3 | 1.2 → 1.26 | ×0.8 → ×0.9 |

**Decided (playtest feedback):** the first 3 rounds are very easy, building up to Hard by Round 5, then much harder.
Bosses get their own HP multiplier on top of the round's (`scale.boss`, Endless only) so an early boss isn't a wall:
the Round 1 boss has about a quarter of its normal HP. Simulated runs (`node tools/endless-sim.js`, random perks, the
auto-player) clear R1–3 every time and mostly fall between R4 and R7.

### Which enemies
- Each round has a **theme** (biome): Meadow, Cavern, Desert, then Snowfield (we have the background already).
  Rounds cycle through them, so R1 Meadow, R2 Cavern, R3 Desert, R4 Snowfield, R5 Meadow again but harder.
- The queue is drawn at random from that biome's monsters, using the run's seed.
- From R5 on, **elite** enemies can appear: a normal monster with one extra trait (Armored, Swift, Vampiric, Splitting…).
- **Bosses:** at least 5 (see "Bosses" below), mixed and matched in later rounds, and **two bosses at once** from R8 or so.

### Score and ending
- **Decided: Round 10 is a win** (for now), with the result screen and a grade. True endless past R10 can come later.
- The score is mainly the round reached, then speed. The run's best is saved per team, like the current fights.
- Run history: team, round reached, items taken (fun to look back on).

### Saving a run
- The run saves automatically: team, round, items, HP and energy, and the seed.
- **Mid-fight saving is possible too:** the fight log already records the seed and every decision, and the engine is deterministic.
  Resuming replays the decisions instantly and you're back exactly where you left. Everything still works if the tab closes
  mid-turn. One saved run at a time, with "Continue run" / "Abandon run" on the Endless screen.

## Bosses

Full kits (moves, stats, minions), the new common enemies and elites: **[ENDLESS_ENEMIES.md](ENDLESS_ENEMIES.md)**.

**Decided:** at least 5 bosses, mixed and matched for later rounds, sometimes two at once. We have 2 already
(the Void Titan and the Dune Tyrant). **Decided:** the 6 new bosses below are approved, for 8 in all.

Each boss follows the rules the current ones do: one **mechanic** that defines it, a **heavy hit** that's telegraphed in red, an
**answer** the player can find, and an **enraged** phase below half HP. Each one also needs a portrait and a few minions of its own.

| # | Boss | Biome | Mechanic | The answer |
|---|---|---|---|---|
| 1 | **Queen Bloomthorn**, a giant carnivorous flower | Meadow | Plants **Seedlings** (small summons). A Seedling left alive 2 turns blooms and fully heals her by 15%. Pollen Storm can put the whole party to sleep. | Area damage and kill priority: clear the Seedlings or the fight drags on forever |
| 2 | **Frostmaw**, a yeti | Snowfield | Hits add **Frostbite** stacks; at 3 stacks an ally is **Frozen** (loses a turn). Heavy: **Avalanche** on the whole party. Enraged: Ice Armor (huge DEF that **Fire** hits shatter) | Cleanses, Fire damage, and Shields or DMG Res ready for the Avalanche |
| 3 | **The Crystal Hoarder**, a geode crab | Cavern | Its shell **reflects one element**, shown on the card, and the element changes every turn. Hitting it with that element hurts you instead | Read the card, then switch who attacks. Rewards a team with several elements |
| 4 | **Sol & Luna**, twin moths (a 2-in-1 boss) | any | Two bosses at once. If one falls, the other **revives it at full HP** after 2 turns unless it dies too | Split damage evenly and finish both close together. Area attacks shine |
| 5 | **Thunderkite**, a storm bird | Snowfield / any | Very fast: acts **twice per round**. Marks the fastest ally with **Static**, and the heavy hit lands on them next | SPD Down slows it. Cover or Shield the marked ally, or hold off fast moves |
| 6 | **The Hollow King**, a void knight | Cavern | Gets **stronger every time an enemy dies** (+10% damage per fallen ally of his), so the queue fuels him | Burst him down early, or leave his minions alive (a real dilemma) |

**Double-boss pairings for R8–10** (they combo): Bloomthorn + Frostmaw (healing behind an armored wall), Crystal Hoarder + Thunderkite
(read the shell while dodging the fast one), Hollow King + any boss (the second one feeding him when it falls), Sol & Luna as their own pair.

**New minions needed:** a Snowfield set of 3–4 (for example a Frost Pup that's fast and fragile, an Ice Golem that's tanky and
shields others, and a Snow Owl that debuffs), plus 1–2 minions tied to each new boss (Seedlings, crystal shards, void squires…).
**Art:** each new boss and minion needs a portrait, like the current enemies.

## Items

> **The perks in the game right now, by rarity: [GAUNTLET_PERKS.md](GAUNTLET_PERKS.md)** (generated from the data).
> The lists further down in this section are the original brainstorm; some ideas changed when built, some aren't built.

**Decided:** the perks are **items**, kept in the item bar on the right of the battle screen. They are Endless-only, and they are
**not buffs**: they take no buff slot, show no icon on the cards, and work quietly in the background, like a character's passive
(reacting to a kill, a hit, a heal, an ultimate, a turn start). The normal fights don't use them.

### Tiers and the item pick
**Decided:**
- Four tiers: **Bronze**, **Silver**, **Gold** and **Prismatic**.
- Each pick first rolls a tier, and **all 3 items offered are that tier** (never a mix).
  The odds get better the further you go (`tierChances` in `data/endless.js`): after Round 1 it is
  Bronze 57 / Silver 31 / Gold 12, rising to 0 / 35 / 65 after Round 8. **No Bronze from the pick after Round 6 on.**
  **Prismatic is never rolled.**
- **The reroll rolls the tier again too** (a Bronze offer can reroll into Gold, or a Gold one down to Bronze).
- **The picks after Rounds 3, 6 and 9 are always Prismatic** (`prismaticAfterRounds`), so a full party gets all 3 of its
  character perks over a run, one at a time.
- **Prismatic = character items only**, and really strong. A party of 3 has exactly 3 of them, so a Prismatic pick offers one per
  party member. Each can only be taken once: if fewer than 3 are left (taken already, or a party of 1 or 2), the rest of the
  offer is filled with Gold items so it still shows 3 (and if none are left, the pick is a Gold pick).
- **Placeholder icons** for now: one simple icon per tier (a bronze, silver, gold and rainbow gem). Real item art can replace them later.

**No stacking (decided):** every perk can be taken once per run, and is never offered again. If a rarity runs out of perks
for you, its pick moves to the nearest rarity with 3 left (better first).

**Mini-bosses (decided):** every round has one, on top of the round's size: a common enemy of the round's theme with a bit more
HP, attack and defence (`miniBoss` in `data/endless.js`), a gold rim and a "Mini-boss" tag. It never opens a round and always comes
before the bosses. Defeat it and it drops an extra perk pick **on the spot**: the fight pauses until you take one (its own
reroll too), and the perk works right away (stats, Max HP, damage...; anything that happens "at the start of each round"
starts next round). The pick is saved with the round's decisions, so a resumed round replays it at the same moment. If the
mini-boss falls on the very action that wins the round, its pick comes after the round instead, before the round's own. Its odds (`miniTierChances`): never Prismatic, little Gold (3% in Round 1 up to 25% in Round 10), no Bronze from
Round 6 on. If you beat the boss while it is still standing, it flees with its perk.

**Decided: in the game they are called perks.** One icon per rarity (no art per perk). The code still says "items".

**The perks** sit in the top-right corner of the board (the side bar is gone, in every mode). One group per rarity on a
single line, Bronze to Prismatic; the perks of a rarity overlap like a fanned hand of cards, with enough of each showing to
hover it (a long tap on phones, later). Perks that trigger light up for a moment.
- **Decided: items can never be tampered with.** No enemy, boss or effect can disable, steal, hex or remove an item.

### Plain power (Bronze)
| Item | Effect |
|---|---|
| Sharpened Claws | ATK +10% |
| Starry Notebook | MATK +10% |
| Thick Fur | DEF and MDEF +12% |
| Snack Stash | Max HP +10% |
| Zoomies | SPD +5 |
| Lucky Pebble | Damage dealt +6% |

### Skill points
| Item | Tier | Effect |
|---|---|---|
| Piggy Bank | Bronze | Max SP +1 |
| Head Start | Bronze | Start every fight with +2 SP |
| Fortune Cookie | Silver | 20% chance a skill costs no SP |
| Overflow Jar | Silver | When you gain SP at max, the ally with the least energy gains 10 energy instead |
| Golden Acorn | Gold | Every 3rd skill each fight costs no SP and hits 30% harder |

### Ultimates and energy
| Item | Tier | Effect |
|---|---|---|
| Charged Bell | Bronze | Allies start each fight with 30% ultimate charge |
| Static Socks | Bronze | +3 energy each time an ally is hit |
| Encore | Silver | After an ultimate, the next ally to act gains 15 energy |
| Echo Crystal | Gold | The first ultimate each fight is cast twice (the second at 50% power) |
| Overcharge | Gold | Ultimates cost 20% less energy |

### Elements and weakness
| Item | Tier | Effect |
|---|---|---|
| Prism | Bronze | Weakness hits deal +15% |
| Element badges (one per element) | Bronze | Allies of that element deal +15% (stackable) |
| Rainbow Scarf | Silver | Your party counts as weak-hitting every enemy for the first hit of each fight |
| Harmony Charm | Gold | +8% damage for each **different** element in the party (3 elements = +24%) |
| Mono Pact | Gold | If all 3 allies share an element: +35% damage. Otherwise nothing |

### Kills and the enemy queue (endless-specific)
| Item | Tier | Effect |
|---|---|---|
| Momentum | Bronze | Each kill gives the killer 15 energy |
| Welcome Mat | Bronze | Enemies that drop into the field start with DEF -20% for 2T |
| Spoils | Silver | Each kill restores 1 SP |
| Ambush | Silver | Enemies that drop in take 10% of their Max HP straight away |
| Chain Reaction | Gold | When an enemy dies, 25% of the overkill damage hits a random enemy |
| Bounty Board | Gold | +3% damage for each kill this round (resets each round) |

### Healing and survival
With HP carrying over and fallen allies staying down, these are the only way to recover between rounds.
| Item | Tier | Effect |
|---|---|---|
| Comfy Blanket | Bronze | Heal 15% of Max HP between rounds (stackable) |
| Herbal Tea | Bronze | All healing +15% |
| Vampire Fang | Silver | Allies heal 8% of the damage they deal |
| Second Wind | Silver | Once per round, the first ally to fall gets back up with 30% HP |
| Bubble Wrap | Silver | Every ally starts each fight with a Shield of 15% of their Max HP |
| Phoenix Feather | Gold | Once per run, when the party wipes, everyone revives with 50% HP. Then it burns away |

### Buffs and debuffs (to rework: "kinda meh")
| Item | Tier | Effect |
|---|---|---|
| Lingering Scent | Bronze | Buffs your party gives last 1 turn longer |
| Sticky Paws | Bronze | Debuffs your party applies last 1 turn longer |
| Extra Pocket | Silver | +1 generic buff slot and +1 generic debuff slot |
| Cleansing Bell | Silver | At the start of each ally's turn, remove 1 debuff from them (30% chance) |
| Venom Glands | Silver | Your Venom, Soaked and Corrupted are 25% stronger |
| Contagion | Gold | When an enemy with a debuff dies, its debuffs spread to the enemy that drops in |

### Role items (Gold; stronger the more of that role you bring)
| Item | Effect |
|---|---|
| Fighter's Belt | Fighters' basic attacks hit twice (the second at 40%) |
| Mage's Hat | Mages' skills deal +20% |
| Saboteur's Kit | Saboteurs' debuffs have +25% chance to land, and DEF Down shreds 10% more |
| Support's Whistle | Buffs from Supports also give +10 energy |
| Tank's Banner | Tanks take 20% less damage and counter 20% of the damage they take |

### Character items (Prismatic; only offered if that character is in the party)
One for each character, built around their kit, and really strong. To theorycraft together; these first samples are a starting point:
| Item | Effect |
|---|---|
| Cheese Wheel (Jello) | Jello starts each fight with 6 Pocket Rats instead of 3, and Rats stack to 7 |
| Megaphone (Oarebt) | Baton Pass also gives the ally 20 energy |
| Lucky Dice (Soloko) | Lucky Seven triggers on 6 or 7 |
| Pressed Flower (Erlyn) | Wildflower Meadow lasts 1 turn longer and heals 5% instead of 3% |
| Tide Pearl (DRLa) | Follow-up attacks apply Soaked |
| Spiked Collar (Knotanother) | Counters deal +40% and apply DEF Down |
| Malware.zip (Mlem) | 2 implants per enemy, ultimate implants on every enemy hit, implants +2T and +25% weakness damage, Mlem +30% Max HP and +40% Cosmic DMG |

### Cursed items (Gold, big upside with a catch)
| Item | Effect |
|---|---|
| Glass Cannon | Damage dealt +50%, Max HP -30% |
| Sugar Rush | SPD +20, but all healing received -30% |
| Blood Pact | Ultimates are free every 3rd turn, but cost 10% of the caster's HP |
| Gambler's Coin | Every hit is ×2 or ×0.5 (50/50) |
| Hoarder's Sack | You pick 2 items from now on (until the bar is full), but no more rerolls |

## Building it: suggested steps
1. **Engine:** a reinforcement queue (dead enemy replaced by the next), rounds, per-round scaling, HP carry-over, fallen allies
   staying down. Items work as passive hooks (no buff slots). Tests.
2. **Run state:** team, round, items, seed. Save and continue (between rounds first, then mid-fight via replay).
3. **Screens:** Endless entry (new run / continue), the item pick screen (3 cards of one tier, reroll), the round banner,
   the queue counter on the board, and the perks in the top-right corner with one placeholder icon per rarity.
4. **Items:** the Bronze, Silver and Gold sets above; Prismatic character items as we theorycraft them.
5. **Bosses and enemies:** the 6 new bosses, their minions and a Snowfield set (portraits needed).
   Endless can be playable early with the 2 existing bosses while the new ones are made.
6. **Balance:** simulated runs (the autoplayer already exists) to tune the curve so R10 is very hard but possible.

## What's built so far (first playable)
- **Code:** `data/endless.js` (round table, biomes, tiers, items) and `js/engine/endless.js` (runs, rounds, queue, items, saving).
  The battle engine only calls into it when a fight is an Endless round, so the normal fights and their balance are untouched
  (`tests/endless.test.js` checks this). Screens: `js/endless-ui.js` plus a few Endless branches in `js/battle-board.js`.
- **The loop:** the Endless menu (new run / continue / abandon, best run), party pick, rounds with drop-ins and a boss at the end,
  minions fleeing, everything on an ally carried over (HP, energy, buffs, debuffs, resources, SP, rats), fallen allies staying down, the item pick (one tier per offer, better odds in later rounds,
  one reroll that rolls the tier again, Prismatic guaranteed after Rounds 3, 6 and 9), the perks in the top-right corner, and the run-over / victory screen.
- **Saving:** after every action. Continuing replays the round's choices, so a run resumes exactly where it was left.
- **Enemies:** only the existing ones for now. Rounds cycle Meadow, Cavern, Desert enemies, all fought in the arena (`assets/stages/gauntlet.webp`). Meadow has no boss yet, so it borrows the
  Void Titan or the Dune Tyrant. The new bosses and enemies (ENDLESS_ENEMIES.md) come next.
- **Items built:** all Bronze items (6 stat items, Piggy Bank, Head Start, Charged Bell, Static Socks, Prism, 8 element badges,
  Momentum, Welcome Mat, Comfy Blanket, Herbal Tea); Silver: Fortune Cookie, Encore, Spoils, Ambush, Vampire Fang, Second Wind,
  Bubble Wrap; Gold: Golden Acorn, Overcharge, Harmony Charm, Mono Pact, Bounty Board, Phoenix Feather, the 5 role items,
  Glass Cannon, Sugar Rush; Prismatic: one for each of the 7 playable characters.
- **Simplified for now** (the full version needs more engine work): Encore (the other allies gain 10 energy after an ultimate),
  Golden Acorn (every 3rd skill is free, no damage bonus), Fighter's Belt (+50% on basics instead of hitting twice),
  Saboteur's Kit (+25% damage to debuffed enemies), Support's Whistle (+8 energy to the others when a Support uses a skill),
  Tank's Banner (no counter part), and the Prismatic items (see their text in game).
- **Not built yet:** Overflow Jar, Rainbow Scarf, Echo Crystal, Chain Reaction, Blood Pact, Gambler's Coin, Hoarder's Sack,
  and the buffs-and-debuffs section (to rework).
- **Balance:** `node tools/endless-sim.js [runs] [seed]` plays whole runs with the auto-player. The round table is a first guess.
  Known issue: a party with almost no damage can stall a round for hundreds of actions against high-DEF enemies (healing keeps up).
