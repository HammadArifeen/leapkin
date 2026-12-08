extends Node2D
# Builds the Leapkin look around the hop level: the board, the arena
# sticker sheet for this run's map, decor stickers, the play-window mask
# (every device sees the same Leapkin.WIN), the HUD and hint stickers.

const WIN := Rect2(-96, -120, 192, 240)       # same as Leapkin.WIN
const ART := "res://leapkin/art/"
const FONT10 := preload("res://leapkin/font/leapkin_10.tres")
const FONT20 := preload("res://leapkin/font/leapkin_20.tres")
const PILL_WHITE := preload("res://leapkin/art/ui/pill_white.png")
const PILL_RED := preload("res://leapkin/art/ui/pill_red.png")
const PILL_YELLOW := preload("res://leapkin/art/ui/pill_yellow.png")
const PILL_INK := preload("res://leapkin/art/ui/pill_ink.png")
const GEM := preload("res://leapkin/art/hazards/gem.png")

const MAP_NAMES := {
	"mat": "CUTTING MAT", "notebook": "NOTEBOOK", "cork": "CORK BOARD",
	"graph": "GRAPH PAPER", "kraft": "KRAFT BOX", "desk": "WOOD DESK",
	"chalk": "CHALKBOARD", "blueprint": "BLUEPRINT", "sketch": "SKETCHBOOK",
	"picnic": "PICNIC CLOTH", "treasure": "TREASURE MAP", "music": "SHEET MUSIC",
	"boardgame": "BOARD GAME", "comic": "COMIC PAGE", "jigsaw": "JIGSAW",
	"calendar": "DESK CALENDAR", "postcard": "POSTCARD",
	"nightmat": "NIGHT MAT", "slate": "SLATE", "mousepad": "MOUSE PAD", "griptape": "GRIP TAPE",
	"vinyl": "RECORD", "denim": "DENIM CASE", "starmap": "STAR CHART",
	"circuit": "CIRCUIT BOARD", "arcade": "ARCADE CARPET", "playmat": "PLAY MAT",
}
# The margin round each floor is dressed to the map's theme:
# [themed props, plain stationery]. Every themed prop is dealt once before
# anything repeats; the stationery keeps it a desk. Art: tools/art/props.py.
const MAP_DECOR := {
	"mat": [["cutter", "ruler", "setsquare", "taperoll"], ["washi", "eraser", "pencil"]],
	"notebook": [["sharpener", "crayon", "ruler", "stamp"], ["paperclip", "pencil", "heart", "smiley"]],
	"cork": [["pushpin", "photo", "ticket", "tag"], ["star", "button", "paperclip"]],
	"graph": [["divider", "setsquare", "ruler", "sharpener"], ["pencil", "eraser", "paperclip"]],
	"kraft": [["taperoll", "stamp", "tag", "cutter"], ["washi", "star"]],
	"desk": [["mug", "key", "keycap", "sharpener"], ["pencil", "paperclip", "eraser"]],
	"chalk": [["chalk", "chalk2", "duster", "sponge", "ruler"], ["star", "smiley"]],
	"blueprint": [["setsquare", "divider", "ruler", "mug"], ["pencil", "eraser", "washi"]],
	"sketch": [["brush", "crayon", "inkpot", "sharpener"], ["pencil", "eraser", "heart", "washi"]],
	"picnic": [["cherry", "fork", "sandwich", "melon"], ["heart", "star"]],
	"treasure": [["compass", "coin", "key", "skull"], ["pencil", "washi", "star"]],
	"music": [["quaver", "plectrum", "metronome", "headphones"], ["pencil", "eraser"]],
	"boardgame": [["dice", "meeple", "card", "coin"], ["pencil", "star", "smiley"]],
	"comic": [["bubble", "pow", "inkpot", "brush"], ["pencil", "eraser", "star"]],
	"jigsaw": [["jigsaw_a", "jigsaw_b", "photo"], ["button", "paperclip", "smiley"]],
	"calendar": [["pushpin", "mug", "ticket", "stamp"], ["pencil", "paperclip", "star"]],
	"postcard": [["stamp", "photo", "compass", "inkpot"], ["pencil", "heart", "washi"]],
	"nightmat": [["cutter", "ruler", "setsquare", "taperoll"], ["eraser", "pencil", "washi"]],
	"slate": [["chalk", "chalk2", "duster", "sponge"], ["star", "eraser", "smiley"]],
	"mousepad": [["mouse", "keycap", "headphones", "mug"], ["paperclip", "washi", "smiley"]],
	"griptape": [["wheel", "bolt", "patch"], ["star", "washi", "smiley"]],
	"vinyl": [["adapter45", "cassette", "headphones", "plectrum"], ["star", "washi", "quaver"]],
	"denim": [["safetypin", "patch", "zip"], ["button", "heart", "washi"]],
	"starmap": [["planet", "comet", "compass", "divider"], ["star", "pencil"]],
	"circuit": [["resistor", "capacitor", "chip", "led"], ["bolt", "paperclip", "pencil"]],
	"arcade": [["coin", "ticket", "joystick", "dpad"], ["star", "smiley", "button"]],
	"playmat": [["car", "cone", "block", "dice"], ["button", "star", "smiley"]],
}

