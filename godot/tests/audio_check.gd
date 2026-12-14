extends Node
## Plays the approved sounds the way the game will, for recording with Godot's movie writer:
##   godot --path godot --fixed-fps 60 --write-movie <dir>/check.png --quit-after 330 res://tests/audio_check.tscn
## The movie writer saves Godot's real audio output as <dir>/check.wav, which audio-src checks against the approved files.
## Timeline: a button click at 0.5 s, the approved demo line at 1.5 s, then the line at a higher voice at about 3.9 s.

const LINE := "Hey! The path up the mountain is open now."


func _ready() -> void:
	var b := Button.new()
	b.text = "Click me"
	add_child(b)
	await get_tree().create_timer(0.5).timeout
	b.pressed.emit()  # the autoload's button hook makes the click
	await get_tree().create_timer(1.0).timeout
	await FQSound.speak(LINE)
	await get_tree().create_timer(0.3).timeout
	FQSound.speak(LINE, 450.0)
