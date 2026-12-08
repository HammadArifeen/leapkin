extends Node2D
# Ambient life around a Leapkin floor: slow, small, quiet things that make the
# desk feel lived in without ever reading as a pickup, a shot or an enemy.
#
#   var amb := preload("res://leapkin/ambient.gd").new()
#   stage.add_child(amb)
#   amb.setup(map_id, dark)      # dark = a drift track (dark floor)
#
# Everything is drawn with a handful of 1 px primitives (30 a frame at most),
# keeps to alpha 0.35 or less on the floor, and uses its own random numbers so
# a seeded run plays out the same with or without it. It pauses with the tree.

const ARENA := Vector2(80, 104)                # floor half extents (Leapkin.ARENA)
const WIN := Rect2(-96, -120, 192, 240)        # the visible window (Leapkin.WIN)
const MARGIN := Vector2(88, 112)               # middle of the strip between floor and window edge
const STEP := 0.05                             # redraw 20 times a second
const MAX_MOTES := 8
const MAX_GLINTS := 3
const MAX_ANTS := 2

const INK := Color(0.165, 0.114, 0.055)
const DUST_LIGHT := Color(0.42, 0.33, 0.22)    # dust over a pale desk
const DUST_DARK := Color(1.0, 1.0, 1.0)        # dust over a dark track

# Per map: only the keys that differ from the defaults in _config().
#   motes     how many dust motes drift down the window (0..MAX_MOTES)
#   mote      their colour (alpha comes from mote_a)
#   ants      how many ants walk the margin round the floor (0..MAX_ANTS)
#   shaving   a pencil shaving in the side margin that rolls now and then
#   plane     a paper plane that crosses the top or bottom margin once in a while
#   glints    how many pinprick sparkles fade in and out on the floor (0..MAX_GLINTS)
#   glint     their colour
#   twinkles  fixed floor spots (world coordinates) that twinkle one at a time
#   leds      Rect2s on the floor that blink like a status light
#   spin      a faint sheen that turns slowly round the middle (the record)
const CONFIG := {
	# hop desks
	"mat": {"motes": 4, "shaving": true},
	"notebook": {"motes": 4, "ants": 1, "plane": true},
	"cork": {"motes": 6, "ants": 1},
	"graph": {"motes": 3, "shaving": true, "plane": true},
	"kraft": {"motes": 6, "ants": 1},
	"desk": {"motes": 5, "shaving": true, "ants": 1},
	"chalk": {"motes": 8, "mote": Color(1.0, 1.0, 1.0), "plane": true},
	"blueprint": {"motes": 3, "mote": Color(1.0, 1.0, 1.0), "shaving": true, "plane": true},
	"sketch": {"motes": 5, "shaving": true},
	"picnic": {"motes": 2, "ants": 2},
	"treasure": {"motes": 6, "ants": 1, "plane": true},
	"music": {"motes": 4, "shaving": true, "plane": true},
	"boardgame": {"motes": 4, "ants": 1, "plane": true},
	"comic": {"motes": 4, "shaving": true, "plane": true},
	"jigsaw": {"motes": 5, "ants": 1},
	"calendar": {"motes": 4, "shaving": true},
	"postcard": {"motes": 4, "plane": true},
	# drift tracks
	"nightmat": {"motes": 5, "shaving": true},
	"slate": {"motes": 8, "ants": 1},
	"mousepad": {"motes": 5, "glints": 2, "glint": Color(0.75, 0.65, 1.0)},
	"griptape": {"motes": 3, "glints": 3, "ants": 1},
	"vinyl": {"motes": 5, "spin": true},
	"denim": {"motes": 7, "ants": 1},
	"starmap": {
		"motes": 0, "glints": 2, "glint": Color(0.75, 0.82, 1.0), "plane": true,
		"twinkles": [
			Vector2(-40, -64), Vector2(-24, -74), Vector2(-8, -68), Vector2(-12, -50), Vector2(-32, -48),
			Vector2(20, 16), Vector2(36, 4), Vector2(54, 12), Vector2(46, 34),
			Vector2(-56, 46), Vector2(-40, 64), Vector2(-50, 82),
		],
	},
	"circuit": {
		"motes": 3, "glints": 1, "glint": Color(0.5, 1.0, 0.75),
		"leds": [Rect2(62, -82, 4, 4)],
	},
	"arcade": {"motes": 4, "glints": 3, "glint": Color(0.55, 0.85, 1.0)},
	"playmat": {"motes": 4, "ants": 1, "plane": true},
}

var map_id := ""
var dark := false

var _cfg := {}
var _rng := RandomNumberGenerator.new()
var _acc := 0.0
var _time := 0.0
var _set := false

