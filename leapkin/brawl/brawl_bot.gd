extends Reference
# A simple brawler. It plays the demo behind the start screen, and on
# practice runs with debugBot it plays for balance checks. It backs away from
# notes and blobs that get close, sidesteps blobs in flight, keeps off the
# walls, and otherwise hovers at shooting range from the nearest note.

var level
var skill := 1.0             # <1 reacts later (a weaker player)
var hop := false             # it wants to hop this step
var _wander := Vector2.RIGHT
var _wander_t := 0.0


func _init(l) -> void:
	level = l


func move(delta: float) -> Vector2:
	var p: Vector2 = level.hero.position
	var want := Vector2.ZERO
	# never hang back further than the blaster carries
	var gun: float = level.gun_range() * 0.7
	var reach: float = min(min(44.0 * skill, 64.0), gun)
	var nearest = null
	var nearest_d := 1e9
	hop = false
	var hop_r: float = 5.0 + 4.0 * min(skill, 2.0)
	for f in level.foes:
		if f.dead or f.kind == "grey":
			continue
		var v: Vector2 = p - f.position
		var d: float = max(v.length() - f.r, 3.0)
		if d < nearest_d:
			nearest_d = d
			nearest = f
		var far: float = min(reach * 1.6, gun) if f.boss else reach
		if f.boss and not f.awake:
			far = min(far, 30.0)   # asleep: walk up and wake it
		if f.kind == "orange" and f.fuse >= 0.0:
			far = max(far, 46.0)
			if d < 30.0 and f.fuse < 0.22:
				hop = true           # over the bang
		elif f.landed() and d < hop_r and (f.speed > 60.0 or d < 5.0) and f.dir.dot(v.normalized()) > 0.3:
			hop = skill >= 1.0   # over a dash that's about to connect
		if d < far:
			want += v.normalized() * (far / d - 1.0)
			# get off the line of something coming straight at us
			if f.speed > 40.0 and f.dir.dot(v.normalized()) > 0.6:
				var side: Vector2 = f.dir.tangent()
				if side.dot(v) < 0.0:
					side = -side
				want += side * 1.5
	for o in level.orbs:
		if o.dead:
			continue
		var v2: Vector2 = p - o.position
		var d2: float = max(v2.length(), 3.0)
		if d2 < reach * 1.2:
			var w: float = reach * 1.2 / d2 - 1.0
			if o.firing and d2 < 12.0 and skill >= 1.5:
				hop = true
			if o.firing:
				var side2: Vector2 = o.vel.normalized().tangent()
				if side2.dot(v2) < 0.0:
					side2 = -side2
				want += side2 * w * 2.0
			else:
				want += v2 / d2 * w
	# a heart on the floor is worth a detour
	for pk in level.pickups:
		want += (pk.position - p).normalized() * 0.7
	var a: Vector2 = Leapkin.ARENA
	var wall := Vector2.ZERO
	if p.x < -a.x + 16.0:
		wall.x += 1.0
	elif p.x > a.x - 16.0:
		wall.x -= 1.0
	if p.y < -a.y + 16.0:
		wall.y += 1.0
	elif p.y > a.y - 16.0:
		wall.y -= 1.0
	want += wall * 1.2
	if want.length() < 0.3:
		# nothing pressing: close to shooting range, or amble
		if nearest != null and nearest_d > min(70.0, gun):
			want += (nearest.position - p).normalized() * 0.6
		else:
			_wander_t -= delta
			if _wander_t <= 0.0:
				_wander_t = 0.8
				_wander = Vector2.RIGHT.rotated(randf() * TAU)
			want += _wander * 0.4 - p / 200.0
	return want.normalized() * min(1.0, want.length())
