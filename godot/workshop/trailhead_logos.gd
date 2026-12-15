## 1 Windswept, 2 Storybook, 3 Adventure, 4 Trailhead baseline, 5 original.
extends "res://workshop/logos.gd"

func _load_marks():
	var sheet:=Image.load_from_file("res://workshop/trailhead_marks.png")
	for row in 3:
		_add_mark(sheet,Rect2i(0,row*512,1024,512))
	_add_mark(Image.load_from_file("res://workshop/logo_studies.png"),CUTS[1])
	marks.append(FQUi.tex("ui/logo"))
