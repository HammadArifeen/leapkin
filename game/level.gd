extends Node2D

export (PackedScene) var PauseMenu = null
export (PackedScene) var GameOverMenu = null

var _running: = true
var _score: = 0
var _hiscore_done: = false
var _idle: = false
var _started_ms: = 0
var _orbs: = []
var _track: = []
var _track_timer: = 0.0
var _pos_timer: = 0.0
var _hint_stage: = 0
var _hazards_started: = false

var Orb: = preload("res://game/Orb.tscn")
var CollisionParticles: = preload("res://game/CollisionParticles.tscn")
var FloatingLabel: = preload("res://framework/node_modules/floating_label/FloatingLabel.tscn")
var Stage: = preload("res://leapkin/stage.gd")
var TouchControls: = preload("res://leapkin/touch_controls.gd")
var Others: = preload("res://leapkin/others.gd")
var Juice: = preload("res://leapkin/juice.gd")
var TwistFx: = preload("res://leapkin/twist_fx.gd")
var Goal: = preload("res://leapkin/goal.gd")
const Dust = preload("res://leapkin/dust.gd")

onready var score_node: = $UI / ScoreNode
onready var score_label_real: = $UI / ScoreNode / Label
onready var player: = $Player
onready var hiscore_sound: = $HiscoreSound
onready var hiscore_sound_2: = $HiscoreSound2
onready var first_time_sound: = $FirstTimeSound
onready var first_time_sound_2: = $FirstTimeSound2
onready var tween: = $Tween
onready var tutorial: = $Tutorial
onready var sound_tween: = $SoundTween

var stage = null
var touch = null
var others = null
var juice = null
var twist_fx = null
var goal = null


func _ready() -> void :
	Game.level = self
	Game.can_pause = not Leapkin.has_bridge()
	_idle = not Leapkin.run_active

	# Retire the default look: dark floor, purple walls, keyboard tutorial, old HUD.
	for n in [$Bg, $TileMap, $Floor, tutorial]:
		n.hide()
	tutorial.set_process(false)
	tutorial.set_process_input(false)
	for c in $UI.get_children():
		if c is CanvasItem:
			c.hide()
	VisualServer.set_default_clear_color(Color("f3e6cf"))

	stage = Stage.new()
	add_child(stage)
	stage.setup(Leapkin.pick_map())

	touch = TouchControls.new()
	add_child(touch)

	others = Others.new()
	add_child(others)

	juice = Juice.new()
	add_child(juice)

	_apply_layout()
	get_viewport().connect("size_changed", self, "_apply_layout")
	touch.connect("shown_changed", self, "_apply_layout")

	player.set_idle(_idle)
	stage.set_idle(_idle)
	touch.enabled = not _idle
	if _idle:
		Leapkin.emit({"type": "ready"})
		return

	others.setup(Leapkin.ghosts, Leapkin.stamps)
	Leapkin.connect("live_updated", self, "_on_live_updated")
	_started_ms = OS.get_ticks_msec()
	var gems = int(Leapkin.twist("gemCount"))
	spawn_orb(true)
	for i in range(1, max(gems, 1)):
		spawn_orb()

	# What makes today today: the twist's look, its badge and the intro card.
	var tid: String = Leapkin.twist_id()
	twist_fx = TwistFx.new()
	add_child(twist_fx)
	twist_fx.setup(tid, self)
	var icon: Texture = null
	if tid != "" and ResourceLoader.exists("res://leapkin/art/twists/%s.png" % tid):
		icon = load("res://leapkin/art/twists/%s.png" % tid)
	stage.set_twist_badge(icon)
	var map_name: String = stage.MAP_NAMES.get(stage.map_id, "")
	# The day's stat for today's board (the all-time board ranks gems).
	var goal_name: String = str(Leapkin.config.get("goalName", "")).to_upper()
	if tid != "" and goal_name != "":
		goal = Goal.new()
		add_child(goal)
		goal.setup(tid, self, player)
		stage.set_goal_badge(icon, goal.display())
	# Test-only: an autopilot for balance checks (practice runs only).
	if bool(Leapkin.config.get("debugBot", false)) and not bool(Leapkin.config.get("ranked", false)):
		var bot = preload("res://leapkin/autopilot.gd").new()
		add_child(bot)
		bot.setup(self, player, goal)
	if tid != "":
		juice.intro(icon, Leapkin.twist_name().to_upper(), "ON THE " + map_name,
			("BOARD: " + goal_name) if goal_name != "" else "")
	else:
		stage.slap_map_name()
	if SaveManager.data.hiscore < 3:
		stage.show_hint("USE THE STICK TO MOVE" if OS.has_touchscreen_ui_hint() else "ARROWS / WASD TO MOVE", 4.0)
	Leapkin.emit({"type": "run_start"})


