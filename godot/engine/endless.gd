class_name FQEndless
## The Gauntlet (Endless mode) engine: js/engine/endless.js. A RUN is plain data (saved as JSON): the team, the round,
## the perks owned, every ally's HP and energy, the seed. A ROUND is one FQB battle with three extras, switched on by
## state.endless: a queue (a fallen enemy's spot takes the next one), bosses last (the round is won once every boss is
## down), and perks (FQItems), which work like passives. Normal fights have no state.endless.

const INF_MARK := "∞"
const MINI := "mini:"
const SUM_KEYS := ["dealt", "taken", "healed", "actions", "ultimates", "kills", "weakHits", "boosted", "shielded"]


static func E() -> Dictionary:
	return FQData.ENDLESS


static func ITEMS() -> Dictionary:
	return FQData.ENDLESS_ITEMS


static func living(list: Array) -> Array:
	return list.filter(func(u): return u.alive)


static func g(d, key, default = null):
	return FQB.g(d, key, default)


static func char_by_name(name):
	return FQData.character(name)


## A copy as JSON would make it (the JS engine copies runs that way): INF stays INF here.
static func jcopy(v):
	return v.duplicate(true) if v is Dictionary or v is Array else v


# ---------------------------------------------------------------- the run

static func new_run(team: Array, seed = null) -> Dictionary:
	FQData.ensure()
	if seed == null:
		seed = randi() % 1000000000
	var run := {
		"format": "floofquest-endless-run", "version": 1, "seed": seed, "rngState": int(seed) & 0xFFFFFFFF,
		"team": team.map(func(c): return c.name), "round": 1.0, "status": "fighting",
		"items": [], "allies": team.map(func(_c): return { "hp": null, "energy": 0.0, "alive": true, "charge": null, "effects": [] }),
		"sp": null, "summons": [], "actions": 0,
		"offer": null, "rerolled": false, "phoenixUsed": false, "decisions": [], "history": [],
		"startedAt": Time.get_datetime_string_from_system(true),
	}
	run.roundPlan = plan_round(run)
	return run


## What a round starts from (a Phoenix Feather burning mid-round must not change a replay of that round).
static func snapshot(run: Dictionary) -> Dictionary:
	return jcopy({ "items": run.items, "allies": run.allies, "sp": run.sp, "summons": run.summons, "actions": run.actions,
		"phoenixUsed": run.phoenixUsed, "feats": run.feats if run.get("feats") else { "rats": 0.0 } })


## JSON.stringify as the JS engine saves runs: Infinity becomes the marker (effects) or null; NaN and -Infinity become null.
static func _mark_inf(v, marker = INF_MARK):
	if v is float and (is_nan(v) or is_inf(v)):
		return marker if is_inf(v) and v > 0 else null
	if v is Dictionary:
		var o := {}
		for k in v:
			o[k] = _mark_inf(v[k], marker)
		return o
	if v is Array:
		return v.map(func(x): return _mark_inf(x, marker))
	return v


static func _unmark_inf(v):
	if v is String and v == INF_MARK:
		return INF
	if v is Dictionary:
		var o := {}
		for k in v:
			o[k] = _unmark_inf(v[k])
		return o
	if v is Array:
		return v.map(_unmark_inf)
	return v


## Everything on an ally carries into the next round (saved as JSON, so "lasts until removed" gets a marker),
## except [Venom]; effects counted on an enemy giver's turns count on the holder's own turns once the giver left.
static func pack_effects(effects: Array, ally_ids: Array) -> Array:
	var out := []
	for e in effects:
		if e.type == "venom":
			continue
		var o: Dictionary = e.duplicate(true)
		o.skipTick = false
		if g(e, "sourceId") and not ally_ids.has(e.sourceId):
			o.sourceId = null
			if o.get("tickOn") == "source":
				o.erase("tickOn")
		out.append(_mark_inf(o))
	return out


static func unpack_effects(list) -> Array:
	return _unmark_inf(jcopy(list)) if list != null else []


static func counts(run: Dictionary) -> Dictionary:
	var m := {}
	for id in run.items:
		m[id] = float(m.get(id, 0.0)) + 1.0
	return m


static func biome_of(round: float) -> Dictionary:
	return E().biomes[int(round - 1) % E().biomes.size()]