var map_id := "mat"
var clear_zone := Rect2()   # no decor here (drift's hearts); set before setup()
var board_tex: Texture
var ink := Color("2a1d0e")

var score_box: Control
var score_label: Label
var tries_box: Control
var live_box: Control
var goal_box: Control = null     # the day's stat (today's board), set by set_goal_badge
var goal_label: Label = null
var _live_count := 0
var live_label: Label
var hint_box: Control
var hint_label: Label
var _hint_token := 0
var _props := []            # border stickers, for the odd wiggle
var _wiggle_t := 2.5
var _wiggle_rng := RandomNumberGenerator.new()   # its own, so seeded runs don't change
var layout := "portrait"   # "portrait": HUD above/below the window; "side": HUD in side columns


func _init() -> void:
	z_as_relative = false
	_wiggle_rng.randomize()


# Now and then one border sticker wiggles, as if the desk got nudged.
func _process(delta: float) -> void:
	_wiggle_t -= delta
	if _wiggle_t > 0.0 or _props.empty():
		return
	_wiggle_t = _wiggle_rng.randf_range(1.4, 3.2)
	var spr: Sprite = _props[_wiggle_rng.randi() % _props.size()]
	var rest: float = spr.get_meta("rest")
	var lean: float = deg2rad(9.0) * (1.0 if _wiggle_rng.randf() < 0.5 else -1.0)
	var t := create_tween_compat()
	t.interpolate_property(spr, "rotation", rest, rest + lean, 0.09, Tween.TRANS_QUAD, Tween.EASE_OUT)
	t.interpolate_property(spr, "rotation", rest + lean, rest - lean * 0.6, 0.14, Tween.TRANS_SINE, Tween.EASE_IN_OUT, 0.09)
	t.interpolate_property(spr, "rotation", rest - lean * 0.6, rest, 0.3, Tween.TRANS_BACK, Tween.EASE_OUT, 0.23)
	t.interpolate_property(spr, "scale", Vector2(1.12, 1.12), Vector2.ONE, 0.45, Tween.TRANS_BACK, Tween.EASE_OUT)
	t.start()


func setup(id: String) -> void:
	map_id = id
	board_tex = repeat_texture(load(ART + "maps/%s_board.png" % map_id))
	_build_world()
	_build_hud()


static func repeat_texture(tex: Texture) -> Texture:
	var t := ImageTexture.new()
	t.create_from_image(tex.get_data(), Texture.FLAG_REPEAT)
	return t


# ------------------------------------------------------------------ world

func _build_world() -> void:
	var board := Board.new()
	board.tex = board_tex
	board.z_index = -40
	add_child(board)

	var arena := Sprite.new()
	arena.texture = load(ART + "maps/%s.png" % map_id)
	arena.centered = false
	arena.position = Vector2(-Leapkin.ARENA.x - 1, -Leapkin.ARENA.y - 1)
	arena.z_index = -30
	add_child(arena)

	_scatter_decor()
	# a little life round the desk: dust, an ant, a paper plane
	var amb = preload("res://leapkin/ambient.gd").new()
	add_child(amb)
	amb.setup(map_id, Leapkin.DRIFT_MAPS.has(map_id))

	var mask := Mask.new()
	mask.tex = board_tex
	mask.win = WIN
	mask.z_index = 200
	add_child(mask)


