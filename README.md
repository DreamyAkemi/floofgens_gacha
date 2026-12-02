# FloofGens

Open index.html in your browser (no build or server required).

## Layout
- index.html: page layout
- style.css: visual styling
- data/constants.js: elements (with icons/colours), roles and rarities
- data/characters.js: the roster. Stats, lore and kits (basic, moves, ultimate, passive); the field guide is at the top of the file
- js/util.js: helpers and data validation (typos in characters.js show up as console warnings)
- js/filters.js: search, filter and sort logic
- js/roster.js: character card grid
- js/profile.js: profile dialog
- js/main.js: wires everything together
- docs/DESIGN.md: game design rules
- assets/: logo, element icons and WebP portraits

Scripts are plain `<script>` tags (not ES modules) so the site still works when opened straight from disk. They share one global `FG` object, and the load order in index.html matters.

To deploy, upload the contents of this folder to your static host. Keep relative paths intact. For Netlify Drop, drag the extracted project folder. For GitHub Pages, place the contents at the repository root and enable Pages.

The other navigation sections remain placeholders. All gameplay attributes are fictional.

To add an element: add an entry in data/constants.js and an SVG in assets/icons/.