# Fit the board to the screen. Godot draws at the screen's own resolution
# (stretch mode 2d), so any zoom stays sharp.
#   tall screens: HUD above the board, board as wide as the screen, and on
#                 touch devices the joystick band underneath
#   wide screens: HUD in columns beside the board
const COLUMN_TOP := -150.0      # HUD strip above the window (window top is -120)
const COLUMN_BOTTOM := 144.0    # hint strip under the window (window bottom is 120)
const SIDE_W := 376.0           # window plus both HUD columns


func _apply_layout() -> void:
	var size := get_viewport().get_visible_rect().size
	var cam = $MainCamera
	var has_touch: bool = touch != null and touch.shown
	var band: float = touch.BAND if has_touch else 0.0
	var col_h: float = COLUMN_BOTTOM - COLUMN_TOP
	var win_w: float = Leapkin.WIN.size.x + 8.0
	var z_tall: float = min(size.x / win_w, (size.y - band - 4.0) / col_h)
	if has_touch and z_tall < size.x / win_w * 0.86:
		# short phone: let the controls overlap the bottom margin instead of
		# shrinking the board
		band = 52.0
		z_tall = min(size.x / win_w, (size.y - band - 4.0) / col_h)
	var z_side: float = min(size.x / SIDE_W, size.y / (Leapkin.WIN.size.y + 12.0))
	if z_side > z_tall * 1.05:
		cam.zoom = Vector2.ONE / z_side
		cam.position = Vector2.ZERO
		stage.apply_layout("side")
		if touch:
			touch.band_top = size.y - 110.0
			touch.side_gap = (size.x - Leapkin.WIN.size.x * z_side) * 0.5
	else:
		cam.zoom = Vector2.ONE / z_tall
		# centre the column in the space above the band
		var mid: float = (COLUMN_TOP + COLUMN_BOTTOM) * 0.5
		cam.position = Vector2(0, mid + band * 0.5 / z_tall)
		stage.apply_layout("portrait")
		if touch:
			touch.side_gap = 0.0
			var col_bottom_screen: float = (size.y - band) * 0.5 + (COLUMN_BOTTOM - mid) * z_tall
			touch.band_top = max(col_bottom_screen, size.y - touch.BAND)
	if touch:
		touch._layout()


func _input(event: InputEvent) -> void :
	if event.is_action_pressed("pause") and _running and Game.can_pause and not _idle:
		var pause_menu = PauseMenu.instance()
		add_child(pause_menu)
		get_tree().set_input_as_handled()
	elif not _running and not Leapkin.has_bridge() and event.is_action_pressed("jump"):
		Leapkin.start_run()


