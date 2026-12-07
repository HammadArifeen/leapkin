extends YSort

export (int) var orbs_for_bonus: = 0


func _on_BasicSpawner_spawned(object):
	object.position = Utils.random_box_position(Leapkin.fit_rect(Rect2(Vector2( - 170, - 130), Vector2(340, 260))), true, Leapkin.stream("Splitters"))
	object.velocity = - object.position.normalized() * Leapkin.stream("Splitters").randf_range(105, 165)

	if Game.level._score > orbs_for_bonus:
		object.follow = true
