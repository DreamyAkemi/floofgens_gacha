class_name FQData
## The game's data (godot/data/*.json, written by `node tools/godot-data.js` from the browser game's data files).
## Numbers stay floats (like JS); "Infinity" strings become INF.

static var loaded := false
static var BATTLE: Dictionary
static var ROLE_STATS: Dictionary
static var ELEMENTS: Dictionary
static var WEAKNESS_ELEMENTS: Array
static var ROLES: Dictionary
static var PLACEHOLDER_KITS: Dictionary
static var SCORING: Dictionary        # what the final score is measured against (FQAuto.battle_score)
static var SCORE_VERSION := 1.0       # saved bests from another version are replaced by the next win
static var HABITS: Dictionary         # enemy targeting habits: name and text per id
static var ORB_FAMILIES: Dictionary   # what cracks a Chaos Orb: name and text per id
static var NAMED_BUFFS: Dictionary
static var STACK_TYPES: Dictionary
static var CHARGE_TYPES: Dictionary
static var PYRE: Dictionary
static var IMPLANT: Dictionary
static var PROVOKE: Dictionary
static var COVER: Dictionary
static var characters: Array
static var enemies: Dictionary
static var encounters: Dictionary
static var ENEMY_ART: Dictionary
static var ENCOUNTER_GUIDE: Dictionary   # stage screen: how to win and the recommended team, per base encounter
static var ENCOUNTER_GUIDE_NOTE: String
static var CHAOS_TIP: String
static var relics: Dictionary
static var SKINS: Dictionary
static var SKINS_DATA: Dictionary      # the whole of data/skins.js: SKINS, ASCENSIONS_ON, ASCENSIONS (trial texts)
static var ALPHA: Dictionary
static var VERSION: String
static var ENDLESS: Dictionary
static var ENDLESS_ITEMS: Dictionary
static var ASCENSION: Dictionary
static var ASCENSION_EVENTS: Array
static var ASCENSION_SHRINE: Array


static func ensure() -> void:
	if loaded:
		return
	loaded = true
	var b: Dictionary = read("battle")
	BATTLE = b.BATTLE
	ROLE_STATS = b.ROLE_STATS
	ELEMENTS = b.ELEMENTS
	WEAKNESS_ELEMENTS = b.WEAKNESS_ELEMENTS
	ROLES = b.ROLES
	PLACEHOLDER_KITS = b.PLACEHOLDER_KITS
	SCORING = b.SCORING
	SCORE_VERSION = b.SCORE_VERSION
	HABITS = b.HABITS
	ORB_FAMILIES = b.ORB_FAMILIES
	var f: Dictionary = read("buffs")
	NAMED_BUFFS = f.NAMED_BUFFS
	STACK_TYPES = f.STACK_TYPES
	CHARGE_TYPES = f.CHARGE_TYPES
	PYRE = f.PYRE
	IMPLANT = f.IMPLANT
	PROVOKE = f.PROVOKE
	COVER = f.COVER
	characters = read("characters")
	var e: Dictionary = read("enemies")
	enemies = e.enemies
	encounters = e.encounters
	ENEMY_ART = e.ENEMY_ART
	ENCOUNTER_GUIDE = e.get("ENCOUNTER_GUIDE", {})
	ENCOUNTER_GUIDE_NOTE = e.get("ENCOUNTER_GUIDE_NOTE", "")
	CHAOS_TIP = str(e.get("CHAOS_TIP", ""))
	relics = read("relics")
	SKINS_DATA = read("skins")
	SKINS = SKINS_DATA.SKINS
	var a: Dictionary = read("alpha")
	ALPHA = a.ALPHA
	VERSION = a.VERSION
	var en: Dictionary = read("endless")
	ENDLESS = en.ENDLESS
	ENDLESS_ITEMS = en.ENDLESS_ITEMS
	var asc: Dictionary = read("ascension")
	ASCENSION = asc.ASCENSION
	ASCENSION_EVENTS = asc.ASCENSION_EVENTS
	ASCENSION_SHRINE = asc.ASCENSION_SHRINE


static func read(name: String):
	var text := FileAccess.get_file_as_string("res://data/%s.json" % name)
	var v = JSON.parse_string(text)
	assert(v != null, "bad data file %s" % name)
	return fix(v)


static func fix(v):
	if v is String:
		if v == "Infinity":
			return INF
		if v == "-Infinity":
			return -INF
		return v
	if v is Dictionary:
		for k in v:
			v[k] = fix(v[k])
		return v
	if v is Array:
		for i in v.size():
			v[i] = fix(v[i])
		return v
	return v


static func character(name: String):
	ensure()
	for c in characters:
		if c.name == name:
			return c
	return null


## The alpha's rules: who can be picked and which fights are open (data/alpha.js isPlayable / isFightOpen).
static func is_playable(c: Dictionary) -> bool:
	ensure()
	return ALPHA.characters.has(c.name)


static func is_fight_open(id: String) -> bool:
	ensure()
	return encounters.has(id) and bool(encounters[id].get("alpha", false))
