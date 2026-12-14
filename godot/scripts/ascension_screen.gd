## Ascension (js/ascension-ui.js; engine engine/ascension.gd). Full-screen scenes on the painted art:
##   the WORLD view: the world map under a camera (dragged, wheel / pinch / button zoomed) where the climb starts and
##     ends, acts are entered, and the fork between acts is chosen;
##   the ACT view: the act's painted ground with its nodes and paths, the boss at the top;
##   the STORY view: the biome's scenery for events, shrines and the merchant.
## Everything else (menu, leader, recruits, campfires, perk picks, the end) is a painted card over the scene.
## Fights are played on the normal battle board: `fight` asks the menus to open it; they bring the run back after.
extends Control
class_name FQAscensionScreen

signal home
signal fight(run: Dictionary)

const MAP_W := 1024.0
const MAP_H := 1536.0

var run = null              # the climb on screen (also a finished one, until its end card is left)
var picking := false        # the leader pick of a new climb is open
var launch := false         # a fight starts now (not when the player just left the board: then the menu, with Continue)
var world_open := false     # on an act, the player opened the world map
var chosen = null           # at the fork: the biome tapped, waiting for "Climb here"
var card_fn = null          # a card opened by a button (perks, a question): a Callable building it
var cam = null              # the world camera { s, tx, ty } (screen = map * s + t)
var phone := false
var save_ok := true         # false in tests and screenshots: never write the player's records or skins

var _view := ""
var _world: Control
var _map_rect: TextureRect
var _trail: Control
var _spots: Control
var _area: Control          # the act's node area
var _at := {}               # node id -> its spot in the act area
var _fly: Tween
var _drag := { "on": false, "moved": 0.0, "from": Vector2.ZERO }
var _blur_cache := {}


func _ready() -> void:
	set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	clip_contents = true
	resized.connect(_on_resize)
	render()


static func A() -> Dictionary:
	return FQData.ASCENSION


func biome(id) -> Dictionary:
	return A().biomes[id]


func _save() -> void:
	if run != null and run.status != "won" and run.status != "lost":
		FQAscension.save(run)


func _on_resize() -> void:
	if _view == "world" and _world != null and is_instance_valid(_world):
		cam = _target()
		_draw_world()
	elif _view == "act" and _area != null and is_instance_valid(_area):
		_place_act.call_deferred()


# ---------------------------------------------------------------- the scene

func render() -> void:
	if run != null and run.status == "fighting" and not launch:
		run = null   # left a fight: the menu (Continue resumes it)
	if run != null and run.status == "fighting":
		launch = false
		fight.emit(run)
		return
	launch = false
	for c in get_children():
		c.queue_free()
	_world = null
	_area = null
	var v := _view_of()
	_view = v
	var bg := ColorRect.new()
	bg.color = Color("1b130c")
	bg.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	add_child(bg)
	if v == "world":
		_world_scene()
	elif v == "story":
		_story_scene()
	else:
		_act_scene()
	_hud(v)
	_modal(v)


func _view_of() -> String:
	if run == null or run.status in ["recruit", "world", "won", "lost"]:
		return "world"
	if run.status == "map" and (not run.get("introSeen") or world_open):
		return "world"
	if run.status == "event" or run.status == "merchant":
		return "story"
	return "act"


## The browser's phone rules (max-width 760px).
func narrow() -> bool:
	return _size().x < 760


func _size() -> Vector2:
	return size if size.x > 0 else get_viewport_rect().size


# ---------------------------------------------------------------- the HUD

func _hud(v: String) -> void:
	var W := _size()
	var back := FQAsc.round_button("←", "Ascension menu (your climb is saved)" if run != null else "Home")
	back.pressed.connect(func():
		if run == null and not picking:
			home.emit()
			return
		run = null
		picking = false
		card_fn = null
		chosen = null
		world_open = false
		cam = null
		render())
	back.position = Vector2(14, 12)
	add_child(back)
	var title: String
	var sub := ""
	if v == "world":
		title = "Ascension" if run == null else "The summit" if run.status == "won" else "Act %d · %s" % [mini(int(run.act) + 1, A().route.size()), biome(run.biome).name]
	else:
		title = "Act %d · %s" % [int(run.act) + 1, biome(run.biome).name]
		var fl := 0
		if run.get("pos") != null:
			fl = mini(int(A().floors), int(FQAscension.node_of(run, run.pos).floor) + 1)
		sub = "Floor %d of %d" % [fl, int(A().floors)]
	var ban := FQAsc.banner(title, sub, int(clampf(W.x * 0.03, 20, 30)))
	var top := CenterContainer.new()
	top.set_anchors_and_offsets_preset(Control.PRESET_TOP_WIDE)
	top.offset_top = 4
	top.mouse_filter = Control.MOUSE_FILTER_IGNORE
	top.add_child(ban)
	add_child(top)
	if v != "world":
		var wb := FQAsc.round_button("world", "World map")
		wb.position = Vector2(W.x - 14 - 46, 12)
		wb.pressed.connect(func():
			world_open = true
			render())
		add_child(wb)
	if run != null:
		var wrap := VBoxContainer.new()
		wrap.add_theme_constant_override("separation", 8)
		var slim := narrow() and v != "world"   # phones, on the act and story views: one centred row under the banner
		wrap.add_child(FQAsc.party(run, false, narrow()))
		var row := HBoxContainer.new()
		row.add_theme_constant_override("separation", 10)
		row.add_child(FQAsc.gold(run))
		if v != "world":
			var pk := FQAsc.button("Perks · %d" % run.items.size(), false, "", 14)
			pk.custom_minimum_size.y = 34
			pk.pressed.connect(func():
				card_fn = _perks_card
				render())
			row.add_child(pk)
		wrap.add_child(row)
		if slim:
			var line := HBoxContainer.new()
			line.add_theme_constant_override("separation", 6)
			line.alignment = BoxContainer.ALIGNMENT_CENTER
			for ch in wrap.get_children():
				wrap.remove_child(ch)
				ch.size_flags_vertical = Control.SIZE_SHRINK_CENTER
				line.add_child(ch)
			wrap.queue_free()
			wrap = VBoxContainer.new()
			wrap.add_child(line)
		add_child(wrap)
		wrap.position = Vector2(12, 84)
		if slim:
			wrap.position = Vector2((W.x - wrap.get_combined_minimum_size().x) / 2, 66)
		elif v != "act":   # bottom left (on the act map it sits under the back button)
			wrap.position.y = W.y - 12 - wrap.get_combined_minimum_size().y
	if v == "world":
		var z := VBoxContainer.new()
		z.add_theme_constant_override("separation", 8)
		var zi := FQAsc.round_button("+", "Zoom in")
		zi.pressed.connect(func(): _zoom_at(1.4, _size() / 2))
		var zo := FQAsc.round_button("−", "Zoom out")
		zo.pressed.connect(func(): _zoom_at(1 / 1.4, _size() / 2))
		z.add_child(zi)
		z.add_child(zo)
		add_child(z)
		z.position = Vector2(W.x - 12 - 46, W.y / 2 - 50)


# ---------------------------------------------------------------- the world view

func _blurred(path: String) -> Texture2D:
	if _blur_cache.has(path):
		return _blur_cache[path]
	var img: Image = FQUi.tex(path).get_image()
	if img.is_compressed():
		img.decompress()
	img.resize(24, 36, Image.INTERPOLATE_BILINEAR)   # blur(22px): shrink hard, then grow back smoothly
	img.resize(192, 288, Image.INTERPOLATE_CUBIC)
	var t := ImageTexture.create_from_image(img)
	_blur_cache[path] = t
	return t


