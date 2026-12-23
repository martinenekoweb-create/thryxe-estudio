class_name BoardManager
extends Node3D

var blocks: Array[BlockController] = []

func _ready() -> void:
	var stone := StandardMaterial3D.new()
	stone.albedo_color = Color("786f68")
	stone.vertex_color_use_as_albedo = true
	for i in 49:
		var block := BlockController.new()
		block.setup(i, stone)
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
					var gravel := p + Vector3(randf() - 0.5, 0.32, randf() - 0.5) * 0.77
					if maxf(absf(gravel.x), absf(gravel.z)) > 3.66:
						cave.rock(gravel, Vector3.ONE * cave.rng.randf_range(0.04, 0.24), Color("928c85"), 5)
	var wall := MeshInstance3D.new()
	cave.surface.generate_tangents()
	wall.mesh = cave.surface.commit()
	wall.material_override = stone
	add_child(wall)
	var pit := MeshInstance3D.new()
	pit.mesh = PlaneMesh.new()
	pit.scale = Vector3(9, 1, 9)
	pit.position.y = -0.64
	var dark := StandardMaterial3D.new()
	dark.albedo_color = Color("100e10")
	pit.material_override = dark
	add_child(pit)

func block_at(camera: Camera3D, point: Vector2) -> int:
	var hit = Plane(Vector3.UP).intersects_ray(camera.project_ray_origin(point), camera.project_ray_normal(point))
	if hit == null or absf(hit.x) >= 3.5 or absf(hit.z) >= 3.5:
		return -1
	return floori(hit.x + 3.5) + 7 * floori(hit.z + 3.5)
