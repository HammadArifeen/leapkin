extends Node2D

export (int) var count: = 5

var SingleParticle: = preload("res://game/SingleCollisionParticle.tscn")

var color_thingy: = Color.white


func _ready():
	for i in rand_range(0.75, 1) * count:
		var particle = SingleParticle.instance()
		particle.position = position
		particle.velocity = Vector2.RIGHT.rotated(randf() * PI * 2) * rand_range(25, 100)
		particle.up_speed = - rand_range( - 400, - 750)
		Game.add_to_level(particle)
		particle.sprite.modulate = color_thingy
