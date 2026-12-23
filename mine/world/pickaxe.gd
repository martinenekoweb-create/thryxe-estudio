class_name Pickaxe
extends Node3D

func _init() -> void:
	var brass := Props.finish(Color("eda23f"), 0.33, 0.13)
	var grip := Props.finish(Color("52271c"))
	var wood := Props.finish(Color("a55b2a"))
	var steel := Props.finish(Color("b8c8d1"), 0.34, 0.12)
	Props.cylinder(self, Vector3(0, 0, -0.65), 0.061, 1.6, wood).rotation.x = PI/2
	for i in 6:
		Props.cylinder(self, Vector3(0, 0, -i * 0.074), 0.072, 0.068, grip).rotation.x = PI/2
	for z in [0.06, -0.435, -1.11, -1.22, -1.44]:
		Props.cylinder(self, Vector3(0, 0, z), 0.086, 0.076, brass).rotation.x = PI/2
	var head := StoneGeometry.new(2)
	var previous := PackedVector3Array()
	for i in range(-6, 7):
		var t := i / 6.0
		var radius := 0.008 + (1.0 - absf(t)) * 0.116
		var center := Vector3(t * 0.79, -t*t * 0.24, -1.32 + t*t * 0.25)
		var ring := PackedVector3Array()
		for j in 6:
			var a := j * TAU / 6
			ring.append(center + Vector3(0, sin(a), cos(a)) * radius)
		if i > -6:
			head.join(previous, ring, Color.WHITE)
		previous = ring
	steel.cull_mode = BaseMaterial3D.CULL_DISABLED
	Props.part(self, head.surface.commit(), steel, Vector3.ZERO)
	Props.cylinder(self, Vector3(0, 0, -1.32), 0.15, 0.19, brass).rotation.x = PI/2
