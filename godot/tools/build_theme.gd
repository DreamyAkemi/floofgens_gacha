## Builds the shared look of every screen, res://ui/theme.tres: fonts, text styles, panels, chips and buttons.
## Run after changing it:  godot --headless --path . -s res://tools/build_theme.gd
## Colours come from FQUi (the browser game's palette); the screens pick styles by theme type variation
## (a Label with theme_type_variation = "CardName", a PanelContainer with "HudPanel"...).
extends SceneTree

var t := Theme.new()
var display: Font
var display_700: Font
var body: Font
var body_bold: Font
var body_italic: Font


func _init() -> void:
	display = load("res://assets/fonts/AlegreyaSC-800.woff2")
	display_700 = load("res://assets/fonts/AlegreyaSC-700.woff2")
	body = load("res://assets/fonts/Alegreya-400.woff2")
	body_bold = load("res://assets/fonts/Alegreya-700.woff2")
	body_italic = load("res://assets/fonts/Alegreya-400-italic.woff2")
	t.default_font = body
	t.default_font_size = 16

	# ---- text
	t.set_color("font_color", "Label", FQUi.CREAM)
	t.set_color("font_outline_color", "Label", FQUi.OUTLINE)
	label_style("Display", display, 18, FQUi.CREAM, 5)
	label_style("CardName", display, 18, FQUi.INK, 0)
	label_style("CardNameLight", display, 18, Color("ece4f6"), 4)
	label_style("Tiny", display, 11, FQUi.CREAM, 4)
	label_style("HpText", display, 12, Color.WHITE, 4)
	label_style("TagText", display, 10, Color("fff0cf"), 0)
	label_style("PlaqueText", display, 13, FQUi.CREAM, 4)
	label_style("AbilityName", display, 16, FQUi.INK, 0)
	label_style("ChipText", display_700, 12, FQUi.CREAM, 0)
	label_style("HudNumber", display, 26, FQUi.GOLD, 6)
	label_style("HudSmall", display, 10, FQUi.GOLD_LINE, 0)
	label_style("PlateText", display, 20, FQUi.CREAM, 4)
	label_style("RibbonText", display, 17, FQUi.CREAM, 4)
	label_style("PopTitle", display, 19, FQUi.GOLD, 0)
	label_style("PopMeta", body_italic, 14, FQUi.GOLD_LINE, 0)
	label_style("Body", body, 16, FQUi.CREAM, 0)
	label_style("Result", display, 72, Color("ffe27a"), 12)
	label_style("BigNumber", display, 22, Color.WHITE, 6)

	for kind in ["RichTextLabel"]:
		t.set_font("normal_font", kind, body)
		t.set_font("bold_font", kind, body_bold)
		t.set_font("italics_font", kind, body_italic)
		t.set_font("mono_font", kind, display)
		t.set_font_size("normal_font_size", kind, 16)
		t.set_font_size("bold_font_size", kind, 16)
		t.set_font_size("italics_font_size", kind, 16)
		t.set_font_size("mono_font_size", kind, 16)
		t.set_color("default_color", kind, FQUi.CREAM)
		t.set_constant("line_separation", kind, 1)

	# ---- panels
	panel("HudPanel", box(Color(FQUi.HUD_BG, 0.92), FQUi.HUD_EDGE, 3, 12, 8, FQUi.GOLD_LINE))
	panel("LogPanel", box(Color(FQUi.HUD_BG, 0.86), FQUi.HUD_EDGE, 3, 12, 10, FQUi.GOLD_LINE))
	panel("PopPanel", box(Color("2a1a0e", 0.96), FQUi.GOLD_LINE, 2, 10, 14))
	panel("ModalPanel", box(Color(FQUi.PAPER, 1.0), FQUi.BROWN, 3, 14, 20, Color("2a1a0e")))
	var chip := box(FQUi.BROWN_DARK, Color(0, 0, 0, 0), 0, 9, 0)
	chip.content_margin_left = 9
	chip.content_margin_right = 9
	chip.content_margin_top = 0
	chip.content_margin_bottom = 1
	panel("Chip", chip)
	var tag := box(Color("8a2a22"), Color(0, 0, 0, 0), 0, 3, 0)
	tag.content_margin_left = 8
	tag.content_margin_right = 8
	tag.content_margin_top = 1
	tag.content_margin_bottom = 1
	tag.shadow_color = Color(0, 0, 0, 0.35)
	tag.shadow_size = 2
	tag.shadow_offset = Vector2(1, 1)
	panel("Tag", tag)
	var tag_ult: StyleBoxFlat = tag.duplicate()
	tag_ult.bg_color = Color("8a6414")
	panel("TagUltimate", tag_ult)
	var weak := box(FQUi.BROWN_DARK, FQUi.GOLD_LINE, 2, 4, 0)
	weak.border_width_top = 0
	weak.corner_radius_bottom_left = 12
	weak.corner_radius_bottom_right = 12
	weak.content_margin_left = 7
	weak.content_margin_right = 7
	weak.content_margin_top = 3
	weak.content_margin_bottom = 4
	panel("WeakPill", weak)
	var row := box(Color(1, 1, 1, 0.05), Color(0, 0, 0, 0), 0, 6, 0)
	row.content_margin_left = 8
	row.content_margin_right = 8
	row.content_margin_top = 2
	row.content_margin_bottom = 2
	panel("PopRow", row)

	# ---- buttons
	var normal := box(FQUi.BROWN_DARK, FQUi.GOLD_LINE, 2, 8, 0)
	normal.content_margin_left = 18
	normal.content_margin_right = 18
	normal.content_margin_top = 8
	normal.content_margin_bottom = 8
	button_states("Button", normal)
	t.set_font("font", "Button", display)
	t.set_font_size("font_size", "Button", 18)
	var round_box := box(Color(FQUi.INK, 0.9), Color("e2c27a"), 2, 64, 0)
	round_box.shadow_color = Color(0, 0, 0, 0.4)
	round_box.shadow_size = 0
	round_box.shadow_offset = Vector2(0, 2)
	t.set_type_variation("RoundButton", "Button")
	button_states("RoundButton", round_box)
	var on: StyleBoxFlat = round_box.duplicate()
	on.bg_color = Color("7a4f22")
	t.set_stylebox("hover_pressed", "RoundButton", on)
	t.set_stylebox("pressed", "RoundButton", on)

	# ---- scroll bars: a thin gold thread
	var grab := box(Color(FQUi.GOLD_LINE, 0.7), Color(0, 0, 0, 0), 0, 3, 0)
	grab.content_margin_left = 3
	grab.content_margin_right = 3
	var lane := StyleBoxEmpty.new()
	lane.content_margin_left = 3
	lane.content_margin_right = 3
	t.set_stylebox("scroll", "VScrollBar", lane)
	t.set_stylebox("grabber", "VScrollBar", grab)
	t.set_stylebox("grabber_highlight", "VScrollBar", grab)
	t.set_stylebox("grabber_pressed", "VScrollBar", grab)
	t.set_stylebox("panel", "TooltipPanel", box(Color("2a1a0e", 0.96), FQUi.GOLD_LINE, 2, 8, 8))
	t.set_color("font_color", "TooltipLabel", FQUi.CREAM)

	var err := ResourceSaver.save(t, "res://ui/theme.tres")
	print("theme saved: ", error_string(err))
	quit()


