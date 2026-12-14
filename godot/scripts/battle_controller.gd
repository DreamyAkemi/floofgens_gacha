## The fight, between the engine (FQB) and the screen. It owns the battle state and the flow of turns:
## enemy turns stepped one at a time, the player's turn waiting for a choice (or Auto choosing), each action
## run in the engine at once and then replayed event by event through the presenter, so the cards show what
## happened in order. It knows nothing about how things look: the screen listens to its signals and gives it
## a presenter with `play_event(ev)` (awaited) and `wave_started()`.
extends Node
class_name FQBattleController

signal restarted
signal changed                    # anything may have changed: redraw from the state
signal pending_changed(key: String)
signal finished(phase: String)

var state: Dictionary
var team_names: Array = ["DRLa", "Jello", "Erlyn"]
var enc_id := "alphaEasy"
var seed := 0
var auto := false
var fast := false
var busy := false
var pending := ""                 # the ability chosen for the acting ally, waiting for a target or a second tap
var presenter: Object
var ev_index := 0
var endless_run = null            # a Gauntlet run: this fight plays its current round (FQEndless), else null
var resume := false               # the next start() replays the round's saved choices first (a run continued)
var _run := 0                     # bumps on a new fight, so a loop from an old one stops


func start(p_seed: int, go := true) -> void:
	seed = p_seed
	_run += 1
	if endless_run != null:
		var r: Dictionary = endless_run
		state = FQEndless.resume_round(r, { "autoEnemies": false }) if resume else FQEndless.start_round(r, { "autoEnemies": false })
		resume = false
		seed = int(r.roundPlan.seed)
		team_names = r.team.duplicate()
	else:
		var team: Array = team_names.map(func(n): return FQData.character(n))
		state = FQB.start_battle(team, FQData.encounters[enc_id], seed, { "autoEnemies": false })
	ev_index = state.events.size()
	busy = false
	pending = ""
	if _run > 1:
		restarted.emit()
	changed.emit()
	if go:
		next()


func acting():
	return state.allies[state.active] if state.get("phase") == "player" else null


func actions() -> Array:
	return FQB.get_actions(state) if state.get("phase") == "player" else []


func entry(key: String):
	for e in actions():
		if e.key == key:
			return e
	return null


func unit_of(id):
	for list in [state.allies, state.enemies, state.summons]:
		for u in list:
			if u.id == id:
				return u
	return null


func everyone() -> Array:
	return state.allies + state.enemies + state.summons


func wait(s: float) -> void:
	await get_tree().create_timer(s * (0.45 if fast else 1.0)).timeout


## Whatever comes next: an enemy's turn, the player's (Auto plays it), or the end.
func next() -> void:
	var run := _run
	# A manual turn must be interactive when the screen receives changed.
	busy = state.phase != "player" or auto
	changed.emit()
	if state.phase == "won" or state.phase == "lost":
		busy = true
		finished.emit(state.phase)
		return
	if drop_waiting():
		busy = true
		if presenter != null:
			await presenter.drop_pick()
		else:
			take_first_drop()
		if run != _run:
			return
		next()
		return
	if state.phase == "enemy":
		busy = true
		await wait(0.45)
		if run != _run:
			return
		FQB.step_enemy(state)
		await replay()
		if run == _run:
			next()
		return
	_set_pending("")
	if auto:
		busy = true
		await wait(0.5)
		if run != _run:
			return
		if not auto or state.phase != "player":
			busy = false
			next()
			return
		var c := FQAuto.auto_choose(state)
		act(c.key, c.get("targetId"))


## The player chose an ability. Returns what the screen should do: "acted", "pending" (waiting for a
## target, or for a second tap to confirm), or "" (nothing: busy, or not usable).
## A mouse click on an ability with nothing to pick uses it at once; a finger taps twice (the first tap
## shows what it does). An ability with only one possible target goes off at once on a click.
func choose(key: String, touch := false) -> String:
	if busy or state.phase != "player":
		return ""
	if auto:
		set_auto(false)
	var e = entry(key)
	if e == null or not e.usable:
		return ""
	var kind := str(e.ability.get("target"))
	if kind == "enemy" or kind == "ally":
		var valid := FQB.valid_targets(state, acting(), e.ability)
		if valid.size() == 1 and (not touch or pending == key):
			act(key, valid[0].id)
			return "acted"
		_set_pending("" if (pending == key and not touch) else key)
		return "pending"
	if touch and pending != key:
		_set_pending(key)
		return "pending"
	act(key, null)
	return "acted"


## A tap on a card: uses the chosen ability on it, if it is a valid target.
func pick_target(id: String) -> bool:
	if busy or state.phase != "player" or pending == "":
		return false
	var e = entry(pending)
	if e == null:
		return false
	for t in FQB.valid_targets(state, acting(), e.ability):
		if t.id == id:
			act(pending, id)
			return true
	return false


func cancel() -> void:
	if not busy:
		_set_pending("")


func targets_for_pending() -> Array:
	var e = entry(pending) if pending != "" else null
	if e == null:
		return []
	var kind := str(e.ability.get("target"))
	if kind != "enemy" and kind != "ally":
		return []
	return FQB.valid_targets(state, acting(), e.ability)


func act(key: String, target_id) -> void:
	var run := _run
	busy = true
	_set_pending("")
	FQB.act(state, key, target_id)
	if endless_run != null:   # so the round can be resumed from its save
		endless_run.decisions.append([key, target_id])
		FQEndless.save(endless_run)
	await replay()
	if run == _run:
		next()


func set_auto(on: bool) -> void:
	auto = on
	changed.emit()
	if auto and not busy and state.phase == "player":
		next()


## Play the events the engine wrote since last time, one by one, through the presenter.
func replay() -> void:
	var run := _run
	while ev_index < state.events.size():
		var ev: Dictionary = state.events[ev_index]
		ev_index += 1
		if presenter != null:
			if ev.type == "wave":
				await presenter.play_event(ev)
				presenter.wave_started()
			else:
				await presenter.play_event(ev)
		if run != _run:
			return


## Jump ahead without animation (for screenshots): `steps` player actions on Auto, and enemy turns between.
func skip(steps: int) -> void:
	var played := 0
	while (played < steps or state.phase == "enemy") and (state.phase == "player" or state.phase == "enemy"):
		if drop_waiting():
			take_first_drop()
		elif state.phase == "enemy":
			FQB.step_enemy(state)
		else:
			var c := FQAuto.auto_choose(state)
			FQB.act(state, c.key, c.get("targetId"))
			played += 1
		var wave := false
		for i in range(ev_index, state.events.size()):
			if state.events[i].type == "wave":
				wave = true
		ev_index = state.events.size()
		if wave and presenter != null:
			presenter.wave_started()
	busy = state.phase != "player"
	changed.emit()


## Stops this fight's turn loop for good (left mid-pick: the run resumes from its save).
func halt() -> void:
	_run += 1
	busy = true


## Gauntlet: a mini-boss fell and its perk waits to be picked (the fight pauses until it is).
func drop_waiting() -> bool:
	return endless_run != null and (state.phase == "player" or state.phase == "enemy") and float(FQB.g(state.endless, "dropsPending", 0.0)) > 0


func take_first_drop() -> void:
	FQEndless.open_drop(endless_run)
	FQEndless.take_drop(state, endless_run.offer.items[0])


func _set_pending(key: String) -> void:
	if key == pending:
		return
	pending = key
	pending_changed.emit(key)
