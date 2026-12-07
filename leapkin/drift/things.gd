extends Reference
# Leapkin Drift's small things: bugs, shots, wave warnings, booms, zaps,
# bursts, pickups and tyre marks. drift.gd owns the lists and the rules;
# these only animate and draw themselves.
#
# The tracks are dark, so the colour rules are strict: bugs are red, orange,
# violet or magenta (with a pale rim), yellow is your boost, white is a hit,
# green is a heart, and everything casts a black shadow.



# A doodle bug that scuttles at the kart, seen from the side: it flips to
# face the way it walks and swaps two leg frames. Kinds: mite (the plain
# one), skitter (fast), beetle (armoured, takes several hits) and spitter
# (hangs back and lobs goo). A hit that doesn't kill flashes it white.
class Bug:
	extends Sprite
	const TEX := {
		"mite": preload("res://leapkin/art/drift/bug.png"),
		"skitter": preload("res://leapkin/art/drift/bug_skitter.png"),
		"beetle": preload("res://leapkin/art/drift/bug_beetle.png"),
		"spitter": preload("res://leapkin/art/drift/bug_spitter.png"),
	}
	var kind := "mite"
	var hp := 1
	var r := 4.0
	var speed_k := 1.0
	var spit_t := 0.0             # spitters: seconds to the next glob
	var sep := Vector2.ZERO       # the shove from close bugs (drift.gd refreshes it)
	var dead := false
	var _t := 0.0
	var _legs := 0.0
	var _hurt_t := 0.0

	func _init() -> void:
		hframes = 2
		scale = Vector2(0.3, 0.3)
		z_index = 1

	func setup(k: String, hit_points: int, radius: float, speed: float) -> void:
		kind = k
		texture = TEX[k]
		hp = hit_points
		r = radius
		speed_k = speed

	func face(v: Vector2, delta: float) -> void:
		_legs += delta * speed_k
		if abs(v.x) > 0.2:
			flip_h = v.x < 0.0
		frame = 1 if fmod(_legs, 0.24) < 0.12 else 0

	func hurt() -> void:
		_hurt_t = 0.09

	func squash() -> void:
		dead = true
		_t = 0.0

	func _process(delta: float) -> void:
		_t += delta
		if dead:
			# a white flash, then it splats flat
			if _t < 0.06:
				modulate = Color(4, 4, 4)
				scale = Vector2(1.35, 1.35)
			else:
				var k: float = _t - 0.06
				modulate = Color(1, 1, 1, max(0.0, 1.0 - k * 5.0))
				scale = Vector2(1.0 + k * 3.0, max(0.05, 1.0 - k * 5.0))
			if _t >= 0.26:
				queue_free()
			return
		if _hurt_t > 0.0:
			_hurt_t -= delta
			modulate = Color(3, 3, 3) if _hurt_t > 0.0 else Color.white
			scale = Vector2(1.25, 0.8) if _hurt_t > 0.0 else Vector2.ONE
		elif _t < 0.25:
			# pop in with a little overshoot
			var k: float = _t / 0.25
			scale = Vector2.ONE * (0.3 + 0.7 * k + sin(k * PI) * 0.25)
		elif kind == "spitter" and spit_t > 0.0 and spit_t < 0.5:
			# about to spit: it swells and throbs, so you see it coming
			var w: float = 1.0 + 0.18 * abs(sin(spit_t * 22.0))
			scale = Vector2(w, 2.0 - w)
			modulate = Color(1.4, 1.2, 1.4)
		elif scale != Vector2.ONE:
			scale = Vector2.ONE
			modulate = Color.white


# A spitter's glob of goo: slow, bright and wobbling. Touch it and it hurts.
class Goo:
	extends Sprite
	const TEX := preload("res://leapkin/art/drift/goo.png")
	var vel := Vector2.ZERO
	var life := 3.4
	var _t := 0.0

	func _init() -> void:
		texture = TEX
		z_index = 3

	func _process(delta: float) -> void:
		_t += delta
		var k: float = 1.0 + 0.14 * sin(_t * 16.0)
		scale = Vector2(k, 2.0 - k) * min(1.0, 0.4 + _t * 4.0)


# A pellet, a crit pellet (pops on hit) or a gumball (pierces).
class Shot:
	extends Sprite
	const PELLET := preload("res://leapkin/art/drift/shot.png")
	const CRIT := preload("res://leapkin/art/drift/shot_crit.png")
	const ORB := preload("res://leapkin/art/drift/orb.png")
	var vel := Vector2.ZERO
	var orb := false
	var crit := false
	var r := 2.0
	var life := 0.9
	var hit := []

	func setup(is_orb: bool, is_crit: bool, orb_scale: float) -> void:
		orb = is_orb
		crit = is_crit and not is_orb
		if orb:
			texture = ORB
			scale = Vector2.ONE * 0.75 * orb_scale
			r = 4.0 * orb_scale
		else:
			texture = CRIT if crit else PELLET
			r = 2.0
		z_index = 3


