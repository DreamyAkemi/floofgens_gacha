## One unit on the battle board, in the browser game's card look: the parchment frame (or an Ascended or
## Chaos skin's frame), a living portrait, the name, the painted HP bar with its Shield, buffs down the left
## edge and debuffs down the right (a character's own effects bigger, in front), and per side:
##   ally:  role badge (bottom left), ultimate gauge (bottom right), unique resource under the card
##   enemy: A/B letter medallion (top left), weakness pill under the card, Boss / Mini-boss tag
## The card only shows things. The screen says what (show / refresh / set_hp / set_state) and plays the
## motions (hit, lunge, dodge, fall, rise). Taps, long presses and right clicks come out as signals.
extends Control
class_name FQCard

signal tapped(card: FQCard, touch: bool)
signal profile_requested(card: FQCard)
signal hovered(card: FQCard, on: bool)

const W := 200.0
const H := 238.0
const BOSS_W := 240.0

@onready var glow: Panel = $Glow
@onready var art: TextureRect = $Inner/ArtBox/Art
@onready var frame: TextureRect = $Frame
@onready var frame_gold: TextureRect = $FrameGold
@onready var name_label: Label = $Name
@onready var hp_bar: FQHpBar = $Hp
@onready var buffs: Control = $Buffs
@onready var debuffs: Control = $Debuffs
@onready var weak: PanelContainer = $Weak
@onready var letter: Control = $Letter
@onready var role: Panel = $Role
@onready var sigil: TextureRect = $Role/Sigil
@onready var ult: FQUltGauge = $Ult
@onready var unique: Control = $Unique
@onready var beads: HBoxContainer = $Beads
@onready var summons: VBoxContainer = $Summons
@onready var rank: PanelContainer = $Rank

var unit: Dictionary
var uid := ""
var down := false
var active := false
var targetable := false
var element_col := Color.WHITE
var mat: ShaderMaterial
var lift := 0.0                 # how far the card rises (active, hovered target)
var reach_left := 0.0           # how far the status icons stick out past each edge (the slot makes room)
var reach_right := 0.0
var _glow_tween: Tween
var _move: Tween
var _hover := false
var board_state: Dictionary     # the fight (for summons)
var burrowed := false           # underground (the Dune Tyrant): sunk into the sand, out of reach
var enraged := false            # a boss below its enrage line: a pulsing red rim
var asleep := false             # "Zz" drifting up
var _sand: Control
var _rage: Panel
var _rage_tween: Tween
var _zzz_tween: Tween
var orb: FQChaosOrb             # the Chaos Orb, when this card carries it


func _ready() -> void:
	# Keep the original hit area while the sigil sits on light paper over any stage.
	role.add_theme_stylebox_override("panel", FQMenu.box(Color("fff1d2"), FQUi.BROWN, 2, 20))


