class_name BoardManager
extends Node3D

var blocks: Array[BlockController] = []
var deposits := Node3D.new()

func _stone() -> ShaderMaterial:
	var stone := ShaderMaterial.new()
	stone.shader = preload("res://world/basalt.gdshader")
	stone.set_shader_parameter("rock", preload("res://art/basalt.png"))
	stone.set_shader_parameter("fracture", preload("res://art/impact.png"))
	return stone

func _ready() -> void:
	add_child(deposits)
	var stone := _stone()
	var palette := [Color("796955"), Color("967e62"), Color("686f7e"), Color("817768"), Color("515563")]
	for i in 49:
		var block := BlockController.new()
		var mat := stone.duplicate() as ShaderMaterial
		mat.set_shader_parameter("atlas", Vector2(i % 4, floori(i / 4.0) % 4))
		var color: Color = palette[(i * 17 + i * i * 7 + floori(i / 7.0)) % palette.size()]
		mat.set_shader_parameter("tint", Vector3(color.r, color.g, color.b))
		block.setup(i, mat)
		blocks.append(block)
		add_child(block)
	var cave := StoneGeometry.new(7736)
	for ring in 4:
		for side in 4:
			for j in 13 + ring * 2:
				var radius := 4.02 + ring * 0.93
				var t := (j + cave.rng.randf_range(-0.2, 0.2)) * 2.0 * radius / (13 + ring * 2) - radius
				var p := Vector3(radius, cave.rng.randf_range(-0.56, -0.24), t).rotated(Vector3.UP, side * PI / 2)
				var r := cave.rng.randf_range(0.4, 0.62) + ring * 0.18
				cave.rock(p, Vector3(r, r * cave.rng.randf_range(0.5, 1.75), r), Color.WHITE * cave.rng.randf_range(0.48, 1))
				for k in 5:
					var gravel := p + Vector3(cave.rng.randf() - 0.5, 0.32, cave.rng.randf() - 0.5) * 0.77
					if maxf(absf(gravel.x), absf(gravel.z)) > 3.66:
						cave.rock(gravel, Vector3.ONE * cave.rng.randf_range(0.04, 0.24), Color("928c85"), 5)
	var wall := MeshInstance3D.new()
	cave.surface.generate_tangents()
	wall.mesh = cave.surface.commit()
	stone.set_shader_parameter("wall", true)
	stone.set_shader_parameter("tint", Vector3(0.48, 0.46, 0.45))
	wall.material_override = stone
	add_child(wall)
	var pit := MeshInstance3D.new()
	pit.mesh = PlaneMesh.new()
	pit.scale = Vector3(9, 1, 9)
	pit.position.y = -0.64
	var dark := StandardMaterial3D.new()
	dark.albedo_color = Color("050609")
	pit.material_override = dark
	add_child(pit)
	for x in [-4.11, 4.11]:
		for z in [-2.24, 2.24]:
			Props.lantern(self, Vector3(x, 0.07, z))
	for p in [Vector3(-3.95, 0, 0.23), Vector3(4.08, 0, -0.43), Vector3(1.95, 0, 3.92), Vector3(-1.82, 0, -3.9)]:
		for i in 8:
			var spike := CylinderMesh.new()
			spike.radial_segments = 5
			spike.rings = 0
			spike.top_radius = 0.034
			spike.bottom_radius = cave.rng.randf_range(0.065, 0.15)
			spike.height = cave.rng.randf_range(0.48, 0.96)
			var dir := Vector3.RIGHT.rotated(Vector3.UP, i * TAU / 8)
			var crystal := Color("177aad") if i % 3 else Color("32b7d9")
			var shard := Props.part(self, spike, Props.finish(crystal, 0.31, 0.13), p + dir * 0.15 + Vector3.UP * 0.26)
			shard.rotate(dir.cross(Vector3.UP), -cave.rng.randf_range(0.28, 0.96))
		Props.halo(self, p + Vector3.UP * 0.84, Color("1978af"), 1.97)
	for i in 22:
		var p := Vector3(cave.rng.randi_range(-3, 2) + 0.5, 0.11, cave.rng.randi_range(-3, 2) + 0.5)
		var hue := Color("59bafa") if i % 3 else Color("ff6218")
		Props.halo(self, p, hue, cave.rng.randf_range(0.26, 0.78))
		Props.halo(self, p, Color("ffebcb"), 0.15)
	Props.motes(self)

func reveal(index: int, kind: Deposit.Kind) -> void:
	var item := Deposit.new()
	var block := blocks[index]
	item.position = Vector3(block.position.x, -0.41, block.position.z)
	item.setup(kind, index)
	deposits.add_child(item)
	var tween := item.create_tween().set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)
	tween.tween_property(item, "position:y", 0.047, 0.32)

func reset() -> void:
	for item in deposits.get_children():
		item.queue_free()
	for block in blocks:
		block.reset()

func block_at(camera: Camera3D, point: Vector2) -> int:
	var hit = Plane(Vector3.UP).intersects_ray(camera.project_ray_origin(point), camera.project_ray_normal(point))
	if hit == null or absf(hit.x) >= 3.5 or absf(hit.z) >= 3.5:
		return -1
	return floori(hit.x + 3.5) + 7 * floori(hit.z + 3.5)
