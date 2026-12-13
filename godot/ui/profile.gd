## A unit's full profile, opened with a right click or a long press on its card: the portrait, element and
## role, stats as they are now (changed ones coloured), every ability with its text, the passive, and the
## buffs and debuffs on it right now. Enemies show their moves and weaknesses. Tap outside or ✕ to close.
extends Control
class_name FQProfile

signal closed

var unit: Dictionary
var state: Dictionary
var phone := false
var accent: Color
var pages: Array[Control] = []
var tabs: Array[Button] = []


static func open(host: Control, u: Dictionary, st: Dictionary, portrait: bool) -> FQProfile:
	var p := FQProfile.new()
	p.unit = u
	p.state = st
	host.add_child(p)
	p._build(portrait)
	return p


func _label(text: String, px: int, color: Color) -> Label:
	var l := FQUi.label(text, "CardName")
	l.add_theme_font_size_override("font_size", px)
	l.add_theme_color_override("font_color", color)
	return l


func _surface(parent: Container, color: Color, pad := 10, top := true, bottom := true) -> PanelContainer:
	var panel := PanelContainer.new()
	var style := StyleBoxFlat.new()
	style.bg_color = color
	FQUi.bevel(style, mini(pad, 10), top, bottom)
	style.set_content_margin_all(pad)
	panel.add_theme_stylebox_override("panel", style)
	parent.add_child(panel)
	return panel


func _meter(parent: Container, title: String, value: float, maximum: float, color: Color) -> void:
	var row := HBoxContainer.new()
	parent.add_child(row)
	var px := 24 if phone else 20
	row.add_child(_label(title, px, FQUi.INK))
	var bar := ProgressBar.new()
	bar.show_percentage = false
	bar.max_value = maxf(1, maximum)
	bar.value = value
	bar.custom_minimum_size.y = 13
	bar.size_flags_horizontal = SIZE_EXPAND_FILL
	bar.size_flags_vertical = SIZE_SHRINK_CENTER
	for key in ["background", "fill"]:
		var style := StyleBoxFlat.new()
		style.bg_color = color if key == "fill" else Color("b69e73")
		bar.add_theme_stylebox_override(key, style)
	row.add_child(bar)
	row.add_child(_label("%s / %s" % [FQU.n(value), FQU.n(maximum)], px, FQUi.INK))


func _select(index: int) -> void:
	for i in tabs.size():
		pages[i].visible = i == index
		var style := StyleBoxFlat.new()
		style.bg_color = accent.lightened(0.12) if i == index else accent
		FQUi.bevel(style)
		style.border_width_bottom = 4
		style.border_color = FQUi.TRIM if i == index else accent
		tabs[i].add_theme_stylebox_override("normal", style)
		tabs[i].add_theme_stylebox_override("hover", style)
		tabs[i].add_theme_stylebox_override("pressed", style)


func _page(parent: Container, strip: Container, title: String) -> VBoxContainer:
	var tab := Button.new()
	tab.text = title
	tab.size_flags_horizontal = SIZE_EXPAND_FILL
	tab.custom_minimum_size.y = 68 if phone else 52
	tab.add_theme_font_size_override("font_size", 28 if phone else 24)
	tab.add_theme_color_override("font_color", FQUi.CREAM)
	tab.pressed.connect(_select.bind(tabs.size()))
	tabs.append(tab)
	strip.add_child(tab)
	var scroll := ScrollContainer.new()
	scroll.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
	scroll.size_flags_vertical = SIZE_EXPAND_FILL
	parent.add_child(scroll)
	pages.append(scroll)
	var list := VBoxContainer.new()
	list.size_flags_horizontal = SIZE_EXPAND_FILL
	list.add_theme_constant_override("separation", 12)
	scroll.add_child(list)
	return list


