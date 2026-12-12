# Gauntlet perks

Every perk in the game right now, by rarity. Generated from `data/endless.js` by `node tools/perks-doc.js`:
change the perks there, then run it again.

- Each perk can be taken **once** per run (no stacking).
- "Offered when" = the perk only shows up in picks if the party has that character, role or element.
- A pick offers 3 perks of one rarity. Odds per round are below.
- Total: **61 perks**.

## Bronze (23)

| Perk | What it does | Offered when |
|---|---|---|
| **Sharpened Claws** | Every ally: ATK +20%. | always |
| **Starry Notebook** | Every ally: MATK +20%. | always |
| **Thick Fur** | Every ally: DEF and MDEF +30%. | always |
| **Snack Stash** | Every ally: Max HP +10%. | always |
| **Zoomies** | Every ally: SPD +10. | always |
| **Lucky Pebble** | Every ally deals +10% damage. | always |
| **Piggy Bank** | Max SP +1. | always |
| **Head Start** | Start every round with +2 SP. | always |
| **Charged Bell** | At the start of every round, every ally gains 30% of their ultimate. | always |
| **Static Socks** | An ally gains +3 energy each time they are hit. | always |
| **Prism** | Hits on an enemy's weakness deal +15% damage. | always |
| **Ember Badge** | Fire allies deal +20% damage. | a Fire ally in the party |
| **Tide Badge** | Water allies deal +20% damage. | a Water ally in the party |
| **Pebble Badge** | Earth allies deal +20% damage. | an Earth ally in the party |
| **Breeze Badge** | Wind allies deal +20% damage. | a Wind ally in the party |
| **Spark Badge** | Thunder allies deal +20% damage. | a Thunder ally in the party |
| **Sun Badge** | Light allies deal +20% damage. | a Light ally in the party |
| **Moon Badge** | Dark allies deal +20% damage. | a Dark ally in the party |
| **Star Badge** | Cosmic allies deal +20% damage. | a Cosmic ally in the party |
| **Momentum** | Each kill gives the ally who landed it 15 energy. | always |
| **Welcome Mat** | Enemies that drop into the field get DEF and MDEF -20% for 2 turns. | always |
| **Comfy Blanket** | Between rounds, every standing ally heals 15% of their Max HP. | always |
| **Herbal Tea** | All healing your party does is 15% stronger. | always |

## Silver (15)

| Perk | What it does | Offered when |
|---|---|---|
| **Fortune Cookie** | Each skill has a 20% chance to cost no SP. | always |
| **Encore** | After an ally uses their ultimate, the other allies gain 10 energy. | always |
| **Spoils** | Each kill restores 1 SP. | always |
| **Ambush** | Enemies that drop into the field lose 10% of their Max HP straight away. | always |
| **Vampire Fang** | Allies heal 8% of the damage they deal. | always |
| **Second Wind** | Once per round, the first ally to fall gets back up with 30% HP. | always |
| **Bubble Wrap** | Every ally starts each round with a Shield of 8% of their Max HP. | always |
| **Hot Cocoa** | At the start of every round, every ally is cleansed of all generic debuffs. | always |
| **Thorny Mittens** | When an enemy hits an ally, it takes 20% of that damage back. | always |
| **Underdog** | Allies below 35% HP deal +30% damage. | always |
| **Boss Hunter** | Mini-bosses and bosses take +20% damage. | always |
| **Sticky Notes** | Debuffs your party inflicts last 1 turn longer. | always |
| **Battery Pack** | Allies gain 20% more energy from every source. | always |
| **Picnic Basket** | Each kill heals the ally with the lowest HP for 6% of their Max HP. | always |
| **Shield Polish** | Shields your party gives are 20% stronger. | always |

## Gold (14)

