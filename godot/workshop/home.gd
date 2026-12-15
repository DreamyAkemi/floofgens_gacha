## F6: S still, W wind, L living, F festival, M maximum, G gouache, N Nature, F11 fullscreen.
## F1/F2/F3: 30/60/display. F4: step environmental animation independently.
## 7 Golden selection, 8 Living parchment, 9 Enchanted ink. N baseline, B/V brush studies.
## The existing controller owns all navigation. No saved data is written by the workshop.
extends "res://scripts/game.gd"

var layout := "3"
const MODES := [KEY_S,KEY_W,KEY_L,KEY_F,KEY_M,KEY_G,KEY_N]
const STUDIES := {KEY_B:1,KEY_V:2,KEY_7:3,KEY_8:4,KEY_9:5,KEY_KP_7:3,KEY_KP_8:4,KEY_KP_9:5}
const STUDY_NAMES := ["","B · Brush","V · Expressive","7 · Golden selection","8 · Living parchment","9 · Enchanted ink"]
var ambience := 2
var response:=0
const ACCENTS:=[Color("b3322d"),Color("2264aa"),Color("704098"),Color("337043")]
var stepped:=false
var original_limit:=Engine.max_fps
var atmosphere: Node2D
var status: Label
var choices := []
var targets := []

func _ready():
	opts["nosave"]="1"
	for arg in OS.get_cmdline_user_args():
		if arg.begins_with("--layout="):
			layout=arg.trim_prefix("--layout=").to_lower()
	super._ready()

func _exit_tree():
	Engine.max_fps=original_limit

func _feedback():
	if is_instance_valid(status): status.queue_free()
	var rate:="Display" if Engine.max_fps==0 else "%d FPS"%Engine.max_fps
	var cadence:="Stepped" if stepped else "Smooth"
	status=FQMenu.text("%s   ·   %s   ·   %s"%[["Still","Wind","Living","Festival","Maximum","Gouache","Nature"][ambience],rate,cadence],"bold",17,FQMenu.CREAM)
	status.mouse_filter=Control.MOUSE_FILTER_IGNORE
	if response: status.text=STUDY_NAMES[response]+"   ·   "+rate+"   ·   "+cadence
	status.add_theme_stylebox_override("normal",FQMenu.box(Color("321d10ee"),Color.TRANSPARENT,0,6,6))
	add_child(status)
	status.position=Vector2(12,12)
	var fade:=status.create_tween()
	fade.tween_interval(1.7)
	fade.tween_property(status,"modulate:a",0.0,0.3)
	fade.tween_callback(status.queue_free)

func _input(event: InputEvent):
	if not event is InputEventKey or screen!="home" or board!=null: return
	if not event.pressed or event.echo or event.ctrl_pressed or event.alt_pressed or event.meta_pressed: return
	# Letter alternatives when the editor or laptop intercepts function keys.
	var rates:={KEY_F1:30,KEY_F2:60,KEY_F3:0,KEY_J:30,KEY_K:60,KEY_U:0}
	if event.keycode in rates or event.keycode in [KEY_F4,KEY_H]:
		if event.keycode in rates:
			Engine.max_fps=rates[event.keycode]
		else:
			stepped=not stepped
			if is_instance_valid(atmosphere): atmosphere.set("stepped",stepped)
		get_viewport().set_input_as_handled()
		_feedback()
		return
	if event.keycode==KEY_F11:
		var win:=get_window()
		win.mode=Window.MODE_WINDOWED if win.mode==Window.MODE_FULLSCREEN else Window.MODE_FULLSCREEN
		get_viewport().set_input_as_handled()
		return
	var study: int=STUDIES.get(event.keycode,0)
	if event.physical_keycode in [KEY_7,KEY_8,KEY_9,KEY_KP_7,KEY_KP_8,KEY_KP_9]:
		study=STUDIES[event.physical_keycode]
	if event.keycode in MODES or study:
		response=study
		ambience=MODES.find(KEY_N if response else event.keycode)
		layout="3"
		get_viewport().set_input_as_handled()
		show_screen("home")
		_feedback()
		return
	# Accept the physical number row on AZERTY, plus logical digits and the keypad.
	var digits:={KEY_1:"p",KEY_2:"2",KEY_3:"3",KEY_KP_1:"p",KEY_KP_2:"2",KEY_KP_3:"3"}
	var next_layout: String=digits.get(event.physical_keycode,digits.get(event.keycode,""))
	if event.keycode in [KEY_A,KEY_D,KEY_O,KEY_T,KEY_P]:
		next_layout="b" if event.keycode==KEY_D else String.chr(event.keycode).to_lower()
	if next_layout.is_empty(): return
	get_viewport().set_input_as_handled()
	layout=next_layout
	ambience=0
	response=0
	show_screen("home")