## Which enemies this round brings, in order (bosses last). Drawn once per round from the run's seed, then saved.
static func plan_round(run: Dictionary) -> Dictionary:
	var row: Dictionary = E().roundTable[int(min(run.round, E().roundTable.size())) - 1]
	var biome := biome_of(run.round)
	var r := FQRng.new(int(run.rngState))
	var minions := []
	for i in int(row.size - row.bosses):
		minions.append(r.pick(biome.enemies))
	var mini_at := int(E().fieldSize + floor(r.next() * (max(0, minions.size() - E().fieldSize) + 1)))
	minions.insert(min(mini_at, minions.size()), MINI + r.pick(biome.enemies))
	var boss_pool: Array = biome.bosses if biome.bosses.size() > 0 else E().anyBoss
	var bosses := []
	for i in int(row.bosses):
		var left: Array = (boss_pool if i == 0 else E().anyBoss).filter(func(b): return not bosses.has(b))
		bosses.append(r.pick(left if left.size() > 0 else E().anyBoss))
	run.rngState = r.state()
	return { "biome": biome.id, "queue": minions + bosses, "bosses": row.bosses, "scale": row.scale, "seed": floor(r.next() * 1e9) }


## A queue entry "mini:<id>" is that enemy as the round's mini-boss: a little tougher, and it drops a perk.
static func spawn(id: String, slot: int, scale) -> Dictionary:
	if not id.begins_with(MINI):
		return FQB.create_enemy(id, slot, 0, scale)
	var e := FQB.create_enemy(id.substr(MINI.length()), slot, 0, scale)
	var m: Dictionary = E().miniBoss.stats
	e.stats.hp = FQU.round_js(e.stats.hp * float(g(m, "hp", 1.0)))
	for k in ["atk", "matk"]:
		e.stats[k] = FQU.round_js(e.stats[k] * float(g(m, "atk", 1.0)))
	for k in ["def", "mdef"]:
		e.stats[k] = FQU.round_js(e.stats[k] * float(g(m, "def", 1.0)))
	e.hp = e.stats.hp
	e.maxHp = e.stats.hp
	e.mini = true
	return e


static func encounter_for(run: Dictionary) -> Dictionary:
	var plan: Dictionary = run.roundPlan
	if plan.get("encounter"):
		return plan.encounter
	var biome = null
	for b in E().biomes:
		if b.id == plan.biome:
			biome = b
	return { "name": "Round %s · %s" % [FQU.n(run.round), biome.name], "endless": true, "difficulty": null, "background": E().background,
		"scale": plan.scale, "waves": [plan.queue.slice(0, int(E().fieldSize))], "par": FQU.round_js(plan.queue.size() * 9.0) }


## Every ally's numbers for this run: base stats x perks.
static func ally_stats(run: Dictionary, base: Dictionary, name) -> Dictionary:
	var c := counts(run)
	var stats := base.duplicate()
	var mult := { "atk": 0.0, "matk": 0.0, "def": 0.0, "mdef": 0.0, "hp": 0.0 }
	var spd := 0.0
	for id in c:
		var it = ITEMS().get(id)
		if it == null or not it.get("stats"):
			continue
		if it.get("only") and g(it.only, "character") and name and it.only.character != name:
			continue
		for k in mult:
			mult[k] += float(g(it.stats, k, 0.0)) * c[id]
		spd += float(g(it.stats, "spd", 0.0)) * c[id]
	for k in mult:
		stats[k] = max(1.0, FQU.round_js(base[k] * (1.0 + mult[k])))
	stats.spd = base.spd + spd
	return stats


static func max_hp_of(run: Dictionary, i: int) -> float:
	return ally_stats(run, FQB.get_stats(char_by_name(run.team[i])), run.team[i]).hp


# ---------------------------------------------------------------- a round

