## Mouse and touch on one control, as the board needs them: a tap (click), a long press (touch: hold),
## a secondary click (right mouse button), and hover in/out (mouse only: a finger never "hovers").
## Add it as a child of the control; it listens to the parent's input.
extends Node
class_name FQPress

signal tapped(touch: bool)
signal long_pressed
signal secondary
signal hover_in
signal hover_out

const HOLD := 0.45
const SLOP := 14.0
static var touch_at := -10.0       # when a finger last touched anything (the mouse events it fakes are not hovers)

var _down := false
var _from := Vector2.ZERO
var _id := 0
var _held := false
var _touch := false


static func touching() -> bool:
	return Time.get_ticks_msec() / 1000.0 - touch_at < 1.0


func _ready() -> void:
	var p := get_parent() as Control
	p.gui_input.connect(_input_on)
	p.mouse_entered.connect(func(): if not touching(): hover_in.emit())
	p.mouse_exited.connect(func(): hover_out.emit())


func _input_on(e: InputEvent) -> void:
	if e is InputEventMouseButton:
		var touch: bool = e.device == InputEvent.DEVICE_ID_EMULATION
		if touch:
			touch_at = Time.get_ticks_msec() / 1000.0
		if e.button_index == MOUSE_BUTTON_RIGHT and e.pressed:
			secondary.emit()
			return
		if e.button_index != MOUSE_BUTTON_LEFT:
			return
		if e.pressed:
			_down = true
			_held = false
			_touch = touch
			_from = e.global_position
			_id += 1
			var my := _id
			get_tree().create_timer(HOLD).timeout.connect(func():
				if _down and my == _id:
					_held = true
					long_pressed.emit())
		elif _down:
			_down = false
			if not _held and e.global_position.distance_to(_from) < SLOP:
				tapped.emit(_touch)
	elif e is InputEventMouseMotion and _down and e.global_position.distance_to(_from) >= SLOP:
		_down = false   # a drag (scrolling the log, say) is not a press
