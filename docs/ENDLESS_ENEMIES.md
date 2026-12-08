# Endless Mode: bosses and enemies (design draft)

Part of [ENDLESS.md](ENDLESS.md). Status: **draft for discussion**: names, moves and numbers are all open to change.

**Goal:** every round should feel different. Each enemy has **one clear job** and **one trick** the player can read on its card
and answer. A round's queue draws from its biome, so a biome needs enough enemies that two runs rarely look alike.

**Stats** below are base stats, before the round's scaling, in the same range as the current enemies
(a common enemy has roughly 500–1000 HP; a boss roughly 2000–2600).

**⚙** marks a mechanic the engine doesn't have yet. Everything else reuses what the game already does
(Venom, Shields, Sleep, Paralyzed, Burrow, Enrage, Cover, heavy hits, stat buffs and debuffs).

## The roster at a glance

| Biome | Common enemies (✦ = new) | Bosses (✦ = new) |
|---|---|---|
| **Meadow** | Mossling, Gale Wisp, Bolt Beetle, Ember Imp, ✦Thornback, ✦Pollen Fairy | ✦Queen Bloomthorn |
| **Cavern** | Stone Golem, Shade Wraith, Void Spawn (3 kinds), ✦Crystal Bat, ✦Boomcap | Void Titan, ✦Crystal Hoarder, ✦Hollow King |
| **Desert** | Dust Scorpion, Sand Scarab, Mirage Cobra, ✦Sand Bandit, ✦Tumbleweed, ✦Dune Shaman | Dune Tyrant, ✦Sol & Luna |
| **Snowfield** | ✦Frost Pup, ✦Ice Golem, ✦Snow Owl, ✦Yeti Cub, ✦Icicle Wisp, ✦Penguin Knight | ✦Frostmaw, ✦Thunderkite |

That's **13 new common enemies**, **6 new bosses** (Sol & Luna are two units) and **3 boss minions**: 23 portraits in all.
Until the art exists, they use the placeholder face the game already shows for a missing portrait.

**Enemy jobs**, so a queue always mixes them: **hitter** (deals damage), **tank** (soaks hits, protects), **debuffer**,
**healer / buffer** (a kill priority), **trickster** (a twist you must play around).

---

## New common enemies

### Meadow
| Enemy | Job | Weak to | Stats (HP / ATK / MATK / DEF / MDEF / SPD) | Moves (in order, repeating) | The trick |
|---|---|---|---|---|---|
| **Thornback** (hedgehog) | tank | Fire, Wind | 1000 / 120 / 60 / 230 / 110 / 85 | Spike Roll (single, physical) · Curl Up (DEF +40% for 2T) | ⚙ **Thorns:** reflects 20% of **physical** damage it takes back at the attacker. Hit it with magic |
| **Pollen Fairy** | healer | Dark, Fire | 560 / 50 / 150 / 70 / 140 / 112 | Pollen Puff (single, magic) · Mend (⚙ heals the most hurt enemy 15% of Max HP) · Fresh Breeze (⚙ removes 1 debuff from every enemy) | Kill it first or the fight drags on. Undoes your debuffs |

### Cavern
| Enemy | Job | Weak to | Stats | Moves | The trick |
|---|---|---|---|---|---|
| **Crystal Bat** | hitter | Light, Thunder | 620 / 140 / 90 / 90 / 110 / 128 | Fang Dive (single) · Screech (all: SPD -15% 2T) · Fang Dive | ⚙ **Lifesteal:** heals 40% of the damage it deals. Very fast |
| **Boomcap** (mushroom) | trickster | Fire, Water | 700 / 80 / 120 / 100 / 100 / 80 | Spore Puff (single, magic) · Swell (its next turn is the explosion) · Kaboom (heavy, all) | ⚙ **Explodes when it dies**, hitting your whole party for 15% of each ally's Max HP. Kill it while you're healthy, or before it Swells |

### Desert
| Enemy | Job | Weak to | Stats | Moves | The trick |
|---|---|---|---|---|---|
| **Sand Bandit** (fox) | trickster | Water, Thunder | 650 / 135 / 80 / 110 / 100 / 120 | Quick Slash (single) · Pickpocket (⚙ steals 1 SP) · Quick Slash | Drains your SP. Spend it before its Pickpocket turn |
| **Tumbleweed** | hitter | Fire, Water | 380 / 110 / 60 / 60 / 60 / 125 | Roll Over (all, physical) | Fragile and fast, always hits everyone. Usually comes in **pairs** (two queue spots) |
| **Dune Shaman** (lizard) | buffer | Water, Wind | 720 / 70 / 160 / 100 / 150 / 98 | Sun Hex (single, magic, ATK Down) · Mirage Veil (every enemy: DMG Res +20% 2T) · Heat Wave (all, magic) | Makes everything tankier. Kill priority |

