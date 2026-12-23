class_name MiningController
extends Node3D

signal updated
signal sound(cue: String)

@onready var board: BoardManager = $Board
@onready var camera: CameraController = $Camera
@onready var effects: AnimationManager = $Effects
var game := GameManager.new()
var hovered := -1
var modal := false
var discovery := ""

func _ready() -> void:
	effects.sound.connect(sound.emit)

func start(amount: int, bombs: int) -> void:
	if game.start(amount, bombs):
		board.reset()
		discovery = ""
		sound.emit("start")
		updated.emit()

func collect() -> void:
	if game.collect():
		_focus(-1)
		sound.emit("collect")
		updated.emit()

func random_dig() -> void:
	var available: Array[int] = []
	for block in board.blocks:
		if not block.opened:
			available.append(block.index)
	if not available.is_empty():
		dig(available.pick_random())

func _input(event: InputEvent) -> void:
	if event is InputEventMouseMotion and game.state == GameManager.State.MINING:
		_focus(-1 if modal else board.block_at(camera, event.position))

func _unhandled_input(event: InputEvent) -> void:
	if modal or game.state != GameManager.State.MINING:
		return
	if event is InputEventMouseButton and event.button_index == MOUSE_BUTTON_LEFT and event.pressed:
		dig(board.block_at(camera, event.position))

func _focus(index: int) -> void:
	if hovered != -1:
		board.blocks[hovered].surface_value(&"focus", 0.0)
	hovered = -1
	if index != -1 and not board.blocks[index].opened:
		hovered = index
		board.blocks[index].surface_value(&"focus", 0.78)
	Input.set_default_cursor_shape(Input.CURSOR_POINTING_HAND if hovered != -1 else Input.CURSOR_ARROW)

func dig(index: int) -> void:
	var outcome := game.begin_dig(index)
	if outcome < 0:
		return
	_focus(-1)
	updated.emit()
	var block := board.blocks[index]
	await effects.strike(block)
	board.reveal(index, outcome)
	discovery = Deposit.NAMES[outcome]
	if outcome == Deposit.Kind.BOMB:
		sound.emit("warning")
		await get_tree().create_timer(0.4).timeout
		await effects.explode(block.position)
	else:
		sound.emit(["gold", "diamond", "emerald", "aether"][outcome])
		await get_tree().create_timer(0.25).timeout
	game.finish_dig()
	if game.state == GameManager.State.PAID:
		sound.emit("collect")
	updated.emit()
