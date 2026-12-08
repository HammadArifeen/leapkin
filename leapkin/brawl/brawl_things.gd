extends Reference
# What's on the floor in Leapkin Brawl: the rogue sticky notes, the two boss
# pads, the ink blobs wizards and bosses throw, and the hero. All drawn in
# code, 1 px sticker style: ink outline, white rim, soft drop shadow.

const INK := Color("2a1d0e")
const COLS := {
	"red": Color("ff5a4d"), "green": Color("5fd66b"), "pink": Color("ff7fc8"), "grey": Color("b9b2a6"),
	"boss_saw": Color("ffb02e"), "boss_orbit": Color("9d7bff"),
}
const DROP_TIME := 0.5
const SP := 0.75              # speeds are authored for a wider floor


# A sticky note with a temper. `d` is its kind's numbers, shared by every
# note of that kind, so a power-up the stickies win reaches all of them.
class Foe:
	extends Node2D
	var kind := "red"
	var d := {}
	var hp := 3
	var max_hp := 3
	var r := 6.0
	var boss := false
	var dead := false
	var drop := 0.6               # seconds until it lands
	var wake := 0.3               # and a breath before it moves
	var dir := Vector2.ZERO
	var speed := 0.0
	var knock := Vector2.ZERO
	var awake := false            # bosses doze until the first hit
	# dashers
	var dash_cd := 0.0
	var dash_t := -1.0
	var dash_top := 0.0
	var windup := 0.0
	var next_dir := Vector2.RIGHT
	var last_dash := Vector2.LEFT
	var conf := 1.0
	# wizards and the orbit boss
	var magic_state := 0          # 0 conjuring, 1 holding, 2 resting
	var magic_cd := 0.5
	var magic_n := 0
	var magic_angle := 0.0
	var magic_max := 8
	var orbs := []
	# the saw boss
	var spawn_cd := 4.0
	var _hurt_t := 0.0
	var _t := 0.0
	var _spin := 0.0

	func _init() -> void:
		z_index = 1

	func setup(k: String, data: Dictionary, rng: RandomNumberGenerator) -> void:
		kind = k
		d = data
		boss = k.begins_with("boss")
		max_hp = int(d["hp"])
		hp = max_hp
		r = (16.0 if boss else 7.0) * float(d.get("scale", 1.0))
		dir = Vector2.RIGHT.rotated(rng.randf() * TAU)
		magic_angle = rng.randf() * TAU
		dash_cd = 0.0
		_t = rng.randf() * 10.0

	func landed() -> bool:
		return drop <= 0.0

	func hurt() -> void:
		_hurt_t = 0.1

	# One physics step. `lv` is the level: it knows the hero, the dice and
	# how to add blobs and more notes.
	func step(delta: float, lv) -> void:
		_t += delta
		_hurt_t -= delta
		update()
		if drop > 0.0:
			drop -= delta
			if drop <= 0.0:
				lv.foe_landed(self)
			return
		if wake > 0.0:
			wake -= delta
			return
		var rng: RandomNumberGenerator = lv.rolls
		match kind:
			"red":
				_dash(delta, lv, rng)
			"pink":
				_dash(delta, lv, rng)
				_magic(delta, lv, rng)
			"green":
				speed = float(d["saw_speed"]) * conf
				var pull: float = float(d["saw_magnetism"])
				if pull > 0.0 and lv.hero_alive():
					dir = (dir + (lv.hero.position - position).normalized() * pull * delta).normalized()
				_spin += delta * 9.0
			"boss_saw":
				var k: float = 1.0 - float(hp) / max_hp
				speed = lerp(0.0, 250.0 * SP, k)
				_spin += delta * (2.0 + 14.0 * k)
				if awake:
					spawn_cd -= delta
					if spawn_cd <= 0.0:
						spawn_cd = lerp(5.0, 2.0, k)
						lv.spawn_foe("red", position, 0.0)
			"boss_orbit":
				if awake:
					var k2: float = 1.0 - float(hp) / max_hp
					speed = lerp(100.0, 150.0, k2) * SP
					_spin += delta * 3.0
					_boss_magic(delta, lv, rng, k2)
		position += (dir * speed * lv.speed_k + knock) * delta
		knock = knock.linear_interpolate(Vector2.ZERO, min(1.0, delta * 12.0))
		_walls(rng)

	func _walls(rng: RandomNumberGenerator) -> void:
		var lim: Vector2 = Leapkin.ARENA - Vector2(r, r)
		var n := Vector2.ZERO
		if position.x < -lim.x:
			n.x = 1.0
		elif position.x > lim.x:
			n.x = -1.0
		if position.y < -lim.y:
			n.y = 1.0
		elif position.y > lim.y:
			n.y = -1.0
		if n == Vector2.ZERO:
			return
		position.x = clamp(position.x, -lim.x, lim.x)
		position.y = clamp(position.y, -lim.y, lim.y)
		if n.x != 0.0 and sign(dir.x) != n.x:
			dir.x = -dir.x
		if n.y != 0.0 and sign(dir.y) != n.y:
			dir.y = -dir.y
		if kind == "green":
			var c: float = float(d["saw_confusion"])
			if c > 0.0:
				dir = dir.rotated(c * rng.randf_range(-PI / 2.0, PI / 2.0) * 0.5)
				conf = 1.0 + rng.randf_range(-0.25, 0.5) * c

	# Hop, wait, hop: half the dashes go for the hero, the rest wander.
	func _dash(delta: float, lv, rng: RandomNumberGenerator) -> void:
		if windup > 0.0:
			windup -= delta
			if windup <= 0.0:
				dir = next_dir
				dash_top = rng.randf_range(float(d["dash_min"]), float(d["dash_max"]))
				dash_t = 0.0
				last_dash = dir
		elif dash_t < 0.0:
			dash_cd -= delta
			if dash_cd <= 0.0:
				dash_cd = float(d["dash_time"])
				if rng.randf() < float(d["dash_chase"]) and lv.hero_alive():
					var spread: float = float(d["dash_spread"])
					next_dir = (lv.hero.position - position).normalized().rotated(rng.randf_range(-spread / 2.0, spread / 2.0))
				else:
					next_dir = (-last_dash).rotated(rng.randf_range(-PI / 2.0, PI / 2.0))
				windup = 0.16
		if dash_t >= 0.0:
			dash_t += delta
			var k: float = min(1.0, dash_t / 0.3)
			speed = lerp(dash_top, dash_top * float(d["dash_slide"]), pow(2.0, 10.0 * (k - 1.0)))
			if k >= 1.0:
				dash_t = -1.0

	# Wizards conjure a ring of blobs one by one, then let them all fly.
	func _magic(delta: float, lv, rng: RandomNumberGenerator) -> void:
		magic_angle += float(d["magic_angle_speed"]) * delta
		magic_cd -= delta
		if magic_cd > 0.0:
			return
		match magic_state:
			0:
				orbs.append(lv.add_orb(self, magic_angle, 5.0, 15.0))
				magic_n += 1
				if magic_n >= int(max(1, d["magic_amount"])):
					magic_state = 1
					magic_cd = float(d["magic_fire_time"])
				else:
					magic_cd = float(d["magic_spawn_time"])
			1:
				release(lv)
				magic_angle = rng.randf() * TAU
				magic_state = 2
				magic_cd = float(d["magic_pause_time"])
			2:
				magic_state = 0
				magic_cd = float(d["magic_spawn_time"])

	func _boss_magic(delta: float, lv, rng: RandomNumberGenerator, k: float) -> void:
		magic_cd -= delta
		if magic_cd > 0.0:
			return
		match magic_state:
			0:
				orbs.append(lv.add_orb(self, magic_angle, 12.0, 27.0))
				magic_angle += PI
				magic_n += 1
				if magic_n >= magic_max:
					magic_state = 1
					magic_cd = 1.0
				else:
					magic_cd = lerp(0.2, 0.1, k)
			1:
				release(lv)
				magic_state = 2
				magic_cd = 1.0
			2:
				magic_state = 0
				magic_max = int(lerp(8.0, 16.0, k))
				magic_angle = rng.randf() * TAU
				magic_cd = 0.1

	func release(lv) -> void:
		var any := false
		for o in orbs:
			if is_instance_valid(o) and not o.dead and o.orbiting:
				o.fire()
				any = true
		orbs.clear()
		magic_n = 0
		if any:
			lv.blob_sound()

	func _draw() -> void:
		var s: float = round(r)
		var lift := 0.0
		if drop > 0.0:
			# falling in: a shadow that tightens under a note coming down
			var k: float = clamp(drop / DROP_TIME, 0.0, 1.0)
			lift = -k * k * 150.0
			var sh: float = s * (1.0 - 0.6 * k)
			draw_rect(Rect2(-sh, s - 1, sh * 2.0, 3), Color(0, 0, 0, 0.3 * (1.0 - k)))
			if k >= 1.0:
				return
		var col: Color = COLS.get(kind, COLS["red"])
		if _hurt_t > 0.0:
			col = Color.white
		var o := Vector2(0, lift)
		if boss:
			_spikes(o, s, col)
		elif kind == "green":
			_spikes(o, s, col.darkened(0.15))
		# squash and stretch: winding up for a dash, and a wobble when idle
		var sx := 1.0
		var sy := 1.0
		if windup > 0.0:
			sx = 1.2
			sy = 0.8
		elif dash_t >= 0.0:
			sx = 0.85
			sy = 1.15
		var w: float = round(s * sx)
		var h: float = round(s * sy)
		draw_rect(Rect2(o.x - w, o.y - h + 2, w * 2 + 2, h * 2 + 1), Color(0.18, 0.09, 0.02, 0.35))   # shadow
		draw_rect(Rect2(o.x - w - 2, o.y - h - 2, w * 2 + 4, h * 2 + 4), Color.white)                  # sticker rim
		draw_rect(Rect2(o.x - w - 1, o.y - h - 1, w * 2 + 2, h * 2 + 2), INK)
		draw_rect(Rect2(o.x - w, o.y - h, w * 2, h * 2), col)
		draw_rect(Rect2(o.x - w, o.y - h, w * 2, max(2.0, round(h * 0.35))), col.lightened(0.25))       # the sticky strip
		# the curled corner
		var c: float = max(2.0, round(s * 0.45))
		draw_colored_polygon(PoolVector2Array([o + Vector2(w - c, h), o + Vector2(w, h - c), o + Vector2(w, h)]), INK)
		draw_colored_polygon(PoolVector2Array([o + Vector2(w - c, h), o + Vector2(w, h - c), o + Vector2(w - c, h - c)]), col.darkened(0.3))
		_face(o, s)
		if boss:
			# its health, on a strip above it
			var bw: float = s * 2.0
			draw_rect(Rect2(o.x - s - 1, o.y - s - 9, bw + 2, 5), INK)
			draw_rect(Rect2(o.x - s, o.y - s - 8, bw * max(0.0, float(hp) / max_hp), 3), Color("ff5a4d"))

	func _face(o: Vector2, s: float) -> void:
		var e: float = max(2.0, round(s * 0.42))        # eye spacing from the middle
		var ey: float = o.y - round(s * 0.1)
		var big: float = 2.0 if s < 10.0 else 3.0
		var blink: bool = fmod(_t, 2.6) < 0.12
		for side in [-1, 1]:
			var ex: float = o.x + side * e - big / 2.0
			if blink:
				draw_rect(Rect2(ex, ey + big - 1, big, 1), INK)
			else:
				draw_rect(Rect2(ex, ey, big, big), INK)
			# angry brows, sloping in
			draw_line(Vector2(o.x + side * (e + big), ey - big - 1), Vector2(o.x + side * (e - big), ey - 1), INK, 1.0)
		var mw: float = max(2.0, round(s * 0.5))
		draw_rect(Rect2(o.x - mw / 2.0, o.y + round(s * 0.45), mw, 1), INK)

	func _spikes(o: Vector2, s: float, col: Color) -> void:
		var n := 8 if boss else 6
		for i in n:
			var a: float = _spin + i * TAU / n
			var tip: Vector2 = o + Vector2.RIGHT.rotated(a) * (s + (6.0 if boss else 4.0))
			var b1: Vector2 = o + Vector2.RIGHT.rotated(a - 0.4) * s
			var b2: Vector2 = o + Vector2.RIGHT.rotated(a + 0.4) * s
			draw_colored_polygon(PoolVector2Array([tip, b1, b2]), INK)
			draw_colored_polygon(PoolVector2Array([o + (tip - o) * 0.86, o + (b1 - o) * 1.02, o + (b2 - o) * 1.02]), col.lightened(0.3))


