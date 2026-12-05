# VFX art direction: painterly cel-shaded (moving gouache)

The chosen look for every character's combat effects. DRLa's kit (`data/fx-drla.js`, drawn by `tools/fx-art/drla.js`) is the
reference: match it when drawing any new kit. The format and the brush settings are in docs/VFX_FORMAT.md (sections 3 and 14).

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

## How to make a new kit

1. Write `tools/fx-art/<character>.js` like `drla.js`: draw each ability with the kit in `tools/fx-art/water-kit.js` (crests, slivers,
   drops, crowns, splats; add element-specific helpers next to it), then run its effects through a gouache pass like `paint()` in
   `drla.js` with the element's palette.
2. Point the abilities' `vfx` (and a passive's `vfx` for follow-ups) at the new ids.
3. Check every effect over a painted battlefield background, not just the default board, and in a real fight.
4. Fine-tune in FloofStudio's VFX Studio (Draw pad, Brush section).
