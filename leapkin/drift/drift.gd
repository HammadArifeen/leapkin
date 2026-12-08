extends Node2D
# Leapkin Drift: a top-down drift shooter on Leapkin's desk. The kart never stops. Hold left or right to drift it round;
# hold one way to charge a boost that fires when you let go. It shoots the
# nearest bug by itself. Bugs come in waves, faster, bigger and tougher as
# the clock runs, and tougher kinds join: skitters, armoured beetles and
# spitters that lob goo. Survive 3:00. Gifts give you a pick of two
# upgrades; the rare hearts heal.
# Today's drift board counts the bugs you squash.
#
# Same desk, HUD, layout, juice and bridge as the hop mode (level.gd). With
# no run requested it idles: a demo kart drifts about behind the start screen.

const Stage := preload("res://leapkin/stage.gd")
const Juice := preload("res://leapkin/juice.gd")
const Kart := preload("res://leapkin/drift/kart.gd")
const Things := preload("res://leapkin/drift/things.gd")
const Stats := preload("res://leapkin/drift/upgrades.gd")
const Cards := preload("res://leapkin/drift/cards.gd")
const DriftTouch := preload("res://leapkin/drift/drift_touch.gd")
const Bot := preload("res://leapkin/drift/drift_bot.gd")
const BUG_TEX := preload("res://leapkin/art/drift/bug.png")
const HEART_TEX := preload("res://leapkin/art/drift/heart.png")

const SFX := {
	"fire": preload("res://leapkin/drift/sfx/laserShoot2.wav"),
	"orb": preload("res://leapkin/drift/sfx/laserShoot.wav"),
	"boost": preload("res://leapkin/drift/sfx/explosion.wav"),
	"ready": preload("res://leapkin/drift/sfx/click.wav"),
	"hurt": preload("res://leapkin/drift/sfx/playerHurt.wav"),
	"squash": preload("res://leapkin/drift/sfx/hitHurt.wav"),
	"bump": preload("res://leapkin/drift/sfx/hitHurt.wav"),
	"heal": preload("res://leapkin/drift/sfx/heal_pickup.wav"),
	"heart": preload("res://leapkin/drift/sfx/heal_spawn.wav"),
	"wave": preload("res://leapkin/drift/sfx/blipSelect.wav"),
	"boom": preload("res://leapkin/drift/sfx/melee.wav"),
	"zap": preload("res://leapkin/drift/sfx/zap.wav"),
	"gift": preload("res://leapkin/drift/sfx/pickupCoin.wav"),
	"pick": preload("res://leapkin/drift/sfx/again.wav"),
	"death": preload("res://leapkin/drift/sfx/death.wav"),
	"screech": preload("res://leapkin/drift/sfx/screech.wav"),
	"spit": preload("res://leapkin/drift/sfx/laserShoot.wav"),
	"plink": preload("res://leapkin/drift/sfx/click.wav"),
}

# Numbers tuned for Leapkin's floor.
const GAME_TIME := 180.0
const VISION := 72.0          # auto-aim and zap reach
const BUG_SPEED := Vector2(30.0, 50.0)   # start -> 3:00
const BUG_R := 4.0
const BUG_PUSH := 2.2         # how hard bugs shove each other apart (swarms spread wide)
const BUG_SPACE := 22.0
const MAX_BUGS := 140         # past this, waves hold their drip (keeps phones smooth)
const NEIGHBOURS := 8         # a bug is shoved by at most this many others
const KART_HIT := 7.0         # bug to kart, centre to centre
const SPAWN_GAP := 38.0       # waves and pickups land at least this far from the kart
const WAVE_FIRST := 2.0
# Late waves outrun any build's firepower, so the count is down to how well
# you drive and pick, not to how many bugs there were.
# Crowded from the first wave, and twice as often by the end.
const WAVE_GAP := Vector2(2.8, 1.3)     # seconds between waves, start -> 3:00
const WAVE_SIZE := Vector2(7.0, 30.0)   # bugs per wave, start -> 3:00
const WAVE_R := 15.0
const GIFT_EVERY := 15.0
const GIFT_R := 14.0
const HEART_FIRST := 35.0
const HEART_EVERY := 40.0
const HEART_R := 10.0
const BOOM_R := 13.0
const MAX_HP := 5
const MILESTONE := 50
# The bug kinds: hit points, speed (x the swarm's), size, and when they
# start turning up. Every bug takes one more hit each HP_RAMP seconds.
const KINDS := {
	"mite": {"hp": 1, "speed": 1.0, "r": 4.0},
	"skitter": {"hp": 1, "speed": 1.9, "r": 4.0},
	"beetle": {"hp": 5, "speed": 0.6, "r": 6.5},
	"spitter": {"hp": 2, "speed": 0.8, "r": 5.0},
}
const KIND_COL := {"mite": Color("ff3b30"), "skitter": Color("ff9124"), "beetle": Color("8f6bff"), "spitter": Color("ff3bd0")}
# The first of each new kind gets a heads-up.
const KIND_NEWS := {
	"skitter": "SKITTERS: FAST!",
	"beetle": "BEETLES: ARMOURED!",
	"spitter": "SPITTERS: DODGE THE GOO!",
}
const HP_RAMP := 70.0
const SPIT_RANGE := 120.0     # spitters lob goo at a kart this close
const SPIT_KEEP := 55.0       # and try to hang back about this far
const SPIT_EVERY := Vector2(2.4, 1.3)   # seconds between globs, start -> 3:00
const GOO_SPEED := 100.0
const GOO_HIT := 7.0
const MAX_SPITTERS := 9

