## The building blocks of the menu screens, matching the browser game's style.css / battle.css pieces:
## parchment buttons (.has-button .btn), paper panels with a double brown border (.panel), section rules
## (.setup-section), screen titles (.screen-head), difficulty tags (.diff), round faces and element badges.
## Colours are the browser's CSS variables.
class_name FQMenu

const PAPER := Color("ecd8ab")      # --paper
const PAPER_2 := Color("e2c791")    # --paper-2
const PAPER_3 := Color("d1ae73")    # --paper-3
const INK := Color("3b2614")        # --ink
const BROWN := Color("6d4527")      # --brown
const BROWN_2 := Color("8a5b32")    # --brown-2
const BROWN_DARK := Color("4a2f1a") # --brown-dark
const CREAM := Color("f8ecd2")      # --cream
const GOLD := Color("f2c14e")       # --gold
const MUTED := Color("6b5233")
const DIFF_COLORS := { "easy": Color("3f9a4a"), "medium": Color("e0882a"), "hard": Color("a8323a"), "chaos": Color("7a3fb0") }
const GRADE_COLORS := { "S": Color("c0392b"), "A": Color("c9742a"), "B": Color("2f6b3a"), "C": Color("3b6fb0"), "D": Color("6b5233") }

static var _fonts := {}


static func font(kind: String) -> Font:
	if not _fonts.has(kind):
		_fonts[kind] = load({ "display": "res://assets/fonts/AlegreyaSC-800.woff2", "display700": "res://assets/fonts/AlegreyaSC-700.woff2",
			"body": "res://assets/fonts/Alegreya-400.woff2", "bold": "res://assets/fonts/Alegreya-700.woff2",
			"italic": "res://assets/fonts/Alegreya-400-italic.woff2" }[kind])
	return _fonts[kind]


## A plain label: font kind, size, colour; no outline unless asked.
static func text(t: String, kind: String, px: int, color: Color, wrap := false) -> Label:
	var l := Label.new()
	l.text = t
	l.add_theme_font_override("font", font(kind))
	l.add_theme_font_size_override("font_size", px)
	l.add_theme_color_override("font_color", color)
	l.add_theme_constant_override("outline_size", 0)
	l.mouse_filter = Control.MOUSE_FILTER_IGNORE
	if wrap:
		l.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	return l


## Rich text in the body font (bold, italic and colour tags), for descriptions.
static func rich(bb: String, px: int, color := INK) -> RichTextLabel:
	var r := RichTextLabel.new()
	r.bbcode_enabled = true
	r.fit_content = true
	r.scroll_active = false
	r.text = bb
	r.add_theme_font_override("normal_font", font("body"))
	r.add_theme_font_override("bold_font", font("bold"))
	r.add_theme_font_override("italics_font", font("italic"))
	for k in ["normal_font_size", "bold_font_size", "italics_font_size"]:
		r.add_theme_font_size_override(k, px)
	r.add_theme_color_override("default_color", color)
	r.mouse_filter = Control.MOUSE_FILTER_PASS
	return r


## A flat box: fill, border colour and width, corner radius, inner padding, hard drop shadow.
static func box(fill: Color, edge: Color, width := 2, radius := 3, pad := 0.0, shadow := Vector2.ZERO, shadow_color := Color(0, 0, 0, 0.25)) -> StyleBoxFlat:
	var sb := StyleBoxFlat.new()
	sb.bg_color = fill
	sb.border_color = edge
	sb.set_border_width_all(width)
	sb.set_corner_radius_all(radius)
	sb.set_content_margin_all(pad)
	sb.anti_aliasing = radius > 0
	if shadow != Vector2.ZERO:
		sb.shadow_color = shadow_color
		sb.shadow_size = 1
		sb.shadow_offset = shadow
	return sb


## The paper panel (.panel / .setup-wrap): paper, a 3 px double brown-2 border, a hard 5x6 shadow.
static func panel(pad_x := 26.0, pad_top := 20.0, pad_bottom := 26.0) -> PanelContainer:
	var p := PanelContainer.new()
	var sb := DoubleBorder.new()
	sb.content_margin_left = pad_x
	sb.content_margin_right = pad_x
	sb.content_margin_top = pad_top
	sb.content_margin_bottom = pad_bottom
	p.add_theme_stylebox_override("panel", sb)
	return p


