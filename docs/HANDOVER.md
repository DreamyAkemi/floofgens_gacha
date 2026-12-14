# FloofQuest handover

Shared state between Claude Code and OpenAI Codex (Astra). Both agents work locally in `D:\Projects\FloofQuest\git` on the
`godot-dev` branch, taking turns. Read `AGENTS.md` first, then this file. Update this file at the end of every substantial
session: what changed, what is unfinished, and what to do next. Newest notes go at the top of the log at the bottom.

Last updated 2026-12-14 by Astra. The local branch includes Opus's Ascension work at `09ebd64`.
UI rollout pending review and commit. Last known push through `983e836`.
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
| Engine port (`godot/engine/`) | Done, with parity against browser golden records: RNG, battle, passives, relics, Auto, Smart Auto, texts (417), Gauntlet + perks, Ascension. |
| Headless tests | Pass on Godot 4.7.2 (`all passed (7 passed)`). Smoke tests: battle screen 6/6, menus 5/5, Gauntlet 4/4, Ascension 6/6. Every fight on every tier: `all_fights_run.gd`, 30/30. |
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
"$G" --path godot --resolution 1600x900 -- --shot=out/land.png --steps=5 --pick=1
"$G" --path godot --resolution 720x1280 -- --shot=out/port.png --steps=5 --pick=1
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

**What is ported and what is missing: [docs/PARITY.md](PARITY.md)** (checked 2026-12-13; its suggested order is the plan).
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

### Opus, battle design: philosophy, foundations and the Meadow pilot (2026-12-14)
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
- **For Astra, important:** do not run `tools/godot-data.js` or `tools/godot-golden.js` until this battle work is
  ported to Godot's engine. The browser data now uses things Godot's engine does not know yet (enemy `habit`, the
  `dispel` effect, `unlessShielded`, the Heat stack, `crackBy.families`, `multLastWave`, Polar's `aoeDodge` /
  `heavyDodge`, `FG.SCORING`), so regenerating would break Godot's fights or its golden tests. Godot's committed data
  and golden records are untouched, so Godot plays exactly as before.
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
  Eruption, and `FG.lingering` in the lookahead bot; scoring recalibrated. Oarebt and Mlem are still the weakest
  (docs/CHARACTER_IDENTITY.md, "Built"): kit options come next, for the creator's approval.
- **Boss identity pass (uncommitted):** the Thunderhorn holds a Grudge (charges whoever hurt it most, Winded after the
  Stampede), the Rime Matron Freezes and Shatters (new `frozen` status, no more sleep), the Petal Kitsune has a Mirage
  Veil (reflects single-target hits, broken by area hits) and a Blaze that feeds on buffs, and the Magma Wyrm is
  quenched by Water and Earth hits. Tips, blurbs and tests updated; four fights retuned; scoring recalibrated.
  docs/BATTLE_DESIGN.md, "Boss identities". Godot needs the same engine pieces when the battle work is ported.
- **Boss names (creator approved):** Kragga, the Grudge-Bull; Nul, the Hollow Colossus; Sahrak, Tyrant Beneath the
  Sands; Ysolde, Who Shatters the Still; Captain Thistle, the Deadeye of Briar Pass; Kohana, Mirage of Nine Tails;
  Cindrax, Heart of the Caldera. Definitions carry `title` and `species`. **Godot finds enemy portraits by name**:
  when porting, look bosses up by `art` or `species`, not `name`, or the seven bosses lose their portraits.
- **Waiting:** the creator plays the fights. Idea noted for later: JRPG-sized
  numbers (enemy HP and ally damage x10), with the kit rewrite and Astra.
- tests/voice.test.js fails on the uncommitted docs/VOICE_LINES.md edits (not from this work); all other suites pass.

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