var _motes := []          # each [pos: Vector2, vel: Vector2, phase: float, alpha: float]
var _ants := []           # each [dist: float, dir: float, wait: float, speed: float]
var _glints := []         # each [pos: Vector2, age: float, life: float]
var _shave_pos := Vector2.ZERO
var _shave_goal := 0.0
var _shave_wait := 0.0
var _shave_angle := 0.0
var _plane_wait := 0.0
var _plane_on := false
var _plane_pos := Vector2.ZERO
var _plane_dir := 1.0
var _twinkle_at := -1
var _twinkle_age := 0.0
var _twinkle_wait := 0.0


func _init() -> void:
	z_as_relative = false
	z_index = -28           # over the floor (-30) and the decor stickers (-29), under everything that plays


func _ready() -> void:
	if not _set:
		setup("", false)


func setup(id: String, is_dark: bool) -> void:
	map_id = id
	dark = is_dark
	_set = true
	_rng.randomize()
	_cfg = _config(id, is_dark)
	_time = 0.0
	_acc = 0.0

	_motes.clear()
	var motes: int = int(min(int(_cfg["motes"]), MAX_MOTES))
	for _i in range(motes):
		_motes.append(_new_mote(true))

	_ants.clear()
	var ants: int = int(min(int(_cfg["ants"]), MAX_ANTS))
	for _i in range(ants):
		var dir := 1.0 if _rng.randf() < 0.5 else -1.0
		_ants.append([_rng.randf_range(0.0, 800.0), dir, _rng.randf_range(0.0, 3.0), _rng.randf_range(5.0, 8.0)])

	_glints.clear()
	var glints: int = int(min(int(_cfg["glints"]), MAX_GLINTS))
	for _i in range(glints):
		_glints.append(_new_glint(true))

	var side := -1.0 if _rng.randf() < 0.5 else 1.0
	_shave_pos = Vector2(side * MARGIN.x, _rng.randf_range(-80.0, 80.0))
	_shave_goal = _shave_pos.y
	_shave_wait = _rng.randf_range(4.0, 9.0)
	_shave_angle = _rng.randf_range(0.0, TAU)

	_plane_on = false
	_plane_wait = _rng.randf_range(8.0, 20.0)

	_twinkle_at = -1
	_twinkle_wait = _rng.randf_range(0.5, 2.0)

	set_process(true)
	update()


static func _config(id: String, is_dark: bool) -> Dictionary:
	var cfg := {
		"motes": 5, "mote": DUST_DARK if is_dark else DUST_LIGHT, "mote_a": 0.24 if is_dark else 0.2,
		"ants": 0, "shaving": false, "plane": false,
		"glints": 0, "glint": Color(1.0, 1.0, 1.0),
		"twinkles": [], "leds": [], "spin": false,
	}
	if CONFIG.has(id):
		var own: Dictionary = CONFIG[id]
		for key in own:
			cfg[key] = own[key]
	return cfg


# ------------------------------------------------------------------ step

func _process(delta: float) -> void:
	_acc += delta
	if _acc < STEP:
		return
	var dt: float = min(_acc, 0.25)
	_acc = 0.0
	_time += dt
	_step_motes(dt)
	_step_ants(dt)
	_step_glints(dt)
	if bool(_cfg["shaving"]):
		_step_shaving(dt)
	if bool(_cfg["plane"]):
		_step_plane(dt)
	_step_twinkle(dt)
	update()


func _new_mote(anywhere: bool) -> Array:
	var x := _rng.randf_range(WIN.position.x, WIN.end.x)
	var y := _rng.randf_range(WIN.position.y, WIN.end.y) if anywhere else WIN.position.y
	var vel := Vector2(_rng.randf_range(-2.0, 2.0), _rng.randf_range(1.5, 4.5))
	var top: float = float(_cfg["mote_a"])
	return [Vector2(x, y), vel, _rng.randf_range(0.0, TAU), _rng.randf_range(top * 0.5, top)]


func _step_motes(dt: float) -> void:
	for i in range(_motes.size()):
		var m: Array = _motes[i]
		var pos: Vector2 = m[0]
		var vel: Vector2 = m[1]
		var phase: float = m[2]
		pos += vel * dt
		pos.x += sin(_time * 0.7 + phase) * 3.0 * dt
		if pos.y > WIN.end.y or pos.x < WIN.position.x - 2.0 or pos.x > WIN.end.x + 2.0:
			_motes[i] = _new_mote(false)
		else:
			m[0] = pos


