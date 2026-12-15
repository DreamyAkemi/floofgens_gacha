class_name FQB
## The battle engine: a line-for-line port of the browser game's js/engine/battle.js, damage.js and the engine parts of
## abilities.js and relics.js. Same rules, same random numbers, same log lines and events (tests/test_battle.gd checks
## them against records of the browser engine). Units, effects and the battle state are Dictionaries shaped like the JS
## objects; identity checks use FQU.same / FQU.includes (GDScript compares Dictionaries by value).
##
## Flow: start_battle -> repeat { get_actions / act } until state.phase is "won" or "lost".

const STAT_NAME := { "atk": "ATK", "matk": "MATK", "def": "DEF", "mdef": "MDEF", "spd": "SPD" }
const REACTIONS := ["unitHit", "unitDodge", "allyActionEnd"]


static func B() -> Dictionary:
	return FQData.BATTLE


static func living(list: Array) -> Array:
	return list.filter(func(u): return u.alive)


static func log_line(state: Dictionary, text: String) -> void:
	state.log.append(text)


static func emit(state: Dictionary, event: Dictionary) -> void:
	state.events.append(event)


static func g(d, key: String, default = null):
	## d[key] with JS `d.key || default` semantics (null, 0, false and "" fall back).
	if d == null:
		return default
	var v = d.get(key)
	return v if FQU.truthy(v) else default


static func has_effect(unit: Dictionary, type: String) -> bool:
	for e in unit.effects:
		if e.type == type:
			return true
	return false


static func find_effect(unit: Dictionary, type: String):
	for e in unit.effects:
		if e.type == type:
			return e
	return null


static func remove_effects(unit: Dictionary, test: Callable) -> void:
	unit.effects = unit.effects.filter(func(e): return not test.call(e))


# ---------------------------------------------------------------- damage rules (damage.js)

static func effect_sum(unit: Dictionary, type: String, match = null) -> float:
	var sum = 0.0
	for e in unit.effects:
		if e.type == type and (match == null or match.call(e)):
			sum += e.value
	return sum


static func shield_total(unit: Dictionary) -> float:
	var n = 0.0
	for e in unit.effects:
		if e.type == "shield":
			n += e.value
	return n


static func stack_stat_mod(unit: Dictionary, stat: String) -> float:
	var sum = 0.0
	for e in unit.effects:
		if e.type == "stacks" and e.count > 0 and FQData.STACK_TYPES.has(e.id):
			var mods = FQData.STACK_TYPES[e.id].get("statMods")
			if mods:
				sum += float(g(mods, stat, 0.0))
	return sum


static func stat_multiplier(unit: Dictionary, stat: String) -> float:
	return max(B().statFloor, 1.0 + effect_sum(unit, "statMod", func(e): return e.get("stat") == stat) + stack_stat_mod(unit, stat))


static func current_stat(unit: Dictionary, stat: String) -> float:
	return unit.stats[stat] * stat_multiplier(unit, stat)


static func ability_element(caster: Dictionary, ability: Dictionary):
	return g(ability, "element", caster.get("element"))


static func weakness_list(target: Dictionary) -> Array:
	var out: Array = target.weaknesses.duplicate() if target.side == "enemy" else [target.get("weakness")]
	for e in target.effects:
		if e.type == "implant":
			out.append(e.element)
	return out


static func is_weakness_hit(target: Dictionary, element) -> bool:
	var list = weakness_list(target)
	return list.has(element) or (element == "Cosmic" and (list.has("Light") or list.has("Dark")))


static func weakness_multiplier(target: Dictionary, element, caster = null) -> float:
	if not is_weakness_hit(target, element):
		return 1.0
	if target.side == "enemy":
		var m: float = B().weaknessEnemy
		if caster != null:
			for e in caster.effects:
				if e.type == "weaknessMod":
					m = max(m, e.value)
		return m
	return B().weaknessAlly


static func effective_defence(caster, target: Dictionary, stat: String) -> float:
	var up = effect_sum(target, "statMod", func(e): return e.get("stat") == stat and e.value > 0)
	var down = -effect_sum(target, "statMod", func(e): return e.get("stat") == stat and e.value < 0) - min(0.0, stack_stat_mod(target, stat))
	var shred: float = min(B().shredCap, max(0.0, down + (effect_sum(caster, "ignoreDef") if caster != null else 0.0)))
	return target.stats[stat] * (1.0 + up) * (1.0 - shred)


static func damage_reduction(target: Dictionary) -> float:
	var squad = 0.0
	for a in target.get("squad", []):
		if a.alive:
			squad += effect_sum(a, "allyGuard")
	return min(B().reductionCap, max(0.0, effect_sum(target, "dmgReduction") + squad))


static func low_hp_bonus(unit: Dictionary) -> float:
	var ch = unit.get("char")
	var l = ch.passive.get("lowHp") if ch != null and ch.get("passive") != null else null
	if l == null or not unit.get("maxHp"):
		return 0.0
	return l.max * min(1.0, max(0.0, (1.0 - unit.hp / unit.maxHp) / (1.0 - l.at)))


## { amount, weak, element }
static func calc_damage(caster: Dictionary, ability: Dictionary, target: Dictionary) -> Dictionary:
	var magic: bool = ability.get("damageType") == "magic"
	var attack = current_stat(caster, g(ability, "scale", "matk" if magic else "atk"))
	var defence = effective_defence(caster, target, "mdef" if magic else "def")
	var element = ability_element(caster, ability)
	var stack_dealt = 0.0   # [Heat]
	for e in caster.effects:
		if e.type == "stacks" and FQData.STACK_TYPES.has(e.id) and g(FQData.STACK_TYPES[e.id], "dealtPerStack"):
			stack_dealt += FQData.STACK_TYPES[e.id].dealtPerStack * e.count
	var dealt: float = max(B().dealtFloor, 1.0 + effect_sum(caster, "damageDealt", func(e): return not g(e, "element") or e.element == element) + low_hp_bonus(caster) + stack_dealt \
		+ (FQEndless.dealt_bonus(caster, ability, target, element) if caster.get("mods") else 0.0))
	var implant = 0.0
	for e in target.effects:
		if e.type == "implant" and e.element == element:
			implant += e.bonus if e.get("bonus") != null else FQData.IMPLANT.takenBonus
	var taken: float = max(B().takenFloor, 1.0 + effect_sum(target, "damageTaken", func(e): return not g(e, "element") or e.element == element) + implant)
	var weak = is_weakness_hit(target, element)
	var reduction = damage_reduction(target)
	var power: float = ability.implantedPower if ability.get("implantedPower") != null and has_effect(target, "implant") else (float(ability.power) if ability.get("power") != null else NAN)
	if ability.get("stackBonus"):
		power += ability.stackBonus.power * stacks_of(target, ability.stackBonus.id)
	if ability.get("bonusVs") and has_effect(target, ability.bonusVs.effect):
		power += ability.bonusVs.power
	var base: float = (power / 100.0) * attack * (B().defScale / (B().defScale + defence))
	var weak_mult = weakness_multiplier(target, element, caster) + (float(g(caster.mods, "weak", 0.0)) if weak and caster.get("mods") else 0.0)
	var area: bool = FQU.truthy(ability.get("aoe")) or ability.get("target") == "allEnemies"
	var item_res = 1.0
	if target.get("mods"):
		item_res = 1.0 - min(0.9, float(g(target.mods, "res", 0.0)) + (float(g(target.mods, "aoeRes", 0.0)) if area else 0.0))
	if ability.get("maxHpShare"):
		return { "amount": max(1.0, FQU.round_js(ability.maxHpShare * target.maxHp * (1.0 - reduction) * item_res)), "weak": false, "element": element }
	var raw: float = base * dealt * taken * (1.0 - reduction) * item_res * weak_mult
	var amount: float = NAN if is_nan(raw) else max(1.0, FQU.round_js(raw))   # JS: an ability with no power deals NaN (never shown: only fixed hits use one)
	return { "amount": amount, "weak": weak, "element": element }


# ---------------------------------------------------------------- kits (abilities.js)

static func get_stats(c: Dictionary) -> Dictionary:
	var s: Dictionary = FQData.ROLE_STATS[c.role].duplicate()
	if c.get("stats") != null:
		for k in c.stats:
			s[k] = c.stats[k]
	return s


static func get_kit(c: Dictionary) -> Dictionary:
	var fallback: Dictionary = FQData.PLACEHOLDER_KITS[c.role]
	var moves = c.moves if c.get("moves") != null and c.moves.size() > 0 else fallback.moves
	return { "basic": c.basic if c.get("basic") != null else fallback.basic, "moves": moves,
		"ultimate": c.ultimate if c.get("ultimate") != null else fallback.ultimate }


## Describe one effect from an ability as a buff: { key, name, good, icon, description?, parts }.
static func buff_spec(effect: Dictionary) -> Dictionary:
	if effect.type == "buff":
		var def = FQData.NAMED_BUFFS.get(effect.id)
		assert(def != null, "Unknown named buff %s" % effect.id)
		var parts = []
		for p in def.effects:
			parts.append(p.duplicate())
		return { "key": effect.id, "name": def.name, "good": def.get("good") != false, "icon": def.get("icon"), "description": def.get("description"),
			"tickOn": def.get("tickOn"), "skipTick": effect.get("skipTick"), "unique": def.get("unique"), "untilUsed": def.get("untilUsed"),
			"aura": def.get("aura"), "core": not FQU.truthy(def.get("generic")), "parts": parts }
	var v: float = float(g(effect, "value", 0.0))
	var el: String = " " + effect.element if g(effect, "element") else ""
	var name = ""
	var good = false
	var icon = ""
	match effect.type:
		"statMod":
			name = "%s %s" % [STAT_NAME[effect.stat], "Up" if v > 0 else "Down"]; good = v > 0; icon = effect.stat
		"damageDealt":
			name = "Damage %s" % ("Up" if v > 0 else "Down"); good = v > 0; icon = "dmg"
		"dmgReduction":
			name = "Guard"; good = true; icon = "guard"
		"damageTaken":
			name = ("Guard" + el) if v < 0 else ("Vulnerable" + el); good = v < 0; icon = "guard" if v < 0 else "vuln"
		"summonBoost":
			name = "Summon Damage Up"; good = true; icon = "dmg"
		"taunt":
			name = "Taunt"; good = true; icon = "taunt"
		"provoke":
			name = FQData.PROVOKE.name; good = false; icon = "provoke"
		_:
			assert(false, "Bad effect type %s" % effect.type)
	var key: String = effect.type if effect.type == "taunt" or effect.type == "provoke" else "%s:%s" % [name, FQU.n(v)]
	return { "key": key, "name": name, "good": good, "icon": icon,
		"parts": [{ "type": effect.type, "stat": effect.get("stat"), "element": effect.get("element"), "value": v }] }


## A unit's active buffs and debuffs as a list, oldest first: [{ key, name, good, icon, turns, parts, count? }].
static func buff_list(unit: Dictionary, auras := false) -> Array:
	var keys = []
	var out = {}
	for e in unit.effects:
		if e.type == "shield" or (e.get("aura") and not auras):
			continue
		if not out.has(e.buffKey):
			keys.append(e.buffKey)
			var b = { "key": e.buffKey, "name": e.name, "good": e.good, "icon": e.get("icon"), "description": e.get("description"), "turns": e.turns, "parts": [] }
			if e.get("core"):
				b.core = true
			out[e.buffKey] = b
		if e.type == "stacks":
			out[e.buffKey].count = e.count
		out[e.buffKey].parts.append(e)
	return keys.map(func(k): return out[k])


# ---------------------------------------------------------------- units

static func create_ally(c: Dictionary, slot: int) -> Dictionary:
	var stats = get_stats(c)
	var u = { "id": "ally%d" % slot, "side": "ally", "name": c.name, "slot": slot, "char": c,
		"element": c.element, "weakness": c.get("weakness"), "role": c.role,
		"stats": stats, "hp": float(stats.hp), "maxHp": float(stats.hp), "alive": true, "energy": 0.0, "effects": [], "dist": float(B().turnDistance),
		"kit": get_kit(c), "moveIndex": 0 }
	var p = c.get("passive")
	if p != null and p.get("charge"):
		var ct: Dictionary = FQData.CHARGE_TYPES[p.charge]
		u.stack = { "id": p.charge, "name": ct.name, "icon": ct.get("icon"), "count": min(float(g(p, "chargeStart", 0.0)), ct.max), "max": ct.max }
	return u


static func passive_of(unit: Dictionary):
	var c = unit.get("char")
	return c.get("passive") if c != null else null


## The skill point cap right now: the base cap plus every living ally's passive `maxSpBonus` (Oarebt).
static func max_sp(state: Dictionary) -> float:
	var n: float = B().maxSp + float(g(state, "maxSpBonus", 0.0))
	for a in living(state.allies):
		n += float(g(passive_of(a), "maxSpBonus", 0.0))
	return n


static func ability_cost(unit: Dictionary, ability: Dictionary) -> float:
	if unit.has("effects") and has_effect(unit, "noSpCost"):
		return 0.0
	if ability.get("costCycle"):
		var casts = g(unit, "casts", {})
		return ability.costCycle[int(float(g(casts, ability.name, 0.0))) % ability.costCycle.size()]
	var base: float = float(g(ability, "cost", 0.0))
	var kit = unit.get("kit")
	if not base or not g(ability, "damageType") or kit == null or FQU.same(kit.basic, ability) or FQU.same(kit.ultimate, ability):
		return base
	return max(0.0, base - effect_sum(unit, "skillDiscount"))


static func ult_cost(unit: Dictionary) -> float:
	var mods = unit.get("mods")
	return FQU.round_js(float(g(unit.kit.ultimate, "energyCost", B().energyDefaultUlt)) * float(g(mods, "ultCost", 1.0)))


static func energy_gain(key: String, ability: Dictionary) -> float:
	if key == "ultimate":
		return 0.0
	if ability.get("energy") != null:
		return ability.energy
	if key == "basic":
		return B().energyBasic
	return float(g(B().energySkill, FQU.n(ability.get("cost")), 0.0)) if ability.get("cost") != null else 0.0


