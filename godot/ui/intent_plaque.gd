## What an enemy will do on its turn, on a painted plaque above its card: the move's element, its name, an
## arrow and who it is aimed at (their faces; three silhouettes for the whole party). A move that lands on a
## weakness turns the plaque red with a warning mark; a heavy blow also shows how much HP it would take.
## Hover or long press for the full move and estimated damage.
extends Control
class_name FQIntentPlaque

signal hovered(plaque: FQIntentPlaque, on: bool)

const H := 40.0

var enemy: Dictionary
var state: Dictionary
var compact := false
var patch: FQPainted
var row: HBoxContainer
var heavy_hit: Array = []     # the allies a heavy move would hit (their cards pulse red)


func setup(e: Dictionary, st: Dictionary, small := false) -> void:
	enemy = e
	state = st
	compact = small
	custom_minimum_size.y = H
	mouse_filter = Control.MOUSE_FILTER_PASS
	patch = FQPainted.make(FQPainted.control_params(FQMenu.PAPER),Vector4.ZERO,10)
	patch.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	add_child(patch)
	row = HBoxContainer.new()
	row.set_anchors_preset(Control.PRESET_FULL_RECT)
	row.offset_left = 7
	row.offset_right = -7
	row.alignment = BoxContainer.ALIGNMENT_CENTER
	row.add_theme_constant_override("separation", 4)
	row.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(row)
	var p := FQInfoPopup.attach(self, info)
	p.hover_in.connect(func(): hovered.emit(self, true))
	p.hover_out.connect(func(): hovered.emit(self, false))
	refresh()


## Who the move will really go for: null for the whole party; a taunter pulls a single-target move onto itself.
static func targets_of(st: Dictionary, e: Dictionary):
	var move: Dictionary = e.intent.move
	if move.get("target") == "allEnemies":
		return null
	var taunter = FQB.find_taunter(st, e)
	if taunter != null:
		return [taunter]
	var out := []
	for id in e.intent.targetIds:
		for u in st.allies + st.summons:
			if u.id == id and u.alive:
				out.append(u)
	return out


func refresh() -> void:
	FQUi.clear(row)
	heavy_hit = []
	var it = enemy.get("intent")
	var live: bool = enemy.alive and it != null and it.get("move") != null and FQU.includes(state.enemies, enemy)
	visible = live
	if not live:
		return
	var move: Dictionary = it.move
	var targets = targets_of(state, enemy)
	var danger: bool = move.get("damageType") != null and targets != null and FQB.cover_redirect(state, targets).any(func(t): return t.get("weakness") == move.get("element"))
	var share := -1.0
	if move.get("heavy") and move.get("damageType") != null:
		heavy_hit = FQB.cover_redirect(state, targets) if targets != null else state.allies.filter(func(a): return a.alive)
		for t in heavy_hit:
			share = max(share, FQB.expected_hit(state, enemy, move, t).amount / t.maxHp)
	var red := danger or share >= 0
	patch.recolor(Color("f4aa79") if red else FQMenu.PAPER)
	var fs := 17 if compact else 15
	if move.get("element") != null:
		row.add_child(FQUi.icon_rect(FQUi.element_icon(move.element), 16))
	if red:
		var w := FQUi.icon_rect(FQUi.glyph("warn"), 14)
		w.modulate = Color("8a1f12")
		row.add_child(w)
	var name_l := FQUi.label(str(move.get("name", "?")), "PlaqueText")
	name_l.add_theme_font_size_override("font_size", fs)
	name_l.add_theme_color_override("font_color", Color("6a1a0e") if red else Color("2a1608"))
	name_l.add_theme_constant_override("outline_size", 0)
	name_l.size_flags_horizontal = Control.SIZE_SHRINK_CENTER
	row.add_child(name_l)
	var arrow := FQUi.icon_rect(FQUi.glyph("arrow"), 12)
	arrow.modulate = Color("5a3a1e")
	row.add_child(arrow)
	row.add_child(_faces(move, targets))
	if share >= 0:
		var chip := PanelContainer.new()
		chip.theme_type_variation = "Chip"
		var sb := StyleBoxFlat.new()
		sb.bg_color = Color("2a0b06")
		sb.set_corner_radius_all(4)
		sb.content_margin_left = 4
		sb.content_margin_right = 4
		chip.add_theme_stylebox_override("panel", sb)
		var l := FQUi.label("%s-%s%%" % ["" if targets != null else "up to ", FQU.n(FQU.round_js(share * 100))], "ChipText")
		l.add_theme_color_override("font_color", Color("ffd0c2"))
		chip.add_child(l)
		row.add_child(chip)
	# a long name squeezes: the name gives way, never the faces
	var natural: float = name_l.get_minimum_size().x
	var room: float = size.x - 14 - (row.get_combined_minimum_size().x - natural)
	if natural > room:
		name_l.add_theme_font_size_override("font_size",clampi(floori(fs*room/natural),13,fs))
		name_l.clip_text = true
		name_l.text_overrun_behavior = TextServer.OVERRUN_TRIM_ELLIPSIS
		name_l.custom_minimum_size.x = max(30.0, room)


