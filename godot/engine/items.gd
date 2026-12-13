class_name FQItems
## The functions of the Gauntlet perks (data/endless.js FG.ENDLESS_ITEMS): their numbers and texts live in
## data/endless.json, their code lives here, keyed by perk id.
##   DEALT[id]   (n, caster, ability, target, element, state) -> extra damage dealt (0.1 = +10%) for one hit
##   hooks(id)   { hook: (state, n, args) }; betweenRounds gets (run, n, [ally, maxHp])
##   tweaks(id)  { key: (value, unit, n, state) -> value }


static func _kit(c) -> bool:
	return c != null and FQU.truthy(c.get("kit"))


static func skill_of(c, ability) -> bool:
	return _kit(c) and FQU.includes(c.kit.moves, ability)


static func basic_of(c, ability) -> bool:
	return _kit(c) and FQU.same(c.kit.basic, ability)


static func is_debuff(e: Dictionary) -> bool:
	return e.get("good") == false or e.type == "stacks" or e.type == "implant" or (e.type == "statMod" and e.value < 0)


static func _badge(el: String) -> Callable:
	return func(n, c, _a, _t, _el, _s): return 0.2 * n if c.element == el else 0.0


static func _elements(c: Dictionary) -> int:
	var squad: Array = c.squad if c.get("squad") else [c]
	return FQU.uniq_values(squad.map(func(a): return a.get("element"))).size()


static var DEALT := {
	"prism": func(n, _c, _a, t, el, _s): return 0.15 * n if FQB.is_weakness_hit(t, el) else 0.0,
	"emberBadge": _badge("Fire"), "tideBadge": _badge("Water"), "pebbleBadge": _badge("Earth"), "breezeBadge": _badge("Wind"),
	"sparkBadge": _badge("Thunder"), "sunBadge": _badge("Light"), "moonBadge": _badge("Dark"), "starBadge": _badge("Cosmic"),
	"warmUp": func(_n, c, _a, _t, _el, state):
		return 0.4 if _kit(c) and state != null and not FQU.truthy((state.endless.get("warmed") if state.endless.get("warmed") != null else {}).get(c.id)) else 0.0,
	"pointyStick": func(_n, _c, _a, t, _el, _s): return 0.2 if t != null and t.hp > t.maxHp * 0.75 else 0.0,
	"underdog": func(_n, c, _a, _t, _el, _s): return 0.3 if c.hp < c.maxHp * 0.35 else 0.0,
	"bossHunter": func(_n, _c, _a, t, _el, _s): return 0.2 if t != null and (FQU.truthy(t.get("boss")) or FQU.truthy(t.get("mini"))) else 0.0,
	"tagTeam": func(_n, c, _a, _t, _el, state):
		var tag = state.endless.get("tag") if state != null else null
		return 0.2 if FQU.truthy(tag) and tag != (c.ownerId if c.get("isSummon") else c.id) else 0.0,
	"harmonyCharm": func(_n, c, _a, _t, _el, _s): return 0.08 * _elements(c),
	"monoPact": func(_n, c, _a, _t, _el, _s): return 0.35 if _elements(c) == 1 else 0.0,
	"bountyBoard": func(_n, _c, _a, _t, _el, state): return 0.03 * (float(FQB.g(state.endless, "kills", 0.0)) if state != null else 0.0),
	"hexLedger": func(_n, _c, _a, t, _el, _s): return min(0.6, 0.12 * t.effects.filter(is_debuff).size()) if t != null else 0.0,
	"fightersBelt": func(_n, c, a, _t, _el, _s): return 1.5 if c.get("role") == "Fighter" and _kit(c) and FQU.same(a, c.kit.basic) else 0.0,
	"magesHat": func(_n, c, a, _t, _el, _s): return 0.4 if c.get("role") == "Mage" and skill_of(c, a) else 0.0,
	"saboteursKit": func(_n, c, _a, t, _el, _s):
		return 0.6 if c.get("role") == "Saboteur" and t.effects.any(func(e): return e.get("good") == false or (e.type == "statMod" and e.value < 0)) else 0.0,
	"cheeseWheel": func(_n, c, a, _t, _el, _s): return 0.3 if c.get("name") == "Jello" and a.get("vfx") == "ratExplosion" else 0.0,
	"malwareZip": func(_n, c, _a, _t, el, _s): return 0.4 if c.get("name") == "Mlem" and el == "Cosmic" else 0.0,
}


# ---------------------------------------------------------------- hooks

static func _not_same(a, b) -> bool:
	return not FQU.same(a, b)


static func _bump_charge(state, u) -> void:
	FQB.set_charge(state, u, u.stack.count + 1)


static var _hook_cache := {}
static var _tweak_cache := {}


static func hooks(id: String):
	if not _hook_cache.has(id):
		_hook_cache[id] = _make_hooks(id)
	return _hook_cache[id]


