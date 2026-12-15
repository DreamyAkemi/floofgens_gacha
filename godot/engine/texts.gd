class_name FQText
## Standard wording for abilities, buffs and relics (js/engine/abilities.js and relics.js; rules in docs/DESIGN.md
## "Ability wording"). A stat change reads `STAT +20%`; durations read `2T`. Generic statuses have no brackets,
## unique ones are written [Like This].

const STAT_LABEL := { "atk": "ATK", "matk": "MATK", "def": "DEF", "mdef": "MDEF", "spd": "SPD" }


static func n(x) -> String:
	return FQU.n(x)


static func g(d, key, default = null):
	return FQB.g(d, key, default)


static func signed(v: float) -> String:
	return "%s%s%%" % ["+" if v > 0 else "-", n(FQU.round_js(abs(v) * 100.0))]


static func pct(v: float) -> String:
	return n(FQU.round_js(v * 100.0))


static func part_text(p: Dictionary) -> String:
	var el := "%s " % p.element if g(p, "element") else ""
	match p.type:
		"statMod": return "%s %s" % [STAT_LABEL[p.stat], signed(p.value)]
		"damageDealt": return "%sDMG %s" % [el, signed(p.value)]
		"damageTaken": return "%sDMG Taken %s" % [el, signed(p.value)]
		"taunt": return "Taunt"
		"provoke": return "Single-target attacks must target the one who provoked"
		"lifeshare": return "The other allies also get %s%% of what Godking's lifesteal heals (split between them), plus anything beyond his Max HP" % pct(p.value)
		"allyGuard": return "Allies DMG Res %s" % signed(p.value)
		"dmgReduction": return "DMG Res %s" % signed(p.value)
		"sleep": return "Skips its next turn, cannot dodge or react; a hit wakes it up"
		"stun": return "Loses its next turn"
		"freeze": return "Loses its turns until it thaws (a cleanse or Rime Shatter breaks the ice)"
		"reflect": return "Sends %s%% of single-target damage back at the attacker (never lethal). An area attack breaks it" % pct(p.value)
		"spotted": return "Captain Thistle's single-target attacks aim at this ally"
		"counterBoost": return "Counter DMG %s" % signed(p.value)
		"weaknessMod": return "Weakness DMG x%s" % n(p.value)
		"ignoreDef": return "Ignores %s%% of the target's DEF and MDEF" % pct(p.value)
		"skillDiscount": return "Damaging skills cost %s SP less" % n(p.value)
		"freeAction": return "This turn does not count as an action"
		"allyRegen": return "Every ally heals %s%% of the giver's Max HP at the end of each of their turns" % pct(p.value)
		"regen": return "Heals %s%% of the giver's Max HP at the end of each of its turns" % pct(p.value)
		"doubleCounter": return "Counters twice per hit"
		"noSpCost": return "Abilities cost no SP"
		"burn": return "Takes (%s%% MATK) %s Magic damage from the inflicter at the start of each of its turns" % [n(p.power), g(p, "element", "Fire")]
		"pyreWard": return "An enemy that hits this ally takes (%s%% MATK) %s Magic damage from the caster and is inflicted with Burn for 2T. HP this ally loses gives double [Pyre]" % [n(p.power), g(p, "element", "Fire")]
		"paralyze": return "%s%% chance to lose each turn" % n(p.chance)
		"dodgeBonus": return "Dodge chance +%s%% (up to 70%%), each dodge gives 2 [Flourish] instead of 1" % n(p.value)
		"dodge": return "%s%% chance to dodge enemy attacks, area attacks included" % n(p.value)
		"sureDodge": return "The next enemy attack that would hit this ally misses, area attacks included (then it ends)"
		"cutIn": return "The next single-target attack aimed at this ally hits Polar instead, who can dodge it (then it ends)"
		"venom": return "When it runs out, bursts for (%s%% MATK) %s Magic damage from the one who stung (a Shield absorbs it; it fades if they are defeated). Cannot be refreshed: a new [Venom] does nothing while one is on" % [n(p.power), g(p, "element", "Earth")]
		"sapOnHit":
			return "%s%% chance per enemy damaged to lower its stronger attack stat (%s) by %s%% for %sT" % [n(p.chance),
				" or ".join(p.stats.map(func(s): return STAT_LABEL[s])), pct(-p.value), n(p.duration)]
	assert(false, "no text for %s" % p.type)
	return ""


