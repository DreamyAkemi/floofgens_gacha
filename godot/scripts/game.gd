## The game's root (scenes/game.tscn, the main scene): the browser's screen flow (js/screens.js, js/battle-setup.js).
## Home -> Casual Battle (stage select with the fight briefing) -> Choose your team -> the battle board, and back.
## The painted desk (assets/ui/battle-background.webp) sits behind every menu, as in the browser.
## A wide window gets the desktop layout; an upright one (a phone) stacks the columns.
##
## Command-line options after `--`: --menu=home|stages|team|characters, --profile=<name> (on Characters), --enc=<id>, --team=A,B,C, --shot=out.png (save and quit),
## --scroll=<px> (before the shot), --start (go straight into the fight with --team and --enc).
extends Control
class_name FQGame

const BATTLE := preload("res://scenes/battle.tscn")
const BATTLE_SCRIPT := preload("res://scripts/battle_screen.gd")

var setup := { "team": [], "encounter": "", "mode": "" }   # FG.setup: the chosen fight and party (names, in order); mode "endless": a Gauntlet party
var screen := "home"
var phone := false
var opts := {}
var host: Control        # the current menu screen (or the battle)
var board: Control       # the battle, while one is running
var _rebuild_queued := false
var char_filters := { "q": "", "element": "", "role": "", "sort": "available" }   # FG.charFilters
var _char_grid: Container
var _char_count: Label
var _profile: FQCharProfile


func _ready() -> void:
	FQData.ensure()
	FQSkins.sync()
	theme = load("res://ui/theme.tres")
	set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	for a in OS.get_cmdline_user_args():
		var kv := a.trim_prefix("--").split("=", true, 1)
		opts[kv[0]] = kv[1] if kv.size() > 1 else "1"
	if opts.has("shot") or opts.has("nosave"):
		FQSkins.nosave = true
		FQEndless.nosave = true
		FQAscension.nosave = true
	setup.encounter = opts.get("enc", FQData.encounters.keys().filter(func(id): return FQData.encounters[id].get("alpha"))[0])
	if opts.has("team"):
		setup.team = Array(opts.team.split(","))
	var bg := TextureRect.new()
	bg.texture = FQUi.tex("ui/battle-background")
	bg.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	bg.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_COVERED
	bg.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	bg.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(bg)
	get_viewport().size_changed.connect(_queue_rebuild)
	show_screen(opts.get("menu", "home"))
	if opts.has("start"):   # straight into the fight (the board takes --shot from here)
		_start_battle.call_deferred()
	elif opts.has("shot"):
		_shoot.call_deferred()


func _shoot() -> void:
	for i in 8:
		await get_tree().process_frame
	if opts.has("profile") and screen == "characters":
		_open_profile(FQData.character(opts.profile))
		for i in 12:
			await get_tree().process_frame
	if opts.has("continue") and screen == "gauntlet":   # the saved run's perk pick, over the menu
		_continue_run(BATTLE_SCRIPT.test_run(["DRLa", "Jello", "Erlyn"], int(opts.get("gauntlet", "2")), 7, true))
		for i in 12:
			await get_tree().process_frame
	if opts.has("scroll") and host is ScrollContainer:
		host.scroll_vertical = int(opts.scroll)
	for i in 4:
		await get_tree().process_frame
	get_viewport().get_texture().get_image().save_png(opts.shot)
	get_tree().quit()


func _queue_rebuild() -> void:
	if _rebuild_queued or board != null:
		return
	_rebuild_queued = true
	(func():
		_rebuild_queued = false
		show_screen(screen)).call_deferred()


## FG.show: replaces the current screen.
func show_screen(name: String) -> void:
	screen = name
	# The canvas: desktop 1600x900; a phone 450x800, so one unit is about one CSS pixel of the browser's phone layout.
	var win := Vector2(get_tree().root.size)
	phone = win.x < win.y
	var base := Vector2i(450, 800) if phone else Vector2i(1600, 900)
	if get_tree().root.content_scale_size != base:
		get_tree().root.content_scale_size = base
	var view := get_viewport_rect().size
	if name == "ascension":   # full screen, on its own art; it keeps its climb across rebuilds
		var keep = host if is_instance_valid(host) and host is FQAscensionScreen and not host.is_queued_for_deletion() else null
		if keep != null:
			keep.phone = phone
			keep.render()
			return
		if is_instance_valid(host):
			host.queue_free()
		_ascension_screen()
		return
	if is_instance_valid(host):
		host.queue_free()
	var scroll := ScrollContainer.new()
	scroll.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	scroll.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
	add_child(scroll)
	host = scroll
	if is_instance_valid(_profile) and screen == "characters":
		scroll.hide()
	var page := MarginContainer.new()   # .screen: max 1040 wide, centred, 26 / 20 / 40 padding
	page.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	var side := maxf(20.0, (view.x - 1040.0) / 2.0) if not phone else 14.0
	page.add_theme_constant_override("margin_left", int(side))
	page.add_theme_constant_override("margin_right", int(side))
	page.add_theme_constant_override("margin_top", 26 if not phone else 16)
	page.add_theme_constant_override("margin_bottom", 40)
	scroll.add_child(page)
	match name:
		"home": _home(page, view)
		"stages": _stages(page)
		"team": _team(page)
		"characters": _characters(page)
		"gauntlet": _gauntlet(page)


# ---------------------------------------------------------------- home

func _home(page: MarginContainer, view: Vector2) -> void:
	var col := VBoxContainer.new()
	col.alignment = BoxContainer.ALIGNMENT_CENTER
	col.add_theme_constant_override("separation", 12)
	col.custom_minimum_size.y = view.y - 66
	page.add_child(col)
	var logo := TextureRect.new()
	logo.texture = FQUi.tex("ui/logo")
	logo.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	logo.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
	var lw := minf(560.0, view.x * 0.86)
	logo.custom_minimum_size = Vector2(lw, lw * 495.0 / 1000.0)
	logo.size_flags_horizontal = Control.SIZE_SHRINK_CENTER
	col.add_child(logo)
	var gap := Control.new()
	gap.custom_minimum_size.y = 14
	col.add_child(gap)
	var w := minf(420.0, view.x * 0.88)
	var modes := [
		["Casual Battle", "Pick a fight, build a team", true, func(): setup.mode = ""; show_screen("stages")],
		["Ascension", "Continue your climb" if FQAscension.load_run() != null else "Climb the mountain (new!)", true, func(): show_screen("ascension")],
		["Gauntlet", "How far can you go?", true, func(): show_screen("gauntlet")],
		["Characters", "Kits, stats and stories", true, func(): show_screen("characters")],
		# Tutorials: this needs full rework. Scrapped for now (the browser's js/tutorial.js is out of date);
		# the creator will redo them from scratch, last, once everything else is ported.
		["Tutorials", "How to play (being reworked)", false, null],
	]
	for m in modes:
		var b := FQMenu.button("", m[0] == "Casual Battle", 26, 78)
		b.accessibility_name = m[0]
		b.custom_minimum_size.x = w
		b.size_flags_horizontal = Control.SIZE_SHRINK_CENTER
		var lines := VBoxContainer.new()
		lines.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
		lines.alignment = BoxContainer.ALIGNMENT_CENTER
		lines.add_theme_constant_override("separation", 0)
		lines.mouse_filter = Control.MOUSE_FILTER_IGNORE
		var t := FQMenu.text(m[0], "display", 26, FQMenu.INK)
		t.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
		lines.add_child(t)
		var s := FQMenu.text(m[1], "bold", 13, Color(FQMenu.INK, 0.8))
		s.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
		lines.add_child(s)
		b.add_child(lines)
		if m[3] != null:
			b.pressed.connect(m[3])
		FQMenu.enable(b, m[2])
		col.add_child(b)
	var playable: int = FQData.ALPHA.characters.size()
	var fights := FQData.encounters.values().filter(func(e): return e.get("alpha") and not e.get("hardOf")).size()
	var tag := FQMenu.text("Alpha v%s: %d characters and %d fights to try, each on Easy, Hard or Chaos" % [FQData.VERSION, playable, fights], "body", 13, FQMenu.GOLD)
	var tsb := FQMenu.box(Color(0, 0, 0, 0.4), Color("c9962a"), 1, 10)
	tsb.content_margin_left = 12
	tsb.content_margin_right = 12
	tsb.content_margin_top = 2
	tsb.content_margin_bottom = 3
	tag.add_theme_stylebox_override("normal", tsb)
	tag.size_flags_horizontal = Control.SIZE_SHRINK_CENTER
	col.add_child(tag)
	var foot := FQMenu.text("Community fan concept. All characters belong to their respective creators. Fictional gameplay attributes.", "body", 12, Color("c9b08a"), true)
	foot.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	foot.custom_minimum_size.x = minf(520.0, view.x - 40)
	foot.size_flags_horizontal = Control.SIZE_SHRINK_CENTER
	foot.add_theme_color_override("font_shadow_color", Color.BLACK)
	foot.add_theme_constant_override("shadow_offset_y", 1)
	col.add_child(foot)