func _world_scene() -> void:
	_world = Control.new()
	_world.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	_world.clip_contents = true
	_world.mouse_filter = Control.MOUSE_FILTER_STOP
	_world.gui_input.connect(_world_input)
	add_child(_world)
	var bg := TextureRect.new()   # the map, blurred and darkened, fills the screen behind it
	bg.texture = _blurred(A().worldMap)
	bg.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	bg.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_COVERED
	bg.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	bg.texture_filter = CanvasItem.TEXTURE_FILTER_LINEAR
	bg.modulate = Color(0.55, 0.55, 0.55)
	bg.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_world.add_child(bg)
	_map_rect = TextureRect.new()
	_map_rect.texture = FQUi.tex(A().worldMap)
	_map_rect.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	_map_rect.stretch_mode = TextureRect.STRETCH_SCALE
	_map_rect.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_world.add_child(_map_rect)
	_trail = _Trail.new()
	_trail.screen = self
	_trail.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	_trail.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_world.add_child(_trail)
	_spots = Control.new()
	_spots.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	_spots.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_world.add_child(_spots)
	var forks: Array = FQAscension.forks(run) if run != null and run.status == "world" else []
	for id in A().biomes:
		var been: bool = run != null and run.path.has(id)
		var here: bool = run != null and id == run.biome and run.status != "won"
		var open: bool = forks.has(id) or (run != null and here and run.status == "map")
		var spot := _Spot.new()
		spot.id = id
		spot.been = been
		spot.open = open
		spot.chosen = chosen == id
		spot.summit = run != null and run.status == "won" and id == "peak"
		spot.label = biome(id).name
		spot.leader = run.leader if here else ""
		spot.small = narrow()
		spot.mouse_filter = Control.MOUSE_FILTER_PASS if open else Control.MOUSE_FILTER_IGNORE
		if open:
			spot.mouse_default_cursor_shape = Control.CURSOR_POINTING_HAND
			spot.tapped.connect(func():
				if _drag.moved > 6:
					return
				if run.status == "world":
					chosen = id
					render()
					return
				_enter_act())
		_spots.add_child(spot)
		spot.build()
	# the camera starts where it was and glides to its target (between acts it flies to the new biome)
	var goal := _target()
	var from: Dictionary = _clamp(cam.duplicate()) if cam != null else goal.duplicate()
	cam = from
	_draw_world()
	if absf(from.s - goal.s) > 0.001 or absf(from.tx - goal.tx) > 1 or absf(from.ty - goal.ty) > 1:
		_fly = create_tween()
		_fly.tween_method(func(k: float):
			var e := 2 * k * k if k < 0.5 else 1 - pow(-2 * k + 2, 2) / 2
			cam = { "s": from.s + (goal.s - from.s) * e, "tx": from.tx + (goal.tx - from.tx) * e, "ty": from.ty + (goal.ty - from.ty) * e }
			_draw_world(), 0.0, 1.0, 0.9)


func _fit() -> float:
	var W := _size()
	return minf(W.x / MAP_W, W.y / MAP_H)


func _cover() -> float:
	var W := _size()
	return maxf(W.x / MAP_W, W.y / MAP_H)


func _clamp(c: Dictionary) -> Dictionary:
	var W := _size()
	c.s = maxf(_fit(), minf(_cover() * 3, c.s))
	var w: float = MAP_W * c.s
	var h: float = MAP_H * c.s
	c.tx = (W.x - w) / 2 if w <= W.x else minf(0.0, maxf(W.x - w, c.tx))
	c.ty = (W.y - h) / 2 if h <= W.y else minf(0.0, maxf(W.y - h, c.ty))
	return c


## What the camera looks at: the whole mountain (menu, end), or the party (and, at the fork, the ways on).
func _focus():
	if run == null or run.status == "won" or run.status == "lost":
		return null
	if run.status == "world":
		return [run.biome] + FQAscension.forks(run)
	return [run.biome]


func _side() -> bool:
	var W := _size()
	return W.x >= 1000 and W.x > W.y


func _target() -> Dictionary:
	var W := _size()
	var spots = _focus()
	if spots == null:
		return _clamp({ "s": _fit(), "tx": 0.0, "ty": 0.0 })
	var xs := []
	var ys := []
	for id in spots:
		var p: Array = A().mapSpots[id]
		xs.append(p[0] / 100.0 * MAP_W)
		ys.append(p[1] / 100.0 * MAP_H)
	var cx: float = (xs.min() + xs.max()) / 2
	var cy: float = (ys.min() + ys.max()) / 2
	var span_x: float = xs.max() - xs.min() + 360
	var span_y: float = ys.max() - ys.min() + 420
	var card_h := 0.0 if _side() else minf(300.0, W.y * 0.36)
	var vw := W.x * 0.58 if _side() else W.x
	var vh := W.y - card_h - 70
	var s := minf(_cover() * 1.5, maxf(_fit(), minf(vw / span_x, vh / span_y)))
	return _clamp({ "s": s, "tx": vw / 2 - cx * s, "ty": 70 + vh * 0.55 - cy * s })


func to_screen(id) -> Vector2:
	var p: Array = A().mapSpots[id]
	return Vector2(cam.tx + p[0] / 100.0 * MAP_W * cam.s, cam.ty + p[1] / 100.0 * MAP_H * cam.s)


func _draw_world() -> void:
	if _map_rect == null or not is_instance_valid(_map_rect):
		return
	_map_rect.position = Vector2(cam.tx, cam.ty)
	_map_rect.size = Vector2(MAP_W, MAP_H) * cam.s
	for s in _spots.get_children():
		s.position = to_screen(s.id)
	_trail.queue_redraw()


func _zoom_at(k: float, at: Vector2) -> void:
	if cam == null:
		return
	if _fly != null and _fly.is_valid():
		_fly.kill()
	var s: float = cam.s
	cam.s = s * k
	_clamp(cam)
	var r: float = cam.s / s
	cam.tx = at.x - (at.x - cam.tx) * r
	cam.ty = at.y - (at.y - cam.ty) * r
	_clamp(cam)
	_draw_world()


func _world_input(e: InputEvent) -> void:
	if e is InputEventMouseButton:
		if e.button_index == MOUSE_BUTTON_WHEEL_UP and e.pressed:
			_zoom_at(1.15, e.position)
		elif e.button_index == MOUSE_BUTTON_WHEEL_DOWN and e.pressed:
			_zoom_at(1 / 1.15, e.position)
		elif e.button_index == MOUSE_BUTTON_LEFT:
			_drag.on = e.pressed
			if e.pressed:
				_drag.moved = 0.0
				if _fly != null and _fly.is_valid():
					_fly.kill()
	elif e is InputEventMouseMotion and _drag.on and cam != null:
		_drag.moved += absf(e.relative.x) + absf(e.relative.y)
		cam.tx += e.relative.x
		cam.ty += e.relative.y
		_clamp(cam)
		_draw_world()
	elif e is InputEventMagnifyGesture:
		_zoom_at(e.factor, e.position)


func _enter_act() -> void:
	run.introSeen = true
	world_open = false
	_save()
	render()


# ---------------------------------------------------------------- the act view

func _cover_rect(path: String, dark := 0.0) -> TextureRect:
	var r := TextureRect.new()
	r.texture = FQUi.tex(path)
	r.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	r.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_COVERED
	r.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	r.mouse_filter = Control.MOUSE_FILTER_IGNORE
	if dark > 0:
		r.modulate = Color(1 - dark, 1 - dark, 1 - dark)
	return r


func _act_scene() -> void:
	var b := biome(run.biome)
	var W := _size()
	var tall := W.y > W.x
	var g = b.get("stage")
	if g:
		add_child(_cover_rect("assets/stages/%s-%s.webp" % [g, "portrait" if tall else "landscape"]))
	else:
		add_child(_cover_rect(b.bg, 0.4))
	var vig := _Vignette.new()
	vig.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	vig.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(vig)
	_area = _ActArea.new()
	_area.screen = self
	_area.mouse_filter = Control.MOUSE_FILTER_IGNORE
	var aw := minf(W.x * 0.94, 760.0)
	var area_top := 146.0 if narrow() else 70.0   # phones: under the party row
	var area_bottom := 44.0 if narrow() else 12.0
	_area.position = Vector2((W.x - aw) / 2, area_top)
	_area.size = Vector2(aw, W.y - area_top - area_bottom)
	add_child(_area)
	var open: Array = FQAscension.choices(run)
	for n in run.map.nodes:
		var t := _Node.new()
		t.screen = self
		t.node = n
		t.open = open.has(n.id)
		t.seen = run.visited.has(n.id)
		t.here = run.get("pos") == n.id
		t.boss_id = b.boss
		_area.add_child(t)
		t.build()
		if t.open:
			var id: String = n.id
			t.tapped.connect(func():
				FQAscension.enter(run, id)
				_save()
				launch = true
				render())
	var walker := _token(run.leader)
	walker.name = "Walker"
	_area.add_child(walker)
	# the legend, bottom right
	var leg := FQAsc.glow(Vector4(14, 10, 14, 10), 0.78)
	var col := VBoxContainer.new()
	col.add_theme_constant_override("separation", 4)
	leg.add_child(col)
	for k in FQAsc.NODE:
		var h := HBoxContainer.new()
		h.add_theme_constant_override("separation", 6)
		h.tooltip_text = FQAsc.NODE[k][1]
		h.mouse_filter = Control.MOUSE_FILTER_PASS
		h.add_child(FQAsc.glyph(k, 20, Color(FQAsc.CREAM, 0.2), FQAsc.CREAM))
		var l := FQAsc.cream(FQAsc.NODE[k][0], "bold", 15)
		h.add_child(l)
		col.add_child(h)
	add_child(leg)
	leg.mouse_filter = Control.MOUSE_FILTER_PASS
	var lm := leg.get_combined_minimum_size()
	leg.position = Vector2(W.x - 12 - lm.x, W.y - 60 - lm.y)
	if tall:   # phones: the legend would sit on the nodes
		leg.visible = false
	_place_act.call_deferred()


