class_name FQAscension
## Ascension mode engine: js/engine/ascension.js (numbers in data/ascension.json).
## A RUN climbs the mountain act by act. Each act is a map of nodes on `floors` rows joined by paths, then a boss.
## Fights are Gauntlet rounds (FQEndless) with a fixed plan: the run is a Gauntlet run with mode "ascension" plus
##   leader, team/allies/reserve, act, biome, path, map, pos, visited, gold, status, after, recruitOffer, event, shop, campfire.
## status: recruit | world | map | fighting | picking | campfire | event | merchant | won | lost
## A move that is not allowed (the JS engine throws) reports an error and changes nothing.

const DEALS := ["Fighter", "Mage", "Saboteur"]


static func A() -> Dictionary:
	return FQData.ASCENSION


static func ITEMS() -> Dictionary:
	return FQData.ENDLESS_ITEMS


static func fresh_ally() -> Dictionary:
	return { "hp": null, "energy": 0.0, "alive": true, "charge": null, "effects": [] }


## A whole number from a to b.
static func rint(r: FQRng, a, b) -> float:
	return a + floor(r.next() * (b - a + 1))


static func _rng(run: Dictionary) -> FQRng:
	return FQRng.new(int(run.rngState))


static func _save_rng(run: Dictionary, r: FQRng) -> void:
	run.rngState = r.state()


## +x.toFixed(3)
static func fixed3(x: float) -> float:
	var s: String = "%.3f" % x
	var neg := s.begins_with("-")
	var digits := s.replace("-", "").replace(".", "")
	return (-1.0 if neg else 1.0) * float(digits.to_int()) / 1000.0


static func _fail(why: String) -> bool:
	push_error(why)
	return false


# ---------------------------------------------------------------- the run

static func new_run(leader: String, seed = null) -> Dictionary:
	FQData.ensure()
	if seed == null:
		seed = randi() % 1000000000
	var first: String = A().route[0][0]
	var run := {
		"format": "floofquest-ascension-run", "mode": "ascension", "version": 1, "seed": seed, "rngState": int(seed) & 0xFFFFFFFF,
		"leader": leader, "team": [leader], "allies": [fresh_ally()], "reserve": [],
		"act": 0.0, "biome": first, "path": [first], "map": null, "pos": null, "visited": [], "gold": A().gold.start,
		"status": "recruit", "after": ["map"], "recruitOffer": null,
		"round": 1.0, "items": [], "sp": null, "summons": [], "actions": 0.0, "offer": null, "rerolled": false, "phoenixUsed": false,
		"decisions": [], "history": [], "roundPlan": null, "startedAt": Time.get_datetime_string_from_system(true),
	}
	run.map = make_map(run)
	run.recruitOffer = roll_recruits(run)
	return run


static func playable() -> Array:
	return FQData.characters.filter(func(c): return FQData.ALPHA.is_empty() or FQData.ALPHA.characters.has(c.name))


## Who could join: the playable characters not with the party yet. A party with no one who deals damage always gets
## a Fighter, Mage or Saboteur among the offers.
static func roll_recruits(run: Dictionary) -> Array:
	var r := _rng(run)
	var have: Array = run.team + run.reserve.map(func(x): return x.name)
	var pool: Array = r.shuffle(playable().filter(func(c): return not have.has(c.name)))
	var out: Array = pool.slice(0, int(A().recruitOffer))
	var party: Array = run.team.map(FQData.character)
	if not party.any(func(c): return DEALS.has(c.role)) and not out.any(func(c): return DEALS.has(c.role)):
		for c in pool:
			if DEALS.has(c.role):
				out = out.slice(0, out.size() - 1) + [c]
				break
	_save_rng(run, r)
	return out.map(func(c): return c.name)


## Take a recruit (or none: name null). A party of fewer than 3 takes them in; a full one puts them in the reserve.
static func recruit(run: Dictionary, name) -> Dictionary:
	if run.status != "recruit":
		_fail("No one to recruit right now")
		return run
	if name != null:
		if not run.recruitOffer.has(name):
			_fail("That character is not on offer")
			return run
		if run.team.size() < 3:
			run.team.append(name)
			run.allies.append(fresh_ally())
		else:
			run.reserve.append(FQU.merged({ "name": name }, fresh_ally()))
		run.summons = []
	run.recruitOffer = null
	return advance(run)


