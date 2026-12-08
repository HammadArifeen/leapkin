extends Node2D
# Leapkin Brawl: a top-down arena brawl on Leapkin's desk. Rogue sticky notes
# drop in, round after round; your critter walks and shoots the nearest one by
# itself, six shots and then a reload. Red notes dash, green ones bounce like
# saws, pink wizards conjure ink blobs. Every second round you pick a deal: a
# power-up for you, and one for the stickies too. A boss pad guards each
# world. Touching a note costs a heart. Last 3:00.
# Today's brawl board counts the stickies you peel (a boss is worth 10).
#
# Same desk, HUD, layout, juice and bridge as the other modes. With no run
# requested it idles: a demo critter brawls behind the start screen.

const Stage := preload("res://leapkin/stage.gd")
const Juice := preload("res://leapkin/juice.gd")
const Things := preload("res://leapkin/drift/things.gd")
const B := preload("res://leapkin/brawl/brawl_things.gd")
const Rounds := preload("res://leapkin/brawl/rounds.gd")
const Cards := preload("res://leapkin/drift/cards.gd")
const Touch := preload("res://leapkin/touch_controls.gd")
const Bot := preload("res://leapkin/brawl/brawl_bot.gd")
const HEART_TEX := preload("res://leapkin/art/drift/heart.png")

const SFX := {
	"fire": preload("res://leapkin/drift/sfx/laserShoot2.wav"),
	"hurt": preload("res://leapkin/drift/sfx/playerHurt.wav"),
	"peel": preload("res://leapkin/drift/sfx/hitHurt.wav"),
	"plink": preload("res://leapkin/drift/sfx/click.wav"),
	"heal": preload("res://leapkin/drift/sfx/heal_pickup.wav"),
	"drop": preload("res://leapkin/drift/sfx/blipSelect.wav"),
	"land": preload("res://leapkin/drift/sfx/melee.wav"),
	"blob": preload("res://leapkin/drift/sfx/laserShoot.wav"),
	"reload": preload("res://leapkin/drift/sfx/click.wav"),
	"deal": preload("res://leapkin/drift/sfx/pickupCoin.wav"),
	"pick": preload("res://leapkin/drift/sfx/again.wav"),
	"death": preload("res://leapkin/drift/sfx/death.wav"),
	"boss": preload("res://leapkin/drift/sfx/explosion.wav"),
}

const GAME_TIME := 180.0
const SP := 0.75              # speeds are authored for a wider floor
const HERO_R := 5.0
const MAX_HEARTS := 8
const STAGES := 2             # deals per world before its boss
const ROUNDS_PER_STAGE := 2
const BOSS_SCORE := 10
const MILESTONE := 25
const SHOT_SPEED := 230.0

# The stickies' numbers at the start of a run. Deals change these.
const FOES := {
	"red": {"hp": 3, "scale": 1.0, "dash_time": 0.65, "dash_min": 100.0, "dash_max": 190.0,
		"dash_chase": 0.85, "dash_spread": PI / 4.0, "dash_slide": 0.0},
	"green": {"hp": 3, "scale": 1.0, "saw_speed": 100.0, "saw_magnetism": 1.0, "saw_confusion": 0.0},
	"pink": {"hp": 3, "scale": 1.0, "dash_time": 1.2, "dash_min": 70.0, "dash_max": 160.0,
		"dash_chase": 0.6, "dash_spread": PI / 4.0, "dash_slide": 0.0,
		"magic_amount": 3, "magic_spawn_time": 0.5, "magic_fire_time": 1.0,
		"magic_angle_speed": 4.0, "magic_pause_time": 0.5},
	"grey": {"hp": 3, "scale": 1.0},
	"boss_saw": {"hp": 36, "scale": 1.0},
	"boss_orbit": {"hp": 50, "scale": 1.0},
}

