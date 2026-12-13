## The Characters screen's profile (the browser's FG.openProfile without a battle unit, js/profile.js + style.css
## dialog/.detail/.kit-*): a parchment dialog with the portrait and its skin picker, element / role / weakness pills,
## the lore, the stats, and every ability with its status details. The in-battle profile is FQProfile (unchanged).
extends Control
class_name FQCharProfile

signal closed
signal skin_changed(name: String)

const PAPER := Color("ecd8ab")
const LINE := Color("b9935e")
const HEAD := Color("8a5b32")
const BODY := Color("5c4127")

var c: Dictionary
var phone := false
var _box: PanelContainer


static func open(host: Control, character: Dictionary, is_phone: bool) -> FQCharProfile:
	var p := FQCharProfile.new()
	p.c = character
	p.phone = is_phone
	host.add_child(p)
	p._build()
	return p


func _build() -> void:
	set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	mouse_filter = Control.MOUSE_FILTER_STOP
	var shade := ColorRect.new()   # dialog::backdrop
	shade.color = Color("0b0603cc")
	shade.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	shade.gui_input.connect(func(e): if e is InputEventMouseButton and e.pressed and e.button_index == MOUSE_BUTTON_LEFT: close())
	add_child(shade)
	var view := get_viewport_rect().size
	_box = PanelContainer.new()
	var sb := FQMenu.box(PAPER, HEAD, 3, 3, 0, Vector2.ZERO)
	sb.shadow_color = Color(0, 0, 0, 0.7)
	sb.shadow_size = 40
	_box.add_theme_stylebox_override("panel", sb)
	var w := minf(780.0, view.x * 0.94)
	var h := view.y - (36.0 if not phone else 0.0)
	_box.size = Vector2(w, h)
	_box.position = (view - _box.size) / 2
	add_child(_box)
	_fill()
	_box.pivot_offset = _box.size / 2
	modulate.a = 0.0
	_box.scale = Vector2(0.97, 0.97)
	var t := create_tween().set_parallel(true)
	t.tween_property(self, "modulate:a", 1.0, 0.15)
	t.tween_property(_box, "scale", Vector2.ONE, 0.2).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)