# what Game.level users read in the hop level
var _score := 0
var _hiscore_done := false

var stage
var juice
var touch
var kart
var stats
var skids
var cards = null
var bugs := []
var shots := []
var waves := []
var pickups := []
var goos := []
var _seen_kinds := {}
var hearts_row: Node2D

var _idle := false
var _running := false
var _time := 0.0
var _hp := MAX_HP
var _wave_t := WAVE_FIRST
var _gift_t := GIFT_EVERY
var _heart_t := HEART_FIRST
var _fire_cd := 0.0
var _zap_cd := 0.0
var _bump_cd := 0.0
var _screech_cd := 0.0
var _track := []
var _track_t := 0.0
var _shown_secs := -1
var _rolls: RandomNumberGenerator
var _places: RandomNumberGenerator
var _bot = null
var _picked := []
var _pos_mem := []
var _echo_t := -1.0          # test-only: report steering (debugEcho, practice)
var _base_ts := 1.0          # Engine.time_scale outside slow-mo (debugTimeScale changes it)
var _slow_until := 0         # OS ticks (real ms) when the current slow-mo ends
var _combo := 0              # squashes close together, for the "X8!" pop
var _combo_t := 0.0
var _combo_at := Vector2.ZERO
var _frame := 0
var _grid := {}              # live bugs by 22 px cell, rebuilt every physics frame
var _perf_t := -1.0          # test-only: report frame cost (debugPerf, practice)
var _perf_max := 0.0
var _god := false            # test-only: hits don't cost hearts (debugGod, practice)


func _ready() -> void:
	Game.level = self
	Game.can_pause = false
	_idle = not Leapkin.run_active
	VisualServer.set_default_clear_color(Color("f3e6cf"))
	Engine.time_scale = 1.0

	stats = Stats.new()
	_rolls = Leapkin.stream("DriftRolls")
	_places = Leapkin.stream("DriftPlaces")
	stats.rng = _rolls

	stage = Stage.new()
	stage.clear_zone = Rect2(-34, Leapkin.ARENA.y - 2, 68, Leapkin.WIN.end.y - Leapkin.ARENA.y + 4)   # the hearts
	add_child(stage)
	stage.setup(Leapkin.pick_drift_map())
	skids = Things.Skids.new()
	add_child(skids)

	kart = Kart.new()
	kart.position = Vector2(0, 40)
	add_child(kart)
	kart.setup(Leapkin.character, stats, skids)
	kart.connect("boost_ready", self, "_on_boost_ready")
	kart.connect("boosted", self, "_on_boosted")
	kart.connect("screeched", self, "_on_screech")
	kart.connect("bumped", self, "_on_bump")
	Leapkin.connect("character_changed", self, "_on_character")

	juice = Juice.new()
	add_child(juice)
	touch = DriftTouch.new()
	add_child(touch)
	_build_hud()

	_apply_layout()
	get_viewport().connect("size_changed", self, "_apply_layout")
	touch.connect("shown_changed", self, "_apply_layout")

	stage.set_idle(_idle)
	touch.enabled = not _idle
	if _idle:
		_bot = Bot.new(self, kart)
		_wave_t = 1.0
		Leapkin.emit({"type": "ready"})
		return

	_running = true
	if bool(Leapkin.config.get("debugBot", false)) and not bool(Leapkin.config.get("ranked", false)):
		_bot = Bot.new(self, kart)
		_bot.skill = float(Leapkin.config.get("debugSkill", 1.0))
		if Leapkin.config.has("debugTimeScale"):
			_base_ts = clamp(float(Leapkin.config["debugTimeScale"]), 0.25, 3.0)
			Engine.time_scale = _base_ts
	if bool(Leapkin.config.get("debugEcho", false)) and not bool(Leapkin.config.get("ranked", false)):
		_echo_t = 0.0
	if bool(Leapkin.config.get("debugPerf", false)) and not bool(Leapkin.config.get("ranked", false)):
		_perf_t = 0.0
	_god = bool(Leapkin.config.get("debugGod", false)) and not bool(Leapkin.config.get("ranked", false))
	if bool(Leapkin.config.get("debugCards", false)) and not bool(Leapkin.config.get("ranked", false)):
		_gift_t = 2.5   # test-only: the first gift comes right away
	var map_name: String = stage.MAP_NAMES.get(stage.map_id, "")
	juice.intro(_kart_icon(), "LEAPKIN DRIFT", "ON THE " + map_name, "BOARD: BUGS SQUASHED")
	if not OS.has_touchscreen_ui_hint():
		stage.show_hint("LEFT / RIGHT TO DRIFT", 4.0)
	Leapkin.emit({"type": "run_start"})


# ------------------------------------------------------------------ HUD

func _build_hud() -> void:
	# the score pill counts bugs; the stat pill is the clock
	var icon := AtlasTexture.new()
	icon.atlas = BUG_TEX
	icon.region = Rect2(0, 0, BUG_TEX.get_width() / 2, BUG_TEX.get_height())
	var gem: TextureRect = stage.score_box.get_child(0)
	gem.texture = icon
	gem.rect_position = Vector2(2, 3)
	# drift counts run past 999: a wider pill
	stage.score_box.rect_size = Vector2(76, 22)
	stage.score_box.rect_pivot_offset = stage.score_box.rect_size / 2.0
	stage.score_label.rect_size = Vector2(54, 18)
	stage.set_goal_badge(null, _clock_text(GAME_TIME))
	stage.goal_label.rect_position = Vector2(0, 4)
	stage.goal_label.rect_size = Vector2(52, 10)
	# Lives, inside the play window's bottom margin so no layout or
	# touch pad can ever cover them
	hearts_row = Node2D.new()
	stage.hud.add_child(hearts_row)
	for i in MAX_HP:
		var h := Sprite.new()
		h.texture = HEART_TEX
		h.position = Vector2((i - (MAX_HP - 1) / 2.0) * 13.0, 0)
		hearts_row.add_child(h)
	hearts_row.position = Vector2(0, (Leapkin.ARENA.y + Leapkin.WIN.end.y) * 0.5)


