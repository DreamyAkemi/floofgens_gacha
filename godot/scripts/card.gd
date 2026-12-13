# A battle card: the parchment frame, a living portrait (shaders/living.gdshader), the name and an HP bar.
extends Control
class_name FQPreviewCard

signal picked(card)

const W := 200.0
const H := 238.0

var unit_name := ""
var hp := 1000
var max_hp := 1000
var is_enemy := false
var element := Color.WHITE
var home := Vector2.ZERO          # where the card rests (tweens come back here)
var art: TextureRect
var mat: ShaderMaterial
var hp_fill: ColorRect
var hp_text: Label
var ring: Panel                   # the "selected target" ring

func setup(p_name: String, tex: Texture2D, el: Color, p_hp: int, enemy: bool, frame: Texture2D, font: Font, shader: Shader, noise: Texture2D) -> void:
	unit_name = p_name; max_hp = p_hp; hp = p_hp; is_enemy = enemy; element = el
	size = Vector2(W, H)
	pivot_offset = size / 2.0
	mouse_filter = Control.MOUSE_FILTER_STOP

	ring = Panel.new()
	var sb := StyleBoxFlat.new()
	sb.bg_color = Color(0, 0, 0, 0)
	sb.border_color = Color(1.0, 0.85, 0.4, 0.95)
	sb.set_border_width_all(5)
	sb.set_corner_radius_all(14)
	sb.shadow_color = Color(1.0, 0.8, 0.3, 0.6)
	sb.shadow_size = 14
	ring.add_theme_stylebox_override("panel", sb)
	ring.position = Vector2(-8, -8)
	ring.size = size + Vector2(16, 16)
	ring.mouse_filter = Control.MOUSE_FILTER_IGNORE
	ring.visible = false
	add_child(ring)

	var fr := TextureRect.new()
	fr.texture = frame
	fr.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	fr.stretch_mode = TextureRect.STRETCH_SCALE
	fr.size = size
	fr.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(fr)

	var clip := Control.new()   # the art window: the portrait never spills over the frame
	clip.clip_contents = true
	clip.position = Vector2(W * 0.075, H * 0.15)
	clip.size = Vector2(W * 0.85, H * 0.62)
	clip.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(clip)

	art = TextureRect.new()
	art.texture = tex
	art.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	art.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_COVERED
	art.position = Vector2(-clip.size.x * 0.06, -clip.size.y * 0.04)
	art.size = Vector2(clip.size.x * 1.12, clip.size.y * 1.1)
	art.mouse_filter = Control.MOUSE_FILTER_IGNORE
	mat = ShaderMaterial.new()
	mat.shader = shader
	mat.set_shader_parameter("seed", randf() * 20.0)
	mat.set_shader_parameter("noise_tex", noise)
	mat.set_shader_parameter("hit_color", Color(1, 1, 1) if not enemy else Color(0.75, 0.92, 1.0))
	art.material = mat
	clip.add_child(art)

	var nm := Label.new()
	nm.text = p_name
	nm.add_theme_font_override("font", font)
	nm.add_theme_font_size_override("font_size", 19)
	nm.add_theme_color_override("font_color", Color("3b2614"))
	nm.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	nm.position = Vector2(0, H * 0.035)
	nm.size = Vector2(W, 26)
	nm.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(nm)

	var back := ColorRect.new()
	back.color = Color("2a1a0e")
	back.position = Vector2(W * 0.13, H * 0.8)
	back.size = Vector2(W * 0.74, 20)
	back.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(back)
	hp_fill = ColorRect.new()
	hp_fill.color = Color("b8452f") if enemy else Color("3f8a3a")
	hp_fill.position = back.position + Vector2(2, 2)
	hp_fill.size = back.size - Vector2(4, 4)
	hp_fill.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(hp_fill)
	hp_text = Label.new()
	hp_text.add_theme_font_override("font", font)
	hp_text.add_theme_font_size_override("font_size", 14)
	hp_text.add_theme_color_override("font_color", Color.WHITE)
	hp_text.add_theme_color_override("font_outline_color", Color("2a1a0e"))
	hp_text.add_theme_constant_override("outline_size", 5)
	hp_text.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	hp_text.position = back.position + Vector2(0, -1)
	hp_text.size = back.size
	hp_text.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(hp_text)
	_show_hp()

func _gui_input(e: InputEvent) -> void:
	if e is InputEventMouseButton and e.pressed and e.button_index == MOUSE_BUTTON_LEFT:
		picked.emit(self)
	elif e is InputEventScreenTouch and e.pressed:
		picked.emit(self)

func alive() -> bool:
	return hp > 0

func _show_hp() -> void:
	var full: float = (size.x * 0.74) - 4.0
	hp_fill.size.x = full * float(hp) / float(max_hp)
	hp_text.text = "%d / %d" % [hp, max_hp]

func set_hp(v: int) -> void:
	hp = clamp(v, 0, max_hp)
	var full: float = (size.x * 0.74) - 4.0
	create_tween().tween_property(hp_fill, "size:x", full * float(hp) / float(max_hp), 0.35).set_trans(Tween.TRANS_CUBIC).set_ease(Tween.EASE_OUT)
	hp_text.text = "%d / %d" % [hp, max_hp]

# Struck: a white flash and wobble in the art, a squash, a shove back.
func take_hit(from_dir: Vector2, strength := 1.0) -> void:
	mat.set_shader_parameter("hit", 1.0)
	var t := create_tween()
	t.tween_method(func(v): mat.set_shader_parameter("hit", v), 1.0, 0.0, 0.4)
	var s := create_tween()
	s.tween_property(self, "scale", Vector2(1.08, 0.9) * scale.y, 0.06)
	s.tween_property(self, "scale", Vector2.ONE * scale.y, 0.35).set_trans(Tween.TRANS_ELASTIC).set_ease(Tween.EASE_OUT)
	var p := create_tween()
	p.tween_property(self, "position", home + from_dir.normalized() * 22.0 * strength, 0.06)
	p.tween_property(self, "position", home, 0.4).set_trans(Tween.TRANS_ELASTIC).set_ease(Tween.EASE_OUT)

func fall() -> void:
	ring.visible = false
	create_tween().tween_method(func(v): mat.set_shader_parameter("dissolve", v), 0.0, 1.0, 1.2).set_trans(Tween.TRANS_SINE)
	var t := create_tween()
	t.tween_interval(0.5)
	t.tween_property(self, "modulate:a", 0.0, 0.8)

func revive() -> void:
	hp = max_hp
	_show_hp()
	mat.set_shader_parameter("dissolve", 0.0)
	modulate.a = 1.0