## Start (or restart) the current round as a battle. opts.autoEnemies as in FQB.start_battle.
static func start_round(run: Dictionary, opts := {}) -> Dictionary:
	if run.get("roundStart"):
		var rs: Dictionary = jcopy(run.roundStart)
		for k in rs:
			run[k] = rs[k]
	else:
		run.roundStart = snapshot(run)
	var team: Array = run.team.map(char_by_name)
	var plan: Dictionary = run.roundPlan
	var enc := encounter_for(run)
	var c := counts(run)
	var setup := func(state: Dictionary):
		state.endless = { "run": run, "queue": plan.queue.slice(int(g(plan, "field", E().fieldSize))), "bossesTotal": plan.bosses, "bossesIn": float(g(plan, "bossesIn", 0.0)),
			"kills": 0.0, "arrivals": 0.0, "skillsUsed": 0.0, "secondWindUsed": false, "counts": c }
		state.maxSpBonus = max_sp_bonus(c)
		for i in state.allies.size():
			var a: Dictionary = state.allies[i]
			a.endlessBase = a.stats.duplicate()
			if a.get("stack"):
				a.endlessStackMax = a.stack.max
			a.stats = ally_stats(run, a.stats, a.name)
			a.maxHp = a.stats.hp
			var carry: Dictionary = run.allies[i]
			a.alive = carry.alive
			a.hp = 0.0 if not carry.alive else a.maxHp if carry.get("hp") == null else min(a.maxHp, carry.hp)
			a.energy = min(FQB.ult_cost(a), float(g(carry, "energy", 0.0)))
			a.mods = mods_for(state, a, c)
			a.energy = min(FQB.ult_cost(a), float(g(carry, "energy", 0.0)))
			if not a.alive:
				continue
			a.effects = unpack_effects(carry.get("effects"))
			if a.get("stack"):
				a.stack.max = tweak(state, a, "chargeMax:%s" % a.stack.id, a.stack.max)
			if a.get("stack") and carry.get("charge") != null:
				a.stack.count = min(a.stack.max, carry.charge)
			if carry.get("tailGauge") != null:
				a.tailGauge = carry.tailGauge
		for r in run.get("summons", []) if run.get("summons") != null else []:
			var host = null
			var owner = null
			for a in state.allies:
				if a.id == r.hostId and a.alive:
					host = a
				if a.id == r.ownerId and a.alive:
					owner = a
			if host != null and owner != null:
				var s: Dictionary = jcopy(r)
				s.effects = unpack_effects(r.get("effects"))
				state.summons.append(s)
		var seq := 0
		for r in state.summons:
			seq = max(seq, int(r.id.replace("summon", "")) + 1)
		state.summonSeq = seq
		state.sp = min(FQB.max_sp(state), state.sp if run.get("sp") == null else run.sp)
		state.actionCount = int(g(run, "actions", 0))
		state.endless.firstAction = state.actionCount
	return FQB.start_battle(team, enc, int(plan.seed), { "autoEnemies": opts.get("autoEnemies"), "setup": setup })


static func max_sp_bonus(c: Dictionary) -> float:
	var n := 0.0
	for id in c:
		n += float(g(ITEMS().get(id, {}), "maxSp", 0.0)) * c[id]
	return n


## The `mods` an ally carries for the round (read by the damage formula and healing).
static func mods_for(state: Dictionary, ally: Dictionary, c: Dictionary) -> Dictionary:
	var m := { "dealt": 0.0, "res": 0.0, "aoeRes": 0.0, "weak": 0.0, "healDone": 0.0, "healTaken": 0.0, "energyGain": 0.0, "ultCost": 1.0, "fns": [] }
	for id in c:
		var it = ITEMS().get(id)
		if it == null:
			continue
		var n: float = c[id]
		var mods: Dictionary = it.get("mods", {}) if it.get("mods") != null else {}
		for k in ["dealt", "res", "weak", "aoeRes", "healDone", "healTaken", "energyGain"]:
			m[k] += float(g(mods, k, 0.0)) * n
		if g(mods, "ultCost"):
			m.ultCost *= pow(mods.ultCost, n)
		if g(it, "tankRes") and ally.role == "Tank":
			m.res += it.tankRes
		if it.get("healBonus") and ally.name == it.healBonus.character:
			m.healDone += it.healBonus.value
		if FQItems.DEALT.has(id):
			var f: Callable = FQItems.DEALT[id]
			m.fns.append(func(caster, ability, target, element): return f.call(n, caster, ability, target, element, state))
	return m


# ---------------------------------------------------------------- hooks called from FQB (only when state.endless is set)

