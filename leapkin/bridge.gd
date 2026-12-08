extends Node
# Leapkin autoload: the page <-> Godot bridge (plan "Contract A"), the run
# config, seeded random streams and the per-run state the level reads.

signal live_updated
signal character_changed

const DEFAULT_TWIST := {
	"gravityMul": 1.0, "jumpMul": 1.0, "speedMul": 1.0,
	"gemCount": 1, "startDelay": 0.0, "gemDrift": 0.0,
	"magnet": 0.0, "grip": 1.0, "wind": 0.0, "size": 1.0, "paint": 0, "bounce": 0,
}
const CHARACTERS := ["leapkin", "puff", "volt", "mochi", "duke", "ember", "kami", "turbo", "inky"]
# Game modes: hop (dodge-and-grab), drift (a drift shooter) and brawl (an arena brawl). The page picks one; each has its own scene, tries and boards.
const SCENES := {"hop": "res://game/Level.tscn", "drift": "res://leapkin/drift/Drift.tscn",
	"brawl": "res://leapkin/brawl/Brawl.tscn"}
const MAPS := ["mat", "notebook", "cork", "graph", "kraft", "desk", "chalk", "blueprint", "sketch",
	"picnic", "treasure", "music", "boardgame", "comic", "jigsaw", "calendar", "postcard"]
const DRIFT_MAPS := ["nightmat", "slate", "mousepad", "griptape", "vinyl", "denim", "starmap",
	"circuit", "arcade", "playmat"]   # dark tracks, for contrast
# Each mode's loop (tools/music.py), kept well under the sound effects.
const MUSIC := {"hop": preload("res://leapkin/music/hop.ogg"), "drift": preload("res://leapkin/music/drift.ogg"),
	"brawl": preload("res://leapkin/music/drift.ogg")}
const MUSIC_DB := -9.0
# Paint Day trail colour per character (Mochi is near-white, so lavender).
const PAINT := {
	"leapkin": Color("ffc93c"), "puff": Color("ff8fc0"), "volt": Color("5fe39c"),
	"mochi": Color("b99cff"), "duke": Color("6d6fe0"), "ember": Color("ff8a3d"),
	"kami": Color("6fd0ff"), "turbo": Color("f2473f"), "inky": Color("4a4560"),
}

# Arena geometry. The floor is tall so it fills a phone held upright. Hazard
# placements are authored on a wide 220x160 floor and mapped onto it with
# fit(), which keeps the floor area (and so the feel) about the same.
const ARENA := Vector2(80, 104)               # floor half extents
const WIN := Rect2(-96, -120, 192, 240)       # the slice of world every player sees
const FIT := Vector2(80.0 / 110.0, 104.0 / 80.0)
# The authored window reached 50 px past the floor sideways and 40 px up and
# down; ours only 16. Spots in that margin (laser emitters and the like) are
# squeezed so they still sit just outside the floor, inside the window.
const OLD_FLOOR := Vector2(110, 80)
const MARGIN_SQUEEZE := Vector2(0.32, 0.4)

var config := {}
var ghosts := []
var stamps := []
var live_players := []
var character := "leapkin"
var mode := "hop"             # the mode behind the start screen (the page's switch)
var run_active := false       # a run was requested (vs. idling behind the start screen)
var calm_until_ms := 0
var last_map := ""
var touch_move := Vector2.ZERO               # joystick vector set by the touch controls

var _bridge = null
var _streams := {}


var _music: AudioStreamPlayer
var _music_tween: Tween


func _ready() -> void:
	pause_mode = Node.PAUSE_MODE_PROCESS
	randomize()
	_music = AudioStreamPlayer.new()
	add_child(_music)
	_music_tween = Tween.new()
	add_child(_music_tween)
	if OS.has_feature("JavaScript"):
		_bridge = JavaScript.get_interface("leapkinBridge")
	config = default_config()
	if _bridge == null:
		# Editor / desktop run: no page around us, so just play.
		run_active = true


static func fit(v: Vector2) -> Vector2:
	return Vector2(_fit_axis(v.x, OLD_FLOOR.x, FIT.x, MARGIN_SQUEEZE.x),
		_fit_axis(v.y, OLD_FLOOR.y, FIT.y, MARGIN_SQUEEZE.y))


static func _fit_axis(x: float, floor_half: float, k: float, squeeze: float) -> float:
	var a: float = abs(x)
	if a <= floor_half:
		return x * k
	return sign(x) * (floor_half * k + (a - floor_half) * squeeze)


static func fit_rect(r: Rect2) -> Rect2:
	var p := fit(r.position)
	return Rect2(p, fit(r.end) - p)


func has_bridge() -> bool:
	return _bridge != null


func default_config() -> Dictionary:
	return {
		"seed": randi(), "day": 0, "ranked": false,
		"character": character, "twist": DEFAULT_TWIST.duplicate(),
	}


func twist(key: String) -> float:
	var t = config.get("twist", {})
	return float(t.get(key, DEFAULT_TWIST[key]))


# The day's twist id ("moon", "ice", ...), or "" in free play.
func twist_id() -> String:
	return str(config.get("twistId", ""))


