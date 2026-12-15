## Shared Trailhead Parchment components. Sizes are logical Godot pixels.
extends RefCounted

const Mark=preload("res://ui/trailhead/field_mark.gd")
const DISPLAY=preload("res://workshop/typefaces/grenze-latin-700-normal.woff2")
const BODY=preload("res://workshop/typefaces/cormorant-garamond-latin-700-normal.woff2")
const INK:=Color("401b0a")
const SURFACE=preload("res://ui/trailhead/surface.gdshader")
const UPPER=preload("res://ui/trailhead/canopy.res")
const LOWER=preload("res://ui/trailhead/sprig.res")
const RULE=preload("res://ui/trailhead/divider.res")
const BASE=preload("res://ui/trailhead/rule.res")
const PAINT=preload("res://ui/trailhead/underline.res")
const NORMAL=preload("res://ui/trailhead/stroke.res")
const ACTIVE=preload("res://ui/trailhead/selected.res")
const ARROW=preload("res://ui/trailhead/pointer.res")
var shadow_mode:=3
var ink_material:=ShaderMaterial.new()

func _init():
	ink_material.shader=preload("res://ui/trailhead/ink.gdshader")

func _surface(panel:FQPainted,k:float,inner:bool):
	panel.mat.shader=SURFACE
	panel._apply(panel.normal_params)
	panel.set_meta("shadow_scale",k)
	panel.set_meta("inner",inner)
	shadow(panel)

func shadow(panel:FQPainted):
	var k:float=panel.get_meta("shadow_scale")
	var inner:bool=panel.get_meta("inner")
	# Vertical offset, penumbra, opacity. Keep an antialiased edge even on hard shadows.
	var spec:Vector3
	match shadow_mode:
		1: spec=Vector3(14,26,0.17) if inner else Vector3(6,12,0.19)
		2: spec=Vector3(0,1,0) if inner else Vector3(6,0.8,0.48)
		3: spec=Vector3(4,5,0.19) if inner else Vector3(5,3,0.38)
		_: spec=Vector3(0,1,0)
	panel._apply({"shadow_y":spec.x*k,"shadow_blur":maxf(0.65,spec.y*k),
		"shadow_alpha":spec.z,"shadow_ink":Color.BLACK if shadow_mode==1 else INK})

func place(parent:Control,node:Control,r:Rect2):
	node.mouse_filter=Control.MOUSE_FILTER_IGNORE
	parent.add_child(node)
	node.position=r.position
	node.size=r.size

func accent(parent:Control,src:Texture2D,r:Rect2) -> TextureRect:
	var pic:=TextureRect.new()
	pic.texture=src
	pic.material=ink_material
	pic.expand_mode=TextureRect.EXPAND_IGNORE_SIZE
	pic.texture_filter=CanvasItem.TEXTURE_FILTER_LINEAR_WITH_MIPMAPS
	place(parent,pic,r)
	return pic

func paper(parent:Control,r:Rect2,inner:=false,leaf_scale:=0.0):
	var k:=r.size.x/(1128.0 if inner else 1456.0)
	var panel:=FQPainted.make({
		"seed":13.0,"radii":Vector4(72,81,69,76)*k,
		"grain":0.012/k,"rough":(6 if inner else 11)*k,
		"mode":1,"angle":152.0,"mid":0.57,
		"c0":Color("f7dfb3") if inner else Color("fff3db"),
		"c1":Color("f6dcb1") if inner else Color("ffedce"),
		"c2":Color("f3d09a") if inner else Color("fad99f"),
		"shadow_y":k*14,"shadow_blur":k*26,"shadow_alpha":0.17 if inner else 0.38
	},Vector4.ZERO,44*k)
	if inner:
		_surface(panel,k,true)
		if r.size.y<100:
			panel._apply({"radii":Vector4(14,17,14,16),"rough":2.0,"grain":0.04,
				"shadow_y":3.0,"shadow_blur":3.0})
	else:
		if leaf_scale<=0: leaf_scale=minf(k,r.size.y/620.0)
		panel.mat.shader=SURFACE
		panel._apply(panel.normal_params)
		panel._apply({"botanical":true,"artwork":LOWER,"corner_radius":250*leaf_scale,
			"sprig":Vector4(-4*leaf_scale,r.size.y-162*leaf_scale,149*leaf_scale,176*leaf_scale)})
	place(parent,panel,r)
	if leaf_scale>0 and not inner:
		accent(parent,UPPER,Rect2(r.end.x-371*leaf_scale,r.position.y-40*leaf_scale,381*leaf_scale,304*leaf_scale))