## The leader's token (.asc-token): a round portrait on its element, with a little pointer below.
func _token(name: String) -> Control:
	var t := _Token.new()
	t.who = name
	t.mouse_filter = Control.MOUSE_FILTER_IGNORE
	t.build()
	return t


## A stable jitter for a node (js: the run's seed, the node and a key hashed together), from -0.5 to 0.5.
func jit(id: String, k: String) -> float:
	var x := 0
	for ch in "%d%s%s" % [int(run.seed), id, k]:
		x = (x * 31 + ch.unicode_at(0)) & 0xFFFFFFFF
	return float(x % 1000) / 1000.0 - 0.5


func _place_act() -> void:
	if _area == null or not is_instance_valid(_area):
		return
	var w := _area.size.x
	var h := _area.size.y
	var F := float(A().floors)
	var L := float(A().lanes)
	var pad_x := minf(70.0, w * 0.12)
	var top := minf(110.0, h * 0.13)
	var bottom := minf(60.0, h * 0.07)
	_at.clear()
	for n in run.map.nodes:
		if n.type == "boss":
			_at[n.id] = Vector2(w / 2, top * 0.62)
		else:
			_at[n.id] = Vector2(pad_x + (n.lane + 0.5) / L * (w - 2 * pad_x) + jit(n.id, "x") * (w - 2 * pad_x) / L * 0.45,
				h - bottom - n.floor / (F - 0.4) * (h - top - bottom - 40) + jit(n.id, "y") * 14)
	for c in _area.get_children():
		if c is _Node:
			c.position = _at[c.node.id] - c.size / 2
	var walker: Control = _area.get_node("Walker")
	walker.visible = run.get("pos") != null
	if walker.visible:
		var here: Vector2 = _at[run.pos]
		walker.position = Vector2(here.x - 24, here.y - 82)
	_area.queue_redraw()


# ---------------------------------------------------------------- the story view

func _story_scene() -> void:
	var b := biome(run.biome)
	var W := _size()
	add_child(_cover_rect(b.bg))
	var veil := TextureRect.new()
	var g := Gradient.new()
	g.offsets = PackedFloat32Array([0.0, 0.3, 0.8, 1.0])
	g.colors = PackedColorArray([Color(0.055, 0.031, 0.016, 0.125), Color(0.055, 0.031, 0.016, 0.0), Color(0.055, 0.031, 0.016, 0.63), Color(0.055, 0.031, 0.016, 0.63)])
	var gt := GradientTexture2D.new()
	gt.gradient = g
	gt.fill_from = Vector2(0, 0)
	gt.fill_to = Vector2(0, 1)
	veil.texture = gt
	veil.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	veil.stretch_mode = TextureRect.STRETCH_SCALE
	veil.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	veil.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(veil)
	var shop: bool = run.status == "merchant"
	var ev = run.get("event")
	var who = null if shop or ev == null or ev.get("kind") == "shrine" or not ev.get("speaker") else ev.speaker
	if who == null:   # a sign in a painted circle: the merchant's purse up top, a shrine or a mystery on the left
		var kind := "merchant" if shop else "shrine" if ev != null and ev.get("kind") == "shrine" else "mystery"
		if shop and narrow():   # phones: no purse sign (the card fills the screen)
			return
		var d := 110.0 if shop else 118.0 if narrow() else clampf(W.x * 0.18, 120, 210)
		var col: Color = { "merchant": Color("d8a93a"), "shrine": Color("5ea47a"), "mystery": Color("7c6ab8") }[kind]
		var sign := FQPainted.make({ "mode": 0, "center": Vector2(0.35, 0.3), "spread": Vector2(0.9, 0.9), "c0": Color("fff6d8"), "c1": col, "c2": col.darkened(0.15),
			"mid": 0.72, "radii": Vector4(d / 2, d / 2, d / 2, d / 2), "rough": 2.5, "grain": 0.09, "shadow_alpha": 0.6, "shadow_y": 10.0, "shadow_blur": 22.0 }, Vector4.ZERO, 40.0)
		sign.custom_minimum_size = Vector2(d, d)
		var gl := FQAsc.glyph(kind, d * 0.62, Color("e8d3a6"))
		gl.set_anchors_and_offsets_preset(Control.PRESET_CENTER)
		var cc := CenterContainer.new()
		cc.add_child(gl)
		sign.add_child(cc)
		add_child(sign)
		if shop:
			sign.position = Vector2(W.x / 2 - 55, 76)
		elif narrow():
			sign.position = Vector2(W.x / 2 - d / 2, 150)
		else:
			sign.position = Vector2(maxf(W.x * 0.04, 16.0), W.y - minf(W.y * 0.46, 380.0) - d)


# ---------------------------------------------------------------- the cards over the scene

## A painted card and its column; `width` is its widest.
func _card(width: float, slim := false, left := false) -> Array:
	var W := _size()
	var c := FQAsc.card(minf(width, W.x - 32), Vector4(26, 20, 26, 20) if slim else Vector4(30, 26, 30, 24) if not narrow() else Vector4(18, 22, 18, 20))
	var v := VBoxContainer.new()
	v.add_theme_constant_override("separation", 12)
	v.alignment = BoxContainer.ALIGNMENT_CENTER
	c.add_child(v)
	return [c, v]


func _title(t: String) -> Label:
	var l := FQAsc.text(t, "display", int(clampf(_size().x * 0.04, 24, 34)), FQAsc.TITLE, true)
	l.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	return l


func _actions(buttons: Array) -> Control:
	var r := FQAsc.row(12)
	for b in buttons:
		r.add_child(b)
	return r


func _modal(v: String) -> void:
	var built = null
	if card_fn != null:
		built = card_fn.call()
	elif run == null and picking:
		built = _leader_card()
	elif run == null:
		built = _menu_card()
	elif run.status == "recruit":
		built = _recruit_card()
	elif run.status == "world":
		built = _fork_card() if chosen != null else _slim_line("%s is behind you. The path splits: [b]tap where to climb next[/b]." % biome(run.biome).name)
	elif run.status == "map" and v == "world":
		built = _intro_card()
	elif run.status == "campfire":
		built = _camp_card()
	elif run.status == "picking":
		built = _pick_card()
	elif run.status == "event":
		built = _event_card()
	elif run.status == "merchant":
		built = _shop_card()
	elif run.status == "won" or run.status == "lost":
		built = _end_card()
	if built == null:
		return
	var pos := "center"
	if (run == null and not picking and card_fn == null) or (run != null and card_fn == null and ((run.status == "map" and v == "world") or run.status == "world")):
		pos = "dock"
	elif v == "story" and card_fn == null:
		pos = "story"
	var W := _size()
	var holder := Control.new()
	holder.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	holder.mouse_filter = Control.MOUSE_FILTER_IGNORE if pos != "center" else Control.MOUSE_FILTER_STOP
	add_child(holder)
	if pos == "center":
		var shade := _Shade.new()
		shade.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
		shade.mouse_filter = Control.MOUSE_FILTER_IGNORE
		holder.add_child(shade)
	var scroll := ScrollContainer.new()
	scroll.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	scroll.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
	scroll.mouse_filter = Control.MOUSE_FILTER_IGNORE if pos != "center" else Control.MOUSE_FILTER_PASS
	holder.add_child(scroll)
	var m := MarginContainer.new()
	m.custom_minimum_size = W
	m.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	m.mouse_filter = Control.MOUSE_FILTER_IGNORE
	scroll.add_child(m)
	var card: Control = built
	var mg := { "left": 16, "right": 16, "top": 70, "bottom": 20 }
	card.size_flags_horizontal = Control.SIZE_SHRINK_CENTER
	card.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	if pos == "dock":
		if _side():
			mg.right = int(W.x * 0.05)
			card.size_flags_horizontal = Control.SIZE_SHRINK_END
			if run != null and cam != null and _focus() != null:   # a spot near the right edge: the card docks left
				var goal := _target()
				var p: Array = A().mapSpots[chosen if chosen != null else run.biome]
				if goal.tx + p[0] / 100.0 * MAP_W * goal.s > W.x * 0.55:
					card.size_flags_horizontal = Control.SIZE_SHRINK_BEGIN
					mg.left = int(W.x * 0.05)
					mg.right = 0
		else:
			card.size_flags_vertical = Control.SIZE_SHRINK_END
			mg.bottom = 22
			if run != null and _focus() != null:
				var goal := _target()
				var p: Array = A().mapSpots[chosen if chosen != null else run.biome]
				if goal.ty + p[1] / 100.0 * MAP_H * goal.s > W.y * 0.55:
					card.size_flags_vertical = Control.SIZE_SHRINK_BEGIN
					mg.top = 64
	elif pos == "story":
		card.size_flags_vertical = Control.SIZE_SHRINK_END
		mg.bottom = 26 if _side() else 64 if narrow() else 22
	for k in mg:
		m.add_theme_constant_override("margin_" + k, mg[k])
	m.add_child(card)


