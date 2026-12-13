extends RefCounted

# Seeded Gauntlet runs must match the browser engine exactly: every round's log and events, the run after each round
# and after each pick, and a round resumed from a mid-round save (tests/golden/endless.json, `node tools/godot-golden.js`).


static func plain(run: Dictionary) -> Dictionary:
	var o: Dictionary = FQEndless._mark_inf(run, null)
	o.erase("startedAt")
	return o


static func diff_lists(where: String, what: String, js: Array, gd: Array) -> String:
	for i in min(js.size(), gd.size()):
		if not FQU.deep_eq(js[i], gd[i]):
			return "%s: %s %d\n         js:    %s\n         godot: %s" % [where, what, i, JSON.stringify(js[i]), JSON.stringify(gd[i])]
	if js.size() != gd.size():
		return "%s: %d %s, js has %d (next js: %s)" % [where, gd.size(), what, js.size(), JSON.stringify(js[gd.size()]) if gd.size() < js.size() else "-"]
	return ""


static func diff_run(where: String, js: Dictionary, gd: Dictionary) -> String:
	if FQU.deep_eq(js, gd):
		return ""
	for k in js:
		if not FQU.deep_eq(js[k], gd.get(k)):
			return "%s: run.%s\n         js:    %s\n         godot: %s" % [where, k, JSON.stringify(js[k]), JSON.stringify(gd.get(k))]
	for k in gd:
		if not js.has(k) and gd[k] != null:
			return "%s: run.%s only in godot: %s" % [where, k, JSON.stringify(gd[k])]
	return ""


static func replay(rec: Dictionary) -> String:
	FQData.ensure()
	var team: Array = rec.team.map(func(n): return FQData.character(n))
	var run := FQEndless.new_run(team, int(rec.seed))
	run.startedAt = ""
	run.items.append_array(rec.perks)
	var who := "%s, seed %d" % [", ".join(rec.team), int(rec.seed)]
	var why := diff_run(who + " start", rec.start, plain(run))
	if why != "":
		return why
	for r in rec.rounds:
		var where := "%s, round %s" % [who, FQU.n(r.round)]
		var s := FQEndless.start_round(run)
		var guard := 0
		while s.phase == "player" and guard < 3000:
			guard += 1
			if float(FQB.g(s.endless, "dropsPending", 0.0)) > 0:
				FQEndless.open_drop(run)
				FQEndless.take_drop(s, run.offer.items[0])
			if s.phase != "player":
				break
			if r.has("mid") and run.round == r.round and s.actionCount - s.endless.firstAction == 8 and not s.has("_midChecked"):
				s._midChecked = true
				why = diff_run(where + " mid", r.mid.run, plain(run))
				if why != "":
					return why
				var copy = JSON.parse_string(JSON.stringify(r.mid.run))
				var back := FQEndless.resume_round(copy)
				why = diff_lists(where + " resumed", "log line", r.mid.log, back.log)
				if why != "":
					return why
			var a := FQAuto.auto_choose(s)
			run.decisions.append([a.key, a.get("targetId")])
			FQB.act(s, a.key, a.get("targetId"))
		why = diff_lists(where, "log line", r.log, s.log)
		if why == "":
			why = diff_lists(where, "event", r.events, s.events)
		if why != "":
			return why
		FQEndless.end_round(run, s)
		why = diff_run(where + " after", r.after, plain(run))
		if why != "":
			return why
		for p in r.picks:
			if p.reroll:
				FQEndless.reroll(run)
			if not run.offer.items.has(p.id):
				return "%s: %s is not on offer (godot offers %s)" % [where, p.id, run.offer.items]
			FQEndless.pick(run, p.id)
		why = diff_run(where + " picked", r.picked, plain(run))
		if why != "":
			return why
	return ""


func test_gauntlet_runs_match_the_browser_engine() -> void:
	var list = JSON.parse_string(FileAccess.get_file_as_string("res://tests/golden/endless.json"))
	var bad := 0
	for rec in list:
		var why := replay(rec)
		if why != "":
			bad += 1
			if bad <= 4:
				T.fail(why)
	if bad > 4:
		T.fail("... %d runs differ in all" % bad)
