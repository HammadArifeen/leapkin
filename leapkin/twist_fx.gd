extends Node2D
# The look of each daily twist, so you can see what's different today:
#   moon     twinkling stars drift up, sparkles trail your hops
#   bighops  every landing thumps out a shockwave ring
#   gemrain  glints rain down across the desk; gems drop in from above (level)
#   magnet   gems in range get a dotted pull line to you
#   zippy    afterimages streak behind you
#   ice      frosted edges, falling snow, skate marks
#   windy    wind streaks and paper bits blow across
#   tiny     little sparkles fizz around you
#   paint    a paint trail behind you, splats where you land
#   boing    the floor edge flashes and says BOING when you bounce off it
# Particles are plain arrays drawn in one _draw per layer (cheap on phones).

const Juice := preload("res://leapkin/juice.gd")
const MAX_PAINT := 700

var id := ""
var level = null
var player = null

var _under = null          # Layer under the player (paint, skate marks, frost)
var _over = null           # Layer over the floor (stars, snow, wind, rings)
var _t := 0.0
var _spawn := 0.0
var _trail := 0.0
var _last_paint := Vector2(INF, INF)
var _frost := []           # [Rect2, Color] drawn every frame on ice days
var _ghosts := []          # zippy afterimage sprites
var _paint_col := Color.white
var _rng := RandomNumberGenerator.new()


func setup(twist_id: String, lvl) -> void:
	id = twist_id
	level = lvl
	player = lvl.player
	_rng.randomize()
	_under = Layer.new()
	_under.z_as_relative = false
	_under.z_index = -27
	add_child(_under)
	_over = Layer.new()
	_over.z_as_relative = false
	_over.z_index = 140
	add_child(_over)
	_paint_col = Leapkin.PAINT.get(Leapkin.character, Color("ffc93c"))
	if is_instance_valid(player):
		player.connect("landed", self, "_on_landed")
		player.connect("bumped", self, "_on_bumped")
	if id == "ice":
		_build_frost()
	set_process(id != "")


# ------------------------------------------------------------------ frame

