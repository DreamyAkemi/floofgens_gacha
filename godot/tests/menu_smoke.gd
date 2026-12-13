## The menu flow: home -> stages -> team -> battle -> leave -> team, and the result screen's buttons.
## godot --headless --path godot -s res://tests/menu_smoke.gd
extends SceneTree

func _initialize() -> void:
	run.call_deferred()

func run() -> void:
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
	quit(0)
