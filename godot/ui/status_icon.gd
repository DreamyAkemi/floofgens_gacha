## A buff or debuff on a card's edge. Core effects (a character's named ones) are 26px rounded squares with a
## gold rim; generic ones are 22px circles, green-rimmed when good and red when bad. A stat change carries a
## small up / down arrow; stacking effects show their count. Hover or long press: what it does.
extends Control
class_name FQStatusIcon

var b: Dictionary
var core := false


static func make(entry: Dictionary, is_core: bool) -> FQStatusIcon:
	var s := FQStatusIcon.new()
	s.b = entry
	s.core = is_core
	var px := 26.0 if is_core else 22.0
	s.custom_minimum_size = Vector2(px, px)
	s.size = s.custom_minimum_size
	s.mouse_filter = Control.MOUSE_FILTER_PASS
	var pad := 3.0 if is_core else 2.5
	var icon := FQUi.icon_rect(FQUi.status_tex(entry), px - pad * 2)
	icon.position = Vector2(pad, pad)
	icon.size = Vector2(px - pad * 2, px - pad * 2)
	s.add_child(icon)
	var parts: Array = entry.get("parts", [])
	if parts.size() == 1 and ["statMod", "damageDealt", "summonBoost"].has(parts[0].get("type")):
		var up: bool = float(parts[0].get("value", 0)) > 0
		var ar := FQUi.icon_rect(FQUi.glyph("up" if up else "down"), 10)
		ar.modulate = Color("5ab4ff") if up else Color("ff5a48")
		ar.position = Vector2(px - 6, px - 7)
		ar.size = Vector2(10, 10)
		s.add_child(ar)
	if entry.get("count"):
		var c := FQUi.label("x" + FQU.n(entry.count), "Tiny")
		c.position = Vector2(px - 9, px - 12)
		s.add_child(c)
	FQInfoPopup.attach(s, func(): return "[b]%s[/b]\n%s" % [FQUi._esc(str(entry.get("name", ""))), FQUi.rich(FQText.describe_buff(entry))])
	return s


func _draw() -> void:
	var sb := StyleBoxFlat.new()
	var good := FQU.truthy(b.get("good"))
	if core:
		sb.bg_color = FQUi.BROWN_DARK
		sb.border_color = Color("f2d48a")
		sb.set_corner_radius_all(7)
		sb.shadow_color = Color("f2d48a", 0.45)
		sb.shadow_size = 4
	else:
		sb.bg_color = Color("1f4a2a") if good else Color("5a2420")
		sb.border_color = FQUi.GOOD if good else FQUi.BAD
		sb.set_corner_radius_all(int(size.x))
		sb.shadow_color = Color(0, 0, 0, 0.5)
		sb.shadow_size = 2
		sb.shadow_offset = Vector2(1, 2)
	sb.set_border_width_all(2)
	sb.anti_aliasing = true
	draw_style_box(sb, Rect2(Vector2.ZERO, size))