# Your half of a deal. `can` gates a card on your hearts.
const HERO_UPS := [
	{"id": "tanky", "icon": "shield", "name": "TANKY", "info": "+3 HEARTS, BUT SLOWER"},
	{"id": "piercing", "icon": "orb", "name": "PIERCING", "info": "SHOTS GO THROUGH"},
	{"id": "sniper", "icon": "crit", "name": "SNIPER", "info": "TRIPLE HIT, SLOW FIRE"},
	{"id": "shotgun", "icon": "quad", "name": "SHOTGUN", "info": "8 AT ONCE, 2 SHELLS"},
	{"id": "vampire", "icon": "heart", "name": "VAMPIRE", "info": "HITS CAN HEAL YOU"},
	{"id": "twin", "icon": "twin", "name": "TWIN SHOT", "info": "TWO AT ONCE"},
	{"id": "big", "icon": "orb_big", "name": "BIG SHOTS", "info": "SHOTS 50% BIGGER"},
	{"id": "rounded", "icon": "clover", "name": "ALL ROUNDER", "info": "A BIT OF EVERYTHING"},
	{"id": "speedy", "icon": "boost", "name": "SPEEDY", "info": "FASTER FEET AND RELOAD"},
	{"id": "triple", "icon": "quad", "name": "TRIPLE SHOT", "info": "THREE AT ONCE"},
	{"id": "tiny", "icon": "wheel", "name": "TINY", "info": "SMALLER AND QUICKER"},
	{"id": "smg", "icon": "shot", "name": "RAPID FIRE", "info": "FAST LITTLE SHOTS"},
	{"id": "healthy", "icon": "heart", "name": "HEALTHY", "info": "+2 HEARTS, FULL HEAL"},
]
# The stickies' half, by the kind it changes.
const FOE_UPS := [
	{"id": "r_beefy", "kind": "red", "text": "REDS GET BEEFY"},
	{"id": "r_energetic", "kind": "red", "text": "REDS DASH MORE"},
	{"id": "r_aggressive", "kind": "red", "text": "REDS HUNT YOU"},
	{"id": "r_skates", "kind": "red", "text": "REDS ON SKATES"},
	{"id": "r_huge", "kind": "red", "text": "REDS GET HUGE"},
	{"id": "g_huge", "kind": "green", "text": "GREENS GET HUGE"},
	{"id": "g_magnetic", "kind": "green", "text": "GREENS HOME IN"},
	{"id": "g_agile", "kind": "green", "text": "GREENS SPEED UP"},
	{"id": "g_confused", "kind": "green", "text": "GREENS GO WILD"},
	{"id": "p_hardworking", "kind": "pink", "text": "PINKS: MORE INK"},
	{"id": "p_frantic", "kind": "pink", "text": "PINKS GO FRANTIC"},
	{"id": "p_rapid", "kind": "pink", "text": "PINKS RAPID FIRE"},
	{"id": "p_fearless", "kind": "pink", "text": "PINKS HUNT YOU"},
]

var _score := 0
var _hiscore_done := false

var stage
var juice
var touch
var hero
var cards = null
var foes := []
var shots := []
var orbs := []
var hearts_row: Node2D
var rolls: RandomNumberGenerator
var fdata := {}

# the hero and its gun
var _max_hp := 3
var _hp := 3
var _run_speed := 82.0
var _vampire := 0.0
var _fire_rate := 4.0
var _reload_time := 0.8
var _max_ammo := 8
var _ammo := 8
var _spread := PI / 12.0
var _dmg := 1
var _piercing := false
var _per_fire := 1
var _shot_scale := 1.0
var _fire_cd := 0.4
var _reload_t := -1.0

var _idle := false
var _running := false
var _time := 0.0
var _world := 0
var _stage_i := 0
var _rounds_left := ROUNDS_PER_STAGE
var _round_no := 0
var _state := "wait"          # wait -> fight -> (wait | deal | boss)
var _wait_t := 1.2
var _next := "round"
var _pending := 0             # notes on their way in (boss spawns)
var _taken := []
var _foe_taken := []
var _picked := []
var _shown_secs := -1
var _layouts: RandomNumberGenerator
var _deals: RandomNumberGenerator
var _bot = null
var _base_ts := 1.0
var _slow_until := 0
var _god := false
var _score_tween: Tween = null
var _more_t := 3.0
var _more_left := 0           # stragglers still to drop in this round
var speed_k := 1.0            # the stickies speed up as the clock runs


func _ready() -> void:
	Game.level = self
	Game.can_pause = false
	_idle = not Leapkin.run_active
	VisualServer.set_default_clear_color(Color("f3e6cf"))
	Engine.time_scale = 1.0
	Leapkin.touch_move = Vector2.ZERO

	rolls = Leapkin.stream("BrawlRolls")
	_layouts = Leapkin.stream("BrawlRounds")
	_deals = Leapkin.stream("BrawlDeals")
	for k in FOES.keys():
		fdata[k] = FOES[k].duplicate()

	stage = Stage.new()
	stage.clear_zone = Rect2(-54, Leapkin.ARENA.y - 2, 108, Leapkin.WIN.end.y - Leapkin.ARENA.y + 4)   # the hearts
	add_child(stage)
	stage.setup(Leapkin.pick_drift_map())

	hero = B.Hero.new()
	hero.position = Vector2(0, 30)
	add_child(hero)
	hero.set_character(Leapkin.character)
	Leapkin.connect("character_changed", self, "_on_character")

	juice = Juice.new()
	add_child(juice)
	touch = Touch.new()
	touch.stick_only = true
	add_child(touch)
	_build_hud()

	_apply_layout()
	get_viewport().connect("size_changed", self, "_apply_layout")
	touch.connect("shown_changed", self, "_apply_layout")

	stage.set_idle(_idle)
	touch.enabled = not _idle
	if _idle:
		_bot = Bot.new(self)
		Leapkin.emit({"type": "ready"})
		return

	_running = true
	var practice: bool = not bool(Leapkin.config.get("ranked", false))
	if bool(Leapkin.config.get("debugBot", false)) and practice:
		_bot = Bot.new(self)
		_bot.skill = float(Leapkin.config.get("debugSkill", 1.0))
		if Leapkin.config.has("debugTimeScale"):
			_base_ts = clamp(float(Leapkin.config["debugTimeScale"]), 0.25, 3.0)
			Engine.time_scale = _base_ts
	_god = bool(Leapkin.config.get("debugGod", false)) and practice
	if practice and Leapkin.config.has("debugWorld"):
		_world = int(clamp(int(Leapkin.config["debugWorld"]), 0, 5))   # test-only: start deeper in
	if practice and bool(Leapkin.config.get("debugBoss", false)):
		_next = "boss"
	if practice and bool(Leapkin.config.get("debugCards", false)):
		_next = "deal"
	var map_name: String = stage.MAP_NAMES.get(stage.map_id, "")
	juice.intro(_sticky_icon(), "LEAPKIN BRAWL", "ON THE " + map_name, "BOARD: STICKIES PEELED")
	if not OS.has_touchscreen_ui_hint():
		stage.show_hint("ARROWS OR WASD TO MOVE", 4.0)
	Leapkin.emit({"type": "run_start"})


