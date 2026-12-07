extends Node2D
# Snipper (65 gems): scissors appear at an edge, a dashed cut line shows the
# path for a moment, then they snip straight across. Hop as they pass.

const TEX := preload("res://leapkin/art/hazards/snipper.png")
const DASH := preload("res://leapkin/art/hazards/dash_red.png")
const SND_WARN := preload("res://game/indicator_02.ogg")
const SND_GO := preload("res://game/laser_spawn_01.ogg")

const SPEED := 230.0
const WARN := 1.0

var _from := Vector2.ZERO
var _to := Vector2.ZERO
var _t := 0.0
var _sprite: Sprite
var _line: Line2D
var _area: Area2D
var _phase := 0


func _ready() -> void:
	z_index = 2
	var rng: RandomNumberGenerator = Leapkin.stream("Snippers")
	var side := rng.randi() % 4
	var a := rng.randf_range(-0.8, 0.8)
	var b := rng.randf_range(-0.8, 0.8)
	# The scissors wait on the visible margin between floor and window edge
	# during the warning, then cut across and leave under the far edge.
	var mx: float = (Leapkin.ARENA.x + Leapkin.WIN.end.x) * 0.5
	var my: float = (Leapkin.ARENA.y + Leapkin.WIN.end.y) * 0.5
	var ox: float = Leapkin.WIN.end.x + 30.0
	var oy: float = Leapkin.WIN.end.y + 30.0
	match side:
		0:
			_from = Vector2(-mx, a * 96); _to = Vector2(ox, b * 96)
		1:
			_from = Vector2(mx, a * 96); _to = Vector2(-ox, b * 96)
		2:
			_from = Vector2(a * 72, -my); _to = Vector2(b * 72, oy)
		_:
			_from = Vector2(a * 72, my); _to = Vector2(b * 72, -oy)
	position = Vector2.ZERO

	_line = Line2D.new()
	_line.texture = DASH
	_line.texture_mode = Line2D.LINE_TEXTURE_TILE
	_line.width = 1.0
	_line.default_color = Color(1, 1, 1, 0.0)
	_line.add_point(_from)
	_line.add_point(_to)
	_line.z_index = -1
	add_child(_line)

	_sprite = Sprite.new()
	_sprite.texture = TEX
	_sprite.hframes = 2
	_sprite.position = _from
	_sprite.rotation = (_to - _from).angle()
	add_child(_sprite)

	_area = Area2D.new()
	_area.collision_layer = 8
	_area.collision_mask = 0
	var shape := CollisionShape2D.new()
	var circle := CircleShape2D.new()
	circle.radius = 4.5
	shape.shape = circle
	_area.add_child(shape)
	_area.monitorable = false
	_area.position = _from
	add_child(_area)
	_play(SND_WARN, -8)


func _play(stream: AudioStream, db: float) -> void:
	var p := AudioStreamPlayer.new()
	p.stream = stream
	p.volume_db = db
	p.bus = "Game"
	add_child(p)
	p.play()


func _physics_process(delta: float) -> void:
	_t += delta
	_sprite.frame = int(_t * (16.0 if _phase == 1 else 5.0)) % 2
	if _phase == 0:
		var blink := 0.85 if int(_t * 10.0) % 2 == 0 else 0.35
		_line.default_color = Color(1, 1, 1, blink)
		_sprite.scale = Vector2.ONE * (1.0 + 0.15 * sin(_t * 30.0))
		if _t >= WARN:
			_phase = 1
			_t = 0.0
			_area.monitorable = true
			_sprite.scale = Vector2.ONE
			_play(SND_GO, -6)
			if Game.camera:
				Game.camera.shake(1.5)
	elif _phase == 1:
		var dir := (_to - _from).normalized()
		_sprite.position += dir * SPEED * delta
		_area.position = _sprite.position
		_line.set_point_position(0, _sprite.position)
		_line.default_color = Color(1, 1, 1, 0.5)
		if _sprite.position.distance_to(_from) >= _from.distance_to(_to):
			queue_free()
