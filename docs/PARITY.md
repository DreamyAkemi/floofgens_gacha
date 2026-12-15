# Browser to Godot parity checklist

What the browser game (`index.html`, `js/`) has, and where the Godot version (`godot/`) stands. The order of work is
**parity first, then polish** (the creator). VFX and audio are deliberately left for later. Keep this file current: tick
items as they land, and add anything found missing.

Last checked: 2026-12-15 by Claude Code, against the repository's browser code (newer than the deployed v0.5.1).

## How it was checked

- Engine: `godot --headless --path godot -s res://tests/run_tests.gd` (golden records written by the browser engine:
  same seeds and choices give the same fights). All pass.
- Screens: `tests/battle_screen_smoke.gd` (6/6) and `tests/menu_smoke.gd` (4/4).
- **Every fight, every tier, in the real game:** `tests/all_fights_run.gd` plays all 7 open fights on Easy, Hard and
  Chaos with two teams (42 fights) through the menus and the battle board on Auto, every event replayed, to the result
  screen. 42/42 finish, no script errors. (Auto losing most Hard and Chaos fights is expected: Hard is tuned for about a
  60% win with good play, Chaos needs real skill.)

## Status

Legend: **Done**, **Partial** (works, pieces missing), **Missing**, **Later** (VFX / audio, by decision).

### Rules and data

| Feature | Status | Notes |
|---------|--------|-------|
| Battle rules, passives, statuses, Auto, Smart Auto, texts | Done | Line-for-line port, golden records. |
| All 7 open fights on Easy / Hard / Chaos, waves, enrage, burrow, Chaos Orb rules | Done | All 42 runs end cleanly. Boss identities, habits, orb families and scoring v2 included. |
| Gauntlet (Endless) rules and perks | Done | Engine and screens. |
| Ascension rules | Done | Engine and screens. |
| Relics | n/a | Disabled in the browser too. |

### Screens

| Screen | Status | Notes |
|--------|--------|-------|
| Home | Done | Tutorials is greyed out on purpose (see below). |
| Casual Battle: stage list and briefing | Done | Tiers, best score with its team, how to win, recommended team, foes and moves. |
| Choose your team | Done | |
| Battle board, desktop and phone | Done | Browser-style bottom bar, ten turns, intents, hover / long-press info, keys. |
| Result screen | Done | Stats table and awards, score with its three parts, grade, best, Play again, Change party, Export log. |
| Character profile (in battle) | Done | Mix profile with elemental headers, status details, meters and live stats. |
| **Characters** screen (roster grid, filters, sort, profile) | Done | `game.gd _characters`, `ui/char_profile.gd` and `ui/hero_sheet.gd`. The roster profile can now add and remove party members. Ascended halo and particles on a worn Ascended / Chaos portrait wait for the VFX pass (the ring around the roster card is there). |
| **Skins**: picker in the profile, remembered choice | Done | `scripts/skins.gd` (FQSkins), saved in `user://skins.cfg`; worn skins show on the roster, team select and battle cards. Ascension skins stay hidden while `ASCENSIONS_ON` is false, as in the browser. |
| **Chaos skin unlock** after a Chaos clear | Done | `ui/skin_pop.gd` on the result screen (Wear it now / Later). |
| **Tutorials** | Scrapped for now | This needs full rework: the creator will redo them from scratch, last. Do not port `js/tutorial.js`. |
| **Gauntlet** screens: menu (new / continue / abandon, best run), team select in Gauntlet mode, perk pick (between rounds and mid-round mini-boss drops, reroll, Save & quit), run end, reinforcements, perk bar | Done | `game.gd _gauntlet`, `ui/perk_pick.gd`, `ui/run_end.gd`, `ui/ask_card.gd`, `ui/tier_box.gd`; the run saves to `user://endless-run.json` after every action and resumes by replaying its choices; the best run is kept in `records.cfg` [gauntlet]. Not ported: the in-battle chat lines (the Godot board has no chat). |
| **Ascension** screens: world map (camera, drag / wheel / pinch / buttons, trail, forks), act map (nodes, paths, walker, boss, legend), story view (events, shrines, merchant), menu, leader, companions, intro, fork, campfire, perk pick, shop, perks, end with the Ascension skin, fights on the board | Done | `scripts/ascension_screen.gd` (FQAscensionScreen), painted pieces in `ui/asc_kit.gd` (FQAsc), `ui/painted.gd` (FQPainted) and `ui/asc_paint.gdshader` (the browser's rough-edged SVG shapes). The climb saves to `user://ascension-run.json` (the browser's format, also during fights) and the best climb goes to `records.cfg` [ascension]. Checked against browser shots in landscape and phone portrait. Not ported: the in-battle chat line naming the fight (as for the Gauntlet), the Ascended halo and particles on the summit skins (VFX pass). Body text uses Alegreya like the other Godot menus; the browser's cards use the system sans. |
| Options panel | Later | In the browser it only holds music and sound volume. |

### Battle feedback (events the board replays)

The state is always right (the board redraws from it); these are about showing the moment.

| Moment | Status | Browser shows |
|--------|--------|---------------|
| Act, damage, heal, dodge, down, revive, effect labels, waves | Done | |
| Speech bubbles (voice lines) | Partial | Godot speaks on skills, ultimates and knockouts; the browser's rules (`js/voice.js`) cover more events. |
| Chaos Orb | Done | The painted orb sits on its carrier's card: countdown, crack ring, red pulse at 3 or fewer, shudder on a crack, shards and a "Shattered!" stamp. |
| Cataclysm (the orb runs out) | Done | Banner, board shake, the blow on the carrier. |
| Asleep / frozen / paralyzed / staggered: a lost turn (`skip`) | Done | "Zzz..." / "Frozen!" / "Paralyzed!" / "Staggered!"; drifting Zs while asleep. |
| HP paid for a skill (`hpCost`, Godking) | Done | The HP loss on the card. |
| Burrow (Dune Tyrant goes under / comes up) | Done | The card sinks into a sand mound and bursts back out ("Surfaces!"). |
| Enrage (boss below half HP) | Done | Banner, jolt, pulsing red rim that stays. |
| Resource change (`charge`, `stacks`: DRLa's Tidal Charge, Saffra's Pyre...) | Done | A pop on the card ("Tidal Charge 2/3"). |
| Summons (`summon`, `summonAct`, `summonDown`, damage on a rat) | Done | "+Rat" on the host, the host hops when a rat acts, rat damage shows on the host. |
| Flee, reinforce, drop, item (Gauntlet) | Done | Drop-in with Boss / Mini-boss banners; the perk bar badge pulses on `item`. |
| Battle log (chat style) | Done | Export too. |
| VFX for abilities and hits | Later | Approved style: Luminous Fantasy (`docs/VFX_STYLE.md`). |
| Music and sound effects | Later | |

## Suggested order

1. ~~Battle feedback gaps~~ (done 2026-12-13; speech-bubble coverage is still partial).
2. ~~Characters screen, skin picker, Chaos skin unlock~~ (done 2026-12-13).
3. ~~Tutorials~~: scrapped for now, needs full rework; redone from scratch at the very end.
4. ~~Gauntlet screens~~ done.
5. ~~Ascension screens~~ done.
6. Then polish, VFX (Luminous Fantasy, every kit) and audio.
