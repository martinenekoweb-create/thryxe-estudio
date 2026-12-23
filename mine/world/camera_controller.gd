class_name CameraController
extends Camera3D

const DISTANCE := 26.0
const PITCH := deg_to_rad(13)
var portrait := false
var board_center: Vector2
var board_size: float
var shake := 0.0
var pivot: Vector3

func _ready() -> void:
	get_viewport().size_changed.connect(frame)
	frame()

func frame() -> void:
	var screen := get_viewport().get_visible_rect().size
	# Keep text at native resolution and bound only the 3D fill rate on HiDPI screens.
	get_viewport().scaling_3d_scale = clampf(sqrt(1750000.0 / (screen.x * screen.y)), 0.5, 1.0)
	portrait = screen.x < screen.y * 1.04
	if portrait:
		board_size = minf(screen.x * 0.88, screen.y * 0.53)
		board_center = Vector2(screen.x * 0.5, screen.y * 0.14 + board_size * 0.51)
	else:
		board_size = minf(screen.y * 0.79, screen.x * 0.56)
		board_center = screen * Vector2(0.64, 0.535)
	var unit := 7.0 / board_size
	fov = rad_to_deg(2.0 * atan(screen.y * unit / (2 * DISTANCE)))
	rotation.x = PITCH - PI / 2
	var offset := (screen * 0.5 - board_center) * unit
	pivot = basis * Vector3(offset.x, -offset.y, DISTANCE)
	position = pivot

func _process(delta: float) -> void:
	if shake > 0:
		shake = maxf(shake - delta * 0.6, 0.0)
		position = pivot + basis * Vector3(randf_range(-shake, shake), randf_range(-shake, shake), 0)
