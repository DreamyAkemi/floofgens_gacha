extends SceneTree

func _initialize():
	run.call_deferred()

func click(button: Button):
	var move:=InputEventMouseMotion.new()
	move.position=button.get_global_rect().get_center()
	for down in [true,false]:
		root.push_input(move,true)
		var event:=InputEventMouseButton.new()
		event.button_index=MOUSE_BUTTON_LEFT
		event.position=move.position
		event.pressed=down
		root.push_input(event,true)

func digit(n: int):
	var event:=InputEventKey.new()
	event.physical_keycode=KEY_0+n
	event.keycode=KEY_0+n
	event.unicode=48+n
	event.pressed=true
	root.push_input(event,true)
	event.pressed=false
	root.push_input(event,true)

func run():
	var game=load("res://workshop/transitions.tscn").instantiate()
	root.add_child(game)
	for f in 10: await process_frame
	for mode in [0,1,2,3]:
		game.style=mode
		click(game.targets[3])
		assert(game.screen=="characters")
		if mode:
			digit(0)
			assert(game.style==mode and game.outgoing!=null)
			await game.travel.finished
		for f in 5: await process_frame
		assert(game.curtain==null and game.host.modulate.a==1)
		var field: LineEdit=game.host.find_children("*","LineEdit",true,false)[0]
		field.grab_focus()
		digit(2)
		assert(game.screen=="characters" and game.style==mode)
		var back: Button=game.host.find_children("*","Button",true,false)[0]
		assert(back.text.contains("Back"))
		click(back)
		assert(game.screen=="home")
		if mode: await game.travel.finished
		for f in 5: await process_frame
		assert(game.outgoing==null and game.host.position==Vector2.ZERO)
		assert(game.targets.size()==4 and game.title_ui.modulate.a==1)
		print("PASS round trip ",mode," ",root.size)
	digit(2)
	assert(game.style==2 and game.outgoing!=null)
	game.show_screen(game.screen)
	await process_frame
	assert(game.curtain==null and game.screen=="characters")
	print("PASS shortcut and resize rebuild")
	quit()
