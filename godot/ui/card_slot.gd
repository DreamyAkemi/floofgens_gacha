## A card's place in a row. Rows are containers (they lay slots out side by side), but a card is drawn at
## its design size (200 x 238) and scaled, so the slot reports the scaled size, and the room its extras
## need: an enemy's intent plaque above and weakness pill below, an ally's lift and resource below, and
## the status icons that stick out past the card's edges.
extends Control
class_name FQCardSlot

const PLAQUE_GAP := 8.0
const ALLY_TOP := 14.0      # room for the acting ally to rise
const ALLY_BOTTOM := 64.0   # the unique resource and its beads
const ENEMY_BOTTOM := 26.0  # the weakness pill

var card: FQCard
var plaque: FQIntentPlaque
var content: Control
var k := 1.0


func setup(c: FQCard, p: FQIntentPlaque, scale_k: float) -> void:
	card = c
	plaque = p
	k = scale_k
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	content = Control.new()
	content.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(content)
	if p != null:
		content.add_child(p)
	var holder := Control.new()   # the card moves inside it (lift, hits) without moving the row
	holder.name = "Holder"
	holder.mouse_filter = Control.MOUSE_FILTER_IGNORE
	content.add_child(holder)
	holder.add_child(c)
	relayout()


func set_k(scale_k: float) -> void:
	k = scale_k
	relayout()


## Recompute the room needed (call after the card's status icons change).
func relayout() -> void:
	var pad_l: float = max(card.reach_left, 0.0) + 6.0
	var pad_r: float = max(card.reach_right, 0.0) + 6.0
	var top := 0.0
	var bottom := 0.0
	var cw: float = card.size.x
	if plaque != null:
		plaque.size = Vector2(cw + 14, FQIntentPlaque.H)
		plaque.position = Vector2(pad_l - 7, 0)
		top = FQIntentPlaque.H + PLAQUE_GAP
		bottom = ENEMY_BOTTOM
	else:
		top = ALLY_TOP
		bottom = ALLY_BOTTOM
	var holder: Control = content.get_node("Holder")
	holder.position = Vector2(pad_l, top)
	holder.size = card.size
	content.scale = Vector2(k, k)
	var want := Vector2(pad_l + cw + pad_r, top + card.size.y + bottom) * k
	if custom_minimum_size != want:
		custom_minimum_size = want
