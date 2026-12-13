extends RefCounted

# Seeded Ascension climbs must match the browser engine: the same steps (recruits, map moves, fights, picks, campfires,
# events, merchants) give the same run after every step, and every fight the same log and events
# (tests/golden/ascension.json, `node tools/godot-golden.js`).

const E := preload("res://tests/test_endless.gd")


static func replay(rec: Dictionary) -> String:
	FQData.ensure()
	var run := FQAscension.new_run(rec.leader, int(rec.seed))
	run.startedAt = ""
	var why := E.diff_run("%s start" % rec.leader, rec.start, E.plain(run))
	if why != "":
		return why
	var k := 0
	for s in rec.steps:
		var a: Array = s.act
		var where := "%s, step %d %s" % [rec.leader, k, JSON.stringify(a)]
		k += 1
		match a[0]:
			"recruit": FQAscension.recruit(run, a[1])
			"biome": FQAscension.choose_biome(run, a[1])
			"enter": FQAscension.enter(run, a[1])
			"reroll": FQAscension.reroll(run)
			"pick": FQAscension.pick(run, a[1])
			"swap": FQAscension.swap(run, int(a[1]), int(a[2]))
			"camp": FQAscension.camp(run, a[1])
			"choose": FQAscension.choose(run, int(a[1]))
			"eventDone": FQAscension.event_done(run)
			"buy": FQAscension.buy(run, a[1], a[2] if not (a[2] is float) else int(a[2]))
			"leave": FQAscension.leave_shop(run)
			"fight":
				var st := FQAscension.start_fight(run)
				var guard := 0
				while st.phase == "player" and guard < 3000:
					guard += 1
					if float(FQB.g(st.endless, "dropsPending", 0.0)) > 0:
						FQEndless.open_drop(run)
						FQEndless.take_drop(st, run.offer.items[0])
					if st.phase != "player":
						break
					var c := FQAuto.auto_choose(st)
					run.decisions.append([c.key, c.get("targetId")])
					FQB.act(st, c.key, c.get("targetId"))
				FQAscension.end_fight(run, st)
				why = E.diff_lists(where, "log line", s.log, st.log)
				if why == "":
					why = E.diff_lists(where, "event", s.events, st.events)
				if why != "":
					return why
		var gd := E.plain(run)
		gd.erase("finishedAt")
		var js: Dictionary = s.run.duplicate()
		js.erase("finishedAt")
		why = E.diff_run(where, js, gd)
		if why != "":
			return why
	return ""


func test_ascension_runs_match_the_browser_engine() -> void:
	var list = JSON.parse_string(FileAccess.get_file_as_string("res://tests/golden/ascension.json"))
	var bad := 0
	for rec in list:
		var why := replay(rec)
		if why != "":
			bad += 1
			if bad <= 4:
				T.fail(why)
	if bad > 4:
		T.fail("... %d runs differ in all" % bad)