## (Re)builds the dialog's content: after a skin change it shows the new portrait.
func _fill() -> void:
	FQUi.clear(_box)
	var scroll := ScrollContainer.new()
	scroll.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
	_box.add_child(scroll)
	var pad := MarginContainer.new()
	pad.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	for side in ["left", "right", "top", "bottom"]:
		pad.add_theme_constant_override("margin_" + side, 24 if not phone else 16)
	scroll.add_child(pad)
	var col := VBoxContainer.new()
	col.add_theme_constant_override("separation", 0)
	pad.add_child(col)
	var inner := _box.size.x - (48.0 if not phone else 32.0) - 12.0

	var detail: BoxContainer = VBoxContainer.new() if phone else HBoxContainer.new()
	detail.add_theme_constant_override("separation", 20 if not phone else 10)
	detail.alignment = BoxContainer.ALIGNMENT_CENTER
	col.add_child(detail)
	var left := VBoxContainer.new()
	left.add_theme_constant_override("separation", 8)
	left.custom_minimum_size.x = (inner - 20) * (1.0 / 2.1) if not phone else 0.0
	left.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	detail.add_child(left)
	var art := TextureRect.new()
	art.texture = FQUi.tex(FQSkins.image_of(c))
	art.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	art.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
	var aw := left.custom_minimum_size.x if not phone else minf(270.0, inner)
	art.custom_minimum_size = Vector2(aw, aw)
	art.size_flags_horizontal = Control.SIZE_SHRINK_CENTER
	left.add_child(art)
	var skins := FQSkins.skins_of(c)
	if skins.size() > 1:
		left.add_child(_h3("Skins", 14))
		var row := HFlowContainer.new()
		row.add_theme_constant_override("h_separation", 8)
		row.add_theme_constant_override("v_separation", 8)
		for sk in skins:
			row.add_child(_skin_button(sk))
		left.add_child(row)

	var right := VBoxContainer.new()
	right.add_theme_constant_override("separation", 4)
	right.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	right.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	detail.add_child(right)
	var eyebrow := FQMenu.text("CHARACTER PROFILE", "bold", 11, HEAD)
	_spaced(eyebrow, 2)
	right.add_child(eyebrow)
	right.add_child(FQMenu.text(c.name, "display", 34, FQMenu.INK))
	var pills := HFlowContainer.new()
	pills.add_theme_constant_override("h_separation", 5)
	pills.add_theme_constant_override("v_separation", 8)
	pills.add_child(_pill([FQMenu.element_badge(c.element, 26)], c.element, ""))
	pills.add_child(_pill([FQUi.icon_rect(FQUi.tex("ui/role-%s" % str(c.role).to_lower()), 26)], c.role, str(FQData.ROLES.get(c.role, ""))))
	if c.get("weakness"):
		pills.add_child(_pill([FQMenu.text("Weak to", "body", 15, FQMenu.INK), FQMenu.element_badge(c.weakness, 26)], c.weakness, "Takes x1.25 damage from this element"))
	right.add_child(pills)
	if str(c.get("lore", "")) != "":
		right.add_child(FQMenu.text(c.lore, "body", 14, BODY, true))
	right.add_child(_h3("Stats", 15))
	right.add_child(_stats())

	col.add_child(_h3("Abilities", 15))
	var blocks := []
	if c.get("basic"):
		blocks.append(_ability("BASIC", c.basic))
	var moves: Array = c.get("moves") if c.get("moves") != null else []
	for i in moves.size():
		blocks.append(_ability("SKILL %d" % (i + 1), moves[i]))
	if c.get("ultimate"):
		blocks.append(_ability("ULTIMATE", c.ultimate))
	if c.get("passive"):
		blocks.append(_ability("PASSIVE", c.passive))
	if blocks.is_empty():
		col.add_child(FQMenu.text("Abilities have not been revealed yet.", "body", 14, BODY))
	elif phone:
		var one := VBoxContainer.new()
		one.add_theme_constant_override("separation", 12)
		for b in blocks:
			one.add_child(b)
		col.add_child(one)
	else:   # .kit-grid{column-count:2}: the first half down the left, the rest down the right
		var two := HBoxContainer.new()
		two.add_theme_constant_override("separation", 22)
		var half := ceili(blocks.size() / 2.0)
		for k in 2:
			var v := VBoxContainer.new()
			v.add_theme_constant_override("separation", 12)
			v.size_flags_horizontal = Control.SIZE_EXPAND_FILL
			for b in blocks.slice(k * half, (k + 1) * half):
				v.add_child(b)
			two.add_child(v)
		col.add_child(two)
	var rule := ColorRect.new()
	rule.color = LINE
	rule.custom_minimum_size.y = 1
	var gap := Control.new()
	gap.custom_minimum_size.y = 20
	col.add_child(gap)
	col.add_child(rule)
	var notice := FQMenu.text("Fan-made concept • Gameplay attributes are fictional.", "body", 12, Color("7a5c3a"))
	var nm := MarginContainer.new()
	nm.add_theme_constant_override("margin_top", 12)
	nm.add_child(notice)
	col.add_child(nm)

	var x := Button.new()   # the close button, top right of the dialog
	x.text = "✕"
	x.focus_mode = Control.FOCUS_NONE
	x.mouse_default_cursor_shape = Control.CURSOR_POINTING_HAND
	x.custom_minimum_size = Vector2(44, 34)
	var xs := FQMenu.box(Color("5a3a22"), FQMenu.GOLD, 2, 4)
	for s in ["normal", "hover", "pressed", "focus", "hover_pressed"]:
		x.add_theme_stylebox_override(s, xs)
	x.add_theme_color_override("font_color", FQMenu.CREAM)
	x.add_theme_color_override("font_hover_color", Color.WHITE)
	x.add_theme_font_size_override("font_size", 16)
	x.pressed.connect(close)
	x.position = Vector2(_box.size.x - 44 - (24 if not phone else 14), 24 if not phone else 14)
	var holder := Control.new()   # outside the scroll, so it stays put
	holder.mouse_filter = Control.MOUSE_FILTER_IGNORE
	holder.add_child(x)
	_box.add_child(holder)


func _spaced(l: Label, px: int) -> void:
	var f := FontVariation.new()
	f.base_font = l.get_theme_font("font")
	f.spacing_glyph = px
	l.add_theme_font_override("font", f)


