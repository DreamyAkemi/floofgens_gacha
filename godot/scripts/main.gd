# FloofQuest Godot preview: a living battle scene and DRLa's attacks as painterly shader effects.
# Everything is built here in code, so the scene file stays tiny.
extends Node2D

const CardScript := preload("res://scripts/card.gd")
const WATER := Color("65cffa")

var font: Font
var frame_tex: Texture2D
var noise: NoiseTexture2D
var blob: ImageTexture
var sh_living: Shader
var sh_stroke: Shader
var sh_ripple: Shader
var sh_wave: Shader

var world: Node2D          # everything that shakes
var bg: TextureRect
var petals: CPUParticles2D
var rain: ColorRect
var fx: Node2D
var ripple: ColorRect
var paper: ColorRect
var ui: Control
var buttons: Array[Button] = []

var allies: Array = []
var enemies: Array = []
var target: FQPreviewCard
var busy := false
var k := 1.0               # effect size: follows the card size (bigger on a phone)

func _ready() -> void:
	randomize()
	font = load("res://assets/AlegreyaSC-800.woff2")
	frame_tex = load("res://assets/card-frame.webp")
	sh_living = load("res://shaders/living.gdshader")
	sh_stroke = load("res://shaders/stroke.gdshader")
	sh_ripple = load("res://shaders/ripple.gdshader")
	sh_wave = load("res://shaders/wave.gdshader")
	noise = NoiseTexture2D.new()
	noise.width = 256; noise.height = 256; noise.seamless = true
	var fn := FastNoiseLite.new()
	fn.frequency = 0.012; fn.fractal_octaves = 4
	noise.noise = fn
	await noise.changed
	blob = _make_blob()
	_build()
	_layout()
	get_viewport().size_changed.connect(_layout)
	if "--shots" in OS.get_cmdline_user_args():
		_shots()

# A soft, ragged blot of paint (white: particles tint it).
func _make_blob() -> ImageTexture:
	var n := 96
	var img := Image.create(n, n, false, Image.FORMAT_RGBA8)
	var fn := FastNoiseLite.new()
	fn.seed = 7; fn.frequency = 0.09
	for y in n:
		for x in n:
			var d := Vector2(x - n / 2.0, y - n / 2.0).length() / (n / 2.0)
			var r := d + fn.get_noise_2d(x, y) * 0.35
			var a := clampf(1.0 - smoothstep(0.55, 0.85, r), 0.0, 1.0)
			var shade := 0.88 + 0.12 * (1.0 - d)
			img.set_pixel(x, y, Color(shade, shade, shade, a))
	return ImageTexture.create_from_image(img)