func _summary(parent: Container, effects: Array) -> void:
	var side := VBoxContainer.new()
	side.add_theme_constant_override("separation", 0)
	parent.add_child(side)
	if not phone:
		side.custom_minimum_size.x = 390
	var hero: BoxContainer = HBoxContainer.new() if phone else VBoxContainer.new()
	_surface(side, Color.TRANSPARENT, 12).add_child(hero)
	var art := FQUi.icon_rect(FQUi.art_of(unit), 172 if phone else 276)
	hero.add_child(art)
	var identity := VBoxContainer.new()
	identity.alignment = BoxContainer.ALIGNMENT_CENTER
	identity.size_flags_horizontal = SIZE_EXPAND_FILL
	hero.add_child(identity)
	var nameplate := _label(unit.name, 40, FQUi.CREAM)
	nameplate.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	identity.add_child(nameplate)
	var meta := HFlowContainer.new()
	meta.add_theme_constant_override("h_separation", 8)
	identity.add_child(meta)
	if unit.side == "ally":
		meta.add_child(FQUi.icon_rect(FQUi.element_icon(unit.element), 25))
		meta.add_child(_label(unit.element, 21, FQUi.CREAM))
		meta.add_child(FQUi.icon_rect(FQUi.tex("ui/role-%s" % str(unit.role).to_lower()), 25))
		meta.add_child(_label(unit.role, 21, FQUi.CREAM))
		if unit.char.get("weakness"):
			meta.add_child(_label("Weak to", 20, FQUi.PAPER))
			meta.add_child(FQUi.icon_rect(FQUi.element_icon(unit.char.weakness), 24))
	else:
		meta.add_child(_label("Boss · Weak to" if FQUi.is_boss(unit) else "Weak to", 22, FQUi.PAPER))
		for el in FQB.weakness_list(unit):
			meta.add_child(FQUi.icon_rect(FQUi.element_icon(el), 24))
	var stack = unit.get("stack")
	var vitals := VBoxContainer.new()
	_surface(side, FQUi.PAPER, 14, true, phone and stack == null and effects.is_empty()).add_child(vitals)
	_meter(vitals, "HP", unit.hp, unit.maxHp, Color("287558"))
	if unit.side == "ally" and unit.kit.get("ultimate"):
		_meter(vitals, "Pyre" if FQB.is_pyre(unit) else "Energy", unit.energy, FQB.ult_cost(unit), FQUi.element_color(unit.element).darkened(0.27))
	if stack != null:
		var charge := HBoxContainer.new()
		_surface(side, FQUi.TRIM, 10, false, phone and effects.is_empty()).add_child(charge)
		charge.add_child(FQUi.icon_rect(FQUi.tex(stack.icon), 32))
		var title := _label(stack.name, 23, FQUi.INK)
		title.size_flags_horizontal = SIZE_EXPAND_FILL
		charge.add_child(title)
		charge.add_child(_label("%s / %s" % [FQU.n(stack.count), FQU.n(stack.max)], 22, Color("613678")))
	if not phone:
		_surface(side, FQUi.PAPER, 14, false, effects.is_empty()).add_child(_stats())
	if not effects.is_empty():
		var b: Dictionary = effects[0]
		var line := _label(b.name + "   " + FQText.describe_buff(b).get_slice("\n", 0), 22, FQUi.INK)
		line.text_overrun_behavior = TextServer.OVERRUN_TRIM_ELLIPSIS
		_surface(side, Color("cfdfcb") if b.good else Color("ecc2ae"), 10, false).add_child(line)