func _kart_icon() -> Texture:
	var a := AtlasTexture.new()
	a.atlas = load(Kart.texture_path(Leapkin.character))
	a.region = Rect2(3, 5, 19, 15)
	return a


static func _clock_text(secs: float) -> String:
	var s := int(ceil(max(0.0, secs)))
	return "%d:%02d" % [s / 60, s % 60]


func _update_hearts() -> void:
	for i in hearts_row.get_child_count():
		var h: Sprite = hearts_row.get_child(i)
		h.modulate = Color.white if i < _hp else Color(0.2, 0.15, 0.1, 0.25)


func hp() -> int:
	return _hp


# ------------------------------------------------------------------ layout

# Same fit as the hop level: tall screens put the HUD above the board and the
# controls under it; wide ones put the HUD in columns beside it.
const COLUMN_TOP := -150.0
const COLUMN_BOTTOM := 144.0
const SIDE_W := 376.0


func _apply_layout() -> void:
	var size := get_viewport().get_visible_rect().size
	var cam = $MainCamera
	var has_touch: bool = touch != null and touch.shown
	var band: float = touch.BAND if has_touch else 0.0
	var col_h: float = COLUMN_BOTTOM - COLUMN_TOP
	var win_w: float = Leapkin.WIN.size.x + 8.0
	var z_tall: float = min(size.x / win_w, (size.y - band - 4.0) / col_h)
	if has_touch and z_tall < size.x / win_w * 0.86:
		band = 52.0
		z_tall = min(size.x / win_w, (size.y - band - 4.0) / col_h)
	var z_side: float = min(size.x / SIDE_W, size.y / (Leapkin.WIN.size.y + 12.0))
	var win: Rect2 = Leapkin.WIN
	if z_side > z_tall * 1.05:
		cam.zoom = Vector2.ONE / z_side
		cam.position = Vector2.ZERO
		stage.apply_layout("side")
		if touch:
			touch.band_top = size.y - 110.0
			touch.side_gap = (size.x - win.size.x * z_side) * 0.5
	else:
		cam.zoom = Vector2.ONE / z_tall
		var mid: float = (COLUMN_TOP + COLUMN_BOTTOM) * 0.5
		cam.position = Vector2(0, mid + band * 0.5 / z_tall)
		stage.apply_layout("portrait")
		if touch:
			touch.side_gap = 0.0
			var col_bottom_screen: float = (size.y - band) * 0.5 + (COLUMN_BOTTOM - mid) * z_tall
			touch.band_top = max(col_bottom_screen, size.y - touch.BAND)
	if touch:
		touch._layout()
	_update_hearts()


# ------------------------------------------------------------------ the loop

func _physics_process(delta: float) -> void:
	var t := 0
	if _running or _idle:
		if _bot:
			t = _bot.turn(delta)
		else:
			t = touch.turn()
			if Input.is_action_pressed("move_left"):
				t -= 1
			if Input.is_action_pressed("move_right"):
				t += 1
			t = int(clamp(t, -1, 1))
		kart.step(t, delta)
		if _echo_t >= 0.0:
			_echo_t += delta
			if _echo_t >= 0.25:
				_echo_t = 0.0
				Leapkin.emit({"type": "steer", "turn": t})
	_bump_cd -= delta
	_screech_cd -= delta

	_move_bugs(delta)
	_move_shots(delta)
	_move_goo(delta)
	_drip_waves(delta)
	if kart.visible and (_running or _idle):
		_auto_fire(delta)
		_zaps(delta)
		_hits()
		_take_pickups()
	_sweep()

	if _idle:
		_idle_spawns(delta)
		return
	if not _running:
		return
	_time += delta
	_spawns(delta)
	var secs := int(ceil(GAME_TIME - _time))
	if secs != _shown_secs:
		_shown_secs = secs
		stage.set_goal(_clock_text(GAME_TIME - _time), secs <= 10 or secs % 60 == 0)
	if _perf_t >= 0.0:
		_perf_max = max(_perf_max, Performance.get_monitor(Performance.TIME_PHYSICS_PROCESS))
		_perf_t += delta
		if _perf_t >= 5.0:
			_perf_t = 0.0
			Leapkin.emit({"type": "perf", "t": stepify(_time, 0.1), "bugs": bugs.size(),
				"physMs": stepify(_perf_max * 1000.0, 0.1), "fps": Engine.get_frames_per_second()})
			_perf_max = 0.0
	_track_t += delta
	while _track_t >= 0.1:
		_track_t -= 0.1
		_record_sample()
	if _time >= GAME_TIME:
		_win()


func _process(delta: float) -> void:
	# on the last heart, it throbs
	if hearts_row and _running and _hp == 1:
		var k: float = 1.0 + 0.3 * abs(sin(OS.get_ticks_msec() / 1000.0 * 6.0))
		hearts_row.get_child(0).scale = Vector2(k, k)
	elif hearts_row and hearts_row.get_child(0).scale != Vector2.ONE:
		hearts_row.get_child(0).scale = Vector2.ONE
	if _slow_until > 0 and OS.get_ticks_msec() >= _slow_until:
		_slow_until = 0
		Engine.time_scale = _base_ts
	if _combo > 0:
		_combo_t -= delta
		if _combo_t <= 0.0:
			_combo_pop()