# ------------------------------------------------------------------ HUD

const ICON_ROWS := [
	"kkkkkkkkkk.",
	"kPPPPPPPPk.",
	"kppppppppk.",
	"kpkkppkkpk.",
	"kppkppkppk.",
	"kppppppppk.",
	"kppkkkkppk.",
	"kpppppppkk.",
	"kppppppkk..",
	"kkkkkkkk...",
]


func _sticky_icon() -> Texture:
	var img := Image.new()
	img.create(11, 10, false, Image.FORMAT_RGBA8)
	img.lock()
	var cols := {"k": B.INK, "p": B.COLS["pink"], "P": B.COLS["pink"].lightened(0.3)}
	for y in ICON_ROWS.size():
		for x in 11:
			var ch: String = ICON_ROWS[y][x]
			img.set_pixel(x, y, cols[ch] if cols.has(ch) else Color(0, 0, 0, 0))
	img.unlock()
	var tex := ImageTexture.new()
	tex.create_from_image(img, 0)
	return tex


func _build_hud() -> void:
	var gem: TextureRect = stage.score_box.get_child(0)
	gem.texture = _sticky_icon()
	gem.rect_position = Vector2(4, 5)
	stage.score_box.rect_size = Vector2(76, 22)
	stage.score_box.rect_pivot_offset = stage.score_box.rect_size / 2.0
	stage.score_label.rect_size = Vector2(54, 18)
	stage.set_goal_badge(null, _clock_text(GAME_TIME))
	stage.goal_label.rect_position = Vector2(0, 4)
	stage.goal_label.rect_size = Vector2(52, 10)
	hearts_row = Node2D.new()
	stage.hud.add_child(hearts_row)
	for i in MAX_HEARTS:
		var h := Sprite.new()
		h.texture = HEART_TEX
		hearts_row.add_child(h)
	hearts_row.position = Vector2(0, (Leapkin.ARENA.y + Leapkin.WIN.end.y) * 0.5)


static func _clock_text(secs: float) -> String:
	var s := int(ceil(max(0.0, secs)))
	return "%d:%02d" % [s / 60, s % 60]


func _update_hearts() -> void:
	for i in hearts_row.get_child_count():
		var h: Sprite = hearts_row.get_child(i)
		h.visible = i < _max_hp
		h.position = Vector2((i - (_max_hp - 1) / 2.0) * 13.0, 0)
		h.modulate = Color.white if i < _hp else Color(0.2, 0.15, 0.1, 0.25)


func hp() -> int:
	return _hp


func hero_alive() -> bool:
	return hero.visible and (_running or _idle)


# ------------------------------------------------------------------ layout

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
	if _running or _idle:
		_move_hero(delta)
	for f in foes:
		if not f.dead:
			f.step(delta, self)
	_move_orbs(delta)
	_move_shots(delta)
	if hero_alive():
		_gun(delta)
		_touches()
	_sweep()
	_flow(delta)
	if not _running:
		return
	_time += delta
	speed_k = 1.0 + 1.0 * clamp(_time / GAME_TIME, 0.0, 1.0)
	var secs := int(ceil(GAME_TIME - _time))
	if secs != _shown_secs:
		_shown_secs = secs
		stage.set_goal(_clock_text(GAME_TIME - _time), secs <= 10 or secs % 60 == 0)
	if _time >= GAME_TIME:
		_win()


func _process(_delta: float) -> void:
	if hearts_row and _running and _hp == 1:
		var k: float = 1.0 + 0.3 * abs(sin(OS.get_ticks_msec() / 1000.0 * 6.0))
		hearts_row.get_child(0).scale = Vector2(k, k)
	elif hearts_row and hearts_row.get_child(0).scale != Vector2.ONE:
		hearts_row.get_child(0).scale = Vector2.ONE
	if _slow_until > 0 and OS.get_ticks_msec() >= _slow_until:
		_slow_until = 0
		Engine.time_scale = _base_ts