| Perk | What it does | Offered when |
|---|---|---|
| **Golden Acorn** | Every 3rd skill each round costs no SP. | always |
| **Overcharge** | Ultimates cost 20% less energy. | always |
| **Harmony Charm** | +8% damage for each different element in your party. | always |
| **Mono Pact** | If your whole party shares one element: +35% damage. Otherwise nothing. | always |
| **Bounty Board** | +3% damage for each kill this round. | always |
| **Phoenix Feather** | Once per run, when your party falls, everyone gets back up with 50% HP. Then it burns away. | always |
| **Curtain Call** | After an ally uses their ultimate, they take a free extra turn straight away. Their buffs and debuffs do not run down during it. | always |
| **Fighter's Belt** | Fighters' basic attacks deal +150% damage. | a Fighter in the party |
| **Mage's Hat** | Mages' skills deal +40% damage. | a Mage in the party |
| **Saboteur's Kit** | Saboteurs deal +60% damage to enemies with a debuff. | a Saboteur in the party |
| **Support's Whistle** | When a Support uses a skill, the other allies gain 10 energy. | a Support in the party |
| **Tank's Banner** | Tanks take 20% less damage. | a Tank in the party |
| **Glass Cannon** *(cursed)* | Every ally deals +50% damage, but has 30% less Max HP. | always |
| **Sugar Rush** *(cursed)* | Every ally: SPD +25, but healing they receive is 30% weaker. | always |

## Prismatic (9)

| Perk | What it does | Offered when |
|---|---|---|
| **Cheese Wheel** | Jello starts every round with 6 Pocket Rats, and his rat explosions deal +30% damage. [Rats] can now stack to 7. | Jello in the party |
| **Megaphone** | Oarebt has +20% Max HP, and her Baton Pass also gives the ally 25 energy. After her ultimate, her next basic attack becomes Encore: (300% MATK, Full) Light Magic damage to every enemy (once; it does not stack). | Oarebt in the party |
| **Lucky Dice** | Soloko's own actions give 2 Lucky Seven instead of 1. Jackpot deals 500% DEF instead of 300%. An enemy that hits him has a 50% chance (instead of 35%) to be Paralyzed. | Soloko in the party |
| **Pressed Flower** | Erlyn's healing is 50% stronger, [Tailwind] fills 50% faster, and Wildflower Meadow lasts 1 turn longer. Hurricane: each time [Tailwind] goes off, a storm hits every enemy for 30% of the HP Erlyn healed to fill it (Wind; DEF and MDEF don't reduce it). | Erlyn in the party |
| **Tide Pearl** | DRLa can hold 5 [Tidal Charge] instead of 3, and each enemy kill gives him 1 back. His follow-up attacks deal 200% ATK instead of 140%. | DRLa in the party |
| **Spiked Collar** | Knotanother's counters deal double damage, and he counters any enemy that hits an ally, not just himself. An attack that hits several allies gets a counter for each. | Knotanother in the party |
| **Hollow Throne** | [Dread] can stack to 9. Soul Rend only consumes half of the target's [Dread] (rounded up) and also hits the adjacent enemies for 25% of its damage. While Godking has [Communion], overhealing from his lifesteal becomes a Shield instead, up to 10% of that ally's Max HP. | Godking in the party |
| **Malware.zip** | Mlem can implant 2 [Weakness] on a target, and his ultimate implants one on every enemy it hits. His implants last 2T longer and add +25% more weakness damage. Mlem also gets +30% Max HP and +40% Cosmic DMG. | Mlem in the party |
| **Undying Ember** | When Saffra uses Ashfall with 100 [Pyre], she gets 50 [Pyre] back. Ashfall no longer uses up Burns: they still erupt, then stay on with their duration back to full. | Saffra in the party |

## Odds

The pick after clearing each round (%), Bronze / Silver / Gold. Prismatic is never rolled: the picks after Rounds 3, 6, 9 are always Prismatic (Gold fills up an offer once the party's Prismatic perks run out).

| After round | Bronze | Silver | Gold | Prismatic |
|---|---|---|---|---|
| 1 | 57 | 31 | 12 |
| 2 | 52 | 33 | 15 |
| 3 | Prismatic |
| 4 | 38 | 38 | 24 |
| 5 | 32 | 40 | 28 |
| 6 | Prismatic |
| 7 | 0 | 43 | 57 |
| 8 | 0 | 35 | 65 |
| 9 | Prismatic |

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
