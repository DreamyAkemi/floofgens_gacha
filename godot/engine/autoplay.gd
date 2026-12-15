class_name FQAuto
## The auto-player (js/engine/autoplay.js): a crude stand-in for a human that picks the highest-scoring usable ability,
## plus the end-of-fight statistics it reads (js/engine/stats.js).

const BUFFISH := ["statMod", "buff", "damageDealt", "damageTaken", "dmgReduction"]


static func g(d, key, default = null):
	return FQB.g(d, key, default)


static func effects_of(ability: Dictionary) -> Array:
	return ability.effects if ability.get("effects") != null else []


# ---------------------------------------------------------------- valuing buffs and debuffs in damage

static func damaging(u: Dictionary) -> Array:
	var list = FQB.ability_list(u)
	var out = []
	for i in list.size() - 1:
		var a: Dictionary = list[i].ability
		if g(a, "damageType") and g(a, "power"):
			out.append(a)
	return out


static func hit_on(u: Dictionary, foe: Dictionary) -> float:
	var m = 0.0
	for a in damaging(u):
		m = max(m, FQB.calc_damage(u, a, foe).amount * (1.6 if a.get("target") == "allEnemies" else 1.0))
	return m


static func typical_hit(u: Dictionary, foes: Array) -> float:
	var m = 0.0
	for f in foes:
		m = max(m, hit_on(u, f))
	return m


static func with_parts(unit: Dictionary, effect: Dictionary, fn: Callable):
	var saved: Array = unit.effects
	var parts = []
	if effect.type == "buff" and not FQData.NAMED_BUFFS.has(effect.get("id")):
		parts = []
	elif effect.type in ["buff", "statMod", "damageDealt", "dmgReduction", "damageTaken", "summonBoost", "taunt", "provoke"]:
		parts = FQB.buff_spec(effect).get("parts", [])
	var extra = []
	for p in parts:
		extra.append(FQU.merged(p, { "turns": 99.0 }))
	unit.effects = saved + extra
	var r = fn.call()
	unit.effects = saved
	return r


## Damage an ally deals per action: what they have really done this fight (after 2 actions), else an estimate.
static func est_dpa(state: Dictionary, u: Dictionary, foes: Array) -> float:
	var memo = state.get("_dpa")
	if memo == null or memo.n != state.events.size():
		memo = { "n": state.events.size(), "rows": battle_stats(state).list if state.events.size() > 0 else [], "v": {} }
		state._dpa = memo
	if memo.v.has(u.id):
		return memo.v[u.id]
	var row = null
	for r in memo.rows:
		if r.id == u.id:
			row = r
	var v = typical_hit(u, foes)
	var p = FQB.passive_of(u)
	if p != null and p.get("hook") == "infestation" and foes.size() > 0:
		v += FQB.calc_damage(u, { "damageType": "magic", "element": "Light", "power": FQData.STACK_TYPES.rats.damagePerStack * 3 }, foes[0]).amount * (1.5 if foes.size() > 1 else 1.0)
	if row != null and row.actions >= 2:
		v = max(row.dealt / row.actions, v * 0.5)
	memo.v[u.id] = v
	return v


static func probe_of(u: Dictionary) -> Dictionary:
	return { "damageType": "magic" if FQB.current_stat(u, "matk") > FQB.current_stat(u, "atk") else "physical", "power": 100.0, "element": u.get("element"), "target": "enemy" }


## How much more damage `attacker` deals to `foe` with `effect` on `who`, as a ratio.
static func gain_ratio(attacker: Dictionary, foe: Dictionary, who: Dictionary, effect: Dictionary) -> float:
	var probe = probe_of(attacker)
	var base: float = FQB.calc_damage(attacker, probe, foe).amount
	if not base:
		return 0.0
	var with: float = with_parts(who, effect, func(): return FQB.calc_damage(attacker, probe, foe).amount)
	return max(0.0, with / base - 1.0)


static func avg(list: Array) -> float:
	if list.is_empty():
		return 0.0
	var n = 0.0
	for x in list:
		n += x
	return n / list.size()


static func buff_value(state: Dictionary, holder: Dictionary, effect: Dictionary, foes: Array) -> float:
	if not holder.alive or foes.is_empty():
		return 0.0
	var turns: float = min(float(g(effect, "duration", 2.0)), 3.0)
	return est_dpa(state, holder, foes) * avg(foes.map(func(f): return gain_ratio(holder, f, holder, effect))) * turns


