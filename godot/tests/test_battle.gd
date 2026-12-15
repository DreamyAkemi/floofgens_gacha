extends RefCounted

# Seeded auto-played battles must match the browser engine exactly: every log line and every event
# (tests/golden/battles.json, written by `node tools/godot-golden.js`).

static func fights(file := "battles") -> Array:
	return JSON.parse_string(FileAccess.get_file_as_string("res://tests/golden/%s.json" % file))


## Plays one recorded fight; returns "" when it matches, else where it first differs.
static func replay(f: Dictionary) -> String:
	FQData.ensure()
	var team: Array = f.team.map(func(n): return FQData.character(n))
	var state := FQAuto.auto_fight(team, FQData.encounters[f.encounter], int(f.seed), { "smart": f.get("smart", false) })
	var where := "%s, %s, seed %d" % [f.encounter, ", ".join(f.team), int(f.seed)]
	var n: int = min(state.log.size(), f.log.size())
	for i in n:
		if state.log[i] != f.log[i]:
			return "%s: log line %d\n         js:    %s\n         godot: %s\n         before: %s" % [where, i, f.log[i], state.log[i], f.log[max(0, i - 1)]]
	if state.log.size() != f.log.size():
		return "%s: %d log lines, js has %d (next js: %s)" % [where, state.log.size(), f.log.size(), f.log[n] if n < f.log.size() else "-"]
	for i in min(state.events.size(), f.events.size()):
		if not FQU.deep_eq(f.events[i], state.events[i]):
			return "%s: event %d\n         js:    %s\n         godot: %s" % [where, i, JSON.stringify(f.events[i]), JSON.stringify(state.events[i])]
	if state.events.size() != f.events.size():
		return "%s: %d events, js has %d" % [where, state.events.size(), f.events.size()]
	if state.result != f.result or state.actionCount != f.actionCount:
		return "%s: result %s after %d actions, js %s after %d" % [where, state.result, state.actionCount, f.result, f.actionCount]
	if f.has("score"):
		var score := FQAuto.battle_score(state, FQAuto.battle_stats(state))
		if not FQU.deep_eq(f.score, score):
			return "%s: score\n         js:    %s\n         godot: %s" % [where, JSON.stringify(f.score), JSON.stringify(score)]
	return ""


func test_auto_battles_match_the_browser_engine() -> void:
	check(fights())


func test_smart_auto_battles_match_the_browser_engine() -> void:
	check(fights("smart-battles"))


func check(list: Array) -> void:
	var bad := 0
	for f in list:
		var why := replay(f)
		if why != "":
			bad += 1
			if bad <= 4:
				T.fail(why)
	if bad > 4:
		T.fail("... %d fights differ in all" % bad)
