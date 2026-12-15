## The battle screen: puts a fight (FQBattleController) on a layout scene and keeps the two in step.
## It picks the layout by the window's shape (desktop landscape 1600x900, phone portrait 720x1280), fills
## its slots with cards, intent plaques, ability buttons, the turn plate, timeline, SP and log, redraws them
## when the fight changes, and plays each engine event as a small motion (it is the controller's presenter).
##
## Command-line options (after `--`): --team=DRLa,Jello,Erlyn --enc=desert --seed=7 --auto
##   --skins=DRLa:ascended,Jello:chaos   wear skins (their card frames)
##   --fast  shorter waits;  --exit  quit when the fight ends (for test runs)
##   --shot=path.png [--steps=N] [--pick=N] [--hover=intent|ability|status] [--profile=N] [--log]
##       play N actions on Auto without waiting, choose ability N, show an info box or a profile, save a screenshot, quit
extends Control

const LANDSCAPE := preload("res://scenes/battle_landscape.tscn")
const PORTRAIT := preload("res://scenes/battle_portrait.tscn")
const CARD := preload("res://ui/unit_card.tscn")
const ABILITY := preload("res://ui/ability_button.tscn")

signal change_party   # the result screen's "Change party" (the menus take over)
signal leave          # "Leave battle" when the menus host this board (a Gauntlet run: back to its menu)
signal new_run(team: Array)
signal ascension_over(run: Dictionary)   # an Ascension fight is over: back to the climb (its pick, or its end)   # the end of a Gauntlet run: "New run" (the team screen, this party preselected)

var preset := {}      # set by FQGame before adding the board: { team: [names], enc: id }

var fight := FQBattleController.new()
var opts := {}
var L: FQBattleLayout                # the layout in use
var portrait := false
var cards := {}                      # unit id -> FQCard
var slots := {}                      # unit id -> FQCardSlot
var plaques := {}                    # enemy id -> FQIntentPlaque
var buttons := []                    # FQAbilityButton
var btn := {}                        # round buttons by name
var k := 1.0                         # card scale
var muted := false
var result: Control
var lines: Dictionary = FQData.read("voice")
var dialogue_rng := RandomNumberGenerator.new()
var bubble: Label
var previous_lines := {}
var perk_bar: HBoxContainer
var perk_badges := {}                # Gauntlet perk tier -> its badge on the perk bar
var orb_bar: Label
var _shown_turn := ""
var _hover_intent: FQIntentPlaque


func _ready() -> void:
	FQData.ensure()
	theme = load("res://ui/theme.tres")
	set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	for a in OS.get_cmdline_user_args():
		var kv := a.trim_prefix("--").split("=", true, 1)
		opts[kv[0]] = kv[1] if kv.size() > 1 else "1"
	if opts.has("team"):
		fight.team_names = Array(opts.team.split(","))
	if preset.has("team"):
		fight.team_names = preset.team
	if opts.has("skins"):
		for pair in opts.skins.split(","):
			var p: PackedStringArray = pair.split(":")
			FQUi.skins[p[0]] = p[1]
	fight.enc_id = preset.get("enc", opts.get("enc", "alphaEasy"))
	if opts.has("shot") or opts.has("nosave"):
		FQEndless.nosave = true
		FQAscension.nosave = true
	if preset.has("endless"):   # a Gauntlet round (the run saves itself after every action)
		fight.endless_run = preset.endless
		fight.resume = preset.get("resume", false)
	elif opts.has("gauntlet"):   # screenshots: a run played on Auto up to round --gauntlet=N
		fight.endless_run = test_run(fight.team_names, int(opts.gauntlet), int(opts.get("seed", "7")))
	fight.auto = opts.has("auto")
	fight.fast = opts.has("fast")
	fight.presenter = self
	add_child(fight)
	fight.restarted.connect(_build_layout)
	fight.changed.connect(redraw)
	fight.pending_changed.connect(func(_k): redraw())
	fight.finished.connect(show_result)
	get_viewport().size_changed.connect(_on_resize)
	_on_resize(true)
	fight.start(int(opts.get("seed", randi() % 1000000)), not opts.has("shot"))
	if opts.has("shot"):
		_shoot.call_deferred()
	else:
		_opening_line.call_deferred()


# ---------------------------------------------------------------- choosing and building the layout

func _on_resize(force := false) -> void:
	var win := Vector2(get_tree().root.size)
	var tall := win.y > win.x
	var base := Vector2i(720, 1280) if tall else Vector2i(1600, 900)
	if get_tree().root.content_scale_size != base:
		get_tree().root.content_scale_size = base
	if tall != portrait or L == null or force:
		portrait = tall
		_build_layout()
	else:
		if portrait:
			for button in buttons:
				button.custom_minimum_size.x = _phone_button_w()
		_fit_rows()


func _build_layout() -> void:
	if L != null:
		remove_child(L)
		L.queue_free()
	L = (PORTRAIT if portrait else LANDSCAPE).instantiate()
	add_child(L)
	result = null
	cards.clear()
	slots.clear()
	plaques.clear()
	buttons.clear()
	_shown_turn = ""
	var tl: FQTimeline = L.get_node("%Timeline")
	tl.configure(L.token_px, L.token_first_px)
	var lg: FQBattleLog = L.get_node("%Log")
	lg.configure(portrait)
	lg.closed.connect(func(): _toggle_log(false))
	_corner_buttons()
	_setup_orb()
	if fight.state:
		_build_board()
		redraw()


func _setup_orb() -> void:
	var main := L.get_node("Main")
	perk_bar = HBoxContainer.new()
	perk_bar.alignment = BoxContainer.ALIGNMENT_CENTER
	perk_bar.add_theme_constant_override("separation", 20)
	main.add_child(perk_bar)
	main.move_child(perk_bar, main.get_node("EnemyRow").get_index())
	perk_bar.hide()
	orb_bar = FQUi.label("", "Display")
	main.add_child(orb_bar)
	main.move_child(orb_bar, main.get_node("EnemyRow").get_index())
	orb_bar.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	orb_bar.size_flags_horizontal = Control.SIZE_SHRINK_CENTER
	orb_bar.add_theme_font_size_override("font_size", 20 if portrait else 17)
	var panel := StyleBoxFlat.new()
	panel.bg_color = Color("34213cf5")
	panel.border_color = Color("dfb477")
	panel.set_border_width_all(2)
	panel.set_corner_radius_all(12)
	panel.content_margin_left = 16
	panel.content_margin_right = 16
	panel.content_margin_top = 4
	panel.content_margin_bottom = 4
	orb_bar.add_theme_stylebox_override("normal", panel)
	orb_bar.hide()
	FQInfoPopup.attach(orb_bar, func(): return str(fight.state.encounter.get("tip", orb_bar.text)))


