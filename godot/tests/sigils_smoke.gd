## Run with --headless --path godot -s res://tests/sigils_smoke.gd
extends SceneTree

const FAMILIES := {
	"Tank": ["Vanguard", "Guardian", "Challenger"],
	"Fighter": ["Duelist", "Slayer", "Reaver"],
	"Mage": ["Sorcerer", "Arcanist", "Invoker"],
	"Support": ["Healer", "Warden", "Tactician"],
	"Saboteur": ["Hexer", "Disruptor", "Afflictor"],
}

func _initialize():
	FQData.ensure()
	var seen := {}
	for family in FAMILIES:
		assert(FQData.ROLES.has(family))
		for key in [family] + FAMILIES[family]:
			var icon: Texture2D = FQUi.SIGILS[key]
			assert(not seen.has(icon))
			seen[icon] = true
			var img := icon.get_image()
			assert(img.has_mipmaps() and img.get_size() == Vector2i(128, 128))
			var bounds := img.get_used_rect()
			assert(bounds.has_area() and Rect2i(1, 1, 126, 126).encloses(bounds))
	for c in FQData.characters:
		var key: String = FQUi.SUBCLASSES.get(c.name, c.role)
		if FQData.is_playable(c):
			assert(key in FAMILIES[c.role], c.name)
		assert(FQUi.role_sigil(c) == FQUi.SIGILS[key])
	print("PASS: 20 square transparent sigils, playable subclasses and roster fallbacks")
	quit()
