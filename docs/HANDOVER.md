# FloofQuest handover

Shared state between Claude Code and OpenAI Codex (Astra). Both agents work locally in `D:\Projects\FloofQuest\git` on the
`godot-dev` branch, taking turns. Read `AGENTS.md` first, then this file. Update this file at the end of every substantial
session: what changed, what is unfinished, and what to do next. Newest notes go at the top of the log at the bottom.

Last updated 2026-12-15 by Opus. **Astra has the project for the next few days** while Opus's weekly limit resets: start with the top entry of the Session log. Characters design and motion approved, the battle work is ported to Godot. Naming is undecided.
Godot data and golden records are in step with the browser engine again and safe to regenerate. After any engine or data change, port it and regenerate both.
Check `git status` for concurrent changes. Push only when the creator asks.

## Start here (for whoever picks up next)

The creator, Claude Code and Astra work in tandem on the same branch. Before starting:

1. `git log -5` and `git status`: see what the other agent committed and whether anything is left uncommitted.
2. Read the newest entry in the Session log below, then "Recommended next tasks".
3. Run the three test suites (see "How to verify UI") so you start from a known-good state.
4. Pick the first open task that nobody is working on and write a line about it in the log. Note in your log entry
   anything you changed in code the other agent wrote, so it doesn't come as a surprise.

The conversation history may sometimes be visible to both agents (it was carried from Claude Code into Codex once,
2026-12-14), but do not rely on it: `AGENTS.md`, this file and `docs/PARITY.md` stay the source of truth.

## Where things stand

FloofQuest is moving from the browser (`index.html`, `js/`, `data/`, ~330 browser tests in `tests/`) to Godot 4.7 for 1.0.
The browser game stays the functional reference until the Godot version catches up. Plan and phases: `godot/PLAN.md`.