func _process(delta):
	if not $SplittingGrenades / BasicSpawner.timer.is_stopped():
		$Grenades / BasicSpawner.stop()
	if not $TripleLasers / BasicSpawner.timer.is_stopped():
		$Lasers / BasicSpawner.stop()

	if _idle or not _running:
		return

	var drift = Leapkin.twist("gemDrift")
	if drift > 0 and is_instance_valid(player):
		for o in _orbs:
			if is_instance_valid(o):
				o.position = o.position.move_toward(player.position, drift * delta)

	# Gem Magnet: gems in range zip in, faster the closer they get
	var mag = Leapkin.twist("magnet")
	if mag > 0 and is_instance_valid(player) and not player.dead:
		for o in _orbs:
			if is_instance_valid(o):
				var d: float = o.position.distance_to(player.position)
				if d < mag:
					o.position = o.position.move_toward(player.position, (70.0 + (mag - d) * 3.0) * delta)

	_track_timer += delta
	while _track_timer >= 0.1:
		_track_timer -= 0.1
		_record_sample()

	_pos_timer += delta
	if _pos_timer >= 0.2:
		_pos_timer = 0.0
		if is_instance_valid(player):
			Leapkin.emit({"type": "pos", "x": stepify(player.position.x, 0.1), "y": stepify(player.position.y, 0.1),
				"h": stepify(player.hop_height(), 0.1), "s": _score})


func _record_sample() -> void:
	if not is_instance_valid(player) or _track.size() >= 3000:
		return
	_track.append([
		int(clamp(round(player.position.x) + 128, 0, 255)),
		int(clamp(round(player.position.y) + 128, 0, 255)),
		int(clamp(round(player.hop_height()), 0, 255)),
		int(min(_score, 255)),
	])


func encoded_track() -> String:
	var bytes := PoolByteArray()
	for s in _track:
		for v in s:
			bytes.append(v)
	return Marshalls.raw_to_base64(bytes)


func _restart() -> void :
	Game.restart()


func _game_over() -> void :
	if _running:
		for s in ["Bombs", "LogSpawner", "Grenades", "Lasers", "Shooters", "SplittingGrenades", "TripleLasers", "SmashBalls", "Snippers", "Pushpins", "Gloops"]:
			if has_node(s + "/BasicSpawner"):
				get_node(s + "/BasicSpawner").stop()

		_running = false
		if touch:
			touch.release_all()
			touch.enabled = false

		if _score > SaveManager.data.hiscore:
			SaveManager.data.hiscore = _score
			SaveManager.save_data()

		var death = [0, 0]
		if _track.size() > 0:
			var last = _track[_track.size() - 1]
			death = [last[0] - 128, last[1] - 128]
		Leapkin.emit({
			"type": "run_end", "score": _score, "goal": goal.value if goal else 0,
			"timeMs": OS.get_ticks_msec() - _started_ms,
			"track": encoded_track(), "death": death,
		})
		Leapkin.run_active = false
		if not Leapkin.has_bridge():
			stage.show_hint("%d GEMS! PRESS SPACE" % _score, 999)


func spawn_orb(first = false):
	var orb = Orb.instance()
	# A fixed number of draws per gem keeps the daily gem stream identical for
	# everyone; the first candidate far enough from the player wins.
	var rng = Leapkin.stream("Gems")
	var best = Vector2.ZERO
	var best_d = -1.0
	var chosen = null
	for i in 8:
		var p = Leapkin.fit(Vector2(rng.randf_range(-100, 100), rng.randf_range(-70, 70)))
		var d = p.distance_to(player.position) if is_instance_valid(player) else 999.0
		if chosen == null and d >= 50:
			chosen = p
		if d > best_d:
			best_d = d
			best = p
	orb.position = chosen if chosen != null else best
	if first:
		orb.position = Vector2.UP * 60
	add_child(orb)
	_orbs.append(orb)
	orb.connect("tree_exited", self, "_on_orb_gone", [orb])
	if Leapkin.twist_id() == "gemrain":
		_drop_in(orb)


# Gem Rain: the gem falls in from above the board, its shadow marking where it
# lands, and can't be grabbed until it does. Being there as it lands is a
# Sky Catch (goal.gd).
const DROP_TIME := 1.0
const DROP_HEIGHT := 120.0