func _step_ants(dt: float) -> void:
	for ant in _ants:
		var wait: float = ant[2]
		if wait > 0.0:
			ant[2] = wait - dt
			continue
		var dist: float = ant[0]
		var dir: float = ant[1]
		var speed: float = ant[3]
		ant[0] = dist + dir * speed * dt
		# now and then it stops to think, and sometimes turns round
		if _rng.randf() < dt * 0.12:
			ant[2] = _rng.randf_range(0.6, 2.4)
			if _rng.randf() < 0.3:
				ant[1] = -dir


func _new_glint(staggered: bool) -> Array:
	var pos := Vector2(
		floor(_rng.randf_range(-ARENA.x + 4.0, ARENA.x - 4.0)),
		floor(_rng.randf_range(-ARENA.y + 4.0, ARENA.y - 4.0)))
	var life := _rng.randf_range(1.2, 2.4)
	var age := -_rng.randf_range(0.5, 5.0) if staggered else -_rng.randf_range(0.8, 3.0)
	return [pos, age, life]


func _step_glints(dt: float) -> void:
	for i in range(_glints.size()):
		var g: Array = _glints[i]
		var age: float = g[1]
		var life: float = g[2]
		age += dt
		if age >= life:
			_glints[i] = _new_glint(false)
		else:
			g[1] = age


func _step_shaving(dt: float) -> void:
	var gap: float = _shave_goal - _shave_pos.y
	if abs(gap) > 0.5:
		var move: float = sign(gap) * min(abs(gap), 14.0 * dt)
		_shave_pos.y += move
		_shave_angle += move / 3.0       # it rolls: arc length over its radius
		return
	_shave_wait -= dt
	if _shave_wait <= 0.0:
		_shave_wait = _rng.randf_range(7.0, 14.0)
		var hop := _rng.randf_range(8.0, 20.0)
		if _rng.randf() < 0.5:
			hop = -hop
		_shave_goal = clamp(_shave_pos.y + hop, -94.0, 94.0)


func _step_plane(dt: float) -> void:
	if _plane_on:
		_plane_pos.x += _plane_dir * 34.0 * dt
		if abs(_plane_pos.x) > WIN.end.x + 14.0:
			_plane_on = false
			_plane_wait = _rng.randf_range(24.0, 48.0)
		return
	_plane_wait -= dt
	if _plane_wait <= 0.0:
		_plane_on = true
		_plane_dir = 1.0 if _rng.randf() < 0.5 else -1.0
		var row := -MARGIN.y if _rng.randf() < 0.5 else MARGIN.y
		_plane_pos = Vector2(-_plane_dir * (WIN.end.x + 12.0), row)


func _step_twinkle(dt: float) -> void:
	var spots: Array = _cfg["twinkles"]
	if spots.empty():
		return
	if _twinkle_at >= 0:
		_twinkle_age += dt
		if _twinkle_age >= 1.4:
			_twinkle_at = -1
			_twinkle_wait = _rng.randf_range(0.4, 2.2)
		return
	_twinkle_wait -= dt
	if _twinkle_wait <= 0.0:
		_twinkle_at = _rng.randi_range(0, spots.size() - 1)
		_twinkle_age = 0.0


# ------------------------------------------------------------------ draw

