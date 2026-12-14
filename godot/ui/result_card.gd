## The end-of-fight screen, as the browser's showResult (js/battle-board.js): a green "Victory!" or red "Defeat"
## ribbon, the stage and its difficulty, a summary line, the stats table, then (victories) the score counting up,
## its grade stamp and the personal best (saved as a new best with its team), and Play again / Change party /
## Export log.
extends Control
class_name FQResultCard

signal again
signal change_party

const PAPER_TOP := Color("f3e2bd")
const PAPER_BOTTOM := Color("e8d1a1")
const FRAME := Color("6d4527")
const INSET := Color("c79a5c")
const DIFF_COLORS := { "easy": Color("3f9a4a"), "medium": Color("e0882a"), "hard": Color("a8323a"), "chaos": Color("7a3fb0") }
const GRADE_COLORS := { "S": Color("c0392b"), "A": Color("c9742a"), "B": Color("2f6b3a"), "C": Color("3b6fb0"), "D": Color("6b5233") }

var card: PanelContainer


## Builds and shows the card over `host`. `fast` makes the score count up in 0.2 s instead of 1.4 s.
## `save` false (screenshots, tests) leaves the saved bests alone.
static func open(host: Control, state: Dictionary, phone: bool, fast: bool, log_data: Dictionary, save := true) -> FQResultCard:
	var r := FQResultCard.new()
	r.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	host.add_child(r)
	r._build(state, phone, fast, log_data, save)
	return r


