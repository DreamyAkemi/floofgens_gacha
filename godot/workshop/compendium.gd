## F6. Compare the detail panel while keeping the same roster and type.
extends "res://workshop/typography.gd"

const PANEL_NAMES:=["Original","Refined","Field Guide","Elemental"]
var study:=2

func _ready():
	pairing=4
	for arg in OS.get_cmdline_user_args():
		if arg.begins_with("--study="): study=clampi(arg.get_slice("=",1).to_int(),0,3)
	super._ready()

func _choose(index: int):
	if index>3 or index==study: return
	var offset:=viewport_list.scroll_vertical
	study=index
	show_screen("characters")
	viewport_list.set_deferred("scroll_vertical",offset)

func _tabs(board: Control):
	var step:=104 if phone else 158
	for i in PANEL_NAMES.size():
		var title: String=PANEL_NAMES[i] if phone else "%d  %s"%[i,PANEL_NAMES[i]]
		_action(board,Rect2((3 if phone else 314)+step*i,69 if phone else 16,step-7,44),title,_choose.bind(i),study==i)

func _inspect(c: Dictionary):
	super._inspect(c)
	if study==0 or c.is_empty(): return
	var ink:=Control.new()
	ink.mouse_filter=Control.MOUSE_FILTER_IGNORE
	ink.draw.connect(_illustrate.bind(ink,FQMenu.accent(c.element)))
	detail.add_child(ink)
	detail.move_child(ink,0)
	if phone: return
	for node in detail.get_children():
		if node is Label and node.position.y==381: node.position.y-=7
		if node is Label and node.position.y==STATS_Y+4:
			node.add_theme_font_size_override("font_size",17)
		if node is Label and node.position.y==STATS_Y+29:
			node.position.y-=4
			node.add_theme_font_size_override("font_size",29)

func _rule(layer: Control,center: Vector2,span: float,tint: Color,leaf: bool):
	for side in [-1,1]:
		var start:=center+Vector2(12*side if leaf else 0,0)
		layer.draw_colored_polygon(PackedVector2Array([start+Vector2.UP,start+Vector2.DOWN,center+Vector2(span*side,0)]),tint)
		if leaf:
			var tip:=center+Vector2(side*9,-4)
			layer.draw_colored_polygon(PackedVector2Array([center+Vector2(0,3),center+Vector2(side*2,-2),tip,center+Vector2(side*6,2)]),tint)

func _wash(layer: Control,rect: Rect2,tint: Color):
	var box:=StyleBoxFlat.new()
	box.bg_color=tint
	box.set_corner_radius_all(7)
	layer.draw_style_box(box,rect)

func _illustrate(layer: Control,accent: Color):
	var hue:=accent if study==3 else Color("895121")
	var line:=Color(hue,0.65)
	var cx:=282 if phone else 277
	if study==1:
		_rule(layer,Vector2(cx,50 if phone else 430),102 if phone else 164,line,false)
	else:
		var origin:=Vector2(82,90) if phone else Vector2(277,202)
		var radius:=66.0 if phone else 171.0
		layer.draw_circle(origin,radius,Color(hue,0.13 if study==3 else 0.06),true,-1,true)
		for angle in [0.0,PI]:
			layer.draw_arc(origin,radius+4,angle-1.04,angle+1.04,64,line,1.6,true)
		_rule(layer,Vector2(cx,49 if phone else 429),110 if phone else 195,line,true)
		_wash(layer,_identity_box(0),Color(accent,0.14))
		_wash(layer,_identity_box(1),Color(hue,0.10))
		if study==3:
			_wash(layer,Rect2(cx-119,9,238,37) if phone else Rect2(85,380,384,44),Color(hue,0.17))
	if phone: return
	if study!=1:
		_wash(layer,Rect2(28,STATS_Y,498,68),Color(hue,0.09))
	for i in range(1,6):
		var x:=28+83*i
		layer.draw_line(Vector2(x,STATS_Y+12),Vector2(x,STATS_Y+56),Color(hue,0.32),1.0,true)
	if study==3:
		_rule(layer,Vector2(cx,STATS_Y+70),221,line,false)