func _draw() -> void:
	# the record's sheen: two short arcs of light turning slowly (2)
	if bool(_cfg["spin"]):
		var a := _time * 0.35
		draw_arc(Vector2.ZERO, 40.0, a, a + 0.5, 8, Color(1.0, 1.0, 1.0, 0.08), 1.0)
		draw_arc(Vector2.ZERO, 66.0, a + PI, a + PI + 0.4, 8, Color(1.0, 1.0, 1.0, 0.06), 1.0)

	# status lights: a dim glow that double-blinks every couple of seconds (2 each)
	var leds: Array = _cfg["leds"]
	if not leds.empty():
		var beat := fposmod(_time, 2.2)
		var on := beat < 0.14 or (beat > 0.3 and beat < 0.44)
		for led in leds:
			var r: Rect2 = led
			draw_rect(r, Color(0.45, 1.0, 0.75, 0.35 if on else 0.1), true)
			if on:
				draw_rect(r.grow(1.0), Color(0.45, 1.0, 0.75, 0.1), true)

	# pinprick sparkles on the floor (up to 2 each)
	var glint_col: Color = _cfg["glint"]
	for g in _glints:
		var age: float = g[1]
		if age < 0.0:
			continue
		var k := sin(PI * age / float(g[2]))
		var gp: Vector2 = g[0]
		draw_rect(Rect2(gp, Vector2.ONE), Color(glint_col.r, glint_col.g, glint_col.b, 0.3 * k), true)
		if k > 0.8:
			draw_rect(Rect2(gp + Vector2(-1, 0), Vector2(3, 1)), Color(glint_col.r, glint_col.g, glint_col.b, 0.12), true)

	# one printed star twinkling at a time (2)
	if _twinkle_at >= 0:
		var spots: Array = _cfg["twinkles"]
		var tp: Vector2 = spots[_twinkle_at]
		var tk := sin(PI * _twinkle_age / 1.4) * 0.35
		draw_rect(Rect2(tp + Vector2(-2, 0), Vector2(5, 1)), Color(1.0, 1.0, 1.0, tk), true)
		draw_rect(Rect2(tp + Vector2(0, -2), Vector2(1, 5)), Color(1.0, 1.0, 1.0, tk), true)

	# dust motes (1 each)
	var mote_col: Color = _cfg["mote"]
	for m in _motes:
		var mp: Vector2 = m[0]
		draw_rect(Rect2(mp.floor(), Vector2.ONE), Color(mote_col.r, mote_col.g, mote_col.b, float(m[3])), true)

	# the pencil shaving, a curl of wood in the side margin (2)
	if bool(_cfg["shaving"]):
		var sp := _shave_pos.floor() + Vector2(0.5, 0.5)
		draw_arc(sp, 3.0, _shave_angle, _shave_angle + 4.6, 7, Color(0.79, 0.56, 0.32, 0.9), 1.0)
		draw_arc(sp, 1.5, _shave_angle + 1.2, _shave_angle + 4.4, 5, Color(0.95, 0.85, 0.66, 0.9), 1.0)

	# ants on the margin (3 each): a body and two pairs of legs that swap as it walks
	for ant in _ants:
		var edge := _edge_point(float(ant[0]))
		var ap: Vector2 = edge[0]
		var heading: Vector2 = edge[1] * float(ant[1])
		var across := Vector2(-heading.y, heading.x)
		ap = ap.floor()
		var walking: bool = float(ant[2]) <= 0.0
		var gait := 1.0 if (walking and int(float(ant[0]) * 0.5) % 2 == 0) else 0.0
		_dot_run(ap - heading * 2.0, heading, 4, Color(INK.r, INK.g, INK.b, 0.8))
		_dot_run(ap - heading * gait + across, heading * 2.0, 1, Color(INK.r, INK.g, INK.b, 0.5))
		_dot_run(ap - heading * (1.0 - gait) - across, heading * 2.0, 1, Color(INK.r, INK.g, INK.b, 0.5))

	# the paper plane, crossing the top or bottom margin (4)
	if _plane_on:
		var pp := _plane_pos + Vector2(0, sin(_time * 1.7) * 2.0)
		pp = pp.floor() + Vector2(0.5, 0.5)
		var f := _plane_dir
		var nose := pp + Vector2(6.0 * f, 0)
		var top := pp + Vector2(-5.0 * f, -3)
		var keel := pp + Vector2(-3.0 * f, 0)
		var bottom := pp + Vector2(-5.0 * f, 3)
		draw_colored_polygon(PoolVector2Array([nose, top, keel, bottom]), Color(1.0, 1.0, 1.0, 0.85))
		draw_line(nose, top, Color(INK.r, INK.g, INK.b, 0.45), 1.0)
		draw_line(nose, bottom, Color(INK.r, INK.g, INK.b, 0.45), 1.0)
		draw_line(nose, keel, Color(INK.r, INK.g, INK.b, 0.3), 1.0)


# `count` pixels in a row from `from`, one rect.
func _dot_run(from: Vector2, step: Vector2, count: int, col: Color) -> void:
	var size := Vector2(1, 1) + Vector2(abs(step.x), abs(step.y)) * float(count - 1)
	var last := from + step * float(count - 1)
	var origin := Vector2(min(from.x, last.x), min(from.y, last.y))
	draw_rect(Rect2(origin, size), col, true)


# A point `dist` px along the rectangle that runs down the middle of the
# margin, and the way an ant walking it clockwise would face: [pos, heading].
func _edge_point(dist: float) -> Array:
	var w := MARGIN.x * 2.0
	var h := MARGIN.y * 2.0
	var d := fposmod(dist, 2.0 * (w + h))
	if d < w:
		return [Vector2(-MARGIN.x + d, -MARGIN.y), Vector2(1, 0)]
	d -= w
	if d < h:
		return [Vector2(MARGIN.x, -MARGIN.y + d), Vector2(0, 1)]
	d -= h
	if d < w:
		return [Vector2(MARGIN.x - d, MARGIN.y), Vector2(-1, 0)]
	d -= w
	return [Vector2(-MARGIN.x, MARGIN.y - d), Vector2(0, -1)]
