## F6. Compare silhouettes without changing the Field Guide detail panel.
extends "res://workshop/compendium.gd"

const EDGE=preload("res://workshop/portrait_edge.gdshader")

var treatment:=2

func _ready():
	for arg in OS.get_cmdline_user_args():
		if arg.begins_with("--cards="): treatment=clampi(arg.get_slice("=",1).to_int(),1,3)
	super._ready()

func _choose(index: int):
	if index<1 or index>3 or index==treatment: return
	var offset:=viewport_list.scroll_vertical
	treatment=index
	show_screen("characters")
	viewport_list.set_deferred("scroll_vertical",offset)

func _tabs(board: Control):
	var step:=137 if phone else 168
	for i in 3:
		var title:="%d  %s"%[i+1,["Subtle","Expressive","Bold"][i]]
		_action(board,Rect2((5 if phone else 378)+step*i,69 if phone else 16,step-9,44),title,_choose.bind(i+1),treatment==i+1)

func _characters(page: MarginContainer):
	super._characters(page)
	if not phone:
		viewport_list.position.x-=18
		viewport_list.size.x+=18

func _draw_grid():
	super._draw_grid()
	# Leave room inside the scrolling viewport for the first row and between rows.
	var extra:=0
	for i in cards.size():
		var row:=floori(float(i)/(3 if phone else 2))
		extra=(13 if phone else 20)+row*(12 if phone else 10)
		if not phone: cards[i].position.x+=18
		cards[i].position.y+=extra
	results.custom_minimum_size.y+=extra

func _entry(c: Dictionary,r: Rect2) -> Button:
	var b:=super._entry(c,r)
	var pics: Array[TextureRect]=[]
	var labels: Array[Label]=[]
	for child in b.get_children():
		if child is TextureRect: pics.append(child)
		if child is Label: labels.append(child)
	var pic:=pics[0]
	var ink:=Control.new()
	ink.mouse_filter=Control.MOUSE_FILTER_IGNORE
	ink.draw.connect(_card_ink.bind(ink,r.size,FQMenu.accent(c.element)))
	b.add_child(ink)
	b.move_child(ink,pic.get_index())
	var base:=r.size.y-(25 if phone else 0)
	var rise:=roundf(base*float([0.05,0.12,0.20][treatment-1]))
	var height:=base+rise+8
	var width:=height*pic.texture.get_width()/pic.texture.get_height()
	pic.stretch_mode=TextureRect.STRETCH_SCALE
	pic.size=Vector2(width,height)
	var cx:=r.size.x/2 if phone else (55.0 if treatment==3 else 58.0)
	pic.position=Vector2(roundf(cx-width/2),-rise)
	var art: FQPainted=b.get_meta("art")
	var mat:=ShaderMaterial.new()
	mat.shader=EDGE
	for key in ["pad","seed","grain","rough","radii"]:
		mat.set_shader_parameter(key,art.mat.get_shader_parameter(key))
	mat.set_shader_parameter("origin",pic.position)
	mat.set_shader_parameter("card",r.size)
	mat.set_shader_parameter("mobile",phone)
	pic.material=mat
	b.set_meta("portrait_material",mat)
	if phone:
		for i in [1,2]:
			var disc:=Control.new()
			disc.mouse_filter=Control.MOUSE_FILTER_IGNORE
			disc.draw.connect(_disc.bind(disc,pics[i].position+Vector2(10,10)))
			b.add_child(disc)
			b.move_child(disc,pics[i].get_index())
		return b
	var span:=r.size.x-128
	labels[0].position=Vector2(118,12)
	labels[0].size.x=span
	labels[0].add_theme_color_override("font_color",FQMenu.INK)
	labels[0].horizontal_alignment=HORIZONTAL_ALIGNMENT_CENTER
	for i in [1,2]:
		var label:=labels[i]
		var mid: float=118+(span+4)*(i-1)/2+(span-4)/4
		var text_width:=label.get_theme_font("font").get_string_size(label.text,HORIZONTAL_ALIGNMENT_LEFT,-1,label.get_theme_font_size("font_size")).x
		var start:=roundf(mid-(26+text_width)/2)
		pics[i].position=Vector2(start,60)
		label.position=Vector2(start+26,57)
		label.size.x=ceilf(text_width)+2
	return b

func _disc(layer: Control,center: Vector2):
	layer.draw_circle(center,12,Color("fff4d8ee"),true,-1,true)

func _card_ink(layer: Control,s: Vector2,accent: Color):
	var brown:=Color("633918")
	if phone:
		_rule(layer,Vector2(s.x/2,s.y-25),s.x*0.41,Color(brown,0.6),false)
		return
	var span:=s.x-128
	_rule(layer,Vector2(118+span/2,50),span/2,Color(brown,0.55),false)
	_wash(layer,Rect2(118,56,(span-4)/2,30),Color(accent,0.14))
	_wash(layer,Rect2(118+(span+4)/2,56,(span-4)/2,30),Color(brown,0.10))
