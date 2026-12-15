extends SceneTree

func _initialize():
	run.call_deferred()

func settle():
	for i in 8: await process_frame

func run():
	var game=load("res://workshop/typography.tscn").instantiate()
	root.add_child(game)
	await settle()
	game.include_future=true
	game.filters_open=true
	game._switch(1)
	await settle()
	game.cards[4].pressed.emit()
	game.viewport_list.scroll_vertical=180
	await settle()
	var selected=game.chosen
	var scroll=game.viewport_list.scroll_vertical
	for index in [1,2,3,4,5,6,0]:
		var event:=InputEventKey.new()
		event.physical_keycode=KEY_0+index
		event.pressed=true
		root.push_input(event,true)
		await settle()
		assert(game.pairing==index and game.concept==1 and game.chosen==selected)
		assert(game.viewport_list.scroll_vertical==scroll and game.include_future and game.filters_open)
		if index>=4:
			var values:=0
			for child in game.detail.get_children():
				if child is Label and child.text.is_valid_int():
					assert(child.get_theme_font("font")==game._face("numbers" if index==5 else "display"))
					values+=1
			assert(values==(0 if game.phone else 6))
		for b in game.cards:
			for child in b.get_children():
				if child is Label:
					assert(child.position.x+child.size.x<=b.size.x+1,child.text)
		for kind in ["display","body","bold","italic"]:
			var font: Font=game._face(kind)
			assert(font.has_char(57) and font.has_char(97))
		print("PASS ",index," ",game._face("display").get_font_name()," / ",game._face("body").get_font_name()," ",root.size)
	quit()
