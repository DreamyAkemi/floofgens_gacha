# FloofQuest UI art direction

FloofQuest's own gouache illustrations are the primary visual reference for every menu, button, panel, profile, combat screen and UI asset. This direction supersedes earlier concept sheets and outside game references. Refine the same visual language across iterations unless the creator explicitly changes direction.

Aim for the clarity and playfulness of a modern Japanese fantasy RPG painted by a traditional gouache illustrator. The world should feel warm, cheerful and adventurous. The interface should feel made by the same hand that painted the characters and places.

## Art references for new assets

Use the existing portrait and landscape battle paintings for battle scenes and the Ascension story paintings for narrative scenes. Trailhead in `godot/workshop/trail/` is an approved example of the brushwork. For each new location, vary the viewpoint, terrain, landmarks and composition. Changing just the weather, season or surface details repeats the scene. Keep the same location recognizable across its two orientations.

**Approved icon style (2026-12-14).** Use the [painted Trailhead set](../godot/workshop/trail/modes-painted.png) as the reference for future icons. See the [generation prompt](../godot/workshop/trail/prompts.md). Match the unique-effect coin, butterfly, blazing crystal and crossed pistols in their broad painted shadow shapes, visible directional strokes, coloured contours of varying weight and selective highlights. Avoid glossy bevels. Reserve background brush swashes for unique effects. Check silhouettes and contrast at actual display size in both orientations. Preserve existing protected art.

**Approved stat icons (2026-12-15).** Reuse the six transparent mipmapped textures in [ui/stats](../godot/ui/stats/) by lowercase key. HP uses the plain crimson heart, ATK crossed fangs, MATK the violet star paw, DEF the green shell, MDEF blue wings and a cyan crystal, SPD the gold feather. Keep stat symbols separate from damage types. Pair with readable labels and values as in the Characters profile.

**Approved role and subclass sigils (2026-12-15).** Use [the 20 transparent textures](../godot/ui/sigils/) through FQUi.role_sigil for characters and FQUi.SIGILS for role filters. Each 128 px square has filtered mipmaps. In the Characters profile, center the sigil and subclass together above the quieter parent role. Match this two-line hierarchy for element and weakness. Characters without an assignment use the parent. See [the approved assignments](CHARACTER_IDENTITY.md) and its later corrections.

Each family preserves one calligraphic structure in opaque painted ink. Change the remaining strokes within a consistent square footprint. Tank keeps its blue central diamond, Fighter its crimson upper loop and diagonal, Mage its burnt-orange crest, Support its moss-green lower knot and Saboteur its plum upper hook. Compare at 20–24 px. Avoid floating accents or literal objects.

## Approved Godot reference - Brown & Parchment

### Shared implementation

Use the [Trailhead kit](../godot/ui/trailhead/kit.gd) in new approved screens. Instantiate `preload("res://ui/trailhead/kit.gd").new()` once per screen. The [Characters workshop](../godot/workshop/filters.gd) demonstrates filters and the [Field Guide](../godot/workshop/parchment/guide.gd) demonstrates tabs. The screen owns layout and application state.

- Use logical pixels. Rebuild the layout when the viewport changes. Pass a final rectangle to `paper`. Its default treatment places both leaf corners. Set `inner=true` for quiet inset panels and toolbars. Reserve the corner areas for leaves. Only change `leaf_scale` when the available clearance warrants it.
- Use `action` for buttons, `checkbox` for multi-select rows and `toggle` for binary settings. Use `field` then `mount_field` for native search and dropdown controls. Apply `scroll_style` to a ScrollContainer. Allow at least 44 logical pixels of touch height, typically 48, and 12 pixels of toolbar padding. Leave at least 10 pixels between adjacent fields.
- Use `tab_rule`, `underline` and `divider` for horizontal accents. Keep the underline tied to the selected tab. Input feedback changes pigment, pointer and highlights while the bounds remain fixed. Keep the F3 shadow default.
- FQPainted uses the shader's stable default seed. When variation is useful supply a deterministic seed from persistent identity. Never generate a fresh edge on focus, filter or tab changes.
- Keep the eight compressed transparent textures in `godot/ui/trailhead/` together. They include filtered mip levels. Only rebake after an approved art change with `godot --path godot -s res://tools/bake_trailhead.gd` using a graphical renderer. The reference PNG and extraction masks are offline inputs. Runtime controls use the baked textures.

**Trailhead Parchment** — The [approved foundations concept](../godot/workshop/parchment/approved.png) defines the window, inset, tabs, divider and buttons. Let olive leaves grow from opposing corners. Follow the button edge with a short tapered ink stroke. Gold, pointer and a small leaf indicate selection. Leave open paper around text. Use native Grenze and Cormorant Garamond. Match the approved **F3** shadows in the [interactive study](../godot/workshop/parchment.tscn). Use tight ink-brown shadows on buttons and a subtler contact shadow under inset panels. Keep the parchment silhouette stationary during interaction.

**Logo** — Trailhead (2 in `workshop/logos.tscn`, 4 in `workshop/trailhead_logos.tscn`) is the approved design. Preserve its strong lettering contour and quieter painted scarf, leaves and paw. Keep enough contour on illustrated UI accents to read against their surroundings. Production logo integration is pending.

**Characters** — The approved Compendium uses the [guild library](../godot/workshop/guild.png), Field Guide detail panel and **2 Expressive** roster in `workshop/popout.tscn`. Use Grenze for titles and numbers, Cormorant Garamond for reading. Keep the circular framing exclusive to the large portrait. Small transparent portraits rise about 12% above the card and meet the lower parchment edge or phone name strip. Center names, separators and classification pairs on one axis. Preserve browsing, selection, layout, buttons, palette and protected artwork.

**Golden Selection** is the approved menu interaction standard. See `workshop/home.tscn`, key 7. Peer actions share neutral parchment at rest, including Casual Battle. Hover or keyboard focus brings a gold gradient, a small selection arrow, a slight left shift, a brief upper-edge highlight and a subtle icon enlargement. Pressing compresses the artwork. Keep hit areas stationary and restore neutral parchment when selection leaves.

The approved Trailhead title menu is **3, Integrated** (`workshop/home.tscn`, key 3). Keep the flat irregular parchment silhouette, warm fine contour, ivory-to-ochre pigment, restrained contact shadow, local icon wash, tapered divider and soft shade behind the group. Use these details to relate controls to illustrations wherever relevant. Check the composition beyond 16:9 before rollout.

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
- Preserve the original element icons, character art, skins, unique effect icons, Ascension world map, Ascension backgrounds and Ascension battle maps unchanged. Use the original files directly in previews and production. Keep the old role artwork intact as an archive. The creator approved replacing its Godot uses with the sigils above.

Shared ability type icons, generic buff and debuff icons and frames, SP indicators and ultimate gauges are open to redesign proposals. Keep unique character art and effect icons intact. Show proposals for review before merging.

## Review

Compare the design with the browser game's functionality. Show it in context with real artwork on portrait phones and landscape screens. Check long names, crowded status lists, disabled controls and both light and dark environments. Provide directly viewable screenshots. Get the creator's approval before merging.
