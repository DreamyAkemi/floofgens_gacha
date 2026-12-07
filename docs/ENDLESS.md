# Endless Mode: design brainstorm

Status: **draft for discussion**. Nothing here is built yet. Points marked **(decide)** need a call before building.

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
- **Item pick:** 3 items are offered and the player keeps 1. They can **reroll once** per pick, which replaces all 3.
- **Health: decided, HP carries over** from round to round, with no free healing in between (only items heal between rounds).
- **Fallen allies (decide):** stay down for the rest of the run unless an item revives them, or come back with 1 HP next round?
- **Energy** carries over (ultimates charged at the end of a round stay charged). SP resets to the normal start.
- Buffs and debuffs clear.

### Difficulty curve
The `scale` multipliers the encounters already use (HP, ATK, DEF, SPD), set per round:

| Round | Feels like | HP | ATK | DEF | SPD |
|---|---|---|---|---|---|
| 1–2 | easier than Easy | 0.8 | 0.8 | 1.0 | 1.0 |
| 3–4 | Hard | 1.3 → 1.5 | 1.4 → 1.5 | 1.1 | 1.05 |
| 5–7 | harder | 1.8 → 2.3 | 1.7 → 2.0 | 1.2 | 1.08 |
| 8–10 | very very hard | 2.7 → 3.5 | 2.2 → 2.6 | 1.3 | 1.1 |
| 11+ (if endless) | | +12% per round | +8% per round | | |

The numbers get tuned with the simulator, like the existing fights, once items exist. A run without good items should die around R5–6.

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

**Decided:** at least 5 bosses, mixed and matched for later rounds, sometimes two at once. We have 2 already
(the Void Titan and the Dune Tyrant), so we need at least 3 new ones. Below are 8 ideas to pick from.

Each boss follows the rules the current ones do: one **mechanic** that defines it, a **heavy hit** that's telegraphed in red, an
**answer** the player can find, and an **enraged** phase below half HP. Each one also needs a portrait and a few minions of its own.

| # | Boss | Biome | Mechanic | The answer |
|---|---|---|---|---|
| 1 | **Queen Bloomthorn**, a giant carnivorous flower | Meadow | Plants **Seedlings** (small summons). A Seedling left alive 2 turns blooms and fully heals her by 15%. Pollen Storm can put the whole party to sleep. | Area damage and kill priority: clear the Seedlings or the fight drags on forever |
| 2 | **Frostmaw**, a yeti | Snowfield | Hits add **Frostbite** stacks; at 3 stacks an ally is **Frozen** (loses a turn). Heavy: **Avalanche** on the whole party. Enraged: Ice Armor (huge DEF that **Fire** hits shatter) | Cleanses, Fire damage, and Shields or DMG Res ready for the Avalanche |
| 3 | **The Crystal Hoarder**, a geode crab | Cavern | Its shell **reflects one element**, shown on the card, and the element changes every turn. Hitting it with that element hurts you instead | Read the card, then switch who attacks. Rewards a team with several elements |
| 4 | **Sol & Luna**, twin moths (a 2-in-1 boss) | any | Two bosses at once. If one falls, the other **revives it at full HP** after 2 turns unless it dies too | Split damage evenly and finish both close together. Area attacks shine |
| 5 | **Thunderkite**, a storm bird | Snowfield / any | Very fast: acts **twice per round**. Marks the fastest ally with **Static**, and the heavy hit lands on them next | SPD Down slows it. Cover or Shield the marked ally, or hold off fast moves |
| 6 | **The Mimic**, a treasure chest | Cavern | Copies the **last ability an ally used** and uses it on the party (a heal heals it, a debuff hits you) | Think about what you leave for it: open with weak moves, save the big ones |
| 7 | **Bog Witch**, a swamp hag | Meadow / any | Hexes **one of your items**: the item stops working for 2 turns (greyed out on the bar). Spreads Corrupted | Endless-only, since it plays with your items. Kill her fast, or cleanse |
| 8 | **The Hollow King**, a void knight | Cavern | Gets **stronger every time an enemy dies** (+10% damage per fallen ally of his), so the queue fuels him | Burst him down early, or leave his minions alive (a real dilemma) |

