## F6. Use A/B/C or the workshop tabs. Home and Back retain the layered crossfade.
extends "res://workshop/transitions.gd"

const TYPES:=["Gallery","Compendium","Archive"]
const FX=preload("res://ui/feedback/parchment_response.gd")
var concept:=0
var include_future:=false
var filters_open:=false
var chosen:=""
var results: Control
var detail: Control
var count_label: Label
var viewport_list: ScrollContainer
var cards: Array[Button]=[]
var list_width: float
var search: LineEdit

func _ready():
	opts.menu="characters"
	super._ready()
	# The desk is the root backdrop. Keep the roster transparent for the layered fade.
	get_child(0).texture=preload("res://workshop/guild.png")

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
	var i:=[KEY_A,KEY_B,KEY_C].find(event.keycode)
	if i>=0:
		get_viewport().set_input_as_handled()
		_switch(i)
	elif event.keycode==KEY_F11: super._input(event)

func _switch(i: int):
	concept=i
	show_screen("characters")

func _action(parent: Control,r: Rect2,caption: String,callback: Callable,selected:=false):
	var b:=FQMenu.button("",false,16 if phone else 20,r.size.y,4)
	b.accessibility_name=caption
	b.position=r.position
	b.size=r.size
	if selected: FQMenu.button_color(b,Color("683e23"),FQMenu.CREAM)
	_text(b,Rect2(Vector2.ZERO,r.size),caption,16 if phone else 20,"display",FQMenu.CREAM if selected else FQMenu.INK,true)
	b.pressed.connect(callback)
	if not selected: FX.new().setup(b,null,0)
	parent.add_child(b)

func _text(parent: Control,r: Rect2,s: String,px: int,kind:="display",color:=FQMenu.INK,center:=false) -> Label:
	var l:=FQMenu.text(s,kind,px,color)
	l.vertical_alignment=VERTICAL_ALIGNMENT_CENTER
	if center: l.horizontal_alignment=HORIZONTAL_ALIGNMENT_CENTER
	while px>12 and l.get_minimum_size().x>r.size.x:
		px-=1
		l.add_theme_font_size_override("font_size",px)
	_put(parent,l,r)
	return l

func _paper(parent: Control,r: Rect2) -> Control:
	var panel:=FQMenu.panel(0,0,0)
	_put(parent,panel,r)
	var surface:=Control.new()
	surface.mouse_filter=Control.MOUSE_FILTER_IGNORE
	panel.add_child(surface)
	return surface

func _tabs(board: Control):
	var step:=137 if phone else 168
	for i in 3:
		_action(board,Rect2((5 if phone else 378)+step*i,69 if phone else 16,step-9,44),TYPES[i],_switch.bind(i),i==concept)

func _characters(page: MarginContainer):
	for side in ["top","bottom","left","right"]: page.add_theme_constant_override("margin_"+side,0)
	var view:=get_viewport_rect().size
	var canvas:=Control.new()
	canvas.custom_minimum_size=view
	page.add_child(canvas)
	var shade:=ColorRect.new()
	shade.color=Color("2a190d39")
	_put(canvas,shade,Rect2(Vector2.ZERO,view))
	var width:=414.0 if phone else 1260.0
	var board:=Control.new()
	_put(canvas,board,Rect2((view.x-width)/2,0,width,view.y))
	_caption(board,Rect2(0,10,width,52),"Characters",32 if phone else 44,"display",true,true)
	_action(board,Rect2(width-96,14,96,44),"Back",func(): show_screen("home"))
	_tabs(board)
	var top:=_tools(board,width)
	var h:=view.y-top-(16 if phone else 36)
	var area:=Rect2(0,top,width,h)
	if concept==1:
		var hero:=Rect2(0,top,width,174) if phone else Rect2(706,top,554,h)
		detail=_paper(board,hero)
		if phone: area=Rect2(0,top+187,width,h-187)
		else: area.size.x=670
	if concept==2:
		if phone:
			_paper(board,area)
		else:
			var leaf:=Vector2(area.size.x/2-3,area.size.y)
			_paper(board,Rect2(area.position,leaf))
			_paper(board,Rect2(area.position+Vector2(leaf.x+6,0),leaf))
		area=area.grow(-10 if phone else -22)
	viewport_list=ScrollContainer.new()
	viewport_list.horizontal_scroll_mode=ScrollContainer.SCROLL_MODE_DISABLED
	viewport_list.follow_focus=true
	viewport_list.position=area.position
	viewport_list.size=area.size
	board.add_child(viewport_list)
	results=Control.new()
	results.mouse_filter=Control.MOUSE_FILTER_IGNORE
	viewport_list.add_child(results)
	list_width=area.size.x-14
	_draw_grid()