# ---------------------------------------------------------------- stage select (renderStages)

func _stages(page: MarginContainer) -> void:
	var col := VBoxContainer.new()
	col.add_theme_constant_override("separation", 16)
	page.add_child(col)
	col.add_child(FQMenu.screen_head("Casual Battle", func(): show_screen("home"), 28 if phone else 32))
	var sel: String = setup.encounter
	var enc: Dictionary = FQData.encounters[sel]
	var base_id: String = enc.get("hardOf", sel)
	var hard_id := base_id + "Hard" if FQData.encounters.has(base_id + "Hard") else ""
	var chaos_id := base_id + "Chaos" if FQData.encounters.has(base_id + "Chaos") else ""
	var tier := "Chaos" if enc.get("chaos") else "Hard" if enc.get("hardOf") else ""

	var grid: Container = VBoxContainer.new() if phone else HBoxContainer.new()
	grid.add_theme_constant_override("separation", 20)
	col.add_child(grid)
	var list := VBoxContainer.new()
	list.add_theme_constant_override("separation", 8)
	list.custom_minimum_size.x = 260 if not phone else 0
	grid.add_child(list)
	for id in FQData.encounters:
		var e: Dictionary = FQData.encounters[id]
		if not FQData.is_fight_open(id) or e.get("hardOf"):
			continue
		var tiers := ""
		if FQData.encounters.has(id + "Hard"):
			tiers = " · Easy / Hard" + (" / Chaos" if FQData.encounters.has(id + "Chaos") else "")
		var b := _enc_button(e.name, "%d wave%s%s" % [e.waves.size(), "s" if e.waves.size() > 1 else "", tiers], id == base_id)
		b.pressed.connect(func():   # picking a stage keeps the chosen tier
			setup.encounter = id + tier if tier != "" and FQData.encounters.has(id + tier) else id
			show_screen("stages"))
		list.add_child(b)

	var brief := FQMenu.panel(0, 0, 24)
	brief.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	grid.add_child(brief)
	var body := VBoxContainer.new()
	body.add_theme_constant_override("separation", 0)
	brief.add_child(body)
	body.add_child(_brief_head(enc, sel, base_id, hard_id, chaos_id, tier))
	var inner := MarginContainer.new()
	for k in ["margin_left", "margin_right"]:
		inner.add_theme_constant_override(k, 24 if not phone else 14)
	body.add_child(inner)
	var stack := VBoxContainer.new()
	stack.add_theme_constant_override("separation", 10)
	inner.add_child(stack)
	var guide = FQData.ENCOUNTER_GUIDE.get(base_id)
	if guide != null:
		var gap := Control.new()
		gap.custom_minimum_size.y = 6
		stack.add_child(gap)
		stack.add_child(_guide(enc, guide))
	for i in enc.waves.size():
		var w: Array = enc.waves[i]
		var wt := MarginContainer.new()
		wt.add_theme_constant_override("margin_top", 4)
		wt.add_child(FQMenu.section("Wave %d" % (i + 1), 15))
		stack.add_child(wt)
		var seen := []
		for id in w:
			if seen.has(id):
				continue
			seen.append(id)
			var n := w.count(id)
			if n > 1:
				var c := FQMenu.text("×%d" % n, "display", 14, FQMenu.MUTED)
				stack.add_child(c)
			stack.add_child(_foe(id, enc, i))
	var foot := HBoxContainer.new()
	var go := FQMenu.button("Choose your team →", true, 15, 40)
	go.pressed.connect(func(): show_screen("team"))
	foot.add_child(go)
	var gap2 := Control.new()
	gap2.custom_minimum_size.y = 4
	stack.add_child(gap2)
	stack.add_child(foot)


## A stage in the list (.enc): paper-2, brown-2 border; the chosen one gold with a dark border.
func _enc_button(title: String, sub: String, on: bool) -> Button:
	var b := FQMenu.button("",on,16,50)
	b.accessibility_name = title
	var v := VBoxContainer.new()
	v.add_theme_constant_override("separation", 2)
	v.mouse_filter = Control.MOUSE_FILTER_IGNORE
	v.add_child(FQMenu.text(title, "display", 16, FQMenu.INK))
	v.add_child(FQMenu.text(sub, "body", 13, FQMenu.MUTED))
	var m := MarginContainer.new()
	m.mouse_filter = Control.MOUSE_FILTER_IGNORE
	m.add_theme_constant_override("margin_left", 16)
	m.add_theme_constant_override("margin_right", 16)
	m.add_theme_constant_override("margin_top", 10)
	m.add_theme_constant_override("margin_bottom", 10)
	m.add_child(v)
	m.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	b.add_child(m)
	b.custom_minimum_size.y = 64   # two lines (16 + 13 px) and 10 px padding top and bottom
	return b


## The briefing's header (.bf-head): the stage's painting under a dark gradient, its name and tier, the
## Easy / Hard / Chaos switch, your best there, what you face, the blurb and "Choose your team".
func _brief_head(enc: Dictionary, sel: String, base_id: String, hard_id: String, chaos_id: String, tier: String) -> Control:
	var head := PanelContainer.new()
	var sb := FQMenu.box(Color("3b2614"), Color(0, 0, 0, 0), 0, 0)
	head.add_theme_stylebox_override("panel", sb)
	head.clip_contents = true
	var art := TextureRect.new()
	var bg_path: String = enc.get("background", "")
	if bg_path != "" and ResourceLoader.exists("res://" + bg_path):
		art.texture = FQUi.tex(bg_path)
	art.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	art.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_COVERED
	art.mouse_filter = Control.MOUSE_FILTER_IGNORE
	head.add_child(art)
	var fade := TextureRect.new()   # linear-gradient(90deg, #2a1a0ee6 0%, #2a1a0e99 55%, #2a1a0e22 100%)
	var g := Gradient.new()
	g.set_color(0, Color("2a1a0e", 0.9))
	g.set_color(1, Color("2a1a0e", 0.13))
	g.add_point(0.55, Color("2a1a0e", 0.6))
	var gt := GradientTexture2D.new()
	gt.gradient = g
	gt.width = 256
	gt.height = 4
	fade.texture = gt
	fade.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	fade.stretch_mode = TextureRect.STRETCH_SCALE
	fade.mouse_filter = Control.MOUSE_FILTER_IGNORE
	head.add_child(fade)
	var pad := MarginContainer.new()
	pad.add_theme_constant_override("margin_left", 26 if not phone else 16)
	pad.add_theme_constant_override("margin_right", 26 if not phone else 16)
	pad.add_theme_constant_override("margin_top", 22)
	pad.add_theme_constant_override("margin_bottom", 18)
	head.add_child(pad)
	var v := VBoxContainer.new()
	v.add_theme_constant_override("separation", 6)
	pad.add_child(v)
	var title := HBoxContainer.new()
	title.add_theme_constant_override("separation", 8)
	var h := FQMenu.text(enc.name, "display", 30, Color("f6e7c4"))
	h.add_theme_color_override("font_shadow_color", Color(0, 0, 0, 0.53))
	h.add_theme_constant_override("shadow_offset_x", 2)
	h.add_theme_constant_override("shadow_offset_y", 2)
	title.add_child(h)
	if enc.get("difficulty"):
		title.add_child(FQMenu.diff_tag(enc.difficulty))
	v.add_child(title)
	var tier_row: Container = HFlowContainer.new()
	tier_row.add_theme_constant_override("h_separation", 12)
	tier_row.add_theme_constant_override("v_separation", 6)
	if hard_id != "":
		var switch := HBoxContainer.new()
		switch.add_theme_constant_override("separation", 0)
		var tiers := [[base_id, "Easy", tier == ""], [hard_id, "Hard", tier == "Hard"]]
		if chaos_id != "":
			tiers.append([chaos_id, "Chaos", tier == "Chaos"])
		for i in tiers.size():
			switch.add_child(_tier_button(tiers[i][0], tiers[i][1], tiers[i][2], i == 0, i == tiers.size() - 1))
		tier_row.add_child(_rimmed(switch))
	tier_row.add_child(_record_box(enc))
	v.add_child(tier_row)
	var count := 0
	for w in enc.waves:
		count += w.size()
	var sub := FQMenu.text("%d wave%s · %d enemies" % [enc.waves.size(), "s" if enc.waves.size() > 1 else "", count], "body", 14, Color(Color("f6e7c4"), 0.85))
	v.add_child(sub)
	var blurb := FQMenu.text(enc.get("blurb", ""), "body", 16, Color("f6e7c4"), true)
	blurb.add_theme_color_override("font_shadow_color", Color(0, 0, 0, 0.6))
	blurb.add_theme_constant_override("shadow_offset_x", 1)
	blurb.add_theme_constant_override("shadow_offset_y", 1)
	blurb.custom_minimum_size.x = 300
	var bw := MarginContainer.new()
	bw.add_theme_constant_override("margin_right", 0 if phone else 120)
	bw.add_child(blurb)
	v.add_child(bw)
	var go_row := HBoxContainer.new()
	var go := FQMenu.button("Choose your team →", true, 15, 40)
	go.pressed.connect(func(): show_screen("team"))
	go_row.add_child(go)
	v.add_child(go_row)
	var rule := ColorRect.new()   # border-bottom: 3px double brown-2
	rule.color = FQMenu.BROWN_2
	rule.custom_minimum_size.y = 3
	var all := VBoxContainer.new()
	all.add_theme_constant_override("separation", 0)
	all.add_child(head)
	all.add_child(rule)
	return all


