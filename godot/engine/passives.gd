class_name FQPassives
## Passive handlers: the logic behind each character's passive (js/engine/passives.js). A passive in the character data
## names one with `hook: "<id>"` and carries its numbers; FQB.run_hooks calls handler(hook)[hookName] with
## (state, owner, ...hook args, passive). Every handler of a hook point takes the same arguments.

static var _handlers := {}


static func handler(hook):
	if hook == null:
		return null
	if _handlers.is_empty():
		_handlers = {
			"infestation": { "waveStart": FQPassives.infestation_wave_start, "enemyTurnEnd": FQPassives.infestation_enemy_turn_end,
				"enemyTurnStart": FQPassives.infestation_enemy_turn_start, "unitDown": FQPassives.infestation_unit_down },
			"whiteEnergyDrink": { "waveStart": FQPassives.mlem_wave_start, "damageDealt": FQPassives.mlem_damage_dealt, "debuffApplied": FQPassives.mlem_debuff_applied },
			"cheerleader": { "allyActionEnd": FQPassives.oarebt_action_end, "damageDealt": FQPassives.oarebt_damage_dealt },
			"houseAlwaysWins": { "waveStart": FQPassives.soloko_wave_start, "allyHit": FQPassives.soloko_ally_hit, "unitHit": FQPassives.soloko_unit_hit,
				"allyActionEnd": FQPassives.soloko_action_end, "enemyTurnEnd": FQPassives.soloko_enemy_turn_end },
			"counter": { "waveStart": FQPassives.knot_wave_start, "unitHit": FQPassives.knot_unit_hit },
			"waitForIt": { "waveStart": FQPassives.drla_wave_start, "allyActionEnd": FQPassives.drla_action_end },
			"tailwind": { "healDone": FQPassives.erlyn_heal_done, "allyActionEnd": FQPassives.erlyn_action_end, "waveStart": FQPassives.erlyn_wave_start },
			"hollowCrown": { "sleepless": ["unitHit"], "unitHit": FQPassives.godking_unit_hit, "damageDealt": FQPassives.godking_damage_dealt },
			"kindling": { "waveStart": FQPassives.saffra_wave_start, "allyHpLost": FQPassives.saffra_hp_lost, "unitHit": FQPassives.saffra_unit_hit },
			"showoff": { "dodgeChance": FQPassives.polar_dodge_chance, "dodgeResult": FQPassives.polar_dodge_result, "unitDodge": FQPassives.polar_unit_dodge },
		}
	return _handlers.get(hook)


static func tw(state, owner, key: String, v):
	return FQEndless.tweak(state, owner, key, v) if state.endless else v


static func rand_of(state, list: Array):
	return list[int(floor(state.rng.next() * list.size()))]


static func definition(p: Dictionary, key: String, value) -> Dictionary:
	for d in p.get("definitions", []):
		if d.get(key) == value or (value == null and d.get(key) != null):
			return d
	return {}


# ---------------------------------------------------------------- Jello: rats (FQData.STACK_TYPES.rats)

static func infestation_wave_start(state, owner, p) -> void:
	var to: float = max(p.chargeStart, owner.stack.count if owner.get("stack") else 0.0) if state.endless else p.chargeStart
	if owner.get("stack") and owner.stack.count != to:
		FQB.set_charge(state, owner, to)


static func infestation_enemy_turn_end(state, owner, enemy, p) -> void:
	if FQB.is_hidden(enemy):
		return
	if state.rng.next() * 100.0 < p.chance:
		FQB.add_stacks(state, enemy, "rats", 1.0, owner.id)


static func infestation_enemy_turn_start(state, owner, enemy, _p) -> void:
	if FQB.stacks_of(enemy, "rats"):
		rats_detonate(state, owner, enemy, "Rat Swarm")


static func infestation_unit_down(state, owner, unit, _p) -> void:
	if unit.side != "enemy":
		return
	var n = FQB.stacks_of(unit, "rats")
	if not n:
		return
	var nx = FQB.neighbours(state, unit)
	if nx.is_empty():
		return
	FQB.add_stacks(state, rand_of(state, nx), "rats", n, owner.id)