func show_unit(u: Dictionary, st: Dictionary) -> void:
	unit = u
	board_state = st
	uid = u.id
	var ally: bool = u.side == "ally"
	var boss := FQUi.is_boss(u)
	size = Vector2(BOSS_W if boss else W, H)
	custom_minimum_size = size
	pivot_offset = size / 2
	element_col = FQUi.element_color(u.get("element")) if ally else FQUi.ENEMY_RED
	art.texture = FQUi.art_of(u)
	if not ally and FQUi.painted_path(u) == null:   # a drawn blob sits smaller in the window
		art.anchor_left = 0.12
		art.anchor_right = 0.88
		art.anchor_top = 0.1
		art.anchor_bottom = 0.78
	mat = FQUi.living_material(element_col)
	art.material = mat
	name_label.text = u.name

	var kind := FQUi.frame_kind(u)
	frame.texture = FQUi.tex("ui/frame-chaos" if kind == "chaos" else "ui/frame-ascended" if kind == "ascended" else "ui/card-frame")
	frame.material = FQUi.tint_material()
	frame_gold.visible = kind == "ascended"
	if kind == "ascended":
		frame_gold.texture = FQUi.tex("ui/frame-ascended-gold")
		var shimmer := create_tween().set_loops()
		frame_gold.modulate = Color(1.0, 0.95, 0.7, 0.55)
		shimmer.tween_property(frame_gold, "modulate:a", 1.0, 1.4).set_trans(Tween.TRANS_SINE)
		shimmer.tween_property(frame_gold, "modulate:a", 0.55, 1.4).set_trans(Tween.TRANS_SINE)
	name_label.theme_type_variation = "CardNameLight" if kind == "chaos" else "CardName"

	hp_bar.setup(not ally)
	hp_bar.show_now(u.hp, FQB.shield_total(u), u.maxHp)
	FQInfoPopup.attach(hp_bar, _shield_info)

	role.visible = ally
	ult.visible = ally
	letter.visible = not ally
	weak.visible = not ally
	if ally:
		sigil.texture = FQUi.role_sigil(u)
		sigil.texture_filter = CanvasItem.TEXTURE_FILTER_LINEAR_WITH_MIPMAPS
		FQInfoPopup.attach(role, func(): return "[b]%s[/b]" % FQUi.role_caption(u))
		ult.set_pyre(FQU.truthy(FQUi.dig(u, ["kit", "ultimate", "pyre"])))
		FQInfoPopup.attach(ult, _ult_info)
		FQInfoPopup.attach(unique, _unique_info)
		FQInfoPopup.attach(beads, _unique_info)
	else:
		_letter(String.chr(65 + int(u.slot)))
		for el in u.get("weaknesses", []):
			weak.get_node("Icons").add_child(FQUi.icon_rect(FQUi.element_icon(el), 17.0 if u.weaknesses.size() < 3 else 15.0))
		weak.visible = u.get("weaknesses", []).size() > 0
		FQInfoPopup.attach(weak, func(): return "[b]Weak to %s[/b]\nHits of these elements deal more damage." % ", ".join(FQB.weakness_list(unit)))
		rank.visible = boss or FQU.truthy(u.get("mini"))
		rank.get_node("Text").text = "Boss" if boss else "Mini-boss"

	var p := FQPress.new()
	add_child(p, false, Node.INTERNAL_MODE_BACK)
	p.tapped.connect(func(touch): tapped.emit(self, touch))
	p.long_pressed.connect(func(): profile_requested.emit(self))
	p.secondary.connect(func(): profile_requested.emit(self))
	p.hover_in.connect(func(): _hover = true; hovered.emit(self, true); _apply_lift())
	p.hover_out.connect(func(): _hover = false; hovered.emit(self, false); _apply_lift())
	refresh()


func _letter(ch: String) -> void:
	# the enemy's letter on a round burgundy medallion with a gold rim
	var disc := Panel.new()
	var sb := StyleBoxFlat.new()
	sb.bg_color = FQUi.BURGUNDY
	sb.border_color = FQUi.GOLD_LINE
	sb.set_border_width_all(2)
	sb.set_corner_radius_all(15)
	sb.shadow_color = Color(0, 0, 0, 0.45)
	sb.shadow_size = 2
	sb.shadow_offset = Vector2(1, 2)
	disc.add_theme_stylebox_override("panel", sb)
	disc.set_anchors_preset(Control.PRESET_FULL_RECT)
	disc.mouse_filter = Control.MOUSE_FILTER_IGNORE
	letter.add_child(disc)
	var l := FQUi.label(ch, "PlaqueText")
	l.add_theme_font_size_override("font_size", 16)
	l.set_anchors_preset(Control.PRESET_FULL_RECT)
	l.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	l.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	letter.add_child(l)


# ---------------------------------------------------------------- what the card shows

