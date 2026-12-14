## The Ascension screens' painted pieces, as style.css "Ascension" (js/ascension-ui.js): the torn-paper card, the
## painted buttons (stone, or ochre for the main one), choices, the ink glyphs of the map's nodes, faces with an
## element halo, the dark glow behind cream titles, the party strip and the gold chip.
class_name FQAsc

const INK := Color("2b1a0e")
const PAPER_A := Color("fbf2dc")
const PAPER_B := Color("efdcb4")
const PAPER_C := Color("dcbd86")
const OCHRE := Color("e2a547")
const OCHRE_D := Color("b86e2a")
const STONE := Color("d8ccb6")
const CREAM := Color("fff3d6")
const TITLE := Color("4a2a10")
const MUTED := Color("6b5233")
const DARK := Color("1b1108")

# The node glyphs, drawn like ink (24 x 24): `f` parts take the fill colour, `k` parts are solid ink.
const GLYPH := {
	"battle": '<path d="M4.5 4.5 14 14M19.5 4.5 10 14"/><path d="M11.3 16.7l5.4-5.4M7.3 11.3l5.4 5.4"/><path d="M15.2 15.2l4.3 4.3M8.8 15.2l-4.3 4.3"/>',
	"elite": '<path class="f" d="M6.5 10.5c0-3.6 2.5-6 5.5-6s5.5 2.4 5.5 6c0 1.9-.9 3-2 3.6V18h-7v-3.9c-1.1-.6-2-1.7-2-3.6z"/><path d="M6.8 8.6 3.5 4.2M17.2 8.6l3.3-4.4"/><circle class="k" cx="9.8" cy="11" r="1.4"/><circle class="k" cx="14.2" cy="11" r="1.4"/><path d="M10.5 18v-2M13.5 18v-2"/>',
	"campfire": '<path class="f" d="M12 3.2c1.2 3 5.2 4.8 5.2 9a5.2 5.2 0 0 1-10.4 0c0-2.1 1-3.3 2.1-4.2 0 2 1 3.1 2.2 3.1-.2-3 .1-5.3.9-7.9z"/><path d="M4.5 20.5 19.5 17M4.5 17l15 3.5"/>',
	"treasure": '<path class="f" d="M4 10.5h16V19H4z"/><path d="M4 10.5c0-3.3 3.6-5.3 8-5.3s8 2 8 5.3"/><path d="M4 13.5h16"/><rect class="k" x="10.6" y="12.2" width="2.8" height="3.2" rx=".6"/>',
	"boss": '<path class="f" d="M4.2 17.5 3 7.2l5 4.2L12 5l4 6.4 5-4.2-1.2 10.3z"/><path d="M4.5 20.3h15"/>',
	"mystery": '<path class="f" d="M12 2.8c4.6 0 8.6 3.6 8.6 8.9s-4 9.5-8.6 9.5-8.6-4.1-8.6-9.5S7.4 2.8 12 2.8z"/><path d="M9.1 9.3c.2-1.8 1.5-2.9 3.1-2.9 1.8 0 3 1.1 3 2.6 0 2.3-3.1 2.5-3.1 4.9"/><circle class="k" cx="12.1" cy="17.2" r="1.2"/>',
	"merchant": '<path class="f" d="M7.5 8.2h9l2.2 10.3c.2 1.1-.6 2-1.7 2H7c-1.1 0-1.9-.9-1.7-2z"/><path d="M9 8.2V6.8a3 3 0 0 1 6 0v1.4"/><circle class="k" cx="12" cy="14.4" r="2.3"/>',
	"shrine": '<path class="f" d="M7.6 20.4V9.6h8.8v10.8"/><path d="M3.5 7.2c3 .8 14 .8 17 0M5.2 9.6h13.6"/><path d="M12 12.6v4.6"/><circle class="k" cx="12" cy="12.4" r="1.1"/><path d="M5.5 20.6h13"/>',
	"gold": '<circle class="f" cx="12" cy="12" r="8.3"/><circle cx="12" cy="12" r="5.6"/><path d="M12 9.2v5.6"/>',
	"world": '<path d="M3.5 6.5l5-2 7 2 5-2v13l-5 2-7-2-5 2z"/><path d="M8.5 4.5v13M15.5 6.5v13"/>',
}
# Each node type's ring and fill (.asc-node.t-*), and its name and help line (NODE in js/ascension-ui.js).
const NODE_COLORS := { "mystery": ["4b3a7a", "a593d8"], "merchant": ["7a5a12", "e7c25a"], "shrine": ["2f6a4a", "8cc9a0"],
	"elite": ["8f2f2a", "c85a4a"], "campfire": ["c46a1f", "f29a3a"], "treasure": ["2f6f8f", "6db3d6"], "battle": ["5a3a1e", "d9c49a"], "boss": ["6d4527", "e8d3a6"] }
