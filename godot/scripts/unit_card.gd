## One unit on the battle board: the parchment frame, a living portrait, the name, the HP bar (with its Shield),
## an ally's ultimate gauge, buff and debuff icons down the side, and an enemy's intent above it.
## The card only shows things: the board tells it what to show (show_unit, hit, heal, fall...).
extends Control
class_name FQUnitCard

signal picked(card: FQUnitCard)

const W := 200.0
const H := 238.0
const ENEMY_RED := Color("e0604a")

var unit: Dictionary
var uid := ""
var shown_hp := 0.0
var home := Vector2.ZERO
var art: TextureRect
var mat: ShaderMaterial
var hp_back: Control
var hp_fill: TextureRect
var shield_fill: ColorRect
var hp_text: Label
var ring: Panel
var turn_glow: Panel
var status_col: VBoxContainer
var intent: Label
var gauge_pct := 0.0
var element_color := Color.WHITE
var targetable := false
var down := false


static func element_color_of(el) -> Color:
	var e = FQData.ELEMENTS.get(el) if el != null else null
	return Color(e.color) if e != null else Color("c9a15a")


static func art_of(unit: Dictionary) -> Texture2D:
	var path = null
	if unit.side == "ally":
		path = unit.char.image
	else:
		var def: Dictionary = FQData.enemies[unit.defId]
		path = def.get("image") if def.get("image") else FQData.ENEMY_ART.get(def.name)
	if path != null and ResourceLoader.exists("res://" + path):
		return load("res://" + path)
	return null


func setup(u: Dictionary, ui: FQUi) -> void:
	unit = u
	uid = u.id
	shown_hp = u.hp
	element_color = element_color_of(u.get("element")) if u.side == "ally" else ENEMY_RED
	size = Vector2(W, H)
	pivot_offset = size / 2.0
	mouse_filter = Control.MOUSE_FILTER_STOP

	turn_glow = _ring(element_color.lightened(0.2), 7, 22)
	turn_glow.visible = false
	ring = _ring(Color(1.0, 0.86, 0.4), 5, 14)
	ring.visible = false

	var fr := TextureRect.new()
	fr.texture = ui.tex("ui/card-frame")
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
	var wash := ColorRect.new()   # a soft wash of the element's colour behind the portrait
	wash.color = Color(element_color, 0.18)
	wash.size = clip.size
	wash.mouse_filter = Control.MOUSE_FILTER_IGNORE
	clip.add_child(wash)
	art = TextureRect.new()
	art.texture = art_of(u)
	art.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	art.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_COVERED
	art.position = Vector2(-clip.size.x * 0.06, -clip.size.y * 0.04)
	art.size = Vector2(clip.size.x * 1.12, clip.size.y * 1.1)
	art.mouse_filter = Control.MOUSE_FILTER_IGNORE
	mat = ShaderMaterial.new()
	mat.shader = ui.living
	mat.set_shader_parameter("seed", randf() * 20.0)
	mat.set_shader_parameter("noise_tex", ui.noise)
	mat.set_shader_parameter("burn_color", element_color)
	art.material = mat
	clip.add_child(art)

	var nm := ui.label(u.name, 19, Color("3b2614"))
	nm.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	nm.position = Vector2(0, H * 0.035)
	nm.size = Vector2(W, 26)
	nm.clip_text = true
	add_child(nm)

	hp_back = Panel.new()
	var sb := StyleBoxFlat.new()
	sb.bg_color = Color("2a1a0e")
	sb.set_corner_radius_all(6)
	hp_back.add_theme_stylebox_override("panel", sb)
	hp_back.position = Vector2(W * 0.1, H * 0.8)
	hp_back.size = Vector2(W * 0.8, 22)
	hp_back.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(hp_back)
	hp_fill = TextureRect.new()
	hp_fill.texture = ui.tex("ui/hp-bar")
	hp_fill.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	hp_fill.stretch_mode = TextureRect.STRETCH_SCALE
	hp_fill.position = Vector2(2, 2)
	hp_fill.size = hp_back.size - Vector2(4, 4)
	if u.side == "enemy":
		hp_fill.modulate = Color(1.9, 0.55, 0.45)
	hp_fill.mouse_filter = Control.MOUSE_FILTER_IGNORE
	hp_back.add_child(hp_fill)
	shield_fill = ColorRect.new()
	shield_fill.color = Color(0.85, 0.93, 1.0, 0.75)
	shield_fill.position = Vector2(2, 2)
	shield_fill.size = Vector2(0, 6)
	shield_fill.mouse_filter = Control.MOUSE_FILTER_IGNORE
	hp_back.add_child(shield_fill)
	hp_text = ui.label("", 15, Color.WHITE, Color("2a1a0e"), 5)
	hp_text.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	hp_text.position = Vector2(0, -1)
	hp_text.size = hp_back.size
	hp_back.add_child(hp_text)

	status_col = VBoxContainer.new()   # buffs and debuffs, down the right edge
	status_col.position = Vector2(W - 14, H * 0.14)
	status_col.add_theme_constant_override("separation", 2)
	status_col.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(status_col)

	if u.side == "enemy":
		intent = ui.label("", 15, Color("fff4dc"), Color("2a1a0e"), 6)
		intent.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
		intent.position = Vector2(-20, -30)
		intent.size = Vector2(W + 40, 24)
		intent.clip_text = true
		add_child(intent)
		var letter := ui.label(String.chr(65 + int(u.slot)), 16, Color("fff4dc"), Color("5a1d12"), 6)
		letter.position = Vector2(10, H * 0.83)
		add_child(letter)
	else:
		var badge := TextureRect.new()
		badge.texture = ui.tex("ui/role-%s" % str(u.role).to_lower())
		badge.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
		badge.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
		badge.size = Vector2(34, 34)
		badge.position = Vector2(-8, -8)
		badge.mouse_filter = Control.MOUSE_FILTER_IGNORE
		add_child(badge)
	_show_hp(u.hp, FQB.shield_total(u))
	refresh(ui)


