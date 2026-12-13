## Plays every open fight on every tier (Easy, Hard, Chaos) to the end on Auto, through the real menus and battle
## board with every event replayed (sped up), and reports how each one ended. Any script error shows in the output.
## godot --headless --path godot -s res://tests/all_fights_run.gd   (optional: -- --teams=DRLa,Jello,Erlyn;Saffra,Polar,Godking)
extends SceneTree

const TIMEOUT := 120.0   # seconds of game time per fight (time runs 40x faster here)

func _initialize() -> void:
	run.call_deferred()


func run() -> void:
	Engine.time_scale = 40.0
	FQData.ensure()
	var teams := [["DRLa", "Jello", "Erlyn"], ["Saffra", "Knotanother", "Mlem"]]
	for a in OS.get_cmdline_user_args():
		if a.begins_with("--teams="):
			teams = Array(a.trim_prefix("--teams=").split(";")).map(func(t): return Array(t.split(",")))
	var game = load("res://scenes/game.tscn").instantiate()
	root.add_child(game)
	await process_frame
	var ids := []
	for id in FQData.encounters:
		if FQData.is_fight_open(id) or FQData.is_fight_open(FQData.encounters[id].get("hardOf", "")):
			ids.append(id)
	var bad := 0
	for id in ids:
		for team in teams:
			game.setup.encounter = id
			game.setup.team = team.duplicate()
			game._start_battle()
			await process_frame
			await process_frame
			var b = game.board
			b.opts["nosave"] = "1"   # never touch the player's saved bests
			b.fight.fast = true
			var t0 := Time.get_ticks_msec()
			b.fight.set_auto(true)
			var limit := TIMEOUT / Engine.time_scale * 1000.0 * 40.0
			while b.fight.state.phase != "won" and b.fight.state.phase != "lost" and Time.get_ticks_msec() - t0 < limit:
				await create_timer(0.5).timeout
			# let the result screen open
			for i in 30:
				await process_frame
			var st: Dictionary = b.fight.state
			var ok: bool = st.phase == "won" or st.phase == "lost"
			var shown: bool = b.result != null and is_instance_valid(b.result)
			if not ok or not shown:
				bad += 1
			print("%s  %-18s %-28s %-5s actions=%-3d events=%-4d result_screen=%s" % [
				"OK  " if ok and shown else "FAIL", id, ",".join(team), st.phase, int(st.get("actionCount", 0)),
				st.events.size(), "yes" if shown else "NO"])
			game._leave_battle()
			await process_frame
	print("DONE: %d fights, %d problems" % [ids.size() * teams.size(), bad])
	quit(0 if bad == 0 else 1)
