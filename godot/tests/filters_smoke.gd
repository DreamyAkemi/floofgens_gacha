extends SceneTree

var game
func _initialize():
	run.call_deferred()

func settle():
	for i in 6: await process_frame

func click(node:Control):
	var point:=node.get_global_rect().get_center()
	var motion:=InputEventMouseMotion.new()
	motion.position=point
	root.push_input(motion,true)
	await process_frame
	for down in [true,false]:
		var event:=InputEventMouseButton.new()
		event.button_index=MOUSE_BUTTON_LEFT
		event.position=point
		event.pressed=down
		root.push_input(event,true)
		await process_frame
	await settle()

func find_button(label:String):
	for b in game.find_children("*","Button",true,false):
		if b.is_visible_in_tree() and b.accessibility_name==label: return b
	return null

func cut(paper:FQPainted) -> Array:
	return [paper.size,paper.mat.get_shader_parameter("seed"),paper.mat.get_shader_parameter("radii"),
		paper.mat.get_shader_parameter("grain"),paper.mat.get_shader_parameter("rough")]

func profile_cut() -> Array:
	for node in game._profile.board.get_children():
		if node is FQPainted: return cut(node)
	return []

func run():
	game=load("res://workshop/filters.tscn").instantiate()
	root.add_child(game)
	await settle()
	var total:int=game.cards.size()
	assert(total>2)
	var original:={}
	for b in game.cards: original[b.get_meta("hero")]=cut(b.get_meta("art"))
	if not game.phone: assert(not game.viewport_list.get_v_scroll_bar().visible)
	var shortcut:=InputEventKey.new()
	shortcut.keycode=KEY_F
	shortcut.ctrl_pressed=true
	shortcut.pressed=true
	root.push_input(shortcut,true)
	await settle()
	assert(game.search.has_focus())
	var escape:=InputEventKey.new()
	escape.keycode=KEY_ESCAPE
	escape.pressed=true
	root.push_input(escape,true)
	await settle()
	assert(not game.search.has_focus())
	await click(game.opener)
	root.push_input(escape,true)
	await settle()
	assert(not is_instance_valid(game.overlay) and game.opener.has_focus())
	print("PASS keyboard focus and dismissal")
	await click(game.cards[1])
	var picked:String=game.chosen
	assert(picked==game.cards[1].get_meta("hero"))
	await click(game.opener)
	assert(is_instance_valid(game.overlay))
	if game.phone:
		await click(game.checkboxes[0])
		assert(game.cards.size()==total and game.roles.is_empty())
		await click(find_button("Close filters"))
		assert(game.roles.is_empty() and game.chosen==picked)
		await click(game.opener)
	await click(game.checkboxes[0])
	await click(game.checkboxes[1])
	assert(game.draft.roles.size()==2)
	if game.phone:
		await click(game.controls.all)
		assert(game.draft.all and not game.include_future)
		await click(find_button("Apply"))
	else:
		assert(game.cards.size()<total)
		await click(game.search)
		await click(game.controls.all)
	assert(game.include_future and game.roles.size()==2)
	var checked:=0
	for b in game.cards:
		var hero=b.get_meta("hero")
		if original.has(hero):
			assert(cut(b.get_meta("art"))==original[hero])
			checked+=1
	assert(checked>0)
	print("PASS roster outlines after Show all")
	assert(game.cards.size()>0)
	for b in game.cards:
		assert(game.roles.has(FQData.character(b.get_meta("hero")).role))
	print("PASS multi-role and pool ",game.cards.size())
	await click(game.opener)
	if game.phone:
		await click(find_button("Reset"))
		assert(game.draft.roles.is_empty() and game.roles.size()==2)
		await click(find_button("Apply"))
	else:
		await click(find_button("All roles"))
		await click(game.controls.all)
	assert(game.cards.size()==total)
	if game.phone: await click(game.opener)
	for key in ["sort","element"]:
		var o:OptionButton=game.controls[key]
		o.select(1)
		o.item_selected.emit(1)
	if game.phone: await click(find_button("Apply"))
	await settle()
	assert(game.char_filters.sort=="name" and game.char_filters.element!="")
	for b in game.cards:
		assert(FQData.character(b.get_meta("hero")).element==game.char_filters.element)
	print("PASS reset, sort and element")
	game.search.text="zzzzzzz"
	game.search.text_changed.emit(game.search.text)
	await settle()
	assert(game.cards.is_empty())
	await click(find_button("Clear filters"))
	assert(game.cards.size()==total)
	game.search.text="drla"
	game.search.text_changed.emit(game.search.text)
	await settle()
	assert(game.cards.size()==1 and game.chosen=="DRLa")
	await click(find_button("View profile"))
	assert(is_instance_valid(game._profile))
	var window:=profile_cut()
	assert(not window.is_empty())
	for key in ["tab0","tab1","tab2"]:
		game._profile.buttons[key].pressed.emit()
		await settle()
		assert(profile_cut()==window)
	print("PASS profile outline across tabs")
	game._profile.close()
	await create_timer(0.5).timeout
	print("PASS search, empty-state recovery and profile ",root.size)
	game.queue_free()
	await create_timer(0.55).timeout
	quit()