func _exit_tree() -> void:
	Leapkin.touch_move = Vector2.ZERO
	if _slow_until > 0:
		Engine.time_scale = _base_ts


func _slowmo(k: float, real_ms: int) -> void:
	if _idle:
		return
	Engine.time_scale = _base_ts * k
	_slow_until = OS.get_ticks_msec() + real_ms


func _move_hero(delta: float) -> void:
	if hero.frozen or not hero.visible:
		return
	var v := Vector2.ZERO
	if _bot:
		v = _bot.move(delta)
	else:
		v = Leapkin.touch_move
		v.x += Input.get_action_strength("move_right") - Input.get_action_strength("move_left")
		v.y += Input.get_action_strength("move_down") - Input.get_action_strength("move_up")
	if v.length() > 1.0:
		v = v.normalized()
	hero.position += v * _run_speed * delta
	var lim: Vector2 = Leapkin.ARENA - Vector2(HERO_R, HERO_R)
	hero.position.x = clamp(hero.position.x, -lim.x, lim.x)
	hero.position.y = clamp(hero.position.y, -lim.y, lim.y)
	hero.face(v)
	hero.walking = v.length() > 0.2


# ------------------------------------------------------------------ rounds

# What happens between fights: a beat, then the next round, deal or boss.
func _flow(delta: float) -> void:
	if _state == "wait":
		_wait_t -= delta
		if _wait_t > 0.0:
			return
		if _idle:
			_idle_round()
		elif not _running:
			return
		elif _next == "deal":
			_open_deal()
		elif _next == "boss":
			_start_boss()
		else:
			_start_round()
		return
	if _state == "fight" and _running:
		# stragglers keep dropping in, faster as the clock runs
		_more_t -= delta
		if _more_t <= 0.0 and _more_left > 0:
			_more_left -= 1
			_more_t = lerp(1.6, 0.8, clamp(_time / GAME_TIME, 0.0, 1.0))
			var ks := ["red", "green", "pink"]
			spawn_foe(ks[rolls.randi_range(0, int(min(2, _round_no / 2)))], _far_spot(), 0.0)
	if _state != "fight" or _pending > 0:
		return
	for f in foes:
		if not f.dead and f.kind != "grey":
			return
	# the floor is clear
	for f in foes:
		if not f.dead:
			_kill(f, false)
	_state = "wait"
	_wait_t = 0.45
	if _idle:
		return
	_rounds_left -= 1
	if _rounds_left > 0:
		_next = "round"
		return
	_stage_i += 1
	_rounds_left = ROUNDS_PER_STAGE
	if _stage_i > STAGES:
		# the boss is down: a full heal and a new world
		_stage_i = 0
		_world += 1
		_heal(2)
		_next = "deal"
		juice.slap("WORLD %d!" % (_world + 1), Juice.PILL_YELLOW, Juice.INK, Vector2(0, -40), Juice.FONT20, 0.9)
	elif _stage_i == STAGES:
		_next = "boss"
	else:
		_next = "deal"


func _tier() -> int:
	return int(min(_world, Rounds.ROUNDS.size() - 1))


func _start_round() -> void:
	_round_no += 1
	_state = "fight"
	_more_left = 2 + _round_no / 2
	_more_t = 2.5
	var pool: Array = Rounds.ROUNDS[_tier()]
	# later worlds mix in the earlier worlds' rounds, and loop harder
	if _world > 0 and _layouts.randf() < 0.25:
		pool = Rounds.ROUNDS[_layouts.randi_range(0, _tier())]
	var layout: Array = pool[_layouts.randi_range(0, pool.size() - 1)]
	var flip_x: bool = _layouts.randf() < 0.5
	var flip_y: bool = _layouts.randf() < 0.5
	# every round is a little more crowded than the last
	var extra: int = 1 + _round_no
	var delay := 0.5
	for u in layout:
		var fx: float = (1.0 - u[1]) if flip_x else u[1]
		var fy: float = (1.0 - u[2]) if flip_y else u[2]
		var at := Vector2((fx - 0.5) * 2.0 * (Leapkin.ARENA.x - 10.0), (fy - 0.5) * 2.0 * (Leapkin.ARENA.y - 10.0))
		spawn_foe(str(u[0]), at, delay)
		delay += 0.2
	var kinds := ["red", "green", "pink"]
	for i in extra:
		spawn_foe(kinds[_layouts.randi_range(0, int(min(2, _round_no / 2)))], _far_spot(), delay)
		delay += 0.15
	juice.slap("ROUND %d" % _round_no, Juice.PILL_WHITE, Juice.INK, Vector2(0, -56), Juice.FONT10, 0.5)
	_sfx("drop", -10.0)


func _idle_round() -> void:
	_state = "fight"
	for i in 3:
		spawn_foe(["red", "green", "red"][i], _far_spot(), 0.4 + 0.2 * i)