func _scatter_decor() -> void:
	var sets: Array = MAP_DECOR.get(map_id, MAP_DECOR["mat"])
	var themed: Array = sets[0].duplicate()
	var plain: Array = sets[1].duplicate()
	themed.shuffle()
	plain.shuffle()
	var tex := {}
	for id in themed + plain:
		tex[id] = load(ART + "decor/%s.png" % id)
	# the middle of the 16 px margin between the floor and the window edge
	var mx: float = (Leapkin.ARENA.x + WIN.end.x) * 0.5
	var my: float = (Leapkin.ARENA.y + WIN.end.y) * 0.5
	var taken := []          # what is already covered (and drift's hearts)
	if not clear_zone.has_no_area():
		taken.append(clear_zone.grow(3))

	# anchors: a chunky prop squared up in three of the four corners
	# (sides: 0 top, 1 bottom, 2 left, 3 right; no prop twice along one side)
	var on_side := [[], [], [], []]
	var deck: Array = themed.duplicate()
	var spare: Array = plain.duplicate()
	var corners := [[Vector2(-mx, -my), 0, 2], [Vector2(mx, -my), 0, 3], [Vector2(mx, my), 1, 3], [Vector2(-mx, my), 1, 2]]
	corners.remove(randi() % 4)
	for corner in corners:
		var pick := ""
		for id in deck + spare:
			var s: Vector2 = tex[id].get_size()
			if min(s.x, s.y) >= 10.0 and max(s.x, s.y) <= 15.0:
				pick = id
				break
		if pick != "":
			deck.erase(pick)
			spare.erase(pick)
			on_side[corner[1]].append(pick)
			on_side[corner[2]].append(pick)
			_stick_prop(tex[pick], corner[0], false, taken)

	# the four sides between the corners, cut into even cells with one prop each
	var slots := []          # [centre, runs left-right, cell length, which side]
	var runs := [[-mx + 12.0, mx - 12.0, -my, true], [-mx + 12.0, mx - 12.0, my, true],
			[-my + 12.0, my - 12.0, -mx, false], [-my + 12.0, my - 12.0, mx, false]]
	for side in runs.size():
		var run: Array = runs[side]
		var parts := [[run[0], run[1]]]
		if run[3] and not clear_zone.has_no_area() and abs(run[2] - clear_zone.get_center().y) < clear_zone.size.y * 0.5 + 8.0:
			parts = [[run[0], clear_zone.position.x - 4.0], [clear_zone.end.x + 4.0, run[1]]]
		for part in parts:
			var length: float = part[1] - part[0]
			if length < 14.0:
				continue
			var n: int = int(max(1.0, floor(length / 64.0)))
			for i in n:
				var c: float = part[0] + length * (i + 0.5) / n
				slots.append([Vector2(c, run[2]) if run[3] else Vector2(run[2], c), run[3], length / n, side])
	slots.shuffle()
	if slots.size() >= 8:
		slots.resize(slots.size() - 1 - randi() % 2)      # leave a gap or two
	deck += plain
	for sl in slots:
		if deck.empty():
			deck = themed + plain
			deck.shuffle()
		# upright where it fits the margin, laid along it where it is too long
		var flat: bool = sl[1]
		var pick := ""
		var along := 0.0
		var quarter := false
		for id in deck:
			if on_side[sl[3]].has(id):
				continue
			var s: Vector2 = tex[id].get_size()
			var q: bool = s.y > 15.0 if flat else s.x > 15.0
			var a: float = s.y if q == flat else s.x
			if a <= sl[2] - 6.0:
				pick = id
				along = a
				quarter = q
				break
		if pick == "":
			continue
		deck.erase(pick)
		on_side[sl[3]].append(pick)
		var slack: float = max(0.0, min(9.0, (sl[2] - along) * 0.5 - 3.0))
		var off: float = round(rand_range(-slack, slack))
		_stick_prop(tex[pick], sl[0] + (Vector2(off, 0) if flat else Vector2(0, off)), quarter, taken)


# One border sticker, a little askew. False (and nothing added) if it would
# sit on something already there.
func _stick_prop(texture: Texture, at: Vector2, quarter: bool, taken: Array) -> bool:
	var size: Vector2 = texture.get_size()
	if quarter:
		size = Vector2(size.y, size.x)
	var box := Rect2(at - size * 0.5, size).grow(2.0)
	for r in taken:
		if box.intersects(r):
			return false
	taken.append(box)
	var spr := Sprite.new()
	spr.texture = texture
	spr.position = at.round()
	var tilt := 9.0
	if max(size.x, size.y) > 18.0:
		tilt = 2.0
	elif min(size.x, size.y) >= 13.0:
		tilt = 5.0
	spr.rotation = deg2rad(rand_range(-tilt, tilt))
	if quarter:
		spr.rotation += PI / 2 if randi() % 2 == 0 else -PI / 2
	spr.z_index = -29
	spr.set_meta("rest", spr.rotation)
	add_child(spr)
	_props.append(spr)
	return true