func _build(portrait: bool) -> void:
	phone = portrait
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
	var padding := StyleBoxEmpty.new()
	padding.set_content_margin_all(26)
	panel.add_theme_stylebox_override("panel", padding)
	FQUi.frame(panel)
	var vp := get_viewport_rect().size
	center.add_child(panel)
	var col := VBoxContainer.new()
	col.add_theme_constant_override("separation", 10)
	panel.add_child(col)

	var ally: bool = unit.side == "ally"
	accent = Color("412616") if ally else FQUi.BURGUNDY
	panel.custom_minimum_size = Vector2(minf(vp.x - 48, 1380), vp.y - 60)
	var header := HBoxContainer.new()
	header.add_theme_constant_override("separation", 14)
	_surface(col, accent, 9).add_child(header)
	header.add_child(_label("Party / %02d" % (int(unit.slot) + 1) if ally else "Enemy / " + String.chr(65 + int(unit.slot)), 21, FQUi.TRIM))
	header.add_child(_label("Character profile" if ally else "Enemy profile", 27, FQUi.CREAM))
	var rule := ColorRect.new()
	rule.size_flags_horizontal = SIZE_EXPAND_FILL
	rule.size_flags_vertical = SIZE_SHRINK_CENTER
	rule.custom_minimum_size.y = 1
	rule.color = FQUi.TRIM
	header.add_child(rule)
	header.add_child(_label("Action " + FQU.n(FQB.turn_order(state, 1).action), 21, FQUi.PAPER))
	var x := FQRoundButton.make("close", "Close", 54 if phone else 40)
	x.pressed.connect(close)
	header.add_child(x)
	var effects := FQB.buff_list(unit, true)
	effects.reverse()
	var shield := FQB.shield_total(unit)
	var columns: BoxContainer = VBoxContainer.new() if phone else HBoxContainer.new()
	columns.size_flags_vertical = SIZE_EXPAND_FILL
	columns.add_theme_constant_override("separation", 16)
	col.add_child(columns)
	_summary(columns, effects)
	var content := VBoxContainer.new()
	content.size_flags_horizontal = SIZE_EXPAND_FILL
	content.size_flags_vertical = SIZE_EXPAND_FILL
	content.add_theme_constant_override("separation", 12)
	columns.add_child(content)
	var strip := HBoxContainer.new()
	strip.add_theme_constant_override("separation", 2)
	content.add_child(strip)
	var kit_list := _page(content, strip, "Abilities" if ally else "Moves")
	var status := _page(content, strip, "Effects (%d)" % (effects.size() + int(shield > 0)))
	var stats := _page(content, strip, "Stats")
	_surface(stats, FQUi.PAPER, 20).add_child(_stats(true))
	_select(0)
	if shield > 0:
		_block(status, "Shield", "Absorbs %s more damage." % FQU.n(shield), FQUi.TEXT_GOOD)
	if effects.is_empty() and shield <= 0:
		status.add_child(_label("No active buffs or debuffs.", 25, FQUi.CREAM))
	for b in effects:
		var tint := FQUi.TEXT_GOOD if b.good else FQUi.TEXT_BAD
		if b.parts.any(func(part): return part.get("aura")):
			tint = FQUi.TEXT_UNIQUE
		_block(status, b.name, FQText.describe_buff(b), tint, FQUi.status_tex(b))
	if unit.side == "ally":
		var kit: Dictionary = unit.kit
		_ability(kit_list, kit.basic, "Basic")
		for i in kit.get("moves", []).size():
			_ability(kit_list, kit.moves[i], "Skill %d" % (i + 1))
		if kit.get("ultimate"):
			_ability(kit_list, kit.ultimate, "Ultimate")
		var passive = unit.char.get("passive")
		if passive:
			_block(kit_list, passive.name, passive.get("description", ""), FQUi.TEXT_UNIQUE, null, "Passive")
	else:
		var moves: Array = unit.get("moves", FQData.enemies[unit.defId].moves)
		for i in moves.size():
			_ability(kit_list, moves[i], "Move %d" % (i + 1))

	panel.pivot_offset = panel.custom_minimum_size / 2
	modulate.a = 0.0
	panel.scale = Vector2(0.96, 0.96)
	var t := create_tween().set_parallel(true)
	t.tween_property(self, "modulate:a", 1.0, 0.15)
	t.tween_property(panel, "scale", Vector2.ONE, 0.25).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)


func _stats(detail := false) -> GridContainer:
	var g := GridContainer.new()
	g.columns = 2 if detail else 3
	g.add_theme_constant_override("h_separation", 8)
	for st in ["atk", "def", "spd", "matk", "mdef"]:
		var base := float(unit.stats[st])
		var now := FQB.current_stat(unit, st)
		var value := FQU.n(FQU.round_js(now))
		var color := FQUi.INK
		if absf(now - base) > 0.5:
			color = Color("205836") if now > base else Color("862b20")
			if detail:
				value += "  (base %s)" % FQU.n(base)
		var l := _label("%s   %s" % [st.to_upper(), value], 25 if detail else 18, color)
		l.size_flags_horizontal = SIZE_EXPAND_FILL
		g.add_child(l)
	return g


func _copy(parent: Container, text: String, px: int) -> void:
	var body := RichTextLabel.new()
	body.bbcode_enabled = true
	body.fit_content = true
	body.scroll_active = false
	body.mouse_filter = Control.MOUSE_FILTER_IGNORE
	for style in ["normal", "bold", "italics"]:
		body.add_theme_font_size_override(style + "_font_size", px)
	body.add_theme_constant_override("line_separation", 2)
	body.add_theme_color_override("default_color", FQUi.INK)
	for pair in [[FQUi.TEXT_GOOD, "#205836"], [FQUi.TEXT_BAD, "#862b20"], [FQUi.TEXT_UNIQUE, "#613678"]]:
		text = text.replace(FQUi._hex(pair[0]), pair[1])
	body.text = text
	parent.add_child(body)


