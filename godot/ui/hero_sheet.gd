## Shared responsive character sheet. Workshop and roster supply their own actions.
extends Control
const M := preload("res://ui/mix_materials.gd")
var kit:=preload("res://ui/trailhead/kit.gd").new()
const MIX := 2
var treatment := MIX
var c: Dictionary
var party := []
var move := 2
var expanded := -1
var phone := false
var board: Control
var buttons := {}

func _navigation(): pass
func _next(): pass
func _wear(): pass
func _portrait() -> String: return FQSkins.image_of(c)
func _party_key(): return c.name
func _moves() -> Array: return c.moves
func _can_wear() -> bool: return FQSkins.skins_of(c).size()>1

func _select(i: int):
	move=i
	expanded=-1
	_build()

func _join():
	var key = _party_key()
	if party.has(key):
		party.erase(key)
	elif party.size()<3:
		party.append(key)
	_build()

func _toggle(i: int):
	expanded=-1 if expanded==i else i
	_build()

func _img(path: String,r: Rect2):
	var pic := TextureRect.new()
	pic.expand_mode=TextureRect.EXPAND_IGNORE_SIZE
	pic.stretch_mode=TextureRect.STRETCH_KEEP_ASPECT_CENTERED
	pic.texture=load("res://"+path)
	M.place(board,pic,r)

func _build():
	if not board or size.x<1 or c.is_empty(): return
	var focused := ""
	for key in buttons:
		if buttons[key].has_focus(): focused=key
	buttons.clear()
	for child in board.get_children():
		board.remove_child(child)
		child.queue_free()
	phone=size.x/size.y<1.13
	board.size=Vector2(420,746) if phone else Vector2(1200,752)
	var zoom := minf(size.x/board.size.x,size.y/board.size.y)
	board.scale=Vector2.ONE*zoom
	board.position=(size-board.size*zoom)*0.5
	var accent := FQMenu.accent(c.element)
	var style := 0 if treatment==MIX else treatment
	var controls := 1 if treatment==MIX else treatment
	var light := style==0
	var ink := M.INK if light else M.CREAM
	var muted := Color("75502c") if light else M.TRIM
	_navigation()
	var window := Rect2(9,63,402,672) if phone else Rect2(22,76,1156,650)
	var sheet := M.surface(board,window,style,M.BROWN,2,M.TRIM)
	sheet.mouse_filter=Control.MOUSE_FILTER_STOP

	var portrait := _portrait()
	_img(portrait,Rect2(21,68,138,140) if phone else Rect2(42,94,434,414))
	var nx := 173 if phone else 62
	var ny := 78 if phone else 502
	M.label(board,Rect2(nx,ny,216,51),c.name,32 if phone and c.name.length()>10 else 37 if phone else 46,ink)
	var row := ny+57
	_img("assets/icons/"+c.element.to_lower()+".webp",Rect2(nx,row,27,27))
	M.label(board,Rect2(nx+32,row,76,27),c.element,17 if phone else 21,ink,"bold")
	var offset := 99 if phone else 133
	M.place(board,FQUi.sigil_rect(c,26),Rect2(nx+offset,row,26,26))
	M.label(board,Rect2(nx+offset+31,row,104,27),c.role,17 if phone else 21,ink,"bold")
	var wx := nx if phone else nx+266
	var wy := row+35 if phone else row
	M.label(board,Rect2(wx,wy,65,27),"Weak to",16 if phone else 18,muted,"body")
	_img("assets/icons/"+c.weakness.to_lower()+".webp",Rect2(wx+66,wy,26,26))
	M.label(board,Rect2(wx+97,wy,96,27),c.weakness,17 if phone else 19,ink,"bold")
	var rx := 25 if phone else 516
	var rw := 370 if phone else 620
	var sy := 238 if phone else 137
	_stat_strip(rx,rw,sy,style,muted)
	var ty := 294 if phone else 207
	var skills := _moves()
	var labels := ["Basic"]
	var abilities := [c.basic]
	for i in skills.size():
		labels.append("Skill" if skills.size()==1 else "Skill %d"%(i+1))
		abilities.append(skills[i])
	labels.append_array(["Ultimate","Passive"])
	abilities.append_array([c.ultimate,c.passive])
	var gap := 5 if phone and labels.size()>4 else 6
	var tw := (rw-gap*(labels.size()-1))/float(labels.size())
	for i in labels.size():
		var selected := move==i
		var fill := accent if selected else M.PAPER
		buttons["tab"+str(i)]=M.button(board,Rect2(rx+i*(tw+gap),ty,tw,43 if phone else 49),controls,labels[i],fill,M.CREAM if selected else M.INK,(14 if labels.size()>4 else 15) if phone else 21,_select.bind(i),selected)
	_ability(abilities[move],labels[move],rx,rw,350 if phone else 276,251 if phone else 329,style,accent)
	var by := 613 if phone else 636
	var bh := 44 if phone else 53
	var available := _can_wear()
	var wardrobe := M.button(board,Rect2(25 if phone else 62,by,176 if phone else 181,bh),controls,"Change skin" if available else "Default skin",M.PAPER if available else Color("c4b397"),M.INK,17 if phone else 20,_wear)
	buttons.skin=wardrobe
	if not available:
		wardrobe.disabled=true
		wardrobe.mouse_default_cursor_shape=Control.CURSOR_ARROW
	buttons.next=M.button(board,Rect2(211 if phone else 256,by,184 if phone else 194,bh),controls,"Next hero",M.PAPER,M.INK,17 if phone else 20,_next)
	var ay := 669 if phone else by
	var full: bool = party.size()==3 and _party_key() not in party
	var ab := M.button(board,Rect2(143 if phone else 870,ay,252 if phone else 266,bh),controls,"Party full" if full else "Remove from party" if _party_key() in party else "Add to party",Color("c4b397") if full else M.GOLD,M.INK,18 if phone else 23,_join)
	buttons.join=ab
	if full:
		ab.disabled=true
		ab.mouse_default_cursor_shape=Control.CURSOR_ARROW
	M.label(board,Rect2(rx,ay,110,bh),"Party   %d / 3"%party.size(),16 if phone else 22,ink)
	if not phone:
		for i in 3:
			M.surface(board,Rect2(rx+135+i*60,ay+21,51,10),style,M.GOLD if i<party.size() else Color(muted,0.4))
	if buttons.has(focused): buttons[focused].grab_focus()