# ------------------------------------------------------------------ HUD

var hud: Node2D


func set_idle(v: bool) -> void:
	hud.visible = not v


func _build_hud() -> void:
	hud = Node2D.new()
	hud.z_index = 210
	add_child(hud)

	# positions are set by apply_layout()
	score_box = _pill(PILL_WHITE, Vector2.ZERO, Vector2(64, 22))
	hud.add_child(score_box)
	var gem := TextureRect.new()
	gem.texture = _frame(GEM, 4, 0)
	gem.rect_position = Vector2(6, 4)
	score_box.add_child(gem)
	score_label = _label("0", FONT20, ink)
	score_label.rect_position = Vector2(20, 2)
	score_label.rect_size = Vector2(40, 18)
	score_label.align = Label.ALIGN_CENTER
	score_box.add_child(score_label)

	tries_box = _pill(PILL_INK, Vector2.ZERO, Vector2(56, 16))
	hud.add_child(tries_box)
	var tl := _label(_tries_text(), FONT10, Color.white)
	tl.rect_position = Vector2(0, 4)
	tl.rect_size = Vector2(56, 10)
	tl.align = Label.ALIGN_CENTER
	tries_box.add_child(tl)

	live_box = _pill(PILL_RED, Vector2.ZERO, Vector2(56, 16))
	hud.add_child(live_box)
	live_label = _label("", FONT10, Color.white)
	live_label.rect_position = Vector2(0, 4)
	live_label.rect_size = Vector2(56, 10)
	live_label.align = Label.ALIGN_CENTER
	live_box.add_child(live_label)
	live_box.hide()

	hint_box = _pill(PILL_YELLOW, Vector2.ZERO, Vector2(150, 18))
	hud.add_child(hint_box)
	hint_label = _label("", FONT10, ink)
	hint_label.rect_position = Vector2(0, 5)
	hint_label.rect_size = Vector2(150, 10)
	hint_label.align = Label.ALIGN_CENTER
	hint_box.add_child(hint_label)
	hint_box.hide()
	apply_layout(layout)


# Wide windows (desktop) zoom the camera 2x and move the HUD beside the play
# window; tall ones keep it above and below. Nothing ever sits over the window.
func apply_layout(mode: String) -> void:
	layout = mode
	if mode == "side":
		_place(tries_box, Vector2(WIN.position.x - 48, -104))
		_place(score_box, Vector2(WIN.end.x + 48, -104))
		if goal_box:
			_place(goal_box, Vector2(WIN.end.x + 48, -78))
			_place(live_box, Vector2(WIN.end.x + 48, -54))
		else:
			_place(live_box, Vector2(WIN.end.x + 48, -78))
	else:
		_place(tries_box, Vector2(WIN.position.x + tries_box.rect_size.x / 2.0, WIN.position.y - 14))
		# centred, unless the day pill (with its twist badge) needs the room
		var sx: float = max(0.0, tries_box.rect_position.x + tries_box.rect_size.x + 3.0 + score_box.rect_size.x / 2.0)
		_place(score_box, Vector2(sx, WIN.position.y - 15))
		if goal_box:
			# the stat takes the top-right slot; live players move under the board
			_place(goal_box, Vector2(WIN.end.x - goal_box.rect_size.x / 2.0, WIN.position.y - 14))
			_place(live_box, Vector2(WIN.end.x - live_box.rect_size.x / 2.0, WIN.end.y + 12))
		else:
			_place(live_box, Vector2(WIN.end.x - live_box.rect_size.x / 2.0, WIN.position.y - 14))
	hint_box.hide()


static func _place(c: Control, center: Vector2) -> void:
	c.rect_position = (center - c.rect_size / 2).round()


static func _wrap(text: String, max_chars: int) -> Array:
	var lines := []
	var line := ""
	for word in text.split(" ", false):
		var next: String = word if line == "" else line + " " + word
		if next.length() > max_chars and line != "":
			lines.append(line)
			line = word
		else:
			line = next
	if line != "":
		lines.append(line)
	return lines