func _process(delta: float) -> void:
	_t += delta
	_spawn -= delta
	_trail -= delta
	var a: Vector2 = Leapkin.ARENA
	var p_ok: bool = is_instance_valid(player) and not player.dead and not player.idle
	var feet: Vector2 = player.position if is_instance_valid(player) else Vector2.ZERO
	match id:
		"moon":
			if _spawn <= 0:
				_spawn = 0.11
				_over.add({"p": _rand_floor(), "v": Vector2(_rng.randf_range(-3, 3), -9), "life": 1.8,
					"kind": "twinkle", "col": Color("fff3b0"), "s": 1 + _rng.randi() % 2})
			if p_ok and player.jumping and _trail <= 0:
				_trail = 0.035
				_over.add({"p": player.sprite.global_position + Vector2(_rng.randf_range(-3, 3), _rng.randf_range(-3, 3)),
					"v": Vector2(_rng.randf_range(-8, 8), 10), "life": 0.5, "kind": "twinkle", "col": Color.white, "s": 1})
		"gemrain":
			if _spawn <= 0:
				_spawn = 0.05
				var x: float = _rng.randf_range(-a.x - 10, a.x + 30)
				_over.add({"p": Vector2(x, -a.y - 20), "v": Vector2(-24, 190), "life": 1.4, "kind": "streak",
					"col": Color(0.55, 0.85, 1.0, 0.55) if _rng.randf() < 0.7 else Color(1.0, 0.6, 0.8, 0.6), "s": 5})
		"ice":
			if _spawn <= 0:
				_spawn = 0.09
				_over.add({"p": Vector2(_rng.randf_range(-a.x, a.x), -a.y - 16), "v": Vector2(_rng.randf_range(-6, 6), 22),
					"life": 11.0, "kind": "flake", "col": Color(1, 1, 1, 0.9), "s": 1 + _rng.randi() % 2, "w": _rng.randf() * TAU})
			if p_ok and not player.jumping and player.velocity.length() > 25 and _trail <= 0:
				_trail = 0.03
				for side in [-2.5, 2.5]:
					var perp: Vector2 = player.velocity.normalized().tangent() * side * player.scale.x
					_under.add({"p": feet + perp + Vector2(0, 1), "life": 1.4, "kind": "dab", "col": Color(0.55, 0.8, 1.0, 0.85), "s": 1})
		"windy":
			var wv: Vector2 = player.wind_vec if is_instance_valid(player) else Vector2.RIGHT * 24
			if wv == Vector2.ZERO:
				wv = Vector2.RIGHT * 24
			if _spawn <= 0:
				_spawn = 0.045
				var dir: Vector2 = wv.normalized()
				var start: Vector2 = _rand_floor() - dir * 60
				_over.add({"p": start, "v": dir * _rng.randf_range(110, 170), "life": 0.7, "kind": "streak",
					"col": Color(1, 1, 1, 0.6), "s": _rng.randi_range(6, 12)})
				if _rng.randf() < 0.12:
					_over.add({"p": start, "v": dir * 90 + dir.tangent() * _rng.randf_range(-20, 20), "life": 1.6,
						"kind": "bit", "col": Juice.CONFETTI[_rng.randi() % Juice.CONFETTI.size()], "s": 2, "w": _rng.randf() * TAU})
		"zippy":
			if p_ok and player.velocity.length() > 55 and _trail <= 0:
				_trail = 0.035
				_afterimage()
		"tiny":
			if p_ok and _trail <= 0:
				_trail = 0.16
				_over.add({"p": player.sprite.global_position + Vector2(_rng.randf_range(-6, 6), _rng.randf_range(-8, 2)),
					"v": Vector2(0, -10), "life": 0.6, "kind": "twinkle", "col": Color("ffe36e"), "s": 1})
		"paint":
			# wet paint fades onto the permanent floor (goal.gd); the brush thins as it runs dry
			var left := _brush()
			if p_ok and not player.jumping and left > 0.0 and feet.distance_to(_last_paint) > 1.6:
				_last_paint = feet
				var k: float = clamp(left / 90.0, 0.45, 1.0)
				_under.add({"p": feet + Vector2(0, 1), "life": 3.0, "kind": "paint", "col": _paint_col, "s": 3.0 * player.scale.x * k})
				_under.cap(MAX_PAINT)
		"magnet":
			_over.lines = []
			if p_ok and level:
				var r: float = Leapkin.twist("magnet")
				for o in level._orbs:
					if is_instance_valid(o) and o.position.distance_to(feet) < r:
						_over.lines.append([o.position, player.sprite.global_position])
	_afterimages_tick(delta)
	_under.step(delta)
	_over.step(delta)


# Paint left on Paint Day's brush (goal.gd refills it with each gem).
func _brush() -> float:
	if level and level.goal:
		return level.goal.brush
	return 0.0


func _rand_floor() -> Vector2:
	var a: Vector2 = Leapkin.ARENA
	return Vector2(_rng.randf_range(-a.x, a.x), _rng.randf_range(-a.y, a.y))


# ------------------------------------------------------------------ events

func _on_landed() -> void:
	if not is_instance_valid(player):
		return
	var at: Vector2 = player.position
	match id:
		"bighops":
			_over.add({"p": at, "life": 0.38, "kind": "ring", "col": Color.white, "s": 30})
			_over.add({"p": at, "life": 0.3, "kind": "ring", "col": Color("ffc93c"), "s": 20})
			if Game.camera:
				Game.camera.shake(1.4)
			Juice.buzz(18)
		"paint":
			if _brush() > 0.0:
				_under.add({"p": at + Vector2(0, 1), "life": 3.0, "kind": "paint", "col": _paint_col, "s": 6.0 * player.scale.x})
				for i in 6:
					var d: Vector2 = Vector2.RIGHT.rotated(_rng.randf() * TAU) * _rng.randf_range(6, 11) * player.scale.x
					_under.add({"p": at + d, "life": 3.0, "kind": "paint", "col": _paint_col, "s": _rng.randf_range(1.0, 2.2)})
				_under.cap(MAX_PAINT)
		"moon":
			for i in 5:
				_over.add({"p": at, "v": Vector2.RIGHT.rotated(_rng.randf() * TAU) * 30, "life": 0.5, "kind": "twinkle", "col": Color("fff3b0"), "s": 1})