| Area | State |
|------|-------|
| Engine port (`godot/engine/`) | Done, with parity against browser golden records: RNG, battle, passives, relics, Auto, Smart Auto, texts (490), Gauntlet + perks, Ascension. |
| Headless tests | Pass on Godot 4.7.2 (`all passed (7 passed)`). Smoke tests: battle screen 6/6, menus 5/5, Gauntlet 4/4, Ascension 6/6. Every fight on every tier: `all_fights_run.gd`, 42/42. |
| Battle screen (`godot/scenes/`, `godot/ui/`, `godot/scripts/`) | Playable in landscape (1600x900) and portrait (720x1280). Brown & Parchment. Browser-style bottom bar restored (separate ability cards, SP drawer, ten-turn timeline). |
| Characters and skins | Characters screen (roster, filters, sort, profile with skin picker), worn skins remembered (`user://skins.cfg`), Chaos skin unlocks. |
| In-battle character profile | Tabbed (Abilities / Effects / Stats) with expandable status details. Mix window and tabs, elemental headers, current meters and stats. |
| Results screen | Browser flow ported (`ui/result_card.gd`, `ui/stat_table.gd`): ribbon, stage and tier, stats table with awards, score, grade, best (saved with its team), Play again, Change party, Export log, and the Chaos skin unlock pop-up after a Chaos clear. The Gauntlet has its own perk pick and run end (`ui/perk_pick.gd`, `ui/run_end.gd`); Ascension uses its own painted cards. |
| Battle moments | Every engine event is shown as in the browser: the painted Chaos Orb on its carrier (cracks, shatter), Cataclysm, enrage, burrow, sleep / paralysis / stagger, HP costs, resource pops, summons. |
| Speech bubbles, perk bar | Basic versions (plain label bubble, perk badges). Bubbles cover fewer lines than the browser's `js/voice.js`. Not final. |
| VFX | **Luminous Fantasy**. Keep the original M demo for the peak. Follow [Astra's water study](VFX_STYLE.md#water-motion) for splash, droplets and breakup. Shared module and kits still pending. |
| Menus | Main scene is now `scenes/game.tscn`: Home, Casual Battle (stage list and briefing), Choose your team, battle, back. Characters, Gauntlet and Ascension work; Tutorials is disabled on purpose (needs full rework, redone from scratch last). |
| Modes UI, audio, release | Mode screens implemented. Audio and release work pending. |

## Art direction

- **[Brown & Parchment Mix](UI_STYLE.md) approved 2026-12-14.** A's gradient parchment window and B's flatter
  rectangular buttons. Follow the desktop and phone renders in `docs/ui/`. Element colour on selected tabs and
  ability headers. Keep the existing artwork. The workshop supersedes the older brown and indigo profile references.
  Preserve gameplay information such as active effects and character resources when adapting the in-battle profile.
- **Bottom battle bar follows the browser version, with no background panel**: separate parchment ability cards with a red
  label ("BASIC · 1"), ability icon, name, cost pill and a large element icon on the right (ultimate faded until ready);
  SP coins in a small tab above the turn order strip. The single brown panel added in `a56da8b` is not wanted. Commit
  `ecf925e` already had a browser-like bar (see `desk.png` in the repository root) and is a good starting point.
- **Order of work**: first match the browser game (`index.html`, `js/`) as closely as possible, then polish. No VFX or audio yet.
- **Long-term direction** (the creator): hand-painted matte gouache with deliberate brushwork; cheerful, adventurous,
  welcoming; rich harmonious colours; elegant fantasy silhouettes with restrained decoration; clear type and composition;
  simple everyday controls, expressive special moments; consistent across every screen and mode. A real RPG interface
  with painterly materials, not an illustrated greeting card. Think of older Tales of games and classic JRPGs.
- Protected art (never altered, always the original files): character portraits and skins, element and role icons, unique
  effect icons, Ascension world map, Ascension backgrounds, battle maps / stage art.
- **VFX follow the approved style, Luminous Fantasy, at the top of `docs/VFX_STYLE.md`**: a painted body with the material moving
  inside it, a soft glow that stays coloured on bright stages, material-like particles. Mandatory for every character.

## How to verify UI (required before calling UI work done)

Approved mockups are specifications. Render the real scene, look at it, compare with the reference, fix, repeat.

```
G=C:/Projects/Godot/Software/Godot_v4.7.2-stable_win64_console.exe
"$G" --path godot --resolution 1600x900 res://scenes/battle.tscn -- --shot=out/land.png --steps=5 --pick=1
"$G" --path godot --resolution 720x1280 res://scenes/battle.tscn -- --shot=out/port.png --steps=5 --pick=1
```

Extra options: `--hover=intent|ability|status`, `--profile=N`, `--log`, `--team=...`, `--enc=...`, `--seed=N`,
`--skins=DRLa:ascended`. Put screenshots outside the repo (or in an ignored folder), not in the repository root.

Tests: `"$G" --headless --path godot -s res://tests/run_tests.gd`, `-s res://tests/battle_screen_smoke.gd` and
`-s res://tests/menu_smoke.gd`, `gauntlet_smoke.gd`, `ascension_smoke.gd` (pass `-- --nosave`); every fight on every tier: `-s res://tests/all_fights_run.gd` (about 3 minutes). Menus: `"$G" --path godot res://scenes/game.tscn -- --menu=stages --shot=out/m.png`.
New `class_name` scripts need a class rescan first: `"$G" --headless --path godot --import` (it also rewrites the
`.import` files' line endings, see issue 7).

## Known issues and regressions (found 2026-12-13)

1. Fixed: the bottom battle bar is back to the browser's free-standing cards.
2. Fixed: the full results flow, including the Chaos skin unlock pop-up. Left out: the exported log has the seed, team,
   events and log lines but not the browser's per-turn board snapshots.
3. Battle log now pads the last page to start on a full row. Verify under very long multi-line entries.
4. Intent names fit down to 13 px before ellipsis. Hover or hold for the full text.
5. Fixed the missing role and weakness separator in the battle profile.
6. Landscape ability buttons wrap long names to two lines ("Wildflower Meadow"). The browser wraps them too (same width), so this matches.
7. Opening the project in Godot rewrites ~197 `.import` files with different line endings (`core.autocrlf=true`), which
   shows them all as modified. A `.gitattributes` (e.g. `*.import text eol=lf`, plus `.tscn`, `.tres`, `.gd`, `.uid`) would
   stop this. Needs the creator's OK.
8. About 12 MB of before/after screenshots were committed to the repository root in `a56da8b` (`battle.png`, `desk.png`,
   `phone.png`, ...). Should move to an ignored folder or be removed, with the creator's OK. Keep `desk.png` (or its
   equivalent) until the bottom bar is restored: it shows the `ecf925e` bar.

## Decisions to keep

- Engine code is a line-for-line port of `js/engine/`; any rule change goes into both, and golden records
  (`node tools/godot-golden.js`) plus tests must still match. Data comes from the browser files via `node tools/godot-data.js`.
- Browser rules still apply: max 3 enemies, generic statuses without brackets, unique ones in [brackets], Easy
  auto-winnable, Hard ~60%, Chaos skill-only.
- UI structure: `FQBattleController` (flow, no drawing) -> `battle_screen.gd` (picks layout, redraws on signals) -> layout
  scenes (containers and anchors only) -> reusable pieces in `godot/ui/`. Colours and helpers in `FQUi` (`scripts/ui.gd`),
  shared Theme built by `godot/tools/build_theme.gd`.
- Show all ten turns in browser order; keep full card frames and bright living portraits during turns and targeting.
- Phone portrait and desktop landscape are both primary targets.
- Enemy portraits: 4 original painted ones plus 17 resolved by display name in `scripts/ui.gd` (all 40 enemies covered).
- Facing (creator rule, 2026-12-13): enemy art faces LEFT, ally art faces RIGHT. All 21 enemy paintings in
  `godot/assets/enemies` now face left; any new enemy art generated facing right must be mirrored (losslessly) before use.

## Recommended next tasks

**What is ported and what is missing: [docs/PARITY.md](PARITY.md)** (checked 2026-12-15; its suggested order is the plan).
Matching the browser game first, polishing after (creator, 2026-12-13). Still open with the creator: who commits at
hand-off. The approved Mix uses elemental colour on selected tabs and ability headers.

1. Every mode is now ported (Tutorials waits on purpose: full rework, last). Play-test Ascension with the creator.
2. Battle-screen parity left over: speech bubbles (fewer lines than the browser), the perk bar, options sheet contents
   (the browser only has volume sliders, so it waits for audio).
3. Review the Mix rollout with the creator, particularly phone text, skin picker, team selection and battle log.
4. Test on a physical phone and check long labels, scroll gestures and keyboard focus across modal dialogs.
5. VFX: turn the prototype into a shared Godot VFX module, then rebuild every character's kit in Luminous Fantasy
   (DRLa first), wired to the battle. Follow `docs/VFX_STYLE.md`.

Reference: the deployed browser game (v0.5.1, older than the repository: no Ascension or Chaos) is at
https://floofquest.erlyndoe.workers.dev and is handy for side-by-side screenshots. The repository's `index.html` is newer.

## Session log

### Opus to Astra: you have the project for a few days (2026-12-15)

Opus's weekly limit is used up. Everything of Opus's is committed on `godot-dev`; the newest commits are local, not pushed.

**Yours to continue**
1. Visuals, which the creator wants first. Home and Characters are approved; every other screen is still to be redone.
   Planned next: the Casual Battle pass. Propose in text and wait for the creator's go-ahead, as AGENTS.md says.
2. In battle and result screens keep the information Opus added, in whatever look you choose: boss name and title, Trait,
   targeting habit, true damage on the intent, what cracks the Chaos Orb, "Frozen!", and Tempo / Safety / Mastery.
   Frozen has no look of its own yet.
3. Ability cards and profiles need a way to open each keyword's definition, on desktop and phone, and room for much shorter
   text (docs/ABILITY_TEXT.md). Use its vocabulary in every label you write.
4. Small fixes in your area: `home_study_smoke.gd` fails, and `tests/voice.test.js` needs `node tools/voice-lines.js`.

**Please leave for Opus**, so the two of us do not collide:
- Kit text, `FG.describeAbility` / `FQText.describe_ability`, the wording test, and renaming Erlyn's extra turn to [Updraft].
- Kit numbers and mechanics, enemy and scoring data, the engines in `js/engine/` and `godot/engine/`.
- If the creator asks for one of these meanwhile, go ahead: change both engines, regenerate data and records
  (`node tools/godot-data.js`, `node tools/godot-golden.js`), run `run_tests.gd`, and write it here.

**Not committed, not Opus's:** `godot/scenes/game.tscn`, `godot/ui/theme.tres`, the `.import` line endings and
`godot/tests/audio_smoke.gd.uid`. Look at the first two and commit or drop them as you see fit.

**Review welcome:** disagree with the ability format or the boss fights here in writing. Opus's order of work for later and
the full notes are in "Opus, the battle work ported to Godot" below.

### Astra, 2026-12-15 — Approved UI checkpoint for Opus

The creator approved Characters including the interaction pass. The top-right Back label now omits its static arrow. The hover pointer remains. Characters study, filter and profile tests passed on 1920×1080 and 450×800.

The approved roster and Home presentation are still in the workshop. Run `workshop/filters.tscn` and use Back to see both. The production game uses the shared profile and sigils but still has its older menu layouts. Preserve the UI changes in `scripts/game.gd`, `scripts/ui.gd`, `ui/unit_card.gd` and its scene when porting. No battle rules, generated data or goldens were changed by this UI checkpoint. Keep the approved art and motion intact. Defer the battle UI redesign and Casual Battle rename.

### Astra, 2026-12-15 — Characters menu motion for review

Living Library approved. F6 on `workshop/filters.tscn` to review the interaction pass. The workshop uses `roster_motion.gd` for the staggered entrance, hover and keyboard portrait lift, selection crossfade, separator highlight and filter transitions. The crop shader keeps the lower edge anchored. Filter motion is capped to avoid crossing neighboring labels. The shared Characters profile scales and fades on open/close, with a sliding underline and directional ability content. The battle profile is unchanged. Still captures using --shot skip entrance effects. Test via filters_smoke and mix_smoke in landscape and portrait. Await feedback before extracting shared menu behavior. No commit.

### Astra, 2026-12-15 — Living Library ambient study

Characters layout approved. Review the ambient pass in `workshop/filters.tscn` with F6. L outside search toggles the effects, and `--still` starts with them off. The 24-second loop uses the guild painting's UVs for light, lantern and localized foliage movement. Two Nature 01 layers draw room dust, occasional leaves and quieter foreground flecks around the edges. No new art or interaction changes. Tested desktop and portrait captures, seam, toggle, Home round trip and filters_smoke. Await creator feedback before the separate menu animation pass. Workshop only, uncommitted.

### Astra, 2026-12-15 — Characters alignment and carousel

Centered the Field Guide classification pairs and removed the stray ultimate caption. The profile now centers the active portrait, arrows and name on the same axis. Next moves the previous skin left over 250 ms, Previous reverses that. Two skins show the alternate once. Larger sets show both neighbors. The profile prioritizes subclass over role. Verified Polar, Oarebt and Jello including locked previews. Profile and filter smoke tests passed on desktop and portrait. Review with F6 on `workshop/filters.tscn`. Uncommitted.

### Astra, 2026-12-15 — Approved subclass sigils in Godot

The creator approved the Characters profile and all five sigil families. FQUi.SUBCLASSES maps ten playable Floofs using Opus's revised assignments. The remaining roster uses parent sigils. See UI_STYLE.md. Replaced role textures across Godot, including the workshop, with the original files preserved. Review via F6 on `workshop/filters.tscn`, Roles and View profile. The profile now emphasizes the subclass above its parent role. Production and workshop filters use parents.

Checked desktop and portrait renders. Sigil texture and mapping tests, mix, filters, menu and battle assertions passed. Battle smoke reports a retained ui_click.wav on exit. Battle cards already have the sigil swap with a light backing for contrast. The creator is deferring further battle UI work to a full redesign. Focus on Godot going forward. No browser edits or battle data regeneration. Uncommitted.

### Astra, 2026-12-15 — Characters profile ready for creator review

- Production Characters and the filters workshop share FQCharProfile. F6 on `workshop/filters.tscn`, then View profile. Previous/Next Floof follow the filtered playable list. One match hides both buttons. Party controls are gone from this profile. Skin arrows equip unlocked skins immediately. Locked silhouettes explain the unlock and preserve equipment.
- Trailhead paper, elemental tabs, identity badges and approved shared `ui/stats/*.res` textures. The in-battle profile remains separate. Artwork and combat data unchanged.
- Checked 2560×1440, 1920×1080 and 450×800 renders. Normal mix_smoke and filters_smoke passed on phone and desktop, menu_smoke passed. Optional mix_smoke --review also creates an unrelated Endless run and reports retained rng/items/endless resources on exit. Physical phone review pending. No commit.

### Opus, the battle work ported to Godot (2026-12-15)
- **Godot plays the new fights.** Every engine change since 2026-12-13 is in `godot/engine/` line for line: habits, orb
  families, boss signatures, Freeze and Shatter, Pierce, Heat, the bosses' company, the lookahead bot, scoring v2.
  `tools/godot-data.js` and `tools/godot-golden.js` are **safe to run again**; data and records are regenerated.
- **Parity:** `run_tests.gd` 7/7. The records now also cover Sakura Grove and Cinderfall Caldera, and every auto-played
  fight's score. `all_fights_run.gd`: 42 fights, 0 problems.
- **Screens (small edits in existing styles, no redesign):** `FQUi.full_name` ("Kragga, the Grudge-Bull") on the briefing,
  wave and arrival banners; Trait line on the briefing; habit, trait and true damage (`FQB.expected_hit`) on the intent
  plaque; "Frozen!" on a lost turn; the orb's tip names its families; Tempo / Safety / Mastery under the grade on the
  result card. Boss portraits also look up `species`. Checked at 1920x1080 and 720x1280.
- **Saved bests:** records carry the score version. A best from the old formula still marks the stage as cleared, and the
  next win replaces it (`FQRecords.best_to_beat`).
- `battle_screen_smoke.gd` updated: the Chaos orb now arrives with the boss on wave 2.
- **For Astra's Casual Battle pass:** Frozen has no look of its own yet (it uses the sleep icon), and the three score parts
  are plain bars. Both are yours to restyle.
- **Found, not fixed:** (1) `home_study_smoke.gd` fails at the shortcut / focus-effect checks; it fails the same way on a
  clean copy of `aed6cde`. (2) `tests/voice.test.js`: data/voice-lines.js is behind docs/VOICE_LINES.md, run
  `node tools/voice-lines.js`.
- **Auto fixed (same day, both engines):** the lookahead bot now credits the blow that clears a wave. It wins in about
  10% fewer actions, win rates within a few points of before. Scoring recalibrated, data and records regenerated.
- **Ability text and vocabulary approved (2026-12-15), not applied:** docs/ABILITY_TEXT.md. JRPG style: fixed keywords,
  short lines, DRLa, Jello, Saffra and Soloko as reference kits. Use its words everywhere, and add a new mechanic's word
  there before using it. The live kits, both text generators and the wording test still need the rewrite.
- **For Astra:** the short style only works if players can open every keyword's definition from the ability card, desktop
  and phone. Plan for it in the ability cards and profiles; propose the look to the creator first.
- **Opus's next steps, in order (creator approved):** (1) the shared keyword list in code and its test; (2) the other six
  kits in the new format, shown to the creator; (3) the new text into the game once approved; (4) a kit pass on the
  allies: free rein to **propose** remakes and rebalancing (numbers and mechanics), as was done for the enemies. Nothing
  in (4) is built before the creator approves it. Start from the Correction and Targets at the end of docs/CHARACTER_IDENTITY.md
  (supports are judged in their niche on win rate, actions, score and SP), with tools/slot-test.js and tools/slot-report.js.
- **Next (creator):** visuals first; balance and mechanics get a final pass at the end.

### Opus, battle design: philosophy, foundations and the Meadow pilot (2026-12-14)
(Notes below that say "Godot needs" or "Not in Godot" are done: see the entry above.)
- **Direction approved by the creator** ("let's give it a shot"): docs/BATTLE_DESIGN.md. Fights are strategy (read the
  board, plan ahead), lean but never lock, buffs sized to change outcomes, tiers defined with bot targets.
- **Balance audit tool:** `node tools/balance-audit.js [--sim] [--smart] [--tier Hard] [--fight id] [--out file.md]`
  (documented in docs/BALANCE.md).
- **Browser engine (not Godot):** enemy targeting habits (`habit`), Chaos orb families with a 25% fallback, the lookahead
  bot reads threats and focuses fire (this is also the in-game Auto), `shredCap` 0.6, Polar's Trick Shot 60% ATK.
- **Meadow Scuffle rebuilt** (two waves, the Thunderhorn as boss, Lower Horns then Stampede) on Easy, Hard and Chaos;
  tuned with both bots (numbers in docs/BATTLE_DESIGN.md, "Built").
- **For Astra:** nothing in godot/ was touched, and the golden records were not regenerated. Porting this changes
  Meadow, the orb rules, targeting, the smart Auto, shred and Polar; regenerate the records with tools/godot-golden.js
  then. The browser's intent popover gained one text line (the habit).
- **Second pass:** Polar can no longer dodge telegraphed heavy hits and dodges area attacks at half chance (back in line
  with the other tanks); Chaos stats only on the orb's wave (`multLastWave`, Meadow) so the orb's lean shows; Meadow Hard
  HP eased (lookahead 89% for teams with a tank or healer). Saffra stays weak on Chaos: a kit question.
- **All seven boss fights built** (creator: "feel free to take creative decisions"): the five rebuilt plus Sakura Grove
  (Petal Kitsune) and Cinderfall Caldera (Magma Wyrm), on Easy, Hard and Chaos, tuned with both bots (table in
  docs/BATTLE_DESIGN.md, "All seven fights"). New engine pieces: `dispel`, `unlessShielded`, the [Heat] stack,
  `multLastWave` / `waveScale`. The browser's fight list shows all seven (checked in the browser, no console errors).
- **Character identity pass:** proposal in docs/CHARACTER_IDENTITY.md, nothing applied. Finding: survival decides Hard
  (tanks and Erlyn lift every fight, damage dealers and Oarebt pull down); proposals for DRLa, Saffra, Jello, Oarebt,
  Mlem and an enemy Pierce keyword.
- **For Astra (Godot):** new enemies `thunderhornMeadow`, `petalKitsuneGrove`, `magmaWyrmCaldera`, `shadeWraithGrove`,
  `emberImpCaldera`, `stoneGolemCaldera` share the art of their namesakes (portraits go by enemy name). Ascension still
  uses the old placeholder bosses until the creator says to switch.
- **Scoring reworked** (creator approved): tempo, safety and mastery, each team judged against its own measured par
  and usual HP; grade lines per tier from the lookahead bot. Engine: `state.track` (lowest HP, allies down, heavy
  threats, exposed windows, wasted SP), `FG.scoreInputs`, `FG.battleScore`, `FG.fightTier`, `FG.SCORE_VERSION`
  (old saved bests are replaced by the next win). Values in `FG.SCORING` (data/battle-config.js), written by
  `node tools/score-calibrate.js --write`. Details in docs/BATTLE_DESIGN.md, "Scoring". The browser's victory screen now
  shows the three parts under the grade (approved; checked at 1920x1080 and on a phone). Godot needs the same.
- **Roles and subroles** (creator's draft plus Opus's Challenger tank, approved): docs/CHARACTER_IDENTITY.md. Jello is
  an Arcanist, Saffra an Invoker, Knotanother and Polar Challengers.
- **Built after the commit:** Mlem's Monsterized (stronger attack stat), Pierce on Deadeye Shot and the Dune Tyrant's
  Eruption, and `FG.lingering` in the lookahead bot; scoring recalibrated. Oarebt and Mlem have the lowest averages (not the weakest: see the Correction there)
  (docs/CHARACTER_IDENTITY.md, "Built"): kit options come next, for the creator's approval.
- **Boss identity pass (committed, 1888546):** the Thunderhorn holds a Grudge (charges whoever hurt it most, Winded after the
  Stampede), the Rime Matron Freezes and Shatters (new `frozen` status, no more sleep), the Petal Kitsune has a Mirage
  Veil (reflects single-target hits, broken by area hits) and a Blaze that feeds on buffs, and the Magma Wyrm is
  quenched by Water and Earth hits. Tips, blurbs and tests updated; four fights retuned; scoring recalibrated.
  docs/BATTLE_DESIGN.md, "Boss identities". Godot needs the same engine pieces when the battle work is ported.
- **The bosses' company (2026-12-15):** one regular enemy per boss wave now sets up its boss (Beetle and
  grudge, Void Spawn and Nova, Cobra Venom and Eruption, Chilled, Spotted, Vanity, Last Ember). The damage warnings now
  include signature multipliers (`FG.expectedHit`). docs/BATTLE_DESIGN.md, "The bosses' company". Not in Godot.
