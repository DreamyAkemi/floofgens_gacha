## The battle board: the fight drawn from the engine's state (FQB), played by tapping abilities and targets.
## The engine runs each action at once; the board then replays its events (hits, heals, falls) one by one, so the
## cards show what happened in order. Enemy turns are stepped one at a time the same way.
## Two layouts: landscape (desktop) and portrait (phones held upright), picked from the window's shape.
##
## Command-line options (after `--`): --team=DRLa,Jello,Erlyn --enc=alphaEasy --seed=7 --auto
##   --shot=path.png [--steps=N] [--pick=1]  play N actions on Auto (no waiting), select ability N, save a screenshot, quit
extends Control

const DEFAULT_TEAM := ["DRLa", "Jello", "Erlyn"]

var ui := FQUi.new()
var state: Dictionary
var team_names: Array = DEFAULT_TEAM
var enc_id := "alphaEasy"
var seed := 0
var ev_index := 0
var cards := {}                  # unit id -> FQUnitCard
var busy := false
var auto := false
var fast := false
var selected := ""               # the ability key picked for the acting ally
var portrait := false
var opts := {}

var bg: TextureRect
var top_ribbon: TextureRect
var title: Label
var btn_auto: Button
var btn_fast: Button
var btn_log: Button
var enemy_layer: Control
var ally_layer: Control
var fx_layer: Control
var band: Panel
var ability_text: RichTextLabel
var buttons: GridContainer
var turn_strip: HBoxContainer
var sp_row: HBoxContainer
var sp_label: Label
var banner: Label
var log_panel: PanelContainer
var log_text: RichTextLabel
var result_box: Control


func _ready() -> void:
	FQData.ensure()
	ui.board = self
	for a in OS.get_cmdline_user_args():
		var kv := a.trim_prefix("--").split("=", true, 1)
		opts[kv[0]] = kv[1] if kv.size() > 1 else "1"
	if opts.has("team"):
		team_names = opts.team.split(",")
	enc_id = opts.get("enc", enc_id)
	auto = opts.has("auto")
	build()
	get_viewport().size_changed.connect(layout)
	start(int(opts.get("seed", randi() % 1000000)))
	if opts.has("shot"):
		_shoot.call_deferred()


# ---------------------------------------------------------------- building the screen

func build() -> void:
	set_anchors_preset(Control.PRESET_FULL_RECT)
	bg = TextureRect.new()
	bg.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	bg.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_COVERED
	bg.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(bg)

	top_ribbon = TextureRect.new()
	top_ribbon.texture = ui.tex("ui/ribbon")
	top_ribbon.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	top_ribbon.stretch_mode = TextureRect.STRETCH_SCALE
	top_ribbon.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(top_ribbon)
	title = ui.label("", 22, ui.CREAM, Color("2a1a0e"), 4)
	title.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	title.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	top_ribbon.add_child(title)

	btn_auto = _top_button("Auto", func(): set_auto(not auto))
	btn_fast = _top_button("Fast", func(): fast = not fast; _mark(btn_fast, fast))
	btn_log = _top_button("Log", func(): log_panel.visible = not log_panel.visible; _mark(btn_log, log_panel.visible))

	enemy_layer = Control.new()
	enemy_layer.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(enemy_layer)
	ally_layer = Control.new()
	ally_layer.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(ally_layer)

	band = Panel.new()   # the action band: ability text, ability buttons, turn order, skill points
	var bsb := ui.panel_box(0.78)
	bsb.set_corner_radius_all(18)
	band.add_theme_stylebox_override("panel", bsb)
	band.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(band)
	ability_text = RichTextLabel.new()
	ability_text.bbcode_enabled = true
	ability_text.fit_content = false
	ability_text.scroll_active = false
	ability_text.add_theme_font_override("normal_font", ui.font)
	ability_text.add_theme_font_override("bold_font", ui.font_bold)
	ability_text.add_theme_font_size_override("normal_font_size", 16)
	ability_text.add_theme_font_size_override("bold_font_size", 18)
	ability_text.add_theme_color_override("default_color", ui.CREAM)
	ability_text.mouse_filter = Control.MOUSE_FILTER_IGNORE
	band.add_child(ability_text)
	buttons = GridContainer.new()
	buttons.add_theme_constant_override("h_separation", 10)
	buttons.add_theme_constant_override("v_separation", 8)
	band.add_child(buttons)
	turn_strip = HBoxContainer.new()
	turn_strip.add_theme_constant_override("separation", 6)
	turn_strip.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(turn_strip)
	sp_row = HBoxContainer.new()
	sp_row.add_theme_constant_override("separation", 2)
	sp_row.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(sp_row)
	sp_label = ui.label("SP", 18, ui.CREAM, Color("2a1a0e"), 5)
	sp_row.add_child(sp_label)

	fx_layer = Control.new()
	fx_layer.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(fx_layer)
	banner = ui.label("", 30, ui.CREAM, Color("2a1a0e"), 8)
	banner.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	banner.modulate.a = 0.0
	fx_layer.add_child(banner)

	log_panel = PanelContainer.new()
	log_panel.add_theme_stylebox_override("panel", ui.panel_box(0.92))
	log_panel.visible = false
	add_child(log_panel)
	log_text = RichTextLabel.new()
	log_text.scroll_following = true
	log_text.add_theme_font_override("normal_font", ui.font)
	log_text.add_theme_font_size_override("normal_font_size", 15)
	log_text.add_theme_color_override("default_color", ui.CREAM)
	log_panel.add_child(log_text)

	result_box = Control.new()
	result_box.visible = false
	add_child(result_box)