static func item_hooks(state: Dictionary, name: String, args: Array) -> void:
	var en: Dictionary = state.endless
	var c: Dictionary = en.counts
	if name == "waveStart" and not en.get("started"):
		en.started = true
		for id in c:
			var h = FQItems.hooks(id)
			if h != null and h.has("roundStart"):
				h.roundStart.call(state, c[id], [])
	if name == "kill":
		en.kills += 1
		var dead = args[1]
		if dead != null and dead.get("boss"):
			en.lastBossByRats = FQU.truthy(state.get("ratBlast"))
		if dead != null and dead.get("mini") and not dead.get("dropped"):
			dead.dropped = true
			en.drops = float(g(en, "drops", 0.0)) + 1
			en.dropsPending = float(g(en, "dropsPending", 0.0)) + 1
			FQB.log_line(state, "  %s drops a perk!" % dead.name)
			FQB.emit(state, { "type": "drop", "targetId": dead.id })
	for id in c:
		var h = FQItems.hooks(id)
		if h != null and h.has(name):
			h[name].call(state, c[id], args)


static func dealt_bonus(caster: Dictionary, ability: Dictionary, target: Dictionary, element) -> float:
	var s: float = caster.mods.dealt
	for f in caster.mods.fns:
		s += float(f.call(caster, ability, target, element))
	return s


## A perk's `tweaks` change a number (or a rule) of a kit, in the Gauntlet only.
static func tweak(state, unit, key: String, value):
	if state == null or not state.get("endless"):
		return value
	for id in state.endless.counts:
		var t = FQItems.tweaks(id)
		if t != null and t.has(key):
			value = t[key].call(value, unit if unit != null else {}, state.endless.counts[id], state)
	return value


static func heal_mod(caster, target: Dictionary, amount: float) -> float:
	var k: float = 1.0 + (float(g(caster.mods, "healDone", 0.0)) if caster != null and caster.get("mods") else 0.0) + (float(g(target.mods, "healTaken", 0.0)) if target.get("mods") else 0.0)
	return max(0.0, FQU.round_js(amount * k))


## What a skill costs with perks: Golden Acorn (every 3rd skill is free), Fortune Cookie (a chance), Blood Pact (1 SP less).
static func cost_hook(state: Dictionary, unit: Dictionary, key: String, entry: Dictionary) -> float:
	var cost := FQB.ability_cost(unit, entry.ability)
	if not key.begins_with("move"):
		return cost
	var en: Dictionary = state.endless
	var c: Dictionary = en.counts
	en.skillsUsed += 1
	if cost > 0 and c.get("goldenAcorn") and int(en.skillsUsed) % 3 == 0:
		flash(state, "goldenAcorn", "Free skill!")
		return 0.0
	if cost > 0 and c.get("fortuneCookie") and state.rng.next() * 100.0 < ITEMS().fortuneCookie.freeSkillChance:
		flash(state, "fortuneCookie", "Free skill!")
		return 0.0
	if c.get("bloodPact"):
		return max(0.0, cost - 1)
	return cost


static func flash(state: Dictionary, id: String, say := "") -> void:
	FQB.log_line(state, "  Item: %s%s" % [ITEMS()[id].name, (" (%s)" % say) if say != "" else ""])
	FQB.emit(state, { "type": "item", "id": id, "name": ITEMS()[id].name, "say": say })


## An ally just fell. Second Wind (once per round) gets them back up.
static func ally_down(state: Dictionary, ally: Dictionary) -> void:
	var en: Dictionary = state.endless
	if not en.counts.get("secondWind") or en.secondWindUsed:
		return
	en.secondWindUsed = true
	revive(state, ally, 0.3)
	flash(state, "secondWind", "%s gets back up" % ally.name)


static func revive(state: Dictionary, ally: Dictionary, share: float) -> void:
	ally.alive = true
	ally.hp = max(1.0, FQU.round_js(ally.maxHp * share))
	ally.dist = float(FQB.B().turnDistance)
	FQB.log_line(state, "  %s gets back up with %s HP" % [ally.name, FQU.n(ally.hp)])
	FQB.emit(state, { "type": "revive", "targetId": ally.id, "hpAfter": ally.hp })


