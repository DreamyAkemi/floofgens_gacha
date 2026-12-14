## FQSound: the approved sounds load, every button clicks, quiet buttons stay quiet, and dialogue lines are scheduled.
## godot --headless --path godot -s res://tests/audio_smoke.gd
## (How it actually sounds is checked by recording res://tests/audio_check.tscn, see that script.)
extends SceneTree

var heard: Array[String] = []


func _initialize() -> void:
	run.call_deferred()


func run() -> void:
	var snd = root.get_node_or_null("FQSound")
	assert(snd != null, "FQSound autoload is registered")
	snd.played.connect(func(s: String) -> void: heard.append(s))
	for s in ["ui_click", "dialogue_tick"]:
		assert(snd._stream(s) != null, "sound %s is built and imported" % s)
	var tick: AudioStreamWAV = snd._stream("dialogue_tick")
	assert(tick.format == AudioStreamWAV.FORMAT_16_BITS, "dialogue_tick imported uncompressed")
	print("PASS: approved sounds load (uncompressed)")

	var b := Button.new()
	root.add_child(b)
	b.pressed.emit()
	assert(heard == ["ui_click"], "a Button clicks")
	var painted := Control.new()  # like FQPainted: a Control with its own `pressed` signal
	var s := GDScript.new()
	s.source_code = "extends Control\nsignal pressed\n"
	s.reload()
	painted.set_script(s)
	root.add_child(painted)
	painted.emit_signal("pressed")
	assert(heard.count("ui_click") == 2, "a painted button clicks")
	var quiet := Button.new()
	quiet.set_meta("fq_silent", true)
	root.add_child(quiet)
	quiet.pressed.emit()
	assert(heard.count("ui_click") == 2, "fq_silent keeps a button quiet")
	print("PASS: buttons click, fq_silent buttons don't")

	heard.clear()
	snd.speak("Hi, you!", 450.0)
	await process_frame
	var letters: Array = snd._lines.filter(func(l: Array) -> bool: return l[2] != 0)
	assert(heard == ["dialogue_tick"] and letters.size() == 5, "one tick per letter")
	var gap: float = snd.LETTER_GAP * snd.VOICE_RATE  # in samples; positions round to the nearest one or two
	assert(absf(letters[1][0] - letters[0][0] - gap) <= 2, "letters are LETTER_GAP apart")
	assert(absf(letters[2][0] - letters[1][0] - gap * 6) <= 2, "'i', then the comma holding four letters' time, then the space")
	assert(snd._tick_at(450.0).size() < snd._tick_at(330.0).size(), "a higher voice resamples the tick")
	snd.stop_speaking()
	assert(snd._lines.filter(func(l: Array) -> bool: return l[0] > snd._clock).is_empty(), "stop_speaking drops unheard letters")
	assert(is_equal_approx(snd.speak_time("Hi, you!"), snd.LETTER_GAP * 14), "speak_time matches the schedule")
	print("PASS: dialogue lines are scheduled letter by letter and can be stopped")

	snd.play("no_such_sound")  # warns once, never breaks the game
	print("PASS: a missing sound is only a warning")
	quit()
