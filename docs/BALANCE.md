# FloofQuest: Balance Rules

The numbers every kit and enemy should follow. Change these rules on purpose, not one character at a time.
The goal: buffs, debuffs and counter-picks matter. Shred is the strongest damage buff, and a defensive kit is the obvious
pick against an enemy that spams one element or one damage type.

## The damage formula
Each line is its own bucket. Inside a bucket the effects add up; the buckets multiply.

```
damage = power% x attack stat                          (ATK, MATK, or DEF for Knot / Soloko's hits)
       x 100 / (100 + DEF x (1 + DEF Up) x (1 - shred))   the DEF bucket (MDEF for magic)
       x (1 + DMG Up)                                 the DMG% bucket   (FG.BATTLE.dealtFloor keeps it above 0.2)
       x (1 + DMG Taken Up)                           vulnerability     (implants, Soaked, Gather Void)
       x (1 - DMG Res)                                damage reduction  (capped at FG.BATTLE.reductionCap = 90%)
       x 1.5 on a weakness hit                        (Rallying Cheer raises it)
```

- **Shred** = every DEF Down on the target + every DEF ignore on the attacker, in **one additive pool**
  (DRLa's Marked 30% + Oarebt's Fired Up 15% + Tailwind 20% = 65%). Capped at 60% (`shredCap`, since 2026-12-14): past
  that, each point of shred is worth far more than the last (docs/BATTLE_DESIGN.md).