func _exit_tree() -> void:
	if _slow_until > 0:
		Engine.time_scale = _base_ts


# A moment of slow motion (hits, the wreck). Real time, so it always ends.
func _slowmo(k: float, real_ms: int) -> void:
	if _idle:
		return
	Engine.time_scale = _base_ts * k
	_slow_until = OS.get_ticks_msec() + real_ms


func _flash(col: Color, life: float) -> void:
	var f = Things.Flash.new()
	f.rect = Leapkin.WIN
	f.col = col
	f.life = life
	add_child(f)


func _pop(at: Vector2, col: Color, r: float, life: float = 0.2) -> void:
	var p = Things.Pop.new()
	p.position = at
	p.col = col
	p.r = r
	p.life = life
	add_child(p)


# Six or more squashed in quick succession earns a little "X8!" where it happened.
func _combo_pop() -> void:
	if _combo >= 6 and _running:
		var pop = Juice.Pop.new()
		pop.position = _combo_at + Vector2(0, -8)
		pop.text = "X%d!" % _combo
		pop.col = Color("dc1f2c")
		juice.add_child(pop)
		if _combo >= 12 and Game.camera:
			Game.camera.shake(0.6)
	_combo = 0


# ------------------------------------------------------------------ bugs

# Bugs only look at their own and the eight neighbouring 22 px cells, so a
# swarm of 150 costs a few thousand checks a frame instead of 22,000.
static func _cell(p: Vector2) -> int:
	return int(floor((p.x + 200.0) / BUG_SPACE)) * 64 + int(floor((p.y + 200.0) / BUG_SPACE))


func _build_grid() -> void:
	_grid.clear()
	for b in bugs:
		if b.dead:
			continue
		var k := _cell(b.position)
		if _grid.has(k):
			_grid[k].append(b)
		else:
			_grid[k] = [b]


# The (up to nine) grid cells round p: a list of lists, so nothing is copied.
func _near(p: Vector2) -> Array:
	var out := []
	var k := _cell(p)
	for dx in [-64, 0, 64]:
		for dy in [-1, 0, 1]:
			var c = _grid.get(k + dx + dy)
			if c:
				out.append(c)
	return out


func _move_bugs(delta: float) -> void:
	var target: Vector2 = kart.position
	var chase: bool = kart.visible and (_running or _idle)
	var speed: float = lerp(BUG_SPEED.x, BUG_SPEED.y, clamp(_time / GAME_TIME, 0.0, 1.0))
	_build_grid()
	_frame += 1
	for i in bugs.size():
		var b = bugs[i]
		if b.dead:
			continue
		var d := Vector2.ZERO
		if chase:
			var to: Vector2 = target - b.position
			d = to.normalized()
			if b.kind == "spitter":
				# hold off at range, circling, and spit
				var gap: float = to.length()
				d = d * clamp((gap - SPIT_KEEP) / 20.0, -1.0, 1.0) + d.tangent() * 0.6
				if _running:
					b.spit_t -= delta
					if b.spit_t <= 0.0:
						b.spit_t = _spit_gap()
						if gap < SPIT_RANGE:
							_spit(b)
		# Shoving apart is the costly bit in a big swarm: each bug redoes it
		# every other frame, from at most NEIGHBOURS close bugs.
		if (i + _frame) % 2 == 0:
			b.sep = Vector2.ZERO
			var n := 0
			for cell in _near(b.position):
				for o in cell:
					if o == b:
						continue
					var v: Vector2 = b.position - o.position
					var l2: float = v.length_squared()
					if l2 < BUG_SPACE * BUG_SPACE and l2 > 0.01:
						b.sep += BUG_PUSH * v / l2
						n += 1
						if n >= NEIGHBOURS:
							break
				if n >= NEIGHBOURS:
					break
		d += b.sep
		if d == Vector2.ZERO:
			continue
		d = d.normalized()
		b.position += d * speed * b.speed_k * delta
		b.position.x = clamp(b.position.x, -Leapkin.ARENA.x + 3, Leapkin.ARENA.x - 3)
		b.position.y = clamp(b.position.y, -Leapkin.ARENA.y + 3, Leapkin.ARENA.y - 3)
		b.face(d, delta)


func _spawn_bug(at: Vector2) -> void:
	var kind := _pick_kind()
	var spec: Dictionary = KINDS[kind]
	var b = Things.Bug.new()
	b.setup(kind, int(spec["hp"]) + int(_time / HP_RAMP), float(spec["r"]), float(spec["speed"]))
	b.position = at
	if kind == "spitter":
		b.spit_t = _spit_gap()
	add_child(b)
	bugs.append(b)
	_burst(at, KIND_COL[kind], 8.0)
	if _running and KIND_NEWS.has(kind) and not _seen_kinds.has(kind):
		_seen_kinds[kind] = true
		juice.slap(KIND_NEWS[kind], Juice.PILL_WHITE, KIND_COL[kind].darkened(0.3), Vector2(0, -56), Juice.FONT10, 1.2)


