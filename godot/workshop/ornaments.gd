## 1-4 ornament families, 5 plain Field Guide. Keep Expressive cards fixed.
extends "res://workshop/popout.gd"

const FAMILIES:=["Trailhead","Journal","Filigree","Woodland","Plain"]
var family:=1
var pieces: Array[Texture2D]=[]

func _ready():
	for arg in OS.get_cmdline_user_args():
		if arg.begins_with("--ornament="): family=clampi(arg.get_slice("=",1).to_int(),1,5)
	var sheet:=Image.load_from_file("res://workshop/ornaments.png")
	var dividers:=[Rect2i(16,173,324,70),Rect2i(12,138,328,84),Rect2i(12,104,328,104),Rect2i(12,148,328,74)]
	var rows:=[0,380,724,1044,1448]
	for row in 4:
		for col in 3:
			var tile:=sheet.get_region(Rect2i(col*362,rows[row],362,rows[row+1]-rows[row]))
			tile=tile.get_region(dividers[row] if col==2 else tile.get_used_rect())
			tile.fix_alpha_edges()
			tile.generate_mipmaps()
			pieces.append(ImageTexture.create_from_image(tile))
	super._ready()

func _choose(index: int):
	if index<1 or index>5 or index==family: return
	var offset:=viewport_list.scroll_vertical
	family=index
	show_screen("characters")
	viewport_list.set_deferred("scroll_vertical",offset)

func _piece(parent: Control,slot: int,area: Rect2):
	var pic:=TextureRect.new()
	pic.texture=pieces[(family-1)*3+slot]
	pic.texture_filter=CanvasItem.TEXTURE_FILTER_LINEAR_WITH_MIPMAPS
	pic.expand_mode=TextureRect.EXPAND_IGNORE_SIZE
	pic.stretch_mode=TextureRect.STRETCH_KEEP_ASPECT_CENTERED
	_put(parent,pic,area)
	pic.mouse_filter=Control.MOUSE_FILTER_IGNORE

func _tabs(board: Control):
	var step:=83 if phone else 146
	for i in 5:
		var title: String=FAMILIES[i] if phone else "%d  %s"%[i+1,FAMILIES[i]]
		_action(board,Rect2((2 if phone else 304)+step*i,69 if phone else 16,step-5,44),title,_choose.bind(i+1),family==i+1)

func _caption(parent: Control,r: Rect2,message: String,px: int,kind: String,left:=false,outside:=false):
	if message=="Characters" and family!=5:
		var d:=38 if phone else 52
		_piece(parent,0,Rect2(0,36-d/2,d,d))
		r.position.x+=d+7
		r.size.x-=d+7
	super._caption(parent,r,message,px,kind,left,outside)

func _inspect(c: Dictionary):
	super._inspect(c)
	if family==5 or c.is_empty(): return
	var d:=42 if phone else 90
	_piece(detail,1,Rect2(-5,-6,d,d))
	_piece(detail,2,Rect2(260,42,44,12) if phone else Rect2(243,417,68,18))

func _rule(layer: Control,center: Vector2,span: float,tint: Color,leaf: bool):
	if not leaf or family==5:
		super._rule(layer,center,span,tint,leaf)
		return
	center.y-=1 if phone else 3
	for side in [-1,1]:
		var start:=center+Vector2((24 if phone else 36)*side,0)
		layer.draw_colored_polygon(PackedVector2Array([start+Vector2.UP,start+Vector2.DOWN,center+Vector2(span*side,0)]),tint)