func _start_boss() -> void:
	_state = "fight"
	_more_left = 3 + _world * 3
	_more_t = 4.0
	_stage_i = STAGES
	_rounds_left = 1
	var kinds := ["boss_saw", "boss_orbit"]
	var which: Array = [kinds[_world % 2]] if _world < 2 else kinds
	for i in which.size():
		var f = spawn_foe(which[i], Vector2((i * 2 - (which.size() - 1)) * 34.0, -60.0), 0.6 + 0.3 * i)
		f.max_hp = int(f.max_hp * (1.0 + 0.5 * max(0, _world - 1)))
		f.hp = f.max_hp
	juice.slap("BOSS PAD!", Juice.PILL_RED, Color.white, Vector2(0, -40), Juice.FONT20, 1.0)
	_sfx("boss", -8.0)
	if Game.camera:
		Game.camera.shake(1.2)


# A spot well away from the hero. Always 6 draws, so the day's stream stays in step.
func _far_spot() -> Vector2:
	var lim: Vector2 = Leapkin.ARENA - Vector2(14, 14)
	var best := Vector2.ZERO
	var best_d := -1.0
	for i in 6:
		var p := Vector2(_layouts.randf_range(-lim.x, lim.x), _layouts.randf_range(-lim.y, lim.y))
		var dd: float = p.distance_to(hero.position)
		if dd > best_d:
			best_d = dd
			best = p
	return best


func spawn_foe(kind: String, at: Vector2, delay: float):
	var f = B.Foe.new()
	f.setup(kind, fdata[kind], rolls)
	if not f.boss:
		f.max_hp += _world
		f.hp = f.max_hp
	var lim: Vector2 = Leapkin.ARENA - Vector2(f.r + 1.0, f.r + 1.0)
	f.position = Vector2(clamp(at.x, -lim.x, lim.x), clamp(at.y, -lim.y, lim.y))
	f.drop = B.DROP_TIME + delay
	add_child(f)
	foes.append(f)
	_pending += 1
	return f


func foe_landed(f) -> void:
	_pending = int(max(0, _pending - 1))
	_burst(f.position, Color.white, f.r + 6.0)
	if f.boss:
		_sfx("land", -6.0)
		if Game.camera:
			Game.camera.shake(1.5)
	else:
		_sfx("land", -16.0, 0.3)


func add_orb(owner_foe, angle: float, r0: float, r1: float):
	var o = B.Orb.new()
	o.owner_foe = owner_foe
	o.angle = angle
	o.radius = r0
	o.max_radius = r1
	o.position = owner_foe.position + Vector2.RIGHT.rotated(angle) * r0
	add_child(o)
	orbs.append(o)
	return o


func blob_sound() -> void:
	_sfx("blob", -12.0, 0.3)


func _move_orbs(delta: float) -> void:
	var lim: Vector2 = Leapkin.ARENA + Vector2(4, 4)
	for o in orbs:
		if o.dead:
			continue
		o.step(delta)
		if abs(o.position.x) > lim.x or abs(o.position.y) > lim.y:
			_pop_orb(o)


func _pop_orb(o) -> void:
	if o.dead:
		return
	o.dead = true
	_pop(o.position, Color("ff3bd0"), 5.0, 0.12)
	o.queue_free()


# ------------------------------------------------------------------ the gun

func _target():
	var best = null
	var best_d := 1e9
	for f in foes:
		if f.dead or not f.landed():
			continue
		var dd: float = hero.position.distance_to(f.position) - f.r
		if f.kind == "grey":
			dd += 60.0   # blocks last
		if dd < best_d:
			best_d = dd
			best = f
	# a blob about to land on you comes first
	for o in orbs:
		if o.dead:
			continue
		var d2: float = hero.position.distance_to(o.position)
		if d2 < 26.0 and d2 < best_d:
			best_d = d2
			best = o
	return best


func _gun(delta: float) -> void:
	if _reload_t >= 0.0:
		_reload_t += delta
		hero.reload_k = clamp(_reload_t / _reload_time, 0.0, 1.0)
		if _reload_t >= _reload_time:
			_reload_t = -1.0
			hero.reload_k = -1.0
			_ammo = _max_ammo
			_sfx("reload", -10.0)
		return
	_fire_cd -= delta
	if _fire_cd > 0.0:
		return
	var t = _target()
	if t == null:
		_fire_cd = 0.0
		# a quiet moment: top the clip up
		if _ammo < _max_ammo and _state != "fight":
			_reload_t = 0.0
		return
	var aim: float = (t.position - hero.position).angle()
	for i in _per_fire:
		var s = Things.Shot.new()
		s.setup(false, false, 1.0)
		var a: float = aim + rolls.randf_range(-_spread / 2.0, _spread / 2.0)
		s.vel = Vector2.RIGHT.rotated(a) * SHOT_SPEED
		s.position = hero.position + Vector2(0, -4) + Vector2.RIGHT.rotated(a) * 5.0
		s.scale = Vector2.ONE * _shot_scale
		s.r = 2.0 * _shot_scale
		add_child(s)
		shots.append(s)
	_pop(hero.position + Vector2(0, -4) + Vector2.RIGHT.rotated(aim) * 7.0, Color("facf00"), 2.5, 0.07)
	_sfx("fire", -12.0, 0.2)
	hero.face(Vector2.RIGHT.rotated(aim))
	_fire_cd = 1.0 / _fire_rate
	_ammo -= 1
	if _ammo <= 0:
		_reload_t = 0.0