func _stat_strip(rx:int,rw:int,sy:int,style:int,muted:Color):
	var icon_size := 25 if phone else 40
	var stats := FQB.get_stats(c)
	for i in 6:
		var key: String=["hp","atk","matk","def","mdef","spd"][i]
		var sw := rw/6.0
		var sx := rx+i*sw
		var icon := TextureRect.new()
		icon.texture=load("res://ui/stats/"+key+".res")
		icon.texture_filter=CanvasItem.TEXTURE_FILTER_LINEAR_WITH_MIPMAPS
		icon.expand_mode=TextureRect.EXPAND_IGNORE_SIZE
		icon.stretch_mode=TextureRect.STRETCH_KEEP_ASPECT_CENTERED
		icon.mouse_filter=Control.MOUSE_FILTER_IGNORE
		M.place(board,icon,Rect2(roundf(sx+(sw-icon_size)/2),sy-icon_size-2,icon_size,icon_size))
		if i>0: M.surface(board,Rect2(sx,sy-icon_size+6,1,icon_size+34 if phone else icon_size+43),style,Color(muted,0.45))
		kit.text(board,key.to_upper(),Rect2(sx,sy,sw,20),14 if phone else 17,true)
		kit.text(board,FQU.n(stats[key]),Rect2(sx,sy+18,sw,32 if phone else 43),24 if phone else 32,true)

func _reading(content:String,px:int) -> RichTextLabel:
	var label:=FQMenu.rich(content,px,M.INK)
	label.add_theme_font_override("normal_font",kit.BODY)
	label.add_theme_font_override("bold_font",kit.BODY)
	return label

