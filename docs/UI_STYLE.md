# FloofQuest UI art direction

FloofQuest's own gouache illustrations are the primary visual reference for every menu, button, panel, profile, combat screen and UI asset. This direction supersedes earlier concept sheets and outside game references. Refine the same visual language across iterations unless the creator explicitly changes direction.

Aim for the clarity and playfulness of a modern Japanese fantasy RPG painted by a traditional gouache illustrator. The world should feel warm, cheerful and adventurous. The interface should feel made by the same hand that painted the characters and places.

## Approved Godot reference - Brown & Parchment

The creator approved **Mix (M)** on 2026-12-14. Match the actual Godot renders
[desktop](ui/approved-mix-1600x900.png) and [phone](ui/approved-mix-450x800.png).
Run `godot --path godot res://workshop/workshop.tscn`. The top A/B/M selector belongs only to the workshop.

- **A's window and colour.** Use the Ascension card's warm cream-to-parchment gradient and uneven painted perimeter.
  Place the original portrait directly on the light paper. Keep dark brown type and generous breathing room.
- **B's controls.** Preserve the demonstrated button sizes, gently irregular rectangular corners and shallow shadow.
  Use parchment (#ECD8AB), ochre for the main action, and the character's element for the active tab and ability header.
  Keep status details expandable. On phones, place identity beside the portrait so ability text is visible immediately.
- **Implementation.** The workshop and roster use [hero_sheet.gd](../godot/ui/hero_sheet.gd). Mix uses surface style 0 and control style 1
  from [mix_materials.gd](../godot/ui/mix_materials.gd). Use FQMenu.panel for windows and FQPainted.control_params for controls. Limit procedural roughness to the edges.
- The creator rejected C's angular frame and A's raised, overly round buttons. The earlier solid brown profile
  background and diagonal corner instructions are superseded. Preserve brown as an accent.

## Structure before screens

Keep decorative detail to less than half the density of the illustrated profile and victory concepts. Omit scenery, floral trim, bubbly shapes and illustrated backdrops inside controls. Use restrained matte paint on functional surfaces and quiet, high-contrast reading fields. Reserve space for full ability text, costs, durations and stat values before ornament. Use shared ability categories and expandable status definitions.

Keep health, energy and status colours consistent across characters. Check for seams and clipping at both widths.

## Painting and composition

- Study the [meadow](../assets/stages/meadow-portrait.webp), [Ascension world map](../assets/ascension/world-map.webp) and [DRLa portrait](../assets/portraits/drla.webp) together. Borrow their brushwork, color relationships and simplified light and shadow.
- Use broad, deliberate strokes, matte opaque paint and subtle texture. Keep texture quiet under text. Paint highlights into the shape. Avoid artificial gradients, glossy bevels and metallic shine.
- Draw personality from silhouettes, spacing, lettering and color. Choose rich, harmonious hues from the illustrations. Keep the main palette warm and use color for gameplay cues.
- Keep everyday controls simple and recognizable. Give a primary action, victory banner or special encounter more expressive shapes and accents. Leave quiet space around the focal point.
- Avoid floral excess, royal gold and gemstone ornament, comic splashes and halftones, generic medieval parchment, sterile application panels and glossy gacha styling.

## Readability and interaction

- Use clear type, strong contrast and a consistent reading order. Keep names, values, costs and active effects legible at phone size. Pair color with a label, symbol or shape for important states.
- Show all ten turns in browser order on desktop and phone, including the current turn. Keep the original element icon prominent in a dedicated column on each ability. Use shared ability category icons across the roster. Preserve each character's distinct resource and effect icons. Keep full card frames and bright living portraits visible during turns and targeting.
- Preserve the original element and role icons, character art, skins, unique effect icons, Ascension world map, Ascension backgrounds and Ascension battle maps unchanged. Use the original files directly in previews and production.

Shared ability type icons, generic buff and debuff icons and frames, SP indicators and ultimate gauges are open to redesign proposals. Keep unique character art and effect icons intact. Show proposals for review before merging.

## Review

Compare the design with the browser game's functionality. Show it in context with real artwork on portrait phones and landscape screens. Check long names, crowded status lists, disabled controls and both light and dark environments. Provide directly viewable screenshots. Get the creator's approval before merging.
