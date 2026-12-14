extends SceneTree

# The Gauntlet on the real board, sped up: Auto plays round 1, a mini-boss drop is picked mid-round over the paused
# board, the round-end pick starts round 2, enemies that drop in always have a card, a saved round resumes where it
# was, and the menus offer the Gauntlet. Nothing is saved (FQEndless.nosave, --nosave on the board).

func _initialize() -> void:
	run.call_deferred()


func until(cond: Callable, seconds := 60.0) -> bool:
	var end := Time.get_ticks_msec() + seconds * 1000.0
	while not cond.call():
		if Time.get_ticks_msec() > end:
			return false
		await process_frame
	return true


func pick_on(board) -> FQPerkPick:
	for c in board.L.get_node("%Overlay").get_children():
		if c is FQPerkPick and not c.is_queued_for_deletion():
			return c
	return null


func shown_enemies_ok(board) -> bool:
	return board.fight.state.enemies.all(func(e): return board.cards.has(e.id) and is_instance_valid(board.cards[e.id]))


func run() -> void:
	FQData.ensure()
	FQEndless.nosave = true
	FQSkins.nosave = true
	Engine.time_scale = 20.0
	var names := ["DRLa", "Jello", "Erlyn"]
	var r := FQEndless.new_run(names.map(func(n): return FQData.character(n)), 7)
	var board = load("res://scenes/battle.tscn").instantiate()
	board.preset = { "team": names, "endless": r }
	root.add_child(board)
	board.opts["nosave"] = "1"
	await process_frame
	assert(board.L.get_node("%RibbonText").text.begins_with("Round 1 of 10"))
	board.fight.fast = true
	board.fight.set_auto(true)

	# round 1: picks come up (a mini-boss drop mid-round, then the round's own pick); take the first perk each time
	var mid_seen := false
	var ok := true
	var guard := 0
	while r.round == 1 and guard < 20:
		guard += 1
		ok = await until(func(): return pick_on(board) != null, 120.0)
		assert(ok, "no perk pick came up in round 1")
		var p := pick_on(board)
		if p.mid:
			mid_seen = true
			var before: int = r.items.size()
			assert(board.fight.busy, "the fight must pause for a mini-boss drop")
			p.chosen.emit(r.offer.items[0])
			await process_frame
			assert(r.items.size() == before + 1 and r.decisions.any(func(d): return d[0] == "perk"))
			assert(shown_enemies_ok(board), "an enemy that dropped in has no card")
		else:
			p.chosen.emit(r.offer.items[0])
			await process_frame
	assert(mid_seen, "round 1 had no mini-boss drop picked mid-round")
	print("PASS: mini-boss drop picked mid-round, the perk works right away")
	assert(r.round == 2 and r.status == "fighting")
	ok = await until(func(): return board.fight.state.get("endless") != null and board.fight.state.endless.run.round == 2 and board.cards.size() > 0)
	assert(ok)
	assert(board.L.get_node("%RibbonText").text.begins_with("Round 2 of 10"))
	assert(shown_enemies_ok(board))
	print("PASS: round-end pick, then round 2 on the same board")

	# a few actions into round 2, the saved run (decisions so far) resumes on a new board where it was
	ok = await until(func(): return r.decisions.size() >= 6, 120.0)
	assert(ok)
	board.fight.set_auto(false)   # on Auto the board is always busy
	ok = await until(func(): return not board.fight.busy and board.fight.state.phase == "player", 60.0)
	assert(ok)
	var actions: int = board.fight.state.actionCount
	var saved: Dictionary = JSON.parse_string(JSON.stringify(FQEndless._mark_inf(r, null)))
	board.queue_free()
	await process_frame
	var again = load("res://scenes/battle.tscn").instantiate()
	again.preset = { "team": names, "endless": saved, "resume": true }
	root.add_child(again)
	again.opts["nosave"] = "1"
	await process_frame
	await process_frame
	assert(again.fight.state.actionCount == actions, "resumed at %d actions, expected %d" % [again.fight.state.actionCount, actions])
	assert(shown_enemies_ok(again))
	print("PASS: a saved round resumes where it was")
	again.queue_free()
	await process_frame

	# the menus: Home > Gauntlet, and the team screen in Gauntlet mode
	Engine.time_scale = 1.0
	var game = load("res://scenes/game.tscn").instantiate()
	root.add_child(game)
	await process_frame
	game.show_screen("gauntlet")
	await process_frame
	assert(_find_button(game.host, "New run") != null)
	game.setup.mode = "endless"
	game.show_screen("team")
	await process_frame
	assert(_find_button(game.host, "Start run") != null)
	print("PASS: Gauntlet menu and Gauntlet team screen")
	quit()


func _find_button(n: Node, text: String) -> Button:
	if n is Button and n.text == text:
		return n
	for c in n.get_children():
		var b := _find_button(c, text)
		if b != null:
			return b
	return null
