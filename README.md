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

## Owner-only tools (Studio and debug panel)

`/studio/` (FloofStudio) and `/dev/` (the `?dev` debug panel, `dev/dev-panel.js`) are meant for the owner only. The game only requests the debug panel when `?dev` is in the address, so if `/dev/*` is blocked the game just starts without it. A static site cannot hide files by itself, so lock both folders with **Cloudflare Access**: Cloudflare dashboard → Zero Trust → Access → Applications → Add → Self-hosted; add the game's domain with paths `/studio/*` and `/dev/*`; policy: Allow, emails = yours. Anyone else is sent to a login page. Saving from Studio also needs your own GitHub token, which only lives in your browser.

## FloofStudio (the editor)
Open `studio/index.html` (or `/studio/` on the site): a full-screen editor on the same engine. **Data** lets you edit every character (profile, stats, basic / skills / ultimate / passive, effects), enemy, battle number and role stat with forms; the player-facing text is previewed live (with the wording rules checked), and *Generate description* writes the standard wording from the numbers. Ctrl+Z / Ctrl+Y undo and redo, edits survive a page reload, **Play with these edits** opens the game with them.
**Save** commits `data/dev-overrides.js` to a branch (default `studio-edits`) through the GitHub API with a token you paste once (kept in this browser only); open a pull request from that branch to publish. *Download file* is the no-token fallback. `node tools/fold-overrides.js` merges saved character edits into `data/characters.js` and empties the overrides.
Code: `studio/js/core.js` (document model, diff, history), `github.js`, `schema.js` (field lists), `editors.js`, `mod-data.js`, `app.js`. Tests: `node tests/studio.test.js`. **Balance Lab** plays fights with a bot (a smart lookahead player or the quick simple one) and compares two teams, or your current edits against the last saved data, with margins of error so noise is not mistaken for balance. `node tools/compare-support.js` does the same from the terminal. **Assets** is the image library (portraits, battle UI, element icons, tutorial): replace a file by drag and drop or the button, add new ones, delete unused ones. The built-in image editor crops (drag + zoom, shape locked to the slot), resizes and converts to WebP with a live size preview. The **UI slots** page changes which file fills each art slot of the battle screen. Image changes wait in the browser (also across reloads) and go into the same commit as the data edits; the cache-busting number of `assets/ui` goes up by itself. `studio/asset-manifest.js` lists the files (a browser cannot list a folder): `node tools/build-asset-manifest.js` rebuilds it, and Save keeps it current. **Encounters** edits fights (waves, enemy order, par, alpha list) and **relics** (optional pre-fight picks: party-wide effects, starting SP, starting ultimate charge; they are turned off until you tick "Turned on"); the Balance Lab can test with a relic. **Effects** edits the animation presets in `data/vfx-data.js` (hit looks, casts, status effects) as lists of layers (rings, flashes, slashes, particle bursts, sparks, stars, thrown objects...) with a live preview stage, a rough timeline, replay-on-change and loop. A few crowd-heavy animations (rat swarm, matrix rain, rallying cheer, fortress dome, rats) are still drawn by code in `js/vfx.js`: they play in the preview but cannot be edited yet. New hit looks and casts show up in every ability's Animation field. You can make your own: a **picture / frame animation** layer plays a sprite sheet you upload to Assets → Effect art (frames per second, loop or once), a **drawn shape / text** layer (circle, ring, star, heart, text or emoji...), a **particle emitter** (start and end size, opacity and colour, gravity, direction), **screen shake**, **screen flash** and **play a sound**. Picture and shape layers have **keyframe curves** (move, scale, opacity, rotation, and travel from caster to target in casts): drag the dots, double-click to add one, right-click to remove, pick the easing. The preview has slow motion (0.1×–1×), pause and frame-by-frame stepping with a clock. **Audio** edits sound as data (`data/audio-data.js`): every sound effect is a few layers (tones, noise, runs of notes) with a sound map and replay-on-change; every song is a small MIDI-style editor: a big piano roll with keyboard, bar numbers, note-length snapping (1/16 to a whole bar), a velocity lane, ghost notes of the other tracks, a lane list (instrument, volume, mute, solo per track, drum tracks with one row per drum), tempo and length controls, **Generate song** (style, key, seed), Import and Export MIDI, and a convert button that turns an old repeating-pattern track into free notes. Songs keep a chord row and the seeded "write a melody for me" helper. Instruments are all synthesized in the browser: pianos (Piano, and a gentler Soft piano with a tempo-synced echo), plucked folk sounds (banjo, acoustic guitar, mandolin, harp, harpsichord, kalimba), organ, fiddle, accordion, harmonica, winds (tin whistle, recorder, ocarina, pan flute, clarinet, oboe, bagpipes), brass (horn, trumpet, tuba), and extra drum-kit pieces (tambourine, clap, cowbell). Their loudness is trimmed to match (`FG.audio.renderNote` measures a note offline). MIDI import now reads the file's instrument (General MIDI program) and its sustain pedal, so piano pieces keep their flow; export writes the program back. **Instruments** lets you build your own synth sounds (oscillators, filter, fade-in, sustain) that any track can use. Songs can be played while you edit and changes are heard live. A fight can pick its song with its Music field (Encounters tab). Jello's rat squeaks are still made by code. All six planned modules are in.

## Dev panel
Open the site with `?dev` (or press F2) to get a side panel: edit battle numbers, role stats, character kits and enemies live, run the balance simulator, and use test cheats during a battle. Edits are remembered in your browser; **Export edits** downloads `dev-overrides.js` — put it in `data/` and commit it to make the changes permanent (`?dev=0` turns the panel off and forgets unsaved edits).