static func generic_names() -> Array:
	var out := []
	for b in FQData.NAMED_BUFFS.values():
		if b.get("generic"):
			out.append(b.name)
	out.append(FQData.PROVOKE.name)
	return out


static func status_name(name: String, generic) -> String:
	return name if FQU.truthy(generic) else "[%s]" % name


static func buff_line(id: String, duration) -> String:
	var def: Dictionary = FQData.NAMED_BUFFS[id]
	return "%s : %s%s" % [status_name(def.name, def.get("generic")), ", ".join(def.effects.map(part_text)), "" if def.get("untilUsed") else ", %sT" % n(duration)]


static func implant_line(duration) -> String:
	return "[%s] : Implants an elemental weakness and increases DMG taken from that element by %s%%, %sT" % [FQData.IMPLANT.name, pct(FQData.IMPLANT.takenBonus), n(duration)]


static func provoke_line(duration) -> String:
	return "%s : Single-target attacks must target the one who provoked (area attacks are not affected), %sT" % [FQData.PROVOKE.name, n(duration)]


static func cover_line(duration) -> String:
	return "[%s] : Single-target attacks aimed at this ally hit the covering ally instead (area attacks are not stopped), %sT" % [FQData.COVER.name, n(duration)]


static func charge_line(id: String) -> String:
	return "[%s] : %s" % [FQData.CHARGE_TYPES[id].name, FQData.CHARGE_TYPES[id].line]


static func stack_line(id: String) -> String:
	var s: Dictionary = FQData.STACK_TYPES[id]
	return "[%s] : %s" % [s.name, str(s.line).replace("{dmg}", n(s.get("damagePerStack")))]


## Every unique buff / debuff / stack an ability names, as its definition lines.
static func definition_lines(a: Dictionary) -> Array:
	var out := []
	for e in a.get("effects", []) if a.get("effects") != null else []:
		match e.type:
			"buff": out.append(buff_line(e.id, e.get("duration")))
			"stacks", "consumeStacks": out.append(stack_line(e.id))
			"implant": out.append(implant_line(e.get("duration")))
			"cover": out.append(cover_line(e.get("duration")))
			"provoke": out.append(provoke_line(e.get("duration")))
			"setCharge": out.append(charge_line(e.id))
			"releaseCharge":
				out.append(charge_line(e.id))
				out.append(stack_line(e.stack))
	for d in a.get("definitions", []) if a.get("definitions") != null else []:
		if g(d, "buff"): out.append(buff_line(d.buff, d.get("duration")))
		elif g(d, "implant"): out.append(implant_line(d.implant))
		elif g(d, "stack"): out.append(stack_line(d.stack))
		elif g(d, "charge"): out.append(charge_line(d.charge))
		elif g(d, "provoke"): out.append(provoke_line(d.provoke))
	if g(a, "perStack"): out.append(stack_line(a.perStack.id))
	if g(a, "stackBonus"): out.append(stack_line(a.stackBonus.id))
	if g(a, "detonate"): out.append(stack_line(a.detonate))
	return FQU.uniq_values(out)


## The full text shown for an ability: its hand-written description and the definition lines it names, or a generated one.
static func ability_text(a: Dictionary, side := "ally", element = null) -> String:
	if g(a, "description"):
		return "\n".join([a.description] + definition_lines(a))
	return describe_ability(a, side, element)