func _top_button(text: String, on_press: Callable) -> Button:
	var b := ui.paper_button(text, "ui/button", 18)
	b.custom_minimum_size = Vector2(96, 44)
	b.pressed.connect(on_press)
	add_child(b)
	return b


func _mark(b: Button, on: bool) -> void:
	b.modulate = Color(1.15, 1.05, 0.6) if on else Color.WHITE


# ---------------------------------------------------------------- a fight

func start(p_seed: int) -> void:
	seed = p_seed
	var team: Array = team_names.map(func(n): return FQData.character(n))
	var enc: Dictionary = FQData.encounters[enc_id]
	state = FQB.start_battle(team, enc, seed, { "autoEnemies": false })
	ev_index = state.events.size()
	busy = false
	result_box.visible = false
	for c in cards.values():
		c.queue_free()
	cards.clear()
	for a in state.allies:
		_add_card(a, ally_layer)
	_build_enemies()
	title.text = "%s · Wave %d" % [enc.name, state.waveIndex + 1]
	log_text.text = ""
	_log_new()
	layout()
	_mark(btn_auto, auto)
	_mark(btn_fast, fast)
	if not opts.has("shot"):
		next()


func _build_enemies() -> void:
	for id in cards.keys():
		if cards[id].unit.side == "enemy":
			cards[id].queue_free()
			cards.erase(id)
	for e in state.enemies:
		_add_card(e, enemy_layer)


func _add_card(u: Dictionary, layer: Control) -> void:
	var c := FQUnitCard.new()
	layer.add_child(c)
	c.setup(u, ui)
	c.picked.connect(_on_card)
	cards[u.id] = c


func unit_of(id):
	for list in [state.allies, state.enemies, state.summons]:
		for u in list:
			if u.id == id:
				return u
	return null


func acting():
	return state.allies[state.active] if state.phase == "player" else null


func wait(s: float) -> void:
	await get_tree().create_timer(s * (0.45 if fast else 1.0)).timeout


## What happens next: an enemy turn, the player's turn (Auto plays it), or the end.
func next() -> void:
	refresh()
	if state.phase == "won" or state.phase == "lost":
		show_result()
		return
	if state.phase == "enemy":
		busy = true
		await wait(0.45)
		FQB.step_enemy(state)
		await play_events()
		next()
		return
	busy = false
	selected = ""
	var entries := FQB.get_actions(state)
	if entries.size() > 0:
		selected = entries[0].key   # the basic attack is ready: tap an enemy to use it
	show_actions()
	if auto:
		busy = true
		await wait(0.5)
		if not auto or state.phase != "player":
			busy = false
			next()
			return
		var choice := FQAuto.auto_choose(state)
		do_act(choice.key, choice.get("targetId"))


func do_act(key: String, target_id) -> void:
	busy = true
	for c in cards.values():
		c.set_targetable(false)
	FQB.act(state, key, target_id)
	await play_events()
	next()