## Read everything from the unit as it is now (after the events of an action have played out).
func refresh() -> void:
	down = not unit.alive
	_set_down_look(down)
	if not hp_bar.is_animating():
		hp_bar.show_now(unit.hp if unit.alive else 0.0, FQB.shield_total(unit) if unit.alive else 0.0, unit.maxHp)
	if unit.side == "ally":
		var cost := FQB.ult_cost(unit)
		ult.set_value(unit.energy / cost if cost > 0 else 0.0)
		ult.visible = not down
		_unique_refresh()
	_status_refresh()
	_summons_refresh()
	set_asleep(unit.alive and unit.effects.any(func(e): return e.type == "sleep"))


## HP as one event left it (the engine is already further on; the events replay one by one).
func set_hp(h: float, shield := -1.0) -> void:
	hp_bar.animate_to(h, hp_bar.shield if shield < 0 else shield, unit.maxHp)


func _set_down_look(on: bool) -> void:
	mat.set_shader_parameter("grey", 1.0 if on else 0.0)
	frame.material.set_shader_parameter("grey", 1.0 if on else 0.0)
	frame.material.set_shader_parameter("brightness", 0.62 if on else 1.0)
	name_label.modulate = Color(0.7, 0.7, 0.7) if on else Color.WHITE
	role.modulate = Color(0.5, 0.5, 0.5) if on else Color.WHITE
	letter.modulate = Color(0.6, 0.6, 0.6) if on else Color.WHITE
	frame_gold.visible = not on and FQUi.frame_kind(unit) == "ascended"


## The card's place in the turn: the acting ally rises with a gold glow; a card you can pick glows red
## (enemy) or green (ally) and pulses;
## "danger" marks an ally a heavy enemy move is aimed at.
func set_state(is_active: bool, can_target: bool, danger := false) -> void:
	active = is_active and not down
	targetable = can_target and not down
	var col := FQUi.GLOW
	if targetable:
		col = FQUi.TARGET_ENEMY if unit.side == "enemy" else FQUi.TARGET_ALLY
	elif danger and not down:
		col = Color("ff3b1f")
	var show_glow := active or targetable or (danger and not down)
	_glow(show_glow, col, targetable or (danger and not active))
	_apply_lift()


func _glow(on: bool, col: Color, pulse: bool) -> void:
	if _glow_tween:
		_glow_tween.kill()
		_glow_tween = null
	glow.visible = on
	if not on:
		return
	var sb := StyleBoxFlat.new()   # sits under the frame: only its soft shadow shows around the card
	sb.bg_color = col
	sb.set_corner_radius_all(10)
	sb.shadow_color = Color(col, 0.95)
	sb.shadow_size = 20
	glow.add_theme_stylebox_override("panel", sb)
	glow.modulate.a = 1.0
	if pulse:
		_glow_tween = create_tween().set_loops()
		_glow_tween.tween_property(glow, "modulate:a", 0.5, 0.5).set_trans(Tween.TRANS_SINE)
		_glow_tween.tween_property(glow, "modulate:a", 1.0, 0.5).set_trans(Tween.TRANS_SINE)


func _apply_lift() -> void:
	var to := 0.0
	if active:
		to = 12.0
	elif targetable and _hover:
		to = 6.0
	if to == lift:
		return
	lift = to
	var t := create_tween()
	t.tween_property(self, "position:y", _base().y, 0.22).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)
	var s := 1.03 if (targetable and _hover) else 1.0
	t.parallel().tween_property(self, "scale", Vector2(s, s), 0.18)


# ---------------------------------------------------------------- status icons, resource, summons

func _status_refresh() -> void:
	FQUi.clear(buffs)
	FQUi.clear(debuffs)
	reach_left = 0.0
	reach_right = 0.0
	if down:
		return
	var list: Array = FQB.buff_list(unit)
	list.reverse()   # newest on top
	reach_left = _side(buffs, list.filter(func(b): return FQU.truthy(b.get("good"))), -1)
	reach_right = _side(debuffs, list.filter(func(b): return not FQU.truthy(b.get("good"))), 1)
	if unit.side == "enemy":
		buffs.position.y = H * 0.17   # the letter medallion sits on that corner


