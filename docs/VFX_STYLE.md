# VFX art direction

## Choose by purpose

- **Ambient VFX** bring a location to life in battle backgrounds, Ascension scenes and relevant menus. They can loop, occur occasionally or respond to a click or game action. Match the specific painting and local motion. A click scattering petals on the path is ambient.
- **Menu VFX** communicate interaction with controls, including hover, focus, selection, confirmation and transitions. A button responding to the same click belongs here. Keep this feedback legible with ambient effects disabled.
- **Battle VFX** communicate character abilities, enemy actions and shared combat events. Luminous Fantasy remains the approved standard. A meadow gust behind a battle still belongs to ambient VFX.

Ideas can cross between these categories. Choose motion and materials for the subject. Keep their implementation and review independent.

### Approved ambient artwork

[Nature 01](../godot/ambient/nature-01.png) sets the painted ambient sprite style. Its 7×3 sheet contains seven leaves, five petals, two blossoms, four flecks and three twinkles. The creator prefers the N study in `workshop/home.tscn`, especially the wind currents. Soften the flowers beside the bag. Supply location-specific wind paths and masks for new scenes.

## Combat art direction

> **APPROVED BY THE CREATOR, 2026-12-13. MANDATORY FOR CHARACTER, ENEMY AND SHARED COMBAT EFFECTS IN GODOT.**
> The Godot combat style is **Luminous Fantasy**: painted water that moves, with a soft glow. It is the reason the game moved
> to Godot. Every effect in the Godot version uses it, and every existing kit (all characters) gets rebuilt in it.
> Do not invent another look, and do not drift back to the flat browser look or to heavy glow. If you think something
> should change, show the creator first.
>
> **Preferred water motion, 2026-12-14** — use Astra's Water Study on the **right** of the
> [animated desert comparison](vfx/monsoon-water-study.webp). See [Water motion](#water-motion) below.
> Original style benchmark: `godot/vfx/slash_demo.tscn` run with `-- --looks=M,M --bgs=,desert` (DRLa's Monsoon Reap, look `"M"`).
> Frames: [the peak, on night and desert](vfx/approved-style-monsoon.webp) and
> [the beats from landing to gone](vfx/approved-style-monsoon-beats.webp).

## The approved Godot style: Luminous Fantasy

The creator named it **Luminous Fantasy**. Careful: it is **not** option C of the style sheet as drawn (that one, also
labelled "Luminous Fantasy" on the sheet, is now called "C. Full glow" in the demo). It is a mix of F and C, named after
C because the creator loved the name. It sits between two looks from the creator's style sheet: **F. Hybrid** (a painterly base with a subtle glow) and
**C** (soft glow, translucent water, bloom; "C. Full glow" in the demo). F alone had too little glow; C alone had far too much and
washed out on bright stages. The mix keeps F's painted body and strong darks and borrows a measured amount of C's light.

### In one sentence

Effects are opaque painted gouache shapes with real material moving inside them, wrapped in a soft glow that stays the
element's colour on any background, shedding particles that behave like the material (water drops, embers, dust).

### The recipe (copy it from `godot/vfx/`, do not re-invent it)

| Ingredient | How | Where in the prototype |
|------------|-----|------------------------|
| **Painted body** | A brush-stroke texture laid along the effect's path: broad bristle bands (not hairs) with pointed ends, finger-like edges, dry-brush gaps. Five tones of the element, darkest underneath, lightest on the lit edge. Mostly opaque (`opacity` about 0.94). | `slash.gdshader`, `brush_kit.gd` `stroke()` |
| **Material moving inside** | Soft noise sliding along the stroke the way the effect travels (`flow` 1.0), nudging the tone bands, plus thin glints that stream along it on the lit half. Water flows; fire would lick upward; wind would streak. | `slash.gdshader` `flow`, `noise_tex` |
| **Half-soft tone bands** | Band borders halfway between hard paint and smooth gradient (`soft` about 0.45): hard enough to read as painted, soft enough to read as material. | `slash.gdshader` `soft` |
| **Faint inner rim** | A light rim on the inner edge (`edge_line` about 0.3). Never a neon outline. | `slash.gdshader` `edge_line` |
| **Soft glow, under the paint** | A wide soft band of the element's colour behind the body (`strength` about 0.6, `spread` about 2.2). It partly **covers** (`cover` about 0.45) instead of only adding light, so on a bright stage it tints blue (or red, green...) rather than washing to white. | `slash_glow.gdshader` |
| **Material particles** | Many small soft blots with ragged edges (the droplet texture), slowed by air drag, changing colour over their life (water: foam white, light blue, deep blue, thinning out). Thrown from the travelling front, burst where the effect lands, and **shed as it breaks up**. | `slash_demo.gd` `_watery()`, `brush_kit.gd` `droplet()` |
| **Mist / dust puff** | A few big faint puffs where it lands (alpha about 0.14). | `slash_demo.gd` `mist` |
| **A few twinkles** | Sparse (about 9 on a big move), short-lived. Seasoning, never confetti. | `slash_demo.gd` `stars` |
| **Ground contact** | A faint shadow pool under effects that touch the ground, there only while the effect is. | `slash_demo.gd` `_Ground` |

### Water motion

The creator preferred the right-hand study for DRLa's Monsoon Reap. Keep Opus's M silhouette at peak,
five water tones, opacity, glow and timing. The study refines how the water lands and disperses.
Run the standalone comparison from the repository root with Godot 4.7 on your PATH.

```sh
godot --path godot --resolution 1600x900 --fixed-fps 60 res://vfx/compare.tscn -- --bgs=desert,desert
```

`godot/vfx/compare.gd` extends the original demo. The left panel uses M. The right panel adds
directional spray, the `Stream` droplet trails and `current.gdshader` for breakup. The stage argument
matches the desert crop on both sides. Without it the left panel uses night. Space replays the slash.

- **Impact** — concentrate the splash at the point of contact. Throw a narrow fan up and along the
  sweep. Keep mist faint so the first few frames read as spray rather than round puffs.
- **Travel** — use smaller droplets of varied sizes. Stretch the fast ones along their trajectories,
  shorten their trails as drag slows them, then let gravity pull the beads down.
- **Breakup** — after the peak, move two scales of noise along the stroke to vary its width and erosion.
  Let the sheet split into uneven flowing ribbons with pale foam along the breaks. Keep enough connected
  paint to avoid a speckled dissolve. Shed droplets from the separating currents.
- **Production check** — the creator spotted lingering blue arc fragments at the end of the study.
  Leave the prototype alone. In battle, check the last frames before reset on both desert and night.
  At the end of the move the body, glow, ground shadow and particles must all be gone, even on repeat casts.

### The beats (every effect)

1. **Lands** (0 to 0.05 s): a contact splash and mist where it starts.
2. **Travels** (about 0.35 s, fast out, easing into the peak): the body draws along its path, its front foamy, throwing
   particles off the front.
3. **Peak** (held about 0.15 s): the full shape, the glow at its strongest. Damage numbers land here.
4. **Breaks up** (about 0.75 s): tail and edges first; what is left becomes slivers that fly off and shrink while the
   body sheds particles. **Never just fade the whole shape out.**
5. **Gone**: the last particles fall and thin out; the glow and the ground pool go with the body.

Scale the beats with the move: basics short and small, skills bigger, ultimates the biggest with the most particles.

### Rules

- **Read first, on every stage.** Check each effect on a dark background **and** on a bright painted stage (desert,
  meadow). If it washes out or turns white on the bright one, lower the glow or raise `cover`; never fix it with more white.
- **Glow is seasoning.** Visible, never flooding. If the body turns translucent or the bloom hides the shape, it has
  drifted toward C: pull it back.
- **The paint stays opaque and keeps its darks.** If it turns flat and shiny with no dark underside, it has drifted
  toward generic particle VFX: pull it back.
- **Particles behave like the material** (water drops, embers, dust, leaves): soft and ragged, never hard geometric
  cut-outs. The first prototype's crystal-like drops were rejected for this.
- **Each element owns its palette** (five tones plus a glow colour). The browser kits' element palettes below are the
  starting point; water is the reference:

| Water (DRLa), Luminous Fantasy | Deep | Body | Mid | Crest | Foam | Glow |
|--------------------------|------|------|-----|-------|------|------|
| | `#1d3164` | `#2c6cc0` | `#4a92d8` | `#a3d8f0` | `#eaf7f8` | `#4a8fff` |

- **Characters keep their own ideas.** The per-character sections below (what each move shows: Jello's rats, Soloko's
  coins, Godking's scythe...) still say *what* to show. Luminous Fantasy decides *how it is rendered*.
- **Brush textures:** the prototype's are placeholders painted in code (`brush_kit.gd`). Hand-painted stroke sheets
  (strokes, drops, foam dabs on a plain background) are welcome and replace them without changing the recipe.

### What overrules what

For Godot, this section overrules anything below that conflicts with it, in particular the old rules "never use blur,
transparency fades or random noise", "draw frame by frame on twos" and the absence of glow. Those described the
browser's hand-drawn kits (`data/fx-*.js`), which stay as they are in the browser game. The sound, hit-stop and
per-character content rules below still apply in Godot.

### Still to polish (agreed direction, not done yet)

- Hand-painted brush textures instead of the code-made placeholders.
- Timing tuned with the creator watching it play, and hit-stop on the impact.
- A shared Godot VFX module (`godot/vfx/`) that every kit builds on: path strokes (arcs, lines, bursts), the glow, the
  particle presets per material; then each character's moves built from them and wired to the battle.

---

# The browser kits (reference for content, sound and choreography)

The browser game's look: painterly cel-shaded (moving gouache). DRLa's kit (`data/fx-drla.js`, drawn by
`tools/fx-art/drla.js`) was its reference. The format and the brush settings are in docs/VFX_FORMAT.md (sections 3 and 14).
In Godot, render all of this in the Luminous Fantasy style above.

## The look in one sentence

Effects feel like moving gouache illustrations from a fantasy storybook. They match the hand-drawn cards, the UI and the painted
battlefields, but stay more saturated and stronger in value than the backgrounds, so they always read first.

## Rules

**Drawing (the animation)**
- Draw frame by frame as poses with `ease: "step"`: on twos (12 drawings a second), on ones (24) for the fastest moments (a thrown needle).
- Every drawing has a different silhouette: anticipation, a strong peak, then break-up into slivers and drops until nothing is left.
  Never just fade out.
- Three tones per element: a dark underside with spikes (`shadow`), the body (`base`), and a pale crest with "fingers" (`highlight`).
  Light comes from above: lighter on top, darker underneath.
- Strong, readable silhouettes first. The painterly treatment lives in the edges and inside the shapes, never in the overall outline.
- Combat motion (lunge, recoil, shake) sells the hit; damage timing comes from the `impact` / `number` markers.

**Painting (the gouache pass)**
- Every drawn layer gets a brush (`shape.brush`): `gouache` for big shapes (crests, waves, swirls), `dry` for fast thrusts and
  geysers, `wash` for ground splashes, and a fine gouache brush (size 2.5 to 3, low edge and bites) for symbols that must stay crisp
  (eyes, reticles, runes).
- Impact stars and shockwave rings are painted drawings too, never the geometric flash shapes. No flat "tint" flash on a card.
  A field-wide mood tint (a darkening sky) is fine.
- Never use blur, transparency fades or random noise for the painted feel. It must come from the shape of the brushwork:
  brush-shaped edges, bristle bites, streaks that follow the form, dry-brush gaps.

**Colour**
- Natural pigments, not screen colours: mix toward warm paper white and toward deep indigo ink, never pure white or black.
- Keep strong values: deep darks under every shape and highlights that keep their hue (a water highlight stays bluish, not
  off-white), so effects never melt into a painted background or the cream cards.
- Each element owns its hue family. Watch elements close to the backgrounds' colours (wind and nature on green meadows):
  push them warmer or cooler than the grass and keep the dark underside.

Water palette (DRLa) as a reference for value range:

| Tone | Colour |
|------|--------|
| Dark underside | `#1f3566`, `#264a86` |
| Body | `#2f73b5` |
| Mid | `#4f93c8` |
| Crest light | `#a9d3e6` |
| Foam / core | `#e3f1f2`, `#eef6f3` |
| Ink (eye, outlines) | `#18294d` |

## Generic effects (status, healing, defeat, default hits)

The moments every character shares are painted the same way, in `data/fx-common.js` (drawn by `tools/fx-art/common.js`, editable
in the VFX Studio as "Status: …", "Default hit: …" and "Defeat: …"). `FG.FX_GENERIC` says which effect the battle plays for each
moment (the old code-drawn presets of `data/vfx-data.js` are retired).

| Moment | Effect | Look |
|--------|--------|------|
| Buff gained | `statusBuff` | gold chevrons spring up the card and split apart, an upward gust, a glint; the card hops |
| Debuff gained | `statusDebuff` | plum chevrons press down, melt into drips, leave an ink stain; the card sags |
| Heal | `statusHeal` | green crosses drift up swaying like leaves, motes, a ground ring; the card lifts |
| Braced / Unyielding | `statusBrace` | a golden heater shield slams on, a glint runs across, it breaks into shards |
| Cheer (Fired Up, Baton Pass …) | `statusCheer` | emphasis strokes and spinning stars burst out; the card bounces |
| Buffs extended | `statusEncore` | three twinkles |
| Element weakness implanted | `statusWeakness` | the card cracks open, shards fly; recoloured with the element's paint |
| Covered | `statusCover` | a jade shield arc snaps over the card (the tether to the protector is painted the same way) |
| Enemy defeated | `statusVanish` | painted smoke puffs billow up and come apart, ash rises |
| Hit without its own effect | `hitPhysical`, `hitMagic` | crossing slashes / a burst with a ring of crests, in the attack's element (`FG.FX_PAINT`) |
| Weakness hit | `hitWeak` | a golden star behind the number |

Palettes: gold (good, sturdy), plum (bad), green (healing), jade (protection), warm grey (smoke). Every element has a painted
`[main, light, dark]` in `FG.FX_PAINT`; use it for anything element-coloured, never the bright UI element colours.

**Floating text and banners** follow the same idea: words in the display font with a thick ink outline and a hard offset shadow
(no blur), sitting on a brush swash in the kind's pigment (damage vermilion, weakness ochre, heal green, good teal, bad plum,
blocked slate). The ultimate cut-in band and the wave banner use the same brush swash; confetti is torn paper in natural pigments.

## Sound (every kit gets its own)

The sounds match the paintings the way old RPG sounds did (Golden Sun, Mario RPG, Final Fantasy, Tales of): made from instruments
and synth, never recordings. They don't have to be realistic, just "make sense": water bloops, a bell for a magic mark, a taiko for
weight. Sounds live in `data/audio-data.js` (`sfx`, named `<character><Ability><Part>`), are tuned in FloofStudio's Audio tab, and
play from `sound` markers in the effect, which replace the battle's generic swing and hit sounds.

- **Two sounds per ability:** the cast (swing, thrust, wind-up) at the start, and the hit on the `impact` marker. Big moves can add more
  on their beats (Monsoon: charge, the sky darkens, the wave rises, the crash).
- **Build every hit from the same parts:** a *crack* (a very short bright noise, `highpass` around 4 to 6 kHz), a *body* (taiko,
  timpani or tom: the weight; lower = heavier), the element's *texture* (water: a falling `bandpass` splash plus `bubbles`), and a
  *tail* (spray, rain, ringing bells). Leave the body out of light moves and add an orchestra hit, brass and a crash to ultimates.
- **One key per character,** so the kit sounds like one voice: DRLa is D minor (D F A C, MIDI 50 / 53 / 57 / 62 / 65 / 69 …).
  Chords, harp glissandos and brass stabs use those notes.
- **Weight scales with the move:** basic < skill < ultimate in length, low end and loudness. Ultimates `duck` the music
  (about 1 s) and skills with a big impact a little (0.5 s). Repeated hits get `vary` (0.5 to 1 semitone) so they never sound identical.
- **Hit-stop on every impact:** 40 to 50 ms for basics and quick follow-ups, 70 for skills, 90 for ultimates.
- **Wind-ups stay quieter than their hit,** so the impact stands out (Monsoon's charge is about half its crash).
- **Loudness:** check it in FloofStudio, or with `FG.audio.renderSfx(name)` (its loudest 100 ms against `impactMed`): a basic hit
  about as loud as a generic medium hit (`impactMed` plus its element layer), a skill a bit louder, an ultimate about twice. Swings and whooshes stay soft (like `swingPhys`).

**Generic hits** (enemies, and any move without its own hit sound): a core sized by the hit (`impactLight` / `impactMed` /
`impactHeavy`, from damage against the target's max HP, one size up on a weakness), the element's layer (`elWater`, `elFire`, `elEarth`,
`elWind`, `elThunder`, `elLight`, `elDark`, `elCosmic`), `weakCrack` on a weakness hit and `shieldHit` when a Shield takes it all. All
synth: a click (the attack), a `thump` (the punch), driven noise (the crunch), then the element's texture. No instruments or chime
runs in hits: players heard those as jingle bells.

Building blocks (see the top of `data/audio-data.js`): `thump` is the punch of an impact (a sine that drops fast, like a kick drum);
`crackle` scatters tiny ticks (fire, debris, sparks); any layer can take `drive` (0 to 1) for grit; `note` plays any music instrument (taiko, timpani, gong, orchestra hit, choir,
glockenspiel, brass, strings, harp …) as a single note, a chord, or a run with `gap`; `fm` makes bells and metallic "tinks";
`bubbles` makes water bloops; `noise` makes cracks, splashes, whooshes (`attack`) and gurgles or rumbles (`lfo`).

## Jello (Light, rats)

`data/fx-jello.js`, drawn by `tools/fx-art/jello.js`. Rats are drawn from the side (piling on, flung away) and from above (running across
the field, `anchor.from: "caster"` with `aim`), in a warm brown with pink ears, tails and feet and ink eyes; ragdolls get X eyes.
The rat explosion is the kit's payoff and is played for the number of rats (`jelloRatBoom`, played with `count`): the rats pile onto
the enemy, the pile swells and trembles with a glow behind it, then a golden starburst, a fire cloud with a redder underside, a smoke
mushroom, a shockwave, every rat flung out spinning until it goes "poof", cheese crumbs and sparks. More rats: a bigger blast, BOOM
lines (3+), a second shockwave (5), a bigger boom sound and a longer hit-stop; a chain of explosions climbs in pitch, and a gold
"Rats ×n!" stamp lands on the card. Sounds are in F major: slide whistles, squeaks, taiko, glockenspiel; the 5-rat boom adds an
orchestra hit, brass and a gong.

## Oarebt (Light, cheerleader mouse)

`data/fx-oarebt.js`, drawn by `tools/fx-art/oarebt.js`. Her pigments: Light gold, the red of her hair (pom-poms, megaphone, baton caps),
candy pink, cream and the black of her hoodie; a key's first letter picks the palette (`G`, `R`, `P`, `C`, `K`). Twinkles are long
four-point stars with a short turned one behind. Sparkle Squeak: squeak marks, three twinkles zip over, a starry pop that breaks into
four little twinkles. Baton Pass: she twirls the baton, lobs it spinning over to the ally, who catches it; red chevrons race across their
card. Pep Talk: a megaphone shout, pom-poms shake beside the ally, then a red (ATK) and a gold (MATK) arrow spring up. Rallying Cheer: a huge
megaphone shout, streamers, a firework over every ally, pom-poms up, confetti. Her ally moves are tagged `allies` (cast on her own side)
and `covers-status` (their painted pop replaces the generic buff / cheer pop and sound on those cards). Sounds are in A major: squeaks,
glockenspiel, FM chimes, shakers, a snare roll, claps, brass fanfares and firework crackle.

## Knotanother (Earth, brawler tank)

`data/fx-knot.js`, drawn by `tools/fx-art/knot.js`. He fights with his fists, not magic: his Earth is dust, rock chips kicked up and
ground cracks. Pigments: his tan fur, cream hand wraps, the red of his jacket sleeves, earth brown, dust, and a hot gold for POW stars.
Headbutt: speed lines, a BONK star, dizzy stars circling the enemy. Brawl & Brace: a jab, a jab and a big uppercut (wrapped fists rush up
from below), rocks thrown up, cracks and dust. Counter (passive, `knotCounter`): a "!" over Knot, then a straight punch flies across and
lands with a POW. Cover: he bounds over as a ball of dust, lands with a stomp and throws a crossed-arms X guard in front of the ally.
Nobody Gets Hurt!: he pounds his fists together twice, then slams the ground; a shockwave, dust and rocks roll along the whole row.
Sounds are in E minor: whooshes, tom and taiko thumps, cracks, rubble, a cartoon bonk with dizzy glockenspiel, low brass.

## Mlem (Cosmic, hacker fennec)

`data/fx-mlem.js`, drawn by `tools/fx-art/mlem.js`. A saboteur running on energy drinks: everything he does glitches. Pigments: cosmic
violet, the white of his energy-drink can, brass for the padlock, ink, plus a flat cyan and a flat magenta used only for "RGB echoes"
(keys starting `Xc` / `Xm` draw a shape's offset ghosts). Scratch.exe: three claw marks rip across with cyan/magenta echoes and pixel blocks
breaking off. Zero-Day: a terminal prompt blinks at Mlem, a "</>" bracket flies over, a padlock appears on the enemy, glitches, pops open
and shatters into pixels. Littering: a white can is lobbed over, BONKs off the enemy's head, bounces away and drips. Matrix Breach: the
field darkens, painted 1s and 0s rain on every enemy, glitch tears slide across the cards, then a cosmic burst and a starfield of pixels.
Sounds are in B minor: square-wave blips, modem chirps, bit-crushed glitches, FM "data" bells and a tin can.

## Soloko (Thunder, mafia boss tank)

`data/fx-soloko.js`, drawn by `tools/fx-art/soloko.js`. A gambler who loves money: his Thunder is bling and static (little yellow
crackles off the gold), not sorcery. Pigments: gold, casino red, felt green, chip white, bat wood, thunder yellow, his plum, ink.
Batter Up: a wooden bat swings in an arc and cracks into a gold-and-yellow star. Gold Chain Lariat: a fat gold chain whirls overhead and
clotheslines the enemy, bling twinkles after. Chip In (tagged `allies`): red, green and black chips are lobbed to every ally and stack up,
then the generic blue Shield pops up on each. Roulette Spin: a tilted roulette wheel over the enemy spins fast and slows, the ball
settles, then a fat bolt strikes from the wheel and knocks coins loose. Jackpot (his [Lucky Seven] payout, a passive cast): a hard white
*snap* star and ring by his raised hand with a quick flash, then 56 gold coins rain over the whole enemy board (`group` anchor), each
computed with real bounces (it lands on the cards' lower half, bounces twice, lies down and fades), drawn on 24 fps for snap; a gold
burst on every enemy when the first coins land. Sounds are in G major: a wooden bat crack, a jangling chain, clay chip clacks, roulette ball ticks slowing down,
a finger snap, a long cascade of coin clinks and a brass fanfare.

Paralyzed is anyone's debuff, so its effect is generic (`statusParalyze` in `tools/fx-art/common.js`, `FG.FX_GENERIC.paralyze`): bold
yellow static zigzags crackle around the card while it jitters, with its own `statusParalyze` crackle sound. It plays when the debuff
lands and again when a paralyzed unit loses its turn.

A Shield (anyone's) is also generic: `statusShield`, Knot's Brace shield drawn in blue (`PAL.azure`) that settles into the card instead of
breaking. Shields are a state of their own, not a buff: they take no buff slot, are never pushed out, and show only on the HP bar.

## Godking (Dark, wraith tank)

`data/fx-godking.js`, drawn by `tools/fx-art/godking.js`. A hollow-crowned wraith who drinks souls: blood red and true black only
(no pale soul white, no purple, no gold, no blue). Nothing is a literal ghost: his power is spirit energy, drawn as crescent drain
waves (`pulseWave`), broken ripples, black smoke and red sparks. Drain waves always travel from the victim to him. Grave Touch: a
three-finger claw rakes the enemy and a few drain waves float back to him. Black Mantle: a true-black hooded mantle drops over his own
portrait (he retreats under it), a red eye opens in the hood and surges with a ripple and a red flash, a stare wave crosses to the
target and the red anger mark (the Provoke icon's shape) stamps on it, then the mantle lifts. Soul Rend: mist gathers, a black scythe
with a red edge hangs from a grip just above the target, is drawn back slowly (easing out, a held tremble at the top), then whips
through the card in about 0.07 s (easing in) with a woosh smear and speed lines; where it bites, a white-hot flare, a gash, and blood
flung the way the blade went (a fan of streaks with drops on their ends, plus a directional spray); it scales
with the Dread it eats (the cast's `count` is the target's Dread, read before the hit): 0: a thin smear and a gash; 2 to 4: a wider
smear, bigger burst and ripples; 5 to 7 (up to 9 in Gauntlet): the board darkens with a red flash and the longest hit-stop
(90 / 115 / 140 ms). Red crescents rise off the card, and one drain wave per Dread flows back into him. A "Dread ×n!" stamp lands on
the card. Feast of Sorrows: the board goes dark, a black iron crown with red spikes rises over him with call ripples, a red flash, then
rings close in on every enemy and its soul is pulled up a red link into the crown (a stream of red streaks aimed along the way, with a
crescent wave every fourth; `anchor.fromOy` ends the stream at the crown, not his card) while the crown drinks with closing rings; the
field stays dark until the last soul arrives, then a Communion pulse rings out from his card.
Sounds are in C minor: breathy whooshes, a moaning choir, deep taiko and a gong, a wet falling "gulp" when he drinks.

Provoke is anyone's debuff, so its icon is generic (`assets/ui/status-provoke.svg`, the shape of the anger mark 💢).

## Saffra (Fire, golden cheetah mage)

`data/fx-saffra.js`, drawn by `tools/fx-art/saffra.js`. Fire that is always a little magical: ember red, orange and cream flame,
gold for her sparks, grey ash and smoke. Flames are drawn as licking tongues in rows (`flame`, `fireRow`), never as soft glows.
Cinder Flick: a cinder sparks between her fingers, spins across to the target and pops, and Burn's flames lick up the card. Pyre Ward:
a diamond is traced in light on the ally, its eight facets fill with flame-glass around a rune, a glint sweeps across it, then it
breaks into shards and embers circle the card; it draws its own buff, so the generic pop is covered. When the ward is hit
(`saffraWardHit`), a facet flashes on the warded ally and a shard ricochets to the attacker, bursting into a Burn flame. Flare: a
fireball swells on the target and detonates with a shockwave, side bursts, smoke and embers; when the target was already Burning
(played with `count` 1), its flames are first pulled into the fireball. Ashfall hits every enemy (Split below 100 [Pyre], Full
at 100) and scales with the [Pyre] it spends (the cast's `count`): 50 to 74: 3 cinders; 75 to 99: 5 larger ones; 100: 7 of the
largest, with a red flash across the sky. The sky turns smoky amber and ash drifts down, burning cinders streak onto each enemy, each
one explodes (a white-hot core, a fireball tearing apart with rays, a double shockwave, a pale flash over the board, burning debris),
then a pillar of fire erupts on each with a smoke mushroom and embers. Every tier has the same impact time (more cinders simply fall
faster), and a "Pyre ×n!" stamp lands on the card.
Sounds are in A minor: crackles, woofs of ignition, a bright glassy chime for the ward, deep booms for the cinders.

Burn is anyone's debuff, so its tick (`burnTick`, sound `burnCrackle`) is generic: fire bursts from the card's centre and spreads out
over it. Every damage-over-time tick (Burn, Venom) and every turn lost to Paralyzed also flashes the whole card in the debuff's colour
(`FG.vfx.dotFlash`; the colours are in `FG.DOT_FLASH`, data/constants.js: a new DoT gives its tick a vfx id and adds its colour there).

## How to make a new kit

1. Write `tools/fx-art/<character>.js` like `drla.js`: draw each ability with the kit in `tools/fx-art/water-kit.js` (crests, slivers,
   drops, crowns, splats; add element-specific helpers next to it), then run its effects through a gouache pass like `paint()` in
   `drla.js` with the element's palette.
2. Point the abilities' `vfx` (and a passive's `vfx` for follow-ups) at the new ids.
3. Check every effect over a painted battlefield background, not just the default board, and in a real fight.
4. Fine-tune in FloofStudio's VFX Studio (Draw pad, Brush section).
5. Give it its own sounds (the Sound section above): add them to `data/audio-data.js`, put `sound` and `hitstop` markers in the
   generator, and listen to the whole effect in the VFX Studio with sound on.