static func is_pyre(unit: Dictionary) -> bool:
	var kit = unit.get("kit")
	return kit != null and kit.ultimate != null and FQU.truthy(kit.ultimate.get("pyre"))


static func gain_energy(unit: Dictionary, n: float) -> void:
	if is_pyre(unit):
		return
	var mods = unit.get("mods")
	if n > 0 and mods != null and g(mods, "energyGain"):
		n = FQU.round_js(n * (1.0 + mods.energyGain))
	unit.energy = min(unit.energy + n, ult_cost(unit))


static func gain_pyre(state: Dictionary, unit: Dictionary, n: float) -> void:
	var full = ult_cost(unit)
	var was: float = unit.energy
	unit.energy = min(unit.energy + n, full)
	if was < full and unit.energy >= full:
		emit(state, { "type": "pyreFull", "targetId": unit.id })


## Ids are `enemy<slot>` in wave 1 and `enemy<slot>w<wave>` after, so a new wave never reuses an id.
static func create_enemy(id: String, slot: int, wave := 0, scale = null) -> Dictionary:
	var def: Dictionary = FQData.enemies[id]
	var stats: Dictionary = def.stats.duplicate()
	if scale != null:
		stats.hp = FQU.round_js(stats.hp * float(g(scale, "hp", 1.0)))
		for k in ["atk", "matk"]:
			stats[k] = FQU.round_js(stats[k] * float(g(scale, "atk", 1.0)))
		for k in ["def", "mdef"]:
			stats[k] = FQU.round_js(stats[k] * float(g(scale, "def", 1.0)))
		stats.spd = FQU.round_js(stats.spd * float(g(scale, "spd", 1.0)))
		if scale.get("boss") and def.get("boss"):
			var b: Dictionary = scale.boss
			stats.hp = FQU.round_js(stats.hp * float(g(b, "hp", 1.0)))
			for k in ["atk", "matk"]:
				stats[k] = FQU.round_js(stats[k] * float(g(b, "atk", 1.0)))
			for k in ["def", "mdef"]:
				stats[k] = FQU.round_js(stats[k] * float(g(b, "def", 1.0)))
	var u = { "id": "enemy%d" % slot if wave == 0 else "enemy%dw%d" % [slot, wave], "side": "enemy", "name": def.name, "slot": slot, "defId": id,
		"weaknesses": def.weaknesses.duplicate(), "role": "Enemy", "boss": FQU.truthy(def.get("boss")),
		"stats": stats, "hp": float(stats.hp), "maxHp": float(stats.hp),
		"alive": true, "energy": 0.0, "effects": [], "dist": float(B().turnDistance), "moves": def.moves, "moveIndex": 0, "intent": null }
	if def.get("title"):
		u.title = def.title
	if def.get("enrage"):
		u.enrage = def.enrage
	if def.get("habit"):   # targeting habit (see habit_pick)
		u.habit = def.habit
	return u


# ---------------------------------------------------------------- starting a fight

## opts: autoEnemies (default true), relic, setup (Callable, Endless)
static func start_battle(characters: Array, encounter: Dictionary, seed := 1, opts := {}) -> Dictionary:
	FQData.ensure()
	var allies = []
	for i in characters.size():
		allies.append(create_ally(characters[i], i))
	var state = {
		"rng": FQRng.new(seed), "allies": allies, "encounter": encounter, "waveIndex": 0, "enemies": [],
		"sp": float(B().startSp), "active": 0, "actionCount": 0, "autoEnemies": opts.get("autoEnemies") != false,
		"time": 0.0, "current": null, "activeEnemy": null, "phase": "player", "result": null, "log": [],
		"summons": [], "summonSeq": 0, "events": [], "endless": null, "orb": null, "queuedHits": null, "actionHits": null,
		"actingUnit": null, "started": false, "dealtBy": {}, "orbCredit": {},
		# what the score reads (FQAuto.battle_score): lowest party HP share, allies down, telegraphed heavy hits, enemy exposed windows, SP
		"track": { "low": 1.0, "falls": 0.0, "threats": {}, "windows": [], "spGained": 0.0, "spWasted": 0.0 },
	}
	for a in allies:
		a.squad = allies
	if opts.get("relic"):
		apply_relic(state, opts.relic)
	if opts.get("setup") is Callable:
		opts.setup.call(state)
	for a in allies:
		if a.get("stack"):
			emit(state, { "type": "charge", "targetId": a.id, "name": a.stack.name, "count": a.stack.count, "max": a.stack.max, "silent": true })
	spawn_wave(state)
	next_turn(state)
	run_auto_enemies(state)
	return state


static func spawn_wave(state: Dictionary) -> void:
	var ids: Array = state.encounter.waves[state.waveIndex]
	var scale = state.encounter.get("scale")
	if state.encounter.get("waveScale") and at(state.encounter.waveScale, state.waveIndex):   # per-wave scales (a Chaos boost on the orb's wave only)
		scale = state.encounter.waveScale[state.waveIndex]
	var list = []
	for i in ids.size():
		list.append(create_enemy(ids[i], i, state.waveIndex, scale))
	state.enemies = list
	log_line(state, "Wave %d: %s" % [state.waveIndex + 1, ", ".join(list.map(func(e): return e.name))])
	emit(state, { "type": "wave", "index": state.waveIndex })
	if not state.encounter.get("ambush"):
		hold_enemies(state)
	plan_intents(state)
	run_hooks(state, "waveStart", [])
	if state.encounter.get("orb"):
		setup_orb(state)


## Enemies never open a fight (or a new wave): each one's first turn comes after every living ally's next turn.
static func hold_enemies(state: Dictionary) -> void:
	var ahead = 0.0
	for a in living(state.allies):
		ahead = max(ahead, eta(a))
	for e in state.enemies:
		e.dist = max(e.dist, ahead * spd(e))


# ---------------------------------------------------------------- relics (relics.js)

static func apply_relic(state: Dictionary, relic_id: String) -> void:
	var r = FQData.relics.get(relic_id)
	if r == null:
		return
	for ally in state.allies:
		for e in r.get("effects", []):
			apply_effect(state, ally, ally, FQU.merged(e, { "duration": INF }))
		if r.get("startEnergy"):
			ally.energy = min(ult_cost(ally), ally.energy + FQU.round_js(ult_cost(ally) * r.startEnergy / 100.0))
	if r.get("startSp"):
		state.sp = max(0.0, min(max_sp(state), state.sp + r.startSp))
	log_line(state, "Relic: %s" % r.name)


# ---------------------------------------------------------------- abilities of the active character

## [{ key, ability }]: basic, move0.., ultimate. unit.basicSwap: a one-time replacement for the basic attack (Gauntlet).
static func ability_list(unit: Dictionary) -> Array:
	var out = [{ "key": "basic", "ability": unit.basicSwap if unit.get("basicSwap") else unit.kit.basic }]
	for i in unit.kit.moves.size():
		out.append({ "key": "move%d" % i, "ability": unit.kit.moves[i] })
	out.append({ "key": "ultimate", "ability": unit.kit.ultimate })
	return out


static func get_actions(state: Dictionary) -> Array:
	if state.phase != "player":
		return []
	var unit: Dictionary = state.allies[state.active]
	var out = []
	for entry in ability_list(unit):
		var key: String = entry.key
		var ability: Dictionary = entry.ability
		var reason = null
		if key == "ultimate" and ability.get("pyre"):
			if unit.energy < float(g(ability, "minEnergy", ult_cost(unit))):
				reason = "Not enough Pyre"
		elif key == "ultimate" and unit.energy < ult_cost(unit):
			reason = "Energy not full"
		elif ability_cost(unit, ability) > state.sp:
			reason = "Not enough skill points"
		elif ability.get("byRats") and summons_of(state, unit).is_empty():
			reason = "Needs a rat on the field"
		elif ability.get("effects", []).any(func(e): return e.type == "releaseCharge") and not (unit.get("stack") and unit.stack.count > 0):
			reason = "No %s left" % (unit.stack.name if unit.get("stack") else "stacks")
		elif ability.get("perStack") and valid_targets(state, unit, ability).is_empty():
			reason = "No enemy has any " + FQData.STACK_TYPES[ability.perStack.id].name.to_lower()
		out.append({ "key": key, "ability": ability, "cost": ability_cost(unit, ability), "usable": reason == null, "reason": reason })
	return out


## Saffra's Ashfall as it would be cast now: +perEnergy% per [Pyre] (all of it is spent), Split below a full bar, Full at a full bar.
static func pyre_ability(unit: Dictionary, ability: Dictionary) -> Dictionary:
	var full: bool = unit.energy >= ult_cost(unit)
	return FQU.merged(ability, { "power": ability.fullPower if full and ability.get("fullPower") else ability.power + float(g(ability, "perEnergy", 0.0)) * unit.energy,
		"pyreSpent": unit.energy, "aoe": null if full else ability.get("aoe") })


static func act(state: Dictionary, key: String, target_id = null) -> void:
	assert(state.phase == "player", "Not the player phase")
	var unit: Dictionary = state.allies[state.active]
	var entry = null
	for a in get_actions(state):
		if a.key == key:
			entry = a
	assert(entry != null, "Unknown ability %s" % key)
	assert(entry.usable, str(entry.reason))
	var targets = resolve_targets(state, unit, entry.ability, target_id)
	assert(not targets.is_empty(), "No valid target")

	state.actingUnit = unit
	if not has_effect(unit, "freeAction"):
		state.actionCount += 1
	var cost: float = FQEndless.cost_hook(state, unit, key, entry) if state.endless else ability_cost(unit, entry.ability)
	var sp_raw: float = state.sp - cost + float(g(entry.ability, "spGain", 0.0))
	if state.endless and sp_raw > max_sp(state):
		var per: float = FQEndless.tweak(state, unit, "spOverflow", 0.0)
		if per:
			gain_energy(unit, per * (sp_raw - max_sp(state)))
			FQEndless.flash(state, "overflow", "+%s energy" % FQU.n(per * (sp_raw - max_sp(state))))
	if g(entry.ability, "spGain"):   # SP a basic attack could not bank
		state.track.spGained += entry.ability.spGain
		state.track.spWasted += max(0.0, min(entry.ability.spGain, sp_raw - max_sp(state)))
	state.sp = min(sp_raw, max_sp(state))
	var ability: Dictionary = entry.ability
	if key == "ultimate" and ability.get("pyre"):
		ability = pyre_ability(unit, ability)
	if key == "ultimate":
		unit.energy = 0.0
	else:
		gain_energy(unit, energy_gain(key, entry.ability))

	if entry.ability.get("hpCost"):
		pay_hp(state, unit, entry.ability.hpCost)
	if state.endless and key.begins_with("move"):
		var pact: float = FQEndless.tweak(state, unit, "skillHpCost", 0.0)
		if pact:
			pay_hp(state, unit, pact)
	state.actionHits = []
	if state.endless:
		if not state.endless.has("used"):
			state.endless.used = {}
		var k = "%s:%s" % [unit.name, entry.ability.name]
		state.endless.used[k] = float(g(state.endless.used, k, 0.0)) + 1.0
	use_ability(state, unit, ability, targets)
	if ability.get("pyreSpent") != null and ability.pyreSpent >= ult_cost(unit):
		var back: float = FQEndless.tweak(state, unit, "pyreRefund", 0.0) if state.endless else 0.0
		if back:
			gain_pyre(state, unit, FQU.round_js(ability.pyreSpent * back))
	var hits = FQU.uniq(state.actionHits)
	state.actionHits = null
	for w in state.track.windows:   # an exposed window: did this action go for it?
		if w.open:
			w.acts += 1.0
			if hits.any(func(h): return h.id == w.id):
				w.hits += 1.0
	run_hooks(state, "allyActionEnd", [unit, entry.ability, hits])
	if entry.ability.get("costCycle"):
		if not unit.get("casts"):
			unit.casts = {}
		unit.casts[entry.ability.name] = float(g(unit.casts, entry.ability.name, 0.0)) + 1.0
	elif unit.get("casts") != null:
		unit.casts = {}
	tick_effects(state, unit)
	unit.dist = float(B().turnDistance)
	if unit.get("keepDist") != null:
		unit.dist = unit.keepDist
		unit.erase("keepDist")
	if unit.get("extraTurnPending"):
		unit.erase("extraTurnPending")
		unit.keepDist = float(B().turnDistance)
		unit.dist = 0.0
	state.actingUnit = null
	unit.onMovedTurn = false
	if unit.get("advancePending"):
		unit.advancePending = false
		advance_before_enemy(state, unit)
	after_action(state)
	run_auto_enemies(state)


# ---------------------------------------------------------------- targets

static func is_hidden(u: Dictionary) -> bool:
	return has_effect(u, "burrowed")


static func reachable(list: Array) -> Array:
	return list.filter(func(u): return u.alive and not is_hidden(u))


static func targetable_enemies(state: Dictionary) -> Array:
	return reachable(state.enemies)


static func side_of(state: Dictionary, unit: Dictionary) -> Array:
	return state.allies if unit.side == "ally" else state.enemies


static func opposing_side(state: Dictionary, unit: Dictionary) -> Array:
	return state.enemies if unit.side == "ally" else state.allies


static func valid_targets(state: Dictionary, caster: Dictionary, ability: Dictionary) -> Array:
	var pool: Array = reachable(state.enemies) if ability.get("target") == "enemy" else living(state.allies) if ability.get("target") == "ally" else []
	if ability.get("effects", []).any(func(e): return (e.type == "cover" and not g(e, "all")) or e.type == "batonPass" or (e.type == "buff" and g(e, "othersOnly"))):
		pool = FQU.without(pool, caster)
	if ability.get("perStack"):
		return pool.filter(func(u): return stacks_of(u, ability.perStack.id) > 0)
	return pool


static func resolve_targets(state: Dictionary, caster: Dictionary, ability: Dictionary, target_id) -> Array:
	match ability.target:
		"self":
			return [caster]
		"allEnemies":
			return reachable(state.enemies) if caster.side == "ally" else living(state.allies)
		"allAllies":
			return living(side_of(state, caster))
		"ally", "enemy":
			return valid_targets(state, caster, ability).filter(func(u): return u.id == target_id)
	assert(false, "Bad target type %s" % ability.target)
	return []


