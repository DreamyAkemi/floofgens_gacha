extends Node2D

const Brush=preload("res://vfx/brush_kit.gd")
var star:=Brush.star()
var glow:=Brush.dot()
var icon: TextureRect
var button: Button
var mode: int
var time:=0.0
var strength:=0.0
var origin: Vector2

func setup(b: Button,pic: TextureRect,index: int):
	button=b
	icon=pic
	mode=index
	origin=pic.position
	icon.pivot_offset=icon.size/2
	button.pivot_offset=button.size/2
	button.scale=Vector2(0.94,0.94)
	button.modulate.a=0
	var intro:=button.create_tween().set_parallel()
	intro.tween_property(button,"modulate:a",1.0,0.25).set_delay(index*0.075)
	intro.tween_property(button,"scale",Vector2.ONE,0.48).set_delay(index*0.075).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)

func _process(delta):
	var active:=button.is_hovered() or button.has_focus() or button.button_pressed
	if not active and strength<=0: return
	time=time+delta if active else 0
	strength=move_toward(strength,1.0 if active else 0.0,delta*6)
	var lift:=strength*(0.06+0.013*sin(time*4))
	icon.position=origin-Vector2(0,icon.size.y*lift)
	icon.rotation=strength*(-0.09+0.05*sin(time*4))
	icon.scale=Vector2.ONE*(1+0.07*strength)
	queue_redraw()

func _glint(p: Vector2,r: float,c: Color):
	draw_texture_rect(glow,Rect2(p-Vector2.ONE*r*2,Vector2.ONE*r*4),false,c)
	draw_texture_rect(star,Rect2(p-Vector2.ONE*r,Vector2.ONE*r*2),false,Color(1,1,1,c.a))

func _draw():
	if strength<=0: return
	var sweep:=fmod(time,2.8)/0.82
	if sweep<1:
		var s:=button.size
		# Fade before either edge, leaving the lettering readable.
		var pos:=Vector2(s.x*sweep,s.y/2)
		draw_set_transform(pos,0.24)
		draw_texture_rect(glow,Rect2(-s.y*0.6,-s.y*0.47,s.y*1.2,s.y*0.94),false,
			Color(1,0.94,0.62,0.29*strength*smoothstep(0,0.16,minf(sweep,1-sweep))))
	var k:=icon.size.x/86.0
	draw_set_transform(icon.position+icon.pivot_offset,icon.rotation,icon.scale*k)
	match mode:
		0:
			for i in 2:
				var t:=fposmod(time*0.63-i*0.24,1.0)*2.5
				if t<1:
					var x:=lerpf(-19,31,t)
					_glint(Vector2(x if i==0 else -x,-x),16,Color(0.8,0.94,1,sin(t*PI)*strength))
		1,2:
			for i in 13:
				var t:=fposmod(time*0.72+0.618*i,1.0)
				var snow:=mode==1
				var p:=Vector2((fposmod(i*0.31,1.0)-0.5)*63+8*sin(i+6*t),lerpf(-43,30,t))
				if not snow: p.y=-p.y
				var c:=Color("9eeaff") if snow else Color("ff8416")
				c.a=strength*sin(t*PI)
				_glint(p,4+i%4,c)
				if not snow: draw_line(p,p+Vector2(1,6),c,1.5,true)
		3:
			for i in 5:
				var t:=fposmod(time*0.84+i*0.21,1.0)
				var p:=Vector2(cos(i*2.4)*23,sin(i*2.4)*17-4)
				_glint(p,14,Color(1,0.81,0.22,strength*pow(sin(t*PI),5)))
