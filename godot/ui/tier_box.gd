## A rounded box with a coloured rim around a paper fill, for the Gauntlet's perks: the pick cards (.ei-card) and the
## end-of-run chips (.ee-chip). The rim takes the tier's colour, or the Prismatic rainbow; an optional hard drop
## shadow sits below (box-shadow: 0 4px 0 #0003).
extends PanelContainer
class_name FQTierBox

const SHADER := preload("res://ui/tier_rim.gdshader")
const TIER_RIMS := { "bronze": Color("c98a4b"), "silver": Color("aab5c2"), "gold": Color("e0b43a"), "prismatic": Color("d9a7ff") }

var _rim: Control
var _mat: ShaderMaterial
var _shadow: Panel
var _drop := 0.0


## `tier` picks the rim (prismatic: the rainbow); `pad` is the inner margin (left, top, right, bottom).
static func make(tier: String, pad: Vector4, radius := 12.0, width := 3.0, fill_top := Color("fff8e6"), fill_bottom := Color("f1e0bd"), drop := 0.0, rim := Color(0, 0, 0, 0)) -> FQTierBox:
	var b := FQTierBox.new()
	var sb := StyleBoxEmpty.new()
	sb.content_margin_left = pad.x
	sb.content_margin_top = pad.y
	sb.content_margin_right = pad.z
	sb.content_margin_bottom = pad.w
	b.add_theme_stylebox_override("panel", sb)
	if drop > 0:
		b._shadow = Panel.new()
		b._shadow.add_theme_stylebox_override("panel", FQMenu.box(Color(0, 0, 0, 0.2), Color(0, 0, 0, 0), 0, int(radius)))
		b._shadow.show_behind_parent = true
		b._shadow.mouse_filter = Control.MOUSE_FILTER_IGNORE
		b._drop = drop
		b.add_child(b._shadow)
	b._mat = ShaderMaterial.new()
	b._mat.shader = SHADER
	b._mat.set_shader_parameter("radius", radius)
	b._mat.set_shader_parameter("rim_width", width)
	b._mat.set_shader_parameter("rim_color", rim if rim.a > 0 else TIER_RIMS.get(tier, Color("c98a4b")))
	b._mat.set_shader_parameter("rainbow", tier == "prismatic")
	b._mat.set_shader_parameter("fill_top", fill_top)
	b._mat.set_shader_parameter("fill_bottom", fill_bottom)
	b._rim = _Rim.new()
	b._rim.material = b._mat
	b._rim.show_behind_parent = true
	b._rim.mouse_filter = Control.MOUSE_FILTER_IGNORE
	b._rim.set_anchors_preset(Control.PRESET_FULL_RECT)
	b.add_child(b._rim)
	return b


## PanelContainer fits every child to its content rect: keep the rim and shadow on the whole box instead.
func _notification(what: int) -> void:
	if what == NOTIFICATION_SORT_CHILDREN:
		if _rim != null:
			fit_child_in_rect(_rim, Rect2(Vector2.ZERO, size))
		if _shadow != null:
			fit_child_in_rect(_shadow, Rect2(Vector2(0, _drop), size))


class _Rim extends Control:
	func _draw() -> void:
		(material as ShaderMaterial).set_shader_parameter("box_size", size)
		draw_rect(Rect2(Vector2.ZERO, size), Color.WHITE)
