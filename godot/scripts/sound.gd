extends Node
## FQSound (autoload): plays FloofQuest's sound effects.
##
## The sounds are made outside Godot by `audio-src/build.py` in the agreed style (docs/AUDIO_STYLE.md) and land in
## res://assets/audio/sfx/<name>.wav. Play one with FQSound.play("<name>").
##
## Every button clicks on its own: any BaseButton, and any Control with a `pressed` signal (the painted Ascension buttons),
## gets the approved click when pressed. Set the meta "fq_silent" on a button to keep it quiet.
## Dialogue: FQSound.tick(hz) for one letter (for a typewriter that reveals text itself), or FQSound.speak(text, hz).

signal played(sound: String)  ## for tests

const DIR := "res://assets/audio/sfx/"
const DIALOGUE_HZ := 330.0  ## the pitch dialogue_tick.wav is rendered at (fqsound.DIALOGUE_HZ)
const LETTER_GAP := 0.064  ## approved: about 16 letters a second
const PAUSE_AFTER := "!?.,;:"  ## punctuation that holds four letters' time
const VARY_SEMITONES := 0.5  ## random pitch on each play, so repeated sounds don't grate (+-3%)
const VARY_DB := 1.5
const POLYPHONY := 12

var _streams := {}
var _missing := {}
var _players: Array[AudioStreamPlayer] = []
var _next := 0
var _speech := 0  # bumps to cancel the line being spoken


func _ready() -> void:
	process_mode = Node.PROCESS_MODE_ALWAYS
	for bus in ["SFX", "Music"]:
		if AudioServer.get_bus_index(bus) == -1:
			AudioServer.add_bus()
			var i := AudioServer.bus_count - 1
			AudioServer.set_bus_name(i, bus)
			AudioServer.set_bus_send(i, "Master")
	for i in POLYPHONY:
		var p := AudioStreamPlayer.new()
		p.bus = "SFX"
		add_child(p)
		_players.append(p)
	get_tree().node_added.connect(_on_node_added)


## Plays a sound by name. pitch multiplies the speed (1 = as rendered). vary adds the small random pitch and level.
func play(sound: String, pitch := 1.0, volume_db := 0.0, vary := true) -> void:
	var stream := _stream(sound)
	if stream == null:
		return
	var p := _player()
	p.stream = stream
	p.pitch_scale = pitch * (pow(2.0, randf_range(-VARY_SEMITONES, VARY_SEMITONES) / 12.0) if vary else 1.0)
	p.volume_db = volume_db + (randf_range(-VARY_DB, 0.0) if vary else 0.0)
	p.play()
	played.emit(sound)


## One dialogue letter at a character's pitch (Hz), now. Steady pitch, as approved: no random variation.
func tick(hz := DIALOGUE_HZ) -> void:
	if _voice_start():
		_lines.append([_clock, _tick_at(hz), 0])
		played.emit("dialogue_tick")


## Speaks a line: one tick per letter, LETTER_GAP apart, a longer pause after punctuation. Awaitable.
## The letters are mixed at exact sample positions, so the rhythm stays even whatever the frame rate.
## A new speak() or stop_speaking() drops the letters not yet heard.
func speak(text: String, hz := DIALOGUE_HZ) -> void:
	stop_speaking()
	if not _voice_start():
		return
	var id := _speech
	var samples := _tick_at(hz)
	var at := 0.0
	for c in text:
		if is_letter(c):
			_lines.append([_clock + int(at * VOICE_RATE), samples, id])
		at += LETTER_GAP * (4.0 if PAUSE_AFTER.contains(c) else 1.0)
	played.emit("dialogue_tick")
	await get_tree().create_timer(at, true, false, true).timeout


func stop_speaking() -> void:
	_speech += 1
	_lines = _lines.filter(func(l: Array) -> bool: return l[2] == 0 or l[0] < _clock)


## Seconds speak(text) takes, for a typewriter that wants to reveal the text in step with the voice.
static func speak_time(text: String) -> float:
	var t := 0.0
	for c in text:
		t += LETTER_GAP * (4.0 if PAUSE_AFTER.contains(c) else 1.0)
	return t


# ---- the dialogue voice: a stream we fill ourselves, sample by sample ----

const VOICE_RATE := 44100.0
const VOICE_DB := -3.0  # each tick peaks at -1 dB and their room tails overlap: keeps a line clear of clipping
var _voice: AudioStreamPlayer
var _feed: AudioStreamGeneratorPlayback
var _clock := 0  # samples pushed since the voice started
var _idle := 0
var _lines: Array = []  # [start sample, samples, speech id (0 = single tick)]
var _tick_cache := {}


