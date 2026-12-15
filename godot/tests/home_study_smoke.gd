extends SceneTree

func _initialize():
	run.call_deferred()

func run():
	var game=load("res://workshop/home.tscn").instantiate()
	root.add_child(game)
	await process_frame
	for row in [[KEY_2,0,"2"],[KEY_3,0,"3"],[KEY_1,0,"p"],
			[KEY_KP_2,0,"2"],[KEY_KP_3,0,"3"],[KEY_KP_1,0,"p"],
			[0,KEY_2,"2"],[KEY_QUOTEDBL,KEY_3,"3"],[KEY_AMPERSAND,KEY_1,"p"]]:
		var previous=game.targets[0]
		previous.grab_focus()
		var key:=InputEventKey.new()
		key.keycode=row[0]
		key.physical_keycode=row[1]
		key.pressed=true
		root.push_input(key,true)
		key.pressed=false
		root.push_input(key,true)
		await process_frame
		assert(game.layout==row[2] and game.targets[0]!=previous)
	print("PASS number row, keypad and physical keys ",root.size)
	for mode in 7:
		var event:=InputEventKey.new()
		event.keycode=[KEY_S,KEY_W,KEY_L,KEY_F,KEY_M,KEY_G,KEY_N][mode]
		event.pressed=true
		root.push_input(event,true)
		event.pressed=false
		root.push_input(event,true)
		await process_frame
		assert(game.layout=="3" and game.ambience==mode)
	print("PASS S/W/L/F/M/G/N ",root.size)
	var mask: Image=game.atmosphere.sky.get_shader_parameter("vegetation").get_image()
	var road: Array=[Vector2(0.65,0.82),Vector2(0.34,0.64)] if game.phone else [Vector2(0.58,0.83),Vector2(0.43,0.69)]
	for uv in road:
		assert(mask.get_pixelv(Vector2i(uv*Vector2(mask.get_size()))).g<0.01)
	assert(game.atmosphere.nature.sprites.size()==21)
	for code in [KEY_F1,KEY_F2,KEY_F3,KEY_F4,KEY_F4]:
		var key:=InputEventKey.new()
		key.keycode=code
		key.pressed=true
		var prior: bool=game.stepped
		root.push_input(key,true)
		if code==KEY_F4:
			assert(game.stepped!=prior and game.atmosphere.stepped==game.stepped)
		else:
			assert(Engine.max_fps=={KEY_F1:30,KEY_F2:60,KEY_F3:0}[code])
	print("PASS rate controls ",root.size)
	for code in [KEY_B,KEY_V]:
		var event:=InputEventKey.new()
		event.keycode=code
		event.pressed=true
		root.push_input(event,true)
		await process_frame
		assert(game.response==(1 if code==KEY_B else 2) and game.ambience==6)
		var target: Button=game.targets[1]
		var fx=target.get_child(-1)
		target.grab_focus()
		for f in 10: await process_frame
		assert(fx.amount==1.0)
		target.disabled=true
		for f in 10: await process_frame
		assert(fx.opacity==0.0)
		target.disabled=false
		target.grab_focus()
		var enter:=InputEventKey.new()
		enter.keycode=KEY_ENTER
		enter.pressed=true
		root.push_input(enter,true)
		assert(fx.held and fx.tap>0)
		enter.pressed=false
		root.push_input(enter,true)
		await process_frame
		assert(game.screen=="ascension")
		game.show_screen("home")
		await process_frame
	var plain:=FQMenu.button("Back")
	game.add_child(plain)
	var underline=preload("res://ui/feedback/paint_response.gd").new()
	underline.setup(plain)
	plain.grab_focus()
	for f in 10: await process_frame
	assert(underline.amount==1 and underline.ink.get_shader_parameter("underline"))
	plain.queue_free()
	print("PASS brush press, disabled, focus and text-only ",root.size)
	for code in [KEY_7,KEY_8,KEY_9]:
		var key:=InputEventKey.new()
		key.physical_keycode=code
		key.pressed=true
		root.push_input(key,true)
		for f in 7: await process_frame
		assert(game.response==code-KEY_7+3)
		var b: Button=game.targets[2]
		var original:=b.get_global_rect()
		var fx=b.get_child(-1)
		var move:=InputEventMouseMotion.new()
		move.position=original.get_center()
		for f in 9:
			root.push_input(move,true)
			await process_frame
		assert(fx.amount==1 and b.get_global_rect()==original)
		for down in [true,false]:
			root.push_input(move,true)
			var click:=InputEventMouseButton.new()
			click.position=move.position
			click.button_index=MOUSE_BUTTON_LEFT
			click.pressed=down
			root.push_input(click,true)
			if down: assert(fx.held and b.get_global_rect()==original)
			await process_frame
		assert(game.screen=="gauntlet")
		game.show_screen("home")
		await process_frame
	print("PASS 7/8/9 hover, stationary targets and click ",root.size)
	for variant in ["p","2","3","t","a","b"]:
		game.layout=variant
		for i in (7 if variant=="b" and not game.phone else 4):
			game.show_screen("home")
			for f in 7: await process_frame
			var rect: Rect2=game.targets[i%4].get_global_rect()
			assert(root.get_visible_rect().encloses(rect))
			var pos:=rect.get_center()
			if i>=4: pos.y-=200
			var motion:=InputEventMouseMotion.new()
			motion.position=pos
			for down in [true,false]:
				# Keep synthetic pointer placement and the click in the same frame.
				root.push_input(motion,true)
				var e:=InputEventMouseButton.new()
				e.position=pos
				e.button_index=MOUSE_BUTTON_LEFT
				e.pressed=down
				root.push_input(e,true)
				await process_frame

			assert(game.screen==["stages","ascension","gauntlet","characters"][i%4],
				"%s button %d at %s reached %s" % [variant,i,pos,game.screen])
		print("PASS ",variant," ",root.size)
	quit()