const NODE := {
	"battle": ["Battle", "A fight. Win it for a perk pick and some gold."],
	"elite": ["Elite", "A tougher fight with more enemies. Win it for a Gold pick or better, and more gold."],
	"campfire": ["Campfire", "The fallen get back up. Then rest (heal) or forage (a perk pick), and swap in your reserve."],
	"treasure": ["Treasure", "A free perk pick, Silver or better, and some gold."],
	"mystery": ["Mystery", "Something happens on the road. Choose what to do."],
	"merchant": ["Merchant", "Spend gold on perks, mending, reviving, or a new companion."],
	"shrine": ["Shrine", "Make an offering for a wish."],
	"boss": ["Boss", "The act's boss. Beat it to climb on."],
}

static var _glyphs := {}


# ---------------------------------------------------------------- painted shapes

## The torn-paper card (.asc-card): `width` is its max width; slim / wide cards just pass another width.
static func card(width: float, pad := Vector4(30, 26, 30, 24)) -> FQPainted:
	var c := FQPainted.make({ "mode": 1, "angle": 160.0, "c0": PAPER_A, "c1": PAPER_B, "c2": PAPER_C, "mid": 0.55,
		"highlight": Color("fffaf0", 0.67), "radii": Vector4(26, 34, 24, 38), "rough": 5.0, "grain": 0.05,
		"shadow_alpha": 0.7, "shadow_y": 14.0, "shadow_blur": 26.0 }, pad, 48.0)
	c.custom_minimum_size.x = width
	return c


const STONE_PARAMS := { "mode": 0, "center": Vector2(0.3, 0.2), "spread": Vector2(1.2, 1.4), "c0": Color("fff8e6"), "c1": STONE,
	"c2": Color("b9a684"), "mid": 0.6, "radii": Vector4(18, 24, 16, 22), "rough": 2.0, "grain": 0.09,
	"shadow_alpha": 0.4, "shadow_y": 4.0, "shadow_blur": 6.0 }
const OCHRE_PARAMS := { "c0": Color("ffe9a8"), "c1": OCHRE, "c2": OCHRE_D, "mid": 0.55 }


## A painted button (.gbtn): stone, or ochre when `primary`; an optional second line (`small`); `round` for the
## circular corner buttons. `px` is the label size.
static func button(label: String, primary := false, small := "", px := 17, round := false) -> FQPainted:
	var params := STONE_PARAMS.duplicate()
	if primary:
		params.merge(OCHRE_PARAMS, true)
	if round:
		params.radii = Vector4(23, 23, 23, 23)
	var b := FQPainted.make(params, Vector4(0, 0, 0, 0) if round else Vector4(22, 6, 22, 7), 14.0)
	var hover := params.duplicate()
	hover.c0 = (params.c0 as Color).lightened(0.08)
	hover.c1 = (params.c1 as Color).lightened(0.08)
	b.make_button(hover)
	var v := VBoxContainer.new()
	v.alignment = BoxContainer.ALIGNMENT_CENTER
	v.add_theme_constant_override("separation", -2)
	v.mouse_filter = Control.MOUSE_FILTER_IGNORE
	b.add_child(v)
	if label != "":
		var l := text(label, "display", px, Color("2a1505") if primary else INK)
		l.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
		v.add_child(l)
	if small != "":
		var s := text(small, "bold", 12, Color(INK, 0.85))
		s.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
		v.add_child(s)
	b.custom_minimum_size = Vector2(46, 46) if round else Vector2(0, 44 if px >= 16 else 34)
	return b


## A round corner button holding a glyph or a character (back, world map, zoom).
static func round_button(what: String, tip: String) -> FQPainted:
	var b := button("" if GLYPH.has(what) else what, false, "", 24, true)
	b.tooltip_text = tip
	if GLYPH.has(what):
		var g := glyph(what, 24)
		g.size_flags_horizontal = Control.SIZE_SHRINK_CENTER
		for ch in b.get_children():
			if ch is VBoxContainer:
				ch.add_child(g)
	return b