## .detail h3: small caps, brown, a thin rule under it.
func _h3(t: String, px: int) -> Control:
	var v := VBoxContainer.new()
	v.add_theme_constant_override("separation", 2)
	var top := Control.new()
	top.custom_minimum_size.y = 14
	v.add_child(top)
	var l := FQMenu.text(t, "display", px, HEAD)
	_spaced(l, 1)
	v.add_child(l)
	var r := ColorRect.new()
	r.color = LINE
	r.custom_minimum_size.y = 1
	v.add_child(r)
	var bottom := Control.new()
	bottom.custom_minimum_size.y = 4
	v.add_child(bottom)
	return v


## .pill: icon(s) and a word on a tan tag.
func _pill(icons: Array, word: String, tip: String) -> Control:
	var p := PanelContainer.new()
	var sb := FQMenu.box(Color("d9bd85"), LINE, 1, 3)
	sb.content_margin_left = 10
	sb.content_margin_right = 10
	sb.content_margin_top = 6
	sb.content_margin_bottom = 6
	p.add_theme_stylebox_override("panel", sb)
	var h := HBoxContainer.new()
	h.add_theme_constant_override("separation", 6)
	for i in icons:
		i.size_flags_vertical = Control.SIZE_SHRINK_CENTER
		h.add_child(i)
	var l := FQMenu.text(word, "body", 15, FQMenu.INK)
	h.add_child(l)
	p.add_child(h)
	p.tooltip_text = tip
	p.mouse_filter = Control.MOUSE_FILTER_PASS
	return p


## .stats: HP wide, then ATK MATK DEF MDEF SPD (three a row on a phone).
func _stats() -> Control:
	var s := FQB.get_stats(c)
	var g := GridContainer.new()
	g.columns = 3 if phone else 6
	g.add_theme_constant_override("h_separation", 6)
	g.add_theme_constant_override("v_separation", 6)
	for k in ["hp", "atk", "matk", "def", "mdef", "spd"]:
		var p := PanelContainer.new()
		var sb := FQMenu.box(Color("dcc08a"), Color(0, 0, 0, 0), 0, 3)
		sb.content_margin_left = 8
		sb.content_margin_right = 8
		sb.content_margin_top = 6
		sb.content_margin_bottom = 6
		p.add_theme_stylebox_override("panel", sb)
		p.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		if k == "hp" and not phone:
			p.size_flags_stretch_ratio = 2.4
			p.custom_minimum_size.x = 90
		var v := VBoxContainer.new()
		v.add_theme_constant_override("separation", -2)
		v.add_child(FQMenu.text(k.to_upper(), "body", 12, Color("7a5c3a")))
		v.add_child(FQMenu.text(FQU.n(s.get(k, 0)), "bold", 12, FQMenu.INK))
		p.add_child(v)
		g.add_child(p)
	return g


## .kit-ability: the label and name on a tan head (cost on the right), the text, one dropdown per named status.
func _ability(label: String, a: Dictionary) -> Control:
	var card := PanelContainer.new()
	var sb := FQMenu.box(Color("ecd9ac"), LINE, 2, 10)
	card.add_theme_stylebox_override("panel", sb)
	card.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	var v := VBoxContainer.new()
	v.add_theme_constant_override("separation", 0)
	card.add_child(v)
	var head := PanelContainer.new()
	var hs := FQMenu.box(Color("dcc08a"), Color(LINE, 0.53), 0, 0)
	hs.border_width_bottom = 1
	hs.corner_radius_top_left = 8
	hs.corner_radius_top_right = 8
	hs.content_margin_left = 12
	hs.content_margin_right = 12
	hs.content_margin_top = 8
	hs.content_margin_bottom = 8
	head.add_theme_stylebox_override("panel", hs)
	var hr := HBoxContainer.new()
	var names := VBoxContainer.new()
	names.add_theme_constant_override("separation", 0)
	names.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	var kl := FQMenu.text(label, "body", 9, Color("8a6a45"))
	_spaced(kl, 1)
	names.add_child(kl)
	var nm := FQMenu.text(a.name, "display", 18, FQMenu.INK, true)
	names.add_child(nm)
	hr.add_child(names)
	var cost := ""
	if a.get("cost"):
		cost = "%s SP" % FQU.n(a.cost)
	elif label == "ULTIMATE":
		cost = "%s Energy" % FQU.n(a.get("energyCost", FQData.BATTLE.get("energyDefaultUlt", 100)))
	if cost != "":
		var pill := FQMenu.text(cost, "bold", 11, FQMenu.INK)
		var ps := FQMenu.box(Color("c9a468"), Color(0, 0, 0, 0), 0, 9)
		ps.content_margin_left = 9
		ps.content_margin_right = 9
		ps.content_margin_top = 2
		ps.content_margin_bottom = 2
		pill.add_theme_stylebox_override("normal", ps)
		pill.size_flags_vertical = Control.SIZE_SHRINK_CENTER
		hr.add_child(pill)
	head.add_child(hr)
	v.add_child(head)
	var body := MarginContainer.new()
	body.add_theme_constant_override("margin_left", 12)
	body.add_theme_constant_override("margin_right", 12)
	body.add_theme_constant_override("margin_top", 9)
	body.add_theme_constant_override("margin_bottom", 10)
	var bv := VBoxContainer.new()
	bv.add_theme_constant_override("separation", 8)
	body.add_child(bv)
	var defs := []
	var text := FQText.ability_text(a, "ally", c.element) if label != "PASSIVE" else str(a.get("description", ""))
	bv.add_child(FQMenu.rich(paper(FQUi.rich(text, 13, defs)), 14, BODY))
	for d in defs:
		bv.add_child(_status(paper(d)))
	v.add_child(body)
	return card