func text(parent:Control,s:String,r:Rect2,px:int,display:=false) -> Label:
	var label:=Label.new()
	var face:Font=DISPLAY if display else BODY
	label.add_theme_font_override("font",face)
	label.add_theme_color_override("font_color",INK)
	while px>12 and face.get_string_size(s,HORIZONTAL_ALIGNMENT_LEFT,-1,px).x>r.size.x:
		px-=1
	label.add_theme_font_size_override("font_size",px)
	label.text=s
	label.horizontal_alignment=HORIZONTAL_ALIGNMENT_CENTER
	label.vertical_alignment=VERTICAL_ALIGNMENT_CENTER
	place(parent,label,r)
	label.position.y=r.get_center().y-label.size.y/2
	return label

func target(parent:Control,r:Rect2,title:String) -> Button:
	var b:=Button.new()
	b.accessibility_name=title
	b.flat=true
	b.mouse_default_cursor_shape=Control.CURSOR_POINTING_HAND
	for state in ["normal","hover","pressed","focus","disabled","hover_pressed"]:
		b.add_theme_stylebox_override(state,StyleBoxEmpty.new())
	place(parent,b,r)
	b.mouse_filter=Control.MOUSE_FILTER_STOP
	return b

func paint_button(b:Button,title:String,active:bool,px:int) -> Control:
	var face:=Control.new()
	var s:=b.size
	var k:=s.y/126.0
	place(b,face,Rect2(Vector2.ZERO,s))
	face.pivot_offset=s/2
	var panel:=FQPainted.make({
		"seed":8.0,"radii":Vector4(37,34,32,35)*k,"rough":2*k,"grain":0.023/k,
		"c0":Color("ffe5a0") if active else Color("f9e3be"),
		"c1":Color("ffda86") if active else Color("f6dbac"),
		"c2":Color("f7bd4d") if active else Color("f0cf96"),
		"center":Vector2(0.48,0.28),"spread":Vector2(0.87,1.02),
		"rim_color":Color("e9a23c") if active else Color("e4bf82"),"rim_width":3*k,
		"shadow_y":6*k,"shadow_blur":12*k,"shadow_alpha":0.19
	},Vector4.ZERO,22*k)
	_surface(panel,k,false)
	place(face,panel,Rect2(Vector2.ZERO,s))
	var src:=ACTIVE if active else NORMAL
	var brush:=src.get_size()*k
	accent(face,src,Rect2(Vector2(-4*k,s.y-brush.y+6*k),brush))
	var indent:=52*k if active else 0.0
	var label:=text(face,title,Rect2(indent+8*k,0,s.x-indent-16*k,s.y),px)
	if active:
		var width:=BODY.get_string_size(title,HORIZONTAL_ALIGNMENT_LEFT,-1,label.get_theme_font_size("font_size")).x
		var arrow:=accent(face,ARROW,Rect2((s.x+indent-width)/2-59*k,s.y/2-23*k,43*k,47*k))
		arrow.pivot_offset=arrow.size/2
		var gleam:=GradientTexture1D.new()
		gleam.gradient=Gradient.new()
		gleam.gradient.colors=PackedColorArray([Color.TRANSPARENT,Color("fff7c8"),Color.TRANSPARENT])
		gleam.gradient.offsets=PackedFloat32Array([0.0,0.5,1.0])
		var edge:=TextureRect.new()
		edge.texture=gleam
		edge.expand_mode=TextureRect.EXPAND_IGNORE_SIZE
		place(face,edge,Rect2(s.x*0.1,2*k,s.x*0.8,4*k))
		edge.modulate.a=0
		face.visibility_changed.connect(func():
			if not face.is_visible_in_tree(): return
			var t:=face.create_tween().set_parallel()
			t.tween_property(edge,"modulate:a",0.0,0.34).from(1.0)
			t.tween_property(arrow,"scale",Vector2.ONE,0.18).from(Vector2.ONE*1.14))
	return face

func action(parent:Control,r:Rect2,title:String,callback:Callable,primary:=false,px:=22) -> Button:
	var b:=target(parent,r,title)
	for hot in [false,true]:
		var face:=paint_button(b,title,hot,px)
		face.visible=hot==primary
	var update:=func():
		var on:bool=primary or b.has_focus() or b.is_hovered()
		b.get_child(0).visible=not on
		b.get_child(1).visible=on
		b.modulate=Color("fff1cf") if b.has_focus() or b.is_hovered() else Color.WHITE
	for event in [b.mouse_entered,b.mouse_exited,b.focus_entered,b.focus_exited,b.button_up]:
		event.connect(update)
	b.button_down.connect(func(): b.modulate=Color("ead1b5"))
	b.pressed.connect(callback)
	return b

