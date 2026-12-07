# FloofQuest VFX effect format (version 1)

This describes the JSON effect files that FloofStudio's **VFX Studio** imports and exports, as the code works today (Phase 3).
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
{ "format": "floofquest-fx", "v": 1, "id": "waterSweep", "effect": { ...effect definition... } }
```

| Field    | Meaning |
|----------|---------|
| `format` | Always `"floofquest-fx"` (files exported before the rename say `"floofgens-fx"`; both import). |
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

Implemented layer types: `sprite`, `shape`, `particles`, `flash`, `motion`. Every layer has the common fields below; each type adds one object of its own.

### Implemented: `sprite`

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
| `type`   | string  | (needed) | `"sprite"`, `"shape"`, `"particles"`, `"flash"` or `"motion"`. Any other value is skipped and flagged. |
| `hidden` | boolean | `false` | `true` = not drawn (the eye toggle in the editor). |
| `start`  | number  | `0` | Seconds after the effect starts that the layer appears. |
| `dur`    | number  | (needed, > 0) | How long the layer is on, in seconds. It is drawn while `start <= t < start + dur`. |
| `anchor` | object  | `{ "at": "target" }` | Where it is placed (section 4). |
| `transform` | object | see below | Resting transform. |
| `keys`   | object  | none | Keyframe tracks (section 5). |
| `sprite` / `shape` / `particles` / `flash` / `motion` | object | (needed) | The settings of the layer's type (below). |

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

### Implemented: `shape` (drawn vector shapes)

The way to draw hand-drawn-looking effects in code: flat-colour shapes whose outline is **drawn as poses** over the layer's life.
Between two poses every point travels to its place in the next pose; with `"ease": "step"` the outline snaps instead, so poses
12 a second with `step` look like frame-by-frame animation (drawing each pose slightly differently makes the line "boil").

```json
"shape": { "shapes": [
  { "id": "base", "name": "Crescent", "role": "base", "color": "#2f7fd6", "smooth": 1,
    "poses": [ { "t": 0, "pts": [[-60, -20, 1], [-30, -60], [20, -66], [60, -30, 1], [22, -44], [-26, -38]] },
               { "t": 0.083, "ease": "step", "pts": [ ...the same number of points... ] } ] },
  { "id": "s1", "name": "Speed stroke", "role": "line", "color": "#eafaff", "width": 6, "taperStart": 0.2, "taperEnd": 0.7,
    "poses": [ { "t": 0, "w": 1, "pts": [[-90, -10], [-60, -70], [0, -95]] }, { "t": 0.1, "w": 6, "pts": [[-80, -40], [-20, -92], [50, -80]] } ] } ] }
```

| Shape field | Default | Meaning |
|-------------|---------|---------|
| `id`, `name` | | Unique within the layer / shown in the editor. |
| `role` | `"base"` | `base`, `shadow`, `highlight`: filled closed shapes. `line`: an open brush stroke, a filled outline that swells from a fine point and tapers off. The role also decides which palette colour an ability's palette gives it (base = main, highlight and line = light, shadow = dark). |
| `color` | by role | One flat colour. No gradients. |
| `smooth` | `1` | 0 = straight edges between points, 1 = smooth curves through them (up to 1.5). |
| `width`, `taperStart`, `taperEnd` | `10`, `0.3`, `0.5` | `line` only: thickness in px, and how much of the length (0–1) the start and the end take to taper. |
| `hidden` | `false` | Not drawn. |
| `poses` | (needed) | `[{ t, ease?, pts, w? }]`, sorted by `t`. |

| Pose field | Meaning |
|------------|---------|
| `t` | Seconds from the layer's start. Before the first pose the shape holds it; after the last, it holds that one (draw the last pose tiny or collapsed to make the shape vanish). |
| `ease` | How the outline travels **into** this pose: `linear`, `step`, `in`, `out`, `inOut`. |
| `pts` | Points `[x, y]` in board px around the layer's position (y down, author space). Add `1` as a third value for a sharp corner: `[x, y, 1]`. Closed shapes need 3 or more, lines 2 or more. **Every pose of a shape should have the same number of points** (point 3 of one pose travels to point 3 of the next). If not, the missing ones are matched to the last point and a warning is shown. |
| `w` | `line` only: the stroke width at this pose (tweens like the points). |

Shapes are drawn in list order: put shadows first, then the base, then highlights and strokes. The layer's `transform`, `keys` and anchor
move, scale and turn the whole drawing. To make a shape appear later, collapse its early poses to a single spot (all points equal).
The editor's **Draw** pad edits these poses directly (see section 12).

### Implemented: `particles`

Seeded particles: the same `seed` always gives exactly the same particles, so a scrubbed frame matches the played one. Every value
is in **author space** (an ally attacking upward): board pixels, seconds, degrees with **0 = right, -90 = up, 90 = down**.
A "from … to" value is written `[min, max]` (each particle picks a value in between) or as one number.

```json
"particles": { "emit": "burst", "count": 16, "seed": 7, "shape": "drop", "colors": ["#2f7fd6", "#4fa6ec", "#1d4f8c"],
  "highlight": 0.4, "highlightColor": "#eafaff", "dir": 0, "aim": "target", "spread": 115, "speed": [220, 520],
  "gravity": 950, "drag": 1.2, "life": [0.3, 0.6], "size": [4, 9], "sizeCurve": "shrink", "stretch": 0.7, "rx": 14, "ry": 8 }