## details.status: the status name and "Status details ▾"; opens to show what it does.
func _status(def: String) -> Control:
	var at := def.find(" : ")
	var title := def.substr(0, at) if at >= 0 else def
	var what := def.substr(at + 3) if at >= 0 else ""
	var box := PanelContainer.new()
	var sb := FQMenu.box(Color("e4cf9f"), Color(LINE, 0.6), 1, 8)
	box.add_theme_stylebox_override("panel", sb)
	var v := VBoxContainer.new()
	v.add_theme_constant_override("separation", 0)
	box.add_child(v)
	var summary := Button.new()
	summary.flat = true
	summary.toggle_mode = true
	summary.focus_mode = Control.FOCUS_NONE
	summary.mouse_default_cursor_shape = Control.CURSOR_POINTING_HAND
	summary.custom_minimum_size.y = 30
	var row := HBoxContainer.new()
	row.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	row.offset_left = 10
	row.offset_right = -10
	row.mouse_filter = Control.MOUSE_FILTER_IGNORE
	var t := FQMenu.rich("[b]%s[/b]" % title, 13)
	t.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	t.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	t.mouse_filter = Control.MOUSE_FILTER_IGNORE
	t.autowrap_mode = TextServer.AUTOWRAP_OFF
	row.add_child(t)
	var more := FQMenu.text("Status details ▾", "body", 11, Color("7a5c3a"))
	more.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	row.add_child(more)
	summary.add_child(row)
	v.add_child(summary)
	var text := MarginContainer.new()
	text.add_theme_constant_override("margin_left", 10)
	text.add_theme_constant_override("margin_right", 10)
	text.add_theme_constant_override("margin_bottom", 8)
	text.add_child(FQMenu.rich(what, 13, Color("6b4d2e")))
	text.hide()
	v.add_child(text)
	summary.toggled.connect(func(on):
		text.visible = on
		more.text = "Status details ▴" if on else "Status details ▾")
	return box


## FQUi.rich is coloured for dark panels; on paper the browser uses darker greens, reds and purples.
static func paper(s: String) -> String:
	for pair in [[FQUi.TEXT_GOOD, "1f7a35"], [FQUi.TEXT_BAD, "b3261e"], [FQUi.TEXT_UNIQUE, "7a3db3"], [FQUi.GOLD, "8a4b12"], [FQUi.GOLD_LINE, "6b5233"], [Color("cdb58a"), "6b5233"]]:
		s = s.replace("#" + pair[0].to_html(false), "#" + pair[1])
	return s


## One skin on the profile (.skin): its portrait and name; gold when worn. A locked one is a black silhouette
## with a "?", named "???", and says on hover how to unlock it.
func _skin_button(sk: Dictionary) -> Control:
	var is_locked := FQSkins.locked(sk)
	var on: bool = FQSkins.current(c).id == sk.id
	var b := Button.new()
	b.focus_mode = Control.FOCUS_NONE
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
		close()
		get_viewport().set_input_as_handled()
