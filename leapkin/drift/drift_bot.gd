extends Reference
# A simple driver for Leapkin Drift. It drives the demo kart behind the start
# screen, and on practice runs with debugBot it plays for balance checks.
# It steers away from nearby bugs, goo and walls, goes for gifts and hearts, and
# when nothing is close it drifts in charged loops to keep boosting.

var level
var kart
var skill := 1.0             # <1 reacts later (a weaker player)
var _cruise_side := 1
var _cruise_t := 0.0


func _init(l, k) -> void:
	level = l
	kart = k


func turn(delta: float) -> int:
	if skill >= 3.0:
		return _plan()
	var p: Vector2 = kart.position
	var want := Vector2.ZERO
	var danger := 0.0
	var reach: float = 46.0 * skill
	for b in level.bugs:
		if b.dead:
			continue
		var v: Vector2 = p - b.position
		var d: float = max(v.length(), 3.0)
		if d < reach:
			var w: float = reach / d - 1.0
			want += v / d * w
			danger += w
	# goo: get off its line, hard
	for g in level.goos:
		var v3: Vector2 = p - g.position
		var d3: float = max(v3.length(), 3.0)
		if d3 < reach * 1.1:
			var side: Vector2 = g.vel.normalized().tangent()
			if side.dot(v3) < 0.0:
				side = -side
			var w3: float = (reach * 1.1 / d3 - 1.0) * 2.0
			want += (side + v3 / d3) * w3
			danger += w3
	# walls: start turning early, the kart can't stop
	var a: Vector2 = Leapkin.ARENA
	var look: Vector2 = p + kart.dir * 26.0
	var wall := Vector2.ZERO
	if look.x < -a.x + 12.0:
		wall.x += 1.0
	elif look.x > a.x - 12.0:
		wall.x -= 1.0
	if look.y < -a.y + 12.0:
		wall.y += 1.0
	elif look.y > a.y - 12.0:
		wall.y -= 1.0
	want += wall * 2.5
	for pk in level.pickups:
		var v2: Vector2 = pk.position - p
		if v2.length() < 120.0:
			want += v2.normalized() * (1.4 if pk.kind == "gift" else (1.6 if level.hp() < 3 else 0.6))
	if danger < 0.15 and wall == Vector2.ZERO and want.length() < 0.5:
		return _cruise(delta)
	_cruise_t = 0.0
	if want.length() < 0.05:
		return 0
	var ang: float = kart.heading.angle_to(want)
	if abs(ang) < 0.3:
		return 0
	return 1 if ang > 0.0 else -1


func _cruise(delta: float) -> int:
	# hold a turn until the boost charges, then let go to fire it
	_cruise_t += delta
	if _cruise_t < kart.stats.charge_time + 0.12:
		return _cruise_side
	if _cruise_t < kart.stats.charge_time + 0.55:
		return 0
	_cruise_t = 0.0
	_cruise_side = -_cruise_side if randf() < 0.4 else _cruise_side
	return _cruise_side


# A stronger driver for balance checks (debugSkill 3+): tries left, straight
# and right, plays each forward 0.8 s against where the bugs and goo will be,
# and takes the safest, the way a careful player reads the board.
var _last := 0


func _plan() -> int:
	var st = kart.stats
	var best := 0
	var best_cost := 1e9
	var a: Vector2 = Leapkin.ARENA
	for t in [_last, 0, -1, 1]:
		var pos: Vector2 = kart.position
		var head: Vector2 = kart.heading
		var cost := 0.0
		for s in 8:
			var time: float = 0.1 * (s + 1)
			head = head.rotated(t * PI / st.turn_time * 0.1)
			pos += head * st.speed * 0.1
			var edge: float = min(a.x - abs(pos.x), a.y - abs(pos.y))
			if edge < 10.0:
				cost += (10.0 - edge) * 1.5
			for b in level.bugs:
				if b.dead:
					continue
				var d: float = pos.distance_to(b.position) - 30.0 * b.speed_k * time
				if d < 26.0:
					cost += (26.0 - d) * (3.0 if d < 12.0 else 1.0) / (s + 1)
			for g in level.goos:
				var d2: float = pos.distance_to(g.position + g.vel * time)
				if d2 < 14.0:
					cost += (14.0 - d2) * 6.0
		for pk in level.pickups:
			cost -= max(0.0, 60.0 - pos.distance_to(pk.position)) * (0.25 if pk.kind == "gift" or level.hp() < 4 else 0.05)
		if t == _last:
			cost -= 0.5
		if cost < best_cost:
			best_cost = cost
			best = t
	_last = best
	return best
