## One of the acting ally's abilities, on the painted skill button: a "Basic · 1" tag on its top edge, the
## ability's type icon (physical, magic, heal, buff, debuff), its name, what it costs (SP, gauge %, Pyre) and
## the element it strikes with, as a soft watermark. The ultimate is gilded. A chosen ability glows gold;
## one that can't be used now is greyed (hover or long press still tells why).
extends Control
class_name FQAbilityButton

signal chosen(button: FQAbilityButton, touch: bool)

@onready var glow: Panel = $Glow
@onready var back: FQPatch = $Back
@onready var element: TextureRect = $Element
@onready var icon: TextureRect = $Row/Icon
@onready var name_label: Label = $Row/Text/Name
@onready var cost_label: Label = $Row/Text/Cost/Label
@onready var tag: PanelContainer = $Tag
@onready var tag_label: Label = $Tag/Label

var key := ""
var entry: Dictionary
var unit: Dictionary
var state: Dictionary
var usable := true
var pending := false
var _pulse: Tween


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
	back.material = FQUi.tint_material()
	icon.material = FQUi.tint_material()
	var p := FQInfoPopup.attach(self, info)
	p.tapped.connect(func(touch): if usable: _bounce(); chosen.emit(self, touch))


func setup(e: Dictionary, index: int, u: Dictionary, st: Dictionary, big := false) -> void:
	entry = e
	key = e.key
	unit = u
	state = st
	var a: Dictionary = e.ability
	name_label.text = a.name
	cost_label.text = cost_text(e, u)
	icon.texture = type_icon(a)
	var el = FQB.ability_element(u, a) if a.get("damageType") != null else a.get("element")
	element.visible = el != null
	if el != null:
		element.texture = FQUi.element_icon(el)
	var kind := "Basic" if key == "basic" else "Ultimate" if key == "ultimate" else "Skill"
	tag_label.text = ("%s · %d" % [kind, index + 1]).to_upper()
	tag.theme_type_variation = "TagUltimate" if key == "ultimate" else "Tag"
	if key == "ultimate":   # gilded, like the browser's sepia-gold ultimate
		back.material.set_shader_parameter("hue", -0.09 if a.get("pyre") else -0.04)   # Pyre: the browser's redder tint
		back.material.set_shader_parameter("saturation", 1.6)
		back.modulate = Color(1.12, 0.98, 0.72)
	if big:   # the phone's 2x2 grid (browser .table.portrait .ability): bigger name, cost, tag, icons
		name_label.add_theme_font_size_override("font_size", 22)
		cost_label.add_theme_font_size_override("font_size", 16)
		tag_label.add_theme_font_size_override("font_size", 13)
		icon.custom_minimum_size = Vector2(46, 48)
		element.offset_left = -92
		element.offset_top = -42
		element.offset_bottom = 42
	set_usable(e.usable)


func set_usable(on: bool) -> void:
	usable = on
	var off := not on
	back.material.set_shader_parameter("grey", 0.7 if off else 0.0)
	back.material.set_shader_parameter("brightness", 0.85 if off else 1.0)
	icon.material.set_shader_parameter("grey", 0.8 if off else 0.0)
	element.modulate.a = 0.3 if off else 0.7
	name_label.modulate = Color(1, 1, 1, 0.55) if off else Color.WHITE
	tag.modulate = Color(0.75, 0.75, 0.75) if off else Color.WHITE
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
		sb.set_corner_radius_all(18)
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
