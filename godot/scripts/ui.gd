## Shared look helpers for every screen: the palette, painted textures (loaded once), element icons and colours,
## unit art, the living-portrait and tint materials, and ability text turned into coloured rich text.
## Text styles, panels and buttons live in the Theme (res://ui/theme.tres, built by tools/build_theme.gd).
extends RefCounted
class_name FQUi

# the browser game's palette (style.css / battle.css)
const PAPER := Color("ecd8ab")
const PAPER_2 := Color("e2c791")
const INK := Color("3b2614")
const BROWN := Color("6d4527")
const BROWN_DARK := Color("4a2f1a")
const CREAM := Color("f8ecd2")
const GOLD := Color("f2c14e")
const GOLD_LINE := Color("d9b97a")
const GLOW := Color("ffd96a")
const HUD_BG := Color("3a2412")
const HUD_EDGE := Color("5b3a1e")
const OUTLINE := Color("1e120a")
const FOREST := Color("34503a")
const BURGUNDY := Color("6a2c2e")
const GOOD := Color("5fcf7a")
const BAD := Color("d86a5a")
const ENEMY_RED := Color("e0604a")
const TARGET_ENEMY := Color("ff6a4a")
const TARGET_ALLY := Color("58d36f")
const TEXT_GOOD := Color("8fe39a")
const TEXT_BAD := Color("ff9d8a")
const TEXT_UNIQUE := Color("cfa8ff")

static var _tex := {}
static var _living: Shader
static var _tint: Shader
static var _noise: NoiseTexture2D
static var skins := {}            # character name -> "ascended" | "chaos" (the frame its skin wears)
static var _good := {}
static var _unique := {}
static var _rich_re: RegEx

# Presentation only. See docs/CHARACTER_IDENTITY.md, including the revised roster.
const SUBCLASSES := {
	"DRLa":"Duelist", "Knotanother":"Challenger", "Polar":"Challenger",
	"Soloko":"Guardian", "Godking":"Vanguard", "Jello":"Arcanist",
	"Saffra":"Invoker", "Erlyn":"Healer", "Oarebt":"Tactician", "Mlem":"Hexer"
}
const SIGILS := {
	"Tank": preload("res://ui/sigils/tank.res"),
	"Vanguard": preload("res://ui/sigils/vanguard.res"),
	"Guardian": preload("res://ui/sigils/guardian.res"),
	"Challenger": preload("res://ui/sigils/challenger.res"),
	"Fighter": preload("res://ui/sigils/fighter.res"),
	"Duelist": preload("res://ui/sigils/duelist.res"),
	"Slayer": preload("res://ui/sigils/slayer.res"),
	"Reaver": preload("res://ui/sigils/reaver.res"),
	"Mage": preload("res://ui/sigils/mage.res"),
	"Sorcerer": preload("res://ui/sigils/sorcerer.res"),
	"Arcanist": preload("res://ui/sigils/arcanist.res"),
	"Invoker": preload("res://ui/sigils/invoker.res"),
	"Support": preload("res://ui/sigils/support.res"),
	"Healer": preload("res://ui/sigils/healer.res"),
	"Warden": preload("res://ui/sigils/warden.res"),
	"Tactician": preload("res://ui/sigils/tactician.res"),
	"Saboteur": preload("res://ui/sigils/saboteur.res"),
	"Hexer": preload("res://ui/sigils/hexer.res"),
	"Disruptor": preload("res://ui/sigils/disruptor.res"),
	"Afflictor": preload("res://ui/sigils/afflictor.res"),
}

static func role_sigil(c: Dictionary) -> Texture2D:
	return SIGILS[SUBCLASSES.get(c.name, c.role)]

static func role_caption(c: Dictionary) -> String:
	return c.role + (" · " + SUBCLASSES[c.name] if SUBCLASSES.has(c.name) else "")

static func sigil_rect(c: Dictionary, px: float) -> TextureRect:
	var icon := icon_rect(role_sigil(c), px)
	icon.texture_filter = CanvasItem.TEXTURE_FILTER_LINEAR_WITH_MIPMAPS
	icon.accessibility_name = role_caption(c)
	return icon


## A texture by its path without extension under res://assets/ ("ui/card-frame"), or a data path ("assets/...").
static func tex(path: String) -> Texture2D:
	if _tex.has(path):
		return _tex[path]
	var full := ("res://" + path) if path.begins_with("assets/") else "res://assets/%s.webp" % path
	var t: Texture2D = load(full) if ResourceLoader.exists(full) else null
	_tex[path] = t
	return t


## One of the line icons for round buttons and small marks (white; tint it with modulate).
static func glyph(name: String) -> Texture2D:
	return tex("assets/ui/glyphs/%s.svg" % name)