# Where the next wave will come out: a dashed red ring with a "!" that grows,
# holds, and shrinks away as the bugs drip out of it.
class Wave:
	extends Node2D
	const RED := Color("ff3b30")
	const R := 13.0
	var left := 3
	var t := 0.0
	var drip := 0.0

	func _init() -> void:
		z_index = -5

	func _process(delta: float) -> void:
		t += delta
		update()

	func _draw() -> void:
		var k := 0.0
		if t < 0.4:
			k = t / 0.4
		elif t < 1.2:
			k = 1.0
		elif t < 1.4:
			k = 1.0 - (t - 1.2) / 0.2
		if k <= 0.0:
			return
		var r: float = R * k * (1.0 + 0.06 * sin(t * 18.0))
		var sh := Vector2(1, 2)
		draw_arc(sh, r, 0, TAU, 28, Color(0, 0, 0, 0.4), 3.0)
		draw_arc(Vector2.ZERO, r, 0, TAU, 28, Color(1, 1, 1, 0.22), 3.0)
		for i in 10:
			if i % 2 == 0:
				var a0: float = i * TAU / 10.0 + t * 2.0
				draw_arc(Vector2.ZERO, r, a0, a0 + TAU / 10.0, 4, RED, 2.5)
		var bang := [Rect2(-1.5, -6 * k, 3, 6 * k), Rect2(-1.5, 2 * k, 3, 2.5 * k)]
		for b in bang:
			draw_rect(Rect2(b.position + sh, b.size), Color(0, 0, 0, 0.4))
			draw_rect(b.grow(1), Color.white)
		for b in bang:
			draw_rect(b, RED)


# A sticker starburst that pops every bug it covers.
class Boom:
	extends Node2D
	const LIFE := 0.34
	var r := 13.0
	var t := 0.0

	func _init() -> void:
		z_index = 4
		rotation = randf() * TAU

	func _process(delta: float) -> void:
		t += delta
		if t >= LIFE:
			queue_free()
		update()

	func _draw() -> void:
		var k: float = t / LIFE
		var grow: float = 1.0 - pow(1.0 - min(1.0, k * 2.5), 3)
		var a: float = 1.0 - max(0.0, (k - 0.55) / 0.45)
		var pts := PoolVector2Array()
		for i in 16:
			var rr: float = r * grow * (1.0 if i % 2 == 0 else 0.72)
			pts.append(Vector2.RIGHT.rotated(i * TAU / 16.0) * rr)
		var rim := PoolVector2Array()
		var shadow := PoolVector2Array()
		for p in pts:
			rim.append(p * 1.0 + p.normalized() * 1.5)
			shadow.append(p + p.normalized() * 1.5 + Vector2(1, 2))
		draw_colored_polygon(shadow, Color(0, 0, 0, 0.4 * a))
		draw_colored_polygon(rim, Color(1, 1, 1, a))
		draw_colored_polygon(pts, Color(0.98, 0.81, 0.0, a))
		draw_circle(Vector2.ZERO, r * grow * 0.45 * (1.0 - k), Color(1, 1, 1, a))


# A zigzag zap from the kart to a bug.
class Bolt:
	extends Node2D
	const LIFE := 0.2
	var a := Vector2.ZERO
	var b := Vector2.ZERO
	var offs := []
	var t := 0.0

	func setup(from: Vector2, to: Vector2) -> void:
		a = from
		b = to
		offs = [Vector2.ZERO]
		for i in 4:
			offs.append(Vector2(rand_range(-9, 9), rand_range(-9, 9)))
		offs.append(Vector2.ZERO)
		z_index = 5

	func _process(delta: float) -> void:
		t += delta
		if t >= LIFE:
			queue_free()
		update()

	func _draw() -> void:
		var al: float = 1.0 - t / LIFE
		var pts := PoolVector2Array()
		for i in 6:
			pts.append(a.linear_interpolate(b, i / 5.0) + offs[i])
		draw_polyline(pts, Color(1, 1, 1, al * 0.7), 3.0)
		draw_polyline(pts, Color(0.98, 0.81, 0.0, al), 1.5)
		draw_circle(b, 3.0 * al, Color(1, 1, 1, al))


# An expanding ring (a "burst"): spawns, bumps, boost ready.
class Burst:
	extends Node2D
	const LIFE := 0.25
	var col := Color.white
	var r := 10.0
	var t := 0.0

	func _init() -> void:
		z_index = 4

	func _process(delta: float) -> void:
		t += delta
		if t >= LIFE:
			queue_free()
		update()

	func _draw() -> void:
		var k: float = t / LIFE
		draw_arc(Vector2.ZERO, 2.0 + r * k, 0, TAU, 20, Color(col.r, col.g, col.b, 1.0 - k), 2.0 * (1.0 - k) + 0.5)


class Spark:
	extends Node2D
	const LIFE := 0.3
	var vel := Vector2.ZERO
	var col := Color.white
	var t := 0.0

	func _init() -> void:
		z_index = 2

	func _process(delta: float) -> void:
		t += delta
		position += vel * delta
		vel *= pow(0.05, delta)
		if t >= LIFE:
			queue_free()
		update()

	func _draw() -> void:
		var s: float = 2.0 * (1.0 - t / LIFE) + 0.5
		draw_rect(Rect2(Vector2(-s, -s) * 0.5, Vector2(s, s)), col)


