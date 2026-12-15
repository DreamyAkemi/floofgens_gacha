## Workshop selection treatments for FQMenu buttons. Keep the hit rectangle stationary.
extends Node2D

enum Style { GOLD, PAPER, INK }
var style: int
var button: Button
var face:=Control.new()
var art: FQPainted
var icon: TextureRect
var labels: Array[Label]=[]
var rest: Dictionary
var amount:=0.0
var held:=false
var active:=false
var age:=0.0
var k:=1.0
var halo: FQPainted
var glow: GradientTexture2D

func setup(target: Button, picture: TextureRect, treatment: int):
	button=target
	style=treatment
	icon=picture
	art=target.get_meta("art")
	for key in ["c0","c1","c2","rim_color","rim_width","shadow_y","shadow_blur","shadow_alpha","highlight"]:
		rest[key]=art.mat.get_shader_parameter(key)
	var children:=target.get_children()
	face.mouse_filter=Control.MOUSE_FILTER_IGNORE
	target.add_child(face)
	face.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	for child in children:
		child.reparent(face,false)
		if child is Label: labels.append(child)
	if icon:
		icon.pivot_offset=icon.size/2
	if style==Style.INK:
		glow=GradientTexture2D.new()
		glow.fill=GradientTexture2D.FILL_RADIAL
		glow.fill_from=Vector2(0.5,0.5)
		glow.fill_to=Vector2(1,0.5)
		glow.gradient=Gradient.new()
		glow.gradient.colors=PackedColorArray([Color("ffe974eb"),Color("ffb42000")])
		halo=FQPainted.make({"mode":2,"c0":Color("ffb323ca"),"mid":0.2},Vector4.ZERO,0)
		face.add_child(halo)
		face.move_child(halo,1)
	target.add_child(self)
	target.resized.connect(_fit)
	_fit()
	for event in [target.mouse_entered,target.mouse_exited,target.focus_entered,target.focus_exited]:
		event.connect(_refresh)
	target.button_down.connect(_down)
	target.button_up.connect(_up)
	_refresh()

func _fit():
	k=clampf(button.size.y/110.0,0.6,1.0)
	face.pivot_offset=button.size/2
	if halo:
		var radius:=button.size.y*0.49
		halo.size=Vector2.ONE*radius*2
		halo.position=(icon.position+icon.size/2 if icon else button.size/2)-Vector2.ONE*radius

func _down():
	held=true
	amount=maxf(amount,0.58)
	_refresh()

func _up():
	held=false
	_refresh()

func _refresh():
	var next:=not button.disabled and (held or button.is_hovered() or button.has_focus())
	if next and not active: age=0
	active=next
	set_process(true)
	_apply()

func _process(delta):
	if button.disabled:
		held=false
		active=false
	age+=delta
	amount=move_toward(amount,1 if active else 0,delta/(0.16 if active else 0.13))
	_apply()
	if (amount==0 and not active) or (amount==1 and age>0.72):
		set_process(false)

func _apply():
	# Override the kit's immediate state change with a transition from the resting palette.
	var t:=smoothstep(0,1,amount)
	var press:=1.0 if held else 0.0
	var shade:=rest.duplicate()
	var shift:=Vector2.ZERO
	match style:
		Style.GOLD:
			shift.x=-12*k*t
			shade.c0=rest.c0.lerp(Color("fff1ad"),t)
			shade.c1=rest.c1.lerp(Color("f6bf55"),t)
			shade.c2=rest.c2.lerp(Color("d5842c"),t)
			shade.rim_color=rest.rim_color.lerp(Color("8a4512"),t)
			if icon: icon.scale=Vector2.ONE*(1.0+0.055*t)
		Style.PAPER:
			shift.y=-5*k*t*(1-press)
			shade.shadow_alpha=lerpf(rest.shadow_alpha,0.51,t)-0.25*press
			shade.shadow_y=lerpf(rest.shadow_y,8*k,t)*(1-press)
			shade.shadow_blur=lerpf(rest.shadow_blur,13.0,t)-6*press
			shade.highlight=rest.highlight.lerp(Color("fff9dec4"),t)
			shade.c0=rest.c0.lerp(Color("fff5d6"),t*0.65)
			shade.rim_color=rest.rim_color.lerp(Color("a46023"),t)
		Style.INK:
			shade.rim_color=rest.rim_color.lerp(Color("f29d1e"),t)
			shade.rim_width=rest.rim_width+2.0*k*t
			halo.modulate.a=t
			for label in labels: label.modulate=Color.WHITE.lerp(Color("ad7060"),t)
	if held:
		for key in ["c0","c1","c2"]: shade[key]=shade[key].darkened(0.09)
	art.position=Vector2.ZERO
	art._apply(shade)
	face.scale=Vector2.ONE*(1.0-0.017*press)
	face.position=shift+Vector2(0,2*k*press)
	position=face.position
	queue_redraw()

func _draw():
	if amount<=0: return
	var s:=button.size
	if style==Style.GOLD:
		var center:=Vector2(-13*k,s.y*0.5)
		var points:=PackedVector2Array()
		for p in [Vector2(-7,-12),Vector2(7,0),Vector2(-7,12),Vector2(-3,0),Vector2(-7,-12)]:
			points.append(center+p*k)
		draw_colored_polygon(points.slice(0,4),Color(1,0.83,0.27,amount))
		draw_polyline(points,Color(0.37,0.18,0.04,amount),2*k,true)
		if active and age<0.44:
			var u:=age/0.44
			var x:=lerpf(20,s.x-20,u)
			var h:=minf(56*k,minf(x-12,s.x-12-x))
			var light:=Color(1,1,0.86,sin(PI*u))
			draw_polyline_colors(PackedVector2Array([Vector2(x-h,4),Vector2(x,4),Vector2(x+h,4)]),
				PackedColorArray([Color(light,0),light,Color(light,0)]),3*k,true)
	elif style==Style.INK and active:
		for i in 2:
			var u:=clampf((age-0.15*i)/0.42,0,1)
			var r:=sin(PI*u)*k*(12-i*3)
			if r<0.1: continue
			var p:=Vector2(s.x-22*k,3) if i==0 else Vector2(17*k,s.y-4)
			draw_texture_rect(glow,Rect2(p-Vector2.ONE*2*r,Vector2.ONE*4*r),false)
			var points:=PackedVector2Array()
			for j in 8:
				points.append(p+Vector2.from_angle(j*PI/4)*r*(0.24 if j%2 else 1.0))
			draw_colored_polygon(points,Color("fff9d6"))
