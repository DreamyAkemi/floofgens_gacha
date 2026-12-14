## The per-ally stats table of the result screens (a normal fight, or a whole Gauntlet run), as the browser's
## FG.statTable (js/battle-stats-table.js). `st` is shaped like FQAuto.battle_stats' result.
## Columns: face, name (+ ribbons), damage dealt (bar), support (boost / shield / heal bar and parts), taken,
## actions, KOs, best hit; a Party total row at the bottom. Ribbons: Top damage, Best support, Front line, only for
## a single clear winner above zero.
extends VBoxContainer
class_name FQStatTable

const INK := Color("3b2614")
const HEAD := Color("8a5b32")
const MUTED := Color("6b5233")
const RULE := Color("6d4527")
const PARTS := [
	["boosted", "boost", Color("9a6dd0"), Color("6a3fa0"), "Extra damage the others did thanks to this ally's buffs and debuffs"],
	["shielded", "shield", Color("5fa4d2"), Color("2f6f9c"), "Damage soaked by this ally's shields"],
	["healed", "heal", Color("6db96a"), Color("2f7a3a"), "Healing done"],
]
const AWARD_COLORS := { "dmg": Color("c0582a"), "sup": Color("7a4fb0"), "tank": Color("4f6f8a") }

var compact := false   # phone: smaller faces and columns (the table scrolls sideways)
var widths: Array


static func make(st: Dictionary, phone := false) -> Control:
	var t := FQStatTable.new()
	t.compact = phone
	t.build(st)
	if not phone:
		return t
	var scroll := ScrollContainer.new()   # the per-ally columns swipe sideways
	scroll.vertical_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
	scroll.custom_minimum_size.y = t.get_combined_minimum_size().y + 14
	scroll.add_child(t)
	return scroll


static func thousands(v) -> String:
	var s := str(int(round(float(v))))
	var neg := s.begins_with("-")
	if neg:
		s = s.substr(1)
	var out := ""
	while s.length() > 3:
		out = "," + s.right(3) + out
		s = s.left(s.length() - 3)
	return ("-" if neg else "") + s + out


static func short(v: float) -> String:
	if v >= 10000:
		return "%dk" % roundi(v / 1000.0)
	if v >= 1000:
		return "%.1fk" % (v / 1000.0)
	return str(int(v))


static func support(r: Dictionary) -> float:
	return float(r.boosted) + float(r.shielded) + float(r.healed)