# An ink blob. It circles whoever conjured it, then flies straight out.
class Orb:
	extends Node2D
	var owner_foe = null
	var angle := 0.0
	var radius := 5.0
	var max_radius := 15.0
	var orbiting := true
	var firing := false
	var pause := 0.0
	var vel := Vector2.ZERO
	var dead := false
	var r := 3.0
	var _t := 0.0

	func _init() -> void:
		z_index = 2

	func fire() -> void:
		if not orbiting:
			return
		orbiting = false
		pause = 0.25

	func step(delta: float) -> void:
		_t += delta
		update()
		if orbiting:
			if owner_foe == null or not is_instance_valid(owner_foe) or owner_foe.dead:
				fire()
				return
			angle += PI / 2.0 * delta
			radius = lerp(radius, max_radius, min(1.0, delta * 8.0))
			position = owner_foe.position + Vector2.RIGHT.rotated(angle) * radius
		elif not firing:
			pause -= delta
			if pause <= 0.0:
				firing = true
				vel = Vector2.RIGHT.rotated(angle) * 300.0 * SP
		else:
			position += vel * delta

	func _draw() -> void:
		var k: float = 1.0 + 0.15 * sin(_t * 12.0)
		var hot: bool = not orbiting
		draw_circle(Vector2(1, 2), r * k, Color(0.18, 0.09, 0.02, 0.3))
		draw_circle(Vector2.ZERO, r * k + 2.0, Color.white)
		draw_circle(Vector2.ZERO, r * k + 1.0, INK)
		draw_circle(Vector2.ZERO, r * k, Color("ff3bd0") if hot else Color("c96bff"))
		draw_rect(Rect2(-1, -2, 1, 1), Color.white)