static func element_icon(el) -> Texture2D:
	var e = FQData.ELEMENTS.get(el) if el != null else null
	return tex(e.icon) if e != null else tex("icons/none")


static func element_color(el) -> Color:
	var e = FQData.ELEMENTS.get(el) if el != null else null
	return Color(e.color) if e != null else Color("c9a15a")


## The badge of a buff or debuff (an FQB.buff_list entry), picked as the browser does.
static func status_tex(b: Dictionary) -> Texture2D:
	var icon = b.get("icon")
	if icon is String and icon.begins_with("el:"):
		return element_icon(icon.substr(3))
	if icon is String and icon.begins_with("assets/"):
		return tex(icon)
	if icon is String and ResourceLoader.exists("res://assets/ui/status-%s.svg" % icon):
		return tex("assets/ui/status-%s.svg" % icon)
	return tex("ui/icon-buff") if FQU.truthy(b.get("good")) else tex("ui/icon-debuff")


## A unit's painted portrait (an ally's current skin, an enemy's art), or null.
static func art_of(unit: Dictionary) -> Texture2D:
	var path = null
	if unit.get("isSummon"):
		return tex("assets/ui/status-rat.svg")
	if unit.side == "ally":
		path = unit.char.image
		var sk = skin_of(unit.char)
		if sk != null:
			path = sk.image
	else:
		path = painted_path(unit)
		if path == null:
			return enemy_blob(FQData.enemies[unit.defId], is_boss(unit))
	if path != null and ResourceLoader.exists("res://" + path):
		return tex(path)
	return tex("assets/ui/icon-enemy.svg")


# Additional Godot portraits use the shared name across difficulty variants (a named boss: its `species`).
const EXTRA_PORTRAITS := {
	"Briar Bandit": "assets/enemies/briarBandit.webp",
	"Briar Archer": "assets/enemies/briarArcher.webp",
	"Sand Scarab": "assets/enemies/sandScarab.webp",
	"Mirage Cobra": "assets/enemies/mirageCobra.webp",
	"Frost Mite": "assets/enemies/frostMite.webp",
	"Icicle Bat": "assets/enemies/icicleBat.webp",
	"Stone Golem": "assets/enemies/stoneGolem.webp",
	"Shade Wraith": "assets/enemies/shadeWraith.webp",
	"Void Spawn": "assets/enemies/voidSpawn.webp",
	"Dust Scorpion": "assets/enemies/dustScorpion.webp",
	"Rime Matron": "assets/enemies/rimeMatron.webp",
	"Petal Kitsune": "assets/enemies/petalKitsune.webp",
	"Dune Tyrant": "assets/enemies/duneTyrant.webp",
	"Captain Thistle": "assets/enemies/captainThistle.webp",
	"Thunderhorn": "assets/enemies/thunderhorn.webp",
	"Void Titan": "assets/enemies/voidTitan.webp",
	"Magma Wyrm": "assets/enemies/magmaWyrm.webp",
}

## An enemy's painted portrait, or null (it then gets a drawn blob, as in the browser game).
static func painted_path(unit: Dictionary):
	if unit.side != "enemy":
		return null
	var def: Dictionary = FQData.enemies[unit.defId]
	var p = def.get("image")
	for key in [def.name, def.get("species")]:
		if not p:
			p = FQData.ENEMY_ART.get(key, EXTRA_PORTRAITS.get(key))
	return p if p != null and ResourceLoader.exists("res://" + str(p)) else null


## The browser's placeholder for an enemy without art: a round blob in the colour of its first elemental
## move, with eyes and a frown (and horns for a boss).
static func enemy_blob(def: Dictionary, boss: bool) -> Texture2D:
	var key := "blob:%s:%s" % [def.name, boss]
	if _tex.has(key):
		return _tex[key]
	var color := "#aab"
	for m in def.get("moves", []):
		if m.get("element") != null and FQData.ELEMENTS.has(m.element):
			color = FQData.ELEMENTS[m.element].color
			break
	var horns := '<path d="M30 40 18 12l22 18ZM90 40 102 12 80 30Z" fill="#2a2030"/>' if boss else ""
	var svg := ('<svg xmlns="http://www.w3.org/2000/svg" width="480" height="480" viewBox="0 0 120 120">%s' +
		'<path d="M60 22c28 0 46 22 44 50-1 20-14 32-44 32S17 92 16 72c-2-28 16-50 44-50Z" fill="%s" stroke="#241c2c" stroke-width="5"/>' +
		'<ellipse cx="44" cy="62" rx="9" ry="12" fill="#fff"/><ellipse cx="76" cy="62" rx="9" ry="12" fill="#fff"/>' +
		'<circle cx="46" cy="65" r="5" fill="#241c2c"/><circle cx="74" cy="65" r="5" fill="#241c2c"/>' +
		'<path d="M44 88q16 12 32 0" fill="none" stroke="#241c2c" stroke-width="5" stroke-linecap="round"/></svg>') % [horns, color]
	var img := Image.new()
	img.load_svg_from_string(svg)
	img.generate_mipmaps()
	var t := ImageTexture.create_from_image(img)
	_tex[key] = t
	return t


