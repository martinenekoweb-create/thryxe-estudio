class_name Deposit
extends Node3D

enum Kind { GOLD, DIAMOND, EMERALD, AETHER, BOMB }
const HUES := [Color("ffab13"), Color("49d5ff"), Color("15ee94"), Color("b066ff"), Color("ff3215")]
const NAMES := ["Oro", "Diamante", "Esmeralda", "Éter", "Bomba"]

func setup(kind: Kind, index: int) -> void:
	var color: Color = HUES[kind]
	var geo := StoneGeometry.new(164 + index)
	for i in 12:
		var dir := Vector3.RIGHT.rotated(Vector3.UP, i * TAU / 12)
		geo.rock(dir * 0.37 - Vector3.UP * 0.25, Vector3.ONE * geo.rng.randf_range(0.09, 0.17), Color.WHITE, 5)
	Props.part(self, geo.surface.commit(), Props.finish(Color("473933")), Vector3.ZERO)
	Props.halo(self, Vector3.DOWN * 0.13, color, 1.42)
	if kind == Kind.BOMB:
		_bomb()
		return
	var gem := ShaderMaterial.new()
	gem.shader = preload("res://world/mineral.gdshader")
	gem.set_shader_parameter("hue", Vector3(color.r, color.g, color.b))
	gem.set_shader_parameter("metal", kind == Kind.GOLD)
	gem.set_shader_parameter("diamond", kind == Kind.DIAMOND)
	var ore := StoneGeometry.new(996 + index)
	match kind:
		Kind.GOLD:
			for i in 10:
				var dir := Vector3.RIGHT.rotated(Vector3.UP, i * 2.4)
				ore.rock(dir * sqrt(i * 0.013) + Vector3.UP * (0.08 - i * 0.021),
					Vector3.ONE * (0.23 - i * 0.014), Color.WHITE, 6)
		Kind.DIAMOND:
			_crystal(ore, Transform3D(Basis(Vector3.RIGHT, 0.39), Vector3.ZERO), 8, 0.365, 0.16)
		Kind.EMERALD, Kind.AETHER:
			var count := 3 if kind == Kind.EMERALD else 6
			for i in count:
				var turn := Basis(Vector3.UP, i * TAU / count + index)
				var tilt := 0.29 if i == 0 else 0.94
				var pose := Transform3D(turn * Basis(Vector3.RIGHT, tilt), turn.z * 0.115)
				_crystal(ore, pose, 6 if count == 3 else 4, 0.17 if count == 3 else 0.127, 0.31)
	Props.part(self, ore.surface.commit(), gem, Vector3.ZERO)
	Props.halo(self, Vector3(-0.085, 0.43, -0.17), Color("fff4dd"), 0.32)

func _crystal(geo: StoneGeometry, pose: Transform3D, sides: int, radius: float, crown: float) -> void:
	var rim := PackedVector3Array()
	var tip := PackedVector3Array()
	for j in sides:
		var dir := Vector3.RIGHT.rotated(Vector3.UP, -j * TAU / sides)
		rim.append(pose * (dir * radius + Vector3.UP * 0.05))
		tip.append(pose * (dir * radius * 0.55 + Vector3.UP * crown))
	geo.join(tip, rim, Color.WHITE)
	for j in sides:
		geo.triangle(pose * Vector3.UP * (crown + 0.073), tip[j - 1], tip[j], Color.WHITE)
		geo.triangle(pose * Vector3.DOWN * 0.32, rim[j], rim[j - 1], Color.WHITE)

func _bomb() -> void:
	var body := SphereMesh.new()
	body.radius = 0.33
	body.height = 0.66
	body.radial_segments = 22
	body.rings = 12
	Props.part(self, body, Props.finish(Color("3e3b43"), 0.46), Vector3.ZERO)
	var hot := Props.finish(Color("ff2812"), 0, 0.85)
	Props.cylinder(self, Vector3.ZERO, 0.336, 0.061, hot).rotation.x = 0.78
	var fuse := Node3D.new()
	add_child(fuse)
	fuse.rotation = Vector3(-0.69, 0, -0.46)
	Props.cylinder(fuse, Vector3.UP * 0.32, 0.109, 0.11, Props.finish(Color("b47330")))
	Props.cylinder(fuse, Vector3.UP * 0.44, 0.031, 0.18, hot)
	Props.halo(self, fuse.basis.y * 0.54, Color("ff5116"), 0.64)
	Props.halo(self, fuse.basis.y * 0.55, Color.WHITE, 0.23)
