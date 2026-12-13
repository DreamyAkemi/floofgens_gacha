## An ally's ultimate gauge, a round badge on the card's corner: a gold ring fills clockwise as the gauge
## charges; when full, the star in the middle lights up and the badge glows. Saffra's Pyre gauge is red.
extends Control
class_name FQUltGauge

var pct := 0.0
var pyre := false
var glow := 0.0
var _pulse: Tween
var star: TextureRect


func _ready() -> void:
	star = FQUi.icon_rect(FQUi.tex("assets/icons/ultimate.svg"), 17)
	star.size = Vector2(17, 17)
	star.position = (size - star.size) / 2
	star.material = FQUi.tint_material({ "grey": 1.0, "brightness": 0.6 })
	add_child(star)
	resized.connect(func(): star.position = (size - star.size) / 2)


func set_pyre(on: bool) -> void:
	pyre = on
	star.texture = FQUi.tex("assets/icons/ultimate-pyre.svg" if on else "assets/icons/ultimate.svg")


func set_value(p: float) -> void:
	var was_full := pct >= 1.0
	pct = clampf(p, 0.0, 1.0)
	var full := pct >= 1.0
	star.material.set_shader_parameter("grey", 0.0 if full else 1.0)
	star.material.set_shader_parameter("brightness", 1.0 if full else 0.6)
	if full and not was_full:
		if _pulse:
			_pulse.kill()
		_pulse = create_tween().set_loops()
		_pulse.tween_method(_set_glow, 0.25, 1.0, 0.55).set_trans(Tween.TRANS_SINE)
		_pulse.tween_method(_set_glow, 1.0, 0.25, 0.55).set_trans(Tween.TRANS_SINE)
	elif not full and _pulse:
		_pulse.kill()
		_pulse = null
		glow = 0.0
	queue_redraw()


func _set_glow(v: float) -> void:
	glow = v
	queue_redraw()


func _draw() -> void:
	var c := size / 2
	var r: float = min(size.x, size.y) / 2
	var fill_col := Color("e0502a") if pyre else FQUi.GOLD
	if glow > 0:
		for i in 4:
			draw_circle(c, r + 2 + i * 2.5 * glow, Color(fill_col, 0.18 * glow))
	draw_circle(Vector2(c.x + 1.5, c.y + 2.5), r + 2, Color(0, 0, 0, 0.35))
	draw_circle(c, r + 2, FQUi.CREAM)
	draw_circle(c, r, FQUi.BROWN_DARK)
	if pct > 0:
		draw_arc(c, r - 2, -PI / 2, -PI / 2 + TAU * pct, 48, fill_col, 4.5, true)
	draw_circle(c, r - 4.5, Color("5b3a20"))