## What comes next once a screen is done.
static func advance(run: Dictionary) -> Dictionary:
	var step = run.after.pop_front() if run.get("after") != null and run.after.size() > 0 else null
	if step != "pick":
		run.offer = null
	run.rerolled = false
	if step == null or step == "map":
		run.status = "map"
		return run
	if step == "recruit":
		if run.team.size() + run.reserve.size() >= 5:
			return advance(run)
		run.recruitOffer = roll_recruits(run)
		run.status = "recruit" if run.recruitOffer.size() > 0 else "map"
		if run.recruitOffer.is_empty():
			return advance(run)
		return run
	if step == "world":
		return next_act(run)
	if step == "pick":
		run.status = "picking"
		return run
	if step.begins_with("pick:"):
		run.offer = roll_offer(run, "event", step.substr(5))
		run.status = "picking"
		return run
	if step.begins_with("fight:"):
		var n: Dictionary = node_of(run, run.pos).duplicate(true)
		n.type = step.substr(6)
		run.roundPlan = plan_fight(run, n)
		run.roundPlan.after = run.after.duplicate() if run.after.size() > 0 else null
		run.after = []
		run.decisions = []
		run.roundStart = null
		run.status = "fighting"
		return run
	run.status = step
	return run


# ---------------------------------------------------------------- the act map

static func make_map(run: Dictionary) -> Dictionary:
	var r := _rng(run)
	var F := int(A().floors)
	var W := int(A().lanes)
	var rules: Dictionary = A().nodeRules
	var cells := {}   # "floor:lane" -> { floor, lane, next: [lanes] }
	var cell := func(f: int, l: int) -> Dictionary:
		var key := "%d:%d" % [f, l]
		if not cells.has(key):
			cells[key] = { "floor": f, "lane": l, "next": [] }
		return cells[key]
	var edge := func(f: int, a: int, b: int) -> bool:
		var key := "%d:%d" % [f, a]
		return cells.has(key) and cells[key].next.has(b)
	for p in int(A().paths):
		var lane: int = (0 if p == 0 else W - 1) if p < 2 else int(rint(r, 0, W - 1))
		cell.call(0, lane)
		for f in F - 1:
			var cand := [lane - 1, lane, lane + 1].filter(func(l): return l >= 0 and l < W \
				and not (l == lane + 1 and edge.call(f, lane + 1, lane)) and not (l == lane - 1 and edge.call(f, lane - 1, lane)))
			var moves: Array = r.shuffle(cand)
			var to: int = moves[0]
			var c: Dictionary = cell.call(f, lane)
			if not c.next.has(to):
				c.next.append(to)
			cell.call(f + 1, to)
			lane = to
	var list: Array = FQU.sorted(cells.values(), func(a, b): return (a.floor - b.floor) if a.floor != b.floor else (a.lane - b.lane))
	var nodes := []
	for i in list.size():
		nodes.append({ "id": "n%d" % i, "floor": float(list[i].floor), "lane": float(list[i].lane), "type": "battle", "next": [] })
	var id_of := func(f, l) -> String:
		for n in nodes:
			if n.floor == f and n.lane == l:
				return n.id
		return ""
	for i in list.size():
		var lanes: Array = list[i].next.duplicate()
		lanes.sort_custom(func(a, b): return str(a) < str(b))   # JS sorts these as text
		nodes[i].next = lanes.map(func(l): return id_of.call(float(list[i].floor + 1), float(l)))
	var boss := { "id": "boss", "floor": float(F), "lane": (W - 1) / 2.0, "type": "boss", "next": [] }
	for n in nodes:
		if n.floor == F - 1:
			n.next = [boss.id]
	var parents := func(n: Dictionary) -> Array:
		return nodes.filter(func(p): return p.next.has(n.id))
	var weights: Dictionary = rules.weights
	var roll := func() -> String:
		var total := 0.0
		for t in weights:
			total += weights[t]
		var x := r.next() * total
		for t in weights:
			x -= weights[t]
			if x < 0:
				return t
		return "battle"
	var not_first_two: Array = rules.get("notFirstTwo", []) if rules.get("notFirstTwo") != null else []
	var no_repeat: Array = rules.get("noRepeat", []) if rules.get("noRepeat") != null else []
	for n in nodes:
		if n.floor == 0:
			n.type = rules.firstFloor
			continue
		if n.floor == F - 1:
			n.type = rules.lastFloor
			continue
		if n.floor == rules.treasureFloor:
			n.type = "treasure"
			continue
		for tries in 12:
			var t: String = roll.call()
			if t == "elite" and n.floor < rules.eliteFrom:
				continue
			if not_first_two.has(t) and n.floor < 2:
				continue
			if t == "campfire" and n.floor >= F - 2:
				continue
			if no_repeat.has(t) and parents.call(n).any(func(p): return p.type == t):
				continue
			if t == "treasure":
				continue
			n.type = t
			break
	_save_rng(run, r)
	return { "nodes": nodes + [boss], "boss": boss.id }