func build(st: Dictionary) -> void:
	add_theme_constant_override("separation", 0)
	widths = [44, 150, 170, 170, 62, 62, 48, 70] if not compact else [40, 118, 140, 150, 56, 56, 42, 62]
	var list: Array = st.list
	var top_dealt := 1.0
	var top_sup := 1.0
	for r in list:
		top_dealt = maxf(top_dealt, r.dealt)
		top_sup = maxf(top_sup, support(r))
	var awards := []
	for a in [[func(r): return float(r.dealt), "Top damage", "dmg"], [support, "Best support", "sup"], [func(r): return float(r.taken), "Front line", "tank"]]:
		var best := -INF
		for r in list:
			best = maxf(best, a[0].call(r))
		var who := list.filter(func(r): return a[0].call(r) == best)
		if best > 0 and who.size() == 1:
			awards.append({ "id": who[0].id, "label": a[1], "cls": a[2] })

	# header
	var head := _row()
	head.add_child(_cell(widths[0]))
	head.add_child(_cell(widths[1]))
	for h in [["Damage dealt", 2, false], ["Support", 3, false], ["Taken", 4, true], ["Actions", 5, true], ["KOs", 6, true], ["Best hit", 7, true]]:
		var l := _text(h[0], 14, HEAD, true)
		if h[2]:
			l.horizontal_alignment = HORIZONTAL_ALIGNMENT_RIGHT
		l.custom_minimum_size.x = widths[h[1]]
		head.add_child(l)
	add_child(_framed(head, false, 2))

	var i := 0
	for r in list:
		var row := _row()
		row.add_child(_face(r))
		var who := VBoxContainer.new()
		who.custom_minimum_size.x = widths[1]
		who.add_theme_constant_override("separation", 2)
		who.alignment = BoxContainer.ALIGNMENT_CENTER
		var name_line := HBoxContainer.new()
		name_line.add_child(_text(r.name, 16 if not compact else 15, INK, true))
		if r.get("note"):
			name_line.add_child(_text(r.note, 12, Color("a83c3c") if r.get("down") else MUTED, false))
		who.add_child(name_line)
		for aw in awards.filter(func(x): return x.id == r.id):
			who.add_child(_award(aw))
		row.add_child(who)
		var dmg := StatBar.new()
		dmg.custom_minimum_size = Vector2(widths[2], 22)
		dmg.size_flags_vertical = Control.SIZE_SHRINK_CENTER
		dmg.parts = [[r.dealt / top_dealt, Color("e0974a")]]
		dmg.value = thousands(r.dealt)
		dmg.tooltip_text = "Damage dealt"
		row.add_child(dmg)
		var sup_cell := VBoxContainer.new()
		sup_cell.custom_minimum_size.x = widths[3]
		sup_cell.add_theme_constant_override("separation", 2)
		sup_cell.alignment = BoxContainer.ALIGNMENT_CENTER
		var sup := StatBar.new()
		sup.custom_minimum_size = Vector2(widths[3], 22)
		var sv := support(r)
		sup.value = thousands(sv) if sv > 0 else "–"
		var tips := PackedStringArray()
		var parts_line := HBoxContainer.new()
		parts_line.add_theme_constant_override("separation", 4)
		for p in PARTS:
			var v := float(r[p[0]])
			if v <= 0:
				continue
			sup.parts.append([v / top_sup, p[2]])
			tips.append("%s: %s (%s)" % [p[1], thousands(v), p[4]])
			if parts_line.get_child_count() > 0:
				parts_line.add_child(_text("·", 11, MUTED, false))
			parts_line.add_child(_text("%s %s" % [short(v), p[1]], 11, p[3], false, true))
		sup.tooltip_text = "\n".join(tips) if tips.size() > 0 else "No support this fight"
		sup_cell.add_child(sup)
		if parts_line.get_child_count() > 0:
			sup_cell.add_child(parts_line)
		else:
			parts_line.free()
		row.add_child(sup_cell)
		for col in [[thousands(r.taken), 4, "Damage taken"], [str(int(r.actions)), 5, "Actions taken"], [str(int(r.kills)), 6, "Enemies finished off"], [thousands(r.biggest), 7, "Biggest single hit"]]:
			var n := _text(col[0], 15, INK, false)
			n.horizontal_alignment = HORIZONTAL_ALIGNMENT_RIGHT
			n.custom_minimum_size.x = widths[col[1]]
			n.tooltip_text = col[2]
			n.mouse_filter = Control.MOUSE_FILTER_PASS
			row.add_child(n)
		add_child(_framed(row, i % 2 == 1, 0))
		i += 1

	# party total
	var total := _row()
	total.add_child(_cell(widths[0]))
	var sup_total := 0.0
	var kills := 0.0
	for r in list:
		sup_total += support(r)
		kills += r.kills
	var cells := [["Party", 1, false], [thousands(st.totalDealt), 2, false], [thousands(sup_total), 3, false], [thousands(st.totalTaken), 4, true],
		[str(int(st.actions)), 5, true], [thousands(kills), 6, true], ["", 7, true]]
	for c in cells:
		var l := _text(c[0], 16 if c[1] == 1 else 15, Color("4a2c16"), true)
		l.custom_minimum_size.x = widths[c[1]]
		if c[2]:
			l.horizontal_alignment = HORIZONTAL_ALIGNMENT_RIGHT
		total.add_child(l)
	add_child(_framed(total, false, -2))


## A table row: fixed-width columns, 10 px apart (the browser's grid gap).
func _row() -> HBoxContainer:
	var h := HBoxContainer.new()
	h.add_theme_constant_override("separation", 10 if not compact else 8)
	return h


## Wraps a row with its padding, stripe and rule: rule > 0 a solid line below (header), < 0 a solid line above (total),
## 0 the dashed divider.
func _framed(row: Control, stripe: bool, rule: int) -> Control:
	var p := PanelContainer.new()
	var sb := StyleBoxFlat.new()
	sb.bg_color = Color("8a5b32", 0.063) if stripe else Color(0, 0, 0, 0)
	sb.content_margin_left = 2
	sb.content_margin_right = 2
	sb.content_margin_top = 6
	sb.content_margin_bottom = 6
	sb.border_color = RULE if rule != 0 else Color(RULE, 0.27)
	if rule > 0:
		sb.border_width_bottom = 2
	elif rule < 0:
		sb.border_width_top = 2
	else:
		sb.border_width_bottom = 1
	p.add_theme_stylebox_override("panel", sb)
	p.add_child(row)
	return p