func set_auto(on: bool) -> void:
	auto = on
	_mark(btn_auto, auto)
	if auto and not busy and state.phase == "player":
		next()


# ---------------------------------------------------------------- replaying the engine's events

func play_events() -> void:
	while ev_index < state.events.size():
		var ev: Dictionary = state.events[ev_index]
		ev_index += 1
		await play(ev)
	_log_new()


func play(ev: Dictionary) -> void:
	var c = cards.get(ev.get("targetId", ""))
	match ev.type:
		"act":
			var caster = cards.get(ev.casterId)
			if caster != null:
				caster.lunge(Vector2(0, -1) if caster.unit.side == "ally" else Vector2(0, 1))
			show_banner(ev.get("name", ""), caster)
			await wait(0.35)
		"damage":
			if c != null:
				var from = cards.get(ev.get("by", ""))
				var dir: Vector2 = (c.home - from.home) if from != null else Vector2(0, -1 if c.unit.side == "enemy" else 1)
				c.hit(dir, 1.3 if ev.get("weak") else 1.0)
				c.set_hp(ev.hpAfter, ev.get("shieldAfter", -1.0))
				float_text(c, FQU.n(ev.amount), Color("ffd25a") if ev.get("weak") else Color("ffffff"), 34 if ev.get("weak") else 28, "WEAK!" if ev.get("weak") else "")
				await wait(0.22)
		"heal":
			if c != null and ev.amount > 0:
				c.set_hp(ev.hpAfter)
				float_text(c, "+" + FQU.n(ev.amount), Color("8dff8a"), 26)
				await wait(0.15)
		"dodge":
			if c != null:
				c.dodge()
				float_text(c, "Dodge", Color("bfe8ff"), 24)
				await wait(0.2)
		"down":
			if c != null:
				c.fall()
				await wait(0.3)
		"effect":
			if c != null and ev.get("label"):
				float_text(c, ev.label, Color("9fe6a0") if ev.get("good") else Color("ff9b8a"), 18, "", 0.6)
				await wait(0.08)
		"wave":
			await wait(0.6)
			_build_enemies()
			title.text = "%s · Wave %d" % [state.encounter.name, state.waveIndex + 1]
			layout()
		"revive":
			if c != null:
				c.rise()


func show_banner(text: String, from) -> void:
	banner.text = text
	banner.size = Vector2(size.x, 40)
	var y: float = (from.home.y + (from.get_parent().position.y if from != null else 0.0)) if from != null else size.y * 0.4
	banner.position = Vector2(0, y - 46 if from != null and from.unit.side == "ally" else y + FQUnitCard.H + 6)
	var t := create_tween()
	banner.modulate.a = 0.0
	t.tween_property(banner, "modulate:a", 1.0, 0.1)
	t.tween_interval(0.7)
	t.tween_property(banner, "modulate:a", 0.0, 0.3)


func float_text(card: FQUnitCard, text: String, color: Color, px: int, tag := "", hold := 0.4) -> void:
	var l := ui.label(text if tag == "" else "%s\n%s" % [tag, text], px, color, Color("2a1a0e"), 7)
	l.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	l.size = Vector2(FQUnitCard.W, 80)
	var at: Vector2 = card.get_global_rect().position + Vector2(0, FQUnitCard.H * 0.3 * card.scale.y) + Vector2(randf_range(-14, 14), 0)
	l.position = at - fx_layer.global_position
	l.scale = Vector2(card.scale.x, card.scale.y)
	fx_layer.add_child(l)
	var t := create_tween()
	t.tween_property(l, "position:y", l.position.y - 46, 0.7 + hold).set_trans(Tween.TRANS_QUAD).set_ease(Tween.EASE_OUT)
	t.parallel().tween_property(l, "modulate:a", 0.0, 0.35).set_delay(0.35 + hold)
	t.tween_callback(l.queue_free)


func _log_new() -> void:
	var shown := log_text.get_meta("n", 0) as int
	for i in range(shown, state.log.size()):
		log_text.append_text(str(state.log[i]) + "\n")
	log_text.set_meta("n", state.log.size())


# ---------------------------------------------------------------- refreshing