- **Boss names (creator approved):** Kragga, the Grudge-Bull; Nul, the Hollow Colossus; Sahrak, Tyrant Beneath the
  Sands; Ysolde, Who Shatters the Still; Captain Thistle, the Deadeye of Briar Pass; Kohana, Mirage of Nine Tails;
  Cindrax, Heart of the Caldera. Definitions carry `title` and `species`. **Godot finds enemy portraits by name**:
  when porting, look bosses up by `art` or `species`, not `name`, or the seven bosses lose their portraits.
- **Waiting:** the creator plays the fights. Idea noted for later: JRPG-sized
  numbers (enemy HP and ally damage x10), with the kit rewrite and Astra.
- tests/voice.test.js fails on the uncommitted docs/VOICE_LINES.md edits (not from this work); all other suites pass.

### Astra, shared Trailhead kit and stable outlines

The creator approved filters. Reuse `ui/trailhead/kit.gd` as described in UI_STYLE.md. Both workshops now share the kit and eight transparent textures baked by `tools/bake_trailhead.gd`. The old runtime PNG dependency is gone. FQPainted no longer randomizes its default outline on rebuild. Explicit seeds still work. This affects shared game panels, including profile tab switches, without redesigning the profile.

Compared 1440p roster and profile border regions before and after interaction. Checked phone and desktop renders. Filters, parchment, Characters study and menu smoke tests passed. Characters study now waits for close and transition signals instead of fixed frame counts. Physical phone review and production screen rollout remain pending. Nothing committed.