## One side's icons: core effects (a character's named ones) in a column of bigger squares centred on the
## edge, generic ones (+X% / -X%, Asleep...) in a column of small circles just outside it. Returns how far they reach out.
func _side(host: Control, list: Array, dir: int) -> float:
	var core := list.filter(func(b): return FQU.truthy(b.get("core")))
	var gen := list.filter(func(b): return not FQU.truthy(b.get("core")))
	var col_core := VBoxContainer.new()
	col_core.add_theme_constant_override("separation", 3)
	col_core.mouse_filter = Control.MOUSE_FILTER_IGNORE
	for b in core.slice(0, 5):
		col_core.add_child(FQStatusIcon.make(b, true))
	col_core.position = Vector2(-13, 0)
	host.add_child(col_core)
	var col_gen := VBoxContainer.new()
	col_gen.add_theme_constant_override("separation", 3 if core.is_empty() else 7)
	col_gen.mouse_filter = Control.MOUSE_FILTER_IGNORE
	for b in gen.slice(0, 6):
		col_gen.add_child(FQStatusIcon.make(b, false))
	host.add_child(col_gen)
	if core.is_empty():
		col_gen.position = Vector2(-11, 0)
	else:
		col_gen.position = Vector2(13 if dir > 0 else -35, 16.5)
	if not core.is_empty() and not gen.is_empty():
		return 35.0
	return 13.0 if (core.size() + gen.size()) > 0 else 0.0


func _unique_refresh() -> void:
	FQUi.clear(beads)
	var s = unit.get("stack") if not down else null
	var icon_node: TextureRect = unique.get_node("Icon")
	var num: Label = unique.get_node("Number")
	var frac: Label = unique.get_node("Fraction")
	num.visible = false
	frac.visible = false
	unique.visible = false
	var lit := false
	var pyre: bool = FQU.truthy(FQUi.dig(unit, ["kit", "ultimate", "pyre"]))
	var aura = FQUi.dig(unit, ["char", "passive", "aura"])
	if s != null and s.get("icon"):
		var T = FQData.CHARGE_TYPES.get(s.id)
		var count: float = s.count
		var display: String = str(T.get("display", "")) if T != null else ""
		unique.visible = true
		icon_node.texture = FQUi.tex(s.icon)
		if T != null and T.get("litWhenFull"):
			lit = count >= s.max or unit.get("squad", [unit]).any(func(a): return a.alive and a.effects.any(func(e): return e.get("buffKey") == T.get("activeBuff")))
		else:
			lit = count > 0
		if display == "number":
			num.visible = true
			num.text = FQU.n(count)
		elif display == "fraction":
			frac.visible = true
			frac.text = "%s/%s" % [FQU.n(count), FQU.n(s.max)]
		else:
			for i in int(s.max):
				beads.add_child(_bead(i < count))
	elif s != null:
		for i in int(s.max):
			beads.add_child(_bead(i < s.count))
	elif pyre and not down:
		unique.visible = true
		icon_node.texture = FQUi.tex(FQData.PYRE.icon)
		var n: float = FQU.round_js(unit.energy)
		var mx := FQB.ult_cost(unit)
		var need: float = float(FQB.g(unit.kit.ultimate, "minEnergy", mx))
		frac.visible = true
		frac.text = "%s/%s" % [FQU.n(n), FQU.n(mx)]
		lit = n >= need
	elif aura != null and FQData.NAMED_BUFFS.has(aura) and not down:
		unique.visible = true
		icon_node.texture = FQUi.tex(FQData.NAMED_BUFFS[aura].uniqueIcon)
		lit = unit.effects.any(func(e): return e.get("buffKey") == aura)
	if unique.visible:
		icon_node.material = null if lit else FQUi.tint_material({ "grey": 1.0, "brightness": 0.72 })
		var off := Color("cfc4b4")
		num.modulate = Color.WHITE if lit else off
		frac.modulate = Color.WHITE if lit else off
		num.add_theme_color_override("font_color", Color("f5c279"))
		frac.add_theme_color_override("font_color", Color("f5c279"))
	beads.offset_top = (unique.offset_bottom - 4) if unique.visible else -3.0
	beads.offset_bottom = beads.offset_top + 13