static func node_of(run: Dictionary, id):
	for n in run.map.nodes:
		if n.id == id:
			return n
	return null


## The nodes the party can move to now.
static func choices(run: Dictionary) -> Array:
	if run.status != "map":
		return []
	if run.pos == null:
		return run.map.nodes.filter(func(n): return n.floor == 0).map(func(n): return n.id)
	return node_of(run, run.pos).next.duplicate()


## Move to a node and open what is there.
static func enter(run: Dictionary, id: String) -> Dictionary:
	if not choices(run).has(id):
		_fail("That node is not reachable")
		return run
	var n: Dictionary = node_of(run, id)
	run.pos = id
	run.visited.append(id)
	if n.type == "battle" or n.type == "elite" or n.type == "boss":
		run.roundPlan = plan_fight(run, n)
		run.status = "fighting"
		run.decisions = []
		run.roundStart = null
		return run
	if n.type == "campfire":
		run.campfire = { "revived": revive_fallen(run), "done": false }
		run.status = "campfire"
		return run
	if n.type == "treasure":
		run.offer = roll_offer(run, "treasure")
		run.found = add_gold(run, A().gold.treasure)
		run.after = ["map"]
		run.status = "picking"
		return run
	if n.type == "mystery" or n.type == "shrine":
		run.event = roll_shrine(run) if n.type == "shrine" else roll_event(run)
		run.after = []
		run.status = "event"
		return run
	if n.type == "merchant":
		run.shop = roll_shop(run)
		run.after = []
		run.status = "merchant"
		return run
	return advance(run)


# ---------------------------------------------------------------- fights

## The difficulty of a node: a level from 1 (the first fight) to about 10 (the summit's boss).
static func level_of(act: float, floor_: float) -> float:
	return 1.0 + act * A().levelPerAct + floor_ * A().levelPerFloor


## The Gauntlet's round-table scale at a level.
static func scale_at(level: float) -> Dictionary:
	var t: Array = FQData.ENDLESS.roundTable
	var i := int(max(0, min(t.size() - 2, floor(level) - 1)))
	var k := level - 1 - i
	var a: Dictionary = t[i].scale
	var b: Dictionary = t[i + 1].scale
	var out := {}
	for key in ["hp", "atk", "def", "spd"]:
		out[key] = fixed3(a[key] + (b[key] - a[key]) * k)
	out.boss = { "hp": fixed3(a.boss.hp + (b.boss.hp - a.boss.hp) * min(1.0, k)) }
	return out