```

| Field | Default | Meaning |
|-------|---------|---------|
| `emit` | `"burst"` | `"burst"`: all `count` particles are born at the layer's start. `"stream"`: `rate` per second, for `emitFor` seconds (default: the whole layer). |
| `count` | `12` | Burst size. |
| `rate`, `emitFor` | `30`, layer length | Stream settings (at most 2000 particles). |
| `seed` | `1` | Any whole number. Change it for a different scatter. |
| `shape` | `"drop"` | `drop` (round head with a tail that stretches with speed), `streak` (tapered brush stroke), `shard` (3–5 jagged corners, spins), `blob` (wobbling outline that keeps changing), `dot`, `image`. |
| `src`, `cols`, `rows` | none, `1`, `1` | `shape: "image"` only: a picture in `assets/fx/`. With a grid, each particle takes a random cell. |
| `colors` | `["#ffffff"]` | 1 to 3 flat colours; each particle takes one. |
| `highlight` | `0` | Size (0–1) of a smaller flat shape drawn on top, up and to the left, in `highlightColor`. Not for images. |
| `highlightColor` | `"#ffffff"` | |
| `dir` | `-90` | Launch direction in degrees. |
| `aim` | `"fixed"` | `"fixed"`: `dir` is on screen. `"target"`: `dir` is added to the caster → target line (0 = straight at the target). |
| `spread` | `90` | Width of the launch cone, in degrees. |
| `speed` | `200` | Launch speed, px per second. |
| `gravity` | `0` | px/s², pulling down the screen (it stays down when an enemy casts). |
| `drag` | `0` | How fast particles slow down (0 = never). |
| `life` | `0.5` | Seconds each particle lives. |
| `size` | `8` | Radius in px. |
| `sizeCurve` | `"shrink"` | Size over its life: `shrink` (stays, then shrinks away), `pop` (pops out, then shrinks), `grow`, `constant`. |
| `spin` | `0` | Degrees per second (`shard`, `blob`, `image`). |
| `stretch` | `0.6` | How much `drop` and `streak` smear along their path with speed. |
| `rx`, `ry` | `0` | Particles start anywhere in this oval around the emitter. |
| `fade` | `0` | Part of the life (0–1) spent fading out. 0 = they shrink away instead, which suits flat art. |

The emitter is the layer's position: its `transform` and keys move, turn and scale it. Particles keep the place, heading and
size they were born with, so a moving emitter leaves a trail. The layer's opacity applies to all of its particles.

### Implemented: `flash`

Flat impact shapes that change through their whole life (`u` = 0 at the layer's start, 1 at its end).

```json
"flash": { "shape": "burst", "color": "#eafaff", "color2": "#ffffff", "color3": "#2f7fd6", "radius": 58, "points": 8, "inner": 0.42, "jag": 0.4, "seed": 5 }
```

| `shape` | How it evolves |
|---------|----------------|
| `burst` | An irregular star grows fast (first 35 % of the layer), then a ragged hole eats it from the middle until only spike tips are left, then nothing. |
| `ring`  | A shockwave ring expands and thins out while it breaks into separate arcs that shrink away. |
| `tint`  | A flat colour over the anchor's area (the whole battlefield with `at: "field"`, else the card), in steps: full for 40 %, about half for 30 %, then gone. |

| Field | Default | Meaning |
|-------|---------|---------|
| `color` | `"#ffffff"` | Main colour. |
| `color2` | none | `burst`: a smaller inner highlight star (it disappears first). |
| `color3` | none | `burst`, `ring`: a flat shadow copy drawn slightly down and to the right, under the main shape. |
| `radius` | `70` | Final size in px. |
| `points` | `9` | Spikes of the star / pieces of the ring. |
| `inner` | `0.45` | `burst`: inner radius of the star (small = long thin spikes). |
| `jag` | `0.35` | `burst`: irregularity (0 = a perfect star). |
| `thick` | `14` | `ring`: starting thickness in px. |
| `seed` | `1` | The shape's irregularities. |

The layer's `transform` also applies (scale, `sy: 0.55` for a flattened ring, rotation, opacity).

### Implemented: `motion` (combat controls)

Moves the camera or cards for the length of the layer. It only changes how the fight looks, never its result.

```json
"motion": { "kind": "recoil", "who": "targets", "amp": 14 }
```

| Field | Default | Meaning |
|-------|---------|---------|
| `kind` | `"shake"` | `shake`: jitters to a new random offset `freq` times a second, settling to rest by the end. `recoil`: pushed along the caster → target line (away from the caster) quickly, then eased back. `lunge`: the same movement, used on the caster (toward the target). `hop`: springs up and settles with a small dip (buffs, heals). `sink`: sags down and recovers (debuffs). |
| `who` | `"camera"` | `camera` (the whole board), `target` (the main target), `targets` (every target), `caster`. |
| `amp` | `8` | Strength: the largest offset in px. |
| `freq` | `30` | `shake` only: jolts per second. |
| `seed` | `1` | `shake` only. |

A motion layer ignores `anchor` (write `{ "at": "field" }`) and every transform except opacity: `alpha` and the `alpha` keys scale
its strength. Effects anchored to a card do not follow its recoil; everything follows the camera.

### Planned

- Importing outlines from SVG files into a shape layer.
- Keyframes on emitter settings (rate, spread …) and on colours.

There are no field names for these yet. Do not invent them: the importer flags an unknown layer type and skips it.

## 4. Anchors and coordinates: Implemented

`anchor` = `{ "at": …, "ox": 0, "oy": 0 }`

| `at`      | Where the layer's pivot goes |
|-----------|------------------------------|
| `target`  | The centre of the main (first) target card. Without a target: the caster. |
| `each`    | Every target card: the layer is drawn once per target. |
| `group`   | The middle of the box around all the targets (an area attack's whole group: one big sweep across them). |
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

**Aiming.** `anchor.aim: true` (sprite, shape and flash layers) turns the layer so that its "up" (the direction an ally attacks in author space)
points from the caster to the main target. Draw a projectile pointing up, with +y back toward the caster (DRLa's follow-up needle does this).

**Travelling.** `anchor.from: "caster"` puts the layer on the line from the caster to its anchor point. Its `travel` key track says where:
0 at the caster, 1 at the anchor (the default without keys). `anchor.lob` lifts it in an arc that many board px at the middle of the way. With
`at: "each"` there is one copy per target, each on its own line, and `aim` turns each copy toward its own target (Jello's thrown
cheese, his rats running to every enemy). Draw the travelling thing around 0, 0 and key `travel` from 0 to 1 over the layer's span.

**Depth.** `anchor.depth`: `"front"` (default) draws in front of every card; `"behind"` draws behind the cards but on top of the battlefield background (for splashes and shadows on the ground).

## 5. Keyframes and interpolation: Implemented in the format and the player

> In the VFX Studio, select a layer: its keyed properties show as rows of diamonds under it on the timeline (drag a key to move
> it, double-click a row to add one, right-click to remove), and the inspector's Keyframes section edits the numbers and eases.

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

Keys work on every layer type (for `particles` they move the emitter; for `shape` they move the whole drawing; for `motion`, `alpha` is the strength).

Shape deformation is done with the `shape` layer's poses (section 3).

**Planned keyframe tracks:** colour and particle settings.

## 6. Timeline events (markers): Implemented

`markers`: `[{ "t": 0.17, "type": "impact" }, { "t": 0.3, "type": "sound", "name": "hitMagic" }, …]`, with `t` in seconds from the effect's start.

| `type`   | What it does today |
|----------|--------------------|
| `impact` | **The moment the hit lands** (line up flashes, shakes and recoils with it). Without a `number` marker, the battle also shows the damage at this time. If there are several, the earliest one is used and a warning is shown. With none, the impact time is 0. |
| `sound`  | Plays the game sound effect named in `name` at time `t`, in battle and while playing in the editor (not while scrubbing). Names: `click, select, cast, swingPhys, chargeMagic, impactLight, impactMed, impactHeavy, weakCrack, shieldHit, elWater (and the other `el<Element>`), heal, buff, debuff, squeak, squeakSwarm, cheer, cheerBig, boom, ult, down, summon, wave, victory, defeat`, plus every sound made in FloofStudio's Audio tab (e.g. DRLa's `drlaJabHit`). **An effect with its own sounds replaces the battle's generic ones**: a sound marker before the `impact` replaces the swing / charge / ultimate sound, one at or after it replaces the per-target hit sound (the weakness ping still plays). With effects turned off, the generic sounds play. |
| (any marker) | `minCount` / `maxCount`: only kept when the effect is played for a count in that range (see "Counts" below). |
| `hitstop` | **Hit-stop**: the effect, and the cards it shakes or moves, freeze for `ms` milliseconds (default 70), the "crunch" that sells a heavy hit. Put it on the impact: 40 to 50 ms for jabs, 70 for skills, 90 for ultimates. The battle adds the frozen time before the `number` marker to its wait. |
| `number` | **When the battle shows the damage**: the floating number, HP change and hit sounds. The battle waits this long after the effect starts. Without one, it uses `impact`. |
| `end`    | Saved and shown on the timeline. It counts towards the effect's length, so it can keep the effect "open" after the last layer ends. |

**Effects never change combat results.** The battle reads only the `number` (or `impact`) time from an effect.

**Counts.** An effect can be played for a number, `FX.withOverrides(def, { count })` (the battle passes the number of Jello's rats that
explode). Layers and markers with `minCount` / `maxCount` outside that number are left out: one effect holds every version (more rats,
BOOM lines from 3 rats, one boom sound per size). Without a count (the Studio preview) everything plays. The battle can also raise the
pitch of an effect's sounds: `FG.fx.playOn(id, cards, { pitch })` (semitones; chained explosions climb).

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

There is no single-file package; an effect travels as its JSON file plus its pictures (effects made only of `shape`, `particles`,
`flash` and `motion` layers need no pictures at all):

```
tidal-slash.fx.json            the effect (the wrapper from section 1, or a bare effect)
tidal-slash.webp / .png        one image per sprite layer, named to match "src"
```

In the JSON, set each layer's `src` to `"assets/fx/<image name>.webp"`. Use the `.webp` extension even if you deliver a PNG, because Studio saves images as WebP.

**Importing into the Studio**

**In one step:** VFX Studio → **Import file…** → select the `.fx.json` **and** its pictures together. Each picture is matched to a
layer's `src` by file name (`tidal-slash.png` → `assets/fx/tidal-slash.webp`), converted to WebP and staged with the effect.
Pictures with a flat magenta background must go through the sheet importer instead (A below).

**Step by step**, when the pictures need their background removed:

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
 "format": "floofquest-fx",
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
The effect then plays when the ability is used, and the battle shows the damage at the `number` marker (or the `impact` one).

**Per-ability options** (Implemented): under the Animation field, Studio shows "Animation options for this ability" when the
animation is a library effect. They are stored on the ability as `vfxOpt` and change only that ability's copy of the effect:

```json
"vfxOpt": { "scale": 1.2, "speed": 0.8, "intensity": 1.5, "flipX": true, "flipY": false, "at": "each", "palette": ["#d65a2f", "#ffd08f", "#8c2f1d"] }
```

| Option | Effect |
|--------|--------|
| `scale` | Multiplies every layer's size. |
| `speed` | 2 = twice as fast: every time, frame rate, particle speed and gravity, marker and key time is adjusted. |
| `intensity` | Particle count and rate, motion strength, and the opacity of sprite and flash layers. |
| `flipX`, `flipY` | Mirror every layer. |
| `at` | Re-anchor every layer except `motion`. |
| `palette` | `[main, light, dark]`: particle `colors` take them in order (`highlightColor` takes light); flashes take `color` = main, `color2` = light, `color3` = dark. Sprite sheets keep their own colours. |

## 12. Summary: implemented vs planned

| Area | Implemented | Planned |
|------|-------------|---------|
| Import / export | JSON effect files (wrapped or bare), with their pictures in one step | |
| Layer types | `sprite`, `shape` (drawn poses), `particles`, `flash`, `motion` | SVG outline import |
| Anchors | target, each, group, caster, between, center, field; aim along the caster → target line; offsets; enemy mirroring; in front of / behind the cards | |
| Keyframes | x, y, scale, sx, sy, rot, alpha with linear / step / in / out / inOut, edited on the timeline and in the inspector | colour, deformation and particle-setting tracks |
| Markers | impact, number (damage timing), sound (plays; replaces the generic sounds), hitstop (freeze), end | |
| Blending | normal only | none planned |
| Per-ability options | scale, speed, intensity, mirror, anchor, palette (`vfxOpt`); preview "As used by" an ability | |
| Editor | library, templates, live battle preview, timeline, keyframes, drawing pad with onion skin, shape presets, copy / paste layers | |

## 13. Drawing shapes in the Studio

Select a `shape` layer: the **Draw** pad opens under the timeline, showing the layer's shapes at the playhead's moment, around a dashed
card outline for scale. The chips pick a shape (also its eye, order, duplicate and delete buttons); **+ Add a shape…** adds a preset
(crescent slash, teardrop, impact spikes, splash crown, brush stroke), already animated, in the chosen role.

- Drag a point, or drag inside the selected shape to move all of it. Hold Alt for finer steps.
- Double-click an edge to add a point (added to every pose, so they keep matching). Right-click a point to remove it. Shift+click for a sharp corner.
- On a pose (white points) an edit changes that pose; between poses (yellow points) an edit **adds a pose** at that moment, from what shows there.
- Dashed outlines are the poses before (red) and after (green): onion skin, as on an animator's light table.
- Under the layer on the timeline, each shape has a row of pose diamonds: drag to retime, double-click to add, right-click to remove.
- The inspector lists the selected shape's poses with their time, ease (and width for strokes).
- **+ New** offers templates (drawn slash, drawn splash). `tools/fx-art/water-slash.js` shows how the `waterSlash` effect was drawn in code.

## 14. Painterly brushwork (optional)

A `shape` layer can be painted like a gouache illustration instead of flat cel shapes: `shape.brush`. Off when absent.
The look comes only from the shape of the brushwork. Nothing is blurred, faded or covered with noise:

- **Edges**: the outline is redrawn as a loaded brush leaves it, with a slow wobble and a few bristle "bites" (small notches; highlights get more).
  Thin shapes wobble less, so they never break apart.
- **Streaks**: tapered brush marks inside each fill, in the same pigment mixed lighter (toward a warm paper white) on the lit side and
  darker (toward an indigo ink) on the shadow side. With `dir: "along"` they follow the outline a little inside it, bending with the form;
  with `dir: "angle"` they run straight at `angle` degrees. They are clipped to the shape.
- **Alpha mask**: gaps cut fully out of the shape: `split` (dry-brush splits at the shape's tips) or `dry` (bristle gaps along the long edges).
- Each new drawing (pose) gets new brushwork, like hand-painted frames, unless `still: true`.

```json
"shape": { "shapes": [ … ], "brush": { "style": "gouache", "size": 5, "edge": 0.5, "streaks": 0.7 } }
```

| Field | Default (from the style) | Meaning |
|-------|--------------------------|---------|
| `style` | – | `gouache` (soft wobbly edges, long streaks), `dry` (bristle bites, split ends), `wash` (big slow wobble, few streaks). |
| `size` | 6 / 5 / 9 | Brush size in board px: the width of the marks and wobbles. |
| `edge`, `bites` | per style | How much the outline wobbles; how many bristle notches. |
| `streaks`, `tone` | per style | How many streaks; how far their pigment moves from the fill colour. |
| `dir`, `angle` | `along` | Streak direction. |
| `mask` | `none` / `split` / `none` | The alpha mask. |
| `still`, `seed` | `false`, `1` | Keep the same brushwork on every drawing; vary the brushwork. |

In the Studio: select a drawn layer, section **Brush (painterly look)**. Empty fields use the style's value (shown greyed).
DRLa's kit uses it: `tools/fx-art/drla.js` draws each attack, then its "gouache pass" recolours it in natural pigments that keep
strong values (deep indigo, prussian and cerulean blues, bluish sea-foam, so it still reads over painted battlefields), turns the
impact stars and shockwave rings into painted drawings, drops the flat card flash and puts a brush on every drawn layer.