## Standard text for an ability with no hand-written description. side "enemy": read from the enemy's point of view.
static func describe_ability(a: Dictionary, side := "ally", element = null) -> String:
	var names := { "enemy": "one enemy target", "allEnemies": "all enemy targets", "ally": "one ally target", "allAllies": "all ally targets",
		"self": "itself" if side == "enemy" else "self" }
	var who = "the target and adjacent targets" if a.get("aoe") == "blast" else names.get(a.get("target"))
	var parts := []
	if g(a, "damageType") and g(a, "maxHpShare"):
		parts.append("Deals damage equal to %s%% of each target's Max HP to %s (ignores DEF and weaknesses; DMG Res and Shields still help)" % [pct(a.maxHpShare), who])
	elif g(a, "damageType") and (g(a, "power") or g(a, "perStack")):
		var shape := "Split" if a.get("aoe") == "split" else "Blast" if a.get("aoe") == "blast" \
			else "Full" if a.get("target") == "allEnemies" or a.get("target") == "allAllies" else "Single"
		var stat: String = a.scale.to_upper() if g(a, "scale") else "MATK" if a.damageType == "magic" else "ATK"
		var amount: String = "%s%% %s per [%s] stack" % [n(a.perStack.power), stat, FQData.STACK_TYPES[a.perStack.id].name] if g(a, "perStack") else "%s%% %s" % [n(a.power), stat]
		var el = element if FQU.truthy(element) else a.get("element")
		var kind := "Magic" if a.damageType == "magic" else "Physical"
		parts.append("Deals (%s, %s) %s%s damage to %s" % [amount, shape, ("%s " % ("Neutral" if el == "None" else el)) if FQU.truthy(el) else "", kind, who]
			+ (". Pierces Shields" if g(a, "pierce") else "")
			+ (". Deals %s%% more to Frozen targets and breaks the ice" % pct(a.shatter) if g(a, "shatter") else "")
			+ (". %s%% more per buff each target carries" % pct(a.feedsOnBuffs) if g(a, "feedsOnBuffs") else "")
			+ (". Deals %s%% more to %s targets" % [pct(a.exploits.value), FQData.NAMED_BUFFS[a.exploits.buff].name] if g(a, "exploits") else "")
			+ (". Deals %s%% more for each other enemy standing" % pct(a.choir) if g(a, "choir") else ""))
	var apply0 := func(e: Dictionary, text: String, good: bool) -> String:
		if e.get("to") == "allies": return "Grants %s to all ally targets" % text
		if e.get("to") == "boss": return "Grants %s to its boss (or itself)" % text
		if e.get("to") == "self" or a.get("target") == "self": return "Gains %s" % text
		if good: return "Grants %s to %s" % [text, who]
		return "Inflicts %s on %s" % [text, who]
	var apply := func(e: Dictionary, text: String, good: bool) -> String:
		var out: String = apply0.call(e, text, good)
		if e.get("chance") != null and e.type != "stacks" and out.begins_with("Inflicts"):
			out = "%s%% chance to inflict" % n(e.chance) + out.substr(8)
		return out + " unless a Shield holds" if g(e, "unlessShielded") else out
	var generic_keys := []
	var generic := []
	for e in a.get("effects", []) if a.get("effects") != null else []:
		match e.type:
			"heal":
				parts.append("Heals %s for (%s%% %s)" % ["the ally with the lowest HP" if e.get("to") == "lowestAlly" else who, n(e.power),
					"Max HP" if e.get("scale") == "maxhp" else str(g(e, "scale", "matk")).to_upper()])
			"dispel":
				var strips: float = g(e, "count", 1.0)
				parts.append("Strips %s generic buff%s from %s" % [n(strips), "s" if strips > 1 else "", who])
			"cleanse":
				var c: float = g(e, "count", 1.0)
				parts.append("Removes %s generic debuff%s from %s" % [n(c), "s" if c > 1 else "", who])
			"energy":
				parts.append("%s gains %s energy" % ["Every other ally" if g(e, "othersOnly") else who, n(e.value)])
			"shield":
				parts.append(apply.call(e, "(Shield %s%% %s)" % [n(e.power), str(g(e, "scale", "def")).to_upper()], true))
			"statMod", "damageDealt", "damageTaken", "dmgReduction", "taunt":
				var good: bool = FQB.buff_spec(e).good
				var key := "%s|%s|%s" % [str(g(e, "to", "")), str(good), "undefined" if e.get("chance") == null else n(e.chance)]
				var one := "%s for %sT" % [part_text(e), n(e.get("duration"))]
				var i := generic_keys.find(key)
				if i >= 0:
					var gr: Dictionary = generic[i]
					gr.texts.append(one)
					parts[gr.at] = apply.call(gr.first, " and ".join(gr.texts), good)
				else:
					generic_keys.append(key)
					generic.append({ "first": e, "texts": [one], "at": parts.size() })
					parts.append(apply.call(e, one, good))
			"buff":
				var d: Dictionary = FQData.NAMED_BUFFS[e.id]
				parts.append(apply.call(e, ("%s for %sT" % [d.name, n(e.get("duration"))]) if d.get("generic") else "[%s]" % d.name, d.get("good") != false))
			"provoke":
				parts.append(apply.call(e, "%s for %sT" % [FQData.PROVOKE.name, n(e.get("duration"))], false))
			"cover":
				parts.append(apply.call(e, "[%s]" % FQData.COVER.name, true))
			"venom":
				parts.append(apply.call(e, "[Venom] for %sT" % n(e.get("duration")), false) + " ([Venom] : %s)" % part_text(e) + (" It replaces any [Venom] already there." if g(e, "replace") else ""))
			"detonateVenom":
				parts.append("Any [Venom] on the target bursts at once")
			"burrow":
				parts.append("Burrows underground: it cannot be targeted or hit until its next turn")
			"setCharge":
				parts.append(("Gains %s [%s] stacks" % [n(e.add), FQData.CHARGE_TYPES[e.id].name]) if e.get("add") != null else "Sets [%s] to %s stacks" % [FQData.CHARGE_TYPES[e.id].name, n(e.count)])
			"stacks":
				var nn := "%s stack%s of [%s]" % [n(e.count), "s" if e.count > 1 else "", FQData.STACK_TYPES[e.id].name]
				parts.append("%s %s on %s" % [("%s%% chance to inflict" % n(e.chance)) if e.get("chance") != null else "Inflicts", nn, who]
					+ (" and %s on each adjacent enemy target" % n(e.adjacent) if g(e, "adjacent") else ""))
	var text := ". ".join(parts) + "." if parts.size() > 0 else ""
	if not g(a, "damageType") and who != null and parts.is_empty():
		text += " (%s)" % who
	var lines := definition_lines(a)
	return "%s\n%s" % [text, "\n".join(lines)] if lines.size() > 0 else text


