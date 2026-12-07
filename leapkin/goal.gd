extends Node
# Counts the day's side quest, which today's leaderboard ranks (the all-time
# board ranks gems). One quest per twist, named in reddit/leapkin/src/shared/days.ts.
# Nothing counts until the first gem (hazards only start then), and each gem
# raises how far the quest can go (config goalCap, the same cap the server
# applies). At the cap the counter stops and says GRAB A GEM!, so stalling at
# low danger to farm a quest doesn't pay.
#
#   moon     STARS CAUGHT   hop through the stars floating over the desk
#   bighops  HOP-OVERS      hazards you were in the air over (each one once)
#   gemrain  SKY CATCHES    be under a gem as it lands (level.gd drops it in)
#   magnet   SECONDS STILL  time standing still on the floor (tenths)
#   zippy    METERS ZIPPED  distance run on the floor (8 px = 1 m)
#   ice      METERS GLIDED  distance slid with the stick let go
#   windy    LEAVES CAUGHT  leaves the wind blows across the desk
#   tiny     NEAR MISSES    hazards that came close and left without a hit
#   paint    FLOOR PAINTED  share of the floor painted (tenths of a percent)
#   boing    RICOCHETS      a wall bounce off a different wall than the last

const Juice := preload("res://leapkin/juice.gd")
const STAR_TEX := preload("res://leapkin/art/fx/star.png")
const POP_FONT := preload("res://leapkin/font/leapkin_10.tres")

const PX_PER_M := 8.0
const SKY_CATCH_MS := 220
const STILL_SPEED := 8.0
const GLIDE_SPEED := 6.0
const HOPOVER_R := 6.0
const NEAR_R := 20.0               # before Tiny Day's 0.7 scale (14 px)
const RICOCHET_GAP := 70.0         # px between counted bounces (no corner farming)
const STAR_R := 9.0
const STAR_HOP := 4.0              # how high you must be to catch a star
const STAR_LIFE := 7.0
const LEAF_R := 9.0
const LEAF_EVERY := 2.2
const CELL := 4.0
const BRUSH_START := 200.0
const BRUSH_PER_GEM := 140.0
const BRUSH_MAX := 320.0
const PINK := Color("d93f7a")
const BLUE := Color("3b6fd9")

var id := ""
var value := 0
var level = null
var player = null
var word := ""

var _t := 0.0
var _acc := 0.0                    # still seconds / metres, before rounding
var _last_pos = null
var _milestone := 0
var _near: Area2D = null
var _hop_seen := {}
var _counted := {}
var _last_wall := ""
var _last_bump := Vector2.ZERO
var _items = null                  # Items layer (stars, leaves)
var _next_item := 1.0
var _rng: RandomNumberGenerator = null
var _cap_base := 1e9
var _cap_per := 0.0
var _cap_max := 1e9
var _full_t := -10.0

# Paint Day
var brush := 0.0
var _cells := {}
var _cols := 1
var _rows := 1
var _layer = null


func setup(twist_id: String, lvl, p) -> void:
	id = twist_id
	level = lvl
	player = p
	word = str(Leapkin.config.get("goalWord", ""))
	var lim = Leapkin.config.get("goalCap", null)
	if typeof(lim) == TYPE_DICTIONARY:
		_cap_base = float(lim.get("base", 1e9))
		_cap_per = float(lim.get("perGem", 0.0))
		_cap_max = float(lim.get("max", 1e9))
	if not is_instance_valid(player):
		return
	player.connect("landed", self, "_on_landed")
	player.connect("bumped", self, "_on_bumped")
	if id == "bighops" or id == "tiny":
		# a ring around the hurtbox that sees hazards without being hurt by them
		_near = Area2D.new()
		_near.monitorable = false
		_near.collision_layer = 0
		_near.collision_mask = player.get_node("Hurtbox").collision_mask
		_near.position = Vector2(0, -2)
		var cs := CollisionShape2D.new()
		var c := CircleShape2D.new()
		c.radius = NEAR_R if id == "tiny" else HOPOVER_R
		cs.shape = c
		_near.add_child(cs)
		player.add_child(_near)
		if id == "tiny":
			_near.connect("area_exited", self, "_on_near_exited")
	if id == "moon" or id == "windy":
		_rng = Leapkin.stream("Stars" if id == "moon" else "Leaves")
		_items = Items.new()
		_items.kind = id
		level.add_child(_items)
	if id == "paint":
		var a: Vector2 = Leapkin.ARENA
		_cols = int(ceil(a.x * 2.0 / CELL))
		_rows = int(ceil(a.y * 2.0 / CELL))
		brush = BRUSH_START
		_layer = PaintCells.new()
		_layer.col = Leapkin.PAINT.get(Leapkin.character, Color("ffc93c"))
		_layer.origin = -a
		_layer.cell = CELL
		level.add_child(_layer)


