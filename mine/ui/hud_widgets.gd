class_name HudWidgets
extends Control

const INK := Color("241701")
const GOLD := Color("ffc45a")
const IVORY := Color("fff6e7")
const MUTED := Color("b3b9c4")
const CYAN := Color("71dbfe")
const LINE := Color("ffffff20")
const WELL := Color("090c11ed")
const ICONS := preload("res://art/lucide.ttf")
const FACE := preload("res://art/hubot.ttf")
var fonts := {}
var unit := 1.0

func typeface(weight: int) -> Font:
	if not fonts.has(weight):
		var variation := FontVariation.new()
		variation.base_font = FACE
		variation.variation_opentype = {"weight": weight, "width": 100}
		fonts[weight] = variation
	return fonts[weight]

func place(parent: Control, node: Control, rect: Rect2) -> void:
	node.position = (rect.position * unit).round()
	node.size = (rect.size * unit).round()
	if not node is BaseButton:
		node.mouse_filter = Control.MOUSE_FILTER_IGNORE
	parent.add_child(node)

func box(fill: Color, line: Color, radius: int) -> StyleBoxFlat:
	var style := StyleBoxFlat.new()
	style.bg_color = fill
	style.border_color = line
	style.set_border_width_all(maxi(1, roundi(unit)) if line.a > 0 else 0)
	style.set_corner_radius_all(roundi(radius * unit))
	style.content_margin_left = 0
	style.content_margin_right = 0
	style.content_margin_top = 0
	style.content_margin_bottom = 0
	return style

func panel(parent: Control, rect: Rect2, fill := WELL, line := LINE, radius := 12) -> Panel:
	var surface := Panel.new()
	surface.add_theme_stylebox_override("panel", box(fill, line, radius))
	place(parent, surface, rect)
	return surface

func text(parent: Control, rect: Rect2, value: String, size_px := 16, color := IVORY,
		weight := 600, align := HORIZONTAL_ALIGNMENT_CENTER) -> Label:
	var label := Label.new()
	label.horizontal_alignment = align
	label.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	label.add_theme_color_override("font_color", color)
	var font := ICONS if weight == 0 else typeface(weight)
	label.add_theme_font_override("font", font)
	var px := roundi(size_px * unit)
	while px > 9 and font.get_string_size(value, HORIZONTAL_ALIGNMENT_LEFT, -1, px).x > rect.size.x * unit + 1:
		px -= 1
	label.add_theme_font_size_override("font_size", px)
	label.text = value
	place(parent, label, rect)
	return label

func icon(parent: Control, rect: Rect2, glyph: int, px := 20, color := IVORY) -> void:
	text(parent, rect, String.chr(glyph), px, color, 0)

func image(parent: Control, rect: Rect2, texture: Texture2D) -> TextureRect:
	var art := TextureRect.new()
	art.texture = texture
	art.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	art.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
	place(parent, art, rect)
	return art

func action(parent: Control, rect: Rect2, title: String, glyph: int, callback: Callable,
		primary := false, enabled := true, flat := false) -> Button:
	var button := Button.new()
	button.disabled = not enabled
	button.mouse_default_cursor_shape = Control.CURSOR_POINTING_HAND if enabled else Control.CURSOR_ARROW
	button.pressed.connect(callback)
	button.accessibility_name = title if title else {
		57628: "Reducir", 57661: "Aumentar", 57771: "Silenciar", 57772: "Activar sonido",
		57474: "Cómo jugar", 57845: "Historial", 57778: "Cerrar", 57618: "Pantalla completa",
		57626: "Salir de pantalla completa"
	}.get(glyph, "")
	var fill := Color("282d35") if not flat else Color.TRANSPARENT
	var line := LINE if not flat else Color.TRANSPARENT
	if primary:
		fill = Color("ffbb44")
		line = Color("ffe198")
	for state in ["normal", "hover", "pressed", "disabled", "focus"]:
		var style := box(fill, line, 10)
		match state:
			"hover":
				style.bg_color = Color("ffd16c") if primary else Color("393e47")
			"pressed":
				style.bg_color = Color("e89a2c") if primary else Color("161a22")
			"disabled":
				style.bg_color = Color("20242b")
			"focus":
				style.draw_center = false
				style.border_color = CYAN
		if primary and state in ["normal", "hover"]:
			style.shadow_size = roundi(unit * 12)
			style.shadow_color = Color("ffb14032")
			style.border_width_bottom = maxi(2, roundi(3 * unit))
			style.border_blend = true
		button.add_theme_stylebox_override(state, style)
	place(parent, button, rect)
	var fg := INK if primary else IVORY
	if not enabled:
		fg = Color("7d8491")
	var px := 18 if primary else 15
	var weight := 800 if primary else 600
	var width := minf(rect.size.x - 44, typeface(weight).get_string_size(title, HORIZONTAL_ALIGNMENT_LEFT, -1, px).x + 2)
	var left := (rect.size.x - width - 31) / 2
	if title.is_empty():
		icon(button, Rect2(Vector2.ZERO, rect.size), glyph, 20, fg)
	else:
		icon(button, Rect2(left, 0, 23, rect.size.y), glyph, 21 if primary else 18, fg)
		text(button, Rect2(left + 31, 0, width, rect.size.y), title, px, fg, weight)
	return button