func _cell(w: float) -> Control:
	var c := Control.new()
	c.custom_minimum_size.x = w
	return c


func _text(t: String, px: int, color: Color, display: bool, bold := false) -> Label:
	var l := FQUi.label(t, "CardName" if display else "Body")
	l.add_theme_font_size_override("font_size", px)
	l.add_theme_color_override("font_color", color)
	l.add_theme_constant_override("outline_size", 0)
	if bold:
		l.add_theme_constant_override("outline_size", 1)
		l.add_theme_color_override("font_outline_color", color)
	l.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	return l


func _award(aw: Dictionary) -> Control:
	var l := _text(aw.label.to_upper(), 10, Color.WHITE, false, true)
	var sb := StyleBoxFlat.new()
	sb.bg_color = AWARD_COLORS[aw.cls]
	sb.set_corner_radius_all(8)
	sb.content_margin_left = 7
	sb.content_margin_right = 7
	l.add_theme_stylebox_override("normal", sb)
	l.size_flags_horizontal = Control.SIZE_SHRINK_BEGIN
	return l


## The ally's face in a brown ring with a thin gold halo (.stat-face).
func _face(r: Dictionary) -> Control:
	var d: float = widths[0] - 4
	var host := CenterContainer.new()
	host.custom_minimum_size = Vector2(widths[0], d)
	var disc := Panel.new()
	disc.custom_minimum_size = Vector2(d, d)
	var bg := StyleBoxFlat.new()
	bg.bg_color = Color("6b4a2a")
	bg.set_corner_radius_all(int(d))
	bg.anti_aliasing = true
	disc.add_theme_stylebox_override("panel", bg)
	disc.clip_children = CanvasItem.CLIP_CHILDREN_AND_DRAW
	var art := TextureRect.new()
	art.texture = FQUi.art_of({ "side": "ally", "name": r.name, "char": r.char })
	art.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	art.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_COVERED
	art.anchor_left = -0.15
	art.anchor_right = 1.15
	art.anchor_bottom = 1.3
	disc.add_child(art)
	var ring := Panel.new()
	var rb := StyleBoxFlat.new()
	rb.draw_center = false
	rb.border_color = RULE
	rb.set_border_width_all(3)
	rb.set_corner_radius_all(int(d))
	rb.shadow_color = Color("e8c88c")
	rb.shadow_size = 2
	rb.anti_aliasing = true
	ring.add_theme_stylebox_override("panel", rb)
	ring.set_anchors_preset(Control.PRESET_FULL_RECT)
	disc.add_child(ring)
	host.add_child(disc)
	return host


## A rounded bar: a faint track, coloured parts left to right (fractions of the column's best), the number on the right.
class StatBar extends Control:
	var parts := []   # [fraction, colour]
	var value := ""

	func _init() -> void:
		mouse_filter = Control.MOUSE_FILTER_PASS

	func _draw() -> void:
		var r := size.y / 2
		var track := StyleBoxFlat.new()
		track.bg_color = Color("6d4527", 0.13)
		track.set_corner_radius_all(int(r))
		track.anti_aliasing = true
		draw_style_box(track, Rect2(Vector2.ZERO, size))
		var x := 0.0
		for i in parts.size():
			var w := clampf(parts[i][0], 0, 1) * size.x
			if w <= 0:
				continue
			var sb := StyleBoxFlat.new()
			sb.bg_color = parts[i][1]
			sb.anti_aliasing = true
			if x == 0:
				sb.corner_radius_top_left = int(r)
				sb.corner_radius_bottom_left = int(r)
			if i == parts.size() - 1:
				sb.corner_radius_top_right = int(r)
				sb.corner_radius_bottom_right = int(r)
			draw_style_box(sb, Rect2(x, 0, minf(w, size.x - x), size.y))
			x += w
		var font := get_theme_font("font", "Body")
		var px := 13
		var w2 := font.get_string_size(value, HORIZONTAL_ALIGNMENT_LEFT, -1, px).x
		var base := Vector2(size.x - 8 - w2, (size.y + font.get_ascent(px) - font.get_descent(px)) / 2)
		draw_string_outline(font, base, value, HORIZONTAL_ALIGNMENT_LEFT, -1, px, 4, Color("fff8e4"))
		draw_string(font, base, value, HORIZONTAL_ALIGNMENT_LEFT, -1, px, INK)