## Set off all rats on `enemy`: one Blast scaled by the count; returns the count.
static func rats_detonate(state, caster, enemy, name = "Rat Swarm") -> float:
	if name == null:
		name = "Rat Swarm"
	var p: Dictionary = caster.char.passive
	var n = FQB.take_stacks(enemy, "rats")
	if not n:
		return 0.0
	FQB.emit(state, { "type": "stacks", "targetId": enemy.id, "stackId": "rats", "stackCount": 0.0 })
	var hit = { "name": name, "damageType": "magic", "element": "Light", "power": FQData.STACK_TYPES.rats.damagePerStack * n, "target": "enemy", "aoe": "blast",
		"vfx": "ratExplosion", "stacks": n, "rats": true }
	FQB.emit(state, { "type": "act", "casterId": caster.id, "name": "%s x%s" % [name, FQU.n(n)], "cost": 0.0, "spGain": 0.0, "passive": true, "say": "Rats explode! (x%s)" % FQU.n(n) })
	FQB.log_line(state, "%s: %s x%s" % [caster.name, name, FQU.n(n)])
	var hits = FQB.expand_hits(state, caster, hit, [enemy])
	FQB.emit_aoe_fx(state, caster, hit, [enemy], hits)
	if state.endless:
		state.endless.ratsBlown = float(state.endless.get("ratsBlown", 0.0)) + n
	state.ratBlast = true
	for h in hits:
		if h.unit.alive:
			FQB.deal_damage(state, caster, hit, h.unit, { "mult": h.mult })
	state.ratBlast = false
	FQB.gain_energy(caster, p.energy)
	if caster.get("stack") and caster.stack.id == "pocketRats":
		FQB.set_charge(state, caster, caster.stack.count + 1)
	var back = 0.0
	for i in int(n):
		if state.rng.next() * 100.0 < float(FQB.g(p, "reapplyChance", 0.0)):
			back += 1
	if back and enemy.alive:
		FQB.add_stacks(state, enemy, "rats", back, caster.id)
	return n


# ---------------------------------------------------------------- Mlem

static func mlem_wave_start(state, owner, p) -> void:
	var foes = FQB.living(state.enemies)
	var duration = definition(p, "implant", null).implant
	var boss = null
	for u in foes:
		if u.boss:
			boss = u
			break
	if boss != null and FQB.implant_weakness(state, owner, boss, duration):
		return
	var rest = FQU.without(foes, boss)
	if not rest.is_empty():
		FQB.implant_weakness(state, owner, rand_of(state, rest), duration)


static func mlem_damage_dealt(state, owner, caster, target, _amount, _p) -> void:
	if not FQU.same(caster, owner) or target.side != "enemy" or not target.alive or target.hp <= 0:
		return
	var sap = FQB.find_effect(owner, "sapOnHit")
	if sap == null or state.rng.next() * 100.0 >= sap.chance:
		return
	var stat = sap.stats[0]   # its stronger attack stat as it stands now; a tie picks the first (ATK)
	for s in sap.stats:
		if FQB.current_stat(target, s) > FQB.current_stat(target, stat):
			stat = s
	FQB.apply_effect(state, owner, target, { "type": "statMod", "stat": stat, "value": sap.value, "duration": sap.duration })


static func mlem_debuff_applied(state, owner, caster, _target, p) -> void:
	if not FQU.same(caster, owner) or owner.get("_monsterizedAt") == state.actionCount:
		return
	owner._monsterizedAt = state.actionCount
	FQB.apply_effect(state, owner, owner, { "type": "buff", "id": "monsterized", "duration": definition(p, "buff", "monsterized").duration, "skipTick": true })


# ---------------------------------------------------------------- Oarebt

static func oarebt_action_end(state, owner, caster, _ability, _hits, p) -> void:
	if not FQU.same(caster, owner) or owner.effects.any(func(e): return e.buffKey == p.companion):
		return
	FQB.apply_effect(state, owner, owner, { "type": "buff", "id": p.companion, "duration": 1.0 })


static func oarebt_damage_dealt(state, owner, caster, _target, _amount, p) -> void:
	if not caster.effects.any(func(e): return e.good and e.get("sourceId") == owner.id):
		return
	var key = "%s:%s" % [FQU.n(state.actionCount), caster.id]
	if owner.get("_cheerKey") == key:
		return
	owner._cheerKey = key
	FQB.gain_energy(owner, p.energy)


