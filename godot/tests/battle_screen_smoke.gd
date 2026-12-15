extends SceneTree

func _initialize() -> void:
	run.call_deferred()

func run() -> void:
	var board = load("res://scenes/battle.tscn").instantiate()
	root.add_child(board)
	await process_frame
	var fight = board.fight
	fight.enc_id = "alphaEasyChaos"
	fight.start(7, false)
	await process_frame
	# the orb arrives with the boss, on the last wave
	assert(fight.state.orb == null)
	while not fight.state.orb and fight.state.phase == "player":
		for e in fight.state.enemies:   # the first wave falls to one hit each
			e.hp = 1.0
		fight.skip(1)
	await process_frame
	board.redraw()
	# the orb sits on its carrier's card, as in the browser
	assert(board.cards.values().any(func(c): return is_instance_valid(c) and c.orb != null) and board.orb_bar.text.contains(fight.state.encounter.orb.cataclysm.name))
	assert(fight.choose("basic", true) == "pending")
	var old = board.cards.values()[0]
	fight.enc_id = "alphaEasy"
	fight.start(7, false)
	await process_frame
	assert(not is_instance_valid(old))
	assert(not board.cards.values().any(func(c): return is_instance_valid(c) and c.orb != null) and fight.pending == "")
	for unit in fight.everyone():
		assert(is_same(board.cards[unit.id].unit, unit))
	fight.busy = true
	fight.next()
	assert(board.buttons[0].usable)
	var timeline = board.L.get_node("%Timeline")
	var expected = FQB.turn_order(fight.state, 10).list
	assert(expected.size() == 10 and timeline.tokens.size() == 10)
	await create_timer(0.55).timeout
	var edge = timeline.global_position.x
	for entry in expected:
		var token = timeline.tokens[entry.key]
		assert(token.is_visible_in_tree() and token.modulate.a > 0.99)
		assert(token.global_position.x >= edge)
		edge = token.get_global_rect().end.x
	assert(edge <= timeline.get_global_rect().end.x)
	assert(timeline.get_global_rect().end.x <= board.get_viewport_rect().size.x)
	print("PASS: ten turns in browser order")
	print("PASS: manual controls enabled after replay")
	var owner = fight.state.allies[1]
	var host = fight.state.allies[0]
	FQB.add_summons(fight.state, owner, host, {"max": 3, "count": 1, "hp": 100})
	board.redraw()
	assert(board.cards[host.id].summons.get_child_count() == 1)
	assert(board.cards[owner.id].summons.get_child_count() == 0)
	board._show_perks({"run": {"items": [FQData.ENDLESS_ITEMS.keys()[0]]}})
	assert(board.perk_bar.get_child_count() == 1)
	board._show_perks(null)
	assert(not board.perk_bar.visible)
	print("PASS: perks only appear in Endless")
	print("PASS: summons appear on their host")
	print("PASS: new fight, Chaos display, touch selection and restart")
	for card in board.cards.values():
		var u = card.unit
		var profile := FQProfile.open(board, u, fight.state, board.portrait)
		await process_frame
		assert(profile.pages.size() == 3)
		for index in [1, 2, 0]:
			profile.tabs[index].pressed.emit()
			assert(profile.pages[index].visible)
			assert(profile.pages.filter(func(page): return page.visible).size() == 1)
		for button in profile.pages[0].find_children("*", "Button", true, false):
			var details = button.get_parent().get_child(-1)
			assert(not details.visible)
			button.button_pressed = true
			assert(details.visible)
			button.button_pressed = false
			assert(not details.visible)
		profile.queue_free()
		await process_frame
	print("PASS: profile tabs and expandable definitions")
	quit()
