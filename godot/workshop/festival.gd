extends Node2D

const Brush=preload("res://vfx/brush_kit.gd")
var glow:=Brush.dot()
var star:=Brush.star()
var petals: Array[Texture2D]=[
	Brush.drop(Color("fce17b"),Color("aa591b")),
	Brush.drop(Color("deed77"),Color("588340")),
	Brush.drop(Color("fff6df"),Color("f49e85"))]
var extent: Vector2
var clasp: Vector2
var small: bool
var phase:=0.0
var sky:=ShaderMaterial.new()
var gold: ShaderMaterial
var stepped:=false
var elapsed:=0.0
var wash: Sprite2D
const Leaves=preload("res://workshop/painted_leaves.gd")

var nature: Node2D

func setup(bg: TextureRect,view: Vector2,gouache:=false,use_nature:=false):
	extent=view
	small=view.x<view.y
	clasp=bg.position+bg.size*(Vector2(0.282,0.856) if small else Vector2(0.250,0.761))
	sky.shader=preload("res://workshop/sunbreak.gdshader")
	sky.set_shader_parameter("portrait",small)
	sky.set_shader_parameter("still_paint",gouache)
	bg.material=sky
	if use_nature:
		sky.set_shader_parameter("masked",true)
		sky.set_shader_parameter("vegetation",preload("res://workshop/trail_masks.gd").get_mask(small))
		nature=preload("res://ambient/nature.gd").new()
		nature.show_behind_parent=true
		add_child(nature)
		var paths:=preload("res://workshop/trail_masks.gd").paths(small)
		nature.setup(view,paths)
	if gouache:
		petals=Leaves.palette()
		wash=Sprite2D.new()
		wash.texture=Brush.stroke(11)
		wash.material=ShaderMaterial.new()
		wash.material.shader=preload("res://workshop/wind.gdshader")
		wash.show_behind_parent=true
		wash.visible=false
		add_child(wash)

func _process(delta):
	elapsed=fposmod(elapsed+delta,12.0)
	var lighting:=(floorf(elapsed*30.0)/30.0 if stepped else elapsed)/12.0
	sky.set_shader_parameter("phase",lighting)
	if gold: gold.set_shader_parameter("phase",lighting)
	var sample_time:=(floorf(elapsed*15.0)/15.0 if stepped else elapsed)/12.0
	if phase==sample_time: return
	phase=sample_time
	if nature: nature.sample_at(phase)
	if wash:
		var high:=phase>0.5
		var t:=fposmod(phase*2,1.0)/0.82
		wash.visible=t<1
		if wash.visible:
			var arc:=sin(t*TAU+(2.2 if high else 0.0))
			var x:=0.99-1.10*t+0.045*sin(t*TAU)
			var y:=(0.40 if high else 0.64)+0.085*t+0.046*arc
			wash.position=extent*Vector2(x,y)
			wash.rotation=-0.08+0.21*cos(t*TAU)
			wash.scale=Vector2((0.26+0.16*sin(t*PI))*extent.x/1024,2.1 if small else 3.2)
			wash.material.set_shader_parameter("age",t)
			wash.material.set_shader_parameter("bend",arc)
	queue_redraw()

func _spark(p: Vector2,r: float,a: float):
	var amber:=Color(1,0.71,0.18,a*0.85)
	draw_texture_rect(glow,Rect2(p-Vector2.ONE*r*2,Vector2.ONE*r*4),false,amber)
	draw_texture_rect(star,Rect2(p-Vector2.ONE*r,Vector2.ONE*r*2),false,Color(1,1,0.84,a))

func _draw():
	var k:=0.66 if small else 1.0
	var wave:=phase*TAU
	# Glancing threads of sunlight trace two short gusts across the path.
	for j in (0 if wash or nature else 2):
		var gust:=fposmod(phase+0.48*j,1.0)/0.31
		if gust>=1: continue
		for strand in 3:
			var last:=Vector2.ZERO
			for point in 34:
				var f:=point/33.0
				var u:=gust-0.18*f-0.028*strand
				var x:=0.94-1.10*u
				var y:=0.59+0.19*u+0.044*sin(10*u+0.22*strand)+0.014*strand-0.14*j
				var p:=extent*Vector2(x,y)
				if point>0:
					var a:=sin(PI*f)*sin(PI*gust)
					draw_line(last,p,Color(1,0.91,0.51,a*0.19),6*k,true)
					draw_line(last,p,Color(1,0.99,0.86,a*0.84),k*(2.5-0.6*strand),true)
				last=p
				if point==3: _spark(p,k*11,sin(PI*gust))
	var flash:=pow(maxf(0,cos(2*wave-1.6)),20)
	_spark(clasp,k*(10+25*flash),flash)
	# Rising streams start among the daisies and dissolve above the grass.
	for i in (38 if small else 86):
		var t:=fposmod(phase*(2+i%3)+i*0.618,1.0)
		var x:=fposmod(i*0.372,1.0)
		var y:=0.94-0.44*fposmod(i*0.734,1.0)
		if i%3==0:
			x*=0.29
			y=0.93
		var p:=extent*Vector2(x,y-0.19*t)
		var w:=wave*2+i
		p+=Vector2(27*sin(w)-76*t,13*cos(w))*k
		var a:=sin(t*PI)*(0.72+0.27*cos(3*w))
		var r:=k*(1.4+i%4*0.7)
		var trail:=Vector2(cos(w)*6-4,-4-sin(w)*3)*k
		draw_line(p-trail,p,Color(1,0.81,0.35,a*0.5),1.6*k,true)
		draw_texture_rect(glow,Rect2(p-Vector2.ONE*r*4,Vector2.ONE*r*8),false,Color(1,0.75,0.2,a))
		draw_circle(p,r,Color(1,1,0.78,a),true,-1,true)
		if i%4==0: _spark(p,17*k,pow(a,3))
	# Curved, tumbling leaves share a gust. Large, soft petals pass nearer the camera.
	if nature: return
	for i in (13 if small else 23):
		var t:=fposmod(phase*(1+i%2)+i*0.383,1.0)
		var w:=TAU*t+i
		var depth:=fposmod(i*0.753,1.0)
		var p:=extent*Vector2(0.76+depth*0.56-1.37*t,0.06+0.29*sin(7*i)+0.86*t)
		p+=Vector2(46*sin(2*w)+38*sin(2*wave),45*cos(w*2)+15*sin(3*w))*k
		var a:=smoothstep(0,0.14,t)*(1-smoothstep(0.83,1,t))
		var length:=k*(12+depth*24)
		var side:=0.16+0.84*absf(sin(3*w))
		var turn:=w+0.76*sin(w*3)
		if wash:
			# Short, sideways flutters with a broad face, rather than a spinning drop.
			side=0.76+0.20*sin(3*w)
			turn=0.95*sin(w*2.0)+0.30*sin(w*5)+i*1.73
			p+=Vector2(12*sin(w*4),6*cos(w*5))*k
			length*=1.24
		draw_set_transform(p,turn,Vector2(side,1))
		var rect:=Rect2(-length*0.28,-length*0.5,length*0.56,length)
		if depth>0.85:
			draw_texture_rect(glow,rect.grow(12*k),false,Color(1,0.86,0.51,a*0.56))
			a*=0.65
		draw_texture_rect(petals[i%petals.size()],rect,false,Color(1,1,1,a))
		draw_set_transform(Vector2.ZERO)