# ---------------------------------------------------------------- Soloko: [Lucky Seven]

static func soloko_gain(state, owner, n: float) -> void:
	if owner.get("stack") and n:
		FQB.set_charge(state, owner, min(owner.stack.max, owner.stack.count + n))


static func soloko_payout(state, owner, p) -> void:
	if not owner.get("stack") or owner.stack.count < owner.stack.max or not owner.alive:
		return
	FQB.set_charge(state, owner, 0.0)
	var foes = FQB.reachable(state.enemies)
	var power = tw(state, owner, "jackpotPower", p.payday.power)
	var hit = { "name": p.payday.name, "damageType": "physical", "element": "Thunder", "power": power, "scale": "def", "target": "allEnemies", "aoe": "split", "vfx": p.payday.get("vfx"), "payday": true }
	FQB.emit(state, { "type": "act", "casterId": owner.id, "name": hit.name, "cost": 0.0, "spGain": 0.0, "passive": true, "cast": true, "vfx": hit.vfx, "element": "Thunder", "dtype": "physical", "approach": p.payday.get("approach"), "say": "*snap* Jackpot!" })
	FQB.log_line(state, "%s: %s" % [owner.name, hit.name])
	FQB.ally_reaction(state, owner, hit, func():
		if not foes.is_empty():
			var hits = FQB.expand_hits(state, owner, hit, foes)
			FQB.emit_aoe_fx(state, owner, hit, foes, hits)
			for h in hits:
				if h.unit.alive:
					FQB.deal_damage(state, owner, hit, h.unit, { "mult": h.mult })
		for ally in FQB.living(state.allies):
			FQB.apply_effect(state, owner, ally, p.shield))


static func soloko_wave_start(state, owner, p) -> void:
	soloko_gain(state, owner, float(FQB.g(p, "waveGain", 0.0)))


static func soloko_ally_hit(state, owner, _target, _attacker, _amount, had_shield, p) -> void:
	if had_shield or not p.get("onlyShielded"):
		soloko_gain(state, owner, 1.0)


static func soloko_unit_hit(state, owner, target, attacker, _amount, p) -> void:
	var chance = tw(state, owner, "paralyzeChance", p.paralyzeChance)
	if not FQU.same(target, owner) or not attacker.alive or state.rng.next() * 100.0 >= chance:
		return
	FQB.apply_effect(state, owner, attacker, { "type": "buff", "id": "paralyzed", "duration": 1.0, "skipTick": true })


static func soloko_action_end(state, owner, caster, ability, _hits, p) -> void:
	if not FQU.same(caster, owner) or ability.get("payday"):
		return
	soloko_gain(state, owner, 1.0)
	soloko_payout(state, owner, p)


static func soloko_enemy_turn_end(state, owner, _enemy, p) -> void:
	soloko_payout(state, owner, p)


# ---------------------------------------------------------------- Knotanother: counters

static func knot_wave_start(state, owner, p) -> void:
	var d = definition(p, "buff", "braced")
	if not d.is_empty():
		FQB.apply_effect(state, owner, owner, { "type": "buff", "id": "braced", "duration": d.duration })


static func knot_unit_hit(state, owner, target, attacker, _amount, p) -> void:
	if not attacker.alive or (not FQU.same(target, owner) and not (target.side == "ally" and attacker.side == "enemy" and tw(state, owner, "counterAnyAlly", false))):
		return
	if FQB.is_disabled(owner):   # a sleeping or frozen Knot cannot counter
		return
	var power = FQU.round_js(tw(state, owner, "counterPower", p.counterPower) * max(0.0, 1.0 + FQB.effect_sum(owner, "counterBoost")))
	var times = 2 if FQB.has_effect(owner, "doubleCounter") else 1
	var vfx = FQB.g(p, "vfx", "counter")
	var i = 0
	while i < times and attacker.alive:
		FQB.emit(state, { "type": "act", "casterId": owner.id, "name": "Counter", "cost": 0.0, "spGain": 0.0, "passive": true, "counter": true, "vfx": vfx, "element": "Earth", "dtype": "physical", "approach": p.get("approach"), "say": "%s counters!" % owner.name })
		FQB.log_line(state, "%s: Counter" % owner.name)
		var counter = { "name": "Counter", "damageType": "physical", "element": "Earth", "power": power, "scale": p.get("scale"), "target": "enemy", "vfx": vfx, "reaction": true }
		FQB.ally_reaction(state, owner, counter, func(): FQB.single_hit(state, owner, counter, attacker, {}))
		FQB.gain_energy(owner, p.energy)
		i += 1