func _slim_line(bb: String) -> Control:
	var cv := _card(430, true)
	cv[1].add_child(FQAsc.rich(bb, 16))
	return cv[0]


func _menu_card() -> Control:
	var saved = FQAscension.load_run()
	var best := FQRecords.ascension_best()
	var cv := _card(560)
	var v: VBoxContainer = cv[1]
	v.add_child(_title("Ascension"))
	v.add_child(FQAsc.rich("Climb the mountain to [b]Frostfang Peak[/b]. Pick a leader, choose your path through each land, gather companions and perks, and beat the boss of every act. Reach the summit to unlock an [b]Ascension skin[/b] for your leader."))
	if saved != null:
		var s := HBoxContainer.new()
		s.alignment = BoxContainer.ALIGNMENT_CENTER
		s.add_theme_constant_override("separation", 8)
		for i in saved.team.size():
			s.add_child(FQAsc.face(saved.team[i], 36, not saved.allies[i].alive))
		var info := VBoxContainer.new()
		info.add_theme_constant_override("separation", -2)
		info.add_child(FQAsc.text("Climb in progress", "bold", 16, FQAsc.INK))
		var n: int = saved.items.size()
		info.add_child(FQAsc.text("Act %d · %s · %d perk%s" % [int(saved.act) + 1, biome(saved.biome).name, n, "" if n == 1 else "s"], "body", 13, FQAsc.MUTED))
		var im := MarginContainer.new()
		im.add_theme_constant_override("margin_left", 6)
		im.add_child(info)
		s.add_child(im)
		v.add_child(s)
	var acts := []
	if saved != null:
		var go := FQAsc.button("Continue", true)
		go.pressed.connect(func():
			run = FQAscension.load_run()
			cam = null
			if run != null and run.status == "fighting":
				launch = true
			render())
		acts.append(go)
		var ab := FQAsc.button("Abandon")
		ab.pressed.connect(func(): _ask("Abandon this climb?", "It can't be brought back.", "Abandon", func():
			FQAscension.clear()
			render()))
		acts.append(ab)
	var nw := FQAsc.button("New climb", saved == null)
	nw.pressed.connect(func():
		var start := func():
			FQAscension.clear()
			picking = true
			cam = null
			render()
		if FQAscension.load_run() != null:
			_ask("Start a new climb?", "The climb in progress will be lost.", "New climb", start)
		else:
			start.call())
	acts.append(nw)
	v.add_child(_actions(acts))
	if not best.is_empty():
		v.add_child(FQAsc.rich("[color=#6b5233]Best climb: [b]%s[/b], led by %s[/color]" % ["the summit" if best.won else "Act %d, %s" % [int(best.act) + 1, biome(best.biome).name], best.leader], 14))
	v.add_child(FQAsc.rich("[color=#6b5233]New mode: placeholder bosses and numbers, still being tuned.[/color]", 13))
	return cv[0]


func _leader_card() -> Control:
	var cv := _card(900)
	var v: VBoxContainer = cv[1]
	v.add_child(_title("Choose your leader"))
	v.add_child(FQAsc.rich("Your leader climbs the whole way and never leaves the party. A companion joins before the first fight."))
	var grid := GridContainer.new()
	var inner := minf(900.0, _size().x - 32) - 60
	var gap := 6 if narrow() else 12
	inner = minf(900.0, _size().x - 32) - (36 if narrow() else 60)
	grid.columns = 3 if narrow() else maxi(1, int((inner + gap) / (118 + gap)))
	grid.add_theme_constant_override("h_separation", gap)
	grid.add_theme_constant_override("v_separation", gap)
	grid.add_theme_constant_override("h_separation", 12)
	grid.add_theme_constant_override("v_separation", 12)
	for c in FQData.characters.filter(func(c): return FQData.is_playable(c)):
		var b := FQAsc.char_pick(c.name, narrow())
		b.custom_minimum_size.x = (inner - (grid.columns - 1) * gap) / grid.columns
		var name: String = c.name
		b.pressed.connect(func():
			run = FQAscension.new_run(name)
			picking = false
			_save()
			render())
		grid.add_child(b)
	var gc := CenterContainer.new()
	gc.add_child(grid)
	v.add_child(gc)
	var back := FQAsc.button("Back")
	back.pressed.connect(func():
		picking = false
		render())
	v.add_child(_actions([back]))
	return cv[0]


func _recruit_card() -> Control:
	var first: bool = run.team.size() == 1 and run.act == 0
	var cv := _card(560)
	var v: VBoxContainer = cv[1]
	v.add_child(_title("A companion" if first else "A new face"))
	v.add_child(FQAsc.rich(("%s won't climb alone. Who comes along?" % run.leader if first else "Someone on the road wants to climb with you.")
		+ " " + ("They join the party." if run.team.size() < 3 else "They join your reserve: swap them in at a campfire.")))
	var grid := HBoxContainer.new()
	grid.alignment = BoxContainer.ALIGNMENT_CENTER
	grid.add_theme_constant_override("separation", 12)
	for n in run.recruitOffer:
		var b := FQAsc.char_pick(n, narrow())
		b.custom_minimum_size.x = (minf(560.0, _size().x - 32) - (40 if phone else 60) - 24) / 3.0
		var name: String = n
		b.pressed.connect(func():
			FQAscension.recruit(run, name)
			_save()
			render())
		grid.add_child(b)
	v.add_child(grid)
	var skip := FQAsc.button("Climb alone" if first else "No thanks")
	skip.pressed.connect(func():
		var go := func():
			FQAscension.recruit(run, null)
			_save()
			render()
		if first:
			_ask("Climb alone?", "A party of one meets weaker enemies, but it is still a lot harder.", "Climb alone", go)
		else:
			go.call())
	v.add_child(_actions([skip]))
	return cv[0]


func _intro_card() -> Control:
	var b := biome(run.biome)
	var cv := _card(430, true)
	var v: VBoxContainer = cv[1]
	v.add_child(_title(b.name))
	v.add_child(FQAsc.rich("[i]%s[/i]" % b.intro))
	var go := FQAsc.button(("Back to %s" if run.get("introSeen") else "Enter %s") % b.name, true)
	go.pressed.connect(_enter_act)
	v.add_child(_actions([go]))
	return cv[0]


func _fork_card() -> Control:
	var b := biome(chosen)
	var cv := _card(430, true)
	var v: VBoxContainer = cv[1]
	v.add_child(_title(b.name))
	v.add_child(FQAsc.rich("[i]%s[/i]" % b.intro))
	var go := FQAsc.button("Climb to %s" % b.name, true)
	go.pressed.connect(func():
		FQAscension.choose_biome(run, chosen)
		chosen = null
		run.introSeen = false
		_save()
		render())
	var again := FQAsc.button("Look again")
	again.pressed.connect(func():
		chosen = null
		render())
	v.add_child(_actions([go, again]))
	return cv[0]


