class_name AudioManager
extends Node

var muted := false
var ambience := AudioStreamPlayer.new()
var sounds := {}

func _ready() -> void:
	for cue in ["swing", "hit", "break", "gravel", "gold", "diamond", "emerald", "aether",
			"warning", "blast", "start", "collect"]:
		var player := AudioStreamPlayer.new()
		player.stream = load("res://audio/%s.wav" % cue)
		player.volume_db = -4
		add_child(player)
		sounds[cue] = player
	var cave := preload("res://audio/cave.wav")
	cave.loop_mode = AudioStreamWAV.LOOP_FORWARD
	cave.loop_end = cave.get_length() * cave.mix_rate
	ambience.stream = cave
	ambience.volume_db = -8
	add_child(ambience)

func play(cue: String) -> void:
	if muted:
		return
	if not ambience.playing:
		ambience.play()
	var player: AudioStreamPlayer = sounds[cue]
	if cue in ["hit", "break", "gravel", "swing"]:
		player.pitch_scale = randf_range(0.92, 1.08)
	player.play()

func toggle() -> void:
	muted = not muted
	if muted:
		ambience.stop()
		for player in sounds.values():
			player.stop()
	else:
		ambience.play()