func _move_shots(delta: float) -> void:
	var lim: Vector2 = Leapkin.ARENA + Vector2(4, 4)
	var i := shots.size() - 1
	while i >= 0:
		var s = shots[i]
		s.position += s.vel * delta
		s.life -= delta
		var gone: bool = s.life <= 0.0 or abs(s.position.x) > lim.x or abs(s.position.y) > lim.y
		if not gone:
			for o in orbs:
				if not o.dead and s.position.distance_squared_to(o.position) < pow(o.r + s.r + 1.0, 2):
					_pop_orb(o)
					gone = not _piercing
					break
		if not gone:
			for f in foes:
				if f.dead or not f.landed() or s.hit.has(f):
					continue
				if s.position.distance_squared_to(f.position) < pow(f.r + s.r, 2):
					_damage(f, _dmg, s.vel.normalized())
					if _piercing:
						s.hit.append(f)
					else:
						gone = true
						break
		if gone:
			_pop(s.position, Color("ffe9a8"), 3.0, 0.08)
			s.queue_free()
			shots.remove(i)
		i -= 1


func _damage(f, dmg: int, from_dir: Vector2) -> void:
	if f.dead:
		return
	f.hp -= dmg
	if f.boss and not f.awake:
		f.awake = true
		if Game.camera:
			Game.camera.shake(1.0)
	if _vampire > 0.0 and rolls.randf() < _vampire:
		_heal(1)
	if f.hp <= 0:
		_kill(f, true)
		return
	f.hurt()
	if f.kind == "boss_saw":
		f.dir = (f.dir + from_dir * 0.3).normalized()
	elif not f.boss:
		f.knock = from_dir * 110.0
	_pop(f.position, Color.white, 3.5, 0.08)
	_sfx("plink", -14.0, 0.3)


func _kill(f, scored: bool) -> void:
	if f.dead:
		return
	f.dead = true
	if not f.landed():
		_pending = int(max(0, _pending - 1))
	f.release(self)
	var col: Color = B.COLS.get(f.kind, Color.white)
	_pop(f.position, Color.white, f.r + 4.0)
	_burst(f.position, col, f.r + 8.0)
	for i in (14 if f.boss else 5):
		var s = Things.Spark.new()
		s.position = f.position
		s.vel = Vector2.RIGHT.rotated(rand_range(0, TAU)) * rand_range(40, 100)
		s.col = col if i % 2 == 0 else Color.white
		add_child(s)
	f.queue_free()
	if not scored:
		return
	# torn paper flutters down
	for i in (16 if f.boss else 5):
		var c = Juice.Confetti.new()
		c.position = f.position + Vector2(rand_range(-f.r, f.r), rand_range(-f.r, f.r))
		c.vel = Vector2(rand_range(-60, 60), -rand_range(60, 140))
		c.col = col if i % 3 != 0 else col.lightened(0.35)
		c.spin = rand_range(-14, 14)
		c.size = Vector2(3, 3)
		juice.add_child(c)
	_sfx("boss" if f.boss else "peel", -6.0 if f.boss else -8.0, 0.3)
	if f.boss:
		juice.shards(f.position)
		_slowmo(0.3, 400)
		if Game.camera:
			Game.camera.shake(2.5)
		Juice.buzz([30, 30, 60])
	if _running:
		var before := _score
		_score += BOSS_SCORE if f.boss else 1
		_pulse_score()
		if _score / MILESTONE > before / MILESTONE:
			_milestone()
		if f.boss:
			var pop = Juice.Pop.new()
			pop.position = f.position + Vector2(0, -10)
			pop.text = "+%d" % BOSS_SCORE
			pop.col = Color("dc1f2c")
			juice.add_child(pop)


func _pulse_score() -> void:
	stage.score_label.text = str(_score)
	if _score_tween == null:
		_score_tween = Tween.new()
		add_child(_score_tween)
	_score_tween.stop_all()
	_score_tween.interpolate_property(stage.score_box, "rect_scale", Vector2(1.15, 1.15), Vector2.ONE, 0.15, Tween.TRANS_QUAD, Tween.EASE_OUT)
	_score_tween.start()


func _sweep() -> void:
	var i := foes.size() - 1
	while i >= 0:
		if foes[i].dead:
			foes.remove(i)
		i -= 1
	i = orbs.size() - 1
	while i >= 0:
		if orbs[i].dead:
			orbs.remove(i)
		i -= 1


# ------------------------------------------------------------------ the hero

func _touches() -> void:
	if hero.ghost_t > 0.0 or _idle:
		return
	var hr: float = HERO_R * hero.size_k
	for f in foes:
		if f.dead or not f.landed() or f.kind == "grey":
			continue
		if hero.position.distance_squared_to(f.position) < pow(hr + f.r - 1.0, 2):
			if not f.boss:
				_kill(f, false)   # the note that got you is spent
			_hurt()
			return
	for o in orbs:
		if not o.dead and hero.position.distance_squared_to(o.position) < pow(hr + o.r, 2):
			_pop_orb(o)
			_hurt()
			return


