# FloofQuest: battle philosophy and fight redesign

Status: **approved direction (creator, 2026-12-14: "let's give it a shot").** Written by Opus. Built so far, in the browser
engine (js/, data/; Godot not yet, see "Built" at the end):
- enemy targeting habits (P6), the Chaos orb families (section 4), the threat-aware lookahead bot (section 5), the outlier
  fixes (Polar's basic, the shred cap);
- **all seven boss fights** (one per boss, one per stage; each will be its boss's fight in Ascension later): Meadow,
  the Void Titan, the Dunes, Frostbite Hollow, Briar Pass, and two new ones, Sakura Grove and Cinderfall Caldera.
  Numbers in "All seven fights" at the end.

The creator's brief, in short:
- characters keep their uniqueness;
- kit text gets one format later (a separate rewrite);
- not every team should clear every fight with ease, but fights should lean, not lock;
- fights are built around the characters we have, and define the game's philosophy;
- tanks matter without losing their identities;
- buffs and debuffs are meaningful, and forgetting them on Hard or Chaos is punished.

Fights are **strategy, like chess**: read the board, plan a few turns ahead, spend resources well. They are not riddles
with one answer. Bots must know the rules and answer threats. The difficulty tiers must be clearly defined.

---

## 1. What a fight is

A fight is a contest of **tempo and resources** against threats you can see coming. Every turn the player weighs:

- **SP:** spend it now, or bank it for the window that matters.
- **Energy:** fire the ultimate now, or hold it for the telegraph.
- **Turn order:** who acts before the big hit, and who can be pushed forward.
- **Buff and debuff windows:** what is up, what is about to drop, and what the enemy is about to do.

A good player wins faster and safer, not by finding the one trick. There are several good lines through every fight,
and the better line is the one that reads the enemy best.

## 2. Pillars

**P1. Every punishment is readable.** Anything that can hurt badly is announced:
- the briefing names each enemy's damage lean (physical or magic, element), its targeting habit and its signature
  mechanic;
- intents show the next move;
- heavy hits give at least one ally turn of warning (two on Easy).

Losing to a threat you could not see is a design bug; losing to one you ignored is the game.

**P2. Every threat has at least two families of answers.**

| Family | What it does | Examples in the roster |
|---|---|---|
| Prevent | Kill it, stun it, or burst it down during its window | DRLa, Jello, Saffra; Gather Void-style windows |
| Redirect | Make it hit someone else, or nobody | Cover (Knot), Provoke (Godking), dodge (Polar) |
| Mitigate | Make the hit smaller | DEF / MDEF Up, DMG Res (Knot, Erlyn), Shields (Soloko) |
| Recover | Undo it afterwards | Heals, cleanse (Erlyn), lifesteal (Godking) |
| Outpace | Act before it lands | Turn manipulation (Oarebt), SPD (Erlyn's Tailwind, Mlem) |

A fight can make some families better than others. It never leaves only one.

**P3. Lean, don't lock.**
- The mechanics a fight favours make it about **1.3 to 1.6 times easier**: fewer actions, less HP lost.
- Other teams can still win with good play.
- On Chaos the lean is stronger, but there is always a fallback (section 4).

**P4. Buffs and debuffs are decisive at the moment they count.**
- **Defensive buffs:** a defensive buff on the right ally should turn the fight's heavy hit from *downs a frail ally*
  into *survivable*. That sets minimum values: a 15% DMG Res that changes nothing is noise.
- **Offensive windows:** burst windows such as Gather Void's +30% damage taken should be worth about a quarter of
  the fight's damage if used well.
- **Durations:** 2-3 turns, short enough that upkeep is a decision, with visible timers.
- **Rule of thumb:** if forgetting a buff never changes an outcome, the buff is too small or the fight never tests it.

**P5. Unique characters, shared vocabulary.** Each kit keeps its own mechanic. The mechanics read and write shared
**keywords** that fights, orbs, perks and other kits can refer to:
- Marked, Burning, Venom, Rats, Dread, Shielded, Covered, Provoked, implanted Weakness;
- follow-up, counter, riposte, dodge.

Fights target keywords, never character names. This also prepares the kit-format rewrite: every keyword is data the
UI, the audit and the bots can read.

**P6. Enemies have personalities.** Each enemy has a **targeting habit**, shown on its info card. This is what makes
tanks matter without changing them.

| Habit | Who it attacks | What answers it |
|---|---|---|
| Brawler | Whoever hit it last (retaliation) | A tank who hits it draws it naturally; Cover, Provoke |
| Hunter | The lowest HP share | Heals and Shields on the wounded; Cover |
| Marksman | The ally dealing the most damage this fight | Cover, dodge, killing it first |
| Hexer | The ally carrying the most buffs | Spreading buffs, cleanse, Provoke |
| Wild | Anyone, weighted toward weaknesses (today's rule) | Everything, a little |

Tanks keep their kits. Their bulk now matters because Brawlers come to them, and their tools (Cover, Provoke, dodge,
Shields) answer the habits aimed at their friends.

**P7. Waves tell a story.** Wave 1 introduces the fight's question in a small form; wave 2 asks it properly. A boss
adds its signature on top.

---

## 3. Difficulty tiers, defined

Two bots calibrate every tier (section 5):
- the **naive bot** plays a sensible rotation but ignores threats: it stands for a careless player;
- the **threat-aware bot** knows the rules and answers threats: it stands for a good player.

Real fight logs check both.

| | Easy | Hard | Chaos |
|---|---|---|---|
| **Purpose** | Learn the fight's question | Answer it | Master it under a clock |
| **Team freedom** | Any team | Any team with a plan; favoured teams clearly better | Team choice matters; about half the teams are realistic |
| **Mistakes** | Forgiving: an unanswered heavy hit hurts but downs nobody at full HP | One mistake is a setback (an ally down or half the HP gone); two lose the fight | An unanswered cataclysm wipes; small mistakes compound |
| **Enemies** | Base moves, two-turn telegraphs | New moves and habits (not just bigger numbers), enrage, one-turn telegraphs | The Hard fight plus the Chaos orb (section 4) |
| **Naive bot wins** | 85-95% | 25-50% (answers are needed) | under 10% |
| **Threat-aware bot wins** | about 100% | 90%+ for teams with a sustain slot; 97%+ for favoured teams | 60-85% for favoured teams; 20-50% for others; never 0% for any team |
| **Lowest party HP** | 50-70% | 25-45% | 5-30% |
| **Length (actions)** | 25-45 | 50-75 | 60-90 |
| **Heavy hit, unanswered** | 30-50% of a frail ally's HP | 70-110% of a frail ally's HP | 100%+, or the cataclysm |
| **Heavy hit, answered** | - | 40% or less | 60% or less |

The audit (tools/balance-audit.js) would check the last two rows for every heavy hit: with no answer, and with the
best answer the party has.

---

## 4. The Chaos orb, redesigned

Today each orb is cracked by a short list of mechanics that maps to 2-4 named characters, which is a lock. Proposal:
each orb is cracked by **two keyword families**, each family available to at least three characters, plus a slow
fallback.

| Family | Cracks on | Characters today |
|---|---|---|
| **Reactions** | Counters, follow-ups, ripostes, retaliation flares | Knotanother, DRLa, Polar, Saffra (Pyre Ward) |
| **Afflictions** | Damage from stacks and damage over time (Burn, Rats, Venom, Dread spent) | Saffra, Jello, Godking |
| **Exploits** | Hits on a weakness (natural or implanted) | Anyone of a matching element; Mlem (implant), Oarebt (Rallying Cheer) |
| **Defiance** | Enemy attacks that fail (dodged, Covered, Provoked away, fully Shielded) | Polar, Knotanother, Godking, Soloko |
| **Teamwork** | Damage from an ally carrying another ally's buff, or on an enemy carrying another ally's debuff | Oarebt, Erlyn (Tailwind), Mlem, DRLa (Marked) |

- Every other damaging hit cracks at **a quarter** of the rate, so no team is ever locked out; it is just racing a
  faster clock.
- The orb's two families are shown on the briefing and on the orb itself.
- The cataclysm stays a wipe if unanswered, and keeps at least two answer families (P2).
- Supports get a real orb role through Teamwork, which they lack today.

---

## 5. What the bots must know

**The naive bot** (today's fast bot, `FG.autoChoose`) stays as it is. It is the careless-player floor.

**The threat-aware bot** (`FG.smartChoose`, extended) must:
1. **Read the threat timeline.** List every enemy action due before each ally's next turn, with predicted damage on
   its real target, after Cover, Provoke, Shields and DMG Res. It must also follow enemy habits (P6).
2. **Check for lethal and near-lethal.** When a predicted hit would down an ally or take more than about 60% of their
   HP, pick the best answer from the families above.
3. **Value buffs by what they change.**
   - Defensive: the damage prevented against the threats actually coming, not a flat score.
   - Offensive: the damage added during the window, already done today.
   - Refreshing a buff that would drop before the threat counts as prevention.
4. **Play windows.** Hold ultimates and SP for telegraphed windows (Gather Void, a boss's vulnerable turn) when that
   beats spending now.
5. **Race the orb on Chaos.** Weigh crack-family hits against damage, given the countdown.

Calibration rule: a fight is not tuned until both bots land in their tier's bands, and real logs agree. Mlem and Oarebt
looking weak today is a bot problem first; with these duties, supports are valued for what they prevent and enable.

---

## 6. The roster's verbs (what fights can lean on)

| Character | Role | Their verb | Families | Strong against | Weak against |
|---|---|---|---|---|---|
| DRLa | Water Fighter | Follow-ups on [Marked], single-target burst | Prevent, Reactions, Teamwork | Bosses, armored DEF (Marked shreds) | Swarms; magic pressure (MDEF 45) |
| Jello | Light Mage | Rats that detonate as blasts | Prevent, Afflictions | Groups, long fights | Fast single-target races |
| Saffra | Fire Mage | Burn, Pyre ultimate from party HP loss | Prevent, Afflictions, Reactions | Groups, attrition, thin MDEF | Burst races; enemies that die before Burn ticks |
| Mlem | Cosmic Saboteur | Implanted weaknesses, saps, SPD | Exploits, Teamwork, Mitigate (saps) | Enemies with no fitting weakness; fast enemies | Earth hits; burst on him (eHP ~1000) |
| Oarebt | Light Support | Turn passing, SP, weakness amplification | Outpace, Teamwork | Windows and races | Hexers (she buffs a lot); AoE on frail allies |
| Erlyn | Wind Support | Heals, cleanse, DMG Res, Tailwind | Recover, Mitigate, Outpace | Attrition, debuffers | Burst that outpaces healing |
| Knotanother | Earth Tank | Cover, counters, Braced / Unyielding | Redirect, Mitigate, Reactions, Defiance | Brawlers, many small hits, single big hits | Area attacks (Cover does not stop them) |
| Soloko | Thunder Tank | Party Shields, Jackpot | Mitigate, Defiance | Venom bursts, many hits on shielded allies | Shield-breaking, magic piercing |
| Godking | Dark Tank | Provoke, lifesteal, Dread | Redirect, Recover, Afflictions, Defiance | Magic (MDEF 140), long fights | Physical burst (DEF 70) |
| Polar | Wind Tank | Dodge, riposte, Center Stage taunt | Redirect, Reactions, Defiance | Many small hits, area attacks (he dodges them too) | Sure-hit or single huge hits |

### Known outliers to fix first (from the audit)

- **Polar** is outside the tank band (HP 1250, DEF / MDEF 80) and his free basic out-damages every damage dealer's.
  In play (naive bot, Hard) he was in 65% of the best teams. His dodge works without decisions, which is why the
  naive bot loves him. Proposal: bring his stats into the band or lower his basic, and make his dodge interact with
  P6 (Hunters and Marksmen should not be fooled by it as easily as Brawlers).
- **Shred** reaches 65-70% on the best teams with a 100% cap, and the best / worst team damage ceilings span about
  4.6x. Proposal: cap shred at 60%, and give the bottom teams one shred or vulnerability source each through the
  coming kit rewrite.
- **Basic attacks** vary from 4 to 32 damage against the reference boss with no rule. Proposal: a basic-attack band
  per job (dealer highest, tanks around the dealers' median, supports low), written into docs/BALANCE.md.

---

## 7. The five fights, redesigned

Each fight keeps its biome and uses existing enemy art. For every fight below: its question, what it leans on, who
still wins and how, and what punishes mistakes. Numbers are targets, to be set with the audit and both bots.
**(new)** marks a change to an enemy's current behaviour; everything else exists today. Every targeting habit is new.

### 7.1 Meadow Scuffle (forest): "Read the board"

The first fight. It teaches intents, habits and one telegraph. Two waves, so the second can show a boss.

- **Wave 1:**
  - **Mossling** (Brawler, Earth, mixed damage): Drowsy Spores puts its retaliation target to sleep. This teaches
    that hitting it has a cost.
  - **Gale Wisp** (Marksman, Wind magic, fast, frail): it hunts your best damage dealer. This teaches kill order.
  - **Bolt Beetle** (Brawler, Thunder physical, armored): Rally Hum buffs its friends. This teaches "stop the
    buffer, or dispel".
- **Wave 2:** **Thunderhorn** (boss, art exists, not used yet) with a Bolt Beetle.
  - Rally Hum buffs the herd.
  - **Stampede** **(new: today only in its enraged cycle)** is the heavy telegraph, on Easy with two turns' warning. It is an area hit, so Cover does not help;
    Mitigate or Prevent does.
- **Leans:** area damage (Jello, Saffra, Godking's ultimate), and disrupting buffs.
- **Everyone else:** single-target teams win by focusing the Beetle, then the boss.
- **Hard:**
  - the Wisp's Tattering Gale shreds DEF before the Beetle's Shock Ram;
  - Stampede comes with one turn's warning;
  - the Thunderhorn enrages and Stampedes twice per cycle.
- **Chaos:**
  - orb on the Thunderhorn, cracked by **Afflictions** and **Teamwork**;
  - cataclysm *Thundering Herd*: a huge area hit that doubles enemy damage for two turns. Answers: Shields, DMG Res,
    or crack it first.

### 7.2 The Void Titan (cavern): "Weather the siege, strike the window"

Magic pressure and one great window.

- **Wave 1:** two **Void Spawn** (Hexers, Dark magic): Siphon **(new)** steals a buff from the most-buffed ally. This punishes
  piling every buff on one carry and rewards spreading them, cleanse, and killing them fast. Thick DEF, thin MDEF.
- **Wave 2:** **Void Titan** (boss) with a **Guard Spawn** that shields it, and a **Tide Spawn** whose Lulling Siphon
  puts allies to sleep.
  - Titan cycle: Crushing Blow, Withering Pulse (DEF and MDEF down on everyone), **Gather Void** (it takes +30%
    damage for one turn: the window), **Void Nova** (heavy, magic, area).
- **Leans:** magic damage (thin MDEF), MDEF and DMG Res (Godking's Black Mantle, Knot's Unyielding, Erlyn's Meadow),
  Teamwork for the window.
- **Everyone else:** physical teams win by playing the window perfectly and killing the Guard first.
- **Punishment:** no MDEF or DMG Res up when Void Nova lands downs frail allies on Hard; wasting the Gather Void
  window adds a whole cycle.
- **Hard:** the Titan enrages at 40% and the cycle shortens to Gather Void, Void Nova, Crushing Blow, Void Nova.
- **Chaos:**
  - orb on the Titan, cracked by **Exploits** and **Teamwork**;
  - cataclysm *Event Horizon*: strips Shields and generic buffs, then a huge area hit. Answers: core buffs and
    DMG Res, healing right after, or crack it.

### 7.3 Sunscorched Dunes (desert): "Tempo and delayed damage"

Damage you take later, a boss you cannot always reach.

- **Wave 1:** two **Dust Scorpions** (Hunters, the lowest HP share): Venom bursts two turns later. This teaches
  Shields and healing on the wounded.
- **Wave 2:**
  - **Sand Scarab** (shields the boss with Carapace; armored DEF, thin MDEF);
  - **Mirage Cobra** (Marksman: Heat Haze halves damage taken, Venom Spit);
  - **Dune Tyrant** (boss, Brawler). Eruption aims at whoever hit it most **(new)**, so a tank that does the hitting draws it,
    and Cover answers it otherwise. Burrow makes it untargetable for a turn, so damage must be timed around it.
- **Leans:** Shields (Soloko soaks Venom bursts), Water and Light (DRLa, Jello, Oarebt), Redirect.
- **Everyone else:** healer teams win slower, cleansing nothing (Venom is unique) but outhealing it.
- **Punishment:**
  - Eruption on an uncovered frail ally on Hard is a down;
  - ignoring the Scarab doubles the boss's effective HP;
  - bursting into Heat Haze wastes the turn.
- **Hard:** harder Venom, Sand Spray slows; the Tyrant enrages at 60% with Sandstorm.
- **Chaos:**
  - orb on the Tyrant, cracked by **Exploits** and **Defiance**;
  - cataclysm *Quicksand*: a huge hit plus a huge Venom. Answers: Shields before the burst, heal, or kill the
    Tyrant (its Venom fades with it).

### 7.4 Frostbite Hollow (frost): "Many small hits, one great freeze"

Swarms of fast physical hits against an armored, magic-casting boss.

- **Wave 1:** three **Frost Mites** (Brawlers, fast, many small physical hits). Counters, ripostes and dodges shine
  (Knot, Polar), and Shields are eaten quickly.
- **Wave 2:**
  - two **Icicle Bats** (Hunters, fast);
  - **Rime Matron** (boss, Hexer, armored DEF, thin MDEF): Hailstones chip everyone; Deep Freeze is heavy magic on
    the most-buffed ally **(new: today it has no targeting rule)**, and anyone without a Shield falls asleep **(new)**.
- **Leans:** magic, Fire and Dark (Saffra, Godking), Reactions (wave 1), Afflictions (Burn ticks through her DEF).
- **Everyone else:** physical teams win with shred (Marked plus Fired Up) and Shields for the Freeze.
- **Punishment:**
  - sleep without cleanse or Shields loses turns;
  - stacking every buff on one ally paints the Deep Freeze target.
- **Hard:** the Matron enrages with Whiteout (area hit plus SPD down); the Bats' Frost Breath slows.
- **Chaos:**
  - orb on the Matron, cracked by **Afflictions** and **Reactions**;
  - cataclysm *Absolute Zero*: a huge hit, and everyone unshielded falls asleep. Answers: Shields on everyone, or
    crack it, or burst her first.

### 7.5 Briar Pass Ambush (forest pass): "The duel"

Fast, physical, a sniper boss: a fight about turn order.

- **Wave 1:** two **Briar Bandits** (Hunters, very fast, thin DEF, thick MDEF) and a **Briar Archer** (Marksman,
  back line). This teaches speed and kill order.
- **Wave 2:**
  - **Captain Thistle** (boss, Marksman): Take Aim names a target **(new)**, then **Deadeye Shot** (heavy, physical, single)
    lands on it. Take Aim also makes Thistle take +25% damage for a turn (today): a window to burst him instead;
  - a Bandit and an Archer.
- **Leans:** physical damage (thin DEF), Defiance (Cover redirects Deadeye; Polar can dodge it; a full Shield eats
  it), Outpace (Oarebt and Tailwind act before the shot).
- **Everyone else:** magic teams win by killing the Archers first and Shielding the aimed ally.
- **Punishment:** an unanswered Deadeye Shot downs the aimed ally on Hard; slow teams get double-turned by Bandits.
- **Hard:** Bandits gain Dirty Kick (DEF down); Thistle enrages and Deadeyes twice per cycle.
- **Chaos:**
  - orb on Thistle, cracked by **Defiance** and **Reactions** (close to today's, now with the fallback);
  - cataclysm *Execution*: Deadeye on every ally in turn. Answers: Cover and dodge chains, Shields, or crack it.

### Who each fight leans toward

| | Meadow | Titan | Dunes | Frost | Briar |
|---|---|---|---|---|---|
| DRLa | | | + | (shred) | + |
| Jello | + | + | + | | |
| Saffra | + | + | | + | |
| Mlem | (saps) | + | | (implant) | |
| Oarebt | | + | + | | + |
| Erlyn | | + | + | | (Tailwind) |
| Knotanother | | + | + | + | + |
| Soloko | | | + | (Freeze) | + |
| Godking | + | + | | + | |
| Polar | | | | + | + |

Every character has two or more fights that suit them. No one is favoured everywhere: the tanks each own different
fights. No fight shuts anyone out.

### Unused enemies for later fights

These have art but no fight yet, for future stages (Ascension biomes) or the Gauntlet:
- **Volcano:** Magma Wyrm (boss: Molten Scales, a magic Eruption), Ember Imp (Fire magic), Stone Golem (armored
  Brawler). Question: a damage race against rising heat.
- **Sakura:** Petal Kitsune (boss: Blossom Veil, Nine-Tail Blaze), with Shade Wraith (magic Hexer). Question:
  illusions and buff theft.

---

## 8. Order of work (proposal)

1. **Agree on this document.** Pillars, tiers, the orb families, enemy habits and the five fights.
2. **Engine features:**
   - enemy targeting habits (P6);
   - orb crack families plus the fallback (section 4);
   - keyword tags on effects (P5), the groundwork for the kit-format rewrite.
3. **The threat-aware bot** (section 5), checked on today's fights before any retuning.
4. **The outlier fixes:** Polar into the tank band, the shred cap, basic-attack bands.
5. **Rebuild the five fights one by one.** Each with the audit and both bots, then real play logs.
6. **The audit gains the tier checks** from section 3: heavy hits answered and unanswered, and naive / threat-aware
   win bands.

Godot stays untouched until Astra is done there and the creator says go; the browser engine is the reference, and the
golden records will be regenerated when rules change.

---

## Built (2026-12-14, Opus): what exists and how it measured

**Engine (js/engine/battle.js, autoplay.js):**
- `habit` on an enemy definition: `brawler`, `hunter`, `marksman`, `hexer` (`FG.HABITS`, `habitPick`). Provoke and taunts
  still win, Cover still redirects. The target is re-read after every action, so the intent always shows it. The intent
  popover on the board shows the habit in one line.
- Orb families: `crackBy: { families: [..], fallback, deny }` (`FG.ORB_FAMILIES`). The older single rules still work, so
  the other four Chaos fights are unchanged.
- Lookahead bot (`FG.smartChoose`, also the in-game Auto): its lookahead stretches until telegraphed heavy hits and a
  Cataclysm due within 6 actions have landed; it weighs damage by how dangerous each enemy is for its HP (focus fire) and
  counts allies left under 25% HP as a risk. The naive bot (`FG.autoChoose`) is unchanged.
- `shredCap` 0.6 (was 1). Polar's Trick Shot 60% ATK (was 90%).

**Meadow Scuffle:**
- Wave 1: Mossling (Brawler), Bolt Beetle (Brawler), Gale Wisp (Marksman).
- Wave 2: Bolt Beetle and the Thunderhorn (`thunderhornMeadow`: boss, Brawler, art of the Ascension Thunderhorn). Cycle:
  Horn Charge, Rally Hum, Thunderclap, Lower Horns (takes +25% damage: the window), Stampede (heavy, area). Hard: Thunderclap
  can paralyze; below half HP it enrages, Lower Horns and Stampede twice a cycle.
- Chaos: the orb rides the Thunderhorn (wave 2), cracked by Afflictions and Teamwork, other hits at 25%. Cataclysm
  Thundering Herd (half of everyone's Max HP, then enemy damage doubled for 2 turns).

| Meadow | Naive bot | Lookahead bot (teams with a tank or healer) | Lowest party HP (won) | Stampede, unanswered, on Mlem |
|---|---|---|---|---|
| Easy | 95% (band 85-95) | 100% | 67% (band 50-70) | 28% |
| Hard | 49% (band 25-50) | 83% (89%; target 90+) | 43-56% | 49% |
| Chaos | 11% (band under 10) | 54% (58%) | 45% | 56% |

Samples: naive 240-360 fights, lookahead 80 (two seeds, every third team): a few points either way are noise.

**Second pass (same day): the three open problems.**
- **Polar dominated every tier** (teams with him won 72% against 20% without, naive bot, all five Hard fights). His dodge
  worked as well against telegraphed heavy hits as against anything, and Center Stage's taunt pulled everything onto him.
  Now **telegraphed heavy hits cannot be dodged** (not even by his sure dodge after two hits) and **area attacks face half
  his chance** (`heavyDodge` 0, `aoeDodge` 0.5 in his passive). The 70% cap, the sure dodge, Ripostes and the taunt stay.
  The gap fell to 18 points (naive bot); with the lookahead bot on Meadow he sits with the other tanks (Hard 94% vs
  96-97%; Chaos 50%, the average). Taunting into a red intent is now a mistake: the puzzle the design wanted.
- **The Chaos lean did not show** because Saffra's and Jello's teams rarely survived wave 1: Chaos's stronger stats
  applied to the whole fight while the orb only rides the boss wave. Played from wave 2 alone, the lean was there
  (naive bot: Jello's teams 94%, Saffra's 58%, tanks' 31-42%). Now `multLastWave` puts the Chaos stats on the orb's wave
  only (wave 1 plays as on Hard), and Meadow's fallback is 15% (other hits chip less). The pick spread on Meadow Chaos
  went from 27-78% per character to 41-67%. Saffra stays below average on Chaos even so: that looks like her kit (fragile,
  her Pyre needs the party to lose HP), a question for the kit pass, not the orb.
- **Hard** HP 1.15 to 1.05: teams with a tank or healer 88% to 89% (lookahead), naive 49%.

**Later (creator's question, 2026-12-14): JRPG-sized numbers.** Feel, not balance: enemy HP and ally damage could both
be multiplied by one constant (x10: bosses 13,000-27,000 HP, hits of 1,000-4,000) while ally HP and enemy damage stay;
every ratio, win rate and bot result stays identical. Costs: fixed-number effects (Gauntlet items, shields and heals
crossing sides) must scale too, 5-digit numbers must fit the UI in both games, and Godot's golden records change. Best
done once, with the kit-format rewrite and Astra.

- Godot: none of this is ported. The golden records were not regenerated, so Godot's parity tests still describe the
  old rules until Astra ports this (the browser engine is the reference).

## All seven fights (2026-12-14, Opus; the creator gave creative freedom for the rebuild)

One boss per fight, one stage per fight. Every fight now has targeting habits, Chaos orb families with a 15% fallback,
and Chaos stats on the boss wave only (`multLastWave`; wave 1 plays as on Hard). Countdowns are 20 actions, and the
cataclysms were softened where they wiped every team.

| Fight | Question | Habits | Chaos orb families | Leans toward (Chaos) |
|---|---|---|---|---|
| Meadow Scuffle (Thunderhorn) | Read the board | Brawlers, a Marksman | Afflictions, Teamwork | even |
| The Void Titan | Weather the siege, strike the window | Hexer Spawn (Siphon strips a buff), Marksman Titan | Exploits, Teamwork | Saffra, Mlem, Oarebt; Polar weak |
| Sunscorched Dunes (Dune Tyrant) | Tempo and delayed damage | Hunter Scorpions, Marksman Cobra, Brawler Tyrant and Scarab | Exploits, Defiance | Jello, DRLa, Oarebt; Mlem weak (all Earth) |
| Frostbite Hollow (Rime Matron) | Many small hits, one great freeze | Brawler Mites, Hunter Bats, Hexer Matron (Deep Freeze freezes the unshielded, Rime Shatter follows) | Afflictions, Reactions | Godking, Saffra |
| Briar Pass Ambush (Captain Thistle) | The duel | Hunter Bandits, Marksman Archers and Captain | Defiance, Reactions | Knotanother, Polar |
| **Sakura Grove (Petal Kitsune), new** | The debuff war | Hexer Wraiths and Kitsune; Soul Drain and Bewitch strip buffs | Afflictions, Defiance | Godking, Soloko, Erlyn |
| **Cinderfall Caldera (Magma Wyrm), new** | A race against the heat | Marksman Imps, Brawler Golem and Wyrm; [Heat] (+15% damage a stack, for good) | Exploits, Reactions | DRLa, Knotanother |

New in the engine for them: `dispel` (an enemy strips generic buffs), `unlessShielded` on an effect (a Shield that held
stops it), the [Heat] stack (`dealtPerStack`), and `multLastWave` / `waveScale` per wave.

| Fight | Easy, naive | Hard, naive | Hard, lookahead (with tank or healer) | Chaos, naive | Chaos, lookahead (with tank or healer) |
|---|---|---|---|---|---|
| Meadow | 95% | 49% | 83% (89%) | 11% | 54% (58%) |
| Void Titan | 96% | 41% | 90% (92%) | 5% | 53% (47%) |
| Dunes | 94% | 29% | 85% (89%) | 8% | 48% (47%) |
| Frost | 95% | 42% | 80% (86%) | 11% | 53% (58%) |
| Briar | 89% | 42% | 80% (89%) | 7% | 43% (47%) |
| Sakura | 86% | 42% | 78% (86%) | 7% | 48% (53%) |
| Caldera | 92% | 46% | 88% (89%) | 12% | 60% (58%) |
| **Band** | 85-95 | 25-50 | 90+ with a sustain slot | under 10 | 60-85 favoured, 20-50 others |

Lookahead samples are 40 fights (every third team, one seed): a few points either way are noise. Every fight is inside
or within a few points of its bands. Chaos sits around 50% overall, which is what the two bands average to.

**Later, when the creator says go:** Ascension's bosses switch to these fight versions (`thunderhornMeadow`,
`petalKitsuneGrove`, `magmaWyrmCaldera` and the four existing bosses), and Godot ports all of it.

## Scoring (2026-12-14, Opus; rework approved by the creator)

The creator's brief: the score and its grade are the reward after the clear. S on Easy should be easy, S on Hard
rewarding, S on Chaos a real show of skill and understanding. The score reads what you did in the fight and must not
favour a playstyle (damage over survival, or the reverse).

**What was wrong with the old formula** (measured over all seven fights with the naive bot): S was easier on Chaos
(37% of wins) than on Hard (14%), because each fight's par was set by hand; and defensive teams scored far less (a
three-tank team averaged 5,905 on Chaos against 9,223 with no tank), because speed was 55% of the total and the damage
part counted damage *taken* against the team, which is a tank's job.

**The new score, out of 10,000** (`FG.battleScore` in js/engine/stats.js), in three parts:

| Part | Max | Reads | Fair to every team because |
|---|---|---|---|
| Tempo | 3,500 | Actions taken against the team's par: 0 at half par's pace, full at 40% faster, par itself about 56% | Par is the fight's par times the team's measured **pace** (Erlyn's and Polar's teams are slower, Saffra's and DRLa's faster) |
| Safety | 3,500 | The lowest the party's HP fell, less 10 points per ally down: keeping what this team usually keeps is 55%, 27 points more is full | Judged against what this team usually keeps (its measured **guard**: Soloko's and Erlyn's teams keep more) |
| Mastery | 3,000 | Reading the fight, averaged over what happened in it | Every part is a decision any team can make |

Mastery's parts:
- **Threats:** telegraphed heavy hits that put nobody down or under 25% HP. Any answer counts: a Shield, Cover, a
  buff, a dodge, healing first, or killing or Staggering the enemy before it acts.
- **Windows:** when an enemy exposes itself (Lower Horns, Gather Void, Gathering Tails, Stoke the Caldera), did most of
  the party's actions before its next turn go for it? (A damage threshold favoured damage teams 84% to 39%; focus is a
  choice any team can make.)
- **SP:** SP a basic attack could not bank because the party was at the cap. SP is the game's central economy; sitting
  at the cap and attacking wastes it.
- **Orb (Chaos):** shatters against cataclysms suffered.

**Calibration:** `node tools/score-calibrate.js --write` plays every alpha fight on every tier with the lookahead bot
and the naive bot (every second team of three: 2,520 games, about 15 minutes on 14 processes), then:
- each fight's par is the bot's typical actions to win, and its low the HP share it typically keeps at its lowest;
- each character's pace and guard is how much slower and safer their teams were than typical, averaged over their
  wins, times 2; a team uses the mean of its three members. The weight 2 was chosen by measurement: a plain
  per-character regression and a team-shape term both left healer teams with twice the S rate of damage teams;
- the grade lines per tier come from the bot's own totals: S in half its Easy wins, a quarter of its Hard wins and
  1 in 12 Chaos wins.

`--reuse` refits from the last run's games (kept in the OS temp folder) without replaying. Run it again after changing a
fight or a kit. Fights it does not measure (Ascension, tutorials) fall back to their `par` and a low of 45%.

Result (2026-12-14):

| | Easy | Hard | Chaos |
|---|---|---|---|
| S / A / B / C lines | 6,850 / 5,500 / 4,150 / 3,100 | 7,900 / 6,450 / 5,000 / 3,500 | 8,900 / 7,600 / 5,650 / 4,100 |

Recalibrated after Mlem's change, Pierce and the bot's lingering value (same day). Fairness on Hard and Chaos
(lookahead bot, share of wins graded S): every character between 14% (Polar) and 24% (DRLa); two or more tanks 18%,
no tank 25%, two or more damage dealers 18%, with Erlyn 17%. Under the old formula a
three-tank team averaged 64% of a no-tank team's score on Chaos.

**Saved bests:** a best from the old formula does not block the new one: the first win under the new formula replaces
it (`FG.SCORE_VERSION` in the saved record).

**The victory screen** (browser, approved by the creator) shows the three parts under the grade: name, points out of
the maximum and a bar, with what each part measures in a tooltip (`FG.scoreParts`, `.score-parts` in battle.css).
Godot gets the new formula and this display with the rest of the battle-design port, after Astra.

## Pierce and the bot's lingering value (2026-12-14, creator approved Pierce)

- **Pierce** (`pierce: true` on an enemy move): the hit goes straight through Shields. On the Captain's Deadeye Shot and
  the Dune Tyrant's Eruption, every tier: single big hits whose answers are Cover, Waltz, DMG Res, DEF or killing first.
  Soloko's Shields stay the answer to everything else. Ability text reads "Pierces Shields".
- **Lookahead bot:** `FG.lingering` values the party's own buffs and debuffs still in place at the end of a lookahead
  (damage they add and prevent, for up to 3 turns left). Before, a 4-turn Pep Talk counted only for the turn or two the
  bot looked ahead.

Effect, lookahead bot, win rate with the character minus without (before -> after these changes and Mlem's):

| | Oarebt | Mlem | Erlyn | Godking | DRLa |
|---|---|---|---|---|---|
| Hard | -25 -> -22 | -28 -> -27 | +18 -> +15 | +18 -> +17 | -1 -> -7 |
| Chaos | -22 -> -18 | -9 -> -13 | -9 -> -4 | +11 -> +3 | +14 -> +15 |

The bot now uses supports better, but Oarebt and Mlem barely moved: their weakness is in the kits, not the bot.

## Boss identities (2026-12-14, Opus; the creator asked for memorable bosses with their own mechanics)

Each boss now has one signature mechanic, a tell the player can read on the intent bar, and more than one answer.
Three already had one (Titan, Tyrant, Captain); the other four were reworked. Sleep is gone from the bosses: the
Matron freezes instead (the creator's idea).

| Boss | Signature | Tell | Answers |
|---|---|---|---|
| **Kragga, the Grudge-Bull** (Thunderhorn, Meadow) | **Grudge** (new habit): it charges whoever has dealt it the most damage. Stampede is now one huge heavy charge on that ally, and leaves it **Winded** (+30% damage taken until its next turn) | Paw the Ground (it also gains +30% damage for its next move) | Let a tank deal the most damage and hold the grudge; Cover, Shield or brace the named ally; burst while Winded |
| **Nul, the Hollow Colossus** (Void Titan) | Gather Void: exposed for a turn, then Void Nova | Gather Void | Strike the window, or Shield and heal through |
| **Sahrak, Tyrant Beneath the Sands** (Dune Tyrant) | Burrows out of reach; Eruption names whoever hit it last and **pierces Shields** | Burrow | Let a tank hit it last; Cover (not Shields) |
| **Ysolde, Who Shatters the Still** (Rime Matron, Frost) | **Freeze and Shatter**: Deep Freeze **Freezes** the ally carrying the most buffs unless a Shield holds (Frozen: no turns, ordinary hits do not thaw). **Rime Shatter** follows: an area hit that deals double damage to the Frozen and breaks the ice | Deep Freeze is red; Rime Shatter always comes right after it | Shield first; cleanse the Frozen ally before Rime Shatter; heal them up; or Provoke Deep Freeze onto a high-MDEF tank |
| **Captain Thistle, the Deadeye of Briar Pass** (Briar) | Take Aim, then a Deadeye Shot that **pierces Shields** | Take Aim | Cover, dodge, or burst him while he aims |
| **Kohana, Mirage of Nine Tails** (Petal Kitsune, Sakura) | **The trickster**: **Mirage Veil** sends 50% of each single-target hit back at the attacker (never lethal); any area hit breaks it. **Nine-Tail Blaze** feeds on vanity: +25% (Hard +30%) to an ally for every buff they carry | Mirage Veil on her; the Blaze is red | Break the Veil with an area attack (Burn and Venom pass through); spread buffs thin and lean on Shields (not buffs) |
| **Cindrax, Heart of the Caldera** (Magma Wyrm, Caldera) | **The race against the heat**: Stoke gives a [Heat] stack for good (+15% damage each). **Quench**: each Water or Earth hit takes one stack off (once per action) | Stoke the Caldera | Burst it down, or keep hitting its weakness to cool it. Stoke no longer exposes it |

Names and titles (creator approved): each boss definition has `name`, `title` and `species` (the old name). Battle
text, tips and Ascension use the name; each fight's blurb introduces it once with its species. The wave banner shows
"Name, title", and so does Endless's boss arrival banner. The Ascension copies (data/ascension.js) carry the same names.

Engine pieces (js/engine/battle.js): `FG.HABITS.grudge` (`target.grudge[allyId]` sums damage dealt to it), the
`frozen` buff (`freeze` effect: turn skip reason "frozen", no dodging or reactions, not woken by hits), `shatter` on
an ability (multiplier on Frozen targets, then the ice breaks), the `mirageVeil` buff (`reflect`, skipped for area
hits, which break it; reflected damage is never lethal and triggers no reactions), `feedsOnBuffs` on an ability (per
generic good buff on the target), and `quench: { elements, stack }` on an enemy definition. The Chaos Absolute Zero now
Freezes the unshielded too. Tests cover each one.

Measured after the rework (lookahead: 40 fights, a few points either way are noise):

| Fight | Easy, naive | Hard, naive | Hard, lookahead (with tank or healer) | Chaos, naive | Chaos, lookahead (with tank or healer) |
|---|---|---|---|---|---|
| Meadow | 92% | 52% | 78% (86%) | 12% | 53% (56%) |
| Frost | 93% | 42% | 85% (92%) | 9% | 48% (53%) |
| Sakura | 90% | 47% | 83% (92%) | 7% | 50% (56%) |
| Caldera | 93% | 48% | 90% (92%) | 11% | 68% (67%) |

Chaos tuning: Meadow's boss wave has more HP (hp 1.4, atk 1.25) and its cataclysm takes 60% Max HP; Sakura's countdown
is 17 actions. Raising attack alone changed nothing, because these fights are decided by the cataclysm. Meadow Hard
naive is two points over its band; Meadow and Caldera Chaos naive one or two over. Left as they are: noise at this size.

## The bosses' company (2026-12-15, Opus; asked for by the creator)

Each boss wave now has one regular enemy that sets up the boss's signature. One idea per fight, always with an answer.

| Fight | Enemy | What it does | Answers |
|---|---|---|---|
| Meadow | Bolt Beetle | **Herd**: damage dealt to it also feeds Kragga's grudge | Let the tank break the Beetle, and the Stampede goes to the tank |
| Titan | Void Spawn | **Choir**: each other enemy standing makes Void Nova 20% stronger (base power lowered 15% to make room) | Thin them out before Gather Void |
| Dunes | Mirage Cobra | Its Venom bursts at once when Sahrak's Eruption lands on the same ally | Keep the poisoned ally from hitting Sahrak last; cleanse is no help (Venom is unique), killing the Cobra is |
| Frost | Icicle Bats, Frost Mites | **Chilled** (SPD -10%): Rime Shatter deals 50% more. Does not add to Frozen | Cleanse, or bring down whoever chilled them |
| Briar | Briar Archer | **Spotted**: Captain Thistle aims at that ally, and Deadeye Shot deals 20% more | Cover the arrow (the tank gets Spotted), dodge, cleanse, kill the Archer |
| Sakura | Shade Wraith | **Vanity**: DMG +10% for the whole party, which feeds Nine-Tail Blaze. Replaces its second Soul Drain | Use it, then kill the Wraith before the Blaze |
| Caldera | Ember Imp | **Last Ember**: its fall gives Cindrax a [Heat] stack | Time the kill, then quench |

Chilled, Spotted and Vanity end when whoever gave them falls (`fades` on the named buff). Data keys: `herd`, `lastGasp`,
`seeks` and `trait` (one line of text) on an enemy; `choir` and `exploits` on a move; the `detonateVenom` effect.
The trait shows on the fight briefing and in the intent popover.

**Fixed along the way:** the board's damage warnings ignored signature multipliers, so Rime Shatter on a Frozen ally and
the Blaze on a buffed one were under-reported. They now use `FG.expectedHit`. The Sakura and Frost fight briefings crashed
in commit 1888546 (no text for the Mirage Veil and Frozen effects); fixed, and a test now writes out every enemy move and
named buff. The briefing shows boss titles, and its move cards fit on phones.

**Difficulty:** compared with the previous version on the same 60 teams (Hard, lookahead), every fight moved by 4 points
or less. Sakura came out easier because Vanity helps the party, so its Hard ATK scale went from 1.5 to 1.6.

| Fight | Easy, naive | Hard, naive | Hard, lookahead (before) | Chaos, naive | Chaos, lookahead |
|---|---|---|---|---|---|
| Meadow | 92% | 51% | 73% (72%) | 12% | 48% |
| Titan | 95% | 48% | 85% (85%) | 5% | 55% |
| Dunes | 94% | 29% | 75% (77%) | 8% | 52% |
| Frost | 93% | 43% | 77% (80%) | 9% | 52% |
| Briar | 90% | 46% | 77% (73%) | 7% | 42% |
| Sakura | 94% | 49% | 82% (85%) | 8% | 53% |
| Caldera | 92% | 46% | 77% (77%) | 11% | 50% |

Side effect: Ascension and the Gauntlet share Nul's, Sahrak's, Ysolde's and the Captain's definitions, so they get these
moves too. Nul without Void Spawn beside it has a Void Nova 15% weaker than before.
