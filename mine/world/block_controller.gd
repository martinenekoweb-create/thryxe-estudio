class_name BlockController
extends MeshInstance3D

var index: int
var rest_y: float

func setup(id: int, stone: Material) -> void:
	index = id
	name = "Slab_%02d" % id
	var geometry := StoneGeometry.new(4185 + id)
	mesh = geometry.slab()
	rest_y = geometry.rng.randf_range(-0.031, 0.031)
	position = Vector3(id % 7 - 3, rest_y, floori(id / 7.0) - 3)
	rotation.y = geometry.rng.randi_range(0, 3) * PI / 2 + geometry.rng.randf_range(-0.012, 0.012)
	material_override = stone