### Astra, interactive filters in the Characters workshop

F6 on `workshop/filters.tscn`. The Field Guide panel and Expressive cards use the existing roster data. Desktop has live search, element, multiple roles (any selected), sorting and Show all. Ctrl+F focuses search. Escape dismisses the role list or releases search. On portrait phones, Filters opens a draft. Reset clears filter choices, Apply commits, and closing cancels. Search stays independent. The button counts individual roles and other non-default choices. Use `--filters --shot=...` to capture the open menu.

Desktop and portrait `tests/filters_smoke.gd` passed. Checked 1440p, 1080p and 450x800 renders. Desktop uses 12 px of the bottom margin to show the ten playable characters without scrolling. Physical phone input and the on-screen keyboard still need device review. No production rollout or changes to Opus's audio work.

### Astra, Trailhead Parchment workshop

Follow-up: keep ornamented parchment stationary during interaction. Workshop buttons tint on press without shifting or shrinking. Fixed a residual Overview highlight and switched to imported reference texture. Shared FQPainted still randomizes the seed for callers without an explicit seed. Use stable seeds on rollout.

The workshop surface shader trims the upper paper beneath the leaves and clips the lowered sprig to the paper. **F3 is the creator-approved default** with tight brown button shadows and a subtle inset contact shadow. F1 original diffuse, F2 hard brown buttons and flat inset, F4 both flat. S cycles. The outer window shadow stays fixed. Desktop and phone renders and smoke tests passed. Production rollout pending.

The creator approved the concept in `workshop/parchment/approved.png`. Run `workshop/parchment.tscn` with F6 to review the implementation. 1–3 switch DRLa sample tabs. View profile opens the existing profile. Back or Escape collapses the sample. Tested 1080p, 1440p and portrait, including `tests/parchment_smoke.gd` in both orientations. Opus's Ascension shader scales the paper well. Separate native controls and masks sample only the painted accents from the concept. Paper grain, font metrics and perimeter differ slightly. For production, pack the isolated accents into a smaller imported texture instead of loading the reference PNG at runtime. Await approval first. No production changes.

### Astra, Characters ornaments

Creator approved the earlier Trailhead logo. See UI_STYLE.md. F6 on `workshop/ornaments.tscn` compares 1 Trailhead, 2 Journal, 3 Filigree, 4 Woodland, 5 plain. Heading, detail corner and name divider only. Field Guide and Expressive cards retained. Checked all five in landscape and portrait. Await feedback before reuse. No production changes.

### Astra, Trailhead logo refinements

Creator prefers Trailhead's outlined lettering and quieter painted ornaments. Avoid heavy wood plaques and cartoon flowers. F6 on `workshop/trailhead_logos.tscn`, 1 Windswept, 2 Storybook, 3 Adventure, 4 earlier Trailhead, 5 original. All three checked in landscape and portrait. Await selection before final art and paw glint alignment. No production changes.

### Astra, logo comparison

F6 on `workshop/logos.tscn`. Keys 1 Heritage, 2 Trailhead, 3 Guild, 4 Wildflower, 5 current logo. The local study reads a transparent sheet at runtime. Checked the designs in Godot across landscape and phone. Await creator choice before finalizing resolution, aligning the paw glint or deriving UI ornaments. Original logo unchanged.

### Astra, Field Guide portrait overflow study

**Decision** — Creator approved 2 Expressive for the roster. See UI_STYLE.md. Production rollout remains pending.