## A choice on an event card (.asc-choice): its label, and a hint (or why it can't be taken) on the right.
static func choice(label: String, hint: String, open: bool) -> FQPainted:
	var params := { "mode": 0, "center": Vector2(0.2, 0.2), "spread": Vector2(1.2, 1.6), "c0": Color("fff8e6"), "c1": STONE,
		"c2": Color("b9a684"), "mid": 0.7, "radii": Vector4(14, 20, 12, 18), "rough": 2.0, "grain": 0.09,
		"shadow_alpha": 0.3, "shadow_y": 3.0, "shadow_blur": 5.0 }
	if not open:
		params.merge({ "c0": Color("eee3cc"), "c1": Color("cbbd9e"), "c2": Color("cbbd9e") }, true)
	var hover := params.duplicate()
	hover.merge({ "c0": Color("ffefbf"), "c1": OCHRE, "c2": OCHRE_D, "mid": 0.75 }, true)
	var c := FQPainted.make(params, Vector4(20, 9, 20, 10), 14.0).make_button(hover)
	var h := HBoxContainer.new()
	h.add_theme_constant_override("separation", 14)
	h.mouse_filter = Control.MOUSE_FILTER_IGNORE
	c.add_child(h)
	var l := text(label, "display", 17, INK)
	l.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	h.add_child(l)
	if hint != "":
		var s := text(hint, "bold", 13, MUTED)
		s.size_flags_vertical = Control.SIZE_SHRINK_CENTER
		h.add_child(s)
	c.set_disabled(not open)
	if not open:
		c.modulate.a = 0.55
	return c


## A soft dark glow behind cream text (.asc-banner, .asc-party, .asc-gold): `pad` is the room around the content.
static func glow(pad: Vector4, strength := 0.92) -> FQPainted:
	return FQPainted.make({ "mode": 2, "c0": Color(DARK, strength), "mid": 0.5 }, pad, 0.0)


## The title on its dark glow (.asc-banner), with an optional line below.
static func banner(title: String, sub := "", px := 30) -> Control:
	var g := glow(Vector4(46, 8, 46, 10))
	var v := VBoxContainer.new()
	v.add_theme_constant_override("separation", -2)
	v.mouse_filter = Control.MOUSE_FILTER_IGNORE
	g.add_child(v)
	var t := cream(title, "display", px)
	t.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	v.add_child(t)
	if sub != "":
		var s := cream(sub, "bold", 13)
		s.modulate.a = 0.85
		s.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
		v.add_child(s)
	return g


# ---------------------------------------------------------------- text, glyphs, faces

static func text(t: String, kind: String, px: int, color: Color, wrap := false) -> Label:
	return FQMenu.text(t, kind, px, color, wrap)


## Cream text with a dark shadow, for words over the painted scenes.
static func cream(t: String, kind: String, px: int) -> Label:
	var l := FQMenu.text(t, kind, px, CREAM)
	l.add_theme_color_override("font_shadow_color", Color(0, 0, 0, 0.9))
	l.add_theme_constant_override("shadow_offset_x", 0)
	l.add_theme_constant_override("shadow_offset_y", 2)
	l.add_theme_constant_override("shadow_outline_size", 2)
	return l


## Rich text in the body font, centred unless `left`.
static func rich(bb: String, px := 16, color := INK, left := false) -> RichTextLabel:
	var r := FQMenu.rich(bb if left else "[center]%s[/center]" % bb, px, color)
	r.add_theme_font_override("bold_italics_font", FQMenu.font("bold"))
	r.add_theme_font_size_override("bold_italics_font_size", px)
	r.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	return r


## A node glyph as a texture: ink strokes, `fill` for its filled parts.
static func glyph_tex(type: String, px: int, fill := Color("e8d3a6"), ink := INK) -> Texture2D:
	var key := "%s:%d:%s:%s" % [type, px, fill.to_html(), ink.to_html()]
	if _glyphs.has(key):
		return _glyphs[key]
	var body: String = GLYPH[type].replace('class="f"', 'fill="#%s" fill-opacity="%.2f"' % [fill.to_html(false), fill.a]).replace('class="k"', 'fill="#%s" stroke="none"' % ink.to_html(false))
	var svg := '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="24" height="24"><g fill="none" stroke="#%s" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">%s</g></svg>' % [ink.to_html(false), body]
	var img := Image.new()
	img.load_svg_from_string(svg, px / 24.0 * 2.0)   # drawn at twice the size, shown smaller: crisp
	img.generate_mipmaps()
	var t := ImageTexture.create_from_image(img)
	_glyphs[key] = t
	return t