static func tweaks(id: String):
	if not _tweak_cache.has(id):
		_tweak_cache[id] = _make_tweaks(id)
	return _tweak_cache[id]


static func _make_hooks(id: String):
	match id:
		"headStart":
			return { "roundStart": func(state, n, _a): FQEndless.add_sp(state, 2 * n) }
		"chargedBell":
			return { "roundStart": func(state, n, _a):
				for a in FQB.living(state.allies):
					FQB.gain_energy(a, FQU.round_js(FQB.ult_cost(a) * 0.3 * n)) }
		"staticSocks":
			return { "allyHit": func(_state, n, args): FQB.gain_energy(args[0], 3 * n) }
		"momentum":
			return { "kill": func(_state, n, args):
				var caster = args[0]
				if caster != null and caster.side == "ally" and _kit(caster):
					FQB.gain_energy(caster, 15 * n) }
		"welcomeMat":
			return { "enemyArrives": func(state, _n, args):
				FQEndless.debuff(state, args[0], [{ "type": "statMod", "stat": "def", "value": -0.2, "duration": 2.0 }, { "type": "statMod", "stat": "mdef", "value": -0.2, "duration": 2.0 }]) }
		"comfyBlanket":
			return { "betweenRounds": func(_run, n, args):
				var ally: Dictionary = args[0]
				var mx: float = args[1]
				ally.hp = min(mx, ally.hp + FQU.round_js(mx * 0.15 * n)) }
		"matchbox":
			return { "allyActionEnd": func(state, _n, args):
				var hits = args[2] if args.size() > 2 and args[2] != null else []
				var t = hits[0] if hits.size() > 0 else null
				if basic_of(args[0], args[1]) and t != null and t.alive and state.rng.next() < 0.25:
					FQB.apply_effect(state, args[0], t, { "type": "buff", "id": "burn", "duration": 2.0 }) }
		"warmUp":
			return { "allyActionEnd": func(state, _n, args):
				if state.endless.get("warmed") == null:
					state.endless.warmed = {}
				state.endless.warmed[args[0].id] = true }
		"looseChange":
			return { "allyActionEnd": func(state, _n, args):
				if not basic_of(args[0], args[1]):
					return
				var en: Dictionary = state.endless
				en.basics = float(FQB.g(en, "basics", 0.0)) + 1
				if int(en.basics) % 3 == 0:
					FQEndless.add_sp(state, 1.0)
					FQEndless.flash(state, "looseChange", "+1 SP") }
		"encore":
			return { "allyActionEnd": func(state, n, args):
				var caster = args[0]
				if _kit(caster) and FQU.same(args[1], caster.kit.ultimate):
					for a in FQB.living(state.allies):
						if _not_same(a, caster):
							FQB.gain_energy(a, 10 * n) }
		"spoils":
			return { "kill": func(state, _n, _a): FQEndless.add_sp(state, 1.0) }
		"ambush":
			return { "enemyArrives": func(state, _n, args): FQEndless.chip(state, args[0], FQU.round_js(args[0].maxHp * 0.1)) }
		"vampireFang":
			return { "hit": func(state, _n, args):
				var caster = args[0]
				var target = args[1]
				var amount: float = args[2]
				if caster.side == "ally" and _kit(caster) and target.side == "enemy" and amount > 0:
					FQB.heal_unit(state, caster, caster, FQU.round_js(amount * 0.08)) }
		"bubbleWrap":
			return { "roundStart": func(state, _n, _a):
				for a in FQB.living(state.allies):
					FQEndless.shield(state, a, FQU.round_js(a.maxHp * 0.08)) }
		"hotCocoa":
			return { "roundStart": func(state, _n, _a):
				for a in FQB.living(state.allies):
					var keep := func(e): return FQU.truthy(e.get("good")) or FQU.truthy(e.get("aura")) or FQU.truthy(e.get("core"))
					if a.effects.filter(func(e): return not keep.call(e)).is_empty():
						continue
					a.effects = a.effects.filter(keep)
					FQB.emit(state, { "type": "effect", "targetId": a.id, "label": "Cleansed", "kind": "dispel", "name": "Debuffs", "good": false }) }
		"thornyMittens":
			return { "unitHit": func(state, _n, args):
				var target = args[0]
				var attacker = args[1]
				var amount = args[2]
				if target.side != "ally" or FQU.truthy(target.get("isSummon")) or not attacker.alive or attacker.side != "enemy" or not (amount != null and amount > 0):
					return
				FQB.deal_damage(state, target, { "name": "Thorny Mittens", "damageType": "physical", "target": "enemy" }, attacker, { "fixed": max(1.0, FQU.round_js(amount * 0.2)) }) }
		"picnicBasket":
			return { "kill": func(state, _n, _a):
				var hurt_list = FQU.sorted(FQB.living(state.allies).filter(func(a): return a.hp < a.maxHp), func(x, y): return x.hp / x.maxHp - y.hp / y.maxHp)
				if hurt_list.size() > 0:
					var hurt = hurt_list[0]
					FQB.heal_unit(state, hurt, hurt, FQU.round_js(hurt.maxHp * 0.06)) }
		"chainReaction":
			return { "kill": func(state, _n, args):
				var caster = args[0]
				var row: Array = state.enemies
				var i := FQU.index_of(row, args[1])
				var next := [FQB.at(row, i - 1), FQB.at(row, i + 1)].filter(func(u): return u != null and u.alive and not FQB.is_hidden(u))
				for u in next:
					if u.alive:
						FQB.deal_damage(state, caster if caster != null and caster.side == "ally" else u, { "name": "Chain Reaction", "damageType": "magic", "element": "None", "target": "enemy" }, u, { "fixed": max(1.0, FQU.round_js(u.maxHp * 0.1)) }) }
		"tagTeam":
			return { "allyActionEnd": func(state, _n, args):
				var en: Dictionary = state.endless
				if FQU.truthy(en.get("tag")) and en.tag != args[0].id:
					en.tag = null
				if skill_of(args[0], args[1]):
					en.tag = args[0].id }
		"rallyFlag":
			return { "allyHpLost": func(state, _n, args):
				var en: Dictionary = state.endless
				var unit: Dictionary = args[0]
				var amount: float = args[1]
				var line: float = unit.maxHp * 0.3
				if not (unit.hp > 0 and unit.hp < line and unit.hp + amount >= line):
					return
				if en.get("rallied") == null:
					en.rallied = {}
				if en.rallied.get(unit.id):
					return
				en.rallied[unit.id] = true
				for a in FQB.living(state.allies):
					if _not_same(a, unit):
						FQB.gain_energy(a, 20.0)
				FQEndless.flash(state, "rallyFlag", "%s rallies the team" % unit.name) }
		"curtainCall":
			return { "allyActionEnd": func(state, _n, args):
				var caster = args[0]
				if not _kit(caster) or not FQU.same(args[1], caster.kit.ultimate) or not caster.alive or not FQU.same(state.actingUnit, caster):
					return
				caster.extraTurnPending = true
				caster.nextUp = true
				FQB.apply_effect(state, null, caster, { "type": "buff", "id": "curtainCall", "duration": 1.0, "skipTick": true })
				FQB.log_line(state, "  %s takes a free turn (Curtain Call)" % caster.name) }
		"guillotine":
			return { "hit": func(state, _n, args):
				var caster = args[0]
				var target = args[1]
				if caster == null or caster.side != "ally" or target.side != "enemy" or not target.alive or FQU.truthy(target.get("boss")) or FQU.truthy(target.get("mini")) or target.hp <= 0 or target.hp >= target.maxHp * 0.1:
					return
				FQEndless.flash(state, "guillotine", "%s is finished off" % target.name)
				FQEndless.chip(state, target, target.hp, true) }
		"timeSkip":
			return { "allyActionEnd": func(state, _n, args):
				var en: Dictionary = state.endless
				var caster = args[0]
				if en.get("timeSkipped") or not _kit(caster) or not FQU.same(args[1], caster.kit.ultimate):
					return
				en.timeSkipped = true
				for e in FQB.living(state.enemies):
					FQB.shift_turn(e, -30.0)
				FQEndless.flash(state, "timeSkip", "Enemies pushed back") }
		"supportsWhistle":
			return { "allyActionEnd": func(state, _n, args):
				var caster = args[0]
				if caster.get("role") == "Support" and skill_of(caster, args[1]):
					for a in FQB.living(state.allies):
						if _not_same(a, caster):
							FQB.gain_energy(a, 10.0) }
		"cheeseWheel":
			return { "waveStart": func(state, _n, _a):
				for j in state.allies:
					if j.name == "Jello" and j.alive:
						if j.get("stack"):
							FQB.set_charge(state, j, min(j.stack.max, max(6.0, j.stack.count)))
						return }
		"megaphone":
			return { "allyActionEnd": func(state, _n, args):
				var caster = args[0]
				var ability = args[1]
				if caster.name != "Oarebt":
					return
				if FQU.truthy(caster.get("basicSwap")) and FQU.same(ability, caster.basicSwap):
					caster.basicSwap = null
					return
				if FQU.same(ability, caster.kit.ultimate) and not FQU.truthy(caster.get("basicSwap")):
					caster.basicSwap = { "name": "Encore", "vfx": "oarebtEncore", "damageType": "magic", "element": "Light", "power": 300.0, "target": "allEnemies", "spGain": 1.0,
						"description": "Megaphone (Gauntlet): once after Rallying Cheer, Oarebt's basic attack squeaks a dazzling encore at every enemy, dealing (300% MATK, Full) Light Magic damage." }
				var effs = ability.get("effects") if ability.get("effects") != null else []
				if not effs.any(func(e): return e.type == "batonPass"):
					return
				for to in state.allies:
					if to.alive and _not_same(to, caster) and FQU.truthy(to.get("nextUp")):
						FQB.gain_energy(to, 25.0)
						return }
		"luckyDice":
			return { "allyActionEnd": func(state, _n, args):
				var caster = args[0]
				if caster.name == "Soloko" and caster.get("stack") and not FQU.truthy(args[1].get("payday")) and caster.stack.count < caster.stack.max:
					_bump_charge(state, caster) }
		"pressedFlower":
			return { "allyActionEnd": func(_state, _n, args):
				var caster = args[0]
				if caster.name != "Erlyn" or args[1].get("name") != "Wildflower Meadow":
					return
				for m in caster.effects:
					if m.get("buffKey") == "wildflowerMeadow" or m.get("name") == "Wildflower Meadow":
						if not is_inf(m.turns):
							m.turns += 1
						return }
		"tidePearl":
			return { "kill": func(state, _n, _a):
				for d in state.allies:
					if d.name == "DRLa" and d.alive and d.get("stack") and d.stack.id == "tidalCharge":
						if d.stack.count < d.stack.max:
							_bump_charge(state, d)
						return }
		"malwareZip":
			return { "allyActionEnd": func(state, _n, args):
				var caster = args[0]
				if caster.name != "Mlem" or not _kit(caster) or not FQU.same(args[1], caster.kit.ultimate):
					return
				var defs = FQB.g(FQB.g(caster.char, "passive", {}), "definitions", [])
				var turns = 3.0
				for x in defs:
					if FQU.truthy(x.get("implant")):
						turns = x.implant
						break
				for u in FQU.uniq(args[2] if args[2] != null else []):
					if u.alive and u.side == "enemy":
						FQB.implant_weakness(state, caster, u, turns) }
	return null