func _camp_card() -> Control:
	var cf: Dictionary = run.campfire
	var cv := _card(560)
	var v: VBoxContainer = cv[1]
	var fire := FQAsc.glyph("campfire", 64, Color("f29a3a"))
	fire.size_flags_horizontal = Control.SIZE_SHRINK_CENTER
	v.add_child(fire)
	var tw := fire.create_tween().set_loops()
	fire.pivot_offset = Vector2(32, 40)
	tw.tween_property(fire, "scale", Vector2(1.07, 1.07), 0.8).set_trans(Tween.TRANS_SINE)
	tw.tween_property(fire, "scale", Vector2.ONE, 0.8).set_trans(Tween.TRANS_SINE)
	v.add_child(_title("Campfire"))
	var revived: Array = cf.get("revived", [])
	v.add_child(FQAsc.rich("[b]%s[/b] %s back up by the fire (%d%% HP)." % [" and ".join(revived), "gets" if revived.size() == 1 else "get", roundi(A().campfire.revive * 100)]
		if revived.size() > 0 else "The party sits down by the fire."))
	v.add_child(FQAsc.party(run, true))
	if run.reserve.size() > 0:
		var rh := FQAsc.text("Reserve", "display", 18, Color("6d4527"))
		rh.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
		v.add_child(rh)
		for ri in run.reserve.size():
			var r: Dictionary = run.reserve[ri]
			var line := FQAsc.row(8)
			line.add_child(FQAsc.face(r.name, 36))
			var nm := FQAsc.text(r.name, "bold", 16, FQAsc.INK)
			nm.size_flags_vertical = Control.SIZE_SHRINK_CENTER
			line.add_child(nm)
			for ti in run.team.size():
				if run.team[ti] == run.leader:
					continue
				var sw := FQAsc.button("Swap for %s" % run.team[ti], false, "", 14)
				sw.custom_minimum_size.y = 34
				var a: int = ti
				var b: int = ri
				sw.pressed.connect(func():
					FQAscension.swap(run, a, b)
					_save()
					render())
				line.add_child(sw)
			v.add_child(line)
	var rest := FQAsc.button("Rest", true, "Everyone heals %d%%" % roundi(A().campfire.heal * 100))
	rest.pressed.connect(func():
		FQAscension.camp(run, "rest")
		_save()
		render())
	var forage := FQAsc.button("Forage", true, "A perk pick (Silver+)")
	forage.pressed.connect(func():
		FQAscension.camp(run, "forage")
		_save()
		render())
	v.add_child(_actions([rest, forage]))
	return cv[0]


func _pick_card() -> Control:
	var o: Dictionary = run.offer
	var t: Dictionary = FQData.ENDLESS.tiers[o.tier]
	var titles := { "battle": "Victory!", "elite": "Elite down!", "boss": "%s cleared!" % biome(run.biome).name, "treasure": "Treasure!", "event": "A gift" }
	var cv := _card(900)
	var v: VBoxContainer = cv[1]
	v.add_child(_title(titles.get(o.get("source", ""), "A perk")))
	if run.get("found"):
		var f := HBoxContainer.new()
		f.alignment = BoxContainer.ALIGNMENT_CENTER
		f.add_theme_constant_override("separation", 6)
		f.add_child(FQAsc.glyph("gold", 24, Color("f4c542"), Color("5a3a08")))
		f.add_child(FQAsc.text("+%d gold" % int(run.found), "display", 18, Color("7a540c")))
		v.add_child(f)
	var pill := FQMenu.text("%s pick" % t.name, "display", 16, Color("2a1a0e"))
	var sb := FQMenu.box(Color(t.color), Color(0, 0, 0, 0), 0, 999)
	sb.content_margin_left = 14
	sb.content_margin_right = 14
	sb.content_margin_top = 3
	sb.content_margin_bottom = 4
	pill.add_theme_stylebox_override("normal", sb)
	pill.size_flags_horizontal = Control.SIZE_SHRINK_CENTER
	v.add_child(pill)
	var narrow := narrow()   # phones: the cards stacked, full width
	var cards: BoxContainer = VBoxContainer.new() if narrow else HBoxContainer.new()
	cards.alignment = BoxContainer.ALIGNMENT_CENTER
	cards.add_theme_constant_override("separation", 10 if narrow else 14)
	var w := minf(900.0, _size().x - 32) - 36 - 40 if narrow else 220.0
	for id in o.items:
		var c := FQPerkPick.item_card(id, w)
		var tap := FQPress.new()
		c.add_child(tap)
		c.mouse_default_cursor_shape = Control.CURSOR_POINTING_HAND
		var pid: String = id
		tap.tapped.connect(func(_t):
			FQAscension.pick(run, pid)
			_save()
			render())
		cards.add_child(c)
	v.add_child(cards)
	var can := FQAscension.can_reroll(run)
	var rr := FQAsc.button("Rerolled" if run.get("rerolled") else "Reroll (1)" if can else "No reroll")
	rr.set_disabled(not can)
	rr.pressed.connect(func():
		FQAscension.reroll(run)
		_save()
		render())
	var skip := FQAsc.button("Skip")
	skip.pressed.connect(func(): _ask("Skip this perk?", "You won't get another pick for this one.", "Skip", func():
		FQAscension.pick(run, null)
		_save()
		render()))
	v.add_child(_actions([rr, skip]))
	return cv[0]


## An event or a shrine (.asc-card.story): the speaker's portrait on the card's corner, the text and the choices;
## then what happened, and on.
func _event_card() -> Control:
	var ev: Dictionary = run.event
	var shrine: bool = ev.get("kind") == "shrine"
	var who = null if shrine or not ev.get("speaker") else ev.speaker
	var cv := _card(720)
	var card: FQPainted = cv[0]
	var v: VBoxContainer = cv[1]
	v.alignment = BoxContainer.ALIGNMENT_BEGIN
	var holder := Control.new()   # the card, and the speaker's portrait pinned to its top-left corner, behind it
	holder.mouse_filter = Control.MOUSE_FILTER_IGNORE
	if who != null:
		var fig_d := minf(250.0, _size().y * 0.32) if narrow() else minf(320.0, _size().y * 0.44)
		var fig := TextureRect.new()
		fig.texture = FQUi.art_of({ "side": "ally", "name": who, "char": FQData.character(who) })
		fig.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
		fig.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
		fig.size = Vector2(fig_d, fig_d)
		fig.position = Vector2(-fig_d / 2, -fig_d * 0.74)
		fig.mouse_filter = Control.MOUSE_FILTER_IGNORE
		holder.add_child(fig)
		var nm := FQAsc.glow(Vector4(22, 4, 22, 6), 0.94)
		nm.mat.set_shader_parameter("c0", Color("4a2a10", 0.94))
		nm.add_child(FQAsc.cream(str(who), "display", 19))
		holder.set_meta("speaker", nm)
		holder.set_meta("fig", fig_d)
	if ev.get("step") == "result":
		var steps: Array = ev.get("steps", []) if ev.get("steps") != null else []
		var next: String = str(steps[0]) if steps.size() > 0 else ""
		var go_text := "To battle!" if next.begins_with("fight") else "See what it is" if next.begins_with("pick") else "Meet them" if next == "recruit" else "Onward"
		v.add_child(_left_title(ev.title))
		v.add_child(FQAsc.rich("[i][color=#6d4527]› %s[/color][/i]" % ev.choices[int(ev.picked)].label, 16, FQAsc.INK, true))
		v.add_child(FQAsc.rich(str(ev.get("result", "")), 16, FQAsc.INK, true))
		var go := FQAsc.button(go_text, true)
		go.pressed.connect(func():
			FQAscension.event_done(run)
			_save()
			if run.status == "fighting":
				launch = true
			render())
		v.add_child(_actions([go]))
	else:
		v.add_child(_left_title(ev.title))
		v.add_child(FQAsc.rich(str(ev.text), 16, FQAsc.INK, true))
		var list := VBoxContainer.new()
		list.add_theme_constant_override("separation", 8)
		for i in ev.choices.size():
			var c: Dictionary = ev.choices[i]
			var open := FQAscension.can_take(run, c)
			var need: float = float(c.need.gold) if c.get("need") is Dictionary and c.need.get("gold") else 0.0
			var why := "" if open else "Needs %d gold" % int(need) if need > 0 and float(run.get("gold", 0)) < need else "Nobody is down" if c.get("need") is Dictionary and c.need.get("fallen") else "Not now"
			var hint := str(c.get("hint", "")) if open and c.get("hint") != null else why
			var b := FQAsc.choice(c.label, hint, open)
			var idx: int = i
			b.pressed.connect(func():
				FQAscension.choose(run, idx)
				_save()
				render())
			list.add_child(b)
		v.add_child(list)
	if who == null:
		return card
	# the portrait behind the card's top-left corner, the name on the card's top edge
	var wrap := _Speaking.new()
	wrap.card = card
	wrap.fig = holder
	wrap.add_child(holder)
	wrap.add_child(card)
	var nm: Control = holder.get_meta("speaker")
	wrap.name_tag = nm
	wrap.add_child(nm)
	wrap.fig_d = holder.get_meta("fig")
	wrap.small = narrow()
	return wrap


