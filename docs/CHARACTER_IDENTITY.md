# FloofQuest: character identity pass (proposal)

Status: **proposal by Opus, 2026-12-14, reviewed by the creator the same day** (decisions at the end). Nothing in any kit has changed because of this
document (Polar's dodge change came earlier, from docs/BATTLE_DESIGN.md). The kit-format rewrite will come later; this
is about what each character is *for*.

The creator's brief: every character has defining strengths and weaknesses, without overshadowing others in the same
role.

## The rule

Each character gets:
- **one question they answer best:** the fight, or the moment, where bringing them is the obvious move;
- **one real weakness:** a kind of fight where they are a liability, so picking them is a choice;
- **a lane in their role** that no role-mate shares. Two tanks can both protect, but never the same way.

A fight (docs/BATTLE_DESIGN.md) asks a question; a character is an answer. When every character answers something and
fails at something, team building becomes reading the fight.

## What the bots measured

Lookahead bot, Hard, every third team, one seed per team. Each cell is the win rate of teams with that character, and in
brackets how far above or below the fight's average that is. Measured on the five fights as they stood before today's
rebuilds of the last four, so read it as a trend, not a verdict.

| Character | Meadow | Titan | Dunes | Frost | Briar | Share of the team's damage |
|---|---|---|---|---|---|---|
| DRLa | 67 (-13) | 33 (-24) | 50 (-7) | 42 (-11) | 58 (+6) | 57% |
| Erlyn | 85 (+5) | 92 (+35) | 85 (+27) | 69 (+17) | 77 (+24) | 3% |
| Godking | 92 (+12) | 85 (+27) | 54 (-4) | 100 (+48) | 38 (-14) | 37% |
| Saffra | 67 (-13) | 50 (-7) | 42 (-16) | 33 (-19) | 25 (-28) | 52% |
| Jello | 50 (-30) | 20 (-37) | 50 (-7) | 30 (-23) | 30 (-23) | 54% |
| Knotanother | 100 (+20) | 58 (+1) | 83 (+26) | 67 (+14) | 83 (+31) | 30% |
| Mlem | 77 (-3) | 62 (+4) | 23 (-34) | 38 (-14) | 31 (-22) | 25% |
| Oarebt | 64 (-16) | 27 (-30) | 36 (-21) | 27 (-25) | 27 (-25) | 1% |
| Polar | 89 (+9) | 56 (-2) | 67 (+9) | 44 (-8) | 89 (+36) | 23% |
| Soloko | 100 (+20) | 73 (+16) | 80 (+23) | 60 (+7) | 67 (+14) | 48% |

**The big pattern: survival decides Hard, damage barely does.** Tanks and Erlyn lift win rates almost everywhere; the
damage dealers (DRLa, Jello, Saffra) and Oarebt pull them down although they deal most of the damage. A slow, safe team
wins; a fast, fragile one dies. Two answers, both already started in the fight rebuild:
- **fights that punish slowness:** enrage phases, the Caldera's rising Heat, Chaos countdowns, burst windows (Lower
  Horns, Gather Void, Gathering Tails, Stoke) where damage dealers shine;
- **each damage dealer gets one survival tool that fits who they are** (below), so fragile does not mean dead weight.

## The ten

### Tanks: four different ways to protect

| | Lane | Answers best | Falls short against |
|---|---|---|---|
| **Knotanother** | Redirect and punish: Cover one ally, counter every hit | Single-target pressure, Brawlers, one big telegraphed hit (Cover) | Area attacks (Cover does not stop them), magic (MDEF 95), speed (SPD 84) |
| **Soloko** | Spread protection: party Shields, Jackpot | Many hits on many allies, delayed damage (Venom), buff thieves (Shields are not buffs) | Huge single hits that break a Shield and keep going; Earth |
| **Godking** | Absorb and drain: Provoke, MDEF, lifesteal, Dread | Magic bosses, long fights | Physical burst (DEF 70), Fire |
| **Polar** | Evade and tempo: dodge, Riposte, Waltz for the party | Many small hits, single attackers | Telegraphed heavy hits (no dodge), area attacks (half), Thunder |

These lanes are already distinct; the numbers say Soloko is the one at risk of overshadowing (positive on every fight),
because a Shield answers almost every kind of damage.
- **Soloko, proposal:** no change to his kit. Give some enemies a **Pierce** keyword instead (a hit that ignores Shields:
  a Deadeye Shot, an Eruption), so Shields stop being the universal answer and Cover or DMG Res matter there. This is a
  fight-side tool, like the targeting habits.
