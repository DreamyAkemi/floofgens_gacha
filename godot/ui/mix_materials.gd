extends RefCounted

const INK := Color("3b2415")
const PAPER := Color("ecd8ab")
const TRIM := Color("dcc08a")
const BROWN := Color("603b1d")
const CREAM := Color("fff3d6")
const GOLD := Color("f6c361")

static func place(host: Control, item: Control, r: Rect2) -> Control:
	host.add_child(item)
	item.position = r.position
	item.size = r.size
	item.mouse_filter = Control.MOUSE_FILTER_IGNORE
	return item

static func surface(host: Control, r: Rect2, style: int, fill: Color, depth := 0, edge := Color.TRANSPARENT) -> Control:
	if r.size.x < 3:
		var rule := ColorRect.new()
		rule.color=fill
		return place(host,rule,r)
	if style == 0 and depth == 2:
		return place(host,FQAsc.card(0,Vector4.ZERO),r)
	var params := {"c0":fill,"c1":fill,"c2":fill,"radii":Vector4(9,13,9,12) * (1.7 if depth == 2 else 1.0),
		"rough":2.4 if style == 0 else 1.35,"grain":0.072,"shadow_alpha":0.2*depth,"shadow_y":3.0*depth,
		"shadow_blur":5.0*depth+1,"rim_color":edge,"rim_width":1.5}
	if style == 1 and depth == 1:
		params = FQPainted.control_params(fill,edge)
	if style == 0 and depth == 1 and (fill == GOLD or fill == PAPER):
		params = FQAsc.STONE_PARAMS.duplicate()
		if fill == GOLD:
			params.merge(FQAsc.OCHRE_PARAMS,true)
	var paint := FQPainted.make(params,Vector4.ZERO,22)
	paint.mat.set_shader_parameter("seed",fmod(r.position.x+r.position.y,91.0))
	return place(host,paint,r)

static func label(host: Control, r: Rect2, words: String, px: int, color: Color, font := "display", center := false) -> Label:
	var l := FQMenu.text(words,font,px,color)
	l.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	if center:
		l.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	place(host,l,r)
	return l

static func button(host: Control, r: Rect2, style: int, words: String, fill: Color, ink: Color, px: int, action: Callable, selected := false) -> Button:
	var b := Button.new()
	place(host,b,r)
	b.mouse_filter = Control.MOUSE_FILTER_STOP
	b.mouse_default_cursor_shape = Control.CURSOR_POINTING_HAND
	b.accessibility_name = words
	for state in ["normal","hover","pressed","disabled","focus","hover_pressed"]:
		b.add_theme_stylebox_override(state,StyleBoxEmpty.new())
	var face := place(b,Control.new(),Rect2(Vector2.ZERO,r.size))
	var edge := GOLD if selected else Color.TRANSPARENT
	surface(face,Rect2(Vector2.ZERO,r.size),style,fill,1,edge)
	label(face,Rect2(Vector2.ZERO,r.size),words,px,ink,"display",true)
	var focus := Panel.new()
	focus.add_theme_stylebox_override("panel",FQMenu.box(Color.TRANSPARENT,CREAM,2,7))
	place(b,focus,Rect2(Vector2(-3,-3),r.size+Vector2(6,6)))
	focus.hide()
	b.focus_entered.connect(focus.show)
	b.focus_exited.connect(focus.hide)
	b.mouse_entered.connect(func():
		if not b.disabled:
			face.modulate = Color(1.13,1.13,1.13)
			face.position.y = -1)
	b.mouse_exited.connect(func():
		face.modulate = Color.WHITE
		face.position.y = 0)
	b.button_down.connect(func(): face.position.y = 2)
	b.button_up.connect(func(): face.position.y = 0)
	b.pressed.connect(action)
	return b