# Quests start with the first gem, like the hazards.
func live() -> bool:
	return level != null and level._hazards_started


# The most the quest can be right now; each gem raises it.
func cap() -> int:
	return int(min(_cap_max, _cap_base + _cap_per * max(0, level._score)))


# At the cap: say so now and then, pointing at the next gem.
func _full() -> void:
	if _t - _full_t < 2.5:
		return
	_full_t = _t
	_pop("GRAB A GEM!", BLUE)


# A counted quest moved on by `n`. False (and a nudge) when it's at the cap.
func _add(n: int, text: String) -> bool:
	var room := cap() - value
	if room <= 0:
		_full()
		return false
	value += int(min(n, room))
	_pop(text)
	_changed(true)
	return true


func _process(delta: float) -> void:
	_t += delta
	if not is_instance_valid(player) or player.dead or player.idle:
		return
	var feet: Vector2 = player.position
	var grounded: bool = not player.jumping
	match id:
		"bighops":
			if player.jumping:
				for a in _near.get_overlapping_areas():
					_hop_seen[a.get_instance_id()] = true
		"magnet":
			if live() and grounded and player.move_input_now == Vector2.ZERO and player.velocity.length() < STILL_SPEED:
				_acc = min(_acc + delta, cap() / 10.0)
				if _acc >= cap() / 10.0:
					_full()
				_set_value(int(_acc * 10.0 + 0.001), 50, "%dS STILL!", 10.0)
		"zippy", "ice":
			var moved := 0.0
			if _last_pos != null and grounded:
				moved = feet.distance_to(_last_pos)
			_last_pos = feet if grounded else null
			var counts := live() and moved > 0.0 and moved < 20.0
			if id == "ice":
				counts = counts and player.move_input_now == Vector2.ZERO and player.velocity.length() > GLIDE_SPEED
			if counts:
				_acc = min(_acc + moved / PX_PER_M, float(cap()))
				if _acc >= cap():
					_full()
				if id == "zippy":
					_set_value(int(_acc), 50, "%dM ZOOM!", 1.0)
				else:
					_set_value(int(_acc), 10, "%dM GLIDE!", 1.0)
		"moon", "windy":
			_run_items(delta)
		"paint":
			if grounded:
				if brush > 0.0 and live() and value >= cap():
					if _last_pos != null and feet != _last_pos:
						_full()
				elif _last_pos != null and brush > 0.0:
					var d: float = feet.distance_to(_last_pos)
					if d > 0.0:
						brush = max(0.0, brush - d)
						_paint_at(feet, 3.0 * player.scale.x)
				_last_pos = feet
			else:
				_last_pos = null


# A continuous quest moved on: show it, and pop a word every `step` units.
func _set_value(v: int, step: int, fmt: String, per_unit: float) -> void:
	if v == value:
		return
	value = v
	_changed(false)
	var whole := int(v / per_unit)
	var m := int(whole / step)
	if m > _milestone:
		_milestone = m
		_pop(fmt % (m * step))
		Juice.buzz(12)


func _on_landed() -> void:
	if id == "bighops" and not _hop_seen.empty():
		var n := 0
		for k in _hop_seen.keys():
			if not _counted.has(k):
				_counted[k] = true
				n += 1
		_hop_seen.clear()
		if n > 0 and live():
			_add(n, word if n == 1 else "%s x%d" % [word, n])
	if id == "paint" and brush > 0.0 and not (live() and value >= cap()):
		brush = max(0.0, brush - 12.0)
		_paint_at(player.position, 6.0 * player.scale.x)


func _on_bumped(at, normal) -> void:
	if id != "boing" or not live():
		return
	var wall := "%d,%d" % [int(round(normal.x)), int(round(normal.y))]
	if _last_wall != "" and wall != _last_wall and at.distance_to(_last_bump) >= RICOCHET_GAP:
		_add(1, word)
	_last_wall = wall
	_last_bump = at


