class_name UIManager
extends HudWidgets

@onready var mine: MiningController = get_parent()
@onready var audio: AudioManager = $"../Audio"
@onready var game := mine.game
var stake_index := 2
var risk_index := 1
var dialog := ""
var rebuild_pending := false

func _ready() -> void:
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	get_viewport().size_changed.connect(refresh)
	mine.updated.connect(_changed)
	refresh()

func _changed() -> void:
	if game.can_start() and game.balance >= GameManager.STAKES[0]:
		while GameManager.STAKES[stake_index] > game.balance:
			stake_index -= 1
	refresh()

func refresh() -> void:
	if not rebuild_pending:
		rebuild_pending = true
		_layout.call_deferred()

func _layout() -> void:
	rebuild_pending = false
	for child in get_children():
		remove_child(child)
		child.queue_free()
	var screen := get_viewport().get_visible_rect().size
	size = screen
	var camera := mine.camera
	var shade := ColorRect.new()
	var mat := ShaderMaterial.new()
	mat.shader = preload("res://ui/shade.gdshader")
	mat.set_shader_parameter("center", camera.board_center / screen)
	mat.set_shader_parameter("extent", Vector2.ONE * camera.board_size * 0.5 / screen)
	mat.set_shader_parameter("portrait", camera.portrait)
	shade.material = mat
	unit = 1.0
	place(self, shade, Rect2(Vector2.ZERO, screen))
	if camera.portrait:
		_mobile(screen)
	else:
		_desktop(screen)
	if not dialog.is_empty():
		_dialog(screen)

func _desktop(screen: Vector2) -> void:
	unit = minf(screen.y / 900.0, screen.x / 1130.0)
	var w := screen.x / unit
	var h := screen.y / unit
	image(self, Rect2(29, 14, 53, 53), preload("res://art/studio.png"))
	text(self, Rect2(87, 15, 122, 28), "THRYXE", 22, IVORY, 850, HORIZONTAL_ALIGNMENT_LEFT)
	text(self, Rect2(88, 42, 119, 16), "S T U D I O", 12, MUTED, 650, HORIZONTAL_ALIGNMENT_LEFT)
	_balance(w-427, 18)
	_utilities(w-181, 18, false)
	var x := clampf(w * 0.174, 197, w * 0.64 - 558)
	var y := (h - 900) / 2
	_title(x, y + 105, 350)
	var card := panel(self, Rect2(x-178, y+261, 356, 480), Color("13171ef5"), Color("ffffff26"), 20)
	_selector(card, 22, 20, 312, true)
	_selector(card, 22, 119, 312, false)
	panel(card, Rect2(22, 226, 312, 1), LINE, Color.TRANSPARENT, 0)
	_stats(card, 22, 246, 312)
	_progress(card, 22, 325, 312)
	_actions(card, 22, 383, 312, 68)
	action(self, Rect2(x-124, y+759, 248, 48), "Historial de rondas", 57845, _open.bind("Historial"), false, true, true)
	_status(self, Rect2(x-180, y+815, 360, 32))

func _mobile(screen: Vector2) -> void:
	var cam := mine.camera
	unit = minf(screen.x / 380.0, screen.y / 650.0)
	var w := screen.x / unit
	_balance(12, 9)
	_utilities(w-161, 9, true)
	_title(w/2, 54, minf(183, (cam.board_center.y / unit - cam.board_size * 0.5 / unit - 65) * 3.5), true)
	var top := cam.board_center.y + cam.board_size * 0.52
	unit = minf(screen.x / 380.0, (screen.y - top) / 302)
	w = screen.x / unit
	var y := top / unit + (screen.y / unit - top / unit - 296) * 0.42
	var card := panel(self, Rect2(w/2-180, y, 360, 266), Color("13171efa"), LINE, 17)
	_selector(card, 13, 8, 163, true)
	_selector(card, 184, 8, 163, false)
	_stats(card, 16, 90, 328)
	_progress(card, 16, 153, 328)
	_actions(card, 13, 199, 334, 53)
	_status(self, Rect2(w/2-182, y+268, 364, 27))

func _title(x: float, y: float, width: float, compact := false) -> void:
	var half := width / 2
	var size_px := 12 if compact else 18
	var offset := 29 if compact else 48
	text(self, Rect2(x-offset, y, offset*2, size_px+4), "T H E", size_px, GOLD, 850)
	for dir in [-1, 1]:
		var span := half * 0.8 - offset
		panel(self, Rect2(x + dir*(offset+span/2) - span/2, y+size_px/2.0+2, span, 1), GOLD, Color.TRANSPARENT, 0)
	image(self, Rect2(x-half, y+size_px+5, width, width*0.25), preload("res://art/title.png"))

