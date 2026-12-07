extends Node2D
# Extra game feel for hop: gem pop rings and sparkles,
# a confetti stamp every 10 gems, a slap-down banner when a hazard joins,
# sticker shards when you're out, and phone haptics.

const FONT10 := preload("res://leapkin/font/leapkin_10.tres")
const FONT20 := preload("res://leapkin/font/leapkin_20.tres")
const PILL_RED := preload("res://leapkin/art/ui/pill_red.png")
const PILL_WHITE := preload("res://leapkin/art/ui/pill_white.png")
const PILL_YELLOW := preload("res://leapkin/art/ui/pill_yellow.png")
const CONFETTI := [Color("ffc93c"), Color("ff5fa2"), Color("5bc0eb"), Color("7ed957"), Color("ffffff"), Color("ff7a59")]
const INK := Color("2a1d0e")

# Hazard names as Leapkin draws them (the spawners use their own).
const NAMES := {
	"+LOG": "RULERS", "+ROTATING LOG": "SPINNING RULERS", "+BOMB": "BOMBS",
	"+HOMING BOMB": "HOMING BOMBS", "+GRENADE": "GUMBALLS", "+HOMING GRENADE": "HOMING GUMBALLS",
	"+LASER": "HAZARD TAPE", "+SHOOTER": "SHOOTERS", "+HOMING BULLETS": "HOMING SHOTS",
	"+SPLITTER": "SPLIT GUMBALLS", "+3PL LASER": "TRIPLE TAPE", "+XPLDR": "PINWHEELS",
	"+SNIPPER": "SNIPPERS", "+PUSHPIN": "PUSHPINS", "+GLOOP": "GLOOPS",
}

func _init() -> void:
	z_as_relative = false
	z_index = 150


static func hazard_name(plus_text: String) -> String:
	return NAMES.get(plus_text, plus_text.trim_prefix("+"))


# ------------------------------------------------------------------ haptics

static func buzz(pattern) -> void:
	if not OS.has_feature("JavaScript"):
		return
	var arg: String = str(pattern) if pattern is int else JSON.print(pattern)
	JavaScript.eval("try { navigator.vibrate && navigator.vibrate(%s) } catch (e) {}" % arg)


# ------------------------------------------------------------------ gems

func gem(at: Vector2, score: int) -> void:
	var ring := Ring.new()
	ring.position = at
	add_child(ring)
	for i in 6:
		var s := Spark.new()
		s.position = at
		s.vel = Vector2.RIGHT.rotated(TAU * i / 6.0 + rand_range(-0.3, 0.3)) * rand_range(50, 80)
		s.col = Color("ffc93c") if i % 2 == 0 else Color.white
		add_child(s)
	var pop := Pop.new()
	pop.position = at + Vector2(0, -10)
	pop.text = "+1"
	add_child(pop)
	buzz(12)
	if score > 0 and score % 10 == 0:
		milestone(score)


# A ring and sparks without the "+1" (side-quest catches).
func sparkle(at: Vector2, col: Color) -> void:
	var ring := Ring.new()
	ring.position = at
	add_child(ring)
	for i in 6:
		var s := Spark.new()
		s.position = at
		s.vel = Vector2.RIGHT.rotated(TAU * i / 6.0 + rand_range(-0.3, 0.3)) * rand_range(50, 80)
		s.col = col if i % 2 == 0 else Color.white
		add_child(s)


func milestone(score: int) -> void:
	var win: Rect2 = Leapkin.WIN
	for side in [-1, 1]:
		for i in 16:
			var c := Confetti.new()
			c.position = Vector2(side * (win.end.x - 10), win.end.y - 10)
			c.vel = Vector2(-side * rand_range(30, 110), -rand_range(150, 250))
			c.col = CONFETTI[randi() % CONFETTI.size()]
			c.spin = rand_range(-14, 14)
			c.size = Vector2(3, 4)
			add_child(c)
	slap("%d GEMS!" % score, PILL_YELLOW, INK, Vector2(0, -24), FONT20, 0.9)
	if Game.camera:
		Game.camera.shake(1.6)
	buzz([20, 40, 20])


# ------------------------------------------------------------------ hazards

var _stack := 0