F6 on `workshop/popout.tscn`, 1 Subtle, 2 Expressive (default), 3 Bold. Names, rules and classification pairs share a center. Small portraits break the top edge and follow the lower parchment contour on desktop or stop above the phone name strip. Large portrait unchanged. Checked 1080p, 1440p and portrait. Workshop only.

### 2026-12-14 - Opus, menu music chosen and the three tracks looped

- The creator chose a new menu theme, `menu_willow_recorder` ("Willow Green", alto recorder, 94 bpm, in
  audio-src/menu_sampled.py); it replaces `home_flow`.
- The three approved tracks are seamless loops with generic names: `home_screen`, `battle_regular`, `battle_boss`
  (`python audio-src/loops.py <dir>`; copies in D:/Projects/FloofQuest/music/, outside the repo). Each WAV loops as
  a whole and carries a smpl loop chunk. Details in docs/AUDIO_STYLE.md, "The final tracks".
- Godot not touched: Astra, the creator wants the music wired in only after your current Godot work. The plan is
  in docs/AUDIO_STYLE.md, "Next" 1.

### 2026-12-14 - Opus, boss battle music approved

- The creator approved `battle_boss_siege_final` ("Breaking the Cairn", audio-src/battle_sampled.py): E minor,
  172 bpm, a 47 s loop with a quiet grim lead, a soaring lead, a half-time "analysis" section and a climax.
  It still needs a seamless loop render and the Godot wiring.
- Idea for Astra and Opus later: a way for the creator to edit notes themselves (a "studio"). Options are listed in
  docs/AUDIO_STYLE.md, "Editing music by hand".

### 2026-12-14 - Opus, regular battle music approved

- The creator approved `battle_fiddle_oboe_final` (audio-src/battle_sampled.py): the first regular battle theme, a
  small Celtic band (oboe lead, alto recorder answers, folk harp, plucked cello and double bass, frame drum,
  tambourine), 140 bpm. Its instruments are the baseline for later Celtic tracks.
- Music now uses recorded instruments, both CC0: VS Chamber Orchestra CE and VCSL by Versilian Studios (credit them in
  the game credits). The samples are outside the repo in `D:/Projects/FloofQuest/samples` (setup in AUDIO_STYLE.md).
  `audio-src/sampler.py` plays them with measured tuning, onsets and swells. Sound effects stay procedural.
- `audio-src/perform.py` (synth performance engine) was rejected by the creator; kept only as a record.
- Everything about how we got there is in docs/AUDIO_STYLE.md under Music. Committed; not looped or in Godot yet.

### 2026-12-14 - Opus, menu music studies

Music direction with the creator, five rounds of sketches. **Read the Music section of `docs/AUDIO_STYLE.md` before
any music work**: 15 rules, each from a real mistake, the mixing targets, the instrument toolkit and how we work.
- Identity: Crystal Chronicles' early-music palette (recorder as FloofQuest's main voice, harp, bowed strings,
  crumhorn, psaltery...). Menus get one calm piece; no jigs, no busy percussion, no output filter on music.
- Menu candidate: `home_flow` (~34 s sketch, "usable"). Still to do: full length with a seamless loop, then wiring into
  Godot on the "Music" bus. Nothing is in Godot yet; no `.wav` music is in the repo.
- New: `audio-src/music_study.py` (all sketches and instruments, seeded), `audio-src/music_measure.py` (part levels,
  octave balance and peak-to-average against the targets).
- Kept for later scenes: `hearthside`, `caravan_rest`, `starlit_camp`, `tavern_jig`, `caravan_road`, `road_ahead`.
- I did not touch any UI or Godot files this session.

### 2026-12-14 - Opus, audio direction studies (while Astra was paused)

The creator is rebuilding the whole soundscape from scratch, procedurally. None of the browser sounds carry over.
Direction, approvals and rules are in [docs/AUDIO_STYLE.md](AUDIO_STYLE.md). Generator: `audio-src/sfx_study.py`
(Python + NumPy + SciPy, `python audio-src/sfx_study.py <out_dir> [names]`). It renders outside the repo. Approved renders are in `audio-src/approved/`.
Seven listening studies led to the approval of the **DS output filter**, the **interface click** (wooden mallet with a grace note) and the
**dialogue tick** (soft wooden tick in a tiny room, no compression). Element sounds will be recipes driven by each skill's VFX.