### Snowfield (a whole new set)
Snowfield enemies hurt slowly but stack up **Frostbite** (see Frostmaw): a 3-stack Frostbite **Freezes** an ally (skips their turn).
| Enemy | Job | Weak to | Stats | Moves | The trick |
|---|---|---|---|---|---|
| **Frost Pup** | hitter | Fire, Thunder | 480 / 130 / 60 / 80 / 80 / 122 | Pack Bite (single) | ⚙ **Pack:** +25% damage for each other Frost Pup on the field. Comes in **pairs or threes** |
| **Ice Golem** | tank | Fire, Earth | 1250 / 110 / 90 / 270 / 140 / 75 | Glacier Fist (single) · Frost Guard (Shield on the most hurt enemy) | Shields its friends. The Stone Golem's snowy cousin, with a different job |
| **Snow Owl** | debuffer | Fire, Thunder | 600 / 60 / 160 / 80 / 150 / 115 | Blizzard Gaze (single, ATK and MATK Down 2T) · Hoot (single, 30% Asleep) · Icy Feather (single, 1 Frostbite) | Weakens your best attacker |
| **Yeti Cub** | hitter | Fire | 800 / 140 / 70 / 140 / 100 / 95 | Snowball (single, 1 Frostbite) · Belly Flop (single, physical, hard) | Cute but hits hard. Brings Frostbite |
| **Icicle Wisp** | hitter | Fire, Earth | 520 / 60 / 210 / 70 / 140 / 118 | Icicle (single) · Shatter (⚙ hits the ally with the most Frostbite, +50% per stack) | Punishes leaving Frostbite on someone. Cleanse it |
| **Penguin Knight** | tank | Thunder, Earth | 950 / 120 / 60 / 220 / 160 / 90 | Flipper Slap (single) · Guard Duty (⚙ Covers the most hurt enemy for 1T) | Protects its friends from single-target hits. Use area attacks or kill it first |

### Elites (Round 5 and up)
A normal enemy with one extra trait, shown as a badge on its card and with a gold frame:
**Armored** (DEF and MDEF +50%) · **Swift** (SPD +25) · **Vampiric** (heals 30% of the damage it deals) ·
**Splitting** (⚙ splits into two copies at 30% HP when it dies) · **Thorny** (reflects 15% of damage) · **Furious** (enraged from the start: +20% damage).

---

## Bosses

Every boss follows the same rules as the Void Titan and the Dune Tyrant: one **signature mechanic**, a **heavy hit** telegraphed
in red, a clear **answer**, and an **enraged** phase below half HP with a new move cycle. All are **existing ✓** or new.

### Queen Bloomthorn: Meadow
A giant carnivorous flower. **Weak to:** Fire, Wind. **Stats:** 2300 / 110 / 170 / 150 / 170 / 90.
- **Signature, ⚙ Seedlings:** her Plant Seedling move puts a Seedling (300 HP, no attack) into an empty enemy spot.
  If it survives **2 of its turns, it Blooms**: heals her 15% of her Max HP and turns into a Bloom that keeps casting Pollen.
  With no empty spot, she casts **Overgrowth** instead (heals every enemy 8%).
- **Moves:** Thorn Whip (single, physical) · Plant Seedling · Pollen Storm (all, small damage, 25% Asleep) · **Devour** (heavy: the ally with the lowest HP %).
- **Enraged:** plants 2 Seedlings at once, and Thorn Whip hits two allies.
- **The answer:** area damage and kill priority. Note that Seedlings take up spots the queue would fill, which slows the round.

### Frostmaw: Snowfield
A huge yeti. **Weak to:** Fire, Thunder. **Stats:** 2600 / 170 / 110 / 220 / 140 / 88.
- **Signature, ⚙ Frostbite / Frozen:** his hits add **Frostbite** (a core debuff, up to 3). At 3, the ally is **Frozen**: they lose
  their next turn, then the stacks clear. Cleansing removes 1 stack.
- **Moves:** Maul (single, +1 Frostbite) · Frost Breath (all, +1 Frostbite each) · Maul · Rear Up (announces the Avalanche) · **Avalanche** (heavy, all).
- **Enraged, ⚙ Ice Armor:** DEF and MDEF +60% until he takes 2 **Fire** hits, which shatter it. SPD +10%.
- **The answer:** cleanses, Fire damage, and Shields or DMG Res ready for the Avalanche.

### The Crystal Hoarder: Cavern
A geode crab hoarding gems. **Weak to:** Earth, Thunder. **Stats:** 2400 / 140 / 140 / 260 / 260 / 85.
- **Signature, ⚙ Prism Shell:** the shell **reflects one element**, shown on its card. A hit of that element does no damage,
  and 50% of it bounces back at the attacker. The element changes every turn, picked among **your party's elements**, so it always matters.
