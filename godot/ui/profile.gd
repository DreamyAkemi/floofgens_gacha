## A unit's full profile, opened with a right click or a long press on its card: the portrait, element and
## role, stats as they are now (changed ones coloured), every ability with its text, the passive, and the
## buffs and debuffs on it right now. Enemies show their moves and weaknesses. Tap outside or ✕ to close.
extends Control
class_name FQProfile

signal closed

var unit: Dictionary
var state: Dictionary


static func open(host: Control, u: Dictionary, st: Dictionary, portrait: bool) -> FQProfile:
	var p := FQProfile.new()
	p.unit = u
	p.state = st
	host.add_child(p)
	p._build(portrait)
	return p


func _build(portrait: bool) -> void:
	set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	mouse_filter = Control.MOUSE_FILTER_STOP
	var shade := ColorRect.new()
	shade.color = Color(0.06, 0.04, 0.02, 0.62)
	shade.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	shade.gui_input.connect(func(e): if e is InputEventMouseButton and e.pressed: close())
	add_child(shade)

	var center := CenterContainer.new()
	center.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	center.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(center)
	var panel := PanelContainer.new()
	panel.theme_type_variation = "PopPanel"
	var vp := get_viewport_rect().size
	panel.custom_minimum_size = Vector2(min(vp.x - 32, 660.0 if not portrait else vp.x - 32), 0)
	center.add_child(panel)
	var col := VBoxContainer.new()
	col.add_theme_constant_override("separation", 10)
	panel.add_child(col)

	var top := HBoxContainer.new()
	top.add_theme_constant_override("separation", 16)
	col.add_child(top)
	var pic := Panel.new()
	var sb := StyleBoxFlat.new()
	sb.bg_color = Color(FQUi.element_color(unit.get("element")) if unit.side == "ally" else Color("3a1410"), 0.35)
	sb.border_color = FQUi.GOLD_LINE
	sb.set_border_width_all(2)
	sb.set_corner_radius_all(10)
	pic.add_theme_stylebox_override("panel", sb)
	pic.clip_children = CanvasItem.CLIP_CHILDREN_AND_DRAW
	pic.custom_minimum_size = Vector2(150, 150) if portrait else Vector2(190, 190)
	var art := TextureRect.new()
	art.texture = FQUi.art_of(unit)
	art.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	art.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_COVERED
	art.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	pic.add_child(art)
	top.add_child(pic)

	var head := VBoxContainer.new()
	head.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	head.add_theme_constant_override("separation", 6)
	top.add_child(head)
	var title_row := HBoxContainer.new()
	var nm := FQUi.label(unit.name, "PopTitle")
	nm.add_theme_font_size_override("font_size", 28)
	nm.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	title_row.add_child(nm)
	var x := FQRoundButton.make("close", "Close", 34)
	x.pressed.connect(close)
	title_row.add_child(x)
	head.add_child(title_row)
	var meta := HBoxContainer.new()
	meta.add_theme_constant_override("separation", 8)
	if unit.side == "ally":
		meta.add_child(FQUi.icon_rect(FQUi.element_icon(unit.element), 22))
		meta.add_child(_meta_text("%s · %s" % [unit.element, unit.role]))
		meta.add_child(FQUi.icon_rect(FQUi.tex("ui/role-%s" % str(unit.role).to_lower()), 24))
		if unit.char.get("weakness"):
			meta.add_child(_meta_text("· weak to"))
			meta.add_child(FQUi.icon_rect(FQUi.element_icon(unit.char.weakness), 20))
	else:
		meta.add_child(_meta_text("Enemy %s%s · weak to" % [String.chr(65 + int(unit.slot)), " · Boss" if FQUi.is_boss(unit) else ""]))
		for el in FQB.weakness_list(unit):
			meta.add_child(FQUi.icon_rect(FQUi.element_icon(el), 20))
	head.add_child(meta)
	head.add_child(_stats())

	var scroll := ScrollContainer.new()
	scroll.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
	scroll.custom_minimum_size.y = min(vp.y * (0.5 if portrait else 0.48), 460.0)
	col.add_child(scroll)
	var body := RichTextLabel.new()
	body.bbcode_enabled = true
	body.fit_content = true
	body.scroll_active = false
	body.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	body.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	body.text = _body()
	scroll.add_child(body)

	panel.pivot_offset = panel.custom_minimum_size / 2
	modulate.a = 0.0
	panel.scale = Vector2(0.96, 0.96)
	var t := create_tween().set_parallel(true)
	t.tween_property(self, "modulate:a", 1.0, 0.15)
	t.tween_property(panel, "scale", Vector2.ONE, 0.25).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)