## The pill around the tier switch: a 2 px light gold rim, rounded 20.
func _rimmed(c: Control) -> Control:
	var p := PanelContainer.new()
	var sb := FQMenu.box(Color(0, 0, 0, 0), Color("f5d79a"), 2, 20)
	sb.shadow_color = Color(0, 0, 0, 0.45)
	sb.shadow_size = 4
	sb.shadow_offset = Vector2(0, 2)
	p.add_theme_stylebox_override("panel", sb)
	p.add_child(c)
	p.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	return p


func _tier_button(id: String, label: String, on: bool, first: bool, last: bool) -> Button:
	var b := Button.new()
	b.focus_mode = Control.FOCUS_NONE
	b.mouse_default_cursor_shape = Control.CURSOR_POINTING_HAND
	var cleared := FQRecords.best(FQData.encounters[id]) > 0
	b.text = ("✓ " if cleared else "") + label
	var fill: Color = FQMenu.DIFF_COLORS[label.to_lower()] if on else Color("2a1a0e", 0.8)
	var sb := FQMenu.box(fill, Color(0, 0, 0, 0), 0, 0)
	sb.corner_radius_top_left = 18 if first else 0
	sb.corner_radius_bottom_left = 18 if first else 0
	sb.corner_radius_top_right = 18 if last else 0
	sb.corner_radius_bottom_right = 18 if last else 0
	sb.content_margin_left = 18
	sb.content_margin_right = 18
	sb.content_margin_top = 4
	sb.content_margin_bottom = 5
	for s in ["normal", "hover", "pressed", "focus", "hover_pressed"]:
		b.add_theme_stylebox_override(s, sb)
	b.add_theme_font_override("font", FQMenu.font("display"))
	b.add_theme_font_size_override("font_size", 16)
	var ink := Color.WHITE if on else Color("f5d79a")
	for c in ["font_color", "font_hover_color", "font_pressed_color", "font_hover_pressed_color"]:
		b.add_theme_color_override(c, ink)
	b.pressed.connect(func(): setup.encounter = id; show_screen("stages"))
	return b


## Your best on this difficulty (.stage-record): score, grade and the team that set it; or "Not cleared yet".
func _record_box(enc: Dictionary) -> Control:
	var p := PanelContainer.new()
	var sb := FQMenu.box(Color("2a1a0e", 0.8), Color("f5d79a", 0.4), 2, 20)
	sb.shadow_color = Color(0, 0, 0, 0.45)
	sb.shadow_size = 4
	sb.shadow_offset = Vector2(0, 2)
	p.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	var best := FQRecords.best(enc)
	if best <= 0:
		sb.content_margin_left = 14
		sb.content_margin_right = 14
		sb.content_margin_top = 4
		sb.content_margin_bottom = 5
		p.add_theme_stylebox_override("panel", sb)
		p.add_child(FQMenu.text("Not cleared yet", "italic", 15, Color("f5d79a", 0.8)))
		return p
	sb.content_margin_left = 10
	sb.content_margin_right = 12
	sb.content_margin_top = 4
	sb.content_margin_bottom = 4
	p.add_theme_stylebox_override("panel", sb)
	var h := HBoxContainer.new()
	h.add_theme_constant_override("separation", 8)
	h.add_child(FQMenu.text("✓ Cleared · Best", "display", 14, Color("8fe39a")))
	h.add_child(FQMenu.text(FQStatTable.thousands(best), "display", 17, Color("fff6dc")))
	var rec := FQRecords.record(enc)
	if rec.get("score") == best:
		if rec.get("grade"):
			h.add_child(FQMenu.grade_stamp(rec.grade))
		var faces := HBoxContainer.new()
		faces.add_theme_constant_override("separation", 3)
		for n in rec.get("team", []):
			var c = FQData.character(n)
			if c != null:
				var f := FQMenu.face(FQUi.tex(c.image), 30, Color("f5d79a"), 2, Color("4a3220"))
				f.tooltip_text = n
				faces.add_child(f)
		h.add_child(faces)
	p.add_child(h)
	return p


## "How to win" (tips, Hard and Chaos tips coloured) and "Recommended team", side by side (stacked on a phone).
func _guide(enc: Dictionary, guide: Dictionary) -> Control:
	var cols: Container = VBoxContainer.new() if phone else HBoxContainer.new()
	cols.add_theme_constant_override("separation", 14)
	var how := FQMenu.inset()
	how.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	how.size_flags_stretch_ratio = 1.25
	var hv := VBoxContainer.new()
	hv.add_theme_constant_override("separation", 5)
	how.add_child(hv)
	hv.add_child(FQMenu.text("How to win", "display", 18, FQMenu.INK))
	var tips: Array = enc.get("hardTips", []) + guide.tips
	for t in tips:
		var colour := "#8a2d2d" if t.begins_with("Hard:") else "#6a2f9c" if t.begins_with("Chaos:") else ""
		var line: String = FQUi._esc(t)
		if colour != "":
			line = "[color=%s][b]%s[/b][/color]" % [colour, line]
		var li := FQMenu.rich("[indent]•  %s[/indent]" % line if false else "•  " + line, 14)
		hv.add_child(li)
	var weak := FQMenu.text("Hitting a weakness icon deals x%s damage." % FQU.n(FQData.BATTLE.weaknessEnemy), "body", 13, FQMenu.MUTED)
	hv.add_child(weak)
	cols.add_child(how)
	var team := FQMenu.inset()
	team.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	var tv := VBoxContainer.new()
	tv.add_theme_constant_override("separation", 8)
	team.add_child(tv)
	tv.add_child(FQMenu.text("Recommended team", "display", 18, FQMenu.INK))
	for r in guide.team:
		var c = FQData.character(r.name)
		if c == null:
			continue
		var row := HBoxContainer.new()
		row.add_theme_constant_override("separation", 10)
		var f := FQMenu.face(FQUi.tex(c.image), 52, FQMenu.BROWN_2)
		f.size_flags_vertical = Control.SIZE_SHRINK_BEGIN
		row.add_child(f)
		var txt := VBoxContainer.new()
		txt.add_theme_constant_override("separation", 1)
		txt.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		var nm := HBoxContainer.new()
		nm.add_theme_constant_override("separation", 5)
		nm.add_child(FQMenu.text(c.name, "display", 15, FQMenu.INK))
		nm.add_child(FQMenu.element_badge(c.element, 20))
		txt.add_child(nm)
		var why := FQMenu.text(r.why, "body", 13, FQMenu.INK, true)
		txt.add_child(why)
		row.add_child(txt)
		tv.add_child(row)
	var note_rule := ColorRect.new()
	note_rule.color = Color(FQMenu.BROWN_2, 0.6)
	note_rule.custom_minimum_size.y = 1
	tv.add_child(note_rule)
	tv.add_child(FQMenu.text(FQData.ENCOUNTER_GUIDE_NOTE, "body", 12, FQMenu.MUTED, true))
	cols.add_child(team)
	return cols


