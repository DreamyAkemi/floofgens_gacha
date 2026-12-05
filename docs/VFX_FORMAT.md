# FloofQuest VFX effect format (version 1)

This describes the JSON effect files that FloofStudio's **VFX Studio** imports and exports, as the code works today (Phase 1).
Everything under **Implemented** is read by the player (`js/fx-player.js`) and the format code (`js/fx-core.js`). Anything under
**Planned** is not read yet: a file can contain it, but it does nothing. Do not rely on any property that is not listed here.

## 1. Import and export: what exists

- **Export**: VFX Studio → pick an effect → **Export**. It downloads `<effectId>.fx.json`.
- **Import**: VFX Studio → **Import file…** → pick one `.json` / `.fx.json` file. The effect is added to the library and selected.
  - The file can be the wrapped export (below) or a bare effect object (anything with a `layers` array).
  - The new effect's id is made from its `name` (for example, "Tidal Slash" → `tidalSlash`, with a `2` added if that id is taken). The `id` in the wrapper is not used on import.
  - Problems (unknown layer type, missing image, bad frame order, and so on) do not block the import. They are listed under the timeline and the effect shows a warning in the library.
  - Unknown extra properties are kept in the file but ignored.
- **JSON only**: an import file holds no pictures. Images are referenced by path and must already be in the project or staged in Studio (see section 9).
- **Saving**: an imported or edited effect lives in the browser (autosave) until you press Studio's **Save**. Save writes it to `data/dev-overrides.js` together with any new pictures.

### The export wrapper

```json
{ "format": "floofgens-fx", "v": 1, "id": "waterSweep", "effect": { ...effect definition... } }
```

| Field    | Meaning |
|----------|---------|
| `format` | Always `"floofgens-fx"`. |
| `v`      | Format version (currently `1`). |
| `id`     | The effect's id when it was exported (informational only). |
| `effect` | The effect definition (section 2). |

## 2. Effect definition: Implemented

```json
{ "v": 1, "name": "…", "tags": ["…"], "markers": [ … ], "layers": [ … ] }
```

| Field     | Type     | Meaning |
|-----------|----------|---------|
| `v`       | integer  | Format version. `1`. A higher number gets a warning ("made by a newer version"). |
| `name`    | string   | Display name in the library. |
| `tags`    | string[] | Free words used by the library search. |
| `markers` | array    | Timed events (section 6). |
| `layers`  | array    | Drawn in array order: **the last layer is drawn on top**. |

**Effect length** is computed, never stored: it is the latest of every layer's `start + dur` and every marker's `t`, with a minimum of 0.05 s.
All times are **seconds** (decimals such as `0.17`).

## 3. Layer types

### Implemented: `sprite` (the only layer type in version 1)

```json
{
  "id": "sweep", "name": "Crescent sweep", "type": "sprite", "hidden": false,
  "start": 0, "dur": 0.5,
  "anchor":    { "at": "target", "ox": -10, "oy": 6 },
  "transform": { "scale": 0.85, "sx": 1, "sy": 1, "rot": -4, "alpha": 1, "flipX": false, "flipY": false },
  "keys":      { "alpha": [[0, 1], [0.4, 1], [0.5, 0, "in"]] },
  "sprite":    { "src": "assets/fx/monsoon-sweep.webp", "cols": 3, "rows": 2, "count": 6, "order": [0, 1, 2, 3, 4, 5],
                 "timing": "fps", "fps": 12, "loop": false, "hold": false, "originX": 0.5, "originY": 0.55 }
}
```

**Layer fields**

| Field    | Type    | Default | Meaning |
|----------|---------|---------|---------|
| `id`     | string  | (needed) | Unique within the effect. Any short text, such as `"sweep"` or `"Lab12x"`. |
| `name`   | string  | `"Layer"` | Shown in the editor. |
| `type`   | string  | (needed) | `"sprite"`. Any other value is skipped and flagged. |
| `hidden` | boolean | `false` | `true` = not drawn (the eye toggle in the editor). |
| `start`  | number  | `0` | Seconds after the effect starts that the layer appears. |
| `dur`    | number  | (needed, > 0) | How long the layer is on, in seconds. It is drawn while `start <= t < start + dur`. |
| `anchor` | object  | `{ "at": "target" }` | Where it is placed (section 4). |
| `transform` | object | see below | Resting transform. |
| `keys`   | object  | none | Keyframe tracks (section 5). |
| `sprite` | object  | (needed) | The sprite sheet (below). |

