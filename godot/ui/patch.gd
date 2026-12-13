## A painted, stretchable piece of UI art (a plaque, a button, a card frame): a NinePatchRect whose
## texture is drawn at the scale that makes its height fill this control, so the painted ends keep their
## shape and only the middle stretches. Margins are in texture pixels. Set `material` here to tint it.
extends Control
class_name FQPatch

@export var texture: Texture2D:
	set(v):
		texture = v
		if np:
			np.texture = v
			_fit()
@export var margin_left := 0
@export var margin_right := 0
@export var margin_top := 0
@export var margin_bottom := 0
## "height": the texture's height fills the control; "fixed": drawn at `fixed_scale`.
@export_enum("height", "fixed") var fit := "height"
@export var fixed_scale := 1.0

var np: NinePatchRect


func _ready() -> void:
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	np = NinePatchRect.new()
	np.texture = texture
	np.patch_margin_left = margin_left
	np.patch_margin_right = margin_right
	np.patch_margin_top = margin_top
	np.patch_margin_bottom = margin_bottom
	np.use_parent_material = true
	np.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(np, false, Node.INTERNAL_MODE_FRONT)
	resized.connect(_fit)
	_fit()


func set_margins(l: int, r: int, t := 0, b := 0) -> void:
	margin_left = l
	margin_right = r
	margin_top = t
	margin_bottom = b
	if np:
		np.patch_margin_left = l
		np.patch_margin_right = r
		np.patch_margin_top = t
		np.patch_margin_bottom = b


func _fit() -> void:
	if np == null or texture == null:
		return
	var k: float = (size.y / texture.get_height()) if fit == "height" else fixed_scale
	if k <= 0.0:
		return
	np.scale = Vector2(k, k)
	np.size = size / k