- **Moves:** Pincer Crush (single) · Shell Shift (changes the element and gives itself a Shield) · Gem Barrage (all, magic) · **Glittering Beam** (heavy, single).
- **Enraged:** the shell reflects **2 elements** at once.
- **Minion, Crystal Shard** (400 HP): gives the Hoarder a Shield each turn. When it shatters, it hits the ally who broke it a little.
- **The answer:** read the card every turn, and change who attacks. A party with mixed elements does well.

### Sol & Luna: Desert (or any biome)
Twin moths, sun and moon: **two bosses that count as one**. The round ends when **both** are down.
- **Sol:** weak to Water, Dark. 1400 / 160 / 120 / 150 / 120 / 105. Solar Flare (single, Fire) · Sunburst (all, Fire).
- **Luna:** weak to Light, Fire. 1400 / 80 / 170 / 120 / 160 / 100. Moonlight (heals Sol 10%) · Lunar Hex (single, ATK and MATK Down).
- **Signature, ⚙ Bond:** when one falls, the other starts a **2-turn countdown** shown on its card, then revives its twin at full HP.
  The survivor is enraged while alone.
- **Heavy, Eclipse:** every 5th turn while both are alive, they combine for a big AoE.
- **The answer:** spread damage evenly and finish them close together. Area attacks and Jello's rats shine.

### Thunderkite: Snowfield (or any biome)
A storm bird. **Weak to:** Earth, Water. **Stats:** 1900 / 120 / 190 / 120 / 150 / 140.
- **Signature, ⚙ Double action:** it acts **twice** per turn. **While it has SPD Down, it acts only once.**
- **Static:** it marks your fastest ally with **Static**, and its next heavy hit, **Lightning Strike**, lands on them.
- **Moves:** Gust (single) · Static Mark · Thunderclap (all, Thunder, 20% Paralyzed) · **Lightning Strike** (heavy, on the Static ally).
- **Enraged:** marks two allies with Static, and Lightning Strike hits both.
- **The answer:** SPD Down to ground it; Cover or Shield the marked ally.

### The Hollow King: Cavern
A void knight. **Weak to:** Light, Fire. **Stats:** 2500 / 180 / 120 / 240 / 180 / 95.
- **Signature, ⚙ Toll of the Fallen:** +10% damage (shown as stacks on his card) for each enemy that falls **while he is on the field**.
- **Minion, Void Squire** (650 HP): Kneel (Covers the King for 1T) · Squire's Strike (single).
- **Moves:** Royal Cleave (single) · Call the Squires (fills empty spots with Squires) · Command (Squires deal +30% for 2T) · **Execute** (heavy: the ally with the lowest HP %, +50% damage if they're below half).
- **Enraged:** calls 2 Squires at once, and Execute comes every 3rd move.
- **The answer:** a real dilemma. Kill the Squires and he grows stronger; leave them and they protect him and hit you. Burst him early.

### Existing bosses ✓
- **Void Titan** (Cavern): telegraphed Void Nova, DEF and MDEF shred, built against physical teams.
- **Dune Tyrant** (Desert): Burrow and Eruption, the Scarab's shields, enrage.

---

## Double-boss rounds (Round 8 and up)
Two bosses in one round, in two queue spots. Pairings chosen to combo:
- **Bloomthorn + Frostmaw:** she heals behind his armored wall.
- **Crystal Hoarder + Thunderkite:** read the shell while dodging the fast one.
- **Hollow King + any boss:** when the other boss falls, it feeds his Toll.
- **Dune Tyrant + Void Titan:** two telegraphed heavy hits to plan around.
- **Sol & Luna** already count as a double.

## New engine mechanics needed (⚙)
Grouped, so each one gets built once and reused:
1. **Enemies that heal, cleanse or Cover** their own side (Pollen Fairy, Penguin Knight, Void Squire).
2. **Reflect damage:** Thorns (physical only) and the Prism Shell (by element).
3. **Lifesteal** for enemies (Crystal Bat, the Vampiric elite).
4. **On-death effects:** explode (Boomcap), split (Splitting elite), shatter (Crystal Shard), the twins' revive countdown.
5. **Enemy summons** into empty spots (Seedlings, Squires).
6. **Frostbite / Frozen:** a stacking debuff that skips a turn at 3 (reuses how Asleep and Paralyzed skip turns).
7. **Steal SP** (Sand Bandit).
8. **Counted stacks** on enemies (Pack, Toll of the Fallen), shown on the card like the existing character stacks.
9. **Double action** (Thunderkite), and **breakable armor** (Ice Armor).