func _put(parent: Control,child: Control,r: Rect2):
	child.mouse_filter=Control.MOUSE_FILTER_IGNORE
	parent.add_child(child)
	child.position=r.position
	child.size=r.size

func _picture(parent: Control, path: String, r: Rect2, cover:=false) -> TextureRect:
	var pic:=TextureRect.new()
	pic.texture=FQUi.tex(path)
	pic.expand_mode=TextureRect.EXPAND_IGNORE_SIZE
	pic.stretch_mode=TextureRect.STRETCH_KEEP_ASPECT_COVERED if cover else TextureRect.STRETCH_KEEP_ASPECT_CENTERED
	_put(parent,pic,r)
	return pic

func _caption(parent: Control, r: Rect2, message: String, px: int, kind: String, left:=false, outside:=false):
	var label:=FQMenu.text(message,kind,px,FQMenu.CREAM if outside else FQMenu.INK)
	label.horizontal_alignment=HORIZONTAL_ALIGNMENT_LEFT if left else HORIZONTAL_ALIGNMENT_CENTER
	label.vertical_alignment=VERTICAL_ALIGNMENT_CENTER
	if outside:
		label.add_theme_color_override("font_shadow_color",Color("241508"))
		label.add_theme_constant_override("shadow_outline_size",4)
		label.add_theme_constant_override("shadow_offset_y",2)
	_put(parent,label,r)

func _option(parent: Control,i: int,r: Rect2,indent:=0):
	var item: Array=choices[i]
	# Golden Selection reserves gold for interaction. Keep earlier studies intact.
	var primary:=i==0 and response!=3 and layout in ["a","t","p","2","3"]
	var button:=FQMenu.button("",primary,16,r.size.y,0)
	button.accessibility_name=item[0]+" · "+item[1]
	button.pressed.connect(item[2])
	# Assemble the moving face before entering the tree so audio observes each node once.
	var assemble_first:=layout=="3" and response>=3
	if not assemble_first: parent.add_child(button)
	targets.append(button)
	button.position=r.position
	button.size=r.size
	if layout in ["2","3"]:
		_parchment(button,i,indent,primary)
	var title_px:=24 if phone else 31
	var sub_px:=16 if phone else 20
	var mid:=r.size.y/2
	var w:=r.size.x-indent
	_caption(button,Rect2(indent,mid-title_px-2,w,title_px+5),item[0],title_px,"display",indent>0)
	_caption(button,Rect2(indent,mid+4,w,sub_px+6),item[1],sub_px,"body",indent>0)
	if layout in ["t","p","2","3"]:
		var icon:=TextureRect.new()
		icon.expand_mode=TextureRect.EXPAND_IGNORE_SIZE
		icon.stretch_mode=TextureRect.STRETCH_KEEP_ASPECT_CENTERED
		icon.texture_filter=CanvasItem.TEXTURE_FILTER_LINEAR_WITH_MIPMAPS
		var cell:=AtlasTexture.new()
		cell.atlas=_trail_art("modes" if layout=="t" else "modes-painted")
		var side:=cell.atlas.get_width()/2.0
		cell.region=Rect2((i%2)*side,floori(i/2.0)*side,side,side)
		cell.filter_clip=true
		icon.texture=cell
		var d:=62 if phone else 86
		_put(button,icon,Rect2((indent-d)/2.0,mid-d/2.0,d,d))
		if layout=="3" and response>=3:
			var fx=preload("res://ui/feedback/parchment_response.gd").new()
			fx.setup(button,icon,response-3)
		elif layout=="3" and response:
			var fx=preload("res://ui/feedback/paint_response.gd").new()
			fx.setup(button,icon,ACCENTS[i],response==2)
		elif layout=="3" and ambience>=4:
			var fx=preload("res://workshop/menu_magic.gd").new()
			button.add_child(fx)
			fx.setup(button,icon,i)
	elif indent:
		_picture(button,"portraits/"+item[3],Rect2(6,3,indent-16,r.size.y-6))
	if assemble_first: parent.add_child(button)

