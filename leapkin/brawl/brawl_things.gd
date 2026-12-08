extends Reference
# What's on the floor in Leapkin Brawl: the rogue sticky notes, the two boss
# pads, the ink blobs wizards and bosses throw, the hero and its blaster. All
# drawn in code, 1 px sticker style: ink outline, white rim, soft drop shadow.

const INK := Color("2a1d0e")
const COLS := {
	"red": Color("ff5a4d"), "green": Color("5fd66b"), "pink": Color("ff7fc8"), "grey": Color("b9b2a6"),
	"blue": Color("5aa9ff"), "mini": Color("8cc8ff"), "orange": Color("ff9a2e"),
	"boss_saw": Color("ffb02e"), "boss_orbit": Color("9d7bff"),
}
const DROP_TIME := 0.5
const SP := 0.75              # speeds are authored for a wider floor
const BOOM_R := 26.0          # how far a bomber's bang reaches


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
	# bombers
	var fuse := -1.0              # counting down to the bang, or -1
	var scored := false           # shot down (so the bang scores)
	# looks
	var sq := Vector2.ONE         # squash and stretch; springs back to 1
	var _sqv := Vector2.ZERO
	var tilt := 0.0
	var look := Vector2.ZERO      # where the eyes point
	var trail := []               # after-images of a dash
	var _trail_t := 0.0
	var _walk := 0.0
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
		_hurt_t = 0.12
		punch(Vector2(1.25, 0.8))

	func punch(v: Vector2) -> void:
		sq = v
		_sqv = Vector2.ZERO

	# One physics step. `lv` is the level: it knows the hero, the dice and
	# how to add blobs and more notes.
	func step(delta: float, lv) -> void:
		_t += delta
		_hurt_t -= delta
		update()
		# the spring that undoes a squash
		_sqv += (Vector2.ONE - sq) * 260.0 * delta
		_sqv *= max(0.0, 1.0 - 11.0 * delta)
		sq += _sqv * delta
		if drop > 0.0:
			drop -= delta
			if drop <= 0.0:
				punch(Vector2(1.45, 0.55))
				lv.foe_landed(self)
			return
		if lv.hero_alive():
			look = look.linear_interpolate((lv.hero.position - position).normalized(), min(1.0, delta * 8.0))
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
			"blue", "mini":
				_chase(delta, lv)
			"orange":
				_chase(delta, lv)
				if fuse < 0.0 and lv.hero_alive() and position.distance_to(lv.hero.position) < r + 20.0:
					light(float(d["fuse"]))
				if fuse >= 0.0:
					speed *= 0.25
					fuse -= delta
					if fuse <= 0.0:
						lv.foe_boom(self)
						return
			"boss_saw":
				var k: float = 1.0 - float(hp) / max_hp
				speed = lerp(0.0, 250.0 * SP, k)
				_spin += delta * (2.0 + 14.0 * k)
				if awake and lv.hero_alive():
					spawn_cd -= delta
					if spawn_cd <= 0.0:
						spawn_cd = lerp(6.0, 3.0, k)
						punch(Vector2(1.2, 0.85))
						lv.spawn_foe("red", position, 0.0)
			"boss_orbit":
				if awake:
					var k2: float = 1.0 - float(hp) / max_hp
					speed = lerp(100.0, 150.0, k2) * SP
					_spin += delta * 3.0
					_boss_magic(delta, lv, rng, k2)
		var before := position
		position += (dir * speed * lv.speed_k + knock) * delta
		knock = knock.linear_interpolate(Vector2.ZERO, min(1.0, delta * 12.0))
		if _walls(rng):
			lv.foe_bounced(self)
		_walk += position.distance_to(before)
		# lean into the run
		var want_tilt: float = clamp(dir.x * speed / 400.0, -0.22, 0.22)
		tilt = lerp(tilt, want_tilt, min(1.0, delta * 10.0))
		# a dash leaves a few ghosts behind
		if dash_t >= 0.0:
			_trail_t -= delta
			if _trail_t <= 0.0:
				_trail_t = 0.035
				trail.append(position)
				if trail.size() > 4:
					trail.pop_front()
		elif trail.size() > 0:
			_trail_t -= delta
			if _trail_t <= 0.0:
				_trail_t = 0.04
				trail.pop_front()

	# Light the fuse (bombers).
	func light(t: float) -> void:
		if fuse < 0.0 or t < fuse:
			fuse = t

	# Walk straight at the hero, turning as it goes.
	func _chase(delta: float, lv) -> void:
		speed = float(d["run"])
		if lv.hero_alive():
			var to: Vector2 = (lv.hero.position - position).normalized()
			dir = dir.linear_interpolate(to, min(1.0, delta * float(d.get("turn", 3.0)))).normalized()

	func _walls(rng: RandomNumberGenerator) -> bool:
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
			return false
		position.x = clamp(position.x, -lim.x, lim.x)
		position.y = clamp(position.y, -lim.y, lim.y)
		var turned := false
		if n.x != 0.0 and sign(dir.x) != n.x:
			dir.x = -dir.x
			turned = true
		if n.y != 0.0 and sign(dir.y) != n.y:
			dir.y = -dir.y
			turned = true
		if kind == "green":
			var c: float = float(d["saw_confusion"])
			if c > 0.0:
				dir = dir.rotated(c * rng.randf_range(-PI / 2.0, PI / 2.0) * 0.5)
				conf = 1.0 + rng.randf_range(-0.25, 0.5) * c
		if turned and speed > 30.0:
			punch(Vector2(0.75, 1.25) if n.x != 0.0 else Vector2(1.25, 0.75))
			return true
		return false

	# Hop, wait, hop: half the dashes go for the hero, the rest wander.
	func _dash(delta: float, lv, rng: RandomNumberGenerator) -> void:
		if windup > 0.0:
			windup -= delta
			if windup <= 0.0:
				dir = next_dir
				dash_top = rng.randf_range(float(d["dash_min"]), float(d["dash_max"]))
				dash_t = 0.0
				last_dash = dir
				punch(Vector2(0.7, 1.3))
				lv.puff(position + Vector2(0, r))
		elif dash_t < 0.0:
			dash_cd -= delta
			if dash_cd <= 0.0:
				dash_cd = float(d["dash_time"])
				if rng.randf() < float(d["dash_chase"]) and lv.hero_alive():
					var spread: float = float(d["dash_spread"])
					next_dir = (lv.hero.position - position).normalized().rotated(rng.randf_range(-spread / 2.0, spread / 2.0))
				else:
					next_dir = (-last_dash).rotated(rng.randf_range(-PI / 2.0, PI / 2.0))
				windup = float(d.get("windup", 0.28))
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
				punch(Vector2(0.9, 1.12))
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
			punch(Vector2(1.3, 0.75))
			lv.blob_sound()

	# ---------------------------------------------------------------- looks

	func _floats() -> bool:
		return kind == "pink" or kind == "boss_orbit"

	func _draw() -> void:
		var s: float = round(r)
		var lift := 0.0
		var kd := 0.0
		if drop > 0.0:
			kd = clamp(drop / DROP_TIME, 0.0, 1.0)
			# where it will land: a dashed ring that tightens
			var rr: float = s + 2.0 + 6.0 * kd
			for i in 8:
				var a: float = _t * 3.0 + i * TAU / 8.0
				draw_arc(Vector2(0, 1), rr, a, a + 0.42, 4, Color(1, 1, 1, 0.5), 1.0)
			if kd >= 1.0:
				return
			lift = -kd * kd * 150.0
		var col: Color = COLS.get(kind, COLS["red"])
		if kind == "boss_saw":
			col = col.linear_interpolate(Color("ff5a4d"), 0.6 * (1.0 - float(hp) / max_hp))
		var lit: bool = fuse >= 0.0 and fmod(fuse, 0.16) < 0.08
		if _hurt_t > 0.0 or lit:
			col = Color.white
		# after-images
		for i in trail.size():
			var p: Vector2 = trail[i] - position
			draw_rect(Rect2(p.x - s, p.y - s, s * 2.0, s * 2.0), Color(col.r, col.g, col.b, 0.1 + 0.07 * i))
		if _floats():
			lift -= 3.0 + sin(_t * 4.0) * 1.5
		# shadow on the floor
		var sh: float = s * (1.0 - 0.6 * kd) * (0.75 if _floats() else 1.0)
		draw_rect(Rect2(-sh, s - 1, sh * 2.0, 3), Color(0.12, 0.06, 0.02, 0.32 * (1.0 - kd)))
		# the bang's reach, while the fuse burns
		if fuse >= 0.0:
			var br: float = BOOM_R * float(d.get("boom", 1.0))
			draw_arc(Vector2.ZERO, br, 0, TAU, 28, Color(1, 0.25, 0.2, 0.75), 1.0)
			draw_circle(Vector2.ZERO, br, Color(1, 0.25, 0.2, 0.12))
		# little feet, scurrying
		if not _floats() and kind != "green" and kind != "grey" and not boss and kd <= 0.0:
			var ph: float = _walk * 0.7
			for side in [-1, 1]:
				var up: float = max(0.0, sin(ph + (0.0 if side < 0 else PI))) * 2.0 if speed > 8.0 else 0.0
				draw_rect(Rect2(side * round(s * 0.5) - 1.5, s - up, 3, 2), INK)
		# the body squashes about its feet
		var spin_in: float = kd * kd * 5.0
		draw_set_transform(Vector2(0, lift + s), tilt + spin_in, sq)
		var o := Vector2(0, -s)
		var wind: bool = windup > 0.0
		if wind:
			o.x += round(sin(_t * 70.0))          # shaking with rage
		if kind == "boss_saw" or kind == "green":
			_teeth(o, s, col)
		if kind == "green":
			_disc(o, s, col)
		elif kind == "grey":
			_block(o, s, col)
		else:
			_note(o, s, col)
		_face(o, s, wind)
		if kind == "pink" or kind == "boss_orbit":
			_hat(o, s)
		if kind == "orange":
			_fuse(o, s)
		if boss:
			_cracks(o, s)
		draw_set_transform(Vector2.ZERO, 0.0, Vector2.ONE)
		# "!" before a dash
		if wind and not boss:
			var ty: float = lift - s * 2.0 - 6.0
			draw_rect(Rect2(-2, ty - 1, 4, 8), Color.white)
			draw_rect(Rect2(-1, ty, 2, 4), Color("ff3b30"))
			draw_rect(Rect2(-1, ty + 5, 2, 1), Color("ff3b30"))
		if boss:
			# its health, on a strip above it
			var bw: float = s * 2.0
			var by: float = lift - s * 2.0 - (16.0 if kind == "boss_orbit" else 9.0)
			draw_rect(Rect2(-s - 2, by - 1, bw + 4, 7), Color.white)
			draw_rect(Rect2(-s - 1, by, bw + 2, 5), INK)
			draw_rect(Rect2(-s, by + 1, bw * max(0.0, float(hp) / max_hp), 3), Color("ff5a4d"))

	# A sticky note: rim, ink, paper, the gummed strip and a curled corner.
	func _note(o: Vector2, s: float, col: Color) -> void:
		var w: float = s
		var h: float = s
		draw_rect(Rect2(o.x - w - 2, o.y - h - 2, w * 2 + 4, h * 2 + 4), Color.white)
		draw_rect(Rect2(o.x - w - 1, o.y - h - 1, w * 2 + 2, h * 2 + 2), INK)
		draw_rect(Rect2(o.x - w, o.y - h, w * 2, h * 2), col)
		draw_rect(Rect2(o.x - w, o.y - h, w * 2, max(2.0, round(h * 0.35))), col.lightened(0.25))
		draw_rect(Rect2(o.x - w, o.y + h - 2, w * 2, 2), col.darkened(0.12))
		if kind == "blue":
			# folded down the middle: it tears into two
			var y := o.y - h
			while y < o.y + h:
				draw_rect(Rect2(o.x, y, 1, 2), col.darkened(0.35))
				y += 4.0
		elif kind == "orange":
			# hazard stripes along the bottom
			var x := o.x - w
			while x < o.x + w - 1.0:
				draw_rect(Rect2(x, o.y + h - 3, 2, 3), INK)
				x += 4.0
		# the curled corner flaps a little
		var c: float = max(2.0, round(s * (0.42 + 0.08 * sin(_t * 5.0))))
		draw_colored_polygon(PoolVector2Array([o + Vector2(w - c, h), o + Vector2(w, h - c), o + Vector2(w + 1, h + 1)]), INK)
		draw_colored_polygon(PoolVector2Array([o + Vector2(w - c, h), o + Vector2(w, h - c), o + Vector2(w - c, h - c)]), col.darkened(0.3))

	# The greens: a round saw sticker.
	func _disc(o: Vector2, s: float, col: Color) -> void:
		draw_circle(o, s + 2.0, Color.white)
		draw_circle(o, s + 1.0, INK)
		draw_circle(o, s, col)
		draw_arc(o, s - 2.0, PI * 1.1, PI * 1.7, 6, col.lightened(0.35), 1.0)

	# The greys: a pad of notes that just sits there.
	func _block(o: Vector2, s: float, col: Color) -> void:
		draw_rect(Rect2(o.x - s - 2, o.y - s - 2, s * 2 + 4, s * 2 + 6), Color.white)
		draw_rect(Rect2(o.x - s - 1, o.y - s - 1, s * 2 + 2, s * 2 + 4), INK)
		draw_rect(Rect2(o.x - s, o.y - s, s * 2, s * 2), col)
		draw_rect(Rect2(o.x - s, o.y - s, s * 2, 2), col.lightened(0.3))
		# the pages underneath
		draw_rect(Rect2(o.x - s, o.y + s - 1, s * 2, 3), col.darkened(0.25))
		draw_rect(Rect2(o.x - s, o.y + s, s * 2, 1), col.darkened(0.45))
		# worn down, a crack at a time
		var missing: int = max_hp - hp
		if missing > 0:
			draw_polyline(PoolVector2Array([o + Vector2(-s, -2), o + Vector2(-3, 0), o + Vector2(-4, 3)]), INK, 1.0)
		if missing > 1:
			draw_polyline(PoolVector2Array([o + Vector2(s, -4), o + Vector2(3, -2), o + Vector2(4, 2), o + Vector2(1, 4)]), INK, 1.0)

	func _teeth(o: Vector2, s: float, col: Color) -> void:
		var n := 10 if boss else 7
		var steel: Color = Color("e9edf2") if boss else Color("d9f7dc")
		for i in n:
			var a: float = _spin + i * TAU / n
			var tip: Vector2 = o + Vector2.RIGHT.rotated(a + 0.25) * (s + (7.0 if boss else 4.0))
			var b1: Vector2 = o + Vector2.RIGHT.rotated(a - 0.3) * (s - 1.0)
			var b2: Vector2 = o + Vector2.RIGHT.rotated(a + 0.4) * (s - 1.0)
			draw_colored_polygon(PoolVector2Array([o + (tip - o) * 1.12, o + (b1 - o) * 1.05, o + (b2 - o) * 1.05]), INK)
			draw_colored_polygon(PoolVector2Array([tip, b1, b2]), steel)

	# Eyes that follow the hero, brows, and a mouth with the kind's mood.
	func _face(o: Vector2, s: float, wind: bool) -> void:
		var big: bool = s >= 10.0
		var e: float = max(3.0, round(s * 0.45))             # eye centres from the middle
		var es: float = 5.0 if big else 3.0                 # eye size
		var ey: float = o.y - round(s * 0.2)
		var lx: float = round(clamp(look.x * 1.4, -1.0, 1.0)) * (2.0 if big else 1.0)
		var ly: float = round(clamp(look.y * 1.4, -1.0, 1.0)) * (2.0 if big else 1.0)
		var blink: bool = fmod(_t, 2.6) < 0.12
		var asleep: bool = kind == "grey" or (boss and not awake)
		var ouch: bool = _hurt_t > 0.0
		if kind == "boss_orbit":
			# one big eye
			var cs := 9.0
			draw_rect(Rect2(o.x - cs / 2.0 - 1, ey - cs / 2.0 - 1, cs + 2, cs + 2), INK)
			if asleep or blink:
				draw_rect(Rect2(o.x - cs / 2.0, ey, cs, 2), Color("d9c8ff"))
			else:
				draw_rect(Rect2(o.x - cs / 2.0, ey - cs / 2.0, cs, cs), Color.white)
				var pc: Color = Color("ff3bd0") if magic_state == 1 else INK
				draw_rect(Rect2(o.x - 2 + lx, ey - 2 + ly, 4, 4), pc)
				draw_rect(Rect2(o.x - 2 + lx, ey - 2 + ly, 1, 1), Color.white)
		else:
			for side in [-1, 1]:
				var cx: float = o.x + side * e
				if asleep or blink:
					draw_rect(Rect2(cx - es / 2.0, ey + 1, es, 1), INK)
				elif ouch:
					# scrunched shut: > <
					draw_line(Vector2(cx - side * 2, ey - 1), Vector2(cx + side, ey + 1), INK, 1.0)
					draw_line(Vector2(cx - side * 2, ey + 3), Vector2(cx + side, ey + 1), INK, 1.0)
				else:
					draw_rect(Rect2(cx - es / 2.0, ey - es / 2.0 + 1, es, es), Color.white)
					var ps: float = 3.0 if big else 2.0
					var pcol: Color = INK
					if kind == "boss_saw" and hp * 3 < max_hp:
						pcol = Color("d81e1e")
					draw_rect(Rect2(cx - ps / 2.0 + lx * 0.5 + (0.5 if not big else 0.0), ey - ps / 2.0 + 1 + ly * 0.5 + (0.5 if not big else 0.0), ps, ps), pcol)
				# brows: angry slopes, or worried for the ones that run at you
				if not asleep and kind != "green":
					var by: float = ey - es / 2.0 - 1
					var slope: float = -2.0 if (kind == "blue" or kind == "mini") else 2.0
					if wind:
						by += 1
					draw_line(Vector2(cx + side * (es / 2.0 + 1), by - slope / 2.0), Vector2(cx - side * (es / 2.0), by + slope / 2.0), INK, 2.0 if big else 1.0)
		# the mouth
		var my: float = o.y + round(s * 0.5)
		var mw: float = max(3.0, round(s * 0.6))
		if asleep:
			draw_rect(Rect2(o.x - 1, my, 2, 1), INK)
			# z z z
			var zk: float = fmod(_t, 1.6) / 1.6
			var zp := Vector2(o.x + s * 0.6 + zk * 4.0, o.y - s - 2.0 - zk * 8.0)
			var za := Color(INK.r, INK.g, INK.b, 1.0 - zk)
			draw_polyline(PoolVector2Array([zp, zp + Vector2(3, 0), zp + Vector2(0, 3), zp + Vector2(3, 3)]), za, 1.0)
		elif kind == "red" or boss:
			# teeth, wider when it's about to go
			var mh: float = 3.0 if (wind or dash_t >= 0.0 or big) else 2.0
			draw_rect(Rect2(o.x - mw - 1, my - 1, mw * 2 + 2, mh + 2), INK)
			var x := o.x - mw
			var up := true
			while x < o.x + mw:
				draw_rect(Rect2(x, my if up else my + mh - 1, 1, 1 if mh < 3.0 else 2), Color.white)
				x += 1.0
				up = not up
		elif kind == "green":
			draw_rect(Rect2(o.x - 2, my - 1, 4, 1), INK)
			draw_rect(Rect2(o.x, my, 2, 2), Color("ff6f91"))          # tongue out
		elif kind == "orange":
			if fuse >= 0.0:
				draw_rect(Rect2(o.x - 2, my - 2, 4, 4), INK)            # uh oh
			else:
				draw_rect(Rect2(o.x - mw, my - 1, 1, 1), INK)
				draw_rect(Rect2(o.x - mw + 1, my, mw * 2 - 2, 1), INK)
				draw_rect(Rect2(o.x + mw - 1, my - 1, 1, 1), INK)
		elif kind == "pink":
			var open: bool = magic_state != 2
			draw_rect(Rect2(o.x - 1, my - 1, 2, 3 if open else 1), INK)
		else:
			# a wobbly worried line
			draw_rect(Rect2(o.x - mw, my, 2, 1), INK)
			draw_rect(Rect2(o.x - mw + 2, my - 1, 2, 1), INK)
			draw_rect(Rect2(o.x, my, 2, 1), INK)
			draw_rect(Rect2(o.x + 2, my - 1, 2, 1), INK)

	# A wizard's hat with a star, and a wand that glows while it conjures.
	func _hat(o: Vector2, s: float) -> void:
		var hc := Color("5b3cc4")
		var top: float = o.y - s - 1.0
		var hw: float = s + 2.0
		var hh: float = round(s * 1.4)
		var lean: float = round(sin(_t * 3.0) * 2.0)
		draw_colored_polygon(PoolVector2Array([Vector2(o.x - hw + 1, top + 1), Vector2(o.x + lean, top - hh - 2), Vector2(o.x + hw - 1, top + 1)]), INK)
		draw_colored_polygon(PoolVector2Array([Vector2(o.x - hw + 3, top), Vector2(o.x + lean, top - hh), Vector2(o.x + hw - 3, top)]), hc)
		draw_rect(Rect2(o.x - hw - 1, top - 1, hw * 2 + 2, 4), INK)
		draw_rect(Rect2(o.x - hw, top, hw * 2, 2), hc.lightened(0.2))
		draw_rect(Rect2(o.x - 1 + lean * 0.4, top - round(hh * 0.5), 2, 2), Color("ffd23c"))
		if kind == "pink":
			var glow: bool = magic_state != 2
			var tip := Vector2(o.x + s + 5.0, o.y - 4.0 + sin(_t * 9.0) * (2.0 if glow else 0.5))
			draw_line(Vector2(o.x + s - 1, o.y + 2), tip, INK, 2.0)
			if glow:
				draw_circle(tip, 3.0 + sin(_t * 14.0), Color(1.0, 0.82, 0.24, 0.45))
			draw_rect(Rect2(tip.x - 1, tip.y - 1, 3, 3), Color("ffd23c"))

	# A bomber's fuse: a string with a spark that burns down.
	func _fuse(o: Vector2, s: float) -> void:
		var base := Vector2(o.x + 2, o.y - s - 1)
		var tip := base + Vector2(3, -4)
		draw_line(base, tip, INK, 1.0)
		if fuse >= 0.0 or fmod(_t, 0.5) < 0.25:
			draw_rect(Rect2(tip.x - 1, tip.y - 1, 3, 3), Color("ffd23c"))
			draw_rect(Rect2(tip.x, tip.y, 1, 1), Color.white)

	# A boss shows its bruises: a crack for every third of its health gone.
	func _cracks(o: Vector2, s: float) -> void:
		var n: int = int(floor(3.0 * (1.0 - float(hp) / max_hp) + 0.001))
		if n > 0:
			draw_polyline(PoolVector2Array([o + Vector2(-s, -s * 0.5), o + Vector2(-s * 0.6, -s * 0.3), o + Vector2(-s * 0.7, 0), o + Vector2(-s * 0.4, s * 0.2)]), INK, 1.0)
		if n > 1:
			draw_polyline(PoolVector2Array([o + Vector2(s, s * 0.2), o + Vector2(s * 0.6, s * 0.4), o + Vector2(s * 0.7, s * 0.7), o + Vector2(s * 0.3, s)]), INK, 1.0)
		if n > 2:
			# a plaster
			draw_rect(Rect2(o.x + s * 0.3 - 1, o.y - s + 1, 8, 5), INK)
			draw_rect(Rect2(o.x + s * 0.3, o.y - s + 2, 6, 3), Color("ffe2b8"))