func _tries_text() -> String:
	if not Leapkin.has_bridge():
		return "FREE PLAY"
	if not bool(Leapkin.config.get("ranked", false)):
		return "PRACTICE"
	return "DAILY #%d" % int(Leapkin.config.get("day", 0))


func _pill(tex: Texture, center: Vector2, size: Vector2) -> NinePatchRect:
	var p := NinePatchRect.new()
	p.texture = tex
	p.patch_margin_left = 4
	p.patch_margin_right = 4
	p.patch_margin_top = 4
	p.patch_margin_bottom = 4
	p.rect_size = size
	p.rect_position = (center - size / 2).round()
	p.rect_pivot_offset = size / 2
	p.mouse_filter = Control.MOUSE_FILTER_IGNORE
	return p


func _label(text: String, font: Font, color: Color) -> Label:
	var l := Label.new()
	l.text = text
	l.add_font_override("font", font)
	l.add_color_override("font_color", color)
	l.mouse_filter = Control.MOUSE_FILTER_IGNORE
	return l


static func _frame(tex: Texture, frames: int, index: int) -> AtlasTexture:
	var a := AtlasTexture.new()
	a.atlas = tex
	var w := tex.get_width() / frames
	a.region = Rect2(w * index, 0, w, tex.get_height())
	return a


func set_score(n: int) -> void:
	score_label.text = str(n)
	var t := create_tween_compat()
	score_box.rect_scale = Vector2(1.35, 1.35)
	t.interpolate_property(score_box, "rect_scale", Vector2(1.35, 1.35), Vector2.ONE, 0.25, Tween.TRANS_BACK, Tween.EASE_OUT)
	t.start()


# Today's twist icon, stuck on the corner of the day pill like a sticker.
func set_twist_badge(tex: Texture) -> void:
	if tex == null:
		return
	# widen the pill and slide its text right to make room for the badge
	var extra := 11.0
	tries_box.rect_size = Vector2(tries_box.rect_size.x + extra, tries_box.rect_size.y)
	tries_box.rect_pivot_offset = tries_box.rect_size / 2.0
	for ch in tries_box.get_children():
		if ch is Label:
			ch.rect_position = Vector2(ch.rect_position.x + extra, ch.rect_position.y)
	var b := TextureRect.new()
	b.texture = tex
	b.rect_position = Vector2(-4, (tries_box.rect_size.y - tex.get_height()) / 2.0 - 1)
	b.rect_pivot_offset = tex.get_size() / 2.0
	b.rect_rotation = -8
	b.mouse_filter = Control.MOUSE_FILTER_IGNORE
	tries_box.add_child(b)
	apply_layout(layout)


# The day's stat pill: twist icon and the running value.
func set_goal_badge(icon: Texture, text: String) -> void:
	if goal_box == null:
		goal_box = _pill(PILL_YELLOW, Vector2.ZERO, Vector2(52, 16))
		hud.add_child(goal_box)
		if icon:
			var b := TextureRect.new()
			b.texture = icon
			b.rect_position = Vector2(-5, (16 - icon.get_height()) / 2.0 - 1)
			b.rect_pivot_offset = icon.get_size() / 2.0
			b.rect_rotation = 8
			b.mouse_filter = Control.MOUSE_FILTER_IGNORE
			goal_box.add_child(b)
		goal_label = _label(text, FONT10, ink)
		goal_label.rect_position = Vector2(13, 4)
		goal_label.rect_size = Vector2(38, 10)
		goal_label.align = Label.ALIGN_CENTER
		goal_box.add_child(goal_label)
	goal_label.text = text
	apply_layout(layout)


func set_goal(text: String, bounce := true) -> void:
	if goal_label == null:
		return
	goal_label.text = text
	if not bounce:
		return
	var t := create_tween_compat()
	t.interpolate_property(goal_box, "rect_scale", Vector2(1.4, 1.4), Vector2.ONE, 0.3, Tween.TRANS_BACK, Tween.EASE_OUT)
	t.interpolate_property(goal_box, "rect_rotation", -8.0, 0.0, 0.3, Tween.TRANS_BACK, Tween.EASE_OUT)
	t.start()


