## Roster profile. All five kit entries remain available, including both skills.
extends "res://ui/hero_sheet.gd"
class_name FQCharProfile

signal closed
signal skin_changed(name: String)
var roster := []
var skin_index := 0
var preview_side := 1
var slide_direction := 0
var slide: Tween
var window_motion: Tween
var closing:=false
var underline:TextureRect

static func open(host: Control, character: Dictionary, is_phone: bool, choices := []) -> FQCharProfile:
	var p := FQCharProfile.new()
	p.c = character
	p.phone = is_phone
	p._sync_skin()
	p.roster = choices.filter(FQData.is_playable)
	p.move = character.moves.size()+1
	host.add_child(p)
	p.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	var shade := ColorRect.new()
	shade.color = Color("190f07a8")
	shade.set_anchors_and_offsets_preset(PRESET_FULL_RECT)
	shade.gui_input.connect(func(e):
		if e is InputEventMouseButton and e.pressed and e.button_index==MOUSE_BUTTON_LEFT:
			p.close())
	p.add_child(shade)
	p.board = Control.new()
	p.board.mouse_filter = Control.MOUSE_FILTER_IGNORE
	p.add_child(p.board)
	p.resized.connect(p._build)
	p._build()
	if not (host is FQGame and host.opts.has("shot")):
		p._enter()
	return p


func _enter():
	modulate.a=0.0
	window_motion=create_tween().set_parallel().set_trans(Tween.TRANS_CUBIC).set_ease(Tween.EASE_OUT)
	window_motion.tween_property(self,"modulate:a",1.0,0.18)
	window_motion.tween_property(board,"scale",board.scale,0.22).from(board.scale*0.97)


func _select(i:int):
	if closing or i==move: return
	var last_x:=underline.position.x
	var direction:=signi(i-move)
	super._select(i)
	var glide:=underline.create_tween().set_trans(Tween.TRANS_CUBIC).set_ease(Tween.EASE_OUT)
	glide.tween_property(underline,"position:x",underline.position.x,0.15).from(last_x)
	for node in board.get_children():
		if not node.has_meta("ability_content"): continue
		var t:=node.create_tween().set_parallel().set_trans(Tween.TRANS_CUBIC).set_ease(Tween.EASE_OUT)
		t.tween_property(node,"position:x",node.position.x,0.15).from(node.position.x+direction*(7 if phone else 13))
		t.tween_property(node,"modulate:a",1.0,0.14).from(0.35)


func _sync_skin():
	preview_side = 1
	var worn := FQSkins.current(c)
	skin_index = FQSkins.skins_of(c).find_custom(func(sk): return sk.id == worn.id)


func _step_floof(delta_index: int):
	if roster.size()<2: return
	c = roster[posmod(roster.find(c)+delta_index,roster.size())]
	move = c.moves.size()+1
	expanded = -1
	_sync_skin()
	_build()


func _step_skin(direction: int):
	var skins := FQSkins.skins_of(c)
	if skins.size()<2: return
	slide_direction = direction
	skin_index = posmod(skin_index+direction,skins.size())
	var sk: Dictionary = skins[skin_index]
	if not FQSkins.locked(sk) and FQSkins.wearing(c)!=sk.id:
		FQSkins.wear(c,sk.id)
		skin_changed.emit(c.name)
	_build()


func _skin_rect(side:int,locked:bool) -> Rect2:
	if side!=0:
		return Rect2(70+44*side,88,72,96) if phone else Rect2(167+117*side,131,202,234)
	if locked:
		return Rect2(64,65,84,78) if phone else Rect2(126,83,284,263)
	return Rect2(39,66,134,136) if phone else Rect2(96,83,344,330)


func _skin_art(sk:Dictionary,side:int,from_side:int):
	var art := TextureRect.new()
	art.name="Portrait" if side==0 else ("LeftPreview" if side<0 else "RightPreview")
	art.texture=FQUi.tex(sk.image)
	art.expand_mode=TextureRect.EXPAND_IGNORE_SIZE
	art.stretch_mode=TextureRect.STRETCH_KEEP_ASPECT_CENTERED
	var locked:=FQSkins.locked(sk)
	if locked: art.modulate=Color.BLACK
	var target:=_skin_rect(side,locked)
	var alpha:=1.0 if side==0 else 0.4
	kit.place(board,art,target)
	art.modulate.a=alpha
	if slide_direction!=0:
		var start:=_skin_rect(from_side,locked)
		slide.tween_property(art,"position",target.position,0.25).from(start.position)
		slide.tween_property(art,"size",target.size,0.25).from(start.size)
		var start_alpha:=1.0 if from_side==0 else (0.4 if side==0 else 0.0)
		slide.tween_property(art,"modulate:a",alpha,0.25).from(start_alpha)


