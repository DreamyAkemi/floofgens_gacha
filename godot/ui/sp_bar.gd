## Skill points: "SP" in gold and a row of painted coins, full or empty. A coin that fills pops in; one
## that is spent dims away.
extends HBoxContainer
class_name FQSpBar

var px := 34.0
var shown := -1.0
var mx := -1.0
var label: Label


func _ready() -> void:
	add_theme_constant_override("separation", 4)
	alignment = BoxContainer.ALIGNMENT_CENTER
	mouse_filter = Control.MOUSE_FILTER_PASS
	label = FQUi.label("SP", "HudNumber")
	label.add_theme_constant_override("outline_size", 7)
	add_child(label)
	FQInfoPopup.attach(self, func(): return "[b]Skill points · %s / %s[/b]\nSkills spend them; basic attacks give them back." % [FQU.n(shown), FQU.n(mx)])


func show_sp(sp: float, max_sp: float, coin_px := 34.0) -> void:
	if max_sp != mx or coin_px != px:
		px = coin_px
		mx = max_sp
		for c in get_children():
			if c != label:
				remove_child(c)
				c.queue_free()
		for i in int(max_sp):
			var t := FQUi.icon_rect(FQUi.tex("ui/skillpoint-empty"), px)
			t.pivot_offset = Vector2(px, px) / 2
			add_child(t)
		shown = -1.0
	var coins := get_children().filter(func(c): return c != label)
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