## After every action: the party's fate, reinforcements, and the end of the round. Returns true when the round is over.
static func check_round(state: Dictionary) -> bool:
	var en: Dictionary = state.endless
	var run: Dictionary = en.run
	if living(state.allies).is_empty():
		if en.counts.get("phoenixFeather") and not run.phoenixUsed:
			run.phoenixUsed = true
			flash(state, "phoenixFeather", "Everyone gets back up!")
			for a in state.allies:
				revive(state, a, 0.5)
			run.items = run.items.filter(func(id): return id != "phoenixFeather")
			en.counts = counts(run)
			return false
		state.phase = "lost"
		state.result = "lost"
		FQB.log_line(state, "Defeat")
		FQB.emit(state, { "type": "end", "result": "lost" })
		return true
	for slot in state.enemies.size():
		var e: Dictionary = state.enemies[slot]
		if e.alive or en.queue.is_empty():
			continue
		var id: String = en.queue.pop_front()
		en.arrivals += 1
		var fresh := spawn(id, slot, state.encounter.get("scale"))
		fresh.id = "enemy%dr%s" % [slot, FQU.n(en.arrivals)]
		state.enemies[slot] = fresh
		if fresh.boss:
			en.bossesIn += 1
		FQB.log_line(state, "%s drops in" % fresh.name)
		FQB.emit(state, { "type": "reinforce", "slot": slot, "id": fresh.id, "name": fresh.name, "title": fresh.get("title"), "boss": fresh.boss, "mini": FQU.truthy(fresh.get("mini")), "left": en.queue.size() })
		FQB.plan_intent(state, fresh)
		item_hooks(state, "enemyArrives", [fresh])
		if float(g(en, "dropsPending", 0.0)) > 0:
			if not en.get("lateArrivals"):
				en.lateArrivals = []
			en.lateArrivals.append(fresh.id)
	var bosses_down: bool = en.bossesTotal > 0 and en.bossesIn >= en.bossesTotal and en.queue.is_empty() and not state.enemies.any(func(x): return x.alive and x.boss)
	if bosses_down or living(state.enemies).is_empty():
		var fleeing := living(state.enemies)
		for e in fleeing:
			e.alive = false
			FQB.emit(state, { "type": "flee", "targetId": e.id })
		if fleeing.size() > 0:
			FQB.log_line(state, "%s flee%s" % [", ".join(fleeing.map(func(e): return e.name)), "s" if fleeing.size() == 1 else ""])
		state.phase = "won"
		state.result = "won"
		FQB.log_line(state, "Round %s cleared" % FQU.n(run.round))
		FQB.emit(state, { "type": "end", "result": "won" })
		return true
	return false


## SP from a perk (Head Start, Spoils, Loose Change): up to the max.
static func add_sp(state: Dictionary, n: float) -> void:
	state.sp = min(FQB.max_sp(state), state.sp + n)


static func debuff(state: Dictionary, enemy: Dictionary, effects: Array) -> void:
	for e in effects:
		FQB.apply_effect(state, null, enemy, e)


## lethal: may take it to 0 (Guillotine: only from inside a hit, which then handles the defeat)
static func chip(state: Dictionary, enemy: Dictionary, amount: float, lethal := false) -> void:
	enemy.hp = max(0.0 if lethal else 1.0, enemy.hp - amount)
	FQB.log_line(state, "  %s loses %s HP" % [enemy.name, FQU.n(amount)])
	FQB.emit(state, { "type": "damage", "targetId": enemy.id, "amount": amount, "weak": false, "element": "None", "hpAfter": enemy.hp, "shieldAfter": FQB.shield_total(enemy), "item": true })


static func shield(state: Dictionary, ally: Dictionary, value: float) -> void:
	var have = FQB.find_effect(ally, "shield")
	if have != null:
		have.value = max(have.value, value)
	else:
		ally.effects.append({ "type": "shield", "value": value, "turns": INF, "buffKey": "shield", "name": "Shield", "good": true, "icon": "shield", "sourceId": null })
	FQB.emit(state, { "type": "effect", "targetId": ally.id, "label": "Shield", "kind": "gain", "name": "Shield", "good": true, "shieldAfter": FQB.shield_total(ally) })


# ---------------------------------------------------------------- between rounds

static func add_stats(run: Dictionary, state: Dictionary) -> void:
	var st := FQAuto.battle_stats(state)
	if not run.get("stats"):
		run.stats = { "allies": run.team.map(func(_n):
			var a := { "biggest": 0.0 }
			for k in SUM_KEYS:
				a[k] = 0.0
			return a), "totalDealt": 0.0, "totalTaken": 0.0 }
	var t: Dictionary = run.stats
	for i in st.list.size():
		if i >= t.allies.size():
			continue
		var a: Dictionary = t.allies[i]
		var r: Dictionary = st.list[i]
		for k in SUM_KEYS:
			a[k] += float(g(r, k, 0.0))
		a.biggest = max(a.biggest, float(g(r, "biggest", 0.0)))
	t.totalDealt += st.totalDealt
	t.totalTaken += st.totalTaken
	run.lastRoundStats = { "dealt": st.totalDealt, "taken": st.totalTaken }


