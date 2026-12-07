extends Node2D
# Pushpin (75 gems): drops onto a spot marked by its shadow, then hops toward
# you three times. Every landing sends out a ring for half a second; hop over
# the ring and don't stand under the shadow.

const TEX := preload("res://leapkin/art/hazards/pushpin.png")
const SHADOW := preload("res://leapkin/art/fx/shadow.png")
const SND_LAND := preload("res://game/bomb_02.ogg")
const SND_DROP := preload("res://game/bomb_spawn_01.ogg")

const DROP_TIME := 0.9
const HOP_TIME := 0.55
const HOP_DIST := 42.0
const RING_TIME := 0.5
const RING_MAX := 30.0

var _sprite: Sprite
var _shadow: Sprite
var _t := 0.0
var _hops := 0
var _state := "drop"
var _from := Vector2.ZERO
var _to := Vector2.ZERO
var _rings := []


func _ready() -> void:
	z_index = 2
	var rng: RandomNumberGenerator = Leapkin.stream("Pushpins")
	var aim := Vector2.ZERO
	if is_instance_valid(Game.player):
		aim = Game.player.position
	position = (aim + Vector2(rng.randf_range(-30, 30), rng.randf_range(-24, 24)))
	position.x = clamp(position.x, -Leapkin.ARENA.x + 10, Leapkin.ARENA.x - 10)
	position.y = clamp(position.y, -Leapkin.ARENA.y + 10, Leapkin.ARENA.y - 10)

	_shadow = Sprite.new()
	_shadow.texture = SHADOW
	_shadow.modulate = Color(1, 1, 1, 0.0)
	_shadow.z_index = -1
	add_child(_shadow)
	_sprite = Sprite.new()
	_sprite.texture = TEX
	_sprite.hframes = 2
	_sprite.offset = Vector2(0, -6)
	_sprite.position = Vector2(0, -160)
	add_child(_sprite)
	_play(SND_DROP, -8)


func _play(stream: AudioStream, db: float) -> void:
	var p := AudioStreamPlayer.new()
	p.stream = stream
	p.volume_db = db
	p.bus = "Game"
	add_child(p)
	p.play()


func _physics_process(delta: float) -> void:
	_t += delta
	match _state:
		"drop":
			var f: float = clamp(_t / DROP_TIME, 0.0, 1.0)
			_shadow.modulate.a = 0.15 + 0.35 * f
			_shadow.scale = Vector2.ONE * (0.5 + f)
			_sprite.position.y = -160.0 * (1.0 - f * f)
			if f >= 1.0:
				_land()
		"hop":
			var f2: float = clamp(_t / HOP_TIME, 0.0, 1.0)
			position = _from.linear_interpolate(_to, f2)
			_sprite.position.y = -26.0 * sin(f2 * PI)
			_shadow.scale = Vector2.ONE * (1.5 - 0.5 * sin(f2 * PI))
			if f2 >= 1.0:
				_land()
		"rest":
			if _t > 0.35:
				if _hops >= 3:
					_state = "leave"
					_t = 0.0
				else:
					_start_hop()
		"leave":
			_sprite.position.y -= 260.0 * delta
			_sprite.modulate.a = max(0.0, 1.0 - _t * 2.0)
			_shadow.modulate.a = max(0.0, 0.5 - _t)
			if _t > 0.6 and _rings.empty():
				queue_free()
	_check_hits()
	update()


func _start_hop() -> void:
	_state = "hop"
	_t = 0.0
	_sprite.frame = 0
	_from = position
	var dir := Vector2.ZERO
	if is_instance_valid(Game.player):
		dir = (Game.player.position - position)
	if dir.length() < 1.0:
		dir = Vector2.RIGHT
	_to = position + dir.normalized() * min(HOP_DIST, dir.length())
	_to.x = clamp(_to.x, -Leapkin.ARENA.x + 6, Leapkin.ARENA.x - 6)
	_to.y = clamp(_to.y, -Leapkin.ARENA.y + 6, Leapkin.ARENA.y - 6)


func _land() -> void:
	_state = "rest"
	_t = 0.0
	_hops += 1
	_sprite.position.y = 0
	_sprite.frame = 1
	_rings.append(0.0)
	_play(SND_LAND, -10)
	if Game.camera:
		Game.camera.shake(1.2)


func _check_hits() -> void:
	var i := 0
	while i < _rings.size():
		_rings[i] += get_physics_process_delta_time()
		if _rings[i] > RING_TIME:
			_rings.remove(i)
		else:
			i += 1
	var p = Game.player
	if not is_instance_valid(p) or p.jumping or p.dead:
		return
	var d: float = p.position.distance_to(position)
	if _state != "leave" and _state != "drop" and _sprite.position.y > -4 and d < 6.0:
		p.die()
		return
	for r in _rings:
		var radius: float = 4.0 + (RING_MAX - 4.0) * (r / RING_TIME)
		if abs(d - radius) < 3.0:
			p.die()
			return


func _draw() -> void:
	for r in _rings:
		var f: float = r / RING_TIME
		var radius := 4.0 + (RING_MAX - 4.0) * f
		var col := Color(0.94902, 0.278431, 0.247059, 1.0 - f * 0.6)
		draw_arc(Vector2.ZERO, radius + 1.0, 0, TAU, 40, Color(1, 1, 1, 0.9 - f * 0.5), 1.0)
		draw_arc(Vector2.ZERO, radius, 0, TAU, 40, col, 2.0)
