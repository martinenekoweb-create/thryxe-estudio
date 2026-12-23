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

static func motes(parent: Node3D) -> void:
	var particles := CPUParticles3D.new()
	particles.amount = 85
	particles.lifetime = 5
	particles.preprocess = 5
	particles.emission_shape = CPUParticles3D.EMISSION_SHAPE_BOX
	particles.emission_box_extents = Vector3(6, 0.46, 4.3)
	particles.position.y = 0.7
	particles.gravity = Vector3(-0.025, 0.063, 0.026)
	particles.initial_velocity_max = 0.25
	particles.scale_amount_min = 0.008
	particles.scale_amount_max = 0.039
	var mesh := PlaneMesh.new()
	var mat := finish(Color.WHITE)
	mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	mat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	mat.vertex_color_use_as_albedo = true
	mat.blend_mode = BaseMaterial3D.BLEND_MODE_ADD
	mat.albedo_texture = preload("res://art/halo.png")
	mesh.material = mat
	particles.mesh = mesh
	particles.color_ramp = Gradient.new()
	particles.color_ramp.offsets = PackedFloat32Array([0, 0.35, 1])
	particles.color_ramp.colors = PackedColorArray([Color.TRANSPARENT, Color("ffd08a"), Color.TRANSPARENT])
	parent.add_child(particles)