static func debuff_value(state: Dictionary, foe, effect: Dictionary) -> float:
	if foe == null or not foe.alive:
		return 0.0
	var turns: float = min(float(g(effect, "duration", 2.0)), 3.0)
	var foes = FQB.targetable_enemies(state)
	var n = 0.0
	for a in state.allies:
		if a.alive:
			n += est_dpa(state, a, foes) * gain_ratio(a, foe, foe, effect)
	return n * turns * 0.6


static func effect_worth(state: Dictionary, unit: Dictionary, ability: Dictionary, candidates: Array, foes: Array) -> Array:
	var out = []
	for c in candidates:
		var value = 0.0
		for e in effects_of(ability):
			if e.get("to") == "self" and not FQU.same(c, unit):
				continue
			if e.type == "batonPass":
				value += 0.0 if FQU.same(c, unit) else est_dpa(state, c, foes) * 0.9 * (1.0 + avg(foes.map(func(f): return gain_ratio(c, f, c, { "type": "buff", "id": "firedUp" }))))
			elif BUFFISH.has(e.type) and c.side == "ally":
				value += buff_value(state, c, e, foes)
		out.append({ "unit": c, "value": value })
	return out


static func first_sorted(list: Array, cmp: Callable):
	var s = FQU.sorted(list, cmp)
	return s[0] if s.size() > 0 else null


