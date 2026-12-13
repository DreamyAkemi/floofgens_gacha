## The turn order along the bottom: an "ACTION n" counter, then who acts next, in order, as round
## portraits (the one acting now bigger; enemies rimmed red with their letter; extra turns marked).
## Turns keep their place as the line moves: a turn that passes slides off, the rest glide forward and a new
## one comes in at the end.
extends PanelContainer
class_name FQTimeline

var number: Label
var track: Control
var tokens := {}           # turn key -> token
var px := 40.0
var first_px := 50.0
var gap := 6.0
var state: Dictionary
var _action := -1.0


func _ready() -> void:
	var rule := StyleBoxFlat.new()
	rule.bg_color = Color("442914")
	FQUi.bevel(rule, 10)
	rule.border_width_top = 1
	rule.border_color = Color(FQUi.TRIM, 0.6)
	rule.content_margin_left = 10
	rule.content_margin_right = 8
	rule.content_margin_top = 6
	rule.content_margin_bottom = 6
	add_theme_stylebox_override("panel", rule)
	mouse_filter = Control.MOUSE_FILTER_PASS
	var row := HBoxContainer.new()
	row.add_theme_constant_override("separation", 10)
	row.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(row)
	var act := VBoxContainer.new()
	act.add_theme_constant_override("separation", -4)
	act.alignment = BoxContainer.ALIGNMENT_CENTER
	act.mouse_filter = Control.MOUSE_FILTER_IGNORE
	var small := FQUi.label("ACTION", "HudSmall")
	small.add_theme_color_override("font_color", FQUi.TRIM)
	small.add_theme_font_size_override("font_size", 16)
	small.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	act.add_child(small)
	number = FQUi.label("1", "HudNumber")
	number.add_theme_constant_override("outline_size", 0)
	number.add_theme_font_size_override("font_size", 30)
	number.add_theme_color_override("font_color", FQUi.CREAM)
	number.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	number.pivot_offset = Vector2(20, 16)
	act.add_child(number)
	act.custom_minimum_size.x = 52
	row.add_child(act)
	var sep := ColorRect.new()
	sep.color = Color(FQUi.GOLD_LINE, 0.5)
	sep.custom_minimum_size = Vector2(1, 0)
	sep.mouse_filter = Control.MOUSE_FILTER_IGNORE
	row.add_child(sep)
	track = Control.new()
	track.clip_contents = false
	track.draw.connect(func():
		var center := Vector2.ONE * first_px / 2
		track.draw_arc(center, first_px / 2 + 3, 0, TAU, 64, FQUi.TRIM, 2.0, true)
		var tip := Vector2(first_px + (gap + 15) / 2, first_px / 2)
		track.draw_colored_polygon(PackedVector2Array([tip + Vector2(-4,-7), tip + Vector2(5,0), tip + Vector2(-4,7)]), FQUi.TRIM)
	)

	track.mouse_filter = Control.MOUSE_FILTER_IGNORE
	track.size_flags_horizontal = Control.SIZE_EXPAND | Control.SIZE_SHRINK_CENTER
	row.add_child(track)


func configure(token_px: float, first: float, spacing: float) -> void:
	px = token_px
	first_px = first
	gap = spacing
	for k in tokens:
		tokens[k].queue_free()
	tokens.clear()