func _ability(a:Dictionary,kind:String,rx:int,rw:int,cy:int,ch:int,style:int,accent:Color):
	var hh := 51 if phone else 68
	M.surface(board,Rect2(rx,cy,rw,ch),style,Color("ffefd0") if style==0 else M.PAPER,1,M.TRIM)
	M.surface(board,Rect2(rx,cy,rw,hh),style,accent)
	var cost := "%s SP"%FQU.n(a.cost) if a.get("cost") else ""
	if kind=="Ultimate":
		cost = "All Pyre" if a.get("pyre") else FQU.n(a.get("energyCost",FQData.BATTLE.get("energyDefaultUlt",100)))+" Energy"
	var inset := 14 if phone else 22
	var title_width := rw-2*inset-((94 if phone else 130) if cost else 0)
	var title := M.label(board,Rect2(rx+inset,cy,title_width,hh),a.name,19 if phone else 30,M.CREAM)
	title.add_theme_font_override("font",kit.DISPLAY)
	title.size=Vector2(title_width,hh)
	if title.get_minimum_size().x>title_width:
		title.add_theme_font_size_override("font_size",16 if phone else 24)
		title.autowrap_mode=TextServer.AUTOWRAP_WORD_SMART
		title.size=Vector2(title_width,hh)
	if cost:
		var cw := 86 if phone else 120
		var cx := rx+rw-cw-inset
		M.surface(board,Rect2(cx,cy+hh/2.0-15,cw,30),style,Color("163046",0.58))
		M.label(board,Rect2(cx,cy+hh/2.0-15,cw,30),cost,14 if phone else 18,M.CREAM,"bold",true)
	var defs := []
	var desc := str(a.description) if kind=="Passive" else FQText.ability_text(a,"ally",c.element)
	var body := paper(FQUi.rich(desc,16,defs))
	var scroll := ScrollContainer.new()
	M.place(board,scroll,Rect2(rx+inset,cy+hh+9,rw-inset*2,ch-hh-19))
	scroll.mouse_filter=Control.MOUSE_FILTER_STOP
	scroll.horizontal_scroll_mode=ScrollContainer.SCROLL_MODE_DISABLED
	var col := VBoxContainer.new()
	col.size_flags_horizontal=Control.SIZE_EXPAND_FILL
	col.add_theme_constant_override("separation",5)
	scroll.add_child(col)
	kit.scroll_style(scroll)
	col.add_child(_reading(body,16 if phone else 24))
	for i in defs.size():
		var d: String=paper(defs[i])
		var line := d.split(" : ",true,1)
		var entry := Button.new()
		entry.custom_minimum_size.y=44 if phone else 46
		entry.add_theme_stylebox_override("normal",FQMenu.box(Color("f5d69f"),M.TRIM,0,4))
		entry.add_theme_stylebox_override("hover",FQMenu.box(Color("f3cd7e"),M.TRIM,0,4))
		entry.add_theme_stylebox_override("pressed",FQMenu.box(M.TRIM,M.TRIM,0,4))
		entry.mouse_default_cursor_shape=Control.CURSOR_POINTING_HAND
		entry.pressed.connect(_toggle.bind(i))
		var txt := _reading(line[0],18 if phone else 22)
		txt.mouse_filter=Control.MOUSE_FILTER_IGNORE
		entry.add_child(txt)
		txt.position=Vector2(10,5)
		txt.size.x=rw-2*inset-54
		var plus := M.label(entry,Rect2(rw-2*inset-41,0,34,entry.custom_minimum_size.y),"-" if i==expanded else "+",21,M.INK,"bold",true)
		plus.mouse_filter=Control.MOUSE_FILTER_IGNORE
		entry.accessibility_name=txt.get_parsed_text()
		buttons["def"+str(i)]=entry
		col.add_child(entry)
		if expanded==i and line.size()>1:
			var detail := _reading(line[1],18 if phone else 22)
			col.add_child(detail)
			scroll.ensure_control_visible.call_deferred(detail)

static func paper(s: String) -> String:
	for pair in [[FQUi.TEXT_GOOD, "1f7a35"], [FQUi.TEXT_BAD, "b3261e"], [FQUi.TEXT_UNIQUE, "7a3db3"], [FQUi.GOLD, "8a4b12"], [FQUi.GOLD_LINE, "6b5233"], [Color("cdb58a"), "6b5233"]]:
		s = s.replace("#" + pair[0].to_html(false), "#" + pair[1])
	return s