static func at(arr: Array, i: int):
	return arr[i] if i >= 0 and i < arr.size() else null


# ---------------------------------------------------------------- summons

static func summons_of(state: Dictionary, owner: Dictionary) -> Array:
	return state.summons.filter(func(s): return s.alive and s.ownerId == owner.id)


## effect: { type:"summon", name, count | fill, max, hp, def, mdef }. Beyond `max` the oldest summon is replaced.
static func add_summons(state: Dictionary, owner: Dictionary, host: Dictionary, effect: Dictionary) -> void:
	var count: float = max(0.0, effect.max - summons_of(state, owner).size()) if g(effect, "fill") else effect.count
	for i in int(count):
		var mine = summons_of(state, owner)
		if mine.size() >= effect.max:
			kill_summon(state, mine[0], "replaced")
		var s = { "id": "summon%d" % state.summonSeq, "side": "ally", "isSummon": true, "name": g(effect, "name", "Rat"),
			"ownerId": owner.id, "hostId": host.id, "element": owner.element,
			"stats": { "hp": effect.hp, "atk": 0.0, "matk": 0.0, "def": float(g(effect, "def", 0.0)), "mdef": float(g(effect, "mdef", 0.0)) },
			"hp": float(effect.hp), "maxHp": float(effect.hp), "alive": true, "energy": 0.0, "effects": [] }
		state.summonSeq += 1
		state.summons.append(s)
		log_line(state, "  %s appears on %s" % [s.name, host.name])
		emit(state, { "type": "summon", "id": s.id, "name": s.name, "hostId": host.id, "ownerId": owner.id, "hp": s.hp, "maxHp": s.maxHp })


static func find_unit(list: Array, id):
	for u in list:
		if u.id == id:
			return u
	return null


## cause: "enemy" (killed in battle), "replaced" (pushed out by a newer one), "host" (the host was knocked out).
static func kill_summon(state: Dictionary, s: Dictionary, cause: String) -> void:
	if not s.alive:
		return
	s.alive = false
	log_line(state, "  %s is gone" % s.name)
	emit(state, { "type": "summonDown", "id": s.id, "hostId": s.hostId, "cause": cause })
	var owner = find_unit(state.allies, s.ownerId)
	var px = passive_of(owner).get("ratExplosion") if owner != null and owner.alive and passive_of(owner) != null else null
	if not px:
		return
	var foes = reachable(state.enemies)
	if not foes.is_empty():
		var foe = foes[int(floor(state.rng.next() * foes.size()))]
		deal_damage(state, owner, { "damageType": "magic", "power": px.power, "target": "enemy" }, foe, { "fromId": s.id })
	gain_energy(owner, px.energy)
	if cause == "enemy":
		var host = find_unit(state.allies, s.hostId)
		if host != null and host.alive:
			deal_damage(state, owner, { "damageType": "magic", "power": px.hostPower, "target": "enemy" }, host, { "fromId": s.id, "nonLethal": true })


## Each living summon of `owner` hits `primary` (or whatever is left). strike: { power, target, aoe?, adjacentPower? }
static func summon_strikes(state: Dictionary, owner: Dictionary, strike: Dictionary, primary):
	var boost: float = max(0.0, 1.0 + effect_sum(owner, "summonBoost"))
	for s in summons_of(state, owner):
		var foes = reachable(state.enemies)
		if foes.is_empty():
			break
		if primary == null or not primary.alive or is_hidden(primary):
			primary = foes[int(floor(state.rng.next() * foes.size()))]
		var targets: Array = foes if strike.get("target") == "allEnemies" else [primary]
		emit(state, { "type": "summonAct", "id": s.id, "hostId": s.hostId, "targetId": primary.id })
		var ability = { "damageType": "magic", "power": strike.power, "element": strike.get("element"), "target": strike.get("target"),
			"aoe": strike.get("aoe"), "adjacentPower": strike.get("adjacentPower") }
		for hit in expand_hits(state, owner, ability, targets):
			deal_damage(state, owner, ability, hit.unit, { "mult": hit.mult * boost, "fromId": s.id })
	return primary


# ---------------------------------------------------------------- stacks (FQData.STACK_TYPES)

static func stacks_of(unit: Dictionary, id) -> float:
	for x in unit.effects:
		if x.type == "stacks" and x.id == id:
			return x.count
	return 0.0


static func volley_max(state: Dictionary, caster: Dictionary, ability: Dictionary) -> float:
	return FQEndless.tweak(state, caster, "volleyMax", ability.volley.max) if state.endless else ability.volley.max


static func stack_max(state: Dictionary, id: String) -> float:
	var mx: float = FQData.STACK_TYPES[id].max
	return FQEndless.tweak(state, null, "stackMax:%s" % id, mx) if state.endless else mx


## Add stacks (up to the type's max). A new stack debuff takes a unique slot. Returns how many were added.
static func add_stacks(state: Dictionary, target: Dictionary, id: String, n: float, owner_id) -> float:
	var def: Dictionary = FQData.STACK_TYPES[id]
	var mx = stack_max(state, id)
	if not target.alive or n <= 0:
		return 0.0
	var e = null
	for x in target.effects:
		if x.type == "stacks" and x.id == id:
			e = x
			break
	if e == null:
		if not make_room(state, target, def.good, true):
			no_room(state, target, def.name, def.good)
			return 0.0
		e = { "type": "stacks", "id": id, "count": 0.0, "max": mx, "ownerId": owner_id, "turns": INF, "buffKey": "stacks:%s" % id, "core": true,
			"name": def.name, "good": def.good, "icon": def.get("icon"), "description": str(def.get("description", "")).replace("{dmg}", FQU.n(def.get("damagePerStack"))) }
		target.effects.append(e)
	e.max = mx
	var added: float = min(mx, e.count + n) - e.count
	e.count += added
	e.ownerId = owner_id
	log_line(state, "  %s: %s x%s" % [target.name, def.name, FQU.n(e.count)])
	emit(state, { "type": "effect", "targetId": target.id, "label": "%s x%s" % [def.name, FQU.n(e.count)], "kind": "gain" if added else "refresh",
		"name": "%s x%s" % [def.name, FQU.n(e.count)], "good": def.good, "stackId": id, "stackCount": e.count })
	return added


## Remove all stacks of a type from a unit and return how many there were.
static func take_stacks(unit: Dictionary, id: String) -> float:
	var n = stacks_of(unit, id)
	remove_effects(unit, func(x): return x.type == "stacks" and x.id == id)
	return n


## Gauntlet: Ripple Effect's share of a single-target hit that splashes onto the target's neighbours (0 without it).
static func ripple_of(state: Dictionary, caster: Dictionary, ability: Dictionary) -> float:
	if state.endless and caster.side == "ally" and not caster.get("isSummon") and g(ability, "power") and g(ability, "damageType"):
		return FQEndless.tweak(state, caster, "ripple", 0.0)
	return 0.0


## One single-target hit that does not come from picking the ability's targets (volley shot, counter, follow-up, Riposte, Pyre Ward).
static func single_hit(state: Dictionary, caster: Dictionary, ability: Dictionary, target: Dictionary, opts := {}) -> void:
	var ripple = ripple_of(state, caster, ability)
	var hood: Array = neighbours(state, target) if ripple and target.side == "enemy" else []
	deal_damage(state, caster, ability, target, opts)
	for unit in hood:
		if unit.alive:
			deal_damage(state, caster, ability, unit, { "mult": ripple })


## Enemies standing next to `unit` in the row (living ones; a burrowed one is out of reach).
static func neighbours(state: Dictionary, unit: Dictionary) -> Array:
	var row = living(state.enemies)
	var i = FQU.index_of(row, unit)
	return [at(row, i - 1), at(row, i + 1)].filter(func(u): return u != null and not is_hidden(u))


# ---------------------------------------------------------------- cover (Knot) and Cut In (Polar)

static func cover_redirect(state: Dictionary, targets: Array, consume := false) -> Array:
	var out = []
	for t in targets:
		var e = find_effect(t, "cover") if t.has("effects") else null
		if e == null and t.has("effects"):
			e = find_effect(t, "cutIn")
		var guard = null
		if e != null:
			for a in state.allies:
				if a.id == e.get("sourceId") and a.alive:
					guard = a
					break
		var hit = guard if guard != null and not FQU.same(guard, t) else t
		if consume and not FQU.same(hit, t) and e.type == "cutIn":
			var bk = e.buffKey
			remove_effects(t, func(x): return x.buffKey == bk)
			log_line(state, "  %s cuts in for %s" % [guard.name, t.name])
			emit(state, { "type": "effect", "targetId": t.id, "label": "%s used" % e.name, "kind": "dispel", "name": e.name, "good": true })
		if not FQU.includes(out, hit):
			out.append(hit)
	return out


# ---------------------------------------------------------------- dodging (Polar)

## Returns null (no roll: this unit cannot dodge) or { dodged, taken, done: Callable }.
static func dodge_roll(state: Dictionary, caster: Dictionary, ability: Dictionary, target: Dictionary):
	if caster.side != "enemy" or target.side != "ally" or target.get("isSummon") or not target.alive or is_disabled(target):   # asleep or frozen: no dodging (and [Waltz] is kept)
		return null
	var p = passive_of(target)
	var own = FQPassives.handler(p.get("hook")) if p != null and p.get("hook") else null
	var chance = 0.0
	for e in target.effects:
		if e.type == "dodge":
			chance = max(chance, float(g(e, "value", 0.0)))
	var sure = false
	var taken = 1.0
	if own != null and own.has("dodgeChance"):
		var r: Dictionary = own.dodgeChance.call(state, target, ability, p)
		chance = max(chance, float(g(r, "chance", 0.0)))
		sure = FQU.truthy(r.get("sure"))
		taken = r.taken if r.get("taken") != null else 1.0
	var saver = find_effect(target, "sureDodge")
	if chance <= 0 and not sure and saver == null:
		return null
	var dodged: bool = sure or (chance > 0 and state.rng.next() * 100.0 < chance)
	if not dodged and saver != null:
		dodged = true
		var bk = saver.buffKey
		remove_effects(target, func(e): return e.buffKey == bk)
		emit(state, { "type": "effect", "targetId": target.id, "label": "%s used" % saver.name, "kind": "dispel", "name": saver.name, "good": true })
	var was = dodged
	var done = func():
		if own != null and own.has("dodgeResult"):
			own.dodgeResult.call(state, target, caster, was, p)
	if dodged:
		log_line(state, "  %s dodges!" % target.name)
		emit(state, { "type": "dodge", "targetId": target.id, "attackerId": caster.id })
		done.call()
		if state.queuedHits != null:
			state.queuedHits.append([target, caster, 0.0, "unitDodge"])
		else:
			run_hooks(state, "unitDodge", [target, caster, 0.0])
	return { "dodged": dodged, "taken": taken, "done": done }


## Cover redirects single-target hits (never area attacks). One cover per protector (a new one replaces the old).
static func apply_cover(state: Dictionary, caster: Dictionary, target: Dictionary, effect: Dictionary) -> void:
	if not target.alive or FQU.same(target, caster):
		return
	var cid = caster.id
	if not g(effect, "all"):
		for a in state.allies:
			remove_effects(a, func(e): return e.type == "cover" and e.get("sourceId") == cid)
	remove_effects(target, func(e): return e.type == "cover" and e.get("sourceId") == cid)
	if not make_room(state, target, true, true):
		no_room(state, target, FQData.COVER.name, true)
		return
	target.effects.append({ "type": "cover", "turns": effect.get("duration"), "buffKey": "cover:%s" % caster.id, "core": true, "name": FQData.COVER.name, "good": true, "icon": "guard",
		"sourceId": caster.id, "tickOn": "source", "skipTick": true, "description": "Single-target attacks hit %s instead (not area attacks)" % caster.name })
	log_line(state, "  %s: %s by %s" % [target.name, FQData.COVER.name, caster.name])
	emit(state, { "type": "effect", "targetId": target.id, "label": FQData.COVER.name, "kind": "gain", "name": FQData.COVER.name, "good": true })


## An ability that costs HP (`hpCost`: a share of the CURRENT HP, so it can never defeat its user).
static func pay_hp(state: Dictionary, unit: Dictionary, share: float) -> void:
	var cost: float = min(unit.hp - 1, floor(unit.hp * share))
	if cost <= 0:
		return
	unit.hp -= cost
	log_line(state, "  %s pays %s HP" % [unit.name, FQU.n(cost)])
	emit(state, { "type": "hpCost", "targetId": unit.id, "amount": cost, "hpAfter": unit.hp })
	if unit.side == "ally" and not unit.get("isSummon"):
		run_hooks(state, "allyHpLost", [unit, cost])


# ---------------------------------------------------------------- passive hooks (see FQPassives)

static func run_hooks(state: Dictionary, name: String, args: Array) -> void:
	for owner in living(state.allies):
		var p = passive_of(owner)
		var handler = FQPassives.handler(p.get("hook")) if p != null and p.get("hook") else null
		if handler == null or not handler.has(name):
			continue
		if REACTIONS.has(name) and is_disabled(owner) and not (name == "allyActionEnd" and FQU.same(args[0], owner)) and not handler.get("sleepless", []).has(name):
			continue
		handler[name].callv([state, owner] + args + [p])
	if state.endless:
		FQEndless.item_hooks(state, name, args)


# ---------------------------------------------------------------- using abilities

