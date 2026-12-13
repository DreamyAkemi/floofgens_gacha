# Tiny assertion helpers for the tests (see run_tests.gd).
class_name T
extends RefCounted

static var current_failures: Array = []

static func fail(msg: String) -> void:
	current_failures.append(msg)

static func ok(cond: bool, msg: String = "expected true") -> void:
	if not cond: fail(msg)

static func eq(a, b, msg: String = "") -> void:
	if typeof(a) != typeof(b) and not (typeof(a) in [TYPE_INT, TYPE_FLOAT] and typeof(b) in [TYPE_INT, TYPE_FLOAT]):
		fail("%s: %s != %s (types differ)" % [msg, str(a), str(b)])
	elif a != b:
		fail("%s: %s != %s" % [msg, str(a), str(b)])