## One enemy on the briefing (foeEntry): portrait (and Boss tag), name and weaknesses, stats with the fight's
## scale, the Hard note, every move in order and the enraged moves.
func _foe(id: String, enc: Dictionary, wave := 0) -> Control:
	var def: Dictionary = FQData.enemies[id]
	var sc: Dictionary = enc.get("scale", {})
	if enc.get("waveScale") and enc.waveScale[wave]:   # a Chaos boost on the orb's wave only
		sc = enc.waveScale[wave]
	var hp := FQU.round_js(def.stats.hp * sc.get("hp", 1.0))
	var atk := func(k): return FQU.round_js(def.stats[k] * sc.get("atk", 1.0))
	var dfn := func(k): return FQU.round_js(def.stats[k] * sc.get("def", 1.0))
	var spd := FQU.round_js(def.stats.spd * sc.get("spd", 1.0))
	var box := FQMenu.inset(Vector4(12, 10, 12, 10))
	if def.get("boss"):
		var sb: StyleBoxFlat = box.get_theme_stylebox("panel").duplicate()
		sb.border_color = Color("b5482e")
		box.add_theme_stylebox_override("panel", sb)
	var row := HBoxContainer.new()
	row.add_theme_constant_override("separation", 14)
	box.add_child(row)
	var side := VBoxContainer.new()
	side.custom_minimum_size.x = 84 if not phone else 64
	side.add_theme_constant_override("separation", 2)
	var unit := { "side": "enemy", "defId": id, "boss": def.get("boss", false) or hp > 2000, "maxHp": hp }
	var art := FQUi.icon_rect(FQUi.art_of(unit), 84 if not phone else 64)
	side.add_child(art)
	if def.get("boss"):
		var tag := FQMenu.text("Boss", "bold", 12, Color.WHITE)
		var tsb := FQMenu.box(Color("b5482e"), Color(0, 0, 0, 0), 0, 9)
		tsb.content_margin_left = 8
		tsb.content_margin_right = 8
		tag.add_theme_stylebox_override("normal", tsb)
		tag.size_flags_horizontal = Control.SIZE_SHRINK_CENTER
		side.add_child(tag)
	row.add_child(side)
	var main := VBoxContainer.new()
	main.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	main.add_theme_constant_override("separation", 4)
	row.add_child(main)
	var top := HBoxContainer.new()
	var nm := FQMenu.text(FQUi.full_name(def), "display", 18, FQMenu.INK, true)
	nm.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	top.add_child(nm)
	var weak := HBoxContainer.new()
	weak.add_theme_constant_override("separation", 4)
	weak.size_flags_vertical = Control.SIZE_SHRINK_BEGIN   # a long title may take two lines
	weak.add_child(FQMenu.text("Weak:", "body", 13, FQMenu.INK))
	for w in def.weaknesses:
		weak.add_child(FQMenu.element_badge(w, 22))
	top.add_child(weak)
	main.add_child(top)
	var parts := PackedStringArray()
	for st in [["HP", hp], ["ATK", atk.call("atk")], ["MATK", atk.call("matk")], ["DEF", dfn.call("def")], ["MDEF", dfn.call("mdef")], ["SPD", spd]]:
		parts.append("[color=#6b5233]%s[/color] [b]%s[/b]" % [st[0], FQU.n(st[1])])
	main.add_child(FQMenu.rich("     ".join(parts), 13))
	if def.get("trait"):
		main.add_child(FQMenu.rich("[color=#a8323a][b]Trait:[/b][/color] %s" % FQUi._esc(def.trait), 13))
	if def.get("hardNote"):
		var hn := FQMenu.rich("[color=#a8323a][b]Hard:[/b][/color] %s" % FQUi._esc(def.hardNote), 13)
		main.add_child(hn)
	main.add_child(FQMenu.text("Moves, in order (they loop)", "display700", 12, FQMenu.MUTED))
	main.add_child(_moves(def.moves))
	if def.get("enrage"):
		main.add_child(FQMenu.text("Below %d%% HP: enraged (faster, stronger, new cycle)" % roundi(def.enrage.at * 100), "display700", 12, Color("b5482e")))
		main.add_child(_moves(def.enrage.moves))
	return box


func _moves(moves: Array) -> Control:
	var grid := GridContainer.new()
	grid.columns = 1 if phone else 2
	grid.add_theme_constant_override("h_separation", 6)
	grid.add_theme_constant_override("v_separation", 6)
	var seen := []
	for m in moves:
		if seen.has(m.name):
			continue
		seen.append(m.name)
		var p := PanelContainer.new()
		var sb := FQMenu.box(Color(1, 1, 1, 0.4), Color("a0805a", 0.4), 1, 3)
		sb.content_margin_left = 8
		sb.content_margin_right = 8
		sb.content_margin_top = 5
		sb.content_margin_bottom = 5
		p.add_theme_stylebox_override("panel", sb)
		p.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		var v := VBoxContainer.new()
		v.add_theme_constant_override("separation", 2)
		var head := HBoxContainer.new()
		var n := FQMenu.text(m.name, "bold", 14, FQMenu.INK)
		n.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		head.add_child(n)
		var kind: String = m.get("damageType", "move") if m.get("damageType") else "move"
		if m.get("element"):
			kind += " · " + m.element
		if m.get("target") == "allEnemies":
			kind += " · all"
		head.add_child(FQMenu.text(kind.to_upper(), "body", 11, FQMenu.MUTED))
		v.add_child(head)
		var desc := FQText.describe_ability(m, "enemy")
		var bb := _paper_rich(desc)
		if m.get("alone"):
			bb += " If no other enemy is standing: [b]%s[/b] instead." % FQUi._esc(m.alone.name)
		v.add_child(FQMenu.rich(bb, 13, Color("4b3520")))
		p.add_child(v)
		p.custom_minimum_size.x = 230
		grid.add_child(p)
	return grid


## FQUi.rich is coloured for dark panels; on paper the browser uses darker greens, reds and purples.
func _paper_rich(t: String) -> String:
	var s := FQUi.rich(t, 13)
	for pair in [[FQUi.TEXT_GOOD, "1f7a35"], [FQUi.TEXT_BAD, "b3261e"], [FQUi.TEXT_UNIQUE, "7a3db3"], [FQUi.GOLD, "8a4b12"], [FQUi.GOLD_LINE, "6b5233"], [Color("cdb58a"), "6b5233"]]:
		s = s.replace("#" + pair[0].to_html(false), "#" + pair[1])
	return s


# ---------------------------------------------------------------- team select (renderTeamSelect)

func _team(page: MarginContainer) -> void:
	var col := VBoxContainer.new()
	col.add_theme_constant_override("separation", 16)
	page.add_child(col)
	var endless: bool = setup.mode == "endless"   # picking the party for a new Gauntlet run
	col.add_child(FQMenu.screen_head("Choose your team", func(): show_screen("gauntlet" if endless else "stages"), 28 if phone else 32))
	var enc: Dictionary = FQData.encounters[setup.encounter]
	var wrap := FQMenu.panel(30 if not phone else 16, 22, 30)
	col.add_child(wrap)
	var v := VBoxContainer.new()
	v.add_theme_constant_override("separation", 10)
	wrap.add_child(v)
	var what := "[b][color=#3b2614]Gauntlet run.[/color][/b] This party plays the whole run" if endless else "Fighting: [b][color=#3b2614]%s[/color][/b]" % FQUi._esc(enc.name)
	v.add_child(FQMenu.rich("[color=#6b5233]%s. Pick 1 to 3 characters. They act left to right, so order matters. Select a party member to remove them.[/color]" % what, 15))
	v.add_child(_spacer(10))
	v.add_child(FQMenu.section("Your party   %d / 3"%setup.team.size(),17))
	var slots := HBoxContainer.new()
	slots.add_theme_constant_override("separation", 14)
	var slot_w := 150.0 if not phone else (get_viewport_rect().size.x - 2 * 14 - 2 * 16 - 28) / 3.0
	for i in 3:
		slots.add_child(_slot(i, slot_w))
	var setup_row: BoxContainer = VBoxContainer.new() if phone else HBoxContainer.new()
	setup_row.add_theme_constant_override("separation",12 if phone else 44)
	setup_row.alignment = BoxContainer.ALIGNMENT_CENTER
	v.add_child(setup_row)
	setup_row.add_child(slots)
	var acts: BoxContainer = HBoxContainer.new() if phone else VBoxContainer.new()
	acts.alignment = BoxContainer.ALIGNMENT_CENTER
	if not phone: acts.custom_minimum_size.x = 244
	acts.add_theme_constant_override("separation", 10)
	var rnd := FQMenu.button("Random party", false, 17, 48)
	rnd.pressed.connect(func():
		var pool := FQData.characters.filter(FQData.is_playable).map(func(c): return c.name)
		pool.shuffle()
		setup.team = pool.slice(0, 3)
		show_screen("team"))
	acts.add_child(rnd)
	var start := FQMenu.button("Start run" if endless else "Start battle", true, 17, 48)
	start.tooltip_text = "1 to 3 characters"
	start.pressed.connect(_start_battle)
	FQMenu.enable(start, setup.team.size() > 0)
	acts.add_child(start)
	setup_row.add_child(acts)
	v.add_child(_spacer(10))
	v.add_child(FQMenu.section("Roster   ·   Party full" if setup.team.size()==3 else "Roster",17))
	var grid := GridContainer.new()
	var avail := (get_viewport_rect().size.x - 2 * 14 - 2 * 16) if phone else 1000.0 - 60
	grid.columns = maxi(1, int((avail + 8) / (112 + 8)))
	grid.add_theme_constant_override("h_separation", 8)
	grid.add_theme_constant_override("v_separation", 8)
	var chip_w := (avail - (grid.columns - 1) * 8) / grid.columns
	# playable first, otherwise in data order (the browser's sort is stable; Godot's isn't)
	var list: Array = FQData.characters.filter(FQData.is_playable) + FQData.characters.filter(func(c): return not FQData.is_playable(c))
	for c in list:
		grid.add_child(_chip(c, chip_w))
	v.add_child(grid)