func _home(page: MarginContainer,view: Vector2):
	targets.clear()
	if layout=="o":
		super._home(page,view)
		return
	for side in ["top","bottom","left","right"]:
		page.add_theme_constant_override("margin_"+side,0)
	var canvas:=Control.new()
	canvas.custom_minimum_size=view
	page.add_child(canvas)
	if layout=="b":
		_picture(canvas,"ascension/bg-meadow",Rect2(Vector2.ZERO,view),true)
	var stage:=Control.new()
	var base:=Vector2(450,800) if phone else Vector2(1600,900)
	_put(canvas,stage,Rect2((view-base)/2,base))
	var climb=FQAscension.load_run()
	var run=FQEndless.load_run()
	choices=[
		["Casual Battle","Pick a stage and build a team",func(): setup.mode=""; show_screen("stages"),"drla"],
		["Ascension","Resume your climb" if climb!=null else "Choose a path up the mountain",func(): show_screen("ascension"),"erlyn"],
		["Gauntlet","Resume round %d"%run.round if run!=null else "Survive ten rounds with one team",func(): show_screen("gauntlet"),"jello"],
		["Characters","Browse abilities and skins",func(): show_screen("characters"),"saffra"]
	]
	if layout in ["t","p","2","3"]:
		var backdrop:=TextureRect.new()
		backdrop.texture=_trail_art("portrait" if phone else "landscape")
		backdrop.expand_mode=TextureRect.EXPAND_IGNORE_SIZE
		# Keep the foreground bag in frame as aspect ratios change.
		var native:=backdrop.texture.get_size()
		var covered:=native*maxf(view.x/native.x,view.y/native.y)
		backdrop.stretch_mode=TextureRect.STRETCH_SCALE
		_put(canvas,backdrop,Rect2((view-covered)*Vector2(0.10,0.96),covered))
		canvas.move_child(backdrop,0)
		if layout=="3" and ambience>=3:
			var festival=preload("res://workshop/festival.gd").new()
			canvas.add_child(festival)
			canvas.move_child(festival,1)
			atmosphere=festival
			festival.stepped=stepped
			festival.setup(backdrop,view,ambience==5,ambience==6)
		elif layout=="3" and ambience>0:
			var air=preload("res://workshop/breeze.gd").new()
			air.extent=view
			atmosphere=air
			air.stepped=stepped
			air.sun=ambience==2
			canvas.add_child(air)
			canvas.move_child(air,1)
		_trail(stage,view)
		return
	if layout=="a":
		_desk(stage)
	else:
		_meadow(stage)
	var y:=base.y-80
	if layout=="b":
		var shade:=ColorRect.new()
		shade.color=Color("2d190dbb")
		_put(stage,shade,Rect2((base.x-800)/2 if not phone else 0,y-6,800 if not phone else 450,72))
	_caption(stage,Rect2(0,y,base.x,24),"Alpha v%s    ·    %d characters    ·    Easy, Hard and Chaos"%[FQData.VERSION,FQData.ALPHA.characters.size()],14 if phone else 17,"bold",false,true)
	var note:="Community fan concept. All characters belong to their respective creators."
	if phone: note+="\nFictional gameplay attributes."
	else: note+=" Fictional gameplay attributes."
	var foot:=FQMenu.text(note,"body",13 if phone else 15,Color("fff3d6"),true)
	foot.horizontal_alignment=HORIZONTAL_ALIGNMENT_CENTER
	foot.add_theme_color_override("font_shadow_color",Color("1a0b02"))
	foot.add_theme_constant_override("shadow_outline_size",4)
	_put(stage,foot,Rect2(12,y+25,base.x-24,41))

func _desk(stage: Control):
	if phone:
		_picture(stage,"ui/logo",Rect2(68,3,314,154))
		_picture(stage,"portraits/erlyn",Rect2(42,180,158,150))
		_picture(stage,"portraits/jello",Rect2(241,178,164,154))
		_picture(stage,"portraits/drla",Rect2(125,158,200,180))
		for i in 4: _option(stage,i,Rect2(36,331+96*i,378,82))
	else:
		_picture(stage,"ui/logo",Rect2(220,56,590,290))
		_picture(stage,"portraits/erlyn",Rect2(117,422,348,326))
		_picture(stage,"portraits/jello",Rect2(557,410,364,334))
		_picture(stage,"portraits/drla",Rect2(302,345,427,417))
		for i in 4: _option(stage,i,Rect2(930,180+128*i,466,108))