func _bead(on: bool) -> Control:
	var b := Panel.new()
	var sb := StyleBoxFlat.new()
	sb.bg_color = FQUi.GOLD if on else Color("3a2412")
	sb.border_color = FQUi.GOLD_LINE
	sb.set_border_width_all(2)
	sb.set_corner_radius_all(7)
	sb.shadow_color = Color(0, 0, 0, 0.45)
	sb.shadow_size = 1
	sb.shadow_offset = Vector2(1, 2)
	b.add_theme_stylebox_override("panel", sb)
	b.custom_minimum_size = Vector2(13, 13)
	b.mouse_filter = Control.MOUSE_FILTER_IGNORE
	return b


func _summons_refresh() -> void:
	FQUi.clear(summons)
	if unit.side != "ally" or down or not unit.has("squad"):
		return
	for s in board_state.summons:
		if not s.alive or s.hostId != unit.id:
			continue
		var box := Control.new()
		box.custom_minimum_size = Vector2(30, 34)
		var disc := Panel.new()
		var sb := StyleBoxFlat.new()
		sb.bg_color = FQUi.BROWN_DARK
		sb.border_color = FQUi.GOLD_LINE
		sb.set_border_width_all(2)
		sb.set_corner_radius_all(15)
		disc.add_theme_stylebox_override("panel", sb)
		disc.size = Vector2(30, 30)
		disc.mouse_filter = Control.MOUSE_FILTER_IGNORE
		box.add_child(disc)
		var ic := FQUi.icon_rect(FQUi.tex("assets/ui/status-rat.svg"), 20)
		ic.position = Vector2(5, 5)
		ic.size = Vector2(20, 20)
		box.add_child(ic)
		var bar := ColorRect.new()
		bar.color = Color("2a1a0e")
		bar.position = Vector2(3, 29)
		bar.size = Vector2(24, 5)
		box.add_child(bar)
		var fill := ColorRect.new()
		fill.color = Color("5fae48")
		fill.position = Vector2(3, 29)
		fill.size = Vector2(24 * clampf(s.hp / s.maxHp, 0, 1), 5)
		box.add_child(fill)
		var sv: Dictionary = s
		FQInfoPopup.attach(box, func(): return "[b]%s[/b]\n%s / %s HP" % [sv.name, FQU.n(sv.hp), FQU.n(sv.maxHp)])
		summons.add_child(box)
		summons.position.x = 8 if reach_left > 0 else -14


# ---------------------------------------------------------------- info texts

func _shield_info() -> String:
	var sh := FQB.shield_total(unit)
	if sh <= 0:
		return "[b]%s[/b]\n%s / %s HP" % [unit.name, FQU.n(unit.hp), FQU.n(unit.maxHp)]
	var turns := ""
	for e in unit.effects:
		if e.get("type") == "shield" and not is_inf(float(e.get("turns", INF))):
			turns = " (%sT left)" % FQU.n(e.turns)
	return "[b]Shield[/b]\nAbsorbs %s more damage%s." % [FQU.n(sh), turns]


func _ult_info() -> String:
	var cost := FQB.ult_cost(unit)
	if FQU.truthy(FQUi.dig(unit, ["kit", "ultimate", "pyre"])):
		return "[b]%s · %s/%s[/b]\n%s." % [FQData.PYRE.name, FQU.n(FQU.round_js(unit.energy)), FQU.n(cost), FQUi.rich(FQData.PYRE.line)]
	return "[b]Ultimate · %s%%[/b]\nFills as %s acts and gets hit." % [FQU.n(floor(100.0 * unit.energy / cost)), unit.name]