## Turn chosen targets into [{ unit, mult }]: AoE rules decide how much of the damage each one takes.
static func expand_hits(state: Dictionary, caster: Dictionary, ability: Dictionary, targets: Array) -> Array:
	if ability.get("aoe") == "split":
		return targets.map(func(u): return { "unit": u, "mult": 1.0 / targets.size() })
	if ability.get("aoe") == "blast" and targets.size() == 1 and g(ability, "power"):
		var row = living(opposing_side(state, caster))
		var i = FQU.index_of(row, targets[0])
		var adj: float = ability.adjacentPower if ability.get("adjacentPower") != null else ability.power * B().blastAdjacent
		var share: float = adj / ability.power
		var out = [{ "unit": targets[0], "mult": 1.0 }]
		for u in [at(row, i - 1), at(row, i + 1)]:
			if u != null and not is_hidden(u):
				out.append({ "unit": u, "mult": share })
		return out
	var ripple = ripple_of(state, caster, ability) if not g(ability, "aoe") and ability.get("target") == "enemy" and targets.size() == 1 else 0.0
	if ripple:
		var out = [{ "unit": targets[0], "mult": 1.0 }]
		for u in neighbours(state, targets[0]):
			out.append({ "unit": u, "mult": ripple })
		return out
	return targets.map(func(u): return { "unit": u, "mult": 1.0 })


## Visual effect for area attacks: the UI plays a wave (split), a circle explosion (blast) or a bigger burst (full).
static func emit_aoe_fx(state: Dictionary, caster: Dictionary, ability: Dictionary, targets: Array, hits: Array) -> void:
	var kind = "split" if ability.get("aoe") == "split" else "blast" if ability.get("aoe") == "blast" \
		else "full" if (ability.get("target") == "allEnemies" or ability.get("target") == "allAllies") and targets.size() > 1 else null
	if kind == null:
		return
	var ev = { "type": "fx", "kind": kind, "element": ability_element(caster, ability), "primaryId": targets[0].id, "style": ability.get("vfx"),
		"ids": FQU.uniq_values(hits.map(func(h): return h.unit.id)) }
	if g(ability, "stacks"):
		ev.count = ability.stacks
	emit(state, ev)


static func use_ability(state: Dictionary, caster: Dictionary, ability: Dictionary, targets: Array) -> void:
	if caster.side == "enemy" and state.queuedHits == null:   # run the action, then the reactions to it
		state.queuedHits = []
		use_ability_now(state, caster, ability, targets)
		var q: Array = state.queuedHits
		state.queuedHits = null
		for item in q:
			var hook = item[3] if item.size() > 3 else null
			if hook == "wake":
				wake(state, item[0])
			elif item[1].alive:
				run_hooks(state, hook if hook else "unitHit", [item[0], item[1], item[2]])
		return
	use_ability_now(state, caster, ability, targets)


static func use_ability_now(state: Dictionary, caster: Dictionary, ability: Dictionary, targets: Array) -> void:
	log_line(state, "%s uses %s" % [caster.name, ability.get("name")])
	var kit = caster.get("kit")
	var ev = { "type": "act", "casterId": caster.id, "name": ability.get("name"), "cost": ability_cost(caster, ability), "spGain": float(g(ability, "spGain", 0.0)),
		"dtype": ability.get("damageType"), "vfx": ability.get("vfx"), "element": ability_element(caster, ability),
		"ult": kit != null and FQU.same(kit.ultimate, ability), "skill": kit != null and kit.moves.any(func(m): return m.name == ability.get("name")) }
	if g(ability, "approach"):
		ev.approach = ability.approach
	if g(ability, "vfxOpt"):
		ev.vfxOpt = ability.vfxOpt
	if g(ability, "stackBonus") and targets.size() > 0:
		ev.stacks = stacks_of(targets[0], ability.stackBonus.id)
	if ability.get("pyreSpent") != null:
		ev.stacks = ability.pyreSpent
	if g(ability, "volley"):
		ev.volley = min(volley_max(state, caster, ability), ability.volley.base + ability.volley.per * (caster.stack.count if caster.get("stack") else 0.0))
	if g(ability, "bonusVs") and targets.size() > 0:
		ev.stacks = 1.0 if has_effect(targets[0], ability.bonusVs.effect) else 0.0
	emit(state, ev)
	var host: Dictionary = targets[0] if targets.size() > 0 else caster
	var fx: Array = ability.get("effects", []) if ability.get("effects") != null else []
	for effect in fx:
		if g(effect, "before") and effect.get("to") == "self":
			apply_effect(state, caster, caster, effect)
	for effect in fx:
		if effect.type == "summon":
			add_summons(state, caster, host, effect)

	var effect_targets = targets
	var last = targets[targets.size() - 1] if targets.size() > 0 else null
	var dodged = []
	if g(ability, "volley"):
		var v: Dictionary = ability.volley
		var n: float = min(volley_max(state, caster, ability), v.base + v.per * (caster.stack.count if caster.get("stack") else 0.0))
		for i in int(n):
			var foes = reachable(opposing_side(state, caster))
			if foes.is_empty():
				break
			single_hit(state, caster, ability, foes[int(floor(state.rng.next() * foes.size()))], {})
	elif g(ability, "byRats"):
		last = summon_strikes(state, caster, ability, targets[0] if targets.size() > 0 else null)
	else:
		if g(ability, "perStack"):
			for unit in targets:
				var n = stacks_of(unit, ability.perStack.id)
				if n and g(ability, "damageType"):
					deal_damage(state, caster, FQU.merged(ability, { "power": ability.perStack.power * n }), unit, {})
		else:
			var hits = expand_hits(state, caster, ability, targets)
			if ability.get("aoe") == "blast":
				effect_targets = hits.map(func(h): return h.unit)
			var damaging: bool = FQU.truthy(ability.get("damageType")) and (FQU.truthy(ability.get("power")) or FQU.truthy(ability.get("maxHpShare")))
			if damaging:
				emit_aoe_fx(state, caster, ability, targets, hits)
			var splash: float = FQEndless.tweak(state, caster, "stackHitSplash", 0.0) if g(ability, "stackBonus") and state.endless and caster.side == "ally" else 0.0
			var splash_dread: float = stacks_of(targets[0], ability.stackBonus.id) if splash and targets.size() > 0 else 0.0
			for h in hits:
				if not damaging:
					continue
				var unit: Dictionary = h.unit
				var t: Dictionary = cover_redirect(state, [unit])[0] if caster.side == "enemy" and ability.get("target") != "allEnemies" else unit
				if not FQU.same(t, unit) and state.orb:
					orb_deny(state, t)
				var roll = dodge_roll(state, caster, ability, t)
				if roll != null and roll.dodged:
					dodged.append(t)
					if state.orb:
						orb_deny(state, t)
					continue
				deal_damage(state, caster, ability, t, { "mult": h.mult * (roll.taken if roll != null else 1.0) })
				if roll != null:
					roll.done.call()
			if splash and targets.size() > 0:
				for nx in neighbours(state, targets[0]):
					deal_damage(state, caster, FQU.merged(ability, { "power": ability.power + ability.stackBonus.power * splash_dread, "stackBonus": null }), nx, { "mult": splash })
		if g(ability, "ratFollow") and not reachable(state.enemies).is_empty():
			summon_strikes(state, caster, { "power": ability.ratFollow, "target": "enemy" }, targets[0] if targets.size() > 0 else null)
	if caster.side == "enemy" and ability.get("target") != "allEnemies":
		effect_targets = FQU.uniq(effect_targets.map(func(u): return cover_redirect(state, [u])[0]))
	if not dodged.is_empty():
		effect_targets = effect_targets.filter(func(u): return not FQU.includes(dodged, u))
	for target in effect_targets:
		for effect in fx:
			var to = effect.get("to")
			if effect.type == "summon" or to == "self" or to == "allies" or to == "boss" or to == "lowestAlly":
				continue
			if to == "target" and not FQU.same(target, targets[0]):
				continue
			apply_effect(state, caster, target, effect)
	for effect in fx:
		if effect.get("to") == "self" and effect.type != "summon" and not g(effect, "before"):
			apply_effect(state, caster, caster, effect)
	for effect in fx:
		if effect.get("to") == "allies":
			for ally in living(side_of(state, caster)):
				apply_effect(state, caster, ally, effect)
	for effect in fx:
		if effect.get("to") == "lowestAlly":
			var pick = at(FQU.sorted(living(side_of(state, caster)), func(a, b): return a.hp / a.maxHp - b.hp / b.maxHp), 0)
			if pick != null:
				apply_effect(state, caster, pick, effect)
	for effect in fx:
		if effect.get("to") == "boss":
			var boss = caster
			for u in living(side_of(state, caster)):
				if u.get("boss"):
					boss = u
					break
			apply_effect(state, caster, boss, effect)
	if g(ability, "detonate"):
		emit(state, { "type": "pause", "ms": 600 })
		for unit in reachable(opposing_side(state, caster)):
			if stacks_of(unit, ability.detonate) and ability.detonate == "rats":
				FQPassives.rats_detonate(state, caster, unit, ability.get("name"))


## Support credit for the end-of-fight scoreboard: how much more this hit does because of each OTHER ally's effects.
static func support_boost(state: Dictionary, caster: Dictionary, ability: Dictionary, target: Dictionary, base: float, mult: float):
	var self_id = caster.ownerId if caster.get("isSummon") else caster.id
	var ally_ids: Array = state.allies.map(func(a): return a.id)
	var credit = func(e): return FQU.truthy(e.get("sourceId")) and e.sourceId != self_id and ally_ids.has(e.sourceId)
	var srcs = []
	for e in caster.effects:
		if e.good and credit.call(e) and not srcs.has(e.sourceId):
			srcs.append(e.sourceId)
	for e in target.effects:
		if not e.good and credit.call(e) and not srcs.has(e.sourceId):
			srcs.append(e.sourceId)
	if srcs.is_empty():
		return null
	var out = {}
	for id in srcs:
		var ce: Array = caster.effects
		var te: Array = target.effects
		caster.effects = ce.filter(func(e): return not (e.good and e.get("sourceId") == id))
		target.effects = te.filter(func(e): return not (not e.good and e.get("sourceId") == id))
		var without: float = calc_damage(caster, ability, target).amount
		caster.effects = ce
		target.effects = te
		var extra = FQU.round_js((base - without) * mult)
		if extra > 0:
			out[id] = extra
	return out if out.size() > 0 else null


## Boss signatures that react to the party's hits (docs/BATTLE_DESIGN.md, "Boss identities"):
##   Mirage Veil (`reflect` part): a single-target hit sends a share back at the attacker (never lethal, no reactions);
##     an area hit breaks the Veil.
##   Quench (def.quench { elements, stack }): a hit of those elements takes one stack off it, once per action.
static func boss_signatures(state: Dictionary, caster: Dictionary, ability: Dictionary, target: Dictionary, remaining: float, element, opts: Dictionary) -> void:
	if opts.get("reflected") or opts.get("dot"):
		return
	var area: bool = ability.get("target") == "allEnemies" or FQU.truthy(ability.get("aoe"))
	var veil = effect_sum(target, "reflect")
	if veil > 0 and area:
		var name = g(find_effect(target, "reflect"), "name", "Mirage Veil")
		remove_effects(target, func(e): return e.type == "reflect")
		log_line(state, "  %s's %s breaks" % [target.name, name])
		emit(state, { "type": "effect", "targetId": target.id, "label": "%s breaks" % name, "kind": "dispel", "name": name, "good": true })
	elif veil > 0 and remaining > 0 and caster.alive and not caster.get("isSummon"):
		deal_damage(state, target, { "name": "Mirage", "damageType": "magic", "element": "None", "target": "enemy" }, caster, { "fixed": FQU.round_js(remaining * veil), "reflected": true, "nonLethal": true })
	var q = enemy_def(target).get("quench")
	if q and q.elements.has(element) and target.get("_quenchedAt") != state.actionCount and stacks_of(target, q.stack) > 0:
		target._quenchedAt = state.actionCount
		for x in target.effects:
			if x.type == "stacks" and x.id == q.stack:
				if x.count <= 1:
					take_stacks(target, q.stack)
				else:
					x.count -= 1
				break
		log_line(state, "  %s is quenched: %s x%s" % [target.name, FQData.STACK_TYPES[q.stack].name, FQU.n(stacks_of(target, q.stack))])
		emit(state, { "type": "stacks", "targetId": target.id, "stackId": q.stack, "stackCount": stacks_of(target, q.stack), "consumed": 1.0 })


static func enemy_def(unit: Dictionary) -> Dictionary:
	return FQData.enemies.get(unit.get("defId"), {})


## Damage multipliers of enemy signature moves, on top of calc_damage. Damage warnings use it too (expected_hit).
##   shatter 1                  Rime Shatter: that much more to a Frozen target
##   exploits { buff, value }   more to a target carrying that named buff (the Chilled, the Spotted)
##   feedsOnBuffs 0.25          Nine-Tail Blaze: more per generic buff the target carries
##   choir 0.2                  Void Nova: more per other enemy standing
static func signature_mult(state: Dictionary, caster: Dictionary, ability: Dictionary, target: Dictionary) -> float:
	var m = 1.0
	var x = ability.get("exploits")
	if g(ability, "shatter") and is_frozen(target):   # Frozen and Chilled do not add up
		m *= 1.0 + ability.shatter
	elif x and target.effects.any(func(e): return e.buffKey == x.buff):
		m *= 1.0 + x.value
	if g(ability, "feedsOnBuffs") and target.side == "ally":
		m *= 1.0 + ability.feedsOnBuffs * buff_list(target).filter(func(b): return b.good and not b.get("core")).size()
	if g(ability, "choir"):
		m *= 1.0 + ability.choir * FQU.without(living(side_of(state, caster)), caster).size()
	return m


## calc_damage with the enemy's signature multipliers: what a hit would really do now (before Shields).
static func expected_hit(state: Dictionary, caster: Dictionary, ability: Dictionary, target: Dictionary) -> Dictionary:
	var d = calc_damage(caster, ability, target)
	var m = signature_mult(state, caster, ability, target)
	if m != 1.0:
		d.amount = max(1.0, FQU.round_js(d.amount * m))
	return d