func show_order(st: Dictionary, unit_of: Callable) -> void:
	state = st
	var order: Dictionary = FQB.turn_order(st)
	track.custom_minimum_size = Vector2(first_px + 15 + maxi(0, order.list.size() - 1) * (px + gap), first_px)
	if float(order.action) != _action:
		if _action >= 0:
			number.pivot_offset = number.size / 2
			number.scale = Vector2(1.35, 1.35)
			number.modulate = Color("ffe08a")
			var t := create_tween().set_parallel(true)
			t.tween_property(number, "scale", Vector2.ONE, 0.35).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)
			t.tween_property(number, "modulate", Color.WHITE, 0.35)
		_action = float(order.action)
		number.text = FQU.n(order.action)
	var keep := {}
	var x := 0.0
	var i := 0
	for entry in order.list:
		var u = unit_of.call(entry.id)
		if u == null:
			continue
		var first := i == 0
		var sz := first_px if first else px
		var tok: Control = tokens.get(entry.key)
		var fresh := tok == null
		if fresh:
			tok = _token(u, entry)
			track.add_child(tok)
			tok.position = Vector2(x + 40, (first_px - sz) / 2)
			tok.modulate.a = 0.0
		keep[entry.key] = tok
		var target := Vector2(x, (first_px - sz) / 2)
		var tw := tok.create_tween().set_parallel(true).set_trans(Tween.TRANS_CUBIC).set_ease(Tween.EASE_OUT)
		tw.tween_property(tok, "position", target, 0.42)
		tw.tween_property(tok, "size", Vector2(sz, sz), 0.42)
		tw.tween_property(tok, "modulate:a", 1.0, 0.3)
		x += sz + gap + (15 if first else 0)
		i += 1
	for k in tokens:
		if not keep.has(k):
			var old: Control = tokens[k]
			var tw := old.create_tween().set_parallel(true)
			tw.tween_property(old, "position:x", old.position.x - 30, 0.3)
			tw.tween_property(old, "modulate:a", 0.0, 0.25)
			tw.chain().tween_callback(old.queue_free)
	tokens = keep


func _token(u: Dictionary, entry: Dictionary) -> Control:
	var tok := Control.new()
	tok.size = Vector2(px, px)
	tok.mouse_filter = Control.MOUSE_FILTER_PASS
	var disc := Panel.new()
	var sb := StyleBoxFlat.new()
	var enemy: bool = u.side == "enemy"
	sb.bg_color = Color("3a1410") if enemy else Color("6b4a2a")
	sb.set_corner_radius_all(64)
	sb.anti_aliasing = true
	disc.add_theme_stylebox_override("panel", sb)
	disc.clip_children = CanvasItem.CLIP_CHILDREN_AND_DRAW
	disc.set_anchors_preset(Control.PRESET_FULL_RECT)
	disc.mouse_filter = Control.MOUSE_FILTER_IGNORE
	tok.add_child(disc)
	var art := TextureRect.new()
	art.texture = FQUi.art_of(u)
	art.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	art.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_COVERED
	art.anchor_left = -0.3
	art.anchor_right = 1.3
	art.anchor_top = -0.12
	art.anchor_bottom = 1.48
	art.mouse_filter = Control.MOUSE_FILTER_IGNORE
	disc.add_child(art)
	var rim := Panel.new()
	var rb := StyleBoxFlat.new()
	rb.draw_center = false
	rb.border_color = FQUi.BAD if enemy else FQUi.GOLD_LINE
	rb.set_border_width_all(2)
	rb.set_corner_radius_all(64)
	rb.anti_aliasing = true
	rim.add_theme_stylebox_override("panel", rb)
	rim.set_anchors_preset(Control.PRESET_FULL_RECT)
	rim.mouse_filter = Control.MOUSE_FILTER_IGNORE
	tok.add_child(rim)
	if entry.letter != "":
		var l := FQUi.label(entry.letter, "Tiny")
		var badge := StyleBoxFlat.new()
		badge.bg_color = Color("892f20")
		badge.set_corner_radius_all(12)
		l.add_theme_stylebox_override("normal", badge)
		l.add_theme_constant_override("outline_size", 0)
		l.add_theme_font_size_override("font_size", 17)
		l.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
		l.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
		var diam := 21
		l.set_anchors_preset(Control.PRESET_BOTTOM_RIGHT)
		l.offset_left = 3 - diam
		l.offset_top = 3 - diam
		l.offset_right = 3
		l.offset_bottom = 3
		tok.add_child(l)
	if entry.free:
		var star := FQUi.icon_rect(FQUi.tex("assets/icons/ultimate.svg"), 14)
		star.anchor_left = 1.0
		star.anchor_right = 1.0
		star.offset_left = -12
		star.offset_top = -4
		star.offset_right = 2
		star.offset_bottom = 10
		tok.add_child(star)
	var name: String = u.name
	var free: bool = entry.free
	FQInfoPopup.attach(tok, func(): return "[b]%s[/b]%s" % [FQUi._esc(name), "\nAn extra turn." if free else ""])
	return tok
