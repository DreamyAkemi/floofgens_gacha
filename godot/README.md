# FloofQuest in Godot

The move from the browser to Godot 4.7 (see `PLAN.md`). Open this folder (`godot/`) in Godot 4.7 or newer and press Play (F5).

## The battle board (`scenes/battle.tscn`, the main scene)

A real fight run by the ported engine: Meadow Scuffle with DRLa, Jello and Erlyn.

- Tap an ability, then a highlighted card. The basic attack starts out selected, so tapping an enemy attacks it.
  An ability with no target to pick (all enemies, self) goes off on a second tap.
- **Auto** plays the party, **Fast** speeds the board up, **Log** opens the battle log.
- A wide window gets the desktop layout; an upright one (a phone) gets the portrait layout.

Options after `--` on the command line: `--team=Godking,Saffra,Polar --enc=desertHard --seed=7 --auto`.
For a screenshot: `--shot=out.png --steps=5 --pick=1` plays 5 actions on Auto, selects ability 1, saves and quits.

## Other pieces

- `engine/`: the rules, ported line for line from `js/engine/` (battle, passives, Auto, texts, Gauntlet, perks, Ascension)
- `tests/`: `godot --headless --path godot -s res://tests/run_tests.gd`, checked against records written by
  `node tools/godot-golden.js`
- `data/`: the game data as JSON (`node tools/godot-data.js`); `assets/`: copies of the art (`tools/godot-assets.sh`)
- `main.tscn`: the earlier shader preview (DRLa's painted rain and wave)