# The player's critter: its hop sprite, standing, with a blink when hurt and
# a little ring that fills while it reloads.
class Hero:
	extends Node2D
	const SHADOW := preload("res://leapkin/art/fx/shadow.png")
	var sprite: Sprite
	var ghost_t := 0.0
	var reload_k := -1.0          # 0..1 while reloading, else -1
	var size_k := 1.0
	var frozen := false
	var walking := false
	var _t := 0.0

	func _init() -> void:
		z_index = 2
		var sh := Sprite.new()
		sh.texture = SHADOW
		sh.modulate = Color(1, 1, 1, 0.3)
		sh.position = Vector2(0, 5)
		add_child(sh)
		sprite = Sprite.new()
		sprite.hframes = 12
		sprite.vframes = 3
		sprite.position = Vector2(0, -5)
		add_child(sprite)

	func set_character(id: String) -> void:
		sprite.texture = load("res://leapkin/art/chars/%s.png" % id)
		sprite.frame = 24

	func face(v: Vector2) -> void:
		if abs(v.x) > 0.1:
			sprite.flip_h = v.x < 0.0

	func _process(delta: float) -> void:
		_t += delta
		if ghost_t > 0.0:
			ghost_t -= delta
			sprite.visible = fmod(_t, 0.14) < 0.07 or ghost_t <= 0.0
		elif not sprite.visible:
			sprite.visible = true
		scale = Vector2.ONE * size_k
		# a little hop in its step
		sprite.position.y = -5.0 - (abs(sin(_t * 13.0)) * 2.5 if walking and not frozen else 0.0)
		update()

	func _draw() -> void:
		if reload_k >= 0.0:
			draw_arc(Vector2(0, -6), 11.0, -PI / 2.0, -PI / 2.0 + TAU, 20, Color(0.16, 0.11, 0.05, 0.35), 2.0)
			draw_arc(Vector2(0, -6), 11.0, -PI / 2.0, -PI / 2.0 + TAU * reload_k, 20, Color("ffc93c"), 2.0)