# A gift (upgrade pick) or a heart (one hit point back), bobbing on the desk.
class Pickup:
	extends Node2D
	const GIFT := preload("res://leapkin/art/drift/gift.png")
	const HEART := preload("res://leapkin/art/drift/heart.png")
	var kind := "gift"
	var r := 12.0
	var t := 0.0

	func _init() -> void:
		z_index = -4

	func _process(delta: float) -> void:
		t += delta
		update()

	func _draw() -> void:
		var tex: Texture = GIFT if kind == "gift" else HEART
		var pop: float = min(1.0, t * 5.0)
		pop = pop + sin(pop * PI) * 0.3
		if kind == "gift":
			for i in 12:
				if i % 2 == 0:
					var a0: float = i * TAU / 12.0 - t * 1.5
					draw_arc(Vector2.ZERO, r * pop, a0, a0 + TAU / 12.0, 4, Color(1.0, 0.79, 0.24, 0.9), 1.5)
		draw_set_transform(Vector2(0, 6), 0, Vector2(1, 0.45))
		draw_circle(Vector2.ZERO, 5 * pop, Color(0, 0, 0, 0.4))
		draw_set_transform(Vector2(0, sin(t * 4.0) * 1.5 - 1), 0, Vector2.ONE * pop)
		draw_texture(tex, -(tex.get_size() / 2.0).round())
		draw_set_transform(Vector2.ZERO, 0, Vector2.ONE)


# Tyre marks and squash stains, drawn straight onto the track. Marks are a
# pale scuff that fades as it ages; stains are soot dark, so they never pass
# for a live (bright) bug.
class Skids:
	extends Node2D
	const MAX_DABS := 500
	const MAX_STAINS := 60
	var dabs := []
	var stains := []
	var _dirty := false
	var _wait := 0.0

	func _init() -> void:
		z_index = -25

	func dab(p: Vector2) -> void:
		dabs.append(p.round())
		if dabs.size() > MAX_DABS:
			dabs.pop_front()
		_dirty = true

	func stain(p: Vector2) -> void:
		stains.append([p.round(), randf() * TAU])
		if stains.size() > MAX_STAINS:
			stains.pop_front()
		_dirty = true

	func _process(delta: float) -> void:
		# redraw at most 20 times a second: hundreds of marks every frame add up
		_wait -= delta
		if _dirty and _wait <= 0.0:
			_dirty = false
			_wait = 0.05
			update()

	func _draw() -> void:
		var n := stains.size()
		for i in n:
			var c: Vector2 = stains[i][0]
			var a: float = stains[i][1]
			var ink := Color(0.0, 0.0, 0.03, lerp(0.06, 0.26, float(i + 1) / n))
			draw_circle(c, 2.5, ink)
			draw_circle(c + Vector2(3, 0).rotated(a), 1.2, ink)
			draw_circle(c + Vector2(3, 0).rotated(a + 2.3), 1.0, ink)
		n = dabs.size()
		for i in n:
			var rub := Color(1, 1, 1, lerp(0.01, 0.06, float(i + 1) / n))
			draw_rect(Rect2(dabs[i] - Vector2.ONE, Vector2(2, 2)), rub)


# The boost trail: a chunky yellow dot with a black shadow that shrinks away.
class Puff:
	extends Node2D
	const LIFE := 0.36
	const YELLOW := Color("facf00")
	var r := 4.0
	var t := 0.0

	func _init() -> void:
		z_index = 1

	func _process(delta: float) -> void:
		t += delta
		if t >= LIFE:
			queue_free()
		update()

	func _draw() -> void:
		var k: float = pow(1.0 - t / LIFE, 0.7)
		draw_circle(Vector2(1, 2), r * k, Color(0, 0, 0, 0.4))
		draw_circle(Vector2.ZERO, r * k, YELLOW)


# A filled hit puff (white by default): grows fast, then shrinks to nothing.
class Pop:
	extends Node2D
	var r := 6.0
	var life := 0.2
	var col := Color.white
	var t := 0.0

	func _init() -> void:
		z_index = 4

	func _process(delta: float) -> void:
		t += delta
		if t >= life:
			queue_free()
		update()

	func _draw() -> void:
		var k: float = t / life
		var rr: float = r * (k / 0.3 if k < 0.3 else 1.0 - (k - 0.3) / 0.7)
		draw_circle(Vector2(1, 2), rr, Color(0, 0, 0, 0.35))
		draw_circle(Vector2.ZERO, rr, col)


# A full-window flash (hurt: red, win: white), fading out fast.
class Flash:
	extends Node2D
	var col := Color(1, 0.23, 0.19, 0.35)
	var life := 0.18
	var rect := Rect2()
	var t := 0.0

	func _init() -> void:
		z_as_relative = false
		z_index = 140

	func _process(delta: float) -> void:
		t += delta
		if t >= life:
			queue_free()
		update()

	func _draw() -> void:
		draw_rect(rect, Color(col.r, col.g, col.b, col.a * (1.0 - t / life)))