func _build() -> void:
	world = Node2D.new(); add_child(world)
	bg = TextureRect.new()
	bg.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	bg.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_COVERED
	bg.mouse_filter = Control.MOUSE_FILTER_IGNORE
	world.add_child(bg)

	petals = CPUParticles2D.new()
	petals.texture = blob
	petals.amount = 26
	petals.lifetime = 10.0
	petals.preprocess = 10.0
	petals.emission_shape = CPUParticles2D.EMISSION_SHAPE_RECTANGLE
	petals.direction = Vector2(1, 0.35)
	petals.spread = 20.0
	petals.initial_velocity_min = 40.0; petals.initial_velocity_max = 90.0
	petals.gravity = Vector2(0, 12)
	petals.angular_velocity_min = -90.0; petals.angular_velocity_max = 90.0
	petals.scale_amount_min = 0.06; petals.scale_amount_max = 0.14
	var pg := Gradient.new()
	pg.set_color(0, Color(1.0, 0.86, 0.9, 0.0)); pg.set_color(1, Color(1.0, 0.95, 0.85, 0.0))
	pg.add_point(0.15, Color(1.0, 0.82, 0.88, 0.85)); pg.add_point(0.85, Color(1.0, 0.95, 0.9, 0.75))
	petals.color_ramp = pg
	world.add_child(petals)

	rain = ColorRect.new()
	rain.material = ShaderMaterial.new()
	rain.material.shader = load("res://shaders/rain.gdshader")
	rain.mouse_filter = Control.MOUSE_FILTER_IGNORE
	world.add_child(rain)

	var cards := Node2D.new(); world.add_child(cards)
	var team := [["DRLa", "drla", 1180], ["Jello", "jello", 780], ["Erlyn", "erlyn", 1300]]
	for a in team:
		var c: FQPreviewCard = CardScript.new()
		cards.add_child(c)
		c.setup(a[0], load("res://assets/%s.webp" % a[1]), WATER, a[2], false, frame_tex, font, sh_living, noise)
		allies.append(c)
	var foes := [["Mossling", "mossling", 1134], ["Ember Imp", "emberImp", 938], ["Gale Wisp", "galeWisp", 826]]
	for e in foes:
		var c: FQPreviewCard = CardScript.new()
		cards.add_child(c)
		c.setup(e[0], load("res://assets/%s.webp" % e[1]), WATER, e[2], true, frame_tex, font, sh_living, noise)
		c.picked.connect(_pick)
		enemies.append(c)
	fx = Node2D.new(); world.add_child(fx)

	var l1 := CanvasLayer.new(); l1.layer = 2; add_child(l1)
	ripple = ColorRect.new()
	ripple.material = ShaderMaterial.new()
	ripple.material.shader = sh_ripple
	ripple.mouse_filter = Control.MOUSE_FILTER_IGNORE
	ripple.visible = false
	l1.add_child(ripple)
	var l2 := CanvasLayer.new(); l2.layer = 3; add_child(l2)
	paper = ColorRect.new()
	paper.material = ShaderMaterial.new()
	paper.material.shader = load("res://shaders/paper.gdshader")
	paper.material.set_shader_parameter("noise_tex", noise)
	paper.mouse_filter = Control.MOUSE_FILTER_IGNORE
	l2.add_child(paper)
	var l3 := CanvasLayer.new(); l3.layer = 4; add_child(l3)
	ui = Control.new(); ui.mouse_filter = Control.MOUSE_FILTER_IGNORE
	l3.add_child(ui)
	for b in [["Lazy Jab", _on_jab], ["Monsoon Reap", _on_monsoon], ["Reset", _on_reset]]:
		var btn := Button.new()
		btn.text = b[0]
		btn.add_theme_font_override("font", font)
		btn.add_theme_font_size_override("font_size", 22)
		btn.add_theme_color_override("font_color", Color("3b2614"))
		btn.add_theme_color_override("font_hover_color", Color("6d3a10"))
		btn.add_theme_color_override("font_pressed_color", Color("6d3a10"))
		for state in ["normal", "hover", "pressed", "focus", "disabled"]:
			var st := StyleBoxTexture.new()
			st.texture = load("res://assets/button.webp")
			st.set_texture_margin_all(28)
			st.modulate_color = Color(1.1, 1.05, 0.95) if state == "hover" else Color.WHITE
			btn.add_theme_stylebox_override(state, st)
		btn.custom_minimum_size = Vector2(210, 64)
		btn.pressed.connect(b[1])
		ui.add_child(btn)
		buttons.append(btn)
	_pick(enemies[0])

func _layout() -> void:
	var vs := get_viewport_rect().size
	var tall := vs.y > vs.x
	bg.texture = load("res://assets/meadow-portrait.webp" if tall else "res://assets/meadow-landscape.webp")
	bg.size = vs
	rain.size = vs
	ripple.size = vs
	paper.size = vs
	petals.position = Vector2(-vs.x * 0.1, -40)
	petals.emission_rect_extents = Vector2(vs.x * 0.2, vs.y * 0.45)
	ripple.material.set_shader_parameter("aspect", vs.x / vs.y)
	var gap := 34.0
	var s := minf(vs.x / (3.0 * FQPreviewCard.W + 4.0 * gap), vs.y * 0.3 / FQPreviewCard.H)
	s = minf(s, 2.1 if tall else 1.35)   # (a phone: the view is tall and narrow, so cards can grow)
	k = s
	var rows := [[enemies, vs.y * (0.26 if not tall else 0.25)], [allies, vs.y * (0.62 if not tall else 0.58)]]
	for row in rows:
		var list: Array = row[0]
		for i in list.size():
			var c: FQPreviewCard = list[i]
			c.scale = Vector2.ONE * s
			var cx := vs.x / 2.0 + (i - 1) * (FQPreviewCard.W * s + gap)
			c.position = Vector2(cx, row[1]) - c.size / 2.0
			c.home = c.position
	var bs := 1.0 if not tall else s * 1.15   # buttons grow with the cards on a phone
	var step := 228.0 * bs
	for i in buttons.size():
		var b: Button = buttons[i]
		b.scale = Vector2.ONE * bs
		b.position = Vector2(vs.x / 2.0 + (i - 1.5) * step + 9.0 * bs, vs.y * (0.86 if not tall else 0.8))