func _ring(color: Color, width: int, glow: int) -> Panel:
	var p := Panel.new()
	var sb := StyleBoxFlat.new()
	sb.bg_color = Color(0, 0, 0, 0)
	sb.border_color = color
	sb.set_border_width_all(width)
	sb.set_corner_radius_all(16)
	sb.shadow_color = Color(color, 0.55)
	sb.shadow_size = glow
	p.add_theme_stylebox_override("panel", sb)
	p.position = Vector2(-7, -7)
	p.size = size + Vector2(14, 14)
	p.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(p)
	return p


func _gui_input(e: InputEvent) -> void:
	if (e is InputEventMouseButton and e.pressed and e.button_index == MOUSE_BUTTON_LEFT) or (e is InputEventScreenTouch and e.pressed):
		picked.emit(self)


func _draw() -> void:
	if unit.side != "ally" or down:
		return
	# the ultimate gauge: a ring at the top right that fills up, bright when full
	var c := Vector2(W - 6, 6)
	draw_circle(c, 19, Color("2a1a0e"))
	draw_arc(c, 15, 0, TAU, 40, Color("6b5233"), 5)
	if gauge_pct > 0:
		var col: Color = element_color if gauge_pct < 1.0 else Color("ffe27a")
		draw_arc(c, 15, -PI / 2, -PI / 2 + TAU * min(1.0, gauge_pct), 40, col, 5, true)
	if gauge_pct >= 1.0:
		draw_circle(c, 9, Color("ffe27a"))


## The changing parts, read from the unit as it is now (the board calls this once events have played out).
func refresh(ui: FQUi) -> void:
	down = not unit.alive
	_show_hp(unit.hp if unit.alive else 0.0, FQB.shield_total(unit) if unit.alive else 0.0)
	if unit.side == "ally":
		var cost := FQB.ult_cost(unit)
		gauge_pct = unit.energy / cost if cost > 0 else 0.0
		queue_redraw()
	else:
		var it = unit.get("intent")
		if unit.alive and it != null and it.get("move") != null:
			var names := []
			for id in it.targetIds:
				var t = ui.board.unit_of(id)
				if t != null:
					names.append(t.name)
			intent.text = "%s → %s" % [it.move.get("name", "?"), ", ".join(names)] if names.size() > 0 else it.move.get("name", "?")
		else:
			intent.text = ""
	for c in status_col.get_children():
		c.queue_free()
	if unit.alive:
		var shown := 0
		for b in FQB.buff_list(unit):
			if shown >= 6:
				break
			status_col.add_child(_status_icon(b, ui))
			shown += 1


