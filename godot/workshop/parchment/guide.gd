## F6. 1/2/3 select tabs. F1-F4 compare shadows, S cycles. Escape closes the sample.
extends Control

const Kit=preload("res://ui/trailhead/kit.gd")
const TABS:=["Overview","Abilities","Skins"]
var kit:=Kit.new()
var canvas:Control
var panel:Control
var tabs:Array[Button]=[]
var actions:Array[Button]=[]
var active:=0
var phone:=false
var hero:Dictionary
var profile:Control
var hover:Button
var collapsed:=false

func _ready():
	FQSkins.nosave=true
	hero=FQData.character("DRLa")
	theme=load("res://ui/theme.tres")
	var bg:=ColorRect.new()
	bg.color=Color("492613")
	add_child(bg)
	bg.set_anchors_and_offsets_preset(PRESET_FULL_RECT)
	var shot:=""
	for arg in OS.get_cmdline_user_args():
		if arg.begins_with("--shadow="): kit.shadow_mode=clampi(arg.get_slice("=",1).to_int(),1,4)
		if arg.begins_with("--shot="): shot=arg.trim_prefix("--shot=")
		if arg.begins_with("--page="): active=clampi(arg.get_slice("=",1).to_int()-1,0,2)
	resized.connect(_build,CONNECT_DEFERRED)
	_build()
	if shot!="":
		for i in 8: await get_tree().process_frame
		await RenderingServer.frame_post_draw
		get_viewport().get_texture().get_image().save_png(shot)
		get_tree().quit()

func _build():
	var win:=get_window()
	phone=win.size.x<win.size.y
	var base:=Vector2i(450,800) if phone else Vector2i(1600,900)
	if win.content_scale_size!=base:
		win.content_scale_size=base
	if is_instance_valid(canvas):
		remove_child(canvas)
		canvas.queue_free()
	tabs.clear()
	actions.clear()
	hover=null
	var basis:=Vector2(450,610) if phone else Vector2(1536,1024)
	var zoom:=minf(size.x/basis.x,size.y/basis.y)
	canvas=Control.new()
	kit.place(self,canvas,Rect2((size-basis*zoom)/2,basis))
	canvas.visible=not is_instance_valid(profile)
	canvas.scale=Vector2.ONE*zoom
	if collapsed:
		var open:=kit.target(canvas,Rect2(basis/2-Vector2(105,30),Vector2(210,60)),"Field Guide")
		kit.paint_button(open,"Field Guide",true,28)
		open.pressed.connect(_back)
		open.grab_focus()
		return
	kit.paper(canvas,Rect2(14,32,422,546) if phone else Rect2(40,54,1456,932),false,0.336 if phone else 1.0)
	kit.text(canvas,"Field Guide",Rect2(41,81,368,76) if phone else Rect2(240,96,1056,172),58 if phone else 151,true)
	kit.paper(canvas,Rect2(38,246,374,158) if phone else Rect2(196,416,1128,296),true)
	for i in 3:
		var r:=Rect2(39+i*124,167,124,54) if phone else Rect2(216+i*376,273,376,98)
		var b:=kit.target(canvas,r,TABS[i])
		tabs.append(b)
		b.pressed.connect(_select.bind(i))
		b.focus_entered.connect(_tint.bind(b))
		b.focus_exited.connect(_tint.bind(b))
		b.mouse_entered.connect(_tint.bind(b))
		b.mouse_exited.connect(_tint.bind(b))
	for i in 2:
		var r:=Rect2(40+165*i,444,152+52*i,61) if phone else Rect2(222+548*i,768,508+37*i,126)
		var title:="Back" if i==0 else "View profile"
		var b:=kit.target(canvas,r,title)
		actions.append(b)
		for hot in [false,true]: kit.paint_button(b,title,hot,26 if phone else 61)
		b.mouse_entered.connect(_over.bind(b))
		b.mouse_exited.connect(_out.bind(b))
		b.focus_entered.connect(_refresh)
		b.focus_exited.connect(_refresh)
		b.button_down.connect(_press.bind(b,true))
		b.button_up.connect(_press.bind(b,false))
		b.pressed.connect(_back if i==0 else _profile)
	_select(active)
	_refresh()

func _select(i:int):
	active=i
	if is_instance_valid(panel) and panel.get_parent()==canvas:
		canvas.remove_child(panel)
		panel.queue_free()
	panel=Control.new()
	kit.place(canvas,panel,Rect2(Vector2.ZERO,canvas.size))
	kit.tab_rule(panel,Rect2(37,218,376,6) if phone else Rect2(178,359,1180,15))
	for j in 3:
		var r:=tabs[j].get_rect()
		var label:=kit.text(panel,TABS[j],r,24 if phone else 63,j==active)
		tabs[j].set_meta("title",label)
		_tint(tabs[j])
		if j==active:
			var w:=101 if phone else 340
			kit.underline(panel,Rect2(r.get_center().x-w/2,216 if phone else 350,w,9 if phone else 25))
	var heading:String=["Party role","Ultimate","Current skin"][i]
	var value:String=[hero.role,hero.ultimate.name,FQSkins.current(hero).name][i]
	kit.text(panel,heading,Rect2(52,258,346,56) if phone else Rect2(270,428,996,98),40 if phone else 98,true)
	kit.divider(panel,Rect2(107,316,236,16) if phone else Rect2(451,540,633,43))
	kit.text(panel,value,Rect2(52,337,346,53) if phone else Rect2(232,578,1060,99),34 if phone else 82)

func _tint(b:Button):
	if not b.has_meta("title"): return
	var label:Label=b.get_meta("title")
	if is_instance_valid(label):
		label.add_theme_color_override("font_color",Color("944a13") if b.has_focus() or b.is_hovered() else Kit.INK)

func _over(b:Button):
	hover=b
	_refresh()

func _out(b:Button):
	if hover==b: hover=null
	_refresh()

func _refresh():
	if not is_inside_tree() or actions.size()!=2: return
	var chosen:=hover
	if not chosen:
		chosen=actions[0] if actions[0].has_focus() else actions[1]
	for b in actions:
		b.get_child(0).visible=b!=chosen
		b.get_child(1).visible=b==chosen

func _press(b:Button,down:bool):
	# Keep the paper and its painted corner registered across all states.
	b.modulate=Color("f4e3ce") if down else Color.WHITE

func _profile():
	canvas.hide()
	profile=FQCharProfile.open(self,hero,phone)
	profile.closed.connect(func():
		canvas.show()
		_select(active)
		actions[1].grab_focus())

func _back():
	collapsed=not collapsed
	_build.call_deferred()

func _shadows(index:int):
	kit.shadow_mode=index
	for node in canvas.find_children("*","",true,false):
		if node.has_meta("shadow_scale"): kit.shadow(node)
	print("Shadow ",index," / ",["Diffuse","Hard","Tight","None"][index-1])

func _unhandled_key_input(event:InputEvent):
	if not event.pressed or event.echo or is_instance_valid(profile): return
	if event.keycode==KEY_ESCAPE: _back()
	elif event.keycode==KEY_S: _shadows(kit.shadow_mode%4+1)
	elif event.keycode in [KEY_F1,KEY_F2,KEY_F3,KEY_F4]: _shadows(event.keycode-KEY_F1+1)
	elif not collapsed and event.keycode in [KEY_1,KEY_2,KEY_3]: _select(event.keycode-KEY_1)