func _on_near_exited(area) -> void:
	if not live() or not is_instance_valid(player) or player.dead:
		return
	var k: int = area.get_instance_id()
	if _counted.has(k):
		return
	_counted[k] = true
	_add(1, word)


# Called by the level each time a gem is grabbed.
func on_gem() -> void:
	if not is_instance_valid(player):
		return
	match id:
		"gemrain":
			var orb = player.last_pickup
			if is_instance_valid(orb) and orb.has_meta("landed_ms") \
					and OS.get_ticks_msec() - int(orb.get_meta("landed_ms")) <= SKY_CATCH_MS:
				_add(1, word)
		"paint":
			brush = min(BRUSH_MAX, brush + BRUSH_PER_GEM)
			_pop(word)


# ------------------------------------------------------- stars and leaves

func _run_items(delta: float) -> void:
	if not live():
		return
	var a: Vector2 = Leapkin.ARENA
	if id == "moon":
		# one star at a time, floating over a spot you have to hop through
		if _items.list.empty():
			_next_item -= delta
			if _next_item <= 0.0:
				_items.list.append({"p": _star_spot(), "t": 0.0, "life": STAR_LIFE})
		for s in _items.list:
			s["t"] += delta
			if player.jumping and player.hop_height() >= STAR_HOP and player.position.distance_to(s["p"]) <= STAR_R:
				if _catch(s["p"] + Vector2(0, -12)):
					s["caught"] = true
			elif s["t"] >= s["life"]:
				s["caught"] = true
				_next_item = 0.6
	else:
		_next_item -= delta
		if _next_item <= 0.0:
			_next_item = LEAF_EVERY
			var dir: Vector2 = player.wind_vec.normalized() if player.wind_vec != Vector2.ZERO else Vector2.RIGHT
			# a random spot on the floor, traced back upwind to just off the edge
			var across := Vector2(_rng.randf_range(-a.x + 8, a.x - 8), _rng.randf_range(-a.y + 8, a.y - 8))
			var back := INF
			if abs(dir.x) > 0.01:
				back = min(back, ((across.x + a.x) if dir.x > 0 else (a.x - across.x)) / abs(dir.x))
			if abs(dir.y) > 0.01:
				back = min(back, ((across.y + a.y) if dir.y > 0 else (a.y - across.y)) / abs(dir.y))
			var start: Vector2 = across - dir * (back + 10.0)
			_items.list.append({"p": start, "v": dir * 48.0, "t": 0.0, "w": _rng.randf() * TAU,
				"col": [Color("6ab04c"), Color("f0932b"), Color("eb4d4b")][_rng.randi() % 3]})
		var wind_dir: Vector2 = player.wind_vec.normalized()
		for l in _items.list:
			l["t"] += delta
			l["v"] = l["v"].linear_interpolate(wind_dir * 48.0, min(1.0, 0.6 * delta))
			var side: Vector2 = l["v"].normalized().tangent() * sin(l["t"] * 3.0 + l["w"]) * 14.0
			l["p"] += (l["v"] + side) * delta
			if player.position.distance_to(l["p"]) <= LEAF_R and _catch(l["p"]):
				l["caught"] = true
			elif l["t"] > 12.0 or ((abs(l["p"].x) > a.x + 24 or abs(l["p"].y) > a.y + 24) and l["p"].dot(l["v"]) > 0):
				l["caught"] = true
	var keep := []
	for it in _items.list:
		if not it.get("caught", false):
			keep.append(it)
	_items.list = keep
	_items.update()


func _star_spot() -> Vector2:
	var a: Vector2 = Leapkin.ARENA
	var best := Vector2.ZERO
	for i in 6:
		best = Vector2(_rng.randf_range(-a.x + 14, a.x - 14), _rng.randf_range(-a.y + 18, a.y - 14))
		if best.distance_to(player.position) >= 40.0:
			break
	return best


# A star or leaf reached. False at the cap: it stays put for later.
func _catch(at: Vector2) -> bool:
	if not _add(1, word):
		return false
	_next_item = 0.8 if id == "moon" else _next_item
	if level and level.juice:
		level.juice.sparkle(at, Color("fff09a") if id == "moon" else Color("7ef0b0"))
	return true


