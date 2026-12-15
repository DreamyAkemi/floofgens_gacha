## Add to a menu Button after its optional icon has been laid out.
## The actual button stays fixed. Only the paint and optional icon animate.
extends Node2D

const MARKS=preload("res://ui/feedback/brush.png")
var button: Button
var icon: TextureRect
var accent: Color
var wide: bool
var ink:=ShaderMaterial.new()
var amount:=0.0
var opacity:=0.0
var tap:=0.0
var held:=false

func setup(target: Button, picture: TextureRect=null, color:=Color("99582a"), expressive:=false):
	button=target
	icon=picture
	accent=color
	wide=expressive
	ink.shader=preload("res://ui/feedback/paint.gdshader")
	material=ink
	ink.set_shader_parameter("marks",MARKS)
	ink.set_shader_parameter("pigment",color)
	ink.set_shader_parameter("underline",icon==null)
	ink.set_shader_parameter("wide",wide)
	if icon: icon.pivot_offset=icon.size/2
	show_behind_parent=true
	target.add_child(self)
	target.button_down.connect(_press)
	target.button_up.connect(func(): held=false)
	target.resized.connect(_fit)
	_fit()
	for event in [target.mouse_entered,target.mouse_exited,target.focus_entered,target.focus_exited]:
		event.connect(func(): set_process(true))
	set_process(true)

func _fit():
	if icon:
		icon.pivot_offset=icon.size/2
		ink.set_shader_parameter("icon_end",clampf((2*icon.position.x+icon.size.x)/button.size.x,0.1,1.0))
	queue_redraw()

func _press():
	held=true
	tap=1.0
	opacity=1.0
	amount=maxf(0.6,amount)
	set_process(true)
	_update()
	if wide: _flecks()

func _flecks():
	var center:=icon.position+icon.size/2 if icon else button.size*0.5
	for i in 5:
		var dab:=Sprite2D.new()
		dab.texture=MARKS
		dab.region_enabled=true
		dab.region_rect=Rect2(MARKS.get_size()*Vector2(0,0.56),MARKS.get_size()*Vector2(1,0.25))
		dab.modulate=accent
		var dir:=Vector2.from_angle(PI*(0.78+0.33*i))
		dab.rotation=dir.angle()
		var radius:=button.size.y*0.37
		dab.position=center+dir*radius
		dab.scale=Vector2(0.30,0.48)*radius/MARKS.get_width()
		button.add_child(dab)
		var fly:=dab.create_tween().set_parallel()
		fly.tween_property(dab,"position",center+dir*radius*1.72,0.22).set_trans(Tween.TRANS_QUAD).set_ease(Tween.EASE_OUT)
		fly.tween_property(dab,"modulate:a",0,0.17).set_delay(0.05)
		fly.chain().tween_callback(dab.queue_free)

func _process(delta):
	if button.disabled:
		held=false
		tap=0
	var active:=not button.disabled and (held or button.is_hovered() or button.has_focus())
	tap=move_toward(tap,0,delta/0.28)
	if active or tap>0:
		amount=move_toward(amount,1,delta/0.17)
		opacity=move_toward(opacity,1,delta/0.06)
	else:
		opacity=move_toward(opacity,0,delta/0.13)
		if opacity==0: amount=0
	_update()
	if tap==0 and opacity==0: set_process(false)

func _update():
	if icon:
		icon.scale=Vector2.ONE*(0.95 if held else 1.0+0.05*opacity*amount)
	ink.set_shader_parameter("reveal",amount)
	ink.set_shader_parameter("press",maxf(0.92 if held else 0,tap))
	self_modulate.a=opacity
	queue_redraw()

func _draw():
	if opacity<=0: return
	# Only the white atlas is tinted. This layer sits above the parchment and below text.
	draw_rect(Rect2(Vector2.ZERO,button.size),Color.WHITE)