- **Knotanother, proposal:** none. He is strong where he should be (Briar +31, Meadow +20) and weak on magic fights.
- **Godking, proposal:** none. Frost +48 and Briar -14 is exactly a defining strength and weakness.
- **Polar:** already changed (heavy hits cannot be dodged, area attacks at half). Watch him; no further change.

### Damage dealers: three kinds of damage

| | Lane | Answers best | Falls short against |
|---|---|---|---|
| **DRLa** | Single-target burst and follow-ups on [Marked] | Bosses, armour (Marked shreds), burst windows | Swarms, magic (MDEF 45), Thunder |
| **Saffra** | Attrition and punishment: Burn, Pyre from the party's pain | Groups, long fights, Afflictions orbs | Burst races; fragile (820 HP, DEF 45) |
| **Jello** | Spreading swarm: Rats that detonate across the line | Groups, Afflictions orbs | Lone fast bosses; very fragile (780 HP, DEF 40) |

All three measure as liabilities on Hard. Proposals, one survival tool each, in their own voice:
- **DRLa:** his SP curve is steep (Undertow gives 2.3x the damage per SP of Eyes on You). Proposal: Eyes on You 95% to
  **120% ATK**, so marking is worth its turn. Survival: none needed; Fighter HP (900) is enough once his windows matter.
- **Saffra: "Kindled Ward".** Pyre Ward also gives its holder **DMG Res 15%** while it lasts. Her kit already wants a
  tank to take hits (double Pyre on the warded ally); this makes the ward a real protective tool and keeps her the
  punisher. Also: start each wave with **40 Pyre** (was 30), so Ashfall is ready one turn earlier in a race.
- **Jello: "Rat Wall".** While Jello has 3 or more [Pocket Rats], a hit on him spends 1 to take 30% less damage. Funny,
  readable, and it ties his survival to playing his resource well (Call the Pack empties the pocket).

### Supports: three ways to help

| | Lane | Answers best | Falls short against |
|---|---|---|---|
| **Erlyn** | Sustain: heals, cleanse, DMG Res, Tailwind | Attrition, debuff fights (Sakura), area pressure | Burst that outpaces healing; adds no damage |
| **Oarebt** | Tempo: turns, SP, ATK / MATK, Fired Up | Burst windows, races | Everything that kills her first (650 HP); adds no defence |
| **Mlem** | Sabotage: implanted weaknesses, debuffs, extensions | Bosses without a fitting weakness, Exploits orbs | Earth fights (his weakness), burst on him (720 HP) |

- **Erlyn:** the only healer and positive everywhere. That is fine for the only healer; no change. Overshadowing risk
  comes when a second healer arrives: give them a different lane (Shield-healing, or burst-healing) then.
- **Oarebt** is the weakest kit in the roster on every measure (negative on all five fights, 1% of the damage). Her lane,
  tempo, is real (Titan Chaos and Volcano, where windows matter, are her best fights), but she has nothing for a bad
  turn. Proposal: **Baton Pass also gives the moved ally a Shield worth 10% of their Max HP**: the coach pushes you
  forward *and* covers you while you go. It keeps her about tempo, and makes "pull the tank's turn forward before the
  Stampede" a real play.
- **Mlem:** fine as a saboteur; his weakness is real (Dunes -34, all Earth). Proposal (readability): [Monsterized]
  lowers the hit enemy's *stronger* attack stat (ATK or MATK) instead of a random one, so his help is predictable.

## Summary of proposals (none applied)

| Character | Change | Why |
|---|---|---|
| DRLa | Eyes on You 95% to 120% ATK | SP curve; marking worth its turn |
| Saffra | Pyre Ward also DMG Res 15%; 40 Pyre per wave (was 30) | A survival tool in her lane; faster Ashfall |
| Jello | Rat Wall: with 3+ Pocket Rats, a hit spends 1 for 30% less damage | Survival in his lane |
| Oarebt | Baton Pass also Shields the moved ally (10% of their Max HP) | Weakest kit; tempo that protects |
| Mlem | Monsterized lowers the stronger attack stat, not a random one | Readability |
| Enemies | A **Pierce** keyword for a few big hits (ignores Shields) | Shields stop being the answer to everything |

