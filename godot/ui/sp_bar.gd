## Skill points: "SP" in gold and a row of painted coins, full or empty. A coin that fills pops in; one
## that is spent dims away.
extends HBoxContainer
class_name FQSpBar

var px := 34.0
var shown := -1.0
var mx := -1.0
var label: Label
var total: Label
var actor := ""
var resource := ""


func _ready() -> void:
	add_theme_constant_override("separation", 4)
	alignment = BoxContainer.ALIGNMENT_CENTER
	mouse_filter = Control.MOUSE_FILTER_PASS
	label = FQUi.label("SP", "HudNumber")
	total = FQUi.label("", "HudNumber")
	for l in [label, total]:
		l.add_theme_constant_override("outline_size", 0)
		l.add_theme_color_override("font_color", FQUi.PAPER)
	add_child(total)
	add_child(label)
	FQInfoPopup.attach(self, func(): return "[b]Skill points · %s / %s[/b]\nSkills spend them; basic attacks give them back." % [FQU.n(shown), FQU.n(mx)])


func show_sp(sp: float, max_sp: float, coin_px := 34.0) -> void:
	if max_sp != mx or coin_px != px:
		px = coin_px
		mx = max_sp
		for c in get_children():
			if c != label and c != total:
				remove_child(c)
				c.queue_free()
		for i in int(max_sp):
			var t := FQUi.icon_rect(FQUi.tex("ui/skillpoint-empty"), px)
			t.pivot_offset = Vector2(px, px) / 2
			add_child(t)
		move_child(total, -1)
		shown = -1.0
	var coins := get_children().filter(func(c): return c != label and c != total)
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
	total.text = " %d / %d" % [sp, max_sp]


func show_actor(unit) -> void:
	actor = ""
	resource = ""
	if unit != null and unit.side == "ally":
		actor = unit.name
		if unit.kit.get("ultimate"):
			resource = "%s  %s/%s" % ["Pyre" if FQB.is_pyre(unit) else "Energy", FQU.n(unit.energy), FQU.n(FQB.ult_cost(unit))]
	queue_redraw()


func _draw() -> void:
	var span := (get_parent_control().size.x - size.x) / 2 - 14
	if span < 20:
		return
	var font := label.get_theme_font("font")
	for left in [true, false]:
		var caption := actor if left else resource
		var point := 25 if left else 21
		while point > 17 and font.get_string_size(caption, HORIZONTAL_ALIGNMENT_LEFT, -1, point).x > span:
			point -= 1
		var start := -span - 10 if left else size.x + 10
		var split := -9.0 if left else size.x + 9.0
		draw_line(Vector2(split, 5), Vector2(split, size.y - 5), Color(FQUi.TRIM, 0.55), 1.3, true)
		if caption.is_empty() or font.get_string_size(caption, HORIZONTAL_ALIGNMENT_LEFT, -1, point).x > span:
			draw_line(Vector2(start, size.y/2), Vector2(start + span, size.y/2), FQUi.TRIM, 1)
		else:
			var baseline := (size.y + font.get_ascent(point) - font.get_descent(point)) / 2
			draw_string(font, Vector2(start, baseline), caption, HORIZONTAL_ALIGNMENT_CENTER, span, point, FQUi.PAPER)