static func glyph(type: String, px: float, fill := Color("e8d3a6"), ink := INK) -> TextureRect:
	var r := FQUi.icon_rect(glyph_tex(type, int(px), fill, ink), px)
	r.texture_filter = CanvasItem.TEXTURE_FILTER_LINEAR_WITH_MIPMAPS
	return r


## A character's face in a halo of its element (.asc-face): `d` across, `down` greyed. The leader wears a crown.
static func face(name: String, d: float, down := false, crown := false) -> Control:
	var c = FQData.character(name)
	var col := FQUi.element_color(c.element) if c != null else Color("c98a4b")
	var ring := 2.0 if d <= 36 else 4.0 if d >= 80 else 3.0
	var holder := Control.new()
	holder.custom_minimum_size = Vector2(d, d)
	holder.mouse_filter = Control.MOUSE_FILTER_IGNORE
	var halo := FQPainted.make({ "mode": 0, "center": Vector2(0.35, 0.3), "spread": Vector2(1.0, 1.0), "c0": Color("fff6d8"), "c1": col, "c2": col,
		"mid": 0.72, "radii": Vector4(d, d, d, d), "rough": 0.0, "shadow_alpha": 0.55, "shadow_y": 3.0, "shadow_blur": 4.0 }, Vector4.ZERO, 8.0)
	halo.size = Vector2(d, d)
	holder.add_child(halo)
	var art := FQMenu.face(FQUi.art_of({ "side": "ally", "name": name, "char": c }), d - 2 * ring, Color(0, 0, 0, 0), 0)
	art.position = Vector2(ring, ring)
	if down:
		art.modulate = Color(0.4, 0.4, 0.4)
	holder.add_child(art)
	if crown:
		var k := glyph("boss", maxf(16.0, d * 0.45), Color("f4c542"), Color("3b2208"))
		k.position = Vector2(d - k.custom_minimum_size.x * 0.65, -k.custom_minimum_size.y * 0.3)
		holder.add_child(k)
	return holder


## The party (.asc-party): faces with an HP stroke and names, the leader crowned, then the reserve, smaller.
## `on_card` uses ink names (inside a card) instead of cream ones on a dark glow (over the scene).
static func party(run: Dictionary, on_card := false, small := false) -> Control:
	var row := HBoxContainer.new()
	row.add_theme_constant_override("separation", 8)
	row.alignment = BoxContainer.ALIGNMENT_CENTER
	var list := []
	for i in run.team.size():
		list.append([run.team[i], run.allies[i], false])
	for r in run.reserve:
		list.append([r.name, r, true])
	for one in list:
		var name: String = one[0]
		var st: Dictionary = one[1]
		var reserve: bool = one[2]
		var mx := FQAscension.max_hp(run, name)
		var now: float = 0.0 if not st.alive else mx if st.get("hp") == null else st.hp
		var m := VBoxContainer.new()
		m.add_theme_constant_override("separation", 3)
		m.custom_minimum_size.x = (38 if reserve else 46) if small else (46 if reserve else 58)
		m.tooltip_text = "%s: %s" % [name, "%s / %s HP" % [FQU.n(now), FQU.n(mx)] if st.alive else "Down (a campfire gets them back up)"]
		m.mouse_filter = Control.MOUSE_FILTER_PASS
		if reserve:
			m.modulate.a = 0.8
		var f := face(name, (30 if reserve else 38) if small else (36 if reserve else 48), not st.alive, name == run.leader)
		f.size_flags_horizontal = Control.SIZE_SHRINK_CENTER
		m.add_child(f)
		var bar := _HpBar.new()
		bar.share = now / maxf(1.0, mx)
		bar.custom_minimum_size = Vector2(46, 6)
		bar.size_flags_horizontal = Control.SIZE_SHRINK_CENTER
		m.add_child(bar)
		var n := text(name, "bold", 12, INK) if on_card else cream(name, "bold", 12)
		n.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
		n.clip_text = true
		m.add_child(n)
		row.add_child(m)
	if on_card:
		return row
	var g := glow(Vector4(12, 8, 12, 8), 0.78)
	g.add_child(row)
	return g