func _unique_info() -> String:
	var s = unit.get("stack")
	if s != null:
		var T = FQData.CHARGE_TYPES.get(s.id)
		return "[b][color=#cfa8ff]%s[/color] · %s/%s[/b]\n%s." % [s.name, FQU.n(s.count), FQU.n(s.max), FQUi.rich(str(T.line)) if T != null else ""]
	var aura = FQUi.dig(unit, ["char", "passive", "aura"])
	if aura != null and FQData.NAMED_BUFFS.has(aura):
		var A: Dictionary = FQData.NAMED_BUFFS[aura]
		var on = null
		for e in unit.effects:
			if e.get("buffKey") == aura:
				on = e
		var desc = A.get("description")
		if desc == null:
			desc = ", ".join(A.effects.map(func(p): return FQText.part_text(p)))
		return "[b][color=#cfa8ff]%s[/color] · %s[/b]\n%s." % [A.name, ("%sT" % FQU.n(on.turns)) if on != null else "inactive", FQUi.rich(str(desc))]
	return ""


# ---------------------------------------------------------------- motion

func _base() -> Vector2:
	return Vector2(0, -lift + (22.0 if burrowed else 0.0))


## Struck: the portrait flashes and wobbles, the card squashes and is shoved away from the hit.
func hit(from_dir: Vector2, strength := 1.0) -> void:
	mat.set_shader_parameter("hit", 1.0)
	create_tween().tween_method(func(v): mat.set_shader_parameter("hit", v), 1.0, 0.0, 0.4)
	var s := create_tween()
	s.tween_property(self, "scale", Vector2(1.05, 0.94), 0.06)
	s.tween_property(self, "scale", Vector2.ONE, 0.35).set_trans(Tween.TRANS_ELASTIC).set_ease(Tween.EASE_OUT)
	_shove(from_dir.normalized() * 16.0 * strength, 0.06, 0.4)


## Acting: a short hop toward the other side.
func lunge(dir: Vector2) -> void:
	_shove(dir * 22.0, 0.12, 0.25)


func dodge() -> void:
	_shove(Vector2(30, 0), 0.1, 0.3)


func _shove(by: Vector2, out_t: float, back_t: float) -> void:
	if _move:
		_move.kill()
	_move = create_tween()
	_move.tween_property(self, "position", _base() + by, out_t).set_trans(Tween.TRANS_QUAD).set_ease(Tween.EASE_OUT)
	_move.tween_property(self, "position", _base(), back_t).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)


func fall() -> void:
	down = true
	set_state(false, false, 0.0)
	create_tween().tween_method(func(v): mat.set_shader_parameter("grey", v), 0.0, 1.0, 0.6)
	var t := create_tween()
	t.tween_interval(0.25)
	t.tween_callback(func(): _set_down_look(true); refresh())


func rise() -> void:
	down = false
	_set_down_look(false)
	refresh()


# ---------------------------------------------------------------- states that last (browser: .burrowed, .enraged, .asleep)

## Underground: the card sinks, dims to the sand's colour and a mound of sand covers its feet.
func set_burrowed(on: bool, animate := true) -> void:
	if on == burrowed and _sand != null:
		return
	burrowed = on
	if _sand == null:
		var m := ShaderMaterial.new()
		m.shader = preload("res://ui/sand_mound.gdshader")
		_sand = ColorRect.new()
		_sand.material = m
		_sand.mouse_filter = Control.MOUSE_FILTER_IGNORE
		add_child(_sand)
	_sand.position = Vector2(-size.x * 0.08, size.y * 0.72 + 6)
	_sand.size = Vector2(size.x * 1.16, size.y * 0.3)
	_sand.visible = true
	var d := 0.45 if on else 0.3
	if not animate:
		d = 0.01
	var t := create_tween().set_parallel(true)
	t.tween_property(self, "position:y", _base().y, d).set_ease(Tween.EASE_IN if on else Tween.EASE_OUT)
	t.tween_property(self, "self_modulate", Color(0.62, 0.5, 0.38, 0.65) if on else Color.WHITE, d)
	for ch in get_children():
		if ch is CanvasItem and ch != _sand and ch != orb and ch != _rage:
			t.tween_property(ch, "self_modulate", Color(0.62, 0.5, 0.38, 0.65) if on else Color.WHITE, d)
	t.tween_property(_sand, "modulate:a", 1.0 if on else 0.0, d)
	mouse_filter = Control.MOUSE_FILTER_IGNORE if on else Control.MOUSE_FILTER_STOP


