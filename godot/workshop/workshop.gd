## Isolated comparison. All wardrobe and party state is temporary.
extends "res://ui/hero_sheet.gd"
const HEROES := ["DRLa","Jello","Erlyn","Knotanother"]
var hero := 0
var skin := 0
var opts := {}

func _ready():
	FQData.ensure()
	get_window().content_scale_size=Vector2i.ZERO
	for arg in OS.get_cmdline_user_args():
		var pair := arg.trim_prefix("--").split("=",true,1)
		if pair.size()==2: opts[pair[0]]=pair[1]
	var bg := TextureRect.new()
	bg.texture = FQUi.tex("ascension/bg-"+opts.get("bg","meadow"))
	bg.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	bg.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_COVERED
	bg.modulate = Color(0.7,0.69,0.69)
	add_child(bg)
	bg.set_anchors_and_offsets_preset(PRESET_FULL_RECT)
	board = Control.new()
	add_child(board)
	resized.connect(_build)
	_build()
	if opts.has("out"):
		_capture()

func _input(e: InputEvent):
	if e is InputEventKey and e.pressed and not e.echo:
		if e.keycode in [KEY_A,KEY_B]:
			_choose(e.keycode-KEY_A)
		elif e.keycode==KEY_M: _choose(MIX)
		elif e.keycode==KEY_N: _next()

func _choose(i: int):
	treatment=i
	_build()

func _next():
	hero=(hero+1)%HEROES.size()
	skin=0
	expanded=-1
	_build()

func _wear():
	skin=1-skin
	_build()

func _build():
	c=FQData.character(HEROES[hero])
	super._build()

func _party_key(): return hero
func _moves() -> Array: return [c.moves[0]]
func _portrait() -> String:
	var skins := FQSkins.skins_of(c).filter(func(s): return not s.get("chaos") and not s.get("unlock"))
	return skins[skin%skins.size()].image

func _navigation():
	var nav_w := 126 if phone else 182
	for i in 3:
		var x := (board.size.x-3*nav_w-16)/2+i*(nav_w+8)
		var title: String=["A   Ascension","B   Refined","M   Mix"][i]
		buttons[str(i)]=M.button(board,Rect2(x,10,nav_w,39),1,title,M.GOLD if treatment==i else Color("36231a"),M.INK if treatment==i else M.CREAM,15 if phone else 19,_choose.bind(i),treatment==i)

func _capture():
	var dir: String=opts.out
	DirAccess.make_dir_recursive_absolute(dir)
	for i in [0,1,2,3,4,5]:
		hero=maxi(0,i-2)
		if i==5: party=[0,1,2]
		_choose(i if i<3 else MIX)
		for f in 4: await get_tree().process_frame
		await RenderingServer.frame_post_draw
		get_viewport().get_texture().get_image().save_png(dir+"/%s.png"%i)
	party.clear()
	if opts.has("movie"):
		hero=0
		_choose(MIX)
		for f in 174:
			for k in {12:"tab1",38:"tab2",61:"def0",90:"skin",116:"join",144:"next"}:
				if f>=k and f<=k+6:
					var b: Button=buttons[{12:"tab1",38:"tab2",61:"def0",90:"skin",116:"join",144:"next"}[k]]
					var pos := b.get_global_rect().get_center()
					if f==k:
						var e := InputEventMouseMotion.new()
						e.position=pos
						get_viewport().push_input(e,true)
					if f==k+4 or f==k+6:
						var click := InputEventMouseButton.new()
						click.position=pos
						click.button_index=MOUSE_BUTTON_LEFT
						click.pressed=f==k+4
						get_viewport().push_input(click,true)
			await RenderingServer.frame_post_draw
			get_viewport().get_texture().get_image().save_png(dir+"/clip%03d.png"%f)
		print("End state ",hero,party)
	get_tree().quit()