func _balance(x: float, y: float) -> void:
	var width := 200 if mine.camera.portrait else 233
	var bar := panel(self, Rect2(x, y, width, 45), Color("131820f2"), LINE, 12)
	text(bar, Rect2(8, 0, 78, 45), "Saldo demo", 13, MUTED)
	icon(bar, Rect2(94, 0, 20, 45), 57495, 17, GOLD)
	text(bar, Rect2(119, 0, width-128, 45), money(game.balance), 17, IVORY, 750)

func _utilities(x: float, y: float, mobile: bool) -> void:
	var gap := 49 if mobile else 53
	action(self, Rect2(x, y, 44, 45), "", 57772 if audio.muted else 57771, _sound)
	action(self, Rect2(x+gap, y, 44, 45), "", 57474, _open.bind("Cómo jugar"))
	if mobile:
		action(self, Rect2(x+gap*2, y, 44, 45), "", 57845, _open.bind("Historial"))
	else:
		action(self, Rect2(x+gap*2, y, 44, 45), "", 57626 if _maximized() else 57618, _fullscreen)

func _selector(parent: Control, x: float, y: float, width: float, bet: bool) -> void:
	var idx := stake_index if bet else risk_index
	var choices := GameManager.STAKES if bet else GameManager.BOMBS
	var compact := width < 200
	var h := 45 if compact else 54
	text(parent, Rect2(x, y, width, 23), "Apuesta demo" if bet else "Bombas", 15, MUTED, 550, HORIZONTAL_ALIGNMENT_LEFT)
	var field := panel(parent, Rect2(x, y+29, width, h), WELL, LINE, 11)
	var room := width - 2*h
	var amount := str(int(choices[idx] / 100.0)) if bet else str(choices[idx])
	var offset := minf(32, amount.length() * 6.0)
	icon(field, Rect2(width/2-offset-24, 0, 22, h), 57495 if bet else 58111, 19, GOLD if bet else Color("ff815c"))
	text(field, Rect2(h+11, 0, room, h), amount, 20, IVORY, 750)
	if game.can_start():
		var can_increase := idx < choices.size()-1
		if bet and can_increase and game.balance >= choices[0]:
			can_increase = choices[idx+1] <= game.balance
		action(field, Rect2(4, 4, h-8, h-8), "", 57628, _step.bind(bet, -1), false, idx > 0)
		action(field, Rect2(width-h+4, 4, h-8, h-8), "", 57661, _step.bind(bet, 1), false, can_increase)

func _step(bet: bool, delta: int) -> void:
	if bet:
		stake_index += delta
	else:
		risk_index += delta
	refresh()

func _stats(parent: Control, x: float, y: float, width: float) -> void:
	for i in 2:
		var left := x + width * 0.5 * i
		text(parent, Rect2(left, y, width/2, 21), "Multiplicador" if not i else "Premio", 15, MUTED, 550)
		var value := ("%.2f×" % game.multiplier()).replace(".", ",") if not i else money(game.prize())
		text(parent, Rect2(left+3, y+19, width/2-6, 42), value, 29, CYAN if not i else GOLD, 800)
	panel(parent, Rect2(x+width/2, y+6, 1, 46), LINE, Color.TRANSPARENT, 0)

func _progress(parent: Control, x: float, y: float, width: float) -> void:
	var available: int = 49 - (game.bombs if game.state != GameManager.State.SETUP else GameManager.BOMBS[risk_index])
	icon(parent, Rect2(x, y, 17, 24), 58665, 16, MUTED)
	text(parent, Rect2(x+24, y, width-110, 24), "Bloques seguros", 14, MUTED, 550, HORIZONTAL_ALIGNMENT_LEFT)
	text(parent, Rect2(x+width-80, y, 80, 24), "%d / %d" % [game.draws, available], 15, IVORY, 700, HORIZONTAL_ALIGNMENT_RIGHT)
	panel(parent, Rect2(x, y+30, width, 5), Color("303640"), Color.TRANSPARENT, 2)
	if game.draws:
		panel(parent, Rect2(x, y+30, width*game.draws/available, 5), CYAN, Color.TRANSPARENT, 2)

