## F6. Live desktop toolbar and staged phone filters. L toggles library ambience.
extends "res://workshop/popout.gd"

const Kit=preload("res://ui/trailhead/kit.gd")
const Mark=preload("res://ui/trailhead/field_mark.gd")
var kit:=Kit.new()
var roles:Array=[]
var draft:Dictionary={}
var opener:Button
var overlay:ColorRect
var roster_board:Control
var checkboxes:Array[Button]=[]
var controls:Dictionary={}
var saved_focus:Dictionary={}
const Library=preload("res://ambient/library.gd")
const Motion=preload("res://workshop/roster_motion.gd")
var building_roster:=false
var first_visit:=true
var sunlight:=ShaderMaterial.new()
var room:=Library.new()
var near_dust:Library
var library_time:=0.0
var living:=true

func _ready():
	super._ready()
	sunlight.shader=preload("res://ambient/library.gdshader")
	get_child(0).add_child(room)
	room.setup(get_viewport_rect().size,[])
	living=not opts.has("still")
	_update_library()

func _process(delta:float):
	if living and (screen=="characters" or is_instance_valid(outgoing)):
		library_time=fposmod(library_time+delta,24.0)
	_update_library()

func _update_library():
	var active:=living and (screen=="characters" or is_instance_valid(outgoing))
	if room.visible!=active or (room.get_parent().material==null and active):
		room.visible=active
		room.get_parent().material=sunlight if active else null
	if is_instance_valid(near_dust): near_dust.visible=active
	if not active: return
	var phase:=library_time/24.0
	sunlight.set_shader_parameter("phase",phase)
	room.sample_at(phase)
	if is_instance_valid(near_dust): near_dust.sample_at(phase)

func _input(event:InputEvent):
	if is_instance_valid(overlay):
		if event.is_action_pressed("ui_cancel"):
			get_viewport().set_input_as_handled()
			_close_filters()
		return
	if screen=="characters" and not is_instance_valid(_profile) and not outgoing:
		if event is InputEventKey and event.pressed and not event.echo and event.keycode==KEY_L and not search.has_focus() and not event.ctrl_pressed and not event.alt_pressed and not event.meta_pressed:
			living=not living
			get_viewport().set_input_as_handled()
			return
		if event.is_action_pressed("ui_cancel") and search.has_focus():
			search.release_focus()
			get_viewport().set_input_as_handled()
		elif event is InputEventKey and event.pressed and event.keycode==KEY_F and event.ctrl_pressed:
			search.grab_focus()
			search.select_all()
			get_viewport().set_input_as_handled()
		elif event is InputEventKey and event.keycode==KEY_F11: super._input(event)
		return
	super._input(event)

func _tabs(_board:Control):
	pass

func _characters(page:MarginContainer):
	if is_instance_valid(overlay): _close_filters()
	building_roster=true
	super._characters(page)
	building_roster=false
	first_visit=false
	var view:=get_viewport_rect().size
	room.extent=view
	room.unit=0.66 if phone else 1.0
	near_dust=Library.new()
	near_dust.foreground=true
	near_dust.setup(view,[])
	roster_board.get_parent().add_child(near_dust)
	# Use some of the bottom margin so the five playable rows fit at 16:9.
	if not phone: viewport_list.size.y+=12
	kit.scroll_style(viewport_list)
	if opts.has("filters") and opts.has("shot"): _show_filters.call_deferred()

func _paper(parent:Control,r:Rect2) -> Control:
	kit.paper(parent,r,false,0.17 if phone else 0.39)
	var content:=Control.new()
	_put(parent,content,r)
	return content

func _action(parent:Control,r:Rect2,caption:String,callback:Callable,selected:=false):
	_painted_action(parent,r,caption,callback,selected or caption=="View profile")

func _painted_action(parent:Control,r:Rect2,title:String,callback:Callable,primary:=false) -> Button:
	return kit.action(parent,r,title,callback,primary,18 if phone else 22)

func _field(c:Control):
	super._field(c)
	kit.field(c,phone)

func _option_field(parent:Control,r:Rect2,key:String,values:Array,state:Dictionary):
	var strings:=values if key=="element" else SORTS.values()
	var idx:=values.find(state[key])
	var box:=_select(strings,strings[maxi(idx,0)])
	box.accessibility_name=key.capitalize()
	box.get_popup().add_theme_constant_override("v_separation",18 if phone else 10)
	box.get_popup().add_theme_font_size_override("font_size",20)
	kit.mount_field(parent,box,r)
	box.item_selected.connect(func(i):
		state[key]="" if key=="element" and i==0 else values[i]
		if not phone: _draw_grid())
	controls[key]=box

func _toggle(parent:Control,r:Rect2,state:Dictionary):
	controls.all=kit.toggle(parent,r,"Show all characters" if phone else "Show all",state.all,func(on):
		state.all=on
		if not phone:
			include_future=on
			_draw_grid())

