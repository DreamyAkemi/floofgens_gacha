# Browser to Godot parity checklist

What the browser game (`index.html`, `js/`) has, and where the Godot version (`godot/`) stands. The order of work is
**parity first, then polish** (the creator). VFX and audio are deliberately left for later. Keep this file current: tick
items as they land, and add anything found missing.

Last checked: 2026-12-13 by Claude Code, against the repository's browser code (newer than the deployed v0.5.1).

## How it was checked

- Engine: `godot --headless --path godot -s res://tests/run_tests.gd` (golden records written by the browser engine:
  same seeds and choices give the same fights). All pass.
- Screens: `tests/battle_screen_smoke.gd` (6/6) and `tests/menu_smoke.gd` (4/4).
- **Every fight, every tier, in the real game:** `tests/all_fights_run.gd` plays all 5 open fights on Easy, Hard and
  Chaos with two teams (30 fights) through the menus and the battle board on Auto, every event replayed, to the result
  screen. 30/30 finish, no script errors. (Auto losing most Hard and Chaos fights is expected: Hard is tuned for about a
  60% win with good play, Chaos needs real skill.)

## Status

Legend: **Done**, **Partial** (works, pieces missing), **Missing**, **Later** (VFX / audio, by decision).

### Rules and data

| Feature | Status | Notes |
|---------|--------|-------|
| Battle rules, passives, statuses, Auto, Smart Auto, texts | Done | Line-for-line port, golden records. |
| All 5 open fights on Easy / Hard / Chaos, waves, enrage, burrow, Chaos Orb rules | Done | All 30 runs end cleanly. |
| Gauntlet (Endless) rules and perks | Done (engine) | No screens yet, see below. |
| Ascension rules | Done (engine) | No screens yet, see below. |
| Relics | n/a | Disabled in the browser too. |

### Screens

| Screen | Status | Notes |
|--------|--------|-------|
| Home | Done | Ascension, Gauntlet, Characters and Tutorials buttons are greyed out until their screens exist. |
| Casual Battle: stage list and briefing | Done | Tiers, best score with its team, how to win, recommended team, foes and moves. |
| Choose your team | Done | |
| Battle board, desktop and phone | Done | Browser-style bottom bar, ten turns, intents, hover / long-press info, keys. |
| Result screen | Done | Stats table and awards, score, grade, best, Play again, Change party, Export log. |
| Character profile (in battle) | Partial | Tabs and status details work; the concept's polish and element colours wait (creator: leave it for now). |
| **Characters** screen (roster grid, filters, sort, profile) | Missing | `js/roster.js`, `js/profile.js`. |
| **Skins**: picker in the profile, remembered choice | Missing | `js/skins.js`. Godot only has `--skins=` on the command line. |
| **Chaos skin unlock** after a Chaos clear | Missing | Pop-up and saved unlocks (`js/skins.js`, `js/battle-board.js`). |
| **Tutorials** | Missing | `js/tutorial.js` (numbers come from the rules data). |
| **Gauntlet** screens: menu (new / continue), perk pick, run end, reinforcements, perk bar | Missing | `js/endless-ui.js`, `js/battle-board.js` (`drawPerks`, `reinforce`, `drop`, `item`). A basic perk bar exists on the board. |
| **Ascension** screens: world map, nodes, events, climb | Missing | `js/ascension-ui.js` (524 lines). |
| Options panel | Later | In the browser it only holds music and sound volume. |

### Battle feedback (events the board replays)

The state is always right (the board redraws from it); these are about showing the moment.

| Moment | Status | Browser shows |
|--------|--------|---------------|
| Act, damage, heal, dodge, down, revive, effect labels, waves | Done | |
| Speech bubbles (voice lines) | Partial | Godot speaks on skills, ultimates and knockouts; the browser's rules (`js/voice.js`) cover more events. |
| Chaos Orb | Partial | Godot has a text bar; the browser draws the orb on its carrier's card with the countdown and cracks. |
| Cataclysm (the orb runs out) | Missing | A message and the blow on the carrier. |
| Asleep: a unit loses its turn (`skip`) | Missing | "Asleep" on the card. |
| HP paid for a skill (`hpCost`, Godking) | Missing | The HP loss on the card. |
| Burrow (Dune Tyrant goes under / comes up) | Missing | The card sinks and comes back. |
| Enrage (boss below half HP) | Missing | A banner and the card's shake. |
| Resource change (`charge`, `stacks`: DRLa's Tidal Charge, Saffra's Pyre...) | Missing | A pop on the card. |
| Summons acting / falling (`summonAct`, `summonDown`, Jello's rats) | Partial | Rats sit on their host; their own actions and falls are not shown. |
| Flee, reinforce, drop, item (Gauntlet) | Missing | Comes with the Gauntlet screens. |
| Battle log (chat style) | Done | Export too. |
| VFX for abilities and hits | Later | Approved style: Luminous Fantasy (`docs/VFX_STYLE.md`). |
| Music and sound effects | Later | |

## Suggested order

1. Battle feedback gaps (small, high value): skip / asleep, enrage, burrow, Cataclysm, hpCost, resource pops,
   summons acting, the painted Chaos Orb on its carrier.
2. Characters screen with the profile and the skin picker; then the Chaos skin unlock.
3. Tutorials.
4. Gauntlet screens (the engine is ready; reuse the result screen's stats table).
5. Ascension screens (the biggest).
6. Then polish, VFX (Luminous Fantasy, every kit) and audio.
