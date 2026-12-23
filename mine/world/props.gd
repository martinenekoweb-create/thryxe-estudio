class_name Props
extends RefCounted

static func finish(color: Color, metal := 0.0, glow := 0.0) -> StandardMaterial3D:
	var mat := StandardMaterial3D.new()
	mat.albedo_color = color
	mat.metallic = metal
	mat.roughness = 0.32
	if glow > 0:
		mat.emission_enabled = true
		mat.emission = color
		mat.emission_energy_multiplier = glow
	return mat

static func part(parent: Node3D, mesh: Mesh, mat: Material, pos: Vector3) -> MeshInstance3D:
	var obj := MeshInstance3D.new()
	obj.mesh = mesh
	obj.material_override = mat
	obj.position = pos
	parent.add_child(obj)
	return obj

static func cylinder(parent: Node3D, pos: Vector3, radius: float, length: float, mat: Material, taper := 1.0) -> MeshInstance3D:
	var mesh := CylinderMesh.new()
	mesh.radial_segments = 12
	mesh.rings = 0
	mesh.top_radius = radius * taper
	mesh.bottom_radius = radius
	mesh.height = length
	return part(parent, mesh, mat, pos)

static func halo(parent: Node3D, pos: Vector3, color: Color, size: float) -> MeshInstance3D:
	var mesh := PlaneMesh.new()
	mesh.size = Vector2.ONE * size
	var mat := finish(color)
	mat.albedo_texture = preload("res://art/halo.png")
	mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	mat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	mat.blend_mode = BaseMaterial3D.BLEND_MODE_ADD
	var obj := part(parent, mesh, mat, pos)
	obj.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	return obj

static func lantern(parent: Node3D, pos: Vector3) -> void:
	var iron := finish(Color("392621"), 0.47)
	var brass := finish(Color("c07632"), 0.36)
	var coal := finish(Color("ff6812"), 0.0, 0.45)
	cylinder(parent, pos, 0.4, 0.68, iron, 0.89)
	cylinder(parent, pos + Vector3.UP * 0.35, 0.32, 0.09, brass)
	cylinder(parent, pos + Vector3.UP * 0.44, 0.28, 0.12, iron)
	cylinder(parent, pos + Vector3.UP * 0.55, 0.23, 0.22, coal, 0.8)
	cylinder(parent, pos + Vector3.UP * 0.67, 0.124, 0.05, finish(Color("ffb638"), 0, 0.75))
	for i in 6:
		var dir := Vector3.RIGHT.rotated(Vector3.UP, i * TAU / 6)
		cylinder(parent, pos + dir * 0.254 + Vector3.UP * 0.53, 0.028, 0.24, brass)
		var rib := cylinder(parent, pos + dir * 0.182 + Vector3.UP * 0.65, 0.017, 0.17, iron)
		rib.rotate(dir.cross(Vector3.UP), 1.21)
	halo(parent, pos + Vector3.UP * 0.74, Color(1.0, 0.28, 0.045, 0.79), 3.01)
	halo(parent, pos + Vector3.UP * 0.75, Color("ff8423"), 1.22)

# One static quad batch per emitter. Avoids instanced particle buffers on WebGL.
static func motes(parent: Node3D, floating := true) -> MeshInstance3D:
	var st := SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	for i in (85 if floating else 24):
		var center := Vector3(randf_range(-6, 6), 0.2, randf_range(-4, 4)) if floating else Vector3.ZERO
		var r := randf_range(0.01, 0.04) if floating else randf_range(0.3, 0.56)
		var seed_color := Color(randf(), randf(), randf())
		for uv: Vector2 in [Vector2.ZERO, Vector2.RIGHT, Vector2.ONE, Vector2.ONE, Vector2.DOWN, Vector2.ZERO]:
			st.set_color(seed_color)
			st.set_uv(uv)
			st.add_vertex(center + Vector3(uv.x - 0.5, 0, uv.y - 0.5) * r * 2)
	var mat := ShaderMaterial.new()
	mat.shader = preload("res://world/grit.gdshader")
	mat.set_shader_parameter("floating", floating)
	mat.set_shader_parameter("mask_tex", preload("res://art/halo.png") if floating else preload("res://art/dust.png"))
	var batch := part(parent, st.commit(), mat, Vector3.ZERO)
	batch.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	batch.extra_cull_margin = 1.5
	return batch