func refresh() -> void:
	var now = acting()
	for c in cards.values():
		if is_instance_valid(c):
			c.refresh(ui)
			c.set_turn(now != null and c.uid == now.id)
	_turn_order()
	_sp()


func _sp() -> void:
	for c in sp_row.get_children():
		if c != sp_label:
			c.queue_free()
	var mx := FQB.max_sp(state)
	var px := 30.0 if portrait else 34.0
	for i in int(mx):
		var t := TextureRect.new()
		t.texture = ui.tex("ui/skillpoint" if i < state.sp else "ui/skillpoint-empty")
		t.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
		t.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
		t.custom_minimum_size = Vector2(px, px)
		t.mouse_filter = Control.MOUSE_FILTER_IGNORE
		sp_row.add_child(t)


func _turn_order() -> void:
	for c in turn_strip.get_children():
		c.queue_free()
	var list: Array = FQB.turn_order(state, 7 if portrait else 8).list
	var first := true
	for entry in list:
		var u = unit_of(entry.id)
		if u == null:
			continue
		var tile := Panel.new()
		var sz := 64.0 if first else 50.0
		tile.custom_minimum_size = Vector2(sz, sz)
		tile.size_flags_vertical = Control.SIZE_SHRINK_END
		var sb := StyleBoxFlat.new()
		sb.bg_color = Color("2a1a0e")
		sb.border_color = FQUnitCard.element_color_of(u.get("element")) if u.side == "ally" else FQUnitCard.ENEMY_RED
		sb.set_border_width_all(3 if first else 2)
		sb.set_corner_radius_all(int(sz / 2))
		tile.add_theme_stylebox_override("panel", sb)
		tile.clip_children = CanvasItem.CLIP_CHILDREN_AND_DRAW
		tile.mouse_filter = Control.MOUSE_FILTER_IGNORE
		var pic := TextureRect.new()
		pic.texture = FQUnitCard.art_of(u)
		pic.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
		pic.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_COVERED
		pic.position = Vector2(3, 3)
		pic.size = Vector2(sz - 6, sz - 6)
		pic.mouse_filter = Control.MOUSE_FILTER_IGNORE
		tile.add_child(pic)
		if entry.letter != "":
			var l := ui.label(entry.letter, 14, ui.CREAM, Color("5a1d12"), 5)
			l.position = Vector2(sz - 16, sz - 22)
			tile.add_child(l)
		turn_strip.add_child(tile)
		first = false


# ---------------------------------------------------------------- abilities and targets

func show_actions() -> void:
	for b in buttons.get_children():
		buttons.remove_child(b)
		b.queue_free()
	var unit = acting()
	if unit == null:
		ability_text.text = ""
		for c in cards.values():
			c.set_targetable(false)
		return
	for entry in FQB.get_actions(state):
		var ab: Dictionary = entry.ability
		var cost := ""
		if entry.key == "ultimate":
			cost = "Ultimate"
		elif entry.cost > 0:
			cost = "%s SP" % FQU.n(entry.cost)
		elif float(FQB.g(ab, "spGain", 0.0)) > 0:
			cost = "+%s SP" % FQU.n(ab.spGain)
		var b := ui.paper_button("%s\n%s" % [ab.name, cost], "ui/skill-button", 17 if portrait else 18)
		b.custom_minimum_size = Vector2(0, 74) if portrait else Vector2(180, 80)
		b.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		b.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
		b.disabled = not entry.usable
		if not entry.usable:
			b.tooltip_text = entry.reason
		if entry.key == selected:
			b.modulate = Color(1.18, 1.08, 0.7)
		var key: String = entry.key
		b.pressed.connect(func(): _on_ability(key))
		buttons.add_child(b)
	_show_selection()
	if not portrait:
		layout()


func _entry(key: String):
	for e in FQB.get_actions(state):
		if e.key == key:
			return e
	return null


func _on_ability(key: String) -> void:
	if busy:
		return
	var entry = _entry(key)
	if entry == null or not entry.usable:
		return
	var target: String = str(entry.ability.get("target"))
	if key == selected and target != "enemy" and target != "ally":
		do_act(key, null)   # a second tap uses an ability with no target to pick
		return
	selected = key
	show_actions()