func _show_perks(endless) -> void:
	var visible_before := perk_bar.visible
	perk_bar.visible = endless != null
	FQUi.clear(perk_bar)
	perk_badges.clear()
	if endless != null:
		for tier in ["bronze", "silver", "gold", "prismatic"]:
			var entries := PackedStringArray()
			for id in endless.run.items:
				var item: Dictionary = FQData.ENDLESS_ITEMS[id]
				if item.tier == tier:
					entries.append("%s - %s" % [item.name, item.text])
			if entries.is_empty():
				continue
			var badge := HBoxContainer.new()
			badge.add_child(FQUi.icon_rect(FQUi.tex(FQData.ENDLESS.icons[tier]), 44 if portrait else 32))
			badge.add_child(FQUi.label("x%d" % entries.size(), "Display"))
			perk_bar.add_child(badge)
			perk_badges[tier] = badge
			var info := "[b]%s[/b]\n%s" % [tier.capitalize(), FQUi._esc("\n".join(entries))]
			FQInfoPopup.attach(badge, func(): return info)
		if perk_bar.get_child_count() == 0:
			perk_bar.add_child(FQUi.label("No perks yet", "Display"))
	if visible_before != perk_bar.visible:
		_fit_rows()


func _show_orb(o) -> void:
	var has_orb: bool = o != null and o.has("carrierId")
	for id in cards:
		var c: FQCard = cards[id]
		if is_instance_valid(c):
			c.set_orb(o if has_orb and id == o.carrierId else null, _orb_tip)
	var was_visible := orb_bar.visible
	orb_bar.visible = false   # the browser shows the orb on its carrier's card only
	if has_orb:
		var carrier = fight.unit_of(o.carrierId)
		var who: String = carrier.name if carrier != null else "Chaos"
		var separator := "\n" if portrait else "  ·  "
		orb_bar.text = ("%s  ·  %s" + separator + "%d action%s  ·  Crack %d/%d") % [
			who, o.name, o.count, "" if o.count == 1 else "s", min(o.crackMax, round(o.crack)), o.crackMax]
		orb_bar.update_minimum_size()
		orb_bar.modulate = Color("ffac99") if o.count <= 3 else Color.WHITE
	if was_visible != orb_bar.visible:
		_fit_rows()


func _orb_tip() -> String:
	var o = fight.state.get("orb")
	if o == null or not o.has("carrierId"):
		return ""
	var how := FQB.orb_crack_text(fight.state.encounter.get("orb"))   # which hits crack it; else the fight's tip
	return "[b]Chaos Orb[/b]: %s in %d action%s. Crack %d / %d.\n%s" % [o.name, o.count, "" if o.count == 1 else "s",
		min(o.crackMax, round(o.crack)), o.crackMax, FQUi._esc(how if how != "" else str(fight.state.encounter.get("tip", "")))]


func _corner_buttons() -> void:
	var host: HBoxContainer = L.get_node("%Corner")
	var px: float = L.round_px
	btn.clear()
	if portrait:
		btn.log = FQRoundButton.make("log", "Battle log", px, true)
		btn.log.toggled.connect(_toggle_log)
	btn.auto = FQRoundButton.make("auto", "Auto: the party plays by itself", px, true)
	btn.auto.toggled.connect(func(on): fight.set_auto(on))
	btn.fast = FQRoundButton.make("fast", "Fast: shorter waits between moves", px, true)
	btn.fast.toggled.connect(func(on): fight.fast = on)
	if not portrait:
		btn.leave = FQRoundButton.make("leave", "Leave battle" if preset.has("team") else "Restart battle", px)
		btn.leave.pressed.connect(_leave)
	btn.options = FQRoundButton.make("options", "Options", px)
	btn.options.pressed.connect(_options)
	if not portrait:
		btn.sound = FQRoundButton.make("muted" if muted else "sound", "Sound", px, true)
		btn.sound.toggled.connect(func(on): muted = on; btn.sound.set_glyph("muted" if on else "sound"))
	for b in btn.values():
		host.add_child(b)


func _toggle_log(on: bool) -> void:
	var lg: FQBattleLog = L.get_node("%Log")
	if not portrait:
		return
	lg.visible = on
	if btn.has("log") and btn.log.button_pressed != on:
		btn.log.set_pressed_no_signal(on)
	if on:
		lg.to_bottom()
		lg.modulate.a = 0.0
		create_tween().tween_property(lg, "modulate:a", 1.0, 0.15)


func _options() -> void:
	# a small sheet: sound, and leaving (no menus yet: a new fight)
	var host: Control = L.get_node("%Overlay")
	for c in host.get_children():
		if c.name == "Options":
			c.queue_free()
			return
	var sheet := PanelContainer.new()
	sheet.name = "Options"
	sheet.theme_type_variation = "PopPanel"
	var col := VBoxContainer.new()
	col.add_theme_constant_override("separation", 8)
	sheet.add_child(col)
	var snd := Button.new()
	snd.text = "Sound: off" if muted else "Sound: on"
	snd.pressed.connect(func(): muted = not muted; snd.text = "Sound: off" if muted else "Sound: on")
	col.add_child(snd)
	var leave := Button.new()
	leave.text = "Leave battle" if preset.has("team") else "Restart battle"
	leave.pressed.connect(func(): sheet.queue_free(); _leave())
	col.add_child(leave)
	host.add_child(sheet)
	host.mouse_filter = Control.MOUSE_FILTER_IGNORE
	await get_tree().process_frame
	var b: Control = btn.options
	var r := b.get_global_rect()
	sheet.global_position = Vector2(clampf(r.end.x - sheet.size.x, 8, size.x - sheet.size.x - 8), r.end.y + 8 if portrait else r.position.y - sheet.size.y - 8)


## Cards for everyone, in their rows.
func _build_board() -> void:
	var st := fight.state
	var enc: Dictionary = st.encounter
	var bg = enc.get("backgroundPortrait") if portrait else enc.get("background")
	if bg == null:
		bg = enc.get("background", "assets/ui/battle-background.webp")
	(L.get_node("%Background") as TextureRect).texture = FQUi.tex(str(bg))
	var row: HBoxContainer = L.get_node("%AllyRow")
	FQUi.clear(row)
	for a in st.allies:
		_slot_for(a, row)
	_build_enemies()
	var lg: FQBattleLog = L.get_node("%Log")
	lg.reset()
	lg.add_from(st, fight.everyone())