static func plan_fight(run: Dictionary, n: Dictionary) -> Dictionary:
	var r := _rng(run)
	var biome: Dictionary = A().biomes[run.biome]
	var cfg: Dictionary = A().fight[n.type]
	var scale := scale_at(level_of(run.act, A().floors if n.type == "boss" else n.floor))
	var size = A().partySize.get(str(min(3, run.team.size())))
	if not size:
		size = 1.0
	scale.hp *= size
	scale.atk *= size
	var bm: Dictionary = biome.get("mult", {}) if biome.get("mult") != null else {}
	for k in bm:
		scale[k] = float(FQB.g(scale, k, 1.0)) * bm[k]
	var cs: Dictionary = cfg.get("stats", {}) if cfg.get("stats") != null else {}
	for k in cs:
		if k != "hp" or n.type != "boss":
			scale[k] = float(FQB.g(scale, k, 1.0)) * cs[k]
	if n.type == "boss":
		scale.boss.hp *= float(FQB.g(cs, "hp", 1.0))
	for k in ["hp", "atk", "def", "spd"]:
		scale[k] = fixed3(scale[k])
	var first := []
	var queue := []
	var bosses_total := 0.0
	var bosses_in := 0.0
	if n.type == "boss":
		first = [r.pick(biome.enemies), biome.boss, r.pick(biome.enemies)]
		bosses_total = 1.0
		bosses_in = 1.0
	else:
		for i in int(rint(r, cfg.enemies[0], cfg.enemies[1])):
			first.append(r.pick(biome.enemies))
		for i in int(rint(r, cfg.queueExtra[0], cfg.queueExtra[1])):
			queue.append(r.pick(biome.enemies))
	var final_boss: bool = n.type == "boss" and run.act == A().route.size() - 1
	var label: String = FQData.enemies[biome.boss].name if n.type == "boss" else "Elite" if n.type == "elite" else "Floor %s" % FQU.n(n.floor + 1)
	var encounter := { "name": "%s · %s" % [biome.name, label], "endless": true, "ascension": true, "difficulty": null, "scale": scale, "waves": [first],
		"background": "assets/stages/%s-landscape.webp" % biome.stage if biome.get("stage") else biome.get("bg") }
	if biome.get("stage"):
		encounter.backgroundPortrait = "assets/stages/%s-portrait.webp" % biome.stage
	encounter.par = FQU.round_js((first.size() + queue.size()) * (14.0 if n.type == "boss" else 9.0))
	if final_boss:
		encounter.orb = A().finalOrb
	var seed: float = floor(r.next() * 1e9)
	_save_rng(run, r)
	return { "biome": run.biome, "node": n.id, "kind": n.type, "encounter": encounter, "queue": first + queue, "field": float(first.size()),
		"bosses": bosses_total, "bossesIn": bosses_in, "scale": scale, "seed": seed }


## Called by FQEndless.end_round once a fight is won (the carry-over is done by then).
static func after_fight(run: Dictionary, state: Dictionary) -> Dictionary:
	var plan: Dictionary = run.roundPlan
	var g = A().gold.get(plan.kind)
	if not g:
		g = A().gold.battle
	var per: float = A().gold.perAct
	run.found = add_gold(run, [g[0] + run.act * per, g[1] + run.act * per])
	run.history.append({ "act": run.act, "biome": run.biome, "node": plan.node, "kind": plan.kind,
		"actions": state.actionCount - float(FQB.g(state.endless, "firstAction", 0.0)), "standing": state.allies.filter(func(a): return a.alive).size() })
	run.round += 1
	run.roundPlan = null
	if plan.kind == "boss":
		if run.act >= A().route.size() - 1:
			run.status = "won"
			run.finishedAt = Time.get_datetime_string_from_system(true)
			return run
		heal_all(run, A().afterBossHeal)
		run.offer = roll_offer(run, "boss")
		run.after = ["recruit", "world"] if A().recruitAfterActs.has(run.act) else ["world"]
		run.status = "picking"
		return run
	run.offer = roll_offer(run, plan.kind)
	run.after = plan.after if plan.get("after") else ["map"]
	run.status = "picking"
	return run


# ---------------------------------------------------------------- the next act

static func forks(run: Dictionary) -> Array:
	var i := int(run.act) + 1
	return A().route[i].duplicate() if i < A().route.size() else []


static func next_act(run: Dictionary) -> Dictionary:
	var next := forks(run)
	if next.is_empty():
		run.status = "won"
		return run
	if next.size() == 1:
		return go_to(run, next[0])
	run.status = "world"
	return run


static func choose_biome(run: Dictionary, biome: String) -> Dictionary:
	if run.status != "world" or not forks(run).has(biome):
		_fail("That way is not open")
		return run
	return go_to(run, biome)


static func go_to(run: Dictionary, biome: String) -> Dictionary:
	run.act += 1
	run.biome = biome
	run.path.append(biome)
	run.pos = null
	run.visited = []
	run.map = make_map(run)
	run.status = "map"
	return run


# ---------------------------------------------------------------- perks