func _spacer(h: float) -> Control:
	var c := Control.new()
	c.custom_minimum_size.y = h
	return c


## A party slot (.slot): empty = a dashed outline with its number; filled = the character on a paper card tinted
## with its element, the name on top and "Element · Role" in a brown band. Click a filled one to remove it.
func _slot(i: int, w: float) -> Control:
	var h := w / 0.76
	if i >= setup.team.size():
		var empty := Dashed.new()
		empty.custom_minimum_size = Vector2(w, h)
		var n := FQMenu.text(str(i + 1), "bold", 34, FQMenu.BROWN_2)
		n.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
		n.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
		n.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
		empty.add_child(n)
		return empty
	var c = FQData.character(setup.team[i])
	var b := Button.new()
	b.focus_mode = Control.FOCUS_NONE
	b.mouse_default_cursor_shape = Control.CURSOR_POINTING_HAND
	b.custom_minimum_size = Vector2(w, h)
	b.clip_contents = true
	var tint := FQMenu.PAPER_2.lerp(FQUi.element_color(c.element), 0.35)
	var sb := FQMenu.box(tint,FQMenu.accent(c.element),2,9)
	for s in ["normal", "hover", "pressed", "focus", "hover_pressed"]:
		b.add_theme_stylebox_override(s, sb)
	var art := TextureRect.new()
	art.texture = FQUi.tex(FQSkins.image_of(c))
	art.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	art.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
	art.anchor_left = -0.12
	art.anchor_right = 1.13
	art.anchor_top = 0.08
	art.anchor_bottom = 0.78
	art.mouse_filter = Control.MOUSE_FILTER_IGNORE
	b.add_child(art)
	var nm := FQMenu.text(c.name, "display", 17 if w > 120 else 14, FQMenu.INK)
	nm.add_theme_constant_override("outline_size", 6)
	nm.add_theme_color_override("font_outline_color", Color(FQMenu.CREAM, 0.85))
	nm.set_anchors_and_offsets_preset(Control.PRESET_TOP_WIDE)
	nm.offset_top = 6
	nm.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	b.add_child(nm)
	var meta := FQMenu.text("%s · %s" % [c.element, c.role], "body", 12, FQMenu.CREAM)
	var msb := FQMenu.box(FQMenu.BROWN, Color(0, 0, 0, 0), 0, 0)
	msb.content_margin_top = 4
	msb.content_margin_bottom = 4
	meta.add_theme_stylebox_override("normal", msb)
	meta.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	meta.set_anchors_and_offsets_preset(Control.PRESET_BOTTOM_WIDE)
	meta.offset_top = -24
	b.add_child(meta)
	b.pressed.connect(func(): setup.team.remove_at(i); show_screen("team"))
	return b


## A roster chip (.chip): element badge, round face, name, role; greyed when picked, the party is full, or locked.
func _chip(c: Dictionary, w: float) -> Control:
	var playable := FQData.is_playable(c)
	var picked: bool = setup.team.has(c.name)
	var b := Button.new()
	b.focus_mode = Control.FOCUS_NONE
	b.custom_minimum_size = Vector2(w, 0)
	var sb := FQMenu.box(Color("ffefd0"), Color("bc935b"), 1, 8)
	var hover := sb.duplicate()
	hover.bg_color = FQMenu.GOLD
	for s in ["normal", "pressed", "focus", "disabled"]:
		b.add_theme_stylebox_override(s, sb)
	b.add_theme_stylebox_override("hover", hover)
	b.add_theme_stylebox_override("hover_pressed", hover)
	var v := VBoxContainer.new()
	v.alignment = BoxContainer.ALIGNMENT_CENTER
	v.add_theme_constant_override("separation", 3)
	v.mouse_filter = Control.MOUSE_FILTER_IGNORE
	var f := FQMenu.face(FQUi.tex(FQSkins.image_of(c)), 62, FQMenu.BROWN_2, 2, FQMenu.PAPER_3, 0.05)
	f.size_flags_horizontal = Control.SIZE_SHRINK_CENTER
	v.add_child(f)
	var nm := FQMenu.text(c.name, "display", 15, FQMenu.INK)
	nm.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	nm.text_overrun_behavior = TextServer.OVERRUN_TRIM_ELLIPSIS
	nm.custom_minimum_size.x = w - 8
	v.add_child(nm)
	var role := FQMenu.text(str(c.role).to_upper(), "body", 11, FQMenu.MUTED)
	role.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	v.add_child(role)
	var m := MarginContainer.new()
	m.mouse_filter = Control.MOUSE_FILTER_IGNORE
	m.add_theme_constant_override("margin_top", 8)
	m.add_theme_constant_override("margin_bottom", 8)
	m.add_child(v)
	m.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	b.add_child(m)
	var badge := FQMenu.element_badge(c.element, 18)
	badge.position = Vector2(6, 6)
	badge.mouse_filter = Control.MOUSE_FILTER_IGNORE
	b.add_child(badge)
	b.custom_minimum_size.y = m.get_combined_minimum_size().y
	var usable: bool = playable and not picked and setup.team.size() < 3
	b.disabled = not usable
	b.mouse_default_cursor_shape = Control.CURSOR_POINTING_HAND if usable else Control.CURSOR_ARROW
	if not playable:
		b.tooltip_text = "Coming soon"
		b.modulate = Color(1, 1, 1, 0.5)
		b.material = FQUi.tint_material({ "grey": 1.0 })
		for child in [v, badge]:
			child.use_parent_material = true
		f.use_parent_material = true
	elif not usable:
		b.tooltip_text = "Already in party" if picked else "Remove a party member to free a slot"
		b.modulate.a = 1.0 if picked else 0.80
		if picked:
			var number := FQMenu.text(str(setup.team.find(c.name)+1), "bold", 16, FQMenu.INK)
			number.add_theme_stylebox_override("normal", FQMenu.box(Color("f6c361"),FQMenu.BROWN,1,7,2))
			number.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
			number.position = Vector2(w-30,5)
			number.custom_minimum_size.x = 24
			b.add_child(number)
	b.pressed.connect(func():
		if setup.team.size() < 3:
			setup.team.append(c.name)
		show_screen("team"))
	return b


# ---------------------------------------------------------------- Characters (js/roster.js renderCharacters)

const SORTS := {   # ties fall back to the name (A-Z)
	"available": "Available first", "name": "Name (A-Z)", "nameDesc": "Name (Z-A)", "element": "Element", "role": "Role" }