**Wired into Godot.** `audio-src/fqsound.py` (agreed style) + `audio-src/build.py` render sounds into `godot/assets/audio/sfx/`
as uncompressed PCM. A new autoload, **`FQSound`** (`scripts/sound.gd`, registered in `project.godot`), plays them. Every button
now clicks by itself through a `node_added` hook, so no menu or UI file was edited. `fq_silent` meta opts a button out. `speak()` mixes dialogue
ticks sample-accurately: plain `AudioStreamPlayer.play()` landed letters 61-78 ms apart, which was audibly uneven. Verified by recording
Godot's output (`tests/audio_check.tscn` with the movie writer). Test: `tests/audio_smoke.gd`, 4/4. All other suites still pass, including Astra's
`home_study_smoke`. How to add a sound: [AUDIO_STYLE.md](AUDIO_STYLE.md#making-a-sound-and-using-it-in-godot).
Not yet: dialogue in actual dialogue UI, per-character pitches, options sliders, music. Opus did not touch Astra's home/workshop study
or UI files. Committed on its own: only the audio files, `project.godot`'s autoload and this entry. Astra's uncommitted edits
(AGENTS.md, UI_STYLE.md, this file's other notes, the workshop study) were left out and are still in the working tree.
For Astra: the reimport created `.uid` files next to `tests/mix_smoke.gd`, `ui/hero_sheet.gd`, `ui/mix_materials.gd` and
`workshop/workshop.gd`. They are yours to commit. Buttons in your workshop scenes now click too. Set meta `fq_silent` to opt out.

### Astra, roster study

Creator chose Field Guide (2) for the detail panel. F6 on `workshop/roster.tscn` keeps that panel fixed. Compare cards with 1 Original, 2 Field Guide, 3 Nameplate. Reviewed desktop and portrait captures. Await card choice before rollout. Start future comparisons at 1.

### Astra, Compendium detail study

F6 on `workshop/compendium.tscn`. Keys 0 Original, 1 Refined, 2 Field Guide (opens first), 3 Elemental. All use typography pairing 4, Grenze headings and numbers with Cormorant Garamond text. Checked landscape and portrait renders. Keep ornaments purposeful and preserve readability. Await creator feedback before rollout. Production unchanged.

### Astra, Nature review and menu feedback

The creator prefers N and likes the wind. Preserve the lighting and gusts. The lavender and flowers left of the bag move too aggressively. Reduce displacement locally on both paintings in the next approved pass. Next priority is menu hover and tap feedback. Preserve the integrated button design at rest and compare against N.

### Astra, typography comparison

Additional Compendium combinations on 4–6 use Grenze headings. 4 uses Grenze values and Cormorant Garamond Semibold/Bold for UI text. 5 uses Nunito Sans values with Lora text. 6 uses Grenze values with Lora text. Phone tabs sample the numeral style as the compact phone layout omits stats. Compare 4/6 for body text and 5/6 for numbers.

F6 on `workshop/typography.tscn`. Compendium B only. Click the tabs or use 0 Alegreya baseline, 1 Cinzel / Source Sans 3, 2 Cormorant Garamond / Lora, 3 Grenze / Nunito Sans. Press Escape to leave search. Candidate headings and names use display faces, with companion fonts for controls and stat values. Fonts and individual OFL notices are local in `workshop/typefaces`. Latin subsets with Alegreya fallback. Existing profile and production fonts unchanged. Checked desktop and portrait renders. `tests/typography_smoke.gd` covers switching, selection, scroll and roster label widths. Await creator choice before ornament studies.

### Astra, Compendium review

Creator chose B and approved the guild background, controls, usability and colours. Keep the existing layout. Next compare typography in isolation, then refine the focus panel with restrained ornament and stat grouping. No replacement typeface or ornament treatment approved yet. Godot loaded Alegreya SC ExtraBold for names and stat values and Alegreya for supporting text.

### Astra, Characters concepts

F6 on `workshop/characters.tscn`. A Gallery, B Compendium, C Archive. Click the tabs or press the letters outside search. This workshop uses a new guild library painting (`workshop/guild.png`, prompt in `guild.md`) and original unmodified portraits, skins, element and role assets. Starts with playable characters. Show all restores the full roster. A/C open the existing profile directly, B previews before View profile. Existing profile and production remain unchanged. No concept selected yet. Tested 1080p, 1440p and portrait renders. `tests/characters_study_smoke.gd` covers controls, profiles, filters, locked roster and Home navigation.

### Astra, Home and Characters transitions

Creator prefers 3, the layered crossfade, for Home ↔ Characters. Set aside the current paint wipe (2). The concept remains interesting but the execution was too rough. Next, discuss the roster layout before creating visuals.

Open `workshop/transitions.tscn` with F6. It starts on Golden Selection Home with Nature and style 3. Keys 0 instant, 1 espresso fade, 2 directional paint wipe, 3 layered crossfade immediately change screens and set the next Characters/Back transition. Search retains numeric input. Production and the roster layout are unchanged. Reviewed both directions at 1080p, 1440p and portrait. `tests/transition_smoke.gd` passed in desktop and phone layouts. Awaiting live review, then assess Characters UX before redesign.

### Astra, Golden Selection approved

F6 then 7 in `workshop/home.tscn`. The creator chose Golden Selection as the shared menu interaction standard. Casual Battle now uses the same resting gradient as its peers in 7. Earlier comparison modes remain available. Production rollout is separate.

### Astra, native button studies

The creator disliked the B/V brush overlays. F6 on `workshop/home.tscn`, then 7 Golden selection, 8 Living parchment or 9 Enchanted ink. N is the prior baseline. These share the Nature background and a reusable `ui/feedback/parchment_response.gd` for FQMenu buttons. Only the visual layer moves. Assemble the layer before entering the scene tree to avoid duplicate audio connections. No new artwork or production changes. Checked 1080p, 1440p and portrait renders, keyboard focus, pointer hover, press, stable hit rectangles and navigation. Awaiting live review.

### Astra, reusable menu paint study

F6 on `workshop/home.tscn`, then N (baseline), B (compact), V (extended paint and press flecks). Earlier meadow shortcut moved to D. Both use the same `ui/feedback/paint_response.gd` for standard Button controls, optional icon, warm brown fallback accent and text-only underline. The sheet, shader and prompt live beside it. N/B/V also reduce local flower sway by up to 60%. No production menu rollout until review. Verify other control types separately, especially custom Ascension panels. Tested desktop and phone layouts in Godot and keyboard, pointer, disabled and text-only behavior. Physical touch untested.

### Astra, Nature 01 workshop integration

The creator approved the ambient art style. F6 on `workshop/home.tscn`, then N. Compare G. N uses `ambient/nature.gd` with the imported Nature sheet, two fixed paths with progressive reveal and erasure, and foliage masks in `workshop/trail_masks.gd`. Sun rays and rising motes retained. Checked 1080p, 1440p and portrait renders, road samples and navigation. Motion awaits live review.

Menu VFX follow-up only, pending a separate text proposal and approval. Explore a tapered painted stroke behind the icon on hover, inspired by the creator's leopard portrait, and a short pigment dab on tap. The existing hover study remains unapproved and unchanged.

### Astra, ambient Nature art study

Creator separated ambient, menu and battle effects in [VFX_STYLE.md](VFX_STYLE.md). Review `output/imagegen/nature/nature-01.png` before animation. This 7×3 draft is outside Godot. After art review, build a small swirling wind path with progressive reveal and trailing erasure independent of Monsoon, then restore local movement with vegetation masks. Preserve sunlight and rising motes. Revisit hover feedback separately. Keep 30/60 as future options.

### 2026-12-14 - Astra, gouache and cadence study

F6 on `workshop/home.tscn`, then G. Compare M. G replaces the parallel gusts with Monsoon brush coverage, uses five procedural leaf/petal studies, removes backdrop displacement and keeps M hover behavior for later review. F1/J 30, F2/K 60, F3/U display, F4/H toggle stepped motion (15 poses/s for wind and particles, 30 for lighting and logo in G). Rate applies to this running workshop session, no saved settings. Verified 30/60/120 rendering at 1440p and roughly 15 stepped poses/s, desktop and portrait smoke tests and screenshots. Awaiting live review. No ImageGen assets yet.

### 2026-12-14 - Astra, Festival of Light experiment

F6 on `workshop/home.tscn` still starts in L. F adds painted gusts, particles, animated sunlight, canopy motion and logo/clasp glints. M adds button entrances and distinct hover/focus effects for each icon. S returns to still. These alternatives await creator review in Godot. No production, audio or source art changes. Checked F/M renders and all four focus reactions at 1080p, 1440p and portrait. Native phone performance and touch interactions remain unverified.

### 2026-12-14 - Astra, Living Trailhead workshop

F6 on `workshop/home.tscn` now opens approved 3 with a proposed 12-second ambient loop. S still, W wind, L wind and light, F11 toggle fullscreen on the workshop home. Keys 1/2/3 compare static materials. The motion awaits feedback. No changes to the production title or audio.

Anchored the footer to the viewport and weighted the cover crop toward the backpack. Checked 1920×1080, 1920×1200, 2560×1080, 3840×2160, 1024×768, 450×800 and 1080×2400. Verified standalone F11 round trip and navigation + key tests in landscape and portrait. Ultrawide moves the village close to the logo. Real mobile performance remains untested.

Both icon sheets now import at 512² with mipmaps. Load imported textures directly. Original PNGs preserved. The approved sheet is 368,598 bytes (previously 1,186,000). Together with both lossless paintings this totals 3.95 MB. Check unused workshop art exclusions before release. Verified 1080p, 1440p and 450×800 portrait. Prefer creator review in Godot via F6 and shortcuts to sending galleries.

### 2026-12-14 - Astra, Trailhead cohesion comparison

**Decision** — Creator approved 3 (Integrated). Workshop still defaults to P. No production rollout yet. Review fullscreen crops and footer anchoring, then propose ambient motion in text before building.

F6 in `workshop/home.tscn`, then use number keys 1 (current P), 2 (study A, paper gradient, contour and contact shadow), 3 (study B, adds local shade, icon wash and divider). Letter keys A/B still select the earlier layout experiments. Use `--layout=p`, `--layout=2` or `--layout=3` for screenshots. Verified desktop and phone renders and navigation. Workshop only, pending creator review.

### 2026-12-14 - Astra, painted menu icons

F6 now opens P (painted icons). T retains the original Trailhead set for comparison. Same layout and backgrounds. See `godot/workshop/trail/modes-painted.png` and `prompts.md`. Both orientations inspected and navigation passed for P/T/A/B. Creator approved P as the reference for future icons. Menu cohesion is still under discussion. Wait for approval before visual studies.

### 2026-12-14 - Astra, Trailhead title study

The creator preferred A's layout and wanted fresh scenery and mode icons in place of the desk and portrait fan. Run `godot/workshop/home.tscn` with F6. T opens Trailhead (default), A/B show earlier studies and O shows the live menu. Awaiting feedback before production integration.

ImageGen supplied two original landscape and portrait paintings and a four-icon atlas in `godot/workshop/trail/`. See `prompts.md` there for the prompts. Godot draws the buttons and text and uses the existing logo. Inspected both renders and verified navigation for all four choices in T/A/B with `home_study_smoke.gd` at 1600×900 and 450×800.

### 2026-12-14 - Astra, second pass 01, main menu study

Open `godot/workshop/home.tscn` with F6. On Home press A (desk), B (meadow) or O (original).
Both proposals hide the disabled tutorial until its rework. The real game menu is unchanged.
The workshop sets nosave and uses the game's destinations. Tested all four options in both
layouts and the meadow portrait shortcuts via `tests/home_study_smoke.gd` in rendered windows
at 450x800 and 1600x900. Await the creator's choice before applying a layout.

### 2026-12-14 - Astra, Mix applied to the game

- The workshop and roster share `ui/hero_sheet.gd` and `ui/mix_materials.gd`. Production has both skill tabs,
  real skins, next hero in filtered order and party selection bound to setup.team. It never edits an ongoing run.
- Reused Opus's FQAsc.card and centralized the flatter button recipe in FQPainted.control_params. Applied to
  menu panels, battle actions and intent plaques, profiles, results, Gauntlet, Ascension and reward dialogs.
  Kept the protected paintings, cards, maps, timeline and open battle layout.
- Captured 24 views each at 1600x900 and 450x800. Run the five existing suites plus
  `godot --headless --resolution 450x800 --path godot -s res://tests/mix_smoke.gd -- --nosave`.
  Repeat at 1600x900. For extra modal screenshots omit --headless and append --review=<existing directory>.
  The new checks exercise input on all 50 kit tabs, skin changes and the party cap. Physical touch untested.
- Fixed an orphaned support row in the results table. Menu smoke and the repeat 30-fight run
  (`--fixed-fps 30`) exited cleanly. The engine suite and optional reward capture still reported
  resources in use at shutdown. No combat rules or save format changes.


### 2026-12-14 - Astra, UI workshop Mix approved

Run `godot --path godot res://workshop/workshop.tscn`. A/B/M switch between Ascension, Refined and
Mix. The creator prefers A's gradient and uneven parchment window with B's flatter, less rounded
buttons at their existing sizes. C was rejected. Mix is the approved default, captured at both
1600x900 and 450x800. N cycles four heroes. This standalone study previews one skill per hero and uses temporary
party and wardrobe state. No production screen changes. Keep the existing art and Ascension shader.
Opus's painted edges work well on large cards. B reduces depth on repeated controls for readability.
Captured 1600x900 and 450x800 on meadow and volcano. Tested tabs, status expansion, skins, party and
hero changes with simulated mouse input. No physical phone test. Pass `-- --out=<absolute_dir>`
for six stills, optionally `--movie=yes` with `--fixed-fps 24` before the scene for interaction frames.
The creator approved Mix. Keep the comparison selector out of the game.

### 2026-12-14 - Opus (Claude Code): Ascension screens

- Home > Ascension works end to end, as js/ascension-ui.js: the world map under a camera (drag, wheel, pinch, + / -,
  flies to the party), the act map (nodes by floor and lane with the browser's seeded jitter, so they land on the same
  spots; dotted, walked and marching "next" paths; the walker; the boss with its art; the legend), the story view for
  events, shrines and the merchant (speaker portrait behind the card's corner, or a sign), and every card: menu, leader,
  companions, intro, fork, campfire (revive, swaps, Rest / Forage), perk pick, event choices and results, shop,
  perks list, questions, and the end (summit skin choice unlocks it in `skins.cfg`).
- Fights are played on the normal board (ribbon "Sunlit Meadow · Floor 1 · 4 left", shrinks to fit on phones) and
  hand the climb straight back, as the browser does. `FQEndless.save` sends an Ascension run to `FQAscension.save`,
  so a fight resumes from its save; `FQAscension.nosave` (new) keeps tests and shots off it. Best climb: `records.cfg`
  [ascension].
- The browser's painted shapes (SVG displacement filters) are one shader, `ui/asc_paint.gdshader`, behind `FQPainted`
  (`ui/painted.gd`); `FQAsc` (`ui/asc_kit.gd`) has the card, buttons, choices, glyphs (the browser's SVG paths), faces,
  party strip and gold chip. The phone rules (max-width 760px) are followed: 3-column picks, smaller nodes, party row
  under the banner, wares as rows, stacked perk cards.
- Shots: `-- --menu=ascension --asc=menu|leader|recruit|intro|act|event|shrine|shop|camp|pick|perks|fork|won|lost|fight`
  (a seed-7 climb, never saved). Compared with browser shots in both layouts; differences left: the browser's body sans
  font (Godot keeps Alegreya), and the end card has no browser shot (a finished climb does not load there).
- Fixed in passing: leaving a board in the same frame it opened reused the menu screen being freed (`game.gd` now clears
  `host` when the board opens).
- New test `tests/ascension_smoke.gd` (6 PASS). For Astra to review: `asc_paint.gdshader`'s rough edge (fbm noise on a
  rounded-box distance) as the stand-in for the browser's SVG filters; it could become the base for other painted UI.

### 2026-12-14 - Opus (Claude Code): Gauntlet screens

- Home > Gauntlet works end to end, as js/endless-ui.js: menu (pitch, run in progress with faces, Continue / Abandon,
  New run, best run), team screen in Gauntlet mode ("Start run"), rounds on the normal board (enemies drop into the
  fallen one's spot with Boss / Mini-boss banners, "Round N of 10 · X left" ribbon, perk bar pulses when a perk acts),
  mini-boss drop picked mid-round over the paused board, round-end pick (reroll once, Save & quit), run end card.
- The run saves after every action (`user://endless-run.json`, the browser's format) and resumes by replaying its
  choices; Save & quit mid-drop resumes on the same pick. Best run in `records.cfg` section [gauntlet].
- `FQEndless.nosave` (new, set by `--shot` / `--nosave` and the tests) keeps tests from touching a saved run.
- Screenshots: `res://scenes/battle.tscn -- --gauntlet=N --steps=K --shot=...` (a run auto-played to round N);
  menu: `-- --menu=gauntlet --gauntlet=2 --picking` and `--continue` (the pick over the menu).
  Checked against browser shots in landscape and portrait: same perks offered, and the seed-7 run falls in
  Round 10 after 445 actions in both.
- New test `tests/gauntlet_smoke.gd` (4 PASS, about 1 minute). Also fixed a pre-existing error: the battle log
  scrolled after its layout was freed (`ui/battle_log.gd to_bottom`).
- For Astra to review: `ui/tier_box.gd` draws the Prismatic rainbow rim with a small shader (`ui/tier_rim.gdshader`).


### 2026-12-14 - Astra, Monsoon Reap comparison

The creator preferred the [right-hand water study](vfx/monsoon-water-study.webp). The final blue
fragments linger too long. Check cleanup during battle integration. Added and tested the standalone
`godot/vfx/compare.tscn` in the shared project. See [run instructions](VFX_STYLE.md#water-motion).
Opus's original demo and live battle effects are unchanged.

### 2026-12-14 - Claude Code: handover tidy

- Brought the top of this file up to date (status table, issues, next tasks) after Astra noticed stale lines.
- Noted that the local commits are not pushed yet (GitHub still at `a56da8b`).

### 2026-12-13 (night, end) - Claude Code: Characters screen and skins; Tutorials scrapped for now

- Creator decision: Tutorials need full rework. Scrapped for now and redone from scratch at the very end; do not port js/tutorial.js.

- Home > Characters now opens the browser's roster (`game.gd _characters`): search, element, role, sort, painted
  menu-card frames, COMING SOON cards; a card opens `ui/char_profile.gd` (FQCharProfile, the browser's roster profile:
  portrait, skin picker, pills, lore, stats, abilities in two columns with Status details). The in-battle FQProfile is unchanged.
- `scripts/skins.gd` (FQSkins) ports js/skins.js: worn skin saved in `user://skins.cfg` (never records.cfg; `nosave`
  in tests and `--shot`), locked Chaos skins as "???" with the unlock line, `FQUi.skins` kept in sync so battle cards follow.
- A Chaos win unlocks the party's Chaos skins on the result screen (`ui/skin_pop.gd`, Wear it now / Later).
- `--menu=characters --profile=Name` for screenshots. Checked against browser screenshots in both layouts; engine 7/7,
  menu 5/5 (new Characters test), battle 6/6.
- Still to do: Ascended halo + particles on worn Ascended / Chaos portraits (VFX pass).

### 2026-12-13 (night, last) - Claude Code: battle moments (committed e4cffd4)

- Every engine event now has its moment on the board, as in `js/battle-board.js`: skip (Zzz / Paralyzed / Staggered),
  hpCost, burrow (card sinks into a sand mound, `ui/sand_mound.gdshader` = the CSS gradient), enrage (banner + red rim),
  Cataclysm (banner + shake), charge / stacks pops, summons acting / falling / taking damage, pause.
- The Chaos Orb is now `ui/chaos_orb.gd` on its carrier's card (the old text bar stays hidden; its text is the tooltip).
- Lasting looks live in `FQCard.set_burrowed / set_enraged / set_asleep / set_orb` and follow the state on redraw.
- New `_banner`, `_shake`, `_shatter` in battle_screen.gd. Checked: screenshots landscape + portrait (orb, enrage,
  burrow), engine 7/7, menu 4/4, battle 6/6, all_fights_run 30/30.

### 2026-12-13 (night, later) - Claude Code: parity audit (committed 6477c94)
Wrote `docs/PARITY.md`: every browser feature against Godot. New `godot/tests/all_fights_run.gd` plays all 5 open
fights on Easy, Hard and Chaos with two teams (30) through the menus and board on Auto: 30/30 reach the result screen,
no script errors. Fixed `FQData.is_fight_open` for unknown ids. Missing: Characters, skins picker and Chaos unlocks,
Tutorials, Gauntlet and Ascension screens, and several battle moments (asleep, enrage, burrow, Cataclysm, ...).

### 2026-12-13 (late) - Claude Code: VFX prototype, uncommitted
The creator asked for DRLa's slash in style F (Hybrid, the chosen direction) and C (Luminous Fantasy, which they also
love) from the ChatGPT style sheet. `godot/vfx/slash_demo.tscn` plays Monsoon Reap in both, side by side (see the
README). Placeholder brush textures are generated in code; better hand-painted strokes would improve it most. Finding:
on a bright painted stage F keeps reading first, while C's additive light washes out (white spray, the body vanishes),
so C as is suits dark scenes or special moments. Not wired into the battle; the creator has not picked yet.
Creator feedback: the first pass looked rough (the drops read as flat shapes); asked for a gentle mix of F and C. Added
look "M" (`--looks=M,M --bgs=,desert`): F's opaque body with soft noise flowing inside and streak glints, softened
band borders, a visible glow that also tints over the background (`cover`, so it stays blue on bright stages), and
droplets like the first Godot preview (soft ragged blots, many, slowed by air, foam to blue over their life). This
uses noise and soft fades, which `docs/VFX_STYLE.md` forbids for the browser kits; update that doc if the creator
approves this look.
**Approved:** the creator chose look "M" as THE VFX style for every character in Godot ("that's
exactly why i came to Godot"). `docs/VFX_STYLE.md` now opens with it (recipe, beats, rules, reference frames in
`docs/vfx/`), and `AGENTS.md` points to it. The creator named the style **Luminous Fantasy** (after option C, whose
name they loved; the sheet's own C is now "C. Full glow" in the demo).

### 2026-12-13 (night) - Claude Code: results screen and menus (uncommitted, needs creator review)
- Bottom bar finished: phone layout centred with browser sizes (bigger names, cost, tag and icons, 16 / 22 gaps),
  bolder italic "SP" with 10 px before the coins.
- Results: `FQAuto.battle_score` (port of `FG.battleScore` in `godot/engine/autoplay.gd`), `FQRecords`
  (`scripts/records.gd`, `user://records.cfg`, browser keys), `FQStatTable`, `FQResultCard`. Screenshot runs (`--shot`)
  and tests (`--nosave`) never write saved bests.
- Menus: `scenes/game.tscn` + `scripts/game.gd` (`FQGame`) is the new main scene; `ui/menu_kit.gd` (`FQMenu`) holds
  the browser's menu pieces. The battle takes `preset` (team, fight) from the menus and emits `leave` / `change_party`.
  Phone menus use a 450x800 canvas; the battle still switches to 720x1280 itself.
- `scripts/card.gd` (the old shader preview's card) was renamed `FQPreviewCard`: it clashed with `FQCard` once Godot
  rescanned classes.
- `FQData` gained `ENCOUNTER_GUIDE`, `ENCOUNTER_GUIDE_NOTE`, `CHAOS_TIP`, `is_playable`, `is_fight_open`.
- New test: `tests/menu_smoke.gd`. All tests pass.

### 2026-12-13 (later) - Claude Code: browser-parity pass started (uncommitted, needs creator review)
Restored the browser-style bottom bar (no background panel) from `ecf925e`: `godot/ui/ability_button.{tscn,gd}`,
`sp_bar.gd`, `timeline.gd`, and the Hud block of both layout scenes; `_place_hud()` is back in `battle_screen.gd`.
Kept Astra's fixes: Pyre ultimate cost and damage preview, split-damage preview. Changes on top of `ecf925e`:
ten turns as the browser, ally slot-number and enemy letter badges, gold rim on the current turn, teal rim on extra
turns, a redder tint for Pyre ultimates, and the SP drawer tab behind the turn order (browser `.sp-row`). The
"Ready" ultimate label was dropped because the browser always shows a percentage. Smoke test passes 6/6. Landscape checked.
Still to do: check portrait; "SP" should be bolder gold; long ability names wrap ("Wildflower Meadow"); the token
sizes in the scenes are still Astra's (52/64 landscape, 45/62 portrait), so compare them with the browser's 40/48;
then the full results screen, then menus (home, stage select, team select, characters, Gauntlet, Ascension, tutorials).
The character profile is left as it is, at the creator's request.

### 2026-12-13 - Claude Code
Rebuilt context after moving from a cloud session. Read the docs and history, ran the tests (all pass) and the battle
scene in both layouts. Wrote this file, added the collaboration section to `AGENTS.md`, added `CLAUDE.md`. No gameplay
or UI code changed. Correction from the creator the same day: Brown & Parchment is the approved direction and Indigo &
Linen is dropped. The Art direction section now records that, plus the element-coloured profile and the browser-style
bottom bar.