**`transform`** (all optional)

| Field   | Default | Meaning |
|---------|---------|---------|
| `scale` | `1` | Overall size. |
| `sx`, `sy` | `1` | Extra stretch on x / y (multiplied with `scale`). |
| `rot`   | `0` | Degrees. Positive turns **clockwise** on screen. |
| `alpha` | `1` | Opacity, 0 to 1. |
| `flipX`, `flipY` | `false` | Mirror horizontally / vertically. |

**`sprite`**

| Field    | Default | Meaning |
|----------|---------|---------|
| `src`    | (needed) | Image path from the project root, e.g. `"assets/fx/my-effect.webp"` (section 8). |
| `cols`, `rows` | `1` | The sheet's grid. Every cell is the same size: image width ÷ `cols` by image height ÷ `rows`. |
| `count`  | `cols × rows` | Number of frames used (for a grid whose last row is not full). It is never more than `cols × rows`. |
| `order`  | `[0 … count-1]` | Optional frame list. Frame numbers count left to right, then top to bottom, from 0. Repeats are allowed (`[0, 1, 1, 2, 3]` holds frame 1 twice as long). |
| `timing` | `"fps"` | `"fps"`: each frame lasts `1 / fps` seconds. `"fit"`: the frames are spread evenly over the layer's `dur` (`fps`, `loop` and `hold` are then ignored). |
| `fps`    | `12` | Frames per second (minimum 0.1). |
| `loop`   | `false` | `"fps"` timing: start over after the last frame while the layer is on. |
| `hold`   | `true` | `"fps"` timing, not looping: keep showing the last frame until the layer ends. `false` = the layer shows nothing once the frames run out. |
| `originX`, `originY` | `0.5` | The frame's pivot as a fraction of the cell (0 = left / top, 1 = right / bottom). The pivot is placed on the anchor point. Scaling and rotation happen around it. |

### Planned (not implemented: these layer types are skipped if present)

- **Vector shape layers** (Phase 3): flat-colour SVG paths, several shapes per layer, separate base / highlight / shadow shapes, shape deformation keyframes, custom geometry import.
- **Particle emitters** (Phase 2): images or shapes, direction, spread, speed, gravity, lifetime, size, rotation, count, bursts or continuous emission, fixed random seed.
- **Impact / flash layers** (Phase 2).
- **Combat controls** (Phase 2): card recoil and displacement, card shake, camera shake, hit reactions.

There are no field names for these yet. Do not invent them: the importer will flag the layer as an unknown type and skip it.

## 4. Anchors and coordinates: Implemented

`anchor` = `{ "at": …, "ox": 0, "oy": 0 }`

| `at`      | Where the layer's pivot goes |
|-----------|------------------------------|
| `target`  | The centre of the main (first) target card. Without a target: the caster. |
| `each`    | Every target card: the layer is drawn once per target. |
| `caster`  | The centre of the caster's card. |
| `between` | Halfway between the caster's and the main target's centres. |
| `center`  | The centre of the battlefield. |
| `field`   | The centre of the battlefield, and one sprite frame is scaled to fill the battlefield's width (then times `transform.scale`). |

**Units.** The game board is 1600 × 900 "board pixels" and a character card is about **111 board pixels wide**. Everything is
scaled with the screen, so one board pixel is always about 1/111 of a card's width.
- `ox`, `oy`: offset from the anchor point in board pixels. **+x is right, +y is down.**
- Sprite size: one image pixel = one board pixel at `scale: 1` (except `at: "field"`). A cell 200 px wide at `scale: 1` is therefore about 1.8 cards wide.

**Mirroring for enemies.** Allies stand at the bottom of the board and enemies at the top. Author every effect **as an ally casting upward at an enemy**.
When an enemy is the caster, the player mirrors the effect vertically: `oy`, the `y` keys, rotation and the vertical scale are flipped. Horizontal values are not changed.