## Gold (.asc-gold): the coin glyph and the amount, on a dark glow (or plain inside a card).
static func gold(run: Dictionary, on_card := false) -> Control:
	var h := HBoxContainer.new()
	h.add_theme_constant_override("separation", 5)
	h.add_child(glyph("gold", 24, Color("f4c542"), Color("5a3a08")))
	var n := text(str(int(run.get("gold", 0))), "display", 17, Color("6d4a0c")) if on_card else cream(str(int(run.get("gold", 0))), "display", 17)
	if not on_card:
		n.add_theme_color_override("font_color", Color("ffe7a0"))
	n.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	h.add_child(n)
	h.tooltip_text = "Gold: spent at merchants, shrines and on the road"
	h.mouse_filter = Control.MOUSE_FILTER_PASS
	if on_card:
		return h
	var g := glow(Vector4(8, 4, 14, 4), 0.82)
	g.add_child(h)
	return g


## A character to pick (.asc-char): a large face, the name, element and role. Tap to choose.
static func char_pick(name: String, small := false) -> FQPainted:
	var c = FQData.character(name)
	var b := FQPainted.make({ "mode": 2, "c0": Color(1, 1, 1, 0.0), "mid": 0.5 }, Vector4(4, 10, 4, 10), 0.0).make_button({ "mode": 2, "c0": Color(1, 1, 1, 0.44), "mid": 0.5 })
	var v := VBoxContainer.new()
	v.add_theme_constant_override("separation", 4)
	v.alignment = BoxContainer.ALIGNMENT_CENTER
	v.mouse_filter = Control.MOUSE_FILTER_IGNORE
	b.add_child(v)
	var f := face(name, 70 if small else 84)
	f.size_flags_horizontal = Control.SIZE_SHRINK_CENTER
	v.add_child(f)
	var l := text(name, "display", 14 if small else 17, INK)
	l.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	v.add_child(l)
	var meta := HBoxContainer.new()
	meta.alignment = BoxContainer.ALIGNMENT_CENTER
	meta.add_theme_constant_override("separation", 4)
	meta.add_child(FQUi.icon_rect(FQUi.element_icon(c.element), 16))
	meta.add_child(text(str(c.role), "body", 11 if small else 13, Color("5b4128")))
	v.add_child(meta)
	for ch in v.get_children():
		ch.mouse_filter = Control.MOUSE_FILTER_IGNORE
	return b


## A perk's name as a chip (.ee-chip), its tier icon on the left; tap or hover for what it does.
static func perk_chip(id: String) -> Control:
	var it: Dictionary = FQData.ENDLESS_ITEMS[id]
	var T: Dictionary = FQData.ENDLESS.tiers[it.tier]
	var c := FQTierBox.make(it.tier, Vector4(4, 3, 10, 3), 14, 2, Color("fffaf0"), Color("fffaf0"), 0.0, Color("c98a4b") if it.tier == "bronze" else Color(0, 0, 0, 0))
	var h := HBoxContainer.new()
	h.add_theme_constant_override("separation", 5)
	h.mouse_filter = Control.MOUSE_FILTER_IGNORE
	c.add_child(h)
	h.add_child(FQUi.icon_rect(FQUi.tex(FQEndless.item_icon(id)), 20))
	var n := text(it.name, "bold", 13, INK)
	n.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	h.add_child(n)
	c.tooltip_text = "%s · %s\n%s" % [it.name, T.name, it.text]
	c.mouse_filter = Control.MOUSE_FILTER_PASS
	return c


static func row(sep := 12, center := true) -> HFlowContainer:
	var h := HFlowContainer.new()
	h.add_theme_constant_override("h_separation", sep)
	h.add_theme_constant_override("v_separation", sep)
	if center:
		h.alignment = FlowContainer.ALIGNMENT_CENTER
	return h


## The HP stroke under a face (.asc-hp): green on a dark track.
class _HpBar extends Control:
	var share := 1.0

	func _draw() -> void:
		draw_rect(Rect2(Vector2.ZERO, size), Color(0.106, 0.067, 0.031, 0.67))
		var w := size.x * clampf(share, 0.0, 1.0)
		if w > 0:
			draw_rect(Rect2(Vector2.ZERO, Vector2(w, size.y)), Color("6fbb4f"))
			draw_rect(Rect2(Vector2.ZERO, Vector2(w, size.y * 0.45)), Color("8fd86a"))
