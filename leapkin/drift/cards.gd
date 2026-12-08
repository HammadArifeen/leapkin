extends Node2D
# The upgrade pick. The game pauses and two sticker cards slap down over the
# board: the left key (or a tap on the left half of the screen) takes the
# left card, right takes the right. A held steering key or finger doesn't
# count; it has to be a fresh press, a moment after the cards land.

signal picked(card)

const Stage := preload("res://leapkin/stage.gd")
const FONT10 := preload("res://leapkin/font/leapkin_10.tres")
const FONT20 := preload("res://leapkin/font/leapkin_20.tres")
const PILL_WHITE := preload("res://leapkin/art/ui/pill_white.png")
const PILL_YELLOW := preload("res://leapkin/art/ui/pill_yellow.png")
const PILL_INK := preload("res://leapkin/art/ui/pill_ink.png")
const ICONS := preload("res://leapkin/art/drift/icons.png")
const ICON_ORDER := ["shot", "twin", "quad", "crit", "orb", "orb_big", "zap", "storm",
	"boom", "boom_big", "heart", "boost", "shield", "wheel", "clover"]
const INK := Color("2a1d0e")
const BROWN := Color("8a6b4a")
const CARD := Vector2(90, 104)
const ARM_MS := 350

var auto_pick := -1          # test bot: take this card by itself
var _cards := []
var _nodes := []
var _opened_ms := 0
var _done := false
var _saw_touch := false


func _init() -> void:
	pause_mode = Node.PAUSE_MODE_PROCESS
	z_as_relative = false
	z_index = 220


func open(cards: Array, touch: bool) -> void:
	_cards = cards
	_opened_ms = OS.get_ticks_msec()
	add_child(Dim.new())
	var title := _sticker("PICK ONE!", PILL_YELLOW, FONT20, INK, Vector2(0, -88))
	title.rect_rotation = -3
	_slap(title, 0.0)
	for i in cards.size():
		var c := _card(cards[i], Vector2(-47 + 94 * i, -6))
		c.rect_rotation = -3 if i == 0 else 3
		_nodes.append(c)
		_slap(c, 0.06 + 0.06 * i)
	var how := "TAP LEFT OR RIGHT" if touch else "PRESS LEFT OR RIGHT"
	_slap(_sticker(how, PILL_INK, FONT10, Color.white, Vector2(0, 66)), 0.2)


func _card(card: Dictionary, center: Vector2) -> NinePatchRect:
	var p := _patch(PILL_WHITE, CARD, center)
	var idx: int = max(0, ICON_ORDER.find(str(card.get("icon", "shot"))))
	var atlas := AtlasTexture.new()
	atlas.atlas = ICONS
	atlas.region = Rect2(idx * 12, 0, 12, 12)
	var icon := TextureRect.new()
	icon.texture = atlas
	icon.rect_scale = Vector2(2, 2)
	icon.rect_position = Vector2((CARD.x - 24) / 2.0, 8)
	icon.mouse_filter = Control.MOUSE_FILTER_IGNORE
	p.add_child(icon)
	var y := 38.0
	for line in Stage._wrap(str(card["name"]), 12):
		p.add_child(_line(line, INK, y))
		y += 11.0
	y += 4.0
	for line in Stage._wrap(str(card["info"]), 12):
		p.add_child(_line(line, BROWN, y))
		y += 11.0
	# brawl: what the other side gets out of the deal
	y += 3.0
	for line in Stage._wrap(str(card.get("warn", "")), 12):
		p.add_child(_line(line, Color("dc1f2c"), y))
		y += 11.0
	return p


func _line(text: String, col: Color, y: float) -> Label:
	var l := Label.new()
	l.text = text
	l.add_font_override("font", FONT10)
	l.add_color_override("font_color", col)
	l.rect_position = Vector2(0, y)
	l.rect_size = Vector2(CARD.x, 10)
	l.align = Label.ALIGN_CENTER
	l.mouse_filter = Control.MOUSE_FILTER_IGNORE
	return l


func _sticker(text: String, tex: Texture, font: Font, col: Color, center: Vector2) -> NinePatchRect:
	var size := Vector2(round(font.get_string_size(text).x + 18.0), font.get_height() + 8.0)
	var p := _patch(tex, size, center)
	var l := Label.new()
	l.text = text
	l.add_font_override("font", font)
	l.add_color_override("font_color", col)
	l.rect_position = Vector2(0, 4)
	l.rect_size = Vector2(size.x, font.get_height())
	l.align = Label.ALIGN_CENTER
	l.mouse_filter = Control.MOUSE_FILTER_IGNORE
	p.add_child(l)
	return p


func _patch(tex: Texture, size: Vector2, center: Vector2) -> NinePatchRect:
	var p := NinePatchRect.new()
	p.texture = tex
	p.patch_margin_left = 4
	p.patch_margin_right = 4
	p.patch_margin_top = 4
	p.patch_margin_bottom = 4
	p.rect_size = size
	p.rect_position = (center - size / 2.0).round()
	p.rect_pivot_offset = size / 2.0
	p.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(p)
	return p


func _slap(p: Control, delay: float) -> void:
	var t := Tween.new()
	add_child(t)
	p.rect_scale = Vector2(0.01, 0.01)
	t.interpolate_property(p, "rect_scale", Vector2(1.8, 1.8), Vector2.ONE, 0.22, Tween.TRANS_BACK, Tween.EASE_OUT, delay)
	t.start()


func _process(_delta: float) -> void:
	if auto_pick >= 0 and not _done and OS.get_ticks_msec() - _opened_ms > 500:
		_pick(int(min(auto_pick, _cards.size() - 1)))


func _input(event: InputEvent) -> void:
	if _done or OS.get_ticks_msec() - _opened_ms < ARM_MS:
		return
	var i := -1
	if event.is_action_pressed("move_left") or event.is_action_pressed("ui_left"):
		i = 0
	elif event.is_action_pressed("move_right") or event.is_action_pressed("ui_right"):
		i = 1
	elif event is InputEventScreenTouch and event.pressed:
		_saw_touch = true
		i = _half(event.position)
	elif event is InputEventMouseButton and event.pressed and event.button_index == BUTTON_LEFT and not _saw_touch and event.device != -1:
		i = _half(event.position)
	if i >= 0:
		get_tree().set_input_as_handled()
		_pick(int(min(i, _cards.size() - 1)))


func _half(pos: Vector2) -> int:
	return 0 if pos.x < get_viewport().get_visible_rect().size.x * 0.5 else 1


func _pick(i: int) -> void:
	_done = true
	var t := Tween.new()
	add_child(t)
	for j in _nodes.size():
		var n: Control = _nodes[j]
		if j == i:
			t.interpolate_property(n, "rect_scale", Vector2(1.25, 1.25), Vector2(1.1, 1.1), 0.25, Tween.TRANS_BACK, Tween.EASE_OUT)
			t.interpolate_property(n, "rect_rotation", n.rect_rotation, 0.0, 0.2)
		else:
			t.interpolate_property(n, "modulate", Color.white, Color(1, 1, 1, 0), 0.2)
			t.interpolate_property(n, "rect_position", n.rect_position, n.rect_position + Vector2(0, 30), 0.2)
	t.start()
	yield(get_tree().create_timer(0.32, true), "timeout")
	emit_signal("picked", _cards[i])
	queue_free()


# Darkens the board behind the cards.
class Dim:
	extends Node2D

	func _draw() -> void:
		draw_rect(Leapkin.WIN, Color(0.165, 0.114, 0.055, 0.45))