# Half of a note that has just been peeled: it spins off and flutters down.
class Scrap:
	extends Node2D
	var vel := Vector2.ZERO
	var spin := 0.0
	var col := Color.white
	var s := 7.0
	var left := true
	var life := 0.75

	func _init() -> void:
		z_index = 4

	func _process(delta: float) -> void:
		vel.y += 320.0 * delta
		vel.x *= max(0.0, 1.0 - 1.5 * delta)
		position += vel * delta
		rotation += spin * delta
		life -= delta
		modulate.a = clamp(life / 0.3, 0.0, 1.0)
		if life <= 0.0:
			queue_free()

	func _draw() -> void:
		var h: float = s
		# half a note, with a zigzag torn edge on the inside
		var x0: float = -s if left else 2.0
		var w: float = s - 2.0
		draw_rect(Rect2(x0 - 1, -h - 1, w + 2, h * 2 + 2), INK)
		draw_rect(Rect2(x0, -h, w, h * 2), col)
		draw_rect(Rect2(x0, -h, w, 2), col.lightened(0.25))
		var ex: float = x0 + w if left else x0 - 2.0
		var y := -h
		var out := true
		while y < h:
			if out:
				draw_rect(Rect2(ex - 1, y - (1 if y == -h else 0), 4, 3 + (1 if y == -h else 0)), INK)
				draw_rect(Rect2(ex, y, 2, 2), col)
			y += 2.0
			out = not out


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
		if firing:
			# a wet streak behind it
			var back: Vector2 = -vel.normalized()
			for i in 3:
				draw_circle(back * (4.0 + i * 4.0), max(1.0, r - 1.0 - i), Color(1.0, 0.23, 0.82, 0.4 - 0.1 * i))
		elif hot:
			# about to fly: it shivers
			draw_arc(Vector2.ZERO, r * k + 4.0, 0, TAU, 12, Color(1, 1, 1, 0.6), 1.0)
		draw_circle(Vector2(1, 2), r * k, Color(0.18, 0.09, 0.02, 0.3))
		draw_circle(Vector2.ZERO, r * k + 2.0, Color.white)
		draw_circle(Vector2.ZERO, r * k + 1.0, INK)
		draw_circle(Vector2.ZERO, r * k, Color("ff3bd0") if hot else Color("c96bff"))
		draw_rect(Rect2(-1, -2, 1, 1), Color.white)