func _hurt() -> void:
	hero.ghost_t = 1.0
	if _god:
		return
	_hp -= 1
	_update_hearts()
	_sfx("hurt", -4.0)
	if Game.camera:
		Game.camera.shake(2.0)
	Juice.buzz([30, 20, 30])
	_pop(hero.position, Color("ff3b30"), 10.0, 0.25)
	if _hp <= 0:
		_die()
		return
	_flash(Color(1, 0.23, 0.19, 0.3), 0.18)
	_slowmo(0.3, 140)
	var pop = Juice.Pop.new()
	pop.position = hero.position + Vector2(0, -14)
	pop.text = ["OW!", "OUCH!", "OOF!"][randi() % 3]
	pop.col = Color("dc1f2c")
	juice.add_child(pop)


func _heal(n: int) -> void:
	if _idle or _hp >= _max_hp or not _running:
		return
	_hp = int(min(_max_hp, _hp + n))
	_update_hearts()
	_sfx("heal", -8.0)
	juice.sparkle(hero.position, Color("5fcf5a"))


func _on_character() -> void:
	hero.set_character(Leapkin.character)


# ------------------------------------------------------------------ deals

func _open_deal() -> void:
	var offer := _deal_offer()
	if offer.empty():
		_next = "round"
		return
	_state = "deal"
	_sfx("deal", -6.0)
	Juice.buzz(20)
	cards = Cards.new()
	add_child(cards)
	cards.connect("picked", self, "_on_picked")
	if _bot and not bool(Leapkin.config.get("debugCards", false)):
		cards.auto_pick = rolls.randi_range(0, 1)
	cards.open(offer, touch.shown)
	touch.release_all()
	get_tree().paused = true


# Two deals: each a power-up for you and one for the stickies you've met.
func _deal_offer() -> Array:
	var mine := []
	for c in HERO_UPS:
		if _taken.has(c["id"]):
			continue
		if c["id"] == "tanky" and _max_hp > 5:
			continue
		if (c["id"] == "healthy" or c["id"] == "rounded") and _max_hp > 6:
			continue
		mine.append(c)
	var theirs := []
	var kinds := ["red", "green", "pink"].slice(0, int(min(2, _world)))
	for c in FOE_UPS:
		if kinds.has(c["kind"]) and not _foe_taken.has(c["id"]):
			theirs.append(c)
	if theirs.empty():
		_foe_taken.clear()
		for c in FOE_UPS:
			if kinds.has(c["kind"]):
				theirs.append(c)
	var out := []
	while out.size() < 2 and mine.size() > 0 and theirs.size() > 0:
		var i := _deals.randi_range(0, mine.size() - 1)
		var j := _deals.randi_range(0, theirs.size() - 1)
		var m: Dictionary = mine[i]
		var t: Dictionary = theirs[j]
		out.append({"id": m["id"], "foe": t["id"], "icon": m["icon"], "name": m["name"],
			"info": m["info"], "warn": t["text"]})
		mine.remove(i)
		if theirs.size() > 1:
			theirs.remove(j)
	return out


func _on_picked(card: Dictionary) -> void:
	get_tree().paused = false
	cards = null
	_apply_hero_up(str(card["id"]))
	_apply_foe_up(str(card["foe"]))
	_taken.append(card["id"])
	_foe_taken.append(card["foe"])
	_picked.append(str(card["id"]) + "+" + str(card["foe"]))
	_sfx("pick", -6.0)
	juice.slap(str(card["name"]) + "!", Juice.PILL_YELLOW, Juice.INK, Vector2(0, -70), Juice.FONT10, 0.6)
	_state = "wait"
	_wait_t = 0.5
	_next = "round"


func _slower(rate: float, add: float) -> float:
	return 1.0 / (1.0 / rate + add)


func _apply_hero_up(id: String) -> void:
	match id:
		"tanky":
			_max_hp = int(min(_max_hp + 3, MAX_HEARTS))
			_hp = int(min(_hp + 3, _max_hp))
			_run_speed *= 0.8
		"piercing":
			_piercing = true
		"sniper":
			_dmg *= 3
			_fire_rate = _slower(_fire_rate, 0.5)
			_reload_time += 1.0
			_spread *= 0.5
		"shotgun":
			_fire_rate = _slower(_fire_rate, 0.5)
			_max_ammo = int(max(int(0.34 * _max_ammo), 1))
			_per_fire *= 8
			_spread *= 3.0
			_reload_time += 1.0
		"vampire":
			_vampire += 0.03
		"twin":
			_per_fire *= 2
			_fire_rate = _slower(_fire_rate, 0.2)
			_spread *= 2.0
		"big":
			_shot_scale *= 1.5
		"rounded":
			_max_hp = int(min(_max_hp + 1, MAX_HEARTS))
			_hp = _max_hp
			_run_speed *= 1.1
			_max_ammo += 3
			_fire_rate *= 1.2
		"speedy":
			_run_speed *= 1.3
			_reload_time *= 0.8
		"triple":
			_per_fire *= 3
			_fire_rate = _slower(_fire_rate, 0.4)
			_spread *= 3.0
		"tiny":
			hero.size_k *= 0.75
			_run_speed *= 1.2
		"smg":
			_fire_rate *= 2.5
			_reload_time *= 1.2
			_shot_scale *= 0.7
			_spread *= 2.0
		"healthy":
			_max_hp = int(min(_max_hp + 2, MAX_HEARTS))
			_hp = _max_hp
			_run_speed *= 1.1
	_spread = min(_spread, PI * 0.9)
	_ammo = _max_ammo
	_update_hearts()