func _voice_start() -> bool:
	if _voice == null:
		var gen := AudioStreamGenerator.new()
		gen.mix_rate = VOICE_RATE
		gen.buffer_length = 0.06
		_voice = AudioStreamPlayer.new()
		_voice.stream = gen
		_voice.bus = "SFX"
		_voice.volume_db = VOICE_DB
		add_child(_voice)
	if _tick_at(DIALOGUE_HZ).is_empty():
		return false
	if not _voice.playing:
		_voice.play()
		_feed = _voice.get_stream_playback()
		_clock = 0
		_lines.clear()
	_idle = 0
	return true


## The dialogue tick resampled to a pitch, as floats (cached per pitch).
func _tick_at(hz: float) -> PackedFloat32Array:
	var key := int(round(hz))
	if _tick_cache.has(key):
		return _tick_cache[key]
	var out := PackedFloat32Array()
	var wav := _stream("dialogue_tick") as AudioStreamWAV
	if wav == null or wav.format != AudioStreamWAV.FORMAT_16_BITS:
		if wav != null:
			push_warning("FQSound: dialogue_tick must be imported uncompressed (audio-src/build.py sets this)")
		return out
	var data := wav.data
	var n := data.size() / 2
	var src := PackedFloat32Array()
	src.resize(n)
	for i in n:
		src[i] = data.decode_s16(i * 2) / 32768.0
	var step := hz / DIALOGUE_HZ * float(wav.mix_rate) / VOICE_RATE
	out.resize(int((n - 1) / step))
	for j in out.size():
		var p := j * step
		var i := int(p)
		out[j] = lerpf(src[i], src[i + 1], p - i)
	_tick_cache[key] = out
	return out


func _process(_delta: float) -> void:
	if _voice == null or not _voice.playing:
		return
	var n := _feed.get_frames_available()
	if n <= 0:
		return
	var mix := PackedFloat32Array()
	mix.resize(n)
	var keep: Array = []
	for l in _lines:
		var start: int = l[0]
		var s: PackedFloat32Array = l[1]
		if start >= _clock + n:
			keep.append(l)
			continue
		var a := maxi(0, start - _clock)
		var b := mini(n, start + s.size() - _clock)
		for i in range(a, b):
			mix[i] += s[i + _clock - start]
		if start + s.size() > _clock + n:
			keep.append(l)
	_lines = keep
	var buf := PackedVector2Array()
	buf.resize(n)
	for i in n:
		buf[i] = Vector2(mix[i], mix[i])
	_feed.push_buffer(buf)
	_clock += n
	_idle = 0 if not _lines.is_empty() else _idle + n
	if _idle > VOICE_RATE:  # a second of silence: rest until the next line
		_voice.stop()


static func is_letter(c: String) -> bool:
	return c.to_lower() != c.to_upper() or c.is_valid_int()


## Player volume for "SFX" or "Music", 0..1. (Not saved yet: the options sliders come later.)
func set_level(bus: String, linear: float) -> void:
	var i := AudioServer.get_bus_index(bus)
	if i != -1:
		AudioServer.set_bus_volume_db(i, linear_to_db(clampf(linear, 0.0, 1.0)))


func _stream(sound: String) -> AudioStream:
	if _streams.has(sound):
		return _streams[sound]
	var path := DIR + sound + ".wav"
	if not ResourceLoader.exists(path):
		if not _missing.has(sound):
			_missing[sound] = true
			push_warning("FQSound: no sound named '%s' (expected %s; build it with audio-src/build.py)" % [sound, path])
		return null
	_streams[sound] = load(path)
	return _streams[sound]


func _player() -> AudioStreamPlayer:
	for k in POLYPHONY:  # a free voice if there is one, otherwise the oldest
		var p := _players[(_next + k) % POLYPHONY]
		if not p.playing:
			_next = (_next + k + 1) % POLYPHONY
			return p
	var q := _players[_next]
	_next = (_next + 1) % POLYPHONY
	return q


func _on_node_added(n: Node) -> void:
	if not n is Control or n.has_meta("fq_silent"):
		return
	if n is BaseButton or n.has_signal("pressed"):
		n.connect("pressed", _click.bind(n))


func _click(n: Node) -> void:
	if is_instance_valid(n) and not n.has_meta("fq_silent"):
		play("ui_click")