# A heart a note dropped. It bobs for a few seconds, blinks, and is gone.
class Pickup:
	extends Node2D
	var tex: Texture
	var life := 7.0
	var dead := false
	var _t := 0.0

	func _init() -> void:
		z_index = 1

	func _process(delta: float) -> void:
		_t += delta
		life -= delta
		visible = life > 2.0 or fmod(_t, 0.2) < 0.1
		update()

	func _draw() -> void:
		var bob: float = sin(_t * 5.0) * 1.5
		draw_rect(Rect2(-5, 5, 10, 2), Color(0.12, 0.06, 0.02, 0.3))
		draw_arc(Vector2(0, -2), 9.0 + sin(_t * 6.0), 0, TAU, 16, Color(0.4, 1.0, 0.5, 0.5), 1.0)
		if tex:
			draw_texture(tex, Vector2(-tex.get_width() / 2.0, -tex.get_height() / 2.0 - 3.0 + bob))


# One shot from the blaster: a fat yellow slug with a tail.
class Bullet:
	extends Node2D
	var vel := Vector2.ZERO
	var r := 2.0
	var life := 0.5
	var big := 1.0
	var hit := []

	func _init() -> void:
		z_index = 3

	func _draw() -> void:
		var l: float = round(4.0 * big)
		var w: float = max(1.0, round(1.5 * big))
		draw_rect(Rect2(-l - 9.0 * big, -w + 1, 9.0 * big, w * 2 - 2), Color(1.0, 0.85, 0.3, 0.3))
		draw_rect(Rect2(-l - 5.0 * big, -w, 5.0 * big, w * 2), Color(1.0, 0.85, 0.3, 0.45))
		draw_rect(Rect2(-l - 2, -w - 2, l * 2 + 4, w * 2 + 4), Color.white)
		draw_rect(Rect2(-l - 1, -w - 1, l * 2 + 2, w * 2 + 2), INK)
		draw_rect(Rect2(-l, -w, l * 2, w * 2), Color("ffd23c"))
		draw_rect(Rect2(-l, -w, l * 2, 1), Color("fff3b0"))