func _meta_text(s: String) -> Label:
	var l := FQUi.label(s, "PopMeta")
	l.add_theme_font_size_override("font_size", 16)
	return l


func _stats() -> GridContainer:
	var g := GridContainer.new()
	g.columns = 3
	g.add_theme_constant_override("h_separation", 18)
	g.add_theme_constant_override("v_separation", 2)
	var hp := FQUi.label("HP %s / %s" % [FQU.n(unit.hp), FQU.n(unit.maxHp)], "Display")
	hp.add_theme_font_size_override("font_size", 15)
	g.add_child(hp)
	for st in ["atk", "matk", "def", "mdef", "spd"]:
		var base := float(unit.stats[st])
		var now := FQB.current_stat(unit, st)
		var l := FQUi.label("%s %s" % [st.to_upper(), FQU.n(FQU.round_js(now))], "Display")
		l.add_theme_font_size_override("font_size", 15)
		if now > base + 0.5:
			l.add_theme_color_override("font_color", FQUi.TEXT_GOOD)
		elif now < base - 0.5:
			l.add_theme_color_override("font_color", FQUi.TEXT_BAD)
		g.add_child(l)
	return g


func _section(t: String) -> String:
	return "\n[font_size=15][color=#d9b97a]%s[/color][/font_size]\n" % t.to_upper()


func _ability(a: Dictionary, kind: String, side: String) -> String:
	var tag := ""
	if a.get("cost"):
		tag = " · %s SP" % FQU.n(a.cost)
	elif a.get("spGain"):
		tag = " · +%s SP" % FQU.n(a.spGain)
	var text := FQText.ability_text(a, side, unit.get("element")) if side == "ally" else FQText.describe_ability(a, "enemy")
	return "[font_size=18][color=#f2c14e]%s[/color][/font_size] [i][color=#d9b97a]%s%s[/color][/i]\n%s\n" % [FQUi._esc(a.name), kind, tag, FQUi.rich(text)]


func _body() -> String:
	var out := ""
	if unit.side == "ally":
		var kit: Dictionary = unit.kit
		out += _section("Abilities")
		out += _ability(kit.basic, "Basic", "ally")
		for m in kit.get("moves", []):
			out += _ability(m, "Skill", "ally")
		if kit.get("ultimate") != null:
			out += _ability(kit.ultimate, "Ultimate", "ally")
		var pas = unit.char.get("passive")
		if pas != null:
			out += _section("Passive")
			out += "[font_size=18][color=#cfa8ff]%s[/color][/font_size]\n%s\n" % [FQUi._esc(pas.name), FQUi.rich(str(pas.get("description", "")))]
	else:
		out += _section("Moves")
		var def: Dictionary = FQData.enemies[unit.defId]
		for m in unit.get("moves", def.moves):
			out += _ability(m, "Move", "enemy")
	var list: Array = FQB.buff_list(unit)
	if list.size() > 0:
		out += _section("Right now")
		for b in list:
			var col: Color = FQUi.TEXT_GOOD if FQU.truthy(b.get("good")) else FQUi.TEXT_BAD
			out += "[color=%s]%s[/color]  %s\n" % ["#" + col.to_html(false), FQUi._esc(str(b.name)), FQUi.rich(FQText.describe_buff(b))]
	return out.strip_edges()


func close() -> void:
	var t := create_tween()
	t.tween_property(self, "modulate:a", 0.0, 0.12)
	t.tween_callback(func(): closed.emit(); queue_free())


func _unhandled_input(e: InputEvent) -> void:
	if e.is_action_pressed("ui_cancel"):
		close()
