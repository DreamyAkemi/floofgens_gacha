## The menu flow: home -> stages -> team -> battle -> leave -> team, and the result screen's buttons.
## godot --headless --path godot -s res://tests/menu_smoke.gd
extends SceneTree

func _initialize() -> void:
	run.call_deferred()

func run() -> void:
	FQSkins.nosave = true   # never touch the player's saved skins
	var game = load("res://scenes/game.tscn").instantiate()
	root.add_child(game)
	await process_frame
	assert(game.screen == "home")
	game.show_screen("stages")
	await process_frame
	game.setup.encounter = "desertHard"
	game.show_screen("stages")
	await process_frame
	assert(game.screen == "stages")
	print("PASS: stage select with a Hard fight")
	game.setup.team = ["DRLa", "Saffra", "Erlyn"]
	game.show_screen("team")
	await process_frame
	game._start_battle()
	await process_frame
	await process_frame
	assert(game.board != null and game.board.fight.enc_id == "desertHard")
	assert(game.board.fight.team_names == ["DRLa", "Saffra", "Erlyn"])
	print("PASS: the chosen party and fight start the battle")
	game.board.leave.emit()
	await process_frame
	assert(game.board == null and game.screen == "team")
	print("PASS: leaving goes back to the team screen")
	game._start_battle()
	await process_frame
	await process_frame
	var b = game.board
	b.opts["nosave"] = "1"   # never touch the player's saved bests
	b.fight.busy = true
	b.fight.skip(400)
	b.show_result(b.fight.state.phase)
	await process_frame
	assert(b.result is FQResultCard)
	b.result.change_party.emit()
	await process_frame
	assert(game.board == null and game.screen == "team")
	print("PASS: result screen and Change party")
	# Characters: the roster, its filters, a profile, and wearing a skin
	game.show_screen("characters")
	await process_frame
	assert(game._char_grid.get_child_count() == FQData.characters.size())
	game.char_filters.q = "dr"
	game._draw_grid()
	assert(game._char_grid.get_child_count() == 1)
	game.char_filters.q = ""
	game.char_filters.element = "Fire"
	game._draw_grid()
	assert(game._char_grid.get_child_count() == FQData.characters.filter(func(c): return c.element == "Fire").size())
	game.char_filters.element = ""
	game.char_filters.sort = "nameDesc"
	assert(game._visible_characters()[0].name.naturalnocasecmp_to(game._visible_characters()[-1].name) > 0)
	game.char_filters.sort = "available"
	var jello = FQData.character("Jello")
	game._open_profile(jello)
	await process_frame
	assert(game._profile is FQCharProfile)
	var was := FQSkins.wearing(jello)
	var chaos_skin: Dictionary = FQSkins.skins_of(jello).filter(func(s): return s.get("chaos"))[0]
	assert(FQSkins.locked(chaos_skin))   # not won yet: wearing it falls back to Default
	FQSkins.wear(jello, "chaos")
	assert(FQSkins.current(jello).id == "default" and not FQUi.skins.has("Jello"))
	FQSkins.wear(jello, "christmas")
	assert(FQUi.skins.get("Jello") == "christmas" and FQSkins.image_of(jello).contains("christmas"))
	FQSkins.wear(jello, was)
	game._profile.close()
	print("PASS: Characters roster, filters, profile and skins")
	quit(0)
