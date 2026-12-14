## The Gauntlet's perk pick, as the browser's showPick / dropPick (js/endless-ui.js): "Round N cleared!" between
## rounds, or "Mini-boss drop!" (also mid-round, over the paused board). The party's HP, the tier of the pick,
## three perk cards, Reroll (once, never on Prismatic) and Save & quit.
## It only reports the choice (`chosen`, "" for Save & quit): the caller applies it, FQEndless.pick between rounds
## or FQEndless.take_drop mid-round. A reroll is done here (and saved).
extends FQResultCard
class_name FQPerkPick

signal chosen(id: String)

var run: Dictionary
var mid := false      # a mini-boss drop picked mid-round: the perk works right away
var phone := false
var u := 1.0          # CSS px to canvas units (a phone canvas is wider than the browser's 450 px phone)


static func open_pick(host: Control, p_run: Dictionary, p_phone: bool, p_mid := false) -> FQPerkPick:
	var p := FQPerkPick.new()
	p.run = p_run
	p.mid = p_mid
	p.phone = p_phone
	p.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	host.add_child(p)
	p._render(true)
	return p


func _render(first: bool) -> void:
	FQUi.clear(self)
	var view := get_viewport_rect().size
	u = view.x / 450.0 if phone else 1.0
	var shade := ColorRect.new()
	shade.color = Color(0.06, 0.04, 0.02, 0.55)
	shade.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	add_child(shade)
	var E: Dictionary = FQData.ENDLESS
	var o: Dictionary = run.offer
	var t: Dictionary = E.tiers[o.tier]
	var from_mini: bool = o.get("source") == "mini" or mid
	var queue: Array = run.pickQueue if run.get("pickQueue") else []
	var more := queue.size() - 1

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
	box.add_theme_constant_override("separation", int(6 * u))
	box.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	scroll.add_child(box)

	box.add_child(_ribbon("Mini-boss drop!" if from_mini else "Round %s cleared!" % FQU.n(run.round), true, phone, int(30 * u) if phone else 0))
	var sub: String
	if mid:
		sub = "The fight is paused. Pick a perk: it works [b]right away[/b]."
	else:
		sub = "Pick a perk for the rest of the run. " + ("Then: [b]%d more pick%s[/b]." % [more, "" if more == 1 else "s"] if more > 0
			else "Next: [b]Round %s[/b] of %s." % [FQU.n(run.round + 1), FQU.n(E.rounds)])
	box.add_child(_centered_rich(sub, int(15 * u)))
	if not mid:
		box.add_child(_party())
	box.add_child(_tier_pill("%s %s%s" % [t.name, "drop" if from_mini else "pick",
		" (guaranteed after Round %s)" % FQU.n(run.round) if o.get("guaranteed") else ""], Color(t.color)))

	var cards_row := HBoxContainer.new()
	cards_row.alignment = BoxContainer.ALIGNMENT_CENTER
	var gap := 10.0 * u if phone else 14.0
	cards_row.add_theme_constant_override("separation", int(gap))
	var inner := (view.x - 24 - 32 - 20) if phone else 0.0
	var w := (inner - 2 * gap) / 3.0 if phone else 220.0
	for id in o.items:
		var c := item_card(id, w, u)
		var tap := FQPress.new()
		c.add_child(tap)
		var pick_id: String = id
		tap.tapped.connect(func(_touch): chosen.emit(pick_id))
		c.mouse_default_cursor_shape = Control.CURSOR_POINTING_HAND
		c.mouse_entered.connect(func(): c.modulate = Color(1.06, 1.06, 1.06))
		c.mouse_exited.connect(func(): c.modulate = Color.WHITE)
		cards_row.add_child(c)
	var cards_pad := MarginContainer.new()
	cards_pad.add_theme_constant_override("margin_top", int(4 * u))
	cards_pad.add_theme_constant_override("margin_bottom", int(10 * u))
	cards_pad.add_child(cards_row)
	box.add_child(cards_pad)

	var buttons := HBoxContainer.new()
	buttons.alignment = BoxContainer.ALIGNMENT_CENTER
	buttons.add_theme_constant_override("separation", int(12 * u))
	var can := FQEndless.can_reroll(run)
	var reroll := FQMenu.button("Rerolled" if run.rerolled else "Reroll (1)" if can else "No reroll on Prismatic", false, int(15 * u), 40 * u)
	reroll.tooltip_text = "Rolls the tier again too; never the same perks"
	FQMenu.enable(reroll, can)
	reroll.pressed.connect(func():
		FQEndless.reroll(run)
		FQEndless.save(run)
		_render(false))
	buttons.add_child(reroll)
	var leave := FQMenu.button("Save & quit", false, int(15 * u), 40 * u)
	leave.tooltip_text = "Your run is saved: continue it from the Gauntlet menu"
	leave.pressed.connect(func(): chosen.emit(""))
	buttons.add_child(leave)
	box.add_child(buttons)

	var want := box.get_combined_minimum_size()
	var cw := view.x - 24 if phone else minf(want.x + 72 + 20, minf(view.x * 0.96, 860.0))
	if phone:
		box.custom_minimum_size.x = cw - 32 - 20
	scroll.custom_minimum_size.x = cw - (32 if phone else 72) - 20
	card.modulate.a = 0.0
	_fit.call_deferred(scroll, box, view, first)