# ---------------------------------------------------------------- DRLa: follow-ups

static func drla_wave_start(state, owner, p) -> void:
	var foes = FQB.living(state.enemies)
	var target = null
	for u in foes:
		if u.boss:
			target = u
			break
	if target == null and not foes.is_empty():
		target = rand_of(state, foes)
	elif target == null:
		state.rng.next()   # JS: foes[Math.floor(rng * 0)] still draws a number
	if target != null:
		FQB.apply_effect(state, owner, target, { "type": "buff", "id": "marked", "duration": definition(p, "buff", "marked").duration })


static func drla_action_end(state, owner, caster, _ability, hits, p) -> void:
	if FQU.same(caster, owner) or not owner.get("stack") or owner.stack.count <= 0:
		return
	var marked = null
	for u in hits:
		if u.alive and u.effects.any(func(e): return e.buffKey == "marked" and e.get("sourceId") == owner.id):
			marked = u
			break
	if marked == null:
		return
	FQB.set_charge(state, owner, owner.stack.count - 1)
	var vfx = FQB.g(p, "vfx", "followUp")
	FQB.emit(state, { "type": "act", "casterId": owner.id, "name": "Wait For It", "cost": 0.0, "spGain": 0.0, "passive": true, "cast": true, "vfx": vfx, "element": "Water", "dtype": "physical", "approach": p.get("approach"), "say": "Wait for it..." })
	FQB.log_line(state, "%s: Wait For It (follow-up on %s)" % [owner.name, marked.name])
	var power = tw(state, owner, "followUpPower", p.power)
	FQB.single_hit(state, owner, { "name": "Wait For It", "damageType": "physical", "element": "Water", "power": power, "target": "enemy", "vfx": vfx, "reaction": true }, marked, {})
	FQB.gain_energy(owner, p.energy)


# ---------------------------------------------------------------- Erlyn: [Tailwind]

static func erlyn_heal_done(state, owner, caster, _target, healed, p) -> void:
	if not FQU.same(caster, owner) or not owner.get("stack"):
		return
	var team_hp = 0.0
	for a in state.allies:
		team_hp += a.maxHp
	owner.tailHealed = float(FQB.g(owner, "tailHealed", 0.0)) + healed
	var gauge: float = owner.tailGauge if owner.get("tailGauge") != null else owner.stack.count
	owner.tailGauge = min(owner.stack.max, gauge + healed / team_hp * p.perTeamHp * tw(state, owner, "tailwindRate", 1.0))
	if floor(owner.tailGauge) != owner.stack.count:
		FQB.set_charge(state, owner, floor(owner.tailGauge))


static func erlyn_action_end(state, owner, _caster, _ability, _hits, p) -> void:
	erlyn_release(state, owner, p)


static func erlyn_wave_start(state, owner, p) -> void:
	erlyn_release(state, owner, p)


static func erlyn_release(state, owner, p) -> void:
	if not owner.alive or not owner.get("stack") or owner.stack.count < owner.stack.max:
		return
	owner.tailGauge = 0.0
	FQB.set_charge(state, owner, 0.0)
	FQB.emit(state, { "type": "act", "casterId": owner.id, "name": "Tailwind", "cost": 0.0, "spGain": 0.0, "passive": true, "cast": true, "vfx": p.get("vfx"), "approach": "ranged", "say": "Tailwind! Everyone, go!" })
	FQB.log_line(state, "%s: Tailwind (the whole team acts)" % owner.name)
	var share: float = tw(state, owner, "hurricane", 0.0)
	var healed: float = FQB.g(owner, "tailHealed", 0.0)
	owner.tailHealed = 0.0
	if share > 0 and healed > 0:
		erlyn_hurricane(state, owner, max(1.0, FQU.round_js(healed * share)))
	FQB.team_turn(state, "tailwindTurn")


