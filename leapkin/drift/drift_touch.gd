extends CanvasLayer
# Phone controls for Leapkin Drift: hold the left or right half of the screen
# to steer that way. Two big pads in the band under the board show it, but a
# touch anywhere on that half counts, so thumbs never have to aim. Both held
# at once cancel out, like both arrow keys. A mouse works the same way.
# Same layout interface as touch_controls.gd, so the level lays both out alike.

signal shown_changed

const BAND := 124.0

var enabled := true
var shown := false
var band_top := 0.0
var side_gap := 0.0
var _held := {}              # touch index -> -1 (left) or 1 (right)
var _mouse_side := 0
var _saw_touch := false
var _pads := {}


func _ready() -> void:
	layer = 20
	# keep tracking fingers while the upgrade pick pauses the game
	pause_mode = Node.PAUSE_MODE_PROCESS
	for side in [-1, 1]:
		var p := Pad.new()
		p.setup(side)
		p.visible = false
		add_child(p)
		_pads[side] = p
	get_viewport().connect("size_changed", self, "_layout")
	_layout()
	_set_shown(OS.has_touchscreen_ui_hint())


func turn() -> int:
	if not enabled:
		return 0
	var l := _mouse_side < 0
	var r := _mouse_side > 0
	for s in _held.values():
		if s < 0:
			l = true
		else:
			r = true
	return int(r) - int(l)


func _layout() -> void:
	var size := get_viewport().get_visible_rect().size
	var band: float = min(BAND, size.y - band_top) if band_top > 0.0 else BAND
	var cy: float = min(size.y - band * 0.5, size.y - 44.0)
	if side_gap > 0.0:
		_pads[-1].position = Vector2(max(48.0, side_gap * 0.5), cy)
		_pads[1].position = Vector2(size.x - max(48.0, side_gap * 0.5), cy)
	else:
		_pads[-1].position = Vector2(max(52.0, size.x * 0.25), cy)
		_pads[1].position = Vector2(size.x - max(52.0, size.x * 0.25), cy)


func _set_shown(v: bool) -> void:
	if v == shown:
		return
	shown = v
	for p in _pads.values():
		p.visible = v
	emit_signal("shown_changed")


func _side(pos: Vector2) -> int:
	return -1 if pos.x < get_viewport().get_visible_rect().size.x * 0.5 else 1


func _input(event: InputEvent) -> void:
	if event is InputEventKey and shown and event.pressed:
		_set_shown(false)
		return
	# Godot turns the first finger into a fake mouse too, and sends that fake
	# press *before* the real touch: skip fakes (device -1) or a release gets
	# lost and the steering sticks.
	if (event is InputEventMouseButton or event is InputEventMouseMotion) and (event.device == -1 or _saw_touch):
		return
	if event is InputEventScreenTouch:
		_saw_touch = true
		_mouse_side = 0
		if not shown:
			_set_shown(true)
		if event.pressed:
			_held[event.index] = _side(event.position)
		else:
			_held.erase(event.index)
		_refresh()
	elif event is InputEventScreenDrag:
		# a thumb sliding over the middle switches sides
		if _held.has(event.index):
			_held[event.index] = _side(event.position)
			_refresh()
	elif event is InputEventMouseButton and event.button_index == BUTTON_LEFT:
		_mouse_side = _side(event.position) if event.pressed else 0
		_refresh()
	elif event is InputEventMouseMotion and _mouse_side != 0:
		if event.button_mask & BUTTON_MASK_LEFT == 0:
			_mouse_side = 0     # the release happened off the page
		else:
			_mouse_side = _side(event.position)
		_refresh()


func _notification(what: int) -> void:
	# a call, a notification shade or a tab switch can swallow the release
	if what == MainLoop.NOTIFICATION_WM_FOCUS_OUT or what == MainLoop.NOTIFICATION_APP_PAUSED:
		release_all()


func _refresh() -> void:
	var t := turn()
	_pads[-1].set_down(t < 0 or (_has(-1) and enabled))
	_pads[1].set_down(t > 0 or (_has(1) and enabled))


func _has(side: int) -> bool:
	if _mouse_side == side:
		return true
	for s in _held.values():
		if s == side:
			return true
	return false


func release_all() -> void:
	_held.clear()
	_mouse_side = 0
	_refresh()


# One pad: a white sticker with a fat ink arrow and HOLD under it.
class Pad:
	extends Node2D
	const PILL := preload("res://leapkin/art/ui/pill_white.png")
	const FONT10 := preload("res://leapkin/font/leapkin_10.tres")
	const SIZE := Vector2(92, 60)
	var side := -1
	var _down := false

	func setup(s: int) -> void:
		side = s
		var bg := NinePatchRect.new()
		bg.texture = PILL
		bg.patch_margin_left = 4
		bg.patch_margin_right = 4
		bg.patch_margin_top = 4
		bg.patch_margin_bottom = 4
		bg.rect_size = SIZE
		bg.rect_position = -SIZE / 2.0
		bg.mouse_filter = Control.MOUSE_FILTER_IGNORE
		add_child(bg)
		var arrow := Arrow.new()
		arrow.side = s
		arrow.position = Vector2(0, -7)
		add_child(arrow)
		var l := Label.new()
		l.text = "HOLD"
		l.add_font_override("font", FONT10)
		l.add_color_override("font_color", Color("8a6b4a"))
		l.rect_size = Vector2(SIZE.x, 10)
		l.rect_position = Vector2(-SIZE.x / 2.0, 12)
		l.align = Label.ALIGN_CENTER
		l.mouse_filter = Control.MOUSE_FILTER_IGNORE
		add_child(l)

	func set_down(v: bool) -> void:
		if v == _down:
			return
		_down = v
		scale = Vector2(1.08, 0.9) if v else Vector2.ONE
		modulate = Color(1.0, 0.93, 0.75) if v else Color.white


class Arrow:
	extends Node2D
	var side := -1

	func _draw() -> void:
		var s: float = float(side)
		var pts := PoolVector2Array([Vector2(14 * s, 0), Vector2(-6 * s, -12), Vector2(-6 * s, 12)])
		var rim := PoolVector2Array([Vector2(17 * s, 0), Vector2(-8 * s, -15), Vector2(-8 * s, 15)])
		var x0: float = -15.0 if s > 0 else 6.0
		draw_colored_polygon(rim, Color(1, 1, 1))
		draw_rect(Rect2(Vector2(x0 - 2, -6), Vector2(13, 12)), Color(1, 1, 1))
		draw_colored_polygon(pts, Color("2a1d0e"))
		draw_rect(Rect2(Vector2(x0, -4), Vector2(9, 8)), Color("2a1d0e"))