**Depth.** Every layer is drawn **in front of** all cards. (`anchor.depth`, for behind the cards, is Planned for Phase 2 and is ignored today.)

## 5. Keyframes and interpolation: Implemented in the format and the player

> The VFX Studio has **no keyframe editor on the timeline yet** (Phase 2). Keys written in the JSON are played correctly by the
> preview and the game. In the editor, they can only be changed by editing and re-importing the file.

`keys` is an object of tracks. Each track is a list of keys `[time, value]` or `[time, value, ease]`, **sorted by time**.

| Track   | Combined with the base value | Resting value |
|---------|------------------------------|---------------|
| `x`, `y` | **added** to `anchor.ox` / `oy` (board px) | 0 |
| `scale`  | **multiplied** with `transform.scale` | 1 |
| `sx`, `sy` | **multiplied** with `transform.sx` / `sy` | 1 |
| `rot`    | **added** to `transform.rot` (degrees) | 0 |
| `alpha`  | **multiplied** with `transform.alpha` (the result is clamped to 0–1) | 1 |

- `time` is seconds from the **layer's** `start`, not from the effect's start.
- Before the first key, the track has the first key's value. After the last key, it has the last key's value.
- `ease` describes how the value travels **into** that key from the previous one. Without one, it is `linear`.

| `ease`   | Curve |
|----------|-------|
| `linear` | Constant speed. |
| `step`   | Holds the previous value, then jumps at this key's time. Good for frame-by-frame, "on twos" motion. |
| `in`     | Slow start, fast finish (cubic). |
| `out`    | Fast start, slow finish (cubic). |
| `inOut`  | Slow at both ends (cubic). |

An unknown ease name is treated as `linear`. Unknown track names are ignored.

**Planned keyframe tracks:** colour / palette, shape deformation, and particle settings.

## 6. Timeline events (markers): Implemented

`markers`: `[{ "t": 0.17, "type": "impact" }, { "t": 0.3, "type": "sound", "name": "hitMagic" }, …]`, with `t` in seconds from the effect's start.

| `type`   | What it does today |
|----------|--------------------|
| `impact` | **The moment the hit lands.** The battle waits this long after the effect starts, then shows damage, HP changes and hit sounds. If there are several, the earliest one is used and a warning is shown. With none, the impact time is 0. |
| `sound`  | Plays the game sound effect named in `name` at time `t`, in battle and while playing in the editor (not while scrubbing). Names: `click, select, cast, swingPhys, hitPhys, chargeMagic, hitMagic, hit, weakPing, block, heal, buff, debuff, squeak, squeakSwarm, cheer, cheerBig, boom, ult, down, summon, wave, victory, defeat`. |
| `number` | Saved and shown on the timeline, but **not used yet**. Damage numbers currently appear at `impact`. (Planned: a separate damage-number time.) |
| `end`    | Saved and shown on the timeline. It counts towards the effect's length, so it can keep the effect "open" after the last layer ends. |

**Effects never change combat results.** The battle reads only the `impact` time from an effect.

## 7. Blending modes

**Not implemented.** Every layer is drawn with normal alpha blending (source-over), using its opacity. There is no `blend` property.
Additive and other blend modes are not planned for now: the art direction asks for flat, cel-shaded colour without glow, so draw
lighter and darker tones as separate shapes in the art instead.

## 8. Images and asset references

