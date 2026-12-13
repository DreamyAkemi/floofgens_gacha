extends Control
class_name FQAbilityButton

signal chosen(button: FQAbilityButton, touch: bool)

@onready var glow: Panel = $Glow
@onready var element: TextureRect = $Row/Element
@onready var icon: TextureRect = $Row/Text/Header/Icon
@onready var name_label: Label = $Row/Text/Name
@onready var cost_label: Label = $Row/Text/Header/Cost/Label
@onready var tag_label: Label = $Row/Text/Header/Kind

var key := ""
var entry: Dictionary
var unit: Dictionary
var state: Dictionary
var usable := true
var pending := false
var _pulse: Tween
var element_tint := FQUi.TRIM


## The ability's type icon, as the browser picks it.
static func type_icon(a: Dictionary) -> Texture2D:
	if a.get("damageType") != null:
		return FQUi.tex("ui/icon-magic" if a.damageType == "magic" else "ui/icon-physical")
	var fx: Array = a.get("effects", [])
	if fx.any(func(e): return e.get("type") == "heal"):
		return FQUi.tex("ui/icon-heal")
	var bad := fx.any(func(e): return (e.get("type") == "statMod" and float(e.get("value", 0)) < 0) or (e.get("type") == "damageDealt" and float(e.get("value", 0)) < 0) or (e.get("type") == "damageTaken" and float(e.get("value", 0)) > 0))
	return FQUi.tex("ui/icon-debuff" if bad else "ui/icon-buff")


static func cost_text(e: Dictionary, u: Dictionary) -> String:
	var a: Dictionary = e.ability
	if e.key == "ultimate" and a.get("pyre"):
		return "%s Pyre" % FQU.n(FQU.round_js(u.energy))
	if e.key == "ultimate":
		return "%s%%" % FQU.n(floor(100.0 * u.energy / FQB.ult_cost(u)))
	if a.get("spGain"):
		return "+%s SP" % FQU.n(a.spGain)
	if float(e.cost) > 0:
		return "-%s SP" % FQU.n(e.cost)
	return "Free"


func _ready() -> void:
	icon.material = FQUi.tint_material()
	var p := FQInfoPopup.attach(self, info)
	p.tapped.connect(func(touch): if usable: _bounce(); chosen.emit(self, touch))


func setup(e: Dictionary, _index: int, u: Dictionary, st: Dictionary, big := false) -> void:
	entry = e
	key = e.key
	unit = u
	state = st
	var a: Dictionary = e.ability
	name_label.text = a.name
	cost_label.text = cost_text(e, u)
	icon.texture = type_icon(a)
	var el = FQB.ability_element(u, a) if a.get("damageType") != null else a.get("element")
	element.texture = FQUi.element_icon(el) if el != null else icon.texture
	icon.visible = el != null
	if el != null:
		element_tint = FQUi.element_color(el)
	var kind := "Basic" if key == "basic" else "Ultimate" if key == "ultimate" else "Skill"
	tag_label.text = kind
	$Row/Text/Header.add_theme_constant_override("separation", 3 if big else 2)
	tag_label.add_theme_font_size_override("font_size", 21 if big else 14)
	cost_label.add_theme_font_size_override("font_size", 22 if big else 16)
	element.custom_minimum_size = Vector2.ONE * (60 if big else 35)
	icon.custom_minimum_size = Vector2.ONE * (30 if big else 20)
	var px := 30 if big else 20
	var font := name_label.get_theme_font("font")
	var available := custom_minimum_size.x - element.custom_minimum_size.x - 24
	while px > (20 if big else 15) and font.get_string_size(a.name, HORIZONTAL_ALIGNMENT_LEFT, -1, px).x > available:
		px -= 1
	name_label.add_theme_font_size_override("font_size", px)
	set_usable(e.usable)


func _draw() -> void:
	var fill := FQUi.PAPER if usable else Color("bfa987")
	if key == "ultimate":
		fill = FQUi.TRIM if usable else Color("452e1e")
	draw_colored_polygon(FQUi.cut_shape(size, 9), fill.darkened(0.18))
	draw_colored_polygon(FQUi.cut_shape(size - Vector2(0, 4), 9), fill)
	# A single inset for the elemental affinity, aligned across the whole row.
	var edge := element.custom_minimum_size.x + 7
	var h := size.y - 4
	var field := PackedVector2Array([Vector2(9,0), Vector2(edge,0), Vector2(edge,h), Vector2(9,h), Vector2(0,h-9), Vector2(0,9)])
	draw_colored_polygon(field, fill.lerp(element_tint, 0.21 if usable else 0.08))
	draw_line(Vector2(edge,0), Vector2(edge,h), Color(FQUi.WALNUT, 0.28), 1.0)
	if key == "ultimate" and not usable and not entry.ability.get("pyre"):
		var ratio := clampf(unit.energy / float(FQB.ult_cost(unit)), 0, 1)
		draw_line(Vector2(10, size.y-5), Vector2(size.x-10, size.y-5), FQUi.WALNUT, 5)
		if ratio > 0:
			draw_line(Vector2(10, size.y-5), Vector2(10 + (size.x-20)*ratio, size.y-5), FQUi.GOLD, 5)