## source: battle | elite | boss | treasure | event | shop; fixed: a set rarity (events, shrines), else rolled by source
static func roll_offer(run: Dictionary, source: String, fixed = null) -> Dictionary:
	var r := _rng(run)
	var rows = A().tierChances.get("elite" if source == "boss" else source)
	if not rows:
		rows = A().tierChances.battle
	var tier: String = fixed if fixed else "prismatic"
	if source != "boss" and not fixed:
		var row: Dictionary = rows[int(min(run.act, rows.size() - 1))]
		var chances := []
		var total := 0.0
		for t in row:
			if row[t] > 0:
				chances.append([t, row[t]])
				total += row[t]
		var x := r.next() * total
		tier = chances[chances.size() - 1][0]
		for pair in chances:
			x -= pair[1]
			if x < 0:
				tier = pair[0]
				break
	var pool := func(t: String) -> Array:
		return r.shuffle(ITEMS().keys().filter(func(id): return ITEMS()[id].tier == t and FQEndless.offerable(run, id)))
	var order: Array = { "bronze": ["bronze", "silver", "gold"], "silver": ["silver", "gold", "bronze"], "gold": ["gold", "silver", "bronze"], "prismatic": ["prismatic", "gold", "silver"] }[tier]
	var size := int(FQData.ENDLESS.offerSize)
	if tier != "prismatic" or pool.call("prismatic").is_empty():
		var found = null
		for t in order:
			if pool.call(t).size() >= size:
				found = t
				break
		if found == null:
			for t in order:
				if pool.call(t).size() > 0:
					found = t
					break
		if found != null:
			tier = found
	var ids: Array = pool.call(tier).slice(0, size)
	if ids.size() < size:
		var have := ids.duplicate()
		ids = ids + pool.call("gold").filter(func(id): return not have.has(id)).slice(0, size - ids.size())
	_save_rng(run, r)
	return { "tier": tier, "items": ids, "source": source }


static func can_reroll(run: Dictionary) -> bool:
	return run.status == "picking" and FQU.truthy(run.get("offer")) and not run.rerolled and run.offer.tier != "prismatic"


static func reroll(run: Dictionary) -> Dictionary:
	if not can_reroll(run):
		return run
	var before: Array = run.offer.items
	var offer := roll_offer(run, run.offer.source)
	var i := 0
	while i < 4 and offer.items.all(func(id): return before.has(id)):
		offer = roll_offer(run, run.offer.source)
		i += 1
	run.offer = offer
	run.rerolled = true
	return run


## Take a perk now: Max HP perks raise HP with them (and a between-rounds perk kicks in once).
static func gain_item(run: Dictionary, id: String) -> void:
	var before := []
	for i in run.allies.size():
		before.append(FQEndless.max_hp_of(run, i))
	run.items.append(id)
	var h = FQItems.hooks(id)
	for i in run.allies.size():
		var a: Dictionary = run.allies[i]
		if not a.alive:
			continue
		var after := FQEndless.max_hp_of(run, i)
		var hp: float = before[i] if a.get("hp") == null else a.hp
		a.hp = max(1.0, min(after, hp + max(0.0, after - before[i])))
		if h != null and h.has("betweenRounds"):
			h.betweenRounds.call(run, 1.0, [a, after])


## Take a perk (or skip it: id null).
static func pick(run: Dictionary, id) -> Dictionary:
	if run.status != "picking":
		_fail("Nothing to pick right now")
		return run
	if id != null:
		if not run.offer.items.has(id):
			_fail("That perk is not on offer")
			return run
		gain_item(run, id)
	run.found = 0.0
	return advance(run)


# ---------------------------------------------------------------- rests

## Max HP of anyone in the roster (a reserve member too).
static func max_hp(run: Dictionary, name: String) -> float:
	var i: int = run.team.find(name)
	if i >= 0:
		return FQEndless.max_hp_of(run, i)
	return FQEndless.max_hp_of(FQU.merged(run, { "team": [name] }), 0)


## [{ name, st }]: st is the live entry of run.allies or run.reserve.
static func roster(run: Dictionary) -> Array:
	var out := []
	for i in run.team.size():
		out.append({ "name": run.team[i], "st": run.allies[i] })
	for st in run.reserve:
		out.append({ "name": st.name, "st": st })
	return out


static func heal(st: Dictionary, mx: float, share: float) -> void:
	if not st.alive:
		return
	var hp: float = mx if st.get("hp") == null else st.hp
	st.hp = min(mx, hp + FQU.round_js(mx * share))
	if st.hp >= mx:
		st.hp = null


static func heal_all(run: Dictionary, share: float) -> void:
	for x in roster(run):
		heal(x.st, max_hp(run, x.name), share)


