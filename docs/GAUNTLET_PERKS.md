# Gauntlet perks

Every perk in the game right now, by rarity. Generated from `data/endless.js` by `node tools/perks-doc.js`:
change the perks there, then run it again.

- Each perk can be taken **once** per run (no stacking).
- "Offered when" = the perk only shows up in picks if the party has that character, role or element.
- A pick offers 3 perks of one rarity. Odds per round are below.
- Total: **50 perks**.

## Bronze (23)

| Perk | What it does | Offered when |
|---|---|---|
| **Sharpened Claws** | Every ally: ATK +10%. | always |
| **Starry Notebook** | Every ally: MATK +10%. | always |
| **Thick Fur** | Every ally: DEF and MDEF +12%. | always |
| **Snack Stash** | Every ally: Max HP +10%. | always |
| **Zoomies** | Every ally: SPD +5. | always |
| **Lucky Pebble** | Every ally deals +6% damage. | always |
| **Piggy Bank** | Max SP +1. | always |
| **Head Start** | Start every round with +2 SP. | always |
| **Charged Bell** | At the start of every round, every ally gains 30% of their ultimate. | always |
| **Static Socks** | An ally gains +3 energy each time they are hit. | always |
| **Prism** | Hits on an enemy's weakness deal +15% damage. | always |
| **Ember Badge** | Fire allies deal +15% damage. | a Fire ally in the party |
| **Tide Badge** | Water allies deal +15% damage. | a Water ally in the party |
| **Pebble Badge** | Earth allies deal +15% damage. | an Earth ally in the party |
| **Breeze Badge** | Wind allies deal +15% damage. | a Wind ally in the party |
| **Spark Badge** | Thunder allies deal +15% damage. | a Thunder ally in the party |
| **Sun Badge** | Light allies deal +15% damage. | a Light ally in the party |
| **Moon Badge** | Dark allies deal +15% damage. | a Dark ally in the party |
| **Star Badge** | Cosmic allies deal +15% damage. | a Cosmic ally in the party |
| **Momentum** | Each kill gives the ally who landed it 15 energy. | always |
| **Welcome Mat** | Enemies that drop into the field get DEF and MDEF -20% for 2 turns. | always |
| **Comfy Blanket** | Between rounds, every standing ally heals 15% of their Max HP. | always |
| **Herbal Tea** | All healing your party does is 15% stronger. | always |

## Silver (7)

| Perk | What it does | Offered when |
|---|---|---|
| **Fortune Cookie** | Each skill has a 20% chance to cost no SP. | always |
| **Encore** | After an ally uses their ultimate, the other allies gain 10 energy. | always |
| **Spoils** | Each kill restores 1 SP. | always |
| **Ambush** | Enemies that drop into the field lose 10% of their Max HP straight away. | always |
| **Vampire Fang** | Allies heal 8% of the damage they deal. | always |
| **Second Wind** | Once per round, the first ally to fall gets back up with 30% HP. | always |
| **Bubble Wrap** | Every ally starts each round with a Shield of 15% of their Max HP. | always |

## Gold (13)

| Perk | What it does | Offered when |
|---|---|---|
| **Golden Acorn** | Every 3rd skill each round costs no SP. | always |
| **Overcharge** | Ultimates cost 20% less energy. | always |
| **Harmony Charm** | +8% damage for each different element in your party. | always |
| **Mono Pact** | If your whole party shares one element: +35% damage. Otherwise nothing. | always |
| **Bounty Board** | +3% damage for each kill this round. | always |
| **Phoenix Feather** | Once per run, when your party falls, everyone gets back up with 50% HP. Then it burns away. | always |
| **Fighter's Belt** | Fighters' basic attacks deal +50% damage. | a Fighter in the party |
| **Mage's Hat** | Mages' skills deal +20% damage. | a Mage in the party |
| **Saboteur's Kit** | Saboteurs deal +25% damage to enemies with a debuff. | a Saboteur in the party |
| **Support's Whistle** | When a Support uses a skill, the other allies gain 8 energy. | a Support in the party |
| **Tank's Banner** | Tanks take 20% less damage. | a Tank in the party |
| **Glass Cannon** *(cursed)* | Every ally deals +50% damage, but has 30% less Max HP. | always |
| **Sugar Rush** *(cursed)* | Every ally: SPD +20, but healing they receive is 30% weaker. | always |

## Prismatic (7)

| Perk | What it does | Offered when |
|---|---|---|
| **Cheese Wheel** | Jello starts every round with 6 Pocket Rats, and his rat explosions deal +30% damage. | Jello in the party |
| **Megaphone** | Oarebt's Baton Pass also gives the ally 25 energy. | Oarebt in the party |
| **Lucky Dice** | Soloko's own actions give 2 Lucky Seven instead of 1. | Soloko in the party |
| **Pressed Flower** | Erlyn's healing is 40% stronger, and Wildflower Meadow lasts 1 turn longer. | Erlyn in the party |
| **Tide Pearl** | DRLa deals +40% damage to Marked enemies. | DRLa in the party |
| **Spiked Collar** | Knotanother's counters deal +60% damage. | Knotanother in the party |
| **Malware.zip** | Enemies with one of Mlem's implants take +25% damage from everyone. | Mlem in the party |

## Odds

The pick after clearing each round (%), Bronze / Silver / Gold / Prismatic. The pick after Round 5 is always Prismatic.

| After round | Bronze | Silver | Gold | Prismatic |
|---|---|---|---|---|
| 1 | 55 | 30 | 12 | 3 |
| 2 | 50 | 32 | 14 | 4 |
| 3 | 44 | 34 | 17 | 5 |
| 4 | 36 | 36 | 22 | 6 |
| 5 | 30 | 37 | 26 | (always) |
| 6 | 0 | 45 | 45 | 10 |
| 7 | 0 | 38 | 50 | 12 |
| 8 | 0 | 30 | 55 | 15 |
| 9 | 0 | 22 | 60 | 18 |

Mini-boss drops (never Prismatic):

| Round | Bronze | Silver | Gold |
|---|---|---|---|
| 1 | 70 | 27 | 3 |
| 2 | 66 | 30 | 4 |
| 3 | 62 | 33 | 5 |
| 4 | 56 | 37 | 7 |
| 5 | 50 | 41 | 9 |
| 6 | 0 | 86 | 14 |
| 7 | 0 | 83 | 17 |
| 8 | 0 | 80 | 20 |
| 9 | 0 | 77 | 23 |
| 10 | 0 | 75 | 25 |