## A simple stand-in for a human: picks the highest-scoring usable ability. Returns { key, targetId, score }.
static func auto_choose(state: Dictionary) -> Dictionary:
	var unit: Dictionary = state.allies[state.active]
	var enemies = FQB.targetable_enemies(state)
	var allies: Array = state.allies.filter(func(a): return a.alive)
	var taunter = FQB.find_taunter(state)
	var heavy_ids = []
	if taunter == null:
		for e in state.enemies:
			if e.alive and e.intent != null and g(e.intent.move, "heavy") and e.intent.move.get("target") != "allEnemies":
				for id in e.intent.targetIds:
					if allies.any(func(a): return a.id == id and not FQB.has_effect(a, "cover")) and not heavy_ids.has(id):
						heavy_ids.append(id)
	var lowest = func(list: Array):
		var h = list.filter(func(a): return heavy_ids.has(a.id))
		return first_sorted(h if h.size() > 0 else list, func(a, b): return a.hp / a.maxHp - b.hp / b.maxHp)
	var best = null

	for entry in FQB.get_actions(state):
		if not entry.usable:
			continue
		var key: String = entry.key
		var listed: Dictionary = entry.ability
		var cost: float = entry.cost
		var ability: Dictionary = FQB.pyre_ability(unit, listed) if key == "ultimate" and listed.get("pyre") else listed
		if ability.get("target") == "ally" and FQB.valid_targets(state, unit, ability).is_empty():
			continue
		var score = 0.0
		var target_id = null
		var rats: float = FQB.summons_of(state, unit).size()
		if g(ability, "byRats"):
			var top: Dictionary = enemies[0]
			score = FQB.calc_damage(unit, ability, top).amount * rats * (enemies.size() if ability.get("target") == "allEnemies" else 1.5)
			target_id = top.id
		elif g(ability, "perStack"):
			var hits: Array = FQB.valid_targets(state, unit, ability).map(func(e): return { "e": e, "d": FQB.calc_damage(unit, FQU.merged(ability, { "power": ability.perStack.power * FQB.stacks_of(e, ability.perStack.id) }), e).amount })
			var top = first_sorted(hits, func(a, b): return b.d - a.d)
			score = top.d
			target_id = top.e.id
		elif g(ability, "damageType"):
			var hits: Array = enemies.map(func(e): return { "e": e, "d": FQB.calc_damage(unit, ability, e).amount })
			if g(ability, "volley"):
				var sum = 0.0
				for h in hits:
					sum += h.d
				score = sum / hits.size() * min(ability.volley.max, ability.volley.base + ability.volley.per * (unit.stack.count if unit.get("stack") else 0.0))
			elif ability.get("target") == "allEnemies":
				var sum = 0.0
				for h in hits:
					sum += h.d
				score = sum / (hits.size() if ability.get("aoe") == "split" else 1)
			else:
				var top = first_sorted(hits, func(a, b): return b.d - a.d)
				score = top.d
				target_id = top.e.id
		if g(ability, "ratFollow"):
			score += FQB.calc_damage(unit, { "damageType": "magic", "power": ability.ratFollow }, enemies[0]).amount * rats
		if g(ability, "detonate"):
			var per: float = FQB.calc_damage(unit, { "damageType": "magic", "power": FQData.STACK_TYPES.rats.damagePerStack }, enemies[0]).amount
			var extra = 0.0
			if ability.get("target") == "allEnemies":
				for e in effects_of(ability):
					if e.type == "stacks":
						extra += e.count
			for e in enemies:
				score += (FQB.stacks_of(e, ability.detonate) + extra) * per * 1.5
		for e in effects_of(ability):
			var t: String = e.type
			if t == "implant":
				score += 200.0 * min(2, enemies.size()) / 2.0 + 60.0
			elif t == "extendDebuffs":
				score += 40
			elif t == "releaseCharge":
				var per: float = FQB.calc_damage(unit, { "damageType": "magic", "power": FQData.STACK_TYPES[e.stack].damagePerStack }, enemies[0]).amount
				var room = 0.0
				for x in enemies:
					room += FQData.STACK_TYPES[e.stack].max - FQB.stacks_of(x, e.stack)
				score += min(unit.stack.count if unit.get("stack") else 0.0, room) * per * 0.8
			elif t == "stacks" and e.id == "dread":
				score += e.count * (enemies.size() if ability.get("target") == "allEnemies" else 1) * 35.0
			elif t == "stacks":
				var per: float = FQB.calc_damage(unit, { "damageType": "magic", "power": FQData.STACK_TYPES.rats.damagePerStack }, enemies[0]).amount
				score += (e.count + float(g(e, "adjacent", 0.0)) * 2.0) * (1.0 if e.get("chance") == null else e.chance / 100.0) * per * 0.8
			elif t == "summon":
				score += ((3.0 - rats) if g(e, "fill") else min(e.count, 3.0 - rats)) * 70.0 + 20.0
			elif t == "summonBoost":
				score += 100
			elif t == "heal":
				var amount: float = e.power / 100.0 * (unit.maxHp if e.get("scale") == "maxhp" else FQB.current_stat(unit, g(e, "scale", "matk")))
				var gap = func(a): return a.maxHp - a.hp
				var danger = func(a): return 1.6 if a.hp / a.maxHp < 0.4 else 1.0
				if ability.get("target") == "allAllies":
					var n = 0.0
					for a in allies:
						n += min(amount, gap.call(a)) * danger.call(a)
					score += n * 0.9
				else:
					var tt = lowest.call(allies)
					score += min(amount, gap.call(tt)) * danger.call(tt) * 0.9
					if e.get("to") != "lowestAlly":
						target_id = tt.id
			elif t == "cleanse":
				var hurt = first_sorted(allies.map(func(a): return { "a": a, "n": a.effects.filter(func(x): return not x.good and not x.get("aura") and not x.get("core") and x.type != "shield").size() }),
					func(x, y): return y.n - x.n)
				if hurt != null and hurt.n:
					score += 50
					if ability.get("target") == "ally":
						target_id = hurt.a.id
			elif t == "energy":
				score += allies.filter(func(a): return not FQU.same(a, unit) and a.get("kit") != null and a.kit.ultimate != null and a.energy < FQB.ult_cost(a)).size() * 30.0
			elif t == "buff" and FQData.NAMED_BUFFS.has(e.id) and FQData.NAMED_BUFFS[e.id].effects.any(func(x): return x.type == "regen" or x.type == "allyRegen"):
				var rx = null
				for x in FQData.NAMED_BUFFS[e.id].effects:
					if x.type == "regen" or x.type == "allyRegen":
						rx = x
						break
				var per: float = rx.value * unit.maxHp
				var n = 0.0
				for a in allies:
					n += min(per * float(g(e, "duration", 3.0)), a.maxHp - a.hp + per)
				score += n * 0.6
			elif t == "shield":
				var v = FQU.round_js(e.power / 100.0 * FQB.current_stat(unit, g(e, "scale", "def")))
				var who: Array = allies if ability.get("target") == "allAllies" else [lowest.call(allies)]
				var n = 0.0
				for a in who:
					n += max(0.0, v - FQB.shield_total(a)) * (1.4 if heavy_ids.has(a.id) else 1.0)
				score += n * 0.7 + 20.0
			elif t == "taunt":
				score += 120
			elif t == "setCharge" and e.get("id") == "flourish":
				score += 30.0 * min(e.add, unit.stack.max - unit.stack.count) if unit.get("stack") and unit.stack.count < unit.stack.max else 0.0
			elif t == "buff" and e.id == "spotlight":
				score += 0.0 if unit.effects.any(func(x): return x.buffKey == "spotlight") else 70.0
			elif t == "buff" and e.id == "waltz":
				score += allies.size() * 45.0
			elif t == "buff" and e.id == "cutIn":
				var threat = func(a):
					var n = 0.0
					for f in enemies:
						if f.intent != null and f.intent.move.get("target") == "enemy" and f.intent.targetIds.has(a.id):
							n += float(g(f.intent.move, "power", 50.0)) * (2.5 if g(f.intent.move, "heavy") else 1.0)
					return n
				var cands: Array = FQB.valid_targets(state, unit, ability).filter(func(a): return not FQB.has_effect(a, "cutIn")).map(func(a): return { "a": a, "t": threat.call(a) * (1.5 if a.hp / a.maxHp < 0.5 else 1.0) })
				var pick = first_sorted(cands, func(x, y): return y.t - x.t)
				if pick != null and pick.t > 0:
					target_id = pick.a.id
					score += 40.0 + pick.t * 0.8
				else:
					score += 5
			elif t == "provoke":
				var uid = unit.id
				var aimed_elsewhere = func(f): return f.intent != null and f.intent.move.get("target") == "enemy" and f.intent.targetIds.any(func(id): return id != uid) and not FQB.has_effect(f, "provoke")
				var threat = func(f): return float(g(f.intent.move, "power", 0.0)) * (2.0 if g(f.intent.move, "heavy") else 1.0)
				var pick = first_sorted(enemies.filter(aimed_elsewhere), func(x, y): return threat.call(y) - threat.call(x))
				if pick != null:
					if target_id == null:
						target_id = pick.id
					score += (90.0 if allies.size() > 1 else 10.0) + (140.0 if g(pick.intent.move, "heavy") else 0.0)
				else:
					score += 10
				if unit.hp / unit.maxHp < 0.35:
					score -= 150
			elif t == "consumeStacks":
				score += 0
			elif t == "cover":
				score += (150.0 if g(e, "all") else 110.0) * (1.0 if allies.size() > 1 else 0.2) + (120.0 if heavy_ids.any(func(id): return id != unit.id) else 0.0)
			elif BUFFISH.has(t) or t == "batonPass":
				if e.get("to") == "self":
					score += buff_value(state, unit, e, enemies)
				elif ability.get("target") == "allAllies":
					for a in allies:
						score += buff_value(state, a, e, enemies)
				elif ability.get("target") == "self":
					score += buff_value(state, unit, e, enemies)
				elif ability.get("target") == "allEnemies":
					for f in enemies:
						score += debuff_value(state, f, e)
				elif ability.get("target") == "enemy":
					if target_id == null:
						target_id = first_sorted(enemies.map(func(f): return { "f": f, "v": debuff_value(state, f, e) }), func(a, b): return b.v - a.v).f.id
					var on = FQB.find_unit(enemies, target_id)
					score += debuff_value(state, on if on != null else enemies[0], e) * (1.6 if ability.get("aoe") == "blast" else 1.0)
			else:
				score += 80
		if ability.get("target") == "ally" and effects_of(ability).any(func(e): return (BUFFISH.has(e.type) and e.get("id") != "cutIn") or e.type == "batonPass"):
			var top = first_sorted(effect_worth(state, unit, ability, FQB.valid_targets(state, unit, ability), enemies), func(a, b): return b.value - a.value)
			if top != null:
				score += top.value
				target_id = top.unit.id
		if g(ability, "hpCost"):
			score -= ability.hpCost * unit.hp * (1.2 if unit.hp / unit.maxHp < 0.4 else 0.3)
		var ls = g(FQB.passive_of(unit), "lifesteal")
		if ls and g(ability, "damageType") and unit.hp < unit.maxHp:
			score += score * (ls + 0.04) * 0.6
		if cost and state.sp - cost < 1:
			score *= 0.7
		if key == "ultimate":
			score *= 1.5
		if key == "ultimate" and ability.get("pyre") and ability.get("aoe") == "split" and enemies.size() > 1:
			score *= 0.45
		if target_id == null and ability.get("target") == "enemy":
			var pool = FQB.valid_targets(state, unit, ability)
			if effects_of(ability).any(func(e): return e.type == "implant"):
				pool = pool.filter(func(e): return not FQB.has_effect(e, "implant")) + pool
			target_id = (pool[0] if pool.size() > 3 else pool[int(floor(pool.size() / 2.0))]).id
		if best == null or score > best.score:
			if target_id == null and ability.get("target") == "ally":
				var vt = FQB.valid_targets(state, unit, ability)
				target_id = lowest.call(vt.filter(func(a): return not FQB.has_effect(a, "cover")) + vt).id
			best = { "key": key, "targetId": target_id, "score": score }
	return best