func _characters(page: MarginContainer) -> void:
	var col := VBoxContainer.new()
	col.add_theme_constant_override("separation", 16)
	page.add_child(col)
	col.add_child(FQMenu.screen_head("Characters", func(): show_screen("home"), 28 if phone else 32))
	var wrap := FQMenu.panel(28 if not phone else 16, 22, 28)
	col.add_child(wrap)
	var v := VBoxContainer.new()
	v.add_theme_constant_override("separation", 0)
	wrap.add_child(v)
	var f := char_filters
	var search := LineEdit.new()
	search.placeholder_text = "Search characters…"
	search.text = f.q
	search.clear_button_enabled = true
	_field(search)
	search.text_changed.connect(func(t): f.q = t; _draw_grid())
	var el := _select(["All elements"] + FQData.ELEMENTS.keys(), f.element)
	el.item_selected.connect(func(i): f.element = "" if i == 0 else el.get_item_text(i); _draw_grid())
	var role := _select(["All roles"] + FQData.ROLES.keys(), f.role)
	role.add_theme_constant_override("icon_max_width", 20)
	for i in range(1, role.item_count):
		var title := role.get_item_text(i)
		role.set_item_icon(i, FQUi.SIGILS[title])
		role.get_popup().set_item_icon_max_width(i, 20)
	role.item_selected.connect(func(i): f.role = "" if i == 0 else role.get_item_text(i); _draw_grid())
	var sort := _select(SORTS.values(), "")
	sort.select(SORTS.keys().find(f.sort))
	sort.item_selected.connect(func(i): f.sort = SORTS.keys()[i]; _draw_grid())
	var sort_lbl := FQMenu.text("Sort", "body", 13, FQMenu.INK)
	sort_lbl.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	if phone:   # stacked: search, then element + role, then sort
		search.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		var rows := VBoxContainer.new()
		rows.add_theme_constant_override("separation", 8)
		rows.add_child(search)
		var two := HBoxContainer.new()
		two.add_theme_constant_override("separation", 8)
		for o in [el, role]:
			o.size_flags_horizontal = Control.SIZE_EXPAND_FILL
			two.add_child(o)
		rows.add_child(two)
		var srow := HBoxContainer.new()
		srow.add_theme_constant_override("separation", 6)
		srow.add_child(sort_lbl)
		sort.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		srow.add_child(sort)
		rows.add_child(srow)
		v.add_child(rows)
	else:
		var row := HBoxContainer.new()
		row.add_theme_constant_override("separation", 8)
		search.custom_minimum_size.x = 220
		row.add_child(search)
		row.add_child(el)
		row.add_child(role)
		var gap := Control.new()
		gap.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		row.add_child(gap)
		row.add_child(sort_lbl)
		row.add_child(sort)
		v.add_child(row)
	v.add_child(_spacer(14))
	_char_count = FQMenu.text("", "body", 13, FQMenu.MUTED)
	v.add_child(_char_count)
	v.add_child(_spacer(10))
	_char_grid = GridContainer.new()
	v.add_child(_char_grid)
	_draw_grid()


## A parchment input (.char-filters input/select).
func _field(c: Control) -> void:
	var sb := FQMenu.box(Color("ffefd0"), Color("bc935b"), 1, 8)
	sb.content_margin_left = 10
	sb.content_margin_right = 10
	sb.content_margin_top = 7
	sb.content_margin_bottom = 7
	for s in ["normal", "focus", "read_only", "hover", "pressed", "hover_pressed", "disabled"]:
		c.add_theme_stylebox_override(s, sb)
	c.add_theme_font_override("font", FQMenu.font("body"))
	c.add_theme_font_size_override("font_size", 16)
	for k in ["font_color", "font_hover_color", "font_pressed_color", "font_focus_color", "font_hover_pressed_color"]:
		c.add_theme_color_override(k, FQMenu.INK)
	c.add_theme_color_override("font_placeholder_color", Color(FQMenu.INK, 0.55))
	c.add_theme_color_override("caret_color", FQMenu.INK)
	c.custom_minimum_size.y = 44


func _select(items: Array, current: String) -> OptionButton:
	var o := OptionButton.new()
	o.focus_mode = Control.FOCUS_NONE
	o.fit_to_longest_item = true
	for it in items:
		o.add_item(str(it))
	var at := items.find(current)
	o.select(at if at >= 0 else 0)
	_field(o)
	o.add_theme_color_override("arrow_modulate", FQMenu.INK)
	o.mouse_default_cursor_shape = Control.CURSOR_POINTING_HAND
	var pop := o.get_popup()
	var ps := FQMenu.box(FQMenu.PAPER, FQMenu.BROWN_2, 2, 3)
	ps.set_content_margin_all(4)
	pop.add_theme_stylebox_override("panel", ps)
	var hs := FQMenu.box(FQMenu.GOLD, Color(0, 0, 0, 0), 0, 2)
	pop.add_theme_stylebox_override("hover", hs)
	pop.add_theme_font_override("font", FQMenu.font("body"))
	pop.add_theme_font_size_override("font_size", 14)
	pop.add_theme_color_override("font_color", FQMenu.INK)
	pop.add_theme_color_override("font_hover_color", FQMenu.INK)
	return o


func _visible_characters() -> Array:
	var f := char_filters
	var list: Array = FQData.characters.filter(func(c): return (f.q == "" or str(c.name).to_lower().contains(str(f.q).to_lower())) \
		and (f.element == "" or c.element == f.element) and (f.role == "" or c.role == f.role))
	var els: Array = FQData.ELEMENTS.keys()
	var roles: Array = FQData.ROLES.keys()
	var key := func(c) -> int:
		match f.sort:
			"available": return 0 if FQData.is_playable(c) else 1
			"element": return els.find(c.element)
			"role": return roles.find(c.role)
		return 0
	var desc: bool = f.sort == "nameDesc"
	list.sort_custom(func(a, b):
		var ka: int = key.call(a)
		var kb: int = key.call(b)
		if ka != kb:
			return ka < kb
		return (str(a.name).naturalnocasecmp_to(b.name) > 0) if desc else (str(a.name).naturalnocasecmp_to(b.name) < 0))
	return list


func _draw_grid() -> void:
	var list := _visible_characters()
	_char_count.text = "Showing %d of %d characters" % [list.size(), FQData.characters.size()]
	FQUi.clear(_char_grid)
	var g: GridContainer = _char_grid
	var avail := (get_viewport_rect().size.x - 2 * 14 - 2 * 16) if phone else minf(1040.0, get_viewport_rect().size.x - 40) - 2 * 28 - 8
	var gap := 8 if phone else 14
	g.columns = 3 if phone else maxi(1, int((avail + gap) / (170 + gap)))
	g.add_theme_constant_override("h_separation", gap)
	g.add_theme_constant_override("v_separation", 26 if phone else 44)
	var w := (avail - (g.columns - 1) * gap) / g.columns
	if list.is_empty():
		g.add_child(FQMenu.text("No characters match.", "body", 14, FQMenu.MUTED))
	for c in list:
		g.add_child(_ccard(c, w))


