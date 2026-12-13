## An HP bar in the painted style: the bar picture, darkened, as the empty track; the same picture clipped to
## the HP left (green for allies, shifted red for enemies); a Shield over it in the same shape, tinted blue;
## a pale trail that lingers where HP was just lost, then slides down; the numbers on top.
extends Control
class_name FQHpBar

var enemy := false
var max_hp := 1.0
var hp := 0.0
var shield := 0.0
var fill_clip: Control
var trail_clip: Control
var shield_clip: Control
var text: Label
var _tween: Tween


func setup(is_enemy: bool) -> void:
	enemy = is_enemy
	mouse_filter = Control.MOUSE_FILTER_PASS
	var back := _bar(self, { "brightness": 0.28, "saturation": 0.5 })
	back.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	trail_clip = _clip()
	var trail := _bar(trail_clip, { "grey": 0.85, "brightness": 1.5 })
	trail.modulate = Color(1, 0.95, 0.85, 0.9)
	fill_clip = _clip()
	# enemies: the painted green bar washed grey and dyed red (it keeps its brush strokes)
	_bar(fill_clip, { "grey": 1.0, "brightness": 1.9, "tint": Color(1.0, 0.36, 0.28) } if enemy else {})
	shield_clip = _clip()
	var sh := _bar(shield_clip, { "grey": 1.0, "brightness": 2.0, "tint": Color(0.62, 0.84, 1.0) })
	sh.modulate.a = 0.9
	text = FQUi.label("", "HpText")
	text.add_theme_font_size_override("font_size", 18)
	text.set_anchors_preset(Control.PRESET_FULL_RECT)
	text.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	text.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	add_child(text)
	resized.connect(_layout)
	_layout()


func _clip() -> Control:
	var c := Control.new()
	c.clip_contents = true
	c.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(c)
	return c


func _bar(parent: Control, tint: Dictionary) -> TextureRect:
	var r := TextureRect.new()
	r.texture = FQUi.tex("ui/hp-bar")
	r.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	r.stretch_mode = TextureRect.STRETCH_SCALE
	r.mouse_filter = Control.MOUSE_FILTER_IGNORE
	if not tint.is_empty():
		r.material = FQUi.tint_material(tint)
	parent.add_child(r)
	return r


func _layout() -> void:
	for clip in [fill_clip, trail_clip, shield_clip]:
		clip.size.y = size.y
		clip.get_child(0).size = size
	_draw_now(hp, shield)


func _width(v: float) -> float:
	return size.x * clampf(v / max_hp, 0.0, 1.0)


func _draw_now(h: float, s: float) -> void:
	fill_clip.size.x = _width(h)
	trail_clip.size.x = max(trail_clip.size.x, fill_clip.size.x) if _tween and _tween.is_running() else fill_clip.size.x
	shield_clip.size.x = _width(s)


## Show HP and Shield at once (no motion).
func show_now(h: float, s: float, mx: float) -> void:
	max_hp = max(1.0, mx)
	hp = h
	shield = s
	if _tween:
		_tween.kill()
	_draw_now(h, s)
	trail_clip.size.x = fill_clip.size.x
	_text()


## Move to new values: the bar slides, and lost HP leaves a pale trail that follows a moment later.
func animate_to(h: float, s: float, mx: float) -> void:
	max_hp = max(1.0, mx)
	var lost := h < hp
	hp = h
	shield = s
	_text()
	if _tween:
		_tween.kill()
	_tween = create_tween().set_parallel(true)
	_tween.tween_property(fill_clip, "size:x", _width(h), 0.28).set_trans(Tween.TRANS_CUBIC).set_ease(Tween.EASE_OUT)
	_tween.tween_property(shield_clip, "size:x", _width(s), 0.28).set_trans(Tween.TRANS_CUBIC).set_ease(Tween.EASE_OUT)
	if lost:
		_tween.tween_property(trail_clip, "size:x", _width(h), 0.45).set_delay(0.35).set_trans(Tween.TRANS_SINE)
	else:
		trail_clip.size.x = min(trail_clip.size.x, _width(h))
		_tween.tween_property(trail_clip, "size:x", _width(h), 0.28)


func _text() -> void:
	text.text = ("%s / %s  +%s" % [FQU.n(hp), FQU.n(max_hp), FQU.n(shield)]) if shield > 0 else "%s / %s" % [FQU.n(hp), FQU.n(max_hp)]


func is_animating() -> bool:
	return _tween != null and _tween.is_running()