static func erlyn_hurricane(state, owner, amount: float) -> void:
	var foes = FQB.reachable(state.enemies)
	if foes.is_empty():
		return
	var hit = { "name": "Hurricane", "damageType": "magic", "element": "Wind", "power": 0.0, "target": "allEnemies" }
	FQB.emit(state, { "type": "act", "casterId": owner.id, "name": hit.name, "cost": 0.0, "spGain": 0.0, "passive": true, "cast": true, "element": "Wind", "dtype": "magic", "approach": "ranged", "say": "Hurricane!" })
	FQB.log_line(state, "%s: Hurricane (%s to every enemy)" % [owner.name, FQU.n(amount)])
	FQB.ally_reaction(state, owner, hit, func():
		FQB.emit_aoe_fx(state, owner, hit, foes, foes.map(func(u): return { "unit": u, "mult": 1.0 }))
		for e in foes:
			if e.alive:
				FQB.deal_damage(state, owner, hit, e, { "fixed": amount }))


# ---------------------------------------------------------------- Godking: [Dread], lifesteal, [Communion]

static func godking_unit_hit(state, owner, target, attacker, _amount, p) -> void:
	if FQU.same(target, owner) and attacker.alive and attacker.side == "enemy":
		FQB.add_stacks(state, attacker, "dread", p.dreadOnHit, owner.id)


static func godking_damage_dealt(state, owner, caster, target, amount, p) -> void:
	if not FQU.same(caster, owner) or target.side != "enemy" or amount <= 0:
		return
	var rate: float = p.lifesteal + p.perDread * FQB.stacks_of(target, "dread")
	godking_drain(state, owner, FQU.round_js(amount * rate))


static func godking_drain(state, owner, heal: float) -> void:
	if heal <= 0 or not owner.alive:
		return
	var share = FQB.effect_sum(owner, "lifeshare")
	var others = FQU.without(FQB.living(state.allies), owner)
	var cap: float = FQEndless.tweak(state, owner, "communionShield", 0.0) if share and state.endless else 0.0
	var give = func(unit, amount: float) -> float:
		var over: float = max(0.0, amount - (unit.maxHp - unit.hp))
		FQB.heal_unit(state, owner, unit, amount)
		return over - godking_shield_up(state, owner, unit, over, cap) if over > 0 and cap else over
	if not share or others.is_empty():
		FQB.heal_unit(state, owner, owner, heal)
		return
	var overflow: float = give.call(owner, heal)
	var each = floorf((FQU.round_js(heal * share) + overflow) / others.size())
	if each > 0:
		for a in others:
			give.call(a, each)


static func godking_shield_up(state, owner, unit, amount: float, cap: float) -> float:
	if not unit.alive:
		return 0.0
	var room: float = max(0.0, floor(unit.maxHp * cap) - FQB.shield_total(unit))
	var add: float = min(room, FQU.round_js(amount))
	if add <= 0:
		return 0.0
	var have = FQB.find_effect(unit, "shield")
	if have != null:
		have.value += add
	else:
		unit.effects.append({ "type": "shield", "value": add, "turns": INF, "buffKey": "shield", "name": "Shield", "good": true, "icon": "shield", "sourceId": owner.id })
	FQB.log_line(state, "  %s: overheal becomes a %s shield" % [unit.name, FQU.n(add)])
	FQB.emit(state, { "type": "effect", "targetId": unit.id, "label": "Shield", "kind": "gain", "name": "Shield", "good": true, "shieldAfter": FQB.shield_total(unit) })
	return add


# ---------------------------------------------------------------- Saffra: [Pyre], [Pyre Ward]

static func saffra_wave_start(state, owner, p) -> void:
	FQB.gain_pyre(state, owner, p.waveStart)


static func saffra_hp_lost(state, owner, unit, amount, p) -> void:
	var warded: bool = unit.effects.any(func(e): return e.type == "pyreWard" and e.get("sourceId") == owner.id)
	if owner.get("pyreAction") != state.actionCount:
		owner.pyreAction = state.actionCount
		owner.pyreThisAction = 0.0
	var n: float = min(FQU.round_js(amount / unit.maxHp * p.perMaxHp * (2.0 if warded else 1.0)), p.perAction - owner.pyreThisAction)
	if n > 0:
		owner.pyreThisAction += n
		FQB.gain_pyre(state, owner, n)
	var line: float = unit.maxHp * p.lowAt
	if unit.hp > 0 and unit.hp < line and unit.hp + amount >= line:
		FQB.gain_pyre(state, owner, p.lowBonus)