How to check them: apply one at a time, run `node tools/balance-audit.js --sim --smart` and the per-fight measurements
(docs/BATTLE_DESIGN.md), and keep each character's swing within about 10-15 points of the average, with every
character above average on at least two fights and below on at least one.

## The creator's decisions (2026-12-14)

- **Oarebt: proposal withdrawn.** A deeper test (fixed pairs, swapping the third slot, normal and twice-as-deep
  lookahead) showed the bots use her kit (Baton Pass and Pep Talk most, her basic attack least) and that her teams win
  about 30% faster than Erlyn's or Polar's. She is the speed pick; the win-rate-only matrix hid it. Her lane is right.
- **DRLa, Saffra, Jello: neither stat raises nor tools yet.** Re-measure the damage dealers on the rebuilt fights with
  win rate *and* speed first.
- **Mlem (Monsterized lowers the stronger attack stat): approved.**
- **Pierce (a few enemy hits ignore Shields): approved.**
- **Scoring: rework approved** (docs/BATTLE_DESIGN.md, "Scoring").

## Kit philosophy: roles and subroles (creator's draft, 2026-12-14)

The creator's idea: each role splits into subroles, so a new character gets a lane before it gets a kit.

| Role | Subrole | Specialization |
|---|---|---|
| Tank | Vanguard | Offensive tank: bruiser, retaliation, self-sustain, respectable damage |
| Tank | Guardian | Defensive tank: mitigation, Shields, Cover, taunts, party protection |
| Fighter | Duelist | Consistent single-target damage, follow-ups, combos |
| Fighter | Slayer | High burst, executions, powerful but conditional attacks |
| Fighter | Reaver | Multi-target damage, sweeping attacks, sustained pressure |
| Mage | Sorcerer | Direct magic damage, powerful spells, burst |
| Mage | Arcanist | Scaling through stacks, resource building, magical synergies |
| Mage | Invoker | Sustained magic through summons, persistent effects or damage over time |
| Support | Healer | Direct healing, regeneration, cleansing |
| Support | Warden | Shields, defensive buffs, damage prevention; can stand in for a Tank |
| Support | Tactician | Offensive buffs, SP generation, energy, action economy |
| Saboteur | Hexer | Stat reductions, vulnerabilities, damage amplification |
| Saboteur | Disruptor | Turn delays, action manipulation, buff removal, crowd control |
| Saboteur | Afflictor | Lasting harmful effects, damage over time, debuff spread |

**The creator's rule for Supports and Saboteurs:** they earn their slot over a second damage dealer by amplifying the
team's damage or sabotaging the enemy, and they ease the **SP economy**, the game's central constraint. Oarebt makes
SP use relaxed; Mlem should touch SP in his own way too.

### Where the ten sit

