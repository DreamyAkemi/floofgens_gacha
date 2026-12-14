## Portrait skins, as the browser's js/skins.js: the skin each character wears (remembered between plays), which skins
## are offered, which are locked, and the Chaos skins a Chaos win unlocks. Pure cosmetics: no gameplay effect.
## Saved in user://skins.cfg (the browser's localStorage keys floofquest-skins / -chaos-skins / -ascensions), never in
## the records file. Elemental Ascension skins are switched off for now (data/skins.js FG.ASCENSIONS_ON = false).
class_name FQSkins

const PATH := "user://skins.cfg"
static var nosave := false        # tests and screenshots: change nothing on disk
static var _cfg: ConfigFile


static func _file() -> ConfigFile:
	if _cfg == null:
		_cfg = ConfigFile.new()
		_cfg.load(PATH)
	return _cfg


static func _store() -> void:
	if not nosave:
		_file().save(PATH)


static func ascensions_on() -> bool:
	FQData.ensure()
	return bool(FQData.SKINS_DATA.get("ASCENSIONS_ON", false))


## Every skin offered for a character: Default first, then its own (Ascended ones only while switched on or won).
static func skins_of(c: Dictionary) -> Array:
	var list := [{ "id": "default", "name": "Default", "image": c.image, "owner": c.name }]
	for sk in FQData.SKINS.get(c.name, []):
		if sk.get("ascended") and not ascensions_on() and not (sk.get("unlock") and _file().has_section_key("ascension", sk.unlock)):
			continue
		var s: Dictionary = sk.duplicate()
		s.owner = c.name
		list.append(s)
	return list


static func locked(sk: Dictionary) -> bool:
	if sk.get("unlock") and not _file().has_section_key("ascension", sk.unlock):
		return true
	if sk.get("chaos") and not _file().has_section_key("chaos", "%s:%s" % [sk.chaos, sk.owner]):
		return true
	return false


## The line a locked skin shows on hover.
static func lock_text(sk: Dictionary) -> String:
	if sk.get("chaos"):
		var e = FQData.encounters.get(sk.chaos)
		return "[Locked] Clear %s on Chaos with %s in your party." % [e.name if e != null else sk.chaos, sk.owner]
	var t = FQData.SKINS_DATA.get("ASCENSIONS", {}).get(sk.get("unlock", ""))
	return ("[Locked] " + str(t.text).replace("[", "").replace("]", "")) if t != null else ""


static func wearing(c: Dictionary) -> String:
	return str(_file().get_value("wear", c.name, "default"))


static func current(c: Dictionary) -> Dictionary:
	var id := wearing(c)
	for sk in skins_of(c):
		if sk.id == id and not locked(sk):
			return sk
	return skins_of(c)[0]


## The portrait a character shows everywhere (roster, team select, battle cards).
static func image_of(c: Dictionary) -> String:
	return current(c).image


## "Chaos" for a worn Chaos skin, the element for a worn Ascended skin, or "".
static func ascended_of(c: Dictionary) -> String:
	var sk := current(c)
	if sk.get("chaos"):
		return "Chaos"
	return str(sk.get("ascended", ""))


static func wear(c: Dictionary, id: String) -> void:
	var skin: Dictionary = skins_of(c)[0]
	for sk in skins_of(c):
		if sk.id == id and not locked(sk):
			skin = sk
	if skin.id == "default":
		if _file().has_section_key("wear", c.name):
			_file().erase_section_key("wear", c.name)
	else:
		_file().set_value("wear", c.name, skin.id)
	_store()
	sync(c.name)


## The summit of an Ascension climb unlocks one of the leader's Ascension skins (FG.unlockAscensionSkin).
static func unlock_ascension(name: String, skin_id: String) -> bool:
	for sk in FQData.SKINS.get(name, []):
		if sk.id == skin_id and sk.get("unlock"):
			if not _file().has_section_key("ascension", sk.unlock):
				_file().set_value("ascension", sk.unlock, Time.get_datetime_string_from_system(true))
				_store()
			return true
	return false


## Board skins follow what is worn (FQUi.skins: name -> skin id; the command line's --skins still wins for a run).
static func sync(name := "") -> void:
	for c in FQData.characters:
		if name != "" and c.name != name:
			continue
		var sk := current(c)
		if sk.id == "default":
			FQUi.skins.erase(c.name)
		else:
			FQUi.skins[c.name] = sk.id


## A Chaos stage won: the Chaos skin of every character in the party that this stage rewards.
## Returns [{ character, skin }] newly unlocked (in party order).
static func check_chaos(stage_id: String, names: Array) -> Array:
	var fresh := []
	for name in names:
		for sk in FQData.SKINS.get(name, []):
			var key := "%s:%s" % [stage_id, name]
			if sk.get("chaos") != stage_id or _file().has_section_key("chaos", key):
				continue
			_file().set_value("chaos", key, Time.get_datetime_string_from_system(true))
			var s: Dictionary = sk.duplicate()
			s.owner = name
			fresh.append({ "character": name, "skin": s })
	if not fresh.is_empty():
		_store()
	return fresh