# What the next bug out of a wave is. One draw a bug from the day's stream,
# so everyone's waves hatch the same mix.
func _pick_kind() -> String:
	var t: float = _time if not _idle else 90.0
	var roll: float = _places.randf()
	var p_spit: float = 0.0 if t < 25.0 else min(0.12, 0.04 + (t - 25.0) / 1500.0)
	var p_beetle: float = 0.0 if t < 20.0 else min(0.16, (t - 20.0) / 500.0)
	var p_skit: float = 0.0 if t < 8.0 else min(0.35, (t - 8.0) / 200.0)
	if roll < p_spit:
		var n := 0
		for b in bugs:
			if not b.dead and b.kind == "spitter":
				n += 1
		return "spitter" if n < MAX_SPITTERS else "mite"
	roll -= p_spit
	if roll < p_beetle:
		return "beetle"
	roll -= p_beetle
	if roll < p_skit:
		return "skitter"
	return "mite"


func _spit_gap() -> float:
	var k: float = clamp(_time / GAME_TIME, 0.0, 1.0)
	return lerp(SPIT_EVERY.x, SPIT_EVERY.y, k) * _rolls.randf_range(0.8, 1.2)


func _spit(b) -> void:
	var g = Things.Goo.new()
	# aimed where the kart will be, so driving in a straight line is no escape
	var lead: float = kart.position.distance_to(b.position) / GOO_SPEED
	var aim: Vector2 = (kart.position + kart.dir * stats.speed * lead * 0.8 - b.position).normalized()
	g.position = b.position + aim * 5.0
	g.vel = aim * GOO_SPEED
	add_child(g)
	goos.append(g)
	_pop(g.position, Color("ff3bd0"), 5.0, 0.12)
	_sfx("spit", -14.0, 0.3)


func _move_goo(delta: float) -> void:
	var lim: Vector2 = Leapkin.ARENA + Vector2(6, 6)
	var hurts: bool = _running and kart.visible and kart.ghost_t <= 0.0 \
		and not (kart.boosting and stats.boost_invincible > 0.0)
	var i := goos.size() - 1
	while i >= 0:
		var g = goos[i]
		g.position += g.vel * delta
		g.life -= delta
		var gone: bool = g.life <= 0.0 or abs(g.position.x) > lim.x or abs(g.position.y) > lim.y
		if not gone and hurts and kart.position.distance_squared_to(g.position) < GOO_HIT * GOO_HIT:
			gone = true
			hurts = false
			_hurt("goo")
		if gone:
			_pop(g.position, Color("ff3bd0"), 4.0, 0.12)
			g.queue_free()
			goos.remove(i)
		i -= 1


# A hit for dmg points. Armour flashes white and gets knocked back; the
# last point squashes it.
func _damage(b, killer: String, dmg: int, from: Vector2) -> void:
	if b.dead:
		return
	b.hp -= dmg
	if b.hp <= 0:
		_kill(b, killer)
		return
	b.hurt()
	b.position += (b.position - from).normalized() * (2.0 if b.kind == "beetle" else 4.0)
	_pop(b.position, Color.white, 3.5, 0.08)
	_sfx("plink", -14.0, 0.3)


# killer: "shot", "orb", "boom", "zap" or "" (cleared at the end, not counted)
func _kill(b, killer: String) -> void:
	if b.dead:
		return
	b.squash()
	skids.stain(b.position)
	if killer == "":
		_burst(b.position, Color.white, 8.0)
		return
	var big: bool = b.kind == "beetle"
	_pop(b.position, Color.white, 9.0 if big else 6.0)
	var col: Color = KIND_COL[b.kind]
	for i in (6 if big else 3):
		var s = Things.Spark.new()
		s.position = b.position
		s.vel = Vector2.RIGHT.rotated(rand_range(0, TAU)) * rand_range(40, 80)
		s.col = col if i % 3 == 0 else Color.white
		add_child(s)
	if big and Game.camera:
		Game.camera.shake(0.5)
	_sfx("squash", -8.0, 0.3)
	if _running:
		_combo += 1
		_combo_t = 0.35
		_combo_at = b.position
		_score += 1
		_pulse_score()
		if _score % MILESTONE == 0:
			_milestone()
	if killer == "shot" and stats.roll() < stats.melee_on_kill:
		call_deferred("_boom", b.position)
	elif killer == "orb" and stats.roll() < stats.melee_on_orb:
		call_deferred("_boom", b.position)
	elif killer == "zap" and stats.roll() < stats.melee_on_shock:
		call_deferred("_boom", b.position)


# Squashes come several a second: a light pulse instead of the hop gem bounce,
# so the pill never swells over its neighbours.
var _score_tween: Tween = null


func _pulse_score() -> void:
	stage.score_label.text = str(_score)
	if _score_tween == null:
		_score_tween = Tween.new()
		add_child(_score_tween)
	_score_tween.stop_all()
	_score_tween.interpolate_property(stage.score_box, "rect_scale", Vector2(1.1, 1.1), Vector2.ONE, 0.15, Tween.TRANS_QUAD, Tween.EASE_OUT)
	_score_tween.start()


func _sweep() -> void:
	var i := bugs.size() - 1
	while i >= 0:
		if bugs[i].dead:
			bugs.remove(i)
		i -= 1


func _nearest_bug(at: Vector2, reach: float):
	var best = null
	var best_d := reach
	for b in bugs:
		if b.dead:
			continue
		var d: float = at.distance_to(b.position)
		if d < best_d:
			best_d = d
			best = b
	return best


# ------------------------------------------------------------------ weapons