func set_usable(on: bool) -> void:
	usable = on
	var off := not on
	var dark := off and key == "ultimate"
	var ink := FQUi.PAPER if dark else FQUi.WALNUT
	name_label.add_theme_color_override("font_color", FQUi.INK if on else ink)
	tag_label.add_theme_color_override("font_color", ink)
	icon.material.set_shader_parameter("grey", 0.8 if off else 0.0)
	element.modulate.a = 0.65 if off else 1.0
	cost_label.text = cost_text(entry, unit)
	if key == "ultimate" and on and not entry.ability.get("pyre"):
		cost_label.text = "Ready"
	# Keep long resource costs inside the same column as ordinary SP costs.
	var room := custom_minimum_size.x - element.custom_minimum_size.x - 29
	if icon.visible:
		room -= icon.custom_minimum_size.x
	room -= tag_label.get_combined_minimum_size().x
	var font := cost_label.get_theme_font("font")
	var px := 22 if custom_minimum_size.y >= 100 else 16
	while px > 12 and font.get_string_size(cost_label.text, HORIZONTAL_ALIGNMENT_LEFT, -1, px).x > room:
		px -= 1
	cost_label.add_theme_font_size_override("font_size", px)
	var badge := StyleBoxFlat.new()
	badge.bg_color = FQUi.TRIM if dark else FQUi.WALNUT
	if entry.ability.get("spGain"):
		badge.bg_color = Color("276343")
	FQUi.bevel(badge, 5)
	badge.content_margin_left = 4
	badge.content_margin_right = 4
	cost_label.get_parent().add_theme_stylebox_override("panel", badge)
	cost_label.add_theme_color_override("font_color", FQUi.WALNUT if dark else FQUi.CREAM)
	queue_redraw()
	mouse_default_cursor_shape = Control.CURSOR_ARROW if off else Control.CURSOR_POINTING_HAND


## Chosen, waiting for a target (or a second tap): a soft gold glow that breathes.
func set_pending(on: bool) -> void:
	if on == pending:
		return
	pending = on
	if _pulse:
		_pulse.kill()
		_pulse = null
	glow.visible = on
	if on:
		var sb := StyleBoxFlat.new()
		sb.bg_color = FQUi.GLOW
		FQUi.bevel(sb, 7)
		sb.shadow_color = Color(FQUi.GLOW, 0.9)
		sb.shadow_size = 9
		glow.add_theme_stylebox_override("panel", sb)
		_pulse = create_tween().set_loops()
		_pulse.tween_property(glow, "modulate:a", 0.45, 0.6).set_trans(Tween.TRANS_SINE)
		_pulse.tween_property(glow, "modulate:a", 1.0, 0.6).set_trans(Tween.TRANS_SINE)
	create_tween().tween_property(self, "position:y", -4.0 if on else 0.0, 0.18).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)


func _bounce() -> void:
	pivot_offset = size / 2
	var t := create_tween()
	t.tween_property(self, "scale", Vector2(0.95, 0.95), 0.06)
	t.tween_property(self, "scale", Vector2.ONE, 0.22).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)


## Everything about the ability: kind and cost, what it does, the damage it would do to each enemy now.
func info() -> String:
	var a: Dictionary = entry.ability
	var kind := "Basic attack" if key == "basic" else "Ultimate" if key == "ultimate" else "Skill"
	var cost := ""
	if key == "ultimate":
		if a.get("pyre"):
			cost = "Spends all Pyre. Requires %s or more." % FQU.n(a.get("minEnergy", FQB.ult_cost(unit)))
		else:
			cost = "Needs a full gauge. Costs no skill points."
	elif a.get("spGain"):
		cost = "Gives +%s skill point." % FQU.n(a.spGain)
	else:
		var c := float(entry.cost)
		cost = "Costs %s skill point%s" % [FQU.n(c), "" if c == 1 else "s"]
		if a.get("costCycle"):
			cost += " (cycles %s SP)" % " / ".join(a.costCycle.map(func(x): return FQU.n(x)))
		elif c < float(a.get("cost", 0)):
			cost += " (reduced)"
		cost += "."
	var out := "[font_size=19][color=#f2c14e]%s[/color][/font_size]\n[i][color=#d9b97a]%s · %s[/color][/i]\n%s" % [
		FQUi._esc(a.name), kind, cost, FQUi.rich(FQText.ability_text(a, "ally", unit.element))]
	if a.get("damageType") != null:
		var el = FQB.ability_element(unit, a)
		out += "\n[color=#d9b97a]%s damage · %s · estimated now[/color]" % ["Magic" if a.damageType == "magic" else "Physical", el]
		for e in state.enemies:
			if e.alive:
				var preview := FQB.pyre_ability(unit, a) if a.get("pyre") else a
				var d := FQB.calc_damage(unit, preview, e)
				if preview.get("aoe") == "split":
					var count := FQB.living(state.enemies).size()
					d.amount = maxf(1, FQU.round_js(d.amount / count))
				out += "\n  %s  [b]%s[/b]%s" % [FQUi._esc(e.name), FQU.n(d.amount), " [color=#ffb36a]weakness![/color]" if d.get("weak") else ""]
		if a.get("target") == "allEnemies":
			out += "\n[i]Hits every enemy.[/i]"
	for e in a.get("effects", []):
		if e.get("type") == "heal":
			out += "\n  Heals  [b]~%s HP[/b]" % FQU.n(FQText.estimate_effect(unit, e))
		if e.get("type") == "shield":
			out += "\n  Shield  [b]~%s[/b] until broken" % FQU.n(FQText.estimate_effect(unit, e))
	if not entry.usable:
		out += "\n[color=#ff9d8a]Can't use now: %s.[/color]" % FQUi._esc(str(entry.reason))
	return out