## Call once the round's battle is over: saves HP and energy into the run, then ends the run or opens the perk pick.
static func end_round(run: Dictionary, state: Dictionary) -> Dictionary:
	run.decisions = []
	run.roundStart = null
	var ally_ids: Array = state.allies.map(func(a): return a.id) + state.summons.map(func(r): return r.id)
	for i in state.allies.size():
		var a: Dictionary = state.allies[i]
		var o := { "hp": a.hp if a.alive else 0.0, "energy": a.energy if a.alive else 0.0, "alive": a.alive,
			"charge": a.stack.count if a.alive and a.get("stack") else null }
		if a.alive and a.get("tailGauge") != null:
			o.tailGauge = a.tailGauge
		o.effects = pack_effects(a.effects, ally_ids) if a.alive else []
		run.allies[i] = o
	run.sp = state.sp
	run.actions = state.actionCount
	var summons := []
	for r in state.summons:
		if not r.alive:
			continue
		var plain := {}
		for k in r:
			if k != "squad":
				plain[k] = r[k]
		var o: Dictionary = _mark_inf(plain, null)
		o.effects = pack_effects(r.get("effects", []) if r.get("effects") != null else [], ally_ids)
		summons.append(o)
	run.summons = summons
	add_stats(run, state)
	if not run.get("feats"):
		run.feats = { "rats": 0.0 }
	run.feats.rats += float(g(state.endless, "ratsBlown", 0.0))
	if not run.feats.get("bigHit"):
		run.feats.bigHit = {}
	for name in state.endless.get("bigHit", {}) if state.endless.get("bigHit") != null else {}:
		run.feats.bigHit[name] = max(float(g(run.feats.bigHit, name, 0.0)), state.endless.bigHit[name])
	if not run.feats.get("used"):
		run.feats.used = {}
	for k in state.endless.get("used", {}) if state.endless.get("used") != null else {}:
		run.feats.used[k] = float(g(run.feats.used, k, 0.0)) + state.endless.used[k]
	if state.result == "won" and run.round >= E().rounds:
		run.feats.lastBossByRats = FQU.truthy(state.endless.get("lastBossByRats"))
	if state.result != "won":
		run.status = "lost"
		return run
	if state.result == "won" and run.round >= E().rounds:
		run.miniDrops = float(g(run, "miniDrops", 0.0)) + float(g(state.endless, "drops", 0.0))
	if run.get("mode") != "ascension":
		run.history.append({ "round": run.round, "biome": run.roundPlan.get("biome"), "actions": state.actionCount - float(g(state.endless, "firstAction", 0.0)),
			"standing": living(state.allies).size(), "dealt": run.lastRoundStats.dealt if run.get("lastRoundStats") else 0.0,
			"taken": run.lastRoundStats.taken if run.get("lastRoundStats") else 0.0 })
	var c := counts(run)
	for i in run.allies.size():
		var a: Dictionary = run.allies[i]
		if not a.alive:
			continue
		var mx := max_hp_of(run, i)
		for id in c:
			var h = FQItems.hooks(id)
			if h != null and h.has("betweenRounds"):
				h.betweenRounds.call(run, c[id], [a, mx])
	if run.get("mode") == "ascension":
		return FQAscension.after_fight(run, state)
	if run.round >= E().rounds:
		run.status = "won"
		return run
	run.status = "picking"
	var queue := []
	for i in int(g(state.endless, "dropsPending", 0.0)):
		queue.append("mini")
	queue.append("round")
	run.pickQueue = queue
	run.miniDrops = float(g(run, "miniDrops", 0.0)) + float(g(state.endless, "drops", 0.0))
	run.rerolled = false
	run.offer = roll_offer(run, false, run.pickQueue[0])
	return run


