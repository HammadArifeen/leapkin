extends Node2D
# Other players on the mat: recorded ghosts (replayed tracks), live players
# relayed by the page, and today's death stamps.

const MAX_SHOWN := 6
const FONT10 := preload("res://leapkin/font/leapkin_10.tres")
const PILL_WHITE := preload("res://leapkin/art/ui/pill_white.png")
const PILL_RED := preload("res://leapkin/art/ui/pill_red.png")
const STAR := preload("res://leapkin/art/fx/star.png")

var _ghosts := []
var _live := {}
var _time := 0.0


func _ready() -> void:
	z_index = 0


static func sheet(character: String):
	var id = character if Leapkin.CHARACTERS.has(character) else "leapkin"
	return load("res://leapkin/art/chars/%s.png" % id)


func setup(ghosts: Array, stamps: Array) -> void:
	var stamp_layer := Stamps.new()
	stamp_layer.points = stamps
	stamp_layer.z_index = -28
	add_child(stamp_layer)
	for g in ghosts:
		if typeof(g) != TYPE_DICTIONARY:
			continue
		var samples := decode_track(str(g.get("track", "")))
		if samples.size() < 2:
			continue
		var node := Mate.new()
		node.setup(sheet(str(g.get("character", "leapkin"))), str(g.get("name", "")), str(g.get("tag", "")), false)
		node.samples = samples
		node.position = samples[0][0]
		add_child(node)
		_ghosts.append(node)
		if _ghosts.size() >= 4:
			break
	_update_visibility()


static func decode_track(b64: String) -> Array:
	var out := []
	if b64 == "":
		return out
	var raw := Marshalls.base64_to_raw(b64)
	var i := 0
	# clamp to the floor: runs recorded before the floor went tall were wider
	var a: Vector2 = Leapkin.ARENA
	while i + 3 < raw.size():
		var p := Vector2(clamp(raw[i] - 128, -a.x, a.x), clamp(raw[i + 1] - 128, -a.y, a.y))
		out.append([p, float(raw[i + 2]), int(raw[i + 3])])
		i += 4
	return out


func set_live(players: Array) -> void:
	var seen := {}
	for p in players:
		if typeof(p) != TYPE_DICTIONARY:
			continue
		var id := str(p.get("id", ""))
		if id == "":
			continue
		seen[id] = true
		if not _live.has(id):
			if _live.size() >= MAX_SHOWN:
				continue
			var node := Mate.new()
			node.setup(sheet(str(p.get("character", "leapkin"))), str(p.get("name", "")), "LIVE", true)
			node.position = Vector2(float(p.get("x", 0)), float(p.get("y", 0)))
			add_child(node)
			_live[id] = node
		var n: Mate = _live[id]
		n.target = Vector2(float(p.get("x", 0)), float(p.get("y", 0)))
		n.target_h = float(p.get("h", 0))
		n.last_seen = _time
	for id in _live.keys():
		if not seen.has(id) and _time - _live[id].last_seen > 4.0:
			_live[id].queue_free()
			_live.erase(id)
	_update_visibility()


func _update_visibility() -> void:
	var room := MAX_SHOWN - _live.size()
	for i in _ghosts.size():
		if is_instance_valid(_ghosts[i]):
			_ghosts[i].visible = i < room


func _process(delta: float) -> void:
	_time += delta
	for g in _ghosts:
		if is_instance_valid(g):
			g.play(delta)


