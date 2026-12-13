# FloofQuest → Godot: the move

Decided December 2026: FloofQuest moves from the browser to **Godot 4.7** (the version you use), written in **GDScript**.
The browser version stays as it is (the reference) until the Godot version catches up; no 1.0 release in the browser.
Work happens in `godot/` on the `claude/godot-preview` branch.

## How we keep the game the same

The rules (battle engine, Endless, Ascension) are pure logic with ~330 tests. They are ported **as they are**, then checked
against the browser version: the JS engine writes "golden" records of seeded fights (every choice, every number), and the
Godot engine must play the same seeds to the same results. Balance work done in the browser carries over unchanged.

## Phases

1. **Engine port** (no screens)
   - [done] RNG (same numbers as the JS one)
   - [done] Data as JSON in `godot/data/` (`node tools/godot-data.js` writes it from the browser data files)
   - [done] Battle engine, passives, damage, relics, auto-play (Auto): `godot/engine/`. 30 recorded fights (every real kit,
     Easy / Hard / Chaos) replay identically: every log line and every event (`node tools/godot-golden.js` rewrites the records)
   - [done] Smart Auto (lookahead): 6 recorded fights replay identically
   - [done] Ability, buff, enemy-move and relic texts: all 417 match
   - [done] Gauntlet (Endless) engine and every perk: 18 recorded runs (80 rounds, mini-boss drops, resumed rounds) match
   - [done] Ascension engine (map, fights, recruits, campfires, events, shrines, merchant): 5 recorded climbs match step by step
   - [done] Headless tests: `godot --headless --path godot -s res://tests/run_tests.gd`
2. **Battle screen**: cards (living portraits), intents, turn order, skill buttons, SP, energy, statuses, log, speech bubbles,
   phone (portrait) and desktop (landscape) layouts; a VFX framework (shader strokes, blooms, particles, painted flipbooks)
   - [done] Battle UI in the browser board's look: shared Theme, reusable pieces in `godot/ui/`, a controller between the
     engine and the screen, desktop and phone layout scenes, hover and long-press info, profiles, small tweens
   - [ ] Speech bubbles, Chaos Orb, perk / item bar, summons check with Mlem's rats, the VFX framework
3. **VFX style review** with you, then each character's kit (DRLa first: the reference)
4. **Menus, revamped** in the gouache style learned from Ascension: a proper **title screen**, home, roster and profiles,
   skins, fight select (Easy / Hard / Chaos, records, Chaos Orb), settings, how-to-play
5. **Modes**: Gauntlet (Endless) and Ascension (world map, acts, events, merchant, shrine)
6. **Audio**: your music (title, menus, biomes, bosses), SFX, voice lines
7. **Tools**: what the browser Studio did (data, effects, assets) mostly moves into Godot's editor; a small data editor if needed
8. **Release**: Android (APK/AAB), Windows/Mac/Linux, maybe web; icons, splash, store page

## Conventions
- GDScript, tabs, typed where it helps; plain-English comments like the JS code
- Data: one source of truth, readable files; the browser rules (max 3 enemies, generic statuses without brackets,
  unique ones in [brackets], Easy auto-winnable, Hard ~60%, Chaos skill-only) still apply
- Phone portrait is a first-class target