func _left_title(t: String) -> Label:
	var l := _title(t)
	l.horizontal_alignment = HORIZONTAL_ALIGNMENT_LEFT
	return l


func _shop_card() -> Control:
	var shop: Dictionary = run.shop
	var M: Dictionary = A().merchant
	var gold := float(run.get("gold", 0))
	var cv := _card(900)
	var v: VBoxContainer = cv[1]
	var tag := FQAsc.glow(Vector4(22, 4, 22, 6), 0.94)
	tag.mat.set_shader_parameter("c0", Color("4a2a10", 0.94))
	tag.add_child(FQAsc.cream("The Merchant", "display", 19))
	tag.size_flags_horizontal = Control.SIZE_SHRINK_CENTER
	v.add_child(tag)
	v.add_child(_title("A Wandering Stall"))
	var said := HBoxContainer.new()
	said.alignment = BoxContainer.ALIGNMENT_CENTER
	said.add_theme_constant_override("separation", 8)
	said.add_child(FQAsc.text("\"Climbers! Coin for wonders, wonders for coin.\"", "body", 16, FQAsc.INK))
	said.add_child(FQAsc.gold(run, true))
	v.add_child(said)
	var narrow := _size().x < 760
	var wares := GridContainer.new()
	wares.columns = 1 if narrow else 3
	wares.add_theme_constant_override("h_separation", 12)
	wares.add_theme_constant_override("v_separation", 12)
	var inner := minf(900.0, _size().x - 32) - (40 if narrow else 60)
	for i in shop.perks.size():
		var p: Dictionary = shop.perks[i]
		var w := _ware(p, gold)
		w.custom_minimum_size.x = inner if narrow else (inner - 24) / 3.0
		var idx: int = i
		w.pressed.connect(func():
			FQAscension.buy(run, "perk", idx)
			_save()
			render())
		wares.add_child(w)
	v.add_child(wares)
	var acts := []
	var mend := FQAsc.button("Mend · %dg" % int(M.mend.price), false, "Done" if shop.mended else "Everyone heals %d%%" % roundi(M.mend.share * 100), 16)
	mend.set_disabled(shop.mended or gold < M.mend.price)
	mend.pressed.connect(func():
		FQAscension.buy(run, "mend")
		_save()
		render())
	acts.append(mend)
	for x in FQAscension.roster(run):
		if x.st.alive:
			continue
		var name: String = x.name
		var rv := FQAsc.button("Revive %s · %dg" % [name, int(M.revive.price)], false, "Back up at %d%% HP" % roundi(M.revive.share * 100), 16)
		rv.set_disabled(gold < M.revive.price)
		rv.pressed.connect(func():
			FQAscension.buy(run, "revive", name)
			_save()
			render())
		acts.append(rv)
	var full: bool = run.team.size() + run.reserve.size() >= 5
	var hire := FQAsc.button("Hire · %dg" % int(M.hire.price), false, "Hired" if shop.hired else "Party full" if full else "Choose from 3", 16)
	hire.set_disabled(shop.hired or full or gold < M.hire.price)
	hire.pressed.connect(func():
		FQAscension.buy(run, "hire")
		_save()
		render())
	acts.append(hire)
	v.add_child(_actions(acts))
	var leave := FQAsc.button("Leave", true)
	leave.pressed.connect(func():
		FQAscension.leave_shop(run)
		_save()
		render())
	v.add_child(_actions([leave]))
	return cv[0]


## A perk for sale (.asc-ware): a painted tile rimmed in its tier's colour; its price, or "Sold".
func _ware(p: Dictionary, gold: float) -> FQPainted:
	var it: Dictionary = FQData.ENDLESS_ITEMS[p.id]
	var T: Dictionary = FQData.ENDLESS.tiers[it.tier]
	var params := { "mode": 0, "center": Vector2(0.3, 0.15), "spread": Vector2(1.2, 1.2), "c0": Color("fffaf0"), "c1": Color("efe0bf"), "c2": Color("efe0bf"),
		"mid": 0.7, "radii": Vector4(18, 24, 16, 22), "rough": 2.0, "grain": 0.09, "rim_color": Color(T.color), "rim_width": 3.0,
		"shadow_alpha": 0.4, "shadow_y": 4.0, "shadow_blur": 8.0 }
	var hover := params.duplicate()
	hover.c0 = Color("fffdf6")
	var row := narrow()   # phones: a row (icon, words, price)
	var w := FQPainted.make(params, Vector4(14, 10, 14, 10) if row else Vector4(10, 14, 10, 12), 14.0).make_button(hover)
	var v := VBoxContainer.new()
	v.add_theme_constant_override("separation", 0 if row else 3)
	v.mouse_filter = Control.MOUSE_FILTER_IGNORE
	var icon := FQUi.icon_rect(FQUi.tex(FQEndless.item_icon(p.id)), 40 if row else 48)
	icon.size_flags_horizontal = Control.SIZE_SHRINK_CENTER
	icon.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	var line := HBoxContainer.new()
	line.add_theme_constant_override("separation", 10)
	line.mouse_filter = Control.MOUSE_FILTER_IGNORE
	if row:
		w.add_child(line)
		line.add_child(icon)
		v.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		line.add_child(v)
	else:
		w.add_child(v)
		v.add_child(icon)
	for l in [[it.name, "display", 16, FQAsc.INK], [T.name.to_upper(), "bold", 11, Color(T.color).darkened(0.2)], [it.text, "body", 12 if row else 13, Color("4b3520")]]:
		var lab := FQAsc.text(l[0], l[1], l[2], l[3], true)
		lab.horizontal_alignment = HORIZONTAL_ALIGNMENT_LEFT if row else HORIZONTAL_ALIGNMENT_CENTER
		v.add_child(lab)
	var price := HBoxContainer.new()
	price.alignment = BoxContainer.ALIGNMENT_CENTER
	price.add_theme_constant_override("separation", 4)
	if p.sold:
		price.add_child(FQAsc.text("Sold", "display", 17, Color("6d4a0c")))
	else:
		price.add_child(FQAsc.glyph("gold", 20, Color("f4c542"), Color("5a3a08")))
		price.add_child(FQAsc.text(str(int(p.price)), "display", 17, Color("6d4a0c")))
	if row:
		price.size_flags_vertical = Control.SIZE_SHRINK_CENTER
		line.add_child(price)
	else:
		v.add_child(price)
	for ch in v.get_children():
		ch.mouse_filter = Control.MOUSE_FILTER_IGNORE
	w.set_disabled(p.sold or gold < p.price)
	return w


func _perks_card() -> Control:
	var cv := _card(900)
	var v: VBoxContainer = cv[1]
	v.add_child(_title("Perks"))
	if run.items.is_empty():
		v.add_child(FQAsc.rich("[color=#6b5233]No perks yet: win fights to earn them.[/color]", 14))
	else:
		var chips := FQAsc.row(6)
		for id in run.items:
			chips.add_child(FQAsc.perk_chip(id))
		v.add_child(chips)
	var close := FQAsc.button("Close", true)
	close.pressed.connect(func():
		card_fn = null
		render())
	v.add_child(_actions([close]))
	return cv[0]


