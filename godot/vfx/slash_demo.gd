## VFX prototype and reference for the APPROVED style (docs/VFX_STYLE.md): DRLa's Monsoon Reap, looping. Look "M" (Luminous
## Fantasy, a mix of F and C) is the approved style and the default (night and desert side by side). The two it was mixed from stay for comparison:
##   F. Hybrid: painterly gouache body (hard brush-edged tone bands, opaque), a subtle glow, painted spray.
##   C. Full glow (the style sheet's "Luminous Fantasy" as drawn): translucent smooth water, a bright inner rim, strong bloom, sparkles.
## Each is a few stroke layers (slash.gdshader along a crescent, slash_glow.gdshader for light) plus particles:
## spray off the travelling front, a splash where the brush lands, slivers as it breaks up, twinkles (Luminous).
##
## Run: godot --path godot res://vfx/slash_demo.tscn  (Space replays, B switches the background)
## Options after --: --looks=F,C (two of F, C, M) --bgs=,desert (a stage per panel, empty = night)
## Frames: -- --frames=<dir> [--every=3] [--bg=desert]   (saves PNGs at 60 fps steps, then quits;
##         run with --fixed-fps 60 so particles step the same way every time)
extends Control

const Kit := preload("res://vfx/brush_kit.gd")
const SLASH := preload("res://vfx/slash.gdshader")
const GLOW := preload("res://vfx/slash_glow.gdshader")

const LOOP := 2.2
const PANEL := Vector2(800, 900)

## The two looks. Arc geometry is shared; colours, opacity and light differ.
const LOOKS := {
	"F": {
		"title": "F. Hybrid",
		"sub": "Painterly base with a subtle glow",
		"tones": ["1f3566", "2f73b5", "4f93c8", "a9d3e6", "e3f1f2"],
		"opacity": 1.0, "soft": 0.0, "edge": 0.0,
		"glow": "5aa2ff", "glow_strength": 0.32, "glow_spread": 1.7,
		"additive_spray": false, "stars": 0,
	},
	"C": {
		"title": "C. Full glow",
		"sub": "Soft glow, translucent water, light bloom",
		"tones": ["1b1d66", "2a4cc0", "4f8cf0", "8fd8ff", "eafcff"],
		"opacity": 0.45, "soft": 1.0, "edge": 1.0,
		"glow": "3a7dff", "glow_strength": 0.55, "glow_spread": 2.4,
		"additive_spray": true, "stars": 26,
	},
	# Luminous Fantasy, the approved style (a mix of F and C): F's opaque painted body and strong darks, with water moving inside it, softened band
	# borders, a visible (not washing) glow and a faint rim, real-looking droplets and a few twinkles.
	"M": {
		"title": "Luminous Fantasy",
		"sub": "Painted water that moves, with a soft glow",
		"tones": ["1d3164", "2c6cc0", "4a92d8", "a3d8f0", "eaf7f8"],
		"opacity": 0.94, "soft": 0.45, "edge": 0.3, "flow": 1.0,
		"glow": "4a8fff", "glow_strength": 0.62, "glow_spread": 2.2, "cover": 0.45,
		"additive_spray": false, "stars": 9, "water": true,
	},
}

## Stroke layers (an ellipse ASPECT times wider than tall, swept up from the ground, over the top and away to the left):
## [radius, width, theta_start (deg), sweep (deg), curl, delay, travel time, tone shift, seed]
const LAYERS := [
	[215.0, 125.0, 92.0, 255.0, 0.22, 0.00, 0.36, 0.0, 3],     # the wave
	[292.0, 30.0, 8.0, 178.0, 0.22, 0.07, 0.34, -0.12, 5],     # a long thin streak riding over it
	[140.0, 26.0, 45.0, 150.0, 0.2, 0.10, 0.30, -0.2, 8],      # an inner streak
	[236.0, 40.0, 80.0, 115.0, 0.08, 0.02, 0.24, 0.28, 11],    # the dark underside on the right
]
const CENTER := Vector2(410, 470)
const ASPECT := 1.22

var t := 0.0
var opts := {}
var looks := []   # per panel: { layers: [ {mat, glow, spec} ], spray, splash, slivers, stars, key }
var bg_art: TextureRect
var frame := 0