## A small box on a panel (.bf-box / .bf-foe): paper-2, 2 px brown-2 border, rounded 4, hard shadow.
static func inset(pad := Vector4(14, 10, 14, 10)) -> PanelContainer:
	var p := PanelContainer.new()
	var sb := box(PAPER_2, BROWN_2, 2, 4, 0, Vector2(2, 3), Color(0, 0, 0, 0.19))
	sb.content_margin_left = pad.x
	sb.content_margin_top = pad.y
	sb.content_margin_right = pad.z
	sb.content_margin_bottom = pad.w
	p.add_theme_stylebox_override("panel", sb)
	return p


## A section label with a rule under it (.setup-section / .wave-title).
static func section(t: String, px := 14) -> Control:
	var v := VBoxContainer.new()
	v.add_theme_constant_override("separation", 2)
	var l := text(t.to_upper() if px <= 14 else t, "display700", px, BROWN)
	l.add_theme_constant_override("outline_size", 0)
	v.add_child(l)
	var rule := ColorRect.new()
	rule.color = BROWN_2
	rule.custom_minimum_size.y = 1
	v.add_child(rule)
	return v


## The difficulty tag (.diff): white text on the difficulty's colour.
static func diff_tag(d: String, px := 13) -> Label:
	var l := text(d, "bold", px, Color.WHITE)
	var sb := box(DIFF_COLORS.get(d.to_lower(), MUTED), Color(0, 0, 0, 0.33), 1, 9)
	sb.content_margin_left = 9
	sb.content_margin_right = 9
	l.add_theme_stylebox_override("normal", sb)
	l.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	l.size_flags_horizontal = Control.SIZE_SHRINK_BEGIN
	return l


## A tilted grade stamp in its colour (.score-grade).
static func grade_stamp(g: String, px := 15, fill := Color("f5ecd4")) -> Label:
	var c: Color = GRADE_COLORS.get(g, MUTED)
	var l := text(g, "display", px, c)
	var sb := box(fill, c, 2, 5)
	sb.content_margin_left = 7
	sb.content_margin_right = 7
	l.add_theme_stylebox_override("normal", sb)
	l.rotation_degrees = -4
	l.resized.connect(func(): l.pivot_offset = l.size / 2)
	l.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	return l


## A character's face in a circle (portrait cropped to the head), with a ring.
## `bg` must be opaque: the disc is the clipping mask, so its alpha would fade the portrait too.
static func face(art: Texture2D, d: float, ring: Color, ring_w := 2, bg := Color("c5a873"), focus_y := 0.2) -> Control:
	var disc := Panel.new()
	disc.custom_minimum_size = Vector2(d, d)
	disc.add_theme_stylebox_override("panel", box(bg, Color(0, 0, 0, 0), 0, int(d)))
	disc.clip_children = CanvasItem.CLIP_CHILDREN_AND_DRAW
	disc.mouse_filter = Control.MOUSE_FILTER_IGNORE
	var img := TextureRect.new()
	img.texture = art
	img.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	img.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_COVERED
	img.set_anchors_preset(Control.PRESET_FULL_RECT)
	img.anchor_bottom = 1.0 + focus_y * 2
	img.mouse_filter = Control.MOUSE_FILTER_IGNORE
	disc.add_child(img)
	var r := Panel.new()
	var rb := box(Color(0, 0, 0, 0), ring, ring_w, int(d))
	rb.draw_center = false
	r.add_theme_stylebox_override("panel", rb)
	r.set_anchors_preset(Control.PRESET_FULL_RECT)
	r.mouse_filter = Control.MOUSE_FILTER_IGNORE
	disc.add_child(r)
	return disc


## An element icon on a dark round badge (.bf-weak i / .chip-meta).
static func element_badge(el, d: float) -> Control:
	var p := PanelContainer.new()
	var sb := box(BROWN_DARK, Color(0, 0, 0, 0), 0, int(d))
	sb.set_content_margin_all(maxf(2, d * 0.14))
	p.add_theme_stylebox_override("panel", sb)
	p.custom_minimum_size = Vector2(d, d)
	p.add_child(FQUi.icon_rect(FQUi.element_icon(el), d - 2 * sb.content_margin_left))
	p.tooltip_text = str(el)
	p.mouse_filter = Control.MOUSE_FILTER_PASS
	return p