## A roster card (.ccard): the portrait in the painted menu frame, the role in the frame's bottom circle, the
## element on a gold-ringed badge at the top right, the name under the frame. Locked ones are grey, "COMING SOON".
func _ccard(c: Dictionary, w: float) -> Control:
	var playable := FQData.is_playable(c)
	var h := w * 967.0 / 760.0
	var b := Button.new()
	b.focus_mode = Control.FOCUS_NONE
	b.flat = true
	b.custom_minimum_size = Vector2(w, h)
	for s in ["normal", "hover", "pressed", "focus", "hover_pressed", "disabled"]:
		b.add_theme_stylebox_override(s, StyleBoxEmpty.new())
	var body := Control.new()   # moves up on hover
	body.mouse_filter = Control.MOUSE_FILTER_IGNORE
	body.size = Vector2(w, h)
	b.add_child(body)
	var asc := FQSkins.ascended_of(c) if playable else ""
	var shadow := Panel.new()   # box-shadow 3px 4px 0 #0005 (and the Ascended / Corrupted ring)
	var ss := FQMenu.box(Color(0, 0, 0, 0.33), Color(0, 0, 0, 0), 0, 3)
	shadow.add_theme_stylebox_override("panel", ss)
	shadow.position = Vector2(3, 4)
	shadow.size = Vector2(w, h)
	shadow.mouse_filter = Control.MOUSE_FILTER_IGNORE
	body.add_child(shadow)
	if asc != "":
		var ring := Panel.new()
		var rs := FQMenu.box(Color(0, 0, 0, 0), Color("2a1a36") if asc == "Chaos" else FQMenu.GOLD, 2, 3)
		rs.draw_center = false
		rs.shadow_color = Color("5a2a80aa") if asc == "Chaos" else Color("ffd45a99")
		rs.shadow_size = 14
		rs.expand_margin_left = 2
		rs.expand_margin_right = 2
		rs.expand_margin_top = 2
		rs.expand_margin_bottom = 2
		ring.add_theme_stylebox_override("panel", rs)
		ring.size = Vector2(w, h)
		ring.mouse_filter = Control.MOUSE_FILTER_IGNORE
		body.add_child(ring)
	var paper := ColorRect.new()
	paper.color = FQMenu.PAPER_2
	paper.size = Vector2(w, h)
	paper.mouse_filter = Control.MOUSE_FILTER_IGNORE
	body.add_child(paper)
	var clip := Control.new()   # .art: left 6%, right 7%, top 5%, bottom 17%; cover, focus 15% from the top
	clip.clip_contents = true
	clip.position = Vector2(w * 0.06, h * 0.05)
	clip.size = Vector2(w * 0.87, h * 0.78)
	clip.mouse_filter = Control.MOUSE_FILTER_IGNORE
	body.add_child(clip)
	var t := FQUi.tex(FQSkins.image_of(c))
	if t != null:
		var art := TextureRect.new()
		art.texture = t
		art.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
		art.stretch_mode = TextureRect.STRETCH_SCALE
		var k := maxf(clip.size.x / t.get_width(), clip.size.y / t.get_height())
		art.size = Vector2(t.get_width(), t.get_height()) * k
		art.position = Vector2((clip.size.x - art.size.x) / 2, (clip.size.y - art.size.y) * 0.15)
		art.mouse_filter = Control.MOUSE_FILTER_IGNORE
		clip.add_child(art)
	var frame := TextureRect.new()
	frame.texture = FQUi.tex("ui/menu-card-frame")
	frame.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	frame.stretch_mode = TextureRect.STRETCH_SCALE
	frame.size = Vector2(w, h)
	frame.mouse_filter = Control.MOUSE_FILTER_IGNORE
	body.add_child(frame)
	var rd := w * 0.256   # the role sits in the frame's bottom circle
	var rc := Vector2(w * 0.487, h * 0.862)
	var role_bg := Panel.new()
	var rb := FQMenu.box(Color("f6ead0"), Color("e2c78f"), int(maxf(2, rd * 0.12)), int(rd))
	role_bg.add_theme_stylebox_override("panel", rb)
	role_bg.size = Vector2(rd, rd)
	role_bg.position = rc - role_bg.size / 2
	role_bg.mouse_filter = Control.MOUSE_FILTER_IGNORE
	body.add_child(role_bg)
	var ri := FQUi.sigil_rect(c, rd * 0.77)
	ri.size = ri.custom_minimum_size
	ri.position = rc - ri.size / 2
	body.add_child(ri)
	var ed := w * 0.25   # element badge: top right, overhanging the corner
	var eb := PanelContainer.new()
	var es := FQMenu.box(Color("4a2c16"), Color("e2b04a"), 3, int(ed))
	es.shadow_color = Color(FQUi.element_color(c.element), 0.85)
	es.shadow_size = 6
	es.set_content_margin_all(ed * 0.12 + 3)
	eb.add_theme_stylebox_override("panel", es)
	eb.size = Vector2(ed, ed)
	eb.position = Vector2(w * 1.03 - ed, -h * 0.03)
	eb.mouse_filter = Control.MOUSE_FILTER_IGNORE
	eb.add_child(FQUi.icon_rect(FQUi.element_icon(c.element), ed - 2 * (ed * 0.12 + 3)))
	body.add_child(eb)
	var nm := FQMenu.text(c.name, "display", 19 if not phone else 15, Color("f5c279"))
	nm.add_theme_color_override("font_outline_color", Color("8a3a20"))
	nm.add_theme_constant_override("outline_size", 6)
	nm.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	nm.size = Vector2(w + 20, 26)
	nm.position = Vector2(-10, h - 14)
	var nf := FontVariation.new()   # letter-spacing 1.6px
	nf.base_font = FQMenu.font("display")
	nf.spacing_glyph = 1
	nm.add_theme_font_override("font", nf)
	while nm.get_minimum_size().x > w + 10 and nm.get_theme_font_size("font_size") > 9:   # FG.fitText
		nm.add_theme_font_size_override("font_size", nm.get_theme_font_size("font_size") - 1)
	body.add_child(nm)
	if c.get("limited"):
		var lim := FQMenu.text("LIMITED", "bold", 9, Color("fff0cf"))
		lim.add_theme_stylebox_override("normal", FQMenu.box(Color("8a2a22"), Color(0, 0, 0, 0), 0, 0, 2))
		lim.position = Vector2(w - 52, h * 0.81 - 16)
		body.add_child(lim)
	b.tooltip_text = "%s, %s, %s" % [c.name, c.element, FQUi.role_caption(c)]
	b.accessibility_name = b.tooltip_text
	if not playable:
		b.disabled = true
		body.modulate = Color(1, 1, 1, 0.5)
		body.material = FQUi.tint_material({ "grey": 1.0 })
		for ch in body.get_children():
			ch.use_parent_material = true
			for g in ch.get_children():
				g.use_parent_material = true
		var soon := FQMenu.text("COMING SOON", "bold", 11, Color("fff0cf"))
		var ns := FQMenu.box(Color(0, 0, 0, 0.67), Color(0, 0, 0, 0), 0, 0)
		ns.content_margin_top = 4
		ns.content_margin_bottom = 4
		soon.add_theme_stylebox_override("normal", ns)
		soon.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
		var sf := FontVariation.new()
		sf.base_font = FQMenu.font("bold")
		sf.spacing_glyph = 1
		soon.add_theme_font_override("font", sf)
		soon.size = Vector2(w, 22)
		soon.position = Vector2(0, h * 0.46)
		b.add_child(soon)
	else:
		b.mouse_default_cursor_shape = Control.CURSOR_POINTING_HAND
		b.mouse_entered.connect(func():   # .ccard:hover{translateY(-3px); box-shadow 3px 8px}
			body.position.y = -3
			shadow.position.y = 7)
		b.mouse_exited.connect(func():
			body.position.y = 0
			shadow.position.y = 4)
		b.pressed.connect(func(): _open_profile(c))
	return b


func _open_profile(c) -> void:
	if c == null or not FQData.is_playable(c):
		return
	if is_instance_valid(_profile):
		_profile.queue_free()
	host.hide()
	_profile = FQCharProfile.open(self, c, phone, _visible_characters())
	_profile.closed.connect(func(): host.show())
	_profile.skin_changed.connect(func(_n): if screen == "characters": _draw_grid())


## An empty party slot's dashed outline (border: 2px dashed brown-2).
class Dashed extends Control:
	func _draw() -> void:
		var c := FQMenu.BROWN_2
		var r := Rect2(Vector2.ONE, size - Vector2(2, 2))
		var corners := [r.position, Vector2(r.end.x, r.position.y), r.end, Vector2(r.position.x, r.end.y)]
		for i in 4:
			draw_dashed_line(corners[i], corners[(i + 1) % 4], c, 2.0, 7.0)


# ---------------------------------------------------------------- the battle

func _start_battle() -> void:
	if setup.team.is_empty():
		return
	if setup.mode == "endless":   # a new Gauntlet run (EndlessUI.startNew)
		var run := FQEndless.new_run(setup.team.map(func(n): return FQData.character(n)))
		FQEndless.save(run)
		setup.mode = ""
		_open_board({ "team": run.team.duplicate(), "endless": run })
		return
	_open_board({ "team": setup.team.duplicate(), "enc": setup.encounter })


func _open_board(preset: Dictionary) -> void:
	if is_instance_valid(host):
		host.queue_free()
	host = null
	board = BATTLE.instantiate()
	board.preset = preset
	add_child(board)
	board.change_party.connect(_leave_battle)
	if preset.has("endless") and preset.endless.get("mode") == "ascension":   # an Ascension fight: back to the climb
		board.leave.connect(func(): _leave_battle("ascension"))
		board.ascension_over.connect(func(run: Dictionary):
			asc_run = run
			_leave_battle("ascension"))
	elif preset.has("endless"):   # a Gauntlet round: leaving goes back to the Gauntlet menu (the run is saved)
		board.leave.connect(func(): _leave_battle("gauntlet"))
		board.new_run.connect(func(team: Array):
			setup.mode = "endless"
			setup.team = team
			_leave_battle("team"))
	else:
		board.leave.connect(_leave_battle)


## "Leave battle" / "Change party": back to the team screen (FG.showSetup).
func _leave_battle(to := "team") -> void:
	if is_instance_valid(board):
		board.queue_free()
	board = null
	show_screen(to)


# ---------------------------------------------------------------- Ascension (js/ascension-ui.js)

var asc_run = null   # the climb to show when the Ascension screen opens (back from a fight)