class Mate:
	extends Node2D
	# One other player: translucent character sticker with a name tag.
	var sprite: Sprite
	var samples := []
	var t := 0.0
	var live := false
	var target := Vector2.ZERO
	var target_h := 0.0
	var last_seen := 0.0
	var _last_score := 0
	var _done := false
	var _anim := 0.0
	var _pill: NinePatchRect

	func setup(tex: Texture, who: String, tag: String, is_live: bool) -> void:
		live = is_live
		z_index = 0
		sprite = Sprite.new()
		sprite.texture = tex
		sprite.hframes = 12
		sprite.vframes = 3
		sprite.frame = 24
		sprite.offset = Vector2(0, -7)
		sprite.modulate = Color(1, 1, 1, 0.8 if live else 0.55)
		add_child(sprite)
		var tag_text := who.substr(0, 10).to_upper()
		if tag != "" and not live:
			tag_text = tag.to_upper() + " " + tag_text
		var pill := NinePatchRect.new()
		pill.texture = PILL_RED if live else PILL_WHITE
		for m in ["patch_margin_left", "patch_margin_right", "patch_margin_top", "patch_margin_bottom"]:
			pill.set(m, 4)
		var w := tag_text.length() * 6 + 8
		pill.rect_size = Vector2(w, 14)
		pill.rect_position = Vector2(-w / 2, -34)
		pill.modulate = Color(1, 1, 1, 0.85)
		add_child(pill)
		_pill = pill
		var l := Label.new()
		l.text = tag_text
		l.add_font_override("font", FONT10)
		l.add_color_override("font_color", Color.white if live else Color("2a1d0e"))
		l.rect_position = Vector2(4, 3)
		pill.add_child(l)

	func play(delta: float) -> void:
		if _done or samples.size() < 2:
			return
		t += delta * 10.0
		var i := int(t)
		if i >= samples.size() - 1:
			_finish()
			return
		var a = samples[i]
		var b = samples[i + 1]
		var f: float = t - i
		var prev := position
		position = a[0].linear_interpolate(b[0], f)
		var h = lerp(a[1], b[1], f)
		_pose(position - prev, h, delta)
		_place_tag()
		if b[2] > _last_score:
			_last_score = b[2]
			_sparkle()

	func _process(delta: float) -> void:
		if not live:
			return
		var prev := position
		position = position.linear_interpolate(target, min(1.0, delta * 6.0))
		_pose(position - prev, target_h, delta)
		_place_tag()

	# Keep the name tag inside the play window near the edges.
	func _place_tag() -> void:
		if _pill == null:
			return
		var w: float = _pill.rect_size.x
		_pill.rect_position.x = round(clamp(-w / 2, Leapkin.WIN.position.x + 2 - position.x, Leapkin.WIN.end.x - 2 - w - position.x))

	func _pose(move: Vector2, h: float, delta: float) -> void:
		_anim += delta
		sprite.position.y = -h
		if h > 2.0:
			sprite.frame = 24 + 2
		elif move.length() > 0.05:
			sprite.frame = 24 + (6 if int(_anim * 8.0) % 2 == 0 else 7)
		else:
			sprite.frame = 24
		if abs(move.x) > 0.05:
			sprite.flip_h = move.x < 0

	func _sparkle() -> void:
		var s := Sprite.new()
		s.texture = STAR
		s.position = Vector2(0, -16)
		add_child(s)
		var tw := Tween.new()
		add_child(tw)
		tw.interpolate_property(s, "scale", Vector2(0.3, 0.3), Vector2(1.2, 1.2), 0.25, Tween.TRANS_BACK, Tween.EASE_OUT)
		tw.interpolate_property(s, "modulate", Color(1, 1, 1, 1), Color(1, 1, 1, 0), 0.3, Tween.TRANS_QUAD, Tween.EASE_IN, 0.2)
		tw.start()
		tw.connect("tween_all_completed", s, "queue_free")

	func _finish() -> void:
		_done = true
		sprite.frame = 24 + 5
		var tw := Tween.new()
		add_child(tw)
		tw.interpolate_property(self, "scale", Vector2.ONE, Vector2(1.6, 0.2), 0.25, Tween.TRANS_BACK, Tween.EASE_IN)
		tw.interpolate_property(self, "modulate", Color(1, 1, 1, 1), Color(1, 1, 1, 0), 0.3, Tween.TRANS_QUAD, Tween.EASE_IN, 0.1)
		tw.start()
		tw.connect("tween_all_completed", self, "hide")


class Stamps:
	extends Node2D
	var points := []

	func _draw() -> void:
		var col := Color(0.165, 0.114, 0.055, 0.22)
		var n := 0
		for p in points:
			if typeof(p) != TYPE_ARRAY or p.size() < 2:
				continue
			var a: Vector2 = Leapkin.ARENA - Vector2(2, 2)
			var c := Vector2(clamp(float(p[0]), -a.x, a.x), clamp(float(p[1]), -a.y, a.y)).round()
			for d in range(-2, 3):
				draw_rect(Rect2(c + Vector2(d, d), Vector2.ONE), col)
				draw_rect(Rect2(c + Vector2(d, -d), Vector2.ONE), col)
			n += 1
			if n >= 200:
				break
