## Skill points: "SP" in gold italics and a row of painted coins, full or empty, on a little drawer pulled out
## from behind the turn order panel (the browser's .sp-row). A coin that fills pops in; one that is spent dims away.
extends HBoxContainer
class_name FQSpBar

var px := 34.0
var shown := -1.0
var mx := -1.0
var label: Label


func _ready() -> void:
	add_theme_constant_override("separation", 4)
	resized.connect(queue_redraw)
	alignment = BoxContainer.ALIGNMENT_CENTER
	mouse_filter = Control.MOUSE_FILTER_PASS
	label = FQUi.label("SP", "HudNumber")
	label.add_theme_constant_override("outline_size", 0)
	label.add_theme_color_override("font_shadow_color", Color("3b2614"))
	label.add_theme_constant_override("shadow_offset_x", 0)
	label.add_theme_constant_override("shadow_offset_y", 2)
	var slanted := FontVariation.new()   # the browser's italic 900 "SP"
	slanted.base_font = label.get_theme_font("font")
	slanted.variation_transform = Transform2D(Vector2(1, 0), Vector2(-0.22, 1), Vector2.ZERO)
	slanted.spacing_glyph = 2
	slanted.variation_embolden = 0.9   # weight 900
	label.add_theme_font_override("font", slanted)
	add_child(label)
	var gap := Control.new()   # 10px between "SP" and the coins, 4px between coins
	gap.custom_minimum_size.x = 6
	add_child(gap)
	FQInfoPopup.attach(self, func(): return "[b]Skill points · %s / %s[/b]\nSkills spend them; basic attacks give them back." % [FQU.n(shown), FQU.n(mx)])


## The drawer reaches past the bar's own box: padding around the content, and further down so its foot hides
## behind the turn order panel.
const PAD := { "left": 14.0, "right": 16.0, "top": 3.0, "bottom": 13.0 }


func _draw() -> void:
	var sb := StyleBoxFlat.new()
	sb.bg_color = FQUi.HUD_BG
	sb.border_color = FQUi.HUD_EDGE
	sb.set_border_width_all(3)
	sb.border_width_bottom = 0
	sb.corner_radius_top_left = 12
	sb.corner_radius_top_right = 12
	sb.expand_margin_left = 1
	sb.expand_margin_right = 1
	sb.expand_margin_top = 1
	sb.anti_aliasing = true
	var r := Rect2(Vector2(-PAD.left, -PAD.top), size + Vector2(PAD.left + PAD.right, PAD.top + PAD.bottom))
	# the 1 px gold line around the rim (box-shadow: 0 0 0 1px #d9b97a)
	var line := sb.duplicate()
	line.bg_color = FQUi.GOLD_LINE
	line.border_color = FQUi.GOLD_LINE
	draw_style_box(line, r.grow_individual(1, 1, 1, 0))
	draw_style_box(sb, r)


func show_sp(sp: float, max_sp: float, coin_px := 34.0) -> void:
	if max_sp != mx or coin_px != px:
		px = coin_px
		mx = max_sp
		for c in get_children():
			if c != label and c != gap_node():
				remove_child(c)
				c.queue_free()
		for i in int(max_sp):
			var t := FQUi.icon_rect(FQUi.tex("ui/skillpoint-empty"), px)
			t.pivot_offset = Vector2(px, px) / 2
			add_child(t)
		shown = -1.0
	var coins := get_children().filter(func(c): return c != label and c != gap_node())
	for i in coins.size():
		var full := i < sp
		var was_full := i < shown
		var coin: TextureRect = coins[i]
		coin.texture = FQUi.tex("ui/skillpoint" if full else "ui/skillpoint-empty")
		if shown >= 0 and full and not was_full:
			coin.scale = Vector2(0.5, 0.5)
			create_tween().tween_property(coin, "scale", Vector2.ONE, 0.3).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)
		elif shown >= 0 and was_full and not full:
			coin.modulate = Color(1.6, 1.4, 0.9)
			create_tween().tween_property(coin, "modulate", Color.WHITE, 0.35)
	shown = sp


func gap_node() -> Control:
	return get_child(1)
