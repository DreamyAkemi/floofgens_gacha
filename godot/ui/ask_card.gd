## A yes / no question drawn in the game (the browser's endless-ui.js ask, a red-ribboned card): the title, a line
## of text, the "yes" button and Cancel. A tap outside the card cancels.
extends FQResultCard
class_name FQAsk

signal answered(yes: bool)


static func open_ask(host: Control, title: String, text: String, yes: String, phone: bool) -> FQAsk:
	var a := FQAsk.new()
	a.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	host.add_child(a)
	a._render(title, text, yes, phone)
	return a


func _render(title: String, text: String, yes: String, phone: bool) -> void:
	var shade := ColorRect.new()
	shade.color = Color(0.06, 0.04, 0.02, 0.55)
	shade.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	shade.gui_input.connect(func(e: InputEvent):
		if e is InputEventMouseButton and e.pressed:
			_answer(false))
	add_child(shade)
	var center := CenterContainer.new()
	center.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	center.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(center)
	card = PanelContainer.new()
	card.add_theme_stylebox_override("panel", _paper(phone))
	center.add_child(card)
	var box := VBoxContainer.new()
	box.add_theme_constant_override("separation", 10)
	card.add_child(box)
	box.add_child(_ribbon(title, false, phone, 30 if phone else 0))
	var l := FQMenu.text(text, "body", 16, Color("6b5233"), true)
	l.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	l.custom_minimum_size.x = 300
	box.add_child(l)
	var row := HBoxContainer.new()
	row.alignment = BoxContainer.ALIGNMENT_CENTER
	row.add_theme_constant_override("separation", 10)
	var y := FQMenu.button(yes, true, 15, 40)
	y.pressed.connect(func(): _answer(true))
	row.add_child(y)
	var n := FQMenu.button("Cancel", false, 15, 40)
	n.pressed.connect(func(): _answer(false))
	row.add_child(n)
	box.add_child(row)


func _answer(yes: bool) -> void:
	answered.emit(yes)
	queue_free()