# An empty shell that pops out of the blaster and bounces once.
class Shell:
	extends Node2D
	var vel := Vector2.ZERO
	var floor_y := 0.0
	var life := 0.6
	var spin := 12.0

	func _init() -> void:
		z_index = 1

	func _process(delta: float) -> void:
		vel.y += 500.0 * delta
		position += vel * delta
		rotation += spin * delta
		if position.y > floor_y and vel.y > 0.0:
			position.y = floor_y
			vel = Vector2(vel.x * 0.5, -vel.y * 0.4)
			spin *= 0.5
		life -= delta
		modulate.a = clamp(life / 0.2, 0.0, 1.0)
		if life <= 0.0:
			queue_free()

	func _draw() -> void:
		draw_rect(Rect2(-2, -1, 4, 3), INK)
		draw_rect(Rect2(-1, 0, 2, 1), Color("ffc93c"))


# The hero's toy blaster. It points along +x; the hero turns it to aim.
class GunArt:
	extends Node2D
	var kind := "pistol"          # pistol, shotgun, sniper, smg
	var flash := 0.0
	var big := 1.0

	func _process(delta: float) -> void:
		if flash > 0.0:
			flash -= delta
			update()

	func _draw() -> void:
		var L := 9.0
		var T := 2.0
		match kind:
			"shotgun":
				L = 11.0
				T = 3.0
			"sniper":
				L = 15.0
			"smg":
				L = 8.0
		var body := Color("38c6c0")
		var dark := Color("1f8f96")
		# sticker rim, ink, then the toy itself
		draw_rect(Rect2(-3, -T - 2, L + 5, T * 2 + 4), Color.white)
		draw_rect(Rect2(-2, T, 6, 7), Color.white)
		draw_rect(Rect2(-2, -T - 1, L + 3, T * 2 + 2), INK)
		draw_rect(Rect2(-1, T, 4, 6), INK)
		draw_rect(Rect2(-1, -T, L + 1, T * 2), body)
		draw_rect(Rect2(-1, -T, L + 1, 1), Color("a8f3ee"))
		draw_rect(Rect2(-1, T - 1, L - 2, 1), dark)
		draw_rect(Rect2(0, T, 2, 5), Color("8a5a2b"))                    # grip
		draw_rect(Rect2(L - 3, -T, 3, T * 2), Color("ff8a3d"))           # the orange tip
		match kind:
			"shotgun":
				draw_rect(Rect2(3, T, 6, 3), INK)
				draw_rect(Rect2(4, T, 4, 2), Color("b9772e"))             # the pump
				draw_rect(Rect2(-1, 0, L - 2, 1), dark)
			"sniper":
				draw_rect(Rect2(2, -T - 4, 7, 4), INK)
				draw_rect(Rect2(3, -T - 3, 5, 2), Color("ffd23c"))        # a scope
			"smg":
				draw_rect(Rect2(4, T, 4, 6), INK)
				draw_rect(Rect2(5, T, 2, 5), dark)                       # a long clip
		if flash > 0.0:
			var c := Vector2(L + 4.0, 0)
			var fr: float = (6.0 if flash > 0.03 else 4.0) * big
			var pts := PoolVector2Array()
			for i in 8:
				var rr: float = fr if i % 2 == 0 else fr * 0.45
				pts.append(c + Vector2.RIGHT.rotated(i * TAU / 8.0) * rr)
			draw_colored_polygon(pts, Color("ffd23c"))
			draw_circle(c, fr * 0.4, Color.white)