func _ascension_screen() -> FQAscensionScreen:
	var a := FQAscensionScreen.new()
	a.phone = phone
	a.save_ok = not (opts.has("shot") or opts.has("nosave"))
	a.run = asc_run
	asc_run = null
	if opts.has("asc"):   # screenshots: a climb set up by tests/asc_shots (never saved)
		_asc_shot(a)
	a.home.connect(func(): show_screen("home"))
	a.fight.connect(func(run: Dictionary): _open_board({ "team": run.team.duplicate(), "endless": run, "resume": run.get("roundStart") != null }))
	host = a   # (a fight that starts right away replaces it with the board)
	add_child(a)
	return a


## The screenshot climbs (--asc=<view>): DRLa leads (seed 7) with the first companion offered; a few views go on.
func _asc_shot(a: FQAscensionScreen) -> void:
	var v: String = opts.asc
	if v == "menu":
		return
	if v == "leader":
		a.picking = true
		return
	var run := FQAscension.new_run("DRLa", 7)
	a.run = run
	if v == "recruit":
		return
	FQAscension.recruit(run, run.recruitOffer[0])
	if v == "intro":
		return
	run.introSeen = true
	if v == "act":
		return
	if v == "fight":   # straight onto the board: the first battle of the act
		for n in run.map.nodes:
			if n.type == "battle" and FQAscension.choices(run).has(n.id):
				FQAscension.enter(run, n.id)
				a.launch = true
				break
		return
	run.gold = 150 if v == "shop" else 80
	var to := { "event": "mystery", "shrine": "shrine", "shop": "merchant", "camp": "campfire", "treasure": "treasure" }
	if to.has(v):   # put the party on a node next to one of that type, and go in
		for n in run.map.nodes:
			if n.type == to[v]:
				for m in run.map.nodes:
					if m.next.has(n.id):
						run.pos = m.id
						run.visited = [m.id]
						break
				FQAscension.enter(run, n.id)
				break
		return
	if v == "pick":
		run.offer = FQAscension.roll_offer(run, "battle")
		run.status = "picking"
		run.found = 18
		return
	if v == "perks":
		run.items = ["luckyPebble", "snackStash", "welcomeMat"].filter(func(id): return FQData.ENDLESS_ITEMS.has(id))
		a.card_fn = a._perks_card
		return
	if v == "fork":
		run.status = "world"
		return
	if v == "won" or v == "lost":
		run.status = v
		run.history = [{}, {}, {}]
		if v == "lost":
			run.act = 1
			run.biome = "forest"
			run.path = ["meadow", "forest"]
		else:
			run.act = 4
			run.biome = "peak"
			run.path = ["meadow", "forest", "sakura", "volcano", "peak"]


# ---------------------------------------------------------------- the Gauntlet menu (js/endless-ui.js renderMenu)

func _gauntlet(page: MarginContainer) -> void:
	var E: Dictionary = FQData.ENDLESS
	var saved = FQEndless.load_run()
	var best := FQRecords.gauntlet_best()
	if opts.has("gauntlet"):   # screenshots: a run in progress, played on Auto up to round --gauntlet=N (never saved)
		saved = BATTLE_SCRIPT.test_run(["DRLa", "Jello", "Erlyn"], int(opts.gauntlet), 7, opts.has("picking"))
		best = { "round": 4.0, "won": false, "team": ["DRLa", "Jello", "Erlyn"] }
	var col := VBoxContainer.new()
	col.add_theme_constant_override("separation", 16)
	page.add_child(col)
	col.add_child(FQMenu.screen_head("Gauntlet", func(): show_screen("home"), 28 if phone else 32))
	var wrap := FQMenu.panel(26 if not phone else 16, 20, 26)
	wrap.size_flags_horizontal = Control.SIZE_SHRINK_CENTER if not phone else Control.SIZE_EXPAND_FILL
	wrap.custom_minimum_size.x = 760 if not phone else 0
	col.add_child(wrap)
	var v := VBoxContainer.new()
	v.add_theme_constant_override("separation", 14)
	wrap.add_child(v)
	v.add_child(FQMenu.text("Clear %s rounds to win" % FQU.n(E.rounds), "display", 25, FQMenu.INK))
	v.add_child(FQMenu.rich("HP carries over between rounds. Fallen allies stay down.", 17))
	if saved != null:
		var box := PanelContainer.new()
		var sb := FQMenu.box(Color(1, 1, 1, 0.4), FQMenu.BROWN_2, 2, 6)
		sb.content_margin_left = 14
		sb.content_margin_right = 14
		sb.content_margin_top = 12
		sb.content_margin_bottom = 12
		box.add_theme_stylebox_override("panel", sb)
		v.add_child(box)
		var flow := HFlowContainer.new()
		flow.add_theme_constant_override("h_separation", 14)
		flow.add_theme_constant_override("v_separation", 10)
		box.add_child(flow)
		var faces := HBoxContainer.new()
		faces.add_theme_constant_override("separation", 6)
		for i in saved.team.size():
			var f := FQMenu.face(FQUi.art_of({ "side": "ally", "name": saved.team[i], "char": FQData.character(saved.team[i]) }), 44, Color("8a6a3a"))
			f.tooltip_text = saved.team[i]
			if not saved.allies[i].alive:
				f.modulate = Color(0.45, 0.45, 0.45)
			faces.add_child(f)
		flow.add_child(faces)
		var info := VBoxContainer.new()
		info.add_theme_constant_override("separation", 0)
		info.custom_minimum_size.x = 160
		info.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		info.size_flags_vertical = Control.SIZE_SHRINK_CENTER
		info.add_child(FQMenu.text("Run in progress", "bold", 15, FQMenu.INK))
		var n: int = saved.items.size()
		info.add_child(FQMenu.text("Round %s of %s · %d perk%s%s" % [FQU.n(saved.round), FQU.n(E.rounds), n, "" if n == 1 else "s",
			" · picking a perk" if saved.status == "picking" else ""], "body", 15, FQMenu.INK))
		flow.add_child(info)
		var go := FQMenu.button("Continue run", true, 17, 47)
		go.size_flags_vertical = Control.SIZE_SHRINK_CENTER
		go.pressed.connect(func(): _continue_run(saved))
		flow.add_child(go)
		var drop := FQMenu.button("Abandon", false, 14, 40)
		drop.size_flags_vertical = Control.SIZE_SHRINK_CENTER
		drop.pressed.connect(func():
			FQAsk.open_ask(self, "Abandon this run?", "It can't be brought back.", "Abandon", phone).answered.connect(func(yes):
				if yes:
					FQEndless.clear()
					show_screen("gauntlet")))
		flow.add_child(drop)
	var acts := HBoxContainer.new()
	var fresh := FQMenu.button("New run", saved == null, 17, 47)
	var go_new := func():
		FQEndless.clear()
		setup.mode = "endless"
		setup.team = []
		show_screen("team")
	fresh.pressed.connect(func():
		if saved == null:
			go_new.call()
			return
		FQAsk.open_ask(self, "Start a new run?", "The run in progress will be lost.", "New run", phone).answered.connect(func(yes):
			if yes:
				go_new.call()))
	acts.add_child(fresh)
	v.add_child(acts)
	if not best.is_empty():
		v.add_child(FQMenu.rich("Best run: [b]%s[/b] with %s" % ["won all %s rounds" % FQU.n(E.rounds) if best.won else "Round %s" % FQU.n(best.round),
			", ".join(best.team.map(func(t): return FQUi._esc(t)))], 15))
	v.add_child(FQMenu.section("How it works",17))
	for line in [
		"[b]Reinforcements[/b]   A new enemy replaces each one you defeat. Beat the boss to finish the round.",
		"[b]Perks[/b]   Pick a perk when the mini-boss falls. Between rounds, choose one of three perks with one reroll.",
		"[b]Prismatic[/b]   After rounds 3, 6 and 9 you get a Prismatic pick."
	]:
		v.add_child(FQMenu.rich(line,16))
	v.add_child(FQMenu.rich("[color=#6b5233]The Gauntlet is new and still being balanced: the perk list, enemies and numbers will change. Every round can be exported as a fight log from the result screen.[/color]", 13))


## Continue a saved run: back into its round (replaying the choices made so far), or to its perk pick.
func _continue_run(run: Dictionary) -> void:
	if run.status != "picking":
		_open_board({ "team": run.team.duplicate(), "endless": run, "resume": true })
		return
	var pick := FQPerkPick.open_pick(self, run, phone)
	var id: String = await pick.chosen
	pick.queue_free()
	if id == "":
		show_screen("gauntlet")
		return
	FQEndless.pick(run, id)
	FQEndless.save(run)
	if run.status == "picking":
		_continue_run(run)
		return
	_open_board({ "team": run.team.duplicate(), "endless": run })