func _show_selection() -> void:
	var unit = acting()
	var entry = _entry(selected) if selected != "" else null
	for c in cards.values():
		c.set_targetable(false)
	if unit == null or entry == null:
		return
	var ab: Dictionary = entry.ability
	var target: String = str(ab.get("target"))
	var how := ""
	if target == "enemy" or target == "ally":
		for t in FQB.valid_targets(state, unit, ab):
			if cards.has(t.id):
				cards[t.id].set_targetable(true)
		how = "Tap %s." % ("an enemy" if target == "enemy" else "an ally")
	else:
		how = "Tap %s again to use it." % ab.name
	ability_text.text = "[b]%s[/b]  [color=#e8c98a]%s[/color]\n%s" % [ab.name, how, FQText.ability_text(ab, "ally", unit.element)]


func _on_card(card: FQUnitCard) -> void:
	if busy or state.phase != "player" or not card.targetable:
		return
	do_act(selected, card.uid)


# ---------------------------------------------------------------- the end

func show_result() -> void:
	busy = true
	print("Fight over: %s after %s actions" % [state.phase, FQU.n(state.actionCount)])
	for c in result_box.get_children():
		c.queue_free()
	result_box.visible = true
	result_box.set_anchors_preset(Control.PRESET_FULL_RECT)
	result_box.size = size
	var shade := ColorRect.new()
	shade.color = Color(0.08, 0.05, 0.03, 0.55)
	shade.set_anchors_preset(Control.PRESET_FULL_RECT)
	shade.size = size
	result_box.add_child(shade)
	var won: bool = state.phase == "won"
	var l := ui.label("Victory!" if won else "Defeat", 72, Color("ffe27a") if won else Color("ff9b8a"), Color("2a1a0e"), 12)
	l.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	l.size = Vector2(size.x, 100)
	l.position = Vector2(0, size.y * 0.32)
	result_box.add_child(l)
	var sub := ui.label("%s actions" % FQU.n(state.actionCount), 24, ui.CREAM, Color("2a1a0e"), 6)
	sub.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	sub.size = Vector2(size.x, 40)
	sub.position = Vector2(0, size.y * 0.32 + 100)
	result_box.add_child(sub)
	var again := ui.paper_button("Fight again", "ui/button", 24)
	again.size = Vector2(240, 70)
	again.position = Vector2((size.x - 240) / 2, size.y * 0.32 + 160)
	again.pressed.connect(func(): start(randi() % 1000000))
	result_box.add_child(again)


# ---------------------------------------------------------------- layout

