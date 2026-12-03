# FloofQuest

Open index.html in your browser (no build or server required).

## Layout
- index.html: page layout
- style.css: global look (wood table, parchment panels), home / stage select / characters screens
- data/constants.js: elements (with icons/colours), roles and rarities
- data/characters.js: the roster. Stats, lore and kits (basic, moves, ultimate, passive); the field guide is at the top of the file
- js/util.js: helpers and data validation (typos in characters.js show up as console warnings)
- js/screens.js: screen flow (home -> Casual Battle stage select -> team select -> board) and the home / stage screens
- js/roster.js: the Characters screen (filters and card grid)
- js/profile.js: profile dialog
- js/main.js: wires everything together
- data/battle-config.js, data/stats.js, data/enemies.js: battle numbers, role stat templates, enemies and encounters
- battle.css, js/battle-cards.js, js/battle-setup.js (team select), js/battle-board.js: the Battle screen (party select, tabletop board, cards). It replays the engine's structured events step by step
- js/engine/: the battle engine (rng, damage rules, ability format and placeholder kits, turn flow). No DOM, so it also runs in Node
- data/ui-assets.js: which painted art the battle screen uses (set an entry to null to fall back to the CSS look)
- assets-src/ui/: the raw painted art as exported; tools/process-ui-assets.py cleans, crops and shrinks it into assets/ui/ (re-run after replacing any file)
- tools/extract-portrait-colors.py: finds two dominant colours per portrait and writes data/portrait-colors.js (card background gradients); re-run after adding portraits
- tools/simulate.js: auto-plays thousands of battles to check balance (`node tools/simulate.js`)
- tests/engine.test.js: rule tests (`node tests/engine.test.js`)
- docs/DESIGN.md: game design rules
- js/audio.js: all sound (effects and music), synthesized in the browser with the Web Audio API, no audio files; mute button bottom-right
- assets/: element icons and WebP portraits

Scripts are plain `<script>` tags (not ES modules) so the site still works when opened straight from disk. They share one global `FG` object, and the load order in index.html matters.

To deploy, upload the contents of this folder to your static host. Keep relative paths intact. For Netlify Drop, drag the extracted project folder. For GitHub Pages, place the contents at the repository root and enable Pages.

The other navigation sections remain placeholders. All gameplay attributes are fictional.

To add an element: add an entry in data/constants.js and an SVG in assets/icons/.

## Dev panel
Open the site with `?dev` (or press F2) to get a side panel: edit battle numbers, role stats, character kits and enemies live, run the balance simulator, and use test cheats during a battle. Edits are remembered in your browser; **Export edits** downloads `dev-overrides.js` — put it in `data/` and commit it to make the changes permanent (`?dev=0` turns the panel off and forgets unsaved edits).