func _auto_fire(delta: float) -> void:
	_fire_cd -= delta
	if _fire_cd > 0.0:
		return
	var target = _nearest_bug(kart.position, VISION)
	if target == null:
		_fire_cd = 0.0
		return
	var aim: float = (target.position - kart.position).angle()
	var n := 1
	if kart.boosting and stats.roll() < stats.quad_shot_chance:
		n = 4
	elif stats.roll() < stats.twin_shot_chance:
		n = 2
	var any_orb := false
	for i in n:
		any_orb = _fire_one(aim + PI / 4.0 * (float(i - n / 2) / n)) or any_orb
	_sfx("orb" if any_orb else "fire", -12.0, 0.2)
	_fire_cd = 1.0 / stats.fire_rate_now(kart.boosting)


func _fire_one(angle: float) -> bool:
	var orb_chance: float = stats.orb_chance + (stats.orb_chance_on_boost if kart.boosting else 0.0)
	var orb: bool = stats.roll() < orb_chance
	var crit: bool = stats.roll() < stats.crit_chance
	var s = Things.Shot.new()
	s.setup(orb, crit, stats.orb_scale)
	var a: float = angle + _rolls.randf_range(-stats.shot_spread / 2.0, stats.shot_spread / 2.0)
	s.vel = Vector2.RIGHT.rotated(a) * stats.shot_speed
	s.position = kart.position + Vector2.RIGHT.rotated(a) * 4.0
	add_child(s)
	shots.append(s)
	_pop(kart.position + Vector2.RIGHT.rotated(a) * 6.0, Color("facf00"), 2.5, 0.07)   # muzzle flash
	return orb


func _move_shots(delta: float) -> void:
	var lim: Vector2 = Leapkin.ARENA + Vector2(6, 6)
	var i := shots.size() - 1
	while i >= 0:
		var s = shots[i]
		s.position += s.vel * delta
		s.life -= delta
		var gone: bool = s.life <= 0.0 or abs(s.position.x) > lim.x or abs(s.position.y) > lim.y
		if not gone:
			for cell in _near(s.position):
				for b in cell:
					if b.dead or s.hit.has(b):
						continue
					if s.position.distance_squared_to(b.position) < pow(b.r + s.r, 2):
						if s.orb:
							s.hit.append(b)
							_damage(b, "orb", 2, s.position - s.vel)
						else:
							_damage(b, "shot", 2 if s.crit else 1, s.position - s.vel)
							if s.crit:
								_crit(s.position)
							gone = true
							break
				if gone:
					break
		if gone:
			s.queue_free()
			shots.remove(i)
		i -= 1


func _crit(at: Vector2) -> void:
	_burst(at, Color("1d9bf0"), 12.0)
	_pop(at, Color("a8dcff"), 7.0)
	for b in bugs:
		if not b.dead and at.distance_to(b.position) < 10.0 + b.r:
			_damage(b, "boom", 2, at)


func _boom(at: Vector2) -> void:
	var bm = Things.Boom.new()
	bm.r = BOOM_R * stats.melee_scale
	bm.position = at
	add_child(bm)
	_sfx("boom", -8.0, 0.2)
	if Game.camera:
		Game.camera.shake(1.0)
	for b in bugs:
		if not b.dead and at.distance_to(b.position) < bm.r + b.r:
			_damage(b, "boom", 3, at)


func _zaps(delta: float) -> void:
	var rate: float = stats.lightning_rate + (stats.lightning_boost_rate if kart.boosting else 0.0)
	if rate <= 0.0:
		return
	_zap_cd -= delta
	if _zap_cd > 0.0:
		return
	var target = _nearest_bug(kart.position, VISION)
	if target == null:
		_zap_cd = 0.0
		return
	_shock(target)
	_zap_cd = 1.0 / rate


func _shock(b) -> void:
	var bolt = Things.Bolt.new()
	bolt.setup(kart.position, b.position)
	add_child(bolt)
	_sfx("zap", -10.0, 0.2)
	_damage(b, "zap", 2, kart.position)


# ------------------------------------------------------------------ the kart

func _hits() -> void:
	if kart.ghost_t > 0.0 or _idle:
		return
	if kart.boosting and stats.boost_invincible > 0.0:
		return
	for b in bugs:
		if not b.dead and kart.position.distance_squared_to(b.position) < pow(KART_HIT + b.r - BUG_R, 2):
			_hurt(b.kind)
			return


func _hurt(by: String) -> void:
	if _perf_t >= 0.0:
		Leapkin.emit({"type": "perf_hit", "t": stepify(_time, 0.1), "by": by})
	if _god:
		kart.ghost_t = 1.0
		return
	_hp -= 1
	_update_hearts()
	kart.ghost_t = 1.0
	kart.stop_boost()
	_sfx("hurt", -4.0)
	if Game.camera:
		Game.camera.shake(2.0)
	Juice.buzz([30, 20, 30])
	_pop(kart.position, Color("ff3b30"), 10.0, 0.25)
	if _hp <= 0:
		_die()
		return
	_flash(Color(1, 0.23, 0.19, 0.3), 0.18)
	_slowmo(0.3, 140)
	var lost: Node2D = hearts_row.get_child(_hp)
	var tw: Tween = stage.create_tween_compat()
	tw.interpolate_property(lost, "scale", Vector2(1.8, 1.8), Vector2.ONE, 0.3, Tween.TRANS_BACK, Tween.EASE_OUT)
	tw.start()
	if stats.roll() < stats.barrage_chance:
		var n := 0
		for b in bugs.duplicate():
			if not b.dead and kart.position.distance_to(b.position) < VISION and n < 12:
				_shock(b)
				n += 1


