extends RefCounted

# The same numbers as the browser's js/engine/rng.js (tests/golden/rng.json, written by tools/godot-golden.js).
func test_matches_the_browser_rng() -> void:
	var golden: Dictionary = JSON.parse_string(FileAccess.get_file_as_string("res://tests/golden/rng.json"))
	for row in golden.seeds:
		var r := FQRng.new(int(row.seed))
		for i in row.values.size():
			var v := r.next()
			if absf(v - float(row.values[i])) > 1e-12:
				T.fail("seed %d, number %d: %f != %f" % [row.seed, i, v, row.values[i]])
				return
		T.eq(r.state(), int(row.state), "state after seed %d" % row.seed)

func test_shuffle_and_pick_match() -> void:
	var golden: Dictionary = JSON.parse_string(FileAccess.get_file_as_string("res://tests/golden/rng.json"))
	var r := FQRng.new(42)
	var arr := [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]
	r.shuffle(arr)
	T.eq(JSON.stringify(arr), JSON.stringify(golden.shuffle42.map(func(x): return int(x))), "shuffle")
	T.eq(int(r.pick([10, 20, 30, 40, 50])), int(golden.pickAfter), "pick")
