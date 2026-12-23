class_name AnimationManager
extends Node3D

signal sound(cue: String)

var pick := Pickaxe.new()
var chips: Array[MeshInstance3D] = []
var dust := CPUParticles3D.new()
var camera: CameraController

func _ready() -> void:
	camera = get_viewport().get_camera_3d()
	add_child(pick)
	pick.hide()
	var mat := Props.finish(Color("877462"))
	mat.vertex_color_use_as_albedo = true
	for i in 22:
		var geo := StoneGeometry.new(628 + i)
		geo.rock(Vector3.ZERO, Vector3(1, 0.65, 0.87), Color.WHITE * randf_range(0.5, 1.27), 5)
		var chip := Props.part(self, geo.surface.commit(), mat, Vector3.ZERO)
		chip.hide()
		chips.append(chip)
	dust.emitting = false
	dust.one_shot = true
	dust.explosiveness = 0.95
	dust.amount = 24
	dust.lifetime = 0.68
	dust.direction = Vector3.UP
	dust.spread = 78
	dust.initial_velocity_min = 0.45
	dust.initial_velocity_max = 1.8
	dust.gravity = Vector3(0, -1.4, 0)
	dust.scale_amount_min = 0.29
	dust.scale_amount_max = 0.57
	dust.color_ramp = Gradient.new()
	dust.color_ramp.colors = PackedColorArray([Color("eac3909c"), Color.TRANSPARENT])
	var cloud := PlaneMesh.new()
	var haze := Props.finish(Color.WHITE)
	haze.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	haze.vertex_color_use_as_albedo = true
	haze.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	haze.blend_mode = BaseMaterial3D.BLEND_MODE_ADD
	haze.albedo_texture = preload("res://art/dust.png")
	cloud.material = haze
	dust.mesh = cloud
	add_child(dust)

func strike(block: BlockController) -> void:
	block.opened = true
	block.surface_value(&"focus", 1.0)
	var origin := block.position
	pick.rotation = Vector3(0.84, 0.65, -0.18)
	pick.position = origin + Vector3(0.58, 0.44, 1.32).rotated(Vector3.UP, 0.65)
	pick.scale = Vector3.ONE * 0.1
	pick.show()
	var swing := create_tween()
	swing.tween_property(pick, "scale", Vector3.ONE, 0.13).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)
	sound.emit("swing")
	swing.tween_property(pick, "rotation:x", -0.21, 0.17).set_trans(Tween.TRANS_CUBIC).set_ease(Tween.EASE_IN)
	await swing.finished
	sound.emit("hit")
	camera.shake = 0.044
	block.surface_value(&"focus", 0.0)
	var recoil := create_tween()
	recoil.tween_property(pick, "rotation:x", 0.66, 0.16)
	recoil.parallel().tween_property(pick, "scale", Vector3.ONE * 0.01, 0.14).set_delay(0.08)
	recoil.tween_callback(pick.hide)
	var crack := create_tween()
	crack.tween_method(func(v: float): block.surface_value(&"damage", v), 0.05, 0.84, 0.16)
	crack.parallel().tween_property(block, "position:y", block.rest_y - 0.12, 0.13)
	_burst(origin, 0, 7, 0.073)
	dust.position = origin + Vector3.UP * 0.14
	dust.restart()
	await crack.finished
	sound.emit("break")
	block.hide()
	_burst(origin, 7, chips.size(), 0.23)
	await get_tree().create_timer(0.11).timeout
	sound.emit("gravel")

func _burst(origin: Vector3, start: int, end: int, radius: float) -> void:
	for i in range(start, end):
		var chip := chips[i]
		var dir := Vector3.RIGHT.rotated(Vector3.UP, i * 2.4)
		var speed := dir * randf_range(0.64, 2.1) + Vector3.UP * randf_range(1.55, 3.55)
		var size := radius * randf_range(0.36, 1.1)
		var flight := create_tween()
		chip.show()
		flight.tween_method(func(t: float):
			chip.position = origin + dir * radius + speed * t + Vector3.DOWN * 5.6 * t*t
			chip.rotation = Vector3(t * 11, t * 6, t * (i - 8))
			chip.scale = Vector3.ONE * size * (1.0 - smoothstep(0.21, 0.51, t))
		, 0.0, 0.52, 0.52)
		flight.tween_callback(chip.hide)

func explode(pos: Vector3) -> void:
	sound.emit("blast")
	camera.shake = 0.135
	_burst(pos, 0, chips.size(), 0.145)
	dust.position = pos
	dust.restart()
	var fire := Props.halo(self, pos + Vector3.UP * 0.69, Color("ff5a18"), 5.3)
	var flash := Props.halo(self, pos + Vector3.UP * 0.74, Color("fff9be"), 2.7)
	var tween := create_tween()
	tween.tween_property(flash, "scale", Vector3.ZERO, 0.25)
	tween.parallel().tween_property(fire, "scale", Vector3.ZERO, 0.56)
	await tween.finished
	fire.queue_free()
	flash.queue_free()