func _end_card() -> Control:
	var won: bool = run.status == "won"
	var cv := _card(560)
	var v: VBoxContainer = cv[1]
	var fights: int = run.history.size()
	v.add_child(_title("The summit!" if won else "The climb is over"))
	v.add_child(FQAsc.rich(("[b]%s[/b] stands on Frostfang Peak." % run.leader if won else "The party fell in [b]%s[/b] (Act %d)." % [biome(run.biome).name, int(run.act) + 1])
		+ " %d fight%s won, %d perk%s." % [fights, "" if fights == 1 else "s", run.items.size(), "" if run.items.size() == 1 else "s"]))
	v.add_child(FQAsc.party(run, true))
	if won:
		var skins: Array = FQData.SKINS.get(run.leader, []).filter(func(sk): return sk.get("ascended"))
		if skins.is_empty():
			v.add_child(FQAsc.rich("[color=#6b5233]%s's Ascension skin isn't painted yet: it will be waiting for you once it is.[/color]" % run.leader, 14))
		else:
			var head := FQAsc.text("Choose %s's Ascension skin" % run.leader, "display", 18, Color("6d4527"))
			head.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
			v.add_child(head)
			var row := FQAsc.row(14)
			for sk in skins:
				var b := FQPainted.make({ "mode": 2, "c0": Color(1, 1, 1, 0.0), "mid": 0.5 }, Vector4(8, 8, 8, 8), 0.0).make_button({ "mode": 2, "c0": Color(1, 0.84, 0.4, 0.35), "mid": 0.4 })
				var col := VBoxContainer.new()
				col.add_theme_constant_override("separation", 6)
				col.mouse_filter = Control.MOUSE_FILTER_IGNORE
				b.add_child(col)
				var art := FQMenu.face(FQUi.tex(sk.image), 150, Color("e0b43a"), 4)
				art.size_flags_horizontal = Control.SIZE_SHRINK_CENTER
				col.add_child(art)
				var nl := FQAsc.text(sk.name, "display", 16, FQAsc.INK)
				nl.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
				col.add_child(nl)
				if sk.get("unlock") and not FQSkins.locked(_owned(sk)):
					var y := FQAsc.text("Already yours", "body", 13, FQAsc.MUTED)
					y.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
					col.add_child(y)
				var skin: Dictionary = sk
				b.pressed.connect(func():
					if save_ok:
						FQSkins.unlock_ascension(run.leader, skin.id)
					FQSkinPop.open(self, FQData.character(run.leader), _owned(skin), phone).done.connect(func(): render()))
				row.add_child(b)
			v.add_child(row)
	var nw := FQAsc.button("New climb", true)
	nw.pressed.connect(func():
		run = null
		picking = true
		cam = null
		render())
	var menu := FQAsc.button("Menu")
	menu.pressed.connect(func():
		run = null
		cam = null
		render())
	v.add_child(_actions([nw, menu]))
	return cv[0]


func _owned(sk: Dictionary) -> Dictionary:
	var s := sk.duplicate()
	s.owner = run.leader
	return s


## A yes / no question, as a slim card over the scene.
func _ask(title: String, text: String, yes: String, on_yes: Callable) -> void:
	card_fn = func() -> Control:
		var cv := _card(430, true)
		var v: VBoxContainer = cv[1]
		v.add_child(_title(title))
		v.add_child(FQAsc.rich(text))
		var y := FQAsc.button(yes, true)
		y.pressed.connect(func():
			card_fn = null
			on_yes.call())
		var n := FQAsc.button("Cancel")
		n.pressed.connect(func():
			card_fn = null
			render())
		v.add_child(_actions([y, n]))
		return cv[0]
	render()


# ---------------------------------------------------------------- drawn pieces

## The dark wash behind a centred card (.asc-modal: radial #0e080466 to #0e0804b0).
class _Shade extends Control:
	func _draw() -> void:
		draw_rect(Rect2(Vector2.ZERO, size), Color(0.055, 0.031, 0.016, 0.55))


## The act view's dark edges (box-shadow: inset 0 0 120px #1b0f0566).
class _Vignette extends Control:
	func _draw() -> void:
		var c := Color(0.106, 0.059, 0.02, 0.4)
		for i in 12:
			var t := float(i) / 12.0
			var w := 120.0 * (1.0 - t)
			var a := c * Color(1, 1, 1, 0.12)
			draw_rect(Rect2(Vector2.ZERO, Vector2(size.x, w)), a)
			draw_rect(Rect2(Vector2(0, size.y - w), Vector2(size.x, w)), a)
			draw_rect(Rect2(Vector2.ZERO, Vector2(w, size.y)), a)
			draw_rect(Rect2(Vector2(size.x - w, 0), Vector2(w, size.y)), a)


## The world map's trail: the way walked (a dark brushed line under cream dots), and the ways open at a fork.
class _Trail extends Control:
	var screen: FQAscensionScreen

	func _draw() -> void:
		var run = screen.run
		if run == null or screen.cam == null:
			return
		var pts := PackedVector2Array()
		for id in run.path:
			pts.append(screen.to_screen(id))
		if pts.size() > 1:
			draw_polyline(pts, Color(0.165, 0.09, 0.03, 0.45), 9.0, true)
			for i in pts.size() - 1:
				_dots(pts[i], pts[i + 1], Color("fff1c7"), 2.0, 12.0)
		if run.status == "world":
			for id in FQAscension.forks(run):
				_dots(screen.to_screen(run.biome), screen.to_screen(id), Color("fff8e0", 0.9), 2.2, 13.0)

	func _dots(a: Vector2, b: Vector2, c: Color, r: float, step: float) -> void:
		var n := int(a.distance_to(b) / step)
		for i in n + 1:
			draw_circle(a.lerp(b, float(i) / maxf(1.0, n)), r, c)


## A biome's spot on the world map (.asc-spot): a pin, its name, and the leader's token on the party's spot.
class _Spot extends Control:
	signal tapped
	var id := ""
	var label := ""
	var been := false
	var open := false
	var chosen := false
	var summit := false
	var leader := ""
	var small := false
	var _pin := 9.0

	func build() -> void:
		size = Vector2.ZERO
		_pin = 16.0 if summit else 14.0 if open else 9.0
		var name := FQAsc.glow(Vector4(16, 4, 16, 5), 0.93 if open else 0.0)
		if open:
			name.mat.set_shader_parameter("c0", Color("5a3612", 0.93))
		var l := FQAsc.cream(label, "display700", 13 if small else 17 if open else 15)
		if chosen:
			l.add_theme_color_override("font_color", Color("ffe28a"))
		name.add_child(l)
		add_child(name)
		var m := name.get_combined_minimum_size()
		name.position = Vector2(-m.x / 2, 14)
		if leader != "":
			var t := _Token.new()
			t.who = leader
			t.build()
			t.position = Vector2(-26, -70)
			add_child(t)
		if open:
			var tw := create_tween().set_loops()
			tw.tween_property(self, "_pin", _pin + 3, 0.75).set_trans(Tween.TRANS_SINE)
			tw.tween_property(self, "_pin", _pin, 0.75).set_trans(Tween.TRANS_SINE)
			tw.tween_callback(queue_redraw)
			set_process(true)

	func _process(_d: float) -> void:
		if open:
			queue_redraw()

	func _has_point(p: Vector2) -> bool:
		return p.length() < 28 or Rect2(Vector2(-70, 10), Vector2(140, 34)).has_point(p)

	func _gui_input(e: InputEvent) -> void:
		if open and e is InputEventMouseButton and e.button_index == MOUSE_BUTTON_LEFT and not e.pressed:
			tapped.emit()

	func _draw() -> void:
		var r := _pin
		draw_circle(Vector2(0, 2), r + 1, Color(0, 0, 0, 0.45))
		var base := Color("f0c560") if been else Color("e9d3a4")
		if open:
			base = Color("ffd978")
			draw_circle(Vector2.ZERO, r + 6, Color(1, 0.85, 0.47, 0.25))
		if chosen:
			base = Color("ffe9a8")
		draw_circle(Vector2.ZERO, r, base.darkened(0.25))
		draw_circle(Vector2(-r * 0.12, -r * 0.15), r * 0.82, base)
		draw_circle(Vector2(-r * 0.3, -r * 0.35), r * 0.35, Color("fffbe9"))