## The skin a character wears on this board (set from the command line: --skins=DRLa:ascended,Jello:chaos).
static func skin_of(ch: Dictionary):
	var id = skins.get(ch.name)
	if id == null:
		return null
	for s in FQData.SKINS.get(ch.name, []):
		if s.id == id:
			return s
	return null


## Which card frame a unit gets: "chaos", "ascended" or "" (the plain parchment frame).
static func frame_kind(unit: Dictionary) -> String:
	if unit.side != "ally":
		return ""
	var sk = skin_of(unit.char)
	if sk == null:
		return ""
	return "chaos" if sk.get("chaos") else "ascended" if sk.get("ascended") else ""


## "Kragga, the Grudge-Bull": a boss with its title (an enemy definition or a unit); others just their name.
static func full_name(u: Dictionary) -> String:
	return "%s, %s" % [u.name, u.title] if u.get("title") else str(u.name)


static func is_boss(unit: Dictionary) -> bool:
	if unit.side != "enemy":
		return false
	var def = FQData.enemies.get(unit.defId, unit)
	return FQU.truthy(unit.get("boss")) or float(def.stats.hp) > 2000.0


static func living_material(element_col: Color) -> ShaderMaterial:
	if _living == null:
		_living = load("res://shaders/living.gdshader")
		_noise = NoiseTexture2D.new()
		_noise.width = 256
		_noise.height = 256
		_noise.seamless = true
		var fn := FastNoiseLite.new()
		fn.frequency = 0.03
		_noise.noise = fn
	var m := ShaderMaterial.new()
	m.shader = _living
	m.set_shader_parameter("seed", randf() * 20.0)
	m.set_shader_parameter("noise_tex", _noise)
	m.set_shader_parameter("burn_color", element_col)
	return m


static func tint_material(params := {}) -> ShaderMaterial:
	if _tint == null:
		_tint = load("res://shaders/ui_tint.gdshader")
	var m := ShaderMaterial.new()
	m.shader = _tint
	for k in params:
		m.set_shader_parameter(k, params[k])
	return m


static func label(text: String, variation := "Display") -> Label:
	var l := Label.new()
	l.text = text
	l.theme_type_variation = variation
	l.mouse_filter = Control.MOUSE_FILTER_IGNORE
	return l


static func icon_rect(t: Texture2D, px: float) -> TextureRect:
	var r := TextureRect.new()
	r.texture = t
	r.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	r.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
	r.custom_minimum_size = Vector2(px, px)
	r.mouse_filter = Control.MOUSE_FILTER_IGNORE
	return r


static func clear(node: Node) -> void:
	for c in node.get_children():
		node.remove_child(c)
		c.queue_free()


# ---------------------------------------------------------------- rich text

static func _hex(c: Color) -> String:
	return "#" + c.to_html(false)


static func _names() -> void:
	if not _good.is_empty():
		return
	for b in FQData.NAMED_BUFFS.values():
		_good[b.name] = b.get("good") != false
		if b.get("aura"):
			_unique[b.name] = true
	for s in FQData.STACK_TYPES.values():
		_good[s.name] = FQU.truthy(s.get("good"))
	for c in FQData.CHARGE_TYPES.values():
		_good[c.name] = FQU.truthy(c.get("good"))
		if c.get("unique"):
			_unique[c.name] = true
	for d in [FQData.IMPLANT, FQData.COVER, FQData.PROVOKE]:
		_good[d.name] = FQU.truthy(d.get("good"))
	_good["Venom"] = false
	var els := "|".join(FQData.ELEMENTS.keys())
	var gens := "|".join(FQText.generic_names())
	var pat := "\\[([^\\]]+)\\]|((?:(?:%s) )?(?:ATK|MATK|DEF|MDEF|SPD|DMG Taken|DMG) ([+-])\\d+%%)(?= for \\d+T)" % els
	if gens != "":
		pat += "|(?<![\\[\\w])(%s)(?![\\]\\w])" % gens
	_rich_re = RegEx.create_from_string(pat)


static func _esc(s: String) -> String:
	return s.replace("[", "[lb]")