| Character | Subrole | Notes |
|---|---|---|
| Knotanother | Guardian (with Vanguard's retaliation) | Cover is his core; counters are his flavour |
| Soloko | Guardian | Party Shields; the pure protector |
| Godking | Vanguard | Lifesteal, self-sustain, Dread; Provoke is his one Guardian tool |
| Polar | Vanguard | Evasion into Riposte; Waltz gives the party a taste of it |
| DRLa | Duelist | Marked plus follow-ups; Undertow leans toward Slayer |
| Saffra | Arcanist | Pyre is the resource; Burn borrows from the Afflictor |
| Jello | Invoker | The rats are his summons |
| Erlyn | Healer | Also cleanses and gives DMG Res |
| Oarebt | Tactician | The textbook case |
| Mlem | Hexer | Implanted weaknesses, debuffs |

Open lanes for future characters: Slayer, Reaver, Sorcerer, Warden, Disruptor, Afflictor.

### Opus's notes on the draft

1. **It works, and it fixes the overshadowing problem at the source:** two characters in the same role never share a
   subrole, and the roster already maps onto it cleanly.
2. **Draw three borders sharply,** or the subroles will blur:
   - *Guardian vs Warden:* a Guardian **draws** attacks (taunt, Cover, bulk); a Warden **prevents** damage from the
     back line without being the target. That is what lets a Warden stand in for a Tank without being one.
   - *Invoker vs Afflictor:* give damage over time on enemies to the Afflictor, and summons and lasting fields to the
     Invoker. Saffra's Burn sits on this line; that is fine for one character, not for a pattern.
   - *Slayer vs Sorcerer:* both burst. Keep them apart by damage type (DEF vs MDEF), which already matters per fight.
3. **One primary subrole per character, flavour from at most one other.** Knotanother is a Guardian who retaliates,
   not half of each; that keeps lanes readable.
4. **Give every Support and Saboteur subrole one SP angle** that fits it, following the creator's rule:
   - Tactician: makes SP directly (Oarebt).
   - Healer: saves SP, since a cleanse or a regen spares the party a reactive turn.
   - Warden: a Shield that holds refunds SP to the holder, or similar.
   - Hexer: more damage per SP spent. For Mlem, an idea in his voice: **a hit on a weakness Mlem implanted gives the
     hitter +1 SP** (once per action). It ties his SP help to playing his sabotage well.
   - Disruptor: denies the enemy turns, which is SP-free tempo.
   - Afflictor: damage that keeps coming without spending more SP.
5. **Disruptors need a boss rule before the first one ships.** Turn delays and crowd control are very strong in a
   turn-order game; bosses should resist them (shorter delays, or a resist that builds up), or a Disruptor would
   lock out the fights the battle design wants to lean, not lock.

None of this changes a kit yet. The subroles could later show on the character screen (a UI change, for approval).

### Second round (2026-12-14)

**Creator:** roles and subroles will drive kit and fight design from now on. Jello is an **Arcanist** (rats are stacks
that build and detonate); real summons are a separate mechanic for later. Subrole identities matter most; kits can be
redesigned later to fit their subrole.

**Opus's changes, approved by the creator (2026-12-14):** the Challenger subrole, the sharpened definitions below, and the rule that two characters share a subrole only by opposite means.

| | Was | Proposed |
|---|---|---|
| Tank: **Challenger** (new) | — | Demands the hits and punishes them: taunts, Cover, counters, ripostes. Wants to be attacked. |
| Tank: Vanguard | Offensive tank, bruiser, retaliation, self-sustain, respectable damage | Bruiser: self-sustain, lifesteal, damage that grows from its own bulk or missing HP. (Retaliation moves to Challenger.) |
| Tank: Guardian | Mitigation, Shields, Cover, taunts, party protection | Protects the party with its own bulk: Shields and damage reduction for others, scaled from the tank's stats. (Cover and taunts move to Challenger.) |
| Mage: Invoker | Summons, persistent effects or damage over time | Damage from what it leaves behind: burning, wards, fields; summons when they exist. |
| Saboteur: Afflictor | Persistent harmful effects, damage over time, debuff spread | Spreads harm as sabotage: debuffs and damage over time that jump between enemies. (The Invoker owns damage over time as a damage dealer; the Afflictor owns spreading it.) |
| Support: Warden | Shields, defensive buffs, damage prevention | Prevents damage from the back line: timed Shields, DMG Res, cleanses before a hit. Never the target, unlike a tank. |

**Roster with these changes:**

| Character | Subrole | Why |
|---|---|---|
| Knotanother | Challenger | Cover pulls the hit onto him, every hit on him is a counter |
| Polar | Challenger (by the opposite means) | Spotlight asks for the attacks, dodges make them miss, Riposte answers |
| Godking | Vanguard | Lifesteal, magic bulk, his skills cost his own HP |
| Soloko | Guardian | Party Shields scaled from his own stats |
| Saffra | Invoker | Burn and Pyre Ward: damage from what she leaves burning |
| Jello | Arcanist | Rats build up and detonate |

Knotanother and Polar would share Challenger: one takes the hit and returns it, the other makes it miss and returns it.
That is a fair exception if the rule becomes "two characters share a subrole only by opposite means". The alternative
is Polar as Vanguard, which fits him worse (he has no self-sustain).

### Built (2026-12-14)

- **Mlem:** Monsterized lowers the enemy's stronger attack stat (ATK or MATK) instead of a random ATK / MATK / SPD.
- **Pierce:** Deadeye Shot and the Dune Tyrant's Eruption ignore Shields (docs/BATTLE_DESIGN.md).
- **Bot check:** the lookahead bot now values lasting buffs and debuffs. Oarebt and Mlem stay last on Hard (-22, -27
  points of win rate) and low on Chaos (-18, -13), and Oarebt's winning teams are slower than average, not faster. The
  gap is in their kits: next is the SP angle for supports, measured before anything is applied.