## Describe a buff or debuff active on a unit (an entry of FQB.buff_list), for tooltips and profiles.
static func describe_buff(b: Dictionary) -> String:
	var part := func(e: Dictionary) -> String:
		match e.type:
			"stacks": return "%s stack%s" % [n(e.count), "s" if e.count > 1 else ""]
			"shield": return "absorbs %s more damage" % n(e.value)
			"implant": return "Weak to %s" % e.element
			"summonBoost": return "DMG from summons %s" % signed(e.value)
		return part_text(e)
	var text: String = b.description if g(b, "description") else ", ".join(b.parts.map(part))
	text = text.replace("{n}", n(b.get("count"))).replace("{stacks}", "stack" if b.get("count") == 1.0 else "stacks")
	return text if b.turns == INF else "%s (%sT left)" % [text, n(b.turns)]


## How much a heal/shield effect would give right now, for tooltips.
static func estimate_effect(caster: Dictionary, e: Dictionary) -> float:
	return FQU.round_js(e.power / 100.0 * FQB.current_stat(caster, g(e, "scale", "def" if e.type == "shield" else "matk")))


## "Whole party: Damage dealt +10%. Starts with +1 skill point."
static func describe_relic(r: Dictionary) -> String:
	var parts := []
	for e in r.get("effects", []):
		parts.append("[%s]" % FQData.NAMED_BUFFS[e.id].name if e.type == "buff" else part_text(e))
	var out := []
	if parts.size() > 0:
		out.append("Whole party: %s." % ", ".join(parts))
	if g(r, "startSp"):
		out.append("Starts the fight with %s%s skill point%s." % ["+" if r.startSp > 0 else "", n(r.startSp), "" if abs(r.startSp) == 1 else "s"])
	if g(r, "startEnergy"):
		out.append("Every ally starts with %s%% of their ultimate charged." % n(r.startEnergy))
	var s := " ".join(out)
	return s if s != "" else "No effect yet."


static func relic_text(r: Dictionary) -> String:
	return r.description if g(r, "description") else describe_relic(r)