## opts: reflected (Mirage Veil: no reactions), mult (share of the damage), nonLethal (leave 1 HP), fromId (the summon that dealt it), fixed (a set amount), dot
static func deal_damage(state: Dictionary, caster: Dictionary, ability: Dictionary, target: Dictionary, opts := {}) -> void:
	var r: Dictionary = { "amount": float(opts.fixed), "weak": false, "element": g(ability, "element", "None") } if opts.get("fixed") != null else calc_damage(caster, ability, target)
	var amount: float = r.amount
	var weak: bool = r.weak
	var element = r.element
	var mult: float = opts.mult if opts.get("mult") != null else 1.0
	if target.get("isSummon") and caster.side == "enemy" and ability.get("target") == "allEnemies":
		mult *= B().summonAoeTaken
	var shatters: bool = FQU.truthy(ability.get("shatter")) and is_frozen(target)   # Rime Shatter: more damage to a Frozen target, and the ice breaks
	mult *= signature_mult(state, caster, ability, target)
	var boost = support_boost(state, caster, ability, target, amount, mult) if caster.side == "ally" and target.side == "enemy" else null
	if mult != 1.0:
		amount = max(1.0, FQU.round_js(amount * mult))
	var remaining = amount
	var shielded = null
	var had_shield = false
	for e in target.effects:
		if e.type == "shield" and e.value > 0:
			had_shield = true
	for e in target.effects:
		if e.type != "shield" or g(ability, "pierce"):   # pierce: goes straight through Shields
			continue
		var soaked: float = min(e.value, remaining)
		if soaked > 0 and g(e, "sourceId"):
			if shielded == null:
				shielded = {}
			shielded[e.sourceId] = float(shielded.get(e.sourceId, 0.0)) + soaked
		e.value -= soaked
		remaining -= soaked
	remove_effects(target, func(e): return e.type == "shield" and e.value <= 0)
	if target.side == "ally" and not target.get("isSummon") and caster.side == "enemy" and not opts.get("reflected"):
		run_hooks(state, "allyHit", [target, caster, remaining, had_shield])
	if opts.get("nonLethal"):
		remaining = min(remaining, max(0.0, target.hp - 1))
	var hp_before: float = target.hp
	target.hp = max(0.0, target.hp - remaining)
	var soaked_total = amount - remaining
	if remaining > 0 or not soaked_total:
		log_line(state, "  %s takes %s %s damage%s%s" % [target.name, FQU.n(remaining), element, " (weakness!)" if weak else "",
			(" (shield absorbs %s)" % FQU.n(soaked_total)) if soaked_total else ""])
	else:
		log_line(state, "  %s's shield absorbs %s %s damage" % [target.name, FQU.n(soaked_total), element])
	if state.endless and caster.side == "ally" and not caster.get("isSummon"):
		if not state.endless.has("bigHit"):
			state.endless.bigHit = {}
		if remaining > float(g(state.endless.bigHit, caster.name, 0.0)):
			state.endless.bigHit[caster.name] = remaining
	var ev = { "type": "damage", "targetId": target.id, "amount": remaining, "weak": weak, "element": element, "dtype": ability.get("damageType"), "vfx": ability.get("vfx"),
		"hpAfter": target.hp, "shieldAfter": shield_total(target), "fromId": opts.get("fromId"), "by": caster.ownerId if caster.get("isSummon") else caster.id }
	if boost != null:
		ev.boost = boost
	if shielded != null:
		ev.shielded = shielded
	if g(ability, "stackBonus"):
		ev.stacks = stacks_of(target, ability.stackBonus.id)
	emit(state, ev)
	if target.side == "ally" and not target.get("isSummon"):
		gain_energy(target, B().energyOnHit)
	if target.side == "ally" and not target.get("isSummon") and hp_before > target.hp:
		run_hooks(state, "allyHpLost", [target, hp_before - target.hp])
	if caster.side == "ally":
		run_hooks(state, "damageDealt", [caster, target, remaining])
		if state.actionHits != null and target.side == "enemy" and not target.get("isSummon"):
			state.actionHits.append(target)
	if state.endless and not target.get("isSummon"):
		FQEndless.item_hooks(state, "hit", [caster, target, remaining])
	if caster.side == "ally" and target.side == "enemy" and not target.get("isSummon"):   # for enemy targeting habits: who hit it last, who dealt the most
		var by = caster.ownerId if caster.get("isSummon") else caster.id
		target.lastHitBy = by
		state.dealtBy[by] = float(state.dealtBy.get(by, 0.0)) + remaining
		add_grudge(target, by, remaining)   # the Grudge habit (Kragga): who has hurt THIS enemy most
		if enemy_def(target).get("herd"):   # the Bolt Beetle: what hurts it also angers the grudge-holder
			for u in living(state.enemies):
				if not FQU.same(u, target) and u.get("habit") == "grudge":
					add_grudge(u, by, remaining)
		boss_signatures(state, caster, ability, target, remaining, element, opts)
	if shatters and target.alive:
		remove_effects(target, func(e): return e.type == "freeze")
		log_line(state, "  %s's ice shatters" % target.name)
		emit(state, { "type": "effect", "targetId": target.id, "label": "Shattered", "kind": "dispel", "name": "Frozen", "good": false })
	if state.orb and caster.side == "ally" and target.id == state.orb.carrierId:
		orb_damage(state, ability, amount, weak, element, opts, boost)
	if state.orb and caster.side == "enemy" and target.side == "ally" and amount > 0 and remaining == 0 and not target.get("isSummon"):
		orb_deny(state, target)
	if target.hp == 0:
		if target.get("isSummon"):
			kill_summon(state, target, "enemy")
			return
		run_hooks(state, "unitDown", [target])
		target.alive = false
		if target.side == "ally":
			state.track.falls += 1.0
		state.sp = min(state.sp, max_sp(state))
		target.effects = []
		log_line(state, "  %s is down" % target.name)
		emit(state, { "type": "down", "targetId": target.id })
		var tid = target.id
		for u in state.allies + state.enemies:
			if u.effects.any(func(e): return e.type == "venom" and e.get("sourceId") == tid):
				remove_effects(u, func(e): return e.type == "venom" and e.get("sourceId") == tid)
				emit(state, { "type": "effect", "targetId": u.id, "label": "Venom fades", "kind": "dispel", "name": "Venom", "good": false })
		for u in state.allies + state.enemies:   # named effects marked `fades` end with whoever gave them (Chilled, Spotted, Vanity)
			var gone: Array = u.effects.filter(func(e): return e.get("sourceId") == tid and g(FQData.NAMED_BUFFS.get(e.buffKey), "fades"))
			if gone.is_empty():
				continue
			remove_effects(u, func(e): return FQU.includes(gone, e))
			for name in FQU.uniq_values(gone.map(func(e): return e.name)):
				var good = gone.filter(func(e): return e.name == name)[0].good
				emit(state, { "type": "effect", "targetId": u.id, "label": "%s fades" % name, "kind": "dispel", "name": name, "good": good })
		var gasp = enemy_def(target).get("lastGasp")   # the Ember Imp: its fire goes into the boss when it falls
		if gasp and target.side == "enemy":
			for u in living(state.enemies):
				if u.boss:
					add_stacks(state, u, gasp.stack, gasp.count, target.id)
		if target.side == "enemy":
			if not living(state.enemies).is_empty() and reachable(state.enemies).is_empty():
				for u in living(state.enemies):
					surface(state, u)
			for u in living(state.enemies):
				if u.intent != null and not FQU.same(u.intent.move, move_for(state, u)):
					plan_intent(state, u)
		if target.side == "ally":
			for s in summons_of(state, target):
				kill_summon(state, s, "host")
			for a in state.allies:
				remove_effects(a, func(e): return e.type == "cover" and e.get("sourceId") == tid)
			if state.endless:
				FQEndless.ally_down(state, target)
		if target.side == "enemy" and state.endless:
			FQEndless.item_hooks(state, "kill", [caster, target])
	elif target.side == "enemy" and target.get("enrage") and not target.get("enraged") and target.hp <= target.maxHp * target.enrage.at:
		enrage(state, target)
	elif target.side == "ally" and not target.get("isSummon") and caster.side == "enemy" and not opts.get("reflected"):   # a reflected hit draws no reaction
		if state.queuedHits != null:
			state.queuedHits.append([target, caster, remaining])
		else:
			run_hooks(state, "unitHit", [target, caster, remaining])
	if target.alive and not opts.get("dot") and is_asleep(target):
		if state.queuedHits != null:
			state.queuedHits.append([target, caster, 0.0, "wake"])
		else:
			wake(state, target)


static func add_grudge(enemy: Dictionary, by, amount: float) -> void:
	if not enemy.has("grudge"):
		enemy.grudge = {}
	enemy.grudge[by] = float(enemy.grudge.get(by, 0.0)) + amount


static func wake(state: Dictionary, unit: Dictionary) -> void:
	var sleep = find_effect(unit, "sleep") if unit.alive else null
	if sleep == null:
		return
	remove_effects(unit, func(e): return e.type == "sleep")
	log_line(state, "  %s wakes up" % unit.name)
	emit(state, { "type": "effect", "targetId": unit.id, "label": "Wakes up", "kind": "dispel", "name": g(sleep, "name", "Asleep"), "good": false })


## A boss with `enrage: { at, moves, effects, say }` changes at that share of its HP.
static func enrage(state: Dictionary, enemy: Dictionary) -> void:
	var E: Dictionary = enemy.enrage
	enemy.enraged = true
	enemy.moves = E.moves
	enemy.moveIndex = 0
	log_line(state, "%s is enraged!" % enemy.name)
	emit(state, { "type": "enrage", "targetId": enemy.id, "name": enemy.name, "say": g(E, "say", "%s is enraged!" % enemy.name) })
	for effect in E.get("effects", []) if E.get("effects") != null else []:
		apply_effect(state, enemy, enemy, FQU.merged(effect, { "duration": INF }))
	plan_intent(state, enemy)


static func surface(state: Dictionary, u: Dictionary) -> void:
	if not is_hidden(u):
		return
	remove_effects(u, func(e): return e.type == "burrowed")
	log_line(state, "  %s surfaces" % u.name)
	emit(state, { "type": "burrow", "targetId": u.id, "hidden": false })


# ---------------------------------------------------------------- buffs and debuffs (rules in data/buffs.js)

static func jmax(a, b) -> float:
	## JS Math.max: NaN if either is NaN (a missing duration is NaN in JS).
	if is_nan(float(a)) or is_nan(float(b)):
		return NAN
	return max(float(a), float(b))


## Make room for one more buff (or debuff). Returns false when there is none (the new one then fails).
## Unique effects (core) are never pushed out; generic ones push out the oldest generic one of their side.
static func make_room(state: Dictionary, target: Dictionary, good: bool, core := false) -> bool:
	var same = buff_list(target).filter(func(b): return b.good == good and FQU.truthy(b.get("core")) == core)
	var cap: float = B().coreSlots if core else B().maxBuffs if good else B().maxDebuffs
	if same.size() < cap:
		return true
	if core:
		return false
	var oldest: Dictionary = same[0]
	remove_effects(target, func(e): return e.buffKey == oldest.key)
	log_line(state, "  %s loses %s" % [target.name, oldest.name])
	emit(state, { "type": "effect", "targetId": target.id, "label": "%s dispelled" % oldest.name, "kind": "dispel", "name": oldest.name, "good": good, "shieldAfter": shield_total(target) })
	return true


static func no_room(state: Dictionary, target: Dictionary, name: String, good: bool) -> void:
	log_line(state, "  %s: no room for %s" % [target.name, name])
	emit(state, { "type": "effect", "targetId": target.id, "label": "No room for %s" % name, "kind": "fail", "name": name, "good": good })


## A buff a unit gives itself during its own action starts counting on its NEXT turn.
static func own_action(state: Dictionary, caster, target: Dictionary) -> bool:
	return caster != null and FQU.same(caster, target) and FQU.same(state.current, caster)


static func apply_buff(state: Dictionary, target: Dictionary, spec: Dictionary, duration, caster = null) -> void:
	duration = NAN if duration == null else float(duration)
	if spec.get("untilUsed"):
		duration = INF
	if spec.get("unique") and caster != null:
		var cid = caster.id
		var key = spec.key
		for u in state.allies + state.enemies:
			if not FQU.same(u, target) and u.effects.any(func(e): return e.buffKey == key and e.get("sourceId") == cid):
				remove_effects(u, func(e): return e.buffKey == key and e.get("sourceId") == cid)
				emit(state, { "type": "effect", "targetId": u.id, "label": "%s moves" % spec.name, "kind": "dispel", "name": spec.name, "good": spec.good, "shieldAfter": shield_total(u) })
	var existing: Array = target.effects.filter(func(e): return e.buffKey == spec.key)
	var skip: bool = FQU.truthy(spec.get("skipTick")) or own_action(state, caster, target)
	if not existing.is_empty() and spec.get("noRefresh"):
		log_line(state, "  %s: already has %s" % [target.name, spec.name])
		emit(state, { "type": "effect", "targetId": target.id, "label": "%s already on" % spec.name, "kind": "keep", "name": spec.name, "good": spec.good })
		return
	if not existing.is_empty():
		for e in existing:
			e.turns = jmax(e.turns, duration)
			if skip:
				e.skipTick = true
			if caster != null:
				e.sourceId = caster.id
		log_line(state, "  %s: %s refreshed" % [target.name, spec.name])
		emit(state, { "type": "effect", "targetId": target.id, "label": "%s refreshed" % spec.name, "kind": "refresh", "name": spec.name, "good": spec.good })
		if not spec.good and caster != null:
			run_hooks(state, "debuffApplied", [caster, target])
		return
	if not spec.get("aura") and not make_room(state, target, spec.good, FQU.truthy(spec.get("core"))):
		no_room(state, target, spec.name, spec.good)
		return
	for part in spec.parts:
		var e: Dictionary = part.duplicate()
		e.turns = duration
		e.buffKey = spec.key
		e.name = spec.name
		e.good = spec.good
		if spec.get("aura"):
			e.aura = true
		e.icon = spec.get("icon")
		e.description = spec.get("description")
		e.sourceId = caster.id if caster != null else null
		if spec.get("core"):
			e.core = true
		if spec.get("tickOn") == "source" or skip:
			e.skipTick = true
		if spec.get("tickOn") == "source":
			e.tickOn = "source"
		target.effects.append(e)
	log_line(state, "  %s: %s" % [target.name, spec.name])
	emit(state, { "type": "effect", "targetId": target.id, "label": spec.name, "kind": "gain", "name": spec.name, "good": spec.good })
	if not spec.good and caster != null:
		run_hooks(state, "debuffApplied", [caster, target])


