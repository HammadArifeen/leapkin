extends CanvasLayer
# Phone controls, in a band under the board: a fixed joystick bottom-left and
# a HOP button bottom-right. The stick's base never moves; the knob follows
# the thumb inside it. Any touch on the left of the band grabs the stick, any
# touch on the right of the band hops, so neither needs precise aim.
# The stick hands its vector to the player through Leapkin.touch_move.

signal shown_changed

const HOP := preload("res://leapkin/art/ui/hop.png")
const HOP_DOWN := preload("res://leapkin/art/ui/hop_down.png")
const BASE := preload("res://leapkin/art/ui/joy_base.png")
const KNOB := preload("res://leapkin/art/ui/joy_knob.png")
const RADIUS := 26.0          # knob travel, in screen units
const GRAB := 2.0             # touches this many radii from the centre grab the stick
const BAND := 124.0           # height of the control band under the board
const HOP_R := 34.0           # touch radius of the HOP button

var enabled := true
var stick_only := false       # brawl: no HOP button, any touch grabs the stick
var shown := false
var band_top := 0.0           # where the band starts (set by the level layout)
var side_gap := 0.0           # wide screens: width of each column beside the board
var _hop: Sprite
var _base: Sprite
var _knob: Sprite
var _center := Vector2.ZERO
var _stick_index := -1
var _hop_index := -1
var _hop_t := 0.0


func _ready() -> void:
	layer = 20
	_base = Sprite.new()
	_base.texture = BASE
	add_child(_base)
	_knob = Sprite.new()
	_knob.texture = KNOB
	add_child(_knob)
	_hop = Sprite.new()
	_hop.texture = HOP
	add_child(_hop)
	for n in [_base, _knob, _hop]:
		n.visible = false
	get_viewport().connect("size_changed", self, "_layout")
	_layout()
	_set_shown(OS.has_touchscreen_ui_hint())


func _layout() -> void:
	var size := get_viewport().get_visible_rect().size
	var band: float = min(BAND, size.y - band_top) if band_top > 0.0 else BAND
	var cy: float = min(size.y - band * 0.5, size.y - 44.0)
	if side_gap > 0.0:
		# landscape: one control in each column beside the board
		_center = Vector2(max(40.0, side_gap * 0.5), cy)
		_hop.position = Vector2(size.x - max(36.0, side_gap * 0.5), cy)
	else:
		_center = Vector2(max(52.0, size.x * 0.24), cy)
		if stick_only:
			_center.x = size.x * 0.5
		_hop.position = Vector2(size.x - max(48.0, size.x * 0.22), cy)
	_base.position = _center
	_knob.position = _center


func _set_shown(v: bool) -> void:
	if v == shown:
		return
	shown = v
	_base.visible = v
	_knob.visible = v
	_hop.visible = v and not stick_only
	emit_signal("shown_changed")


func _process(delta: float) -> void:
	# a little life: the HOP button breathes, the knob eases home
	_hop_t += delta
	if _hop_index == -1:
		_hop.scale = Vector2.ONE * (1.0 + 0.03 * sin(_hop_t * 4.0))
	if _stick_index == -1:
		_knob.position = _knob.position.linear_interpolate(_center, min(1.0, delta * 18.0))


func _in_band(pos: Vector2) -> bool:
	return pos.y >= band_top - 8.0


func _input(event: InputEvent) -> void:
	if event is InputEventKey and shown and event.pressed:
		_set_shown(false)
		return
	if not enabled:
		return
	if event is InputEventScreenTouch:
		if not shown:
			_set_shown(true)
		var size := get_viewport().get_visible_rect().size
		if event.pressed:
			var near_stick: bool = event.position.distance_to(_center) < RADIUS * GRAB
			var near_hop: bool = event.position.distance_to(_hop.position) < HOP_R
			if _stick_index == -1 and (stick_only or near_stick or (_in_band(event.position) and event.position.x < size.x * 0.5)):
				_stick_index = event.index
				_knob.scale = Vector2(1.18, 1.18)
				_base.modulate = Color(1.25, 1.25, 1.25)
				_drag(event.position)
			elif _hop_index == -1 and (near_hop or (_in_band(event.position) and event.position.x >= size.x * 0.5)):
				_hop_index = event.index
				_hop.texture = HOP_DOWN
				_hop.scale = Vector2(1.12, 0.9)
				_press_jump(true)
		else:
			if event.index == _hop_index:
				_hop_index = -1
				_hop.texture = HOP
				_hop.scale = Vector2.ONE
				_press_jump(false)
			elif event.index == _stick_index:
				_stick_index = -1
				_knob.scale = Vector2.ONE
				_base.modulate = Color.white
				_apply(Vector2.ZERO)
		get_tree().set_input_as_handled()
	elif event is InputEventScreenDrag:
		if event.index == _stick_index:
			_drag(event.position)
		get_tree().set_input_as_handled()


func _drag(pos: Vector2) -> void:
	var d: Vector2 = pos - _center
	_knob.position = _center + d.limit_length(RADIUS)
	_apply(d / RADIUS)


func _apply(v: Vector2) -> void:
	# dead zone near the middle, full speed from about two thirds out
	var l := v.length()
	if l < 0.15:
		Leapkin.touch_move = Vector2.ZERO
		return
	var strength: float = clamp((l - 0.15) / 0.5, 0.0, 1.0)
	Leapkin.touch_move = v / l * strength


func _press_jump(down: bool) -> void:
	var ev := InputEventAction.new()
	ev.action = "jump"
	ev.pressed = down
	Input.parse_input_event(ev)


func release_all() -> void:
	_stick_index = -1
	_hop_index = -1
	_hop.texture = HOP
	_knob.scale = Vector2.ONE
	_base.modulate = Color.white
	_apply(Vector2.ZERO)