# ---------------------------------------------------------------- tweaks

static func _for(name: String, f: Callable) -> Callable:
	return func(v, u, _n, _s): return f.call(v) if u.get("name") == name else v


static func _make_tweaks(id: String):
	match id:
		"stickyNotes":
			return { "debuffDuration": func(v, _u, _n, _s): return v + 1 }
		"shieldPolish":
			return { "shieldPower": func(v, _u, _n, _s): return v * 1.2 }
		"ironWill":
			return { "debuffTakenDuration": func(v, _u, _n, _s): return v - 1 }
		"overflow":
			return { "spOverflow": func(_v, _u, _n, _s): return 10.0 }
		"rippleEffect":
			return { "ripple": func(_v, _u, _n, _s): return 0.15 }
		"bloodPact":
			return { "skillHpCost": func(_v, _u, _n, _s): return 0.08 }
		"cheeseWheel":
			return { "stackMax:rats": func(_v, _u, _n, _s): return 7.0 }
		"luckyDice":
			return { "jackpotPower": _for("Soloko", func(_v): return 500.0), "paralyzeChance": _for("Soloko", func(_v): return 50.0) }
		"pressedFlower":
			return { "tailwindRate": _for("Erlyn", func(v): return v * 1.5), "hurricane": _for("Erlyn", func(_v): return 0.3) }
		"tidePearl":
			return { "chargeMax:tidalCharge": func(_v, _u, _n, _s): return 5.0, "followUpPower": _for("DRLa", func(_v): return 200.0) }
		"spikedCollar":
			return { "counterPower": _for("Knotanother", func(v): return v * 2), "counterAnyAlly": _for("Knotanother", func(_v): return true) }
		"hollowThrone":
			return { "stackMax:dread": func(_v, _u, _n, _s): return 9.0, "consumeShare": _for("Godking", func(_v): return 0.5),
				"stackHitSplash": _for("Godking", func(_v): return 0.25), "communionShield": _for("Godking", func(_v): return 0.1) }
		"malwareZip":
			return { "implantMax": _for("Mlem", func(_v): return 2.0), "implantDuration": _for("Mlem", func(v): return v + 2),
				"implantTaken": _for("Mlem", func(v): return v + 0.25) }
		"undyingEmber":
			return { "pyreRefund": _for("Saffra", func(_v): return 0.5), "burnRefresh": _for("Saffra", func(_v): return 2.0) }
		"showstopper":
			return { "chargeMax:flourish": func(_v, _u, _n, _s): return 6.0, "maxDodge": _for("Polar", func(_v): return 80.0),
				"volleyMax": _for("Polar", func(_v): return 9.0), "riposteShots": _for("Polar", func(_v): return 2.0) }
	return null