## Elements the living party can hit with (own elements and elements named in kits), never Cosmic or Neutral.
static func party_elements(state: Dictionary) -> Array:
	var out = []
	for a in living(state.allies):
		if not out.has(a.element):
			out.append(a.element)
		for entry in ability_list(a):
			if g(entry.ability, "element") and not out.has(entry.ability.element):
				out.append(entry.ability.element)
	return out.filter(func(e): return FQData.WEAKNESS_ELEMENTS.has(e))


## Implant a random weakness on `target` for `duration` of its turns (Mlem). Returns true if something happened.
static func implant_weakness(state: Dictionary, caster: Dictionary, target: Dictionary, duration) -> bool:
	if not target.alive:
		return false
	var tw = func(key, v): return FQEndless.tweak(state, caster, key, v) if state.endless else v
	duration = tw.call("implantDuration", duration)
	var mx: float = tw.call("implantMax", 1.0)
	var bonus: float = tw.call("implantTaken", FQData.IMPLANT.takenBonus)
	var cur: Array = target.effects.filter(func(e): return e.type == "implant")
	var weak = weakness_list(target)
	var fresh = party_elements(state).filter(func(el): return not weak.has(el))
	if fresh.is_empty():
		if cur.is_empty():
			return false
		var old: Dictionary = cur[0]
		for b in cur:
			if b.turns < old.turns:
				old = b
		old.turns = jmax(old.turns, duration)
		emit(state, { "type": "effect", "targetId": target.id, "label": "%s refreshed" % old.name, "kind": "refresh", "name": old.name, "good": false })
		run_hooks(state, "debuffApplied", [caster, target])
		return true
	var element: String = fresh[int(floor(state.rng.next() * fresh.size()))]
	if cur.size() >= mx:
		var old2 = cur[0]
		target.effects = FQU.without(target.effects, old2)
	elif not make_room(state, target, false, true):
		no_room(state, target, FQData.IMPLANT.name, false)
		return false
	var name = "%s Weakness" % element
	target.effects.append({ "type": "implant", "element": element, "turns": float(duration), "buffKey": "implant:%s" % element if mx > 1 else "implant", "core": true, "name": name, "good": false,
		"icon": "el:%s" % element, "bonus": bonus,
		"description": "Weak to %s: takes x%s damage from it and %s%% more" % [element, FQU.n(B().weaknessEnemy), FQU.n(FQU.round_js(bonus * 100))], "sourceId": caster.id })
	log_line(state, "  %s: %s" % [target.name, name])
	emit(state, { "type": "effect", "targetId": target.id, "label": name, "kind": "gain", "name": name, "good": false })
	run_hooks(state, "debuffApplied", [caster, target])
	return true


## For tools (the dev panel): put one buff / debuff effect on a unit, with the normal stacking rules.
static func add_buff(state: Dictionary, target: Dictionary, effect: Dictionary, duration := 3.0) -> void:
	apply_buff(state, target, buff_spec(effect), duration)


## A character's own resource (unit.stack): set it and let the UI show the beads change.
static func set_charge(state: Dictionary, unit: Dictionary, count: float) -> void:
	if not unit.get("stack"):
		return
	unit.stack.count = max(0.0, min(unit.stack.max, count))
	emit(state, { "type": "charge", "targetId": unit.id, "name": unit.stack.name, "count": unit.stack.count, "max": unit.stack.max })


## Spend all of the caster's own stacks as `stack_id` stacks: on `target` up to the max, then one by one on random enemies with room.
static func release_charge(state: Dictionary, caster: Dictionary, target: Dictionary, stack_id: String) -> void:
	if not caster.get("stack") or caster.stack.count <= 0:
		return
	var mx = stack_max(state, stack_id)
	var left: float = caster.stack.count
	left -= add_stacks(state, target, stack_id, left, caster.id)
	var extra_units = []
	var extra_counts = []
	while left > 0:
		var room = reachable(opposing_side(state, caster)).filter(func(u):
			var i = FQU.index_of(extra_units, u)
			return stacks_of(u, stack_id) + (extra_counts[i] if i >= 0 else 0.0) < mx)
		if room.is_empty():
			break
		var u = room[int(floor(state.rng.next() * room.size()))]
		var i = FQU.index_of(extra_units, u)
		if i < 0:
			extra_units.append(u)
			extra_counts.append(1.0)
		else:
			extra_counts[i] += 1.0
		left -= 1
	for i in extra_units.size():
		add_stacks(state, extra_units[i], stack_id, extra_counts[i], caster.id)
	set_charge(state, caster, left)


static func heal_stat(caster: Dictionary, scale) -> float:
	return caster.maxHp if scale == "maxhp" else current_stat(caster, scale if FQU.truthy(scale) else "matk")


static func heal_unit(state: Dictionary, caster: Dictionary, target: Dictionary, amount: float) -> float:
	if not target.alive:
		return 0.0
	if state.endless:
		amount = FQEndless.heal_mod(caster, target, amount)
	var healed: float = max(0.0, min(amount, target.maxHp - target.hp))
	target.hp += healed
	log_line(state, ("  %s heals %s" % [target.name, FQU.n(healed)]) if healed else "  %s is already at full HP" % target.name)
	emit(state, { "type": "heal", "targetId": target.id, "amount": healed, "hpAfter": target.hp, "sourceId": caster.id })
	if healed > 0:
		run_hooks(state, "healDone", [caster, target, healed])
	return healed


static func apply_effect(state: Dictionary, caster, target: Dictionary, effect: Dictionary) -> void:
	if not target.alive:
		return
	if state.endless and effect.get("duration") and caster != null and caster.side == "ally" and target.side == "enemy":
		effect = FQU.merged(effect, { "duration": FQEndless.tweak(state, caster, "debuffDuration", effect.duration) })
	if state.endless and effect.get("duration") and caster != null and caster.side == "enemy" and target.side == "ally" and effect.duration != INF:
		effect = FQU.merged(effect, { "duration": max(1.0, FQEndless.tweak(state, target, "debuffTakenDuration", effect.duration)) })
	if g(effect, "othersOnly") and FQU.same(target, caster):
		return
	if g(effect, "unlessShielded") and target.effects.any(func(e): return e.type == "shield" and e.value > 0):   # a Shield that held stops it (Deep Freeze)
		return
	if effect.get("chance") != null and effect.type != "stacks" and state.rng.next() * 100.0 >= effect.chance:
		return
	match effect.type:
		"cover":
			apply_cover(state, caster, target, effect)
		"venom":
			if g(effect, "replace"):
				remove_effects(target, func(e): return e.type == "venom")
			apply_buff(state, target, { "key": "venom", "name": "Venom", "good": false, "core": true, "noRefresh": true, "icon": "venom",
				"description": "Venom %s%% MATK" % FQU.n(effect.power),
				"parts": [{ "type": "venom", "power": effect.power, "element": g(effect, "element", "Earth") }] }, effect.get("duration"), caster)
		"burrow":
			target.effects.append({ "type": "burrowed", "turns": INF, "buffKey": "burrowed", "name": "Burrowed", "good": true, "icon": "burrow", "description": "Underground: cannot be targeted or hit until its next turn" })
			log_line(state, "  %s burrows underground" % target.name)
			emit(state, { "type": "effect", "targetId": target.id, "label": "Burrowed", "kind": "gain", "name": "Burrowed", "good": true })
			emit(state, { "type": "burrow", "targetId": target.id, "hidden": true })
		"batonPass":
			if FQU.same(target, caster):
				return
			target.dist = 0.0
			target.nextUp = true
			log_line(state, "  %s will act next" % target.name)
			emit(state, { "type": "effect", "targetId": target.id, "label": "Acts next!", "kind": "gain", "name": "Baton Pass", "good": true })
			apply_buff(state, target, buff_spec({ "type": "buff", "id": "firedUp" }), 1.0, caster)
			if g(effect, "advanceSelf") and not caster.get("onMovedTurn"):
				caster.advancePending = true
		"releaseCharge":
			release_charge(state, caster, target, effect.stack)
		"setCharge":
			if target.get("stack"):
				set_charge(state, target, target.stack.count + effect.add if effect.get("add") != null else effect.count)
		"implant":
			implant_weakness(state, caster, target, effect.get("duration"))
		"extendDebuffs":
			var mine: Array = target.effects.filter(func(e): return not e.good and e.turns != INF)
			for e in mine:
				e.turns += effect.turns
			if not mine.is_empty():
				log_line(state, "  %s: debuffs +%sT" % [target.name, FQU.n(effect.turns)])
				emit(state, { "type": "effect", "targetId": target.id, "label": "Debuffs +%sT" % FQU.n(effect.turns), "kind": "extend", "name": "Debuffs +%sT" % FQU.n(effect.turns), "good": false })
		"detonateVenom":   # Sahrak's Eruption: the [Venom] on its target bursts right away
			var venoms: Array = target.effects.filter(func(e): return e.type == "venom")
			remove_effects(target, func(e): return e.type == "venom")
			for v in venoms:
				venom_burst(state, target, v)
		"detonateBurn":
			var burns: Array = target.effects.filter(func(e): return e.type == "burn")
			if burns.is_empty():
				return
			var keep: float = FQEndless.tweak(state, caster, "burnRefresh", 0.0) if state.endless and caster != null else 0.0
			var ticks: Array = burns.map(func(b): return max(1.0, b.turns))
			if keep:
				for b in burns:
					b.turns = max(b.turns, keep)
			else:
				remove_effects(target, func(e): return e.type == "burn")
			emit(state, { "type": "effect", "targetId": target.id, "label": "Burn erupts and rekindles!" if keep else "Burn erupts!", "kind": "burst", "name": "Burn", "good": false })
			for k in burns.size():
				for i in int(ticks[k]):
					burn_hit(state, target, burns[k], "Burn erupts")
		"consumeStacks":
			var share: float = FQEndless.tweak(state, caster, "consumeShare", 1.0) if state.endless and caster != null else 1.0
			var have = stacks_of(target, effect.id)
			var n = ceilf(have * share)
			if n >= have:
				take_stacks(target, effect.id)
			elif n > 0:
				for x in target.effects:
					if x.type == "stacks" and x.id == effect.id:
						x.count -= n
						break
			if n:
				log_line(state, "  %s: %s x%s consumed" % [target.name, FQData.STACK_TYPES[effect.id].name, FQU.n(n)])
				emit(state, { "type": "stacks", "targetId": target.id, "stackId": effect.id, "stackCount": have - n, "consumed": n })
		"stacks":
			if effect.get("chance") != null and state.rng.next() * 100.0 >= effect.chance:
				return
			add_stacks(state, target, effect.id, effect.count, caster.id)
			for nx in neighbours(state, target):
				add_stacks(state, nx, effect.id, float(g(effect, "adjacent", 0.0)), caster.id)
		"heal":
			heal_unit(state, caster, target, FQU.round_js(effect.power / 100.0 * heal_stat(caster, effect.get("scale"))))
		"cleanse":
			for i in int(g(effect, "count", 1.0)):
				var bad: Array = target.effects.filter(func(e): return not e.good and not e.get("aura") and not e.get("core") and e.type != "shield")
				if bad.is_empty():
					break
				var key = bad[bad.size() - 1].buffKey
				var name = bad[bad.size() - 1].name
				remove_effects(target, func(e): return e.buffKey == key and not e.good)
				log_line(state, "  %s: %s cleansed" % [target.name, name])
				emit(state, { "type": "effect", "targetId": target.id, "label": "%s cleansed" % name, "kind": "dispel", "name": name, "good": false })
		"dispel":   # strips the newest GENERIC buffs, `count` of them (named [buffs] and Shields stay)
			for i in int(g(effect, "count", 1.0)):
				var good: Array = target.effects.filter(func(e): return e.good and not e.get("aura") and not e.get("core") and e.type != "shield")
				if good.is_empty():
					break
				var key = good[good.size() - 1].buffKey
				var name = good[good.size() - 1].name
				remove_effects(target, func(e): return e.buffKey == key and e.good)
				log_line(state, "  %s: %s stripped" % [target.name, name])
				emit(state, { "type": "effect", "targetId": target.id, "label": "%s stripped" % name, "kind": "dispel", "name": name, "good": true })
		"energy":
			if target.get("kit") == null or target.kit.ultimate == null:
				return
			gain_energy(target, effect.value)
			emit(state, { "type": "effect", "targetId": target.id, "label": "+%s Energy" % FQU.n(effect.value), "kind": "gain", "name": "Energy", "good": true })
		"shield":
			var scale = g(effect, "scale", "def")
			var value = FQU.round_js(effect.power / 100.0 * current_stat(caster, scale))
			if state.endless and caster.side == "ally":
				value = FQU.round_js(value * FQEndless.tweak(state, caster, "shieldPower", 1.0))
			var have = find_effect(target, "shield")
			if have != null:
				if value > have.value:
					have.value = value
					have.sourceId = caster.id
			else:
				target.effects.append({ "type": "shield", "value": value, "turns": INF, "buffKey": "shield", "name": "Shield", "good": true, "icon": "shield", "sourceId": caster.id })
			log_line(state, "  %s gains a %s shield" % [target.name, FQU.n(value)])
			emit(state, { "type": "effect", "targetId": target.id, "label": "Shield", "kind": "gain", "name": "Shield", "good": true, "shieldAfter": shield_total(target) })
		_:
			apply_buff(state, target, buff_spec(effect), effect.get("duration"), caster)
			if effect.type == "provoke" and target.side == "enemy" and target.intent != null and target.intent.move.get("target") == "enemy":
				plan_intent(state, target)


