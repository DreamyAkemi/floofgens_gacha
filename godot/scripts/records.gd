## Saved progress kept between plays (the browser's localStorage), in user://records.cfg.
## Stage bests use the browser's key: "fq-best-<stage name>" plus " (<difficulty>)" for Hard and Chaos versions.
class_name FQRecords

const PATH := "user://records.cfg"
static var _cfg: ConfigFile


static func _file() -> ConfigFile:
	if _cfg == null:
		_cfg = ConfigFile.new()
		_cfg.load(PATH)
	return _cfg


static func stage_key(enc: Dictionary) -> String:
	return "fq-best-%s%s" % [enc.get("name", ""), " (%s)" % enc.difficulty if enc.get("hardOf") else ""]


static func best(enc: Dictionary) -> float:
	return float(_file().get_value("best", stage_key(enc), 0))


## The record team and score for a stage, or {} (shown on the stage screen).
static func record(enc: Dictionary) -> Dictionary:
	return _file().get_value("record", stage_key(enc), {})


## Saves a new best: its score and the team that set it.
static func save_best(enc: Dictionary, score: Dictionary, team: Array, actions: float) -> void:
	var f := _file()
	f.set_value("best", stage_key(enc), score.total)
	f.set_value("record", stage_key(enc), { "score": score.total, "grade": score.grade, "team": team, "actions": actions,
		"at": Time.get_datetime_string_from_system(true) })
	f.save(PATH)
