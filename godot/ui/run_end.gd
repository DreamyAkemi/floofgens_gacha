## The end of a Gauntlet run, as the browser's showRunEnd (js/endless-ui.js): "Gauntlet cleared!" or "Run over",
## the summary numbers, the whole run per ally (the result screen's stats table), one tile per round, the perks
## taken as chips by rarity (tap or hover one for what it does), then New run / Gauntlet menu / Export log.
extends FQResultCard
class_name FQRunEnd

signal new_run
signal menu

const TILE_BG := Color(0.357, 0.227, 0.118, 0.08)
const TILE_EDGE := Color(0.788, 0.643, 0.416, 0.53)

var run: Dictionary
var phone := false
var u := 1.0


static func open_end(host: Control, p_run: Dictionary, state: Dictionary, p_phone: bool) -> FQRunEnd:
	var r := FQRunEnd.new()
	r.run = p_run
	r.phone = p_phone
	r.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	host.add_child(r)
	r._render(state)
	return r


func _render(state: Dictionary) -> void:
	var view := get_viewport_rect().size
	u = view.x / 450.0 if phone else 1.0
	var E: Dictionary = FQData.ENDLESS
	var rounds: int = int(E.rounds)
	var won: bool = run.status == "won"
	var shade := ColorRect.new()
	shade.color = Color(0.06, 0.04, 0.02, 0.55)
	shade.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	add_child(shade)
	var center := CenterContainer.new()
	center.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	add_child(center)
	card = PanelContainer.new()
	card.add_theme_stylebox_override("panel", _paper(phone))
	center.add_child(card)
	var scroll := ScrollContainer.new()
	scroll.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
	card.add_child(scroll)
	var box := VBoxContainer.new()
	box.add_theme_constant_override("separation", int(3 * u))
	box.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	scroll.add_child(box)
	var cw := view.x - 24 if phone else minf(view.x * 0.97, 1240.0)
	var inner := cw - (32 if phone else 80) - 20
	box.custom_minimum_size.x = inner

	box.add_child(_ribbon("Gauntlet cleared!" if won else "Run over", won, phone, int(30 * u) if phone else 0))
	var sub := FQMenu.rich("[center][i]%s[/i][/center]" % ("All %d rounds beaten!" % rounds if won else "Your party fell in [b]Round %s[/b]." % FQU.n(run.round)),
		int(16 * u), Color("4a2c16"))
	sub.add_theme_font_override("bold_italics_font", FQMenu.font("bold"))
	sub.add_theme_font_size_override("bold_italics_font_size", int(16 * u))
	box.add_child(sub)

	# the summary numbers
	var R: Dictionary = run.stats if run.get("stats") else { "allies": [], "totalDealt": 0.0, "totalTaken": 0.0 }
	var st := _table_stats(R)
	var sum := func(k: String) -> float:
		var t := 0.0
		for r in st.list:
			t += float(r.get(k, 0.0))
		return t
	var cleared: int = rounds if won else int(run.round) - 1
	var tiles := [["Rounds cleared", "%d / %d" % [cleared, rounds]], ["Actions", FQStatTable.thousands(run.get("actions", 0))],
		["Damage dealt", FQStatTable.thousands(R.totalDealt)], ["Healing", FQStatTable.thousands(sum.call("healed"))],
		["Shields soaked", FQStatTable.thousands(sum.call("shielded"))], ["Enemies defeated", FQStatTable.thousands(sum.call("kills"))],
		["Mini-bosses", FQU.n(float(run.get("miniDrops", 0)) if run.get("miniDrops") != null else 0.0)], ["Perks", str(run.items.size())]]
	var stats := GridContainer.new()
	stats.columns = 2 if phone else 8
	stats.add_theme_constant_override("h_separation", int(8 * u))
	stats.add_theme_constant_override("v_separation", int(8 * u))
	for t in tiles:
		stats.add_child(_stat_tile(t[0], t[1], (inner - 7 * 8.0) / 8.0 if not phone else 0.0))
	var stats_c := CenterContainer.new()
	stats_c.add_child(stats)
	var stats_m := MarginContainer.new()
	stats_m.add_theme_constant_override("margin_top", int(6 * u))
	stats_m.add_theme_constant_override("margin_bottom", int(2 * u))
	stats_m.add_child(stats_c)
	box.add_child(stats_m)

	box.add_child(_head("Whole run, per ally"))
	var table_panel := PanelContainer.new()
	var tsb := FQMenu.box(Color("fff8e4", 0.33), Color("b9935e"), 1, 4)
	tsb.content_margin_left = 10
	tsb.content_margin_right = 10
	tsb.content_margin_top = 4
	tsb.content_margin_bottom = 4
	table_panel.add_theme_stylebox_override("panel", tsb)
	table_panel.add_child(FQStatTable.make(st, phone))
	box.add_child(table_panel)

	# one small tile per round: how long it took and the damage both ways
	box.add_child(_head("Rounds"))
	var grid := GridContainer.new()
	grid.columns = 5 if phone else 10
	grid.add_theme_constant_override("h_separation", int(6 * u))
	grid.add_theme_constant_override("v_separation", int(6 * u))
	var tile_w := (inner - (grid.columns - 1) * 6.0 * u) / grid.columns
	for h in run.history:
		grid.add_child(_round_tile("R%s" % FQU.n(h.round), [["%s actions" % FQU.n(h.actions), Color("6b5233")],
			["%s dealt" % FQStatTable.thousands(h.get("dealt", 0)), Color("a3561f")], ["%s taken" % FQStatTable.thousands(h.get("taken", 0)), Color("4f6f8a")]], tile_w, false))
	if not won:
		grid.add_child(_round_tile("R%s" % FQU.n(run.round), [["Fell here", Color("6b5233")]], tile_w, true))
	if grid.get_child_count() == 0:
		box.add_child(FQMenu.text("No round cleared.", "body", int(13 * u), FQMenu.MUTED))
	else:
		box.add_child(grid)

	# the perks, as chips by rarity
	box.add_child(_head("Perks"))
	var any := false
	for tier in ["bronze", "silver", "gold", "prismatic"]:
		var ids: Array = run.items.filter(func(id): return FQData.ENDLESS_ITEMS[id].tier == tier)
		if ids.is_empty():
			continue
		any = true
		var row := HBoxContainer.new()
		row.add_theme_constant_override("separation", int(6 * u))
		var T: Dictionary = E.tiers[tier]
		var tl := FQMenu.text(T.name, "display", int(13 * u), Color(T.color).darkened(0.25))
		tl.custom_minimum_size.x = 84 * u
		tl.horizontal_alignment = HORIZONTAL_ALIGNMENT_RIGHT
		tl.size_flags_vertical = Control.SIZE_SHRINK_BEGIN
		var tl_m := MarginContainer.new()
		tl_m.add_theme_constant_override("margin_top", int(5 * u))
		tl_m.add_theme_constant_override("margin_right", int(6 * u))
		tl_m.add_child(tl)
		row.add_child(tl_m)
		var chips := HFlowContainer.new()
		chips.add_theme_constant_override("h_separation", int(6 * u))
		chips.add_theme_constant_override("v_separation", int(6 * u))
		chips.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		for id in ids:
			chips.add_child(_chip(id, tier, T.name))
		row.add_child(chips)
		box.add_child(row)
	if not any:
		box.add_child(FQMenu.text("No perks taken.", "body", int(13 * u), FQMenu.MUTED))

	var buttons := HBoxContainer.new()
	buttons.alignment = BoxContainer.ALIGNMENT_CENTER
	buttons.add_theme_constant_override("separation", int(12 * u))
	var b_new := FQMenu.button("New run", true, int(15 * u), 42 * u)
	b_new.pressed.connect(func(): new_run.emit())
	buttons.add_child(b_new)
	var b_menu := FQMenu.button("Gauntlet menu", false, int(15 * u), 42 * u)
	b_menu.pressed.connect(func(): menu.emit())
	buttons.add_child(b_menu)
	var b_log := FQMenu.button("Export log", false, int(15 * u), 42 * u)
	b_log.tooltip_text = "Save this round as a fight log"
	b_log.pressed.connect(func(): b_log.text = _export(state, {}, { "seed": int(run.roundPlan.seed) if run.get("roundPlan") else 0,
		"endless": { "round": run.round, "items": run.items, "status": run.status } }))
	buttons.add_child(b_log)
	var pad := MarginContainer.new()
	pad.add_theme_constant_override("margin_top", int(10 * u))
	pad.add_child(buttons)
	box.add_child(pad)

	scroll.custom_minimum_size.x = inner
	card.modulate.a = 0.0
	_fit.call_deferred(scroll, box, view)