func _on_bumped(at: Vector2, normal: Vector2) -> void:
	if id != "boing":
		return
	var along: Vector2 = normal.tangent()
	_over.add({"p": at - normal * 4, "life": 0.3, "kind": "edge", "col": Color("ffc93c"), "s": 18, "n": along})
	var pop = Juice.Pop.new()
	pop.text = "BOING!"
	# keep the word on the floor, clear of the screen edge
	var a: Vector2 = Leapkin.ARENA
	var pp: Vector2 = at + normal * 14
	pop.position = Vector2(clamp(pp.x, -a.x + 22, a.x - 22), clamp(pp.y, -a.y + 14, a.y - 4))
	level.juice.add_child(pop)
	if Game.camera:
		Game.camera.shake(1.0)
	Juice.buzz(15)


# ------------------------------------------------------------------ zippy

func _afterimage() -> void:
	var s: Sprite = player.sprite
	var g := Sprite.new()
	g.texture = s.texture
	g.hframes = s.hframes
	g.vframes = s.vframes
	g.frame = s.frame
	g.flip_h = s.flip_h
	g.offset = s.offset
	g.global_position = s.global_position
	g.rotation = s.rotation
	g.scale = player.scale
	g.modulate = Color(0.55, 0.85, 1.0, 0.55)
	g.z_as_relative = false
	g.z_index = -1
	g.set_meta("t", 0.0)
	add_child(g)
	_ghosts.append(g)


func _afterimages_tick(delta: float) -> void:
	for g in _ghosts.duplicate():
		var t: float = g.get_meta("t") + delta
		g.set_meta("t", t)
		g.modulate.a = 0.55 * (1.0 - t / 0.22)
		if t >= 0.22:
			_ghosts.erase(g)
			g.queue_free()


# ------------------------------------------------------------------ ice

func _build_frost() -> void:
	var a: Vector2 = Leapkin.ARENA
	var r := RandomNumberGenerator.new()
	r.seed = 7
	# a faint icy wash over the whole floor, then frost thickening at the edges
	_frost.append([Rect2(-a.x, -a.y, a.x * 2, a.y * 2), Color(0.62, 0.85, 1.0, 0.1)])
	for i in 4:
		var w: float = 7.0 - i * 1.6
		var col := Color(0.78, 0.92, 1.0, 0.22)
		_frost.append([Rect2(-a.x, -a.y, a.x * 2, w), col])
		_frost.append([Rect2(-a.x, a.y - w, a.x * 2, w), col])
		_frost.append([Rect2(-a.x, -a.y, w, a.y * 2), col])
		_frost.append([Rect2(a.x - w, -a.y, w, a.y * 2), col])
	for i in 140:
		var edge := r.randi() % 4
		var d: float = abs(r.randfn(0, 5))
		var p: Vector2
		match edge:
			0: p = Vector2(r.randf_range(-a.x, a.x), -a.y + d)
			1: p = Vector2(r.randf_range(-a.x, a.x), a.y - d)
			2: p = Vector2(-a.x + d, r.randf_range(-a.y, a.y))
			_: p = Vector2(a.x - d, r.randf_range(-a.y, a.y))
		_frost.append([Rect2(p.round(), Vector2.ONE), Color(1, 1, 1, 0.7)])
	_under.frost = _frost


# ------------------------------------------------------------------ drawing

