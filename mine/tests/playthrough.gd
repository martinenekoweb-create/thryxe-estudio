extends SceneTree

var cues: Array[String] = []

func _initialize() -> void:
	run.call_deferred()

func run() -> void:
	var mine: MiningController = preload("res://mine.tscn").instantiate()
	root.add_child(mine)
	mine.sound.connect(func(cue: String): cues.append(cue))
	var game := mine.game
	var board := mine.board
	game.odds.rng.seed = 7627
	for viewport_size: Vector2i in [Vector2i(1440, 900), Vector2i(390, 844), Vector2i(768, 1024), Vector2i(844, 390)]:
		root.size = viewport_size
		await process_frame
		mine.camera.frame()
		for block in board.blocks:
			var point := mine.camera.unproject_position(block.position)
			assert(root.get_visible_rect().has_point(point))
			assert(board.block_at(mine.camera, point) == block.index)
	assert(board.block_at(mine.camera, Vector2.ZERO) == -1)
	Engine.time_scale = 6
	mine.start(1000, 5)
	for kind in 4:
		var index := game._results.find(kind)
		assert(index >= 0)
		var event := InputEventMouseButton.new()
		event.pressed = true
		event.button_index = MOUSE_BUTTON_LEFT
		event.position = mine.camera.unproject_position(board.blocks[index].position)
		mine._unhandled_input(event)
		assert(game.state == GameManager.State.REVEALING)
		mine.collect()
		mine.random_dig()
		await mine.updated
		assert(game.state == GameManager.State.MINING and game.draws == kind+1)
		assert(board.blocks[index].opened and not board.blocks[index].visible)
		mine.dig(index)
		assert(game.state == GameManager.State.MINING and board.deposits.get_child_count() == kind+1)
	var payout := game.prize()
	mine.collect()
	assert(game.balance == 99000 + payout)
	mine.start(500, 10)
	await process_frame
	assert(board.deposits.get_child_count() == 0)
	for block in board.blocks:
		assert(block.visible and not block.opened)
	await mine.dig(game._results.find(Deposit.Kind.BOMB))
	assert(game.state == GameManager.State.LOST and game.balance == 98500 + payout)
	assert(game.history.size() == 2 and game.prize() == 0)
	for cue in ["swing", "hit", "break", "gravel", "gold", "diamond", "emerald", "aether", "warning", "blast", "collect"]:
		assert(cue in cues)
	mine.start(100, 3)
	assert(game.state == GameManager.State.MINING)
	# Let the audio mixer retire outstanding playbacks before terminating the tree.
	Engine.time_scale = 1
	mine.get_node("Audio").toggle()
	mine.queue_free()
	await create_timer(0.25).timeout
	print("Playthrough passed: 49 targets at four sizes, four minerals, cash-out, explosion and restart")
	quit()