func _fit(scroll: ScrollContainer, box: Control, view: Vector2) -> void:
	if not is_inside_tree():
		return
	await get_tree().process_frame
	if not is_instance_valid(scroll) or not is_inside_tree():
		return
	scroll.custom_minimum_size.y = minf(box.get_combined_minimum_size().y, view.y * 0.94 - 44)
	await get_tree().process_frame
	if not is_inside_tree():
		return
	card.pivot_offset = card.size / 2
	card.scale = Vector2(0.85, 0.85)
	var tw := create_tween().set_parallel(true).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)
	tw.tween_property(card, "scale", Vector2.ONE, 0.35)
	tw.tween_property(card, "modulate:a", 1.0, 0.2)


## The whole run per ally, shaped as FQAuto.battle_stats so the result screen's table draws it.
func _table_stats(R: Dictionary) -> Dictionary:
	var list := []
	for i in run.team.size():
		var a: Dictionary = run.allies[i]
		var mx := FQEndless.max_hp_of(run, i)
		var now: float = mx if a.get("hp") == null else a.hp
		var row := { "id": "ally%d" % i, "name": run.team[i], "char": FQData.character(run.team[i]),
			"note": "%s / %s HP" % [FQU.n(now), FQU.n(mx)] if a.alive else "Down", "down": not a.alive,
			"dealt": 0.0, "taken": 0.0, "healed": 0.0, "actions": 0.0, "ultimates": 0.0, "kills": 0.0, "weakHits": 0.0,
			"biggest": 0.0, "boosted": 0.0, "shielded": 0.0 }
		if i < R.allies.size():
			row.merge(R.allies[i], true)
		list.append(row)
	return { "list": list, "totalDealt": R.totalDealt, "totalTaken": R.totalTaken, "actions": float(run.get("actions", 0)) }