func _build(state: Dictionary, phone: bool, fast: bool, log_data: Dictionary, save: bool) -> void:
	var shade := ColorRect.new()
	shade.color = Color(0.06, 0.04, 0.02, 0.55)
	shade.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	add_child(shade)
	var won: bool = state.phase == "won"
	var st := FQAuto.battle_stats(state)
	var sc := FQAuto.battle_score(state, st) if won else {}
	var enc: Dictionary = state.get("encounter", {})
	var best := 0.0
	var new_best := false
	if won:
		best = FQRecords.best(enc)
		if sc.total > best:   # a new best: its score, and the team that set it (shown on the stage screen)
			new_best = best > 0
			best = sc.total
			if save:
				FQRecords.save_best(enc, sc, state.allies.map(func(a): return a.name), st.actions)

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
	box.add_theme_constant_override("separation", 4)
	box.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	scroll.add_child(box)

	box.add_child(_ribbon("Victory!" if won else "Defeat", won, phone))
	if enc.get("name"):
		var stage := HBoxContainer.new()
		stage.alignment = BoxContainer.ALIGNMENT_CENTER
		stage.add_theme_constant_override("separation", 10)
		stage.add_child(_flourish())
		stage.add_child(_text(enc.name, 26 if phone else 24, Color("4a2c16"), "CardName"))
		if enc.get("difficulty"):
			stage.add_child(_diff(enc.difficulty))
		stage.add_child(_flourish())
		box.add_child(stage)
	var sub := _text("Cleared in %s actions with %d of %d standing" % [FQU.n(st.actions), st.standing, state.allies.size()] if won
		else "Your party fell. Try a different lineup or order.", 18 if phone else 16, Color("6b5233"), "PopMeta")
	sub.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	box.add_child(sub)
	var table_box := MarginContainer.new()
	table_box.add_theme_constant_override("margin_top", 16)
	table_box.add_theme_constant_override("margin_bottom", 6)
	var table_panel := PanelContainer.new()
	var tsb := StyleBoxFlat.new()
	tsb.bg_color = Color("fff8e4", 0.33)
	tsb.border_color = Color("b9935e")
	tsb.set_border_width_all(1)
	tsb.set_corner_radius_all(4)
	tsb.content_margin_left = 10
	tsb.content_margin_right = 10
	tsb.content_margin_top = 4
	tsb.content_margin_bottom = 4
	table_panel.add_theme_stylebox_override("panel", tsb)
	table_panel.add_child(FQStatTable.make(st, phone))
	table_box.add_child(table_panel)
	box.add_child(table_box)

	if won:
		box.add_child(_score(sc, best, new_best, fast))

	var buttons := HBoxContainer.new()
	buttons.alignment = BoxContainer.ALIGNMENT_CENTER
	buttons.add_theme_constant_override("separation", 12)
	for b in [["Play again", again], ["Change party", change_party], ["Export log", null]]:
		var btn := Button.new()
		btn.text = b[0]
		btn.custom_minimum_size = Vector2(0, 56 if phone else 46)
		btn.add_theme_font_size_override("font_size", 22 if phone else 18)
		if b[1] != null:
			var sig: Signal = b[1]
			btn.pressed.connect(func(): sig.emit())
		else:
			btn.tooltip_text = "Save this fight as a JSON file (every move and the result). Send it to the developer to help balance the game."
			btn.pressed.connect(func(): btn.text = _export(state, sc, log_data))
		buttons.add_child(btn)
	var pad := MarginContainer.new()
	pad.add_theme_constant_override("margin_top", 10)
	pad.add_child(buttons)
	box.add_child(pad)

	# fit: as wide as the content up to 900 px (phone: the screen less 24 px), never taller than 94% of the screen
	var view := get_viewport_rect().size
	var want := box.get_combined_minimum_size()
	var w := view.x - 24 if phone else minf(want.x, minf(view.x * 0.96, 900.0))
	if phone:
		box.custom_minimum_size.x = w - 32
	scroll.custom_minimum_size = Vector2(w - (32 if phone else 72), minf(want.y, view.y * 0.94 - 44))
	card.pivot_offset = card.get_combined_minimum_size() / 2
	card.scale = Vector2(0.85, 0.85)
	card.modulate.a = 0.0
	var tw := create_tween().set_parallel(true).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)
	tw.tween_property(card, "scale", Vector2.ONE, 0.35)
	tw.tween_property(card, "modulate:a", 1.0, 0.2)
	# A Chaos stage cleared: the Chaos skins it rewards, for the party's characters, one popup after another
	if won and save and enc.get("chaos") and enc.get("hardOf"):
		var fresh: Array = FQSkins.check_chaos(enc.hardOf, state.allies.map(func(a): return a.name))
		var next := func(again: Callable) -> void:
			if fresh.is_empty() or not is_inside_tree():
				return
			var f: Dictionary = fresh.pop_front()
			FQSkinPop.open(self, FQData.character(f.character), f.skin, phone).done.connect(func(): again.call(again))
		get_tree().create_timer(0.6).timeout.connect(func(): next.call(next))


## The card: warm paper with a dark brown frame and a gold inner line.
func _paper(phone: bool) -> StyleBox:
	var sb := StyleBoxTexture.new()
	var g := Gradient.new()
	g.set_color(0, PAPER_TOP.lightened(0.15))
	g.set_color(1, PAPER_BOTTOM)
	g.add_point(0.35, PAPER_TOP)
	var gt := GradientTexture2D.new()
	gt.gradient = g
	gt.fill_from = Vector2(0.5, 0)
	gt.fill_to = Vector2(0.5, 1)
	gt.width = 8
	gt.height = 64
	sb.texture = gt
	var frame := StyleBoxFlat.new()
	frame.bg_color = Color(0, 0, 0, 0)
	frame.draw_center = false
	frame.border_color = FRAME
	frame.set_border_width_all(10)
	frame.shadow_color = Color(0, 0, 0, 0.7)
	frame.shadow_size = 24
	frame.shadow_offset = Vector2(0, 12)
	var both := _Layered.new()
	both.layers = [frame, sb]
	both.inset = INSET
	both.content_margin_left = 16 if phone else 36
	both.content_margin_right = 16 if phone else 36
	both.content_margin_top = 22 if not phone else 18
	both.content_margin_bottom = 22 if not phone else 18
	return both


