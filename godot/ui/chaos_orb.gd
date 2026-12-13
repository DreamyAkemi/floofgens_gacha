## The Chaos Orb (Chaos tier) on its carrier's card, as in the browser (battle.css .chaos-orb): a purple orb with the
## actions left before the Cataclysm, ringed by how cracked it is (weakness hits); red and pulsing at 3 or fewer.
extends Control
class_name FQChaosOrb

var count := 0
var crack := 0.0
var crack_max := 1.0
var danger := false
var _pulse: Tween
var label: Label


func _ready() -> void:
	mouse_filter = Control.MOUSE_FILTER_STOP
	mouse_default_cursor_shape = Control.CURSOR_HELP
	z_index = 6
	label = FQUi.label("", "Display")
	label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	label.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	label.add_theme_color_override("font_color", Color.WHITE)
	label.add_theme_color_override("font_outline_color", Color(0, 0, 0, 0.8))
	label.add_theme_constant_override("outline_size", 4)
	label.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(label)


func show_orb(n: int, c: float, cmax: float) -> void:
	count = n
	crack = c
	crack_max = maxf(1.0, cmax)
	label.text = str(n)
	label.size = size
	label.add_theme_font_size_override("font_size", int(size.x * 0.45))
	pivot_offset = size / 2
	var d := n <= 3
	if d != danger:
		danger = d
		if _pulse:
			_pulse.kill()
			scale = Vector2.ONE
		if danger:
			_pulse = create_tween().set_loops()
			_pulse.tween_property(self, "scale", Vector2(1.12, 1.12), 0.45).set_trans(Tween.TRANS_SINE)
			_pulse.tween_property(self, "scale", Vector2.ONE, 0.45).set_trans(Tween.TRANS_SINE)
	queue_redraw()


## A weakness hit chips it: it shudders.
func shudder() -> void:
	var t := create_tween()
	for x in [-3.0, 3.0, -2.0, 0.0]:
		t.tween_property(self, "rotation", deg_to_rad(x * 2.5), 0.08)


func _draw() -> void:
	var c := size / 2
	var r := size.x / 2
	# glow
	for i in 5:
		draw_circle(c, r + 2 + i * 2.5, Color("ff4d6d" if danger else "b06cff", 0.12 - i * 0.02))
	# the crack ring: light for the cracked share, dark for the rest
	draw_circle(c, r, Color("3a1a55"))
	var share := clampf(crack / crack_max, 0.0, 1.0)
	if share > 0.0:
		draw_arc(c, r - 1.5, -PI / 2, -PI / 2 + TAU * share, 48, Color("f2d8ff"), 3.0, true)
	# the orb: dark rim to a lit top-left
	var inner := r - 3.0
	var base := [Color("45101f"), Color("b0305a"), Color("ffb3c1")] if danger else [Color("2c0f45"), Color("7a3fb0"), Color("d9a6ff")]
	draw_circle(c, inner, base[0])
	draw_circle(c - Vector2(inner, inner) * 0.08, inner * 0.82, base[1])
	draw_circle(c - Vector2(inner, inner) * 0.3, inner * 0.35, Color(base[2], 0.7))