func _meadow(stage: Control):
	if phone:
		_picture(stage,"ui/logo",Rect2(50,23,350,181))
		for i in 4: _option(stage,i,Rect2(23,218+118*i+(17 if i==3 else 0),404,100),111)
	else:
		_picture(stage,"ui/logo",Rect2(564,8,472,227))
		for i in 3:
			var x:=159+i*440
			var art:=_picture(stage,"portraits/"+choices[i][3],Rect2(x+31,239,340,330))
			art.mouse_filter=Control.MOUSE_FILTER_STOP
			art.mouse_default_cursor_shape=Control.CURSOR_POINTING_HAND
			art.gui_input.connect(func(e):
				if e is InputEventMouseButton and e.button_index==MOUSE_BUTTON_LEFT and not e.pressed and art.get_rect().has_point(art.position+e.position):
					choices[i][2].call())
			art.mouse_entered.connect(func(): art.position.y=233)
			art.mouse_exited.connect(func(): art.position.y=239)
			_option(stage,i,Rect2(x,550,402,106))
		_option(stage,3,Rect2(599,684,402,92))

func _trail_art(key: String) -> Texture2D:
	# Godot imports both icon sheets at 256 px per icon with mipmaps.
	return load("res://workshop/trail/"+key+".png")

func _parchment(button: Button, index: int, indent: int, primary: bool):
	var art: FQPainted=button.get_meta("art")
	art._apply({"seed":float(11+index*17),"rough":1.65,"center":Vector2(0.36,-0.22),
		"spread":Vector2(0.91,1.58),"mid":0.65,"shadow_alpha":0.39,
		"shadow_y":3.0 if phone else 5.0,"shadow_blur":8.0,
		"highlight":Color("fff6cf44")})
	# Run after the kit's flat fill refresh, including keyboard focus and presses.
	var tint:=func():
		var fill: Color=art.mat.get_shader_parameter("c0")
		var hovering:=response>0 and button.is_hovered()
		if hovering: fill=fill.lerp(Color("ffbf54"),0.10)
		art._apply({"c0":fill.lerp(Color("fff7d9"),0.32 if primary else 0.54),
			"c1":fill,"c2":fill.lerp(Color("af571c"),0.39),
			"rim_color":Color("773813") if button.has_focus() or hovering else Color("793e1cdd"),
			"rim_width":3.6 if button.has_focus() else (1.55 if phone else 2.2)})
	for event in [button.mouse_entered,button.mouse_exited,button.focus_entered,
			button.focus_exited,button.button_down,button.button_up]:
		event.connect(tint)
	tint.call()
	if layout=="3":
		var h:=button.size.y
		var wash:=FQPainted.make({"mode":2,"c0":Color("bd641943"),"mid":0.18},Vector4.ZERO,0)
		_put(button,wash,Rect2(1,2,indent+3,h-4))
		var line:=FQPainted.make({"mode":2,"c0":Color("834315a8"),"mid":0.12},Vector4.ZERO,0)
		_put(button,line,Rect2(indent-(7 if phone else 10),h*0.1,2.4,h*0.8))

func _trail(stage: Control,view: Vector2):
	if layout=="3":
		var shade:=FQPainted.make({"mode":2,"c0":Color("38201554"),"mid":0.38},Vector4.ZERO,0)
		_put(stage,shade,Rect2(-115,208,680,504) if phone else Rect2(746,-33,996,928))
	var logo:=_picture(stage,"ui/logo",Rect2(44,12,362,179) if phone else Rect2(104,14,610,301))
	if layout=="3" and ambience>=3:
		var gold:=ShaderMaterial.new()
		gold.shader=preload("res://workshop/gold.gdshader")
		logo.material=gold
		atmosphere.set("gold",gold)
	for i in 4:
		_option(stage,i,Rect2(36,306+i*79,378,69) if phone else Rect2(990,176+i*133,508,110),83 if phone else 119)
	var footer:=Control.new()
	_put(stage,footer,Rect2(-stage.position,view))
	var width:=view.x
	var y:=view.y-64
	var strip:=ColorRect.new()
	strip.color=Color("2d190db0")
	_put(footer,strip,Rect2(0,y,width,64))
	_caption(footer,Rect2(0,y+1,width,23),"Alpha v%s    ·    %d characters    ·    Easy, Hard and Chaos"%[FQData.VERSION,FQData.ALPHA.characters.size()],14 if phone else 17,"bold",false,true)
	var note:="Community fan concept. All characters belong to their respective creators."
	note+=("\n" if phone else " ")+"Fictional gameplay attributes."
	_caption(footer,Rect2(0,y+22,width,38),note,13 if phone else 16,"body",false,true)