## A green (victory) or red (defeat) ribbon with notched tails behind its ends (.result-ribbon).
func _ribbon(text: String, won: bool, phone: bool, px := 0) -> Control:
	var c := CenterContainer.new()
	var r := _Ribbon.new()
	r.fill = Color("357a41") if won else Color("923131")
	r.shade = Color("1b4222") if won else Color("4e1717")
	var l := _text(text, px if px > 0 else 48 if phone else 44, Color("fff5dc"), "CardName")
	l.add_theme_color_override("font_shadow_color", Color(0, 0, 0, 0.4))
	l.add_theme_constant_override("shadow_offset_y", 2)
	var m := MarginContainer.new()
	m.add_theme_constant_override("margin_left", 46)
	m.add_theme_constant_override("margin_right", 46)
	m.add_theme_constant_override("margin_top", 6)
	m.add_theme_constant_override("margin_bottom", 8)
	m.add_child(l)
	r.add_child(m)
	c.add_child(r)
	return c


func _flourish() -> Control:
	var l := _text("❦", 16, Color("a0703c"), "Body")
	return l


func _diff(d: String) -> Control:
	var l := _text(d, 13, Color.WHITE, "Body")
	l.add_theme_constant_override("outline_size", 1)
	l.add_theme_color_override("font_outline_color", Color.WHITE)
	var sb := StyleBoxFlat.new()
	sb.bg_color = DIFF_COLORS.get(d.to_lower(), Color("6b5233"))
	sb.border_color = Color(0, 0, 0, 0.33)
	sb.set_border_width_all(1)
	sb.set_corner_radius_all(9)
	sb.content_margin_left = 9
	sb.content_margin_right = 9
	l.add_theme_stylebox_override("normal", sb)
	l.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	return l


## "SCORE", the number counting up, the grade stamp (tilted, in its colour) and the best.
func _score(sc: Dictionary, best: float, new_best: bool, fast: bool) -> Control:
	var v := VBoxContainer.new()
	v.alignment = BoxContainer.ALIGNMENT_CENTER
	v.add_theme_constant_override("separation", 0)
	var pad := MarginContainer.new()
	pad.add_theme_constant_override("margin_top", 10)
	pad.add_theme_constant_override("margin_bottom", 14)
	pad.add_child(v)
	var lab := _text("SCORE", 18, Color("6b5233"), "CardName")
	lab.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	v.add_child(lab)
	var num := _text("0", 64, Color("8a4b12"), "CardName")
	num.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	num.add_theme_color_override("font_shadow_color", Color("f5d79a"))
	num.add_theme_constant_override("shadow_offset_x", 0)
	num.add_theme_constant_override("shadow_offset_y", 3)
	num.add_theme_constant_override("outline_size", 2)
	num.add_theme_color_override("font_outline_color", Color("8a4b12"))
	v.add_child(num)
	var total: float = sc.total
	create_tween().tween_method(func(k: float): num.text = FQStatTable.thousands(total * (1 - pow(1 - k, 3))), 0.0, 1.0, 0.2 if fast else 1.4)
	var gc: Color = GRADE_COLORS[sc.grade]
	var grade := _text(sc.grade, 30, gc, "CardName")
	var gsb := StyleBoxFlat.new()
	gsb.bg_color = Color(0, 0, 0, 0)
	gsb.border_color = gc
	gsb.set_border_width_all(3)
	gsb.set_corner_radius_all(6)
	gsb.content_margin_left = 16
	gsb.content_margin_right = 16
	gsb.content_margin_top = 2
	gsb.content_margin_bottom = 2
	grade.add_theme_stylebox_override("normal", gsb)
	grade.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	var gholder := CenterContainer.new()
	gholder.custom_minimum_size.y = 52
	gholder.add_child(grade)
	grade.resized.connect(func(): grade.pivot_offset = grade.size / 2)
	grade.rotation_degrees = -4
	v.add_child(gholder)
	if best > 0:
		var b := _text("New best!" if new_best else "Best: %s" % FQStatTable.thousands(best), 16, Color("6b5233"), "Body")
		b.add_theme_constant_override("outline_size", 1)
		b.add_theme_color_override("font_outline_color", Color("6b5233"))
		b.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
		v.add_child(b)
	return pad


