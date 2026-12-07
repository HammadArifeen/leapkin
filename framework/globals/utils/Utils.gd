extends Node

enum Type{TOP, BOTTOM, LEFT, RIGHT}



func random_box_position(rect: Rect2, border = false, rng: RandomNumberGenerator = null) -> Vector2:
	if rng == null:
		rng = RandomNumberGenerator.new()
		rng.randomize()
	var position: = rect.position

	if border:
		var type: = rng.randi() % 4
		match type:
			Type.TOP:
				position += Vector2(rng.randf_range(0, rect.size.x), 0)
			Type.BOTTOM:
				position += Vector2(rng.randf_range(0, rect.size.x), rect.size.y)
			Type.LEFT:
				position += Vector2(0, rng.randf_range(0, rect.size.y))
			Type.RIGHT:
				position += Vector2(rect.size.x, rng.randf_range(0, rect.size.y))
	else:
		position += Vector2(rng.randf_range(0, rect.size.x), rng.randf_range(0, rect.size.y))

	return position


func clamp_vector_to_rect(vector: Vector2, rect: Rect2) -> Vector2:
	return Vector2(clamp(vector.x, rect.position.x, rect.position.x + rect.size.x), clamp(vector.y, rect.position.y, rect.position.y + rect.size.y))