## A round portrait token on the element's colour, with a pointer below (.asc-token), bobbing gently.
class _Token extends Control:
	var who := ""

	func build() -> void:
		custom_minimum_size = Vector2(52, 60)
		size = custom_minimum_size
		var c = FQData.character(who)
		var col := FQUi.element_color(c.element) if c != null else Color("c98a4b")
		var f := FQMenu.face(FQUi.art_of({ "side": "ally", "name": who, "char": c }), 46, col, 0)
		f.position = Vector2(3, 3)
		add_child(f)
		set_meta("col", col)
		var tw := create_tween().set_loops()
		tw.tween_property(f, "position:y", -2.0, 1.1).set_trans(Tween.TRANS_SINE)
		tw.tween_property(f, "position:y", 3.0, 1.1).set_trans(Tween.TRANS_SINE)

	func _draw() -> void:
		var col: Color = get_meta("col", Color("c98a4b"))
		draw_circle(Vector2(26, 31), 27, Color(0, 0, 0, 0.35))
		draw_circle(Vector2(26, 26), 26, col)
		draw_circle(Vector2(22, 21), 14, col.lightened(0.35))
		draw_colored_polygon(PackedVector2Array([Vector2(19, 50), Vector2(33, 50), Vector2(26, 59)]), col)


## The act's node area: it draws the paths between the nodes (brushed under-stroke, then dotted / walked / next).
class _ActArea extends Control:
	var screen: FQAscensionScreen
	var _march := 0.0

	func _ready() -> void:
		set_process(true)

	func _process(d: float) -> void:
		_march = fmod(_march + d * 12.0, 12.0)
		queue_redraw()

	func _curve(a: Vector2, b: Vector2, id: String) -> PackedVector2Array:
		var m := Vector2((a.x + b.x) / 2 + screen.jit(id, "c") * 30, (a.y + b.y) / 2)
		var pts := PackedVector2Array()
		for i in 25:
			var t := i / 24.0
			pts.append(a.lerp(m, t).lerp(m.lerp(b, t), t))
		return pts

	func _dotted(pts: PackedVector2Array, c: Color, r: float, step: float, offset := 0.0) -> void:
		var carry := offset
		for i in pts.size() - 1:
			var a := pts[i]
			var b := pts[i + 1]
			var len := a.distance_to(b)
			var d := carry
			while d < len:
				draw_circle(a.lerp(b, d / len), r, c)
				d += step
			carry = d - len

	func _draw() -> void:
		var run = screen.run
		if run == null or screen._at.is_empty():
			return
		var seen: Array = run.visited
		var open: Array = FQAscension.choices(run)
		var paths := []
		for n in run.map.nodes:
			for m in n.next:
				if not screen._at.has(m):
					continue
				paths.append({ "pts": _curve(screen._at[n.id], screen._at[m], n.id + m), "taken": seen.has(n.id) and seen.has(m), "next": run.get("pos") == n.id and open.has(m) })
		for p in paths:
			draw_polyline(p.pts, Color(0.227, 0.165, 0.063, 0.22), 10.0, true)
		for p in paths:
			if p.taken:
				draw_polyline(p.pts, Color(0.478, 0.29, 0.078, 0.9), 5.0, true)
			elif p.next:
				_dotted(p.pts, Color("fff6d8"), 2.8, 12.0, _march)
			else:
				_dotted(p.pts, Color(0.29, 0.204, 0.094, 0.7), 2.0, 11.0)


## A node on the act map (.asc-node): a painted token in its type's colours with its glyph; the boss shows its art.
class _Node extends Control:
	signal tapped
	var screen: FQAscensionScreen
	var node: Dictionary
	var open := false
	var seen := false
	var here := false
	var boss_id := ""

	func build() -> void:
		var boss: bool = node.type == "boss"
		var small := screen.narrow()
		var d := (88.0 if small else 104.0) if boss else (50.0 if small else 58.0)
		size = Vector2(d, d)
		custom_minimum_size = size
		var cols: Array = FQAsc.NODE_COLORS.get(node.type, ["6d4527", "e8d3a6"])
		var c0 := Color("fffaea")
		var c1 := Color("f1e0b9")
		var c2 := Color("cda56c")
		if boss:
			c0 = Color("fff3cf")
			c1 = Color("e2b85a")
			c2 = Color("8a5a1a")
		elif seen:
			c0 = Color("fff3cf")
			c1 = Color("e8c77a")
			c2 = Color("a77a35")
		elif not open:
			c0 = Color("efe6d2")
			c1 = Color("d5c6a6")
			c2 = Color("a9936d")
		var tok := FQPainted.make({ "mode": 0, "center": Vector2(0.36, 0.3), "spread": Vector2(0.85, 0.85), "c0": c0, "c1": c1, "c2": c2, "mid": 0.55,
			"radii": Vector4(d / 2, d / 2, d / 2, d / 2), "rough": 1.5, "grain": 0.1, "shadow_alpha": 0.4, "shadow_y": 4.0, "shadow_blur": 6.0 }, Vector4.ZERO, 16.0)
		tok.size = size
		tok.position = Vector2.ZERO
		add_child(tok)
		var ring := _Ring.new()
		ring.color = Color(cols[0], 0.85)
		ring.size = size
		ring.mouse_filter = Control.MOUSE_FILTER_IGNORE
		add_child(ring)
		if boss:
			var def: Dictionary = FQData.enemies[boss_id]
			var ad := 70.0 if small else 84.0
			var art := FQMenu.face(FQUi.art_of({ "side": "enemy", "defId": boss_id, "name": def.name, "boss": true }), ad, Color(0, 0, 0, 0), 0, Color("2a1a0e"), 0.0)
			art.position = Vector2((d - ad) / 2, (d - ad) / 2)
			add_child(art)
			var nm := FQAsc.glow(Vector4(16, 3, 16, 4), 0.88)
			nm.add_child(FQAsc.cream(def.name, "display700", 13 if small else 15))
			add_child(nm)
			var m := nm.get_combined_minimum_size()
			nm.position = Vector2(d / 2 - m.x / 2, d - 4)
		else:
			var gd := 30.0 if small else 34.0
			var g := FQAsc.glyph(node.type, gd, Color(cols[1]))
			g.position = Vector2(d / 2 - gd / 2, d / 2 - gd / 2)
			if seen:
				g.modulate.a = 0.55
			add_child(g)
		if not open and not seen and not boss:
			pivot_offset = size / 2
			scale = Vector2(0.84, 0.84)
			modulate.a = 0.88
		tooltip_text = "%s: %s" % FQAsc.NODE[node.type]
		mouse_filter = Control.MOUSE_FILTER_STOP if open else Control.MOUSE_FILTER_PASS
		if open:
			mouse_default_cursor_shape = Control.CURSOR_POINTING_HAND
			pivot_offset = size / 2
			var tw := create_tween().set_loops()
			tw.tween_property(self, "scale", Vector2(1.08, 1.08), 0.75).set_trans(Tween.TRANS_SINE)
			tw.tween_property(self, "scale", Vector2.ONE, 0.75).set_trans(Tween.TRANS_SINE)
		for ch in get_children():
			if ch is Control:
				ch.mouse_filter = Control.MOUSE_FILTER_IGNORE

	func _gui_input(e: InputEvent) -> void:
		if open and e is InputEventMouseButton and e.button_index == MOUSE_BUTTON_LEFT and not e.pressed:
			accept_event()
			tapped.emit()

	func _draw() -> void:
		if open:   # the glow of a node you can go to
			draw_circle(size / 2, size.x / 2 + 6, Color(1, 0.85, 0.47, 0.35))


class _Ring extends Control:
	var color := Color.BLACK

	func _draw() -> void:
		draw_arc(size / 2, size.x / 2 - 5.5, 0, TAU, 64, color, 3.0, true)


## An event card whose speaker's portrait sits behind its top-left corner, with the name on the card's top edge.
class _Speaking extends Container:
	var card: Control
	var fig: Control
	var name_tag: Control
	var fig_d := 320.0
	var small := false   # phones: the portrait stands at 30% of the card, a little higher, the name at its left edge

	func _get_minimum_size() -> Vector2:
		var m := card.get_combined_minimum_size()
		return Vector2(m.x, m.y + fig_d * (0.78 if small else 0.74))

	func _notification(what: int) -> void:
		if what == NOTIFICATION_SORT_CHILDREN:
			var m := card.get_combined_minimum_size()
			var top := fig_d * (0.78 if small else 0.74)
			fit_child_in_rect(card, Rect2(Vector2(0, top), Vector2(size.x, m.y)))
			fit_child_in_rect(fig, Rect2(Vector2(size.x * 0.3 if small else 0.0, top - (fig_d * 0.04 if small else 0.0)), Vector2.ZERO))
			var t := name_tag.get_combined_minimum_size()
			fit_child_in_rect(name_tag, Rect2(Vector2(0.0 if small else fig_d / 2 - 20, top - t.y * 0.55), t))