func _build_enemies() -> void:
	var row: HBoxContainer = L.get_node("%EnemyRow")
	for id in cards.keys():
		if cards[id].unit.side == "enemy":
			cards.erase(id)
			slots.erase(id)
			plaques.erase(id)
	FQUi.clear(row)
	for e in fight.state.enemies:
		_slot_for(e, row)
	_fit_rows()


func _slot_for(u: Dictionary, row: Container) -> FQCardSlot:
	var c: FQCard = CARD.instantiate()
	var slot := FQCardSlot.new()
	row.add_child(slot)
	var plaque: FQIntentPlaque = null
	if u.side == "enemy":
		plaque = FQIntentPlaque.new()
	slot.setup(c, plaque, k)
	c.show_unit(u, fight.state)
	if plaque != null:
		plaque.setup(u, fight.state, portrait)
		plaque.hovered.connect(_on_intent_hover)
		plaques[u.id] = plaque
	c.tapped.connect(_on_card_tap)
	c.profile_requested.connect(_on_profile)
	c.hovered.connect(func(_c, _on): pass)
	cards[u.id] = c
	slots[u.id] = slot
	slot.relayout()
	return slot


## Card scale: as big as fits, both across (cards and their status icons) and down (the two rows and the HUD).
func _fit_rows() -> void:
	if L == null or fight.state.is_empty():
		return
	var vs := get_viewport_rect().size
	var across := 9.0
	for pair in [["%EnemyRow", fight.state.enemies], ["%AllyRow", fight.state.allies]]:
		var n: int = max(1, pair[1].size())
		var gap: float = (L.get_node(pair[0]) as HBoxContainer).get_theme_constant("separation")
		var w := 0.0
		for u in pair[1]:
			w += (FQCard.BOSS_W if FQUi.is_boss(u) else FQCard.W) + 2 * 22.0
		across = min(across, (vs.x - 28 - gap * (n - 1)) / max(w, 1.0))
	# down: what is left of the height once the fixed parts (top bar, plate, abilities, timeline) have theirs
	var fixed := 0.0
	var main: VBoxContainer = L.get_node("Main")
	for ch in main.get_children():
		if ch.name != "EnemyRow" and ch.name != "AllyRow":
			fixed += ch.get_combined_minimum_size().y
	fixed += main.offset_top - main.offset_bottom + 30
	var rows_h := FQIntentPlaque.H + FQCardSlot.PLAQUE_GAP + FQCard.H + FQCardSlot.ENEMY_BOTTOM + FQCardSlot.ALLY_TOP + FQCard.H + FQCardSlot.ALLY_BOTTOM
	var down: float = (vs.y - fixed) / rows_h
	k = clampf(min(across, down), 0.55, 1.15)
	if opts.has("debug"):
		print("fit: fixed=%s rows=%s k=%s across=%s down=%s" % [fixed, rows_h, k, across, down])
		for ch in main.get_children():
			print("  ", ch.name, " ", ch.get_combined_minimum_size())
	for s in slots.values():
		s.set_k(k)


# ---------------------------------------------------------------- redrawing from the state

func redraw() -> void:
	if L == null or fight.state.is_empty():
		return
	var st := fight.state
	if cards.is_empty():
		_build_board()
	elif st.get("endless") != null and st.enemies.any(func(e): return not cards.has(e.id)):
		_build_enemies()   # enemies dropped in without being shown (skipped ahead, or a resumed round)
	_show_orb(st.orb)
	_show_perks(st.endless)
	var now = fight.acting()
	var pending := fight.pending
	var targets := fight.targets_for_pending()
	var target_ids := targets.map(func(t): return t.id)
	var heavy := {}
	for p in plaques.values():
		if is_instance_valid(p):
			p.refresh()
			for t in p.heavy_hit:
				heavy[t.id] = true
	for id in cards:
		var c: FQCard = cards[id]
		if not is_instance_valid(c):
			continue
		c.refresh()
		if c.unit.side == "enemy":
			c.set_burrowed(c.unit.alive and c.unit.effects.any(func(e): return e.type == "burrowed"))
			c.set_enraged(c.unit.alive and c.unit.get("enraged", false))
		var is_now: bool = now != null and c.uid == now.id
		c.set_state(is_now, FQU.includes(target_ids, id), heavy.has(id))
		slots[id].relayout()
	_plate(now, pending, targets)
	_abilities(now)
	(L.get_node("%Timeline") as FQTimeline).show_order(st, fight.unit_of)
	var sp: FQSpBar = L.get_node("%SpBar")
	sp.show_sp(st.sp, FQB.max_sp(st), L.coin_px)
	_place_hud.call_deferred()
	(L.get_node("%Log") as FQBattleLog).add_from(st, fight.everyone())
	var ribbon: Label = L.get_node("%RibbonText")
	if st.get("endless") != null:   # Gauntlet: the round, and how many enemies are still to beat
		var left: int = st.endless.queue.size() + st.enemies.filter(func(e): return e.alive).size()
		if fight.endless_run.get("mode") == "ascension":   # the fight's name (Battle, Elite, the boss's)
			ribbon.text = "%s · %d left" % [st.encounter.get("name", ""), left]
		else:
			ribbon.text = "Round %s of %s · %d left" % [FQU.n(fight.endless_run.round), FQU.n(FQData.ENDLESS.rounds), left]
	else:
		var wave_n: int = st.encounter.waves.size() if st.encounter.has("waves") else 1
		ribbon.text = "Wave %d of %d · %s" % [st.waveIndex + 1, wave_n, st.encounter.get("difficulty", "")]
	_fit_ribbon(ribbon)
	if btn.has("auto") and btn.auto.button_pressed != fight.auto:
		btn.auto.set_pressed_no_signal(fight.auto)
	if btn.has("fast") and btn.fast.button_pressed != fight.fast:
		btn.fast.set_pressed_no_signal(fight.fast)


func _plate(now, pending: String, targets: Array) -> void:
	var plate: FQTurnPlate = L.get_node("%Plate")
	var st := fight.state
	if st.phase == "won" or st.phase == "lost":
		plate.say("Victory!" if st.phase == "won" else "Defeat", "end")
		return
	if now == null:
		var order: Array = FQB.turn_order(st, 1).list
		var who = fight.unit_of(order[0].id) if order.size() > 0 else null
		plate.say("%s's turn" % who.name if who != null else "Enemy turn", "enemy")
		return
	var e = fight.entry(pending) if pending != "" else null
	if e != null and targets.size() > 0:
		plate.say("Choose a target for %s" % e.ability.name, "target")
	elif e != null:
		plate.say("Tap %s again to use it" % e.ability.name, "ult" if pending == "ultimate" else "target")
	else:
		plate.say("%s's turn%s" % [now.name, " · Auto" if fight.auto else ""], "turn")