func _take_pickups() -> void:
	var i := pickups.size() - 1
	while i >= 0:
		var pk = pickups[i]
		var r: float = GIFT_R if pk.kind == "gift" else HEART_R
		if kart.position.distance_to(pk.position) < r:
			pickups.remove(i)
			pk.queue_free()
			if pk.kind == "gift":
				_open_cards(pk.position)
			else:
				_heal(pk.position)
		i -= 1


func _heal(at: Vector2) -> void:
	_heart_t = HEART_EVERY
	if _idle:
		return
	_hp = min(MAX_HP, _hp + 1)
	_update_hearts()
	_sfx("heal", -6.0)
	juice.sparkle(at, Color("5fcf5a"))
	Juice.buzz(15)
	if stats.roll() < stats.melee_hp_chance:
		_boom(kart.position)


func _open_cards(at: Vector2) -> void:
	_gift_t = GIFT_EVERY
	if _idle:
		return
	var offer: Array = stats.offer(Leapkin.stream("DriftCards"))
	if offer.empty():
		return
	juice.sparkle(at, Color("ffc93c"))
	_sfx("gift", -6.0)
	Juice.buzz(20)
	cards = Cards.new()
	add_child(cards)
	cards.connect("picked", self, "_on_picked")
	if _bot and not bool(Leapkin.config.get("debugCards", false)):
		cards.auto_pick = _rolls.randi_range(0, 1)
	cards.open(offer, touch.shown)
	get_tree().paused = true


func _on_picked(card: Dictionary) -> void:
	get_tree().paused = false
	cards = null
	stats.apply(card)
	_picked.append(card["id"])
	_sfx("pick", -6.0)
	juice.slap(str(card["name"]) + "!", Juice.PILL_YELLOW, Juice.INK, Vector2(0, -70), Juice.FONT10, 0.6)


func _on_character() -> void:
	kart.set_character(Leapkin.character)


func _on_boost_ready() -> void:
	_burst(kart.position, Color("facf00"), 12.0)
	_sfx("ready", -6.0)


func _on_boosted() -> void:
	_sfx("boost", -10.0, 0.2)
	_pop(kart.position - kart.heading * 6.0, Color("facf00"), 7.0, 0.22)
	_burst(kart.position, Color.white, 14.0)
	if Game.camera:
		Game.camera.shake(0.8)
	if not _idle:
		Juice.buzz(18)


func _on_screech() -> void:
	if _screech_cd <= 0.0 and not _idle:
		_screech_cd = 0.25
		_sfx("screech", -16.0, 0.1)


func _on_bump() -> void:
	if _bump_cd > 0.0:
		return
	_bump_cd = 0.4
	_burst(kart.position, Color.white, 10.0)
	_pop(kart.position, Color.white, 5.0, 0.16)
	if not _idle:
		_sfx("bump", -6.0, 0.2)


# ------------------------------------------------------------------ spawns

func _spawns(delta: float) -> void:
	var k: float = clamp(_time / GAME_TIME, 0.0, 1.0)
	_wave_t -= delta
	if _wave_t <= 0.0:
		_wave_t = lerp(WAVE_GAP.x, WAVE_GAP.y, k)
		_add_wave(int(round(lerp(WAVE_SIZE.x, WAVE_SIZE.y, k))))
	if not _has_pickup("gift"):
		_gift_t -= delta
		if _gift_t <= 0.0:
			_add_pickup("gift")
	if not _has_pickup("heart"):
		_heart_t -= delta
		if _heart_t <= 0.0:
			_add_pickup("heart")


func _idle_spawns(delta: float) -> void:
	_wave_t -= delta
	if _wave_t <= 0.0:
		_wave_t = 3.5
		if bugs.size() < 8:
			_add_wave(2)


func _add_wave(size: int) -> void:
	var w = Things.Wave.new()
	w.position = _random_pos()
	if _running and _places.randf() < 0.5:
		# half the waves hatch ahead of the kart, to cut its lap off
		var lim: Vector2 = Leapkin.ARENA - Vector2(18, 18)
		var ahead: Vector2 = kart.position + kart.dir * 62.0
		w.position = Vector2(clamp(ahead.x, -lim.x, lim.x), clamp(ahead.y, -lim.y, lim.y))
	w.left = size
	add_child(w)
	waves.append(w)
	if not _idle:
		_sfx("wave", -12.0)


func _drip_waves(delta: float) -> void:
	# Waves: warn for 1.1 s, then drip a bug out every 0.05 s
	var i := waves.size() - 1
	while i >= 0:
		var w = waves[i]
		if w.t >= 1.1 and w.left > 0:
			w.drip -= delta
			while w.drip <= 0.0 and w.left > 0 and bugs.size() < MAX_BUGS:
				w.drip += 0.05
				w.left -= 1
				var r: float = WAVE_R * sqrt(_places.randf())
				_spawn_bug(w.position + Vector2.RIGHT.rotated(_places.randf() * TAU) * r)
		if w.left <= 0 and w.t >= 1.4:
			w.queue_free()
			waves.remove(i)
		i -= 1


func _has_pickup(kind: String) -> bool:
	for pk in pickups:
		if pk.kind == kind:
			return true
	return false


func _add_pickup(kind: String) -> void:
	var pk = Things.Pickup.new()
	pk.kind = kind
	pk.r = GIFT_R if kind == "gift" else HEART_R
	pk.position = _random_pos()
	add_child(pk)
	pickups.append(pk)
	_sfx("heart" if kind == "heart" else "wave", -8.0)