func _tile_box(pad: Vector4, radius: float) -> StyleBoxFlat:
	var sb := FQMenu.box(TILE_BG, TILE_EDGE, 1, int(radius))
	sb.content_margin_left = pad.x
	sb.content_margin_top = pad.y
	sb.content_margin_right = pad.z
	sb.content_margin_bottom = pad.w
	return sb


## A summary number (.ee-stat): small caps label over the value.
func _stat_tile(label: String, value: String, w: float) -> Control:
	var p := PanelContainer.new()
	p.add_theme_stylebox_override("panel", _tile_box(Vector4(12, 3, 12, 4) * u, 10 * u))
	p.custom_minimum_size.x = maxf(w, 120.0 * u) if not phone else (get_viewport_rect().size.x - 24 - 32 - 20 - 8 * u) / 2.0 - 1
	var v := VBoxContainer.new()
	v.add_theme_constant_override("separation", 0)
	p.add_child(v)
	var l := FQMenu.text(label, "display700", int(12 * u), FQMenu.MUTED)
	l.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	v.add_child(l)
	var n := FQMenu.text(value, "display", int(20 * u), FQMenu.INK)
	n.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	v.add_child(n)
	return p


## A section heading (.ee-head): small caps on the left, a thin rule below.
func _head(t: String) -> Control:
	var v := VBoxContainer.new()
	v.add_theme_constant_override("separation", int(2 * u))
	var m := MarginContainer.new()
	m.add_theme_constant_override("margin_top", int(6 * u))
	m.add_child(FQMenu.text(t, "display", int(18 * u), FQMenu.BROWN))
	v.add_child(m)
	var rule := ColorRect.new()
	rule.color = Color("b9935e", 0.53)
	rule.custom_minimum_size.y = 1
	v.add_child(rule)
	return v


## One round (.ee-round): "R3", then its lines; the round the party fell in is tinted red.
func _round_tile(title: String, lines: Array, w: float, lost: bool) -> Control:
	var p := PanelContainer.new()
	var sb := _tile_box(Vector4(8, 4, 8, 5) * u, 8 * u)
	if lost:
		sb.bg_color = Color(0.659, 0.235, 0.235, 0.09)
		sb.border_color = Color(0.659, 0.235, 0.235, 0.53)
	p.add_theme_stylebox_override("panel", sb)
	p.custom_minimum_size.x = w
	var v := VBoxContainer.new()
	v.add_theme_constant_override("separation", -4)
	p.add_child(v)
	v.add_child(FQMenu.text(title, "display", int(16 * u), Color("8a2d2d") if lost else FQMenu.INK))
	for l in lines:
		v.add_child(FQMenu.text(l[0], "body", int(12 * u), l[1], true))
	return p


## A perk taken (.ee-chip): its tier icon and name on a pill rimmed in the tier's colour; tap for what it does.
func _chip(id: String, tier: String, tier_name: String) -> Control:
	var it: Dictionary = FQData.ENDLESS_ITEMS[id]
	var c := FQTierBox.make(tier, Vector4(4, 3, 10, 3) * u, 14 * u, 2 * u, Color("fffaf0"), Color("fffaf0"),
		0.0, Color("c98a4b") if tier == "bronze" else Color(0, 0, 0, 0))
	var h := HBoxContainer.new()
	h.add_theme_constant_override("separation", int(5 * u))
	h.mouse_filter = Control.MOUSE_FILTER_IGNORE
	c.add_child(h)
	h.add_child(FQUi.icon_rect(FQUi.tex(FQEndless.item_icon(id)), 20 * u))
	var n := FQMenu.text(it.name, "bold", int(13 * u), FQMenu.INK)
	n.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	h.add_child(n)
	c.mouse_default_cursor_shape = Control.CURSOR_HELP
	var info := "[b]%s · %s[/b]\n%s" % [FQUi._esc(it.name), tier_name, FQUi._esc(it.text)]
	FQInfoPopup.attach(c, func(): return info)
	return c
