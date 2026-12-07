extends Node2D
# The player's kart on a Leapkin desk. It never stops. Steering
# turns its nose (heading); the direction it actually travels slides round
# after the nose, which is the drift. Hold one turn for charge_time to charge
# a boost; it fires when you let go or flick the other way. Walls bounce it.

signal boost_ready
signal boosted
signal screeched
signal bumped

const Things := preload("res://leapkin/drift/things.gd")
const WALL_R := 6.0
const GOLD := Color("ffc93c")

var stats
var skids
var heading := Vector2.UP
var dir := Vector2.UP
var turn := 0
var drift_time := 0.0
var boosting := false
var boost_prog := 0.0
var ghost_t := 0.0           # hurt blink: no more hits until it runs out
var frozen := false
var _last_turn := 0
var _boost_t := 0.0
var _boost_len := 0.7
var _wake := 0.2             # steering is ignored for the first moment
var _skid_t := 0.0
var _spark_t := 0.0
var _trail_t := 0.0
var _sprite: Sprite


func setup(char_id: String, s, skid_layer) -> void:
	stats = s
	skids = skid_layer
	z_index = 2
	_sprite = Sprite.new()
	_sprite.hframes = 16
	add_child(_sprite)
	set_character(char_id)


func set_character(char_id: String) -> void:
	_sprite.texture = load(texture_path(char_id))
	_face()


static func texture_path(char_id: String) -> String:
	var path := "res://leapkin/art/drift/kart_%s.png" % char_id
	if not ResourceLoader.exists(path):
		path = "res://leapkin/art/drift/kart_leapkin.png"
	return path


func charged() -> bool:
	return not boosting and drift_time >= stats.charge_time


func step(t: int, delta: float) -> void:
	if frozen:
		return
	if _wake > 0.0:
		_wake -= delta
		t = 0
	turn = t
	if turn != 0 and turn == _last_turn:
		if not boosting and drift_time < stats.charge_time:
			drift_time += delta
			if drift_time >= stats.charge_time:
				emit_signal("boost_ready")
	elif turn != _last_turn:
		if drift_time > stats.charge_time:
			_boost(drift_time)
		drift_time = 0.0
		if turn != 0:
			emit_signal("screeched")
	_last_turn = turn

	heading = heading.rotated(turn * PI / stats.turn_time * delta)
	dir = dir.rotated(dir.angle_to(heading) * min(1.0, stats.sharpness * delta))

	if boosting:
		# The boost curve: up in the first 1/8, hold, ease off over the last 1/4
		_boost_t += delta
		var k: float = _boost_t / _boost_len
		if k >= 1.0:
			stop_boost()
		elif k < 0.125:
			boost_prog = k / 0.125
		elif k < 0.75:
			boost_prog = 1.0
		else:
			boost_prog = 1.0 - (k - 0.75) / 0.25
	position += dir * (stats.speed + stats.boost_speed * boost_prog) * delta
	_walls()
	if ghost_t > 0.0:
		ghost_t -= delta
	_face()
	_fx(delta)


func _boost(t: float) -> void:
	boosting = true
	_boost_t = 0.0
	var score: float = 1.0 - exp(-t * 0.693 / stats.charge_time)
	_boost_len = 0.8 * lerp(0.5, 1.25, score)
	emit_signal("boosted")


func stop_boost() -> void:
	boosting = false
	boost_prog = 0.0


func _walls() -> void:
	var lim: Vector2 = Leapkin.ARENA - Vector2(WALL_R, WALL_R)
	var n := Vector2.ZERO
	if position.x < -lim.x:
		position.x = -lim.x
		n.x = 1
	elif position.x > lim.x:
		position.x = lim.x
		n.x = -1
	if position.y < -lim.y:
		position.y = -lim.y
		n.y = 1
	elif position.y > lim.y:
		position.y = lim.y
		n.y = -1
	if n == Vector2.ZERO:
		return
	n = n.normalized()
	if heading.dot(n) < 0.0:
		heading = heading.bounce(n)
	dir = heading
	stop_boost()
	emit_signal("bumped")


func _face() -> void:
	_sprite.frame = wrapi(int(round(heading.angle() / (TAU / 16.0))), 0, 16)
	if ghost_t > 0.0:
		_sprite.visible = fmod(ghost_t, 0.14) < 0.08
	else:
		_sprite.visible = true
	if boosting:
		_sprite.modulate = Color(1.3, 1.3, 1.3)
	elif charged() and fmod(OS.get_ticks_msec() / 1000.0, 0.2) < 0.1:
		_sprite.modulate = Color(1.25, 1.15, 0.75)
	else:
		_sprite.modulate = Color.white


func _rear(side: float) -> Vector2:
	return position - heading * 6.0 + heading.tangent() * 5.0 * side


func _fx(delta: float) -> void:
	var p: Node = get_parent()
	if turn != 0:
		_skid_t -= delta
		if _skid_t <= 0.0:
			_skid_t = 0.02
			skids.dab(_rear(-1))
			skids.dab(_rear(1))
		# sparks off the outside wheel while charging: white, then gold when ready
		if drift_time > 0.15 and not boosting:
			_spark_t -= delta
			if _spark_t <= 0.0:
				_spark_t = 0.05
				var s = Things.Spark.new()
				s.position = _rear(-turn)
				s.vel = (-heading).rotated(rand_range(-0.7, 0.7)) * rand_range(30, 60)
				s.col = GOLD if charged() else Color.white
				p.add_child(s)
	if boosting:
		# The trail: fat yellow dots, biggest at full boost
		_trail_t -= delta
		if _trail_t <= 0.0:
			_trail_t = 0.022
			var pf = Things.Puff.new()
			pf.position = position - heading * 7.0 + Vector2(rand_range(-1, 1), rand_range(-1, 1))
			pf.r = 2.0 + 3.0 * boost_prog
			p.add_child(pf)


# A black shadow under the kart, like everything on the drift floor.
func _draw() -> void:
	draw_set_transform(Vector2(1, 4), 0, Vector2(1, 0.6))
	draw_circle(Vector2.ZERO, 8.0, Color(0, 0, 0, 0.35))
	draw_set_transform(Vector2.ZERO, 0, Vector2.ONE)