func center_of(c: FQPreviewCard) -> Vector2:
	return c.home + c.size / 2.0

func _pick(c: FQPreviewCard) -> void:
	if not c.alive(): return
	for e in enemies: e.ring.visible = false
	c.ring.visible = true
	target = c

func _first_alive() -> FQPreviewCard:
	for e in enemies:
		if e.alive(): return e
	return null

# ---- the attacks ----

func _on_jab() -> void:
	if busy: return
	if target == null or not target.alive(): target = _first_alive()
	if target == null: return
	_pick(target)
	busy = true
	await jab(allies[0], target)
	busy = false

func _on_monsoon() -> void:
	if busy or _first_alive() == null: return
	busy = true
	await monsoon(allies[0])
	busy = false

func _on_reset() -> void:
	if busy: return
	for e in enemies: e.revive()
	_pick(enemies[0])

func jab(from: FQPreviewCard, to: FQPreviewCard) -> void:
	var a := center_of(from)
	var b := center_of(to)
	var dir := (b - a).normalized()
	var lunge := create_tween()
	lunge.tween_property(from, "position", from.home + dir * 70.0 * k, 0.13).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)
	lunge.tween_property(from, "position", from.home, 0.4).set_trans(Tween.TRANS_CUBIC).set_ease(Tween.EASE_OUT)
	await get_tree().create_timer(0.1).timeout
	stroke(b, -0.45 + randf() * 0.2, 1.0)
	await get_tree().create_timer(0.09).timeout
	_impact(to, b, dir, randi_range(380, 460), 1.0)
	await get_tree().create_timer(0.5).timeout

func monsoon(from: FQPreviewCard) -> void:
	var vs := get_viewport_rect().size
	var rise := create_tween().set_parallel()
	rise.tween_property(from, "position", from.home + Vector2(0, -26), 0.5).set_trans(Tween.TRANS_SINE)
	rise.tween_property(from, "modulate", Color(1.15, 1.2, 1.3), 0.5)
	create_tween().tween_method(func(v): rain.material.set_shader_parameter("amount", v), 0.0, 1.0, 0.6)
	await get_tree().create_timer(0.75).timeout
	# the wave, over the enemy row
	var top := INF
	var bottom := -INF
	for e in enemies:
		top = minf(top, e.home.y); bottom = maxf(bottom, e.home.y + e.size.y * e.scale.y)
	var wave := ColorRect.new()
	wave.mouse_filter = Control.MOUSE_FILTER_IGNORE
	wave.position = Vector2(-80, top - 120)
	wave.size = Vector2(vs.x + 160, bottom - top + 170)
	var m := ShaderMaterial.new()
	m.shader = sh_wave
	m.set_shader_parameter("noise_tex", noise)
	wave.material = m
	fx.add_child(wave)
	var dur := 1.4
	create_tween().tween_method(func(v): m.set_shader_parameter("progress", v), 0.0, 1.0, dur)
	var hits := []
	for e in enemies:
		if not e.alive(): continue
		var frac: float = (center_of(e).x - wave.position.x) / wave.size.x
		hits.append([(frac + 0.25) / 1.5 * dur + 0.05, e])
	hits.sort_custom(func(x, y): return x[0] < y[0])
	var t0 := 0.0
	for h in hits:
		await get_tree().create_timer(h[0] - t0).timeout
		t0 = h[0]
		_impact(h[1], center_of(h[1]), Vector2(1, -0.2), randi_range(700, 800), 1.4)
	await get_tree().create_timer(maxf(0.1, dur - t0)).timeout
	var drain := create_tween()
	drain.tween_method(func(v): m.set_shader_parameter("fade", v), 0.0, 1.0, 0.7)
	drain.tween_callback(wave.queue_free)
	create_tween().tween_method(func(v): rain.material.set_shader_parameter("amount", v), 1.0, 0.0, 0.9)
	var back := create_tween().set_parallel()
	back.tween_property(from, "position", from.home, 0.5).set_trans(Tween.TRANS_SINE)
	back.tween_property(from, "modulate", Color.WHITE, 0.5)
	await get_tree().create_timer(0.8).timeout