func _tools(parent:Control,w:float) -> float:
	roster_board=parent
	controls.clear()
	var toolbar:=Control.new()
	_put(parent,toolbar,Rect2(0,74,w,68))
	kit.paper(toolbar,Rect2(0,0,w,68),true)
	search=LineEdit.new()
	search.placeholder_text="Search characters…"
	search.text=char_filters.q
	search.accessibility_name="Search characters"
	_field(search)
	kit.mount_field(toolbar,search,Rect2(12,11,245 if phone else 283,46))
	search.text_changed.connect(func(q):
		char_filters.q=q.strip_edges()
		_draw_grid())
	count_label=_text(toolbar,Rect2(1045,11,200,46),"",20,"bold",Kit.INK,true)
	count_label.visible=not phone
	if phone:
		opener=_painted_action(toolbar,Rect2(269,11,133,46),_filter_title(),_show_filters)
	else:
		_option_field(toolbar,Rect2(307,11,166,46),"element",["All elements"]+FQData.ELEMENTS.keys(),char_filters)
		opener=kit.target(toolbar,Rect2(485,11,170,46),"Roles")
		opener.flat=false
		_field(opener)
		_mount_field_art(opener)
		opener.pressed.connect(_show_filters)
		_option_field(toolbar,Rect2(667,11,193,46),"sort",SORTS.keys(),char_filters)
		_toggle(toolbar,Rect2(878,11,151,46),{"all":include_future})
	return 160

func _mount_field_art(b:Button):
	b.text=_filter_title()
	b.alignment=HORIZONTAL_ALIGNMENT_LEFT
	Mark.attach(b,"arrow",Rect2(b.size.x-34,0,24,b.size.y))
	kit.accent(b,Kit.NORMAL,Rect2(-1,b.size.y-18,59,19))

func _filter_title() -> String:
	if not phone:
		if roles.is_empty(): return "All roles"
		return str(roles[0]) if roles.size()==1 else "%d roles"%roles.size()
	var n:=roles.size()+int(char_filters.element!="")+int(include_future)+int(char_filters.sort!="available")
	return "Filters (%d)"%n if n else "Filters"

func _visible_characters() -> Array:
	var pool:=super._visible_characters()
	return pool if roles.is_empty() else pool.filter(func(c): return roles.has(c.role))

func _entry(c:Dictionary,r:Rect2) -> Button:
	var b:=super._entry(c,r)
	Motion.wrap(b)
	return b

func _inspect(c:Dictionary):
	if not c.is_empty():
		var before:=chosen
		super._inspect(c)
		if before!="" and before!=chosen and not building_roster and not opts.has("shot"):
			var names:=cards.map(func(b): return b.get_meta("hero"))
			var direction:=1 if names.find(chosen)>names.find(before) else -1
			Motion.selection(detail,FQUi.tex(FQSkins.image_of(FQData.character(before))),direction,phone)
		return
	chosen=""
	FQUi.clear(detail)
	for b in cards: _style_entry(b)
	var w:=414 if phone else 554
	var y:=40 if phone else 220
	kit.text(detail,"No matches" if cards.is_empty() else "Coming soon",Rect2(26,y,w-52,42),30,true)
	_painted_action(detail,Rect2(w/2-92,y+52,184,46),"Clear filters",_clear_all)

func _draw_grid():
	var animate:=not opts.has("shot") and not is_instance_valid(_profile)
	var previous:=Motion.remember(cards,results) if animate and not building_roster else {}
	super._draw_grid()
	if cards.is_empty():
		# The detail panel already explains the empty state and offers recovery.
		FQUi.clear(results)
	if animate:
		var enter:=building_roster and (first_visit or is_instance_valid(outgoing))
		var delay:=0.28 if is_instance_valid(outgoing) else 0.0
		if enter:
			Motion.reveal(detail,Vector2(0,7),0.22,delay)
		if enter or not building_roster:
			Motion.arrange(cards,results,previous,enter,3 if phone else 2,delay)
	if is_instance_valid(overlay):
		for node in detail.find_children("*","Button",true,false):
			node.focus_mode=Control.FOCUS_NONE

func _clear_all():
	roles.clear()
	include_future=false
	char_filters.merge({"element":"","role":"","sort":"available","q":""},true)
	show_screen("characters")

func _show_filters():
	if is_instance_valid(overlay): return
	draft={"element":char_filters.element,"sort":char_filters.sort,"all":include_future,"roles":roles.duplicate()}
	var view:=get_viewport_rect().size
	overlay=ColorRect.new()
	overlay.color=Color("2b140ad9") if phone else Color.TRANSPARENT
	overlay.size=view
	add_child(overlay)
	overlay.gui_input.connect(func(e):
		if e is InputEventMouseButton and e.pressed: _close_filters())
	# A modal must not let keyboard focus travel to cards behind it.
	for node in roster_board.find_children("*","",true,false):
		if node is Control and node.focus_mode!=Control.FOCUS_NONE:
			saved_focus[node]=node.focus_mode
			node.focus_mode=Control.FOCUS_NONE
	if phone:
		_phone_fields()
	else:
		var r:=Rect2(opener.global_position+Vector2(0,51),Vector2(230,316))
		var box:=_surface_box(r)
		kit.paper(box,Rect2(Vector2.ZERO,r.size),true)
		_role_rows(box,Rect2(8,9,214,254))
		_painted_action(box,Rect2(11,268,208,40),"All roles",_clear_roles)
		checkboxes[0].grab_focus()