func set_live(count: int) -> void:
	_live_count = count
	# under the board it shares the strip with hints: hints win
	if goal_box and layout != "side" and hint_box.visible:
		live_box.visible = false
		return
	live_box.visible = count > 0
	live_label.text = "%d LIVE" % count


func show_hint(text: String, seconds := 3.5) -> void:
	_hint_token += 1
	var token := _hint_token
	if layout == "side":
		var lines := _wrap(text, 9)
		var h: int = lines.size() * 10 + 8
		hint_label.text = PoolStringArray(lines).join("\n")
		hint_box.rect_size = Vector2(80, h)
		hint_box.rect_position = Vector2(WIN.position.x - 88, -60)
		hint_box.rect_pivot_offset = Vector2(40, h / 2)
		hint_label.rect_size = Vector2(80, h - 8)
	else:
		hint_label.text = text
		var w := text.length() * 7 + 14
		hint_box.rect_size = Vector2(w, 18)
		hint_box.rect_position = Vector2(-w / 2, WIN.end.y + 3)
		hint_box.rect_pivot_offset = Vector2(w / 2, 9)
		hint_label.rect_size = Vector2(w, 10)
	hint_box.show()
	set_live(_live_count)
	hint_box.rect_scale = Vector2(0.2, 0.2)
	var t := create_tween_compat()
	t.interpolate_property(hint_box, "rect_scale", Vector2(0.2, 0.2), Vector2.ONE, 0.3, Tween.TRANS_BACK, Tween.EASE_OUT)
	t.start()
	yield(get_tree().create_timer(seconds, false), "timeout")
	if token == _hint_token and is_instance_valid(hint_box):
		hint_box.hide()
		set_live(_live_count)


func slap_map_name() -> void:
	var banner := _pill(PILL_WHITE, Vector2(0, -50), Vector2(120, 22))
	banner.rect_rotation = -4
	var l := _label(MAP_NAMES.get(map_id, ""), FONT10, ink)
	l.rect_position = Vector2(0, 7)
	l.rect_size = Vector2(120, 10)
	l.align = Label.ALIGN_CENTER
	banner.add_child(l)
	var holder := Node2D.new()
	holder.z_index = 205
	holder.add_child(banner)
	add_child(holder)
	var t := create_tween_compat()
	t.interpolate_property(banner, "rect_scale", Vector2(2.2, 2.2), Vector2.ONE, 0.22, Tween.TRANS_BACK, Tween.EASE_OUT)
	t.interpolate_property(banner, "modulate", Color(1, 1, 1, 1), Color(1, 1, 1, 0), 0.35, Tween.TRANS_QUAD, Tween.EASE_IN, 1.4)
	t.start()
	yield(t, "tween_all_completed")
	holder.queue_free()


func create_tween_compat() -> Tween:
	var t := Tween.new()
	add_child(t)
	t.connect("tween_all_completed", t, "queue_free")
	return t


# ------------------------------------------------------------------ helpers


class Board:
	extends Node2D
	var tex: Texture

	func _draw() -> void:
		draw_texture_rect(tex, Rect2(-640, -640, 1280, 1280), true)


class Mask:
	extends Node2D
	# Covers everything outside the play window so phones and wide desktop
	# windows see exactly the same slice of the world.
	var tex: Texture
	var win: Rect2

	func _draw() -> void:
		var big := Rect2(-640, -640, 1280, 1280)
		var tint := Color(0.94, 0.92, 0.9)
		var rects := [
			Rect2(big.position.x, big.position.y, big.size.x, win.position.y - big.position.y),
			Rect2(big.position.x, win.end.y, big.size.x, big.end.y - win.end.y),
			Rect2(big.position.x, win.position.y, win.position.x - big.position.x, win.size.y),
			Rect2(win.end.x, win.position.y, big.end.x - win.end.x, win.size.y),
		]
		for r in rects:
			draw_texture_rect(tex, r, true, tint)
		# cut-out edge: soft inner shadow, white die-cut line, ink line
		draw_rect(Rect2(win.position, Vector2(win.size.x, 2)), Color(0.18, 0.09, 0.02, 0.18))
		draw_rect(Rect2(win.position, Vector2(2, win.size.y)), Color(0.18, 0.09, 0.02, 0.18))
		draw_rect(win.grow(1), Color.white, false)
		draw_rect(win.grow(2), Color(0.164706, 0.113725, 0.054902, 0.35), false)