**Double-boss pairings for R8–10** (they combo): Bloomthorn + Frostmaw (healing behind an armored wall), Crystal Hoarder + Mimic
(read both every turn), Hollow King + any boss (the second one feeding him when it falls), Sol & Luna as their own pair.

**New minions needed:** a Snowfield set of 3–4 (for example a Frost Pup that's fast and fragile, an Ice Golem that's tanky and
shields others, and a Snow Owl that debuffs), plus 1–2 minions tied to each new boss (Seedlings, crystal shards…).
**Art:** each new boss and minion needs a portrait, like the current enemies.

## Items

**Decided:** the perks are **items**, kept in the item bar on the right of the battle screen. They are Endless-only, and they are
**not buffs**: they take no buff slot, show no icon on the cards, and work quietly in the background, like a character's passive
(reacting to a kill, a hit, a heal, an ultimate, a turn start). The normal fights don't use them.

**Rarity:** Common (gray), Rare (blue), Legendary (gold). Later rounds offer more Rares and Legendaries.
Some items are **stackable** (taking it again makes it stronger); most can only be taken once.

**The item bar** on the right shows the items taken. A long tap or hover shows what each item does and, where it counts
something, its counter ("12 / 20 kills"). Items that trigger light up for a moment.
- **(decide)** The bar has 6 slots, and a run to R10 offers 9 picks. Either the bar grows to 9–10 slots, or it stays at 6 and
  a 7th item means **swapping one out** (a real choice every pick, roguelike style).

### Plain power (Common, stackable)
| Item | Effect |
|---|---|
| Sharpened Claws | ATK +10% |
| Starry Notebook | MATK +10% |
| Thick Fur | DEF and MDEF +12% |
| Snack Stash | Max HP +10% |
| Zoomies | SPD +5 |
| Lucky Pebble | Damage dealt +6% |

### Skill points
| Item | Rarity | Effect |
|---|---|---|
| Piggy Bank | Common | Max SP +1 |
| Head Start | Common | Start every fight with +2 SP |
| Fortune Cookie | Rare | 20% chance a skill costs no SP |
| Overflow Jar | Rare | When you gain SP at max, the ally with the least energy gains 10 energy instead |
| Golden Acorn | Legendary | Every 3rd skill each fight costs no SP and hits 30% harder |

### Ultimates and energy
| Item | Rarity | Effect |
|---|---|---|
| Charged Bell | Common | Allies start each fight with 30% ultimate charge |
| Static Socks | Common | +3 energy each time an ally is hit |
| Encore | Rare | After an ultimate, the next ally to act gains 15 energy |
| Echo Crystal | Legendary | The first ultimate each fight is cast twice (the second at 50% power) |
| Overcharge | Legendary | Ultimates cost 20% less energy |

### Elements and weakness
| Item | Rarity | Effect |
|---|---|---|
| Prism | Common | Weakness hits deal +15% |
| Element badges (one per element) | Common | Allies of that element deal +15% (stackable) |
| Rainbow Scarf | Rare | Your party counts as weak-hitting every enemy for the first hit of each fight |
| Elemental Echo | Rare | A weakness hit has a 30% chance to apply [Marked] |
| Harmony Charm | Legendary | +8% damage for each **different** element in the party (3 elements = +24%) |
| Mono Pact | Legendary | If all 3 allies share an element: +35% damage. Otherwise nothing |

### Kills and the enemy queue (endless-specific)
| Item | Rarity | Effect |
|---|---|---|
| Momentum | Common | Each kill gives the killer 15 energy |
| Welcome Mat | Common | Enemies that drop into the field start with DEF -20% for 2T |
| Spoils | Rare | Each kill restores 1 SP |
| Ambush | Rare | Enemies that drop in take 10% of their Max HP straight away |
| Chain Reaction | Legendary | When an enemy dies, 25% of the overkill damage hits a random enemy |
| Bounty Board | Legendary | +3% damage for each kill this round (resets each round) |

