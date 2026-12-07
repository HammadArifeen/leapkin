extends Node
# Test-only autopilot for balance checks: plays the day's side quest while
# grabbing gems and hopping danger. Only runs on practice runs started with
# `debugBot: true` in the config (never ranked). See level.gd.

const SEE := 26.0
const HOP_AT := 11.0

var level = null
var player = null
var goal = null
var _see: Area2D = null
var _hop_ring: Area2D = null
var _wall := 1
var _glide_t := 0.0
var _rng := RandomNumberGenerator.new()
var _report := 0.0


func setup(lvl, p, g) -> void:
	level = lvl
	player = p
	goal = g
	_rng.seed = 7
	_see = _ring(SEE)
	_hop_ring = _ring(HOP_AT)
	player.connect("bumped", self, "_on_bumped")


func _ring(r: float) -> Area2D:
	var a := Area2D.new()
	a.monitorable = false
	a.collision_layer = 0
	a.collision_mask = player.get_node("Hurtbox").collision_mask
	var cs := CollisionShape2D.new()
	var c := CircleShape2D.new()
	c.radius = r / player.scale.x
	cs.shape = c
	a.add_child(cs)
	player.add_child(a)
	return a


func _on_bumped(_at, _normal) -> void:
	_wall = -_wall


func _process(delta: float) -> void:
	_report -= delta
	if _report <= 0.0 and is_instance_valid(player):
		_report = 1.0
		var g := []
		for o in level._orbs:
			if is_instance_valid(o):
				g.append([int(o.position.x), int(o.position.y)])
		Leapkin.emit({"type": "bot", "goal": goal.value if goal else 0, "score": level._score,
			"p": [int(player.position.x), int(player.position.y)], "gems": g, "mv": [stepify(Leapkin.touch_move.x, 0.01), stepify(Leapkin.touch_move.y, 0.01)],
			"see": _see.get_overlapping_areas().size(), "fps": Engine.get_frames_per_second()})
	if not is_instance_valid(player) or player.dead or player.idle:
		Leapkin.touch_move = Vector2.ZERO
		return
	var pos: Vector2 = player.position
	var id: String = goal.id if goal else ""
	if bool(Leapkin.config.get("debugBotPlain", false)):
		id = ""
	var target = _nearest_gem(pos)
	var star := false
	match id:
		"moon", "windy":
			if goal._items and not goal._items.list.empty():
				var it = goal._items.list[0]["p"]
				# chase the star/leaf unless a gem is much closer
				if target == null or pos.distance_to(it) < pos.distance_to(target) * 1.5:
					target = it
					star = id == "moon"
		"gemrain":
			for o in level._orbs:
				if is_instance_valid(o) and o.drop > 0.0:
					target = o.position
		"boing":
			if level._score > 0:
				target = Vector2(_wall * (Leapkin.ARENA.x + 10), pos.y * 0.6)
	var dir := Vector2.ZERO
	if target != null:
		dir = (target - pos)
		if dir.length() < 2.0:
			dir = Vector2.ZERO
		dir = dir.normalized()
	# step away from danger
	var push := Vector2.ZERO
	var danger := false
	for a in _see.get_overlapping_areas():
		var away: Vector2 = pos - a.global_position
		push += away.normalized() * (SEE - min(SEE, away.length())) / SEE
		danger = true
	dir = (dir + push * 1.6).normalized() if push != Vector2.ZERO else dir
	if id == "magnet" and not danger and level._score > 0:
		dir = Vector2.ZERO if target == null or pos.distance_to(target) < 56.0 else dir
	if id == "ice" and level._score > 0:
		_glide_t -= delta
		if player.velocity.length() > 70.0 and _glide_t <= 0.0:
			_glide_t = 0.45
		if _glide_t > 0.0 and not danger:
			dir = Vector2.ZERO
	Leapkin.touch_move = dir
	# hop danger, and hop through stars
	var hop: bool = _hop_ring.get_overlapping_areas().size() > 0
	if star and pos.distance_to(target) < 16.0:
		hop = true
	if hop and not player.jumping:
		player.jump()


func _nearest_gem(pos: Vector2):
	var best = null
	var bd := INF
	for o in level._orbs:
		if is_instance_valid(o):
			var d: float = pos.distance_to(o.position)
			if d < bd:
				bd = d
				best = o.position
	return best