static func _refresh(st: Dictionary, hp) -> void:
	var f := fresh_ally()
	for k in f:
		st[k] = f[k]
	st.hp = hp


## A campfire gets the fallen back up (with a share of their Max HP): returns their names.
static func revive_fallen(run: Dictionary) -> Array:
	var up := []
	for x in roster(run):
		if x.st.alive:
			continue
		_refresh(x.st, FQU.round_js(max_hp(run, x.name) * A().campfire.revive))
		up.append(x.name)
	return up


## At a campfire: rest (heal everyone) or forage (a perk pick instead).
static func camp(run: Dictionary, choice: String) -> Dictionary:
	if run.status != "campfire":
		_fail("Not at a campfire")
		return run
	run.campfire.done = true
	if choice == "rest":
		heal_all(run, A().campfire.heal)
		return advance(run)
	if choice == "forage":
		run.offer = roll_offer(run, "treasure")
		run.after = ["pick", "map"]
		return advance(run)
	_fail("Rest or forage")
	return run


static func swap(run: Dictionary, team_index: int, reserve_index: int) -> Dictionary:
	if run.status != "campfire":
		_fail("Swap at a campfire")
		return run
	if team_index >= run.team.size() or reserve_index >= run.reserve.size():
		_fail("No one to swap")
		return run
	var name: String = run.team[team_index]
	var out: Dictionary = run.reserve[reserve_index]
	if name == run.leader:
		_fail("%s leads the party and stays in it" % run.leader)
		return run
	var in_state := out.duplicate()
	in_state.erase("name")
	run.reserve[reserve_index] = FQU.merged({ "name": name }, run.allies[team_index])
	run.team[team_index] = out.name
	run.allies[team_index] = in_state
	run.summons = []
	return run


# ---------------------------------------------------------------- gold

static func add_gold(run: Dictionary, range_: Array) -> float:
	var r := _rng(run)
	var n: float = rint(r, range_[0], range_[1])
	_save_rng(run, r)
	run.gold = float(FQB.g(run, "gold", 0.0)) + n
	return n


# ---------------------------------------------------------------- outcomes (events, shrines)

static func fill(run: Dictionary, text) -> String:
	var ev = run.get("event")
	var ally = ev.ally if ev != null and ev.get("ally") else run.leader
	return str(text if text else "").replace("{leader}", run.leader).replace("{ally}", ally).replace("{biome}", A().biomes[run.biome].name)


static func cursed_left(run: Dictionary) -> Array:
	return ITEMS().keys().filter(func(id): return ITEMS()[id].get("cursed") and FQEndless.offerable(run, id))


## Can the party take this choice? (gold, someone down, a curse left to take)
static func can_take(run: Dictionary, c: Dictionary) -> bool:
	var need: Dictionary = c.get("need", {}) if c.get("need") != null else {}
	if need.get("gold") and float(FQB.g(run, "gold", 0.0)) < need.gold:
		return false
	if need.get("fallen") and not roster(run).any(func(x): return not x.st.alive):
		return false
	var o: Dictionary = c.get("outcome", {}) if c.get("outcome") != null else {}
	if o.get("curse") and cursed_left(run).is_empty():
		return false
	if o.get("recruit") and run.team.size() + run.reserve.size() >= 5:
		return false
	return true


## Apply an outcome now; returns { text, steps } (steps: "pick:<tier>", "fight:<kind>", "recruit")
static func apply_outcome(run: Dictionary, o: Dictionary, steps := [], texts := []) -> Dictionary:
	if o.get("text"):
		texts.append(fill(run, o.text))
	if o.get("gold"):
		run.gold = max(0.0, float(FQB.g(run, "gold", 0.0)) + o.gold)
	if o.get("hurt"):
		for x in roster(run):
			if x.st.alive:
				var mx := max_hp(run, x.name)
				var hp: float = mx if x.st.get("hp") == null else x.st.hp
				x.st.hp = max(1.0, hp - FQU.round_js(mx * o.hurt))
	if o.get("revive"):
		for x in roster(run):
			if not x.st.alive:
				_refresh(x.st, null if o.revive >= 1 else FQU.round_js(max_hp(run, x.name) * o.revive))
	if o.get("heal"):
		heal_all(run, o.heal)
	if o.get("curse"):
		var r := _rng(run)
		var left := cursed_left(run)
		if left.size() > 0:
			var id: String = r.pick(left)
			gain_item(run, id)
			texts.append("Cursed perk: %s. %s" % [ITEMS()[id].name, ITEMS()[id].text])
		_save_rng(run, r)
	if o.get("recruit"):
		steps.append("recruit")
	if o.get("fight"):
		steps.append("fight:%s" % o.fight)
	if o.get("perk"):
		steps.append("pick:%s" % o.perk)
	if o.get("chance"):
		var r := _rng(run)
		var win: bool = r.next() < o.chance.p
		_save_rng(run, r)
		apply_outcome(run, o.chance.win if win else o.chance.lose, steps, texts)
	return { "text": " ".join(texts), "steps": steps }