- **DEF Up** multiplies the base on its own, so a shred is never wasted against a buffed enemy.
- **DMG Res** (damage reduction, `dmgReduction` effects) is the mirror of DMG Up: a flat "takes X% less damage", its own
  multiplier, separate from DEF / MDEF Up (those change a stat, so they do more on a unit that already has DEF).
  It reads "DMG Res +15%". Party-wide versions (`allyGuard`, Knot's [Braced] and Unyielding) sit on the giver and count
  for every living ally. Enemies can have it too (Heat Haze). No per-element resistance: too niche.
- ATK / MATK buffs stay in the stat (they add with each other inside the stat).

Code: `FG.calcDamage`, `FG.effectiveDefence` and `FG.damageReduction` in js/engine/damage.js.

## Why shred is the strongest
Enemies carry a lot of DEF (below), so DEF is the biggest number between a hit and their HP. Shred removes part of it,
and every extra point of shred is worth more than the last one:

| Enemy DEF | Mitigation | Shred 20% | 40% | 60% |
|---|---|---|---|---|
| 100 (minion) | 50% | +11% | +25% | +43% |
| 150 (elite) | 60% | +14% | +32% | +56% |
| 200 (boss) | 67% | +15% | +36% | +67% |
| 300 (armored) | 75% | +18% | +43% | +82% |

DMG% and ATK% go the other way: they share a bucket, so each new one is worth a bit less than the last.
**Rules for kits:**
- Shred is rare: only a few kits give it. Shred values are larger than ATK / DMG buff values (30-40% shred against 20-35% ATK).
- DMG% buffs are common and small (10-25%).
- Two shred sources on one team is a real strategy, best against bosses and armored enemies.

## Enemy stats
Pick a tier for every enemy, then give it a DEF / MDEF split that says what it is (a beetle: high DEF, low MDEF;
a wisp: the opposite). The split is what makes physical or magic teams the better pick for a fight.

| Tier | DEF / MDEF (the higher one) | Mitigation | Notes |
|---|---|---|---|
| Minion | 80-130 | ~45-55% | dies to 2-3 hits from a dealer |
| Elite | 130-170 | ~60% | the threat of a wave |
| Boss | 180-220 | ~65-70% | both sides high, one side clearly lower |
| Armored | 250-300 | ~75% | one side only; the other side is soft |

- HP is set **after** DEF: a team without shred should still clear a fight close to its par.
- Hard multiplies DEF / MDEF by `scale.def` (1.1-1.15); do not raise base DEF for Hard.
- Enemy shields that scale off DEF (Carapace) need small powers (50-65%), because DEF is high and a recast refills the Shield to full.
- Hard fights: at most about 70-80 actions for a team with a healer, about 50-65 with a tank (the user's pace target).
- Moves should lean on one element and one damage type per enemy, so DEF / MDEF kits have a target.

Current enemies (Normal, before the Hard scale):

| Enemy | Tier | DEF | MDEF | Leans on |
|---|---|---|---|---|
| Mossling | Elite | 120 | 90 | Earth, mixed |
| Gale Wisp | Minion | 80 | 150 | Wind magic |
| Bolt Beetle | Elite | 170 | 90 | Thunder, physical |
| Void Spawn (all kinds) | Minion | 140 | 60 | Dark magic |
| Void Titan | Boss | 270 | 110 | Dark, both |
| Dust Scorpion | Minion | 130 | 80 | Earth, Venom |
| Sand Scarab | Armored | 280 | 100 | Earth, shield |
| Dune Tyrant | Boss | 200 | 160 | Earth, physical |
| Mirage Cobra | Elite | 100 | 170 | Fire magic, Venom |
| Ember Imp / Stone Golem / Shade Wraith | (not in a fight yet) | 70 / 260 / 100 | 130 / 80 / 180 | |

## Ally stats
Every character has unique stats, inside the band of their job:

| Job | HP | Main attack stat | DEF / MDEF |
|---|---|---|---|
| Damage dealer | 750-950 | 120-150 | 40-70 |
| Tank / bruiser | 1400-1800 | 70-110 (or scales DEF) | 110-150 |
| Healer | 1200-1400 | 80-100 | 70-100 |
| Support / amplifier | 650-850 | 45-110 | 35-70 |

Polar is the evasion tank: HP and DEF below the tank band on purpose, made up for by his dodge. His basic attack is
60% ATK (was 90%, above every damage dealer's), so his damage comes from Ripostes and his ultimate.
Telegraphed heavy hits cannot be dodged, and area attacks face half his chance: heavy hits need another answer.

Damage split in a team: the dealer about 70%, the tank or bruiser 20-30%, supports little to none.
A sustain slot is either a healer (less damage, keeps the team up) or a tank / bruiser (more damage, no healing).

## Defensive counters
Defence should be a real answer, not a side note:
- DEF / MDEF Up buffs: 30-50%. They do more on characters who already have DEF (a tank), as they should.
- DMG Res: 15-30% on a buff, up to 50% on a big, short window (Knot's ultimate). It works on everyone the same way.
- An enemy that hits one damage type hard (heavy magic, heavy physical) should make the matching DEF / MDEF kit the
  default pick for that fight; DMG Res is the general answer to big hits.
- Healing scales from Max HP; Shields from DEF or Max HP.

## The balance audit (`node tools/balance-audit.js`)
One report that checks the kits and enemies against these rules. It only reads data and plays fights in memory.
- Without options (a second or two):
  - every kitted character's stats against its job band, and effective HP;
  - every ability's damage against a reference boss (DEF / MDEF 200);
  - SP efficiency: what a skill adds over a basic attack, per SP swing (its cost plus the basic's +1);
  - basic attacks compared across the roster, ultimate damage per 100 energy;
  - every damage-buff source by bucket and who it reaches, and each team's multiplier ceiling;
  - each enemy's tier band, DEF / MDEF split and biggest hit as a share of the frailest and toughest ally's HP, per tier.
- `--sim` plays every team of 3 on every fight of a tier (`--tier Hard`, the default) with the fast bot, about 2 minutes:
  each character's win-rate, speed and safety impact (teams with them against teams without), and their share of the
  best and worst 10% of teams. `--smart` uses the lookahead bot (about 1.5 s a fight; pair it with `--fights 2`).
- Ends with a **Flags** list: everything outside these rules. `--out report.md` writes it to a file.
- Buffs the engine applies in code rather than data (Baton Pass's Fired Up, Erlyn's Tailwind, Mlem's implant) are
  listed by hand in `CODE_SOURCES` at the top of section 3; add new ones there.

