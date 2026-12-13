## Shared look for the screens: fonts, the painted UI art (loaded once), the living-portrait shader, labels and buttons.
extends RefCounted
class_name FQUi

const INK := Color("3b2614")
const CREAM := Color("fff4dc")

var board                       # the battle board (cards ask it for units by id)
var font: Font
var font_bold: Font
var living: Shader
var noise: NoiseTexture2D
var _tex := {}


func _init() -> void:
	font = load("res://assets/fonts/AlegreyaSC-700.woff2")
	font_bold = load("res://assets/fonts/AlegreyaSC-800.woff2")
	living = load("res://shaders/living.gdshader")
	noise = NoiseTexture2D.new()
	noise.width = 256
	noise.height = 256
	noise.seamless = true
	var fn := FastNoiseLite.new()
	fn.frequency = 0.03
	noise.noise = fn


## A texture under res://assets/ by its path without extension ("ui/card-frame"), or a full data path ("assets/...webp").
func tex(path: String) -> Texture2D:
	if _tex.has(path):
		return _tex[path]
	var full := ("res://" + path) if path.begins_with("assets/") else "res://assets/%s.webp" % path
	var t: Texture2D = load(full) if ResourceLoader.exists(full) else null
	_tex[path] = t
	return t


## The badge of a buff or debuff (FQB.buff_list entry), as the browser picks it.
func status_tex(b: Dictionary) -> Texture2D:
	var icon = b.get("icon")
	if icon is String and icon.begins_with("el:"):
		var e = FQData.ELEMENTS.get(icon.substr(3))
		return tex(e.icon) if e != null else tex("icons/none")
	if icon is String and icon.begins_with("assets/"):
		return tex(icon)
	if icon is String and ResourceLoader.exists("res://assets/ui/status-%s.svg" % icon):
		return tex("assets/ui/status-%s.svg" % icon)
	return tex("ui/icon-buff") if FQU.truthy(b.get("good")) else tex("ui/icon-debuff")


func label(text: String, px: int, color := INK, outline := Color(0, 0, 0, 0), outline_px := 0, bold := true) -> Label:
	var l := Label.new()
	l.text = text
	l.add_theme_font_override("font", font_bold if bold else font)
	l.add_theme_font_size_override("font_size", px)
	l.add_theme_color_override("font_color", color)
	if outline_px > 0:
		l.add_theme_color_override("font_outline_color", outline)
		l.add_theme_constant_override("outline_size", outline_px)
	l.mouse_filter = Control.MOUSE_FILTER_IGNORE
	return l


## A button painted with one of the UI textures (stretched over its size).
func paper_button(text: String, art := "ui/button", px := 20) -> Button:
	var b := Button.new()
	b.text = text
	b.add_theme_font_override("font", font_bold)
	b.add_theme_font_size_override("font_size", px)
	for state in ["font_color", "font_hover_color", "font_pressed_color", "font_focus_color"]:
		b.add_theme_color_override(state, INK)
	b.add_theme_color_override("font_disabled_color", Color(INK, 0.45))
	var normal := StyleBoxTexture.new()
	normal.texture = tex(art)
	normal.set_content_margin_all(10)
	var hover: StyleBoxTexture = normal.duplicate()
	hover.modulate_color = Color(1.08, 1.05, 0.95)
	var pressed: StyleBoxTexture = normal.duplicate()
	pressed.modulate_color = Color(0.88, 0.84, 0.76)
	var disabled: StyleBoxTexture = normal.duplicate()
	disabled.modulate_color = Color(0.7, 0.68, 0.64, 0.75)
	b.add_theme_stylebox_override("normal", normal)
	b.add_theme_stylebox_override("hover", hover)
	b.add_theme_stylebox_override("pressed", pressed)
	b.add_theme_stylebox_override("disabled", disabled)
	b.add_theme_stylebox_override("focus", StyleBoxEmpty.new())
	b.focus_mode = Control.FOCUS_NONE
	return b


## A dark, softly rounded panel (log, ability text).
func panel_box(alpha := 0.82) -> StyleBoxFlat:
	var sb := StyleBoxFlat.new()
	sb.bg_color = Color(0.16, 0.1, 0.06, alpha)
	sb.border_color = Color("c9a15a")
	sb.set_border_width_all(2)
	sb.set_corner_radius_all(12)
	sb.set_content_margin_all(12)
	return sb
