# Runs every test file in res://tests/ (test_*.gd): godot --headless --path godot -s res://tests/run_tests.gd
# A test file extends RefCounted and has functions named test_*; each one returns nothing, and fails by calling
# T.fail() / T.eq() (an assertion that records the failure).
extends SceneTree

func _init() -> void:
	var failed := 0
	var passed := 0
	var dir := DirAccess.open("res://tests")
	var files := []
	for f in dir.get_files():
		if f.begins_with("test_") and f.ends_with(".gd"): files.append(f)
	files.sort()
	for f in files:
		var script: GDScript = load("res://tests/" + f)
		var obj = script.new()
		for m in obj.get_method_list():
			var name: String = m.name
			if not name.begins_with("test_"): continue
			T.current_failures = []
			obj.call(name)
			if T.current_failures.is_empty():
				passed += 1
			else:
				failed += 1
				print("  FAIL %s :: %s\n       %s" % [f, name, "\n       ".join(T.current_failures)])
	print("%s (%d passed)" % ["%d failed" % failed if failed else "all passed", passed])
	quit(1 if failed else 0)