func _carousel():
	var skins:=FQSkins.skins_of(c)
	var sk:Dictionary=skins[skin_index]
	var locked:=FQSkins.locked(sk)
	if slide and slide.is_valid(): slide.kill()
	if slide_direction!=0:
		slide=create_tween().set_parallel().set_trans(Tween.TRANS_CUBIC).set_ease(Tween.EASE_OUT)
		preview_side=-slide_direction
	for side:int in [-1,1]:
		if skins.size()<2 or (skins.size()==2 and side!=preview_side): continue
		var neighbor:Dictionary=skins[posmod(skin_index+side,skins.size())]
		_skin_art(neighbor,side,0 if side==-slide_direction else side)
	_skin_art(sk,0,slide_direction)
	slide_direction=0
	if locked:
		var mark:=kit.text(board,"?",_skin_rect(0,true),33 if phone else 76,true)
		mark.add_theme_color_override("font_color",M.CREAM)
	var y:=202 if phone else 413
	var x:=26 if phone else 144
	var w:=160 if phone else 248
	if skins.size()>1:
		for direction in [-1,1]:
			var left:bool=direction<0
			var rect:=Rect2(x if left else x+w-44,y,44,44)
			var b:=kit.target(board,rect,"Previous skin" if left else "Next skin")
			buttons["skin_prev" if left else "skin_next"]=b
			M.surface(b,Rect2(4,4,36,36),0,M.GOLD)
			kit.text(b,"‹" if left else "›",Rect2(0,-2,44,44),30,true)
			b.pressed.connect(_step_skin.bind(direction))
			b.mouse_entered.connect(func(): b.modulate=Color("ffe2aa"))
			b.mouse_exited.connect(func(): b.modulate=Color.WHITE)
			b.focus_entered.connect(func(): b.get_child(0).modulate=Color("ffba63"))
			b.focus_exited.connect(func(): b.get_child(0).modulate=Color.WHITE)
	var caption:String="Locked" if locked else sk.name
	var count:="  %d/%d"%[skin_index+1,skins.size()]
	if phone:
		kit.text(board,caption,Rect2(x+40,y,81,24),16,true)
		kit.text(board,count.strip_edges(),Rect2(x+40,y+21,81,20),14)
	else:
		kit.text(board,caption+count,Rect2(x+44,y,w-88,44),21,true)
	if locked:
		var hint:=FQSkins.lock_text(sk).trim_prefix("[Locked] ")
		var box:=Rect2(24,144,164,58) if phone else Rect2(78,350,380,62)
		M.surface(board,box,0,Color("ffedce"))
		var split:=hint.find(" with ")
		if split>0:
			kit.text(board,hint.left(split),Rect2(box.position.x+3,box.position.y+4,box.size.x-6,24),15 if phone else 20)
			kit.text(board,hint.substr(split+1),Rect2(box.position.x+3,box.position.y+28,box.size.x-6,24),15 if phone else 20)
		else:
			kit.text(board,hint,box.grow(-3),15 if phone else 20)


func _identity():
	var x:=190 if phone else 59
	var w:=198 if phone else 418
	kit.text(board,c.name,Rect2(x,73 if phone else 453,w,48 if phone else 62),36 if phone else 54,true)
	kit.divider(board,Rect2(x+w*0.15,121 if phone else 516,w*0.7,12 if phone else 18))
	var labels:=["Element",c.role if FQUi.SUBCLASSES.has(c.name) else "Role","Weakness"]
	var icons:=[FQUi.element_icon(c.element),FQUi.role_sigil(c),FQUi.element_icon(c.weakness)]
	for i in 3:
		var r:=Rect2(x+142*i,542,134,52)
		if phone:
			r=[Rect2(x,137,86,46),Rect2(x+92,137,106,46),Rect2(x+51,189,96,46)][i]
		var value:String=[c.element,FQUi.SUBCLASSES.get(c.name,c.role),c.weakness][i]
		var fill:Color=[FQMenu.accent(c.element),Color("bd5632"),Color("c58527")][i]
		M.surface(board,r,0,Color(fill,0.12))
		var d:=19 if phone else 23
		var text_box:=Rect2(0,r.position.y+2,r.size.x-d-12,24 if phone else 27)
		var title:=kit.text(board,value,text_box,17 if phone else 21,true)
		var width:=ceilf(kit.DISPLAY.get_string_size(value,HORIZONTAL_ALIGNMENT_LEFT,-1,title.get_theme_font_size("font_size")).x)
		var left:=roundf(r.get_center().x-(d+4+width)/2)
		var icon:=FQUi.icon_rect(icons[i],d)
		icon.texture_filter=CanvasItem.TEXTURE_FILTER_LINEAR_WITH_MIPMAPS
		kit.place(board,icon,Rect2(left,roundf(text_box.get_center().y-d/2.0),d,d))
		title.size.x=width+1
		title.position.x=left+d+4
		var subtitle:=kit.text(board,labels[i],Rect2(r.position.x+3,r.end.y-23,r.size.x-6,21),15 if phone else 17)
		subtitle.add_theme_color_override("font_color",FQMenu.MUTED)