# ---------------------------------------------------------------- the smart player

const SHARED := ["char", "kit", "moves", "encounter"]


## Copy of a battle (units, effects, timeline, random numbers) for "what if" play. Static data (kits, moves, encounters)
## is shared. Like the JS copy, a unit seen twice (state.current, a squad) is copied once; everything else is copied
## fresh (an enemy's announced move too, so it no longer matches its move list: the JS copy works the same way).
static func clone_state(state: Dictionary) -> Dictionary:
	var memo := { "units": {}, "lists": [] }
	var out := {}
	for k in state:
		if k == "rng" or k == "events" or k == "log" or k == "_dpa":
			continue
		out[k] = _copy(state[k], k, memo, state)
	out.rng = FQRng.new(state.rng.state())
	out.events = []
	out.log = []
	out.autoEnemies = true
	return out


static func _copy(v, key, memo: Dictionary, state: Dictionary):
	if SHARED.has(key):
		return v
	if v is Dictionary:
		var unit: bool = v.has("side") and v.has("id") and v.has("effects")
		if unit and memo.units.has(v.id):
			return memo.units[v.id]
		var o := {}
		if unit:
			memo.units[v.id] = o
		for k in v:
			o[k] = _copy(v[k], k, memo, state)
		return o
	if v is Array:
		for pair in memo.lists:
			if is_same(pair[0], v):
				return pair[1]
		var o := []
		if is_same(v, state.allies) or is_same(v, state.enemies) or is_same(v, state.summons):
			memo.lists.append([v, o])
		for x in v:
			o.append(_copy(x, null, memo, state))
		return o
	return v