func unlock(plus_text: String) -> void:
	# several hazards can join at once (a debug start, a homing upgrade):
	# their banners stack instead of overlapping
	var y: float = Leapkin.WIN.position.y + 26.0 + _stack * 22.0
	_stack += 1
	if Game.camera:
		Game.camera.shake(1.2)
	buzz(25)
	yield(slap("NEW: " + hazard_name(plus_text), PILL_RED, Color.white, Vector2(0, y), FONT10, 1.3), "completed")
	_stack -= 1


# ------------------------------------------------------------------ death

func shards(at: Vector2) -> void:
	for i in 22:
		var c := Confetti.new()
		c.position = at
		c.vel = Vector2.RIGHT.rotated(rand_range(0, TAU)) * rand_range(70, 170) + Vector2(0, -70)
		c.col = CONFETTI[randi() % CONFETTI.size()]
		c.spin = rand_range(-20, 20)
		c.size = Vector2(4, 4) if i % 2 == 0 else Vector2(3, 5)
		add_child(c)
	buzz([40, 30, 90])


# ------------------------------------------------------------------ stickers

# A sticker that slaps down big, wobbles, holds, then peels away.
func slap(text: String, pill: Texture, color: Color, at: Vector2, font: Font, hold: float) -> void:
	var w: float = font.get_string_size(text).x + 16.0
	var h: float = font.get_height() + 8.0
	var p := NinePatchRect.new()
	p.texture = pill
	p.patch_margin_left = 4
	p.patch_margin_right = 4
	p.patch_margin_top = 4
	p.patch_margin_bottom = 4
	p.rect_size = Vector2(w, h)
	p.rect_position = (at - p.rect_size / 2).round()
	p.rect_pivot_offset = p.rect_size / 2
	p.rect_rotation = rand_range(-5, 5)
	p.mouse_filter = Control.MOUSE_FILTER_IGNORE
	var l := Label.new()
	l.text = text
	l.add_font_override("font", font)
	l.add_color_override("font_color", color)
	l.align = Label.ALIGN_CENTER
	l.valign = Label.VALIGN_CENTER
	l.rect_size = p.rect_size
	l.mouse_filter = Control.MOUSE_FILTER_IGNORE
	p.add_child(l)
	yield(_slap_in(p, hold), "completed")


# The day's intro card at the start of a run: twist icon, twist name, desk.
func intro(icon: Texture, title: String, sub: String, board: String = "") -> void:
	var tw: float = FONT20.get_string_size(title).x
	var sw: float = FONT10.get_string_size(sub).x
	var bw: float = FONT10.get_string_size(board).x
	var w: float = max(max(tw, sw), bw) + (54.0 if icon else 20.0)
	var h: float = 58.0 if board != "" else 46.0
	var p := NinePatchRect.new()
	p.texture = PILL_WHITE
	p.patch_margin_left = 4
	p.patch_margin_right = 4
	p.patch_margin_top = 4
	p.patch_margin_bottom = 4
	p.rect_size = Vector2(round(w), h)
	p.rect_position = (Vector2(0, -30) - p.rect_size / 2).round()
	p.rect_pivot_offset = p.rect_size / 2
	p.rect_rotation = rand_range(-4, 4)
	p.mouse_filter = Control.MOUSE_FILTER_IGNORE
	var x := 10.0
	if icon:
		var ic := TextureRect.new()
		ic.texture = icon
		ic.rect_position = Vector2(8, 23 - icon.get_height())
		ic.rect_scale = Vector2(2, 2)
		ic.mouse_filter = Control.MOUSE_FILTER_IGNORE
		p.add_child(ic)
		x = 46.0
	var t := Label.new()
	t.text = title
	t.add_font_override("font", FONT20)
	t.add_color_override("font_color", INK)
	t.rect_position = Vector2(x, 6)
	t.mouse_filter = Control.MOUSE_FILTER_IGNORE
	p.add_child(t)
	var s := Label.new()
	s.text = sub
	s.add_font_override("font", FONT10)
	s.add_color_override("font_color", Color("8a6b4a"))
	s.rect_position = Vector2(x, 30)
	s.mouse_filter = Control.MOUSE_FILTER_IGNORE
	p.add_child(s)
	if board != "":
		var b := Label.new()
		b.text = board
		b.add_font_override("font", FONT10)
		b.add_color_override("font_color", Color("d93f7a"))
		b.rect_position = Vector2(x, 42)
		b.mouse_filter = Control.MOUSE_FILTER_IGNORE
		p.add_child(b)
	# fit the card to the view (phones show about 198 px of the world across)
	var vis: float = get_viewport_rect().size.x * (Game.camera.zoom.x if Game.camera else 1.0)
	var k: float = min(1.0, (vis - 12.0) / p.rect_size.x)
	if Game.camera:
		Game.camera.shake(1.0)
	yield(_slap_in(p, 1.9, k), "completed")