- `sprite.src` is a path from the project root. Effect art lives in **`assets/fx/`**, e.g. `"assets/fx/tidal-slash.webp"`.
- Use lowercase names with hyphens. Studio renames uploads this way (`Tidal Slash.png` → `tidal-slash.webp`) and saves every image as **WebP**.
- The background must be **transparent**. A flat magenta (#FF00FF) background can be removed by Studio's sheet importer (section 9, option A), but not by the plain image upload.
- Sheet layout: a grid of equal cells, left to right then top to bottom. The image's width must divide evenly by `cols` and its height by `rows`.
- Leave padding around the drawing in each cell so the silhouette never touches the cell edges, and keep the pivot in the same spot in every frame.
- A path that does not exist is flagged as a problem and the layer draws nothing.

## 9. Packaging a custom effect with its images

There is **no bundled package** (one file with JSON and images inside) yet. Send the effect as separate files:

```
tidal-slash.fx.json            the effect (the wrapper from section 1, or a bare effect)
tidal-slash.webp / .png        one image per sprite layer, named to match "src"
```

In the JSON, set each layer's `src` to `"assets/fx/<image name>.webp"`. Use the `.webp` extension even if you deliver a PNG, because Studio saves images as WebP.

**Importing into the Studio**

1. **Add the images first.** Use one of these:
   - **A. Sheet importer (for a magenta background):** VFX Studio → **Import sheet…** → pick the image. Enter the file name, columns, rows and frames. The importer removes the magenta and saves `assets/fx/<name>.webp`. It also creates a quick test effect, which you can delete afterwards.
   - **B. Plain upload (for an image that is already transparent):** Assets tab → **Effect art** → upload. Give the file name used in `src` (without the extension).
2. **Import the effect:** VFX Studio → **Import file…** → pick the `.fx.json`.
3. **Check the problems list** under the timeline. "The file … does not exist" means a `src` does not match an uploaded image. Fix the path in the layer's **Picture** field in the inspector.
4. Press play, check the impact timing against the damage number, then press **Save**.

## 10. Complete example (exported from Water Sweep)

This is the exact file the Export button produces for the built-in `waterSweep` effect. It uses the six-frame water sheet
`assets/fx/monsoon-sweep.webp` (3 columns × 2 rows, transparent background).

```json
{
 "format": "floofgens-fx",
 "v": 1,
 "id": "waterSweep",
 "effect": {
  "v": 1,
  "name": "Water sweep (sprite sheet)",
  "tags": ["water", "sheet", "test"],
  "markers": [
   { "t": 0.17, "type": "impact" },
   { "t": 0.5, "type": "end" }
  ],
  "layers": [
   {
    "id": "sweep",
    "name": "Crescent sweep",
    "type": "sprite",
    "start": 0,
    "dur": 0.5,
    "anchor": { "at": "target", "ox": -10, "oy": 6 },
    "transform": { "scale": 0.85, "rot": -4, "alpha": 1 },
    "sprite": {
     "src": "assets/fx/monsoon-sweep.webp",
     "cols": 3, "rows": 2, "count": 6,
     "timing": "fps", "fps": 12, "loop": false, "hold": false,
     "originX": 0.5, "originY": 0.55
    }
   }
  ]
 }
}
```

How it plays: six frames at 12 fps take 0.5 s, so each frame shows for about 0.083 s. The hit lands at 0.17 s (during frame 3).
The layer is centred slightly left of and below the target card's centre, turned 4° anticlockwise, at 85 % size.
Because `hold` is `false`, nothing is left on screen after the last frame.

## 11. Using an effect in the game

An ability uses a library effect by choosing the effect's id in its **Animation** field (Studio → Data → the character → the ability; stored as `vfx`).
The effect then plays when the ability is used, and the battle shows the damage at the `impact` marker.

Planned per-ability overrides (Phase 2 UI): palette, scale, speed, direction (mirroring), particle intensity and anchor. The
maths for scale, speed, mirroring, opacity and anchor already exists in `FG.fxCore.withOverrides`, but abilities cannot set it yet.

## 12. Summary: implemented vs planned

| Area | Implemented (v1) | Planned |
|------|------------------|---------|
| Import / export | JSON effect files (wrapped or bare) | One package holding the JSON and its images |
| Layer types | `sprite` | vector shapes (Phase 3), particles, flashes, combat controls (Phase 2) |
| Anchors | target, each, caster, between, center, field; offsets; enemy mirroring | behind-the-cards depth, direction options (Phase 2) |
| Keyframes | x, y, scale, sx, sy, rot, alpha with linear / step / in / out / inOut, in JSON | Timeline keyframe editor (Phase 2); colour, deformation and particle tracks |
| Markers | impact (drives battle timing), sound (plays), number and end (stored) | damage-number timing |
| Blending | normal only | none planned |
| Overrides | maths only | per-ability settings (Phase 2) |