## Every (ability, target) the active ally could pick now.
static func legal_moves(state: Dictionary) -> Array:
	var unit: Dictionary = state.allies[state.active]
	var out := []
	for entry in FQB.get_actions(state):
		if not entry.usable:
			continue
		var t = entry.ability.get("target")
		if t == "enemy" or t == "ally":
			for x in FQB.valid_targets(state, unit, entry.ability):
				out.append({ "key": entry.key, "targetId": x.id })
		else:
			out.append({ "key": entry.key, "targetId": null })
	return out


static func _energy_share(s: Dictionary) -> float:
	var n := 0.0
	for a in s.allies:
		n += a.energy / FQB.ult_cost(a)
	return n


static func _low_count(s: Dictionary) -> int:
	return s.allies.filter(func(a): return a.alive and a.hp < a.maxHp * 0.25).size()


static func snapshot(s: Dictionary) -> Dictionary:
	var ids := []
	var hps := {}
	for e in s.enemies:
		hps[e.id] = e.hp if e.alive else 0.0
		if e.alive:
			ids.append(e.id)
	var ally_hp := 0.0
	for a in s.allies:
		ally_hp += a.hp
	return { "ids": ids, "hp": hps, "danger": danger_weights(s), "allyHp": ally_hp, "deaths": s.allies.filter(func(a): return not a.alive).size(),
		"low": _low_count(s), "energy": _energy_share(s), "sp": s.sp, "waveIndex": s.waveIndex, "linger": lingering(s) }


## How good a battle position is for the party, compared with the start of a lookahead.
static func worth(before: Dictionary, after: Dictionary) -> float:
	# damage counts more on the enemies that hurt most for their HP (focus fire), and a kill ends its threat for good
	var dealt := 0.0
	for id in before.ids:
		var e = FQB.find_unit(after.enemies, id)
		var alive: bool = e != null and e.alive   # no longer on the field (its wave was cleared, a fresh enemy took its spot): it fell too
		var w: float = before.danger.get(id, 1.0)
		dealt += (before.hp[id] - (e.hp if alive else 0.0)) * w + (0.0 if alive else 120.0 * w)
	var hp := 0.0
	for a in after.allies:
		hp += a.hp
	var taken: float = before.allyHp - hp
	var deaths: float = after.allies.filter(func(a): return not a.alive).size() - before.deaths
	var energy: float = _energy_share(after) - before.energy
	# allies left low are one hit from falling: count that risk, not just the deaths inside the lookahead
	var at_risk: float = _low_count(after) - before.low
	return dealt + (lingering(after) - before.linger) - 0.7 * taken - 350.0 * deaths - 120.0 * at_risk + 25.0 * energy + 12.0 * (after.sp - before.sp) \
		+ (2500.0 if after.result == "won" else 0.0) - (2500.0 if after.result == "lost" else 0.0)