## Can this perk be offered right now?
static func offerable(run: Dictionary, id: String) -> bool:
	var it: Dictionary = ITEMS()[id]
	if run.items.has(id):
		return false
	if it.get("only"):
		var names: Array = run.team.duplicate()
		for x in run.get("reserve", []) if run.get("reserve") != null else []:
			names.append(x.name)
		if g(it.only, "character") and not names.has(it.only.character):
			return false
		var team: Array = names.map(char_by_name)
		if g(it.only, "role") and not team.any(func(c): return c.role == it.only.role):
			return false
		if g(it.only, "element") and not team.any(func(c): return c.element == it.only.element):
			return false
	return true


static func tier_chances(round: float, source := "round") -> Dictionary:
	var t: Array = E().miniTierChances if source == "mini" else E().tierChances
	return t[int(min(round, t.size())) - 1]


static func roll_tier(r: FQRng, round: float, source: String) -> String:
	var tc := tier_chances(round, source)
	var chances := []
	var total := 0.0
	for id in tc:
		if tc[id] > 0:
			chances.append([id, tc[id]])
			total += tc[id]
	var roll := r.next() * total
	for pair in chances:
		roll -= pair[1]
		if roll < 0:
			return pair[0]
	return chances[chances.size() - 1][0]


## 3 perks of one rarity. source: "round" (after Rounds 3, 6 and 9 always Prismatic) or "mini" (a mini-boss drop).
static func roll_offer(run: Dictionary, prismatic := false, source := "round", exclude := []) -> Dictionary:
	var r := FQRng.new(int(run.rngState))
	if source == "round" and E().prismaticAfterRounds.has(run.round):
		prismatic = true
	var tier: String = "prismatic" if prismatic else roll_tier(r, run.round, source)
	var pool := func(t: String) -> Array:
		var ids := ITEMS().keys().filter(func(id): return ITEMS()[id].tier == t and offerable(run, id) and not exclude.has(id))
		return r.shuffle(ids)
	var fallback = { "bronze": ["bronze", "silver", "gold"], "silver": ["silver", "gold", "bronze"], "gold": ["gold", "silver", "bronze"] }.get(tier)
	if fallback != null:
		var found = null
		for t in fallback:
			if pool.call(t).size() >= E().offerSize:
				found = t
				break
		if found != null:
			tier = found
	var ids: Array = pool.call(tier).slice(0, int(E().offerSize))
	if tier == "prismatic" and ids.size() < E().offerSize:
		ids = ids + pool.call("gold").slice(0, int(E().offerSize) - ids.size())
		if not ids.any(func(id): return ITEMS()[id].tier == "prismatic"):
			tier = "gold"
	run.rngState = r.state()
	return { "tier": tier, "items": ids, "guaranteed": prismatic, "source": source }


static func can_reroll(run: Dictionary) -> bool:
	return FQU.truthy(run.get("offer")) and not run.rerolled and run.offer.tier != "prismatic"


static func reroll(run: Dictionary) -> Dictionary:
	if not can_reroll(run):
		return run
	run.rerolled = true
	var mid = run.offer.get("mid")
	run.offer = roll_offer(run, run.offer.guaranteed, g(run.offer, "source", "round"), run.offer.items)
	if mid:
		run.offer.mid = true
	return run


## Take one offered perk and move on (to the next pick, or the next round).
static func pick(run: Dictionary, id: String) -> Dictionary:
	assert(run.status == "picking" and run.offer.items.has(id), "That item is not on offer")
	var before := []
	for i in run.allies.size():
		before.append(max_hp_of(run, i))
	run.items.append(id)
	var h = FQItems.hooks(id)
	for i in run.allies.size():
		var a: Dictionary = run.allies[i]
		if not a.alive:
			continue
		var after := max_hp_of(run, i)
		var hp: float = before[i] if a.get("hp") == null else a.hp
		a.hp = max(1.0, min(after, hp + max(0.0, after - before[i])))
		if h != null and h.has("betweenRounds"):
			h.betweenRounds.call(run, 1.0, [a, after])
	var queue: Array = run.pickQueue if run.get("pickQueue") else ["round"]
	if queue.size() > 1:
		queue.pop_front()
		run.pickQueue = queue
		run.rerolled = false
		run.offer = roll_offer(run, false, queue[0])
		return run
	run.pickQueue = null
	run.offer = null
	run.round += 1
	run.status = "fighting"
	run.roundPlan = plan_round(run)
	return run


# ---------------------------------------------------------------- a mini-boss drop, taken mid-round