## A parchment button (button.webp, painted ends kept, middle stretched): ink small caps. `primary` is the
## browser's warmer, more saturated version; disabled is faded.
static func button(label: String, primary := false, px := 16, height := 40.0) -> Button:
	var b := Button.new()
	b.text = label
	b.focus_mode = Control.FOCUS_NONE
	b.mouse_default_cursor_shape = Control.CURSOR_POINTING_HAND
	for s in ["normal", "hover", "pressed", "disabled", "focus", "hover_pressed"]:
		var e := StyleBoxEmpty.new()
		e.content_margin_left = 26
		e.content_margin_right = 26
		b.add_theme_stylebox_override(s, e)
	b.add_theme_font_override("font", font("display"))
	b.add_theme_font_size_override("font_size", px)
	for c in ["font_color", "font_hover_color", "font_pressed_color", "font_hover_pressed_color", "font_focus_color"]:
		b.add_theme_color_override(c, INK)
	b.add_theme_color_override("font_disabled_color", Color(INK, 0.6))
	b.custom_minimum_size.y = height
	var art := FQPatch.new()
	art.texture = FQUi.tex("ui/button")
	art.set_margins(140, 140)
	art.set_anchors_preset(Control.PRESET_FULL_RECT)
	art.show_behind_parent = true
	var mat := FQUi.tint_material()
	if primary:   # saturate(1.5) sepia(.2)
		mat.set_shader_parameter("saturation", 1.5)
		mat.set_shader_parameter("hue", -0.02)
	art.material = mat
	b.add_child(art)
	var shadow := func(): art.modulate = Color(1.08, 1.08, 1.08) if b.is_hovered() and not b.disabled else Color.WHITE
	b.mouse_entered.connect(shadow)
	b.mouse_exited.connect(shadow)
	b.set_meta("art", art)
	return b


## Turns a parchment button on or off (greyed and faded when off, as .btn:disabled).
static func enable(b: Button, on: bool) -> void:
	b.disabled = not on
	var art: FQPatch = b.get_meta("art")
	art.material.set_shader_parameter("grey", 0.0 if on else 0.6)
	b.modulate.a = 1.0 if on else 0.55


## The title row of a screen (.screen-head): a cream small-caps title with a shadow, and "← Back" on the right.
static func screen_head(title: String, back: Callable, px := 32) -> HBoxContainer:
	var h := HBoxContainer.new()
	h.add_theme_constant_override("separation", 14)
	var t := text(title, "display", px, CREAM)
	t.add_theme_color_override("font_shadow_color", Color(0, 0, 0, 0.9))
	t.add_theme_constant_override("shadow_offset_x", 0)
	t.add_theme_constant_override("shadow_offset_y", 2)
	t.add_theme_constant_override("shadow_outline_size", 4)
	t.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	h.add_child(t)
	var b := button("← Back", false, 14, 38)
	b.pressed.connect(back)
	h.add_child(b)
	return h


## The border of .panel: a 3 px "double" line (two 1 px brown-2 lines with paper between) and a hard shadow.
class DoubleBorder extends StyleBox:
	func _draw(ci: RID, rect: Rect2) -> void:
		RenderingServer.canvas_item_add_rect(ci, Rect2(rect.position + Vector2(5, 6), rect.size), Color(0, 0, 0, 0.4))
		RenderingServer.canvas_item_add_rect(ci, rect, FQMenu.PAPER)
		for inset in [0.0, 2.0]:
			var r := rect.grow(-inset)
			RenderingServer.canvas_item_add_rect(ci, Rect2(r.position, Vector2(r.size.x, 1)), FQMenu.BROWN_2)
			RenderingServer.canvas_item_add_rect(ci, Rect2(r.position + Vector2(0, r.size.y - 1), Vector2(r.size.x, 1)), FQMenu.BROWN_2)
			RenderingServer.canvas_item_add_rect(ci, Rect2(r.position, Vector2(1, r.size.y)), FQMenu.BROWN_2)
			RenderingServer.canvas_item_add_rect(ci, Rect2(r.position + Vector2(r.size.x - 1, 0), Vector2(1, r.size.y)), FQMenu.BROWN_2)