func _status_icon(e: Dictionary, ui: FQUi) -> Control:
	var box := Control.new()
	box.custom_minimum_size = Vector2(28, 28)
	box.mouse_filter = Control.MOUSE_FILTER_IGNORE
	var bg := Panel.new()
	var sb := StyleBoxFlat.new()
	var good := FQU.truthy(e.get("good"))
	sb.bg_color = Color("f3e3c0") if good else Color("4a2a3a")
	sb.border_color = Color("3f8a3a") if good else Color("c0453a")
	sb.set_border_width_all(2)
	sb.set_corner_radius_all(14)
	bg.add_theme_stylebox_override("panel", sb)
	bg.size = Vector2(28, 28)
	bg.mouse_filter = Control.MOUSE_FILTER_IGNORE
	box.add_child(bg)
	var icon := TextureRect.new()
	icon.texture = ui.status_tex(e)
	icon.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	icon.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
	icon.position = Vector2(4, 4)
	icon.size = Vector2(20, 20)
	icon.mouse_filter = Control.MOUSE_FILTER_IGNORE
	box.add_child(icon)
	var turns = e.get("turns")
	var tag := ("x" + FQU.n(e.count)) if e.get("count") else FQU.n(turns) if turns is float and not is_inf(turns) and not is_nan(turns) else ""
	if tag != "":
		var t := ui.label(tag, 12, Color.WHITE, Color("2a1a0e"), 4)
		t.position = Vector2(15, 12)
		box.add_child(t)
	box.tooltip_text = str(e.get("name", ""))
	return box


func _show_hp(hp: float, shield: float) -> void:
	shown_hp = hp
	var full: float = hp_back.size.x - 4.0
	hp_fill.size.x = max(0.0, full * hp / unit.maxHp)
	shield_fill.size.x = full * min(1.0, shield / unit.maxHp)
	hp_text.text = ("%s / %s  +%s" % [FQU.n(hp), FQU.n(unit.maxHp), FQU.n(shield)]) if shield > 0 else "%s / %s" % [FQU.n(hp), FQU.n(unit.maxHp)]


## Show HP as an event left it (events play one by one; the unit itself is already further on).
func set_hp(hp: float, shield := -1.0) -> void:
	var full: float = hp_back.size.x - 4.0
	create_tween().tween_property(hp_fill, "size:x", max(0.0, full * hp / unit.maxHp), 0.3).set_trans(Tween.TRANS_CUBIC).set_ease(Tween.EASE_OUT)
	if shield >= 0:
		shield_fill.size.x = full * min(1.0, shield / unit.maxHp)
	hp_text.text = ("%s / %s  +%s" % [FQU.n(hp), FQU.n(unit.maxHp), FQU.n(shield)]) if shield > 0 else "%s / %s" % [FQU.n(hp), FQU.n(unit.maxHp)]


func set_turn(on: bool) -> void:
	turn_glow.visible = on and not down


func set_targetable(on: bool) -> void:
	targetable = on
	ring.visible = on


## Struck: a flash and wobble in the art, a squash, a shove back.
func hit(from_dir: Vector2, strength := 1.0) -> void:
	mat.set_shader_parameter("hit", 1.0)
	create_tween().tween_method(func(v): mat.set_shader_parameter("hit", v), 1.0, 0.0, 0.4)
	var s := create_tween()
	s.tween_property(self, "scale", Vector2(1.08, 0.9), 0.06)
	s.tween_property(self, "scale", Vector2.ONE, 0.35).set_trans(Tween.TRANS_ELASTIC).set_ease(Tween.EASE_OUT)
	var p := create_tween()
	p.tween_property(self, "position", home + from_dir.normalized() * 20.0 * strength, 0.06)
	p.tween_property(self, "position", home, 0.4).set_trans(Tween.TRANS_ELASTIC).set_ease(Tween.EASE_OUT)


## Acting: a short hop toward the other side.
func lunge(dir: Vector2) -> void:
	var p := create_tween()
	p.tween_property(self, "position", home + dir * 26.0, 0.12).set_trans(Tween.TRANS_QUAD).set_ease(Tween.EASE_OUT)
	p.tween_property(self, "position", home, 0.25).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)


func dodge() -> void:
	var p := create_tween()
	p.tween_property(self, "position", home + Vector2(34, 0), 0.1)
	p.tween_property(self, "position", home, 0.3).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)


func fall() -> void:
	down = true
	ring.visible = false
	turn_glow.visible = false
	queue_redraw()
	create_tween().tween_method(func(v): mat.set_shader_parameter("dissolve", v), 0.0, 1.0, 1.1).set_trans(Tween.TRANS_SINE)
	var t := create_tween()
	t.tween_interval(0.6)
	t.tween_property(self, "modulate", Color(0.6, 0.55, 0.5, 0.45), 0.6)


func rise() -> void:
	down = false
	mat.set_shader_parameter("dissolve", 0.0)
	modulate = Color.WHITE
	queue_redraw()