## Enraged: a red rim around the card that keeps pulsing.
func set_enraged(on: bool) -> void:
	enraged = on
	if _rage == null:
		_rage = Panel.new()
		_rage.mouse_filter = Control.MOUSE_FILTER_IGNORE
		var sb := StyleBoxFlat.new()
		sb.bg_color = Color(0, 0, 0, 0)
		sb.border_color = Color("e0442e")
		sb.set_border_width_all(2)
		sb.set_corner_radius_all(12)
		sb.shadow_color = Color(0.88, 0.27, 0.18, 0.55)
		sb.shadow_size = 18
		_rage.add_theme_stylebox_override("panel", sb)
		add_child(_rage)
		move_child(_rage, 0)
	_rage.position = Vector2(-2, -2)
	_rage.size = size + Vector2(4, 4)
	_rage.visible = on
	if _rage_tween:
		_rage_tween.kill()
	if on:
		var sb: StyleBoxFlat = _rage.get_theme_stylebox("panel")
		_rage_tween = create_tween().set_loops()
		_rage_tween.tween_method(func(v): sb.shadow_size = int(v); sb.shadow_color.a = 0.45 + v / 80.0, 18.0, 26.0, 0.8).set_trans(Tween.TRANS_SINE)
		_rage_tween.tween_method(func(v): sb.shadow_size = int(v); sb.shadow_color.a = 0.45 + v / 80.0, 26.0, 18.0, 0.8).set_trans(Tween.TRANS_SINE)


## Asleep: little "Z"s drift up from the top corner while it sleeps.
func set_asleep(on: bool) -> void:
	if on == asleep:
		return
	asleep = on
	if _zzz_tween:
		_zzz_tween.kill()
		_zzz_tween = null
	if on:
		_zzz_tween = create_tween().set_loops()
		_zzz_tween.tween_callback(_puff_z)
		_zzz_tween.tween_interval(0.7)


func _puff_z() -> void:
	if not asleep or not is_inside_tree():
		return
	var z := FQUi.label("Z", "Display")
	z.add_theme_font_size_override("font_size", randi_range(18, 26))
	z.add_theme_color_override("font_color", Color("e8f2ff"))
	z.add_theme_color_override("font_outline_color", Color("2b3b66"))
	z.add_theme_constant_override("outline_size", 6)
	z.mouse_filter = Control.MOUSE_FILTER_IGNORE
	z.position = Vector2(size.x * 0.72 + randf_range(-6, 6), size.y * 0.1)
	add_child(z)
	var t := z.create_tween().set_parallel(true)
	t.tween_property(z, "position", z.position + Vector2(randf_range(14, 30), -46), 1.4).set_trans(Tween.TRANS_SINE)
	t.tween_property(z, "modulate:a", 0.0, 0.6).set_delay(0.8)
	t.chain().tween_callback(z.queue_free)


## The Chaos Orb on this card (o: the engine's orb, or null to remove it).
func set_orb(o, tip: Callable) -> void:
	if o == null:
		if orb != null:
			orb.queue_free()
			orb = null
		return
	if orb == null:
		orb = FQChaosOrb.new()
		add_child(orb)
		FQInfoPopup.attach(orb, tip)
	var d := 38.0 if size.x >= W else 32.0
	orb.size = Vector2(d, d)
	orb.position = size - Vector2(d, d) + Vector2(14, 14)
	orb.show_orb(o.count, o.crack, o.crackMax)