### Healing and survival
| Item | Rarity | Effect |
|---|---|---|
| Comfy Blanket | Common | Heal 15% of Max HP between rounds (stackable) |
| Herbal Tea | Common | All healing +15% |
| Vampire Fang | Rare | Allies heal 8% of the damage they deal |
| Second Wind | Rare | Once per round, the first ally to fall gets back up with 30% HP |
| Phoenix Feather | Legendary | Once per run, when the party wipes, everyone revives with 50% HP. Then it burns away |
| Bubble Wrap | Rare | Every ally starts each fight with a Shield of 15% of their Max HP |

### Buffs and debuffs
| Item | Rarity | Effect |
|---|---|---|
| Lingering Scent | Common | Buffs your party gives last 1 turn longer |
| Sticky Paws | Common | Debuffs your party applies last 1 turn longer |
| Extra Pocket | Rare | +1 generic buff slot and +1 generic debuff slot |
| Cleansing Bell | Rare | At the start of each ally's turn, remove 1 debuff from them (30% chance) |
| Venom Glands | Rare | Your Venom, Soaked and Corrupted are 25% stronger |
| Contagion | Legendary | When an enemy with a debuff dies, its debuffs spread to the enemy that drops in |

### Role items (stronger the more of that role you bring)
| Item | Rarity | Effect |
|---|---|---|
| Fighter's Belt | Rare | Fighters' basic attacks hit twice (the second at 40%) |
| Mage's Hat | Rare | Mages' skills deal +20% |
| Saboteur's Kit | Rare | Saboteurs' debuffs have +25% chance to land, and DEF Down shreds 10% more |
| Support's Whistle | Rare | Buffs from Supports also give +10 energy |
| Tank's Banner | Rare | Tanks take 20% less damage and counter 20% of the damage they take |

### Character items (only offered if that character is in the party)
One for each character, built around their kit. They make each team feel different from run to run. Examples:
| Item | Effect |
|---|---|
| Cheese Wheel (Jello) | Jello starts each fight with 6 Pocket Rats instead of 3, and Rats stack to 7 |
| Megaphone (Oarebt) | Baton Pass also gives the ally 20 energy |
| Lucky Dice (Soloko) | Lucky Seven triggers on 6 or 7 |
| Pressed Flower (Erlyn) | Wildflower Meadow lasts 1 turn longer and heals 5% instead of 3% |
| Tide Pearl (DRLa) | Follow-up attacks apply Soaked |
| Spiked Collar (Knotanother) | Counters deal +40% and apply DEF Down |
| Malware.zip (Mlem) | Implants are 2 weaknesses instead of 1 |

### Cursed items (Legendary, big upside with a catch)
| Item | Effect |
|---|---|
| Glass Cannon | Damage dealt +50%, Max HP -30% |
| Sugar Rush | SPD +20, but no healing between rounds |
| Blood Pact | Ultimates are free every 3rd turn, but cost 10% of the caster's HP |
| Gambler's Coin | Every hit is ×2 or ×0.5 (50/50) |
| Hoarder's Sack | You pick 2 items from now on, but no more rerolls |

## Building it: suggested steps
1. **Engine:** a reinforcement queue (dead enemy replaced by the next), rounds, and per-round scaling. Items work as passive hooks (no buff slots). Tests.
2. **Run state:** team, round, items, HP carry-over, seed. Save and continue (between rounds first, then mid-fight via replay).
3. **Screens:** Endless entry (new run / continue), the item pick screen (3 cards, reroll), the round banner, the queue counter on the board,
   and the item bar.
4. **First batch of items:** about 25 (all the commons and a few rares and legendaries per category), then more in later updates.
5. **Content:** a Meadow boss and a Snowfield set (monsters plus a boss). Endless can ship with the 2 existing bosses at first.
6. **Balance:** simulated runs (the autoplayer already exists) to tune the curve so R10 is very hard but possible.