# Slap a sticker down big with a wobble, hold it, then peel it away.
func _slap_in(p: Control, hold: float, k: float = 1.0):
	var holder := Node2D.new()
	holder.z_as_relative = false
	holder.z_index = 215
	holder.add_child(p)
	add_child(holder)
	var t := Tween.new()
	holder.add_child(t)
	var one := Vector2(k, k)
	t.interpolate_property(p, "rect_scale", one * 2.4, one, 0.24, Tween.TRANS_BACK, Tween.EASE_OUT)
	t.interpolate_property(p, "rect_rotation", p.rect_rotation * 3.0, p.rect_rotation, 0.4, Tween.TRANS_ELASTIC, Tween.EASE_OUT)
	t.interpolate_property(p, "rect_scale", one, Vector2(1.08 * k, 0.0), 0.16, Tween.TRANS_QUAD, Tween.EASE_IN, 0.24 + hold)
	t.start()
	yield(t, "tween_all_completed")
	holder.queue_free()


# ------------------------------------------------------------------ pieces

class Ring:
	extends Node2D
	var t := 0.0
	const LIFE := 0.3

	func _process(delta: float) -> void:
		t += delta
		if t >= LIFE:
			queue_free()
		update()

	func _draw() -> void:
		var f: float = t / LIFE
		var r: float = 3.0 + 15.0 * (1.0 - pow(1.0 - f, 3))
		draw_arc(Vector2.ZERO, r, 0, TAU, 20, Color(1, 0.79, 0.24, 1.0 - f), 2.0)
		draw_arc(Vector2.ZERO, r + 2.0, 0, TAU, 20, Color(1, 1, 1, 1.0 - f), 1.0)


class Spark:
	extends Node2D
	var vel := Vector2.ZERO
	var col := Color.white
	var t := 0.0
	const LIFE := 0.35

	func _process(delta: float) -> void:
		t += delta
		position += vel * delta
		vel *= pow(0.01, delta)
		if t >= LIFE:
			queue_free()
		update()

	func _draw() -> void:
		var c := Color(col.r, col.g, col.b, 1.0 - t / LIFE)
		draw_rect(Rect2(-1, -0.5, 3, 1), c)
		draw_rect(Rect2(-0.5, -1, 1, 3), c)


class Pop:
	extends Node2D
	const FONT := preload("res://leapkin/font/leapkin_10.tres")
	var text := ""
	var col := Color(0.164706, 0.113725, 0.054902)
	var t := 0.0
	const LIFE := 0.55

	func _process(delta: float) -> void:
		t += delta
		position.y -= 26.0 * delta * (1.0 - t / LIFE)
		var k: float = 1.0 + 0.6 * max(0.0, 1.0 - t / 0.12)
		scale = Vector2(k, k)
		if t >= LIFE:
			queue_free()
		update()

	func _draw() -> void:
		var a: float = clamp((LIFE - t) / 0.2, 0.0, 1.0)
		var w: float = FONT.get_string_size(text).x
		var p := Vector2(-w / 2.0, 4).round()
		for o in [Vector2(-1, 0), Vector2(1, 0), Vector2(0, -1), Vector2(0, 1)]:
			draw_string(FONT, p + o, text, Color(1, 1, 1, a))
		draw_string(FONT, p, text, Color(col.r, col.g, col.b, a))


class Confetti:
	extends Node2D
	var vel := Vector2.ZERO
	var col := Color.white
	var spin := 0.0
	var size := Vector2(2, 4)
	var t := 0.0
	const LIFE := 1.5

	func _process(delta: float) -> void:
		t += delta
		vel.y += 320.0 * delta
		vel.x *= pow(0.3, delta)
		position += vel * delta
		rotation += spin * delta
		if t >= LIFE:
			queue_free()
		update()

	func _draw() -> void:
		var a: float = clamp((LIFE - t) / 0.4, 0.0, 1.0)
		# flutter: the piece flips as it spins, so it narrows and widens
		var flip: float = abs(cos(t * 9.0 + spin))
		draw_rect(Rect2(-size.x * flip / 2.0, -size.y / 2.0, max(size.x * flip, 1.0), size.y), Color(col.r, col.g, col.b, a))