func _paint_at(p: Vector2, r: float) -> void:
	var a: Vector2 = Leapkin.ARENA
	var x0 := int(floor((p.x - r + a.x) / CELL))
	var x1 := int(floor((p.x + r + a.x) / CELL))
	var y0 := int(floor((p.y - r + a.y) / CELL))
	var y1 := int(floor((p.y + r + a.y) / CELL))
	var added := false
	for cy in range(max(y0, 0), min(y1, _rows - 1) + 1):
		for cx in range(max(x0, 0), min(x1, _cols - 1) + 1):
			var key: int = cx + cy * _cols
			if _cells.has(key):
				continue
			var centre := Vector2((cx + 0.5) * CELL - a.x, (cy + 0.5) * CELL - a.y)
			if centre.distance_to(p) > r + CELL * 0.5:
				continue
			_cells[key] = true
			_layer.add(cx, cy)
			added = true
	if added:
		var v := int(min(_cells.size() * 1000 / (_cols * _rows), cap()))
		if v != value:
			value = v
			_changed(false)


func _pop(text: String, col := PINK) -> void:
	if text == "" or not level or not level.juice or not is_instance_valid(player):
		return
	var pop = Juice.Pop.new()
	pop.text = text
	pop.col = col
	# keep the word on screen when you're up against a wall
	var half: float = POP_FONT.get_string_size(text).x / 2.0 + 2.0
	var edge: float = Leapkin.ARENA.x + 6.0 - half
	pop.position = player.position + Vector2(0, -24)
	pop.position.x = clamp(pop.position.x, -edge, edge) if edge > 0.0 else 0.0
	level.juice.add_child(pop)


func _changed(big: bool) -> void:
	if level and level.stage:
		level.stage.set_goal(display(), big)
	if big:
		Juice.buzz(18)


# The quest as the HUD shows it: "4", "12.3" (seconds still) or "23.4%".
func display() -> String:
	if id == "paint":
		return "%.1f%%" % (value / 10.0)
	if id == "magnet":
		return "%.1f" % (value / 10.0)
	return str(value)


# Moon Hop's stars and Windy Day's leaves.
class Items:
	extends Node2D
	const STAR := preload("res://leapkin/art/fx/star.png")
	const INK := Color(0.164706, 0.113725, 0.054902)
	var kind := ""
	var list := []

	func _init() -> void:
		z_as_relative = false
		z_index = 6

	func _draw() -> void:
		for it in list:
			var p: Vector2 = it["p"]
			if kind == "moon":
				var fade: float = it["life"] - it["t"]
				if fade < 1.2 and int(fade * 10.0) % 2 == 0:
					continue
				var bob := round(sin(it["t"] * 3.0) * 1.5)
				# shadow on the floor shows where to hop
				draw_circle(p + Vector2(0, 2), 4.0, Color(0.16, 0.11, 0.05, 0.22))
				var s: Vector2 = STAR.get_size()
				draw_texture(STAR, (p + Vector2(0, -13 + bob) - s / 2.0).round())
			else:
				var ang: float = sin(it["t"] * 4.0 + it["w"]) * 0.9 + it["w"]
				draw_set_transform(p.round(), ang, Vector2.ONE)
				var col: Color = it["col"]
				var leaf := PoolVector2Array([Vector2(-6, 0), Vector2(-1.5, -4), Vector2(6, 0), Vector2(-1.5, 4)])
				var rim := PoolVector2Array([Vector2(-7.5, 0), Vector2(-1.5, -5.5), Vector2(7.5, 0), Vector2(-1.5, 5.5)])
				draw_colored_polygon(rim, Color.white)
				draw_colored_polygon(leaf, col)
				draw_line(Vector2(-4, 0), Vector2(3, 0), col.darkened(0.35), 1.0)
				draw_set_transform(Vector2.ZERO, 0.0, Vector2.ONE)


# Paint Day's floor: every painted cell, kept for the whole run.
class PaintCells:
	extends Node2D
	var col := Color.white
	var origin := Vector2.ZERO
	var cell := 4.0
	var _cells := []

	func _init() -> void:
		z_as_relative = false
		z_index = -28

	func add(cx: int, cy: int) -> void:
		_cells.append(Vector2(cx, cy))
		update()

	func _draw() -> void:
		var c := Color(col.r, col.g, col.b, 0.55)
		for v in _cells:
			draw_rect(Rect2(origin + v * cell, Vector2(cell, cell)), c)
