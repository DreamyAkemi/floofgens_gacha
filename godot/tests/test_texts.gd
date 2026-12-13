extends RefCounted

# Ability, buff and relic texts must read exactly like the browser game's (tests/golden/texts.json).

func test_texts_match_the_browser() -> void:
	FQData.ensure()
	var rows: Array = JSON.parse_string(FileAccess.get_file_as_string("res://tests/golden/texts.json"))
	var bad := 0
	for r in rows:
		var got := ""
		match r.kind:
			"ally", "describe":
				var c = FQData.character(r.char)
				var ability = null
				for e in FQB.ability_list({ "kit": FQB.get_kit(c) }):
					if e.key == r.key:
						ability = e.ability
				got = FQText.ability_text(ability, "ally", c.element) if r.kind == "ally" else FQText.describe_ability(ability, "ally", c.element)
			"enemy":
				var e: Dictionary = FQData.enemies[r.enemy]
				var moves: Array = e.moves + (e.enrage.moves if e.get("enrage") else [])
				var m: Dictionary = moves[int(r.i)]
				got = FQText.describe_ability(m.alone if r.get("alone") else m, "enemy")
			"cataclysm":
				var m: Dictionary = FQData.encounters[r.encounter].orb.cataclysm.moves[int(r.i)]
				got = FQText.describe_ability(FQU.merged(m, { "target": "enemy" }) if m.get("target") == "lowest" else m, "enemy")
			"buff":
				got = FQText.buff_line(r.id, 2)
			"relic":
				got = FQText.describe_relic(FQData.relics[r.id])
		if got != r.text:
			bad += 1
			if bad <= 5:
				T.fail("%s\n         js:    %s\n         godot: %s" % [JSON.stringify(r).left(120), r.text, got])
	if bad > 5:
		T.fail("... %d texts differ in all" % bad)
