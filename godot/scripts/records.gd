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


## The best to beat: 0 when it was set under an older score formula (FQData.SCORE_VERSION), so the next win replaces it.
## best() still returns it: the stage stays marked as cleared.
static func best_to_beat(enc: Dictionary) -> float:
	var rec := record(enc)
	return best(enc) if not rec.is_empty() and rec.get("v", 1.0) == FQData.SCORE_VERSION else 0.0


## The record team and score for a stage, or {} (shown on the stage screen).
static func record(enc: Dictionary) -> Dictionary:
	return _file().get_value("record", stage_key(enc), {})


## Saves a new best: its score and the team that set it.
static func save_best(enc: Dictionary, score: Dictionary, team: Array, actions: float) -> void:
	var f := _file()
	f.set_value("best", stage_key(enc), score.total)
	f.set_value("record", stage_key(enc), { "v": FQData.SCORE_VERSION, "score": score.total, "grade": score.grade, "team": team, "actions": actions,
		"at": Time.get_datetime_string_from_system(true) })
	f.save(PATH)


## The Gauntlet's best run (the browser's "floofquest-endless-best"): { round, won, team, items, at }, or {}.
static func gauntlet_best() -> Dictionary:
	return _file().get_value("gauntlet", "best", {})


## Keeps a run as the best if it went further (a win beats any loss; a loss only beats a lower round).
static func save_gauntlet_best(run: Dictionary) -> void:
	var won: bool = run.status == "won"
	var reached: float = FQData.ENDLESS.rounds if won else run.round
	var b := gauntlet_best()
	if not b.is_empty() and (b.won or b.round >= reached) and not (won and not b.won):
		return
	var f := _file()
	f.set_value("gauntlet", "best", { "round": reached, "won": won, "team": run.team, "items": run.items.size(),
		"at": Time.get_datetime_string_from_system(true) })
	f.save(PATH)


## The best Ascension climb (the browser's "floofquest-ascension-best"): { won, act, biome, leader, team, at }, or {}.
static func ascension_best() -> Dictionary:
	return _file().get_value("ascension", "best", {})


## Keeps a finished climb as the best if it went further (the summit beats any act).
static func save_ascension_best(run: Dictionary) -> void:
	var b := ascension_best()
	var score: float = 99.0 if run.status == "won" else float(run.act)
	if not b.is_empty() and (99.0 if b.won else float(b.act)) >= score:
		return
	var f := _file()
	f.set_value("ascension", "best", { "won": run.status == "won", "act": run.act, "biome": run.biome, "leader": run.leader,
		"team": run.team, "at": Time.get_datetime_string_from_system(true) })
	f.save(PATH)