func _ready() -> void:
	for a in OS.get_cmdline_user_args():
		var kv := a.trim_prefix("--").split("=", true, 1)
		opts[kv[0]] = kv[1] if kv.size() > 1 else "1"
	get_tree().root.content_scale_size = Vector2i(1600, 900)
	set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	var bg := ColorRect.new()
	bg.color = Color("1b1c2a")
	bg.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	add_child(bg)
	bg_art = TextureRect.new()
	bg_art.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	bg_art.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	bg_art.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_COVERED
	bg_art.modulate = Color(0.8, 0.8, 0.8)
	add_child(bg_art)
	_set_bg(opts.get("bg", ""))
	var keys: Array = Array(opts.get("looks", "M,M").split(","))   # M = the approved style
	var bgs: Array = Array(opts.get("bgs", ",desert").split(","))
	for i in keys.size():
		looks.append(_build(keys[i], Vector2(i * PANEL.x, 0), bgs[i] if i < bgs.size() else ""))
	_restart()


func _set_bg(name: String) -> void:
	var path := "res://assets/stages/%s-landscape.webp" % name
	bg_art.texture = load(path) if name != "" and ResourceLoader.exists(path) else null


func _unhandled_input(e: InputEvent) -> void:
	if e is InputEventKey and e.pressed:
		if e.keycode == KEY_SPACE:
			_restart()
		elif e.keycode == KEY_B:
			_set_bg("" if bg_art.texture != null else "desert")


