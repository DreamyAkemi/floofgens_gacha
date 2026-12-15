## Nature 01. The host supplies its own wind paths, viewport and loop clock.
extends Node2D

const SHEET:=preload("res://ambient/nature-01.png")
var sprites: Array[AtlasTexture]=[]
var currents: Array[Curve2D]=[]
var extent: Vector2
var unit:=1.0
var phase:=0.0

func setup(view: Vector2, paths: Array):
	extent=view
	unit=0.66 if view.x<view.y else 1.0
	texture_filter=CanvasItem.TEXTURE_FILTER_LINEAR_WITH_MIPMAPS
	var cell:=SHEET.get_size()/Vector2(7,3)
	for i in 21:
		var sprite:=AtlasTexture.new()
		sprite.atlas=SHEET
		sprite.region=Rect2(Vector2(i%7,floori(i/7.0))*cell,cell)
		sprite.filter_clip=true
		sprites.append(sprite)
	for path in paths:
		var curve:=Curve2D.new()
		curve.bake_interval=1.5
		var previous:=Vector2(path[0][0],path[0][1])*view
		curve.add_point(previous)
		for segment in path.slice(1):
			var end:=Vector2(segment[4],segment[5])*view
			curve.set_point_out(curve.point_count-1,Vector2(segment[0],segment[1])*view-previous)
			curve.add_point(end,Vector2(segment[2],segment[3])*view-end)
			previous=end
		currents.append(curve)

func sample_at(t: float):
	phase=t
	queue_redraw()

func _sprite(index: int, pos: Vector2, angle: float, size: float, opacity: float):
	draw_set_transform(pos,angle)
	draw_texture_rect(sprites[index],Rect2(-0.5*size,-0.5*size,size,size),false,Color(1,1,1,opacity))
	draw_set_transform(Vector2.ZERO)

func _current(curve: Curve2D, age: float, leaf: int):
	if age>=1: return
	# Reveal along arc length and erase the same points from the trailing end.
	var total:=curve.get_baked_length()
	var head:=minf(age/0.75,1.0)
	var tail:=maxf((age-0.25)/0.75,0.0)
	var fade:=smoothstep(0,0.15,age)*(1.0-smoothstep(0.75,1,age))
	var count:=maxi(4,ceili(total*(head-tail)/2.0))
	var points:=PackedVector2Array()
	var colors:=PackedColorArray()
	for i in count+1:
		var f:=float(i)/count
		var u:=lerpf(tail,head,f)
		points.append(curve.sample_baked(total*u,true))
		colors.append(Color(1.0,0.978,0.81,fade*pow(sin(PI*f),1.4)*(0.59+0.12*sin(37*u))))
	draw_polyline_colors(points,colors,1.9*unit,true)
	var u:=lerpf(tail,head,0.83)
	var frame:=curve.sample_baked_with_rotation(total*u,true)
	_sprite(leaf,frame.origin,frame.get_rotation()+0.69+0.55*sin(age*19),23*unit,fade)

func _draw():
	for i in currents.size():
		_current(currents[i],fposmod(phase-float(i)/currents.size(),1.0)*2.45,2+i%4)
	for i in (12 if unit<1 else 22):
		var t:=fposmod(phase+0.381966*i,1.0)
		var depth:=fposmod(i*0.731,1.0)
		var w:=TAU*t+i
		var air:=Vector2(sin(w*2)*41+sin(phase*TAU*2)*31,cos(w*2)*24+sin(w*5)*5)
		var p:=extent*Vector2(1.12-1.22*t,0.04+0.49*fposmod(i*0.57,1.0)+0.49*t)+air*unit
		var a:=smoothstep(0,0.12,t)*(1-smoothstep(0.82,1,t))
		var turn:=i*1.43+0.87*sin(2*w)+0.34*sin(4*w)
		_sprite(i%14,p,turn,unit*(17+depth*29),a*0.94)