func _abilities(now) -> void:
	var grid: GridContainer = L.get_node("%Abilities")
	grid.columns = L.ability_columns
	var big: bool = portrait
	if now == null:
		for b in buttons:   # between your turns the last buttons stay, greyed, so nothing jumps
			b.set_usable(false)
			b.set_pending(false)
		return
	var entries := fight.actions()
	var turn_key := "%s:%s" % [now.id, FQU.n(fight.state.actionCount)]
	var fresh := turn_key != _shown_turn
	if fresh:
		_shown_turn = turn_key
		FQUi.clear(grid)
		buttons.clear()
		var i := 0
		for e in entries:
			var b: FQAbilityButton = ABILITY.instantiate()
			grid.add_child(b)
			if big:
				b.custom_minimum_size = Vector2(_phone_button_w(), 100)
			b.setup(e, i, now, fight.state, big)
			b.chosen.connect(_on_ability)
			buttons.append(b)
			b.modulate.a = 0.0
			var t := b.create_tween()
			t.tween_interval(0.04 * i)
			t.tween_property(b, "modulate:a", 1.0, 0.18)
			i += 1
	else:
		for b in buttons:
			var e = fight.entry(b.key)
			if e != null:
				b.entry = e
				b.set_usable(e.usable and not fight.busy)
	for b in buttons:
		b.set_pending(b.key == fight.pending)
		if fight.busy:
			b.set_usable(false)


## Phone ability width: two columns with a margin on each side (browser: gap 16px, the board's padding).
func _phone_button_w() -> float:
	return (get_viewport_rect().size.x - 2 * 30 - 16) / 2


## The SP drawer sits centred on the timeline's top edge, its foot hidden behind the timeline (browser .sp-row).
func _place_hud() -> void:
	var tl: FQTimeline = L.get_node("%Timeline")
	var sp: FQSpBar = L.get_node("%SpBar")
	var stack: Control = L.get_node("%HudStack")
	tl.reset_size()
	sp.reset_size()
	var w: float = tl.get_combined_minimum_size().x
	if portrait:
		w = get_viewport_rect().size.x
	var tl_h: float = tl.get_combined_minimum_size().y
	var sp_h: float = sp.get_combined_minimum_size().y
	var top: float = sp_h + FQSpBar.PAD.top
	tl.position = Vector2(0, top)
	tl.size = Vector2(w, tl_h)
	sp.size = sp.get_combined_minimum_size()
	sp.position = Vector2((w - sp.size.x) / 2, top - sp_h - FQSpBar.PAD.bottom + 10)
	stack.custom_minimum_size = Vector2(w, top + tl_h)


func _on_ability(b: FQAbilityButton, touch: bool) -> void:
	FQInfoPopup.current.close() if FQInfoPopup.current else null
	var r := fight.choose(b.key, touch)
	if r == "pending" and touch:   # a finger can't hover: the first tap also says what the ability does
		FQInfoPopup.current.show_for(b, b.info, true)


func _on_card_tap(c: FQCard, _touch: bool) -> void:
	if not fight.pick_target(c.uid) and fight.pending != "" and not c.targetable:
		fight.cancel()


func _on_profile(c: FQCard) -> void:
	if L.get_node("%Overlay").get_children().any(func(node): return node is FQProfile):
		return
	if FQInfoPopup.current:
		FQInfoPopup.current.close()
	FQProfile.open(L.get_node("%Overlay"), c.unit, fight.state, portrait)


func _on_intent_hover(p: FQIntentPlaque, on: bool) -> void:
	# hovering an enemy's move lifts the cards it is aimed at a little, so you see who is in danger
	var targets = FQIntentPlaque.targets_of(fight.state, p.enemy) if p.enemy.get("intent") != null else []
	if targets == null:
		targets = fight.state.allies.filter(func(a): return a.alive)
	for t in targets:
		if cards.has(t.id):
			var c: FQCard = cards[t.id]
			c.create_tween().tween_property(c, "scale", Vector2(1.04, 1.04) if on else Vector2.ONE, 0.15)


func _unhandled_input(e: InputEvent) -> void:
	for overlay in L.get_node("%Overlay").get_children():
		if overlay is FQProfile:
			return
	if e is InputEventKey and e.pressed and not e.echo:
		if e.keycode == KEY_ESCAPE:
			if FQInfoPopup.current:
				FQInfoPopup.current.close()
			fight.cancel()
		var n: int = e.keycode - KEY_1
		if n >= 0 and n < buttons.size():
			_on_ability(buttons[n], false)


# ---------------------------------------------------------------- playing events (the controller's presenter)

func _opening_line() -> void:
	await get_tree().process_frame
	await get_tree().process_frame
	var speakers: Array = fight.state.allies.filter(func(u): return lines.has(u.name))
	if not speakers.is_empty():
		_speak(speakers[dialogue_rng.randi_range(0, speakers.size() - 1)], "start")


func _speak(u: Dictionary, moment: String, enemy := "you") -> void:
	var choices: Array = lines.get(u.name, {}).get(moment, []).duplicate()
	if choices.is_empty() or not cards.has(u.id):
		return
	if is_instance_valid(bubble):
		if moment == "skill":
			return
		bubble.hide()
		bubble.queue_free()
	var key: String = u.name + moment
	if choices.size() > 1:
		choices.erase(previous_lines.get(key))
	var line: String = choices[dialogue_rng.randi_range(0, choices.size() - 1)]
	previous_lines[key] = line
	var label := FQUi.label(line.replace("{enemy}", enemy).replace("{ally}", "friend"), "PopMeta")
	bubble = label
	label.mouse_filter = Control.MOUSE_FILTER_IGNORE
	label.add_theme_font_size_override("font_size", 25 if portrait else 20)
	label.add_theme_color_override("font_color", FQUi.INK)
	label.add_theme_constant_override("outline_size", 0)
	label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	var paper := StyleBoxFlat.new()
	paper.bg_color = Color("ffedc8")
	paper.border_color = Color("714729")
	paper.set_border_width_all(2)
	paper.set_corner_radius_all(14)
	paper.set_content_margin_all(9)
	label.add_theme_stylebox_override("normal", paper)
	L.get_node("%Fx").add_child(label)
	var width := minf(label.get_combined_minimum_size().x + 12, 424 if portrait else 360)
	label.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	label.size = Vector2(width, 0)
	label.size.y = label.get_combined_minimum_size().y
	label.size.x = width
	var card_rect: Rect2 = cards[u.id].get_global_rect()
	label.global_position = Vector2(clampf(card_rect.get_center().x - width / 2, 12, size.x - width - 12), card_rect.position.y - label.size.y - 6)
	var plate := L.get_node("%Plate") as Control
	if label.get_global_rect().intersects(plate.get_global_rect()):
		if not portrait:
			label.global_position.x = plate.get_global_rect().position.x - width - 16 if card_rect.get_center().x < size.x / 2 else plate.get_global_rect().end.x + 16
		else:
			label.global_position.y = card_rect.position.y + 32
	var tween := label.create_tween()
	tween.tween_interval(minf(2.0, 0.9 + line.length() * 0.022) if fight.fast else minf(3.2, 1.4 + line.length() * 0.035))
	tween.tween_property(label, "modulate:a", 0.0, 0.18)
	tween.tween_callback(label.queue_free)