func _build(key: String, origin: Vector2, stage := "") -> Dictionary:
	var L: Dictionary = LOOKS[key]
	var water: bool = L.get("water", false)
	var panel := Control.new()
	panel.position = origin
	panel.size = PANEL
	panel.clip_contents = true
	panel.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(panel)
	var path := "res://assets/stages/%s-landscape.webp" % stage
	if stage != "" and ResourceLoader.exists(path):
		var art := TextureRect.new()
		art.texture = load(path)
		art.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
		art.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_COVERED
		art.size = Vector2(1600, 900)
		art.position = -origin
		art.modulate = Color(0.8, 0.8, 0.8)
		panel.add_child(art)
	var out := { "key": key, "layers": [], "panel": panel }
	var tones: Array = L.tones.map(func(h): return Color(h))
	# ground: a dark pool under the base, lit blue in the Luminous look
	var ground := _Ground.new()
	ground.glow = key == "C"
	ground.at = CENTER + Vector2(-60, 250)
	panel.add_child(ground)
	out.ground = ground
	for spec in LAYERS:
		var glow := ColorRect.new()
		glow.size = PANEL
		glow.mouse_filter = Control.MOUSE_FILTER_IGNORE
		var gm := ShaderMaterial.new()
		gm.shader = GLOW
		gm.set_shader_parameter("glow_color", Color(L.glow))
		gm.set_shader_parameter("strength", L.glow_strength * (1.0 if spec[1] > 50 else 0.6))
		gm.set_shader_parameter("spread", L.glow_spread)
		gm.set_shader_parameter("cover", L.get("cover", 0.0))
		glow.material = gm
		var body := ColorRect.new()
		body.size = PANEL
		body.mouse_filter = Control.MOUSE_FILTER_IGNORE
		var m := ShaderMaterial.new()
		m.shader = SLASH
		m.set_shader_parameter("stroke_tex", Kit.stroke(spec[8]))
		for n in 5:
			m.set_shader_parameter(["c_deep", "c_body", "c_mid", "c_crest", "c_foam"][n], tones[n])
		m.set_shader_parameter("opacity", L.opacity)
		m.set_shader_parameter("soft", L.soft)
		m.set_shader_parameter("edge_line", L.edge if spec[1] > 50 else L.edge * 0.6)
		m.set_shader_parameter("tone_shift", spec[7])
		m.set_shader_parameter("flow", L.get("flow", 0.0))
		m.set_shader_parameter("noise_tex", Kit.water_noise())
		body.material = m
		for mat in [m, gm]:
			mat.set_shader_parameter("rect_size", PANEL)
			mat.set_shader_parameter("center", CENTER)
			mat.set_shader_parameter("radius", spec[0])
			mat.set_shader_parameter("width", spec[1])
			mat.set_shader_parameter("theta_start", deg_to_rad(spec[2]))
			mat.set_shader_parameter("sweep", deg_to_rad(spec[3]))
			mat.set_shader_parameter("curl", spec[4])
			mat.set_shader_parameter("aspect", ASPECT)
		out.layers.append({ "mat": m, "glow": gm, "spec": spec, "body": body, "glow_rect": glow })
	# F: the paint sits on its light. C: the light washes over the paint.
	var order: Array = ["body", "glow_rect"] if key == "C" else ["glow_rect", "body"]
	for which in order:
		for l in out.layers:
			panel.add_child(l[which])
	var add_mat := CanvasItemMaterial.new()
	add_mat.blend_mode = CanvasItemMaterial.BLEND_MODE_ADD
	out.spray = _particles(Kit.drop(), 70, 0.75, 11)
	out.spray.initial_velocity_min = 180
	out.spray.initial_velocity_max = 520
	out.spray.spread = 28
	out.spray.scale_amount_min = 0.25
	out.spray.scale_amount_max = 0.6
	out.spray.particle_flag_align_y = true
	out.spray.angle_min = 0
	out.spray.angle_max = 0
	out.splash = _particles(Kit.drop(Kit.FOAM, Kit.CREST), 40, 0.7, 4)
	out.splash.particle_flag_align_y = true
	out.splash.angle_min = 0
	out.splash.angle_max = 0
	out.splash.one_shot = true
	out.splash.explosiveness = 0.85
	out.splash.direction = Vector2(0.3, -1)
	out.splash.spread = 75
	out.splash.gravity = Vector2(0, 1400)
	out.splash.initial_velocity_min = 160
	out.splash.initial_velocity_max = 420
	out.splash.scale_amount_min = 0.3
	out.splash.scale_amount_max = 0.8
	out.splash.emission_shape = CPUParticles2D.EMISSION_SHAPE_RECTANGLE
	out.splash.emission_rect_extents = Vector2(60, 6)
	out.slivers = _particles(Kit.sliver(), 34, 0.6, 21)
	out.slivers.particle_flag_align_y = true
	out.slivers.emission_shape = CPUParticles2D.EMISSION_SHAPE_POINTS
	out.slivers.gravity = Vector2(0, 500)
	out.slivers.initial_velocity_min = 90
	out.slivers.initial_velocity_max = 260
	out.slivers.spread = 10
	out.slivers.scale_amount_min = 0.3
	out.slivers.scale_amount_max = 0.6
	var pts := PackedVector2Array()
	var nrm := PackedVector2Array()
	var spec0: Array = LAYERS[0]
	for k in 40:
		var u := 0.15 + 0.8 * k / 39.0
		var th := deg_to_rad(spec0[2]) - u * deg_to_rad(spec0[3])
		var rm: float = spec0[0] * (1.0 - spec0[4] * u)
		pts.append(CENTER + Vector2(cos(th) * ASPECT, sin(th)) * rm)
		nrm.append(Vector2(-sin(th), cos(th)) * -1.0)   # along the stroke, the way it travelled
	out.slivers.emission_points = pts
	out.slivers.emission_normals = nrm
	out.slivers.direction = Vector2(1, 0)
	if water:
		_watery(out.spray, 150, 0.09, 0.34)
		out.spray.initial_velocity_min = 200
		out.spray.initial_velocity_max = 650
		out.spray.spread = 32
		_watery(out.splash, 60, 0.1, 0.4)
		out.slivers.amount = 16
		# the breaking wave sheds droplets that fall away
		out.shed = _particles(Kit.droplet(), 90, 0.8, 51)
		_watery(out.shed, 80, 0.07, 0.24)
		out.shed.emission_shape = CPUParticles2D.EMISSION_SHAPE_POINTS
		out.shed.emission_points = pts
		out.shed.emission_normals = nrm
		out.shed.direction = Vector2(1, 0)
		out.shed.spread = 40
		out.shed.initial_velocity_min = 40
		out.shed.initial_velocity_max = 200
		panel.add_child(out.shed)
		# mist: a few large faint puffs where the water lands
		out.mist = _particles(Kit.droplet(), 7, 0.6, 61)
		out.mist.one_shot = true
		out.mist.explosiveness = 0.9
		out.mist.direction = Vector2(0.2, -1)
		out.mist.spread = 80
		out.mist.gravity = Vector2(0, -40)
		out.mist.initial_velocity_min = 30
		out.mist.initial_velocity_max = 110
		out.mist.damping_min = 30
		out.mist.damping_max = 60
		out.mist.scale_amount_min = 0.6
		out.mist.scale_amount_max = 1.2
		out.mist.color = Color(0.7, 0.88, 1.0, 0.14)
		var grow := Curve.new()
		grow.add_point(Vector2(0, 0.5))
		grow.add_point(Vector2(1, 1))
		out.mist.scale_amount_curve = grow
		out.mist.emission_shape = CPUParticles2D.EMISSION_SHAPE_RECTANGLE
		out.mist.emission_rect_extents = Vector2(70, 10)
		panel.add_child(out.mist)
	for p in [out.spray, out.splash, out.slivers]:
		panel.add_child(p)
		if L.additive_spray:
			p.material = add_mat
			p.modulate = Color(0.85, 0.95, 1.2)
	if L.stars > 0:
		out.stars = _particles(Kit.star(), L.stars, 0.9, 31)
		if water:
			out.stars.lifetime = 0.6
		out.stars.material = add_mat
		out.stars.emission_shape = CPUParticles2D.EMISSION_SHAPE_POINTS
		out.stars.emission_points = pts
		out.stars.gravity = Vector2(0, -30)
		out.stars.initial_velocity_min = 10
		out.stars.initial_velocity_max = 60
		out.stars.spread = 180
		out.stars.scale_amount_min = 0.15
		out.stars.scale_amount_max = 0.5
		out.stars.color = Color("bfe6ff")
		var twinkle := Curve.new()
		twinkle.add_point(Vector2(0, 0))
		twinkle.add_point(Vector2(0.25, 1))
		twinkle.add_point(Vector2(1, 0))
		out.stars.scale_amount_curve = twinkle
		out.stars.angle_min = 0
		out.stars.angle_max = 45
		panel.add_child(out.stars)
		out.motes = _particles(Kit.dot(), 14 if water else 40, 1.0, 41)
		out.motes.material = add_mat
		out.motes.emission_shape = CPUParticles2D.EMISSION_SHAPE_POINTS
		out.motes.emission_points = pts
		out.motes.gravity = Vector2(0, -40)
		out.motes.initial_velocity_min = 20
		out.motes.initial_velocity_max = 90
		out.motes.spread = 180
		out.motes.scale_amount_min = 0.12
		out.motes.scale_amount_max = 0.35
		out.motes.color = Color("4f9dff")
		panel.add_child(out.motes)
	# labels, as on the reference sheet
	var title := Label.new()
	title.text = L.title
	title.position = Vector2(44, 36)
	title.add_theme_font_override("font", load("res://assets/AlegreyaSC-800.woff2"))
	title.add_theme_font_size_override("font_size", 34)
	title.add_theme_color_override("font_color", Color("f1dfb8"))
	panel.add_child(title)
	var sub := Label.new()
	sub.text = L.sub + "  ·  DRLa: Monsoon Reap (prototype)"
	sub.position = Vector2(46, 84)
	sub.add_theme_font_size_override("font_size", 17)
	sub.add_theme_color_override("font_color", Color("c9b591"))
	panel.add_child(sub)
	return out


