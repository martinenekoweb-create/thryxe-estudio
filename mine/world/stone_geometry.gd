class_name StoneGeometry
extends RefCounted

var rng := RandomNumberGenerator.new()
var surface := SurfaceTool.new()

func _init(seed_value: int) -> void:
	rng.seed = seed_value
	surface.begin(Mesh.PRIMITIVE_TRIANGLES)

func triangle(a: Vector3, b: Vector3, c: Vector3, tint: Color, offset := Vector2.ZERO) -> void:
	var normal := (c - a).cross(b - a).normalized()
	for v: Vector3 in [a, b, c]:
		surface.set_normal(normal)
		surface.set_color(tint)
		surface.set_uv(Vector2(v.x + v.y * 0.31, v.z + v.y * 0.67) + offset)
		surface.add_vertex(v)

func join(upper: PackedVector3Array, lower: PackedVector3Array, tint: Color) -> void:
	for i in upper.size():
		triangle(upper[i - 1], lower[i - 1], lower[i], tint)
		triangle(upper[i - 1], lower[i], upper[i], tint)

func slab() -> ArrayMesh:
	var rim := PackedVector3Array()
	for j in 4:
		var cut := rng.randf_range(0.055, 0.154)
		var edge := [
			Vector3(-0.485, 0, -0.485 + cut),
			Vector3(-0.485 + cut * rng.randf_range(0.68, 1.18), 0, -0.485),
			Vector3(rng.randf_range(-0.21, 0.21), 0, -0.485)
		]
		for point: Vector3 in edge:
			rim.append(point.rotated(Vector3.UP, -PI * j / 2) +
				Vector3(rng.randf_range(-0.009, 0.009), rng.randf_range(-0.013, 0.013), rng.randf_range(-0.009, 0.009)))
	var crown := PackedVector3Array()
	var lip := PackedVector3Array()
	var base := PackedVector3Array()
	for v in rim:
		crown.append(v * rng.randf_range(0.88, 0.96))
		lip.append(v - Vector3.UP * rng.randf_range(0.034, 0.072))
		base.append(v * 0.98 - Vector3.UP * 0.66)
	var center := Vector3(0, rng.randf_range(0.0, 0.023), 0)
	for i in crown.size():
		triangle(center, crown[i - 1], crown[i], Color.WHITE)
	join(crown, lip, Color(0.96, 0.94, 0.88))
	join(lip, base, Color(0.39, 0.38, 0.36))
	surface.generate_tangents()
	return surface.commit()

# Two broken rings produce a closed silhouette even when a rock projects over a ledge.
func rock(pos: Vector3, size: Vector3, tint: Color, sides := 7) -> void:
	var top := PackedVector3Array()
	var bottom := PackedVector3Array()
	var angle := rng.randf() * TAU
	for i in sides:
		var a := angle + (i + rng.randf_range(-0.26, 0.26)) * TAU / sides
		var dir := Vector3(cos(a), 0, sin(a))
		top.append(pos + (dir * rng.randf_range(0.38, 0.93) + Vector3.UP * rng.randf_range(0.14, 0.91)) * size)
		bottom.append(pos + (dir * rng.randf_range(0.74, 1.2) - Vector3.UP * 0.64) * size)
	for i in sides:
		triangle(pos + Vector3.UP * size.y, top[i - 1], top[i], tint)
		triangle(pos - Vector3.UP * size.y, bottom[i], bottom[i - 1], tint)
	join(top, bottom, tint)