# ---------------------------------------------------------------- story events and shrines

static func roll_event(run: Dictionary) -> Dictionary:
	var r := _rng(run)
	var seen: Array = run.get("seenEvents", []) if run.get("seenEvents") != null else []
	var here := func(e): return e.get("biomes") == null or e.biomes.has(run.biome)
	var pool: Array = FQData.ASCENSION_EVENTS.filter(func(e): return here.call(e) and not seen.has(e.id))
	if pool.is_empty():
		pool = FQData.ASCENSION_EVENTS.filter(here)
	var e: Dictionary = r.pick(pool)
	var others: Array = run.team.filter(func(n): return n != run.leader)
	var ally = r.pick(others) if e.get("speaker") == "ally" and others.size() > 0 else run.leader
	_save_rng(run, r)
	if run.get("seenEvents") == null:
		run.seenEvents = []
	run.seenEvents.append(e.id)
	var ev := { "kind": "event", "id": e.id, "title": e.title, "ally": ally, "speaker": ally, "choices": e.choices.duplicate(true), "step": "choose", "result": null }
	var view := FQU.merged(run, { "event": ev })
	ev.text = fill(view, e.text)
	for c in ev.choices:
		c.label = fill(view, c.label)
	return ev


static func roll_shrine(run: Dictionary) -> Dictionary:
	var r := _rng(run)
	var offers: Array = r.shuffle(FQData.ASCENSION_SHRINE.duplicate()) \
		.filter(func(o): return can_take(run, o) or (o.get("need") and o.need.get("gold"))).slice(0, int(A().shrineOffers))
	_save_rng(run, r)
	var list: Array = offers.map(func(o): return { "label": o.name, "hint": o.get("hint"), "need": o.get("need"), "outcome": o.get("outcome") })
	list.append({ "label": "Leave quietly", "outcome": { "text": "The party bows and moves on." } })
	return { "kind": "shrine", "id": "shrine", "title": "A Mountain Shrine", "ally": run.leader, "speaker": null, "step": "choose", "result": null,
		"text": "Moss-covered stones ring a small altar. Something old listens here. It will grant one wish, for an offering.",
		"choices": list.duplicate(true) }


static func choose(run: Dictionary, i: int) -> Dictionary:
	var ev = run.get("event")
	if run.status != "event" or ev == null or ev.step != "choose":
		_fail("No choice to make right now")
		return run
	var c = ev.choices[i] if i >= 0 and i < ev.choices.size() else null
	if c == null or not can_take(run, c):
		_fail("That choice is not open")
		return run
	var res := apply_outcome(run, c.get("outcome", {}) if c.get("outcome") != null else {}, [], [])
	ev.step = "result"
	ev.picked = float(i)
	ev.result = res.text
	ev.steps = res.steps
	return run


## After the result: what the choice set off (a pick, a fight, a recruit), then the map.
static func event_done(run: Dictionary) -> Dictionary:
	var ev = run.get("event")
	if run.status != "event" or ev == null or ev.step != "result":
		_fail("Nothing to move on from")
		return run
	run.after = (ev.get("steps", []) if ev.get("steps") != null else []) + ["map"]
	run.event = null
	return advance(run)


# ---------------------------------------------------------------- the merchant

