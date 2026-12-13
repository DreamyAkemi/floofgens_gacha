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
   - [done] Browser-style bottom bar (separate ability cards, SP drawer, ten turns) and the full results screen
   - [ ] Speech bubbles, Chaos Orb, perk / item bar, summons check with Mlem's rats, the VFX framework
3. **VFX style review** with you, then each character's kit (DRLa first: the reference)
4. **Menus, revamped** ([done] browser parity for Home, Casual Battle and team select: `scenes/game.tscn`) in the gouache style learned from Ascension: a proper **title screen**, home, roster and profiles,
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

## Battle UI review - December 2026

Use the browser game as the functional baseline. Show portrait and landscape previews for review before merging. Preserve original gouache artwork, full card frames and bright living portraits. Follow the [permanent FloofQuest UI art direction](../docs/UI_STYLE.md) across all screens. The current flat brown panels are provisional.

Restore the full results flow from js/battle-board.js and js/battle-stats-table.js. Use the existing Godot battle_stats calculation. Include stage, difficulty, actions, survivors, individual and party totals, damage bars, support split into extra damage enabled, shielding and healing, damage taken, actions, KOs and biggest hit. Preserve Top damage, Best support and Front line ribbons with no awards for ties or zeroes. Keep victory score, grade, saved personal best and record team, replay, party change and JSON log export. Verify both victory and defeat on phones. Reuse the breakdown for Gauntlet runs.

### Artwork and concept review

Keep the original character artwork, skins, unique effect icons, Ascension world map, Ascension backgrounds and battle maps unchanged. Use the existing files directly. Earlier concept sheets are exploratory only.

The 14 stage WebPs match the seven portrait and landscape pairs from battles.zip. The world map and seven Ascension scenery files are copied verbatim from assets/ascension. The four original painted enemies remain in the shared data. Godot resolves 17 additional portraits from enemies.zip by shared display name in scripts/ui.gd, covering all 40 current enemy definitions.