func _particles(tex: Texture2D, amount: int, life: float, seed: int) -> CPUParticles2D:
	var p := CPUParticles2D.new()
	p.texture = tex
	p.amount = amount
	p.lifetime = life
	p.emitting = false
	p.local_coords = false
	p.randomness = 0.5
	p.lifetime_randomness = 0.4
	p.gravity = Vector2(0, 1100)
	p.use_fixed_seed = true
	p.seed = seed
	var shrink := Curve.new()   # break up: shrink away, never just fade
	shrink.add_point(Vector2(0, 1))
	shrink.add_point(Vector2(0.6, 0.8))
	shrink.add_point(Vector2(1, 0))
	p.scale_amount_curve = shrink
	p.angle_min = -180
	p.angle_max = 180
	return p


## Real-looking water drops (as in the first Godot preview): soft ragged blots, many and small, slowed by the
## air, foam white when they leave and deepening to blue as they fly, then thinning out.
func _watery(p: CPUParticles2D, amount: int, smin: float, smax: float) -> void:
	p.texture = Kit.droplet()
	p.amount = amount
	p.particle_flag_align_y = false
	p.scale_amount_min = smin
	p.scale_amount_max = smax
	p.damping_min = 20
	p.damping_max = 60
	p.angular_velocity_min = -200
	p.angular_velocity_max = 200
	p.lifetime = 0.9
	var sc := Curve.new()
	sc.add_point(Vector2(0, 1))
	sc.add_point(Vector2(1, 0.25))
	p.scale_amount_curve = sc
	var g := Gradient.new()
	g.set_color(0, Color("f2fbff"))
	g.add_point(0.25, Color("9fd6f4"))
	g.add_point(0.7, Color("3f86d0"))
	g.set_color(1, Color(0.17, 0.42, 0.8, 0.0))
	p.color_ramp = g