const LINGER := ["statMod", "damageDealt", "damageTaken", "weaknessMod", "dmgReduction"]


## What the party's own buffs and debuffs still in place are worth: the damage they add per round of ally actions and the
## damage they prevent per round of enemy actions, for the turns they have left (at most 3).
static func lingering(s: Dictionary) -> float:
	var ally_ids: Array = s.allies.map(func(a): return a.id)
	var ours := func(e): return LINGER.has(e.type) and e.get("sourceId") != null and ally_ids.has(e.sourceId) and is_finite(e.turns) and e.turns > 0
	var allies: Array = s.allies.filter(func(a): return a.alive and not a.get("isSummon"))
	var foes: Array = s.enemies.filter(func(e): return e.alive and not e.get("isSummon"))
	if allies.is_empty() or foes.is_empty():
		return 0.0
	var units := allies + foes
	var turns := 0.0
	var count := 0
	for u in units:
		for e in u.effects:
			if ours.call(e):
				turns += e.turns
				count += 1
	if count == 0:
		return 0.0
	var measure := func() -> Array:
		var out := 0.0
		var inn := 0.0
		for a in allies:
			for f in foes:
				out += FQB.calc_damage(a, probe_of(a), f).amount
				inn += FQB.calc_damage(f, probe_of(f), a).amount
		return [out, inn]
	var now: Array = measure.call()
	var saved: Array = units.map(func(u): return u.effects)
	for u in units:
		u.effects = u.effects.filter(func(e): return not ours.call(e))
	var raw: Array = measure.call()
	for i in units.size():
		units[i].effects = saved[i]
	var left := minf(3.0, turns / count)
	return left * ((now[0] - raw[0]) / foes.size() + 0.7 * (raw[1] - now[1]) / allies.size())


## How dangerous each enemy is for its HP (its stronger attack stat x speed / HP left), as a weight around 1 (0.6 to 1.8).
static func danger_weights(s: Dictionary) -> Dictionary:
	var foes: Array = s.enemies.filter(func(e): return e.alive and not e.get("isSummon"))
	var raw: Array = foes.map(func(e): return maxf(FQB.current_stat(e, "atk"), FQB.current_stat(e, "matk")) * FQB.current_stat(e, "spd") * (1.0 + FQB.effect_sum(e, "damageDealt")) / maxf(1.0, e.hp))
	var sum := 0.0
	for x in raw:
		sum += x
	var mean := sum / maxf(1.0, raw.size())
	var out := {}
	for i in foes.size():
		out[foes[i].id] = maxf(0.6, minf(1.8, 0.5 + 0.5 * raw[i] / mean))
	return out


## Threat-aware: the lookahead stretches until every telegraphed heavy hit and a Cataclysm due soon have landed, so a move
## that prepares for them is scored by what it prevents.
static func threat_reach(state: Dictionary) -> Dictionary:
	var time := 0.0
	for e in state.enemies:
		if e.alive and e.intent != null and FQB.g(e.intent.move, "heavy"):
			time = maxf(time, e.dist / maxf(1.0, FQB.current_stat(e, "spd")) + 15.0)
	return { "time": minf(time, 600.0), "actions": state.orb.count + 1 if state.orb and state.orb.count <= 6 else 0.0 }


