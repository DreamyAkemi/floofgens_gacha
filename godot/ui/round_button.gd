## A round corner button with one of the line icons (Auto, Fast, Leave, Log, Options, Sound). Toggles
## (Auto, Fast) light up while on. Hover or long press says what it does.
extends Button
class_name FQRoundButton

var tip := ""


static func make(glyph_name: String, tip_text: String, px := 52.0, toggle := false) -> FQRoundButton:
	var b := FQRoundButton.new()
	b.theme_type_variation = "RoundButton"
	b.icon = FQUi.glyph(glyph_name)
	b.expand_icon = true
	b.icon_alignment = HORIZONTAL_ALIGNMENT_CENTER
	b.custom_minimum_size = Vector2(px, px)
	b.toggle_mode = toggle
	b.focus_mode = Control.FOCUS_NONE
	b.tip = tip_text
	var m := px * 0.22
	for s in ["normal", "hover", "pressed", "hover_pressed", "disabled"]:
		var sb: StyleBoxFlat = b.get_theme_stylebox(s, "RoundButton").duplicate()
		sb.set_content_margin_all(m)
		sb.set_corner_radius_all(int(px))
		b.add_theme_stylebox_override(s, sb)
	FQInfoPopup.attach(b, func(): return b.tip)
	b.pressed.connect(func():
		b.pivot_offset = b.size / 2
		var t := b.create_tween()
		t.tween_property(b, "scale", Vector2(0.9, 0.9), 0.05)
		t.tween_property(b, "scale", Vector2.ONE, 0.2).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT))
	return b


func set_glyph(glyph_name: String) -> void:
	icon = FQUi.glyph(glyph_name)