func label_style(name: String, font: Font, px: int, color: Color, outline: int) -> void:
	t.set_type_variation(name, "Label")
	t.set_font("font", name, font)
	t.set_font_size("font_size", name, px)
	t.set_color("font_color", name, color)
	t.set_color("font_outline_color", name, FQUi.OUTLINE)
	t.set_constant("outline_size", name, outline)


func panel(name: String, sb: StyleBox) -> void:
	t.set_type_variation(name, "PanelContainer")
	t.set_stylebox("panel", name, sb)


func box(bg: Color, border: Color, width: int, radius: int, margin: int, outer := Color(0, 0, 0, 0)) -> StyleBoxFlat:
	var sb := StyleBoxFlat.new()
	sb.bg_color = bg
	sb.border_color = border
	sb.set_border_width_all(width)
	sb.set_corner_radius_all(radius)
	sb.set_content_margin_all(margin)
	sb.anti_aliasing = true
	if outer.a > 0:   # a hairline gold rim outside the border (the browser's 0 0 0 1px ring), as a crisp shadow
		sb.shadow_color = outer
		sb.shadow_size = 1
	return sb


func button_states(kind: String, normal: StyleBoxFlat) -> void:
	var hover: StyleBoxFlat = normal.duplicate()
	hover.bg_color = normal.bg_color.lightened(0.12)
	var pressed: StyleBoxFlat = normal.duplicate()
	pressed.bg_color = normal.bg_color.darkened(0.15)
	var disabled: StyleBoxFlat = normal.duplicate()
	disabled.bg_color = Color(normal.bg_color, 0.5)
	disabled.border_color = Color(normal.border_color, 0.4)
	t.set_stylebox("normal", kind, normal)
	t.set_stylebox("hover", kind, hover)
	t.set_stylebox("pressed", kind, pressed)
	t.set_stylebox("hover_pressed", kind, pressed)
	t.set_stylebox("disabled", kind, disabled)
	t.set_stylebox("focus", kind, StyleBoxEmpty.new())
	for c in ["font_color", "font_hover_color", "font_pressed_color", "font_focus_color", "font_hover_pressed_color"]:
		t.set_color(c, kind, FQUi.CREAM)
	t.set_color("font_disabled_color", kind, Color(FQUi.CREAM, 0.45))
	t.set_color("icon_normal_color", kind, FQUi.CREAM)
	t.set_color("icon_hover_color", kind, Color("fff3cf"))
	t.set_color("icon_pressed_color", kind, Color("ffd77a"))
	t.set_color("icon_hover_pressed_color", kind, Color("ffd77a"))
