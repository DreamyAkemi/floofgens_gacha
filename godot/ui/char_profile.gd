## Roster profile. All five kit entries remain available, including both skills.
extends "res://ui/hero_sheet.gd"
class_name FQCharProfile

signal closed
signal skin_changed(name: String)
var roster := []
var wardrobe: Control

static func open(host: Control, character: Dictionary, is_phone: bool, team := [], choices := []) -> FQCharProfile:
	var p := FQCharProfile.new()
	p.c = character
	p.phone = is_phone
	p.party = team
	p.roster = choices.filter(FQData.is_playable)
	p.move = character.moves.size()+1
	host.add_child(p)
	p.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	var shade := ColorRect.new()
	shade.color = Color("190f07a8")
	shade.set_anchors_and_offsets_preset(PRESET_FULL_RECT)
	shade.gui_input.connect(func(e):
		if e is InputEventMouseButton and e.pressed and e.button_index==MOUSE_BUTTON_LEFT:
			p.close())
	p.add_child(shade)
	p.board = Control.new()
	p.board.mouse_filter = Control.MOUSE_FILTER_IGNORE
	p.add_child(p.board)
	p.resized.connect(p._build)
	p._build()
	return p


func _navigation():
	var back := FQMenu.button("← Back", false, 17)
	back.position = Vector2(18 if phone else 32, 8)
	back.pressed.connect(close)
	board.add_child(back)
	buttons.back = back


func _build():
	super._build()
	if buttons.has("next") and roster.size()<2:
		buttons.next.hide()


func _next():
	var i := roster.find(c)
	c = roster[(i+1)%roster.size()]
	move = c.moves.size()+1
	expanded = -1
	_build()


func _dismiss_wardrobe():
	if is_instance_valid(wardrobe):
		wardrobe.queue_free()
		wardrobe = null
		buttons.skin.grab_focus()


func _wear():
	if is_instance_valid(wardrobe): return
	wardrobe = ColorRect.new()
	wardrobe.color = Color("130d07aa")
	wardrobe.set_anchors_and_offsets_preset(PRESET_FULL_RECT)
	add_child(wardrobe)
	var center := CenterContainer.new()
	center.set_anchors_and_offsets_preset(PRESET_FULL_RECT)
	center.mouse_filter = MOUSE_FILTER_IGNORE
	wardrobe.add_child(center)
	var panel := FQMenu.panel(20,18,18)
	center.add_child(panel)
	var col := VBoxContainer.new()
	col.add_theme_constant_override("separation",12)
	panel.add_child(col)
	col.add_child(FQMenu.text(c.name+"  /  Skins","display",24,FQMenu.INK))
	var row := GridContainer.new()
	row.columns = 3
	row.add_theme_constant_override("h_separation",10)
	col.add_child(row)
	var hint := FQMenu.text("","body",16,FQMenu.INK,true)
	hint.hide()
	for sk in FQSkins.skins_of(c):
		var b := _skin_button(sk)
		if FQSkins.locked(sk):
			b.pressed.connect(func():
				hint.text = b.tooltip_text
				hint.show())
		row.add_child(b)
	col.add_child(hint)
	var done := FQMenu.button("Back",false,17)
	done.pressed.connect(_dismiss_wardrobe)
	col.add_child(done)
	done.grab_focus()


func _fill():
	_dismiss_wardrobe()
	_build()


## One skin on the profile (.skin): its portrait and name; gold when worn. A locked one is a black silhouette
## with a "?", named "???", and says on hover how to unlock it.
func _skin_button(sk: Dictionary) -> Control:
	var is_locked := FQSkins.locked(sk)
	var on: bool = FQSkins.current(c).id == sk.id
	var b := Button.new()
	b.accessibility_name = FQSkins.lock_text(sk) if is_locked else sk.name
	b.custom_minimum_size = Vector2(86, 0)
	var sb := FQMenu.box(Color("f3d77a") if on else FQMenu.PAPER_2, FQMenu.GOLD if on else FQMenu.BROWN_2, 2, 4, 0, Vector2(1, 2), Color(0, 0, 0, 0.19))
	sb.set_content_margin_all(4)
	if on:
		sb.expand_margin_left = 2
		sb.expand_margin_right = 2
		sb.expand_margin_top = 2
		sb.expand_margin_bottom = 2
	for s in ["normal", "hover", "pressed", "focus", "hover_pressed"]:
		b.add_theme_stylebox_override(s, sb)
	var v := VBoxContainer.new()
	v.add_theme_constant_override("separation", 2)
	v.mouse_filter = Control.MOUSE_FILTER_IGNORE
	var pic := Panel.new()
	pic.add_theme_stylebox_override("panel", FQMenu.box(Color(0, 0, 0, 0.07), Color(0, 0, 0, 0), 0, 3))
	pic.custom_minimum_size = Vector2(74, 74)
	pic.mouse_filter = Control.MOUSE_FILTER_IGNORE
	var img := TextureRect.new()
	img.texture = FQUi.tex(sk.image)
	img.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	img.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
	img.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	img.mouse_filter = Control.MOUSE_FILTER_IGNORE
	if is_locked:
		img.modulate = Color(0, 0, 0, 0.85)
	pic.add_child(img)
	if is_locked:
		var q := FQMenu.text("?", "display", 34, FQMenu.CREAM)
		q.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
		q.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
		q.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
		pic.add_child(q)
	v.add_child(pic)
	var n := FQMenu.text("???" if is_locked else sk.name, "bold", 11, FQMenu.INK, true)
	n.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	n.custom_minimum_size.x = 74
	v.add_child(n)
	var m := MarginContainer.new()
	m.mouse_filter = Control.MOUSE_FILTER_IGNORE
	for side in ["left", "right", "top", "bottom"]:
		m.add_theme_constant_override("margin_" + side, 4)
	m.add_child(v)
	m.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	b.add_child(m)
	b.custom_minimum_size.y = m.get_combined_minimum_size().y
	b.tooltip_text = FQSkins.lock_text(sk) if is_locked else sk.name
	b.mouse_default_cursor_shape = Control.CURSOR_ARROW if is_locked else Control.CURSOR_POINTING_HAND
	if not is_locked:
		b.pressed.connect(func():
			FQSkins.wear(c, sk.id)
			skin_changed.emit(c.name)
			_fill.call_deferred())
	return b


func close() -> void:
	var t := create_tween()
	t.tween_property(self, "modulate:a", 0.0, 0.12)
	t.tween_callback(func(): closed.emit(); queue_free())


func _unhandled_input(e: InputEvent) -> void:
	if e.is_action_pressed("ui_cancel"):
		if is_instance_valid(wardrobe): _dismiss_wardrobe()
		else: close()
		get_viewport().set_input_as_handled()
