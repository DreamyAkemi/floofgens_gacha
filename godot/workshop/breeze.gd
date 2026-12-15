## Twelve-second periodic motion in the space between the painting and the UI.
extends Node2D

var extent: Vector2
var sun:=true
var phase:=0.0
var elapsed:=0.0
var stepped:=false
var light:=GradientTexture2D.new()

func _ready():
	light.gradient=Gradient.new()
	light.gradient.colors=PackedColorArray([Color("ffe590"),Color("ffdb8100")])
	light.fill=GradientTexture2D.FILL_RADIAL
	light.fill_from=Vector2(0.5,0.5)
	light.fill_to=Vector2(1,0.5)
	light.width=128
	light.height=128

func _process(delta):
	elapsed=fposmod(elapsed+delta,12.0)
	phase=(floorf(elapsed*15.0)/15.0 if stepped else elapsed)/12.0
	queue_redraw()

func _draw():
	var small:=extent.x<extent.y
	var scale_px:=0.67 if small else 1.0
	var wave:=TAU*phase
	if sun:
		var center:=extent*Vector2(0.32+0.18*sin(wave),0.66+0.05*cos(wave))
		var span:=extent*Vector2(1.25,0.84)
		draw_texture_rect(light,Rect2(center-span*0.5,span),false,Color(1,1,1,0.09+0.07*sin(wave)))
	for i in (15 if small else 32):
		var t:=fposmod(phase+i*0.382,1.0)
		var pos:=extent*Vector2(fposmod(i*0.732,1.0)+0.13-0.26*t,0.43+0.53*fposmod(i*0.457,1.0)-0.073*t)
		pos+=Vector2(16*sin(wave+i),9*cos(wave*2+i))*scale_px
		var alpha:=sin(PI*t)*(0.59+0.26*sin(wave*3+i))
		var r:=scale_px*(1.15+0.43*(i%4))
		draw_circle(pos,r*2.1,Color(1,0.82,0.35,alpha*0.23),true,-1,true)
		draw_circle(pos,r,Color(1,0.96,0.72,alpha),true,-1,true)
	# Stagger two leaves, leaving a pause between gusts.
	for i in 2:
		var t:=fposmod(phase+i*0.39,1.0)/0.38
		if t>=1.0: continue
		var pos:=extent*Vector2(0.72+0.12*i-0.48*t,0.08+0.62*t)
		pos+=Vector2(27*sin(t*TAU*2),20*sin(t*TAU*2+1))*scale_px
		var a:=smoothstep(0,0.12,t)*(1.0-smoothstep(0.78,1,t))
		var turn:=sin(t*TAU*2.5+i)
		draw_set_transform(pos,-0.56+0.68*turn,Vector2(1,0.64+0.35*turn)*scale_px)
		draw_colored_polygon(PackedVector2Array([Vector2(-12,1),Vector2(-4,-5),Vector2(4,-4),Vector2(12,0),Vector2(1,5),Vector2(-6,4)]),Color(0.45,0.49,0.12,a))
		draw_colored_polygon(PackedVector2Array([Vector2(-12,1),Vector2(-4,-5),Vector2(4,-4),Vector2(12,0),Vector2(-2,0)]),Color(0.87,0.76,0.23,a))
		draw_set_transform(Vector2.ZERO)