## Lookahead player: for each legal move, copy the battle, play the move, let the simple player carry on for a stretch of
## battle time, and keep the move with the best outcome. horizon: battle time to look ahead; samples: random futures per move.
static func smart_choose(state: Dictionary, horizon := 230.0, samples := 2) -> Dictionary:
	var moves := legal_moves(state)
	if moves.size() <= 1:
		return { "key": moves[0].key, "targetId": moves[0].targetId } if moves.size() == 1 else auto_choose(state)
	var before := snapshot(state)
	var reach := threat_reach(state)
	horizon = maxf(horizon, reach.time)
	var best = null
	for m in moves:
		var total := 0.0
		for k in samples:
			var sim := clone_state(state)
			sim.rng = FQRng.new(state.rng.state() + 7919 * (k + 1))
			var t0: float = sim.time
			var a0: float = sim.actionCount
			FQB.act(sim, m.key, m.targetId)
			var guard := 0
			while sim.phase == "player" and (sim.time - t0 < horizon or sim.actionCount - a0 < reach.actions) and guard < 20:
				guard += 1
				var a := auto_choose(sim)
				FQB.act(sim, a.key, a.targetId)
			total += worth(before, sim)
		var score := total / samples
		var unit: Dictionary = state.allies[state.active]
		if m.key == "ultimate" and unit.energy >= FQB.ult_cost(unit):
			score += abs(score) * 0.15 + 60.0
		if best == null or score > best.score:
			best = { "key": m.key, "targetId": m.targetId, "score": score }
	return best


static func auto_fight(chars: Array, encounter: Dictionary, seed: int, opts := {}) -> Dictionary:
	var state = FQB.start_battle(chars, encounter, seed)
	var guard = 0
	while state.phase == "player" and state.actionCount <= FQB.B().maxActions and guard < 5000:
		guard += 1
		var a = smart_choose(state) if opts.get("smart") else auto_choose(state)
		FQB.act(state, a.key, a.targetId)
	return state


# ---------------------------------------------------------------- end-of-battle statistics (stats.js)

static func battle_stats(state: Dictionary) -> Dictionary:
	var rows = {}
	for a in state.allies:
		rows[a.id] = { "id": a.id, "name": a.name, "char": a.char, "dealt": 0.0, "taken": 0.0, "healed": 0.0, "actions": 0.0, "ultimates": 0.0, "kills": 0.0,
			"weakHits": 0.0, "biggest": 0.0, "boosted": 0.0, "shielded": 0.0 }
	var owners = {}
	var caster = null
	var enemy_damage = 0.0
	var is_enemy = func(id): return id is String and id.begins_with("enemy")
	for ev in state.events:
		match ev.type:
			"act":
				caster = ev.casterId if rows.has(ev.casterId) else null
				if caster != null and not ev.get("passive"):
					rows[caster].actions += 1
			"summon":
				owners[ev.id] = ev.ownerId
			"damage":
				var who = owners[ev.fromId] if ev.get("fromId") != null and owners.has(ev.fromId) else caster
				if rows.has(ev.targetId):
					rows[ev.targetId].taken += ev.amount
				elif who != null and rows.has(who) and is_enemy.call(ev.targetId):
					var r: Dictionary = rows[who]
					r.dealt += ev.amount
					r.biggest = max(r.biggest, ev.amount)
					if ev.weak:
						r.weakHits += 1
				for id in ev.get("boost", {}) if ev.get("boost") != null else {}:
					if rows.has(id):
						rows[id].boosted += ev.boost[id]
				for id in ev.get("shielded", {}) if ev.get("shielded") != null else {}:
					if rows.has(id):
						rows[id].shielded += ev.shielded[id]
				if not rows.has(ev.targetId) and is_enemy.call(ev.targetId):
					enemy_damage += ev.amount
			"down":
				if caster != null and is_enemy.call(ev.targetId):
					rows[caster].kills += 1
			"heal":
				var healer = ev.sourceId if ev.get("sourceId") != null and rows.has(ev.sourceId) else caster
				if healer != null and rows.has(ev.targetId):
					rows[healer].healed += ev.amount
	for a in state.allies:
		rows[a.id].ultimates = float(state.events.filter(func(e): return e.type == "act" and e.casterId == a.id and e.get("ult")).size())
	var list: Array = state.allies.map(func(a): return rows[a.id])
	var taken = 0.0
	var hp_left = 0.0
	var hp_max = 0.0
	for r in list:
		taken += r.taken
	for a in state.allies:
		hp_left += a.hp
		hp_max += a.maxHp
	return { "list": list, "totalDealt": enemy_damage, "totalTaken": taken, "actions": state.actionCount,
		"standing": state.allies.filter(func(a): return a.alive).size(), "hpLeft": hp_left, "hpMax": hp_max }


static func fight_tier(enc: Dictionary) -> String:
	return "Chaos" if enc.get("chaos") else "Hard" if enc.get("hardOf") else "Easy"