func layout() -> void:
	# design size: 1600x900 on a wide window, 720x1280 on an upright one (then stretched to fit, keeping the shape)
	var win := Vector2(get_tree().root.size)
	var base := Vector2i(720, 1280) if win.y > win.x else Vector2i(1600, 900)
	if get_tree().root.content_scale_size != base:
		get_tree().root.content_scale_size = base
		return   # the viewport changes size: layout() runs again
	var vs := get_viewport_rect().size
	size = vs
	portrait = vs.y > vs.x
	var enc: Dictionary = state.encounter if state else {}
	var bgp = enc.get("backgroundPortrait") if portrait else null
	if bgp == null and portrait and str(enc.get("background", "")).ends_with("-landscape.webp"):
		bgp = str(enc.background).replace("-landscape", "-portrait")
	bg.texture = ui.tex(bgp if bgp else str(enc.get("background", "assets/ui/battle-background.webp")))
	bg.size = vs

	var top := 64.0 if portrait else 60.0
	top_ribbon.size = Vector2(min(vs.x * (0.62 if portrait else 0.42), 640.0), 54 if portrait else 56)
	top_ribbon.position = Vector2(8, 8) if portrait else Vector2((vs.x - top_ribbon.size.x) / 2, 6)
	title.size = top_ribbon.size
	title.add_theme_font_size_override("font_size", 18 if portrait else 22)
	var bx := vs.x - 8
	for b in [btn_log, btn_fast, btn_auto]:
		b.custom_minimum_size = Vector2(76, 44) if portrait else Vector2(96, 44)
		b.size = b.custom_minimum_size
		bx -= b.size.x + 6
		b.position = Vector2(bx + 6, 12 if portrait else 10)

	var n_enemies: int = state.enemies.size()
	var gap := 18.0 if portrait else 34.0
	var e_scale: float = min(0.98 if portrait else 1.0, (vs.x - 24 - gap * (n_enemies - 1)) / (FQUnitCard.W * n_enemies))
	var a_scale: float = min(1.08 if portrait else 1.0, (vs.x - 24 - gap * 2) / (FQUnitCard.W * 3))
	var band_h := 330.0 if portrait else 190.0
	var enemy_y := top + (64.0 if portrait else 52.0)
	var ally_y: float = (vs.y - band_h - 120 - FQUnitCard.H * a_scale) if portrait else (vs.y - band_h - FQUnitCard.H * a_scale - 40)
	_place_row(state.enemies.map(func(e): return cards.get(e.id)), enemy_y, e_scale, gap, vs.x)
	_place_row(state.allies.map(func(a): return cards.get(a.id)), ally_y, a_scale, gap, vs.x)

	if portrait:
		band.position = Vector2(8, vs.y - band_h - 8)
		band.size = Vector2(vs.x - 16, band_h)
		ability_text.position = Vector2(16, 12)
		ability_text.size = Vector2(band.size.x - 32, 120)
		buttons.columns = 2
		buttons.position = Vector2(14, 136)
		buttons.size = Vector2(band.size.x - 28, band_h - 150)
		turn_strip.position = Vector2(12, band.position.y - 78)
		sp_row.position = Vector2(vs.x - 12 - (FQB.max_sp(state) * 32 + 40), band.position.y - 46)
	else:
		band.position = Vector2(vs.x * 0.27, vs.y - band_h - 10)
		band.size = Vector2(vs.x * 0.73 - 10, band_h)
		var n_buttons: int = max(1, buttons.get_child_count())
		buttons.columns = n_buttons
		buttons.position = Vector2(14, 14)
		buttons.size = Vector2(n_buttons * 180 + (n_buttons - 1) * 10, band_h - 28)
		ability_text.position = Vector2(buttons.size.x + 32, 12)
		ability_text.size = Vector2(band.size.x - buttons.size.x - 46, band_h - 24)
		turn_strip.position = Vector2(14, vs.y - 88)
		sp_row.position = Vector2(16, vs.y - band_h - 4)
	log_panel.position = Vector2(8, top + 8) if portrait else Vector2(vs.x - 440, 66)
	log_panel.size = Vector2(vs.x - 16, vs.y * 0.45) if portrait else Vector2(430, vs.y * 0.5)
	fx_layer.size = vs
	if result_box.visible:
		show_result()


func _place_row(row: Array, y: float, s: float, gap: float, width: float) -> void:
	var list := row.filter(func(c): return c != null)
	var w := FQUnitCard.W * s
	var total: float = w * list.size() + gap * max(0, list.size() - 1)
	var x: float = (width - total) / 2.0
	for c in list:
		c.scale = Vector2(s, s)
		c.pivot_offset = Vector2.ZERO
		c.home = Vector2(x, y)
		c.position = c.home
		x += w + gap


# ---------------------------------------------------------------- screenshots (for checking the look)

func _shoot() -> void:
	var steps := int(opts.get("steps", "0"))
	var played := 0
	auto = false
	while (played < steps or state.phase == "enemy") and (state.phase == "player" or state.phase == "enemy"):
		if state.phase == "enemy":
			FQB.step_enemy(state)
		else:
			var c := FQAuto.auto_choose(state)
			FQB.act(state, c.key, c.get("targetId"))
			played += 1
		if state.events.size() > 0 and state.events.slice(ev_index).any(func(e): return e.type == "wave"):
			_build_enemies()
		ev_index = state.events.size()
	_log_new()
	if state.phase == "won" or state.phase == "lost":
		show_result()
	else:
		refresh()
		layout()
		var entries := FQB.get_actions(state)
		selected = entries[0].key if entries.size() > 0 else ""
		if opts.has("pick"):
			var i := int(opts.pick)
			if i < entries.size() and entries[i].usable:
				selected = entries[i].key
		show_actions()
	if opts.has("log"):
		log_panel.visible = true
	for i in 30:
		await get_tree().process_frame
	await RenderingServer.frame_post_draw
	get_viewport().get_texture().get_image().save_png(opts.shot)
	get_tree().quit()