func _drop_in(orb) -> void:
	var shape = orb.get_node("PickupArea/CollisionShape2D")
	shape.set_deferred("disabled", true)
	orb.drop = DROP_HEIGHT
	var t := Tween.new()
	orb.add_child(t)
	t.interpolate_property(orb, "drop", DROP_HEIGHT, 0.0, DROP_TIME, Tween.TRANS_QUAD, Tween.EASE_IN)
	t.start()
	yield(t, "tween_all_completed")
	if is_instance_valid(orb) and orb.is_inside_tree():
		orb.drop = 0.0
		orb.set_meta("landed_ms", OS.get_ticks_msec())
		shape.set_deferred("disabled", false)
		Dust.burst(self, orb.position + Vector2(0, 2), 3)
		t.queue_free()


func _on_orb_gone(orb) -> void:
	_orbs.erase(orb)


func _on_Player_picked_up():

	if not _hazards_started:
		_hazards_started = true
		score_node.show()
		# Practice-only test hook: jump straight to a late score on the first gem.
		var debug_score = int(Leapkin.config.get("debugStartScore", 0))
		if debug_score > 0 and not bool(Leapkin.config.get("ranked", false)):
			_score = debug_score - 1
			if Leapkin.config.has("debugTimeScale"):
				Engine.time_scale = clamp(float(Leapkin.config["debugTimeScale"]), 0.05, 1.0)
			var only = Leapkin.config.get("debugOnly", [])
			if only is Array and only.size() > 0:
				for s in ["Bombs", "LogSpawner", "Grenades", "Lasers", "Shooters", "SplittingGrenades", "TripleLasers", "SmashBalls", "Snippers", "Pushpins", "Gloops"]:
					if not s in only and has_node(s + "/BasicSpawner"):
						get_node(s + "/BasicSpawner").set_process(false)
						get_node(s + "/BasicSpawner").stop()
		Leapkin.calm_until_ms = OS.get_ticks_msec() + int(Leapkin.twist("startDelay") * 1000.0)
		for s in ["Bombs", "LogSpawner", "Grenades", "Lasers", "Shooters", "SplittingGrenades", "TripleLasers", "SmashBalls", "Snippers", "Pushpins", "Gloops"]:
			if has_node(s + "/BasicSpawner"):
				get_node(s + "/BasicSpawner").real_start()

		$LogSpawner.first_pick()

	_score += 1
	stage.set_score(_score)
	if goal:
		goal.on_gem()
	if is_instance_valid(player):
		juice.gem(player.position, _score)
	Leapkin.emit({"type": "gem", "score": _score})
	if _score == 1 and SaveManager.data.hiscore < 3:
		stage.show_hint("TAP HOP TO DODGE DANGER" if OS.has_touchscreen_ui_hint() else "SPACE TO HOP OVER DANGER", 4.0)

	score_label_real.text = "%d" % _score
	call_deferred("spawn_orb")

	if _score > SaveManager.data.hiscore and not _hiscore_done and SaveManager.data.hiscore > 0:
		var floating_label = FloatingLabel.instance()
		floating_label.position = player.position + Vector2.UP * 26
		floating_label.velocity = player.velocity / 3 * 2
		add_child(floating_label)
		floating_label.modulate = Color("ffc93c")
		floating_label.set_text("NEW BEST!")

		_hiscore_done = true

		var particles = CollisionParticles.instance()
		particles.position = player.position
		particles.color_thingy = Color("ffc93c")
		add_child(particles)

		particles = CollisionParticles.instance()
		particles.count = 6
		particles.color_thingy = Color("ff5fa2")
		particles.position = player.position
		add_child(particles)

		hiscore_sound.play_detached()
		hiscore_sound_2.play_detached()


func _on_live_updated() -> void:
	if others:
		others.set_live(Leapkin.live_players)
	if stage:
		stage.set_live(Leapkin.live_players.size())


func _on_Player_died():
	if is_instance_valid(player):
		juice.shards(player.position)
	_game_over()


# A hazard joins: instead of a floating "+NAME" label, Leapkin slaps a
# NEW sticker banner across the top of the board instead.
func spawn_plus_label(text):
	juice.unlock(text)
	first_time_sound.play()
	first_time_sound_2.play()
