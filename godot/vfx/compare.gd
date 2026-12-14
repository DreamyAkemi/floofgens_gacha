extends "res://vfx/slash_demo.gd"

const CURRENT = preload("res://vfx/current.gdshader")

func _build(key: String, origin: Vector2, stage := "") -> Dictionary:
	var o := super._build("M", origin, stage)
	var alt := origin.x > 0
	for child in o.panel.get_children():
		if child is TextureRect:
			child.position = Vector2(-660,0)
		if child is Label:
			child.add_theme_color_override("font_color", Color("382019"))
			if child.position.y < 60:
				child.text = "Astra   /   Water study" if alt else "Opus   /   Original"
			else:
				child.text = "DRLa    /    Monsoon Reap    /    Luminous Fantasy"
	if not alt:
		return o
	for l in o.layers:
		l.mat.shader = CURRENT
	for p in [o.splash,o.spray,o.shed]:
		p.scale_amount_max *= 0.53
		p.scale_amount_min *= 0.58
		p.lifetime = 0.61
		p.fixed_fps = 60
	o.splash.direction = Vector2(0.64,-1)
	o.splash.spread = 47
	o.splash.emission_rect_extents = Vector2(24,5)
	o.splash.initial_velocity_max = 555
	o.spray.amount = 215
	o.slivers.amount = 5
	o.shed.amount = 136
	o.shed.emission_shape = CPUParticles2D.EMISSION_SHAPE_DIRECTED_POINTS
	o.shed.gravity = Vector2(0,480)
	o.stream = Stream.new()
	o.panel.add_child(o.stream)
	return o

func _pose(o: Dictionary) -> void:
	super._pose(o)
	if o.has("stream"):
		o.stream.time = t
		o.stream.queue_redraw()

# Short water filaments stretch with velocity, curl under gravity and pinch into beads.
class Stream extends Node2D:
	var time := 0.0
	var drops := []
	var blot := Kit.droplet()
	func _init():
		var rng := RandomNumberGenerator.new()
		rng.seed = 721
		for i in 156:
			var start: float
			var pos: Vector2
			var velocity: Vector2
			var size := rng.randf_range(1.6,5.1)
			if i < 29:
				start = rng.randf_range(0.065,0.145)
				pos = Vector2(401+rng.randf_range(-24,24),692)
				velocity = Vector2(rng.randf_range(-430,490),rng.randf_range(-590,-210))
			else:
				var u := rng.randf_range(0.06,0.97)
				var th := deg_to_rad(92-255*u)
				var outward := Vector2(1.22*cos(th),sin(th))
				var tangent := Vector2(1.22*sin(th),-cos(th))
				var width := pow(sin(PI*pow(u,0.72)),0.75)
				var side := rng.randf_range(-1,1)
				if i < 77:
					start = 0.05+0.36*(1-pow(1-u,1.0/3))
					side = signf(side)
				else:
					start = 0.57+0.25*u+rng.randf_range(0,0.26)
				pos = CENTER+outward*(215*(1-0.22*u)+side*49*width)
				velocity = tangent*rng.randf_range(110,355)+outward*side*rng.randf_range(40,240)
			drops.append([start,pos,velocity,size,rng.randf_range(0.26,0.54),rng.randf_range(0.035,0.105)])

	func _draw():
		for drop in drops:
			var age: float = time-drop[0]
			var life: float = age/drop[4]
			if life <= 0 or life >= 1: continue
			var vel: Vector2 = drop[2]
			var radius: float = drop[3]*(1-life*life)
			var color := Color("eaf7f8").lerp(Color("4a92d8"),smoothstep(0.08,0.8,life))
			color.a = 0.94*(1-smoothstep(0.55,1.0,life))
			for j in 15:
				var f := j/14.0
				var a := age-minf(age,drop[5]*(1-life))* (1-f)
				var at: Vector2 = drop[1]+vel*((1-exp(-2.2*a))/2.2)+Vector2(0,510*a*a)
				var r := radius*(0.27+0.73*f*f)
				var tint := color
				tint.a *= f*0.75
				draw_texture_rect(blot,Rect2(at-Vector2.ONE*r*1.5,Vector2.ONE*3*r),false,tint)
				if j == 14:
					draw_texture_rect(blot,Rect2(at-Vector2(r,r*1.3),Vector2.ONE*1.6*r),false,Color(0.93,0.99,1,color.a))