static func _name_span(n: String) -> String:
	var col: Color = TEXT_UNIQUE if _unique.has(n) else TEXT_GOOD if _good[n] else TEXT_BAD
	return "[color=%s][lb]%s][/color]" % [_hex(col), n]


static func _rich_line(line: String) -> String:
	var out := ""
	var at := 0
	for m in _rich_re.search_all(line):
		out += _esc(line.substr(at, m.get_start() - at))
		at = m.get_end()
		if m.get_string(1) != "":
			var n := m.get_string(1)
			out += _name_span(n) if _good.has(n) else _esc(m.get_string())
		elif m.get_string(2) != "":
			var whole := m.get_string(2)
			var up := m.get_string(3) == "+"
			var good := (not up) if whole.contains("DMG Taken") else up
			out += "[color=%s]%s[/color]" % [_hex(TEXT_GOOD if good else TEXT_BAD), whole]
		else:
			var g := m.get_string(4)
			out += "[color=%s]%s[/color]" % [_hex(TEXT_GOOD if _good.get(g, false) else TEXT_BAD), g]
	return out + _esc(line.substr(at))


## Ability or buff text as BBCode: buff and debuff names coloured (good green, bad red, a character's unique
## effect purple), and the "[Name] : what it does" definition lines set apart below, smaller.
static func rich(text: String, def_px := 14, separate_defs = null) -> String:
	_names()
	var body := []
	var defs := []
	var gens: Array = FQText.generic_names()
	for line in text.split("\n"):
		var dm := RegEx.create_from_string("^\\[([^\\]]+)\\] : (.*)$").search(line)
		var gen := ""
		for g in gens:
			if line.begins_with(g + " : "):
				gen = g
		if dm != null:
			var n := dm.get_string(1)
			defs.append("%s : %s" % [_name_span(n) if _good.has(n) else _esc("[" + n + "]"), _esc(dm.get_string(2))])
		elif gen != "":
			defs.append("[color=%s]%s[/color] : %s" % [_hex(TEXT_GOOD if _good.get(gen, false) else TEXT_BAD), gen, _esc(line.substr(gen.length() + 3))])
		else:
			body.append(_rich_line(line))
	var out := "\n".join(body)
	if separate_defs != null:
		separate_defs.append_array(defs)
	elif defs.size() > 0:
		out += "\n[font_size=%d][color=#cdb58a]%s[/color][/font_size]" % [def_px, "\n".join(defs)]
	return out


## A nested value, or null where the path breaks: dig(unit, ["kit", "ultimate", "pyre"]).
static func dig(d, path: Array):
	var v = d
	for p in path:
		if v is Dictionary:
			v = v.get(p)
		else:
			return null
	return v


# Brown & Parchment surfaces, shared by the action tray and profiles.
const WALNUT := Color("603b1d")
const TRIM := Color("dcc08a")


static func cut_shape(size: Vector2, cut: float) -> PackedVector2Array:
	var w := size.x
	var h := size.y
	return PackedVector2Array([Vector2(cut,0), Vector2(w-cut,0), Vector2(w,cut),
		Vector2(w,h-cut), Vector2(w-cut,h), Vector2(cut,h), Vector2(0,h-cut), Vector2(0,cut)])


static func frame(host: Control) -> void:
	host.draw.connect(func():
		if host.size.x < 60 or host.size.y < 60:
			return
		host.draw_colored_polygon(cut_shape(host.size, 18), WALNUT)
		var inset := Vector2(7,7)
		var line := cut_shape(host.size - inset * 2, 14)
		for i in line.size():
			line[i] += inset
		line.append(line[0])
		host.draw_polyline(line, Color(TRIM, 0.72), 1.3, true)
		for direction in [Vector2.ONE, Vector2(-1,1), Vector2(1,-1), Vector2(-1,-1)]:
			var corner: Vector2 = host.size * (Vector2.ONE - direction) / 2
			var a: Vector2 = corner + Vector2(7,35) * direction
			var b: Vector2 = corner + Vector2(35,7) * direction
			host.draw_line(a, b, TRIM, 1.6, true)
			host.draw_circle(corner + Vector2(17,17) * direction, 2.2, TRIM)
	)
	host.resized.connect(host.queue_redraw)


## One straight cut at each exposed corner. Internal dividers stay flush.
static func bevel(style: StyleBoxFlat, radius := 9, top := true, bottom := true) -> void:
	style.corner_detail = 1
	style.corner_radius_top_left = radius if top else 0
	style.corner_radius_top_right = radius if top else 0
	style.corner_radius_bottom_left = radius if bottom else 0
	style.corner_radius_bottom_right = radius if bottom else 0