func _impact(to: FQPreviewCard, at: Vector2, dir: Vector2, dmg: int, power: float) -> void:
	to.take_hit(dir, power)
	bloom(at, power)
	splash(at, dir, int(34 * power), power)
	ripple_at(at, 0.03 * power)
	shake(9.0 * power)
	number(at, dmg)
	to.set_hp(to.hp - dmg)
	if not to.alive():
		to.fall()
		if target == to:
			var nxt := _first_alive()
			if nxt: _pick(nxt)

# ---- the painted pieces ----

func stroke(at: Vector2, angle: float, power: float) -> void:
	var r := ColorRect.new()
	r.mouse_filter = Control.MOUSE_FILTER_IGNORE
	r.size = Vector2(380, 190) * power * k
	r.pivot_offset = r.size / 2.0
	r.position = at - r.size / 2.0
	r.rotation = angle
	var m := ShaderMaterial.new()
	m.shader = sh_stroke
	m.set_shader_parameter("noise_tex", noise)
	r.material = m
	fx.add_child(r)
	var t := create_tween()
	t.tween_method(func(v): m.set_shader_parameter("progress", v), 0.0, 1.2, 0.15).set_ease(Tween.EASE_OUT)
	t.tween_interval(0.12)
	t.tween_method(func(v): m.set_shader_parameter("dry", v), 0.0, 1.0, 0.55).set_ease(Tween.EASE_IN)
	t.tween_callback(r.queue_free)

# a blot of paint blooming where the hit lands
func bloom(at: Vector2, power: float) -> void:
	var s := Sprite2D.new()
	s.texture = blob
	s.position = at
	s.modulate = Color(0.55, 0.85, 1.0, 0.85)
	s.scale = Vector2.ONE * 0.4 * k
	s.rotation = randf() * TAU
	fx.add_child(s)
	var t := create_tween().set_parallel()
	t.tween_property(s, "scale", Vector2.ONE * 2.6 * power * k, 0.3).set_trans(Tween.TRANS_EXPO).set_ease(Tween.EASE_OUT)
	t.tween_property(s, "modulate:a", 0.0, 0.5).set_delay(0.08)
	t.chain().tween_callback(s.queue_free)

func splash(at: Vector2, dir: Vector2, n: int, power: float) -> void:
	var p := CPUParticles2D.new()
	p.texture = blob
	p.position = at
	p.one_shot = true
	p.explosiveness = 0.95
	p.amount = n
	p.lifetime = 1.0
	p.direction = Vector2(dir.x * 0.6, -1.0).normalized()
	p.spread = 70.0
	p.initial_velocity_min = 240.0 * power * k; p.initial_velocity_max = 640.0 * power * k
	p.gravity = Vector2(0, 1300 * k)
	p.damping_min = 20.0; p.damping_max = 60.0
	p.angular_velocity_min = -200.0; p.angular_velocity_max = 200.0
	p.scale_amount_min = 0.1 * k; p.scale_amount_max = 0.42 * k
	var sc := Curve.new()
	sc.add_point(Vector2(0, 1)); sc.add_point(Vector2(1, 0.2))
	p.scale_amount_curve = sc
	var g := Gradient.new()
	g.set_color(0, Color(0.9, 0.98, 1.0, 1.0)); g.set_color(1, Color(0.12, 0.38, 0.8, 0.0))
	g.add_point(0.35, Color(0.4, 0.75, 1.0, 1.0))
	p.color_ramp = g
	p.emitting = true
	fx.add_child(p)
	get_tree().create_timer(1.6).timeout.connect(p.queue_free)