func play_event(ev: Dictionary) -> void:
	var c: FQCard = cards.get(ev.get("targetId", ""))
	if c != null and not is_instance_valid(c):
		c = null
	match ev.type:
		"orb":
			_show_orb(ev if ev.what != "gone" else null)
			var oc: FQCard = cards.get(ev.get("carrierId", ""))
			if oc != null and is_instance_valid(oc):
				match ev.what:
					"tick":
						if ev.count <= 3:
							_float(oc, "%s in %d!" % [ev.name, ev.count], "bad")
							await fight.wait(0.25)
					"crack":
						if oc.orb != null:
							oc.orb.shudder()
						_float(oc, "Crack %d%%" % roundi(100.0 * ev.crack / maxf(1.0, ev.crackMax)), "unique")
						await fight.wait(0.2)
					"shatter":
						_shatter(oc)
						oc.hit(Vector2(0, 1), 1.6)
						_banner("Orb shattered!", "%s is Staggered" % oc.unit.name)
						await fight.wait(0.8)
		"act":
			var caster: FQCard = cards.get(ev.casterId)
			if caster != null:
				if caster.unit.side == "ally" and not ev.get("passive") and (ev.get("ult") or (ev.get("skill") and dialogue_rng.randf() < 0.25)):
					var foe := "you"
					for i in range(fight.ev_index, fight.state.events.size()):
						var hit: Dictionary = fight.state.events[i]
						if hit.type == "act":
							break
						if hit.type == "damage":
							var target = fight.unit_of(hit.targetId)
							if target != null and target.side == "enemy":
								foe = target.name
								break
					_speak(caster.unit, "ultimate" if ev.get("ult") else "skill", foe)
				caster.lunge(Vector2(0, -1) if caster.unit.side == "ally" else Vector2(0, 1))
				_flash_name(caster, str(ev.get("name", "")))
			await fight.wait(0.35)
		"damage":
			if c == null:
				var rat = fight.unit_of(ev.get("targetId", ""))
				if rat != null and rat.has("hostId") and cards.has(rat.hostId) and is_instance_valid(cards[rat.hostId]):
					var host: FQCard = cards[rat.hostId]
					host.refresh()
					_float(host, "-" + FQU.n(ev.amount), "dmg")
					await fight.wait(0.35)
			if c != null:
				var from: FQCard = cards.get(ev.get("by", ""))
				var dir := Vector2(0, -1 if c.unit.side == "enemy" else 1)
				if from != null and is_instance_valid(from):
					dir = c.get_global_rect().get_center() - from.get_global_rect().get_center()
				c.hit(dir, 1.3 if ev.get("weak") else 1.0)
				c.set_hp(ev.hpAfter, ev.get("shieldAfter", -1.0))
				_float(c, FQU.n(ev.amount), "weak" if ev.get("weak") else "dmg")
				await fight.wait(0.22)
		"heal":
			if c != null and ev.amount > 0:
				c.set_hp(ev.hpAfter)
				_float(c, "+" + FQU.n(ev.amount), "heal")
				await fight.wait(0.15)
		"dodge":
			if c != null:
				c.dodge()
				_float(c, "Dodge", "good")
				await fight.wait(0.2)
		"down":
			if c != null:
				_speak(c.unit, "down")
				c.fall()
				await fight.wait(0.3)
		"effect":
			if c != null and ev.get("name") == "Asleep" and ev.get("kind") == "gain":
				c.set_asleep(true)
			if c != null and ev.get("label"):
				_float(c, str(ev.label), "good" if ev.get("good") else "bad")
				await fight.wait(0.08)
		"wave":
			var bosses: Array = fight.state.enemies.filter(func(e): return FQUi.is_boss(e) and e.get("title"))
			if not bosses.is_empty():
				_banner("Wave %d" % (ev.index + 1), "  ·  ".join(bosses.map(FQUi.full_name)))
			await fight.wait(0.6)
		"reinforce":   # Gauntlet: the next enemy drops into the spot of the one that fell
			await fight.wait(0.38)
			var fresh = null
			for e in fight.state.enemies:
				if e.id == ev.id:
					fresh = e
			if fresh != null:
				_drop_in(int(ev.slot), fresh)
			if ev.get("boss"):
				_banner(str(ev.name), str(ev.title) if ev.get("title") else "Boss")
			elif ev.get("mini"):
				_banner(str(ev.name), "Mini-boss, carrying a perk")
			await fight.wait(0.52)
		"flee":   # the round is won: the enemies still standing run off
			if c != null:
				_float(c, "Flees", "bad")
				c.fall()
				await fight.wait(0.2)
		"drop":   # the Gauntlet's mini-boss fell: the fight pauses for its perk (or after the round, if it was the last blow)
			if c != null:
				_float(c, "Perk dropped!", "unique")
			await fight.wait(0.65)
			if fight.drop_waiting():
				await drop_pick()
		"item":   # a perk did something
			_flash_perk(str(ev.get("id", "")))
			await fight.wait(0.25)
		"revive":
			if c != null:
				c.rise()
		"skip":   # asleep, frozen, paralyzed or staggered: the turn is lost
			if c != null:
				var why: String = ev.get("reason", "")
				_float(c, "Staggered!" if why == "staggered" else "Paralyzed!" if why == "paralyzed" else "Frozen!" if why == "frozen" else "Zzz...", "bad")
				if why == "paralyzed":
					c.hit(Vector2(1, 0), 0.4)
				await fight.wait(0.7)
		"hpCost":   # an ability paid for with HP (Godking)
			if c != null:
				c.set_hp(ev.hpAfter)
				_float(c, "-" + FQU.n(ev.amount), "dmg")
				await fight.wait(0.3)
		"burrow":   # the Dune Tyrant goes underground, or bursts out
			if c != null:
				c.set_burrowed(ev.hidden)
				if not ev.hidden:
					_float(c, "Surfaces!", "bad")
					c.hit(Vector2(0, -1), 1.2)
				await fight.wait(0.45 if ev.hidden else 0.3)
		"enrage":
			if c != null:
				c.set_enraged(true)
				_float(c, "Enraged!", "bad")
				c.hit(Vector2(0, 1), 1.6)
				_banner("Enraged!", "%s: faster, stronger, new attack pattern" % ev.get("name", ""))
				await fight.wait(0.9)
		"cataclysm":   # Chaos tier: the orb ran out
			var carrier: FQCard = cards.get(ev.get("carrierId", ""))
			if carrier != null and is_instance_valid(carrier):
				carrier.hit(Vector2(0, 1), 1.8)
			_shake(14.0)
			_banner(str(ev.get("name", "Cataclysm")), str(ev.get("say", "") if ev.get("say") != null else ""))
			await fight.wait(1.0)
		"pause":
			await fight.wait(float(ev.get("ms", 0)) / 1000.0)
		"charge":   # a character's own resource (DRLa's [Tidal Charge], ...)
			if c != null:
				c.refresh()
				if not ev.get("silent"):
					_float(c, "%s %s/%s" % [ev.name, FQU.n(ev.count), FQU.n(ev.max)], "unique")
					await fight.wait(0.25)
		"stacks":
			if c != null:
				c.refresh()
				await fight.wait(0.2)
		"summon":
			var host: FQCard = cards.get(ev.get("hostId", ""))
			if host != null and is_instance_valid(host):
				host.refresh()
				_float(host, "+" + str(ev.name), "good")
				await fight.wait(0.3)
		"summonAct":   # a rat jumps in: its host card hops
			var host: FQCard = cards.get(ev.get("hostId", ""))
			if host != null and is_instance_valid(host):
				host.lunge(Vector2(0, -1))
				await fight.wait(0.22)
		"summonDown":
			var host: FQCard = cards.get(ev.get("hostId", ""))
			if host != null and is_instance_valid(host):
				host.refresh()
				await fight.wait(0.3)