func _restart() -> void:
	t = 0.0
	for o in looks:
		for k in ["spray", "splash", "slivers", "stars", "motes", "shed", "mist"]:
			if o.has(k):
				o[k].restart()
				o[k].emitting = false


func _process(delta: float) -> void:
	t += delta
	if t > LOOP:
		_restart()
	for o in looks:
		_pose(o)
	if opts.has("frames"):
		_capture()


## Where everything is at time t.
func _pose(o: Dictionary) -> void:
	for l in o.layers:
		var s: Array = l.spec
		var k := clampf((t - 0.05 - s[5]) / s[6], 0.0, 1.0)
		var head := 1.0 - pow(1.0 - k, 3.0)   # fast out, easing into the peak
		var erode := clampf((t - 0.55 - s[5] * 0.5) / 0.75, 0.0, 1.0)
		for m in [l.mat, l.glow]:
			m.set_shader_parameter("head", head if t > 0.05 + s[5] else 0.0)
			m.set_shader_parameter("erode", erode)
	# spray rides on the travelling front of the wave, flung outward
	var s0: Array = LAYERS[0]
	var k0 := clampf((t - 0.05) / s0[6], 0.0, 1.0)
	var head0 := 1.0 - pow(1.0 - k0, 3.0)
	var th := deg_to_rad(s0[2]) - head0 * deg_to_rad(s0[3])
	var rm: float = s0[0] * (1.0 - s0[4] * head0)
	var out_dir := Vector2(cos(th), sin(th))
	o.spray.position = CENTER + Vector2(out_dir.x * ASPECT, out_dir.y) * (rm + 20.0)
	o.spray.direction = (out_dir + Vector2(-sin(th), cos(th)) * -0.6).normalized()
	o.spray.emitting = t > 0.08 and t < 0.05 + s0[6] * 0.9
	if t > 0.06 and not o.splash.emitting and t < 0.2:
		o.splash.position = CENTER + Vector2(cos(deg_to_rad(s0[2])) * ASPECT, sin(deg_to_rad(s0[2]))) * s0[0] + Vector2(0, 10)
		o.splash.emitting = true
	o.slivers.emitting = t > 0.62 and t < 1.15
	if o.has("shed"):
		o.shed.emitting = t > 0.58 and t < 1.1
		if t > 0.06 and not o.mist.emitting and t < 0.2:
			o.mist.position = o.splash.position
			o.mist.emitting = true
	# the pool under the wave is there only while the water is
	o.ground.modulate.a = clampf(t / 0.15, 0.0, 1.0) * (1.0 - clampf((t - 0.7) / 0.6, 0.0, 1.0))
	if o.has("stars"):
		o.stars.emitting = t > 0.18 and t < 1.0
		o.motes.emitting = t > 0.12 and t < 1.2


func _capture() -> void:
	frame += 1
	var every := int(opts.get("every", "3"))
	if frame % every == 0:
		await RenderingServer.frame_post_draw
		var dir: String = opts.frames
		DirAccess.make_dir_recursive_absolute(dir)
		get_viewport().get_texture().get_image().save_png("%s/f%03d.png" % [dir, frame])
	if frame >= int(LOOP * 60) - 6:
		get_tree().quit()


## A dark pool of ground under the base of the wave (lit blue in the Luminous look).
class _Ground extends Node2D:
	var glow := false
	var at := Vector2.ZERO

	func _draw() -> void:
		for i in 24:
			var k := 1.0 - i / 24.0
			var c := Color(0.04, 0.05, 0.1, 0.035) if not glow else Color(0.2, 0.45, 1.0, 0.018)
			draw_set_transform(at, 0, Vector2(1.0, 0.14))
			draw_circle(Vector2.ZERO, 300.0 * k, c)
