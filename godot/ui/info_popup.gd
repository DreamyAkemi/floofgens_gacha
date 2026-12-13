## The info box for anything on the board that has more to say (abilities, enemy moves, buffs, gauges):
## with a mouse it shows while hovering; with a finger, a long press shows it and the next tap closes it.
## FQInfoPopup.attach(control, text_fn) wires a control up; text_fn returns BBCode, or "" for nothing to show.
extends PanelContainer
class_name FQInfoPopup

static var current: FQInfoPopup

const DELAY := 0.22
var text: RichTextLabel
var _for: Control
var _id := 0
var pinned := false
var width := 340.0


static func attach(c: Control, text_fn: Callable) -> FQPress:
	var p: FQPress = null
	for ch in c.get_children(true):
		if ch is FQPress:
			p = ch
	if p == null:
		p = FQPress.new()
		c.add_child(p, false, Node.INTERNAL_MODE_BACK)
	if c.mouse_filter == Control.MOUSE_FILTER_IGNORE:
		c.mouse_filter = Control.MOUSE_FILTER_PASS
	p.hover_in.connect(func(): if current: current.show_for(c, text_fn, false))
	p.hover_out.connect(func(): if current and not current.pinned: current.hide_for(c))
	p.long_pressed.connect(func(): if current: current.show_for(c, text_fn, true))
	return p


func _ready() -> void:
	current = self
	theme_type_variation = "PopPanel"
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	top_level = true
	visible = false
	z_index = 50
	text = RichTextLabel.new()
	text.bbcode_enabled = true
	text.fit_content = true
	text.scroll_active = false
	text.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	text.mouse_filter = Control.MOUSE_FILTER_IGNORE
	text.custom_minimum_size.x = width
	add_child(text)


func _exit_tree() -> void:
	if current == self:
		current = null


func show_for(c: Control, text_fn: Callable, pin: bool) -> void:
	_id += 1
	var my := _id
	if not pin:
		await get_tree().create_timer(DELAY).timeout
		if my != _id or not is_instance_valid(c) or not c.is_visible_in_tree():
			return
	var bb: String = text_fn.call()
	if bb == "":
		return
	_for = c
	pinned = pin
	text.custom_minimum_size.x = width
	var phone := get_viewport_rect().size.y > get_viewport_rect().size.x
	text.custom_minimum_size.x = 560 if phone else 420
	for style in ["normal", "bold", "italics"]:
		text.add_theme_font_size_override(style + "_font_size", 24 if phone else 18)
	text.text = bb.replace("[font_size=14]", "[font_size=21]").replace("[font_size=19]", "[font_size=26]") if phone else bb
	visible = true
	modulate.a = 0.0
	reset_size()
	await get_tree().process_frame
	if my != _id:
		return
	reset_size()
	_place(c)
	create_tween().tween_property(self, "modulate:a", 1.0, 0.12)


func hide_for(c: Control) -> void:
	if c == _for or _for == null:
		close()


func close() -> void:
	_id += 1
	visible = false
	pinned = false
	_for = null


func _place(c: Control) -> void:
	var vp := get_viewport_rect().size
	var r := c.get_global_rect()
	var s := size
	var x: float = clampf(r.position.x + r.size.x / 2 - s.x / 2, 8, vp.x - s.x - 8)
	var y: float = r.position.y - s.y - 8
	if y < 8:
		y = min(r.end.y + 8, vp.y - s.y - 8)
	global_position = Vector2(x, y)


func _input(e: InputEvent) -> void:
	# a pinned box (from a long press) closes on the next tap anywhere
	if visible and pinned and e is InputEventMouseButton and e.pressed:
		close()