static func open_drop(run: Dictionary) -> Dictionary:
	if run.get("offer") and run.offer.get("mid"):
		return run
	run.rerolled = false
	run.offer = roll_offer(run, false, "mini")
	run.offer.mid = true
	return run


## The perk works from now on: stats (Max HP with HP), mods, SP cap and kit tweaks. Its round-start effects wait.
static func apply_drop(state: Dictionary, id: String) -> void:
	var en: Dictionary = state.endless
	var run: Dictionary = en.run
	run.items.append(id)
	en.counts = counts(run)
	en.dropsPending = max(0.0, float(g(en, "dropsPending", 0.0)) - 1)
	var h = FQItems.hooks(id)
	if h != null and h.has("enemyArrives"):
		for eid in en.get("lateArrivals", []) if en.get("lateArrivals") != null else []:
			for e in state.enemies:
				if e.id == eid and e.alive:
					h.enemyArrives.call(state, 1.0, [e])
					break
	if not en.dropsPending:
		en.lateArrivals = []
	state.maxSpBonus = max_sp_bonus(en.counts)
	for a in state.allies:
		if not a.get("endlessBase"):
			continue
		var old_max: float = a.maxHp
		a.stats = ally_stats(run, a.endlessBase, a.name)
		a.maxHp = a.stats.hp
		if a.alive:
			a.hp = max(1.0, min(a.maxHp, a.hp + max(0.0, a.maxHp - old_max)))
		a.mods = mods_for(state, a, en.counts)
		if a.get("stack") and a.get("endlessStackMax") != null:
			a.stack.max = tweak(state, a, "chargeMax:%s" % a.stack.id, a.endlessStackMax)
	flash(state, id, "")


static func take_drop(state: Dictionary, id: String) -> Dictionary:
	var run: Dictionary = state.endless.run
	assert(run.get("offer") and run.offer.get("mid") and run.offer.items.has(id), "That perk is not on offer")
	apply_drop(state, id)
	run.decisions.append(["perk", id])
	run.offer = null
	run.rerolled = false
	return state


## Resume a saved round: start it again and replay the choices made so far (the engine is deterministic).
static func resume_round(run: Dictionary, opts := {}) -> Dictionary:
	var state := start_round(run, { "autoEnemies": false })
	var d: Array = run.decisions
	var i := [0]
	var waiting := func(): return float(g(state.endless, "dropsPending", 0.0)) > 0
	var perks := func():
		while waiting.call() and i[0] < d.size() and d[i[0]][0] == "perk":
			apply_drop(state, d[i[0]][1])
			i[0] += 1
	var enemies := func():
		while state.phase == "enemy" and not waiting.call():
			FQB.step_enemy(state)
			perks.call()
	enemies.call()
	while i[0] < d.size() and state.phase == "player" and not waiting.call():
		var key = d[i[0]][0]
		if key == "perk":
			i[0] += 1
			continue
		var ok := false
		for entry in FQB.get_actions(state):
			if entry.key == key and entry.usable:
				ok = true
		if not ok:
			break
		FQB.act(state, key, d[i[0]][1])
		i[0] += 1
		perks.call()
		enemies.call()
	state.autoEnemies = opts.get("autoEnemies") != false
	return state


# ---------------------------------------------------------------- saving (user://)

const SAVE_PATH := "user://endless-run.json"
static var nosave := false   # tests and screenshots: never touch the player's saved run


static func save(run: Dictionary) -> void:
	if run.get("mode") == "ascension":   # an Ascension fight: the climb's own save
		FQAscension.save(run)
		return
	if nosave:
		return
	var f := FileAccess.open(SAVE_PATH, FileAccess.WRITE)
	if f != null:
		f.store_string(JSON.stringify(_mark_inf(run, null)))


static func load_run():
	if not FileAccess.file_exists(SAVE_PATH):
		return null
	var run = JSON.parse_string(FileAccess.get_file_as_string(SAVE_PATH))
	if run is Dictionary and run.get("format") == "floofquest-endless-run" and (run.status == "fighting" or run.status == "picking"):
		return run
	return null


static func clear() -> void:
	if not nosave and FileAccess.file_exists(SAVE_PATH):
		DirAccess.remove_absolute(SAVE_PATH)


static func item_icon(id: String) -> String:
	return E().icons[ITEMS()[id].tier]