func _actions(parent: Control, x: float, y: float, width: float, h: float) -> void:
	if game.can_start():
		var title := "Comenzar ronda" if game.state == GameManager.State.SETUP else "Nueva ronda"
		action(parent, Rect2(x, y, width, h), title, 58822, _start, true)
	else:
		var active := game.state == GameManager.State.MINING
		action(parent, Rect2(x, y, width*0.48, h), "Continuar", 57694, mine.random_dig, false, active)
		action(parent, Rect2(x+width*0.51, y, width*0.49, h), "Recoger", 57495, mine.collect, true, active and game.draws > 0)

func _start() -> void:
	mine.start(GameManager.STAKES[stake_index], GameManager.BOMBS[risk_index])

func _status(parent: Control, rect: Rect2) -> void:
	match game.state:
		GameManager.State.SETUP:
			text(parent, rect, "Créditos ficticios · Sin dinero real", 14, Color("9099a7"), 500)
		GameManager.State.LOST:
			text(parent, rect, "Bomba  ·  Has perdido %s" % money(game.stake), 16, Color("ff956d"))
		GameManager.State.PAID:
			text(parent, rect, "Has recogido %s créditos" % money(game.prize()), 16, GOLD)
		GameManager.State.MINING:
			var note := "Elige una losa o continúa al azar" if not game.draws else mine.discovery + "  ·  Sigue excavando o recoge"
			text(parent, rect, note, 15, IVORY)
		GameManager.State.REVEALING:
			text(parent, rect, "Excavando…", 15, GOLD)

func _open(title: String) -> void:
	dialog = title
	mine.modal = not dialog.is_empty()
	refresh()

func _dialog(screen: Vector2) -> void:
	unit = minf(screen.x/390, screen.y/470)
	unit = minf(unit, maxf(1.0, screen.y / 850))
	var area := screen / unit
	var cover := panel(self, Rect2(Vector2.ZERO, area), Color("030507cc"), Color.TRANSPARENT, 0)
	cover.mouse_filter = Control.MOUSE_FILTER_STOP
	var card := panel(cover, Rect2((area-Vector2(360, 404))/2, Vector2(360, 404)), Color("151921"), LINE, 16)
	text(card, Rect2(21, 18, 250, 44), dialog, 24, IVORY, 750, HORIZONTAL_ALIGNMENT_LEFT)
	action(card, Rect2(299, 17, 43, 43), "", 57778, _open.bind(""))
	if dialog == "Historial":
		if game.history.is_empty():
			text(card, Rect2(15, 163, 330, 48), "Todavía no has terminado una ronda.", 16, MUTED)
		for i in game.history.size():
			var row: Dictionary = game.history[i]
			var y := 74 + i*52
			text(card, Rect2(20, y, 193, 42), "%s  ·  %d bombas  ·  %d losas" % [money(row.stake), row.bombs, row.draws], 14, MUTED)
			text(card, Rect2(220, y, 120, 42), money(row.amount) if row.amount else "Bomba", 16, GOLD if row.amount else Color("ff815c"))
	else:
		var lines := [
			"Ajusta la apuesta y el número de bombas.",
			"Toca una losa o pulsa Continuar para",
			"excavar al azar. Cada hallazgo seguro",
			"aumenta el multiplicador por igual.",
			"Recoge el premio antes de dar con una",
			"bomba o perderás la apuesta de la ronda.",
			"Al llegar al límite de 10 000× o agotar las",
			"losas seguras, el cobro es automático.",
			"Sin dinero real. Si te quedas sin créditos,",
			"la próxima ronda repone el saldo demo."
		]
		for i in lines.size():
			text(card, Rect2(22, 74+i*29, 316, 26), lines[i], 15, GOLD if i >= 8 else IVORY, 500, HORIZONTAL_ALIGNMENT_LEFT)
		text(card, Rect2(22, 365, 316, 24), "Godot Engine · godotengine.org/license", 12, MUTED)

func _input(event: InputEvent) -> void:
	if event.is_action_pressed("ui_cancel") and not dialog.is_empty():
		_open("")
		get_viewport().set_input_as_handled()

func _sound() -> void:
	audio.toggle()
	refresh()

func _maximized() -> bool:
	return DisplayServer.window_get_mode() == DisplayServer.WINDOW_MODE_FULLSCREEN

func _fullscreen() -> void:
	DisplayServer.window_set_mode(DisplayServer.WINDOW_MODE_WINDOWED if _maximized() else DisplayServer.WINDOW_MODE_FULLSCREEN)

static func money(cents: int) -> String:
	var whole := str(floori(cents/100.0))
	var pos := whole.length() - 3
	while pos > 0:
		whole = whole.insert(pos, ".")
		pos -= 3
	return whole + ",%02d" % (cents % 100)