# The player's critter, with a blaster. It walks, blinks, leans into a run,
# kicks back when it fires, twirls the blaster to reload, and can hop: in
# the air nothing can touch it, but it can't shoot either.
class Hero:
	extends Node2D
	signal stepped
	signal landed
	const SHADOW := preload("res://leapkin/art/fx/shadow.png")
	const HOP_TIME := 0.46
	const HOP_CD := 1.0
	var sprite: Sprite
	var shadow: Sprite
	var gun
	var ghost_t := 0.0
	var reload_k := -1.0          # 0..1 while reloading, else -1
	var size_k := 1.0
	var frozen := false
	var walking := false
	var move := Vector2.ZERO
	var aim_to := 0.0
	var aim := 0.0
	var armed := true             # the demo and the menu still hold one
	var air := -1.0               # seconds into a hop, or -1 on the floor
	var hop_cd := 0.0
	var hurt_t := 0.0
	var kick := 0.0
	var cheer_t := 0.0
	var ammo := 6
	var max_ammo := 6
	var show_ammo := true
	var _land_t := 0.0
	var _step_t := 0.0
	var _lean := 0.0
	var _t := 0.0

	func _init() -> void:
		z_index = 2
		shadow = Sprite.new()
		shadow.texture = SHADOW
		shadow.modulate = Color(1, 1, 1, 0.3)
		shadow.position = Vector2(0, 5)
		add_child(shadow)
		sprite = Sprite.new()
		sprite.hframes = 12
		sprite.vframes = 3
		sprite.position = Vector2(0, -5)
		add_child(sprite)
		gun = GunArt.new()
		add_child(gun)

	func set_character(id: String) -> void:
		sprite.texture = load("res://leapkin/art/chars/%s.png" % id)
		sprite.frame = 24

	func in_air() -> bool:
		return air >= 0.0

	func can_hop() -> bool:
		return air < 0.0 and hop_cd <= 0.0 and not frozen

	func hop() -> void:
		air = 0.0

	func fired() -> void:
		kick = 1.0
		gun.flash = 0.06
		gun.update()

	func ouch() -> void:
		hurt_t = 0.35

	func cheer() -> void:
		cheer_t = 0.5

	func _process(delta: float) -> void:
		_t += delta
		if ghost_t > 0.0:
			ghost_t -= delta
			sprite.visible = fmod(_t, 0.14) < 0.07 or ghost_t <= 0.0
		elif not sprite.visible:
			sprite.visible = true
		scale = Vector2.ONE * size_k
		aim = lerp_angle(aim, aim_to, min(1.0, delta * 20.0))
		kick = max(0.0, kick - delta * 9.0)
		hurt_t -= delta
		cheer_t -= delta
		_land_t -= delta
		# the hop
		var lift := 0.0
		var hk := 0.0
		if air >= 0.0:
			air += delta
			hk = clamp(air / HOP_TIME, 0.0, 1.0)
			lift = sin(hk * PI) * 15.0
			if air >= HOP_TIME:
				air = -1.0
				hop_cd = HOP_CD
				_land_t = 0.12
				emit_signal("landed")
		elif hop_cd > 0.0:
			hop_cd -= delta
		elif cheer_t > 0.0:
			lift = abs(sin(cheer_t * TAU * 2.0)) * 5.0
		var on_floor: bool = air < 0.0
		var going: bool = walking and not frozen
		# which drawing
		var f := 24
		if hurt_t > 0.0:
			f = 29
		elif not on_floor:
			f = 26
		elif _land_t > 0.0:
			f = 27
		elif cheer_t > 0.0:
			f = 26 if lift > 2.0 else 27
		elif going:
			f = 30 + int(_t * 9.0) % 2
		elif fmod(_t, 3.1) < 0.12:
			f = 25
		elif reload_k >= 0.0:
			f = 28
		sprite.frame = f
		# bob, lean, squash
		var bob: float = abs(sin(_t * 14.0)) * 2.0 if going and on_floor else 0.0
		_lean = lerp(_lean, move.x * 0.16 if going else 0.0, min(1.0, delta * 12.0))
		var facing: float = -1.0 if cos(aim) < 0.0 else 1.0
		sprite.flip_h = facing < 0.0
		sprite.position = Vector2(-cos(aim) * kick * 1.5, -5.0 - lift - bob)
		sprite.rotation = _lean if on_floor else hk * TAU * facing
		var sx := 1.0
		var sy := 1.0
		if _land_t > 0.0:
			sx = 1.25
			sy = 0.75
		elif not on_floor:
			sx = 0.9
			sy = 1.1
		elif not going:
			sy = 1.0 + 0.03 * sin(_t * 3.0)
		sprite.scale = Vector2(sx, sy)
		sprite.offset = Vector2.ZERO
		shadow.scale = Vector2.ONE * (1.0 - lift / 30.0)
		# the blaster
		gun.visible = armed and sprite.visible
		var a: float = aim
		if not on_floor:
			a = -PI / 2.0 + 0.5 * facing                   # held up out of the way
		elif reload_k >= 0.0:
			a += TAU * facing * (1.0 - pow(1.0 - reload_k, 2.0))   # a twirl
		elif going and gun.flash <= 0.0 and kick <= 0.0:
			a += sin(_t * 14.0) * 0.06
		a -= kick * 0.35 * facing
		var av := Vector2.RIGHT.rotated(aim)
		gun.position = Vector2(av.x * (5.0 - kick * 3.0), -4.0 - lift - bob * 0.5 + av.y * 4.0)
		gun.rotation = a
		gun.scale = Vector2(1, -1 if cos(a) < 0.0 else 1)
		gun.z_index = -1 if sin(aim) < -0.5 and on_floor else 0
		# footsteps
		if going and on_floor:
			_step_t -= delta
			if _step_t <= 0.0:
				_step_t = 0.2
				emit_signal("stepped")
		update()

	func _draw() -> void:
		if not show_ammo or not armed:
			return
		var y := 9.0
		if reload_k >= 0.0:
			# the reload bar, with a marker sliding along it
			draw_rect(Rect2(-10, y - 1, 20, 5), Color.white)
			draw_rect(Rect2(-9, y, 18, 3), INK)
			draw_rect(Rect2(-8, y + 1, round(16.0 * reload_k), 1), Color("ffc93c"))
			return
		var n: int = int(min(max_ammo, 12))
		var w: float = n * 3.0 - 1.0
		draw_rect(Rect2(-w / 2.0 - 1, y, w + 2, 4), Color(INK.r, INK.g, INK.b, 0.55))
		for i in n:
			var full: bool = i < int(ceil(float(ammo) * n / max(1, max_ammo)))
			draw_rect(Rect2(-w / 2.0 + i * 3.0, y + 1, 2, 2), Color("ffd23c") if full else Color(1, 1, 1, 0.18))