## Wrapped text knows its height only once laid out: fit the card's height a frame later, then show it.
func _fit(scroll: ScrollContainer, box: Control, view: Vector2, first: bool) -> void:
	if not is_inside_tree():
		return
	await get_tree().process_frame
	if not is_instance_valid(scroll) or not is_inside_tree():
		return
	scroll.custom_minimum_size.y = minf(box.get_combined_minimum_size().y, view.y * 0.94 - 44)
	await get_tree().process_frame
	if not is_inside_tree():
		return
	if not is_instance_valid(card):
		return
	card.pivot_offset = card.size / 2
	if not first:
		card.modulate.a = 1.0
		return
	card.scale = Vector2(0.85, 0.85)
	var tw := create_tween().set_parallel(true).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)
	tw.tween_property(card, "scale", Vector2.ONE, 0.35)
	tw.tween_property(card, "modulate:a", 1.0, 0.2)


## A perk as a card (.ei-card): its tier (and "Cursed"), the tier icon, the name, what it does, and whose perk
## it is when only one character can have it. `k` scales the browser's sizes.
static func item_card(id: String, w: float, k := 1.0) -> FQTierBox:
	var it: Dictionary = FQData.ENDLESS_ITEMS[id]
	var tier: String = it.tier
	var cursed: bool = FQU.truthy(it.get("cursed"))
	var fill_top := Color("f6e6e6") if cursed else Color("fff8e6")
	var fill_bottom := Color("e7cfcf") if cursed else Color("f1e0bd")
	var c := FQTierBox.make(tier, Vector4(12, 12, 12, 14) * k, 12.0 * k, 3.0 * k, fill_top, fill_bottom, 4.0 * k, Color(FQData.ENDLESS.tiers[tier].color))
	c.custom_minimum_size.x = w
	var v := VBoxContainer.new()
	v.add_theme_constant_override("separation", int(6 * k))
	v.mouse_filter = Control.MOUSE_FILTER_IGNORE
	c.add_child(v)
	var head := FQMenu.text("%s%s" % [FQData.ENDLESS.tiers[tier].name, " · Cursed" if cursed else ""], "display", int(12 * k), FQMenu.MUTED)
	head.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	v.add_child(head)
	var icon := FQUi.icon_rect(FQUi.tex(FQEndless.item_icon(id)), 58 * k)
	icon.size_flags_horizontal = Control.SIZE_SHRINK_CENTER
	v.add_child(icon)
	var name := FQMenu.text(it.name, "display", int(19 * k), Color("2a1a0e"), true)
	name.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	v.add_child(name)
	var text := FQMenu.text(it.text, "body", int(13 * k), Color("2a1a0e"), true)
	text.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	v.add_child(text)
	var only = it.get("only")
	if only is Dictionary and only.get("character"):
		var who := FQMenu.text("%s's perk" % only.character, "italic", int(11 * k), Color("6b4aa8"), true)
		who.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
		v.add_child(who)
	for l in v.get_children():
		l.mouse_filter = Control.MOUSE_FILTER_IGNORE
	return c


## Each ally's face and HP going into the next round ("Down" for a fallen one: it stays down).
func _party() -> Control:
	var row := HBoxContainer.new()
	row.alignment = BoxContainer.ALIGNMENT_CENTER
	row.add_theme_constant_override("separation", int(14 * u))
	for i in run.team.size():
		var a: Dictionary = run.allies[i]
		var ch = FQData.character(run.team[i])
		var mx := FQEndless.max_hp_of(run, i)
		var now: float = mx if a.get("hp") == null else a.hp
		var one := HBoxContainer.new()
		one.add_theme_constant_override("separation", int(6 * u))
		var face := FQMenu.face(FQUi.art_of({ "side": "ally", "name": run.team[i], "char": ch }), 28 * u, Color("8a6a3a"))
		if not a.alive:
			face.modulate = Color(0.45, 0.45, 0.45)
		one.add_child(face)
		var l := FQMenu.text("%s / %s HP" % [FQU.n(now), FQU.n(mx)] if a.alive else "Down", "body", int(13 * u), Color("4a2c16") if a.alive else Color("8a2d2d"))
		l.size_flags_vertical = Control.SIZE_SHRINK_CENTER
		one.add_child(l)
		row.add_child(one)
	return row


## The tier of the pick, on a pill in the tier's colour (.ep-tier).
func _tier_pill(t: String, col: Color) -> Control:
	var l := FQMenu.text(t, "display", int(16 * u), Color("2a1a0e"))
	var sb := FQMenu.box(col, Color(0, 0, 0, 0), 0, 999)
	sb.content_margin_left = 14 * u
	sb.content_margin_right = 14 * u
	sb.content_margin_top = 3 * u
	sb.content_margin_bottom = 4 * u
	l.add_theme_stylebox_override("normal", sb)
	var c := CenterContainer.new()
	c.add_child(l)
	var m := MarginContainer.new()
	m.add_theme_constant_override("margin_top", int(4 * u))
	m.add_theme_constant_override("margin_bottom", int(6 * u))
	m.add_child(c)
	return m


func _centered_rich(bb: String, px: int) -> Control:
	var r := FQMenu.rich("[center]%s[/center]" % bb, px, Color("4a2c16"))
	r.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	return r