class Layer:
	extends Node2D
	var items := []
	var lines := []
	var frost := []

	func add(d: Dictionary) -> void:
		d["t"] = 0.0
		if not d.has("v"):
			d["v"] = Vector2.ZERO
		items.append(d)

	func cap(n: int) -> void:
		while items.size() > n:
			items.pop_front()

	func step(delta: float) -> void:
		var keep := []
		for d in items:
			d["t"] += delta
			if d["t"] < d["life"]:
				var p: Vector2 = d["p"]
				var v: Vector2 = d["v"]
				p += v * delta
				if d["kind"] == "flake":
					d["w"] += delta * 2.0
					p.x += sin(d["w"]) * 6.0 * delta
				d["p"] = p
				keep.append(d)
		items = keep
		update()

	func _draw() -> void:
		for f in frost:
			draw_rect(f[0], f[1])
		for l in lines:
			var a: Vector2 = l[0]
			var b: Vector2 = l[1]
			var n := int(a.distance_to(b) / 4.0)
			for i in n:
				var p: Vector2 = a.linear_interpolate(b, float(i) / max(n, 1))
				draw_rect(Rect2(p.round(), Vector2(1, 1)), Color(1.0, 0.36, 0.36, 0.85) if i % 2 == 0 else Color.white)
		for d in items:
			var f: float = d["t"] / d["life"]
			var c: Color = d["col"]
			var p: Vector2 = d["p"]
			p = p.round()
			match d["kind"]:
				"twinkle":
					var k: float = (1.0 - f) * (0.6 + 0.4 * sin(d["t"] * 14.0))
					var col := Color(c.r, c.g, c.b, c.a * k)
					var s: int = d["s"]
					draw_rect(Rect2(p - Vector2(s, 0), Vector2(s * 2 + 1, 1)), col)
					draw_rect(Rect2(p - Vector2(0, s), Vector2(1, s * 2 + 1)), col)
				"streak":
					var vv: Vector2 = d["v"]
					var dir: Vector2 = vv.normalized()
					var col := Color(c.r, c.g, c.b, c.a * min(1.0, (1.0 - f) * 3.0))
					draw_line(p, p - dir * float(d["s"]), col, 1.0)
				"flake":
					var col := Color(c.r, c.g, c.b, c.a * min(1.0, (1.0 - f) * 4.0))
					# a blue shadow under each flake so snow shows on light desks too
					var sh := Color(0.35, 0.62, 0.95, col.a * 0.8)
					if d["s"] > 1:
						draw_rect(Rect2(p + Vector2(0, 1), Vector2(3, 1)), sh)
						draw_rect(Rect2(p + Vector2(1, 0), Vector2(1, 3)), sh)
						draw_rect(Rect2(p - Vector2(1, 0), Vector2(3, 1)), col)
						draw_rect(Rect2(p - Vector2(0, 1), Vector2(1, 3)), col)
					else:
						draw_rect(Rect2(p + Vector2(1, 1), Vector2.ONE), sh)
						draw_rect(Rect2(p, Vector2.ONE), col)
				"bit":
					d["w"] += 0.25
					var flip: float = abs(cos(d["w"]))
					draw_rect(Rect2(p, Vector2(max(1.0, 2.0 * flip), 2)), Color(c.r, c.g, c.b, 1.0 - f))
				"dab":
					draw_rect(Rect2(p, Vector2.ONE), Color(c.r, c.g, c.b, c.a * (1.0 - f)))
				"paint":
					var fade: float = clamp((d["life"] - d["t"]) / 3.0, 0.0, 1.0)
					var col := Color(c.r, c.g, c.b, 0.85 * fade)
					var r: float = d["s"]
					draw_rect(Rect2(p - Vector2(r, r * 0.5), Vector2(r * 2, r)), col)
					draw_rect(Rect2(p - Vector2(r * 0.5, r), Vector2(r, r * 2)), col)
				"ring":
					var r: float = 3.0 + float(d["s"]) * (1.0 - pow(1.0 - f, 3))
					draw_arc(p, r, 0, TAU, 28, Color(c.r, c.g, c.b, 1.0 - f), 2.0)
				"edge":
					var n: Vector2 = d["n"]
					var half: float = float(d["s"]) * (1.0 + f)
					draw_line(p - n * half, p + n * half, Color(c.r, c.g, c.b, 1.0 - f), 3.0)
