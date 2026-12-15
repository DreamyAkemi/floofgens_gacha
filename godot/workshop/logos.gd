## 1 Heritage, 2 Trailhead, 3 Guild, 4 Wildflower, 5 original.
extends "res://workshop/home.gd"

# The painted sheet has slightly uneven gutters.
const CUTS:=[
	Rect2i(0,0,873,430),Rect2i(874,0,900,440),
	Rect2i(0,433,873,454),Rect2i(873,445,901,442)]
var marks: Array[Texture2D]=[]
var mark: TextureRect
var choice:=1

func _ready():
	ambience=6
	response=3
	for arg in OS.get_cmdline_user_args():
		if arg.begins_with("--logo="): choice=clampi(arg.get_slice("=",1).to_int(),1,5)
	_load_marks()
	super._ready()

func _load_marks():
	var sheet:=Image.load_from_file("res://workshop/logo_studies.png")
	for cut in CUTS:
		_add_mark(sheet,cut)
	marks.append(FQUi.tex("ui/logo"))

func _add_mark(sheet: Image,cut: Rect2i):
	var region:=sheet.get_region(cut)
	region.fix_alpha_edges()
	region.generate_mipmaps()
	marks.append(ImageTexture.create_from_image(region))

func _picture(parent: Control,path: String,r: Rect2,cover:=false) -> TextureRect:
	var pic:=super._picture(parent,path,r,cover)
	if path=="ui/logo":
		mark=pic
		mark.texture_filter=CanvasItem.TEXTURE_FILTER_LINEAR_WITH_MIPMAPS
		mark.texture=marks[choice-1]
	return pic

func _input(event: InputEvent):
	if screen=="home" and is_instance_valid(mark) and event is InputEventKey and event.pressed and not event.echo:
		for key in [event.physical_keycode,event.keycode]:
			var index: int=[KEY_1,KEY_2,KEY_3,KEY_4,KEY_5,KEY_KP_1,KEY_KP_2,KEY_KP_3,KEY_KP_4,KEY_KP_5].find(key)
			if index>=0:
				choice=index%5+1
				mark.texture=marks[choice-1]
				get_viewport().set_input_as_handled()
				return
	super._input(event)