func _apply_foe_up(id: String) -> void:
	var r: Dictionary = fdata["red"]
	var g: Dictionary = fdata["green"]
	var p: Dictionary = fdata["pink"]
	match id:
		"r_beefy":
			r["hp"] += 2
			r["scale"] += 0.2
		"r_energetic":
			r["dash_time"] *= 0.4
			r["dash_min"] *= 0.7
			r["dash_max"] *= 0.7
		"r_aggressive":
			r["dash_chase"] = 1.0
			r["dash_spread"] *= 0.5
		"r_skates":
			r["dash_slide"] += 0.3
		"r_huge":
			r["scale"] += 0.5
			r["dash_min"] *= 1.2
			r["dash_max"] *= 1.2
		"g_huge":
			g["scale"] *= 1.7
			g["saw_speed"] *= 1.1
		"g_magnetic":
			g["saw_magnetism"] += 2.0
		"g_agile":
			g["scale"] *= 0.8
			g["saw_speed"] *= 1.5
		"g_confused":
			g["saw_confusion"] += 1.0
		"p_hardworking":
			p["magic_amount"] += 2
			p["magic_spawn_time"] *= 0.6
		"p_frantic":
			p["magic_angle_speed"] *= 1.5
			p["magic_pause_time"] *= 0.25
			p["magic_fire_time"] *= 0.5
			p["magic_spawn_time"] *= 0.5
		"p_rapid":
			p["magic_amount"] = int(max(1, p["magic_amount"] - 2))
			p["magic_spawn_time"] *= 0.25
			p["magic_fire_time"] *= 0.25
			p["magic_pause_time"] = 0.0
		"p_fearless":
			p["dash_time"] *= 0.8
			p["dash_chase"] = 1.0
			p["dash_min"] *= 1.2
			p["dash_max"] *= 1.2


# ------------------------------------------------------------------ the end

func _milestone() -> void:
	_confetti()
	juice.slap("%d PEELED!" % (_score / MILESTONE * MILESTONE), Juice.PILL_YELLOW, Juice.INK, Vector2(0, -24), Juice.FONT20, 0.9)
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
	for f in foes:
		_kill(f, false)
	for o in orbs:
		_pop_orb(o)
	hero.frozen = true
	_confetti()
	_flash(Color(1, 1, 1, 0.5), 0.3)
	juice.slap("STILL STANDING!", Juice.PILL_YELLOW, Juice.INK, Vector2(0, -30), Juice.FONT20, 1.6)
	_sfx("pick", -4.0)
	Juice.buzz([30, 40, 30, 40, 60])
	_end(true)


func _die() -> void:
	juice.shards(hero.position)
	_pop(hero.position, Color.white, 16.0, 0.4)
	_flash(Color(1, 0.23, 0.19, 0.45), 0.35)
	_slowmo(0.3, 700)
	hero.visible = false
	hero.frozen = true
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
		"type": "run_end", "mode": "brawl", "score": _score, "goal": 0,
		"timeMs": int(round(_time * 1000.0)),
		"track": "", "death": [int(round(hero.position.x)), int(round(hero.position.y))],
		"survived": survived,
	})
	if _bot:
		Leapkin.emit({"type": "bot", "mode": "brawl", "kills": _score, "time": stepify(_time, 0.1),
			"survived": survived, "hp": _hp, "world": _world, "round": _round_no, "picked": _picked})
	Leapkin.run_active = false
	if not Leapkin.has_bridge():
		stage.show_hint("%d PEELED! PRESS SPACE" % _score, 999)


func _input(event: InputEvent) -> void:
	if not _running and not _idle and not Leapkin.has_bridge() and event.is_action_pressed("jump"):
		Leapkin.config["mode"] = "brawl"
		Leapkin.start_run()


# ------------------------------------------------------------------ bits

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


func _burst(at: Vector2, col: Color, r: float) -> void:
	var b = Things.Burst.new()
	b.position = at
	b.col = col
	b.r = r
	add_child(b)


var _sfx_at := {}
var _sfx_live := 0


func _sfx(name: String, vol := -6.0, pitch_var := 0.0) -> void:
	if _idle:
		return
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
