## The plate across the middle of the board that says whose turn it is and what to do: forest green on
## your turn, parchment while you pick a target, burgundy on the enemy's turn, purple for an ultimate.
## Drawn, not painted: a long plate with pointed ends, a gold rim, a fine inner line and a gem at each end.
extends Control
class_name FQTurnPlate

const COLORS := {
	"turn": Color("34503a"),
	"target": Color("efdcaf"),
	"enemy": Color("6a2c2e"),
	"ult": Color("46306e"),
	"end": Color("4a2f1a"),
}

var kind := "turn"
var fill := COLORS.turn
var label: Label


func _ready() -> void:
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	custom_minimum_size = Vector2(540, 52)
	label = FQUi.label("", "PlateText")
	label.add_theme_font_size_override("font_size", 23)
	label.set_anchors_preset(Control.PRESET_FULL_RECT)
	label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	label.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	label.offset_left = 40
	label.offset_right = -40
	label.clip_text = true
	label.text_overrun_behavior = TextServer.OVERRUN_TRIM_ELLIPSIS
	add_child(label)
	pivot_offset = custom_minimum_size / 2
	resized.connect(func(): pivot_offset = size / 2)


## A new message (and look). Same message: nothing moves; a new one fades in with a small settle.
func say(text: String, new_kind := "turn") -> void:
	if text == label.text and new_kind == kind:
		return
	var changed_kind := new_kind != kind
	kind = new_kind
	label.text = text
	var parchment := kind == "target"
	label.add_theme_color_override("font_color", FQUi.INK if parchment else FQUi.CREAM)
	label.add_theme_constant_override("outline_size", 0 if parchment else 4)
	var t := create_tween().set_parallel(true)
	if changed_kind:
		t.tween_method(_set_fill, fill, COLORS.get(kind, COLORS.turn), 0.25)
	label.modulate.a = 0.0
	t.tween_property(label, "modulate:a", 1.0, 0.2)
	scale = Vector2(0.97, 0.97)
	t.tween_property(self, "scale", Vector2.ONE, 0.3).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)


func _set_fill(c: Color) -> void:
	fill = c
	queue_redraw()


func _shape(r: Rect2, point: float) -> PackedVector2Array:
	var y := r.position.y + r.size.y / 2
	return PackedVector2Array([
		Vector2(r.position.x, y), Vector2(r.position.x + point, r.position.y), Vector2(r.end.x - point, r.position.y),
		Vector2(r.end.x, y), Vector2(r.end.x - point, r.end.y), Vector2(r.position.x + point, r.end.y)])


func _draw() -> void:
	var r := Rect2(Vector2.ZERO, size)
	var p := size.y * 0.42
	var shadow := _shape(Rect2(r.position + Vector2(2, 4), r.size), p)
	draw_colored_polygon(shadow, Color(0, 0, 0, 0.28))
	var outer := _shape(r, p)
	draw_colored_polygon(outer, FQUi.GOLD_LINE)
	var body := _shape(r.grow(-2.5), p - 1.2)
	draw_colored_polygon(body, fill)
	# a soft sheen on the top half
	var sheen := _shape(Rect2(r.position + Vector2(6, 4), Vector2(r.size.x - 12, r.size.y * 0.38)), p * 0.6)
	draw_colored_polygon(sheen, Color(1, 1, 1, 0.06))
	var line := _shape(r.grow(-6.5), p - 3.5)
	line.append(line[0])
	draw_polyline(line, Color(FQUi.GOLD_LINE, 0.55), 1.2, true)
	for x in [p + 10.0, size.x - p - 10.0]:   # the gems
		var c := Vector2(x, size.y / 2)
		var g := PackedVector2Array([c + Vector2(0, -6), c + Vector2(5, 0), c + Vector2(0, 6), c + Vector2(-5, 0)])
		draw_colored_polygon(g, FQUi.GOLD)
		draw_colored_polygon(PackedVector2Array([c + Vector2(0, -3), c + Vector2(2.4, 0), c + Vector2(0, 3), c + Vector2(-2.4, 0)]), Color("fff0b8"))