func _text(t: String, px: int, color: Color, variation: String) -> Label:
	var l := FQUi.label(t, variation)
	l.add_theme_font_size_override("font_size", px)
	l.add_theme_color_override("font_color", color)
	l.add_theme_constant_override("outline_size", 0)
	return l


## Saves the fight as JSON in the user folder (user://logs) and opens that folder. Returns the button's new text.
func _export(state: Dictionary, sc: Dictionary, log_data: Dictionary) -> String:
	DirAccess.make_dir_recursive_absolute("user://logs")
	var enc: Dictionary = state.get("encounter", {})
	var stamp := Time.get_datetime_string_from_system().replace(":", "-")
	var path := "user://logs/%s-%s.json" % [str(enc.get("name", "fight")).to_lower().replace(" ", "-"), stamp]
	var data := log_data.duplicate()
	data.merge({ "game": "FloofQuest", "version": FQData.VERSION, "result": state.phase, "actions": state.actionCount,
		"score": sc if not sc.is_empty() else null, "team": state.allies.map(func(a): return a.name),
		"events": state.events, "log": state.get("log", []) })
	var f := FileAccess.open(path, FileAccess.WRITE)
	if f == null:
		return "Export failed"
	f.store_string(JSON.stringify(data, "  "))
	f.close()
	OS.shell_open(ProjectSettings.globalize_path("user://logs"))
	return "Saved"


## Draws several boxes on top of each other, then a 2 px inset line just inside the frame.
class _Layered extends StyleBox:
	var layers: Array
	var inset: Color

	func _draw(ci: RID, rect: Rect2) -> void:
		layers[1].draw(ci, rect.grow(-10))
		layers[0].draw(ci, rect)
		RenderingServer.canvas_item_add_rect(ci, Rect2(rect.position + Vector2(10, 10), Vector2(rect.size.x - 20, 2)), inset)
		RenderingServer.canvas_item_add_rect(ci, Rect2(rect.position + Vector2(10, rect.size.y - 12), Vector2(rect.size.x - 20, 2)), inset)
		RenderingServer.canvas_item_add_rect(ci, Rect2(rect.position + Vector2(10, 10), Vector2(2, rect.size.y - 20)), inset)
		RenderingServer.canvas_item_add_rect(ci, Rect2(rect.position + Vector2(rect.size.x - 12, 10), Vector2(2, rect.size.y - 20)), inset)


## The ribbon band, with darker notched tails tucked behind each end and a hard shadow below.
class _Ribbon extends Container:
	var fill: Color
	var shade: Color

	func _notification(what: int) -> void:
		if what == NOTIFICATION_SORT_CHILDREN:
			for c in get_children():
				fit_child_in_rect(c, Rect2(Vector2.ZERO, size))

	func _get_minimum_size() -> Vector2:
		var m := Vector2.ZERO
		for c in get_children():
			m = m.max(c.get_combined_minimum_size())
		return m

	func _draw() -> void:
		var h := size.y
		var tail := fill.darkened(0.3)
		draw_colored_polygon(PackedVector2Array([Vector2(-22, 10), Vector2(8, 10), Vector2(8, h + 10), Vector2(-22, h + 10), Vector2(-13, h / 2 + 10)]), tail)
		var r := size.x
		draw_colored_polygon(PackedVector2Array([Vector2(r - 8, 10), Vector2(r + 22, 10), Vector2(r + 13, h / 2 + 10), Vector2(r + 22, h + 10), Vector2(r - 8, h + 10)]), tail)
		draw_rect(Rect2(0, 4, r, h), shade)
		draw_rect(Rect2(0, 0, r, h), fill)
		draw_rect(Rect2(0, 0, r, h * 0.45), fill.lightened(0.08))