func _tools(board: Control,w: float) -> float:
	var top:=125 if phone else 82
	var panel:=_paper(board,Rect2(0,top,w,117 if phone and filters_open else 62))
	search=LineEdit.new()
	search.placeholder_text="Search characters…"
	search.text=char_filters.q
	search.clear_button_enabled=true
	_field(search)
	search.position=Vector2(12,9)
	search.size=Vector2(174 if phone else 240,44)
	search.text_changed.connect(func(q): char_filters.q=q; _draw_grid())
	panel.add_child(search)
	if phone:
		_action(panel,Rect2(195,9,92,44),"Filters",_toggle_filters,filters_open)
	if not phone or filters_open:
		var options:=[["Element"]+FQData.ELEMENTS.keys(),["Role"]+FQData.ROLES.keys(),SORTS.values()]
		for i in 3:
			var idx: int=SORTS.keys().find(char_filters.sort) if i==2 else options[i].find(char_filters[["element","role"][i]])
			var field:=_select(options[i],options[i][maxi(0,idx)])
			field.fit_to_longest_item=false
			field.focus_mode=Control.FOCUS_ALL
			field.position=Vector2(12+130*i,62) if phone else Vector2(268+184*i,9)
			field.size=Vector2(126 if phone else 170,44)
			field.item_selected.connect(_filter.bind(i,options[i]))
			panel.add_child(field)
	_action(panel,Rect2(295 if phone else 840,9,107 if phone else 172,44),"Show less" if include_future else "Show all",_pool)
	count_label=_text(panel,Rect2(1020,8,214,46),"",18,"bold",FQMenu.MUTED,true)
	count_label.visible=not phone
	return top+(132 if filters_open and phone else 78)

func _toggle_filters():
	filters_open=not filters_open
	_switch(concept)

func _pool():
	include_future=not include_future
	_switch(concept)

func _filter(idx: int,which: int,items: Array):
	if which==2: char_filters.sort=SORTS.keys()[idx]
	else: char_filters[["element","role"][which]]=items[idx] if idx else ""
	_draw_grid()

func _visible_characters() -> Array:
	var entries:=super._visible_characters()
	return entries if include_future else entries.filter(func(c): return FQData.is_playable(c))

func _draw_grid():
	FQUi.clear(results)
	cards.clear()
	viewport_list.scroll_vertical=0
	var entries:=_visible_characters()
	count_label.text="%d of %d characters"%[entries.size(),FQData.characters.size()]
	var columns: int=([3,3,1] if phone else [5,2,2])[concept]
	var gap:=9.0 if phone else (46.0 if concept==2 else 18.0)
	var w:=floorf((list_width-gap*(columns-1)-12)/columns)
	var h: float=([151,107,105] if phone else [307,113,117])[concept]
	var rows:=ceili(entries.size()/float(columns))
	var spacing:=12.0 if concept==2 else gap
	results.custom_minimum_size=Vector2(list_width,maxf(90,rows*(h+spacing)-spacing+12))
	if entries.is_empty():
		_caption(results,Rect2(0,12,list_width,44),"No characters match.",20,"bold",false,concept!=2)
	var current: Dictionary={}
	for i in entries.size():
		var c: Dictionary=entries[i]
		if FQData.is_playable(c) and (current.is_empty() or chosen==c.name): current=c
		var r:=Rect2(6+(i%columns)*(w+gap),6+floori(i/float(columns))*(h+spacing),w,h)
		cards.append(_entry(c,r))
	if concept==1: _inspect(current)

func _symbol(parent: Control,texture: Texture2D,x: float,y: float,d: float):
	var pic:=TextureRect.new()
	pic.texture=texture
	pic.texture_filter=CanvasItem.TEXTURE_FILTER_LINEAR_WITH_MIPMAPS
	pic.expand_mode=TextureRect.EXPAND_IGNORE_SIZE
	pic.stretch_mode=TextureRect.STRETCH_KEEP_ASPECT_CENTERED
	_put(parent,pic,Rect2(x,y,d,d))