func _faces(move: Dictionary, targets) -> Control:
	var sz := Vector2(31, 22) if compact else Vector2(38, 27)
	var box := HBoxContainer.new()
	box.add_theme_constant_override("separation", -12)
	box.mouse_filter = Control.MOUSE_FILTER_IGNORE
	if move.get("target") == "self":
		var allies := (move.get("effects", []) as Array).any(func(x): return x.get("to") == "allies")
		box.add_child(FQFace.group(sz, true) if allies else FQFace.of(enemy, sz))
	elif targets == null:
		box.add_child(FQFace.group(sz))
	else:
		for t in targets:
			box.add_child(FQFace.of(t, sz))
	return box


## The full move: what it does, and how hard it would hit each target right now.
func info() -> String:
	var it = enemy.get("intent")
	if not enemy.alive or it == null or it.get("move") == null:
		return ""
	var move: Dictionary = it.move
	var targets = targets_of(state, enemy)
	var kind := "Support"
	if move.get("damageType") != null:
		kind = "%s · %s" % ["Magic" if move.damageType == "magic" else "Physical", move.get("element")]
	var out := "[font_size=19][color=#f2c14e]%s[/color][/font_size]\n[i][color=#d9b97a]%s · %s[/color][/i]\n%s" % [
		FQUi._esc(move.name), FQUi._esc(enemy.name), kind, FQUi.rich(FQText.describe_ability(move, "enemy"))]
	if move.get("damageType") != null:
		out += "\n[color=#d9b97a]Estimated damage to %s[/color]" % ("its target" if targets != null else "each of you")
		var list: Array = targets if targets != null else state.allies.filter(func(a): return a.alive)
		for t in list:
			var real = t if move.get("target") == "allEnemies" else FQB.cover_redirect(state, [t])[0]
			var d := FQB.expected_hit(state, enemy, move, real)
			var who: String = t.name if FQU.same(real, t) else "%s (covered: %s takes it)" % [t.name, real.name]
			out += "\n  %s  [b]%s[/b]%s" % [FQUi._esc(who), FQU.n(d.amount), " [color=#ffb36a]weakness![/color]" if d.get("weak") else ""]
		if targets != null and FQB.provoker(state, enemy) != null:
			out += "\n[i]Provoked: it must target %s.[/i]" % FQB.provoker(state, enemy).name
		elif targets != null and FQB.find_taunter(state, enemy) != null:
			out += "\n[i]A taunt is forcing this target.[/i]"
		elif move.get("target") == "enemy" and FQData.HABITS.has(enemy.get("habit")):   # how it picks its target
			out += "\n[i]%s: %s[/i]" % [FQData.HABITS[enemy.habit].name, FQData.HABITS[enemy.habit].text]
	var trait_text = FQB.enemy_def(enemy).get("trait")
	if trait_text:
		out += "\n[i]%s[/i]" % FQUi._esc(trait_text)
	return out