## Effects last for a number of the owner's own turns; tickOn:"source" effects count the SOURCE's turns.
static func tick_effects(state: Dictionary, unit: Dictionary) -> void:
	var curtain = null
	for e in unit.effects:
		if e.buffKey == "curtainCall" and not e.get("skipTick"):
			curtain = e
			break
	if curtain != null:
		for e in unit.effects:
			e.skipTick = false
		unit.effects = FQU.without(unit.effects, curtain)
		for other in state.allies + state.enemies:
			for e in other.effects:
				if e.get("tickOn") == "source" and e.get("sourceId") == unit.id:
					e.skipTick = false
		return
	for e in unit.effects.filter(func(x): return x.type == "regen"):
		var src = find_unit(state.allies + state.enemies, e.get("sourceId"))
		if src == null:
			src = unit
		heal_unit(state, src, unit, FQU.round_js(e.value * src.maxHp))
	for giver in unit.get("squad", []).filter(func(a): return a.alive):
		var v = effect_sum(giver, "allyRegen")
		if v > 0:
			heal_unit(state, giver, unit, FQU.round_js(v * giver.maxHp))
	for e in unit.effects:
		if e.get("tickOn") != "source":
			if e.get("skipTick"):
				e.skipTick = false
			else:
				e.turns -= 1
	var bursts: Array = unit.effects.filter(func(e): return e.type == "venom" and e.turns <= 0)
	unit.effects = unit.effects.filter(func(e): return e.turns > 0)
	for v in bursts:
		venom_burst(state, unit, v)
	for other in state.allies + state.enemies:
		for e in other.effects:
			if e.get("tickOn") != "source" or e.get("sourceId") != unit.id:
				continue
			if e.get("skipTick"):
				e.skipTick = false
			else:
				e.turns -= 1
		other.effects = other.effects.filter(func(e): return e.turns > 0)


## Burn: at the start of the holder's turn, (power% of the inflicter's MATK) Fire Magic damage.
static func burn_hit(state: Dictionary, unit: Dictionary, b: Dictionary, label := "Burn") -> void:
	var src = find_unit(state.allies + state.enemies, b.get("sourceId"))
	if not unit.alive or src == null or not src.alive:
		return
	log_line(state, "%s: %s" % [unit.name, label])
	deal_damage(state, src, { "name": "Burn", "damageType": "magic", "element": g(b, "element", "Fire"), "power": b.power, "target": "enemy", "vfx": "burnTick" }, unit, { "dot": true })


static func burn_tick(state: Dictionary, unit: Dictionary) -> void:
	for b in unit.effects.filter(func(e): return e.type == "burn"):
		burn_hit(state, unit, b)


## [Venom] runs out: one hit from whoever stung (it is gone if they were defeated).
static func venom_burst(state: Dictionary, unit: Dictionary, v: Dictionary) -> void:
	var src = find_unit(state.enemies + state.allies, v.get("sourceId"))
	if not unit.alive or src == null or not src.alive:
		return
	log_line(state, "%s: Venom bursts" % unit.name)
	emit(state, { "type": "effect", "targetId": unit.id, "label": "Venom bursts!", "kind": "burst", "name": "Venom", "good": false })
	deal_damage(state, src, { "name": "Venom", "damageType": "magic", "element": g(v, "element", "Earth"), "power": v.power, "target": "enemy", "vfx": "venomBurst" }, unit, { "dot": true })


# ---------------------------------------------------------------- the speed timeline

static func spd(u: Dictionary) -> float:
	return max(1.0, current_stat(u, "spd"))


static func timeline(state: Dictionary) -> Array:
	return living(state.allies) + living(state.enemies)


static func eta(u: Dictionary) -> float:
	return u.dist / spd(u)


static func is_asleep(u: Dictionary) -> bool:
	return has_effect(u, "sleep")


## [Frozen]: loses its turns like sleep, but a hit does not wake it.
static func is_frozen(u: Dictionary) -> bool:
	return has_effect(u, "freeze")


static func is_disabled(u: Dictionary) -> bool:
	return is_asleep(u) or is_frozen(u)


## Run the clock up to the next unit to act and make it the current one.
static func next_turn(state: Dictionary) -> void:
	while true:
		var actor = null
		var best = INF
		var passed = null
		for u in timeline(state):
			if u.get("nextUp"):
				passed = u
				break
		if passed != null:
			passed.nextUp = false
			actor = passed
			best = eta(passed)
		else:
			for u in timeline(state):
				if eta(u) < best - 1e-9:
					actor = u
					best = eta(u)
		for u in timeline(state):
			if not FQU.same(u, actor):
				u.dist = max(0.0, u.dist - best * spd(u))
		actor.dist = 0.0
		if actor.get("keepDist") != null:
			actor.freeTurns = float(g(actor, "freeTurns", 0.0)) + 1
		else:
			actor.turnsTaken = float(g(actor, "turnsTaken", 0.0)) + 1
		actor.onMovedTurn = FQU.truthy(actor.get("movedPending"))
		actor.movedPending = false
		state.time += best
		if not state.started:
			state.started = true
			state.time = 0.0
		var stunned = has_effect(actor, "stun")
		var para = find_effect(actor, "paralyze") if not stunned and not is_disabled(actor) else null
		if stunned or is_disabled(actor) or (para != null and state.rng.next() * 100.0 < para.chance):
			var reason = "staggered" if stunned else "frozen" if is_frozen(actor) else "paralyzed" if para != null else "sleep"
			log_line(state, "%s is %s" % [actor.name, "asleep" if reason == "sleep" else reason])
			emit(state, { "type": "skip", "targetId": actor.id, "reason": reason })
			actor.onMovedTurn = false
			tick_effects(state, actor)
			actor.dist = float(B().turnDistance)
			continue
		state.current = actor
		if actor.side == "ally":
			state.phase = "player"
			state.active = FQU.index_of(state.allies, actor)
		else:
			state.phase = "enemy"
			state.activeEnemy = actor
		return


## Put `unit`'s next turn right before the soonest enemy turn. Fails when an enemy is due right now.
static func advance_before_enemy(state: Dictionary, unit: Dictionary) -> void:
	var foes = living(state.enemies)
	if foes.is_empty():
		return
	var soonest = INF
	for f in foes:
		soonest = min(soonest, eta(f))
	if soonest < 2e-6:
		return
	unit.dist = max(0.0, (soonest - 1e-6) * spd(unit))
	unit.movedPending = true


static func reset_timeline(state: Dictionary) -> void:
	for u in state.allies + state.enemies:
		u.dist = float(B().turnDistance)
	state.time = 0.0
	state.started = false
	next_turn(state)


static func shift_turn(unit: Dictionary, percent: float) -> void:
	unit.dist = min(B().turnDistance, max(0.0, unit.dist - B().turnDistance * percent / 100.0))


## Every living ally takes an extra turn, one after another, before anyone else (Erlyn's [Tailwind]).
static func team_turn(state: Dictionary, buff_id: String) -> void:
	for u in living(state.allies):
		var acting = FQU.same(state.actingUnit, u)
		if acting:
			u.extraTurnPending = true
		else:
			u.keepDist = u.dist
			u.dist = 0.0
		u.nextUp = true
		apply_buff(state, u, buff_spec({ "type": "buff", "id": buff_id, "skipTick": acting }), 1.0, null)


## An ally acting outside their turn (Knot's counter): its hits are tracked like an action's, then the allies react to it.
static func ally_reaction(state: Dictionary, unit: Dictionary, ability: Dictionary, fn: Callable) -> void:
	if state.actionHits != null:
		fn.call()
		return
	state.actionHits = []
	fn.call()
	var hits = FQU.uniq(state.actionHits)
	state.actionHits = null
	run_hooks(state, "allyActionEnd", [unit, ability, hits])


## Score tracking: the lowest the party's total HP share has been, after any action.
static func track_party(state: Dictionary) -> void:
	var mx = 0.0
	var now = 0.0
	for a in state.allies:
		mx += a.maxHp
		now += a.hp if a.alive else 0.0
	if mx:
		state.track.low = min(state.track.low, now / mx)


## A telegraphed heavy hit, keyed by enemy and cycle position: "open" once announced, then "ok" if it put nobody down or
## under 25% HP when it landed, "hit" if it did.
static func threat_key(enemy: Dictionary) -> String:
	return "%s:%d:%d" % [enemy.id, 1 if enemy.get("enraged") else 0, int(enemy.moveIndex)]


static func after_action(state: Dictionary) -> void:
	track_party(state)
	orb_tick(state)
	if check_outcome(state):
		return
	refresh_habits(state)
	next_turn(state)


# ---------------------------------------------------------------- the Chaos Orb (Chaos tier: encounter.orb)

static func orb_carrier(state: Dictionary):
	if not state.orb:
		return null
	for e in state.enemies:
		if e.id == state.orb.carrierId and e.alive:
			return e
	return null


static func orb_event(state: Dictionary, what: String) -> void:
	var o = state.orb
	if o:
		emit(state, { "type": "orb", "what": what, "carrierId": o.carrierId, "count": o.count, "max": o.max, "crack": min(o.crackMax, FQU.round_js(o.crack)), "crackMax": o.crackMax, "name": o.name })
	else:
		emit(state, { "type": "orb", "what": "gone" })


static func setup_orb(state: Dictionary) -> void:
	var cfg: Dictionary = state.encounter.orb
	var carrier = null
	for e in living(state.enemies):
		if (e.defId == cfg.carrier or FQData.enemies[e.defId].get("easyId") == cfg.carrier) if g(cfg, "carrier") else e.boss:
			carrier = e
			break
	if carrier == null:
		if state.orb:
			state.orb = null
			orb_event(state, "gone")
		return
	state.orb = { "carrierId": carrier.id, "count": cfg.countdown, "max": cfg.countdown, "crack": 0.0, "crackMax": FQU.round_js(carrier.maxHp * cfg.crack), "name": cfg.cataclysm.name, "lastAction": state.actionCount }
	log_line(state, "%s carries a Chaos Orb: %s in %s actions" % [carrier.name, cfg.cataclysm.name, FQU.n(cfg.countdown)])
	orb_event(state, "appear")


static func move_orb(state: Dictionary) -> void:
	var foes = living(state.enemies)
	var nx = null
	for f in foes:
		if f.boss:
			nx = f
			break
	if nx == null and not foes.is_empty():
		nx = foes[0]
	if nx == null:
		state.orb = null
		orb_event(state, "gone")
		return
	state.orb.carrierId = nx.id
	state.orb.crack = 0.0
	state.orb.crackMax = FQU.round_js(nx.maxHp * state.encounter.orb.crack)
	log_line(state, "The Chaos Orb moves to %s" % nx.name)
	orb_event(state, "move")


## What cracks it is the fight's `crackBy` (default: hits on the carrier's weaknesses). `families` (FQData.ORB_FAMILIES;
## docs/BATTLE_DESIGN.md, section 4) lists the fight's two; `fallback` (default 0.25 with families): every other hit cracks
## at that share. Older single rules still work: weak, elements + elementMult, dot, rats, reaction, deny.
static func orb_rules(state: Dictionary) -> Dictionary:
	var r: Dictionary = g(state.encounter.orb, "crackBy", { "weak": 1.0 })
	if not r.get("families"):
		return r
	var f: Array = r.families
	var out = { "fallback": r.fallback if r.get("fallback") != null else 0.25 }
	if f.has("reactions"):
		out.reaction = 1.0
	if f.has("afflictions"):
		out.dot = 1.0
		out.rats = 1.0
		out.stacks = 1.0
	if f.has("exploits"):
		out.weak = 1.0
	if f.has("teamwork"):
		out.teamwork = 1.0
	if f.has("defiance"):
		out.deny = r.deny if r.get("deny") != null else 0.06
	return out


## One sentence for the UI: what cracks this orb by family ("" with the older rules: use the fight's crackText).
static func orb_crack_text(cfg) -> String:
	var r = g(cfg, "crackBy", {})
	if not r.get("families"):
		return ""
	var parts: Array = r.families.map(func(f): return "%s (%s)" % [FQData.ORB_FAMILIES[f].name, FQData.ORB_FAMILIES[f].text])
	return "%s crack it fully; every other hit cracks it at %s%%." % [" and ".join(parts), FQU.n(FQU.round_js((r.fallback if r.get("fallback") != null else 0.25) * 100.0))]


static func orb_damage(state: Dictionary, ability: Dictionary, amount: float, weak: bool, element, opts: Dictionary, boost = null) -> void:
	var r = orb_rules(state)
	var n = 0.0
	if g(r, "weak") and weak:
		n = max(n, r.weak)
	if r.get("elements") and r.elements.has(element):
		n = max(n, float(g(r, "elementMult", 1.0)))
	if g(r, "dot") and opts.get("dot"):
		n = max(n, r.dot)
	if g(r, "rats") and (ability.get("rats") or ability.get("perStack")):
		n = max(n, r.rats)
	if g(r, "stacks") and ability.get("stackBonus"):
		n = max(n, r.stacks)
	if g(r, "reaction") and ability.get("reaction"):
		n = max(n, r.reaction)
	if g(r, "teamwork") and boost != null:
		n = max(n, r.teamwork)
	var kind = "family" if n else "fallback"
	if not n and g(r, "fallback"):
		n = r.fallback
	if n > 0:
		state.orbCredit[kind] = float(state.orbCredit.get(kind, 0.0)) + amount * n   # for the balance tools
		crack_orb(state, amount * n)


static func orb_deny(state: Dictionary, ally: Dictionary) -> void:
	var r = orb_rules(state)
	if g(r, "deny") and ally.side == "ally" and orb_carrier(state) != null:
		crack_orb(state, state.orb.crackMax * r.deny)


static func crack_orb(state: Dictionary, points: float) -> void:
	var o = state.orb
	var target = orb_carrier(state)
	if target == null:
		return
	o.crack += points
	if o.crack < o.crackMax:
		orb_event(state, "crack")
		return
	log_line(state, "  The Chaos Orb shatters! %s is staggered" % target.name)
	o.crack = 0.0
	o.count = o.max
	o.lastAction = state.actionCount
	orb_event(state, "shatter")
	apply_effect(state, target, target, { "type": "buff", "id": "staggered", "duration": 1.0, "skipTick": FQU.same(state.current, target) })