## What the score reads from a finished fight (state.track and the orb's events).
static func score_inputs(state: Dictionary) -> Dictionary:
	var tr: Dictionary = state.track
	var dead := func(id) -> bool:
		var u = FQB.find_unit(state.enemies, id)
		return u == null or not u.alive
	var mx := 0.0
	var now := 0.0
	for a in state.allies:
		mx += a.maxHp
		now += a.hp if a.alive else 0.0
	var threats: Array = tr.threats.values()
	return {
		"low": tr.low, "falls": tr.falls, "end": now / mx if mx else 0.0,
		"threats": threats.size(), "threatsOk": threats.filter(func(t): return t != "hit").size(),
		# a window the party had no turn in does not count
		"windows": tr.windows.filter(func(w): return w.acts > 0 or (w.open and dead.call(w.id))).size(),
		"windowsUsed": tr.windows.filter(func(w): return (dead.call(w.id) or (w.acts > 0 and w.hits * 2 >= w.acts)) if w.open else w.used).size(),
		"spGained": tr.spGained, "spWasted": tr.spWasted,
		"shatters": state.events.filter(func(e): return e.type == "orb" and e.what == "shatter").size(),
		"cataclysms": state.events.filter(func(e): return e.type == "cataclysm").size(),
	}


## The final score (victories only), out of 10,000, as stats.js (docs/BATTLE_DESIGN.md, "Scoring"). Each team is judged
## against what that team can do (FQData.SCORING, from tools/score-calibrate.js):
##   tempo    up to 3500: actions taken against the team's par
##   safety   up to 3500: the lowest the party's HP fell, less 10 points per ally down
##   mastery  up to 3000: heavy hits survived, exposed windows focused, SP not wasted, the orb shattered
static func battle_score(state: Dictionary, st: Dictionary) -> Dictionary:
	var enc: Dictionary = state.get("encounter", {})
	var cfg: Dictionary = FQData.SCORING
	var tier := fight_tier(enc)
	var fight = null
	for id in FQData.encounters:
		if FQU.same(FQData.encounters[id], enc):
			fight = cfg.fights.get(id)
			break
	if fight == null:
		var hp := 0.0
		for w in enc.get("waves", []):
			for id in w:
				var def = FQData.enemies.get(id)
				hp += float(def.stats.hp) if def != null else 0.0
		fight = { "par": float(enc.par) if enc.get("par") else maxf(8.0, FQU.round_js(hp / 120.0)), "low": cfg.defaultLow }
	var n := maxf(1.0, state.allies.size())   # the team: the mean of its members' pace (geometric) and guard
	var pace := 0.0
	var guard := 0.0
	for a in state.allies:
		pace += log(float(FQB.g(cfg.pace, a.name, 1.0)))
		guard += float(FQB.g(cfg.guard, a.name, 0.0))
	var par := FQU.round_js(fight.par * exp(pace / n))
	var keep := maxf(0.05, minf(0.9, fight.low + guard / n))   # what this team usually keeps at its lowest
	var m := score_inputs(state)
	var ratio := par / maxf(1.0, float(st.actions))
	var tempo := FQU.round_js(cfg.parts.tempo * clampf((ratio - cfg.tempoFloor) / (cfg.tempoFull - cfg.tempoFloor), 0.0, 1.0))
	var safety := FQU.round_js(cfg.parts.safety * clampf(cfg.safetyAt + (m.low - cfg.fallCost * m.falls - keep) / cfg.safetySpan, 0.0, 1.0))
	var parts := []
	if m.threats:
		parts.append(float(m.threatsOk) / m.threats)
	if m.windows:
		parts.append(float(m.windowsUsed) / m.windows)
	if m.spGained >= 3:
		parts.append(clampf(1.0 - 2.0 * m.spWasted / m.spGained, 0.0, 1.0))
	if m.shatters + m.cataclysms:
		parts.append(float(m.shatters) / (m.shatters + m.cataclysms))
	var sum := 0.0
	for x in parts:
		sum += x
	var mastery := FQU.round_js(cfg.parts.mastery * (sum / parts.size() if parts.size() else 1.0))
	var total := tempo + safety + mastery
	var gr: Array = cfg.grades[tier]
	var grade := "S" if total >= gr[0] else "A" if total >= gr[1] else "B" if total >= gr[2] else "C" if total >= gr[3] else "D"
	return { "total": total, "tempo": tempo, "safety": safety, "mastery": mastery, "grade": grade, "par": par, "keep": keep, "tier": tier, "inputs": m }