func _build():
	if closing or not board or size.x<1 or c.is_empty(): return
	if window_motion and window_motion.is_valid():
		window_motion.kill()
		modulate.a=1.0
	var focused:=""
	for key in buttons:
		if buttons[key].has_focus(): focused=key
	buttons.clear()
	for child in board.get_children():
		board.remove_child(child)
		child.queue_free()
	phone=size.x/size.y<1.13
	board.size=Vector2(420,746) if phone else Vector2(1200,752)
	board.scale=Vector2.ONE*minf(size.x/board.size.x,size.y/board.size.y)
	board.pivot_offset=board.size*0.5
	board.position=(size-board.size)*0.5
	kit.paper(board,Rect2(9,60,402,678) if phone else Rect2(22,65,1156,660),false,0.18 if phone else 0.46)
	buttons.back=kit.action(board,Rect2(24,5,111,44),"← Back",close,false,19)
	_carousel()
	_identity()
	if roster.size()>1:
		buttons.prev=kit.action(board,Rect2(33,669,172,46) if phone else Rect2(74,612,191,53),"‹ Previous Floof",_step_floof.bind(-1),false,17 if phone else 21)
		buttons.next=kit.action(board,Rect2(215,669,172,46) if phone else Rect2(278,612,191,53),"Next Floof ›",_step_floof.bind(1),false,17 if phone else 21)
	var rx:=25 if phone else 493
	var rw:=370 if phone else 652
	kit.paper(board,Rect2(rx,250,rw,84) if phone else Rect2(rx,102,rw,128),true)
	_stat_strip(rx,rw,282 if phone else 157,0,Color("985321"))
	var accent:=FQMenu.accent(c.element)
	var labels:=["Basic"]
	var abilities:=[c.basic]
	for i in c.moves.size():
		labels.append("Skill" if c.moves.size()==1 else "Skill "+(["I","II"][i] if i<2 else str(i+1)))
		abilities.append(c.moves[i])
	labels.append_array(["Ultimate","Passive"])
	abilities.append_array([c.ultimate,c.passive])
	var y:=336 if phone else 237
	var h:=46 if phone else 57
	var tw:=float(rw)/labels.size()
	kit.tab_rule(board,Rect2(rx,y+h-5,rw,4))
	for i in labels.size():
		var rect:=Rect2(rx+i*tw,y,tw,h)
		var tab:=kit.target(board,rect,labels[i])
		buttons["tab"+str(i)]=tab
		var title:=kit.text(tab,labels[i],Rect2(0,0,tw,h-5),17 if phone else 26,true)
		var selected:bool=i==move
		if selected:
			title.add_theme_color_override("font_color",accent)
			var stroke:=kit.accent(board,kit.PAINT,Rect2(rect.position.x+3,y+h-9,tw-6,10))
			underline=stroke
			stroke.material=ShaderMaterial.new()
			stroke.material.shader=preload("res://ui/trailhead/tab_tint.gdshader")
			stroke.modulate=accent
		var feedback:=func():
			title.add_theme_color_override("font_color",accent if selected or tab.is_hovered() or tab.has_focus() else kit.INK)
		for event in [tab.mouse_entered,tab.mouse_exited,tab.focus_entered,tab.focus_exited]:
			event.connect(feedback)
		tab.pressed.connect(_select.bind(i))
	var start:=board.get_child_count()
	_ability(abilities[move],labels[move],rx,rw,390 if phone else 310,(319 if roster.size()<2 else 266) if phone else 372,0,accent)
	for index in range(start,board.get_child_count()):
		var item:=board.get_child(index)
		if item is Label or item is ScrollContainer:
			item.set_meta("ability_content",true)
	if buttons.has(focused): buttons[focused].grab_focus()


func close() -> void:
	if closing: return
	closing=true
	if window_motion: window_motion.kill()
	board.mouse_behavior_recursive=Control.MOUSE_BEHAVIOR_DISABLED
	window_motion=create_tween().set_parallel().set_trans(Tween.TRANS_QUAD).set_ease(Tween.EASE_IN)
	window_motion.tween_property(self,"modulate:a",0.0,0.14)
	window_motion.tween_property(board,"scale",board.scale*0.97,0.14)
	window_motion.chain().tween_callback(func(): closed.emit(); queue_free())


func _unhandled_input(e: InputEvent) -> void:
	if e.is_action_pressed("ui_cancel"):
		close()
		get_viewport().set_input_as_handled()