func _surface_box(r:Rect2) -> Control:
	var box:=Control.new()
	_put(overlay,box,r)
	box.mouse_filter=Control.MOUSE_FILTER_STOP
	return box

func _phone_fields():
	for node in overlay.get_children():
		overlay.remove_child(node)
		node.queue_free()
	var box:=_surface_box(Rect2((overlay.size-Vector2(414,664))/2,Vector2(414,664)))
	kit.paper(box,Rect2(0,0,414,664),false,0.31)
	kit.text(box,"Filters",Rect2(68,18,278,54),42,true)
	var cancel:=kit.target(box,Rect2(16,12,48,48),"Close filters")
	kit.text(cancel,"×",Rect2(0,0,48,48),35)
	cancel.pressed.connect(_close_filters)
	for i in 2:
		var x:=26+185*i
		kit.text(box,"Element" if i==0 else "Sort by",Rect2(x,83,176,32),24,true).horizontal_alignment=HORIZONTAL_ALIGNMENT_LEFT
		_option_field(box,Rect2(x,119,176,48),"element" if i==0 else "sort",["All elements"]+FQData.ELEMENTS.keys() if i==0 else SORTS.keys(),draft)
	kit.text(box,"Role",Rect2(26,182,156,35),25,true).horizontal_alignment=HORIZONTAL_ALIGNMENT_LEFT
	_role_rows(box,Rect2(26,220,362,256))
	_toggle(box,Rect2(28,480,358,48),draft)
	kit.divider(box,Rect2(70,538,274,19))
	_painted_action(box,Rect2(49,575,146,52),"Reset",_reset_draft)
	_painted_action(box,Rect2(211,575,161,52),"Apply",_apply_filters,true)
	controls.element.grab_focus()

func _role_rows(parent:Control,r:Rect2):
	checkboxes.clear()
	var frame:=Panel.new()
	frame.add_theme_stylebox_override("panel",FQMenu.box(Color("f3d9aa"),Color("c69a62"),1,10))
	_put(parent,frame,r)
	var scroll:=ScrollContainer.new()
	scroll.horizontal_scroll_mode=ScrollContainer.SCROLL_MODE_DISABLED
	scroll.follow_focus=true
	_put(parent,scroll,r.grow(-5))
	scroll.mouse_filter=Control.MOUSE_FILTER_STOP
	kit.scroll_style(scroll)
	var list:=VBoxContainer.new()
	list.size_flags_horizontal=Control.SIZE_EXPAND_FILL
	list.add_theme_constant_override("separation",1)
	scroll.add_child(list)
	for role in FQData.ROLES.keys():
		var b:=kit.checkbox(list,str(role),r.size.x-25,draft.roles.has(role))
		_symbol(b,FQUi.SIGILS[role],r.size.x-57,12,24)
		b.toggled.connect(_set_role.bind(role))
		checkboxes.append(b)

func _set_role(on:bool,role:String):
	if on: draft.roles.append(role)
	else: draft.roles.erase(role)
	if not phone:
		roles=draft.roles.duplicate()
		opener.text=_filter_title()
		_draw_grid()
		for card in cards: card.focus_mode=Control.FOCUS_NONE

func _clear_roles():
	for b in checkboxes: b.set_pressed_no_signal(false)
	draft.roles=[]
	roles=[]
	opener.text=_filter_title()
	_draw_grid()
	_close_filters()

func _reset_draft():
	draft={"element":"","sort":"available","all":false,"roles":[]}
	_phone_fields()

func _apply_filters():
	var previous:=viewport_list.scroll_vertical
	var same:bool=roles==draft.roles and char_filters.element==draft.element and char_filters.sort==draft.sort and include_future==draft.all
	roles=draft.roles.duplicate()
	char_filters.element=draft.element
	char_filters.sort=draft.sort
	include_future=draft.all
	_close_filters()
	if same: return
	var old:=opener
	opener=_painted_action(old.get_parent(),old.get_rect(),_filter_title(),_show_filters)
	old.queue_free()
	opener.grab_focus()
	_draw_grid()
	for b in cards:
		if b.get_meta("hero")==chosen:
			viewport_list.set_deferred("scroll_vertical",previous)
			viewport_list.ensure_control_visible.call_deferred(b)
			break

func _close_filters():
	if not is_instance_valid(overlay): return
	overlay.hide()
	overlay.queue_free()
	overlay=null
	checkboxes.clear()
	for node in saved_focus:
		if is_instance_valid(node): node.focus_mode=saved_focus[node]
	saved_focus.clear()
	if is_instance_valid(opener) and opener.is_inside_tree(): opener.grab_focus()
	if not phone:
		for card in cards: card.focus_mode=Control.FOCUS_ALL
		for node in detail.find_children("*","Button",true,false):
			node.focus_mode=Control.FOCUS_ALL
