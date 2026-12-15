## F6. Compare one selected character with 0–6 or the tabs. Only this roster uses the study fonts.
extends "res://workshop/characters.gd"

const PAIRS:=[
	["Alegreya","",""],
	["Cinzel","cinzel-latin-700-normal","source-sans-3"],
	["Cormorant","cormorant-garamond-latin-600-normal","lora"],
	["Grenze","grenze-latin-700-normal","nunito-sans"],
	["G + Corm.","grenze-latin-700-normal","cormorant-garamond"],
	["G + Lora","grenze-latin-700-normal","lora"],
	["G + Lora","grenze-latin-700-normal","lora"]]
const NUMBER_KEYS:=[KEY_0,KEY_1,KEY_2,KEY_3,KEY_4,KEY_5,KEY_6]
const PAD_KEYS:=[KEY_KP_0,KEY_KP_1,KEY_KP_2,KEY_KP_3,KEY_KP_4,KEY_KP_5,KEY_KP_6]
var pairing:=0
var faces: Dictionary={}

func _ready():
	concept=1
	super._ready()

func _input(event: InputEvent):
	if outgoing or screen!="characters" or is_instance_valid(_profile):
		super._input(event)
		return
	if not event is InputEventKey or not event.pressed or event.echo: return
	if event.ctrl_pressed or event.alt_pressed or event.meta_pressed: return
	if get_viewport().gui_get_focus_owner() is LineEdit:
		if event.keycode==KEY_ESCAPE:
			get_viewport().gui_release_focus()
			get_viewport().set_input_as_handled()
		return
	for code in [event.physical_keycode,event.keycode]:
		var index:=maxi(NUMBER_KEYS.find(code),PAD_KEYS.find(code))
		if index>=0:
			get_viewport().set_input_as_handled()
			_choose(index)
			return
	if event.keycode==KEY_F11: super._input(event)

func _choose(index: int):
	if index==pairing: return
	var scroll:=viewport_list.scroll_vertical
	pairing=index
	show_screen("characters")
	viewport_list.set_deferred("scroll_vertical",scroll)

func _tabs(board: Control):
	var step:=59 if phone else 116
	for i in PAIRS.size():
		var title:=str(i) if phone else "%d · %s"%[i,PAIRS[i][0]]
		_action(board,Rect2((4 if phone else 318)+step*i,69 if phone else 16,step-8,44),title,_choose.bind(i),pairing==i)
		var tab: Button=board.get_child(-1)
		var digits: String="Grenze" if i in [4,6] else "Nunito Sans"
		tab.tooltip_text=title if i<4 else "Grenze / %s · %s numbers"%[PAIRS[i][2].capitalize(),digits]

func _face(kind: String) -> Font:
	if not pairing: return FQMenu.font(kind)
	var pair: Array=PAIRS[pairing]
	var weights:={"body":"400-normal","bold":"700-normal","italic":"400-italic"}
	if pairing==4: weights={"body":"600-normal","bold":"700-normal","italic":"600-italic"}
	var stem: String=pair[1]
	if kind=="numbers": stem="nunito-sans-latin-700-normal"
	elif kind!="display": stem=pair[2]+"-latin-"+weights[kind]
	if not faces.has(stem):
		var f: Font=load("res://workshop/typefaces/"+stem+".woff2")
		var fallback:=FontVariation.new()
		fallback.base_font=f
		fallback.fallbacks=[FQMenu.font("bold" if kind=="numbers" else kind)]
		faces[stem]=fallback
	return faces[stem]

func _caption(parent: Control,r: Rect2,message: String,px: int,kind: String,left:=false,outside:=false):
	super._caption(parent,r,message,px,kind,left,outside)
	if pairing and screen=="characters":
		var l: Label=parent.get_child(-1)
		l.add_theme_font_override("font",_face(kind))

func _text(parent: Control,r: Rect2,s: String,px: int,kind:="display",color:=FQMenu.INK,center:=false) -> Label:
	var l:=super._text(parent,r,s,px,kind,color,center)
	if not pairing: return l
	var role:=kind
	if s.is_valid_int():
		role="display" if pairing in [4,6] else ("numbers" if pairing==5 else "bold")
		if parent is Button: px=22
	elif parent is Button and parent.accessibility_name==s:
		role="bold"
	var font:=_face(role)
	l.add_theme_font_override("font",font)
	# A label's cached minimum can still reflect Alegreya during a live switch.
	while px>11 and font.get_string_size(s,HORIZONTAL_ALIGNMENT_LEFT,-1,px).x>r.size.x-2:
		px-=1
	l.add_theme_font_size_override("font_size",px)
	l.size=r.size
	return l

func _field(c: Control) -> void:
	super._field(c)
	if pairing and screen=="characters":
		c.add_theme_font_override("font",_face("body"))

func _select(items: Array,current: String) -> OptionButton:
	var option:=super._select(items,current)
	if pairing and screen=="characters":
		option.get_popup().add_theme_font_override("font",_face("body"))
	return option
