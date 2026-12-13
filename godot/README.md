# FloofQuest in Godot

The move from the browser to Godot 4.7 (see `PLAN.md`). Open this folder (`godot/`) in Godot 4.7 or newer and press Play (F5).

## The menus (`scenes/game.tscn`, the main scene)

The browser's screen flow (`scripts/game.gd`, `FQGame`): **Home** -> **Casual Battle** (stage list and the fight
briefing: Easy / Hard / Chaos, your best with its team, how to win, recommended team, every enemy and its moves) ->
**Choose your team** -> the battle board -> its result screen (Play again, Change party, Export log), and back.
Ascension, Gauntlet, Characters and Tutorials are shown on Home but not ported yet. The menu pieces (parchment
buttons, paper panels, section rules, tags) are in `ui/menu_kit.gd` (`FQMenu`). Best scores are saved in
`user://records.cfg` (`scripts/records.gd`), with the browser's keys.

Options after `--`: `--menu=home|stages|team`, `--enc=desertHard`, `--team=DRLa,Saffra`, `--start` (straight into the
fight), and for a screenshot `--shot=out.png --scroll=700`. A phone-shaped window gets a 450x800 menu canvas.

## The battle board (`scenes/battle.tscn`)

A real fight run by the ported engine (Meadow Scuffle with DRLa, Jello and Erlyn unless told otherwise), in the
browser game's look: painted card frames, intent plaques, the turn plate, ability buttons, SP coins and the timeline.

**Playing**
- Click an ability, then a glowing card. An ability with only one possible target, or none to pick (all enemies,
  self), goes off at once. Keys `1`-`4` pick abilities, `Esc` cancels.
- With a finger: the first tap on an ability chooses it and shows what it does; then tap a target, or tap the
  ability again to use it.
- Hover (mouse) or long press (finger) on an ability, an enemy move, a buff, the HP bar, a gauge or a turn token
  for details. Right click or long press on a card opens its profile.
- Corner buttons: **Auto**, **Fast**, **Leave** (back to the team screen; a new fight when the board runs on its own), **Options**, **Sound**; on a phone also **Log**.
- The end of a fight: the browser's result card (`ui/result_card.gd`): stats table (`ui/stat_table.gd`, reusable for Gauntlet runs) with Top damage / Best support / Front line ribbons, score, grade and best (victories), Play again, Change party, Export log (JSON in `user://logs`).
- A wide window gets the desktop layout (1600x900); an upright one (a phone) gets the portrait layout (720x1280).

Options after `--` on the command line: `--team=Godking,Saffra,Polar --enc=desertHard --seed=7 --auto`,
`--skins=DRLa:ascended,Jello:chaos` (Ascended and Chaos frames), `--nosave` (the result screen leaves saved bests alone).
For a screenshot: `--shot=out.png --steps=5 --pick=1` plays 5 actions on Auto, chooses ability 1, saves and quits;
add `--hover=intent` or `--hover=ability` for an info box, `--profile=0` for a profile, `--log` for the phone's log.

## VFX prototype (`vfx/slash_demo.tscn`)

DRLa's Monsoon Reap slash in candidate looks side by side, looping (`--looks=F,C`, `M,M`; `--bgs=,desert`): **M** (**Luminous Fantasy**, the approved style: a mix of F and C), **F. Hybrid** (painterly gouache body, subtle
glow) and **C. Full glow** (translucent water, bright rim, bloom, twinkles). Space replays, B toggles the desert
stage behind it. Built from `vfx/slash.gdshader` (a brush-stroke texture laid along a crescent, in the water tones of
`docs/VFX_STYLE.md`; it travels, peaks, then breaks into slivers), `vfx/slash_glow.gdshader` (additive light) and
CPUParticles2D (spray, ground splash, slivers, twinkles). The brush textures are placeholders painted in code
(`vfx/brush_kit.gd`); hand-painted strokes can replace them. Frames: `--fixed-fps 60 res://vfx/slash_demo.tscn --
--frames=<dir> --every=3 [--bg=desert]`. Not wired into battles yet.

## How the screen is built

- `scripts/battle_controller.gd` (`FQBattleController`): the fight's flow between the engine and the screen
  (turns, choosing, Auto, replaying events). No drawing.
- `scripts/battle_screen.gd`: picks the layout, fills it, redraws on the controller's signals, plays the events.
- `scenes/battle_landscape.tscn`, `scenes/battle_portrait.tscn`: the two layouts (containers and anchors only).
- `ui/`: the reusable pieces. `unit_card.tscn` (card), `ability_button.tscn`, `intent_plaque.gd`, `turn_plate.gd`,
  `timeline.gd`, `sp_bar.gd`, `battle_log.gd`, `round_button.gd`, `info_popup.gd`, `profile.gd`, `face.gd`,
  `status_icon.gd`, `hp_bar.gd`, `ult_gauge.gd`, `card_slot.gd`; `patch.gd` draws painted art as a nine-patch scaled
  to its height; `press.gd` turns mouse and touch into tap / long press / secondary / hover.
- `ui/theme.tres`: the shared Theme (fonts, text styles, panels, chips, buttons), built by
  `godot --headless --path . -s res://tools/build_theme.gd`. Colours and asset helpers are in `scripts/ui.gd` (`FQUi`).

## Other pieces

- `engine/`: the rules, ported line for line from `js/engine/` (battle, passives, Auto, texts, Gauntlet, perks, Ascension)
- `tests/`: `godot --headless --path godot -s res://tests/run_tests.gd` (engine), `battle_screen_smoke.gd` and
  `menu_smoke.gd` (screens, run the same way), the engine checked against records written by
  `node tools/godot-golden.js`
- `data/`: the game data as JSON (`node tools/godot-data.js`); `assets/`: copies of the art (`tools/godot-assets.sh`).
  Body text uses Alegreya (SIL Open Font License, `assets/fonts/OFL-Alegreya.txt`).
- `main.tscn`: the earlier shader preview (DRLa's painted rain and wave)