func wave_started() -> void:
	if L != null:
		_build_enemies()
		var plate: FQTurnPlate = L.get_node("%Plate")
		plate.say("Wave %d" % (fight.state.waveIndex + 1), "enemy")


## The move's name rises from the card that uses it, briefly.
func _flash_name(card: FQCard, text: String) -> void:
	if text == "":
		return
	var fx: Control = L.get_node("%Fx")
	var l := FQUi.label(text, "PlateText")
	l.add_theme_font_size_override("font_size", 22)
	l.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	var r := card.get_global_rect()
	l.size = Vector2(320, 34)
	var up: bool = card.unit.side == "ally"
	l.position = Vector2(r.get_center().x - 160, (r.position.y - 40) if up else (r.end.y + 4)) - fx.global_position
	l.modulate.a = 0.0
	fx.add_child(l)
	var t := create_tween()
	t.tween_property(l, "modulate:a", 1.0, 0.1)
	t.parallel().tween_property(l, "position:y", l.position.y - 8, 0.9).set_trans(Tween.TRANS_SINE)
	t.tween_property(l, "modulate:a", 0.0, 0.3)
	t.tween_callback(l.queue_free)


## A number or word floating up off a card. kind: dmg | weak | heal | good | bad.
func _float(card: FQCard, text: String, kind: String) -> void:
	var fx: Control = L.get_node("%Fx")
	var col: Color = { "dmg": Color.WHITE, "weak": Color("ffd25a"), "heal": Color("8dff8a"), "good": Color("bfe8ff"), "bad": Color("ff9b8a"), "unique": Color("e2c2ff") }[kind]
	var px: int = { "dmg": 32, "weak": 38, "heal": 30, "good": 19, "bad": 19, "unique": 19 }[kind]
	var l := FQUi.label(("WEAK  " + text) if kind == "weak" else text, "Display")
	l.add_theme_font_size_override("font_size", int(px * clampf(k, 0.8, 1.1)))
	l.add_theme_color_override("font_color", col)
	l.add_theme_constant_override("outline_size", 8)
	l.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	var r := card.get_global_rect()
	l.size = Vector2(r.size.x + 60, 50)
	var lane := 0.42 if (kind == "good" or kind == "bad") else 0.25
	l.position = Vector2(r.position.x - 30 + randf_range(-10, 10), r.position.y + r.size.y * lane) - fx.global_position
	l.pivot_offset = l.size / 2
	l.scale = Vector2(0.6, 0.6)
	fx.add_child(l)
	var t := create_tween()
	t.tween_property(l, "scale", Vector2.ONE, 0.18).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)
	t.parallel().tween_property(l, "position:y", l.position.y - 44, 1.0).set_trans(Tween.TRANS_QUAD).set_ease(Tween.EASE_OUT)
	t.parallel().tween_property(l, "modulate:a", 0.0, 0.35).set_delay(0.7)
	t.tween_callback(l.queue_free)


## A big announcement across the middle of the board (browser FG.vfx.banner): a title and a line under it.
func _banner(title: String, sub := "") -> void:
	var fx: Control = L.get_node("%Fx")
	var box := VBoxContainer.new()
	box.alignment = BoxContainer.ALIGNMENT_CENTER
	box.mouse_filter = Control.MOUSE_FILTER_IGNORE
	box.add_theme_constant_override("separation", 2)
	var band := PanelContainer.new()
	var sb := StyleBoxFlat.new()
	sb.bg_color = Color(0.1, 0.05, 0.03, 0.78)
	sb.border_color = FQUi.GOLD_LINE
	sb.border_width_top = 2
	sb.border_width_bottom = 2
	sb.content_margin_top = 10
	sb.content_margin_bottom = 12
	band.add_theme_stylebox_override("panel", sb)
	band.mouse_filter = Control.MOUSE_FILTER_IGNORE
	band.add_child(box)
	var t := FQUi.label(title, "Display")
	t.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	t.add_theme_font_size_override("font_size", int(46 * clampf(k, 0.8, 1.2)))
	t.add_theme_color_override("font_color", Color("ffe2b0"))
	t.add_theme_color_override("font_outline_color", Color("3b1408"))
	t.add_theme_constant_override("outline_size", 10)
	box.add_child(t)
	if sub != "":
		var u := FQUi.label(sub, "Body")
		u.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
		u.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
		u.add_theme_font_size_override("font_size", int(19 * clampf(k, 0.8, 1.2)))
		u.add_theme_color_override("font_color", FQUi.CREAM)
		box.add_child(u)
	fx.add_child(band)
	band.size = Vector2(fx.size.x, 0)
	band.position = Vector2(0, fx.size.y * 0.42 - band.get_combined_minimum_size().y / 2)
	band.pivot_offset = Vector2(fx.size.x / 2, band.get_combined_minimum_size().y / 2)
	band.scale = Vector2(1, 0.2)
	band.modulate.a = 0.0
	var tw := band.create_tween()
	tw.tween_property(band, "scale", Vector2.ONE, 0.18).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)
	tw.parallel().tween_property(band, "modulate:a", 1.0, 0.12)
	tw.tween_interval(1.0 if fight.fast else 1.4)
	tw.tween_property(band, "modulate:a", 0.0, 0.3)
	tw.tween_callback(band.queue_free)