func _block(list: Container, title: String, description: String, tint: Color, icon: Texture2D = null, tag := "", cost := "") -> void:
	var card := VBoxContainer.new()
	card.add_theme_constant_override("separation", 0)
	list.add_child(card)
	var special := tag == "Ultimate"
	var bg := accent if special else FQUi.PAPER
	if tag == "":
		bg = tint.lerp(FQUi.PAPER, 0.6)
	var row := HBoxContainer.new()
	row.add_theme_constant_override("separation", 10)
	_surface(card, bg, 10, true, false).add_child(row)
	if icon:
		var holder: Container = row
		if tag.is_empty():
			holder = _surface(row, FQUi.WALNUT, 4)
			holder.size_flags_vertical = SIZE_SHRINK_CENTER
		holder.add_child(FQUi.icon_rect(icon, 42 if phone else 34))
	var label := _label(title, 30 if phone else 25, FQUi.CREAM if special else FQUi.INK)
	label.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	label.size_flags_horizontal = SIZE_EXPAND_FILL
	row.add_child(label)
	if tag != "" and (not phone or cost == ""):
		row.add_child(_label(tag, 20 if phone else 17, FQUi.PAPER if special else FQUi.WALNUT))
	if cost != "":
		var badge := _surface(row, FQUi.TRIM if special else accent, 6)
		badge.add_child(_label(" " + cost + " ", 22 if phone else 19, FQUi.INK if special else FQUi.CREAM))
	var divider := ColorRect.new()
	divider.color = Color("ac8756")
	divider.custom_minimum_size.y = 1
	card.add_child(divider)
	var defs := []
	var text := FQUi.rich(description, 14, defs)
	var scaling := RegEx.create_from_string("[(][0-9]+% [^()]+[)]")
	text = scaling.sub(text, "[b][color=#15587a]$0[/color][/b]", true)
	_copy(_surface(card, FQUi.PAPER, 13, false, defs.is_empty()), text, 28 if phone else 22)
	if defs.is_empty():
		return
	var toggle := Button.new()
	toggle.alignment = HORIZONTAL_ALIGNMENT_LEFT
	toggle.toggle_mode = true
	toggle.custom_minimum_size.y = 60 if phone else 39
	toggle.add_theme_font_size_override("font_size", 24 if phone else 19)
	for key in ["normal", "hover", "pressed", "hover_pressed", "focus"]:
		var style := StyleBoxFlat.new()
		FQUi.bevel(style, 10, false)
		style.bg_color = FQUi.TRIM if key == "normal" else FQUi.PAPER
		toggle.add_theme_stylebox_override(key, style)
		toggle.add_theme_color_override("font_" + key + "_color", FQUi.INK)
	toggle.add_theme_color_override("font_color", FQUi.INK)
	card.add_child(toggle)
	var details := _surface(card, FQUi.TRIM, 14, false)
	_copy(details, "\n".join(defs), 25 if phone else 20)
	details.hide()
	toggle.text = "   +   Status details (%d)" % defs.size()
	toggle.toggled.connect(func(on):
		details.visible = on
		for key in ["normal", "hover", "pressed", "hover_pressed", "focus"]:
			FQUi.bevel(toggle.get_theme_stylebox(key), 10, false, not on)
		toggle.text = "   -   Hide details" if on else "   +   Status details (%d)" % defs.size()
	)


func _ability(list: Container, a: Dictionary, kind: String) -> void:
	var cost := ""
	if kind == "Ultimate":
		if a.get("pyre"):
			cost = "%s+ Pyre" % FQU.n(a.get("minEnergy", FQB.ult_cost(unit)))
		else:
			cost = "%s Energy" % FQU.n(FQB.ult_cost(unit))
	elif a.get("cost"):
		cost = "%s SP" % FQU.n(a.cost)
	elif a.get("spGain"):
		cost = "+%s SP" % FQU.n(a.spGain)
	var description := FQText.ability_text(a, unit.side, unit.get("element"))
	_block(list, a.name, description, FQUi.GOLD, FQAbilityButton.type_icon(a), kind, cost)


func close() -> void:
	var t := create_tween()
	t.tween_property(self, "modulate:a", 0.0, 0.12)
	t.tween_callback(func(): closed.emit(); queue_free())


func _unhandled_input(e: InputEvent) -> void:
	if e.is_action_pressed("ui_cancel"):
		close()
