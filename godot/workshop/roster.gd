## Field Guide stays fixed. Compare roster treatments with 1-3.
extends "res://workshop/compendium.gd"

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
		var title:="%d  %s"%[i+1,["Original","Field Guide","Nameplate"][i]]
		_action(board,Rect2((5 if phone else 378)+step*i,69 if phone else 16,step-9,44),title,_choose.bind(i+1),treatment==i+1)

func _entry(c: Dictionary,r: Rect2) -> Button:
	var b:=super._entry(c,r)
	if treatment==1: return b
	var ink:=Control.new()
	ink.mouse_filter=Control.MOUSE_FILTER_IGNORE
	ink.draw.connect(_card_ink.bind(ink,r.size,FQMenu.accent(c.element)))
	b.add_child(ink)
	for child in b.get_children():
		if child is TextureRect:
			b.move_child(ink,child.get_index())
			break
	for child in b.get_children():
		if child is Label and child.text==str(c.name):
			if treatment==3:
				child.add_theme_color_override("font_color",FQMenu.CREAM)
				child.horizontal_alignment=HORIZONTAL_ALIGNMENT_CENTER
			if not phone:
				child.position.y=12
				child.horizontal_alignment=HORIZONTAL_ALIGNMENT_CENTER
		elif not phone and (child is Label or child is TextureRect) and child.position.y in [46.0,49.0]:
			child.position.y+=10
	return b

func _card_ink(layer: Control,s: Vector2,accent: Color):
	var brown:=Color("633918")
	if phone:
		if treatment==3:
			_wash(layer,Rect2(4,s.y-26,s.x-8,23),brown)
		else:
			_rule(layer,Vector2(s.x/2,s.y-25),s.x*0.41,Color(brown,0.6),false)
			for x in [15,s.x-15]:
				layer.draw_circle(Vector2(x,16),13,Color("fff4d8dd"),true,-1,true)
		return
	if treatment==3:
		_wash(layer,Rect2(113,11,s.x-121,37),brown)
	else:
		layer.draw_circle(Vector2(57,56),45,Color(brown,0.09),true,-1,true)
		layer.draw_arc(Vector2(57,56),47,-1.15,1.15,48,Color(brown,0.55),1.4,true)
		_rule(layer,Vector2(213,50),95,Color(brown,0.55),false)
		_wash(layer,Rect2(115,56,89,29),Color(accent,0.14))
		_wash(layer,Rect2(208,56,s.x-218,29),Color(brown,0.10))