## The whole board shakes (a Cataclysm).
func _shake(strength: float) -> void:
	var t := create_tween()
	for i in 8:
		var f := strength * (1.0 - i / 8.0)
		t.tween_property(L, "position", Vector2(randf_range(-f, f), randf_range(-f, f)), 0.04)
	t.tween_property(L, "position", Vector2.ZERO, 0.06)


## The Chaos Orb breaks: a flash, purple shards fly out from where it sat, and a "Shattered!" stamp on the card.
func _shatter(card: FQCard) -> void:
	var fx: Control = L.get_node("%Fx")
	var r := card.get_global_rect()
	var at := r.end - Vector2(5, 5) - fx.global_position
	var flash := TextureRect.new()
	flash.texture = load("res://vfx/brush_kit.gd").dot()
	flash.modulate = Color("f2d8ff")
	flash.size = Vector2(80, 80)
	flash.pivot_offset = Vector2(40, 40)
	flash.position = at - Vector2(40, 40)
	flash.mouse_filter = Control.MOUSE_FILTER_IGNORE
	fx.add_child(flash)
	var ft := flash.create_tween().set_parallel(true)
	ft.tween_property(flash, "scale", Vector2(2.2, 2.2), 0.6).set_ease(Tween.EASE_OUT)
	ft.tween_property(flash, "modulate:a", 0.0, 0.6)
	ft.chain().tween_callback(flash.queue_free)
	for i in 12:
		var sh := Polygon2D.new()
		var s := randf_range(0.6, 1.4)
		sh.polygon = PackedVector2Array([Vector2(0, -11), Vector2(9, -2), Vector2(5, 11), Vector2(-7, 7), Vector2(-9, -4)]) * Transform2D().scaled(Vector2(s, s))
		sh.vertex_colors = PackedColorArray([Color("f2d8ff"), Color("9d5ee0"), Color("3a1a55"), Color("9d5ee0"), Color("f2d8ff")])
		sh.position = at
		fx.add_child(sh)
		var a := TAU * i / 12.0 + randf() * 0.4
		var d := randf_range(60, 110)
		var st := sh.create_tween().set_parallel(true)
		st.tween_property(sh, "position", at + Vector2(cos(a), sin(a)) * d + Vector2(0, 24), 0.9).set_trans(Tween.TRANS_CUBIC).set_ease(Tween.EASE_OUT)
		st.tween_property(sh, "rotation", deg_to_rad(randf_range(-270, 270)), 0.9)
		st.tween_property(sh, "modulate:a", 0.0, 0.5).set_delay(0.4)
		st.chain().tween_callback(sh.queue_free)
	var stamp := FQUi.label("Shattered!", "Display")
	stamp.add_theme_font_size_override("font_size", 26 if not portrait else 18)
	stamp.add_theme_color_override("font_color", Color("f6e9ff"))
	stamp.add_theme_color_override("font_outline_color", Color("3a1a55"))
	stamp.add_theme_constant_override("outline_size", 8)
	stamp.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	stamp.size = Vector2(r.size.x + 40, 40)
	stamp.position = Vector2(r.position.x - 20, r.position.y + r.size.y * 0.42 - 20) - fx.global_position
	stamp.pivot_offset = stamp.size / 2
	stamp.rotation = deg_to_rad(-8)
	stamp.scale = Vector2(2.2, 2.2)
	stamp.modulate.a = 0.0
	fx.add_child(stamp)
	var tt := stamp.create_tween()
	tt.tween_property(stamp, "scale", Vector2(0.95, 0.95), 0.2).set_trans(Tween.TRANS_BACK)
	tt.parallel().tween_property(stamp, "modulate:a", 1.0, 0.15)
	tt.tween_property(stamp, "scale", Vector2.ONE, 0.1)
	tt.tween_interval(0.8)
	tt.tween_property(stamp, "modulate:a", 0.0, 0.4)
	tt.tween_callback(stamp.queue_free)


# ---------------------------------------------------------------- the end

## Hosted by the menus: back to the team screen. On its own (a test scene): a new fight.
func _leave() -> void:
	if preset.has("team"):
		leave.emit()
	else:
		fight.start(randi() % 1000000)


## A long ribbon line (an Ascension fight's name) gets a smaller font rather than an ellipsis.
func _fit_ribbon(ribbon: Label) -> void:
	if not ribbon.has_meta("px"):
		ribbon.set_meta("px", ribbon.get_theme_font_size("font_size"))
	var px: int = ribbon.get_meta("px")
	var font := ribbon.get_theme_font("font")
	var room := ribbon.size.x - 4
	while room > 0 and px > 12 and font.get_string_size(ribbon.text, HORIZONTAL_ALIGNMENT_LEFT, -1, px).x > room:
		px -= 1
	ribbon.add_theme_font_size_override("font_size", px)


func show_result(phase: String) -> void:
	print("Fight over: %s after %s actions" % [phase, FQU.n(fight.state.actionCount)])
	if opts.has("exit") and not opts.has("shot"):
		get_tree().quit()
		return
	if is_instance_valid(result):
		result.queue_free()
	if fight.endless_run != null:
		_round_over()
		return
	var log_data := { "seed": fight.seed, "encounter": fight.enc_id }
	var card := FQResultCard.open(L.get_node("%Overlay"), fight.state, portrait, fight.fast, log_data, not (opts.has("shot") or opts.has("nosave")))
	result = card
	card.again.connect(func(): card.queue_free(); fight.start(randi() % 1000000))
	card.change_party.connect(func(): card.queue_free(); change_party.emit())

# ---------------------------------------------------------------- the Gauntlet (js/battle-board.js + js/endless-ui.js)

