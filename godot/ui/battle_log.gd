## The battle log: a parchment scroll of what happened, newest at the bottom, each line led by the face of the
## unit it is about (when the line starts with a name on the board). On a phone it opens over the board
## from a corner button and has a close button.
extends PanelContainer
class_name FQBattleLog

signal closed

var scroll: ScrollContainer
var tail: MarginContainer
var lines: VBoxContainer
var close_btn: FQRoundButton
var title: Label
var shown := 0
var font_px := 15


func _ready() -> void:
	var padding := StyleBoxEmpty.new()
	padding.set_content_margin_all(22)
	add_theme_stylebox_override("panel", padding)
	var paper := FQAsc.card(0,Vector4.ZERO)
	paper.show_behind_parent = true
	paper.mat.set_shader_parameter("shadow_alpha",0.35)
	add_child(paper)
	sort_children.connect(func():
		paper.position = Vector2.ZERO
		paper.size = size)
	mouse_filter = Control.MOUSE_FILTER_STOP
	var col := VBoxContainer.new()
	col.add_theme_constant_override("separation", 6)
	add_child(col)
	var head := HBoxContainer.new()
	title = FQUi.label("Battle log", "Display")
	title.add_theme_font_size_override("font_size", 21)
	title.add_theme_constant_override("outline_size", 0)
	title.add_theme_color_override("font_color", FQMenu.INK)
	title.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	head.add_child(title)
	close_btn = FQRoundButton.make("close", "Close the log", 30)
	close_btn.pressed.connect(func(): closed.emit())
	close_btn.visible = false
	head.add_child(close_btn)
	col.add_child(head)
	var rule := ColorRect.new()
	rule.color = Color(FQMenu.BROWN,0.42)
	rule.custom_minimum_size.y = 1
	col.add_child(rule)
	scroll = ScrollContainer.new()
	scroll.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
	scroll.size_flags_vertical = Control.SIZE_EXPAND_FILL
	col.add_child(scroll)
	lines = VBoxContainer.new()
	lines.add_theme_constant_override("separation", 5)
	lines.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	tail = MarginContainer.new()
	tail.size_flags_horizontal = SIZE_EXPAND_FILL
	scroll.add_child(tail)
	tail.add_child(lines)


func reset() -> void:
	FQUi.clear(lines)
	shown = 0


func configure(portrait: bool) -> void:
	close_btn.visible = portrait
	font_px = 25 if portrait else 17
	title.add_theme_font_size_override("font_size", 32 if portrait else 21)
	if portrait:
		close_btn.custom_minimum_size = Vector2(62,62)


## Add the engine's new log lines. units: everyone on the board (to find the face for a line).
func add_from(st: Dictionary, units: Array) -> void:
	var added := false
	for i in range(shown, st.log.size()):
		_line(str(st.log[i]), units)
		added = true
	shown = st.log.size()
	while lines.get_child_count() > 80:
		var old := lines.get_child(0)
		lines.remove_child(old)
		old.queue_free()
	if added:
		to_bottom()


## Show the newest lines (also when the log opens: while hidden it can't scroll).
func to_bottom() -> void:
	for i in 2:
		if not is_inside_tree():   # the layout was replaced (a new fight or round) before it scrolled
			return
		await get_tree().process_frame
	# Pad the bottom by the unused fraction of a row so the first visible entry is whole.
	if not is_inside_tree() or not is_visible_in_tree(): return
	var start := lines.size.y - scroll.size.y
	var extra := 0
	if start > 0:
		for row in lines.get_children():
			if row.position.y >= start:
				extra = ceili(row.position.y-start)
				break
	tail.add_theme_constant_override("margin_bottom",extra)
	await get_tree().process_frame
	if is_inside_tree(): scroll.scroll_vertical = int(scroll.get_v_scroll_bar().max_value)


func _line(raw: String, units: Array) -> void:
	var sub := raw.begins_with(" ")     # an indented line belongs to the one above it
	var text := raw.strip_edges().replace(" None damage", " damage")
	var row := HBoxContainer.new()
	row.add_theme_constant_override("separation", 7)
	var who = null
	var best := 0
	for u in units:
		if text.begins_with(u.name) and u.name.length() > best:
			who = u
			best = u.name.length()
	var system := who == null
	if who != null:
		var f := FQFace.of(who, Vector2(24, 18) if sub else Vector2(30, 22))
		f.size_flags_vertical = Control.SIZE_SHRINK_BEGIN
		row.add_child(f)
	var t := FQMenu.rich("",font_px,FQMenu.INK)
	t.bbcode_enabled = true
	t.fit_content = true
	t.scroll_active = false
	t.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	t.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	t.add_theme_font_size_override("normal_font_size", font_px)
	t.add_theme_font_size_override("bold_font_size", font_px)
	t.add_theme_font_size_override("italics_font_size", font_px)
	t.mouse_filter = Control.MOUSE_FILTER_PASS
	if sub:
		row.add_theme_constant_override("separation", 6)
		var pad := Control.new()
		pad.custom_minimum_size.x = 14
		row.add_child(pad)
		row.move_child(pad, 0)
	if system:
		t.text = "[i][color=#674326]%s[/color][/i]" % FQUi._esc(text)
	else:
		t.text = "[b]%s[/b]%s" % [FQUi._esc(who.name), preload("res://ui/hero_sheet.gd").paper(FQUi.rich(text.substr(who.name.length())))]
	row.add_child(t)
	lines.add_child(row)