# A random spot away from the kart and from the last few spots.
# Always 8 draws, so the day's stream stays in step for everyone.
func _random_pos() -> Vector2:
	var lim: Vector2 = Leapkin.ARENA - Vector2(18, 18)
	var chosen = null
	var best := Vector2.ZERO
	var best_d := -1.0
	for i in 8:
		var p := Vector2(_places.randf_range(-lim.x, lim.x), _places.randf_range(-lim.y, lim.y))
		var d: float = p.distance_to(kart.position)
		for q in _pos_mem:
			d = min(d, p.distance_to(q) + 10.0)
		if chosen == null and d >= SPAWN_GAP:
			chosen = p
		if d > best_d:
			best_d = d
			best = p
	var out: Vector2 = chosen if chosen != null else best
	_pos_mem.append(out)
	if _pos_mem.size() > 3:
		_pos_mem.pop_front()
	return out


# ------------------------------------------------------------------ the end

func _milestone() -> void:
	_confetti()
	juice.slap("%d SQUASHED!" % _score, Juice.PILL_YELLOW, Juice.INK, Vector2(0, -24), Juice.FONT20, 0.9)
	if Game.camera:
		Game.camera.shake(1.6)
	Juice.buzz([20, 40, 20])


func _confetti() -> void:
	var win: Rect2 = Leapkin.WIN
	for side in [-1, 1]:
		for i in 16:
			var c = Juice.Confetti.new()
			c.position = Vector2(side * (win.end.x - 10), win.end.y - 10)
			c.vel = Vector2(-side * rand_range(30, 110), -rand_range(150, 250))
			c.col = Juice.CONFETTI[randi() % Juice.CONFETTI.size()]
			c.spin = rand_range(-14, 14)
			c.size = Vector2(3, 4)
			juice.add_child(c)


func _win() -> void:
	_time = GAME_TIME
	stage.set_goal("0:00", true)
	for b in bugs:
		_kill(b, "")
	for w in waves:
		w.queue_free()
	waves.clear()
	for g in goos:
		_pop(g.position, Color.white, 4.0, 0.12)
		g.queue_free()
	goos.clear()
	kart.frozen = true
	_confetti()
	_flash(Color(1, 1, 1, 0.5), 0.3)
	juice.slap("SURVIVED!", Juice.PILL_YELLOW, Juice.INK, Vector2(0, -30), Juice.FONT20, 1.6)
	_sfx("pick", -4.0)
	Juice.buzz([30, 40, 30, 40, 60])
	_end(true)


func _die() -> void:
	juice.shards(kart.position)
	_boom(kart.position)
	_pop(kart.position, Color.white, 16.0, 0.4)
	_flash(Color(1, 0.23, 0.19, 0.45), 0.35)
	_slowmo(0.3, 700)
	kart.visible = false
	kart.frozen = true
	_sfx("death", -4.0)
	_end(false)


func _end(survived: bool) -> void:
	if not _running:
		return
	_running = false
	if touch:
		touch.release_all()
		touch.enabled = false
	Leapkin.emit({
		"type": "run_end", "mode": "drift", "score": _score, "goal": 0,
		"timeMs": int(round(_time * 1000.0)),
		"track": _encoded_track(), "death": [int(round(kart.position.x)), int(round(kart.position.y))],
		"survived": survived,
	})
	if _bot:
		Leapkin.emit({"type": "bot", "mode": "drift", "kills": _score, "time": stepify(_time, 0.1),
			"survived": survived, "hp": _hp, "picked": _picked})
	Leapkin.run_active = false
	if not Leapkin.has_bridge():
		stage.show_hint("%d BUGS! PRESS SPACE" % _score, 999)


func _record_sample() -> void:
	if _track.size() >= 3000:
		return
	_track.append([
		int(clamp(round(kart.position.x) + 128, 0, 255)),
		int(clamp(round(kart.position.y) + 128, 0, 255)),
		1 if kart.boosting else 0,
		int(min(_score, 255)),
	])


func _encoded_track() -> String:
	var bytes := PoolByteArray()
	for s in _track:
		for v in s:
			bytes.append(v)
	return Marshalls.raw_to_base64(bytes)


func _input(event: InputEvent) -> void:
	if not _running and not _idle and not Leapkin.has_bridge() and event.is_action_pressed("jump"):
		Leapkin.config["mode"] = "drift"
		Leapkin.start_run()


# ------------------------------------------------------------------ bits

func _burst(at: Vector2, col: Color, r: float) -> void:
	var b = Things.Burst.new()
	b.position = at
	b.col = col
	b.r = r
	add_child(b)


# Late waves pop dozens of bugs a second. One sound of a kind per 45 ms and
# at most 12 at once sounds the same and keeps phones from choking on voices.
var _sfx_at := {}
var _sfx_live := 0


func _sfx(name: String, vol := -6.0, pitch_var := 0.0) -> void:
	if _idle:
		return   # the demo behind the start screen stays quiet
	var now := OS.get_ticks_msec()
	if now - int(_sfx_at.get(name, -1000)) < 45 or _sfx_live >= 12:
		return
	_sfx_at[name] = now
	_sfx_live += 1
	var p := AudioStreamPlayer.new()
	p.stream = SFX[name]
	p.volume_db = vol
	p.bus = "Game"
	p.pitch_scale = 1.0 + rand_range(-pitch_var, pitch_var)
	add_child(p)
	p.play()
	p.connect("finished", self, "_sfx_done", [p])


func _sfx_done(p: AudioStreamPlayer) -> void:
	_sfx_live -= 1
	p.queue_free()