## A mini-boss drop, picked over the paused board: the perk works right away. Save & quit leaves the fight
## paused for good (the run resumes from its save, still on this pick).
func drop_pick() -> void:
	var r: Dictionary = fight.endless_run
	FQEndless.open_drop(r)
	FQEndless.save(r)
	var pick := FQPerkPick.open_pick(L.get_node("%Overlay"), r, portrait, true)
	var id: String = await pick.chosen
	pick.queue_free()
	if id == "":
		fight.halt()
		leave.emit()
		return
	FQEndless.take_drop(fight.state, id)
	FQEndless.save(r)
	_show_perks(fight.state.endless)
	_flash_perk(id)
	for a in fight.state.allies:   # Max HP perks
		if cards.has(a.id) and is_instance_valid(cards[a.id]):
			cards[a.id].refresh()


## The enemy that fell in spot `i` makes way for `u`, which drops in from above.
func _drop_in(i: int, u: Dictionary) -> void:
	var row: HBoxContainer = L.get_node("%EnemyRow")
	var old: Node = row.get_child(i) if i < row.get_child_count() else null
	if old != null:
		for id in slots.keys():
			if slots[id] == old:
				cards.erase(id)
				slots.erase(id)
				plaques.erase(id)
		row.remove_child(old)
		old.queue_free()
	var slot := _slot_for(u, row)
	row.move_child(slot, mini(i, row.get_child_count() - 1))
	var c: FQCard = cards[u.id]
	c.set_hp(u.maxHp, 0.0)
	_fit_rows()
	slot.modulate.a = 0.0
	create_tween().tween_property(slot, "modulate:a", 1.0, 0.25)
	c.hit(Vector2(0, 1), 0.9)


## A perk just did something: its tier's badge on the perk bar pulses.
func _flash_perk(id: String) -> void:
	if not FQData.ENDLESS_ITEMS.has(id):
		return
	var badge: Control = perk_badges.get(FQData.ENDLESS_ITEMS[id].tier)
	if badge == null or not is_instance_valid(badge):
		return
	badge.pivot_offset = badge.size / 2
	var tw := create_tween()
	tw.tween_property(badge, "scale", Vector2(1.25, 1.25), 0.12)
	tw.tween_property(badge, "scale", Vector2.ONE, 0.2)


## The round's battle is over: the run takes its result, then the perk pick, or the end of the run.
func _round_over() -> void:
	var r: Dictionary = fight.endless_run
	var st := fight.state
	if r.get("mode") == "ascension":   # the climb takes it from here (its pick, or its end card)
		if not st.has("endlessHandled"):
			st.endlessHandled = true
			FQAscension.end_fight(r, st)
			if r.status == "won" or r.status == "lost":
				FQAscension.clear()
				if not (opts.has("shot") or opts.has("nosave")):
					FQRecords.save_ascension_best(r)
			else:
				FQAscension.save(r)
		ascension_over.emit(r)
		return
	if not st.has("endlessHandled"):
		st.endlessHandled = true
		FQEndless.end_round(r, st)
		if r.status == "picking":
			FQEndless.save(r)
		else:
			FQEndless.clear()
			if not (opts.has("shot") or opts.has("nosave")):
				FQRecords.save_gauntlet_best(r)
	if r.status == "picking":
		_between_rounds()
		return
	var end := FQRunEnd.open_end(L.get_node("%Overlay"), r, st, portrait)
	result = end
	end.new_run.connect(func(): new_run.emit(r.team.duplicate()))
	end.menu.connect(func(): leave.emit())


func _between_rounds() -> void:
	var r: Dictionary = fight.endless_run
	var pick := FQPerkPick.open_pick(L.get_node("%Overlay"), r, portrait)
	result = pick
	var id: String = await pick.chosen
	if id == "":
		leave.emit()
		return
	FQEndless.pick(r, id)
	FQEndless.save(r)
	pick.queue_free()
	if r.status == "picking":   # the next pick waits (a mini-boss drop that fell on the round's last blow)
		_between_rounds()
		return
	fight.start(0)   # the next round


## Screenshots: a new run (`names`) played on Auto, taking the first perk each time, until
## round `to` (`stop_at_pick`: on the pick before it). The run is never saved (FQEndless.nosave).
static func test_run(names: Array, to: int, run_seed: int, stop_at_pick := false) -> Dictionary:
	var r := FQEndless.new_run(names.map(func(n): return FQData.character(n)), run_seed)
	while r.round < to and r.status == "fighting":
		var s := FQEndless.start_round(r)
		var guard := 0
		while s.phase == "player" and guard < 3000:
			guard += 1
			if float(FQB.g(s.endless, "dropsPending", 0.0)) > 0:
				FQEndless.open_drop(r)
				FQEndless.take_drop(s, r.offer.items[0])
			if s.phase != "player":
				break
			var a := FQAuto.auto_choose(s)
			r.decisions.append([a.key, a.get("targetId")])
			FQB.act(s, a.key, a.get("targetId"))
		FQEndless.end_round(r, s)
		if stop_at_pick and r.status == "picking" and r.round + 1 >= to:
			return r   # waiting on the pick before round `to`
		while r.status == "picking":
			FQEndless.pick(r, r.offer.items[0])
	return r


func _shoot() -> void:
	for i in 3:
		await get_tree().process_frame
	fight.skip(int(opts.get("steps", "0")))
	if fight.state.phase == "won" or fight.state.phase == "lost":
		show_result(fight.state.phase)
	elif opts.has("pick"):
		var entries := fight.actions()
		var i := int(opts.pick)
		if i < entries.size() and entries[i].usable:
			fight.choose(entries[i].key, true)
	await get_tree().process_frame
	redraw()
	for i in 20:
		await get_tree().process_frame
	if opts.has("speech"):
		_speak(fight.state.allies[0], "start")
	if opts.has("log"):
		_toggle_log(true)
	var hv: String = opts.get("hover", "")
	if hv != "" and FQInfoPopup.current:
		var target: Control = null
		var fn := Callable()
		if hv == "intent" and plaques.size() > 0:
			target = plaques.values()[0]
			fn = target.info
		elif hv == "ability" and buttons.size() > 1:
			target = buttons[1]
			fn = target.info
		if target != null:
			FQInfoPopup.current.show_for(target, fn, true)
	if opts.has("profile"):
		var u = fight.state.allies[int(opts.profile)] if int(opts.profile) < 3 else fight.state.enemies[0]
		FQProfile.open(L.get_node("%Overlay"), u, fight.state, portrait)
	for i in 40:
		await get_tree().process_frame
	await RenderingServer.frame_post_draw
	get_viewport().get_texture().get_image().save_png(opts.shot)
	get_tree().quit()