static func saffra_unit_hit(state, owner, target, attacker, _amount, p) -> void:
	var ward = null
	for e in target.effects:
		if e.type == "pyreWard" and e.get("sourceId") == owner.id:
			ward = e
			break
	if ward == null or not attacker.alive:
		return
	FQB.emit(state, { "type": "act", "casterId": owner.id, "name": "Pyre Ward", "cost": 0.0, "spGain": 0.0, "passive": true, "counter": true, "vfx": "saffraWardHit", "approach": "ranged", "element": "Fire", "dtype": "magic", "say": "%s's ward flares!" % owner.name })
	FQB.log_line(state, "%s: Pyre Ward" % owner.name)
	var hit = { "name": "Pyre Ward", "damageType": "magic", "element": FQB.g(ward, "element", "Fire"), "power": ward.power, "target": "enemy", "vfx": "saffraWardHit", "reaction": true }
	FQB.ally_reaction(state, owner, hit, func():
		FQB.single_hit(state, owner, hit, attacker, {})
		if attacker.alive:
			FQB.apply_effect(state, owner, attacker, { "type": "buff", "id": "burn", "duration": p.burnDuration, "skipTick": true }))


# ---------------------------------------------------------------- Polar: [Flourish], dodging, Riposte

static func polar_dodge_chance(state, owner, ability, p) -> Dictionary:
	var n: float = owner.stack.count if owner.get("stack") else 0.0
	var cap = FQEndless.tweak(state, owner, "maxDodge", p.maxDodge) if state != null and state.endless else p.maxDodge
	var chance: float = min(cap, p.baseDodge + p.perFlourish * n + FQB.effect_sum(owner, "dodgeBonus"))
	var area: bool = FQU.truthy(ability.get("aoe")) or ability.get("target") == "allEnemies"
	var heavy: bool = FQU.truthy(ability.get("heavy"))
	if area and p.get("aoeDodge") != null:   # area attacks are harder to slip
		chance *= p.aoeDodge
	if heavy and p.get("heavyDodge") != null:   # telegraphed heavy hits too
		chance *= p.heavyDodge
	var undodgeable: bool = heavy and p.get("heavyDodge") == 0.0   # a telegraphed heavy hit lands whatever his streak
	return { "chance": chance, "sure": not undodgeable and float(FQB.g(owner, "hitStreak", 0.0)) >= p.pity,
		"taken": p.aoeTaken if area and owner.get("stack") and n >= owner.stack.max else 1.0 }


static func polar_dodge_result(state, owner, _attacker, dodged: bool, p) -> void:
	if not owner.get("stack"):
		return
	if dodged:
		owner.hitStreak = 0.0
		var gain = 2.0 if FQB.has_effect(owner, "dodgeBonus") else 1.0
		FQB.set_charge(state, owner, owner.stack.count + gain)
		FQB.gain_energy(owner, p.energy)
	else:
		owner.hitStreak = float(FQB.g(owner, "hitStreak", 0.0)) + 1
		FQB.set_charge(state, owner, owner.stack.count - p.hitLoss)


static func polar_unit_dodge(state, owner, target, attacker, _amount, p) -> void:
	if not FQU.same(target, owner) or not attacker.alive or not owner.alive:
		return
	var r: Dictionary = p.riposte
	FQB.emit(state, { "type": "act", "casterId": owner.id, "name": r.name, "cost": 0.0, "spGain": 0.0, "passive": true, "counter": true, "vfx": r.get("vfx"), "element": owner.char.element, "dtype": "physical", "approach": "ranged", "say": "%s: %s!" % [owner.name, r.name] })
	FQB.log_line(state, "%s: %s" % [owner.name, r.name])
	var hit = { "name": r.name, "damageType": "physical", "element": owner.char.element, "power": r.power, "target": "enemy", "vfx": r.get("vfx"), "reaction": true }
	var shots = tw(state, owner, "riposteShots", 1)
	FQB.ally_reaction(state, owner, hit, func():
		var i = 0
		while i < shots and attacker.alive:
			FQB.single_hit(state, owner, hit, attacker, {})
			i += 1)