func twist_name() -> String:
	return str(config.get("twistName", ""))


func _process(_delta: float) -> void:
	if _bridge == null:
		return
	var raw = _bridge.poll()
	if typeof(raw) != TYPE_STRING or raw == "" or raw == "[]":
		return
	var parsed = JSON.parse(raw)
	if parsed.error != OK or typeof(parsed.result) != TYPE_ARRAY:
		return
	for cmd in parsed.result:
		if typeof(cmd) == TYPE_DICTIONARY:
			_handle(cmd)


func _handle(cmd: Dictionary) -> void:
	match str(cmd.get("type", "")):
		"start":
			var c = default_config()
			var incoming = cmd.get("config", {})
			if typeof(incoming) == TYPE_DICTIONARY:
				for k in incoming.keys():
					c[k] = incoming[k]
				var tw = DEFAULT_TWIST.duplicate()
				if typeof(incoming.get("twist")) == TYPE_DICTIONARY:
					for k in incoming["twist"].keys():
						tw[k] = incoming["twist"][k]
				c["twist"] = tw
			c["seed"] = int(c.get("seed", randi()))
			if CHARACTERS.has(str(c.get("character", ""))):
				character = str(c["character"])
			c["character"] = character
			config = c
			start_run()
		"ghosts":
			ghosts = cmd.get("ghosts", []) if typeof(cmd.get("ghosts")) == TYPE_ARRAY else []
		"stamps":
			stamps = cmd.get("points", []) if typeof(cmd.get("points")) == TYPE_ARRAY else []
		"live":
			live_players = cmd.get("players", []) if typeof(cmd.get("players")) == TYPE_ARRAY else []
			emit_signal("live_updated")
		"character":
			var id = str(cmd.get("id", ""))
			if CHARACTERS.has(id):
				character = id
				emit_signal("character_changed")
		"mode":
			var m = str(cmd.get("mode", "hop"))
			if SCENES.has(m) and m != mode:
				mode = m
				if not run_active:
					_show_idle()


func start_run() -> void:
	run_active = true
	reset_streams()
	var m := str(config.get("mode", "hop"))
	if SCENES.has(m):
		mode = m
	get_tree().paused = false
	Engine.time_scale = 1.0
	AudioServer.set_bus_effect_enabled(AudioServer.get_bus_index("Game"), 0, false)
	get_tree().change_scene(SCENES[mode])


# Swap the scene behind the start screen to the chosen mode's idle desk.
func _show_idle() -> void:
	_music_out()
	reset_streams()
	get_tree().paused = false
	Engine.time_scale = 1.0
	get_tree().change_scene(SCENES[mode])


func emit(event: Dictionary) -> void:
	match str(event.get("type", "")):
		"run_start":
			_music_in(mode)
		"run_end":
			_music_out()
	if _bridge != null:
		_bridge.emit(to_json(event))


# ------------------------------------------------------------ music

# Fades the mode's loop in as a run starts and out when it ends; the start
# screen stays quiet.
func _music_in(m: String) -> void:
	var s = MUSIC.get(m)
	if s == null:
		return
	s.loop = true
	_music_tween.remove_all()
	if _music.stream != s or not _music.playing:
		_music.stream = s
		_music.volume_db = -40.0
		_music.play()
	_music_tween.interpolate_property(_music, "volume_db", _music.volume_db, MUSIC_DB, 1.2)
	_music_tween.start()


func _music_out() -> void:
	if not _music.playing:
		return
	_music_tween.remove_all()
	_music_tween.interpolate_property(_music, "volume_db", _music.volume_db, -50.0, 1.6)
	_music_tween.interpolate_callback(_music, 1.6, "stop")
	_music_tween.start()


# ------------------------------------------------------------ seeded streams

func reset_streams() -> void:
	_streams.clear()


func stream(key: String) -> RandomNumberGenerator:
	# One RNG per hazard stream, seeded from the day seed and the stream name,
	# so the k-th bomb (laser, gem...) of the day is the same for everyone.
	if not _streams.has(key):
		var r := RandomNumberGenerator.new()
		r.seed = seed_for(int(config.get("seed", 0)), key)
		_streams[key] = r
	return _streams[key]


static func seed_for(day_seed: int, key: String) -> int:
	# FNV-1a over "seed:key", kept in 32 bits so it is the same on every platform.
	var s := str(day_seed) + ":" + key
	var h := 2166136261
	for i in s.length():
		h = h ^ s.ord_at(i)
		h = (h * 16777619) & 0xFFFFFFFF
	return h


# Every run lands on a fresh desk, never the one just played. The desk is
# only the floor, so a daily run is still the same run for everyone.
func pick_map() -> String:
	return _fresh_map(MAPS)


# Drift has its own dark tracks, picked the same way.
func pick_drift_map() -> String:
	return _fresh_map(DRIFT_MAPS)


func _fresh_map(pool: Array) -> String:
	var forced := str(config.get("debugMap", ""))   # test-only, practice
	if pool.has(forced) and not bool(config.get("ranked", false)):
		last_map = forced
		return forced
	var options := []
	for m in pool:
		if m != last_map:
			options.append(m)
	last_map = options[randi() % options.size()]
	return last_map