static func roll_shop(run: Dictionary) -> Dictionary:
	var r := _rng(run)
	var M: Dictionary = A().merchant
	var taken := []
	var roll := func(chances: Dictionary) -> String:
		var total := 0.0
		for t in chances:
			total += chances[t]
		var x := r.next() * total
		for t in chances:
			x -= chances[t]
			if x < 0:
				return t
		return chances.keys()[chances.size() - 1]
	var perks := []
	for chances in M.slots:
		var tier: String = roll.call(chances)
		var pool: Array = ITEMS().keys().filter(func(id): return ITEMS()[id].tier == tier and not ITEMS()[id].get("cursed") and FQEndless.offerable(run, id) and not taken.has(id))
		if pool.is_empty():
			tier = "silver"
			pool = ITEMS().keys().filter(func(id): return ITEMS()[id].tier == tier and FQEndless.offerable(run, id) and not taken.has(id))
		if pool.is_empty():
			continue
		var id: String = r.pick(pool)
		taken.append(id)
		perks.append({ "id": id, "price": M.prices[ITEMS()[id].tier], "sold": false })
	_save_rng(run, r)
	return { "perks": perks, "mended": false, "hired": false }


static func shop_price(_run: Dictionary, what: String):
	var M: Dictionary = A().merchant
	if what == "mend":
		return M.mend.price
	if what == "revive":
		return M.revive.price
	if what == "hire":
		return M.hire.price
	return null


## Buy: "perk", index | "mend" | "revive", name | "hire". Returns false when it cannot be bought.
static func buy(run: Dictionary, what: String, arg = null) -> bool:
	if run.status != "merchant":
		return _fail("No merchant here")
	var shop: Dictionary = run.shop
	var M: Dictionary = A().merchant
	var can_pay := func(n: float) -> bool: return float(FQB.g(run, "gold", 0.0)) >= n
	if what == "perk":
		var p = shop.perks[arg] if arg != null and arg >= 0 and arg < shop.perks.size() else null
		if p == null or p.sold:
			return _fail("Not for sale")
		if not can_pay.call(p.price):
			return _fail("Not enough gold")
		run.gold -= p.price
		p.sold = true
		gain_item(run, p.id)
		return true
	if what == "mend":
		if shop.mended:
			return _fail("Already mended")
		if not can_pay.call(M.mend.price):
			return _fail("Not enough gold")
		run.gold -= M.mend.price
		shop.mended = true
		heal_all(run, M.mend.share)
		return true
	if what == "revive":
		var x = null
		for o in roster(run):
			if o.name == arg and not o.st.alive:
				x = o
				break
		if x == null:
			return _fail("No one to revive")
		if not can_pay.call(M.revive.price):
			return _fail("Not enough gold")
		run.gold -= M.revive.price
		_refresh(x.st, FQU.round_js(max_hp(run, arg) * M.revive.share))
		return true
	if what == "hire":
		if shop.hired or run.team.size() + run.reserve.size() >= 5:
			return _fail("No one to hire")
		if not can_pay.call(M.hire.price):
			return _fail("Not enough gold")
		run.gold -= M.hire.price
		shop.hired = true
		run.after = ["merchant"]
		run.recruitOffer = roll_recruits(run)
		run.status = "recruit"
		return true
	return _fail("Not for sale")


static func leave_shop(run: Dictionary) -> Dictionary:
	if run.status != "merchant":
		_fail("No merchant here")
		return run
	run.shop = null
	run.after = []
	return advance(run)


# ---------------------------------------------------------------- fights (the Gauntlet's) and saving

static func start_fight(run: Dictionary, opts := {}) -> Dictionary:
	return FQEndless.start_round(run, opts)


static func resume_fight(run: Dictionary, opts := {}) -> Dictionary:
	return FQEndless.resume_round(run, opts)


static func end_fight(run: Dictionary, state: Dictionary) -> Dictionary:
	return FQEndless.end_round(run, state)


const SAVE_PATH := "user://ascension-run.json"
static var nosave := false   # tests and screenshots: never touch the player's saved climb


static func save(run: Dictionary) -> void:
	if nosave:
		return
	var f := FileAccess.open(SAVE_PATH, FileAccess.WRITE)
	if f != null:
		f.store_string(JSON.stringify(FQEndless._mark_inf(run, null)))


static func load_run():
	if not FileAccess.file_exists(SAVE_PATH):
		return null
	var run = JSON.parse_string(FileAccess.get_file_as_string(SAVE_PATH))
	if run is Dictionary and run.get("format") == "floofquest-ascension-run" and run.status != "won" and run.status != "lost":
		return run
	return null


static func clear() -> void:
	if not nosave and FileAccess.file_exists(SAVE_PATH):
		DirAccess.remove_absolute(SAVE_PATH)
