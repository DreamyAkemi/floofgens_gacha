extends SceneTree

func _initialize():
	run.call_deferred()

func settle():
	for f in 7: await process_frame

func click(b: Button):
	var motion:=InputEventMouseMotion.new()
	motion.position=b.get_global_rect().get_center()
	assert(root.get_visible_rect().has_point(motion.position))
	for down in [true,false]:
		root.push_input(motion,true)
		var event:=InputEventMouseButton.new()
		event.button_index=MOUSE_BUTTON_LEFT
		event.position=motion.position
		event.pressed=down
		root.push_input(event,true)
	await settle()

func action(game,caption: String) -> Button:
	for b in game.host.find_children("*","Button",true,false):
		if b.accessibility_name==caption: return b
	return null

func run():
	var game=load("res://workshop/characters.tscn").instantiate()
	root.add_child(game)
	await settle()
	for mode in 3:
		await click(action(game,game.TYPES[mode]))
		assert(game.concept==mode and game.cards.size()==FQData.ALPHA.characters.size())
		await click(game.cards[1])
		if mode==1:
			assert(game.chosen==game.cards[1].get_meta("hero"))
			await click(action(game,"View profile"))
		assert(is_instance_valid(game._profile))
		game._profile.close()
		await game._profile.closed
		await settle()
		await click(action(game,"Show all"))
		assert(game.cards.size()==FQData.characters.size() and game.cards.back().disabled)
		game.search.text_changed.emit("drla")
		assert(game.cards.size()==1)
		game.search.text_changed.emit("noneofthese")
		assert(game.cards.is_empty())
		game.search.text_changed.emit("")
		await click(action(game,"Show less"))
		if game.phone: await click(action(game,"Filters"))
		var filters=game.host.find_children("*","OptionButton",true,false)
		assert(filters.size()==3)
		filters[0].item_selected.emit(1)
		for c in game._visible_characters(): assert(c.element==game.char_filters.element)
		filters[0].item_selected.emit(0)
		filters[1].item_selected.emit(1)
		for c in game._visible_characters(): assert(c.role==game.char_filters.role)
		filters[1].item_selected.emit(0)
		filters[2].item_selected.emit(2)
		assert(game.char_filters.sort=="nameDesc")
		filters[2].item_selected.emit(0)
		if game.phone: await click(action(game,"Filters"))
		print("PASS ",game.TYPES[mode]," ",root.size)
	await click(action(game,"Back"))
	if game.outgoing: await game.travel.finished
	# The transition curtain consumes clicks until its queued deletion.
	await process_frame
	assert(game.screen=="home" and not game.outgoing)
	await click(game.targets[3])
	if game.outgoing: await game.travel.finished
	assert(game.screen=="characters" and game.concept==2 and not game.outgoing)
	print("PASS home round trip")
	quit()
