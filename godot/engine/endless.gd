class_name FQEndless
## The Gauntlet / Ascension rules the battle engine calls (js/engine/endless.js). Normal fights have no state.endless,
## so the engine only calls these inside an Endless round. Not ported yet: these are stand-ins that change nothing.


static func tweak(_state, _unit, _key: String, v):
	return v


static func cost_hook(state, unit, _key: String, entry) -> float:
	return FQB.ability_cost(unit, entry.ability)


static func flash(_state, _kind: String, _text: String) -> void:
	pass


static func heal_mod(_caster, _target, amount: float) -> float:
	return amount


static func item_hooks(_state, _name: String, _args: Array) -> void:
	pass


static func check_round(_state) -> bool:
	push_error("FQEndless.check_round: Endless rounds are not ported yet")
	return true


static func ally_down(_state, _unit) -> void:
	pass


static func dealt_bonus(_caster, _ability, _target, _element) -> float:
	return 0.0
