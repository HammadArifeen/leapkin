extends Node2D
# Gloop (85 gems): a glue blob that crawls after you for ~8 s, leaving puddles
# that slow you to 60% while you stand in them. Hop over it; you aren't slowed
# while in the air.

const TEX := preload("res://leapkin/art/hazards/gloop.png")
const GLUE := preload("res://leapkin/art/hazards/glue.png")
const SND_IN := preload("res://game/splash_01.ogg")

const SPEED := 22.0
const LIFE := 8.0
const PUDDLE_EVERY := 0.45
const PUDDLE_LIFE := 4.0

var _sprite: Sprite
var _area: Area2D
var _t := 0.0
var _puddle_t := 0.0
var _puddles := []   # [Sprite, age]
var _gone := false


func _ready() -> void:
	z_index = 1
	var rng: RandomNumberGenerator = Leapkin.stream("Gloops")
	var side := rng.randi() % 4
	var a := rng.randf_range(-0.8, 0.8)
	match side:
		0: position = Vector2(-Leapkin.ARENA.x + 6, a * 94)
		1: position = Vector2(Leapkin.ARENA.x - 6, a * 94)
		2: position = Vector2(a * 70, -Leapkin.ARENA.y + 6)
		_: position = Vector2(a * 70, Leapkin.ARENA.y - 6)
	_sprite = Sprite.new()
	_sprite.texture = TEX
	_sprite.hframes = 3
	_sprite.offset = Vector2(0, -5)
	_sprite.scale = Vector2(0.2, 0.2)
	add_child(_sprite)
	_area = Area2D.new()
	_area.collision_layer = 8
	_area.collision_mask = 0
	var shape := CollisionShape2D.new()
	var circle := CircleShape2D.new()
	circle.radius = 5.0
	shape.shape = circle
	_area.add_child(shape)
	add_child(_area)
	var p := AudioStreamPlayer.new()
	p.stream = SND_IN
	p.volume_db = -8
	p.bus = "Game"
	add_child(p)
	p.play()


func _physics_process(delta: float) -> void:
	_t += delta
	_sprite.frame = int(_t * 6.0) % 3
	if _t < 0.3:
		_sprite.scale = Vector2.ONE * (0.2 + 0.8 * (_t / 0.3))
	if not _gone and is_instance_valid(Game.player):
		var dir: Vector2 = Game.player.position - position
		if dir.length() > 1.0:
			position += dir.normalized() * SPEED * delta
			_sprite.flip_h = dir.x < 0
	_puddle_t += delta
	if not _gone and _puddle_t >= PUDDLE_EVERY:
		_puddle_t = 0.0
		var pd := Sprite.new()
		pd.texture = GLUE
		pd.z_as_relative = false
		pd.z_index = -27
		pd.position = position
		get_parent().add_child(pd)
		_puddles.append([pd, 0.0])
	_age_puddles(delta)
	if not _gone and _t >= LIFE:
		_gone = true
		_area.queue_free()
	if _gone:
		_sprite.scale = _sprite.scale.linear_interpolate(Vector2(1.6, 0.0), delta * 8.0)
		if _puddles.empty():
			queue_free()


func _age_puddles(delta: float) -> void:
	var p = Game.player
	var slowed := false
	var i := 0
	while i < _puddles.size():
		var pd: Sprite = _puddles[i][0]
		_puddles[i][1] += delta
		var age: float = _puddles[i][1]
		if age > PUDDLE_LIFE:
			pd.queue_free()
			_puddles.remove(i)
			continue
		pd.modulate.a = clamp((PUDDLE_LIFE - age) / 1.0, 0.0, 1.0)
		if is_instance_valid(p) and not p.jumping:
			var d: Vector2 = p.position - pd.position
			if (d.x * d.x) / 64.0 + (d.y * d.y) / 16.0 <= 1.0:
				slowed = true
		i += 1
	if slowed and is_instance_valid(p):
		p.glue_t = 0.08


func _exit_tree() -> void:
	for e in _puddles:
		if is_instance_valid(e[0]):
			e[0].queue_free()
