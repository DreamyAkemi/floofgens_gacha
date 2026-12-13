## A small portrait tile, as in the browser game's log and enemy intents: the unit's face cropped from its
## art in a gold-rimmed rounded frame, with its slot badge (an ally's number, an enemy's letter) on the
## corner. FQFace.group() is the "whole party" tile (three silhouettes).
extends Control
class_name FQFace


static func of(u: Dictionary, sz: Vector2, badge := true) -> FQFace:
	var f := FQFace.new()
	f.custom_minimum_size = sz
	f.size = sz
	f.mouse_filter = Control.MOUSE_FILTER_IGNORE
	var enemy: bool = u.side == "enemy"
	var clip := f._clip(sz, Color("3a1410") if enemy else Color("6b4a2a"))
	var art := TextureRect.new()
	art.texture = FQUi.art_of(u)
	art.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	art.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_COVERED
	art.mouse_filter = Control.MOUSE_FILTER_IGNORE
	if u.get("isSummon"):
		art.position = sz * 0.2
		art.size = sz * 0.6
		art.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
	else:
		# the browser's background-size 205% at 50% / 30%: a close crop on the face
		var w := sz.x * 2.05
		art.size = Vector2(w, w)
		art.position = Vector2((sz.x - w) * 0.5, (sz.y - w) * 0.3)
	clip.add_child(art)
	if badge and not u.get("isSummon"):
		var txt := String.chr(65 + int(u.slot)) if enemy else str(int(u.slot) + 1)
		f._badge(txt, enemy, sz)
	return f


static func group(sz: Vector2, enemy := false) -> FQFace:
	var f := FQFace.new()
	f.custom_minimum_size = sz
	f.size = sz
	f.mouse_filter = Control.MOUSE_FILTER_IGNORE
	var clip := f._clip(sz, Color("3a1410") if enemy else Color("6b4a2a"))
	var g := TextureRect.new()
	g.texture = FQUi.glyph("party")
	g.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	g.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
	g.size = Vector2(sz.x, sz.y * 1.15)
	g.position = Vector2(0, sz.y * 0.0)
	g.modulate = Color("e8a898") if enemy else Color("f6e7bd")
	g.mouse_filter = Control.MOUSE_FILTER_IGNORE
	clip.add_child(g)
	return f


func _clip(sz: Vector2, bg: Color) -> Panel:
	var p := Panel.new()
	var sb := StyleBoxFlat.new()
	sb.bg_color = bg
	sb.border_color = FQUi.GOLD_LINE
	sb.set_border_width_all(2)
	sb.set_corner_radius_all(5)
	sb.anti_aliasing = true
	p.add_theme_stylebox_override("panel", sb)
	p.size = sz
	p.clip_children = CanvasItem.CLIP_CHILDREN_AND_DRAW
	p.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(p)
	# the rim drawn again on top, so the art never covers it
	var rim := Panel.new()
	var rb := StyleBoxFlat.new()
	rb.draw_center = false
	rb.border_color = FQUi.GOLD_LINE
	rb.set_border_width_all(2)
	rb.set_corner_radius_all(5)
	rb.anti_aliasing = true
	rim.add_theme_stylebox_override("panel", rb)
	rim.size = sz
	rim.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(rim)
	move_child(rim, -1)
	return p


func _badge(txt: String, enemy: bool, sz: Vector2) -> void:
	var b := PanelContainer.new()
	var sb := StyleBoxFlat.new()
	sb.bg_color = FQUi.BURGUNDY if enemy else FQUi.FOREST
	sb.border_color = FQUi.GOLD_LINE
	sb.set_border_width_all(1)
	sb.set_corner_radius_all(8)
	sb.content_margin_left = 4
	sb.content_margin_right = 4
	b.add_theme_stylebox_override("panel", sb)
	b.mouse_filter = Control.MOUSE_FILTER_IGNORE
	var l := FQUi.label(txt, "Tiny")
	l.add_theme_font_size_override("font_size", 10)
	l.add_theme_constant_override("outline_size", 0)
	l.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	b.add_child(l)
	b.custom_minimum_size = Vector2(15, 15)
	b.position = Vector2(sz.x - 9, sz.y - 9)
	add_child(b)
