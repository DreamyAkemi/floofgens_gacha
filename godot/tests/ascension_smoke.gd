extends SceneTree

# Ascension through the real menus, sped up: Home offers it, a climb starts (leader, companion), the act map opens,
# a battle node opens the battle board, Auto plays the fight, the board hands the climb back for its perk pick, the
# pick leads back to the map one floor up; leaving a fight goes to the Ascension menu. Nothing is saved (--nosave).
# Run: godot --headless --path . -s tests/ascension_smoke.gd -- --nosave

var game: FQGame


func _initialize() -> void:
	run.call_deferred()


func until(cond: Callable, seconds := 60.0) -> bool:
	var end := Time.get_ticks_msec() + seconds * 1000.0
	while not cond.call():
		if Time.get_ticks_msec() > end:
			return false
		await process_frame
	return true


func asc() -> FQAscensionScreen:
	return game.host as FQAscensionScreen if is_instance_valid(game.host) and game.host is FQAscensionScreen and not game.host.is_queued_for_deletion() else null


func find(node: Node, cls) -> Array:
	var out := []
	for c in node.get_children():
		if is_instance_of(c, cls) and not c.is_queued_for_deletion():
			out.append(c)
		out.append_array(find(c, cls))
	return out


func fail(why: String) -> void:
	print("FAIL: " + why)
	quit(1)


func run() -> void:
	FQData.ensure()
	FQAscension.nosave = true
	FQEndless.nosave = true
	FQSkins.nosave = true
	game = load("res://scenes/game.tscn").instantiate()
	root.add_child(game)
	await process_frame
	game.show_screen("ascension")
	await process_frame
	if asc() == null:
		return fail("the Ascension screen did not open")
	print("PASS: the menus open the Ascension screen")

	# a new climb: the leader pick, then the companion
	var a := asc()
	a.picking = true
	a.render()
	await process_frame
	var picks := find(a, FQPainted).filter(func(p): return p.clickable and p.get_child_count() > 1 and p.tooltip_text == "" and find(p, Label).any(func(l): return l.text == "DRLa"))
	if picks.is_empty():
		return fail("no leader to pick")
	picks[0].pressed.emit()
	await process_frame
	if a.run == null or a.run.leader != "DRLa" or a.run.status != "recruit":
		return fail("picking a leader did not start a climb")
	a.run = FQAscension.new_run("DRLa", 7)   # the same map every time (floor 2 has a fight)
	FQAscension.recruit(a.run, a.run.recruitOffer[0])
	a.run.introSeen = true
	a.render()
	await process_frame
	if a._view != "act":
		return fail("the act map did not open")
	print("PASS: leader picked, companion joined, the act map shows")

	# a battle node opens the board
	var r: Dictionary = a.run
	var battle = null
	for n in find(a, FQAscensionScreen._Node):
		if n.open and n.node.type == "battle" and battle == null:
			battle = n
	if battle == null:
		return fail("no open battle node on floor 1")
	Engine.time_scale = 20.0
	battle.tapped.emit()
	var ok: bool = await until(func(): return is_instance_valid(game.board) and game.board.fight.state != null, 20.0)
	if not ok:
		return fail("the battle board did not open")
	var ribbon: String = game.board.L.get_node("%RibbonText").text
	if not ribbon.contains(" left") or ribbon.begins_with("Round"):
		return fail("the board's ribbon should name the fight: " + ribbon)
	print("PASS: a battle node opens the board (%s)" % ribbon)
	game.board.opts["nosave"] = "1"
	game.board.fight.fast = true
	game.board.fight.set_auto(true)
	ok = await until(func(): return asc() != null, 240.0)
	if not ok:
		return fail("the fight never handed the climb back")
	a = asc()
	if a.run == null or not (a.run.status in ["picking", "lost"]):
		return fail("after the fight the climb should pick a perk (or be over): %s" % (a.run.status if a.run != null else "no run"))
	print("PASS: the fight hands the climb back (%s)" % a.run.status)
	if a.run.status == "picking":
		var cards := find(a, FQTierBox).filter(func(c): return find(c, FQPress).size() > 0)
		if cards.size() != a.run.offer.items.size():
			return fail("the pick card should show %d perks" % a.run.offer.items.size())
		var before: int = a.run.items.size()
		find(cards[0], FQPress)[0].tapped.emit(false)
		await process_frame
		if a.run.items.size() != before + 1 or a.run.status != "map" or a._view != "act":
			return fail("picking a perk should go back to the map")
		print("PASS: the pick adds the perk and goes back to the map")

		# into the next fight, then Leave: the Ascension menu
		var next = null
		for n in find(a, FQAscensionScreen._Node):
			if n.open and n.node.type in ["battle", "elite"]:
				next = n
		if next == null:   # floor 2 had no fight: walk there through a battle by hand
			for n in a.run.map.nodes:
				if FQAscension.choices(a.run).has(n.id) and n.type in ["battle", "elite"]:
					next = n
			print("note: no fight open on floor 2" if next == null else "")
		if next != null:
			if next is Dictionary:
				FQAscension.enter(a.run, next.id)
				a.launch = true
				a.render()
			else:
				next.tapped.emit()
			ok = await until(func(): return is_instance_valid(game.board) and game.board.fight.state != null, 20.0)
			if not ok:
				return fail("the second fight did not open")
			game.board.fight.halt()
			game.board.leave.emit()
			ok = await until(func(): return asc() != null, 10.0)
			if not ok or asc().run != null:
				return fail("leaving a fight should show the Ascension menu")
			print("PASS: leaving a fight goes to the Ascension menu")
	Engine.time_scale = 1.0
	print("ascension smoke: done")
	quit(0)