static func orb_tick(state: Dictionary) -> void:
	var o = state.orb
	if not o:
		return
	if orb_carrier(state) == null:
		move_orb(state)
		if not state.orb:
			return
	if state.actionCount == o.lastAction or living(state.allies).is_empty():
		return
	o.count = max(0.0, o.count - (state.actionCount - o.lastAction))
	o.lastAction = state.actionCount
	if o.count > 0:
		orb_event(state, "tick")
		return
	cataclysm(state, orb_carrier(state))
	if not state.orb:
		return
	if orb_carrier(state) == null:
		move_orb(state)
	if not state.orb:
		return
	o.count = o.max
	o.lastAction = state.actionCount
	orb_event(state, "reset")


## The Cataclysm: `moves` played by the carrier one after the other, outside its turn (purge, sleepUnshielded, target "lowest").
static func cataclysm(state: Dictionary, carrier: Dictionary) -> void:
	var c: Dictionary = state.encounter.orb.cataclysm
	log_line(state, "%s unleashes %s!" % [carrier.name, c.name])
	emit(state, { "type": "cataclysm", "carrierId": carrier.id, "name": c.name, "say": c.get("say") })
	if g(c, "purge"):
		for a in living(state.allies):
			var gone: Array = a.effects.filter(func(e): return e.type == "shield" or (e.good and not e.get("core")))
			if gone.is_empty():
				continue
			a.effects = a.effects.filter(func(e): return not FQU.includes(gone, e))
			for name in FQU.uniq_values(gone.map(func(e): return "Shield" if e.type == "shield" else e.name)):
				var ev = { "type": "effect", "targetId": a.id, "label": "%s wiped" % name, "kind": "dispel", "name": name, "good": true }
				if name == "Shield":
					ev.shieldAfter = 0.0
				emit(state, ev)
	var bare: Array = living(state.allies).filter(func(a): return not a.effects.any(func(e): return e.type == "shield" and e.value > 0)) if g(c, "sleepUnshielded") else []
	for move in c.moves:
		if not carrier.alive or living(state.allies).is_empty():
			break
		if move.get("target") == "lowest":
			var picks = FQU.sorted(living(state.allies), func(x, y): return x.hp / x.maxHp - y.hp / y.maxHp).slice(0, int(g(move, "count", 1.0)))
			for t in picks:
				if t.alive and carrier.alive:
					use_ability(state, carrier, FQU.merged(move, { "target": "enemy" }), cover_redirect(state, [t], true))
			continue
		use_ability(state, carrier, move, pick_enemy_targets(state, carrier, move, true, true))
	for a in bare:
		if a.alive:
			apply_effect(state, carrier, a, { "type": "buff", "id": "frozen", "duration": 1.0 })   # Absolute Zero: the unshielded freeze


## Returns true if the battle just ended. A cleared wave that is not the last brings in the next one.
static func check_outcome(state: Dictionary) -> bool:
	if state.endless:
		return FQEndless.check_round(state)
	if living(state.allies).is_empty():
		state.phase = "lost"
		state.result = "lost"
		log_line(state, "Defeat")
		emit(state, { "type": "end", "result": "lost" })
		return true
	if living(state.enemies).is_empty():
		if state.waveIndex + 1 < state.encounter.waves.size():
			state.waveIndex += 1
			spawn_wave(state)
			return false
		state.phase = "won"
		state.result = "won"
		log_line(state, "Victory")
		emit(state, { "type": "end", "result": "won" })
		return true
	return false


# ---------------------------------------------------------------- enemy turns

static func run_auto_enemies(state: Dictionary) -> void:
	while state.autoEnemies and state.phase == "enemy":
		step_enemy(state)


static func step_enemy(state: Dictionary) -> void:
	assert(state.phase == "enemy", "Not the enemy phase")
	var enemy: Dictionary = state.activeEnemy
	surface(state, enemy)
	run_hooks(state, "enemyTurnStart", [enemy])
	burn_tick(state, enemy)
	if not enemy.alive:
		after_action(state)
		return
	var move = move_for(state, enemy)
	var key = threat_key(enemy)
	for w in state.track.windows:   # its exposed window closes: did most of the party's actions go for it?
		if w.id == enemy.id and w.open:
			w.open = false
			w.used = w.acts > 0 and w.hits * 2 >= w.acts
	var before = state.allies.map(func(a): return a.alive and a.hp >= 0.25 * a.maxHp) if g(move, "heavy") else null
	enemy.moveIndex += 1
	var targets = choose_enemy_targets(state, enemy, move)
	state.actionCount += 1
	use_ability(state, enemy, move, targets)
	if before != null and g(move, "damageType"):
		var hurt = false
		for i in state.allies.size():
			var a: Dictionary = state.allies[i]
			if before[i] and (not a.alive or a.hp < 0.25 * a.maxHp):
				hurt = true
		state.track.threats[key] = "hit" if hurt else "ok"
	if enemy.alive and g(move, "effects", []).any(func(e): return e.type == "damageTaken" and e.value > 0 and (e.get("to") == "self" or move.get("target") == "self")):
		state.track.windows.append({ "id": enemy.id, "open": true, "acts": 0.0, "hits": 0.0 })   # Lower Horns, Gathering Tails, Stoke...: a window to burst it
	tick_effects(state, enemy)
	enemy.dist = float(B().turnDistance)
	plan_intent(state, enemy)
	if enemy.alive:
		run_hooks(state, "enemyTurnEnd", [enemy])
	after_action(state)


## Use the announced target if it is still standing; a taunt or a fallen target changes it.
static func choose_enemy_targets(state: Dictionary, enemy: Dictionary, move: Dictionary) -> Array:
	if move.get("target") == "enemy" and enemy_taunter(state, enemy) == null:
		if enemy.intent != null:
			var announced = []
			for id in enemy.intent.targetIds:
				var t = find_unit(state.allies + state.summons, id)
				if t != null and t.alive:
					announced.append(t)
			if not announced.is_empty():
				return cover_redirect(state, announced, true)
	return pick_enemy_targets(state, enemy, move, true, true)


## Who single-target moves must hit: the ally who provoked this enemy (if still standing).
static func provoker(state: Dictionary, enemy):
	var p = find_effect(enemy, "provoke") if enemy != null else null
	if p == null:
		return null
	for a in living(state.allies):
		if a.id == p.get("sourceId"):
			return a
	return null


static func enemy_taunter(state: Dictionary, enemy):
	var p = provoker(state, enemy)
	if p != null:
		return p
	for a in living(state.allies):
		if has_effect(a, "taunt"):
			return a
	return null


## Enemy AI: a taunting ally must be hit by single-target moves; otherwise weighted random, slightly preferring weak allies.
static func pick_enemy_targets(state: Dictionary, enemy: Dictionary, move: Dictionary, redirect := true, consume := false) -> Array:
	var allies = living(state.allies)
	if allies.is_empty():
		return []
	var pool = allies + living(state.summons)
	if move.get("target") == "self":
		return [enemy]
	if move.get("target") == "allEnemies":
		return pool
	var taunter = enemy_taunter(state, enemy)
	if taunter != null:
		return [taunter]
	var habitual = habit_pick(state, enemy)
	if habitual != null:
		return cover_redirect(state, [habitual], consume) if redirect else [habitual]
	var weights: Array = pool.map(func(a): return B().summonTargetWeight if a.get("isSummon") else 1.5 if a.get("weakness") == move.get("element") else 1.0)
	var total = 0.0
	for w in weights:
		total += w
	var roll: float = state.rng.next() * total
	for i in pool.size():
		roll -= weights[i]
		if roll <= 0:
			return cover_redirect(state, [pool[i]], consume) if redirect else [pool[i]]
	return cover_redirect(state, [pool[pool.size() - 1]], consume) if redirect else [pool[pool.size() - 1]]


## Targeting habits (docs/BATTLE_DESIGN.md, P6; names and texts in FQData.HABITS): an enemy with `habit` aims its
## single-target moves by a rule the player can read on its card. Provoke and taunts still win, and Cover still redirects.
##   brawler   the ally who hit it last              hunter    the ally with the lowest share of HP
##   grudge    the ally who has hurt it most         marksman  the ally who has dealt the most damage this fight
##   hexer     the ally carrying the most buffs (Shields count as one)
## With nobody to point at it picks at random as usual (null). Ties keep the announced target, else the first in party order.
static func habit_pick(state: Dictionary, enemy: Dictionary):
	var allies = living(state.allies)
	if not enemy.get("habit") or allies.is_empty():
		return null
	var seeks = enemy_def(enemy).get("seeks")   # Captain Thistle aims at the ally his Archer Spotted
	if seeks:
		for a in allies:
			if a.effects.any(func(e): return e.buffKey == seeks):
				return a
	var score: Callable
	match enemy.habit:
		"brawler":
			return find_unit(allies, enemy.get("lastHitBy"))
		"hunter":
			score = func(a): return -a.hp / a.maxHp
		"marksman":
			score = func(a): return float(state.dealtBy.get(a.id, 0.0))
		"grudge":
			score = func(a): return float(enemy.get("grudge", {}).get(a.id, 0.0))
		"hexer":
			score = func(a): return buff_list(a).filter(func(b): return b.good).size() + (1.0 if a.effects.any(func(e): return e.type == "shield" and e.value > 0) else 0.0)
		_:
			return null
	var scores: Array = allies.map(score)
	var top: float = scores.max()
	if enemy.habit != "hunter" and top <= 0:
		return null
	var tied = []
	for i in allies.size():
		if scores[i] == top:
			tied.append(allies[i])
	if enemy.intent != null and enemy.intent.targetIds.size() == 1:
		var announced = find_unit(tied, enemy.intent.targetIds[0])
		if announced != null:
			return announced
	return tied[0]


## The habit is re-read after every action, so the intent always shows who it will hit now.
static func refresh_habits(state: Dictionary) -> void:
	for e in living(state.enemies):
		if not e.get("habit") or e.intent == null or e.intent.move.get("target") != "enemy" or enemy_taunter(state, e) != null:
			continue
		var t = habit_pick(state, e)
		if t != null and not (e.intent.targetIds.size() == 1 and e.intent.targetIds[0] == t.id):
			e.intent = FQU.merged(e.intent, { "targetIds": [t.id] })


## The enemy's next move in its cycle (`alone`: swapped when no other enemy is standing).
static func move_for(state: Dictionary, enemy: Dictionary) -> Dictionary:
	var move: Dictionary = enemy.moves[int(enemy.moveIndex) % enemy.moves.size()]
	return move.alone if move.get("alone") and living(state.enemies).size() < 2 else move


static func plan_intent(state: Dictionary, enemy: Dictionary) -> void:
	var move = move_for(state, enemy)
	var targets = pick_enemy_targets(state, enemy, move, false)
	enemy.intent = { "move": move, "targetIds": targets.map(func(t): return t.id) }
	if g(move, "heavy") and g(move, "damageType") and not state.track.threats.has(threat_key(enemy)):
		state.track.threats[threat_key(enemy)] = "open"


static func plan_intents(state: Dictionary) -> void:
	for enemy in living(state.enemies):
		plan_intent(state, enemy)


static func find_taunter(state: Dictionary, enemy = null):
	return enemy_taunter(state, enemy)


## Turn order for display: the unit acting now, then the next turns projected from current speeds (no side effects).
static func turn_order(state: Dictionary, count := 10) -> Dictionary:
	if state.phase != "player" and state.phase != "enemy":
		return { "action": state.actionCount + 1, "list": [] }
	var units = timeline(state)
	var sims = []
	for u in units:
		var fx = []
		for e in u.effects:
			fx.append(e.duplicate())
		sims.append({ "u": u, "dist": u.dist, "fx": fx, "spd": 1.0, "keepDist": u.get("keepDist"), "pending": FQU.truthy(u.get("extraTurnPending")),
			"nextUp": FQU.truthy(u.get("nextUp")), "n": float(g(u, "turnsTaken", 0.0)), "f": float(g(u, "freeTurns", 0.0)) })
	var sim_of = func(u):
		for v in sims:
			if FQU.same(v.u, u):
				return v
		return null
	var entry = func(u, counted := true):
		var v = sim_of.call(u)
		var free: bool = v.keepDist != null
		if counted:
			if free:
				v.f += 1
			else:
				v.n += 1
		var who: String = "%s@%d" % [u.id, state.waveIndex] if u.side == "enemy" else u.id
		return { "id": u.id, "side": u.side, "letter": String.chr(65 + int(u.slot)) if u.side == "enemy" else "", "free": free,
			"key": "%s:%s" % [who, ("f" + FQU.n(v.f)) if free else ("n" + FQU.n(v.n))] }
	var acted = func(u):
		var v = sim_of.call(u)
		v.dist = v.keepDist if v.keepDist != null else float(B().turnDistance)
		v.keepDist = null
		if v.pending:
			v.pending = false
			v.keepDist = float(B().turnDistance)
			v.dist = 0.0
	var refresh = func():
		for v in sims:
			v.spd = max(1.0, current_stat({ "stats": v.u.stats, "effects": v.fx }, "spd"))
	var tick = func(actor):
		var a = sim_of.call(actor)
		for e in a.fx:
			if e.get("tickOn") != "source":
				if e.get("skipTick"):
					e.skipTick = false
				else:
					e.turns -= 1
		for v in sims:
			for e in v.fx:
				if e.get("tickOn") == "source" and e.get("sourceId") == actor.id:
					if e.get("skipTick"):
						e.skipTick = false
					else:
						e.turns -= 1
		for v in sims:
			v.fx = v.fx.filter(func(e): return e.turns > 0)
		refresh.call()
	refresh.call()
	var list = [entry.call(state.current, false)]
	acted.call(state.current)
	tick.call(state.current)
	while list.size() < count and not sims.is_empty():
		var actor = null
		var best = INF
		var passed = null
		for v in sims:
			if v.nextUp:
				passed = v
				break
		if passed != null:
			passed.nextUp = false
			actor = passed.u
			best = passed.dist / passed.spd
		else:
			for v in sims:
				if v.dist / v.spd < best - 1e-9:
					actor = v.u
					best = v.dist / v.spd
		for v in sims:
			if not FQU.same(v.u, actor):
				v.dist = max(0.0, v.dist - best * v.spd)
		list.append(entry.call(actor))
		acted.call(actor)
		tick.call(actor)
	return { "action": state.actionCount + 1, "list": list }