func _entry(c: Dictionary,r: Rect2) -> Button:
	var b:=FQMenu.button("",false,16,r.size.y,0)
	b.position=r.position
	b.size=r.size
	b.accessibility_name="%s, %s, %s"%[c.name,c.element,FQUi.role_caption(c)]
	b.tooltip_text=b.accessibility_name
	var w:=r.size.x
	var h:=r.size.y
	var available:=FQData.is_playable(c)
	var accent:=FQMenu.accent(c.element)
	var portrait:=FQSkins.image_of(c)
	var role:=FQUi.role_sigil(c)
	var element:=FQUi.element_icon(c.element)
	var name_text:=str(c.name)
	if concept==0 or (phone and concept==1):
		var compact:=concept==1
		var foot:=26 if compact else (34 if phone else 54)
		var d:=20 if compact else (25 if phone else 38)
		_picture(b,portrait,Rect2(4,4,w-8,h-foot-3))
		_symbol(b,element,5,6,d)
		_symbol(b,role,w-d-5,6,d)
		_text(b,Rect2(4,h-foot,w-8,foot-2),name_text,16 if phone else 27,"display",FQMenu.INK,true)
	else:
		var x:=h+6
		_picture(b,portrait,Rect2(6,5,h-10,h-10))
		_text(b,Rect2(x,10,w-x-9,34),name_text,23 if phone else 26)
		_symbol(b,element,x,49,22)
		_text(b,Rect2(x+25,46,68,28),c.element,16,"bold",accent)
		_symbol(b,role,x+93,49,22)
		_text(b,Rect2(x+118,46,w-x-123,28),c.role,16,"bold")
		if concept==2:
			if available:
				_text(b,Rect2(x,h-33,w-x-8,27),c.ultimate.name,18,"italic",FQMenu.MUTED)
			if not phone:
				_text(b,Rect2(w-140,16,130,24),"Weakness",16,"bold",FQMenu.MUTED,true)
				_symbol(b,FQUi.element_icon(c.weakness),w-90,44,30)
				_text(b,Rect2(w-140,74,130,26),c.weakness,17,"bold",FQMenu.accent(c.weakness),true)
			var rule:=ColorRect.new()
			rule.color=Color("89532155")
			_put(b,rule,Rect2(12,h+4,w-24,1))
	var badge: String=FQSkins.ascended_of(c) if available else "Coming soon"
	if badge=="" and c.get("limited"): badge="Limited"
	if badge!="":
		var badge_rect:=Rect2(6,h-24,h-12,20)
		if concept==0: badge_rect=Rect2(6,h-(53 if phone else 83),w-12,20)
		elif phone and concept==1: badge_rect=Rect2(6,h-46,w-12,20)
		var tag:=_text(b,badge_rect,badge,14,"bold",FQMenu.CREAM,true)
		tag.add_theme_stylebox_override("normal",FQMenu.box(Color("573219ed"),Color.TRANSPARENT,0))
	b.disabled=not available
	if not available: b.mouse_default_cursor_shape=Control.CURSOR_ARROW
	b.set_meta("hero",c.name)
	b.pressed.connect(func():
		if concept==1: _inspect(c)
		else: _open_profile(c))
	results.add_child(b)
	_style_entry(b)
	for event in [b.mouse_entered,b.mouse_exited,b.focus_entered,b.focus_exited,b.button_up]:
		event.connect(_style_entry.bind(b))
	return b

func _style_entry(b: Button):
	var art: FQPainted=b.get_meta("art")
	var selected: bool=concept==1 and chosen==b.get_meta("hero")
	var hot:=not b.disabled and (selected or b.is_hovered() or b.has_focus())
	art._apply({"c0":Color("fff0b8") if hot else Color("fff3d4"),
		"c1":Color("f6c361") if hot else FQMenu.PAPER,
		"c2":Color("d98736") if hot else Color("d4a669"),
		"rim_color":Color("ad6417") if hot else Color("80502b"),
		"rim_width":3.0 if hot else 1.4,"shadow_alpha":0.0 if concept==2 else 0.35})
	art.visible=concept!=2 or hot

const STATS_Y:=490

func _identity_box(index:int) -> Rect2:
	var center:=282 if phone else 277
	return Rect2(center-112+114*index,56 if phone else 436,110,34)

func _identity_pair(index:int,icon:Texture2D,title:String,color:Color):
	var box:=_identity_box(index)
	var label:=_text(detail,Rect2(box.position,Vector2(box.size.x-32,34)),title,18,"bold",color)
	var width:=ceilf(label.get_theme_font("font").get_string_size(title,HORIZONTAL_ALIGNMENT_LEFT,-1,label.get_theme_font_size("font_size")).x)
	var x:=roundf(box.get_center().x-(width+29)/2)
	_symbol(detail,icon,x,box.position.y+5,24)
	label.position.x=x+29
	label.size.x=width+1

func _inspect(c: Dictionary):
	FQUi.clear(detail)
	chosen=c.get("name","")
	for b in cards: _style_entry(b)
	if c.is_empty():
		_text(detail,Rect2(12,20,360,40),"No playable characters",22)
		return
	var accent:=FQMenu.accent(c.element)
	_picture(detail,FQSkins.image_of(c),Rect2(8,10,149,154) if phone else Rect2(60,12,434,374))
	var x:=163 if phone else 34
	var w:=239 if phone else 486
	_text(detail,Rect2(x,8 if phone else 381,w,44),c.name,28 if phone else 38,"display",FQMenu.INK,true)
	_identity_pair(0,FQUi.element_icon(c.element),c.element,accent)
	_identity_pair(1,FQUi.role_sigil(c),c.role,FQMenu.INK)
	if not phone:
		var stats:=FQB.get_stats(c)
		for i in 6:
			var key: String=["hp","atk","matk","def","mdef","spd"][i]
			_text(detail,Rect2(30+83*i,STATS_Y+4,80,24),key.to_upper(),15,"bold",FQMenu.MUTED,true)
			_text(detail,Rect2(30+83*i,STATS_Y+29,80,35),FQU.n(stats[key]),26,"display",FQMenu.INK,true)
	var button_y:=106.0 if phone else STATS_Y+92.0
	_action(detail,Rect2(x,button_y,w,46 if phone else 58),"View profile",_open_profile.bind(c))
