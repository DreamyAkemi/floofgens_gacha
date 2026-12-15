## A painted shape holding content, for the Ascension screens (ui/asc_paint.gdshader): a card, a button, a choice, a ware.
## It can act as a button: `pressed` on a tap, a hover look, and a disabled look (faded, no taps).
extends PanelContainer
class_name FQPainted

signal pressed

const SHADER := preload("res://ui/asc_paint.gdshader")

var paint: Control
var mat: ShaderMaterial
var pad := 24.0
var clickable := false
var disabled := false
var normal_params := {}
var hover_params := {}


## Shared Mix control from the approved workshop. Colour changes leave the edge stable.
static func control_params(fill: Color, edge := Color.TRANSPARENT) -> Dictionary:
	return {"c0":fill, "c1":fill, "c2":fill, "radii":Vector4(9,13,9,12),
		"rough":1.35, "grain":0.072, "shadow_alpha":0.2, "shadow_y":3.0,
		"shadow_blur":6.0, "rim_color":edge, "rim_width":1.5}


func recolor(fill: Color) -> void:
	for key in ["c0", "c1", "c2"]:
		mat.set_shader_parameter(key, fill)


## `params` sets the shader (see asc_paint.gdshader); `margins` is the content padding (left, top, right, bottom).
static func make(params: Dictionary, margins: Vector4, p_pad := 24.0) -> FQPainted:
	var p := FQPainted.new()
	p.pad = p_pad
	var sb := StyleBoxEmpty.new()
	sb.content_margin_left = margins.x
	sb.content_margin_top = margins.y
	sb.content_margin_right = margins.z
	sb.content_margin_bottom = margins.w
	p.add_theme_stylebox_override("panel", sb)
	p.mat = ShaderMaterial.new()
	p.mat.shader = SHADER
	# Rebuilds must preserve the painted silhouette. The shader has a fixed
	# default. Callers can pass a stable seed in params for a different cut.
	p.normal_params = params
	p._apply(params)
	p.paint = _Paint.new()
	p.paint.material = p.mat
	p.paint.show_behind_parent = true
	p.paint.mouse_filter = Control.MOUSE_FILTER_IGNORE
	p.add_child(p.paint)
	p.mouse_filter = Control.MOUSE_FILTER_IGNORE
	return p


func _apply(params: Dictionary) -> void:
	for k in params:
		mat.set_shader_parameter(k, params[k])
	mat.set_shader_parameter("pad", pad)


## Makes it a button. `hover` overrides shader parameters while the pointer is over it.
func make_button(hover := {}) -> FQPainted:
	clickable = true
	focus_mode = Control.FOCUS_ALL
	focus_entered.connect(func(): if not disabled: _apply(hover_params))
	focus_exited.connect(func(): _apply(normal_params))
	hover_params = hover
	mouse_filter = Control.MOUSE_FILTER_STOP
	mouse_default_cursor_shape = Control.CURSOR_POINTING_HAND
	mouse_entered.connect(func():
		if not disabled and not hover_params.is_empty():
			_apply(hover_params))
	mouse_exited.connect(func(): _apply(normal_params))
	gui_input.connect(_on_input)
	return self


func set_disabled(on: bool) -> void:
	disabled = on
	focus_mode = Control.FOCUS_NONE if on else Control.FOCUS_ALL
	modulate.a = 0.5 if on else 1.0
	mouse_default_cursor_shape = Control.CURSOR_ARROW if on else Control.CURSOR_POINTING_HAND
	if on:
		_apply(normal_params)


func _on_input(e: InputEvent) -> void:
	if disabled:
		return
	if e.is_action_pressed("ui_accept"):
		accept_event()
		pressed.emit()
	elif e is InputEventMouseButton and e.button_index == MOUSE_BUTTON_LEFT and not e.pressed:
		if Rect2(Vector2.ZERO, size).has_point(e.position):
			accept_event()
			pressed.emit()


## PanelContainer fits children to its content rect: the paint covers the whole shape plus its pad instead.
func _notification(what: int) -> void:
	if what == NOTIFICATION_SORT_CHILDREN and paint != null:
		fit_child_in_rect(paint, Rect2(Vector2(-pad, -pad), size + Vector2(2 * pad, 2 * pad)))


class _Paint extends Control:
	func _draw() -> void:
		(material as ShaderMaterial).set_shader_parameter("rect_size", size)
		draw_rect(Rect2(Vector2.ZERO, size), Color.WHITE)
