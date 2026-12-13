## A skin just unlocked (the browser's FG.skinUnlockPop, style.css .asc-pop): a card over everything with slowly
## turning rays, "Chaos skin unlocked!", the new portrait, its name, and Wear it now / Later.
## Chaos skins get the dark purple card; any other the gold one.
extends Control
class_name FQSkinPop

signal done

var c: Dictionary
var sk: Dictionary


static func open(host: Control, character: Dictionary, skin: Dictionary, phone: bool) -> FQSkinPop:
	var p := FQSkinPop.new()
	p.c = character
	p.sk = skin
	host.add_child(p)
	p._build(phone)
	return p


func _build(phone: bool) -> void:
	set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	mouse_filter = Control.MOUSE_FILTER_STOP
	var chaos := str(sk.get("chaos", "")) != ""
	var bg := ColorRect.new()
	bg.color = Color("120a04cc")
	bg.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	add_child(bg)
	var view := get_viewport_rect().size
	var w := minf(view.x * 0.92, 380.0)
	var card := PanelContainer.new()
	var sb := StyleBoxFlat.new()
	sb.bg_color = Color("2a2232") if chaos else Color("f8e7b4")
	sb.border_color = Color("5d5566") if chaos else Color("c9962e")
	sb.set_border_width_all(3)
	sb.set_corner_radius_all(10)
	sb.shadow_color = Color("5a2a80aa") if chaos else Color("ffd45a88")
	sb.shadow_size = 30
	sb.content_margin_left = 26
	sb.content_margin_right = 26
	sb.content_margin_top = 20
	sb.content_margin_bottom = 22
	card.add_theme_stylebox_override("panel", sb)
	card.custom_minimum_size.x = w
	card.clip_contents = false
	var rays := _Rays.new()   # .asc-pop-rays: stripes turning behind the card's content
	rays.col = Color("5a2a80") if chaos else Color("ffe9a0")
	rays.mouse_filter = Control.MOUSE_FILTER_IGNORE
	rays.modulate.a = 0.55
	var v := VBoxContainer.new()
	v.add_theme_constant_override("separation", 4)
	card.add_child(v)
	var eb := FQMenu.text("Chaos skin unlocked!" if chaos else "Skin unlocked!", "display", 16, Color("f1e6ff") if chaos else Color("fff5dc"))
	var es := FQMenu.box(Color("4a2e66") if chaos else Color("c18d2a"), Color(0, 0, 0, 0), 0, 4, 0, Vector2(0, 3), Color("0b0610") if chaos else Color("6b4410"))
	es.content_margin_left = 18
	es.content_margin_right = 18
	es.content_margin_top = 4
	es.content_margin_bottom = 4
	eb.add_theme_stylebox_override("normal", es)
	eb.size_flags_horizontal = Control.SIZE_SHRINK_CENTER
	v.add_child(eb)
	var art := TextureRect.new()
	art.texture = FQUi.tex(sk.image)
	art.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	art.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
	var aw := (w - 52) * 0.78
	art.custom_minimum_size = Vector2(aw, aw)
	art.size_flags_horizontal = Control.SIZE_SHRINK_CENTER
	var art_box := Control.new()   # the rays sit behind the portrait
	art_box.custom_minimum_size = Vector2(aw, aw)
	art_box.size_flags_horizontal = Control.SIZE_SHRINK_CENTER
	rays.size = Vector2(aw, aw) * 1.8
	rays.position = -Vector2(aw, aw) * 0.4
	rays.pivot_offset = rays.size / 2
	art_box.add_child(rays)
	art.position = Vector2.ZERO
	art.size = Vector2(aw, aw)
	art_box.add_child(art)
	v.add_child(art_box)
	var name := FQMenu.text(sk.name, "display", 28, Color("d9c2f2") if chaos else Color("6b4410"))
	name.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	v.add_child(name)
	var owner := FQMenu.text("%s's new skin" % sk.get("owner", c.get("name", "")), "body", 15, Color("c9bcd8") if chaos else Color("4a3216"))
	owner.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	v.add_child(owner)
	var gap := Control.new()
	gap.custom_minimum_size.y = 10
	v.add_child(gap)
	var acts := HBoxContainer.new()
	acts.alignment = BoxContainer.ALIGNMENT_CENTER
	acts.add_theme_constant_override("separation", 10)
	var wear := FQMenu.button("Wear it now", true, 15, 40)
	wear.pressed.connect(func():
		FQSkins.wear(c, sk.id)
		close())
	acts.add_child(wear)
	var later := FQMenu.button("Later", false, 15, 40)
	later.pressed.connect(close)
	acts.add_child(later)
	v.add_child(acts)
	var center := CenterContainer.new()
	center.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	add_child(center)
	center.add_child(card)
	# ascPopBg + ascPopIn: the backdrop fades in, the card springs up from below
	bg.modulate.a = 0.0
	create_tween().tween_property(bg, "modulate:a", 1.0, 0.35)
	card.modulate.a = 0.0
	(func():
		card.pivot_offset = card.size / 2
		card.scale = Vector2(0.6, 0.6)
		card.position.y += 30
		var t := create_tween().set_parallel(true)
		t.tween_property(card, "modulate:a", 1.0, 0.3)
		t.tween_property(card, "scale", Vector2.ONE, 0.55).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)
		t.tween_property(card, "position:y", card.position.y - 30, 0.55).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)).call_deferred()
	var spin := create_tween().set_loops()
	spin.tween_property(rays, "rotation", TAU, 24.0).from(0.0)


func close() -> void:
	var t := create_tween()
	t.tween_property(self, "modulate:a", 0.0, 0.15)
	t.tween_callback(func(): done.emit(); queue_free())


## repeating-conic-gradient(col 0 6deg, transparent 6deg 18deg), masked to a soft circle.
class _Rays extends Control:
	var col := Color.WHITE

	func _draw() -> void:
		var c := size / 2
		var r := size.x / 2
		for i in 20:
			var a0 := deg_to_rad(i * 18.0)
			var a1 := a0 + deg_to_rad(6.0)
			for ring in 4:   # fade outward (the radial mask)
				var r0 := r * ring / 4.0
				var r1 := r * (ring + 1) / 4.0
				var alpha := clampf(1.0 - (ring / 4.0 - 0.2) / 0.42, 0.0, 1.0)
				if alpha <= 0.0:
					continue
				draw_colored_polygon(PackedVector2Array([c + Vector2(cos(a0), sin(a0)) * r0, c + Vector2(cos(a0), sin(a0)) * r1,
					c + Vector2(cos(a1), sin(a1)) * r1, c + Vector2(cos(a1), sin(a1)) * r0]), Color(col, alpha))