func ripple_at(at: Vector2, strength: float) -> void:
	var vs := get_viewport_rect().size
	var m: ShaderMaterial = ripple.material
	m.set_shader_parameter("center", (at + world.position) / vs)
	ripple.visible = true
	var t := create_tween().set_parallel()
	t.tween_method(func(v): m.set_shader_parameter("radius", v), 0.02, 0.55, 0.7).set_ease(Tween.EASE_OUT)
	t.tween_method(func(v): m.set_shader_parameter("strength", v), strength, 0.0, 0.7)
	t.chain().tween_callback(func(): ripple.visible = false)

func shake(amount: float) -> void:
	var t := create_tween()
	for i in 6:
		var k := amount * (1.0 - i / 6.0)
		t.tween_property(world, "position", Vector2(randf_range(-k, k), randf_range(-k, k)), 0.035)
	t.tween_property(world, "position", Vector2.ZERO, 0.06)

func number(at: Vector2, dmg: int) -> void:
	var l := Label.new()
	l.text = str(dmg)
	l.add_theme_font_override("font", font)
	l.add_theme_font_size_override("font_size", 54)
	l.add_theme_color_override("font_color", Color(0.93, 0.98, 1.0))
	l.add_theme_color_override("font_outline_color", Color("0e2d55"))
	l.add_theme_constant_override("outline_size", 14)
	l.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	l.size = Vector2(200, 70)
	l.pivot_offset = l.size / 2.0
	l.position = at - l.size / 2.0 + Vector2(randf_range(-20, 20), -30)
	l.scale = Vector2.ONE * 0.3 * k
	l.rotation = randf_range(-0.12, 0.12)
	fx.add_child(l)
	var t := create_tween()
	t.tween_property(l, "scale", Vector2.ONE * 1.25 * k, 0.12).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)
	t.tween_property(l, "scale", Vector2.ONE * k, 0.12)
	t.parallel().tween_property(l, "position:y", l.position.y - 70 * k, 0.9).set_ease(Tween.EASE_OUT)
	t.tween_property(l, "modulate:a", 0.0, 0.3)
	t.tween_callback(l.queue_free)

# ---- screenshots for checking (godot --path . -- --shots --out=/some/dir) ----

func _shots() -> void:
	var out := "/tmp"
	for a in OS.get_cmdline_user_args():
		if a.begins_with("--out="): out = a.substr(6)
	var snap := func(n: String): get_viewport().get_texture().get_image().save_png("%s/%s.png" % [out, n])
	await get_tree().create_timer(1.2).timeout
	snap.call("0-idle")
	busy = true
	jab(allies[0], enemies[0])
	await get_tree().create_timer(0.2).timeout
	snap.call("1-jab-slash")
	await get_tree().create_timer(0.08).timeout
	snap.call("2-jab-impact")
	await get_tree().create_timer(0.25).timeout
	snap.call("3-jab-after")
	await get_tree().create_timer(1.0).timeout
	monsoon(allies[0])
	await get_tree().create_timer(0.7).timeout
	snap.call("4-monsoon-rain")
	await get_tree().create_timer(0.55).timeout
	snap.call("5-monsoon-wave")
	await get_tree().create_timer(0.4).timeout
	snap.call("6-monsoon-wave2")
	await get_tree().create_timer(0.5).timeout
	snap.call("7-monsoon-end")
	await get_tree().create_timer(1.6).timeout
	snap.call("8-after")
	jab(allies[0], enemies[2])
	await get_tree().create_timer(0.75).timeout
	snap.call("9-dissolve")
	await get_tree().create_timer(0.5).timeout
	snap.call("10-dissolve2")
	get_tree().quit()
