## F6. 0–3 select and immediately travel. Normal buttons repeat the selected style.
extends "res://workshop/home.gd"

const DURATIONS:=[0.0,0.38,0.54,0.50]
const KEYS:={KEY_0:0,KEY_1:1,KEY_2:2,KEY_3:3,KEY_KP_0:0,KEY_KP_1:1,KEY_KP_2:2,KEY_KP_3:3}
var style:=3
var outgoing: Control
var curtain: ColorRect
var travel: Tween
var title_ui: Control

func _ready():
	ambience=6
	response=3
	super._ready()

func _trail(stage: Control,view: Vector2):
	title_ui=stage
	super._trail(stage,view)

func _input(event: InputEvent):
	if outgoing:
		if not event is InputEventMouseMotion: get_viewport().set_input_as_handled()
		return
	if not event is InputEventKey or not event.pressed or event.echo: return
	if board!=null or screen not in ["home","characters"] or is_instance_valid(_profile): return
	if event.ctrl_pressed or event.alt_pressed or event.meta_pressed: return
	if get_viewport().gui_get_focus_owner() is LineEdit: return
	var choice: int=KEYS.get(event.physical_keycode,KEYS.get(event.keycode,-1))
	if choice>=0:
		style=choice
		get_viewport().set_input_as_handled()
		show_screen("characters" if screen=="home" else "home")
	elif event.keycode==KEY_F11:
		get_viewport().set_input_as_handled()
		var win:=get_window()
		win.mode=Window.MODE_WINDOWED if win.mode==Window.MODE_FULLSCREEN else Window.MODE_FULLSCREEN

func show_screen(destination: String) -> void:
	# A resize rebuilds the destination immediately, even halfway through a wipe.
	if outgoing:
		if destination!=screen: return
		travel.kill()
		_finish()
	var pair:=(screen=="home" and destination=="characters") or (screen=="characters" and destination=="home")
	if not pair or not is_instance_valid(host) or style==0:
		super.show_screen(destination)
		return
	outgoing=host
	var focused:=get_viewport().gui_get_focus_owner()
	if focused: focused.release_focus()
	# Keep both live trees only during travel. No framebuffer readback or artificial wait.
	host=null
	super.show_screen(destination)
	curtain=ColorRect.new()
	curtain.color=Color("2b190f")
	curtain.mouse_filter=Control.MOUSE_FILTER_STOP
	curtain.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	if style==2:
		var paint:=ShaderMaterial.new()
		paint.shader=preload("res://workshop/paint_wipe.gdshader")
		paint.set_shader_parameter("backwards",destination=="home")
		curtain.material=paint
	add_child(curtain)
	_frame(0.0)
	travel=create_tween()
	travel.tween_method(_frame,0.0,1.0,DURATIONS[style])
	travel.tween_callback(_finish)

func _frame(t: float):
	if style==3:
		curtain.color=Color.TRANSPARENT
		var home_screen:=host if screen=="home" else outgoing
		var roster:=outgoing if screen=="home" else host
		var u:=1.0-t if screen=="home" else t
		var title_alpha:=1.0-smoothstep(0.0,0.36,u)
		home_screen.modulate.a=1.0-smoothstep(0.18,0.75,u)
		title_ui.modulate.a=title_alpha
		title_ui.position.y=(get_viewport_rect().size.y-title_ui.size.y)/2+9*(1-title_alpha)
		roster.modulate.a=smoothstep(0.56,1.0,u)
		roster.position.y=12*(1-roster.modulate.a)
		return
	outgoing.visible=t<0.5
	host.modulate.a=0 if t<0.5 else 1
	if style==1:
		curtain.color.a=smoothstep(0.0,0.46,t)*(1.0-smoothstep(0.53,1.0,t))
		host.position.y=9*(1-smoothstep(0.5,1.0,t))
	else:
		curtain.material.set_shader_parameter("progress",t)

func _finish():
	outgoing.hide()
	outgoing.queue_free()
	outgoing=null
	curtain.queue_free()
	curtain=null
	host.modulate.a=1
	host.position=Vector2.ZERO
