extends Node2D
# Sticker trim for the round blasts (bomb, gumball, bullet). The blast polygon
# becomes a starburst whose valleys sit just outside the hit radius, so the
# drawn shape always covers the area that hurts. This node follows the polygon
# and adds a white die-cut rim and a yellow core on top of it.

const CORE := Color("ffc93c")

var target: Polygon2D = null


static func star(radius: float, segments: int, noise: OpenSimplexNoise, sample: float, shake: float) -> PoolVector2Array:
	var n := int(max(segments / 2, 6))
	var pts := PoolVector2Array()
	for i in n * 2:
		var rad: float = radius + 1.0
		if i % 2 == 0:
			var k: float = inverse_lerp(-1.0, 1.0, noise.get_noise_2d(i * 100, sample))
			rad = (radius + 6.0) * (1.0 + (k * 0.24 - 0.12) * shake)
		pts.append((Vector2.RIGHT * rad).rotated(PI / n * i))
	return pts


static func attach(poly: Polygon2D) -> void:
	var trim = load("res://leapkin/burst.gd").new()
	trim.target = poly
	trim.z_index = poly.z_index + 1
	poly.get_parent().call_deferred("add_child", trim)


func _process(_delta: float) -> void:
	if not is_instance_valid(target):
		queue_free()
		return
	visible = target.is_visible_in_tree() and target.polygon.size() > 2
	global_position = target.global_position
	global_rotation = target.global_rotation
	scale = target.scale
	update()


func _draw() -> void:
	if not is_instance_valid(target):
		return
	var pts: PoolVector2Array = target.polygon
	if pts.size() < 3:
		return
	var core := PoolVector2Array()
	for p in pts:
		core.append(p * 0.55)
	draw_colored_polygon(core, CORE)
	var loop := PoolVector2Array(pts)
	loop.append(pts[0])
	draw_polyline(loop, Color.white, 1.0)