func scroll_style(scroll:ScrollContainer):
	var bar:=scroll.get_v_scroll_bar()
	var track:=FQMenu.box(Color("b9814344"),Color.TRANSPARENT,0,6)
	track.set_content_margin_all(5)
	bar.add_theme_stylebox_override("scroll",track)
	for state in ["grabber","grabber_highlight","grabber_pressed"]:
		var thumb:=FQMenu.box(Color("eba536") if state=="grabber" else Color("ffc757"),Color("aa651c"),1,6)
		thumb.set_content_margin_all(6)
		bar.add_theme_stylebox_override(state,thumb)
	for key in ["increment","decrement","increment_highlight","decrement_highlight","increment_pressed","decrement_pressed"]:
		bar.add_theme_icon_override(key,PlaceholderTexture2D.new())

func field(c:Control,phone:bool):
	var edit:=c is LineEdit
	for state in ["normal","focus","hover","pressed","hover_pressed"]:
		var strong:bool=state!="normal"
		var sb:=FQMenu.box(Color("fff0d4"),Color("a25b1d") if strong else Color("c48c4e"),2 if strong else 1,11)
		sb.content_margin_left=40 if edit else 13
		sb.content_margin_right=9 if edit else 34
		sb.content_margin_top=3
		sb.content_margin_bottom=3
		c.add_theme_stylebox_override(state,sb)
	c.add_theme_font_override("font",BODY)
	c.add_theme_font_size_override("font_size",19 if phone else 21)
	if edit:
		c.add_theme_color_override("font_placeholder_color",FQMenu.MUTED)
		c.add_theme_color_override("caret_color",INK)
		c.add_theme_color_override("font_selected_color",INK)
		c.add_theme_color_override("clear_button_color",INK)
		c.add_theme_color_override("clear_button_color_pressed",FQMenu.BROWN)
		c.add_theme_color_override("selection_color",Color("f6c361"))

func mount_field(parent:Control,c:Control,r:Rect2):
	place(parent,c,r)
	c.mouse_filter=Control.MOUSE_FILTER_STOP
	c.focus_mode=Control.FOCUS_ALL
	accent(c,NORMAL,Rect2(-1,r.size.y-18,59,19))
	if c is OptionButton:
		c.fit_to_longest_item=false
		c.add_theme_icon_override("arrow",ImageTexture.create_from_image(Image.create(1,1,false,Image.FORMAT_RGBA8)))
		Mark.attach(c,"arrow",Rect2(r.size.x-34,0,24,r.size.y))
	elif c is LineEdit:
		c.clear_button_enabled=true
		Mark.attach(c,"search",Rect2(8,0,26,r.size.y))

func toggle(parent:Control,r:Rect2,caption:String,enabled:bool,changed:Callable) -> Button:
	var b:=target(parent,r,caption)
	b.toggle_mode=true
	b.button_pressed=enabled
	text(b,caption,Rect2(0,0,r.size.x-66,r.size.y),21).horizontal_alignment=HORIZONTAL_ALIGNMENT_LEFT
	var mark=Mark.attach(b,"toggle",Rect2(r.size.x-56,(r.size.y-28)/2,56,28))
	mark.progress=1.0 if b.button_pressed else 0.0
	b.toggled.connect(func(on):
		mark.slide(on)
		changed.call(on))
	b.focus_entered.connect(mark.queue_redraw)
	b.focus_exited.connect(mark.queue_redraw)
	return b

func checkbox(parent:Control,caption:String,width:float,selected:bool) -> Button:
	var b:=target(parent,Rect2(0,0,width,48),caption)
	b.custom_minimum_size.y=48
	b.toggle_mode=true
	b.button_pressed=selected
	var mark=Mark.attach(b,"check",Rect2(0,0,width,48))
	text(b,caption,Rect2(44,0,width-44,48),22).horizontal_alignment=HORIZONTAL_ALIGNMENT_LEFT
	for event in [b.mouse_entered,b.mouse_exited,b.focus_entered,b.focus_exited]:
		event.connect(mark.queue_redraw)
	b.toggled.connect(func(_on): mark.queue_redraw())
	return b

func tab_rule(parent:Control,r:Rect2):
	r.size.x*=0.5
	accent(parent,BASE,r).flip_h=true
	r.position.x+=r.size.x
	accent(parent,BASE,r)

func underline(parent:Control,r:Rect2):
	accent(parent,PAINT,r)

func divider(parent:Control,r:Rect2):
	accent(parent,RULE,r)
