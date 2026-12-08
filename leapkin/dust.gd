extends Sprite
# A paper dust puff kicked up by a hop or a landing: slides out, shrinks, fades.

const PUFF := preload("res://leapkin/art/fx/puff.png")
const LIFE := 0.32

var vel := Vector2.ZERO
var size := 1.0
var _t := 0.0


static func burst(parent: Node, at: Vector2, count: int) -> void:
	for i in count:
		var d = load("res://leapkin/dust.gd").new()
		d.texture = PUFF
		d.position = at + Vector2(rand_range(-2, 2), rand_range(0, 2))
		var side := -1.0 if i % 2 == 0 else 1.0
		d.vel = Vector2(side, 0).rotated(rand_range(-0.5, 0.15) * side) * rand_range(22, 48)
		d.z_index = -1
		parent.add_child(d)


# One small puff left behind by running feet. `going` is the runner's velocity.
# No random numbers, so it never shifts a seeded run.
static func trail(parent: Node, at: Vector2, going: Vector2, flip: bool) -> void:
	var d = load("res://leapkin/dust.gd").new()
	d.texture = PUFF
	d.size = 0.7
	var back: Vector2 = -going.normalized()
	d.position = at + back * 3.0 + back.tangent() * (1.5 if flip else -1.5)
	d.vel = back * 16.0 + Vector2(0, -7)
	d.modulate.a = 0.8
	d.z_index = -1
	parent.add_child(d)


func _process(delta: float) -> void:
	_t += delta
	position += vel * delta
	vel *= pow(0.02, delta)
	var f: float = _t / LIFE
	scale = Vector2.ONE * size * (1.0 - 0.6 * f)
	modulate.a = min(modulate.a, 1.0 - f)
	if _t >= LIFE:
		queue_free()
